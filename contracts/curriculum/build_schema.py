#!/usr/bin/env python3
"""Generates bps-curriculum.schema.json (JSON Schema 2020-12).

The schema is written here once, in Python, so that the common entity fields
are defined in one place but every entity type still gets a flat schema
(no allOf), which keeps validation errors short and precise.
The Hungarian definitions of every type and field live in fogalmak.yaml and
are copied into the schema (x-hu, x-target, x-since); the build stops when a
field has no definition. The schema page (build_docs.py) is generated from it.
Run: python3 contracts/curriculum/build_schema.py          (writes the schema)
     python3 contracts/curriculum/build_schema.py --check  (fails if the file is out of date)
"""
import json
import sys
from pathlib import Path

import yaml

VERSION = "0.7"
EXT = {"^x-": {}}  # x- prefixed extension fields are allowed on every object


def obj(props, required=(), desc=None, **extra):
    o = {
        "type": "object",
        "properties": props,
        "patternProperties": EXT,
        "additionalProperties": False,
    }
    if required:
        o["required"] = list(required)
    if desc:
        o["description"] = desc
    o.update(extra)
    return o


def ref(name):
    return {"$ref": f"#/$defs/{name}"}


def arr(item, **extra):
    return {"type": "array", "items": item, **extra}


TEXT = {"type": "string", "pattern": "\\S"}
TEXTS = arr(TEXT)
URL = {
    "type": "string",
    "pattern": "^https?://\\S+$",
    "description": "Absolute http(s) URL.",
}
LICENSE = {
    "type": "string",
    "pattern": "^([A-Za-z0-9][A-Za-z0-9.+-]*|proprietary|all-rights-reserved)$",
    "description": "SPDX licence id (e.g. CC-BY-SA-4.0), or 'proprietary' / 'all-rights-reserved'.",
}
MD = {
    "type": "string",
    "description": (
        "CommonMark; may contain [[type/id]], [[type/id#fragment]] "
        "or [[type/id|label]] wikilinks."
    ),
}

TYPES = [
    "strand",
    "programme",
    "unit",
    "lesson",
    "activity",
    "concept",
    "tool",
    "thread",
]

GOAL_LEVELS = {
    "Understand": ("UnderstandingLevel", ["Recall", "Explain", "UseConceptIndependently"]),
    "CanDo": ("SkillLevel", ["WithGuidance", "Independently"]),
    "Habit": ("HabitLevel", ["OccasionallyUnprompted", "ConsistentlyUnprompted"]),
}
GOAL_TYPES = ["Understand", "CanDo", "Practice", "Habit", "Attitude", "Encounter"]
GOAL_FIELDS = {
    "Practice": {"activity": TEXT},
    "Attitude": {"statement": TEXT, "reflectionPrompt": TEXT},
    "Encounter": {"situation": TEXT},
}


def goal_branch(kind):
    if kind in GOAL_LEVELS:
        scale, levels = GOAL_LEVELS[kind]
        fields = {
            "statement": TEXT,
            "expected": ref(scale),
            "evidence": {
                "type": "object",
                "properties": dict.fromkeys(levels, TEXT),
                "required": levels,
                "additionalProperties": False,
            },
        }
    else:
        fields = GOAL_FIELDS[kind]
    return obj(
        {"type": {"type": "string", "const": kind}, **fields},
        ["type", *(field for field in fields if field != "reflectionPrompt")],
    )


def feedback_branch(kind, value_type):
    fields = {
        "goalType": {"const": kind},
        "goalId": TEXT,
        "occasionId": TEXT,
        "studentId": TEXT,
    }
    if value_type:
        fields["observation"] = {
            "oneOf": [
                obj(
                    {"status": {"const": "Observed"}, "value": ref(value_type)},
                    ["status", "value"],
                ),
                obj({"status": {"const": "NotObserved"}}, ["status"]),
            ],
        }
    else:
        fields["reflection"] = TEXT
    return obj(fields, fields)


defs = {
    "Id": {
        "type": "string",
        "pattern": "^[a-z0-9]+(-[a-z0-9]+)*$",
        "maxLength": 80,
        "description": (
            "Opaque, stable, lowercase ASCII kebab-case slug, unique "
            "within its entity type. Must not encode year, term or "
            "position. Never changed or reused after publication."
        ),
    },
    "IdList": arr(ref("Id"), uniqueItems=True),
    "Ref": {
        "type": "string",
        "pattern": (
            "^(curriculum|(strand|programme|unit|lesson|activity|concept|"
            "tool|thread)/[a-z0-9]+(-[a-z0-9]+)*)(#[a-z]+(-[0-9]+)+)?$"
        ),
        "description": (
            "Typed reference '<type>/<id>' with optional '#<outcome-id>' "
            "fragment, or 'curriculum#<id>'."
        ),
    },
    "YearGroup": {
        "type": "integer",
        "minimum": 0,
        "maximum": 13,
        "description": "School year (évfolyam); 0 = pre-school/preparatory year.",
    },
    "RulerSkill": {"enum": ["recognize", "understand", "label", "express", "regulate"]},
    "RulerSkills": arr(ref("RulerSkill"), uniqueItems=True),
    "Date": {"type": "string", "format": "date", "pattern": "^\\d{4}-\\d{2}-\\d{2}$"},
    "Duration": {
        "oneOf": [
            {"type": "integer", "minimum": 1},
            obj(
                {
                    "min": {"type": "integer", "minimum": 1},
                    "max": {"type": "integer", "minimum": 1},
                },
                ["min", "max"],
            ),
        ],
        "description": "a number of minutes or {min, max}",
    },
    "AltLabels": {
        "type": "object",
        "propertyNames": {"pattern": "^[a-z]{2,3}(-[A-Za-z0-9]+)*$"},
        "additionalProperties": TEXT,
        "description": "Names in other languages, keyed by BCP 47 tag, e.g. {en: 'Mood Meter'}.",
    },
    "Outcome": obj(
        {
            "id": {
                "type": "string",
                "pattern": "^[a-z]+(-[1-9][0-9]*)+$",
                "description": "Unique within the owning entity, e.g. lo-3, s-2, ca-1-4.",
            },
            "text": TEXT,
            "chapter": TEXT,
            "kind": {
                "enum": ["knowledge", "understanding", "skill", "habit", "attitude"],
                "description": (
                    "knowledge = mit ismer, understanding = mit ért, skill = "
                    "mire képes, habit = rutinszerű tudás (automatikus szokás), "
                    "attitude = attitűd."
                ),
            },
            "x-bps-goal": ref("Goal"),
            "x-bps-goalType": {"enum": GOAL_TYPES},
            "x-bps-note": {"type": "string"},
            "supports": arr(
                ref("Ref"),
                uniqueItems=True,
                description=(
                    "Higher-level outcomes this one contributes to, e.g. "
                    "strand/az-erzelmek-szamitanak#s-2."
                ),
            ),
        },
        ["id", "text"],
    ),
    "Goal": {"oneOf": [ref(kind) for kind in GOAL_TYPES]},
    "StrandLevel": {"enum": ["pillar", "developmentArea", "topic"]},
    **{kind: goal_branch(kind) for kind in GOAL_TYPES},
    **{scale: {"enum": levels} for scale, levels in GOAL_LEVELS.values()},
    "PracticeActivity": {"enum": ["Practiced", "DidNotPractice"]},
    "Participation": {"enum": ["Participated", "DidNotParticipate"]},
    "Feedback": {
        "oneOf": [
            ref(name)
            for name in (
                "UnderstandingFeedback",
                "SkillFeedback",
                "PracticeFeedback",
                "HabitFeedback",
                "AttitudeReflection",
                "EncounterFeedback",
            )
        ],
    },
    "UnderstandingFeedback": feedback_branch("Understand", "UnderstandingLevel"),
    "SkillFeedback": feedback_branch("CanDo", "SkillLevel"),
    "PracticeFeedback": feedback_branch("Practice", "PracticeActivity"),
    "HabitFeedback": feedback_branch("Habit", "HabitLevel"),
    "AttitudeReflection": feedback_branch("Attitude", None),
    "EncounterFeedback": feedback_branch("Encounter", "Participation"),
    "Alignment": obj(
        {
            "framework": {
                "type": "string",
                "description": "Key in vocabularies.frameworks.",
            },
            "targetCode": TEXT,
            "targetName": TEXT,
            "targetUrl": URL,
            "relation": {
                "enum": [
                    "exactMatchOf",
                    "isPartOf",
                    "isRelatedTo",
                    "precedes",
                    "replacedBy",
                    "isTranslationOf",
                    "teaches",
                    "assesses",
                    "requires",
                ],
                "description": (
                    "CASE association types (exactMatchOf … isTranslationOf) or "
                    "LRMI alignment types (teaches, assesses, requires)."
                ),
            },
            "note": {"type": "string"},
        },
        ["framework", "targetCode", "relation"],
    ),
    "Rights": obj(
        {
            "license": LICENSE,
            "rightsHolder": TEXT,
            "attribution": TEXT,
            "note": {"type": "string"},
        }
    ),
    "Provenance": obj(
        {
            "origin": {"enum": ["human", "ai-assisted", "ai-generated"]},
            "reviewedBy": TEXT,
            "reviewedOn": ref("Date"),
            "note": {"type": "string"},
            "unreviewedFields": arr(
                {"type": "string", "pattern": "^[a-z][A-Za-z]*$"},
                uniqueItems=True,
                description=(
                    "Fields of this entity filled by a machine (converter "
                    "heuristic or AI) that no person has checked yet. A reviewer "
                    "removes a field from the list after checking it."
                ),
            ),
        },
        ["origin"],
    ),
    "Resource": obj(
        {
            "title": TEXT,
            "kind": {
                "enum": ["attachment", "link", "literature", "media", "worksheet"]
            },
            "url": URL,
            "citation": TEXT,
            "rights": ref("Rights"),
            "visibility": ref("Visibility"),
            "note": {"type": "string"},
        },
        ["title", "kind"],
    ),
    "Visibility": {
        "enum": ["public", "internal"],
        "description": "internal = never published on the public website or export.",
    },
    "StageId": {
        "type": "string",
        "pattern": "^[A-Za-z0-9][A-Za-z0-9-]*$",
        "description": "Key in vocabularies.stages, e.g. 01-02.",
    },
    "Rubric": arr(
        obj(
            {
                "criterion": TEXT,
                "code": {
                    "type": "string",
                    "pattern": "^[A-Za-z0-9][A-Za-z0-9._-]*$",
                    "description": "e.g. SCA83",
                },
                "description": {"type": "string"},
                "outcomes": arr(
                    {"type": "string", "pattern": "^[a-z]+(-[1-9][0-9]*)+$"},
                    description="Outcome ids of the same entity.",
                ),
                "indicators": TEXTS,
                "levels": arr(
                    obj({"label": TEXT, "description": {"type": "string"}}, ["label"])
                ),
            },
            ["criterion"],
        )
    ),
    "Placeholder": obj(
        {
            "placeholder": {"const": True},
            "sessionLabel": TEXT,
            "note": {"type": "string"},
        },
        ["placeholder"],
        desc=(
            "An empty, not yet planned slot in a sequence. Not an entity "
            "and has no id; when it gets content, a real lesson replaces "
            "it."
        ),
    ),
    "Alias": obj(
        {
            "label": TEXT,
            "yearGroups": arr(ref("YearGroup"), uniqueItems=True),
            "note": {"type": "string"},
        },
        ["label"],
        desc=(
            "Another name under which the same concept/tool is taught, "
            "e.g. 'Hangulatház' in year 1."
        ),
    ),
}

BASE = {
    "id": ref("Id"),
    "type": None,  # filled per type
    "name": TEXT,
    "status": {
        "enum": ["planned", "draft", "developed", "tested", "archived"],
        "description": (
            "planned = placeholder (tervezett), draft = vázlat, "
            "developed = kidolgozott, tested = kipróbált, archived = "
            "archív."
        ),
    },
    "participants": {
        "enum": ["learners", "educators", "mixed", "school"],
        "description": "Who takes part / who it is for in practice.",
    },
    "visibility": ref("Visibility"),
    "altLabels": ref("AltLabels"),
    "tags": arr(TEXT, uniqueItems=True),
    "strands": ref("IdList"),
    "alignments": arr(ref("Alignment")),
    "resources": arr(ref("Resource")),
    "rights": ref("Rights"),
    "provenance": ref("Provenance"),
    "contributors": arr(
        TEXT,
        uniqueItems=True,
        description=(
            "People who developed this content (e.g. A MODULT "
            "KIDOLGOZTA). schema.org: contributor."
        ),
    ),
    "replaces": ref("Id"),
    "versionNote": {"type": "string"},
    "dateModified": ref("Date"),
    "source": {"type": "string", "description": "Provenance in the source document."},
    "body": MD,
}

STAGE_OUTCOMES = arr(
    obj(
        {"stage": ref("StageId"), "summary": MD, "outcomes": arr(ref("PlainOutcome"))},
        ["stage", "outcomes"],
    ),
    description="One ordered group of outcomes per pedagogical stage.",
)


SPECIFIC = {
    "strand": (
        (
            "A pillar, development area or topic. The level follows its position "
            "in the tree. The root lists pillars and each node lists its children "
            "in subStrands. The strand identifier is stable across levels."
        ),
        {
            "code": {
                "type": "string",
                "pattern": "^[A-Z][A-Z0-9]*(-[A-Z0-9]+)*$",
                "description": "Short code used in other BPS documents, e.g. EQ, MOZ.",
            },
            "x-bps-strandLevel": ref("StrandLevel"),
            "subStrands": ref("IdList"),
            "summary": MD,
            "outcomes": arr(
                ref("PlainOutcome"),
                description="Exit statements for the whole strand, independent of grade.",
            ),
            "pedagogy": MD,
            "evidenceOfLearning": MD,
            "rubric": ref("Rubric"),
            "stageOutcomes": STAGE_OUTCOMES,
        },
        [],
    ),
    "programme": (
        "The ordered sequence of units for one or more year groups (tanulási ív). Oak: Programme.",
        {
            "yearGroups": arr(ref("YearGroup"), minItems=1, uniqueItems=True),
            "subtitle": TEXT,
            "summary": MD,
            "bigQuestion": TEXT,
            "learningOutcomes": arr(
                ref("Outcome"),
                description="Outcomes for the whole programme when they are not split by strand.",
            ),
            "units": ref("IdList"),
        },
        ["yearGroups", "units"],
    ),
    "unit": (
        "A coherent block of lessons, typically one term (modul). Oak: Unit.",
        {
            "programme": ref("Id"),
            "yearGroup": ref("YearGroup"),
            "term": {"enum": [1, 2, 3]},
            "semester": {"enum": [1, 2]},
            "unitNumber": {"type": "integer", "minimum": 1},
            "rulerSkills": ref("RulerSkills"),
            "summary": MD,
            "whyThisWhyNow": MD,
            "bigQuestion": TEXT,
            "duration": obj(
                {
                    "weeks": {"type": "integer", "minimum": 1},
                    "sessionsPerWeek": {"type": "integer", "minimum": 1},
                    "minutesPerSession": {"type": "integer", "minimum": 1},
                    "totalSessions": {"type": "integer", "minimum": 1},
                    "text": TEXT,
                },
                [],
                minProperties=1,
                desc=(
                    "How long the unit runs, e.g. {weeks: 10, sessionsPerWeek: "
                    "2, minutesPerSession: 90, text: '10 hét, heti 2×90 perc'}."
                ),
            ),
            "priorKnowledge": arr(
                obj({"text": TEXT, "ref": ref("Ref")}, minProperties=1)
            ),
            "learningOutcomes": arr(ref("ModuleOutcome")),
            "lessons": arr(
                {
                    "oneOf": [ref("Id"), ref("Placeholder")],
                    "description": "a lesson id or {placeholder: true}",
                },
                description="Ordered lesson ids; an unplanned slot is {placeholder: true}.",
            ),
            "sections": arr(
                obj(
                    {"title": TEXT, "description": MD, "lessons": ref("IdList")},
                    ["title", "lessons"],
                )
            ),
            "assessmentTasks": TEXTS,
            "rubric": ref("Rubric"),
            "vocabulary": TEXTS,
            "crossCurricular": arr(
                obj({"subject": TEXT, "description": {"type": "string"}}, ["subject"])
            ),
            "concepts": ref("IdList"),
            "tools": ref("IdList"),
            "threads": ref("IdList"),
            "buildsTowards": ref("IdList"),
            "alternativeTo": {
                **ref("Id"),
                "description": (
                    "Another unit this one is a variant of (e.g. advanced / "
                    "beginner); a programme lists both, the teacher picks one."
                ),
            },
            "variantLabel": TEXT,
        },
        [],
    ),
    "lesson": (
        (
            "A single teaching session (foglalkozás). Oak: Lesson. Its "
            "unit(s) and order come from unit.lessons."
        ),
        {
            "sessionLabel": TEXT,
            "brief": MD,
            "focus": TEXT,
            "learningSituation": MD,
            "rulerSkills": ref("RulerSkills"),
            "durationMinutes": ref("Duration"),
            "optional": {
                "type": "boolean",
                "description": "Extra/branching lesson (EXTRA, ELÁGAZÁS, +1).",
            },
            "alternativeTo": ref("Id"),
            "phases": arr(
                obj(
                    {
                        "name": TEXT,
                        "durationMinutes": ref("Duration"),
                        "optional": {"type": "boolean"},
                        "description": MD,
                        "activities": ref("IdList"),
                        "activityChoice": {
                            "enum": ["all", "one"],
                            "description": (
                                "all = do the activities in order (default); one = choose "
                                "one of them."
                            ),
                        },
                        "keyQuestions": TEXTS,
                    },
                    ["name"],
                )
            ),
            "materials": TEXTS,
            "keyQuestions": TEXTS,
            "homework": MD,
            "pupilOutcome": TEXT,
            "keyLearningPoints": TEXTS,
            "keywords": TEXTS,
            "misconceptions": arr(
                obj(
                    {"statement": TEXT, "correction": TEXT}, ["statement", "correction"]
                )
            ),
            "activities": ref("IdList"),
            "tools": ref("IdList"),
            "concepts": ref("IdList"),
        },
        [],
    ),
    "activity": (
        "A reusable game, exercise or routine (gyakorlat).",
        {
            "summary": MD,
            "yearGroups": arr(ref("YearGroup"), uniqueItems=True),
            "ageRange": obj(
                {
                    "min": {"type": "integer", "minimum": 0, "maximum": 120},
                    "max": {"type": "integer", "minimum": 0, "maximum": 120},
                    "text": TEXT,
                },
                [],
                desc="Age in years as the source gives it (e.g. 8-18, 7+), next to yearGroups.",
                minProperties=1,
            ),
            "rulerSkills": ref("RulerSkills"),
            "durationMinutes": ref("Duration"),
            "groupSize": TEXT,
            "materials": TEXTS,
            "steps": arr(MD),
            "facilitationTips": TEXTS,
            "debriefQuestions": TEXTS,
            "tools": ref("IdList"),
            "concepts": ref("IdList"),
        },
        [],
    ),
    "concept": (
        "A knowledge-base entry (fogalom, tudástár).",
        {
            "summary": TEXT,
            "introducedInYear": ref("YearGroup"),
            "aliases": arr(ref("Alias")),
            "broader": ref("Id"),
            "related": ref("IdList"),
        },
        [],
    ),
    "tool": (
        (
            "A recurring method or instrument: a RULER anchor tool, or a "
            "school self-reflection questionnaire (eszköz)."
        ),
        {
            "summary": TEXT,
            "rulerSkills": ref("RulerSkills"),
            "introducedInYear": ref("YearGroup"),
            "aliases": arr(ref("Alias")),
            "usageContexts": arr(
                {
                    "oneOf": [
                        TEXT,
                        obj({"context": TEXT, "purpose": TEXT}, ["context"]),
                    ],
                    "description": "text or {context, purpose}",
                }
            ),
            "tips": TEXTS,
            "concepts": ref("IdList"),
            "activities": ref("IdList"),
            "questionGroups": arr(
                obj(
                    {
                        "title": TEXT,
                        "prompt": TEXT,
                        "questions": arr(
                            {
                                "oneOf": [
                                    TEXT,
                                    obj(
                                        {"text": TEXT, "rulerSkill": ref("RulerSkill")},
                                        ["text"],
                                    ),
                                ],
                                "description": "text or {text, rulerSkill}",
                            }
                        ),
                    },
                    ["title", "questions"],
                )
            ),
        },
        [],
    ),
    "thread": (
        "A conceptual progression across units and years (szál). Oak: Thread.",
        {
            "description": MD,
            "yearGroups": arr(ref("YearGroup"), uniqueItems=True),
            "rulerSkills": ref("RulerSkills"),
            "progression": arr(
                obj(
                    {"yearGroup": ref("YearGroup"), "description": MD},
                    ["yearGroup", "description"],
                )
            ),
        },
        ["description"],
    ),
}

# Stricter requirements once an entity is past draft
MATURE = {
    "unit": {
        "required": ["yearGroup", "learningOutcomes", "lessons"],
        "properties": {"learningOutcomes": {"minItems": 1}, "lessons": {"minItems": 1}},
    },
    "lesson": {
        "anyOf": [
            {"required": ["brief"]},
            {"required": ["learningSituation"]},
            {"required": ["phases"]},
            {"required": ["body"]},
        ]
    },
    "concept": {"required": ["summary"]},
    "activity": {"anyOf": [{"required": ["summary"]}, {"required": ["steps"]}]},
    "strand": {"anyOf": [{"required": ["outcomes"]}, {"required": ["stageOutcomes"]}]},
    "tool": {"required": ["summary"]},
}

for t, (desc, props, required) in SPECIFIC.items():
    p = dict(BASE)
    p["type"] = {"const": t}
    p.update(props)
    s = obj(p, ["id", "type", "name", *required], desc=desc)
    if t == "unit":
        s["not"] = {
            "anyOf": [
                {"required": ["term", "semester"]},
                {"required": ["term", "unitNumber"]},
                {"required": ["semester", "unitNumber"]},
            ]
        }
    if t == "strand":
        s["allOf"] = [
            {
                "if": {
                    "required": ["x-bps-strandLevel"],
                    "properties": {"x-bps-strandLevel": {"const": "topic"}},
                },
                "then": {"properties": {"subStrands": {"maxItems": 0}}},
            }
        ]
    if t in MATURE:
        s["if"] = {
            "properties": {"status": {"enum": ["developed", "tested"]}},
            "required": ["status"],
        }
        s["then"] = MATURE[t]
    defs[t.capitalize()] = s

defs["Curriculum"] = obj(
    {
        "id": {
            "type": "string",
            "pattern": "^[A-Z][A-Z0-9]*(-[A-Z0-9]+)*$",
            "description": "e.g. BPS-EQ",
        },
        "name": TEXT,
        "subtitle": TEXT,
        "version": {
            "type": "string",
            "pattern": "^\\d+\\.\\d+\\.\\d+(-[0-9A-Za-z.-]+)?$",
            "description": "Semantic version of the content.",
        },
        "language": {
            "type": "string",
            "pattern": "^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$",
            "description": "BCP 47 tag.",
        },
        "license": {
            "type": "string",
            "pattern": "^[A-Za-z0-9][A-Za-z0-9.+-]*$",
            "description": (
                "SPDX id of the default content licence; entities may "
                "override with rights."
            ),
        },
        "translationOf": {
            "type": "string",
            "description": "Curriculum id this is a translation of.",
        },
        "authors": TEXTS,
        "source": {"type": "string"},
        "dateModified": ref("Date"),
        "vision": MD,
        "body": MD,
        "resources": arr(ref("Resource")),
        "stageGoals": arr(
            obj(
                {"endOfYear": ref("YearGroup"), "description": MD},
                ["endOfYear", "description"],
            )
        ),
        "stageOutcomes": STAGE_OUTCOMES,
        "competencyAreas": arr(
            obj(
                {
                    "id": {"type": "string", "pattern": "^ca-[1-9][0-9]*$"},
                    "name": TEXT,
                    "description": MD,
                    "outcomes": arr(ref("Outcome")),
                },
                ["id", "name"],
            )
        ),
        "strands": ref("IdList"),
        "programmes": ref("IdList"),
        "responsibilities": arr(
            obj(
                {
                    "strand": ref("Id"),
                    "yearGroups": arr(
                        ref("YearGroup"),
                        minItems=1,
                        uniqueItems=True,
                        description=(
                            "Omitted = every year of the strand, and its entities "
                            "without a year."
                        ),
                    ),
                    "people": arr(
                        {"type": "string", "pattern": "^[A-Za-z0-9_][A-Za-z0-9_.-]*$"},
                        minItems=1,
                        uniqueItems=True,
                        description=(
                            "BPS editor tokens (user-<Django user id>); imported legacy "
                            "names are preserved."
                        ),
                    ),
                    "note": {"type": "string"},
                },
                ["strand", "people"],
            ),
            description=(
                "Who develops which area (strand x year groups); the editor "
                "shows each person the todos of their areas. Internal: left "
                "out of the public export."
            ),
        ),
    },
    ["id", "name", "version", "language", "license"],
)

defs["Vocabularies"] = obj(
    {
        "rulerSkills": {
            "type": "object",
            "propertyNames": ref("RulerSkill"),
            "additionalProperties": {"type": "object", "additionalProperties": TEXT},
        },
        "frameworks": {
            "type": "object",
            "propertyNames": {"pattern": "^[A-Za-z0-9][A-Za-z0-9.-]*$"},
            "additionalProperties": obj(
                {"name": TEXT, "url": URL, "note": {"type": "string"}}, ["name"]
            ),
        },
        "stages": {
            "type": "object",
            "propertyNames": ref("StageId"),
            "description": (
                "Pedagogical stages (pedagógiai szakaszok, NAT: two years "
                "each), in order. Oak: KeyStage."
            ),
            "additionalProperties": obj(
                {
                    "name": TEXT,
                    "yearGroups": arr(ref("YearGroup"), minItems=1, uniqueItems=True),
                    "summary": MD,
                    "aim": MD,
                },
                ["name", "yearGroups"],
            ),
        },
        "tags": {
            "type": "object",
            "description": (
                "Optional tag registry: slug -> label. When present, entity "
                "tags must be keys here."
            ),
            "additionalProperties": TEXT,
        },
    }
)

entity_dispatch = {
    "type": "object",
    "required": ["type"],
    "properties": {"type": {"enum": TYPES}},
    "allOf": [
        {"if": {"properties": {"type": {"const": t}}}, "then": ref(t.capitalize())}
        for t in TYPES
    ],
}

schema = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": f"https://budapestschool.org/schema/curriculum/{VERSION}/bps-curriculum.schema.json",
    "title": f"BPS Curriculum Schema {VERSION}",
    "description": (
        "Budapest School curriculum data model. Export = "
        "{schemaVersion, curriculum, vocabularies, entities}. "
        "GENERATED by contracts/curriculum/build_schema.py - do not edit by hand."
    ),
    "type": "object",
    "required": ["schemaVersion", "curriculum", "entities"],
    "properties": {
        "schemaVersion": {"type": "string", "pattern": "^0\\.7(\\.\\d+)?$"},
        "curriculum": ref("Curriculum"),
        "vocabularies": ref("Vocabularies"),
        "entities": arr(entity_dispatch),
    },
    "additionalProperties": False,
    "$defs": defs,
}

# ---------- Hungarian definitions from fogalmak.yaml ----------

FOG = yaml.safe_load(
    Path(__file__).with_name("fogalmak.yaml").read_text(encoding="utf-8")
)
problems = []


def annotate(defname, key, props, own_type=None):
    """Adds x-hu (and x-target, x-since) to every property of one definition."""
    own, common, shared = (
        FOG["fields"].get(key) or {},
        FOG["fields"]["common"],
        FOG["shared"],
    )
    for k in own:
        if k not in props:
            problems.append(
                f"fogalmak.yaml: fields.{key}.{k} is not a field of {defname}"
            )
    for k in list(props):
        e = (
            own.get(k)
            or (common.get(k) if own_type and k in BASE else None)
            or shared.get(k)
        )
        if not e:
            problems.append(f"fogalmak.yaml: no definition for {defname}.{k}")
            continue
        p = {**props[k], "x-hu": {"label": e["label"], "definition": e["definition"]}}
        if e.get("target"):
            p["x-target"] = own_type if e["target"] == "same" else e["target"]
        if e.get("since"):
            p["x-since"] = str(e["since"])
        props[k] = p


def describe(defname, d):
    t = FOG["types"].get(
        defname
        if defname[0].isupper() and defname.lower() not in TYPES
        else defname.lower()
    )
    if not t:
        problems.append(f"fogalmak.yaml: no entry under types for {defname}")
        return
    d["title"] = t["en"]
    d["x-hu"] = {k: t[k] for k in ("label", "definition", "example", "oak") if t.get(k)}


for t in TYPES:
    describe(t.capitalize(), defs[t.capitalize()])
    annotate(t.capitalize(), t, defs[t.capitalize()]["properties"], own_type=t)
for name in (
    "Curriculum",
    "Outcome",
    "Provenance",
    "Placeholder",
    "Alignment",
    "Resource",
    "Rights",
    "Alias",
    "Vocabularies",
):
    describe(name, defs[name])
    annotate(name, name, defs[name]["properties"])
describe("Goal", defs["Goal"])
# Reserve the feedback field for module goals, even though extensions are allowed.
defs["ModuleOutcome"] = {
    **defs["Outcome"],
    "properties": {
        k: v
        for k, v in defs["Outcome"]["properties"].items()
        if k not in ("x-bps-goalType", "x-bps-note")
    },
}
# Stage goals and other plain goals carry only the type as a label, not the feedback branch.
defs["Outcome"] = {
    **defs["Outcome"],
    "not": {"required": ["x-bps-goal"]},
    "properties": {k: v for k, v in defs["Outcome"]["properties"].items() if k != "x-bps-goal"},
}
defs["PlainOutcome"] = {
    **defs["Outcome"],
    "properties": {k: v for k, v in defs["Outcome"]["properties"].items() if k != "kind"},
}
defs["StrandLevel"]["x-enum-labels"] = FOG["strandLevels"]
for goal in GOAL_TYPES:
    describe(goal, defs[goal])
    for field, value in defs[goal]["properties"].items():
        defs[goal]["properties"][field] = {**value, "x-hu": FOG["goalFields"][field]}
for goal, (scale, levels) in GOAL_LEVELS.items():
    defs[scale]["x-enum-labels"] = {level: FOG["goalLevels"][level] for level in levels}
    evidence = defs[goal]["properties"]["evidence"]["properties"]
    for level in levels:
        evidence[level] = {**evidence[level], "x-hu": {"label": FOG["goalLevels"][level]}}
for key in FOG["fields"]:
    if key != "common" and key not in TYPES and key not in defs:
        problems.append(f"fogalmak.yaml: fields.{key} matches no definition")
for k in FOG["fields"]["common"]:
    if k not in BASE:
        problems.append(f"fogalmak.yaml: fields.common.{k} is not a common field")
schema["x-hu-glossary"] = FOG["glossary"]
if problems:
    sys.exit("\n".join(problems))

out = Path(__file__).with_name("bps-curriculum.schema.json")
text = json.dumps(schema, ensure_ascii=False, indent=2) + "\n"
if "--check" in sys.argv:
    if not out.exists() or out.read_text(encoding="utf-8") != text:
        sys.exit(f"{out.name} is out of date: run python3 contracts/curriculum/build_schema.py")
    print(f"{out.name} is up to date")
else:
    out.write_text(text, encoding="utf-8")
    print(f"wrote {out}")
