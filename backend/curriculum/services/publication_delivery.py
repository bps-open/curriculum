"""Send an immutable public PDF link and retain each editor's delivery attempt."""

import logging

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from curriculum.models import PublicationDelivery

log = logging.getLogger(__name__)


def send_link(job, recipient, user, title, url):
    delivery = PublicationDelivery.objects.create(job=job, recipient=recipient, requested_by=user)
    try:
        sender = getattr(settings, "CURRICULUM_BRAND_NAME", "A Budapest School")
        sent = send_mail(
            title,
            f"{sender} kiadványa (v{job.version}):\n\n{url}\n",
            settings.DEFAULT_FROM_EMAIL,
            [recipient],
            fail_silently=False,
        )
        if not sent:
            raise RuntimeError("Az e-mail szolgáltatás nem fogadta el a küldést.")
        delivery.state = PublicationDelivery.State.SENT
        delivery.sent_at = timezone.now()
    except Exception:
        log.exception("Publication delivery %s failed", delivery.pk)
        delivery.state = PublicationDelivery.State.FAILED
        delivery.error = "A PDF-link küldése sikertelen. Próbáld újra."
    delivery.save(update_fields=["state", "sent_at", "error"])
    return delivery
