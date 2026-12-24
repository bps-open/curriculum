import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone

from .content import CurriculumDefinition, PublicExport


class PublicationJob(models.Model):
    class State(models.TextChoices):
        QUEUED = "queued", "Várakozik"
        RUNNING = "running", "Fut"
        SUCCEEDED = "succeeded", "Elkészült"
        FAILED = "failed", "Sikertelen"
        CANCELLED = "cancelled", "Megszakítva"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    curriculum = models.ForeignKey(CurriculumDefinition, on_delete=models.PROTECT)
    export = models.ForeignKey(PublicExport, on_delete=models.PROTECT)
    publication = models.CharField(max_length=80)
    revision = models.BigIntegerField()
    version = models.PositiveIntegerField(null=True)
    digest = models.CharField(max_length=64)
    public_snapshot = models.JSONField()
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    state = models.CharField(max_length=16, choices=State.choices, default=State.QUEUED)
    created_at = models.DateTimeField(default=timezone.now)
    started_at = models.DateTimeField(null=True)
    finished_at = models.DateTimeField(null=True)
    error = models.TextField(blank=True, default="")
    storage_name = models.CharField(max_length=1024, blank=True, default="")

    class Meta:
        indexes = [models.Index(fields=["curriculum", "publication", "-created_at"])]


class PublicationText(models.Model):
    """Independent editable publication definition and copy."""

    curriculum = models.ForeignKey(CurriculumDefinition, on_delete=models.PROTECT)
    publication = models.CharField(max_length=80)
    revision = models.PositiveIntegerField(default=0)
    title = models.CharField(max_length=160, default="EQ-modulvázak")
    selection = models.JSONField(default=dict)
    automatic = models.BooleanField(default=True)
    texts = models.JSONField()
    template_source = models.TextField(blank=True, default="", db_default="")

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["curriculum", "publication"], name="unique_publication_text"
            )
        ]


class PublicationDelivery(models.Model):
    class State(models.TextChoices):
        PENDING = "pending", "Küldés folyamatban"
        SENT = "sent", "Elküldve"
        FAILED = "failed", "Sikertelen"

    job = models.ForeignKey(PublicationJob, on_delete=models.PROTECT)
    recipient = models.EmailField()
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    state = models.CharField(max_length=16, choices=State.choices, default=State.PENDING)
    created_at = models.DateTimeField(default=timezone.now)
    sent_at = models.DateTimeField(null=True)
    error = models.TextField(blank=True, default="")
