from rest_framework import serializers

class ChatRequestSerializer(serializers.Serializer):
    conversation_id = serializers.UUIDField(required=False, allow_null=True)
    content = serializers.CharField(required=True, trim_whitespace=True)
    stream = serializers.BooleanField(default=True)
    provider = serializers.CharField(required=False, allow_blank=True, allow_null=True, default=None)
    model = serializers.CharField(required=False, allow_blank=True, allow_null=True, default=None)
