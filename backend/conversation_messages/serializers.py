from rest_framework import serializers
from .models import Message

class MessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Message
        fields = (
            'id',
            'conversation',
            'role',
            'content',
            'sequence_number',
            'token_count',
            'metadata',
            'created_at',
            'updated_at'
        )
        read_only_fields = ('id', 'conversation', 'sequence_number', 'created_at', 'updated_at')

class MessageCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Message
        fields = ('role', 'content', 'metadata')
        extra_kwargs = {
            'role': {'default': Message.ROLE_USER}
        }
