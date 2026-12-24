"""Static, anonymous reader and API snapshots for GitHub Pages."""

import json
import re
import shutil
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.test import Client, override_settings

from curriculum.formats.storage import GRAPH_KEY
from curriculum.models import CurriculumDefinition, CurriculumImage
from curriculum.services import documents, images, reader
from curriculum.services.movement import superseded_target

APP_DIR = Path(__file__).resolve().parents[2]
API_DIR = "api/v2/curricula"
PREFIX = "/curriculum/"


def write(output, relative, content):
    path = (output / relative).resolve()
    if not path.is_relative_to(output):
        raise CommandError(f"Invalid public export path: {relative}")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(content)


def write_json(output, relative, value):
    write(output, relative, json.dumps(value, ensure_ascii=False).encode())


def render_page(output, client, relative):
    response = client.get(PREFIX + relative, HTTP_HOST="localhost")
    if response.status_code != 200:
        raise CommandError(f"Could not render {relative}: {response.status_code}")
    html = response.content.decode()
    html = re.sub(r' data-csrf="[^"]*"', '', html)
    html = html.replace('id="curriculum-app"',
        f'id="curriculum-app" data-static-api="{PREFIX}{API_DIR}/"')
    write(output, relative + "index.html", html.encode())


def search_index(document, revision):
    values = {"curriculum": document["curriculum"], **{
        f"{entity['type']}/{entity['id']}": entity for entity in document["entities"]
    }}
    results = reader.search(document, page_size=len(values))["results"]
    graph = document["curriculum"].get(GRAPH_KEY, {})
    rationales = {}
    for row in graph.get("relations", []) + graph.get("placements", []):
        owner = row.get("source", row.get("outcome", "")).partition("#")[0]
        if row.get("rationale"):
            rationales.setdefault(owner, []).append(row["rationale"])
    entries = []
    for result in results:
        value = values[result["reference"]]
        text = [v for _, v in reader.text_values(value)]
        text.extend(rationales.get(result["reference"], []))
        if result["reference"] == "curriculum":
            text.extend(v for _, v in reader.text_values(document.get("vocabularies", {})))
        entries.append({"text": reader.normal("\n".join(text)), "result": result})
    return {"revision": revision, "entries": entries}


def static_images(output, curriculum, document):
    visible_urls = set(images.image_urls(document)) | images.resource_urls(document)
    replacements = {}
    for image in CurriculumImage.objects.filter(curriculum=curriculum):
        if not re.fullmatch(r"[a-f0-9]{64}", image.digest):
            continue
        relative = f"images/{curriculum.code}/{image.digest}/"
        url = PREFIX + relative
        urls = [url, images.IMAGE_ORIGIN + url]
        if not visible_urls.intersection(urls):
            continue
        extension = {"image/png": "png", "image/jpeg": "jpg"}.get(image.content_type)
        if not extension:
            continue
        filename = relative + "image." + extension
        write(output, filename, bytes(image.data))
        for original in reversed(urls):
            replacements[original] = PREFIX + filename

    def replace(value):
        if isinstance(value, str):
            return re.sub(r"(?:https?://[^/\s]+)?/curriculum/images/[^/\s]+/[a-f0-9]{64}/",
                          lambda match: replacements.get(match[0], match[0]), value)
        if isinstance(value, list):
            return [replace(item) for item in value]
        if isinstance(value, dict):
            return {key: replace(item) for key, item in value.items()}
        return value

    return replace(document)


class Command(BaseCommand):
    help = "Export published public curriculum pages without a running API server."

    def add_arguments(self, parser):
        parser.add_argument("output", type=Path)

    @transaction.atomic
    @override_settings(STATIC_URL=PREFIX + "static/")
    def handle(self, *args, **options):
        output = options["output"].resolve()
        if output.exists() and any(output.iterdir()):
            raise CommandError("The output directory must be empty.")
        assets = APP_DIR / "static/curriculum"
        if not (assets / "manifest.json").is_file():
            raise CommandError("Build the frontend before exporting Pages.")
        output.mkdir(parents=True, exist_ok=True)
        shutil.copytree(assets, output / "static/curriculum")
        client = Client()
        catalog = []
        curricula = CurriculumDefinition.objects.select_for_update().order_by("name")
        for curriculum in curricula:
            if superseded_target(curriculum):
                continue
            doc = static_images(output, curriculum, documents.export_document(curriculum))
            code = curriculum.code
            rev = curriculum.revision
            entity_count = len(doc["entities"])
            catalog.append({"code": code, "name": curriculum.name, "subtitle": curriculum.subtitle,
                            "revision": rev, "entity_count": entity_count})
            api = f"{API_DIR}/{code}/"
            write_json(output, api + "export/json/index.json", doc)
            write_json(output, api + "map/index.json", {"revision": rev, "data": reader.learning_map(doc)})
            write_json(output, api + "entities/search.json", search_index(doc, rev))
            render_page(output, client, f"browse/{code}/")
            for entity in doc["entities"]:
                reference = f"{entity['type']}/{entity['id']}"
                write_json(output, api + f"entities/{reference}/index.json", {
                    "revision": rev, "data": {"entity": entity, "backlinks": reader.backlinks(doc, reference)}
                })
                render_page(output, client, f"browse/{code}/{reference}/")
        write_json(output, API_DIR + "/index.json", catalog)
        render_page(output, client, "browse/")
        shutil.copyfile(output / "browse/index.html", output / "index.html")
        shutil.copytree(APP_DIR / "formats/schema", output / "schema")
        (output / "schema/schema-page.html").rename(output / "schema/index.html")
        write(output, ".nojekyll", b"")
        self.stdout.write(f"Exported {len(catalog)} public curricula to {output}.")
