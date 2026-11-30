from rest_framework import serializers
from conversations.models import Conversation
from conversation_messages.models import Message
from .models import ContextSnapshot

class ContextSnapshotSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContextSnapshot
        fields = (
            'id',
            'parent_conversation',
            'side_conversation',
            'fork_message',
            'snapshot_version',
            'source_message_ids',
            'source_message_count',
            'snapshot_data',
            'metadata',
            'created_at'
        )
        read_only_fields = fields

class BranchCreateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=255, required=False, allow_blank=True)
    fork_message_id = serializers.UUIDField(required=False, allow_null=True)

class BranchDetailSerializer(serializers.ModelSerializer):
    context_snapshot = ContextSnapshotSerializer(read_only=True)
    message_count = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = (
            'id',
            'title',
            'parent',
            'fork_message',
            'is_archived',
            'created_at',
            'updated_at',
            'message_count',
            'context_snapshot'
        )
        read_only_fields = fields

    def get_message_count(self, obj):
        return obj.messages.count()
