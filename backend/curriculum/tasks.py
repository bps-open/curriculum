from uuid import UUID

from celery import shared_task


@shared_task(
    bind=True,
    max_retries=3,
    default_retry_delay=120,
    acks_late=True,
    reject_on_worker_lost=True,
    soft_time_limit=3300,
)
def generate_eq_publication_task(self, export_id, content_digest, job_id=None):
    from curriculum.models import PublicExport
    from curriculum.services.publications import generate_eq_publication, record_failure

    export_id = UUID(export_id)
    if job_id is None:
        # Older deliveries predate the attempt ID. Bind the original delivery to
        # its adopted attempt so an error cannot mark a newer retry as failed.
        manifest = (
            PublicExport.objects.filter(pk=export_id)
            .values_list("artifact_manifest", flat=True)
            .first()
        )
        job_id = (manifest or {}).get("job_id")
    if job_id is None:
        return
    try:
        generate_eq_publication(export_id, content_digest, job_id)
    except Exception as error:
        retrying = self.request.retries < self.max_retries
        job = record_failure(export_id, content_digest, error, retrying, job_id)
        if job is not None and retrying:
            raise self.retry(args=[str(export_id), content_digest, str(job.pk)], exc=error)
        if job is not None:
            raise
