"""Track the current public EQ PDF and immutable generation attempts."""

import hashlib
import logging
import uuid
from datetime import timedelta
from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import FileSystemStorage
from django.db import transaction
from django.db.models import Max, Q
from django.utils import timezone

from curriculum.formats.publication_texts_v2 import new_texts
from curriculum.models import CurriculumDefinition, PublicationJob, PublicationText, PublicExport
from curriculum.services.eq_pdf import (
    CURRICULUM_CODE,
    EmptyPublication,
    fill_generation_date,
    publication_context,
    render_context,
    render_publication,
)
from curriculum.services.pdf_render import render_pdf
from curriculum.services.publication_templates import DATE_MARKER, render_template
from curriculum.services.publication_texts import EQ_PUBLICATION_KEY, text_record, validate_texts

log = logging.getLogger(__name__)
PUBLICATION = "eq-pdf"
KEY = EQ_PUBLICATION_KEY
State = PublicationJob.State
ACTIVE = (State.QUEUED, State.RUNNING)
QUEUE_TIMEOUT = timedelta(seconds=settings.CELERY_BROKER_TRANSPORT_OPTIONS["visibility_timeout"])
RUN_TIMEOUT = timedelta(seconds=settings.CELERY_TASK_TIME_LIMIT)


def catalog(curriculum):
    if curriculum.code == CURRICULUM_CODE:
        text_record(curriculum)
    return PublicationText.objects.filter(curriculum=curriculum).order_by("pk")


def export_key(publication):
    # The original EQ export keeps its existing storage and public alias.
    return "" if publication == KEY else publication


def export_marker(publication):
    return PUBLICATION if publication == KEY else f"publication:{publication}"


def publication_record(curriculum, publication):
    if curriculum.code == CURRICULUM_CODE and publication == KEY:
        return text_record(curriculum)
    return PublicationText.objects.get(curriculum=curriculum, publication=publication)


@transaction.atomic
def create_publication(cur, title, selection, automatic):
    cur = CurriculumDefinition.objects.select_for_update().get(pk=cur.pk)
    return PublicationText.objects.create(
        curriculum=cur,
        publication=uuid.uuid4().hex,
        title=title,
        texts=new_texts(title, getattr(settings, "CURRICULUM_BRAND_NAME", "Budapest School")),
        selection=selection,
        automatic=automatic,
    )


def jobs_for(curriculum, publication):
    return PublicationJob.objects.filter(curriculum=curriculum, publication=publication)


def publication_storage():
    # TMP_DIR is a persistent host bind mount shared by the web and Celery services.
    return FileSystemStorage(
        location=Path(settings.TMP_DIR) / "curriculum-publications",
        file_permissions_mode=0o600,
        directory_permissions_mode=0o700,
    )


def publications(curriculum, publication=KEY):
    return PublicExport.objects.filter(
        curriculum=curriculum,
        publication=export_key(publication),
        artifact_manifest__publication=export_marker(publication),
    )


def current_publication(curriculum, publication=KEY):
    return publications(curriculum, publication).order_by("-revision").first()


def stored_artifact(export):
    path = export.artifact_manifest.get("storage_name") if export else None
    return bool(path and publication_storage().exists(path))


def ready(export):
    return export is not None and export.state == "live" and stored_artifact(export)


def attempt(export):
    if export and (job_id := export.artifact_manifest.get("job_id")):
        return PublicationJob.objects.filter(pk=job_id).first()
    return None


def enqueue(export_id, content_digest, job_id):
    from curriculum.tasks import generate_eq_publication_task

    try:
        generate_eq_publication_task.delay(str(export_id), content_digest, str(job_id))
    except Exception:
        # The committed queued record is the recovery point if the broker is unavailable.
        log.exception("Could not enqueue EQ publication %s", export_id)
        message = "A PDF-generálás nem került a várólistára. Próbáld újra."
        if PublicationJob.objects.filter(pk=job_id, state=State.QUEUED).update(error=message):
            PublicExport.objects.filter(
                pk=export_id, artifact_manifest__job_id=str(job_id), state="queued"
            ).update(error=message)


def queue_after_commit(export, job):
    transaction.on_commit(lambda: enqueue(export.pk, job.digest, job.pk))


def create_attempt(export, *, requested_by=None, state=State.QUEUED, error=""):
    job = PublicationJob.objects.create(
        curriculum=export.curriculum,
        export=export,
        publication=export.publication or KEY,
        revision=export.revision,
        digest=export.artifact_manifest.get("digest") or "",
        public_snapshot=export.public_payload or {},
        requested_by=requested_by,
        state=state,
        finished_at=timezone.now() if state == State.FAILED else None,
        error=error or "",
    )
    export.artifact_manifest["job_id"] = str(job.pk)
    export.save(update_fields=["artifact_manifest"])
    return job


def expire_jobs(jobs):
    now = timezone.now()
    expired = jobs.filter(
        Q(state=State.QUEUED, created_at__lte=now - QUEUE_TIMEOUT)
        | Q(state=State.RUNNING, started_at__lte=now - RUN_TIMEOUT)
    )
    message = "A PDF-generálás időtúllépés miatt leállt. Próbáld újra."
    for job in expired.values("pk", "export_id"):
        if expired.filter(pk=job["pk"]).update(state=State.FAILED, finished_at=now, error=message):
            PublicExport.objects.filter(
                pk=job["export_id"],
                artifact_manifest__job_id=str(job["pk"]),
                state="queued",
            ).update(state="failed", error=message)


def source_label(cur, texts):
    return f"{cur.code} · {cur.revision}. {texts['published_revision_label']}"


def preview_html(cur, document, texts, selection=None):
    validate_texts(texts)
    return render_publication(
        document,
        source_label=source_label(cur, texts),
        texts=texts,
        selection=selection,
    )


def template_preview(cur, document, record, source, selection=None):
    context = publication_context(
        document,
        source_label=source_label(cur, record.texts),
        texts=record.texts,
        selection=record.selection if selection is None else selection,
        allow_empty=True,
    )
    return render_template(source, context)


def publication_input(cur, document, record):
    manifest = {"publication": export_marker(record.publication), "format": "pdf", "digest": None}
    payload = None
    state, error = "queued", None
    try:
        texts = record.texts
        context = publication_context(
            document,
            source_label=texts["published_revision_label"],
            edition_date=DATE_MARKER if record.template_source else "",
            texts=texts,
            selection=record.selection,
        )
        # Hash the rendered content (including template and links) without edition metadata.
        if record.template_source:
            html = render_template(record.template_source, context)
            manifest["digest"] = hashlib.sha256(html.encode()).hexdigest()
            context["source_label"] = source_label(cur, texts)
            payload = {
                "html": render_template(record.template_source, context),
                "template_source": record.template_source,
                "template_revision": record.revision,
            }
        else:
            manifest["digest"] = hashlib.sha256(render_context(context).encode()).hexdigest()
            context["source_label"] = source_label(cur, texts)
            payload = {"html": render_context(context)}
    except EmptyPublication:
        state = "empty"
    except Exception as exc:
        log.exception("Could not prepare EQ publication for revision %s", cur.revision)
        state, error = "failed", str(exc)[:1000]
    return manifest, payload, state, error


def next_version(job):
    return (
        jobs_for(job.curriculum, job.publication).aggregate(last=Max("version"))["last"] or 0
    ) + 1


def adopt_ready_attempt(export):
    """A worker from the previous release may finish its adopted queued export."""
    job = attempt(export)
    if job is not None and job.state == State.SUCCEEDED:
        if job.version is None:
            job.version = next_version(job)
            job.save(update_fields=["version"])
        return job
    if job is None:
        job = create_attempt(export)
    job.state = State.SUCCEEDED
    job.version = next_version(job)
    job.storage_name = export.artifact_manifest["storage_name"]
    job.finished_at = export.published_at or timezone.now()
    job.error = ""
    job.save(update_fields=["state", "version", "storage_name", "finished_at", "error"])
    return job


def retry_current(export, requested_by, *, recover_queue):
    job = attempt(export)
    if job and job.state == State.RUNNING:
        return
    if job and job.state == State.QUEUED:
        if recover_queue or job.error:
            queue_after_commit(export, job)
        return
    export.state, export.error = "queued", None
    export.save(update_fields=["state", "error"])
    job = create_attempt(export, requested_by=requested_by)
    queue_after_commit(export, job)


def reuse_current(current, manifest, state, *, retry, requested_by, recover_queue):
    if current is None or current.artifact_manifest.get("digest") != manifest["digest"]:
        return False
    if state == "empty":
        return current.state == "empty"
    if state != "queued":
        return False
    if ready(current):
        adopt_ready_attempt(current)
        return True
    if current.state in {"queued", "failed"} and current.public_payload:
        if retry:
            retry_current(current, requested_by, recover_queue=recover_queue)
        return True
    return False


def schedule_publication(
    cur, document, record, *, retry=False, requested_by=None, recover_queue=True
):
    """Called with the curriculum row locked in the live publication transaction."""
    key = record.publication
    expire_jobs(jobs_for(cur, key))
    current = current_publication(cur, key)
    manifest, payload, state, error = publication_input(cur, document, record)

    if reuse_current(
        current,
        manifest,
        state,
        retry=retry,
        requested_by=requested_by,
        recover_queue=recover_queue,
    ):
        return current

    if state == "queued":
        previous = (
            publications(cur, key)
            .filter(
                artifact_manifest__digest=manifest["digest"],
                artifact_manifest__storage_name__isnull=False,
            )
            .order_by("-revision")
            .first()
        )
        if stored_artifact(previous):
            adopt_ready_attempt(previous)
            manifest = previous.artifact_manifest
            payload = previous.public_payload
            state = "live"

    # Cancel the old attempt even if a template change reuses the same export row.
    if current:
        jobs_for(cur, key).filter(state__in=ACTIVE).update(
            state=State.CANCELLED, finished_at=timezone.now()
        )
    export, _ = PublicExport.objects.update_or_create(
        curriculum=cur,
        revision=cur.revision,
        publication=export_key(key),
        defaults={
            "schema_version": document.get("schemaVersion", ""),
            "state": state,
            "artifact_manifest": manifest,
            "public_payload": payload,
            "published_at": timezone.now() if state == "live" else None,
            "error": error,
        },
    )
    if current is not None and current.pk != export.pk:
        PublicExport.objects.filter(pk=current.pk).update(state="superseded")
    if state == "queued":
        job = create_attempt(export, requested_by=requested_by)
        queue_after_commit(export, job)
    elif state == "failed":
        create_attempt(export, requested_by=requested_by, state=State.FAILED, error=error)
    return export


def schedule_eq_publication(cur, document, **kwargs):
    if cur.code == CURRICULUM_CODE:
        return schedule_publication(cur, document, text_record(cur), **kwargs)
    return None


def schedule_publications(cur, document, *, requested_by=None):
    for record in catalog(cur).filter(automatic=True):
        schedule_publication(cur, document, record, requested_by=requested_by)


@transaction.atomic
def refresh_eq_publication():
    """Initialize the publication and recover failed or unqueued generation."""
    from curriculum.services.documents import export_document

    cur = CurriculumDefinition.objects.select_for_update().filter(code=CURRICULUM_CODE).first()
    if cur is None:
        return None
    return schedule_eq_publication(cur, export_document(cur), retry=True)


@transaction.atomic
def request_generation(cur, publication, revision, user):
    from django.core.exceptions import ValidationError

    from curriculum.services.documents import RevisionConflict, export_document

    cur = CurriculumDefinition.objects.select_for_update().get(pk=cur.pk)
    if cur.revision != revision:
        raise RevisionConflict(cur.revision)
    record = publication_record(cur, publication)
    export = schedule_publication(
        cur,
        export_document(cur),
        record,
        retry=True,
        requested_by=user,
        recover_queue=False,
    )
    if export.state == "empty":
        raise ValidationError("Nincs nyilvánosan közzétett tartalom a kiválasztáshoz.")
    return attempt(export)


@transaction.atomic
def update_texts(
    cur,
    publication,
    revision,
    texts,
    user,
    *,
    title=None,
    selection=None,
    automatic=None,
):
    from curriculum.services.documents import RevisionConflict, export_document

    validate_texts(texts)
    cur = CurriculumDefinition.objects.select_for_update().get(pk=cur.pk)
    record = publication_record(cur, publication)
    if record.revision != revision:
        raise RevisionConflict(record.revision)
    if record.template_source and record.texts != texts:
        from django.core.exceptions import ValidationError

        raise ValidationError("A kiadvány saját Jinja-sablont használ. Szerkeszd a sablont.")
    changes = {
        "texts": texts,
        "title": title,
        "selection": selection,
        "automatic": automatic,
    }
    changed = [
        field
        for field, value in changes.items()
        if value is not None and getattr(record, field) != value
    ]
    if changed:
        for field in changed:
            setattr(record, field, changes[field])
        record.revision += 1
        record.save(update_fields=[*changed, "revision"])
        schedule_publication(cur, export_document(cur), record, retry=True, requested_by=user)
    return record


@transaction.atomic
def update_template(
    cur, publication, revision, source, user, *, title=None, selection=None, automatic=None
):
    from curriculum.services.documents import RevisionConflict, export_document

    cur = CurriculumDefinition.objects.select_for_update().get(pk=cur.pk)
    record = publication_record(cur, publication)
    if record.revision != revision:
        raise RevisionConflict(record.revision)
    document = export_document(cur)
    changes = {
        "template_source": source,
        "title": title,
        "selection": selection,
        "automatic": automatic,
    }
    changed = [
        field
        for field, value in changes.items()
        if value is not None and getattr(record, field) != value
    ]
    if changed:
        template_preview(cur, document, record, source, selection)
        for field in changed:
            setattr(record, field, changes[field])
        record.revision += 1
        record.save(update_fields=[*changed, "revision"])
        schedule_publication(cur, document, record, retry=True, requested_by=user)
    return record


def current_job(export_id, content_digest, cur, job_id=None):
    scope = (
        PublicExport.objects.filter(pk=export_id, curriculum=cur)
        .values_list("publication", flat=True)
        .first()
    )
    if scope is None:
        return None, None
    export = current_publication(cur, scope or KEY)
    if (
        export is None
        or export.pk != export_id
        or export.artifact_manifest.get("digest") != content_digest
        or ready(export)
    ):
        return None, None
    job = attempt(export)
    if job is None or (job_id and str(job.pk) != str(job_id)):
        return None, None
    return export, job


def lock_export_curriculum(export_id):
    curriculum_id = (
        PublicExport.objects.filter(pk=export_id).values_list("curriculum_id", flat=True).first()
    )
    return (
        CurriculumDefinition.objects.select_for_update().filter(pk=curriculum_id).first()
        if curriculum_id
        else None
    )


@transaction.atomic
def claim_job(export_id, content_digest, job_id):
    cur = lock_export_curriculum(export_id)
    if cur is None:
        return None
    export, job = current_job(export_id, content_digest, cur, job_id)
    if job is None or job.state != State.QUEUED:
        return None
    job.state, job.started_at, job.error = State.RUNNING, timezone.now(), ""
    job.save(update_fields=["state", "started_at", "error"])
    return job


def generate_eq_publication(export_id, content_digest, job_id=None):
    job = claim_job(export_id, content_digest, job_id)
    if job is None:
        return
    running = PublicationJob.objects.filter(pk=job.pk, state=State.RUNNING)
    html = fill_generation_date(job.public_snapshot["html"], timezone.localdate())
    data = render_pdf(html, running.exists)
    if data is None:
        return

    with transaction.atomic():
        cur = CurriculumDefinition.objects.select_for_update().get(pk=job.curriculum_id)
        export, job = current_job(export_id, content_digest, cur, job.pk)
        if job is None or job.state != State.RUNNING:
            return
        path = publication_storage().save(
            f"{cur.code}/{job.pk}/{content_digest}.pdf", ContentFile(data)
        )
        now = timezone.now()
        job.state, job.finished_at, job.storage_name = State.SUCCEEDED, now, path
        job.version = next_version(job)
        job.save(update_fields=["state", "version", "finished_at", "storage_name"])
        export.artifact_manifest.update(
            storage_name=path,
            sha256=hashlib.sha256(data).hexdigest(),
            source_revision=job.revision,
        )
        export.state = "live"
        export.public_payload = {"html": html}
        export.published_at = now
        export.error = None
        export.save(
            update_fields=[
                "artifact_manifest",
                "state",
                "public_payload",
                "published_at",
                "error",
            ]
        )


@transaction.atomic
def record_failure(export_id, content_digest, error, retrying, job_id=None):
    cur = lock_export_curriculum(export_id)
    if cur is None:
        return None
    export, job = current_job(export_id, content_digest, cur, job_id)
    if job is None or job.state not in ACTIVE:
        return None
    message = str(error)[:1000]
    job.state, job.finished_at, job.error = State.FAILED, timezone.now(), message
    job.save(update_fields=["state", "finished_at", "error"])
    export.state = "queued" if retrying else "failed"
    export.error = message
    export.save(update_fields=["state", "error"])
    if retrying:
        return create_attempt(export, requested_by=job.requested_by)
    return job
