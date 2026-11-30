from rest_framework import serializers
from .models import Conversation

class ConversationListSerializer(serializers.ModelSerializer):
    message_count = serializers.IntegerField(read_only=True)
    last_message = serializers.SerializerMethodField()
    branches = serializers.SerializerMethodField()
    branches_count = serializers.SerializerMethodField()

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
            'last_message',
            'branches',
            'branches_count'
        )
        read_only_fields = ('id', 'created_at', 'updated_at', 'message_count', 'last_message', 'branches', 'branches_count')

    def get_last_message(self, obj):
        last = obj.messages.order_by('-sequence_number').first()
        if last:
            return {
                'id': str(last.id),
                'role': last.role,
                'content': last.content[:100],
                'created_at': last.created_at
            }
        return None

    def get_branches(self, obj):
        # Recursively serialize child branches
        def serialize_branches(conv):
            results = []
            for b in conv.branches.filter(is_archived=False).order_by('-created_at'):
                results.append({
                    'id': str(b.id),
                    'title': b.title,
                    'parent_id': str(conv.id),
                    'created_at': b.created_at,
                    'updated_at': b.updated_at,
                    'branches': serialize_branches(b)
                })
            return results
        return serialize_branches(obj)

    def get_branches_count(self, obj):
        return obj.branches.filter(is_archived=False).count()

class ConversationDetailSerializer(serializers.ModelSerializer):
    class Meta:
        model = Conversation
        fields = (
            'id',
            'title',
            'parent',
            'fork_message',
            'is_archived',
            'created_at',
            'updated_at'
        )
        read_only_fields = ('id', 'created_at', 'updated_at')

class ConversationCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Conversation
        fields = ('id', 'title', 'parent', 'fork_message')
        read_only_fields = ('id',)

    def create(self, validated_data):
        user = self.context['request'].user
        validated_data['user'] = user
        return super().create(validated_data)
