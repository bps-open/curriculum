"""Lossless mapping between BPS curriculum documents and normalized Django rows.

The document is an interchange format, never the live storage mechanism. Rows
are prepared before writing, then reconciled within the caller's transaction.
"""

import copy
import json
import re
import uuid
from collections import defaultdict

from django.db.models import F
from django.utils import timezone

from curriculum.models import content as m

TYPES = {
    k: getattr(m, k.capitalize())
    for k in (
        "strand",
        "programme",
        "unit",
        "lesson",
        "activity",
        "concept",
        "tool",
        "thread",
    )
}
COMMON = {
    "name": "name",
    "status": "status",
    "participants": "participants",
    "visibility": "visibility",
    "altLabels": "alt_labels",
    "tags": "tags",
    "contributors": "contributors",
    "rights": "rights",
    "versionNote": "version_note",
    "dateModified": "source_modified_on",
    "source": "source",
    "body": "body",
}
ROOT = {
    "id": "code",
    "name": "name",
    "subtitle": "subtitle",
    "version": "content_version",
    "language": "language",
    "license": "default_license",
    "translationOf": "translation_of_code",
    "authors": "authors",
    "source": "source",
    "dateModified": "source_modified_on",
    "vision": "vision",
    "body": "body",
    "stageGoals": "legacy_stage_goals",
}
RELATIONS = {
    "concepts": "concept",
    "tools": "tool",
    "threads": "thread",
    "activities": "activity",
    "buildsTowards": "unit",
    "related": "concept",
}
GRAPH_KEY = "x-bps-learningGraph"


def camel(name):
    return re.sub(r"_([a-z])", lambda match: match[1].upper(), name)


def identity(code, key):
    return uuid.uuid5(uuid.NAMESPACE_URL, f"https://budapestschool.org/curriculum/{code}/{key}")


def metadata(value):
    return {
        "present_fields": list(value),
        "extensions": {k: copy.deepcopy(v) for k, v in value.items() if k.startswith("x-")},
    }


def field_map(model):
    return {
        camel(f.name): f.name
        for f in model._meta.fields
        if not f.is_relation
        and not f.primary_key
        and f.name not in {"extensions", "present_fields"}
    }


def scalars(model, value, mapping=None):
    return {
        column: copy.deepcopy(value.get(key))
        for key, column in (mapping or field_map(model)).items()
    }


def scoped(model, curriculum, registry=m):
    """Find a forward FK route to this curriculum; never cross a reverse relation."""
    ownership = {
        registry.PriorKnowledge: "unit__entity__curriculum",
        registry.CriterionOutcome: "criterion__entity__curriculum",
        registry.PhaseActivity: "phase__lesson__entity__curriculum",
        registry.SectionLesson: "section__unit__entity__curriculum",
        registry.StrandStageGoals: "stage__curriculum",
    }
    if model in ownership:
        return model.objects.filter(**{ownership[model]: curriculum})
    todo = [(model, "")]
    seen = set()
    while todo:
        current, prefix = todo.pop(0)
        if current in seen:
            continue
        seen.add(current)
        for f in current._meta.fields:
            if not f.is_relation:
                continue
            path = prefix + f.name
            if f.related_model is registry.CurriculumDefinition:
                return model.objects.filter(**{path: curriculum})
            if f.related_model._meta.app_label == "curriculum":
                todo.append((f.related_model, path + "__"))
    raise ValueError(f"No curriculum scope for {model.__name__}")


class DocumentRows:
    def __init__(self, document):
        self.document = document
        self.code = document["curriculum"]["id"]
        self.root_id = identity(self.code, "curriculum")
        self.rows = defaultdict(dict)
        self.entities = {f"{e['type']}/{e['id']}": e for e in document["entities"]}
        self.outcomes = {}
        self.previous_slots = defaultdict(list)
        for slot in (
            m.UnitLessonSlot.objects.filter(unit__entity__curriculum_id=self.root_id)
            .select_related("unit__entity", "lesson__entity")
            .order_by("position")
        ):
            if slot.is_placeholder:
                value = dict(slot.extensions, placeholder=True)
                if "sessionLabel" in slot.present_fields:
                    value["sessionLabel"] = slot.session_label
                if "note" in slot.present_fields:
                    value["note"] = slot.note
            else:
                value = slot.lesson.entity.slug
            self.previous_slots["unit/" + slot.unit.entity.slug].append((slot.pk, value))
        self.prepare()

    def key(self, value):
        return identity(self.code, value)

    def put(self, model, row_key, *, _pk=None, **values):
        pk = _pk or self.key(row_key)
        self.rows[model][pk] = values
        return pk

    def entity(self, kind, slug):
        return self.key(f"{kind}/{slug}") if slug else None

    def ref(self, key):
        base, _, local = key.partition("#")
        values = {
            "curriculum_id": self.root_id,
            "reference_key": key,
            "is_root": False,
            "entity_id": None,
            "outcome_id": None,
            "competency_area_id": None,
        }
        if local and key in self.outcomes:
            values["outcome_id"] = self.outcomes[key]
        elif base == "curriculum" and local:
            values["competency_area_id"] = self.key("competency/" + local)
        elif base == "curriculum":
            values["is_root"] = True
        else:
            if local:
                raise ValueError(f"Unknown outcome reference: {key}")
            values["entity_id"] = self.key(base)
        return self.put(m.CurriculumReference, "ref/" + key, **values)

    def prepare(self):
        cur = self.document["curriculum"]
        voc = self.document.get("vocabularies", {})
        root = scalars(m.CurriculumDefinition, cur, ROOT)
        root.update(
            metadata(cur),
            schema_version=self.document["schemaVersion"],
            vocabulary_labels=voc.get("rulerSkills"),
            tag_registry=voc.get("tags"),
            vocabulary_present_fields=list(voc),
            vocabulary_extensions={k: v for k, v in voc.items() if k.startswith("x-")},
        )
        root["extensions"].pop(GRAPH_KEY, None)
        self.put(m.CurriculumDefinition, "curriculum", **root)
        for pos, (key, value) in enumerate(voc.get("stages", {}).items()):
            self.put(
                m.PedagogicalStage,
                "stage/" + key,
                curriculum_id=self.root_id,
                key=key,
                position=pos,
                **scalars(
                    m.PedagogicalStage,
                    value,
                    {
                        "name": "name",
                        "yearGroups": "year_groups",
                        "summary": "summary",
                        "aim": "aim",
                    },
                ),
                **metadata(value),
            )
        for pos, (key, value) in enumerate(voc.get("frameworks", {}).items()):
            data = {
                k: v
                for k, v in scalars(m.ExternalFramework, value).items()
                if k not in {"key", "position"}
            }
            self.put(
                m.ExternalFramework,
                "framework/" + key,
                curriculum_id=self.root_id,
                key=key,
                position=pos,
                **data,
                **metadata(value),
            )
        for entity_position, (ekey, e) in enumerate(self.entities.items()):
            common = scalars(m.CurriculumEntity, e, COMMON)
            self.put(
                m.CurriculumEntity,
                ekey,
                curriculum_id=self.root_id,
                kind=e["type"],
                position=entity_position,
                slug=e["id"],
                replaces_id=self.entity(e["type"], e.get("replaces")),
                retired_at=None,
                **common,
                **metadata(e),
            )
            model = TYPES[e["type"]]
            details = scalars(model, e)
            # Forward/self references are filled after every identity exists.
            for key, target in {
                "programme": "programme",
                "broader": "concept",
                "alternativeTo": e["type"],
            }.items():
                column = {"alternativeTo": "alternative_to_id"}.get(key, key + "_id")
                if any(f.attname == column for f in model._meta.fields):
                    details[column] = self.entity(target, e.get(key))
            self.rows[model][self.key(ekey)] = details
        self.prepare_outcomes(cur)
        self.ref("curriculum")
        for ekey in self.entities:
            self.ref(ekey)
        for key in self.outcomes:
            self.ref(key)
        for pos, slug in enumerate(cur.get("strands", [])):
            self.put(
                m.CurriculumStrand,
                "root/strand/" + slug,
                curriculum_id=self.root_id,
                strand_id=self.entity("strand", slug),
                position=pos,
            )
        for pos, slug in enumerate(cur.get("programmes", [])):
            self.put(
                m.CurriculumProgramme,
                "root/programme/" + slug,
                curriculum_id=self.root_id,
                programme_id=self.entity("programme", slug),
                position=pos,
            )
        self.resources("curriculum", cur)
        self.responsibilities(cur)
        for ekey, e in self.entities.items():
            self.entity_children(ekey, e)

    def prepare_outcomes(self, cur):
        groups = []
        for pos, area in enumerate(cur.get("competencyAreas", [])):
            aid = self.put(
                m.CompetencyArea,
                "competency/" + area["id"],
                curriculum_id=self.root_id,
                local_id=area["id"],
                name=area["name"],
                description=area.get("description"),
                position=pos,
                retired_at=None,
                **metadata(area),
            )
            groups.append(
                (
                    "curriculum",
                    "competency:" + str(aid),
                    None,
                    aid,
                    None,
                    area.get("outcomes", []),
                )
            )
        for ekey, e in self.entities.items():
            for field in ["outcomes", "learningOutcomes"]:
                if field in e:
                    groups.append((ekey, field, self.key(ekey), None, None, e[field]))
        for ekey, e in [("curriculum", cur), *self.entities.items()]:
            strand_id = None if ekey == "curriculum" else self.key(ekey)
            for pos, group in enumerate(e.get("stageOutcomes", [])):
                sid = self.put(
                    m.StrandStageGoals,
                    ekey + "/stage/" + group["stage"],
                    strand_id=strand_id,
                    stage_id=self.key("stage/" + group["stage"]),
                    summary=group.get("summary"),
                    position=pos,
                    **metadata(group),
                )
                groups.append(
                    (
                        ekey,
                        "stage:" + str(self.key("stage/" + group["stage"])),
                        strand_id,
                        None,
                        sid,
                        group["outcomes"],
                    )
                )
        self.outcome_values = {}
        for owner, collection, entity, area, stage, values in groups:
            for pos, value in enumerate(values):
                key = owner + "#" + value["id"]
                oid = self.put(
                    m.CurriculumOutcome,
                    key,
                    curriculum_id=self.root_id,
                    owner_entity_id=entity,
                    competency_area_id=area,
                    strand_stage_id=stage,
                    owner_key=owner,
                    collection_key=collection,
                    local_id=value["id"],
                    text=value["text"],
                    chapter=value.get("chapter"),
                    kind=value.get("kind"),
                    position=pos,
                    retired_at=None,
                    **metadata(value),
                )
                self.outcomes[key] = oid
                self.outcome_values[oid] = value
        for oid, value in self.outcome_values.items():
            for pos, target in enumerate(value.get("supports", [])):
                self.put(
                    m.OutcomeSupport,
                    f"{oid}/supports/{target}",
                    outcome_id=oid,
                    target_id=self.ref(target),
                    position=pos,
                )

    def resources(self, owner, value):
        for pos, resource in enumerate(value.get("resources", [])):
            data = {
                k: v
                for k, v in scalars(m.CurriculumResource, resource).items()
                if k not in {"owner_key", "position"}
            }
            self.put(
                m.CurriculumResource,
                owner + f"/resource/{pos}",
                curriculum_id=self.root_id,
                entity_id=None if owner == "curriculum" else self.key(owner),
                owner_key=owner,
                position=pos,
                **data,
                **metadata(resource),
            )

    def responsibilities(self, cur):
        for pos, value in enumerate(cur.get("responsibilities", [])):
            years = value.get("yearGroups")
            scope = ",".join(map(str, sorted(years))) if years is not None else "*"
            key = f"responsibility/{value['strand']}/{scope}"
            rid = self.put(
                m.AreaResponsibility,
                key,
                curriculum_id=self.root_id,
                strand_id=self.entity("strand", value["strand"]),
                year_groups=years,
                scope_key=scope,
                note=value.get("note"),
                position=pos,
                **metadata(value),
            )
            for n, person in enumerate(value["people"]):
                self.put(
                    m.ResponsibilityPerson,
                    key + "/" + person,
                    responsibility_id=rid,
                    legacy_username=person,
                    position=n,
                )

    def entity_children(self, key, e):
        eid = self.key(key)
        for pos, target in enumerate(e.get("strands", [])):
            self.put(
                m.EntityStrand,
                key + "/strand/" + target,
                entity_id=eid,
                strand_id=self.entity("strand", target),
                position=pos,
            )
        for pos, target in enumerate(e.get("subStrands", [])):
            self.put(
                m.StrandChild,
                "strand/" + target + "/parent",
                parent_id=eid,
                child_id=self.entity("strand", target),
                position=pos,
            )
        for pos, target in enumerate(e.get("units", [])):
            self.put(
                m.ProgrammeUnit,
                key + "/unit/" + target,
                programme_id=eid,
                unit_id=self.entity("unit", target),
                position=pos,
            )
        for relation, kind in RELATIONS.items():
            for pos, target in enumerate(e.get(relation, [])):
                self.put(
                    m.EntityRelation,
                    key + "/" + relation + "/" + target,
                    source_id=eid,
                    relation=relation,
                    target_id=self.entity(kind, target),
                    position=pos,
                )
        self.slots(key, e)
        self.criteria(key, e)
        for pos, value in enumerate(e.get("priorKnowledge", [])):
            self.put(
                m.PriorKnowledge,
                key + f"/prior/{pos}",
                unit_id=eid,
                text=value.get("text"),
                target_id=self.ref(value["ref"]) if value.get("ref") else None,
                position=pos,
                **metadata(value),
            )
        for pos, phase in enumerate(e.get("phases", [])):
            data = {k: v for k, v in scalars(m.LessonPhase, phase).items() if k != "position"}
            pid = self.put(
                m.LessonPhase,
                key + f"/phase/{pos}",
                lesson_id=eid,
                position=pos,
                **data,
                **metadata(phase),
            )
            for n, activity in enumerate(phase.get("activities", [])):
                self.put(
                    m.PhaseActivity,
                    f"{pid}/activity/{activity}",
                    phase_id=pid,
                    activity_id=self.entity("activity", activity),
                    position=n,
                )
        for pos, value in enumerate(e.get("alignments", [])):
            data = {k: v for k, v in scalars(m.ExternalAlignment, value).items() if k != "position"}
            self.put(
                m.ExternalAlignment,
                key + f"/alignment/{pos}",
                entity_id=eid,
                framework_id=self.key("framework/" + value["framework"]),
                position=pos,
                **data,
                **metadata(value),
            )
        self.resources(key, e)
        self.provenance(key, e)

    def provenance(self, key, e):
        eid = self.key(key)
        if "provenance" in e:
            value = e["provenance"]
            self.rows[m.EntityProvenance][eid] = {
                "origin": value["origin"],
                "reviewed_by_text": value.get("reviewedBy"),
                "reviewed_on": value.get("reviewedOn"),
                "note": value.get("note"),
                **metadata(value),
            }
            for pos, field in enumerate(value.get("unreviewedFields", [])):
                self.put(
                    m.FieldReview,
                    key + "/review/" + field,
                    entity_id=eid,
                    field_name=field,
                    status="pending",
                    position=pos,
                )

    def slots(self, key, e):
        counts = defaultdict(int)
        old = self.previous_slots.get(key, [])
        remaining = set(range(len(old)))
        matches = {}
        for pos, value in enumerate(e.get("lessons", [])):
            match = next((i for i in sorted(remaining) if old[i][1] == value), None)
            if match is not None:
                matches[pos] = old[match][0]
                remaining.remove(match)
        for pos, value in enumerate(e.get("lessons", [])):
            if pos not in matches and remaining:
                previous = pos if pos in remaining else min(remaining)
                matches[pos] = old[previous][0]
                remaining.remove(previous)
            label = (
                value
                if isinstance(value, str)
                else json.dumps(value, sort_keys=True, ensure_ascii=False)
            )
            counts[label] += 1
            skey = key + "/slot/" + label + "/" + str(counts[label])
            data = {
                "unit_id": self.key(key),
                "position": pos,
                "is_placeholder": isinstance(value, dict),
            }
            if isinstance(value, str):
                data.update(
                    lesson_id=self.entity("lesson", value),
                    session_label=None,
                    note=None,
                    extensions={},
                    present_fields=[],
                )
            else:
                data.update(
                    lesson_id=None,
                    session_label=value.get("sessionLabel"),
                    note=value.get("note"),
                    **metadata(value),
                )
            self.put(m.UnitLessonSlot, skey, _pk=matches.get(pos), **data)
        for pos, section in enumerate(e.get("sections", [])):
            sid = self.put(
                m.UnitSection,
                key + f"/section/{pos}",
                unit_id=self.key(key),
                title=section["title"],
                description=section.get("description"),
                position=pos,
                **metadata(section),
            )
            for n, lesson in enumerate(section.get("lessons", [])):
                self.put(
                    m.SectionLesson,
                    f"{sid}/lesson/{lesson}",
                    section_id=sid,
                    lesson_id=self.entity("lesson", lesson),
                    position=n,
                )

    def criteria(self, key, e):
        for pos, value in enumerate(e.get("rubric", [])):
            data = {
                k: v for k, v in scalars(m.CurriculumCriterion, value).items() if k != "position"
            }
            cid = self.put(
                m.CurriculumCriterion,
                key + f"/criterion/{pos}",
                entity_id=self.key(key),
                position=pos,
                **data,
                **metadata(value),
            )
            for n, outcome in enumerate(value.get("outcomes", [])):
                self.put(
                    m.CriterionOutcome,
                    f"{cid}/outcome/{n}",
                    criterion_id=cid,
                    outcome_id=self.outcomes[key + "#" + outcome],
                    position=n,
                )

    def write(self):
        root_values = self.rows[m.CurriculumDefinition][self.root_id]
        cur, _ = m.CurriculumDefinition.objects.update_or_create(
            pk=self.root_id, defaults=root_values
        )
        # A single-entity edit still validates the full document, but unchanged
        # rows must not incur thousands of writes (and worker timeouts).
        changed = {}
        for model, rows in self.rows.items():
            if model is m.CurriculumDefinition:
                continue
            existing = {row.pk: row for row in scoped(model, cur)}
            # Presence lists are sets of optional fields, not content ordering;
            # export may emit those JSON keys in a different order.
            changed[model] = {
                pk: values
                for pk, values in rows.items()
                if pk not in existing
                or any(
                    (
                        (set(getattr(existing[pk], name)) != set(value))
                        if name.endswith("present_fields")
                        else getattr(existing[pk], name) != value
                    )
                    for name, value in values.items()
                )
            }
            # Free changed and removed positions before reordering, preserving
            # relationship identities and all unique position constraints.
            if any(f.name == "position" for f in model._meta.fields):
                scoped(model, cur).exclude(pk__in=rows.keys() - changed[model].keys()).update(
                    position=F("position") + 1000000
                )
        deferred = []
        order = [
            m.CurriculumEntity,
            *TYPES.values(),
            m.PedagogicalStage,
            m.ExternalFramework,
            m.CompetencyArea,
            m.StrandStageGoals,
            m.CurriculumOutcome,
            m.CurriculumReference,
        ]
        order += [
            model
            for model in self.rows
            if model not in order and model is not m.CurriculumDefinition
        ]
        for model in order:
            for pk, original in changed.get(model, {}).items():
                values = original.copy()
                for f in model._meta.fields:
                    if (
                        f.is_relation
                        and not f.primary_key
                        and f.related_model is model
                        and values.get(f.attname)
                    ):
                        deferred.append((model, pk, f.attname, values[f.attname]))
                        values[f.attname] = None
                model.objects.update_or_create(pk=pk, defaults=values)
        for model, pk, column, target in deferred:
            model.objects.filter(pk=pk).update(**{column: target})
        self.remove_stale(cur, order)
        self.renumber_reviews(cur)
        return cur

    def renumber_reviews(self, cur):
        reviews = defaultdict(list)
        for review in scoped(m.FieldReview, cur).order_by("status", "position"):
            reviews[review.entity_id].append(review)
        for group in reviews.values():
            for position, review in enumerate(group):
                if review.position != position:
                    m.FieldReview.objects.filter(pk=review.pk).update(position=position)

    def remove_stale(self, cur, order):
        # History retains identities. Missing active records are retired, not reused.
        for model in [m.CurriculumEntity, m.CurriculumOutcome, m.CompetencyArea]:
            query = scoped(model, cur).exclude(pk__in=self.rows.get(model, {}))
            values = {"retired_at": timezone.now()}
            if model is not m.CurriculumEntity:
                values["position"] = None
                if model is m.CurriculumOutcome:
                    values["strand_stage_id"] = None
            query.update(**values)
        protected = {
            m.CurriculumDefinition,
            m.CurriculumEntity,
            m.CurriculumOutcome,
            m.CompetencyArea,
            m.CurriculumReference,
            *TYPES.values(),
        }
        # Reconcile also emptied collections absent from this document.
        leaves = [
            m.PhaseActivity,
            m.SectionLesson,
            m.CriterionOutcome,
            m.OutcomeSupport,
            m.PriorKnowledge,
            m.FieldReview,
            m.ResponsibilityPerson,
            m.EntityProvenance,
            m.UnitLessonSlot,
            m.UnitSection,
            m.LessonPhase,
            m.CurriculumCriterion,
            m.ExternalAlignment,
            m.CurriculumResource,
            m.EntityRelation,
            m.EntityStrand,
            m.StrandChild,
            m.CurriculumStrand,
            m.CurriculumProgramme,
            m.ProgrammeUnit,
            m.StrandStageGoals,
            m.ExternalFramework,
            m.PedagogicalStage,
            m.AreaResponsibility,
        ]
        for model in leaves:
            if model not in protected:
                query = scoped(model, cur).exclude(pk__in=self.rows.get(model, {}))
                if model is m.UnitLessonSlot:
                    m.EditorialTask.objects.filter(slot__in=query).update(slot=None)
                if model is m.FieldReview:
                    query = query.exclude(status="reviewed")
                if model is m.EntityProvenance:
                    query = query.exclude(
                        pk__in=m.FieldReview.objects.filter(status="reviewed").values("entity_id")
                    )
                query.delete()


class RowDocument:
    """Export from a bounded set of table reads, independent of entity count."""

    def __init__(self, curriculum, registry=m):
        self.cur = curriculum
        self.models = registry
        self.types = {kind: getattr(registry, kind.capitalize()) for kind in TYPES}
        self.cache = {}
        self.child_indexes = {}

    def rows(self, model):
        if model not in self.cache:
            self.cache[model] = list(scoped(model, self.cur, self.models))
        return self.cache[model]

    def children(self, model, **filters):
        # Export visits each owner repeatedly. Index the already scoped rows
        # once per filter shape instead of scanning every table for every entity.
        fields = tuple(filters)
        index_key = (model, fields)
        if index_key not in self.child_indexes:
            grouped = defaultdict(list)
            for row in self.rows(model):
                grouped[tuple(getattr(row, field) for field in fields)].append(row)
            for group in grouped.values():
                group.sort(
                    key=lambda row: (
                        getattr(row, "position", 0) is None,
                        getattr(row, "position", 0) or 0,
                    )
                )
            self.child_indexes[index_key] = grouped
        return self.child_indexes[index_key].get(tuple(filters.values()), [])

    def unpack(self, row, mapping=None):
        value = copy.deepcopy(getattr(row, "extensions", {}))
        present = getattr(row, "present_fields", [])
        for key, column in (mapping or field_map(type(row))).items():
            if key in present:
                raw = getattr(row, column)
                value[key] = raw.isoformat() if hasattr(raw, "isoformat") else copy.deepcopy(raw)
        return value

    def slug(self, pk):
        if not hasattr(self, "entity_index"):
            self.entity_index = {e.pk: e for e in self.rows(self.models.CurriculumEntity)}
        return self.entity_index[pk].slug

    def references(self):
        if not hasattr(self, "ref_index"):
            self.ref_index = {
                r.pk: r.reference_key for r in self.rows(self.models.CurriculumReference)
            }
        return self.ref_index

    def outcome(self, row):
        value = self.unpack(
            row, {"id": "local_id", "text": "text", "chapter": "chapter", "kind": "kind"}
        )
        if "supports" in row.present_fields:
            value["supports"] = [
                self.references()[r.target_id]
                for r in self.children(self.models.OutcomeSupport, outcome_id=row.pk)
            ]
        return value

    def resources(self, owner):
        return [
            self.unpack(r) for r in self.children(self.models.CurriculumResource, owner_key=owner)
        ]

    def export(self):
        root = self.unpack(self.cur, ROOT)
        voc = copy.deepcopy(self.cur.vocabulary_extensions)
        if "rulerSkills" in self.cur.vocabulary_present_fields:
            voc["rulerSkills"] = self.cur.vocabulary_labels
        if "tags" in self.cur.vocabulary_present_fields:
            voc["tags"] = self.cur.tag_registry
        for field, model in [
            ("stages", self.models.PedagogicalStage),
            ("frameworks", self.models.ExternalFramework),
        ]:
            if field in self.cur.vocabulary_present_fields:
                voc[field] = {r.key: self.unpack(r) for r in self.children(model)}
        for field, model, target in [
            ("strands", self.models.CurriculumStrand, "strand_id"),
            ("programmes", self.models.CurriculumProgramme, "programme_id"),
        ]:
            if field in self.cur.present_fields:
                root[field] = [self.slug(getattr(r, target)) for r in self.children(model)]
        if "resources" in self.cur.present_fields:
            root["resources"] = self.resources("curriculum")
        if "stageOutcomes" in self.cur.present_fields:
            root["stageOutcomes"] = self.stage_outcomes(None)
        self.export_competency_areas(root)
        self.export_responsibilities(root)
        entities = [
            self.entity(e)
            for e in sorted(
                self.rows(self.models.CurriculumEntity),
                key=lambda row: (row.position, row.slug),
            )
            if e.retired_at is None
        ]
        return {
            "schemaVersion": self.cur.schema_version,
            "curriculum": root,
            "vocabularies": voc,
            "entities": entities,
        }

    def export_competency_areas(self, root):
        if "competencyAreas" in self.cur.present_fields:
            root["competencyAreas"] = []
            for area in self.children(self.models.CompetencyArea, retired_at=None):
                value = self.unpack(
                    area,
                    {"id": "local_id", "name": "name", "description": "description"},
                )
                if "outcomes" in area.present_fields:
                    value["outcomes"] = [
                        self.outcome(o)
                        for o in self.children(
                            self.models.CurriculumOutcome,
                            competency_area_id=area.pk,
                            retired_at=None,
                        )
                    ]
                root["competencyAreas"].append(value)

    def export_responsibilities(self, root):
        if "responsibilities" in self.cur.present_fields:
            root["responsibilities"] = []
            for row in self.children(self.models.AreaResponsibility):
                value = self.unpack(row, {"yearGroups": "year_groups", "note": "note"})
                value.update(
                    strand=self.slug(row.strand_id),
                    people=[
                        p.legacy_username
                        for p in self.children(
                            self.models.ResponsibilityPerson, responsibility_id=row.pk
                        )
                    ],
                )
                root["responsibilities"].append(value)

    def entity(self, e):
        key = e.kind + "/" + e.slug
        value = self.unpack(e, COMMON)
        value.update(id=e.slug, type=e.kind)
        detail = next(r for r in self.rows(self.types[e.kind]) if r.pk == e.pk)
        present = set(e.present_fields)
        for field, column in field_map(self.types[e.kind]).items():
            if field in present:
                value[field] = copy.deepcopy(getattr(detail, column))
        for field, column in [
            ("replaces", "replaces_id"),
            ("programme", "programme_id"),
            ("broader", "broader_id"),
            ("alternativeTo", "alternative_to_id"),
        ]:
            if field in present:
                value[field] = self.slug(getattr(e if field == "replaces" else detail, column))
        lists = [
            ("strands", self.models.EntityStrand, "entity_id", "strand_id"),
            ("subStrands", self.models.StrandChild, "parent_id", "child_id"),
            ("units", self.models.ProgrammeUnit, "programme_id", "unit_id"),
        ]
        for field, model, parent, child in lists:
            if field in present:
                value[field] = [
                    self.slug(getattr(r, child)) for r in self.children(model, **{parent: e.pk})
                ]
        for relation in RELATIONS:
            if relation in present:
                value[relation] = [
                    self.slug(r.target_id)
                    for r in self.children(
                        self.models.EntityRelation, source_id=e.pk, relation=relation
                    )
                ]
        for field in ["outcomes", "learningOutcomes"]:
            if field in present:
                value[field] = [
                    self.outcome(o)
                    for o in self.children(
                        self.models.CurriculumOutcome,
                        owner_entity_id=e.pk,
                        collection_key=field,
                        retired_at=None,
                    )
                ]
        self.structure(value, e, present)
        self.more_children(value, e, present, key)
        return value

    def stage_outcomes(self, strand_id):
        stages = {s.pk: s.key for s in self.rows(self.models.PedagogicalStage)}
        return [
            dict(
                self.unpack(group, {"summary": "summary"}),
                stage=stages[group.stage_id],
                outcomes=[
                    self.outcome(o)
                    for o in self.children(
                        self.models.CurriculumOutcome, strand_stage_id=group.pk, retired_at=None
                    )
                ],
            )
            for group in self.children(self.models.StrandStageGoals, strand_id=strand_id)
        ]

    def structure(self, value, e, present):
        if "stageOutcomes" in present:
            value["stageOutcomes"] = self.stage_outcomes(e.pk)
        if "lessons" in present:
            value["lessons"] = []
            for slot in self.children(self.models.UnitLessonSlot, unit_id=e.pk):
                value["lessons"].append(
                    dict(
                        self.unpack(slot, {"sessionLabel": "session_label", "note": "note"}),
                        placeholder=True,
                    )
                    if slot.is_placeholder
                    else self.slug(slot.lesson_id)
                )
        if "sections" in present:
            value["sections"] = []
            for section in self.children(self.models.UnitSection, unit_id=e.pk):
                v = self.unpack(section, {"title": "title", "description": "description"})
                if "lessons" in section.present_fields:
                    v["lessons"] = [
                        self.slug(r.lesson_id)
                        for r in self.children(self.models.SectionLesson, section_id=section.pk)
                    ]
                value["sections"].append(v)

    def more_children(self, value, e, present, key):
        if "priorKnowledge" in present:
            value["priorKnowledge"] = []
            for row in self.children(self.models.PriorKnowledge, unit_id=e.pk):
                v = self.unpack(row, {"text": "text"})
                if "ref" in row.present_fields:
                    v["ref"] = self.references()[row.target_id]
                value["priorKnowledge"].append(v)
        if "rubric" in present:
            value["rubric"] = []
            outcomes = {o.pk: o.local_id for o in self.rows(self.models.CurriculumOutcome)}
            for row in self.children(self.models.CurriculumCriterion, entity_id=e.pk):
                v = self.unpack(row)
                if "outcomes" in row.present_fields:
                    v["outcomes"] = [
                        outcomes[r.outcome_id]
                        for r in self.children(self.models.CriterionOutcome, criterion_id=row.pk)
                    ]
                value["rubric"].append(v)
        self.phases(value, e, present)
        if "alignments" in present:
            frameworks = {f.pk: f.key for f in self.rows(self.models.ExternalFramework)}
            value["alignments"] = [
                dict(self.unpack(r), framework=frameworks[r.framework_id])
                for r in self.children(self.models.ExternalAlignment, entity_id=e.pk)
            ]
        if "resources" in present:
            value["resources"] = self.resources(key)
        if "provenance" in present:
            row = next(p for p in self.rows(self.models.EntityProvenance) if p.pk == e.pk)
            value["provenance"] = self.unpack(
                row,
                {
                    "origin": "origin",
                    "reviewedBy": "reviewed_by_text",
                    "reviewedOn": "reviewed_on",
                    "note": "note",
                },
            )
            if "unreviewedFields" in row.present_fields:
                value["provenance"]["unreviewedFields"] = [
                    r.field_name
                    for r in self.children(
                        self.models.FieldReview, entity_id=e.pk, status="pending"
                    )
                ]

    def phases(self, value, e, present):
        if "phases" in present:
            value["phases"] = []
            for row in self.children(self.models.LessonPhase, lesson_id=e.pk):
                v = self.unpack(row)
                if "activities" in row.present_fields:
                    v["activities"] = [
                        self.slug(r.activity_id)
                        for r in self.children(self.models.PhaseActivity, phase_id=row.pk)
                    ]
                value["phases"].append(v)
