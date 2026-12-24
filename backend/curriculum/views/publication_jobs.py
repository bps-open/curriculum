from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.views.decorators.http import require_safe

from curriculum.models import PublicationJob
from curriculum.services.publications import publication_storage


@require_safe
def publication_pdf(request, job_id):
    job = get_object_or_404(
        PublicationJob.objects.only("storage_name"),
        pk=job_id,
        state=PublicationJob.State.SUCCEEDED,
    )
    if not job.storage_name:
        raise Http404
    try:
        pdf = publication_storage().open(job.storage_name, "rb")
    except FileNotFoundError as error:
        raise Http404 from error
    response = FileResponse(
        pdf,
        as_attachment=request.GET.get("download") == "1",
        content_type="application/pdf",
        filename=f"curriculum-{job_id}.pdf",
    )
    response["X-Content-Type-Options"] = "nosniff"
    response["X-Robots-Tag"] = "noindex, nofollow"
    return response
