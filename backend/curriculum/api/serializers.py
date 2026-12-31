from rest_framework import serializers


class CurriculumSummarySerializer(serializers.Serializer):
    code = serializers.CharField()
    name = serializers.CharField()
    subtitle = serializers.CharField(allow_null=True)
    revision = serializers.IntegerField()
    entity_count = serializers.IntegerField()


class MutationSerializer(serializers.Serializer):
    base_revision = serializers.IntegerField(min_value=0)
    entity = serializers.JSONField(required=False)
    curriculum = serializers.JSONField(required=False)
    vocabularies = serializers.JSONField(required=False)
    graph = serializers.JSONField(required=False)
    field = serializers.CharField(required=False)
    reference = serializers.CharField(required=False)
    key = serializers.CharField(required=False)
    question = serializers.CharField(required=False)
    answer = serializers.JSONField(required=False)
    object_type = serializers.CharField(required=False)


class EntitiesMutationSerializer(serializers.Serializer):
    base_revision = serializers.IntegerField(min_value=0)
    entities = serializers.ListField(
        child=serializers.JSONField(), allow_empty=False, max_length=100
    )


class PresenceSerializer(serializers.Serializer):
    dirty = serializers.BooleanField()


class PresentEditorSerializer(PresenceSerializer):
    name = serializers.CharField()


class PresenceResultSerializer(serializers.Serializer):
    revision = serializers.IntegerField()
    entity_revision = serializers.IntegerField()
    editors = PresentEditorSerializer(many=True)


class CurriculumResultSerializer(serializers.Serializer):
    revision = serializers.IntegerField()
    data = serializers.JSONField()
    warnings = serializers.ListField(child=serializers.CharField(), required=False)


class SearchResultSerializer(serializers.Serializer):
    count = serializers.IntegerField()
    page = serializers.IntegerField()
    page_size = serializers.IntegerField()
    results = serializers.ListField(child=serializers.JSONField())
    revision = serializers.IntegerField()


class TasksParametersSerializer(serializers.Serializer):
    mine = serializers.BooleanField(required=False, help_text="Only show tasks assigned to me.")


class ScopeParametersSerializer(serializers.Serializer):
    editing = serializers.BooleanField(
        required=False, help_text="Legacy alias for preview; requires curriculum editor access."
    )
    scope = serializers.ChoiceField(
        choices=["public", "internal", "preview"],
        required=False,
        help_text=(
            "Public by default. Internal requires active BPS staff; " "preview requires an editor."
        ),
    )


class SearchParametersSerializer(ScopeParametersSerializer):
    q = serializers.CharField(required=False, max_length=200)
    kind = serializers.CharField(required=False)
    pillar = serializers.CharField(required=False)
    year = serializers.IntegerField(required=False, min_value=0, max_value=13)
    page = serializers.IntegerField(required=False, min_value=1)
    include = serializers.ChoiceField(
        choices=["outcomes"],
        required=False,
        help_text="Also return learning outcomes as `<type>/<id>#<outcome>` references.",
    )


class OutcomeMutationSerializer(serializers.Serializer):
    base_revision = serializers.IntegerField(min_value=0)
    owner = serializers.CharField(required=False)
    reference = serializers.CharField(required=False)
    text = serializers.CharField(max_length=20000)
    kind = serializers.ChoiceField(
        choices=["knowledge", "understanding", "skill", "attitude", "habit"], required=False
    )
    year_groups = serializers.ListField(
        child=serializers.IntegerField(min_value=0, max_value=13), required=False
    )
    depth = serializers.ChoiceField(
        choices=["introduce", "deepen", "apply", "transfer"], default="introduce"
    )


class RevisionActionSerializer(serializers.Serializer):
    base_revision = serializers.IntegerField(min_value=0)
    references = serializers.ListField(
        child=serializers.CharField(max_length=120), allow_empty=False
    )
    message = serializers.CharField(required=False, allow_blank=True)


class PublishSerializer(RevisionActionSerializer):
    # The audience of never published items. Without visibilities it also
    # overrides the audience of every selected item.
    visibility = serializers.ChoiceField(choices=["public", "internal"])
    visibilities = serializers.DictField(
        child=serializers.ChoiceField(choices=["public", "internal"]),
        required=False,
        help_text=(
            "New audience by entity reference. When sent, even empty, a published item "
            "that is not listed keeps its own audience."
        ),
    )
    dry_run = serializers.BooleanField(required=False, default=False)


class RestoreRevisionSerializer(serializers.Serializer):
    base_revision = serializers.IntegerField(min_value=0)
    message = serializers.CharField(required=False, allow_blank=True)


class RevisionQuerySerializer(serializers.Serializer):
    reference = serializers.CharField(
        required=False, help_text="Entity reference or curriculum/vocabularies metadata key."
    )


class SharedLessonSerializer(serializers.Serializer):
    reference = serializers.CharField()
    modules = serializers.ListField(child=serializers.CharField())


class PublicationAudienceSerializer(serializers.Serializer):
    reference = serializers.CharField()
    visibility = serializers.CharField()
    previous = serializers.CharField(
        allow_null=True, help_text="Audience until now; null when it was never published."
    )


class PublicationPlanSerializer(serializers.Serializer):
    references = serializers.ListField(child=serializers.CharField())
    dependencies = serializers.ListField(child=serializers.CharField())
    shared_lessons = SharedLessonSerializer(many=True)
    audiences = PublicationAudienceSerializer(many=True, required=False)
    errors = serializers.ListField(child=serializers.CharField())


class PublishResultSerializer(CurriculumResultSerializer):
    data = PublicationPlanSerializer()
