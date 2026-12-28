import copy
import json

from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Q
from django.http import Http404, HttpResponse, HttpResponseNotModified
from django.utils import timezone
from django.utils.cache import patch_vary_headers
from django.utils.decorators import method_decorator
from django.utils.module_loading import import_string
from django.views.decorators.gzip import gzip_page
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from curriculum.formats import legacy, oak
from curriculum.formats.storage import GRAPH_KEY, identity
from curriculum.models import content as m
from curriculum.permissions import can_edit, read_scope
from curriculum.services import documents, presence, reader, revisions
from curriculum.services.movement import superseded_target

from .read_slice import curriculum_read, wants_slice
from .serializers import (
    CurriculumResultSerializer,
    CurriculumSummarySerializer,
    EntitiesMutationSerializer,
    MutationSerializer,
    OutcomeMutationSerializer,
    PresenceResultSerializer,
    PresenceSerializer,
    PublishResultSerializer,
    PublishSerializer,
    RestoreRevisionSerializer,
    RevisionActionSerializer,
    RevisionQuerySerializer,
    ScopeParametersSerializer,
    SearchParametersSerializer,
    SearchResultSerializer,
    TasksParametersSerializer,
)


@extend_schema(tags=["curriculum", "kurikulum"])
class CurriculumAPI(APIView):
    authentication_classes = tuple(
        import_string(path)
        for path in getattr(
            settings,
            "CURRICULUM_AUTHENTICATION_CLASSES",
            (
                "restapi.mcp_auth.MCPOAuthAuthentication",
                "restapi.auth.APITokenAuthentication",
                "rest_framework.authentication.SessionAuthentication",
            ),
        )
    )
    permission_classes = (AllowAny,)

    def scope(self):
        return read_scope(self.request.user, self.request.query_params)

    def editing(self):
        return self.scope() == "preview"

    def read_revision(self, cur, scope=None):
        return cur.draft_revision if (scope or self.scope()) == "preview" else cur.revision

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        patch_vary_headers(response, ["Cookie", "Authorization"])
        if getattr(self, "_editor_only", False):
            response["X-Robots-Tag"] = "noindex, nofollow"
            response["Cache-Control"] = "private, no-store"
        elif request.query_params.get("scope") in {"internal", "preview"} or self.query_flag(
            "editing"
        ):
            response["X-Robots-Tag"] = "noindex, nofollow"
            if not response.has_header("Cache-Control"):
                response["Cache-Control"] = self.cache_control()
        return response

    def query_flag(self, name):
        return self.request.query_params.get(name, "").lower() in {"1", "true", "t", "on", "yes"}

    def editor(self):
        self._editor_only = True
        if not can_edit(self.request.user):
            raise Http404

    def handle_exception(self, exc):
        if isinstance(exc, DjangoValidationError):
            return Response(
                {"errors": (exc.message_dict if hasattr(exc, "message_dict") else exc.messages)},
                status=400,
            )
        if isinstance(exc, documents.RevisionConflict):
            return Response({"error": str(exc), "revision": exc.revision}, status=409)
        return super().handle_exception(exc)

    def mutation(self, serializer_class=MutationSerializer):
        self.editor()
        serializer = serializer_class(data=self.request.data)
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data

    def curriculum(self, code):
        try:
            return m.CurriculumDefinition.objects.get(code=code)
        except m.CurriculumDefinition.DoesNotExist as error:
            raise Http404 from error

    # Every content write bumps the curriculum revision in the same transaction
    # that writes the entity tables. Re-reading the revision after the export
    # therefore detects a snapshot that mixed rows from before and after a
    # commit, so public reads stay consistent without taking a row lock.
    SNAPSHOT_ATTEMPTS = 3

    def revision_of(self, pk, scope):
        field = "draft_revision" if scope == "preview" else "revision"
        return m.CurriculumDefinition.objects.filter(pk=pk).values_list(field, flat=True).first()

    def document(self, code, scope=None):
        scope = scope or self.scope()
        # Readers retry a torn projection or fall back to the writer's row lock.
        for _ in range(self.SNAPSHOT_ATTEMPTS):
            cur = self.curriculum(code)
            if scope != "preview" and superseded_target(cur):
                raise Http404
            revision = self.read_revision(cur, scope)
            try:
                document = documents.scoped_document(cur, scope)
            except Exception:
                if self.revision_of(cur.pk, scope) != revision:
                    continue
                raise
            if self.revision_of(cur.pk, scope) == revision:
                return cur, document
        with transaction.atomic():
            cur = self.curriculum(code)
            if scope != "preview" and superseded_target(cur):
                raise Http404
            cur = m.CurriculumDefinition.objects.select_for_update().get(pk=cur.pk)
            return cur, documents.scoped_document(cur, scope)

    def cache_control(self):
        return "private, max-age=0, must-revalidate"

    def etag(self, cur, scope, variant=""):
        suffix = "-" + variant if variant else ""
        user = "" if scope == "public" else "-" + str(self.request.user.pk)
        return f'W/"{cur.code}-{self.read_revision(cur, scope)}-{scope}{user}{suffix}"'

    def revalidated(self, code, variant=""):
        """Read a role-projected document, rechecking permission before a 304."""
        scope = self.scope()
        current = self.curriculum(code)
        if scope != "preview" and superseded_target(current):
            raise Http404
        etag = self.etag(current, scope, variant)
        if self.request.headers.get("If-None-Match") == etag and not wants_slice(
            self.request.query_params
        ):
            return current, None, etag
        cur, document = self.document(code, scope)
        return cur, document, self.etag(cur, scope, variant)

    def not_modified(self, etag):
        response = HttpResponseNotModified()
        response["ETag"] = etag
        response["Cache-Control"] = self.cache_control()
        return response

    def cached(self, response, etag):
        response["ETag"] = etag
        response["Cache-Control"] = self.cache_control()
        return response

    def saved(self, cur, warnings=()):
        return Response(
            {
                "revision": cur.draft_revision,
                "data": {"code": cur.code},
                "warnings": list(warnings),
            }
        )


class CatalogView(CurriculumAPI):
    @curriculum_read(
        responses=CurriculumSummarySerializer(many=True),
        summary="List curricula",
        parameters=[ScopeParametersSerializer],
    )
    def get(self, request):
        curricula = [
            cur
            for cur in m.CurriculumDefinition.objects.all().order_by("name")
            if not superseded_target(cur)
        ]
        scope = self.scope()
        if scope != "public":
            result = []
            for cur in curricula:
                cur, document = self.document(cur.code, scope)
                result.append(
                    {
                        "code": cur.code,
                        "name": document["curriculum"]["name"],
                        "subtitle": document["curriculum"].get("subtitle"),
                        "revision": self.read_revision(cur, scope),
                        "entity_count": len(document["entities"]),
                    }
                )
            return Response(result)
        counts = documents.public_entity_counts([cur.pk for cur in curricula])
        return Response(
            [
                {
                    "code": cur.code,
                    "name": cur.name,
                    "subtitle": cur.subtitle,
                    "revision": cur.revision,
                    "entity_count": counts.get(cur.pk, 0),
                }
                for cur in curricula
            ]
        )


class SchemaView(CurriculumAPI):
    @curriculum_read(
        responses=CurriculumResultSerializer, summary="Read the curriculum editor JSON Schema"
    )
    def get(self, request):
        self.editor()
        return Response({"revision": 0, "data": legacy.SCHEMA})


# Only the multi-megabyte curriculum reads are compressed. A site-wide
# GZipMiddleware would also compress pages that carry CSRF tokens (BREACH).
@method_decorator(gzip_page, name="dispatch")
class MapView(CurriculumAPI):
    @curriculum_read(
        parameters=[SearchParametersSerializer],
        responses=CurriculumResultSerializer,
        summary="Read the curriculum learning map and graph",
    )
    def get(self, request, code):
        cur, document, etag = self.revalidated(code, "map")
        if document is None:
            return self.not_modified(etag)
        return self.cached(
            Response({"revision": self.read_revision(cur), "data": reader.learning_map(document)}),
            etag,
        )

    @extend_schema(
        request=MutationSerializer,
        responses=CurriculumResultSerializer,
        summary="Replace curriculum learning graph relations and placements",
        description=(
            "Send base_revision and the complete graph object (version, relations, placements)."
        ),
    )
    def put(self, request, code):
        data = self.mutation()
        cur = self.curriculum(code)
        document = revisions.editing_document(cur)
        document["curriculum"][GRAPH_KEY] = data.get("graph")
        cur, warnings = revisions.save_draft(
            cur, document, base_revision=data["base_revision"], author=request.user
        )
        return self.saved(cur, warnings)


class EntityListView(CurriculumAPI):
    @curriculum_read(
        operation_id="curricula_entities_list",
        parameters=[SearchParametersSerializer],
        responses=SearchResultSerializer,
        summary="Search curriculum content and learning outcomes",
    )
    def get(self, request, code):
        serializer = SearchParametersSerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        params = serializer.validated_data
        cur, document = self.document(code)
        result = reader.search(
            document,
            query=params.get("q", ""),
            kind=params.get("kind", ""),
            pillar=params.get("pillar", ""),
            year=params.get("year"),
            page=params.get("page", 1),
            include_outcomes=params.get("include") == "outcomes",
        )
        return Response(dict(result, revision=self.read_revision(cur)))

    @extend_schema(
        request=MutationSerializer,
        responses=CurriculumResultSerializer,
        summary="Create a curriculum entity with an optional parent",
        description=(
            "Send base_revision, entity (from the curriculum JSON Schema) "
            "and optional parent reference (kind/slug)."
        ),
    )
    def post(self, request, code):
        data = self.mutation()
        cur, warnings = documents.edit_entity(
            self.curriculum(code),
            data.get("entity"),
            base_revision=data["base_revision"],
            author=request.user,
            parent=data.get("reference"),
        )
        return self.saved(cur, warnings)

    @extend_schema(
        operation_id="curricula_entities_replace_many",
        request=EntitiesMutationSerializer,
        responses=CurriculumResultSerializer,
        summary="Replace several curriculum entities in one draft revision",
        description=(
            "Send base_revision and the complete existing entities including unchanged fields "
            "and stable IDs. Either every entity is saved or none of them."
        ),
    )
    def put(self, request, code):
        data = self.mutation(EntitiesMutationSerializer)
        cur, warnings = documents.edit_entities(
            self.curriculum(code),
            data["entities"],
            base_revision=data["base_revision"],
            author=request.user,
        )
        return self.saved(cur, warnings)


@method_decorator(gzip_page, name="dispatch")
class EntityView(CurriculumAPI):
    @curriculum_read(
        parameters=[SearchParametersSerializer],
        responses=CurriculumResultSerializer,
        summary="Read a curriculum entity, backlinks and editor outcome IDs",
    )
    def get(self, request, code, kind, slug):
        cur, document, etag = self.revalidated(code, kind + "/" + slug)
        if document is None:
            return self.not_modified(etag)
        entity = next(
            (e for e in document["entities"] if e["type"] == kind and e["id"] == slug),
            None,
        )
        if not entity:
            raise Http404
        return self.cached(
            Response(
                {
                    "revision": self.read_revision(cur),
                    "data": {
                        "entity": entity,
                        "backlinks": reader.backlinks(document, kind + "/" + slug),
                        # Withdrawn ids are included: the editor must not offer them again.
                        **(
                            {
                                "outcomeIds": list(
                                    m.CurriculumOutcome.objects.filter(
                                        curriculum=cur, owner_key=kind + "/" + slug
                                    )
                                    .order_by("local_id")
                                    .values_list("local_id", flat=True)
                                )
                            }
                            if self.editing()
                            else {}
                        ),
                    },
                }
            ),
            etag,
        )

    @extend_schema(
        request=MutationSerializer,
        responses=CurriculumResultSerializer,
        summary="Replace a curriculum entity with its edited content",
        description=(
            "Send base_revision and the complete entity including unchanged fields and stable IDs."
        ),
    )
    def put(self, request, code, kind, slug):
        data = self.mutation()
        cur, warnings = documents.edit_entity(
            self.curriculum(code),
            data.get("entity"),
            base_revision=data["base_revision"],
            author=request.user,
            kind=kind,
            slug=slug,
        )
        return self.saved(cur, warnings)


class EntityDraftView(EntityView):
    http_method_names = ["put", "options"]


class NewDraftView(EntityListView):
    http_method_names = ["post", "options"]


class GraphDraftView(MapView):
    http_method_names = ["put", "options"]


class PresenceView(CurriculumAPI):
    """Polled by an open editor: who else has the entity open, and has it been saved since."""

    def entity(self, code, kind, slug):
        entity = (
            m.CurriculumEntity.objects.filter(curriculum__code=code, kind=kind, slug=slug)
            .filter(Q(retired_at__isnull=True) | Q(has_unpublished_changes=True))
            .values("pk", "draft_revision", "curriculum__draft_revision")
            .first()
        )
        if not entity:
            raise Http404
        return entity

    def result(self, entity, editors):
        return Response(
            {
                "revision": entity["curriculum__draft_revision"],
                "entity_revision": entity["draft_revision"],
                "editors": editors,
            }
        )

    @curriculum_read(
        responses=PresenceResultSerializer, summary="Check who is editing a curriculum entity"
    )
    def get(self, request, code, kind, slug):
        self.editor()
        entity = self.entity(code, kind, slug)
        return self.result(entity, presence.current_editors(entity["pk"], request.user))

    @extend_schema(exclude=True)
    def post(self, request, code, kind, slug):
        self.editor()
        serializer = PresenceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        entity = self.entity(code, kind, slug)
        return self.result(
            entity, presence.report(entity["pk"], request.user, serializer.validated_data["dirty"])
        )


class MetadataView(CurriculumAPI):
    @curriculum_read(
        responses=CurriculumResultSerializer, summary="Read curriculum metadata and vocabularies"
    )
    def get(self, request, code):
        self.editor()
        cur, document = self.document(code, "preview")
        return Response(
            {
                "revision": cur.draft_revision,
                "data": {
                    "curriculum": document["curriculum"],
                    "vocabularies": document["vocabularies"],
                    "outcomeIds": list(
                        m.CurriculumOutcome.objects.filter(curriculum=cur, owner_key="curriculum")
                        .order_by("local_id")
                        .values_list("local_id", flat=True)
                    ),
                },
            }
        )

    @extend_schema(
        request=MutationSerializer,
        responses=CurriculumResultSerializer,
        summary="Edit curriculum metadata, root goals and vocabularies",
        description=(
            "Send base_revision and curriculum and/or vocabularies, preserving unchanged fields."
        ),
    )
    def put(self, request, code):
        data = self.mutation()
        cur = self.curriculum(code)
        document = revisions.editing_document(cur)
        if "curriculum" in data:
            if not isinstance(data["curriculum"], dict) or data["curriculum"].get("id") != code:
                raise ValidationError({"curriculum": "A kurikulumazonosító nem változtatható."})
            document["curriculum"] = data["curriculum"]
        if "vocabularies" in data:
            document["vocabularies"] = data["vocabularies"]
        cur, warnings = revisions.save_draft(
            cur, document, base_revision=data["base_revision"], author=request.user
        )
        return self.saved(cur, warnings)


class MetadataDraftView(MetadataView):
    http_method_names = ["put", "options"]


class TasksView(CurriculumAPI):
    @curriculum_read(
        parameters=[TasksParametersSerializer],
        responses=CurriculumResultSerializer,
        summary="Read open curriculum editorial tasks, assignees and decisions",
    )
    def get(self, request, code):
        self.editor()
        cur = self.curriculum(code)
        from curriculum.services.responsibilities import task_assignees

        rows = list(
            m.EditorialTask.objects.filter(curriculum=cur, status="open")
            .exclude(rule__code="A6")  # Retired pillar-goal classification rule.
            .select_related("rule")
            .order_by("rule__code", "target_key")
        )
        assignments = task_assignees(cur, revisions.editing_document(cur), rows)
        tasks = [
            {
                "id": str(t.pk),
                "code": t.rule.code,
                "status": t.status,
                "details": t.details,
                "target": t.target_key,
                **assignments[t.pk],
            }
            for t in rows
        ]
        if self.query_flag("mine"):
            tasks = [
                task
                for task in tasks
                if any(p["user_id"] == request.user.pk for p in task["assignees"])
            ]
        decisions = [
            {"key": d.key, "question": d.question, "answer": d.answer}
            for d in m.EditorialDecision.objects.filter(curriculum=cur)
        ]
        return Response(
            {"revision": cur.draft_revision, "data": {"tasks": tasks, "decisions": decisions}}
        )


class ReviewView(CurriculumAPI):
    @extend_schema(
        request=MutationSerializer,
        responses=CurriculumResultSerializer,
        summary="Mark a curriculum entity field as reviewed",
        description=(
            "Send base_revision, reference (kind/slug) and field "
            "(the JSON Schema property to review)."
        ),
    )
    @transaction.atomic
    def post(self, request, code):
        data = self.mutation()
        cur = revisions.lock_draft(self.curriculum(code), data["base_revision"])
        document = revisions.editing_document(cur)
        entity = next(
            (e for e in document["entities"] if e["type"] + "/" + e["id"] == data.get("reference")),
            None,
        )
        field = data.get("field")
        if (
            not entity
            or field not in legacy.SCHEMA["$defs"][entity["type"].capitalize()]["properties"]
            or field in ["id", "type", "provenance"]
        ):
            raise ValidationError({"field": "Ismeretlen átnézendő mező."})
        provenance = entity.setdefault("provenance", {"origin": "human"})
        provenance["unreviewedFields"] = [
            f for f in provenance.get("unreviewedFields", []) if f != field
        ]
        # A reviewed value is tied to its hash, not merely the entity's origin.
        prov, _ = m.EntityProvenance.objects.get_or_create(
            pk=identity(code, data["reference"]), defaults={"origin": "human"}
        )
        row = m.FieldReview.objects.filter(entity=prov, field_name=field).first()
        if row is None:
            row = m.FieldReview(
                pk=identity(code, data["reference"] + "/review/" + field),
                entity=prov,
                field_name=field,
                position=m.FieldReview.objects.filter(entity=prov).count(),
            )
        row.status, row.reviewed_by, row.reviewed_at = (
            "reviewed",
            request.user,
            timezone.now(),
        )
        row.reviewed_value_hash, row.reviewed_revision = (
            documents.digest(entity.get(field)),
            cur.draft_revision + 1,
        )
        row.save()
        cur, warnings = revisions.save_draft(
            cur,
            document,
            base_revision=data["base_revision"],
            author=request.user,
            message=f"Review {data['reference']}:{field}",
            force_keys=[data["reference"]],
        )
        return self.saved(cur, warnings)


class HistoryView(CurriculumAPI):
    @curriculum_read(
        responses=CurriculumResultSerializer,
        summary="Read the last 100 curriculum changes with before and after values",
    )
    def get(self, request, code):
        self.editor()
        cur = self.curriculum(code)
        changes = (
            m.ContentChangeSet.objects.filter(curriculum=cur)
            .select_related("author")
            .order_by("-revision")[:100]
        )
        result = [
            {
                "revision": c.revision,
                "author": (
                    c.author.get_full_name() or c.author.get_username()
                    if c.author
                    else c.legacy_author or c.origin
                ),
                "created_at": c.created_at.isoformat(),
                "message": c.message,
                "changes": [
                    {
                        "object_type": x.object_type,
                        "before": x.before_value,
                        "after": x.after_value,
                    }
                    for x in m.ContentChange.objects.filter(change_set=c).order_by("position")
                ],
            }
            for c in changes
        ]
        return Response({"revision": cur.draft_revision, "data": result})


class RestoreView(CurriculumAPI):
    @extend_schema(
        request=MutationSerializer,
        responses=CurriculumResultSerializer,
        summary="Restore a curriculum object from history as a new revision",
        description=(
            "Send base_revision and object_type from a change in the selected historical revision."
        ),
    )
    def post(self, request, code, revision):
        data = self.mutation()
        cur = self.curriculum(code)
        change = m.ContentChange.objects.filter(
            change_set__curriculum=cur,
            change_set__revision=revision,
            object_type=data.get("object_type"),
        ).first()
        if not change or not change.after_value:
            raise Http404
        document = revisions.editing_document(cur)
        key = change.object_type
        if key in ["curriculum", "vocabularies"]:
            document[key] = copy.deepcopy(change.after_value)
        else:
            document["entities"] = [
                e for e in document["entities"] if e["type"] + "/" + e["id"] != key
            ] + [copy.deepcopy(change.after_value)]
        legacy.strip_legacy_goal_types(document)
        cur, warnings = revisions.save_draft(
            cur,
            document,
            base_revision=data["base_revision"],
            author=request.user,
            action="restore",
            message=f"Restore {key} from revision {revision}",
        )
        return self.saved(cur, warnings)


class RevisionsView(CurriculumAPI):
    @extend_schema(
        responses=CurriculumResultSerializer,
        summary="Read publication state or entity revisions",
        parameters=[RevisionQuerySerializer],
    )
    def get(self, request, code):
        self.editor()
        cur = self.curriculum(code)
        reference = request.query_params.get("reference")
        data = revisions.history(cur, reference) if reference else revisions.summary(cur)
        response = Response({"revision": cur.draft_revision, "data": data})
        response["Cache-Control"] = "private, no-store"
        response["X-Robots-Tag"] = "noindex, nofollow"
        return response


class RestoreRevisionView(CurriculumAPI):
    @extend_schema(
        request=RestoreRevisionSerializer,
        responses=CurriculumResultSerializer,
        summary="Restore an immutable snapshot as a shared draft",
    )
    def post(self, request, code, revision):
        data = self.mutation(RestoreRevisionSerializer)
        cur = self.curriculum(code)
        source = m.EntityRevision.objects.filter(curriculum=cur, pk=revision).first()
        if source is None:
            raise Http404
        cur, warnings = revisions.restore(cur, source, author=request.user, **data)
        return self.saved(cur, warnings)


class PublishView(CurriculumAPI):
    @extend_schema(
        request=PublishSerializer,
        responses=PublishResultSerializer,
        summary="Validate or atomically publish selected drafts and necessary dependencies",
    )
    def post(self, request, code):
        data = self.mutation(PublishSerializer)
        cur, result, warnings = revisions.publish(
            self.curriculum(code), author=request.user, **data
        )
        return Response({"revision": cur.draft_revision, "data": result, "warnings": warnings})


class UnpublishView(CurriculumAPI):
    @extend_schema(
        request=RevisionActionSerializer,
        responses=CurriculumResultSerializer,
        summary="Withdraw selected published entities while keeping their drafts and history",
    )
    def post(self, request, code):
        data = self.mutation(RevisionActionSerializer)
        cur, warnings = revisions.unpublish(self.curriculum(code), author=request.user, **data)
        return self.saved(cur, warnings)


class DiscardView(CurriculumAPI):
    @extend_schema(
        request=RevisionActionSerializer,
        responses=CurriculumResultSerializer,
        summary="Discard shared draft changes and return to the live version",
    )
    def post(self, request, code):
        data = self.mutation(RevisionActionSerializer)
        cur, warnings = revisions.discard(self.curriculum(code), author=request.user, **data)
        return self.saved(cur, warnings)


class DecisionView(CurriculumAPI):
    @extend_schema(
        request=MutationSerializer,
        responses=CurriculumResultSerializer,
        summary="Record or change a curriculum editorial decision",
        description="Send base_revision, key, question and answer.",
    )
    @transaction.atomic
    def post(self, request, code):
        data = self.mutation()
        if not data.get("key") or not data.get("question") or "answer" not in data:
            raise ValidationError({"answer": "Kérdés, stabil kulcs és válasz szükséges."})
        cur = self.curriculum(code)
        document = revisions.editing_document(cur)
        previous = (
            m.EditorialDecision.objects.filter(curriculum=cur, key=data["key"])
            .values("question", "answer")
            .first()
        )
        cur = revisions.lock_draft(cur, data["base_revision"])
        cur, warnings = documents.commit_document(
            documents.raw_document(cur),
            base_revision=cur.revision,
            author=request.user,
            message="Editorial decision",
        )
        decision, _ = m.EditorialDecision.objects.update_or_create(
            curriculum=cur,
            key=data["key"],
            defaults={
                "question": data["question"],
                "answer": data["answer"],
                "answered_by": request.user,
                "answered_at": timezone.now(),
                "legacy_editor": request.user.get_full_name() or request.user.get_username(),
                "revision": cur.revision,
            },
        )
        cs = m.ContentChangeSet.objects.get(curriculum=cur, revision=cur.revision)
        m.ContentChange.objects.create(
            change_set=cs,
            object_type="decision/" + decision.key,
            object_id=decision.pk,
            operation="update" if previous else "create",
            before_value=previous,
            after_value={"question": decision.question, "answer": decision.answer},
            position=m.ContentChange.objects.filter(change_set=cs).count(),
        )
        if decision.key == "a7":
            if data["answer"] not in ["all", "48"]:
                raise ValidationError({"answer": "A szakaszcélok válasza all vagy 48."})
            rule = m.EditorialRuleConfig.objects.get(curriculum=cur, code="A7")
            rule.parameters = {
                "stageKeys": (
                    list(document["vocabularies"].get("stages", {}))
                    if data["answer"] == "all"
                    else ["03-04", "07-08"]
                )
            }
            rule.save(update_fields=["parameters"])
        from curriculum.services.tasks import refresh_tasks

        refresh_tasks(cur, document)
        return self.saved(cur, warnings)


@method_decorator(gzip_page, name="dispatch")
class ExportView(CurriculumAPI):
    @curriculum_read(
        parameters=[SearchParametersSerializer],
        responses={
            (200, "application/json"): OpenApiTypes.OBJECT,
            (200, "application/ld+json"): OpenApiTypes.OBJECT,
            (200, "application/xml"): OpenApiTypes.STR,
        },
        summary="Export a curriculum as JSON, JSON-LD, Oak or XML",
    )
    def get(self, request, code, format_name):
        if format_name not in {"json", "jsonld", "oak", "xml"}:
            raise Http404
        cur, document, etag = self.revalidated(code, "export-" + format_name)
        if document is None:
            return self.not_modified(etag)
        if format_name == "json":
            response = HttpResponse(
                json.dumps(document, ensure_ascii=False),
                content_type="application/json",
            )
        elif format_name == "jsonld":
            response = HttpResponse(
                json.dumps(legacy.to_jsonld(document), ensure_ascii=False),
                content_type="application/ld+json",
            )
        elif format_name == "oak":
            response = HttpResponse(
                json.dumps(oak.to_oak(document)[0], ensure_ascii=False),
                content_type="application/ld+json",
            )
        else:
            response = HttpResponse(legacy.to_xml(document), content_type="application/xml")
        response["X-Curriculum-Revision"] = str(self.read_revision(cur))
        return self.cached(response, etag)


class ChoicesView(CurriculumAPI):
    @curriculum_read(
        responses=CurriculumResultSerializer,
        summary="List available curriculum references, frameworks and editors",
    )
    def get(self, request, code):
        self.editor()
        cur, document = self.document(code, "preview")
        learning = reader.learning_map(document)
        levels = {p["id"]: p.get("level") for p in learning["pillars"]}
        choices = [
            {
                "id": e["id"],
                "type": e["type"],
                "name": e["name"],
                "reference": e["type"] + "/" + e["id"],
                **({"level": levels[e["id"]]} if e["type"] == "strand" and levels[e["id"]] else {}),
            }
            for e in document["entities"]
        ]
        for node in learning["nodes"]:
            if node["type"] == "outcome":
                choices.append(
                    {
                        "id": node["reference"].partition("#")[2],
                        "type": "outcome",
                        "name": node["name"],
                        "reference": node["reference"],
                    }
                )
        from curriculum.services.responsibilities import editor_choices

        choices.extend(editor_choices())
        choices.extend(
            {"id": key, "type": "framework", "name": value["name"], "reference": key}
            for key, value in document.get("vocabularies", {}).get("frameworks", {}).items()
        )
        return Response({"revision": cur.draft_revision, "data": choices})


class OutcomeView(CurriculumAPI):
    @extend_schema(
        request=OutcomeMutationSerializer,
        responses=CurriculumResultSerializer,
        summary="Create a curriculum learning outcome and optional year placement",
        description=(
            "Send base_revision, owner (kind/slug), text, optional kind, year_groups and depth."
        ),
    )
    def post(self, request, code):
        return self.save(request, code, creating=True)

    @extend_schema(
        request=OutcomeMutationSerializer,
        responses=CurriculumResultSerializer,
        summary="Edit a curriculum learning outcome",
        description="Send base_revision, reference (kind/slug#id), text and optional kind.",
    )
    def put(self, request, code):
        return self.save(request, code, creating=False)

    def save(self, request, code, creating):
        data = self.mutation(OutcomeMutationSerializer)
        cur = self.curriculum(code)
        document = revisions.editing_document(cur)
        reference = data.get("reference", "")
        owner = data.get("owner") if creating else reference.partition("#")[0]
        entity = next(
            (
                e
                for e in document["entities"]
                if e["type"] + "/" + e["id"] == owner
                and e["type"] in ["strand", "programme", "unit"]
            ),
            None,
        )
        if not entity:
            raise ValidationError({"owner": "Létező pillér, tanulási ív vagy modul szükséges."})
        if creating:
            field = "outcomes" if entity["type"] == "strand" else "learningOutcomes"
            values = entity.setdefault(field, [])
            used = set(
                m.CurriculumOutcome.objects.filter(curriculum=cur, owner_key=owner).values_list(
                    "local_id", flat=True
                )
            )
            used.update(
                outcome["id"] for group in legacy.outcome_lists(entity) for outcome in group
            )
            index = 1
            while f"lo-{index}" in used:
                index += 1
            local_id = f"lo-{index}"
            outcome = {"id": local_id, "text": data["text"]}
            values.append(outcome)
            reference = owner + "#" + local_id
            if data.get("year_groups"):
                graph = document["curriculum"].setdefault(
                    GRAPH_KEY, {"version": 1, "relations": [], "placements": []}
                )
                graph["placements"].append(
                    {
                        "outcome": reference,
                        "yearGroups": data["year_groups"],
                        "depth": data["depth"],
                        "rationale": "",
                    }
                )
        else:
            outcome = next(
                (
                    o
                    for group in legacy.outcome_lists(entity)
                    for o in group
                    if o["id"] == reference.partition("#")[2]
                ),
                None,
            )
            if not outcome:
                raise Http404
            outcome["text"] = data["text"]
        if entity["type"] != "strand" and "kind" in data:
            outcome["kind"] = data["kind"]
        cur, warnings = revisions.save_draft(
            cur, document, base_revision=data["base_revision"], author=request.user
        )
        return Response(
            {
                "revision": cur.draft_revision,
                "data": {"code": code, "reference": reference},
                "warnings": warnings,
            }
        )
