"""Initial additional headings for the configurable module-outline template."""

from curriculum.formats.eq_publication_texts_v1 import GROUPS as V1_GROUPS

GROUPS = {
    **V1_GROUPS,
    "Pillér és tanulási célok": [
        ("pillar_heading", "Pillérfejezet felvezetője", "Pillér"),
        ("general_goals_heading", "Általános célok címe", "Általános tanulási célok"),
        ("stage_goals_heading", "Szakaszcélok címe", "Szakaszcélok"),
        ("year_goals_heading", "Évfolyamcélok címe", "Évfolyamcélok"),
    ],
}


def default_texts():
    return {key: value for fields in GROUPS.values() for key, _label, value in fields}


def new_texts(title, brand="Budapest School"):
    return {
        **default_texts(),
        "intro_markdown": "",
        "cover_acronym": "",
        "cover_title": title,
        "cover_subtitle": "Tanulási ívek és modulvázak",
        "document_title": title,
        "document_description": "",
        "brand": brand,
        "running_header": brand.upper(),
        "running_footer": title,
        "website_label": "",
        "online_reader_label": "Online kurikulumböngésző",
    }
