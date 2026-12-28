"""Safe public HTML without trusting HTML or URL schemes from curriculum text."""

import html
import re
from html.parser import HTMLParser
from urllib.parse import urlsplit

import markdown
from django.utils.safestring import mark_safe

from curriculum.formats.references import GOOD_LINK, LINK

TAGS = {
    "p",
    "a",
    "strong",
    "em",
    "ul",
    "ol",
    "li",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "blockquote",
    "code",
    "pre",
    "hr",
    "br",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
}


class CleanHTML(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag not in TAGS:
            return
        attributes = ""
        if tag == "a":
            href = dict(attrs).get("href", "")
            if not href:
                self.parts.append("<a>")
                return
            try:
                parsed = urlsplit(href)
            except ValueError:
                self.parts.append("<a>")
                return
            if parsed.scheme in {"http", "https"} or (
                not parsed.scheme
                and not parsed.netloc
                and href.startswith(("/", "#"))
                and not href.startswith("//")
            ):
                attributes = (
                    ' href="' + html.escape(href, quote=True) + '" rel="noopener noreferrer"'
                )
        self.parts.append("<" + tag + attributes + ">")

    def handle_endtag(self, tag):
        if tag in TAGS and tag not in {"br", "hr"}:
            self.parts.append("</" + tag + ">")

    def handle_data(self, data):
        self.parts.append(html.escape(data))


def safe_markdown(text, code, names=None, *, scope="public", tool_html=False):
    """`names` maps references to current titles for links written without a label."""
    names = names or {}

    def link(match):
        parsed = GOOD_LINK.fullmatch(match[1])
        if not parsed:
            return match[0]
        target = parsed[3] or f"{parsed[1]}/{parsed[2]}"
        url = f"/curriculum/browse/{code}/" + (target + "/" if target != "curriculum" else "")
        if scope != "public":
            url += "?scope=" + scope
        if parsed[4]:
            url += "#" + parsed[4]
        reference = target + ("#" + parsed[4] if parsed[4] else "")
        label = (parsed[5] or names.get(reference) or target).replace("]", "")
        return f"[{label}]({url})"

    # Preserve the Markdown blockquote marker while escaping raw HTML.
    escaped = html.escape(LINK.sub(link, text)).replace("&gt;", ">")
    parser = CleanHTML()
    if tool_html and re.match(r"\s*<(?:!doctype html|[a-z][\w-]*[\s/>])", text, re.IGNORECASE):
        parser.feed(text)
        parser.close()
        return mark_safe("".join(parser.parts))
    parser.feed(markdown.markdown(escaped, extensions=["tables", "fenced_code"]))
    return mark_safe("".join(parser.parts))
