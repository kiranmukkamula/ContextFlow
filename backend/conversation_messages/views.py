from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.exceptions import NotFound, PermissionDenied
from django.db import transaction
from django.db.models import Max
from conversations.models import Conversation
from .models import Message
from .serializers import MessageSerializer, MessageCreateSerializer

class ConversationMessageListView(generics.ListCreateAPIView):
    """
    GET /api/v1/conversations/{conversation_id}/messages/
    POST /api/v1/conversations/{conversation_id}/messages/
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = MessageSerializer

    def get_conversation(self):
        conv_id = self.kwargs.get('conversation_id')
        try:
            conv = Conversation.objects.get(id=conv_id)
        except Conversation.DoesNotExist:
            raise NotFound("Conversation not found.")

        if conv.user != self.request.user:
            raise PermissionDenied("You do not have permission to access this conversation.")
        return conv

    def get_queryset(self):
        conversation = self.get_conversation()
        return Message.objects.filter(conversation=conversation).order_by('sequence_number')

    def create(self, request, *args, **kwargs):
        conversation = self.get_conversation()
        serializer = MessageCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        content = serializer.validated_data['content']
        role = serializer.validated_data.get('role', Message.ROLE_USER)
        metadata = serializer.validated_data.get('metadata', {})

        with transaction.atomic():
            max_seq = Message.objects.filter(conversation=conversation).aggregate(
                Max('sequence_number')
            )['sequence_number__max'] or 0
            next_seq = max_seq + 1

            # Rough token estimate (~4 chars per token)
            token_count = max(1, len(content) // 4)

            message = Message.objects.create(
                conversation=conversation,
                user=request.user,
                role=role,
                content=content,
                sequence_number=next_seq,
                token_count=token_count,
                metadata=metadata
            )
            # Touch conversation updated_at
            conversation.save(update_fields=['updated_at'])

        return Response(MessageSerializer(message).data, status=status.HTTP_201_CREATED)
