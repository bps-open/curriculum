"""Reference syntax shared by validation and lightweight Markdown rendering."""

import re

LINK = re.compile(r"\[\[([^\]]*)\]\]")
GOOD_LINK = re.compile(
    r"^(?:(strand|programme|unit|lesson|activity|concept|tool|thread)/"
    r"([a-z0-9]+(?:-[a-z0-9]+)*)|(curriculum))"
    r"(?:#([a-z]+(?:-[0-9]+)+))?(?:\|([^\]]+))?$"
)
