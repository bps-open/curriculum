"""Editable Jinja HTML over the selected, published curriculum projection."""

import json
import signal
import subprocess
import sys
from pathlib import Path

from django.core.exceptions import ValidationError
from django.utils.safestring import SafeData

MAX_TEMPLATE_LENGTH = 100_000
DATE_MARKER = "__BPS_PUBLICATION_EDITION_DATE__"
TEMPLATE_PATH = Path(__file__).resolve().parents[1] / "templates/curriculum/pdf/eq.html"


def default_template(texts):
    source = TEMPLATE_PATH.read_text(encoding="utf-8")
    replacements = {
        '{{ edition_date|date:"Y. m. d." }}': "{{ edition_date }}",
        "{{ intro_html }}": "{{ intro_markdown|markdown }}",
        "{{ header_css }}": "{{ texts.running_header|css_string }}",
        "{{ footer_css }}": (
            "{{ (texts.running_footer ~ ' · ' ~ " "(grades|grade_label(texts)))|css_string }}"
        ),
        "{{ grade_range }}": "{{ grades|grade_label(texts) }}",
        "{{ year.label }}": "{{ year.year|year_label(texts) }}",
        "{{ module.period }}": "{{ module|period_label(texts) }}",
    }
    for old, new in replacements.items():
        source = source.replace(old, new)
    labels = dict(texts)
    intro = labels.pop("intro_markdown")
    intro_literal = "\n".join(
        json.dumps(line, ensure_ascii=False)[1:-1] for line in intro.split("\n")
    )
    return (
        '{# A bevezető Markdown-formátumú #}\n{% set intro_markdown = "'
        + intro_literal
        + '" %}\n\n{# A kiadvány feliratai #}\n{% set texts = '
        + json.dumps(labels, ensure_ascii=False, indent=2)
        + " %}\n"
        + source
    )


def template_source(record):
    return record.template_source or default_template(record.texts)


def wire_value(value):
    if isinstance(value, SafeData):
        return {"__bps_html__": str(value)}
    if isinstance(value, dict):
        return {key: wire_value(item) for key, item in value.items()}
    if isinstance(value, set):
        return sorted(value)
    if isinstance(value, (list, tuple)):
        return [wire_value(item) for item in value]
    return value


def lesson_data(lesson):
    return {
        key: lesson.get(key, "")
        for key in (
            "id",
            "name",
            "sessionLabel",
            "status",
            "optional",
            "brief_html",
            "focus_html",
            "situation_html",
            "body_html",
        )
    }


def module_data(module, blocks):
    return {
        **{key: module.get(key, "") for key in ("id", "name", "term", "semester", "period")},
        "summary_html": module["summary_html"] if "module" in blocks else "",
        "body_html": module["body_html"] if "module" in blocks else "",
        "outcomes": module["outcomes"] if "module_goals" in blocks else [],
        "outcome_groups": module["outcome_groups"] if "module_goals" in blocks else [],
        "assessments": module["assessments"] if "assessment" in blocks else [],
        "criteria": module["criteria"] if "rubric" in blocks else [],
        "lesson_rows": (
            [lesson_data(lesson) for lesson in module["lesson_rows"]] if "lessons" in blocks else []
        ),
        "lesson_count": module["lesson_count"] if "lessons" in blocks else 0,
    }


def source_context(context):
    blocks = context["blocks"]
    years = (
        [
            {
                **{key: year[key] for key in ("id", "year", "title", "label")},
                "summary_html": year["summary_html"] if "programme" in blocks else "",
                "body_html": year["body_html"] if "programme" in blocks else "",
                "outcomes": year["outcomes"] if "programme" in blocks else [],
                "outcome_groups": year["outcome_groups"] if "programme" in blocks else [],
                "modules": (
                    [module_data(module, blocks) for module in year["modules"]]
                    if context["show_modules"]
                    else []
                ),
            }
            for year in context["years"]
        ]
        if context["show_modules"] or "programme" in blocks
        else []
    )
    return {
        **{
            key: context[key]
            for key in (
                "texts",
                "blocks",
                "show_modules",
                "reader_url",
                "grade_range",
                "grades",
                "module_count",
                "lesson_count",
                "source_label",
                "curriculum_code",
            )
        },
        "pillars": context["pillars"],
        "years": years,
        "edition_date": context["edition_date"],
    }


def render_template(source, context):
    from django.utils.dateformat import format as format_date

    data = source_context(context)
    date = data["edition_date"]
    if not isinstance(date, str):
        data["edition_date"] = format_date(date, "Y. m. d.")
    request = json.dumps(
        {"source": source, "context": wire_value(data), "names": context["reference_names"]},
        ensure_ascii=False,
    )
    try:
        result = subprocess.run(
            [sys.executable, "-m", "curriculum.services.publication_template_render"],
            input=request,
            text=True,
            capture_output=True,
            timeout=30,
            check=False,
        )
    except subprocess.TimeoutExpired as error:
        raise ValidationError("A sablon renderelése túllépte az időkorlátot.") from error
    if result.returncode == -signal.SIGXCPU:
        raise ValidationError("A sablon renderelése túllépte az időkorlátot.")
    if result.returncode:
        raise ValidationError(result.stderr.strip()[:1000] or "A sablon nem renderelhető.")
    return result.stdout
