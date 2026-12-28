"""Rebuildable work lists: content conditions, explicit reviews and decisions."""

from collections import defaultdict

from django.utils import timezone

from curriculum.formats.storage import identity
from curriculum.models import content as m

from .documents import digest

RULES = {
    "B": ("Modulcélok összerendelése pillércélokkal", "automatic"),
    "A1": ("Kidolgozandó foglalkozáshely", "automatic"),
    "A2": ("Csak címmel rendelkező foglalkozás", "automatic"),
    "A3": ("Tanulási ív alcím nélkül", "automatic"),
    "A4": ("Értékelési szempont vagy feladathelyzet hiányzik", "automatic"),
    "A5": ("Modul tanulási eredmények nélkül", "automatic"),
    "A7": ("Szakaszvégi célok", "automatic"),
    "A8": ("Készülő fogalom", "automatic"),
    "A9": ("Gimnáziumi térkép tisztázandó helye", "automatic"),
    "C1": ("Pillérbesorolás átnézése", "review"),
    "C2": ("Gépi jelölés átnézése", "review"),
    "C3": ("Óraleírás párosításának átnézése", "review"),
    "C4": ("Korábbi modul visszavonásának tisztázása", "decision"),
    "C5": ("Tudástári mező átnézése", "review"),
}
PAIRED = [
    "a-hangulatmero",
    "erzelmi-szokincsunk",
    "rahangolunk",
    "mi-a-szosz-az-eq",
    "eq-kodexunk",
    "erzelmi-hullam-vasut-az-erzelmek-szamitanak-mindset",
    "tamaszkodjunk-egymasra-is",
    "mi-segit-nekem",
    "erzelmi-szokincs-es-a-hangulatmero",
]


def unit_tasks(e, key, task, slots):
    outcomes = e.get("learningOutcomes", [])
    if not outcomes:
        task("A5", key, entity=e, field="learningOutcomes")
    for outcome in outcomes:
        if not outcome.get("supports"):
            task(
                "B",
                key + "#" + outcome["id"],
                entity=e,
                field="learningOutcomes",
                detail=outcome["text"],
            )
    if e.get("status") in ["developed", "tested"] and (
        not e.get("rubric") or not e.get("assessmentTasks")
    ):
        task("A4", key, entity=e, field="rubric")
    available = list(slots.get(key, []))
    for index, value in enumerate(e.get("lessons", [])):
        if not isinstance(value, dict) or not value.get("placeholder"):
            continue
        slot = next(
            (
                row
                for row in available
                if row.session_label == value.get("sessionLabel") and row.note == value.get("note")
            ),
            None,
        )
        if slot:
            available.remove(slot)
        task(
            "A9" if "?" in (value.get("note") or "") else "A1",
            str(slot.pk) if slot else key + "/draft-slot/" + str(index),
            entity=e,
            field="lessons",
            slot=slot,
            detail=value.get("sessionLabel") or str(index + 1),
        )


def strand_tasks(e, key, task, rules, document):
    if e["id"] in document["curriculum"].get("strands", []) and any(
        g.get("outcomes") for g in e.get("stageOutcomes", [])
    ):
        for stage in rules["A7"].parameters.get("stageKeys", []):
            if not any(
                g["stage"] == stage and g.get("outcomes") for g in e.get("stageOutcomes", [])
            ):
                task(
                    "A7",
                    key + "/" + stage,
                    entity=e,
                    field="stageOutcomes",
                    detail=stage,
                )


def review_tasks(e, key, task, rules, reviewed_bodies):
    kind = e["type"]
    for field in e.get("provenance", {}).get("unreviewedFields", []):
        code = (
            "C5"
            if kind in ["concept", "tool", "activity"]
            else "C1" if field == "strands" else "C2"
        )
        task(code, key + "/" + field, entity=e, field=field)
    if kind == "lesson" and e["id"] in rules["C3"].parameters.get("lessonIds", []):
        if key not in reviewed_bodies:
            task("C3", key + "/body", entity=e, field="body")


def content_tasks(e, key, task):
    kind = e["type"]
    if kind == "lesson" and not any(e.get(f) for f in ["brief", "learningSituation", "body"]):
        task("A2", key, entity=e, field="body")
    if kind == "programme" and not e.get("subtitle"):
        task("A3", key, entity=e, field="subtitle")
    if kind == "concept" and (not e.get("body") or e.get("status") in ["draft", "planned"]):
        task("A8", key, entity=e, field="body")


def configured_rules(cur):
    rules = {rule.code: rule for rule in m.EditorialRuleConfig.objects.filter(curriculum=cur)}
    for code, (label, mode) in RULES.items():
        if code in rules:
            continue
        defaults = {
            "label": label,
            "mode": mode,
            "enabled": True,
            "rule_version": 1,
            "parameters": {},
        }
        if code == "A7":
            defaults["parameters"] = (
                {"stageKeys": ["03-04", "07-08"]} if cur.code == "BPS-JOLLET" else {"stageKeys": []}
            )
        if code == "C3":
            defaults["parameters"] = {"lessonIds": PAIRED if cur.code == "BPS-JOLLET" else []}
        rules[code], _ = m.EditorialRuleConfig.objects.get_or_create(
            curriculum=cur, code=code, defaults=defaults
        )
    return rules


def refresh_tasks(cur, document, *, entity_ids=None):
    rules = configured_rules(cur)
    tasks = m.EditorialTask.objects.filter(curriculum=cur)
    placeholders = m.UnitLessonSlot.objects.filter(
        unit__entity__curriculum=cur, is_placeholder=True
    )
    reviews = m.FieldReview.objects.filter(
        entity__entity__curriculum=cur, field_name="body", status="reviewed"
    )
    if entity_ids is not None:
        tasks = tasks.filter(entity_id__in=entity_ids)
        placeholders = placeholders.filter(unit_id__in=entity_ids)
        reviews = reviews.filter(entity_id__in=entity_ids)
    opened = set()
    existing = {(row.rule_id, row.target_key): row for row in tasks}
    pending = {}
    slots = defaultdict(list)
    for slot in placeholders:
        slots[str(slot.unit_id)].append(slot)
    reviewed_bodies = {str(pk) for pk in reviews.values_list("entity_id", flat=True)}

    def task(code, key, *, entity=None, field="", slot=None, decision=None, detail=""):
        rule = rules[code]
        if not rule.enabled:
            return
        details = {
            "label": rule.label,
            "field": field,
            "detail": detail,
            "entity": entity["type"] + "/" + entity["id"] if entity else None,
            "name": entity["name"] if entity else rule.label,
            "mode": rule.mode,
        }
        eid = identity(cur.code, details["entity"]) if entity else None
        task_key = (rule.pk, key)
        row = pending.get(task_key) or existing.get(task_key)
        if row is None:
            row = m.EditorialTask(curriculum=cur, rule=rule, target_key=key)
        row.entity_id = eid
        row.slot = slot
        row.decision = decision
        row.status = "open"
        row.details = details
        row.input_hash = digest(details)
        row.last_evaluated_revision = cur.draft_revision
        row.resolved_at = None
        pending[task_key] = row
        opened.add(row.pk)

    for e in document["entities"]:
        if e.get("status") == "archived":
            continue
        key = str(identity(cur.code, e["type"] + "/" + e["id"]))
        if e["type"] == "unit":
            unit_tasks(e, key, task, slots)
        if e["type"] == "strand":
            strand_tasks(e, key, task, rules, document)
        content_tasks(e, key, task)
        review_tasks(e, key, task, rules, reviewed_bodies)
    decision_tasks(cur, document, task)
    m.EditorialTask.objects.bulk_create(
        [row for key, row in pending.items() if key not in existing], batch_size=500
    )
    m.EditorialTask.objects.bulk_update(
        [row for key, row in pending.items() if key in existing],
        [
            "entity",
            "slot",
            "decision",
            "status",
            "details",
            "input_hash",
            "last_evaluated_revision",
            "resolved_at",
        ],
        batch_size=500,
    )
    tasks.filter(status="open").exclude(pk__in=opened).update(
        status="resolved",
        resolved_at=timezone.now(),
        last_evaluated_revision=cur.draft_revision,
    )


def decision_tasks(cur, document, task):
    old_module = next(
        (
            e
            for e in document["entities"]
            if e["id"] == "a-felkeszules-idoszaka-gm-eq-kozos-modul-regi"
        ),
        None,
    )
    if old_module:
        decision, _ = m.EditorialDecision.objects.get_or_create(
            curriculum=cur,
            key="c4",
            defaults={
                "entity_id": identity(cur.code, "unit/" + old_module["id"]),
                "question": "A korábbi GM-EQ modul archív maradjon?",
                "revision": cur.revision,
            },
        )
        if decision.answer is None:
            task("C4", "decision/c4", entity=old_module, decision=decision)
