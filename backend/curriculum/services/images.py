"""Local curriculum image references and the public URLs visible at a revision."""

import re
from html.parser import HTMLParser

from django.conf import settings
from django.core.cache import cache

from curriculum.models import CurriculumDefinition
from curriculum.services.documents import scoped_document

IMAGE = re.compile(r"(!\[[^\]\n]*\]\(<?)([^<>\s)]+)(?=[>\s)])")
IMAGE_ORIGIN = getattr(
    settings, "CURRICULUM_PUBLIC_ORIGIN", "https://admin.budapestschool.org"
).rstrip("/")


class _BodyImages(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []

    def handle_starttag(self, tag, attrs):
        if tag == "img" and (src := dict(attrs).get("src")):
            self.urls.append(src)


def image_urls(value):
    if isinstance(value, str):
        yield from (match[2] for match in IMAGE.finditer(value))
        if "<img" in value.lower():
            images = _BodyImages()
            images.feed(value)
            yield from images.urls
    elif isinstance(value, dict):
        for item in value.values():
            yield from image_urls(item)
    elif isinstance(value, list):
        for item in value:
            yield from image_urls(item)


def replace_image_urls(value, replacements):
    if isinstance(value, str):
        return IMAGE.sub(lambda match: match[1] + replacements.get(match[2], match[2]), value)
    if isinstance(value, dict):
        return {key: replace_image_urls(item, replacements) for key, item in value.items()}
    if isinstance(value, list):
        return [replace_image_urls(item, replacements) for item in value]
    return value


def resources(document):
    for entity in [document["curriculum"], *document["entities"]]:
        yield from entity.get("resources", [])


def resource_urls(document):
    return {item["url"] for item in resources(document) if "url" in item}


def replace_document_images(document, replacements):
    updated = replace_image_urls(document, replacements)
    for item in resources(updated):
        path = replacements.get(item.get("url"))
        if path:
            item["url"] = IMAGE_ORIGIN + path
    return updated


def is_scoped_image(curriculum, path, scope):
    revision_field = "draft_revision" if scope == "preview" else "revision"
    revision = getattr(curriculum, revision_field)
    key = f"curriculum:{scope}-asset-urls:{curriculum.pk}:{revision}"
    paths = cache.get(key)
    if paths is None:
        doc = scoped_document(curriculum, scope)
        urls = {url for url in image_urls(doc) if "/curriculum/attachments/" not in url}
        urls.update(resource_urls(doc))
        paths = frozenset(
            url
            for url in (url.removeprefix(IMAGE_ORIGIN) for url in urls)
            if url.startswith(("/curriculum/images/", "/curriculum/attachments/"))
        )
        cache.set(key, paths, timeout=300)
    current = (
        CurriculumDefinition.objects.filter(pk=curriculum.pk)
        .values_list(revision_field, flat=True)
        .first()
    )
    if current != revision:
        cache.delete(key)
        return False
    return path in paths


def is_public_image(curriculum, path):
    return is_scoped_image(curriculum, path, "public")
