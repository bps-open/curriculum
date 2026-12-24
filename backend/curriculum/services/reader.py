"""Permission-projected browsing, backlinks and full pedagogical text search."""

import re

from unidecode import unidecode

from curriculum.formats import legacy
from curriculum.formats.storage import GRAPH_KEY

TITLES = {
    "strand": "Pillér",
    "programme": "Tanulási ív",
    "unit": "Modul",
    "lesson": "Foglalkozás",
    "concept": "Fogalom",
    "tool": "Eszköz",
    "activity": "Gyakorlat",
    "thread": "Tanulási szál",
    "curriculum": "Kurikulum",
}


def text_values(value, path=""):
    if isinstance(value, dict):
        for key, child in value.items():
            if key not in {
                "provenance",
                "responsibilities",
                "id",
                "type",
                "reviewed",
            } and not key.startswith("x-"):
                yield from text_values(child, path + "." + key)
    elif isinstance(value, list):
        for index, child in enumerate(value):
            yield from text_values(child, path + f"[{index}]")
    elif isinstance(value, str):
        yield path.removeprefix("."), value


def normal(value):
    return unidecode(value).casefold()


def memberships(document):
    entities = {e["type"] + "/" + e["id"]: e for e in document["entities"]}
    pillars = {key: set(e.get("strands", [])) for key, e in entities.items()}
    years = {
        key: set(e.get("yearGroups", [])) | ({e["yearGroup"]} if "yearGroup" in e else set())
        for key, e in entities.items()
    }
    parents = {
        child: e["id"]
        for e in entities.values()
        if e["type"] == "strand"
        for child in e.get("subStrands", [])
    }
    for key, e in entities.items():
        if e["type"] == "strand":
            pillars[key].add(e["id"])
    for _ in range(3):
        for key, e in entities.items():
            for field, kind in [("units", "unit"), ("lessons", "lesson")]:
                for slug in e.get(field, []):
                    target = kind + "/" + slug if isinstance(slug, str) else None
                    if target in entities:
                        pillars[target] |= pillars[key]
                        years[target] |= years[key]
    for _key, values in pillars.items():
        for value in list(values):
            seen = set()
            while value in parents and value not in seen:
                seen.add(value)
                value = parents[value]
                values.add(value)
    return pillars, years


def matching_outcomes(document, terms, pillar, year):
    names = reference_names(document)
    return [
        {
            "reference": node["reference"],
            "type": "outcome",
            "name": node["name"],
            "status": None,
            "snippet": names[node["owner"]],
            "field": "text",
            "years": node["years"],
        }
        for node in learning_map(document)["nodes"]
        if node["type"] == "outcome"
        and (not pillar or pillar in node["pillars"])
        and (year is None or year in node["years"])
        and all(term in normal(node["name"]) for term in terms)
    ]


def search(
    document,
    *,
    query="",
    kind="",
    pillar="",
    year=None,
    page=1,
    page_size=30,
    include_outcomes=False,
):
    pillars, years = memberships(document)
    terms = normal(query).split()
    values = list(document["entities"])
    if not kind or kind == "curriculum":
        root = document["curriculum"]
        values = [
            dict(
                root,
                type="curriculum",
                body=root.get("body", "")
                + "\n"
                + "\n".join(v for _, v in text_values(document.get("vocabularies", {}))),
            )
        ] + values
    graph = document["curriculum"].get(GRAPH_KEY, {})
    rationales = {}
    for row in graph.get("relations", []) + graph.get("placements", []):
        owner = row.get("source", row.get("outcome", "")).partition("#")[0]
        if row.get("rationale"):
            rationales.setdefault(owner, []).append(row["rationale"])
    found = []
    for e in values:
        key = e["type"] + "/" + e["id"]
        if kind and e["type"] != kind:
            continue
        if pillar and pillar not in pillars.get(key, set()):
            continue
        if year is not None and year not in years.get(key, set()):
            continue
        fields = list(text_values(e))
        graph_owner = "curriculum" if e["type"] == "curriculum" else key
        fields += [("learningGraph.rationale", text) for text in rationales.get(graph_owner, [])]
        haystack = normal("\n".join(value for _, value in fields))
        if any(term not in haystack for term in terms):
            continue
        path, snippet = next(
            ((p, v) for p, v in fields if terms and any(t in normal(v) for t in terms)),
            ("summary", e.get("summary") or e.get("body") or ""),
        )
        if len(snippet) > 240:
            position = min(
                (normal(snippet).find(t) for t in terms if t in normal(snippet)),
                default=0,
            )
            start = max(0, position - 70)
            snippet = ("…" if start else "") + snippet[start : start + 240] + "…"
        found.append(
            {
                "reference": "curriculum" if e["type"] == "curriculum" else key,
                "type": e["type"],
                "name": e["name"],
                "status": e.get("status"),
                "snippet": snippet,
                "field": path,
                "years": sorted(years.get(key, [])),
            }
        )
    if include_outcomes and not kind:
        found += matching_outcomes(document, terms, pillar, year)
    found.sort(
        key=lambda r: (
            not normal(r["name"]).startswith(normal(query)),
            any(term not in normal(r["name"]) for term in terms),
            normal(r["name"]),
            r["reference"],
        )
    )
    start = (page - 1) * page_size
    return {
        "count": len(found),
        "page": page,
        "page_size": page_size,
        "results": found[start : start + page_size],
    }


def reference_names(document):
    """Current titles of everything a `[[type/id#outcome]]` link can point at."""
    names = {"curriculum": document["curriculum"]["name"]}
    for e in document["entities"]:
        names[e["type"] + "/" + e["id"]] = e["name"]
    for node in learning_map(document)["nodes"]:
        names[node["reference"]] = node["name"]
    return names


def backlinks(document, reference):
    result = []
    base = reference.partition("#")[0]
    sources = [
        ("curriculum", document["curriculum"]),
        *((e["type"] + "/" + e["id"], e) for e in document["entities"]),
    ]
    for key, e in sources:
        if key == base:
            continue
        links = set()
        if key != "curriculum":
            for holder, field, target in legacy.ref_values(e):
                links.update(target + "/" + slug for slug in legacy.ids_in(holder[field]))
        for group in legacy.outcome_lists(e):
            for outcome in group:
                links.update(outcome.get("supports", []))
        links.update(p.get("ref", "") for p in e.get("priorKnowledge", []))
        for _, text in text_values(e):
            links.update(re.findall(r"\[\[([^]|]+)(?:\|[^]]+)?\]\]", text))
        if reference in links or any(link.partition("#")[0] == base for link in links):
            result.append({"reference": key, "name": e["name"], "type": e.get("type", key)})
    return result


def learning_map(document):
    nodes = []
    pillars, years = memberships(document)
    root = document["curriculum"]
    stages = document.get("vocabularies", {}).get("stages", {})
    strands = {e["id"]: e for e in document["entities"] if e["type"] == "strand"}
    depths = legacy.strand_depths(root, strands)
    sources = [
        *((e["type"] + "/" + e["id"], e) for e in document["entities"]),
        ("curriculum", root),
    ]
    for owner, e in sources:
        if e.get("type") == "concept":
            nodes.append(
                {
                    "reference": owner,
                    "name": e["name"],
                    "type": "concept",
                    "owner": owner,
                    "pillars": sorted(pillars[owner]),
                    "years": sorted(years[owner]),
                    "introducedInYear": e.get("introducedInYear"),
                }
            )
        stage_by_outcome = {
            outcome["id"]: group["stage"]
            for group in e.get("stageOutcomes", [])
            for outcome in group["outcomes"]
        }
        for group in legacy.outcome_lists(e):
            for outcome in group:
                stage = stage_by_outcome.get(outcome["id"])
                stage_years = stages.get(stage, {}).get("yearGroups", [])
                nodes.append(
                    {
                        "reference": owner + "#" + outcome["id"],
                        "name": outcome["text"],
                        "type": "outcome",
                        "kind": outcome.get("kind"),
                        "owner": owner,
                        "pillars": sorted(pillars.get(owner, set())),
                        "years": sorted(years.get(owner, set()) | set(stage_years)),
                        **({"stage": stage} if owner != "curriculum" or stage else {}),
                        "supports": outcome.get("supports", []),
                    }
                )
    graph = root.get(GRAPH_KEY, {"version": 1, "relations": [], "placements": []})
    return {
        "nodes": nodes,
        "graph": graph,
        "pillars": [
            {
                "id": slug,
                "name": e["name"],
                "children": e.get("subStrands", []),
                **({"level": legacy.STRAND_LEVELS[depths[slug]]} if slug in depths else {}),
            }
            for slug, e in strands.items()
        ],
        "stages": stages,
        "priorKnowledge": [
            {
                "owner": "unit/" + e["id"],
                "name": e["name"],
                "items": e["priorKnowledge"],
            }
            for e in document["entities"]
            if e.get("priorKnowledge")
        ],
        "conceptRelations": [
            {
                "source": "concept/" + e["id"],
                "target": "concept/" + target,
                "relation": relation,
            }
            for e in document["entities"]
            if e["type"] == "concept"
            for relation, targets in [
                ("broader", [e["broader"]] if e.get("broader") else []),
                ("related", e.get("related", [])),
            ]
            for target in targets
        ],
    }
