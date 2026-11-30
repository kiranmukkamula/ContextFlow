from rest_framework import generics, status, permissions
from rest_framework.response import Response
from rest_framework.exceptions import NotFound, PermissionDenied
from django.db import transaction
from django.db.models import Max
from conversations.models import Conversation
from conversation_messages.models import Message
from conversation_messages.serializers import MessageSerializer, MessageCreateSerializer
from analytics.services import AnalyticsService
from analytics.models import ProductEvent
from .models import ContextSnapshot
from .serializers import (
    BranchCreateSerializer,
    BranchDetailSerializer,
    ContextSnapshotSerializer
)
from .services import BranchingService

class ConversationBranchesView(generics.ListCreateAPIView):
    """
    GET /api/v1/conversations/{conversation_id}/branches/ - List branches for conversation
    POST /api/v1/conversations/{conversation_id}/branches/ - Create side branch & context snapshot
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = BranchDetailSerializer

    def get_parent_conversation(self):
        conv_id = self.kwargs.get('conversation_id')
        try:
            conv = Conversation.objects.get(id=conv_id)
        except Conversation.DoesNotExist:
            raise NotFound("Parent conversation not found.")

        if conv.user != self.request.user:
            raise PermissionDenied("You do not have permission to access this conversation.")
        return conv

    def get_queryset(self):
        parent = self.get_parent_conversation()
        return Conversation.objects.filter(
            parent=parent,
            user=self.request.user
        ).select_related('context_snapshot').order_by('-created_at')

    def create(self, request, *args, **kwargs):
        parent = self.get_parent_conversation()
        serializer = BranchCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        title = serializer.validated_data.get('title')
        fork_message_id = serializer.validated_data.get('fork_message_id')

        child_conv, snapshot = BranchingService.create_side_conversation(
            parent_conversation=parent,
            user=request.user,
            title=title,
            fork_message_id=fork_message_id
        )

        AnalyticsService.track_event(
            event_name=ProductEvent.EVENT_BRANCH_CREATED,
            user=request.user,
            properties={
                'message_count': snapshot.source_message_count if snapshot else 0,
                'status': 'created'
            }
        )

        return Response(
            BranchDetailSerializer(child_conv).data,
            status=status.HTTP_201_CREATED
        )

class BranchDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET /api/v1/branches/{id}/ - Retrieve side branch details and snapshot
    PATCH /api/v1/branches/{id}/ - Update branch title
    DELETE /api/v1/branches/{id}/ - Delete side branch
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = BranchDetailSerializer
    lookup_field = 'id'

    def get_queryset(self):
        return Conversation.objects.filter(
            user=self.request.user,
            parent__isnull=False
        ).select_related('context_snapshot')

class BranchMessagesView(generics.ListCreateAPIView):
    """
    GET /api/v1/branches/{id}/messages/ - List side conversation messages
    POST /api/v1/branches/{id}/messages/ - Append message to side conversation
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = MessageSerializer

    def get_branch(self):
        branch_id = self.kwargs.get('id')
        try:
            branch = Conversation.objects.select_related('context_snapshot').get(id=branch_id)
        except Conversation.DoesNotExist:
            raise NotFound("Branch conversation not found.")

        if branch.user != self.request.user:
            raise PermissionDenied("You do not have permission to access this branch.")
        return branch

    def get_queryset(self):
        branch = self.get_branch()
        return Message.objects.filter(conversation=branch).order_by('sequence_number')

    def list(self, request, *args, **kwargs):
        branch = self.get_branch()
        queryset = self.get_queryset()
        serializer = self.get_serializer(queryset, many=True)

        include_snapshot = request.query_params.get('include_snapshot', 'false').lower() == 'true'
        response_data = {
            'branch_id': str(branch.id),
            'parent_id': str(branch.parent_id) if branch.parent_id else None,
            'messages': serializer.data,
        }

        if include_snapshot and hasattr(branch, 'context_snapshot'):
            response_data['snapshot'] = ContextSnapshotSerializer(branch.context_snapshot).data

        return Response(response_data)

    def create(self, request, *args, **kwargs):
        branch = self.get_branch()
        serializer = MessageCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        content = serializer.validated_data['content']
        role = serializer.validated_data.get('role', Message.ROLE_USER)
        metadata = serializer.validated_data.get('metadata', {})

        with transaction.atomic():
            max_seq = Message.objects.filter(conversation=branch).aggregate(
                Max('sequence_number')
            )['sequence_number__max'] or 0
            next_seq = max_seq + 1
            token_count = max(1, len(content) // 4)

            message = Message.objects.create(
                conversation=branch,
                user=request.user,
                role=role,
                content=content,
                sequence_number=next_seq,
                token_count=token_count,
                metadata=metadata
            )
            branch.save(update_fields=['updated_at'])

        return Response(MessageSerializer(message).data, status=status.HTTP_201_CREATED)
