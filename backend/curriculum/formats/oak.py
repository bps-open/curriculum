"""Oak-compatible export: the curriculum as instance data of the Oak National
Academy curriculum ontology (https://w3id.org/uk/oak/curriculum/ontology/, v0.1.3),
shaped so that it can be checked with Oak's own SHACL constraints.

Mapping (BPS -> Oak):
  curriculum            -> Subject (+ SubjectGroup, Discipline, KnowledgeTaxonomy, Aim)
  vocabularies.stages   -> KeyStage (+ Phase by Hungarian school level, YearGroup)
  stage                 -> Scheme (subject x key stage)
  top-level strand      -> Strand;  sub-strand -> SubStrand
  stageOutcomes         -> Progression (sub-strand x scheme) + ContentDescriptor
  programme             -> Programme with UnitVariantInclusion (order of units)
  unit                  -> Unit + one UnitVariant with LessonInclusion (order of lessons)
  unit.learningOutcomes.supports -> Unit includesContent ContentDescriptor
  lesson                -> Lesson (keywords + concepts -> Keyword, keyLearningPoints,
                           pupilOutcome, misconceptions)
  thread                -> Thread
Content Oak has no place for (phases, activities, tools, RULER skills, rubrics,
status, rights...) stays in curriculum.jsonld under the bps: vocabulary; both
files use the same entity IRIs, so they can be merged.
"""

import copy
import zlib

CURRIC = "https://w3id.org/uk/oak/curriculum/ontology/"
CONTEXT = {
    "curric": CURRIC,
    "rdfs": "http://www.w3.org/2000/01/rdf-schema#",
    "skos": "http://www.w3.org/2004/02/skos/core#",
    "schema": "http://schema.org/",
    "xsd": "http://www.w3.org/2001/XMLSchema#",
    "id": "@id",
    "type": "@type",
}
# Hungarian school levels, used as Oak phases: (id, label, first year, last year)
PHASES = [
    ("also-tagozat", "Alsó tagozat", 1, 4),
    ("felso-tagozat", "Felső tagozat", 5, 8),
    ("kozepiskola", "Középiskola", 9, 13),
    ("elokeszito", "Előkészítő", 0, 0),
]


def age(year):
    """Typical age range in a Hungarian school year: year 1 = 6-7."""
    return year + 5, year + 6


# Retained upstream format/visibility algorithm; covered by round-trip tests.
def to_oak(doc):  # noqa: C901
    cur = doc["curriculum"]
    lang = cur.get("language", "hu")
    voc = doc.get("vocabularies") or {}
    stages = voc.get("stages") or {}
    # Oak has no archive: archived entities are left out.
    ents = {
        (e["type"], e["id"]): copy.deepcopy(e)
        for e in doc["entities"]
        if e.get("status") != "archived"
    }
    graph, skipped = [], []
    for group in cur.get("stageOutcomes", []):
        skipped.extend(
            f"curriculum#{outcome['id']}: subject stage outcome has no Oak sub-strand"
            for outcome in group["outcomes"]
        )

    def L(text):
        return {"@value": " ".join(str(text).split()), "@language": lang}

    def ref(i):
        return {"id": i}

    def node(i, t, **props):
        n = {"id": i, "type": t}
        n.update({k: v for k, v in props.items() if v not in (None, [], "")})
        graph.append(n)
        return n

    def integer(v, dt="xsd:positiveInteger"):
        return {"@value": str(v), "@type": dt}

    # --- temporal structure ---
    years = sorted({y for st in stages.values() for y in st["yearGroups"]})
    year_stage = {y: sid for sid, st in stages.items() for y in st["yearGroups"]}
    phase_of = {}
    for pid, label, lo, hi in PHASES:
        ys = [y for y in years if lo <= y <= hi]
        if ys:
            node(
                f"phase/{pid}",
                "curric:Phase",
                **{
                    "rdfs:label": L(label),
                    "rdfs:comment": L(f"{label} ({lo}–{hi}. évfolyam)"),
                    "curric:lowerAgeBoundary": integer(age(lo)[0], "xsd:nonNegativeInteger"),
                    "curric:upperAgeBoundary": integer(age(hi)[1]),
                },
            )
            for y in ys:
                phase_of[y] = pid
    for sid, st in stages.items():
        ys = st["yearGroups"]
        node(
            f"stage/{sid}",
            "curric:KeyStage",
            **{
                "rdfs:label": L(st["name"]),
                "rdfs:comment": L(st.get("summary") or st["name"]),
                "curric:isKeyStageOf": ref(f"phase/{phase_of[ys[0]]}"),
                "curric:lowerAgeBoundary": integer(age(min(ys))[0], "xsd:nonNegativeInteger"),
                "curric:upperAgeBoundary": integer(age(max(ys))[1]),
                "curric:hasYearGroup": [ref(f"year/{y}") for y in ys],
            },
        )
    for y in years:
        node(
            f"year/{y}",
            "curric:YearGroup",
            **{
                "rdfs:label": L(f"{y}. évfolyam"),
                "rdfs:comment": L(f"{y}. évfolyam ({age(y)[0]}–{age(y)[1]} évesek)"),
                "curric:isYearGroupOf": ref(f"stage/{year_stage[y]}"),
                "curric:lowerAgeBoundary": integer(age(y)[0], "xsd:nonNegativeInteger"),
                "curric:upperAgeBoundary": integer(age(y)[1]),
            },
        )

    # --- knowledge taxonomy ---
    top = [i for i in cur.get("strands") or [] if ("strand", i) in ents]
    node(
        "#taxonomy",
        ["curric:KnowledgeTaxonomy", "skos:ConceptScheme"],
        **{
            "skos:prefLabel": L(f"{cur['name']} tudástaxonómia"),
            "skos:hasTopConcept": ref("#discipline"),
        },
    )
    node(
        "#discipline",
        "curric:Discipline",
        **{
            "skos:prefLabel": L(cur["name"]),
            "skos:inScheme": ref("#taxonomy"),
            "skos:narrower": [ref(f"strand/{i}") for i in top],
        },
    )

    def sub_iri(s):
        """A top-level strand without sub-strands of its own gets an implicit sub-strand."""
        return f"strand/{s['id']}" if s.get("_parent") else f"strand/{s['id']}#general"

    for i in top:
        s = ents[("strand", i)]
        subs = [c for c in s.get("subStrands") or [] if ("strand", c) in ents]
        for c in subs:
            ents[("strand", c)]["_parent"] = i
        narrower = [ref(f"strand/{c}") for c in subs]
        if s.get("stageOutcomes") or not subs:
            narrower.append(ref(f"strand/{i}#general"))
            graph.append(
                {
                    "id": f"strand/{i}#general",
                    "type": "curric:SubStrand",
                    "skos:prefLabel": L(f"{s['name']} (általános)"),
                    "skos:inScheme": ref("#taxonomy"),
                    "skos:broader": ref(f"strand/{i}"),
                }
            )
        node(
            f"strand/{i}",
            "curric:Strand",
            **{
                "skos:prefLabel": L(s["name"]),
                "skos:inScheme": ref("#taxonomy"),
                "skos:broader": ref("#discipline"),
                "skos:narrower": narrower,
            },
        )
        for c in subs:
            node(
                f"strand/{c}",
                "curric:SubStrand",
                **{
                    "skos:prefLabel": L(ents[("strand", c)]["name"]),
                    "skos:inScheme": ref("#taxonomy"),
                    "skos:broader": ref(f"strand/{i}"),
                },
            )

    # --- schemes, progressions, content descriptors ---
    descriptors = {}  # 'strand/x#oid' -> IRI
    progressions = {}  # stage -> [progression IRIs]
    sub_nodes = {n["id"]: n for n in graph if n.get("type") == "curric:SubStrand"}
    for (t, i), s in ents.items():
        if t != "strand":
            continue
        for oc in s.get("outcomes") or []:
            skipped.append(
                f"strand/{i}#{oc['id']}: outcome without a stage "
                f"(Oak content descriptors belong to a key stage)"
            )
        for so in s.get("stageOutcomes") or []:
            sub = sub_iri(s)
            if sub not in sub_nodes:
                continue
            p = f"strand/{i}#progression-{so['stage']}"
            progressions.setdefault(so["stage"], []).append(p)
            cds = []
            for oc in so["outcomes"]:
                cd = f"strand/{i}#{oc['id']}"
                descriptors[cd] = cd
                cds.append(ref(cd))
                node(
                    cd,
                    "curric:ContentDescriptor",
                    **{
                        "skos:prefLabel": L(oc["text"]),
                        "skos:inScheme": ref("#taxonomy"),
                        "skos:broader": ref(sub),
                    },
                )
                sub_nodes[sub].setdefault("skos:narrower", []).append(ref(cd))
            node(
                p,
                "curric:Progression",
                **{
                    "rdfs:label": L(f"{s['name']}, {stages[so['stage']]['name']}"),
                    "curric:isProgressionOf": ref(f"stage/{so['stage']}#scheme"),
                    "curric:coversSubStrand": ref(sub),
                    "curric:includesContentDescriptor": cds,
                },
            )

    def scheme_for_years(ys):
        return sorted({f"stage/{year_stage[y]}#scheme" for y in ys if y in year_stage})

    # --- subject ---
    aims = [ca["name"] for ca in cur.get("competencyAreas") or []] or [
        cur.get("subtitle") or cur["name"]
    ]
    for k, a in enumerate(aims, 1):
        node(f"#aim-{k}", "curric:Aim", **{"rdfs:label": L(a)})
    node(
        "#subject-group",
        "curric:SubjectGroup",
        **{"rdfs:label": L(cur["name"]), "curric:coversDiscipline": ref("#discipline")},
    )
    node(
        "#subject",
        "curric:Subject",
        **{
            "rdfs:label": L(cur["name"]),
            "curric:isSubjectOf": ref("#subject-group"),
            "curric:hasAim": [ref(f"#aim-{k}") for k in range(1, len(aims) + 1)],
            "curric:coversStrand": [ref(f"strand/{i}") for i in top],
        },
    )
    for sid, st in stages.items():
        node(
            f"stage/{sid}#scheme",
            "curric:Scheme",
            **{
                "rdfs:label": L(f"{cur['name']}, {st['name']}"),
                "curric:isSchemeOf": ref("#subject"),
                "curric:coversKeyStage": ref(f"stage/{sid}"),
            },
        )

    # --- programmes, units, lessons ---
    unit_years = {}
    for (t, i), p in ents.items():
        if t != "programme":
            continue
        incl = []
        units = [u for u in p.get("units") or [] if ("unit", u) in ents]
        for pos, u in enumerate(units, 1):
            unit_years.setdefault(u, set()).update(p["yearGroups"])
            inc = f"programme/{i}#unit-{pos}"
            incl.append(ref(inc))
            node(
                inc,
                "curric:UnitVariantInclusion",
                **{
                    "curric:includesUnitVariant": ref(f"unit/{u}#variant"),
                    "curric:sequencePosition": integer(pos),
                },
            )
        node(
            f"programme/{i}",
            "curric:Programme",
            **{
                "rdfs:label": L(p["name"]),
                "curric:slug": i,
                "curric:coversYearGroup": [
                    ref(f"year/{y}") for y in p["yearGroups"] if y in year_stage
                ],
                "curric:hasUnitVariantInclusion": incl,
                "curric:isNationalCurriculum": {
                    "@value": "false",
                    "@type": "xsd:boolean",
                },
                "curric:isRequired": {"@value": "true", "@type": "xsd:boolean"},
                "curric:isExamined": {"@value": "false", "@type": "xsd:boolean"},
                "curric:isProgrammeOf": [ref(s) for s in scheme_for_years(p["yearGroups"])],
            },
        )

    def name_of(r):
        base = r.partition("#")[0]
        e = ents.get(tuple(base.split("/", 1)))
        return e["name"] if e else r

    for (t, i), u in ents.items():
        if t != "unit":
            continue
        ys = {u["yearGroup"]} if "yearGroup" in u else unit_years.get(i, set())
        lessons = [
            lesson_ref
            for lesson_ref in u.get("lessons") or []
            if isinstance(lesson_ref, str) and ("lesson", lesson_ref) in ents
        ]
        incl = []
        for pos, lesson_ref in enumerate(lessons, 1):
            inc = f"unit/{i}#lesson-{pos}"
            incl.append(ref(inc))
            node(
                inc,
                "curric:LessonInclusion",
                **{
                    "curric:includesLesson": ref(f"lesson/{lesson_ref}"),
                    "curric:sequencePosition": integer(pos),
                },
            )
        node(
            f"unit/{i}#variant",
            "curric:UnitVariant",
            **{
                "rdfs:label": L(u["name"]),
                "curric:isUnitVariantOf": ref(f"unit/{i}"),
                "curric:hasLessonInclusion": incl,
            },
        )
        prior = []
        for k, pk in enumerate(u.get("priorKnowledge") or [], 1):
            pid = f"unit/{i}#prior-{k}"
            prior.append(ref(pid))
            node(
                pid,
                "curric:PriorKnowledgeRequirement",
                **{"rdfs:label": L(pk.get("text") or name_of(pk["ref"]))},
            )
        content = sorted(
            {
                s
                for oc in u.get("learningOutcomes") or []
                for s in oc.get("supports") or []
                if s in descriptors
            }
        )
        node(
            f"unit/{i}",
            "curric:Unit",
            **{
                "rdfs:label": L(u["name"]),
                "curric:slug": i,
                "rdfs:comment": L(u["summary"]) if u.get("summary") else None,
                "curric:whyThisWhyNow": (
                    " ".join(u["whyThisWhyNow"].split()) if u.get("whyThisWhyNow") else None
                ),
                "curric:isUnitOf": [ref(s) for s in scheme_for_years(ys)],
                "curric:hasUnitVariant": ref(f"unit/{i}#variant"),
                "curric:hasPriorKnowledgeRequirement": prior,
                "curric:includesThread": [
                    ref(f"thread/{x}") for x in u.get("threads") or [] if ("thread", x) in ents
                ],
                "curric:includesContent": [ref(c) for c in content],
            },
        )

    keywords = {}
    for (t, i), lesson_ref in ents.items():
        if t != "lesson":
            continue
        kws = []
        for w in lesson_ref.get("keywords") or []:
            kid = f"keyword/{zlib.crc32(w.lower().encode()):08x}"
            keywords.setdefault(kid, {"schema:name": L(w)})
            kws.append(ref(kid))
        for c in lesson_ref.get("concepts") or []:
            ce = ents.get(("concept", c))
            if ce:
                keywords.setdefault(
                    f"concept/{c}",
                    {
                        "schema:name": L(ce["name"]),
                        "schema:description": (L(ce["summary"]) if ce.get("summary") else None),
                    },
                )
                kws.append(ref(f"concept/{c}"))
        klp = []
        for k, txt in enumerate(lesson_ref.get("keyLearningPoints") or [], 1):
            klp.append(ref(f"lesson/{i}#klp-{k}"))
            node(
                f"lesson/{i}#klp-{k}",
                "curric:KeyLearningPoint",
                **{"rdfs:label": L(txt)},
            )
        mis = []
        for k, m in enumerate(lesson_ref.get("misconceptions") or [], 1):
            mis.append(ref(f"lesson/{i}#misconception-{k}"))
            node(
                f"lesson/{i}#misconception-{k}",
                "curric:Misconception",
                **{
                    "curric:statement": L(m["statement"]),
                    "curric:correction": L(m["correction"]),
                },
            )
        if lesson_ref.get("pupilOutcome"):
            node(
                f"lesson/{i}#outcome",
                "curric:PupilLessonOutcome",
                **{"rdfs:label": L(lesson_ref["pupilOutcome"])},
            )
        node(
            f"lesson/{i}",
            "curric:Lesson",
            **{
                "rdfs:label": L(lesson_ref["name"]),
                "curric:slug": i,
                # Oak requires a positive integer id; derived deterministically from the slug.
                "curric:id": integer(zlib.crc32(f"lesson/{i}".encode()) or 1),
                "curric:hasKeyword": kws,
                "curric:hasKeyLearningPoint": klp,
                "curric:hasMisconception": mis,
                "curric:hasPupilLessonOutcome": (
                    ref(f"lesson/{i}#outcome") if lesson_ref.get("pupilOutcome") else None
                ),
            },
        )
    for kid, props in keywords.items():
        if kid.startswith("concept/"):
            node(kid, ["curric:Keyword", "skos:Concept"], **props)
        else:
            node(kid, "curric:Keyword", **props)
    for (t, i), th in ents.items():
        if t == "thread":
            node(
                f"thread/{i}",
                "curric:Thread",
                **{"rdfs:label": L(th["name"]), "rdfs:comment": L(th["description"])},
            )

    base = f"https://budapestschool.org/curriculum/{cur['id']}/"
    return {"@context": [CONTEXT, {"@base": base}], "@graph": graph}, skipped


def check(oak_doc, raw_dir):
    """Validates an Oak export against Oak's own SHACL constraints (needs rdflib
    and pyshacl). Returns {category: [messages]}:
      language  - Oak only accepts English text (sh:languageIn ("en"));
                  expected for Hungarian content
      content   - something Oak requires is not filled in yet (e.g. a lesson without keywords)
      structure - the export itself is malformed; should always be empty
    """
    import json
    from pathlib import Path

    import pyshacl
    import rdflib

    g = rdflib.Graph().parse(data=json.dumps(oak_doc), format="json-ld")
    raw = Path(raw_dir)
    shapes = rdflib.Graph().parse(raw / "oak-curriculum-constraints.ttl")
    ontology = rdflib.Graph().parse(raw / "oak-curriculum-ontology.ttl")
    _, results, _ = pyshacl.validate(
        g, shacl_graph=shapes, ont_graph=ontology, inference="none", advanced=True
    )
    SH = rdflib.Namespace("http://www.w3.org/ns/shacl#")
    out = {"language": [], "content": [], "structure": []}
    for r in results.subjects(rdflib.RDF.type, SH.ValidationResult):
        comp = str(results.value(r, SH.sourceConstraintComponent)).split("#")[-1]
        focus = str(results.value(r, SH.focusNode))
        path = results.value(r, SH.resultPath)
        types = {
            str(t).replace(CURRIC, "") for t in g.objects(rdflib.URIRef(focus), rdflib.RDF.type)
        }
        where = focus.split("/curriculum/", 1)[-1]
        prop = (
            str(path).rsplit("/", 1)[-1].rsplit("#", 1)[-1]
            if isinstance(path, rdflib.URIRef)
            else "(inverse)"
        )
        msg = (
            f"{'/'.join(sorted(types))} {where}: {prop}"
            if comp != "SPARQLConstraintComponent"
            else f"{'/'.join(sorted(types))} {where}: {results.value(r, SH.resultMessage)}"
        )
        if comp == "LanguageInConstraintComponent":
            out["language"].append(msg)
        elif comp == "MinCountConstraintComponent" or (
            comp == "SPARQLConstraintComponent" and "Scheme" in types
        ):
            out["content"].append(msg)
        else:
            out["structure"].append(msg)
    return out
