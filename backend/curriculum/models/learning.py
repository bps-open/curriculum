"""The learning structure exists independently of teaching implementations."""

import uuid

from django.core.exceptions import ValidationError
from django.db import models

from .content import CurriculumDefinition, CurriculumOutcome, CurriculumReference, PedagogicalStage


class LearningRelation(models.Model):
    class Kind(models.TextChoices):
        REQUIRES = "requires", "Szükséges előfeltétel"
        RECOMMENDED = "recommended", "Ajánlott előzetes tudás"
        USES_CONCEPT = "usesConcept", "Kapcsolódó fogalom"
        PROGRESSES_TO = "progressesTo", "Következő fejlődési lépés"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    curriculum = models.ForeignKey(CurriculumDefinition, on_delete=models.PROTECT)
    source = models.ForeignKey(
        CurriculumReference, on_delete=models.PROTECT, related_name="learning_outgoing"
    )
    target = models.ForeignKey(
        CurriculumReference, on_delete=models.PROTECT, related_name="learning_incoming"
    )
    relation = models.CharField(max_length=24, choices=Kind.choices)
    rationale = models.TextField(blank=True)
    reviewed = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["curriculum", "source", "target", "relation"],
                name="learning_link_identity",
            ),
            models.CheckConstraint(
                condition=~models.Q(source=models.F("target")),
                name="learning_link_not_self",
            ),
        ]

    def clean(self):
        for ref in [self.source, self.target]:
            if ref.curriculum_id != self.curriculum_id or not (
                ref.outcome_id or (ref.entity_id and ref.entity.kind == "concept")
            ):
                raise ValidationError(
                    "Csak ugyanazon kurikulum fogalma vagy tanulási eredménye kapcsolható."
                )
        if self.relation == self.Kind.USES_CONCEPT and not (
            self.source.outcome_id
            and self.target.entity_id
            and self.target.entity.kind == "concept"
        ):
            raise ValidationError("Az eredmény fogalomkapcsolata eredményből fogalomra mutat.")
        if self.relation == self.Kind.PROGRESSES_TO and not (
            self.source.outcome_id and self.target.outcome_id
        ):
            raise ValidationError(
                "A fejlődési kapcsolat két tanulási eredmény között értelmezhető."
            )


class LearningPlacement(models.Model):
    class Depth(models.TextChoices):
        INTRODUCE = "introduce", "Bevezetés"
        DEEPEN = "deepen", "Elmélyítés"
        APPLY = "apply", "Alkalmazás"
        TRANSFER = "transfer", "Új helyzetben használat"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    outcome = models.ForeignKey(
        CurriculumOutcome, on_delete=models.PROTECT, related_name="placements"
    )
    stage = models.ForeignKey(PedagogicalStage, on_delete=models.PROTECT, null=True, blank=True)
    year_groups = models.JSONField(default=list, blank=True)
    depth = models.CharField(max_length=16, choices=Depth.choices, default=Depth.INTRODUCE)
    rationale = models.TextField(blank=True)

    def clean(self):
        if self.stage_id and self.stage.curriculum_id != self.outcome.curriculum_id:
            raise ValidationError("A szakasz másik kurikulumhoz tartozik.")
        if not self.year_groups and not self.stage_id:
            raise ValidationError("Adj meg évfolyamot vagy pedagógiai szakaszt.")
        if not isinstance(self.year_groups, list) or any(
            type(y) is not int or y < 0 or y > 13 for y in self.year_groups
        ):
            raise ValidationError("Az évfolyamok 0–13 közötti egész számok.")
