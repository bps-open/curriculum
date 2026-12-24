from django.urls import path

from . import views
from .publications import (
    PublicationDeliveriesView,
    PublicationGenerateView,
    PublicationOptionsView,
    PublicationPreviewView,
    PublicationsView,
    PublicationTemplatePreviewView,
    PublicationTemplateView,
    PublicationTextView,
)

urlpatterns = [
    path("", views.CatalogView.as_view(), name="curriculum-list"),
    path("schema/", views.SchemaView.as_view(), name="curriculum-schema"),
    path(
        "<str:code>/publications/",
        PublicationsView.as_view(),
        name="curriculum-publications",
    ),
    path(
        "<str:code>/publications/options/",
        PublicationOptionsView.as_view(),
        name="curriculum-publication-options",
    ),
    path(
        "<str:code>/publications/<slug:publication>/deliveries/",
        PublicationDeliveriesView.as_view(),
        name="curriculum-publication-deliveries",
    ),
    path(
        "<str:code>/publications/<slug:publication>/",
        PublicationGenerateView.as_view(),
        name="curriculum-publication-generate",
    ),
    path(
        "<str:code>/publications/<slug:publication>/texts/",
        PublicationTextView.as_view(),
        name="curriculum-publication-text",
    ),
    path(
        "<str:code>/publications/<slug:publication>/preview/",
        PublicationPreviewView.as_view(),
        name="curriculum-publication-preview",
    ),
    path(
        "<str:code>/publications/<slug:publication>/template/",
        PublicationTemplateView.as_view(),
        name="curriculum-publication-template",
    ),
    path(
        "<str:code>/publications/<slug:publication>/template/preview/",
        PublicationTemplatePreviewView.as_view(),
        name="curriculum-publication-template-preview",
    ),
    path("<str:code>/outcomes/", views.OutcomeView.as_view(), name="curriculum-outcomes"),
    path("<str:code>/choices/", views.ChoicesView.as_view(), name="curriculum-choices"),
    path("<str:code>/map/", views.MapView.as_view(), name="curriculum-map"),
    path(
        "<str:code>/map/draft/",
        views.GraphDraftView.as_view(),
        name="curriculum-map-draft",
    ),
    path(
        "<str:code>/draft/",
        views.NewDraftView.as_view(),
        name="curriculum-create-draft",
    ),
    path(
        "<str:code>/entities/",
        views.EntityListView.as_view(),
        name="curriculum-entities",
    ),
    path(
        "<str:code>/entities/<str:kind>/<slug:slug>/",
        views.EntityView.as_view(),
        name="curriculum-entity",
    ),
    path(
        "<str:code>/entities/<str:kind>/<slug:slug>/presence/",
        views.PresenceView.as_view(),
        name="curriculum-presence",
    ),
    path(
        "<str:code>/entities/<str:kind>/<slug:slug>/draft/",
        views.EntityDraftView.as_view(),
        name="curriculum-entity-draft",
    ),
    path("<str:code>/metadata/", views.MetadataView.as_view(), name="curriculum-metadata"),
    path(
        "<str:code>/metadata/draft/",
        views.MetadataDraftView.as_view(),
        name="curriculum-metadata-draft",
    ),
    path("<str:code>/publish/", views.PublishView.as_view(), name="curriculum-publish"),
    path("<str:code>/discard/", views.DiscardView.as_view(), name="curriculum-discard"),
    path(
        "<str:code>/unpublish/",
        views.UnpublishView.as_view(),
        name="curriculum-unpublish",
    ),
    path(
        "<str:code>/revisions/",
        views.RevisionsView.as_view(),
        name="curriculum-revisions",
    ),
    path(
        "<str:code>/revisions/<int:revision>/restore/",
        views.RestoreRevisionView.as_view(),
        name="curriculum-restore-revision",
    ),
    path("<str:code>/tasks/", views.TasksView.as_view(), name="curriculum-tasks"),
    path("<str:code>/reviews/", views.ReviewView.as_view(), name="curriculum-review"),
    path(
        "<str:code>/decisions/",
        views.DecisionView.as_view(),
        name="curriculum-decision",
    ),
    path("<str:code>/history/", views.HistoryView.as_view(), name="curriculum-history"),
    path(
        "<str:code>/restore/<int:revision>/",
        views.RestoreView.as_view(),
        name="curriculum-restore",
    ),
    path(
        "<str:code>/export/<str:format_name>/",
        views.ExportView.as_view(),
        name="curriculum-export",
    ),
]
