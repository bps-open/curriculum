"""Curriculum content, editorial workflow and learning graph storage.

The portable BPS 0.7 fields map to normalized rows; presence and extension
metadata preserve missing/empty distinctions. Cross-row semantics are checked
by curriculum.services, in the same transaction as the revision and audit.
"""

import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone


class CurriculumDefinition(models.Model):
    "A kurikulum gyökere és metaadatai. Az élő munkapéldány egyetlen aktuális állapota."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    code = models.CharField(
        max_length=120,
        default="",
        blank=True,
        unique=True,
        help_text="A curriculum.id, pl. BPS-JOLLET; nem változik.",
    )
    name = models.TextField(default="", blank=True)
    subtitle = models.TextField(null=True, blank=True)
    schema_version = models.CharField(
        max_length=32,
        default="",
        blank=True,
        help_text="Az export schemaVersion mezője.",
    )
    content_version = models.CharField(
        max_length=64,
        default="",
        blank=True,
        help_text="curriculum.version; nem automatikus mentési sorszám.",
    )
    language = models.CharField(max_length=64, default="", blank=True)
    default_license = models.TextField(default="", blank=True)
    translation_of_code = models.TextField(
        null=True,
        blank=True,
        help_text="Megőrzi a kódot akkor is, ha a fordítás alapja nincs importálva.",
    )
    authors = models.JSONField(null=True, blank=True, help_text="Rendezett szöveglista.")
    source = models.TextField(null=True, blank=True)
    source_modified_on = models.DateField(
        null=True, blank=True, help_text="dateModified, külön a rendszer időbélyegétől."
    )
    vision = models.TextField(null=True, blank=True)
    body = models.TextField(null=True, blank=True)
    legacy_stage_goals = models.JSONField(
        null=True, blank=True, help_text="stageGoals teljes objektumlistája."
    )
    vocabulary_labels = models.JSONField(
        null=True,
        blank=True,
        help_text="vocabularies.rulerSkills; készség → nyelv → név.",
    )
    tag_registry = models.JSONField(
        null=True,
        blank=True,
        help_text="vocabularies.tags; null = szabad címkék, {} = üres kötött jegyzék.",
    )
    vocabulary_present_fields = models.JSONField(
        default=list, blank=True, help_text="A szótárban jelen levő mezők."
    )
    vocabulary_extensions = models.JSONField(
        default=dict, blank=True, help_text="vocabularies x- mezői."
    )
    revision = models.BigIntegerField(
        default=0, help_text="Optimista ütközésvédelem, kezdőérték 0."
    )
    draft_revision = models.BigIntegerField(default=0)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(default=timezone.now)
    extensions = models.JSONField(
        default=dict,
        blank=True,
        help_text="Csak az adott objektum x- előtagú mezői, alapérték {}.",
    )
    present_fields = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "A jelen levő opcionális forrásmezők nevei; hiányzó és üres" " érték megkülönböztetése."
        ),
    )

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class CurriculumSubject(models.Model):
    "Opcionális kapcsolat a meglévő hivatalos tantárgyakkal; több-több kapcsolat."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    subject = models.ForeignKey("curriculum.Subject", on_delete=models.PROTECT, related_name="+")

    class Meta:
        unique_together = [("curriculum", "subject")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class CurriculumImage(models.Model):
    """Image bytes served through the curriculum's visibility projection."""

    curriculum = models.ForeignKey(CurriculumDefinition, on_delete=models.CASCADE)
    digest = models.CharField(max_length=64)
    content_type = models.CharField(max_length=20)
    data = models.BinaryField()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["curriculum", "digest"], name="curriculum_image_unique_digest"
            )
        ]


class CurriculumEntity(models.Model):
    (
        "A nyolc típus közös mezői. Pontosan egy megfelelő típusú r"
        "észlettábla tartozik hozzá. Minden entity FK erre a megmar"
        "adó identitásra mutat."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    kind = models.CharField(
        max_length=16,
        default="",
        blank=True,
        help_text="strand / programme / unit / lesson / activity / concept / tool / thread.",
    )
    slug = models.CharField(
        max_length=80,
        default="",
        blank=True,
        help_text="Forrás id, típuson és kurikulumon belül egyedi, soha nem újrahasznált.",
    )
    name = models.TextField(default="", blank=True)
    status = models.CharField(
        max_length=16,
        null=True,
        blank=True,
        help_text="planned / draft / developed / tested / archived; null = forrásban hiányzott.",
    )
    participants = models.CharField(
        max_length=16,
        null=True,
        blank=True,
        help_text="learners / educators / mixed / school.",
    )
    visibility = models.CharField(
        max_length=16,
        null=True,
        blank=True,
        help_text="public / internal; null esetén a séma szerinti alapértelmezés.",
    )
    alt_labels = models.JSONField(null=True, blank=True, help_text="Nyelvkód → megnevezés.")
    tags = models.JSONField(
        null=True,
        blank=True,
        help_text="Rendezett szöveglista; kötött szótár esetén ellenőrzendő.",
    )
    contributors = models.JSONField(
        null=True,
        blank=True,
        help_text="Forrás szerinti szöveglista, nem bejelentkezett felhasználók.",
    )
    rights = models.JSONField(
        null=True, blank=True, help_text="Rights objektum, x- mezőkkel együtt."
    )
    replaces = models.ForeignKey(
        "curriculum.CurriculumEntity",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
        help_text="Azonos típusú korábbi elem.",
    )
    version_note = models.TextField(null=True, blank=True)
    source_modified_on = models.DateField(null=True, blank=True)
    source = models.TextField(null=True, blank=True)
    body = models.TextField(null=True, blank=True, help_text="CommonMark és meglévő wikilinkek.")
    revision = models.BigIntegerField(
        default=0, help_text="Az elem utolsó módosításának kurikulum-revíziója."
    )
    live = models.BooleanField(default=True)
    draft_revision = models.BigIntegerField(default=0)
    latest_revision = models.ForeignKey(
        "curriculum.EntityRevision",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
    )
    live_revision = models.ForeignKey(
        "curriculum.EntityRevision",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
    )
    has_unpublished_changes = models.BooleanField(default=False)
    first_published_at = models.DateTimeField(null=True, blank=True)
    last_published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(default=timezone.now)
    retired_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Technikai visszavonás, az ID fenntartásával; nem a pedagógiai archived státusz.",
    )
    extensions = models.JSONField(
        default=dict,
        blank=True,
        help_text="Csak az adott objektum x- előtagú mezői, alapérték {}.",
    )
    present_fields = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "A jelen levő opcionális forrásmezők nevei; hiányzó és üres" " érték megkülönböztetése."
        ),
    )

    position = models.IntegerField(default=0, help_text="Az import- és exportlista sorrendje.")

    class Meta:
        unique_together = [("curriculum", "kind", "slug")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class Strand(models.Model):
    "Pillér, fejlesztési terület vagy téma, stabil strand azonosítóval."

    entity = models.OneToOneField(
        "curriculum.CurriculumEntity",
        on_delete=models.CASCADE,
        primary_key=True,
        db_column="id",
        related_name="+",
        help_text="OneToOne, közös elsődleges kulcs.",
    )
    code = models.TextField(null=True, blank=True)
    summary = models.TextField(null=True, blank=True)
    pedagogy = models.TextField(null=True, blank=True)
    evidence_of_learning = models.TextField(null=True, blank=True)

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class Programme(models.Model):
    "Tanulási ív. A yearGroups minden értéke megmarad."

    entity = models.OneToOneField(
        "curriculum.CurriculumEntity",
        on_delete=models.CASCADE,
        primary_key=True,
        db_column="id",
        related_name="+",
        help_text="OneToOne, közös elsődleges kulcs.",
    )
    year_groups = models.JSONField(
        default=list,
        blank=True,
        help_text="Nem üres, egyedi évfolyamlista, minden elem 0–13.",
    )
    subtitle = models.TextField(null=True, blank=True)
    summary = models.TextField(null=True, blank=True)
    big_question = models.TextField(null=True, blank=True)

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class Unit(models.Model):
    "Újrahasznosítható tantervi modul. Nem a people.Module tanulócsoportja."

    entity = models.OneToOneField(
        "curriculum.CurriculumEntity",
        on_delete=models.CASCADE,
        primary_key=True,
        db_column="id",
        related_name="+",
        help_text="OneToOne, közös elsődleges kulcs.",
    )
    programme = models.ForeignKey(
        "curriculum.Programme",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
        help_text=(
            "A forrás opcionális programme hivatkozása; nem helyettesít" "i a rendezett ívlistákat."
        ),
    )
    year_group = models.SmallIntegerField(null=True, blank=True, help_text="0–13.")
    term = models.SmallIntegerField(null=True, blank=True, help_text="1–3.")
    semester = models.SmallIntegerField(null=True, blank=True, help_text="1–2.")
    unit_number = models.IntegerField(
        null=True,
        blank=True,
        help_text="Pozitív; term, semester és unit_number közül legfeljebb egy.",
    )
    ruler_skills = models.JSONField(null=True, blank=True, help_text="Egyedi RULER-kódok.")
    summary = models.TextField(null=True, blank=True)
    why_this_why_now = models.TextField(null=True, blank=True)
    big_question = models.TextField(null=True, blank=True)
    duration = models.JSONField(
        null=True,
        blank=True,
        help_text="weeks, sessionsPerWeek, minutesPerSession, text.",
    )
    assessment_tasks = models.JSONField(null=True, blank=True, help_text="Rendezett szöveglista.")
    vocabulary = models.JSONField(null=True, blank=True, help_text="Rendezett szöveglista.")
    cross_curricular = models.JSONField(
        null=True, blank=True, help_text="subject és description objektumok."
    )
    alternative_to = models.ForeignKey(
        "curriculum.Unit",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
    )
    variant_label = models.TextField(null=True, blank=True)

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class Lesson(models.Model):
    "Több modulban felhasználható foglalkozás."

    entity = models.OneToOneField(
        "curriculum.CurriculumEntity",
        on_delete=models.CASCADE,
        primary_key=True,
        db_column="id",
        related_name="+",
        help_text="OneToOne, közös elsődleges kulcs.",
    )
    session_label = models.TextField(null=True, blank=True)
    brief = models.TextField(null=True, blank=True)
    focus = models.TextField(null=True, blank=True)
    learning_situation = models.TextField(null=True, blank=True)
    ruler_skills = models.JSONField(null=True, blank=True)
    duration_minutes = models.JSONField(
        null=True,
        blank=True,
        help_text="Pozitív egész vagy {min,max}; a két alakot megőrizzük.",
    )
    optional = models.BooleanField(null=True, blank=True)
    alternative_to = models.ForeignKey(
        "curriculum.Lesson",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
    )
    materials = models.JSONField(null=True, blank=True)
    key_questions = models.JSONField(null=True, blank=True)
    homework = models.TextField(null=True, blank=True)
    pupil_outcome = models.TextField(null=True, blank=True)
    key_learning_points = models.JSONField(null=True, blank=True)
    keywords = models.JSONField(null=True, blank=True)
    misconceptions = models.JSONField(
        null=True,
        blank=True,
        help_text="statement és correction objektumok rendezett listája.",
    )

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class Activity(models.Model):
    "Újrahasznosítható gyakorlat. A lépések sorrendje a JSON-listában van."

    entity = models.OneToOneField(
        "curriculum.CurriculumEntity",
        on_delete=models.CASCADE,
        primary_key=True,
        db_column="id",
        related_name="+",
        help_text="OneToOne, közös elsődleges kulcs.",
    )
    summary = models.TextField(null=True, blank=True)
    year_groups = models.JSONField(null=True, blank=True)
    age_range = models.JSONField(
        null=True, blank=True, help_text="min, max, text; nem azonos az évfolyammal."
    )
    ruler_skills = models.JSONField(null=True, blank=True)
    duration_minutes = models.JSONField(null=True, blank=True)
    group_size = models.TextField(null=True, blank=True)
    materials = models.JSONField(null=True, blank=True)
    steps = models.JSONField(null=True, blank=True)
    facilitation_tips = models.JSONField(null=True, blank=True)
    debrief_questions = models.JSONField(null=True, blank=True)

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class Concept(models.Model):
    "Fogalom; a broader hierarchia körmentes. A narrower származtatott."

    entity = models.OneToOneField(
        "curriculum.CurriculumEntity",
        on_delete=models.CASCADE,
        primary_key=True,
        db_column="id",
        related_name="+",
        help_text="OneToOne, közös elsődleges kulcs.",
    )
    summary = models.TextField(null=True, blank=True)
    introduced_in_year = models.SmallIntegerField(null=True, blank=True, help_text="0–13.")
    aliases = models.JSONField(
        null=True, blank=True, help_text="label, yearGroups, note objektumok."
    )
    broader = models.ForeignKey(
        "curriculum.Concept",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
    )

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class Tool(models.Model):
    "Pedagógiai eszköz. A kérdések és kérdéscsoportok sorrendje megmarad."

    entity = models.OneToOneField(
        "curriculum.CurriculumEntity",
        on_delete=models.CASCADE,
        primary_key=True,
        db_column="id",
        related_name="+",
        help_text="OneToOne, közös elsődleges kulcs.",
    )
    summary = models.TextField(null=True, blank=True)
    ruler_skills = models.JSONField(null=True, blank=True)
    introduced_in_year = models.SmallIntegerField(null=True, blank=True)
    aliases = models.JSONField(null=True, blank=True)
    usage_contexts = models.JSONField(
        null=True,
        blank=True,
        help_text="Szöveg VAGY {context,purpose}; az eredeti alak megmarad.",
    )
    tips = models.JSONField(null=True, blank=True)
    question_groups = models.JSONField(
        null=True,
        blank=True,
        help_text="title, prompt, questions; kérdés szöveg VAGY {text,rulerSkill}.",
    )

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class Thread(models.Model):
    "Évfolyamokon átívelő tanulási szál."

    entity = models.OneToOneField(
        "curriculum.CurriculumEntity",
        on_delete=models.CASCADE,
        primary_key=True,
        db_column="id",
        related_name="+",
        help_text="OneToOne, közös elsődleges kulcs.",
    )
    description = models.TextField(default="", blank=True)
    year_groups = models.JSONField(null=True, blank=True)
    ruler_skills = models.JSONField(null=True, blank=True)
    progression = models.JSONField(
        null=True,
        blank=True,
        help_text="yearGroup, description rendezett objektumlista.",
    )

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class CurriculumStrand(models.Model):
    (
        "A gyökér strands rendezett listája; egy felső pillér nem s"
        "zerepelhet egyúttal StrandChild gyermekeként."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    strand = models.ForeignKey("curriculum.Strand", on_delete=models.PROTECT, related_name="+")
    position = models.IntegerField(default=0)

    class Meta:
        unique_together = [("curriculum", "strand"), ("curriculum", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class CurriculumProgramme(models.Model):
    "A gyökér programmes rendezett listája."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    programme = models.ForeignKey(
        "curriculum.Programme", on_delete=models.PROTECT, related_name="+"
    )
    position = models.IntegerField(default=0)

    class Meta:
        unique_together = [("curriculum", "programme"), ("curriculum", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class StrandChild(models.Model):
    "Rendezett pillérfa. Egy gyermeknek legfeljebb egy szülője; kör és önhivatkozás tiltott."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    parent = models.ForeignKey("curriculum.Strand", on_delete=models.PROTECT, related_name="+")
    child = models.OneToOneField("curriculum.Strand", on_delete=models.PROTECT, related_name="+")
    position = models.IntegerField(default=0)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=~models.Q(parent=models.F("child")),
                name="curriculum_strand_not_self",
            )
        ]
        unique_together = [("parent", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class EntityStrand(models.Model):
    "Entitás fejlesztési területei; külön a pillérhierarchiától. A forrás listasorrendje megőrzött."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    entity = models.ForeignKey(
        "curriculum.CurriculumEntity", on_delete=models.PROTECT, related_name="+"
    )
    strand = models.ForeignKey("curriculum.Strand", on_delete=models.PROTECT, related_name="+")
    position = models.IntegerField(default=0)

    class Meta:
        unique_together = [("entity", "strand"), ("entity", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class ProgrammeUnit(models.Model):
    (
        "Az ív moduljainak rendezett listája. A jelenlegi séma nem "
        "ír elő globális egyetlen ív-tagságot."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    programme = models.ForeignKey(
        "curriculum.Programme", on_delete=models.PROTECT, related_name="+"
    )
    unit = models.ForeignKey("curriculum.Unit", on_delete=models.PROTECT, related_name="+")
    position = models.IntegerField(default=0)

    class Meta:
        unique_together = [("programme", "unit"), ("programme", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class UnitLessonSlot(models.Model):
    (
        "Egy modul egy helye: vagy valódi lesson FK, vagy helyőrző."
        " A belső UUID az átrendezés során is stabil; helyőrzőnek n"
        "em készül nyilvános lesson-id."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    unit = models.ForeignKey("curriculum.Unit", on_delete=models.PROTECT, related_name="+")
    lesson = models.ForeignKey(
        "curriculum.Lesson",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
    )
    is_placeholder = models.BooleanField(default=False)
    session_label = models.TextField(
        null=True,
        blank=True,
        help_text="Csak helyőrzőn, a lesson saját sessionLabel mezőjét nem másolja.",
    )
    note = models.TextField(null=True, blank=True, help_text="Csak helyőrzőn.")
    position = models.IntegerField(default=0)
    extensions = models.JSONField(
        default=dict,
        blank=True,
        help_text="Csak az adott objektum x- előtagú mezői, alapérték {}.",
    )
    present_fields = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "A jelen levő opcionális forrásmezők nevei; hiányzó és üres" " érték megkülönböztetése."
        ),
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(is_placeholder=True, lesson__isnull=True)
                    | models.Q(
                        is_placeholder=False,
                        lesson__isnull=False,
                        session_label__isnull=True,
                        note__isnull=True,
                    )
                ),
                name="curriculum_slot_content_xor",
            )
        ]
        unique_together = [("unit", "position"), ("unit", "lesson")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class UnitSection(models.Model):
    "Modulon belüli tematikus rész, pl. Hajrá-hét."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    unit = models.ForeignKey("curriculum.Unit", on_delete=models.PROTECT, related_name="+")
    title = models.TextField(default="", blank=True)
    description = models.TextField(null=True, blank=True)
    position = models.IntegerField(default=0)
    extensions = models.JSONField(
        default=dict,
        blank=True,
        help_text="Csak az adott objektum x- előtagú mezői, alapérték {}.",
    )
    present_fields = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "A jelen levő opcionális forrásmezők nevei; hiányzó és üres" " érték megkülönböztetése."
        ),
    )

    class Meta:
        unique_together = [("unit", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class SectionLesson(models.Model):
    "A section.lessons sorrendje; mindegyik lesson szerepeljen a tulajdonos modulban."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    section = models.ForeignKey(
        "curriculum.UnitSection", on_delete=models.PROTECT, related_name="+"
    )
    lesson = models.ForeignKey("curriculum.Lesson", on_delete=models.PROTECT, related_name="+")
    position = models.IntegerField(default=0)

    class Meta:
        unique_together = [("section", "lesson"), ("section", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class PedagogicalStage(models.Model):
    "Szakaszszótár. Az évfolyamok és a szakaszok sorrendje megmarad."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    key = models.CharField(
        max_length=80, default="", blank=True, help_text="A stages szótár kulcsa."
    )
    name = models.TextField(default="", blank=True)
    year_groups = models.JSONField(
        default=list, blank=True, help_text="Nem üres, egyedi lista, elemenként 0–13."
    )
    summary = models.TextField(null=True, blank=True)
    aim = models.TextField(null=True, blank=True)
    position = models.IntegerField(default=0)
    extensions = models.JSONField(
        default=dict,
        blank=True,
        help_text="Csak az adott objektum x- előtagú mezői, alapérték {}.",
    )
    present_fields = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "A jelen levő opcionális forrásmezők nevei; hiányzó és üres" " érték megkülönböztetése."
        ),
    )

    class Meta:
        unique_together = [("curriculum", "key"), ("curriculum", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class StrandStageGoals(models.Model):
    "Egy pedagógiai szakasz céljai a tantárgy vagy egy strand szintjén."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    strand = models.ForeignKey(
        "curriculum.Strand",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
    )
    stage = models.ForeignKey(
        "curriculum.PedagogicalStage", on_delete=models.PROTECT, related_name="+"
    )
    summary = models.TextField(null=True, blank=True)
    position = models.IntegerField(default=0)
    extensions = models.JSONField(
        default=dict,
        blank=True,
        help_text="Csak az adott objektum x- előtagú mezői, alapérték {}.",
    )
    present_fields = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "A jelen levő opcionális forrásmezők nevei; hiányzó és üres" " érték megkülönböztetése."
        ),
    )

    class Meta:
        unique_together = [("strand", "stage"), ("strand", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class CompetencyArea(models.Model):
    "A még támogatott curriculum.competencyAreas veszteségmentes tárolása."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    local_id = models.CharField(max_length=80, default="", blank=True, help_text="ca-N.")
    name = models.TextField(default="", blank=True)
    description = models.TextField(null=True, blank=True)
    position = models.IntegerField(
        null=True, blank=True, help_text="Aktív sornál kötelező; visszavontnál null."
    )
    retired_at = models.DateTimeField(
        null=True, blank=True, help_text="Az azonosító visszavonás után is fennmarad."
    )
    extensions = models.JSONField(
        default=dict,
        blank=True,
        help_text="Csak az adott objektum x- előtagú mezői, alapérték {}.",
    )
    present_fields = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "A jelen levő opcionális forrásmezők nevei; hiányzó és üres" " érték megkülönböztetése."
        ),
    )

    class Meta:
        unique_together = [("curriculum", "local_id"), ("curriculum", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class CurriculumOutcome(models.Model):
    (
        "Célok közös táblája, a gazdán belül stabil fragmentazonosítóval. "
        "Gazdája tartalmi elem, kompetenciaterület vagy a tantárgy."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    owner_entity = models.ForeignKey(
        "curriculum.CurriculumEntity",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
        help_text="Strand / Programme / Unit; kompetenciaterületnél null.",
    )
    competency_area = models.ForeignKey(
        "curriculum.CompetencyArea",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
        help_text="Kizárólag curriculum-szintű eredménynél.",
    )
    strand_stage = models.ForeignKey(
        "curriculum.StrandStageGoals",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
        help_text="Szakaszvégi eredménynél; tantárgyi célnál az owner_entity üres.",
    )
    owner_key = models.CharField(
        max_length=128,
        default="",
        blank=True,
        help_text="Származtatott: curriculum vagy type/slug; nem szerkeszthető.",
    )
    collection_key = models.CharField(
        max_length=160,
        default="",
        blank=True,
        help_text=(
            "Származtatott: outcomes / learningOutcomes / stage:<stage "
            "UUID> / competency:<area UUID>."
        ),
    )
    local_id = models.CharField(
        max_length=120,
        default="",
        blank=True,
        help_text="A forrás Outcome.id, nem sorszámozzuk újra.",
    )
    text = models.TextField(default="", blank=True)
    chapter = models.TextField(null=True, blank=True)
    kind = models.CharField(
        max_length=16,
        null=True,
        blank=True,
        help_text="knowledge / understanding / skill / habit / attitude.",
    )
    position = models.IntegerField(
        null=True, blank=True, help_text="Aktív sornál kötelező; visszavontnál null."
    )
    retired_at = models.DateTimeField(
        null=True, blank=True, help_text="Az azonosító nem használható újra."
    )
    extensions = models.JSONField(
        default=dict,
        blank=True,
        help_text="Csak az adott objektum x- előtagú mezői, alapérték {}.",
    )
    present_fields = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "A jelen levő opcionális forrásmezők nevei; hiányzó és üres" " érték megkülönböztetése."
        ),
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(owner_entity__isnull=False, competency_area__isnull=True)
                    | models.Q(owner_entity__isnull=True, competency_area__isnull=False)
                    | (
                        models.Q(
                            owner_entity__isnull=True,
                            competency_area__isnull=True,
                            owner_key="curriculum",
                        )
                        & (
                            models.Q(strand_stage__isnull=False)
                            | models.Q(retired_at__isnull=False)
                        )
                    )
                ),
                name="curriculum_outcome_one_owner",
            )
        ]
        unique_together = [
            ("curriculum", "owner_key", "local_id"),
            ("curriculum", "owner_key", "collection_key", "position"),
        ]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class CurriculumReference(models.Model):
    (
        "Típusos hivatkozások feloldott jegyzéke. Pontosan egy cél:"
        " is_root=true, entity, outcome vagy competency_area. Autom"
        "atikusan karbantartott; közvetlen felhasználói CRUD nincs."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    reference_key = models.CharField(
        max_length=255,
        default="",
        blank=True,
        help_text="curriculum, type/slug vagy type/slug#local-id, mindig az FK-ból képzett érték.",
    )
    is_root = models.BooleanField(default=False)
    entity = models.ForeignKey(
        "curriculum.CurriculumEntity",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
    )
    outcome = models.ForeignKey(
        "curriculum.CurriculumOutcome",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
    )
    competency_area = models.ForeignKey(
        "curriculum.CompetencyArea",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
        help_text="A curriculum#ca-N hivatkozásokhoz.",
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(
                        is_root=True,
                        entity__isnull=True,
                        outcome__isnull=True,
                        competency_area__isnull=True,
                    )
                    | models.Q(
                        is_root=False,
                        entity__isnull=False,
                        outcome__isnull=True,
                        competency_area__isnull=True,
                    )
                    | models.Q(
                        is_root=False,
                        entity__isnull=True,
                        outcome__isnull=False,
                        competency_area__isnull=True,
                    )
                    | models.Q(
                        is_root=False,
                        entity__isnull=True,
                        outcome__isnull=True,
                        competency_area__isnull=False,
                    )
                ),
                name="curriculum_ref_one_target",
            )
        ]
        unique_together = [("curriculum", "reference_key")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class OutcomeSupport(models.Model):
    (
        "Outcome.supports. A forrás Ref entitásra vagy a gyökérre i"
        "s mutathat, ezért nem szűkítjük csak outcome-FK-ra."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    outcome = models.ForeignKey(
        "curriculum.CurriculumOutcome", on_delete=models.PROTECT, related_name="+"
    )
    target = models.ForeignKey(
        "curriculum.CurriculumReference", on_delete=models.PROTECT, related_name="+"
    )
    position = models.IntegerField(default=0)

    class Meta:
        unique_together = [("outcome", "target"), ("outcome", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class PriorKnowledge(models.Model):
    (
        "Unit.priorKnowledge: szöveg és/vagy feloldott hivatkozás; "
        "a teljes objektumot a séma validálja."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    unit = models.ForeignKey("curriculum.Unit", on_delete=models.PROTECT, related_name="+")
    text = models.TextField(null=True, blank=True)
    target = models.ForeignKey(
        "curriculum.CurriculumReference",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
    )
    position = models.IntegerField(default=0)
    extensions = models.JSONField(
        default=dict,
        blank=True,
        help_text="Csak az adott objektum x- előtagú mezői, alapérték {}.",
    )
    present_fields = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "A jelen levő opcionális forrásmezők nevei; hiányzó és üres" " érték megkülönböztetése."
        ),
    )

    class Meta:
        unique_together = [("unit", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class CurriculumCriterion(models.Model):
    (
        "Tantervi értékelési szempont. Az indikátorok és szintek ön"
        "állóan nem hivatkozott, beágyazott értékek."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    entity = models.ForeignKey(
        "curriculum.CurriculumEntity",
        on_delete=models.PROTECT,
        related_name="+",
        help_text="Csak Unit vagy Strand; nem a meglévő értékelési RubricLine.",
    )
    criterion = models.TextField(default="", blank=True)
    code = models.TextField(null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    indicators = models.JSONField(null=True, blank=True, help_text="Rendezett szöveglista.")
    levels = models.JSONField(
        null=True,
        blank=True,
        help_text="{label,description,x-*} rendezett objektumlista.",
    )
    position = models.IntegerField(default=0)
    extensions = models.JSONField(
        default=dict,
        blank=True,
        help_text="Csak az adott objektum x- előtagú mezői, alapérték {}.",
    )
    present_fields = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "A jelen levő opcionális forrásmezők nevei; hiányzó és üres" " érték megkülönböztetése."
        ),
    )

    class Meta:
        unique_together = [("entity", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class CriterionOutcome(models.Model):
    (
        "A rubrikasor ugyanahhoz az entitáshoz tartozó tanulási ere"
        "dményeket mér. A forrásban ismétlődő elem sincs csendben t"
        "örölve."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    criterion = models.ForeignKey(
        "curriculum.CurriculumCriterion", on_delete=models.PROTECT, related_name="+"
    )
    outcome = models.ForeignKey(
        "curriculum.CurriculumOutcome", on_delete=models.PROTECT, related_name="+"
    )
    position = models.IntegerField(default=0)

    class Meta:
        unique_together = [("criterion", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class LessonPhase(models.Model):
    "Foglalkozás időzített szakasza."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    lesson = models.ForeignKey("curriculum.Lesson", on_delete=models.PROTECT, related_name="+")
    name = models.TextField(default="", blank=True)
    duration_minutes = models.JSONField(null=True, blank=True)
    optional = models.BooleanField(null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    activity_choice = models.CharField(max_length=8, null=True, blank=True, help_text="all / one.")
    key_questions = models.JSONField(null=True, blank=True)
    position = models.IntegerField(default=0)
    extensions = models.JSONField(
        default=dict,
        blank=True,
        help_text="Csak az adott objektum x- előtagú mezői, alapérték {}.",
    )
    present_fields = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "A jelen levő opcionális forrásmezők nevei; hiányzó és üres" " érték megkülönböztetése."
        ),
    )

    class Meta:
        unique_together = [("lesson", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class PhaseActivity(models.Model):
    "A phase.activities rendezett kapcsolatai."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    phase = models.ForeignKey("curriculum.LessonPhase", on_delete=models.PROTECT, related_name="+")
    activity = models.ForeignKey("curriculum.Activity", on_delete=models.PROTECT, related_name="+")
    position = models.IntegerField(default=0)

    class Meta:
        unique_together = [("phase", "activity"), ("phase", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class EntityRelation(models.Model):
    (
        "Az azonos alakú, típusozott referencialisták tárolása. Az "
        "engedélyezett forrás–mező–céltípus mátrixot a szolgáltatás"
        " és az export-séma ellenőrzi."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    source = models.ForeignKey(
        "curriculum.CurriculumEntity", on_delete=models.PROTECT, related_name="+"
    )
    relation = models.CharField(
        max_length=20,
        default="",
        blank=True,
        help_text="tools / concepts / threads / activities / buildsTowards / related.",
    )
    target = models.ForeignKey(
        "curriculum.CurriculumEntity", on_delete=models.PROTECT, related_name="+"
    )
    position = models.IntegerField(default=0)

    class Meta:
        unique_together = [
            ("source", "relation", "target"),
            ("source", "relation", "position"),
        ]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class ExternalFramework(models.Model):
    "vocabularies.frameworks jegyzék."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    key = models.CharField(max_length=120, default="", blank=True)
    name = models.TextField(default="", blank=True)
    url = models.TextField(null=True, blank=True)
    note = models.TextField(null=True, blank=True)
    position = models.IntegerField(default=0)
    extensions = models.JSONField(
        default=dict,
        blank=True,
        help_text="Csak az adott objektum x- előtagú mezői, alapérték {}.",
    )
    present_fields = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "A jelen levő opcionális forrásmezők nevei; hiányzó és üres" " érték megkülönböztetése."
        ),
    )

    class Meta:
        unique_together = [("curriculum", "key"), ("curriculum", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class ExternalAlignment(models.Model):
    "Külső megfeleltetés. Nem importált külső célhoz nem kell helyi entity."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    entity = models.ForeignKey(
        "curriculum.CurriculumEntity", on_delete=models.PROTECT, related_name="+"
    )
    framework = models.ForeignKey(
        "curriculum.ExternalFramework", on_delete=models.PROTECT, related_name="+"
    )
    target_code = models.TextField(default="", blank=True)
    target_name = models.TextField(null=True, blank=True)
    target_url = models.TextField(null=True, blank=True)
    relation = models.CharField(
        max_length=32,
        default="",
        blank=True,
        help_text="A jelenlegi CASE és LRMI értékkészlet.",
    )
    note = models.TextField(null=True, blank=True)
    position = models.IntegerField(default=0)
    extensions = models.JSONField(
        default=dict,
        blank=True,
        help_text="Csak az adott objektum x- előtagú mezői, alapérték {}.",
    )
    present_fields = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "A jelen levő opcionális forrásmezők nevei; hiányzó és üres" " érték megkülönböztetése."
        ),
    )

    class Meta:
        unique_together = [("entity", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class CurriculumResource(models.Model):
    (
        "Linkek és csatolmányhivatkozások. A jelenlegi séma URL-t t"
        "árol; fájlfeltöltési rendszer külön későbbi döntés."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    entity = models.ForeignKey(
        "curriculum.CurriculumEntity",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
        help_text="Null = a curriculum gyökér erőforrása.",
    )
    owner_key = models.CharField(
        max_length=128,
        default="",
        blank=True,
        help_text="Származtatott curriculum vagy type/slug.",
    )
    title = models.TextField(default="", blank=True)
    kind = models.CharField(
        max_length=16,
        default="",
        blank=True,
        help_text="attachment / link / literature / media / worksheet.",
    )
    url = models.TextField(null=True, blank=True)
    citation = models.TextField(null=True, blank=True)
    rights = models.JSONField(null=True, blank=True)
    visibility = models.CharField(max_length=16, null=True, blank=True)
    note = models.TextField(null=True, blank=True)
    position = models.IntegerField(default=0)
    extensions = models.JSONField(
        default=dict,
        blank=True,
        help_text="Csak az adott objektum x- előtagú mezői, alapérték {}.",
    )
    present_fields = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "A jelen levő opcionális forrásmezők nevei; hiányzó és üres" " érték megkülönböztetése."
        ),
    )

    class Meta:
        unique_together = [("curriculum", "owner_key", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class EntityProvenance(models.Model):
    (
        "A forrás eredete és kompatibilis átnézési metaadatai. Az u"
        "nreviewedFields a FieldReview pending soraiból készül."
    )

    entity = models.OneToOneField(
        "curriculum.CurriculumEntity",
        on_delete=models.CASCADE,
        primary_key=True,
        db_column="id",
        related_name="+",
    )
    origin = models.CharField(
        max_length=16,
        default="",
        blank=True,
        help_text="human / ai-assisted / ai-generated.",
    )
    reviewed_by_text = models.TextField(
        null=True,
        blank=True,
        help_text="Az importált reviewedBy szó szerinti értéke; nem azonos a bejelentkezéssel.",
    )
    reviewed_on = models.DateField(null=True, blank=True)
    note = models.TextField(null=True, blank=True)
    extensions = models.JSONField(
        default=dict,
        blank=True,
        help_text="Csak az adott objektum x- előtagú mezői, alapérték {}.",
    )
    present_fields = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "A jelen levő opcionális forrásmezők nevei; hiányzó és üres" " érték megkülönböztetése."
        ),
    )

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class FieldReview(models.Model):
    (
        "Mezőszintű átnézés; a történet a ContentChange naplóban. A"
        "I-újragenerálás pendingre állítja; emberi szerkesztés külö"
        "n átnézés nélkül nem igazolás."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    entity = models.ForeignKey(
        "curriculum.EntityProvenance", on_delete=models.PROTECT, related_name="+"
    )
    field_name = models.CharField(
        max_length=80,
        default="",
        blank=True,
        help_text="A jelenlegi séma szerinti felső szintű mezőnév.",
    )
    status = models.CharField(
        max_length=16, default="", blank=True, help_text="pending / reviewed."
    )
    position = models.IntegerField(
        default=0, help_text="Az importált unreviewedFields listájának sorrendje."
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name="+",
        null=True,
        blank=True,
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    reviewed_value_hash = models.CharField(
        max_length=64,
        null=True,
        blank=True,
        help_text="Az ellenőrzött mező tartalmának SHA256 értéke.",
    )
    reviewed_revision = models.BigIntegerField(null=True, blank=True)

    class Meta:
        unique_together = [("entity", "field_name"), ("entity", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class AreaResponsibility(models.Model):
    "Munkamegosztás, nem jogosultság. Az alpillérre adott felelős megelőzi az őspilléren adottat."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    strand = models.ForeignKey("curriculum.Strand", on_delete=models.PROTECT, related_name="+")
    year_groups = models.JSONField(
        null=True,
        blank=True,
        help_text="Null = minden év és az évfolyam nélküli elemek; nem csak a Közös csoport.",
    )
    scope_key = models.CharField(
        max_length=80,
        default="",
        blank=True,
        help_text="Származtatott * vagy rendezett évfolyamlista.",
    )
    note = models.TextField(null=True, blank=True)
    position = models.IntegerField(default=0)
    extensions = models.JSONField(
        default=dict,
        blank=True,
        help_text="Csak az adott objektum x- előtagú mezői, alapérték {}.",
    )
    present_fields = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "A jelen levő opcionális forrásmezők nevei; hiányzó és üres" " érték megkülönböztetése."
        ),
    )

    class Meta:
        unique_together = [
            ("curriculum", "strand", "scope_key"),
            ("curriculum", "position"),
        ]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class ResponsibilityPerson(models.Model):
    (
        "Az importálatlan vagy távozott szerző neve is megmarad. Az"
        " API külön ad user_id-t; a 0.7 export people listája a kom"
        "patibilis nevet használja."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    responsibility = models.ForeignKey(
        "curriculum.AreaResponsibility", on_delete=models.PROTECT, related_name="+"
    )
    legacy_username = models.CharField(
        max_length=255,
        default="",
        blank=True,
        help_text="Importált GitLab-név vagy az új belső export stabil szerkesztőazonosítója.",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name="+",
        null=True,
        blank=True,
        help_text="Csak ellenőrzött felhasználói megfeleltetés után.",
    )
    position = models.IntegerField(default=0)

    class Meta:
        unique_together = [
            ("responsibility", "legacy_username"),
            ("responsibility", "position"),
        ]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class EditorialRuleConfig(models.Model):
    "A jelenlegi feladattípusok kurikulumonkénti beállítása; nincs futtatható kód az adatbázisban."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    code = models.CharField(
        max_length=80,
        default="",
        blank=True,
        help_text="Stabil szabálynév; az A1/C1 jelölés csak megjelenítési címke.",
    )
    label = models.TextField(default="", blank=True)
    enabled = models.BooleanField(default=False)
    mode = models.CharField(
        max_length=16,
        default="",
        blank=True,
        help_text="automatic / review / decision.",
    )
    parameters = models.JSONField(
        default=dict,
        blank=True,
        help_text=(
            "Sémaellenőrzött paraméterek, pl. érintett szakaszok vagy a"
            "z importált párosítások azonosítói."
        ),
    )
    rule_version = models.IntegerField(default=0)

    class Meta:
        unique_together = [("curriculum", "code")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class EditorialDecision(models.Model):
    (
        "Pedagógiai/szerkesztői döntések. Minden válasz önállóan me"
        "nthető és naplózott. A régi döntésnapló összes bejegyzése "
        "migrálható, az aktuális válasz mellett történettel."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    key = models.CharField(
        max_length=120,
        default="",
        blank=True,
        help_text="Importnál a7 / c4; később beszédes, stabil kód.",
    )
    entity = models.ForeignKey(
        "curriculum.CurriculumEntity",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
    )
    question = models.TextField(default="", blank=True)
    answer = models.JSONField(null=True, blank=True, help_text="Null = nincs döntés.")
    answered_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name="+",
        null=True,
        blank=True,
    )
    legacy_editor = models.TextField(null=True, blank=True)
    answered_at = models.DateTimeField(null=True, blank=True)
    revision = models.BigIntegerField(default=0)
    applied_revision = models.BigIntegerField(
        null=True,
        blank=True,
        help_text=(
            "A döntést végrehajtó tartalmi változás; a döntés önmagában" " nem változtat modult."
        ),
    )

    class Meta:
        unique_together = [("curriculum", "key")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class EditorialTask(models.Model):
    (
        "Újraszámolható teendőnyilvántartás. A forrásadat/review/dö"
        "ntés az igazság; nincs szabad készre pipálás. Megszűnt fel"
        "tételnél lezár, visszatérő hiánynál újranyit."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    rule = models.ForeignKey(
        "curriculum.EditorialRuleConfig", on_delete=models.PROTECT, related_name="+"
    )
    entity = models.ForeignKey(
        "curriculum.CurriculumEntity",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
    )
    outcome = models.ForeignKey(
        "curriculum.CurriculumOutcome",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
    )
    slot = models.ForeignKey(
        "curriculum.UnitLessonSlot",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
    )
    stage = models.ForeignKey(
        "curriculum.PedagogicalStage",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
    )
    decision = models.ForeignKey(
        "curriculum.EditorialDecision",
        on_delete=models.PROTECT,
        related_name="+",
        null=True,
        blank=True,
    )
    target_key = models.CharField(
        max_length=255,
        default="",
        blank=True,
        help_text="Stabil UUID-alapú összetett cél, nem tömbindex.",
    )
    status = models.CharField(
        max_length=16,
        default="",
        blank=True,
        help_text="open / resolved; automatikusan származtatott.",
    )
    details = models.JSONField(
        default=dict,
        blank=True,
        help_text="Mi hiányzik, milyen mezőre ugrik, milyen teljesülési feltételt számoltunk.",
    )
    input_hash = models.CharField(max_length=64, default="", blank=True)
    first_seen_at = models.DateTimeField(default=timezone.now)
    last_evaluated_revision = models.BigIntegerField(default=0)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = [("curriculum", "rule", "target_key")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class ContentChangeSet(models.Model):
    "Egy atomi mentési művelet: tartalom, kapcsolat, döntés és átnézés is idetartozik."

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    revision = models.BigIntegerField(default=0)
    base_revision = models.BigIntegerField(default=0)
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name="+",
        null=True,
        blank=True,
    )
    legacy_author = models.TextField(null=True, blank=True)
    origin = models.CharField(
        max_length=16,
        default="",
        blank=True,
        help_text="editor / import / restore / system.",
    )
    message = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        unique_together = [("curriculum", "revision")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class EntityRevision(models.Model):
    """Immutable snapshot of an entity, root metadata or vocabularies."""

    curriculum = models.ForeignKey(CurriculumDefinition, on_delete=models.PROTECT)
    object_type = models.CharField(max_length=120)
    schema_version = models.CharField(max_length=32)
    content = models.JSONField(null=True)
    author = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    legacy_author = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(default=timezone.now)
    action = models.CharField(max_length=16)
    message = models.TextField(blank=True, default="")
    base_revision = models.ForeignKey("self", null=True, on_delete=models.PROTECT, related_name="+")
    source_revision = models.ForeignKey(
        "self", null=True, on_delete=models.PROTECT, related_name="+"
    )
    published_revision = models.BigIntegerField(null=True)
    pending = models.BooleanField(default=False)

    class Meta:
        indexes = [models.Index(fields=["curriculum", "object_type", "-id"])]


class ContentChange(models.Model):
    (
        "Megváltoztathatatlan belső napló; visszaállítás új mentést"
        " készít. Távozott felhasználónál a szerzőszöveg megmarad."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    change_set = models.ForeignKey(
        "curriculum.ContentChangeSet", on_delete=models.PROTECT, related_name="+"
    )
    object_type = models.CharField(max_length=80, default="", blank=True)
    object_id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        help_text="Történeti azonosító, szándékosan nem törölhető élő FK.",
    )
    operation = models.CharField(
        max_length=16,
        default="",
        blank=True,
        help_text="create / update / retire / restore.",
    )
    before_value = models.JSONField(null=True, blank=True)
    after_value = models.JSONField(null=True, blank=True)
    position = models.IntegerField(default=0)

    class Meta:
        unique_together = [("change_set", "position")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class CurriculumImport(models.Model):
    (
        "Az egyszeri költözés és későbbi explicit importok bizonyít"
        "éka. Ismételt futás ugyanazzal a forrás-hashsel nem dupláz"
        " adatot."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    source_repository = models.TextField(default="", blank=True)
    source_commit = models.CharField(max_length=64, default="", blank=True)
    source_path = models.TextField(default="", blank=True)
    schema_version = models.CharField(max_length=32, default="", blank=True)
    source_hash = models.CharField(max_length=64, default="", blank=True)
    original_export = models.JSONField(
        default=dict,
        blank=True,
        help_text="Teljes belső export az importálás előtti állapotból.",
    )
    file_manifest = models.JSONField(
        default=dict, blank=True, help_text="Fájlút, típus, slug és ellenőrzőösszeg."
    )
    validation_report = models.JSONField(default=dict, blank=True)
    applied_revision = models.BigIntegerField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name="+",
        null=True,
        blank=True,
    )
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        unique_together = [("curriculum", "source_hash")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class PublicExport(models.Model):
    (
        "Automatikus publikálás nyomkövetése. Az API mentés után fr"
        "iss; a GitLab Pages csak az építés után. Régi build nem ír"
        "hat felül újabb live revíziót."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    publication = models.CharField(max_length=80, blank=True, default="", db_default="")
    revision = models.BigIntegerField(default=0)
    schema_version = models.CharField(max_length=32, default="", blank=True)
    state = models.CharField(
        max_length=16,
        default="",
        blank=True,
        help_text="queued / built / live / failed / superseded.",
    )
    artifact_manifest = models.JSONField(
        null=True,
        blank=True,
        help_text="Csak nyilvános fájlok URL-je, formátuma és SHA256 értéke.",
    )
    public_payload = models.JSONField(
        null=True,
        blank=True,
        help_text="A sikeresen validált, változatlan nyilvános JSON-pillanatkép.",
    )
    site_build_id = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)
    published_at = models.DateTimeField(null=True, blank=True)
    error = models.TextField(null=True, blank=True)

    class Meta:
        unique_together = [("curriculum", "revision", "publication")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)


class CurriculumEdition(models.Model):
    (
        "Későbbi névvel ellátott, változtathatatlan kiadás. Nem szü"
        "kséges az első mentéshez, és nem vezet be jóváhagyási kapu"
        "t."
    )

    id = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
        primary_key=True,
        help_text="Belső, stabil UUID; a külső azonosítót nem helyettesíti.",
    )
    curriculum = models.ForeignKey(
        "curriculum.CurriculumDefinition", on_delete=models.PROTECT, related_name="+"
    )
    label = models.CharField(max_length=120, default="", blank=True)
    revision = models.BigIntegerField(default=0)
    schema_version = models.CharField(max_length=32, default="", blank=True)
    content_version = models.CharField(max_length=64, default="", blank=True)
    internal_snapshot = models.JSONField(default=dict, blank=True)
    public_snapshot = models.JSONField(default=dict, blank=True)
    sha256 = models.CharField(max_length=64, default="", blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name="+",
        null=True,
        blank=True,
    )
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        unique_together = [("curriculum", "label")]

    def __str__(self):
        return str(getattr(self, "name", None) or getattr(self, "text", None) or self.pk)
