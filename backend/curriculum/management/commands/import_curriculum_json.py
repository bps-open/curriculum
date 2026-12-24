import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from curriculum.models import CurriculumDefinition
from curriculum.services.documents import commit_document, export_document, validate_document


class Command(BaseCommand):
    help = "Validate and import a portable curriculum JSON document."

    def add_arguments(self, parser):
        parser.add_argument("file", type=Path)
        parser.add_argument("--base-revision", type=int, default=0)

    def handle(self, *args, **options):
        document = json.loads(options["file"].read_text(encoding="utf-8"))
        validate_document(document)
        existing = CurriculumDefinition.objects.filter(code=document["curriculum"]["id"]).first()
        if existing and export_document(existing, internal=True) == document:
            self.stdout.write("Already imported.")
            return
        if existing and options["base_revision"] != existing.revision:
            raise CommandError(f"Curriculum exists at revision {existing.revision}.")
        curriculum, _ = commit_document(
            document, base_revision=options["base_revision"], origin="import"
        )
        self.stdout.write(f"Imported {curriculum.code} at revision {curriculum.revision}.")
