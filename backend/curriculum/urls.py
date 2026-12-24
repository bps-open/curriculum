from django.urls import path

from .views.content import browse, editor, legacy_entity
from .views.images import curriculum_image
from .views.publication_jobs import publication_pdf
from .views.publications import eq_publication_pdf, eq_publication_status
from .views.schema_page import schema_page

app_name = "curriculum"
urlpatterns = [
    path("publications/<uuid:job_id>/", publication_pdf, name="publication-pdf"),
    path("publications/erzelmi-neveles.pdf", eq_publication_pdf, name="eq-pdf"),
    path("publications/erzelmi-neveles/status/", eq_publication_status, name="eq-pdf-status"),
    path("images/<str:code>/<slug:digest>/", curriculum_image, name="image"),
    path("schema/", schema_page, name="schema-page"),
    path("editor/", editor, name="editor"),
    path("editor/<str:code>/", editor, name="editor-curriculum"),
    path("editor/<str:code>/<str:kind>/<slug:slug>/", editor, name="editor-entity"),
    path("browse/", browse, name="browse"),
    path("browse/<str:code>/", browse, name="browse-curriculum"),
    path("browse/<str:code>/<str:kind>/<slug:slug>/", browse, name="browse-entity"),
    path("<str:code>/<str:kind>/<slug:slug>.html", legacy_entity, name="legacy-entity-html"),
    path("<str:code>/<str:kind>/<slug:slug>", legacy_entity, name="legacy-entity"),
]
