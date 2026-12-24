"""Publication copy shared by the editor, queued generation and local exports."""

from django.core.exceptions import ValidationError

from curriculum.formats.publication_texts_v2 import GROUPS, default_texts
from curriculum.models import PublicationText
from curriculum.services.publication_selection import default_selection

EQ_PUBLICATION_KEY = "eq-module-outlines"
MAX_TEXT_LENGTH = 8000


def text_record(curriculum, publication=EQ_PUBLICATION_KEY):
    if publication != EQ_PUBLICATION_KEY or curriculum.code != "BPS-JOLLET":
        return PublicationText.objects.get(curriculum=curriculum, publication=publication)
    record, _ = PublicationText.objects.get_or_create(
        curriculum=curriculum,
        publication=publication,
        defaults={
            "texts": default_texts(),
            "selection": default_selection(legacy=True),
        },
    )
    return record


def editor_config(record):
    return {
        "revision": record.revision,
        "title": record.title,
        "selection": record.selection,
        "automatic": record.automatic,
        "fields": [
            {
                "key": key,
                "group": group,
                "label": label,
                "value": record.texts[key],
                "multiline": len(default) > 85 or "\n" in default,
            }
            for group, fields in GROUPS.items()
            for key, label, default in fields
        ],
    }


def validate_texts(texts):
    if texts.keys() != default_texts().keys():
        raise ValidationError("A kiadvány összes ismert szövegmezőjét meg kell adni.")
