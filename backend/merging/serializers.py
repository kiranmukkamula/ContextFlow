from rest_framework import serializers
from .models import MergeOperation, MergeItem, ContextArtifact, KnowledgeClaim, MergeConflict

class KnowledgeClaimSerializer(serializers.ModelSerializer):
    class Meta:
        model = KnowledgeClaim
        fields = (
            'id',
            'conversation',
            'source_message',
            'entity',
            'attribute',
            'value',
            'claim_type',
            'decision_status',
            'confidence_score',
            'metadata',
            'created_at',
            'updated_at'
        )
        read_only_fields = fields


class MergeConflictSerializer(serializers.ModelSerializer):
    main_claim = KnowledgeClaimSerializer(read_only=True)
    side_claim = KnowledgeClaimSerializer(read_only=True)

    class Meta:
        model = MergeConflict
        fields = (
            'id',
            'merge_operation',
            'main_claim',
            'side_claim',
            'classification',
            'description',
            'confidence',
            'resolution_action',
            'custom_resolution_text',
            'resolved_by',
            'resolved_at',
            'created_at'
        )
        read_only_fields = fields


class MergeItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = MergeItem
        fields = (
            'id',
            'source_message',
            'selected_role',
            'selected_content_snapshot',
            'action',
            'order',
            'created_at'
        )
        read_only_fields = fields


class ContextArtifactSerializer(serializers.ModelSerializer):
    source_conversation_title = serializers.CharField(
        source='source_conversation.title',
        read_only=True
    )
    target_conversation_title = serializers.CharField(
        source='target_conversation.title',
        read_only=True
    )

    class Meta:
        model = ContextArtifact
        fields = (
            'id',
            'target_conversation',
            'target_conversation_title',
            'source_conversation',
            'source_conversation_title',
            'merge_operation',
            'artifact_type',
            'content',
            'source_message_references',
            'version',
            'status',
            'metadata',
            'created_at'
        )
        read_only_fields = fields


class MergeOperationSerializer(serializers.ModelSerializer):
    items = MergeItemSerializer(many=True, read_only=True)
    conflicts = MergeConflictSerializer(many=True, read_only=True)
    artifact = ContextArtifactSerializer(read_only=True)
    source_conversation_title = serializers.CharField(
        source='source_conversation.title',
        read_only=True
    )
    target_conversation_title = serializers.CharField(
        source='target_conversation.title',
        read_only=True
    )

    class Meta:
        model = MergeOperation
        fields = (
            'id',
            'source_conversation',
            'source_conversation_title',
            'target_conversation',
            'target_conversation_title',
            'created_by',
            'status',
            'version',
            'title',
            'metadata',
            'created_at',
            'updated_at',
            'items',
            'conflicts',
            'artifact'
        )
        read_only_fields = fields


class MergePreviewRequestSerializer(serializers.Serializer):
    main_conversation_id = serializers.UUIDField(required=True)
    side_conversation_id = serializers.UUIDField(required=True)
    selected_message_ids = serializers.ListField(
        child=serializers.UUIDField(),
        allow_empty=False,
        required=True
    )
    title = serializers.CharField(max_length=255, required=False, allow_blank=True, allow_null=True)


class ConflictResolutionItemSerializer(serializers.Serializer):
    conflict_id = serializers.CharField(required=False, allow_blank=True)
    entity = serializers.CharField(required=False, allow_blank=True)
    attribute = serializers.CharField(required=False, allow_blank=True)
    action = serializers.ChoiceField(
        choices=MergeConflict.RESOLUTION_CHOICES,
        required=True
    )
    custom_resolution_text = serializers.CharField(required=False, allow_blank=True)


class MergeCommitRequestSerializer(serializers.Serializer):
    main_conversation_id = serializers.UUIDField(required=True)
    side_conversation_id = serializers.UUIDField(required=True)
    selected_message_ids = serializers.ListField(
        child=serializers.UUIDField(),
        allow_empty=False,
        required=True
    )
    title = serializers.CharField(max_length=255, required=False, allow_blank=True, allow_null=True)
    custom_content = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    resolutions = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        default=list
    )


class MergeResolveRequestSerializer(serializers.Serializer):
    resolutions = serializers.ListField(
        child=serializers.DictField(),
        allow_empty=False,
        required=True
    )


class MergeAIDecideRequestSerializer(serializers.Serializer):
    entity = serializers.CharField(required=True)
    attribute = serializers.CharField(required=True)
    main_value = serializers.CharField(required=True)
    side_value = serializers.CharField(required=True)
    description = serializers.CharField(required=False, allow_blank=True, default='')


