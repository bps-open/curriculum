from django.db import models


class Subject(models.Model):
    """Optional local subject catalogue referenced by CurriculumSubject."""

    name = models.CharField(max_length=255, unique=True)
    slug = models.SlugField(max_length=255, unique=True)

    def __str__(self):
        return self.name
