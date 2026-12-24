"""Bounded child process for user-authored Jinja, without database access."""

import json
import re
import sys
from html.parser import HTMLParser

from jinja2 import StrictUndefined, TemplateError, nodes
from jinja2.sandbox import ImmutableSandboxedEnvironment
from markupsafe import Markup, escape

from curriculum.services.markdown import safe_markdown

MAX_HTML = 8_000_000
CSP = (
    '<meta http-equiv="Content-Security-Policy" '
    "content=\"default-src 'none'; style-src 'unsafe-inline'; img-src data:; "
    "base-uri 'none'; form-action 'none'\">"
)


class PublicationSandbox(ImmutableSandboxedEnvironment):
    def is_safe_callable(self, obj):
        return False


class PrintableHTML(HTMLParser):
    def handle_starttag(self, tag, attrs):
        if tag in {"script", "iframe", "object", "embed", "base", "form", "link"}:
            raise ValueError(f"A nyomdai HTML-ben nem használható: {tag}.")
        if tag == "meta" and (dict(attrs).get("http-equiv") or "").lower() == "refresh":
            raise ValueError("A nyomdai HTML-ben nem használható átirányítás.")

    handle_startendtag = handle_starttag


def unpack(value):
    if isinstance(value, dict):
        if value.keys() == {"__bps_html__"}:
            return Markup(value["__bps_html__"])
        return {key: unpack(item) for key, item in value.items()}
    if isinstance(value, list):
        return [unpack(item) for item in value]
    return value


def year_label(year, texts):
    return f"{year}. {texts['year_label']}" if year is not None else texts["unassigned_year_label"]


def grade_label(grades, texts):
    if len(grades) > 1 and grades == list(range(grades[0], grades[-1] + 1)):
        return f"{grades[0]}–{grades[-1]}. {texts['year_label']}"
    if grades:
        return ", ".join(f"{grade}." for grade in grades) + " " + texts["year_label"]
    return texts["unassigned_year_label"]


def period_label(module, texts):
    if module["term"]:
        return f"{module['term']}. {texts['trimester_label']}"
    return f"{module['semester']}. {texts['semester_label']}" if module["semester"] else ""


def css_string(value):
    escaped = "".join(
        f"\\{ord(char):x} " if char in '"\\<>&' or ord(char) < 32 else char for char in value
    )
    return Markup(f'"{escaped}"')


def environment(context, names):
    env = PublicationSandbox(autoescape=True, undefined=StrictUndefined)
    env.globals.clear()
    env.filters = {
        key: env.filters[key]
        for key in (
            "escape",
            "e",
            "default",
            "length",
            "join",
            "first",
            "last",
            "lower",
            "upper",
            "trim",
            "replace",
            "sort",
        )
    }
    env.filters.update(
        markdown=lambda value: Markup(safe_markdown(str(value), context["curriculum_code"], names)),
        css_string=css_string,
        linebreaksbr=lambda value: Markup("<br>").join(escape(str(value)).splitlines()),
        grade_label=grade_label,
        year_label=year_label,
        period_label=period_label,
    )
    return env


def render(source, context, names):
    env = environment(context, names)
    ast = env.parse(source)
    for node in ast.find_all(
        (nodes.Call, nodes.Include, nodes.Import, nodes.FromImport, nodes.Extends)
    ):
        raise ValueError(
            f"A sablonban nem használható függvényhívás vagy külső sablon (sor: {node.lineno})."
        )
    template = env.from_string(source)
    chunks = []
    size = 0
    for chunk in template.generate(**context):
        size += len(chunk)
        if size > MAX_HTML:
            raise ValueError("A generált HTML túl nagy.")
        chunks.append(chunk)
    output = "".join(chunks)
    PrintableHTML().feed(output)
    match = re.search(r"<head\b[^>]*>", output, re.I)
    if match:
        return output[: match.end()] + CSP + output[match.end() :]
    return CSP + output


def main():
    if sys.platform == "linux":
        import resource

        resource.setrlimit(resource.RLIMIT_AS, (512 * 1024**2, 512 * 1024**2))
        resource.setrlimit(resource.RLIMIT_CPU, (8, 9))
    try:
        request = json.load(sys.stdin)
        sys.stdout.write(render(request["source"], unpack(request["context"]), request["names"]))
    except (TemplateError, ValueError, TypeError, MemoryError) as error:
        sys.stderr.write(str(error) or "A sablon túl sok erőforrást igényel.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
