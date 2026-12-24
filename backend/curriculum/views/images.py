from django.http import Http404, HttpResponse
from django.shortcuts import get_object_or_404
from django.urls import reverse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_safe

from curriculum.models import CurriculumDefinition, CurriculumImage
from curriculum.permissions import read_scope
from curriculum.services.images import is_scoped_image


@require_safe
@never_cache
def curriculum_image(request, code, digest):
    scope = read_scope(request.user, request.GET)
    curriculum = get_object_or_404(CurriculumDefinition, code=code)
    path = reverse("curriculum:image", kwargs={"code": code, "digest": digest})
    if not is_scoped_image(curriculum, path, scope):
        raise Http404
    image = get_object_or_404(CurriculumImage, curriculum=curriculum, digest=digest)
    if image.content_type not in {"image/jpeg", "image/png"}:
        raise Http404
    response = HttpResponse(bytes(image.data), content_type=image.content_type)
    response["X-Content-Type-Options"] = "nosniff"
    if scope != "public":
        response["X-Robots-Tag"] = "noindex, nofollow"
    return response
