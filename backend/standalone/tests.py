import json
import tempfile
from pathlib import Path

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from curriculum.models import CurriculumImage
from curriculum.permissions import EDITOR_GROUP, READER_GROUP
from curriculum.services import documents

API = "/api/v2/curricula/DEMO-LEARNING/"
ROOT = Path(__file__).resolve().parents[2]
EXAMPLE = ROOT / "examples/curriculum.json"
PUBLIC_IMAGE = "a" * 64
PRIVATE_IMAGE = "b" * 64


class StandaloneCurriculumTests(TestCase):
    def setUp(self):
        self.document = json.loads(EXAMPLE.read_text())
        self.document["entities"].append({
            "type": "concept", "id": "private", "name": "PRIVATE-SENTINEL", "visibility": "internal",
            "body": f"![private](/curriculum/images/DEMO-LEARNING/{PRIVATE_IMAGE}/)"
        })
        self.document["entities"][-2]["body"] += f"\n\n![public](/curriculum/images/DEMO-LEARNING/{PUBLIC_IMAGE}/)"
        self.curriculum, _ = documents.commit_document(self.document, base_revision=0, origin="import")
        for digest in (PUBLIC_IMAGE, PRIVATE_IMAGE):
            CurriculumImage.objects.create(curriculum=self.curriculum, digest=digest, content_type="image/png", data=b"synthetic test image")
        self.editor = get_user_model().objects.create_user(username="editor", password="test-only")
        for name in (READER_GROUP, EDITOR_GROUP):
            self.editor.groups.add(Group.objects.get_or_create(name=name)[0])

    def test_local_login_and_explicit_publication(self):
        client = APIClient()
        reference = "entities/concept/feedback/"
        self.assertEqual(client.get(API + reference).status_code, 200)
        self.assertEqual(client.get(API + "entities/concept/private/").status_code, 404)
        self.assertEqual(client.get(API + reference + "?scope=preview").status_code, 404)
        self.assertTrue(client.login(username="editor", password="test-only"))
        original = client.get(API + reference).json()["data"]["entity"]
        modified = {**original, "name": "New draft"}
        response = client.put(API + reference + "draft/", {
            "entity": modified, "base_revision": self.curriculum.draft_revision
        }, format="json")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(client.get(API + reference).json()["data"]["entity"], original)
        self.assertEqual(client.get(API + reference + "?scope=preview").json()["data"]["entity"], modified)
        response = client.post(API + "publish/", {
            "references": ["concept/feedback"], "visibility": "public", "base_revision": response.json()["revision"]
        }, format="json")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(client.get(API + reference).json()["data"]["entity"], {**modified, "visibility": "public"})

    def test_static_export_never_includes_internal_content(self):
        from curriculum.management.commands.export_pages import APP_DIR

        manifest = APP_DIR / "static/curriculum/manifest.json"
        if not manifest.exists():
            self.skipTest("Build the reader before testing static export.")
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "site"
            call_command("export_pages", output)
            self.assertEqual((output / "index.html").read_bytes(), (ROOT / "website/index.html").read_bytes())
            self.assertTrue((output / "browse/index.html").is_file())
            self.assertTrue((output / "browse/DEMO-LEARNING/concept/feedback/index.html").is_file())
            self.assertFalse((output / "browse/DEMO-LEARNING/concept/private").exists())
            self.assertTrue((output / f"images/DEMO-LEARNING/{PUBLIC_IMAGE}/image.png").is_file())
            self.assertFalse((output / f"images/DEMO-LEARNING/{PRIVATE_IMAGE}").exists())
            for path in output.rglob("*"):
                if path.suffix in {".html", ".json"}:
                    self.assertNotIn("PRIVATE-SENTINEL", path.read_text())
