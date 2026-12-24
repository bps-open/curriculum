from django.core.exceptions import ValidationError
from django.db import transaction
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.urls import reverse
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.response import Response

from curriculum.models import PublicationDelivery, PublicationJob, PublicationText
from curriculum.services import publication_delivery, publication_texts, publications
from curriculum.services.eq_pdf import EmptyPublication, publication_options
from curriculum.services.publication_selection import BLOCKS
from curriculum.services.publication_templates import MAX_TEMPLATE_LENGTH, template_source

from .views import CurriculumAPI


class PublicationJobSerializer(serializers.ModelSerializer):
    revision = serializers.IntegerField(
        read_only=True, help_text="Published public content revision."
    )
    version = serializers.IntegerField(allow_null=True, required=False)
    pdf_url = serializers.SerializerMethodField()
    requested_by = serializers.SerializerMethodField()

    class Meta:
        model = PublicationJob
        fields = (
            "id",
            "revision",
            "version",
            "state",
            "created_at",
            "started_at",
            "finished_at",
            "requested_by",
            "error",
            "pdf_url",
        )

        read_only_fields = fields

    def get_pdf_url(self, job) -> str | None:
        if job.state == PublicationJob.State.SUCCEEDED:
            return reverse("curriculum:publication-pdf", kwargs={"job_id": job.pk})
        return None

    def get_requested_by(self, job) -> str | None:
        if job.requested_by:
            return job.requested_by.get_full_name() or job.requested_by.get_username()
        return None


class PublicationSelectionSerializer(serializers.Serializer):
    pillars = serializers.ListField(child=serializers.SlugField(max_length=200), allow_null=True)
    years = serializers.ListField(
        child=serializers.IntegerField(min_value=0, max_value=20), allow_null=True
    )
    excluded_modules = serializers.ListField(child=serializers.SlugField(max_length=200))
    blocks = serializers.ListField(
        child=serializers.ChoiceField(choices=list(BLOCKS)), allow_empty=False
    )
    pillar_sections = serializers.DictField(
        child=serializers.ListField(child=serializers.CharField(max_length=500))
    )

    def validate(self, attrs):
        for field in ("pillars", "years", "excluded_modules", "blocks"):
            if attrs[field] is not None:
                attrs[field] = list(dict.fromkeys(attrs[field]))
        return attrs


class PublicationDefinitionSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=160)
    selection = PublicationSelectionSerializer()
    automatic = serializers.BooleanField()


class PublicationSerializer(PublicationDefinitionSerializer):
    key = serializers.CharField()
    selection = PublicationSelectionSerializer(required=False)
    automatic = serializers.BooleanField(required=False)
    latest_job = PublicationJobSerializer(allow_null=True)
    latest_successful_job = PublicationJobSerializer(allow_null=True)
    history = PublicationJobSerializer(many=True)


class PublicationCatalogSerializer(serializers.Serializer):
    revision = serializers.IntegerField(help_text="Current published content revision.")
    data = PublicationSerializer(many=True)


class PublicationRequestSerializer(serializers.Serializer):
    base_revision = serializers.IntegerField(
        min_value=0, help_text="Current published content revision."
    )


class PublicationsView(CurriculumAPI):
    @extend_schema(
        responses=PublicationCatalogSerializer,
        summary="List curriculum PDF generation history (editors only)",
        auth=[{"mcpOAuth": []}, {"personalApiTokenAuth": []}, {"cookieAuth": []}],
    )
    @transaction.atomic
    def get(self, request, code):
        self.editor()
        curriculum = self.curriculum(code)
        curriculum = type(curriculum).objects.select_for_update().get(pk=curriculum.pk)
        result = [publication_summary(record) for record in publications.catalog(curriculum)]
        return Response(
            PublicationCatalogSerializer({"revision": curriculum.revision, "data": result}).data,
            headers={"Cache-Control": "private, no-store"},
        )

    @extend_schema(
        request=PublicationDefinitionSerializer,
        responses={201: PublicationSerializer},
        summary="Create a configurable PDF publication (editors only)",
        operation_id="curricula_publications_define",
        auth=[{"personalApiTokenAuth": []}, {"cookieAuth": []}],
    )
    def post(self, request, code):
        data = self.mutation(PublicationDefinitionSerializer)
        record = publications.create_publication(self.curriculum(code), **data)
        return Response(PublicationSerializer(publication_summary(record)).data, status=201)


def publication_summary(record):
    curriculum, key = record.curriculum, record.publication
    current = publications.current_publication(curriculum, key)
    current_job = publications.adopt_ready_attempt(current) if publications.ready(current) else None
    jobs = publications.jobs_for(curriculum, key)
    publications.expire_jobs(jobs)
    history = list(
        jobs.select_related("requested_by").defer("public_snapshot").order_by("-created_at", "-pk")
    )
    return {
        "key": key,
        "title": record.title,
        "selection": record.selection,
        "automatic": record.automatic,
        "latest_job": history[0] if history else None,
        "latest_successful_job": current_job
        or max(
            (job for job in history if job.state == PublicationJob.State.SUCCEEDED),
            key=lambda job: (job.version or 0, job.revision),
            default=None,
        ),
        "history": history,
    }


def get_publication(curriculum, key):
    try:
        return publications.publication_record(curriculum, key)
    except PublicationText.DoesNotExist as error:
        raise Http404 from error


class PublicationOptionSerializer(serializers.Serializer):
    key = serializers.CharField()
    label = serializers.CharField()


class PublicationPillarSerializer(serializers.Serializer):
    id = serializers.CharField()
    name = serializers.CharField()
    sections = PublicationOptionSerializer(many=True)


class PublicationModuleSerializer(serializers.Serializer):
    id = serializers.CharField()
    name = serializers.CharField()
    years = serializers.ListField(child=serializers.IntegerField())
    pillars = serializers.ListField(child=serializers.CharField())


class PublicationOptionsSerializer(serializers.Serializer):
    pillars = PublicationPillarSerializer(many=True)
    years = serializers.ListField(child=serializers.IntegerField())
    modules = PublicationModuleSerializer(many=True)
    blocks = PublicationOptionSerializer(many=True)


class PublicationOptionsView(CurriculumAPI):
    @extend_schema(
        responses=PublicationOptionsSerializer,
        summary="Published content choices for publications (editors only)",
        auth=[{"personalApiTokenAuth": []}, {"cookieAuth": []}],
    )
    def get(self, request, code):
        self.editor()
        _, document = self.document(code, scope="public")
        return Response(PublicationOptionsSerializer(publication_options(document)).data)


class PublicationGenerateView(CurriculumAPI):
    @extend_schema(
        request=PublicationRequestSerializer,
        responses={202: PublicationJobSerializer},
        summary="Generate a shareable PDF from the current published public content (editors only)",
        auth=[{"personalApiTokenAuth": []}, {"cookieAuth": []}],
    )
    def post(self, request, code, publication):
        data = self.mutation(PublicationRequestSerializer)
        curriculum = self.curriculum(code)
        get_publication(curriculum, publication)
        job = publications.request_generation(
            curriculum, publication, data["base_revision"], request.user
        )
        job.refresh_from_db(fields=["state", "started_at", "finished_at", "error"])
        return Response(PublicationJobSerializer(job).data, status=202)


class PublicationTextFieldSerializer(serializers.Serializer):
    key = serializers.CharField()
    group = serializers.CharField()
    label = serializers.CharField()
    value = serializers.CharField(allow_blank=True)
    multiline = serializers.BooleanField()


class PublicationTextConfigSerializer(PublicationDefinitionSerializer):
    title = serializers.CharField(max_length=160, required=False)
    selection = PublicationSelectionSerializer(required=False)
    automatic = serializers.BooleanField(required=False)
    revision = serializers.IntegerField(help_text="Current publication text revision.")
    fields = PublicationTextFieldSerializer(many=True)


class PublicationTextsSerializer(serializers.Serializer):
    selection = PublicationSelectionSerializer(required=False)
    texts = serializers.DictField(
        child=serializers.CharField(
            allow_blank=True,
            trim_whitespace=False,
            max_length=publication_texts.MAX_TEXT_LENGTH,
        )
    )


class PublicationTextUpdateSerializer(PublicationTextsSerializer):
    title = serializers.CharField(max_length=160, required=False)
    automatic = serializers.BooleanField(required=False)
    base_revision = serializers.IntegerField(
        min_value=0, help_text="Current publication text revision."
    )


class PublicationPreviewSerializer(serializers.Serializer):
    revision = serializers.IntegerField(help_text="Current published content revision.")
    html = serializers.CharField()


class PublicationPreviewView(CurriculumAPI):
    @extend_schema(
        request=PublicationTextsSerializer,
        responses=PublicationPreviewSerializer,
        summary="Preview PDF source HTML with unsaved publication text (editors only)",
        auth=[{"personalApiTokenAuth": []}, {"cookieAuth": []}],
    )
    def post(self, request, code, publication):
        data = self.mutation(PublicationTextsSerializer)
        curriculum, document = self.document(code, scope="public")
        record = get_publication(curriculum, publication)
        try:
            if record.template_source:
                if data["texts"] != record.texts:
                    raise ValidationError(
                        "A kiadvány saját Jinja-sablont használ. Szerkeszd a sablont."
                    )
                html = publications.template_preview(
                    curriculum, document, record, record.template_source, data.get("selection")
                )
                return Response({"revision": curriculum.revision, "html": html})
            html = publications.preview_html(
                curriculum,
                document,
                data["texts"],
                data.get("selection", record.selection),
            )
        except EmptyPublication as error:
            raise ValidationError(str(error)) from error
        return Response({"revision": curriculum.revision, "html": html})


class PublicationTextView(CurriculumAPI):
    def publication_curriculum(self, code, publication):
        curriculum = self.curriculum(code)
        get_publication(curriculum, publication)
        return curriculum

    @extend_schema(
        responses=PublicationTextConfigSerializer,
        summary="Read publication text fields (editors only)",
        auth=[{"personalApiTokenAuth": []}, {"cookieAuth": []}],
    )
    def get(self, request, code, publication):
        self.editor()
        curriculum = self.publication_curriculum(code, publication)
        record = publication_texts.text_record(curriculum, publication)
        return Response(
            PublicationTextConfigSerializer(publication_texts.editor_config(record)).data
        )

    @extend_schema(
        request=PublicationTextUpdateSerializer,
        responses=PublicationTextConfigSerializer,
        summary="Save publication text and refresh the published public PDF (editors only)",
        auth=[{"personalApiTokenAuth": []}, {"cookieAuth": []}],
    )
    def put(self, request, code, publication):
        data = self.mutation(PublicationTextUpdateSerializer)
        curriculum = self.publication_curriculum(code, publication)
        record = publications.update_texts(
            curriculum,
            publication,
            data["base_revision"],
            data["texts"],
            request.user,
            title=data.get("title"),
            selection=data.get("selection"),
            automatic=data.get("automatic"),
        )
        return Response(
            PublicationTextConfigSerializer(publication_texts.editor_config(record)).data
        )


class PublicationTemplateConfigSerializer(PublicationDefinitionSerializer):
    revision = serializers.IntegerField(help_text="Current publication revision.")
    template = serializers.CharField(trim_whitespace=False)


class PublicationTemplateInputSerializer(serializers.Serializer):
    template = serializers.CharField(max_length=MAX_TEMPLATE_LENGTH, trim_whitespace=False)
    selection = PublicationSelectionSerializer(required=False)


class PublicationTemplatePreviewSerializer(PublicationTemplateInputSerializer):
    validate_only = serializers.BooleanField(
        default=False, help_text="Validate without returning the complete HTML."
    )


class PublicationTemplateUpdateSerializer(PublicationTemplateInputSerializer):
    base_revision = serializers.IntegerField(min_value=0)
    title = serializers.CharField(max_length=160, required=False)
    automatic = serializers.BooleanField(required=False)


def template_config(record):
    return {
        "revision": record.revision,
        "title": record.title,
        "automatic": record.automatic,
        "selection": record.selection,
        "template": template_source(record),
    }


class PublicationTemplateView(CurriculumAPI):
    @extend_schema(
        responses=PublicationTemplateConfigSerializer,
        summary="Read the editable Jinja publication template (editors only)",
        auth=[{"mcpOAuth": []}, {"personalApiTokenAuth": []}, {"cookieAuth": []}],
    )
    def get(self, request, code, publication):
        self.editor()
        record = get_publication(self.curriculum(code), publication)
        return Response(PublicationTemplateConfigSerializer(template_config(record)).data)

    @extend_schema(
        request=PublicationTemplateUpdateSerializer,
        responses=PublicationTemplateConfigSerializer,
        summary="Save and regenerate the Jinja publication template (editors only)",
        auth=[{"mcpOAuth": []}, {"personalApiTokenAuth": []}, {"cookieAuth": []}],
    )
    def put(self, request, code, publication):
        data = self.mutation(PublicationTemplateUpdateSerializer)
        cur = self.curriculum(code)
        get_publication(cur, publication)
        record = publications.update_template(
            cur,
            publication,
            data["base_revision"],
            data["template"],
            request.user,
            title=data.get("title"),
            selection=data.get("selection"),
            automatic=data.get("automatic"),
        )
        return Response(PublicationTemplateConfigSerializer(template_config(record)).data)


class PublicationTemplatePreviewView(CurriculumAPI):
    @extend_schema(
        request=PublicationTemplatePreviewSerializer,
        responses=PublicationPreviewSerializer,
        summary="Validate and preview an unsaved Jinja publication template (editors only)",
        auth=[{"mcpOAuth": []}, {"personalApiTokenAuth": []}, {"cookieAuth": []}],
    )
    def post(self, request, code, publication):
        data = self.mutation(PublicationTemplatePreviewSerializer)
        cur, document = self.document(code, scope="public")
        record = get_publication(cur, publication)
        html = publications.template_preview(
            cur, document, record, data["template"], data.get("selection")
        )
        return Response({"revision": cur.revision, "html": "" if data["validate_only"] else html})


class PublicationDeliverySerializer(serializers.ModelSerializer):
    version = serializers.IntegerField(source="job.version", allow_null=True)
    requested_by = serializers.SerializerMethodField()

    class Meta:
        model = PublicationDelivery
        fields = (
            "id",
            "version",
            "recipient",
            "state",
            "created_at",
            "sent_at",
            "requested_by",
            "error",
        )
        read_only_fields = fields

    def get_requested_by(self, delivery) -> str | None:
        user = delivery.requested_by
        return user.get_full_name() or user.get_username() if user else None


class PublicationSendSerializer(serializers.Serializer):
    job_id = serializers.UUIDField()
    recipient = serializers.EmailField()


class PublicationDeliveriesView(CurriculumAPI):
    @extend_schema(
        responses=PublicationDeliverySerializer(many=True),
        summary="Publication link delivery history (editors only)",
        auth=[{"personalApiTokenAuth": []}, {"cookieAuth": []}],
    )
    def get(self, request, code, publication):
        self.editor()
        curriculum = self.curriculum(code)
        get_publication(curriculum, publication)
        deliveries = (
            PublicationDelivery.objects.filter(
                job__curriculum=curriculum, job__publication=publication
            )
            .select_related("job", "requested_by")
            .order_by("-created_at", "-pk")
        )
        return Response(PublicationDeliverySerializer(deliveries, many=True).data)

    @extend_schema(
        request=PublicationSendSerializer,
        responses={201: PublicationDeliverySerializer},
        summary="Email a versioned public PDF link (editors only)",
        auth=[{"personalApiTokenAuth": []}, {"cookieAuth": []}],
    )
    def post(self, request, code, publication):
        data = self.mutation(PublicationSendSerializer)
        curriculum = self.curriculum(code)
        record = get_publication(curriculum, publication)
        job = get_object_or_404(
            publications.jobs_for(curriculum, publication),
            pk=data["job_id"],
            state=PublicationJob.State.SUCCEEDED,
        )
        if not job.storage_name or not publications.publication_storage().exists(job.storage_name):
            raise ValidationError("A PDF nem érhető el.")
        url = request.build_absolute_uri(
            reverse("curriculum:publication-pdf", kwargs={"job_id": job.pk})
        )
        delivery = publication_delivery.send_link(
            job, data["recipient"], request.user, record.title, url
        )
        return Response(PublicationDeliverySerializer(delivery).data, status=201)
