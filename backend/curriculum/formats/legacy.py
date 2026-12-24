"""Upstream BPS 0.7 interchange validation, visibility and export algorithms.

Adapted from jollet_tantargy at 69fbf7f73f0f0164df6c68a5d6433e3df6c06813.
The Django revision service owns writes; this module has no GitLab or file editor.
"""

import copy
import json
import math
import re
from pathlib import Path
from typing import Any
from xml.etree import ElementTree as ET

import jsonschema
import yaml

from curriculum.formats.references import GOOD_LINK, LINK

HERE = Path(__file__).resolve().parent
SCHEMA = json.loads((HERE / "schema" / "bps-curriculum.schema.json").read_text(encoding="utf-8"))
SCHEMA_VERSION = "0.7"
STRAND_LEVEL = "x-bps-strandLevel"
STRAND_LEVELS = tuple(SCHEMA["$defs"]["StrandLevel"]["enum"])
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
# Every field that holds entity ids: "<field>" or "<list>[].<field>" -> referenced type.
# Used by the validator, the public filter and the JSON-LD export alike.
REF_PATHS = {
    "strands": "strand",
    "subStrands": "strand",
    "programmes": "programme",
    "programme": "programme",
    "units": "unit",
    "buildsTowards": "unit",
    "lessons": "lesson",
    "alternativeTo": "lesson",
    "sections[].lessons": "lesson",
    "activities": "activity",
    "phases[].activities": "activity",
    "concepts": "concept",
    "related": "concept",
    "broader": "concept",
    "tools": "tool",
    "threads": "thread",
    "responsibilities[].strand": "strand",
}
CODE = re.compile(r"```.*?```|`[^`\n]*`", re.S)
BAD_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f￾￿]")
SPDX = re.compile(r"^[A-Za-z0-9][A-Za-z0-9.+-]*$")
NOT_SPDX = {"proprietary", "all-rights-reserved"}


class Loader(yaml.SafeLoader):
    """SafeLoader that keeps dates as strings and rejects duplicate or non-text keys."""

    def construct_mapping(self, node, deep=False):
        seen = set()
        for k, _ in node.value:
            key = self.construct_object(k, deep=deep)
            if not isinstance(key, str):
                raise yaml.constructor.ConstructorError(
                    None,
                    None,
                    f"key {k.value!r} is read as {type(key).__name__}; quote it",
                    k.start_mark,
                )
            if key in seen:
                raise yaml.constructor.ConstructorError(
                    None, None, f"duplicate key {key!r}", k.start_mark
                )
            seen.add(key)
        return super().construct_mapping(node, deep)


Loader.yaml_implicit_resolvers = {
    k: [(tag, rx) for tag, rx in v if tag != "tag:yaml.org,2002:timestamp"]
    for k, v in yaml.SafeLoader.yaml_implicit_resolvers.items()
}


class Report:
    def __init__(self) -> None:
        self.errors: list[str] = []
        self.missing: list[str] = []
        self.warnings: list[str] = []


def read_yaml(path: Path, rep: Report, text: str | None = None) -> tuple[bool, Any]:
    """Returns (ok, value)."""
    try:
        if text is None:
            text = path.read_text(encoding="utf-8-sig")
        return True, yaml.load(text, Loader=Loader)
    except UnicodeDecodeError:
        rep.errors.append(f"{path}: not UTF-8 encoded")
    except yaml.YAMLError as ex:
        rep.errors.append(f"{path}: YAML error: {' '.join(str(ex).split())}")
    return False, None


# Retained upstream format/visibility algorithm; covered by round-trip tests.
def load(folder: str | Path, rep: Report) -> dict[str, Any] | None:  # noqa: C901
    folder = Path(folder)
    if not folder.is_dir():
        rep.errors.append(f"{folder}: not a folder")
        return None
    cur = folder / "curriculum.yaml"
    if not cur.exists():
        rep.errors.append(f"{cur}: missing")
        return None
    ok, c = read_yaml(cur, rep)
    if not ok:
        return None
    if not isinstance(c, dict):
        rep.errors.append(f"{cur}: must be a mapping")
        return None
    version = str(c.pop("schemaVersion", "") or "")
    if not version:
        rep.errors.append(f'{cur}: schemaVersion missing (add schemaVersion: "{SCHEMA_VERSION}")')
        return None
    if not re.match(r"^" + re.escape(SCHEMA_VERSION) + r"(\.\d+)?$", version):
        rep.errors.append(
            f"{cur}: written for schema {version}, this tool supports {SCHEMA_VERSION}"
        )
        return None
    doc = {"schemaVersion": version, "curriculum": c, "vocabularies": {}}
    voc = folder / "vocabularies.yaml"
    if voc.exists():
        ok, v = read_yaml(voc, rep)
        if ok and not isinstance(v, (dict, type(None))):
            rep.errors.append(f"{voc}: must be a mapping")
        elif ok:
            doc["vocabularies"] = v or {}
    for p in folder.iterdir():
        if p.is_dir() and not p.name.startswith(".") and p.name not in TYPES:
            rep.errors.append(f"{p}: unknown folder (expected one of: {', '.join(TYPES)})")
    entities = []
    for t in TYPES:
        for p in sorted((folder / t).glob("*")):
            if p.suffix != ".md":
                rep.warnings.append(f"{p}: ignored (not .md)")
                continue
            try:
                text = p.read_text(encoding="utf-8-sig")
            except UnicodeDecodeError:
                rep.errors.append(f"{p}: not UTF-8 encoded")
                continue
            m = re.match(r"^---\r?\n(.*?)\r?\n---\r?\n?(.*)$", text, re.S)
            if not m:
                rep.errors.append(f"{p}: missing YAML front matter")
                continue
            ok, e = read_yaml(p, rep, m.group(1))
            if not ok:
                continue
            if not isinstance(e, dict):
                rep.errors.append(f"{p}: front matter must be a mapping")
                continue
            body = m.group(2).strip()
            if body:
                e["body"] = body
            if e.get("id") != p.stem:
                rep.errors.append(f"{p}: id {e.get('id')!r} != file name")
            if e.get("type") != t:
                rep.errors.append(f"{p}: type {e.get('type')!r} but stored in {t}/")
            entities.append(e)
    doc["entities"] = entities
    return doc


def bad_values(value, where, rep):
    """Characters XML cannot carry, and NaN/Infinity, which JSON cannot."""
    if isinstance(value, dict):
        for k, v in value.items():
            bad_values(v, f"{where}/{k}", rep)
    elif isinstance(value, list):
        for i, v in enumerate(value):
            bad_values(v, f"{where}/{i}", rep)
    elif isinstance(value, float) and not math.isfinite(value):
        rep.errors.append(f"{where}: {value} is not a valid number")
    elif isinstance(value, str) and BAD_CHARS.search(value):
        rep.errors.append(
            f"{where}: contains a control character (U+{ord(BAD_CHARS.search(value).group()):04X})"
        )


def schema_errors(instance, defname, where, rep):
    """Validates against one $defs entry; returns True when valid."""
    sub = {
        "$schema": SCHEMA["$schema"],
        "$defs": SCHEMA["$defs"],
        "$ref": f"#/$defs/{defname}",
    }
    v = jsonschema.Draft202012Validator(sub, format_checker=jsonschema.FormatChecker())
    errs = sorted(v.iter_errors(instance), key=lambda e: list(e.absolute_path))
    for err in errs:
        leaf = (
            err if err.validator in ("oneOf", "anyOf") else jsonschema.exceptions.best_match([err])
        )
        path = "/".join(map(str, leaf.absolute_path))
        if leaf.validator == "additionalProperties":
            known = set(leaf.schema.get("properties", {}))
            extra = sorted(k for k in leaf.instance if k not in known and not k.startswith("x-"))
            msg = f"unknown field(s): {', '.join(extra)}"
        elif leaf.validator == "not" and leaf.validator_value == {"required": ["x-bps-goal"]}:
            msg = "x-bps-goal is allowed only on module goals"
        elif leaf.validator == "not":
            msg = "term, semester and unitNumber are mutually exclusive"
        elif leaf.validator == "anyOf" and all(
            set(s) == {"required"} for s in leaf.validator_value
        ):
            fields = ", ".join(s["required"][0] for s in leaf.validator_value)
            msg = f"a {instance.get('status')} {defname.lower()} needs one of: {fields}"
        elif leaf.validator in ("oneOf", "anyOf"):
            shown = json.dumps(leaf.instance, ensure_ascii=False)
            shown = shown if len(shown) < 60 else shown[:60] + "…"
            msg = f"{shown} must be {leaf.schema.get('description', 'one of the allowed forms')}"
        elif leaf.validator == "format":
            msg = f"{leaf.instance!r} is not a valid {leaf.validator_value}"
        else:
            msg = leaf.message if len(leaf.message) < 200 else leaf.message[:200] + "…"
        rep.errors.append(f"schema: {where}{'/' + path if path else ''}: {msg}")
    return not errs


def ref_values(o):
    """Yields (holder, field, target_type) for every id-holding field of an object."""
    for path, target in REF_PATHS.items():
        outer, _, inner = path.partition("[].")
        if not inner:
            if outer in o:
                # alternativeTo points to an entity of the same type (lesson or unit)
                yield o, outer, ((o.get("type") or target) if outer == "alternativeTo" else target)
        else:
            for item in o.get(outer) or []:
                if isinstance(item, dict) and inner in item:
                    yield item, inner, target


def outcome_lists(o):
    """All outcome lists of an object: outcomes, learningOutcomes,
    stageOutcomes[].outcomes, competencyAreas[].outcomes."""
    lists = [o.get("outcomes") or [], o.get("learningOutcomes") or []]
    lists += [
        x.get("outcomes") or []
        for x in (o.get("stageOutcomes") or []) + (o.get("competencyAreas") or [])
    ]
    return lists


def _strip_goal_fields(holder: dict[str, Any], field: str, *keys: str) -> None:
    rows = holder.get(field)
    if isinstance(rows, list):
        for goal in rows:
            if isinstance(goal, dict):
                for key in keys:
                    goal.pop(key, None)


def strip_legacy_goal_types(document: dict[str, Any]) -> None:
    """Project stored or imported goals onto the current interchange schema."""
    for owner in (document["curriculum"], *document["entities"]):
        owner_type = owner.get("type")
        if owner_type == "unit":
            continue
        if owner_type == "strand":
            _strip_goal_fields(owner, "outcomes", "kind", "x-bps-goal")
        _strip_goal_fields(owner, "learningOutcomes", "x-bps-goal")
        for field, keys in (
            ("stageOutcomes", ("kind", "x-bps-goal")),
            ("competencyAreas", ("x-bps-goal",)),
        ):
            groups = owner.get(field)
            if isinstance(groups, list):
                for group in groups:
                    if isinstance(group, dict):
                        _strip_goal_fields(group, "outcomes", *keys)


def strand_depths(root, strands):
    """Depth below the subject, counting only paths from declared pillars."""
    pending = [(slug, 0) for slug in root.get("strands", [])]
    depths = {}
    while pending:
        slug, depth = pending.pop()
        if slug not in strands or slug in depths:
            continue
        depths[slug] = depth
        pending.extend((child, depth + 1) for child in strands[slug].get("subStrands", []))
    return depths


def strand_parents(strands, rep):
    parents = {}
    for slug, strand in strands.items():
        for child in strand.get("subStrands", []):
            if child in parents:
                rep.errors.append(f"strand/{child}: sub-strand of both {parents[child]} and {slug}")
            parents[child] = slug
    return parents


def leads_to_cycle(slug, parents):
    seen, ancestor = {slug}, parents.get(slug)
    while ancestor and ancestor not in seen:
        seen.add(ancestor)
        ancestor = parents.get(ancestor)
    return ancestor in seen


def check_strand_tree(root, strands, rep):
    parents = strand_parents(strands, rep)
    pillars = set(root.get("strands", []))
    classified = any(STRAND_LEVEL in strand for strand in strands.values())
    depths = strand_depths(root, strands)
    for slug, strand in strands.items():
        where = "strand/" + slug
        level = strand.get(STRAND_LEVEL)
        if slug in pillars and slug in parents:
            rep.errors.append(f"{where}: listed as a pillar and as a child of {parents[slug]}")
        if slug in depths:
            depth = depths[slug]
            if depth >= len(STRAND_LEVELS):
                rep.errors.append(f"{where}: a topic cannot have children")
            elif level and level != STRAND_LEVELS[depth]:
                rep.errors.append(f"{where}: {STRAND_LEVEL} must be {STRAND_LEVELS[depth]}")
        elif classified:
            rep.errors.append(f"{where}: a strand must have a parent in the classified tree")
        elif slug not in parents:
            rep.warnings.append(f"{where}: neither in curriculum.strands nor a sub-strand")
        if leads_to_cycle(slug, parents):
            rep.errors.append(f"{where}: subStrands form a cycle")


def check_stage_groups(owner, groups, stages, rep):
    keys = [group["stage"] for group in groups]
    for key in keys:
        if key not in stages:
            rep.errors.append(f"{owner}: stage {key!r} not in vocabularies.stages")
    if len(keys) != len(set(keys)):
        rep.errors.append(f"{owner}: a stage appears twice in stageOutcomes")


def ids_in(val):
    return [x for x in (val if isinstance(val, list) else [val]) if isinstance(x, str)]


def durations(o, path=""):
    for k, v in o.items():
        if k == "durationMinutes":
            yield f"{path}{k}", v
        elif isinstance(v, list):
            for i, x in enumerate(v):
                if isinstance(x, dict):
                    yield from durations(x, f"{path}{k}/{i}/")


# Retained upstream format/visibility algorithm; covered by round-trip tests.
def check(doc, rep):  # noqa: C901
    cur = doc["curriculum"]
    cur_ok = schema_errors(cur, "Curriculum", "curriculum", rep)
    bad_values(cur, "curriculum", rep)
    voc_ok = schema_errors(doc.get("vocabularies") or {}, "Vocabularies", "vocabularies", rep)
    ents = doc["entities"]
    by, ok = {}, []
    for e in ents:
        t, i = e.get("type"), e.get("id")
        if not isinstance(i, str) or t not in TYPES:
            schema_errors(e, t.capitalize() if t in TYPES else "Unit", f"{t}/{i}", rep)
            continue
        if (t, i) in by:
            rep.errors.append(f"duplicate id: {t}/{i}")
        by[(t, i)] = e
        bad_values(e, f"{t}/{i}", rep)
        if schema_errors(e, t.capitalize(), f"{t}/{i}", rep):
            ok.append(e)
    # Structural checks only run on schema-valid objects, so malformed input
    # gives the schema error above instead of a crash here.

    voc = (doc.get("vocabularies") or {}) if voc_ok else {}
    frameworks = set((voc.get("frameworks") or {}).keys())
    tag_registry = voc.get("tags")
    stages = voc.get("stages") or {}
    if cur_ok:
        check_strand_tree(cur, {e["id"]: e for e in ok if e["type"] == "strand"}, rep)
    for e in ok:
        for f in (e.get("provenance") or {}).get("unreviewedFields") or []:
            where = f"{e['type']}/{e['id']}: provenance.unreviewedFields"
            if f not in SCHEMA["$defs"][e["type"].capitalize()]["properties"] or f in (
                "id",
                "type",
                "provenance",
            ):
                rep.errors.append(f"{where}: {f} is not a field of {e['type']}")
            elif e.get(f) in (None, "", [], {}):
                rep.warnings.append(f"{where}: {f} is empty, remove it from the list")
    if cur_ok:
        prog_years = {y for e in ok if e["type"] == "programme" for y in e.get("yearGroups") or []}
        owner = {}
        for k, r in enumerate(cur.get("responsibilities") or []):
            where = f"curriculum.responsibilities[{k}]"
            for y in r.get("yearGroups") or [None]:
                if y is not None and y not in prog_years:
                    rep.warnings.append(f"{where}: year {y} is in no programme")
                prev = owner.setdefault((r["strand"], y), (k, set(r["people"])))
                if prev[0] != k and prev[1] != set(r["people"]):
                    rep.warnings.append(
                        f"{where}: strand {r['strand']}"
                        + (f", year {y}" if y is not None else "")
                        + f" already has other people in responsibilities[{prev[0]}]"
                    )
    sources = ([("curriculum", cur)] if cur_ok else []) + [
        (f"{e['type']}/{e['id']}", e) for e in ok
    ]
    stage_of = {
        f"{owner}#{outcome['id']}": group["stage"]
        for owner, content in sources
        for group in content.get("stageOutcomes", [])
        for outcome in group["outcomes"]
    }

    def outcome_ids(base):
        if base == "curriculum":
            return (
                set()
                if not cur_ok
                else {ca["id"] for ca in cur.get("competencyAreas", [])}
                | {o["id"] for group in outcome_lists(cur) for o in group}
            )
        t, _, i = base.partition("/")
        e = by.get((t, i))
        if not e or e not in ok:
            return None
        return {oc.get("id") for coll in outcome_lists(e) for oc in coll}

    def resolve(ref, where):
        """ref like 'unit/x#lo-1' or 'curriculum#ca-1'"""
        base, _, frag = ref.partition("#")
        if base != "curriculum":
            t, _, i = base.partition("/")
            if (t, i) not in by:
                rep.missing.append(f"{where} -> {base}")
                return
        if frag:
            ids = outcome_ids(base)
            if ids is not None and frag not in ids:
                rep.missing.append(f"{where} -> {ref}")

    for name, o in sources:
        for holder, field, target in ref_values(o):
            for r in ids_in(holder[field]):
                if (target, r) not in by:
                    rep.missing.append(f"{name}.{field} -> {target}/{r}")
        if name != "curriculum" and "replaces" in o:
            seen, nxt = {o["id"]}, o["replaces"]
            if nxt == o["id"]:
                rep.errors.append(f"{name}: replaces itself")
            elif (o["type"], nxt) not in by:
                rep.missing.append(f"{name}.replaces -> {o['type']}/{nxt}")
            else:
                if by[(o["type"], nxt)].get("status") != "archived":
                    rep.warnings.append(f"{name}: replaces {nxt}, which is not status: archived")
                while (o["type"], nxt) in by and nxt not in seen:
                    seen.add(nxt)
                    nxt = by[(o["type"], nxt)].get("replaces")
                if nxt in seen:
                    rep.errors.append(f"{name}: replaces chain forms a cycle")
        if name != "curriculum":
            for field in (
                "buildsTowards",
                "related",
                "broader",
                "alternativeTo",
                "subStrands",
            ):
                if o["id"] in ids_in(o.get(field, [])):
                    rep.errors.append(f"{name}: {field} points to itself")
        for a in o.get("alignments") or []:
            if a.get("framework") not in frameworks:
                rep.errors.append(
                    f"{name}: alignment framework {a.get('framework')!r} "
                    f"not in vocabularies.frameworks"
                )
        if tag_registry is not None:
            for tag in o.get("tags") or []:
                if tag not in tag_registry:
                    rep.warnings.append(f"{name}: tag {tag!r} not in vocabularies.tags")
        for coll in outcome_lists(o):
            for oc in coll:
                for s in oc.get("supports") or []:
                    resolve(s, f"{name}#{oc.get('id')}.supports")
        for pk in o.get("priorKnowledge") or []:
            if pk.get("ref"):
                resolve(pk["ref"], f"{name}.priorKnowledge")
        ar = o.get("ageRange") or {}
        if (
            isinstance(ar.get("min"), int)
            and isinstance(ar.get("max"), int)
            and ar["min"] > ar["max"]
        ):
            rep.errors.append(f"{name}: ageRange min {ar['min']} > max {ar['max']}")
        if o.get("type") == "unit" and "yearGroup" in o:
            for oc in o.get("learningOutcomes") or []:
                for s in oc.get("supports") or []:
                    st = stage_of.get(s)
                    if st in stages and o["yearGroup"] not in stages[st]["yearGroups"]:
                        rep.warnings.append(
                            f"{name}#{oc['id']}: supports {s} (stage {st}), "
                            f"but the unit is in year {o['yearGroup']}"
                        )
        for raw in LINK.findall(CODE.sub("", json.dumps(o, ensure_ascii=False))):
            m = GOOD_LINK.match(raw)
            if not m:
                rep.errors.append(
                    f"{name}: malformed wikilink [[{raw}]] (use "
                    f"[[type/id]], [[type/id#lo-1]] or [[type/id|label]])"
                )
                continue
            base = m.group(3) or f"{m.group(1)}/{m.group(2)}"
            resolve(base + (f"#{m.group(4)}" if m.group(4) else ""), f"{name}: wikilink")
        for path, d in durations(o):
            if isinstance(d, dict) and d["min"] > d["max"]:
                rep.errors.append(f"{name}/{path}: min {d['min']} > max {d['max']}")
        if o.get("type") in ("unit", "strand", "programme") or (
            name == "curriculum" and "stageOutcomes" in o
        ):
            ids = [x.get("id") for coll in outcome_lists(o) for x in coll]
            if name == "curriculum":
                ids.extend(area["id"] for area in o.get("competencyAreas", []))
            if len(ids) != len(set(ids)):
                rep.errors.append(f"{name}: duplicate outcome id")
        if "stageOutcomes" in o:
            check_stage_groups(name, o["stageOutcomes"], stages, rep)
        if o.get("type") in ("unit", "strand"):
            for r in o.get("rubric") or []:
                for lo in r.get("outcomes") or []:
                    if lo not in ids:
                        rep.missing.append(f"{name}.rubric -> {lo}")
        if o.get("type") == "unit":
            lessons = ids_in(o.get("lessons") or [])
            if len(lessons) != len(set(lessons)):
                rep.errors.append(f"{name}: a lesson is listed twice in lessons")
            for sec in o.get("sections") or []:
                for lesson_ref in sec.get("lessons") or []:
                    if lesson_ref not in lessons:
                        rep.errors.append(
                            f"{name}: section {sec.get('title')!r} "
                            f"lists {lesson_ref}, which is not in lessons"
                        )
        if (
            o.get("type") == "lesson"
            and isinstance(o.get("durationMinutes"), int)
            and o.get("phases")
        ):
            mins = [p.get("durationMinutes") for p in o["phases"] if not p.get("optional")]
            if all(isinstance(x, int) for x in mins) and sum(mins) != o["durationMinutes"]:
                rep.warnings.append(
                    f"{name}: phases add up to {sum(mins)} minutes, "
                    f"durationMinutes is {o['durationMinutes']}"
                )

    listed_in = {}
    for p in (e for e in ok if e["type"] == "programme"):
        for u in p.get("units") or []:
            listed_in.setdefault(u, []).append(p["id"])
            unit = by.get(("unit", u))
            if not unit or unit not in ok:
                continue
            if "yearGroup" in unit and unit["yearGroup"] not in p["yearGroups"]:
                rep.errors.append(
                    f"programme/{p['id']}: unit {u} has yearGroup "
                    f"{unit['yearGroup']}, not in {p['yearGroups']}"
                )
            if unit.get("status") == "archived" and p.get("status") != "archived":
                rep.warnings.append(f"programme/{p['id']}: lists archived unit {u}")
    for e in ok:
        if e["type"] != "unit":
            continue
        prog = e.get("programme")
        if prog and by.get(("programme", prog)) in ok and prog not in listed_in.get(e["id"], []):
            rep.errors.append(
                f"unit/{e['id']}: programme {prog!r}, but "
                f"programme/{prog} does not list it in units"
            )
        if not prog and e["id"] not in listed_in and e.get("status") != "archived":
            rep.warnings.append(f"unit/{e['id']}: not in any programme")
    used = {
        lesson_ref
        for e in ok
        if e["type"] == "unit"
        for lesson_ref in ids_in(e.get("lessons") or [])
    }
    for e in ok:
        if e["type"] == "lesson" and e["id"] not in used and e.get("status") != "archived":
            rep.warnings.append(f"lesson/{e['id']}: not listed in any unit")
    rep.missing = sorted(set(rep.missing))


# ---------- public filter ----------


def hidden_entities(doc, extra_hidden=frozenset(), include_internal=False):
    """Internal entities plus children listed only by hidden parents."""
    ents = doc["entities"]
    hidden = set(extra_hidden)
    hidden.update(
        (e["type"], e["id"])
        for e in ents
        if (not include_internal and e.get("visibility") == "internal")
    )
    while True:
        before = len(hidden)
        for child, parent_type, field in (
            ("strand", "strand", "subStrands"),
            ("unit", "programme", "units"),
            ("lesson", "unit", "lessons"),
        ):
            parents = {}
            for e in ents:
                if e["type"] == parent_type:
                    for c in ids_in(e.get(field) or []):
                        parents.setdefault(c, []).append((parent_type, e["id"]))
                if child == "unit" and e["type"] == "unit" and e.get("programme"):
                    parents.setdefault(e["id"], []).append((parent_type, e["programme"]))
            for c, ps in parents.items():
                if all(p in hidden for p in ps):
                    hidden.add((child, c))
        if len(hidden) == before:
            return hidden


# Retained upstream format/visibility algorithm; covered by round-trip tests.
def public_only(doc, extra_hidden=frozenset(), include_internal=False):  # noqa: C901
    d = copy.deepcopy(doc)
    if not include_internal:
        d["curriculum"].pop("responsibilities", None)  # internal: who works on what
    hidden = hidden_entities(d, extra_hidden, include_internal)
    d["entities"] = [e for e in d["entities"] if (e["type"], e["id"]) not in hidden]

    def gone(ref):
        base = ref.partition("#")[0]
        return base != "curriculum" and tuple(base.split("/", 1)) in hidden

    def unlink(text):
        """A wikilink to hidden content becomes its label (or nothing)."""

        def sub(m):
            g = GOOD_LINK.match(m.group(1))
            if g and g.group(1) and (g.group(1), g.group(2)) in hidden:
                return g.group(5) or ""
            return m.group(0)

        return LINK.sub(sub, text)

    def clean(value):
        if isinstance(value, dict):
            return {k: clean(v) for k, v in value.items()}
        if isinstance(value, list):
            return [clean(v) for v in value]
        return unlink(value) if isinstance(value, str) else value

    for o in [d["curriculum"]] + d["entities"]:
        for holder, field, target in list(ref_values(o)):
            val = holder[field]
            if isinstance(val, list):
                holder[field] = [
                    x for x in val if not (isinstance(x, str) and (target, x) in hidden)
                ]
            elif (target, val) in hidden:
                del holder[field]
        if "replaces" in o and (o.get("type"), o["replaces"]) in hidden:
            del o["replaces"]
        for coll in outcome_lists(o):
            for oc in coll:
                if "supports" in oc:
                    oc["supports"] = [s for s in oc["supports"] if not gone(s)]
        if "priorKnowledge" in o:
            for pk in o["priorKnowledge"]:
                if gone(pk.get("ref", "")):
                    del pk["ref"]
            o["priorKnowledge"] = [pk for pk in o["priorKnowledge"] if pk]
        if "resources" in o and not include_internal:
            o["resources"] = [r for r in o["resources"] if r.get("visibility") != "internal"]
        for k in list(o):
            o[k] = clean(o[k])
    return d


# ---------- exports ----------

FN = "http://www.w3.org/2005/xpath-functions"


def to_xml(doc):
    """W3C XPath 3.1 json-to-xml representation: lossless, any key allowed."""
    ET.register_namespace("", FN)

    def node(parent, value, key=None):
        if isinstance(value, dict):
            el = ET.SubElement(parent, f"{{{FN}}}map")
            for k, v in value.items():
                node(el, v, k)
        elif isinstance(value, list):
            el = ET.SubElement(parent, f"{{{FN}}}array")
            for v in value:
                node(el, v)
        elif isinstance(value, bool):
            el = ET.SubElement(parent, f"{{{FN}}}boolean")
            el.text = "true" if value else "false"
        elif isinstance(value, (int, float)):
            el = ET.SubElement(parent, f"{{{FN}}}number")
            el.text = str(value)
        elif value is None:
            el = ET.SubElement(parent, f"{{{FN}}}null")
        else:
            el = ET.SubElement(parent, f"{{{FN}}}string")
            el.text = str(value)
        if key is not None:
            el.set("key", key)
        return el

    holder = ET.Element("holder")
    root = node(holder, doc)
    ET.indent(root)
    return ET.tostring(root, encoding="unicode", xml_declaration=True)


def ref_iri(ref):
    (
        "'unit/x#lo-1' stays, 'curriculum#ca-1' -> '#ca-1' (both re"
        "lative to the curriculum base IRI)."
    )
    return ref[len("curriculum") :] if ref.startswith("curriculum#") else ref


def licence(holder):
    """SPDX ids become licence IRIs; 'proprietary' and the like stay a statement."""
    v = holder.pop("license", None)
    if v is None:
        return
    if SPDX.match(v) and v not in NOT_SPDX:
        holder["license"] = f"https://spdx.org/licenses/{v}"
    else:
        holder["rightsStatement"] = v


# Retained upstream format/visibility algorithm; covered by round-trip tests.
def to_jsonld(doc):  # noqa: C901
    """Linked-data view: entity @id '<type>/<id>', outcome @id '<type>/<id>#<oid>',
    competency '#<id>', references as typed IRIs, all relative to the curriculum base IRI.
    """

    def iris(t, v):
        return (
            [f"{t}/{i}" if isinstance(i, str) else i for i in v]
            if isinstance(v, list)
            else f"{t}/{v}"
        )

    def outcomes(coll, prefix):
        for o in coll or []:
            o["id"] = f"{prefix}#{o['id']}"
            if "supports" in o:
                o["supports"] = [ref_iri(s) for s in o["supports"]]

    cur = copy.deepcopy(doc["curriculum"])
    node = {"id": "", "type": "Curriculum", "identifier": cur.pop("id")}
    node.update(cur)
    node["strandOrder"] = iris("strand", node.pop("strands", []))
    node["programmes"] = iris("programme", node.get("programmes", []))
    licence(node)
    for ca in node.get("competencyAreas", []):
        outcomes(ca.get("outcomes"), "")
        ca["id"] = f"#{ca['id']}"
    for group in node.get("stageOutcomes", []):
        outcomes(group["outcomes"], "")
        group["stage"] = f"stage/{group['stage']}"
    graph = [node]
    voc = doc.get("vocabularies") or {}
    for skill, labels in (voc.get("rulerSkills") or {}).items():
        graph.append({"id": f"bps:ruler-{skill}", "type": "RulerSkill", "prefLabel": labels})
    for sid, st in (voc.get("stages") or {}).items():
        graph.append({"id": f"stage/{sid}", "type": "Stage", "identifier": sid, **st})
    for e in doc["entities"]:
        n = copy.deepcopy(e)
        t = n["type"]
        n["id"] = f"{t}/{e['id']}"
        n["type"] = t.capitalize()
        for holder, field, target in list(ref_values(n)):
            holder[field] = iris(target, holder[field])
        if "replaces" in n:
            n["replaces"] = f"{t}/{n['replaces']}"
        for coll in outcome_lists(n):
            outcomes(coll, f"{t}/{e['id']}")
        for so in n.get("stageOutcomes", []):
            so["stage"] = f"stage/{so['stage']}"
        for r in n.get("rubric", []):
            if "outcomes" in r:
                r["outcomes"] = [f"{t}/{e['id']}#{x}" for x in r["outcomes"]]
        for pk in n.get("priorKnowledge", []):
            if "ref" in pk:
                pk["ref"] = ref_iri(pk["ref"])
        if "rights" in n:
            licence(n["rights"])
        for res in n.get("resources", []):
            if "rights" in res:
                licence(res["rights"])
        graph.append(n)
    ctx = json.loads((HERE / "schema" / "context.jsonld").read_text(encoding="utf-8"))["@context"]
    base = f"https://budapestschool.org/curriculum/{doc['curriculum']['id']}/"
    return {"@context": [ctx, {"@base": base}], "@graph": graph}


# ---------- coverage ----------
