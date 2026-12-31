"""Curriculum revisions, lossless import/export, visibility and learning graph."""

import copy
import hashlib
import json
import re
import uuid
from collections import defaultdict

import jsonschema
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from curriculum.formats import legacy
from curriculum.formats.storage import GRAPH_KEY, DocumentRows, RowDocument, identity
from curriculum.models import content as m
from curriculum.models.learning import LearningPlacement, LearningRelation


class RevisionConflict(Exception):
    def __init__(self, revision: int) -> None:
        self.revision = revision
        super().__init__("A kurikulum közben megváltozott. Hasonlítsd össze a változatokat.")


def digest(value):
    return hashlib.sha256(
        json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest()


def graph_export(cur, registry=None):
    models = registry or m
    relation_model = registry.LearningRelation if registry else LearningRelation
    placement_model = registry.LearningPlacement if registry else LearningPlacement
    refs = {
        str(r.pk): r.reference_key
        for r in models.CurriculumReference.objects.filter(curriculum=cur)
    }
    outcome_keys = {
        o.pk: o.owner_key + "#" + o.local_id
        for o in models.CurriculumOutcome.objects.filter(curriculum=cur, retired_at=None)
    }
    relations = [
        {
            "id": str(r.pk),
            "source": refs[str(r.source_id)],
            "target": refs[str(r.target_id)],
            "relation": r.relation,
            "rationale": r.rationale,
            "reviewed": r.reviewed,
        }
        for r in relation_model.objects.filter(curriculum=cur).order_by("pk")
    ]
    placements = [
        {
            "id": str(p.pk),
            "outcome": outcome_keys[p.outcome_id],
            "stage": p.stage.key if p.stage_id else None,
            "yearGroups": p.year_groups,
            "depth": p.depth,
            "rationale": p.rationale,
        }
        for p in placement_model.objects.filter(outcome__curriculum=cur)
        .select_related("stage")
        .order_by("pk")
    ]
    return {"version": 1, "relations": relations, "placements": placements}


def raw_document(cur, registry=None):
    document = (RowDocument(cur, registry) if registry else RowDocument(cur)).export()
    legacy.strip_legacy_goal_types(document)
    graph = graph_export(cur, registry)
    if graph["relations"] or graph["placements"] or GRAPH_KEY in cur.present_fields:
        document["curriculum"][GRAPH_KEY] = graph
    return document


def public_document(document, extra_hidden=frozenset(), *, include_internal=False):
    # The proven legacy visibility projection also handles multiple parents,
    # resources and hidden wikilinks. The learning extension needs its own filter.
    extra_hidden = set(extra_hidden) | {
        (e["type"], e["id"]) for e in document["entities"] if e.get("x-bps-draft")
    }
    result = legacy.public_only(document, extra_hidden, include_internal)
    result["curriculum"].pop("responsibilities", None)
    visible = reference_keys(result)
    graph = result["curriculum"].get(GRAPH_KEY)
    if graph:
        graph["relations"] = [
            r for r in graph["relations"] if r["source"] in visible and r["target"] in visible
        ]
        graph["placements"] = [p for p in graph["placements"] if p["outcome"] in visible]
    for owner in (result["curriculum"], *result["entities"]):
        for outcomes in legacy.outcome_lists(owner):
            for outcome in outcomes:
                outcome.pop("x-bps-note", None)
    # Internal editorial provenance is not a public identity/verification API.
    for entity in result["entities"]:
        provenance = entity.get("provenance")
        if provenance:
            provenance.pop("reviewedBy", None)
            provenance.pop("reviewedOn", None)
            provenance.pop("note", None)
            provenance.pop("unreviewedFields", None)
    return result


def live_document(cur, *, internal=False, document=None):
    if document is None:
        document = raw_document(cur)
    hidden = set(
        m.CurriculumEntity.objects.filter(curriculum=cur, live=False).values_list("kind", "slug")
    )
    return public_document(document, hidden, include_internal=internal)


def export_document(cur, internal=False):
    # Trusted import/maintenance commands need the normalized, unfiltered rows.
    return raw_document(cur) if internal else live_document(cur)


def scoped_document(cur, scope):
    if scope == "preview":
        from .revisions import editing_document

        return editing_document(cur)
    return live_document(cur, internal=True) if scope == "internal" else export_document(cur)


# Visibility and parent links live in different tables. Every content write
# bumps the curriculum revision in the same transaction that writes them, so
# comparing the revision before and after a projection detects a torn read.
SNAPSHOT_ATTEMPTS = 3


def _revisions(curriculum_ids):
    return dict(
        m.CurriculumDefinition.objects.filter(pk__in=curriculum_ids).values_list("pk", "revision")
    )


def public_entity_counts(curriculum_ids):
    """Count the entities ``public_document`` would keep, without exporting them.

    Mirrors ``legacy.hidden_entities``: internal entities are hidden, and a strand,
    unit or lesson is hidden when every parent that lists it is hidden. Catalog
    listings must not build the whole document just to report a count. The
    visibility rows and the parent links are read in one verified revision.
    """
    ids = list(curriculum_ids)
    if not ids:
        return {}
    for _ in range(SNAPSHOT_ATTEMPTS):
        before = _revisions(ids)
        counts = _count_public_entities(ids)
        if _revisions(ids) == before:
            return counts
    # A sustained write rate exhausted the optimistic attempts: hold the rows
    # writers lock before touching content tables, then count without races.
    with transaction.atomic():
        list(m.CurriculumDefinition.objects.select_for_update().filter(pk__in=ids))
        return _count_public_entities(ids)


def _count_public_entities(curriculum_ids):
    rows = list(
        m.CurriculumEntity.objects.filter(
            curriculum_id__in=curriculum_ids, retired_at__isnull=True
        ).values_list("curriculum_id", "id", "visibility", "live")
    )
    by_curriculum = {}
    entity_ids = set()
    for curriculum_id, entity_id, visibility, live in rows:
        by_curriculum.setdefault(curriculum_id, {})[entity_id] = visibility if live else "internal"
        entity_ids.add(entity_id)
    parents = _listed_by(entity_ids)
    return {
        curriculum_id: len(values) - len(_hidden_entity_ids(values, parents))
        for curriculum_id, values in by_curriculum.items()
    }


def public_entity_headers(cur, limit=100):
    """Visible entity names for the server-rendered no-JS fallback."""
    for _ in range(SNAPSHOT_ATTEMPTS):
        before = _revisions([cur.pk])
        listed = _public_entity_headers(cur, limit)
        if _revisions([cur.pk]) == before:
            return listed
    with transaction.atomic():
        m.CurriculumDefinition.objects.select_for_update().filter(pk=cur.pk).first()
        return _public_entity_headers(cur, limit)


def _public_entity_headers(cur, limit):
    rows = list(
        m.CurriculumEntity.objects.filter(curriculum=cur, retired_at__isnull=True)
        .order_by("position", "slug")
        .values_list("id", "kind", "slug", "name", "visibility", "live")
    )
    values = {
        entity_id: visibility if live else "internal"
        for entity_id, _, _, _, visibility, live in rows
    }
    hidden = _hidden_entity_ids(values, _listed_by(values))
    listed = [
        {"owner": kind + "/" + slug, "name": name}
        for entity_id, kind, slug, name, _, _ in rows
        if entity_id not in hidden
    ]
    return listed[:limit] if limit else listed


def _listed_by(entity_ids):
    """Parent links used by ``legacy.hidden_entities``."""
    parents = {}
    if not entity_ids:
        return parents
    for child_id, parent_id in m.StrandChild.objects.filter(parent_id__in=entity_ids).values_list(
        "child_id", "parent_id"
    ):
        parents.setdefault(child_id, set()).add(parent_id)
    for unit_id, programme_id in m.ProgrammeUnit.objects.filter(
        programme_id__in=entity_ids
    ).values_list("unit_id", "programme_id"):
        parents.setdefault(unit_id, set()).add(programme_id)
    for unit_id, programme_id in m.Unit.objects.filter(programme_id__in=entity_ids).values_list(
        "pk", "programme_id"
    ):
        parents.setdefault(unit_id, set()).add(programme_id)
    for lesson_id, unit_id in (
        m.UnitLessonSlot.objects.filter(unit_id__in=entity_ids, is_placeholder=False)
        .exclude(lesson_id__isnull=True)
        .values_list("lesson_id", "unit_id")
    ):
        parents.setdefault(lesson_id, set()).add(unit_id)
    return parents


def _hidden_entity_ids(values, parents):
    hidden = {entity_id for entity_id, visibility in values.items() if visibility == "internal"}
    changed = True
    while changed:
        changed = False
        for entity_id in values.keys() - hidden:
            listing = parents.get(entity_id)
            if listing and listing <= hidden:
                hidden.add(entity_id)
                changed = True
    return hidden


def reference_keys(document):
    root = document["curriculum"]
    keys = {
        "curriculum",
        *("curriculum#" + area["id"] for area in root.get("competencyAreas", [])),
    }
    keys.update("curriculum#" + o["id"] for group in legacy.outcome_lists(root) for o in group)
    for entity in document["entities"]:
        key = entity["type"] + "/" + entity["id"]
        keys.add(key)
        for outcomes in legacy.outcome_lists(entity):
            keys.update(key + "#" + o["id"] for o in outcomes)
    return keys


def check_cycles(edges, label):
    graph = {}
    for source, target in edges:
        graph.setdefault(source, []).append(target)
    visiting, visited = set(), set()

    def visit(node):
        if node in visiting:
            raise ValidationError({"learningGraph": f"Kör van a {label} kapcsolatokban: {node}"})
        if node in visited:
            return
        visiting.add(node)
        for target in graph.get(node, []):
            visit(target)
        visiting.remove(node)
        visited.add(node)

    for node in graph:
        visit(node)


def validate_relation(link, refs):
    source, target, relation = (link[k] for k in ["source", "target", "relation"])
    if (
        any(
            key not in refs or not ("#" in key or key.startswith("concept/"))
            for key in [source, target]
        )
        or source == target
    ):
        raise ValidationError({"learningGraph": "Hibás vagy önmagára mutató kapcsolat."})
    if relation == "usesConcept" and not (
        "#" in source and target.startswith("concept/") and "#" not in target
    ):
        raise ValidationError(
            {"learningGraph": "A fogalomkapcsolat eredményből fogalomra mutasson."}
        )
    if relation == "progressesTo" and not ("#" in source and "#" in target):
        raise ValidationError({"learningGraph": "A fejlődési út két eredményt kapcsol össze."})
    return source, target, relation


def validate_placement(place, refs, stages):
    key = place["outcome"]
    years, stage = place.get("yearGroups", []), place.get("stage")
    if key not in refs or "#" not in key:
        raise ValidationError({"learningGraph": "Az elhelyezés létező eredményhez tartozzon."})
    if (stage and stage not in stages) or (not stage and not years):
        raise ValidationError({"learningGraph": "Adj meg érvényes szakaszt vagy évfolyamot."})
    return key, stage, tuple(sorted(years)), place["depth"]


def unique_graph_items(items, get_key):
    keys, ids = set(), set()
    for item in items:
        key = get_key(item)
        if key in keys:
            raise ValidationError({"learningGraph": "Ismétlődő tanulási kapcsolat/elhelyezés."})
        keys.add(key)
        if "id" in item:
            uid = str(uuid.UUID(item["id"]))
            if uid in ids:
                raise ValidationError({"learningGraph": "Ismétlődő azonosító."})
            ids.add(uid)
    return keys


def validate_graph(document):
    graph = document["curriculum"].get(GRAPH_KEY, {"version": 1, "relations": [], "placements": []})
    schema = json.loads((legacy.HERE / "schema" / "learning-graph.schema.json").read_text())
    validator = jsonschema.Draft202012Validator(schema, format_checker=jsonschema.FormatChecker())
    errors = [
        f"{'/'.join(map(str, error.path))}: {error.message}"
        for error in validator.iter_errors(graph)
    ]
    if errors:
        raise ValidationError({"learningGraph": errors})
    refs = reference_keys(document)
    relations = unique_graph_items(graph["relations"], lambda item: validate_relation(item, refs))
    for kind, label in [
        ("requires", "szükséges előfeltételi"),
        ("progressesTo", "fejlődési"),
    ]:
        check_cycles([(s, t) for s, t, r in relations if r == kind], label)
    stages = document.get("vocabularies", {}).get("stages", {})
    areas = {
        "curriculum#" + area["id"] for area in document["curriculum"].get("competencyAreas", [])
    }
    placeable = refs - areas
    unique_graph_items(
        graph["placements"], lambda item: validate_placement(item, placeable, stages)
    )
    return graph


def canonicalize_graph(document):
    """Reserve deterministic graph identities before recording a snapshot."""
    graph = document["curriculum"].get(GRAPH_KEY, {})
    code = document["curriculum"]["id"]
    for item in graph.get("relations", []):
        if not item.get("id"):
            item["id"] = str(
                identity(
                    code,
                    "learning-link/" + digest([item[k] for k in ("source", "target", "relation")]),
                )
            )
    for item in graph.get("placements", []):
        if not item.get("id"):
            item["id"] = str(identity(code, "learning-placement/" + digest(item)))


def validate_document(document):
    if (
        not isinstance(document, dict)
        or not isinstance(document.get("curriculum"), dict)
        or not isinstance(document.get("entities"), list)
        or not isinstance(document.get("vocabularies"), dict)
    ):
        raise ValidationError(
            {"document": "Hiányzó vagy hibás curriculum, entities, vocabularies."}
        )
    if not re.fullmatch(r"0\.7(?:\.\d+)?", str(document.get("schemaVersion", ""))):
        raise ValidationError({"schemaVersion": "A támogatott alapséma 0.7."})
    report = legacy.Report()
    legacy.check(document, report)
    if report.errors or report.missing:
        raise ValidationError({"document": report.errors + report.missing})
    validate_graph(document)
    concepts = [
        (e["id"], e["broader"])
        for e in document["entities"]
        if e["type"] == "concept" and e.get("broader")
    ]
    check_cycles(concepts, "fogalmi hierarchia")
    public = public_document(document)
    public_report = legacy.Report()
    legacy.check(public, public_report)
    if public_report.errors or public_report.missing:
        raise ValidationError({"public": public_report.errors + public_report.missing})
    return report.warnings


def write_graph(cur, graph):
    refs = {r.reference_key: r for r in m.CurriculumReference.objects.filter(curriculum=cur)}
    for model, collection, scope in [
        (LearningRelation, graph["relations"], {"curriculum": cur}),
        (LearningPlacement, graph["placements"], {"outcome__curriculum": cur}),
    ]:
        for item in collection:
            if item.get("id") and model.objects.filter(pk=item["id"]).exclude(**scope).exists():
                raise ValidationError(
                    {"learningGraph": "Az azonosító másik kurikulumhoz tartozik."}
                )
    LearningRelation.objects.filter(curriculum=cur).delete()
    LearningPlacement.objects.filter(outcome__curriculum=cur).delete()
    for link in graph["relations"]:
        pk = (
            uuid.UUID(link["id"])
            if link.get("id")
            else identity(
                cur.code,
                "learning-link/" + digest([link["source"], link["target"], link["relation"]]),
            )
        )
        row = LearningRelation(
            id=pk,
            curriculum=cur,
            source=refs[link["source"]],
            target=refs[link["target"]],
            relation=link["relation"],
            rationale=link.get("rationale", ""),
            reviewed=link.get("reviewed", False),
        )
        row.full_clean()
        row.save()
    for place in graph["placements"]:
        pk = (
            uuid.UUID(place["id"])
            if place.get("id")
            else identity(cur.code, "learning-placement/" + digest(place))
        )
        row = LearningPlacement(
            id=pk,
            outcome=refs[place["outcome"]].outcome,
            stage=(
                m.PedagogicalStage.objects.get(curriculum=cur, key=place["stage"])
                if place.get("stage")
                else None
            ),
            year_groups=place.get("yearGroups", []),
            depth=place["depth"],
            rationale=place.get("rationale", ""),
        )
        row.full_clean()
        row.save()


def validate_retired_outcomes(cur, document, origin, existing=frozenset()):
    if origin == "editor":
        active_refs = reference_keys(document) - existing
        retired = m.CurriculumOutcome.objects.filter(curriculum=cur, retired_at__isnull=False)
        if any(row.owner_key + "#" + row.local_id in active_refs for row in retired):
            raise ValidationError(
                {
                    "outcomes": "Visszavont eredményazonosító nem használható újra. "
                    "Válassz új azonosítót vagy állítsd vissza a történetből."
                }
            )


def reopen_changed_reviews(cur, document, entity_ids=None):
    reviewed_fields = defaultdict(list)
    reviews = m.FieldReview.objects.filter(entity__entity__curriculum=cur, status="reviewed")
    if entity_ids is not None:
        reviews = reviews.filter(entity_id__in=entity_ids)
    for review in reviews:
        reviewed_fields[review.entity_id].append(review)
    for entity in document["entities"]:
        entity_id = identity(cur.code, entity["type"] + "/" + entity["id"])
        for review in reviewed_fields[entity_id]:
            if digest(entity.get(review.field_name)) != review.reviewed_value_hash:
                provenance = entity.setdefault("provenance", {"origin": "human"})
                pending = provenance.setdefault("unreviewedFields", [])
                if review.field_name not in pending:
                    pending.append(review.field_name)


def write_publication_rows(cur, document, before, publish_keys):
    graph = validate_graph(document)
    # Existing unaffected graph rows already satisfy validation and keep their identities.
    graph_unchanged = (
        publish_keys is not None
        and before is not None
        and before["curriculum"].get(GRAPH_KEY, {"version": 1, "relations": [], "placements": []})
        == graph
    )
    # Removed placements must not hold a deleted pedagogical stage.
    if not graph_unchanged:
        LearningPlacement.objects.filter(outcome__curriculum=cur).exclude(
            pk__in=[p["id"] for p in graph["placements"] if p.get("id")]
        ).delete()
    cur = DocumentRows(document).write()
    if not graph_unchanged:
        write_graph(cur, graph)
    from .responsibilities import bind_people

    bind_people(cur)
    return cur


def refresh_publication_projections(cur, changed_keys, publish_keys, unpublish_keys, author):
    from . import revisions
    from .tasks import refresh_tasks

    # Share the persisted snapshot between editorial and public projections.
    persisted = raw_document(cur)
    draft = revisions.overlay(
        persisted, {key: value.content for key, value in revisions.pending_revisions(cur).items()}
    )
    task_keys = changed_keys | set(publish_keys or ()) | set(unpublish_keys)
    if publish_keys is not None and task_keys.isdisjoint(revisions.METADATA):
        # Task rules depend on the owning entity and root metadata, not on unrelated
        # entities. Include explicit publication keys even when their values match.
        draft["entities"] = [
            entity
            for entity in draft["entities"]
            if f'{entity["type"]}/{entity["id"]}' in task_keys
        ]
        refresh_tasks(cur, draft, entity_ids={identity(cur.code, key) for key in task_keys})
    else:
        refresh_tasks(cur, draft)
    from curriculum.models import PublicationText

    from .publications import schedule_publications

    if (
        cur.code == "BPS-JOLLET"
        or PublicationText.objects.filter(curriculum=cur, automatic=True).exists()
    ):
        schedule_publications(cur, live_document(cur, document=persisted), requested_by=author)


@transaction.atomic
def commit_document(
    document,
    *,
    base_revision,
    author=None,
    origin="editor",
    message="",
    publish_keys=None,
    unpublish_keys=(),
    locked_before=None,
):
    from . import revisions

    warnings = validate_document(document)
    canonicalize_graph(document)
    code = document["curriculum"]["id"]
    cur, created = m.CurriculumDefinition.objects.get_or_create(
        code=code,
        defaults={
            "id": identity(code, "curriculum"),
            "name": document["curriculum"]["name"],
        },
    )
    cur = m.CurriculumDefinition.objects.select_for_update().get(pk=cur.pk)
    revision = cur.revision
    if type(base_revision) is not int or base_revision != revision:
        raise RevisionConflict(revision)
    # Publication already read the live snapshot while holding the same row lock.
    before = locked_before
    if before is None and not created:
        before = export_document(cur, internal=True)
    validate_retired_outcomes(cur, document, origin)
    if before != document:
        reopen_changed_reviews(cur, document)
    if publish_keys is None:
        revisions.ensure_no_draft_collision(cur, before, document)
    cur = write_publication_rows(cur, document, before, publish_keys)
    revision += 1
    now = timezone.now()
    cur.revision, cur.updated_at = revision, now
    cur.save(update_fields=["revision", "updated_at"])
    change_set = m.ContentChangeSet.objects.create(
        curriculum=cur,
        revision=revision,
        base_revision=base_revision,
        author=author,
        legacy_author=((author.get_full_name() or author.get_username()) if author else origin),
        origin=origin,
        message=message,
    )
    old = {e["type"] + "/" + e["id"]: e for e in before["entities"]} if before else {}
    new = {e["type"] + "/" + e["id"]: e for e in document["entities"]}
    changes = [
        (key, old.get(key), new.get(key))
        for key in sorted(old.keys() | new.keys())
        if old.get(key) != new.get(key)
    ]
    changes += [
        (
            "curriculum",
            before["curriculum"] if before else None,
            document["curriculum"],
        ),
        (
            "vocabularies",
            before["vocabularies"] if before else None,
            document["vocabularies"],
        ),
    ]
    records = []
    for key, prev, value in changes:
        if prev == value:
            continue
        object_id = identity(code, key)
        records.append(
            m.ContentChange(
                change_set=change_set,
                object_type=key,
                object_id=object_id,
                operation=("create" if prev is None else "retire" if value is None else "update"),
                before_value=prev,
                after_value=value,
                position=len(records),
            )
        )
        if "/" in key:
            m.CurriculumEntity.objects.filter(pk=object_id).update(
                revision=revision, updated_at=now
            )
    changed_keys = {record.object_type for record in records}
    for key in set(publish_keys or ()) | set(unpublish_keys):
        if key in changed_keys:
            continue
        previous = old.get(key) if "/" in key else before.get(key) if before else None
        records.append(
            m.ContentChange(
                change_set=change_set,
                object_type=key,
                object_id=identity(code, key),
                operation="unpublish" if key in unpublish_keys else "publish",
                before_value=previous,
                after_value=None if key in unpublish_keys else previous,
                position=len(records),
            )
        )
    m.ContentChange.objects.bulk_create(records)
    revisions.record_publication(
        cur,
        before,
        document,
        author=author,
        message=message,
        publish_keys=publish_keys,
        unpublish_keys=unpublish_keys,
    )
    refresh_publication_projections(cur, changed_keys, publish_keys, unpublish_keys, author)
    return cur, warnings


def attach_strand(document, strand, parent):
    root = document["curriculum"]
    if parent in (None, "", "curriculum"):
        root.setdefault("strands", []).append(strand["id"])
        strand.setdefault(legacy.STRAND_LEVEL, "pillar")
        return
    strands = {e["id"]: e for e in document["entities"] if e["type"] == "strand"}
    parent_type, _, slug = parent.partition("/")
    depth = legacy.strand_depths(root, strands).get(slug)
    if parent_type != "strand" or depth is None or depth + 1 >= len(legacy.STRAND_LEVELS):
        raise ValidationError(
            {"reference": "A szülő meglévő pillér vagy fejlesztési terület legyen."}
        )
    strands[slug].setdefault("subStrands", []).append(strand["id"])
    strand.setdefault(legacy.STRAND_LEVEL, legacy.STRAND_LEVELS[depth + 1])


def validate_entity_identity(payload, kind, slug):
    if not isinstance(payload, dict):
        raise ValidationError({"entity": "Az elem objektum legyen."})
    if payload.get("type") not in legacy.TYPES or not isinstance(payload.get("id"), str):
        raise ValidationError({"id": "Érvényes típus és azonosító szükséges."})
    if kind and (payload.get("type") != kind or payload.get("id") != slug):
        raise ValidationError({"id": "Az elem típusa és azonosítója nem változtatható."})


def replace_entity(old, payload):
    """Unknown extension fields are preserved by the UI and checked here as well."""
    payload = copy.deepcopy(payload)
    for key, value in old.items():
        if key.startswith("x-") and key not in payload:
            payload[key] = value
    # Omitting an extension keeps it; an explicit null removes it.
    for key in [k for k, v in payload.items() if k.startswith("x-") and v is None]:
        del payload[key]
    return payload


def edit_entities(cur, payloads, *, base_revision, author):
    """Replace several existing entities in one draft revision, or none of them."""
    from .revisions import save_draft

    for payload in payloads:
        validate_entity_identity(payload, None, None)
    return save_draft(cur, replacements=payloads, base_revision=base_revision, author=author)


def replace_entities(payloads, document):
    positions = {(e["type"], e["id"]): i for i, e in enumerate(document["entities"])}
    seen = set()
    for payload in payloads:
        key = (payload["type"], payload["id"])
        if key not in positions:
            raise ValidationError({"entity": "Nincs ilyen elem."})
        if key in seen:
            raise ValidationError({"entity": "Egy elem csak egyszer szerepelhet a mentésben."})
        seen.add(key)
        index = positions[key]
        document["entities"][index] = replace_entity(document["entities"][index], payload)


def edit_entity(cur, payload, *, base_revision, author, kind=None, slug=None, parent=None):
    from .revisions import editing_document, save_draft

    validate_entity_identity(payload, kind, slug)
    if kind:
        # Colleagues' automatic saves of other items must not reject this one.
        return save_draft(
            cur,
            replacements=[payload],
            base_revision=base_revision,
            author=author,
            only_entity=f"{kind}/{slug}",
        )

    document = editing_document(cur)
    values = document["entities"]
    if any(e["type"] == payload["type"] and e["id"] == payload["id"] for e in values):
        raise ValidationError({"id": "Ez az azonosító már foglalt."})
    payload = copy.deepcopy(payload)
    retired = m.CurriculumEntity.objects.filter(
        curriculum=cur,
        kind=payload.get("type"),
        slug=payload.get("id"),
        retired_at__isnull=False,
    ).exists()
    if retired:
        raise ValidationError({"id": "Visszavont azonosító nem használható újra."})
    payload.setdefault("visibility", "public")
    payload.setdefault("status", "draft")
    if payload.get("type") == "strand":
        attach_strand(document, payload, parent)
    values.append(payload)
    return save_draft(cur, document, base_revision=base_revision, author=author)
