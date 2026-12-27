"""Selection of printable sections from a published curriculum document."""

import re
from collections import defaultdict
from itertools import groupby

from curriculum.formats.storage import GRAPH_KEY

EQ_STRAND = "erzelmi-intelligencia"
BLOCKS = {
    "cover": "Borító",
    "intro": "Kiadvány bevezetője",
    "contents": "Tartalomjegyzék",
    "pillar_summary": "Pillér és fejlesztési területek összefoglalója",
    "pillar_description": "Pillér és fejlesztési területek leírása",
    "general_goals": "Általános tanulási célok",
    "stage_goals": "Szakaszcélok",
    "year_goals": "Évfolyamcélok",
    "programme": "Tanulási ívek",
    "module": "Modulvázak",
    "module_goals": "Modulcélok",
    "lessons": "Foglalkozások",
    "assessment": "Értékelési feladatok",
    "rubric": "Értékelési szempontok",
    "sources": "Forrásjelölések",
}
MODULE_BLOCKS = {"module", "module_goals", "lessons", "assessment", "rubric"}
ORIGINAL_BLOCKS = [
    "cover",
    "intro",
    "contents",
    "programme",
    "module",
    "module_goals",
    "lessons",
    "assessment",
    "rubric",
    "sources",
]


def default_selection(*, legacy=False):
    blocks = [*ORIGINAL_BLOCKS, "pillar_summary", "pillar_description"]
    if legacy:
        blocks.extend(["general_goals", "stage_goals"])
    return {
        "pillars": [EQ_STRAND] if legacy else None,
        "years": None,
        "excluded_modules": [],
        "blocks": blocks,
        "pillar_sections": ({EQ_STRAND: ["preamble", "Vízió", "Összegzés"]} if legacy else {}),
    }


def original_selection():
    return {**default_selection(legacy=True), "blocks": ORIGINAL_BLOCKS}


def strand_index(document):
    return {e["id"]: e for e in document["entities"] if e["type"] == "strand"}


def descendant_ids(strands, roots):
    """Walk stored child order, keeping shared descendants once."""
    result = []
    seen = set()

    def visit(key):
        if key in seen or key not in strands:
            return
        seen.add(key)
        result.append(key)
        for child in strands[key].get("subStrands", []):
            visit(child)

    for root in roots:
        visit(root)
    return result


def selected_pillars(document, selection):
    allowed = selection["pillars"]
    roots = document["curriculum"].get("strands", allowed or list(strand_index(document)))
    return [key for key in roots if allowed is None or key in allowed]


def body_sections(body):
    """Use the published Markdown headings as selection keys; keep fenced code intact."""
    sections = []
    key, label, lines = "preamble", "Bevezető / cél", []
    fence = None
    used = {key}
    for line in (body or "").splitlines():
        marker = re.match(r"^\s*(`{3,}|~{3,})", line)
        if marker:
            char = marker[1][0]
            fence = None if fence == char else char if fence is None else fence
        heading = None if fence or marker else re.match(r"^ {0,3}#{1,6}\s+(.+?)\s*#*\s*$", line)
        if heading:
            if any(part.strip() for part in lines):
                sections.append({"key": key, "label": label, "body": "\n".join(lines)})
            label = heading[1].strip()
            key = label
            suffix = 2
            while key in used:
                key = f"{label} ({suffix})"
                suffix += 1
            used.add(key)
            lines = [line]
        else:
            lines.append(line)
    if any(part.strip() for part in lines):
        sections.append({"key": key, "label": label, "body": "\n".join(lines)})
    return sections


def stage_years(document, stage):
    return document.get("vocabularies", {}).get("stages", {}).get(stage, {}).get("yearGroups", [])


def goal_lists(goals, prose):
    """Keep the flat text list available to custom publication templates."""
    groups = [
        {"chapter": title, "texts": [prose(goal["text"]) for goal in items]}
        for title, items in groupby(goals, key=lambda goal: goal.get("chapter"))
    ]
    return {
        "outcome_groups": groups,
        "outcomes": [text for group in groups for text in group["texts"]],
    }


def goal_groups(document, strand, selection, prose):
    blocks = set(selection["blocks"])
    years = selection["years"]
    groups = []
    general = list(strand.get("outcomes", [])) + list(strand.get("learningOutcomes", []))
    if "general_goals" in blocks and general:
        groups.append(
            {
                "kind": "general",
                "label": "",
                "summary": "",
                "body": "",
                **goal_lists(general, prose),
            }
        )
    if "stage_goals" in blocks:
        for group in strand.get("stageOutcomes", []):
            stage = group["stage"]
            if years is not None and not set(years).intersection(stage_years(document, stage)):
                continue
            outcomes = group.get("outcomes", [])
            summary = prose(group.get("summary"))
            body = prose(group.get("body"))
            if outcomes or summary or body:
                groups.append(
                    {
                        "kind": "stage",
                        "label": stage,
                        **goal_lists(outcomes, prose),
                        "summary": summary,
                        "body": body,
                    }
                )
    if "year_goals" in blocks:
        owned = {
            f"strand/{strand['id']}#{o['id']}": o
            for o in general
            + [o for g in strand.get("stageOutcomes", []) for o in g.get("outcomes", [])]
        }
        annual = defaultdict(dict)
        for placement in document["curriculum"].get(GRAPH_KEY, {}).get("placements", []):
            ref = placement["outcome"]
            if ref in owned:
                for year in placement.get("yearGroups", []):
                    if years is None or year in years:
                        annual[year][ref] = owned[ref]
        groups.extend(
            {
                "kind": "year",
                "label": year,
                "summary": "",
                "body": "",
                **goal_lists(outcomes.values(), prose),
            }
            for year, outcomes in sorted(annual.items())
        )
    return groups


def strand_section(document, strand, selection, prose, *, is_root):
    blocks = selection["blocks"]
    keys = selection["pillar_sections"].get(strand["id"])
    # Root descriptions retain the selected headings; descendant descriptions are
    # complete by default and can be narrowed with their own selection entry.
    if keys is None and is_root:
        keys = []
    description = []
    if "pillar_description" in blocks:
        description = [
            prose(part["body"])
            for part in body_sections(strand.get("body") or strand.get("description"))
            if keys is None or part["key"] in keys
        ]
    return {
        "id": strand["id"],
        "name": strand["name"],
        "summary": prose(strand.get("summary")) if "pillar_summary" in blocks else "",
        "description": description,
        "groups": goal_groups(document, strand, selection, prose),
    }


def pillar_context(document, selection, prose):
    strands = strand_index(document)
    result = []
    for key in selected_pillars(document, selection):
        if key not in strands:
            continue
        sections = [
            strand_section(document, strands[desc], selection, prose, is_root=desc == key)
            for desc in descendant_ids(strands, [key])
        ]
        root = sections[0]
        visible = [
            section
            for section in sections
            if section["summary"] or section["description"] or section["groups"]
        ]
        if not visible:
            continue
        result.append(
            {
                "id": key,
                "name": root["name"],
                "summary": root["summary"],
                "description": root["description"],
                "goals": [
                    {"name": section["name"], "groups": section["groups"]}
                    for section in visible
                    if section["groups"]
                ],
                "sections": visible,
            }
        )
    return result
