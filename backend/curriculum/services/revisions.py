"""Shared drafts and explicit publication over the normalized live document."""

import copy
import json
from collections import defaultdict
from datetime import timedelta

import jsonschema
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import F, Max
from django.utils import timezone

from curriculum.formats import legacy
from curriculum.formats.storage import GRAPH_KEY, identity
from curriculum.models import content as m

from . import documents

METADATA = ("curriculum", "vocabularies")
# A longer pause between two saves starts a new entry in the history list.
SITTING = timedelta(minutes=30)


def objects(document):
    return {
        **{key: document[key] for key in METADATA},
        **{e["type"] + "/" + e["id"]: e for e in document["entities"]},
    }


def overlay(document, changes):
    result = copy.deepcopy(document)
    entities = {e["type"] + "/" + e["id"]: e for e in result["entities"]}
    for key, value in changes.items():
        if key in METADATA:
            result[key] = copy.deepcopy(value)
        elif value is None:
            entities.pop(key, None)
        else:
            entities[key] = copy.deepcopy(value)
    result["entities"] = list(entities.values())
    legacy.strip_legacy_goal_types(result)
    return result


def latest_metadata(cur):
    return {
        key: m.EntityRevision.objects.filter(curriculum=cur, object_type=key)
        .order_by("-id")
        .first()
        for key in METADATA
    }


def pending_revisions(cur):
    pending = {
        key: revision
        for key, revision in latest_metadata(cur).items()
        if revision and revision.pending
    }
    pending.update(
        {
            revision.object_type: revision
            for revision in m.EntityRevision.objects.filter(
                pk__in=m.CurriculumEntity.objects.filter(
                    curriculum=cur, has_unpublished_changes=True
                ).values("latest_revision_id")
            ).order_by("id")
        }
    )
    return pending


def editing_document(cur):
    return overlay(
        documents.raw_document(cur),
        {key: value.content for key, value in pending_revisions(cur).items()},
    )


def lock_draft(cur, base_revision, *, only_entity=None):
    """`only_entity`: a newer revision is no conflict unless it changed that entity."""
    cur = m.CurriculumDefinition.objects.select_for_update().get(pk=cur.pk)
    if type(base_revision) is int:
        if base_revision == cur.draft_revision:
            return cur
        if (
            only_entity
            and base_revision < cur.draft_revision
            and m.CurriculumEntity.objects.filter(
                pk=identity(cur.code, only_entity), draft_revision__lte=base_revision
            ).exists()
        ):
            return cur
    raise documents.RevisionConflict(cur.draft_revision)


def new_revision(
    cur,
    key,
    value,
    *,
    author=None,
    action,
    message="",
    prior=None,
    source=None,
    published_revision=None,
    pending=False,
):
    return m.EntityRevision.objects.create(
        curriculum=cur,
        object_type=key,
        content=value,
        schema_version=cur.schema_version,
        author=author,
        legacy_author=(author.get_full_name() or author.get_username()) if author else action,
        action=action,
        message=message,
        base_revision=prior,
        source_revision=source,
        published_revision=published_revision,
        pending=pending,
    )


def entity_for(cur, key):
    if key in METADATA:
        return None
    return m.CurriculumEntity.objects.filter(curriculum=cur, pk=identity(cur.code, key)).first()


def latest_for(cur, key):
    entity = entity_for(cur, key)
    if entity:
        return entity.latest_revision
    return m.EntityRevision.objects.filter(curriculum=cur, object_type=key).order_by("-id").first()


def save_snapshot(cur, key, value, *, author, action, message, source=None):
    entity = entity_for(cur, key)
    prior = latest_for(cur, key)
    if key not in METADATA and entity is None:
        kind, slug = key.split("/", 1)
        entity = m.CurriculumEntity.objects.create(
            pk=identity(cur.code, key),
            curriculum=cur,
            kind=kind,
            slug=slug,
            name=value["name"],
            live=False,
            retired_at=timezone.now(),
        )
    revision = new_revision(
        cur,
        key,
        value,
        author=author,
        action=action,
        message=message,
        prior=prior,
        source=source,
        pending=True,
    )
    if entity:
        entity.latest_revision = revision
        entity.has_unpublished_changes = True
        entity.draft_revision = cur.draft_revision + 1
        entity.save(update_fields=["latest_revision", "has_unpublished_changes", "draft_revision"])
    return revision


def check_draft_schema(changed):
    report = legacy.Report()
    for key, value in changed.items():
        if value is None:
            continue
        definition = key.capitalize() if key in METADATA else value.get("type", "").capitalize()
        if definition not in legacy.SCHEMA["$defs"]:
            report.errors.append(f"{key}: Ismeretlen tartalomtípus.")
            continue
        legacy.bad_values(value, key, report)
        legacy.schema_errors(value, definition, key, report)
        if key == "curriculum" and GRAPH_KEY in value:
            schema = json.loads((legacy.HERE / "schema" / "learning-graph.schema.json").read_text())
            validator = jsonschema.Draft202012Validator(
                schema, format_checker=jsonschema.FormatChecker()
            )
            report.errors.extend(error.message for error in validator.iter_errors(value[GRAPH_KEY]))
    if report.errors:
        raise ValidationError({"document": report.errors})
    return report.warnings


def advance(cur):
    cur.draft_revision += 1
    cur.save(update_fields=["draft_revision"])


def replacement_snapshot(cur, replacements):
    """Read only the immutable heads being replaced. Older imports may lack heads."""
    ids = {identity(cur.code, e["type"] + "/" + e["id"]) for e in replacements}
    rows = m.CurriculumEntity.objects.filter(curriculum=cur, pk__in=ids).select_related(
        "latest_revision"
    )
    entities = []
    for row in rows:
        if (
            not row.latest_revision_id
            or not row.latest_revision.content
            or (row.retired_at is not None and not row.has_unpublished_changes)
        ):
            return editing_document(cur), None
        entities.append(row.latest_revision.content)
    root = {"id": cur.code}
    if any(e["type"] == "strand" for e in entities):
        # A7 depends on membership in the draft's top-level strand list.
        head = latest_for(cur, "curriculum")
        if not head or not head.content:
            return editing_document(cur), None
        root["strands"] = head.content.get("strands", [])
    snapshot = {"curriculum": root, "entities": entities, "vocabularies": {}}
    legacy.strip_legacy_goal_types(snapshot)
    return snapshot, ids


def validate_draft(cur, before_document, document, changed, action, *, full_document):
    warnings = check_draft_schema(changed)
    documents.canonicalize_graph(document)
    if action != "restore":
        documents.validate_retired_outcomes(
            cur, document, "editor", documents.reference_keys(before_document)
        )
    # Cross-document checks require the full candidate and run at publication.
    if full_document:
        try:
            warnings.extend(documents.validate_document(document))
        except ValidationError as exc:
            warnings.extend("Közzététel előtt: " + error for error in exc.messages)
    return warnings


@transaction.atomic
def save_draft(
    cur,
    document=None,
    *,
    replacements=None,
    base_revision,
    author=None,
    action="draft",
    message="",
    source=None,
    force_keys=(),
    only_entity=None,
):
    cur = lock_draft(cur, base_revision, only_entity=only_entity)
    entity_ids = None
    if replacements is None:
        before_document = editing_document(cur)
    else:
        before_document, entity_ids = replacement_snapshot(cur, replacements)
        document = copy.deepcopy(before_document)
        documents.replace_entities(replacements, document)
    before = objects(before_document)
    documents.reopen_changed_reviews(cur, document, entity_ids)
    after = objects(document)
    if len(after) != len(document["entities"]) + len(METADATA):
        raise ValidationError({"document": "Ismétlődő elem azonosító."})
    if document["curriculum"]["id"] != cur.code:
        raise ValidationError({"curriculum": "A kurikulumazonosító nem változtatható."})
    changed = {
        key: after.get(key)
        for key in dict.fromkeys([*after, *before])
        if before.get(key) != after.get(key)
    }
    if source:
        changed[source.object_type] = after[source.object_type]
    for key in force_keys:
        changed[key] = after[key]
    warnings = validate_draft(
        cur, before_document, document, changed, action, full_document=entity_ids is None
    )
    for key, value in changed.items():
        save_snapshot(cur, key, value, author=author, action=action, message=message, source=source)
    if changed:
        advance(cur)
        from .tasks import refresh_tasks

        refresh_tasks(cur, document, entity_ids=entity_ids)
    return cur, warnings


def ensure_no_draft_collision(cur, before, after):
    pending = pending_revisions(cur)
    old = objects(before) if before else {}
    new = objects(after)
    if any(old.get(key) != new.get(key) for key in pending):
        raise ValidationError(
            {"draft": "Az élő módosítás közös piszkozatot érint. Előbb oldd fel a piszkozatot."}
        )


def record_publication(
    cur, before, after, *, author, message, publish_keys=None, unpublish_keys=()
):
    old = objects(before) if before else {}
    new = objects(after)
    selected = (
        set(publish_keys)
        if publish_keys is not None
        else {key for key in old.keys() | new.keys() if old.get(key) != new.get(key)}
    )
    now = timezone.now()
    for key in selected | set(unpublish_keys):
        entity = entity_for(cur, key)
        prior = latest_for(cur, key)
        value = new.get(key)
        live = key not in unpublish_keys and value is not None and not value.get("x-bps-draft")
        if not live and prior and prior.pending:
            value = prior.content
        revision = new_revision(
            cur,
            key,
            value,
            author=author,
            action="publish" if live else "unpublish",
            prior=prior,
            source=prior if prior and prior.pending else None,
            message=message,
            published_revision=cur.revision,
            pending=not live,
        )
        if entity:
            entity.latest_revision = revision
            entity.has_unpublished_changes = not live and value is not None
            entity.live = live
            entity.draft_revision = cur.draft_revision + 1
            if live:
                entity.live_revision = revision
                entity.last_published_at = now
                entity.first_published_at = entity.first_published_at or now
            entity.save(
                update_fields=[
                    "latest_revision",
                    "has_unpublished_changes",
                    "live",
                    "draft_revision",
                    "live_revision",
                    "first_published_at",
                    "last_published_at",
                ]
            )
    advance(cur)


def declared_references(value):
    refs = set()
    if not value:
        return refs
    for holder, field, kind in legacy.ref_values(value):
        refs.update(f"{kind}/{slug}" for slug in legacy.ids_in(holder[field]))
    if value.get("replaces"):
        refs.add(f"{value['type']}/{value['replaces']}")
    for group in legacy.outcome_lists(value):
        for outcome in group:
            refs.update(outcome.get("supports", []))
    for prior in value.get("priorKnowledge", []):
        if prior.get("ref"):
            refs.add(prior["ref"])
    for item in value.get(GRAPH_KEY, {}).get("relations", []):
        refs.update(item[field] for field in ("source", "target"))
    for item in value.get(GRAPH_KEY, {}).get("placements", []):
        refs.add(item["outcome"])
    return refs | wikilink_references(value)


def wikilink_references(value):
    refs = set()
    for raw in legacy.LINK.findall(legacy.CODE.sub("", json.dumps(value, ensure_ascii=False))):
        link = legacy.GOOD_LINK.match(raw)
        if link:
            base = link.group(3) or f"{link.group(1)}/{link.group(2)}"
            refs.add(base + (f"#{link.group(4)}" if link.group(4) else ""))
    return refs


def placed_outcomes(root, owner):
    return [
        item
        for item in root.get(GRAPH_KEY, {}).get("placements", [])
        if item["outcome"].partition("#")[0] == owner
    ]


def needs_vocabulary(value, vocabulary):
    stages = {item["stage"] for item in value.get("stageOutcomes", [])}
    stages.update(
        item["stage"]
        for item in value.get(GRAPH_KEY, {}).get("placements", [])
        if item.get("stage")
    )
    frameworks = {item["framework"] for item in value.get("alignments", [])}
    return bool(
        stages - vocabulary.get("stages", {}).keys()
        or frameworks - vocabulary.get("frameworks", {}).keys()
    )


def required_for(key, old, new, live_refs, unpublished):
    references = declared_references(new[key])
    dependencies = {ref.partition("#")[0] for ref in references - live_refs}
    introduced = (
        references if key in unpublished else references - declared_references(old.get(key))
    )
    dependencies.update(
        ref.partition("#")[0] for ref in introduced if ref.partition("#")[0] in unpublished
    )
    # A new strand's parent must list it, including in the subject tree.
    if key.startswith("strand/") and key not in old:
        slug = key.split("/", 1)[1]
        dependencies.update(
            parent
            for parent, value in new.items()
            if slug in value.get("subStrands", [])
            or parent == "curriculum"
            and slug in value.get("strands", [])
        )
    if key not in METADATA and placed_outcomes(old["curriculum"], key) != placed_outcomes(
        new["curriculum"], key
    ):
        dependencies.add("curriculum")
    if needs_vocabulary(new[key], old["vocabularies"]):
        dependencies.add("vocabularies")
    return dependencies


def publication_dependencies(live, old, new, selected, pending, unpublished):
    required = set()
    live_refs = documents.reference_keys(live)
    while True:
        dependencies = set()
        for key in selected | required:
            dependencies.update(required_for(key, old, new, live_refs, unpublished))
        dependencies &= new.keys()
        dependencies &= pending.keys()
        dependencies -= selected | required
        if not dependencies:
            return required
        required.update(dependencies)


def publication_candidate(cur, references, visibility, *, visibilities=None, live=None):
    """`visibility` is for items that were never published. Without `visibilities`
    (older clients) it also overrides every selected item; with it, the others
    keep their own audience unless the mapping names a new one for them.
    """
    if live is None:
        live = documents.raw_document(cur)
    pending = pending_revisions(cur)
    draft = overlay(live, {key: value.content for key, value in pending.items()})
    old, new = objects(live), objects(draft)
    selected = set(references)
    if not selected or any(key not in new for key in selected):
        raise ValidationError({"references": "Válassz létező piszkozatot vagy elemet."})
    unpublished = {
        f"{kind}/{slug}"
        for kind, slug in m.CurriculumEntity.objects.filter(
            curriculum=cur,
            live=False,
            live_revision__isnull=True,
            has_unpublished_changes=True,
        ).values_list("kind", "slug")
    }
    required = publication_dependencies(live, old, new, selected, pending, unpublished)
    changes = {
        key: copy.deepcopy(value) for key, value in new.items() if key in selected | required
    }
    current = {
        f"{kind}/{slug}": audience
        for kind, slug, audience in m.CurriculumEntity.objects.filter(curriculum=cur).values_list(
            "kind", "slug", "visibility"
        )
    }
    audiences = []
    for key, value in changes.items():
        if key in METADATA:
            continue
        if visibilities is not None:
            chosen = visibilities.get(key, visibility if key in unpublished else current.get(key))
        else:
            chosen = (
                visibility if key in selected or key in unpublished else value.get("visibility")
            )
        if chosen:
            value["visibility"] = chosen
        else:
            value.pop("visibility", None)
        if key in selected or key in unpublished:
            value.pop("x-bps-draft", None)
        audiences.append(
            {
                "reference": key,
                "visibility": chosen or "public",
                "previous": None if key in unpublished else current.get(key) or "public",
            }
        )
    candidate = overlay(live, changes)
    parents = defaultdict(list)
    for entity in candidate["entities"]:
        if entity["type"] == "unit":
            for lesson in legacy.ids_in(entity.get("lessons", [])):
                parents["lesson/" + lesson].append("unit/" + entity["id"])
    shared = [
        {"reference": key, "modules": modules}
        for key, modules in parents.items()
        if key in changes and len(modules) > 1
    ]
    return candidate, {
        "references": sorted(changes),
        "dependencies": sorted(required),
        "shared_lessons": shared,
        "audiences": sorted(audiences, key=lambda item: item["reference"]),
        "errors": [],
    }


@transaction.atomic
def publish(
    cur,
    *,
    base_revision,
    references,
    visibility,
    author,
    visibilities=None,
    message="",
    dry_run=False,
):
    cur = lock_draft(cur, base_revision)
    live = documents.raw_document(cur)
    candidate, result = publication_candidate(
        cur, references, visibility, visibilities=visibilities, live=live
    )
    if dry_run:
        try:
            warnings = documents.validate_document(candidate)
        except ValidationError as exc:
            result["errors"] = exc.messages
            warnings = []
        return cur, result, warnings
    cur, warnings = documents.commit_document(
        candidate,
        base_revision=cur.revision,
        author=author,
        origin="publish",
        message=message,
        publish_keys=result["references"],
        locked_before=live,
    )
    return cur, result, warnings


@transaction.atomic
def unpublish(cur, *, base_revision, references, author, message=""):
    cur = lock_draft(cur, base_revision)
    if not references or any(
        key in METADATA or not (entity := entity_for(cur, key)) or not entity.live
        for key in references
    ):
        raise ValidationError({"references": "Csak közzétett elem vonható vissza."})
    return documents.commit_document(
        documents.raw_document(cur),
        base_revision=cur.revision,
        author=author,
        origin="publish",
        message=message,
        publish_keys=[],
        unpublish_keys=references,
    )


@transaction.atomic
def discard(cur, *, base_revision, references, author, message=""):
    cur = lock_draft(cur, base_revision)
    live = objects(documents.raw_document(cur))
    for key in references:
        entity = entity_for(cur, key)
        if key not in live or (key not in METADATA and (not entity or not entity.live)):
            raise ValidationError({"references": "Csak közzétett elem piszkozata vethető el."})
        prior = latest_for(cur, key)
        revision = new_revision(
            cur,
            key,
            live[key],
            author=author,
            action="discard",
            prior=prior,
            message=message,
            source=entity.live_revision if entity else None,
        )
        if entity:
            entity.latest_revision = revision
            entity.has_unpublished_changes = False
            entity.draft_revision = cur.draft_revision + 1
            entity.save(
                update_fields=["latest_revision", "has_unpublished_changes", "draft_revision"]
            )
    advance(cur)
    from .tasks import refresh_tasks

    refresh_tasks(cur, editing_document(cur))
    return cur, []


def restore(cur, revision, *, base_revision, author, message=""):
    if revision.content is None:
        raise ValidationError({"revision": "Ez a revízió nem tartalmaz visszaállítható tartalmat."})
    document = overlay(editing_document(cur), {revision.object_type: revision.content})
    return save_draft(
        cur,
        document,
        base_revision=base_revision,
        author=author,
        action="restore",
        message=message,
        source=revision,
    )


def draft_authors(cur):
    """Who saved each object since it was last published or its draft was discarded."""
    rows = m.EntityRevision.objects.filter(curriculum=cur)
    settled = dict(
        rows.filter(action__in=["initial", "publish", "discard"])
        .values_list("object_type")
        .annotate(last=Max("id"))
    )
    authors = defaultdict(list)
    for key, name, last in (
        rows.filter(author__isnull=False)
        .exclude(action__in=["initial", "publish", "unpublish", "discard"])
        .values_list("object_type", "legacy_author")
        .annotate(last=Max("id"))
        .order_by("last")
    ):
        if last > settled.get(key, 0):
            authors[key].append(name)
    return authors


def summary(cur):
    values = {}
    authors = draft_authors(cur)
    entities = (
        m.CurriculumEntity.objects.filter(curriculum=cur)
        .exclude(retired_at__isnull=False, has_unpublished_changes=False)
        .annotate(saved_at=F("latest_revision__created_at"))
    )
    for entity in entities:
        values[f"{entity.kind}/{entity.slug}"] = {
            "live": entity.live,
            "visibility": entity.visibility or "public",
            "latest_revision": entity.latest_revision_id,
            "live_revision": entity.live_revision_id,
            "has_unpublished_changes": entity.has_unpublished_changes,
            "changed_by": authors.get(f"{entity.kind}/{entity.slug}", []),
            "saved_at": entity.saved_at,
        }
    for key, revision in latest_metadata(cur).items():
        live = (
            m.EntityRevision.objects.filter(curriculum=cur, object_type=key, action="publish")
            .order_by("-id")
            .first()
        )
        values[key] = {
            "live": True,
            "visibility": None,
            "latest_revision": revision.pk if revision else None,
            "live_revision": live.pk if live else None,
            "has_unpublished_changes": bool(revision and revision.pending),
            "changed_by": authors.get(key, []),
            "saved_at": revision.created_at if revision else None,
        }
    return values


def sittings(rows):
    """Newest first: consecutive draft saves of one author become one entry.

    The editor saves by itself every few seconds. Every snapshot stays in the
    database and restorable by id; only the list is shortened.
    """
    groups = []
    for row in rows:
        previous = groups[-1][-1] if groups else None
        if (
            previous
            and previous["action"] == row["action"] == "draft"
            and previous["legacy_author"] == row["legacy_author"]
            and not previous["message"]
            and not row["message"]
            and previous["created_at"] - row["created_at"] <= SITTING
        ):
            groups[-1].append(row)
        else:
            groups.append([row])
    return groups


def history(cur, key):
    state = summary(cur).get(key, {})
    rows = m.EntityRevision.objects.filter(curriculum=cur, object_type=key)
    groups = sittings(
        rows.order_by("-id").values("id", "action", "legacy_author", "message", "created_at")
    )
    # Only the shown snapshots are loaded, not the content of every save.
    shown = rows.in_bulk([group[0]["id"] for group in groups])
    return [
        {
            "id": revision.pk,
            "action": revision.action,
            "created_at": revision.created_at.isoformat(),
            "author": revision.legacy_author,
            "message": revision.message,
            "content": revision.content,
            "latest": state.get("latest_revision") == revision.pk,
            "live": state.get("live_revision") == revision.pk and state.get("live"),
            "published_revision": revision.published_revision,
            "saves": len(group),
        }
        for group in groups
        for revision in [shown[group[0]["id"]]]
    ]
