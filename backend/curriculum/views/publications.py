from django.http import FileResponse, Http404, HttpResponse, JsonResponse
from django.urls import reverse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods, require_safe

from curriculum.models import CurriculumDefinition
from curriculum.permissions import can_edit
from curriculum.services.eq_pdf import CURRICULUM_CODE
from curriculum.services.publications import (
    current_publication,
    publication_storage,
    ready,
    refresh_eq_publication,
)


def current_eq_publication():
    cur = CurriculumDefinition.objects.filter(code=CURRICULUM_CODE).first()
    return current_publication(cur) if cur else None


def publication_state(export):
    if export is None:
        return "queued"
    if export.state == "live":
        return "ready" if ready(export) else "failed"
    return export.state


@require_http_methods(["GET", "HEAD", "POST"])
@never_cache
def eq_publication_status(request):
    editor = can_edit(request.user)
    if request.method == "POST":
        if not editor:
            raise Http404
        refresh_eq_publication()
    export = current_eq_publication()
    state = publication_state(export)
    response = {
        "state": state,
        "download_url": reverse("curriculum:eq-pdf") if state == "ready" else None,
        "revision": (
            export.artifact_manifest.get("source_revision", export.revision) if export else None
        ),
        "can_retry": editor and state in {"queued", "failed"},
    }
    if editor and export and export.error:
        response["error"] = export.error
    return JsonResponse(response)


@require_safe
@never_cache
def eq_publication_pdf(request):
    export = current_eq_publication()
    state = publication_state(export)
    if state == "ready":
        try:
            pdf = publication_storage().open(export.artifact_manifest["storage_name"], "rb")
        except FileNotFoundError:
            state = "failed"
        else:
            response = FileResponse(
                pdf,
                as_attachment=True,
                filename="erzelmi-neveles.pdf",
                content_type="application/pdf",
            )
            response["X-Content-Type-Options"] = "nosniff"
            return response
    if state == "empty":
        return HttpResponse("Jelenleg nincs nyilvánosan elérhető kiadvány.", status=404)
    if state == "queued":
        return HttpResponse("PDF frissítése folyamatban.", status=503)
    return HttpResponse("A kiadvány jelenleg nem érhető el.", status=503)
