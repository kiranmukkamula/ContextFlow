from rest_framework import serializers
from .models import (
    ConversationSummary,
    ContextManifest,
    ContextManifestItem,
    ContextRestoration,
    ContextCapsule
)

class ConversationSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = ConversationSummary
        fields = (
            'id',
            'conversation',
            'summary_content',
            'source_message_ids',
            'start_sequence_number',
            'end_sequence_number',
            'version',
            'token_count',
            'status',
            'key_decisions',
            'unresolved_questions',
            'alternatives',
            'metadata',
            'created_at',
            'updated_at'
        )
        read_only_fields = fields


class ContextManifestItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContextManifestItem
        fields = (
            'id',
            'source_type',
            'source_id',
            'token_count',
            'selection_reason',
            'context_status',
            'source_message_references',
            'order',
            'created_at'
        )
        read_only_fields = fields


class ContextManifestSerializer(serializers.ModelSerializer):
    items = ContextManifestItemSerializer(many=True, read_only=True)

    class Meta:
        model = ContextManifest
        fields = (
            'id',
            'conversation',
            'request_id',
            'assistant_message',
            'provider',
            'model',
            'input_token_budget',
            'actual_input_tokens',
            'reserved_output_tokens',
            'direct_message_ids',
            'summary_ids',
            'context_artifact_ids',
            'retrieved_message_ids',
            'selection_reasons',
            'request_status',
            'completed_at',
            'created_at',
            'items'
        )
        read_only_fields = fields


class ContextRestorationSerializer(serializers.ModelSerializer):
    message_sequence = serializers.IntegerField(source='message.sequence_number', read_only=True)
    message_role = serializers.CharField(source='message.role', read_only=True)
    message_content_snippet = serializers.SerializerMethodField()

    class Meta:
        model = ContextRestoration
        fields = (
            'id',
            'conversation',
            'message',
            'message_sequence',
            'message_role',
            'message_content_snippet',
            'pinned_by',
            'reason',
            'is_active',
            'created_at',
            'updated_at'
        )
        read_only_fields = ('id', 'conversation', 'pinned_by', 'created_at', 'updated_at')

    def get_message_content_snippet(self, obj):
        if obj.message and obj.message.content:
            return obj.message.content[:120] + ('...' if len(obj.message.content) > 120 else '')
        return ''


class ContextRestoreRequestSerializer(serializers.Serializer):
    message_id = serializers.UUIDField(required=True)
    reason = serializers.CharField(max_length=255, required=False, allow_blank=True)


class ContextCapsuleSerializer(serializers.ModelSerializer):
    conversation_id = serializers.UUIDField(source='conversation.id', read_only=True)

    class Meta:
        model = ContextCapsule
        fields = (
            'id',
            'conversation_id',
            'content',
            'messages_analyzed_count',
            'token_count',
            'version',
            'status',
            'metadata',
            'created_at',
            'updated_at'
        )
        read_only_fields = fields


class ContextCapsuleGenerateRequestSerializer(serializers.Serializer):
    force_regenerate = serializers.BooleanField(required=False, default=False)

