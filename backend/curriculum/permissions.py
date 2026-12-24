"""Server-side policy for the three reading scopes and editor writes."""

from django.conf import settings
from django.contrib.auth import get_user_model
from django.http import Http404

EDITOR_GROUP = "curriculum_editors"
READER_GROUP = getattr(settings, "CURRICULUM_READER_GROUP", "bps_staff")


def can_edit(user):
    return bool(can_read_internal(user) and user.groups.filter(name=EDITOR_GROUP).exists())


def can_read_internal(user):
    # A private response may be revalidated after membership changes. Read
    # current membership rather than the rules predicate's per-user cache.
    return bool(
        user
        and user.is_authenticated
        and user.is_active
        and get_user_model()
        .objects.filter(pk=user.pk, is_active=True, groups__name=READER_GROUP)
        .exists()
    )


def read_scope(user, params):
    scope = params.get("scope")
    if scope is None:
        scope = (
            "preview"
            if params.get("editing", "").lower() in {"1", "true", "t", "on", "yes"}
            else "public"
        )
    if (
        scope == "public"
        or (scope == "internal" and can_read_internal(user))
        or (scope == "preview" and can_edit(user))
    ):
        return scope
    raise Http404
