"""Printable EQ module collection, using the curriculum's public projection."""

from django.conf import settings
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.dateformat import format as format_date
from django.utils.safestring import mark_safe
from django.utils.translation import override

from curriculum.formats.publication_texts_v2 import default_texts
from curriculum.services.documents import public_document
from curriculum.services.markdown import safe_markdown
from curriculum.services.publication_selection import (
    MODULE_BLOCKS,
    descendant_ids,
    original_selection,
    pillar_context,
    selected_pillars,
    strand_index,
)
from curriculum.services.reader import normal, reference_names

CURRICULUM_CODE = "BPS-JOLLET"
EQ_STRAND = "erzelmi-intelligencia"
TEMPLATE = "curriculum/pdf/eq.html"


class EmptyPublication(ValueError):
    pass


def lesson_context(lesson, prose):
    return {
        **lesson,
        "brief_html": prose(lesson.get("brief")),
        "focus_html": prose(lesson.get("focus")),
        "situation_html": prose(lesson.get("learningSituation")),
        "body_html": prose(lesson.get("body")),
    }


def module_context(unit, entities, prose, texts):
    lessons = [
        lesson_context(entities["lesson", ref], prose)
        for ref in unit.get("lessons", [])
        if isinstance(ref, str) and ("lesson", ref) in entities
    ]
    return {
        **unit,
        "period": (
            f"{unit['term']}. {texts['trimester_label']}"
            if unit.get("term")
            else (f"{unit['semester']}. {texts['semester_label']}" if unit.get("semester") else "")
        ),
        "summary_html": prose(unit.get("summary")),
        "body_html": prose(unit.get("body")),
        "outcomes": [prose(o["text"]) for o in unit.get("learningOutcomes", [])],
        "assessments": [prose(a) for a in unit.get("assessmentTasks", [])],
        "criteria": [
            {"name": r["criterion"], "description_html": prose(r.get("description"))}
            for r in unit.get("rubric", [])
        ],
        "lesson_rows": lessons,
        "lesson_count": len(lessons),
    }


def modules_by_year(document, programmes, selection):
    roots = selected_pillars(document, selection)
    descendants = set(descendant_ids(strand_index(document), roots))
    if "strands" not in document["curriculum"]:
        # Legacy offline source documents can refer to a pillar without a root declaration.
        descendants.update(roots)
    excluded = set(selection["excluded_modules"])
    selected_years = selection["years"]
    groups = {}
    for unit in document["entities"]:
        if unit["type"] != "unit" or unit.get("status") == "archived" or unit["id"] in excluded:
            continue
        parents = [
            p
            for p in programmes
            if unit["id"] in p.get("units", []) or p["id"] == unit.get("programme")
        ]
        membership = set(unit.get("strands", []))
        if not membership:
            membership = {
                s for p in parents if p.get("status") != "archived" for s in p.get("strands", [])
            }
        if not membership & descendants:
            continue
        years = unit.get("yearGroups") or (
            [unit["yearGroup"]]
            if "yearGroup" in unit
            else sorted({y for p in parents for y in p.get("yearGroups", [])})
        )
        for year in years or [None]:
            if selected_years is None or year in selected_years:
                groups.setdefault(year, {})[unit["id"]] = unit
    return groups


def standalone_programmes(document, programmes, selection):
    standalone = set()
    if "programme" in selection["blocks"]:
        descendants = set(
            descendant_ids(strand_index(document), selected_pillars(document, selection))
        )
        for programme in programmes:
            if not descendants.intersection(programme.get("strands", [])):
                continue
            if not any(programme.get(field) for field in ("summary", "body", "learningOutcomes")):
                continue
            for year in programme.get("yearGroups", []) or [None]:
                if selection["years"] is None or year in selection["years"]:
                    standalone.add((year, programme["id"]))

    return standalone


def module_groups(document, selection=None):
    """Match the browser's pillar, year and programme ordering rules."""
    all_programmes = [e for e in document["entities"] if e["type"] == "programme"]
    selection = selection or original_selection()
    groups = modules_by_year(document, all_programmes, selection)
    programmes = [p for p in all_programmes if p.get("status") != "archived"]
    order = {slug: index for index, slug in enumerate(document["curriculum"].get("programmes", []))}
    programmes.sort(key=lambda p: order.get(p["id"], len(order)))
    standalone = standalone_programmes(document, programmes, selection)
    for year, _ in standalone:
        groups.setdefault(year, {})

    for year, remaining in sorted(groups.items(), key=lambda item: item[0] or float("inf")):
        for programme in programmes:
            if year is not None and year not in programme.get("yearGroups", []):
                continue
            modules = [remaining.pop(ref) for ref in programme.get("units", []) if ref in remaining]
            if modules or (year, programme["id"]) in standalone:
                yield year, programme, modules
        if remaining:
            yield year, None, sorted(
                remaining.values(),
                key=lambda u: (u.get("term") or 99, normal(u["name"]), u["id"]),
            )


def css_string(value):
    # Style elements are raw text; CSS escapes keep editorial copy inside its string token.
    escaped = "".join(
        f"\\{ord(char):x} " if char in '"\\<>&' or ord(char) < 32 else char for char in value
    )
    return mark_safe(f'"{escaped}"')


def publication_context(
    document, *, source_label, edition_date=None, texts=None, selection=None, allow_empty=False
):
    """Filter visibility before selection, counts, text or references are rendered."""
    code = document["curriculum"]["id"]
    if selection is None and code != CURRICULUM_CODE:
        raise ValueError("Az EQ-kiadványhoz a BPS-JOLLET kurikulum szükséges.")
    document = public_document(document)
    selection = selection or original_selection()
    blocks = set(selection["blocks"])
    texts = {**default_texts(), **(texts or {})}
    names = reference_names(document)

    def prose(value):
        return safe_markdown(str(value or ""), code, names)

    entities = {(e["type"], e["id"]): e for e in document["entities"]}
    years = []
    for year, programme, units in module_groups(document, selection):
        label = (
            f"{year}. {texts['year_label']}" if year is not None else texts["unassigned_year_label"]
        )
        programme = programme or {}
        years.append(
            {
                "id": f"year-{year}-{programme.get('id', 'other')}",
                "year": year,
                "label": label,
                "title": programme.get("subtitle")
                or programme.get("name")
                or texts["programme_fallback"],
                "summary_html": prose(programme.get("summary")),
                "body_html": prose(programme.get("body")),
                "outcomes": [prose(o["text"]) for o in programme.get("learningOutcomes", [])],
                "modules": [module_context(unit, entities, prose, texts) for unit in units],
            }
        )
    pillars = pillar_context(document, selection, prose)
    if not years and not pillars and not allow_empty:
        raise EmptyPublication("Nincs nyilvánosan kiadható tartalom a kiválasztott kiadványhoz.")
    modules = [module for year in years for module in year["modules"]]
    grades = sorted({group["year"] for group in years if group["year"] is not None})
    if len(grades) > 1 and grades == list(range(grades[0], grades[-1] + 1)):
        grade_range = f"{grades[0]}–{grades[-1]}. {texts['year_label']}"
    elif grades:
        grade_range = ", ".join(f"{grade}." for grade in grades) + " " + texts["year_label"]
    else:
        grade_range = texts["unassigned_year_label"]
    return {
        "texts": texts,
        "blocks": blocks,
        "pillars": pillars,
        "show_modules": bool(blocks & MODULE_BLOCKS),
        "reader_url": (
            getattr(
                settings, "CURRICULUM_PUBLIC_ORIGIN", "https://admin.budapestschool.org"
            ).rstrip("/")
            + f"/curriculum/browse/{code}/"
        ),
        "intro_html": prose(texts["intro_markdown"]),
        "header_css": css_string(texts["running_header"]),
        "footer_css": css_string(f"{texts['running_footer']} · {grade_range}"),
        "years": years,
        "grade_range": grade_range,
        "grades": grades,
        "curriculum_code": code,
        "reference_names": names,
        "module_count": len(modules),
        "lesson_count": sum(m["lesson_count"] for m in modules),
        "source_label": source_label,
        "edition_date": timezone.localdate() if edition_date is None else edition_date,
    }


def render_publication(document, **kwargs):
    return render_context(publication_context(document, **kwargs))


def render_context(context):
    with override("hu"):
        return render_to_string(TEMPLATE, context)


def fill_generation_date(html, date):
    # The frozen HTML contains these empty spans only at the two edition date positions.
    from curriculum.services.publication_templates import DATE_MARKER

    return html.replace(DATE_MARKER, format_date(date, "Y. m. d.")).replace(
        '<span class="edition-date"></span>',
        '<span class="edition-date">' + format_date(date, "Y. m. d.") + "</span>",
    )


def publication_options(document):
    from curriculum.services.publication_selection import BLOCKS, body_sections, default_selection

    document = public_document(document)
    strands = strand_index(document)
    pillars = []
    modules = {}
    selection = default_selection()
    for key in selected_pillars(document, selection):
        if key not in strands:
            continue
        strand = strands[key]
        pillars.append(
            {
                "id": key,
                "name": strand["name"],
                "sections": [
                    {"key": part["key"], "label": part["label"]}
                    for part in body_sections(strand.get("body") or strand.get("description"))
                ],
            }
        )
        for year, _, units in module_groups(document, {**selection, "pillars": [key]}):
            for unit in units:
                module = modules.setdefault(
                    unit["id"],
                    {
                        "id": unit["id"],
                        "name": unit["name"],
                        "years": set(),
                        "pillars": set(),
                    },
                )
                if year is not None:
                    module["years"].add(year)
                module["pillars"].add(key)
    for module in modules.values():
        module["years"] = sorted(module["years"])
        module["pillars"] = sorted(module["pillars"])
    available_years = {year for module in modules.values() for year in module["years"]}
    available_years.update(
        year
        for stage in document.get("vocabularies", {}).get("stages", {}).values()
        for year in stage.get("yearGroups", [])
    )
    return {
        "pillars": pillars,
        "years": sorted(available_years),
        "modules": list(modules.values()),
        "blocks": [{"key": key, "label": label} for key, label in BLOCKS.items()],
    }
