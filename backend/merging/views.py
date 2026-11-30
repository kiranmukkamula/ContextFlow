from rest_framework import views, generics, permissions, status
from rest_framework.response import Response
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from conversations.models import Conversation
from analytics.services import AnalyticsService
from analytics.models import ProductEvent
from .models import MergeOperation, ContextArtifact, KnowledgeClaim, MergeConflict
from .serializers import (
    MergePreviewRequestSerializer,
    MergeCommitRequestSerializer,
    MergeResolveRequestSerializer,
    MergeAIDecideRequestSerializer,
    MergeOperationSerializer,
    ContextArtifactSerializer,
    KnowledgeClaimSerializer,
    MergeConflictSerializer
)
from .services import MergeService, ConflictResolutionService

class MergePreviewView(views.APIView):
    """
    POST /api/v1/merges/preview/
    Generates a structured merge preview and conflict analysis from selected messages.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, *args, **kwargs):
        serializer = MergePreviewRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        preview = MergeService.generate_preview(
            user=request.user,
            main_conversation_id=str(serializer.validated_data['main_conversation_id']),
            side_conversation_id=str(serializer.validated_data['side_conversation_id']),
            selected_message_ids=[str(mid) for mid in serializer.validated_data['selected_message_ids']],
            title=serializer.validated_data.get('title')
        )
        AnalyticsService.track_event(
            event_name=ProductEvent.EVENT_MERGE_PREVIEWED,
            user=request.user,
            properties={
                'item_count': len(preview.get('selected_messages', [])),
                'conflict_count': len(preview.get('conflicts', []))
            }
        )
        return Response(preview, status=status.HTTP_200_OK)


class MergeAIDecideView(views.APIView):
    """
    POST /api/v1/merges/ai-decide/
    Analyzes an architectural conflict using AI and returns the recommended decision,
    action, and rationale.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, *args, **kwargs):
        serializer = MergeAIDecideRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        decision = ConflictResolutionService.generate_ai_decision(
            entity=serializer.validated_data['entity'],
            attribute=serializer.validated_data['attribute'],
            main_value=serializer.validated_data['main_value'],
            side_value=serializer.validated_data['side_value'],
            description=serializer.validated_data.get('description', '')
        )
        return Response(decision, status=status.HTTP_200_OK)


class MergeAnalyzeView(views.APIView):
    """
    POST /api/v1/merges/analyze/
    Dedicated endpoint for deep conflict analysis between side and main conversation.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, *args, **kwargs):
        serializer = MergePreviewRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        analysis = MergeService.generate_preview(
            user=request.user,
            main_conversation_id=str(serializer.validated_data['main_conversation_id']),
            side_conversation_id=str(serializer.validated_data['side_conversation_id']),
            selected_message_ids=[str(mid) for mid in serializer.validated_data['selected_message_ids']],
            title=serializer.validated_data.get('title')
        )
        return Response(analysis, status=status.HTTP_200_OK)


class MergeCommitView(views.APIView):
    """
    POST /api/v1/merges/
    Commits an approved selective merge:
    Validates user resolutions if conflicts were detected, creates MergeOperation,
    MergeItems, MergeConflicts, and attaches synthesized ContextArtifact to main conversation.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, *args, **kwargs):
        serializer = MergeCommitRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        merge_op, artifact = MergeService.commit_merge(
            user=request.user,
            main_conversation_id=str(serializer.validated_data['main_conversation_id']),
            side_conversation_id=str(serializer.validated_data['side_conversation_id']),
            selected_message_ids=[str(mid) for mid in serializer.validated_data['selected_message_ids']],
            title=serializer.validated_data.get('title'),
            custom_content=serializer.validated_data.get('custom_content'),
            resolutions=serializer.validated_data.get('resolutions', [])
        )

        AnalyticsService.track_event(
            event_name=ProductEvent.EVENT_MERGE_COMMITTED,
            user=request.user,
            properties={
                'item_count': len(serializer.validated_data['selected_message_ids']),
                'artifact_version': artifact.version if artifact else 1,
                'status': 'committed'
            }
        )

        return Response(MergeOperationSerializer(merge_op).data, status=status.HTTP_201_CREATED)


class MergeResolveView(views.APIView):
    """
    POST /api/v1/merges/{id}/resolve/
    Applies resolution actions to conflicts of an existing MergeOperation.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, *args, **kwargs):
        merge_id = self.kwargs.get('id')
        try:
            merge_op = MergeOperation.objects.select_related('target_conversation').get(id=merge_id)
        except (MergeOperation.DoesNotExist, ValueError):
            raise NotFound("Merge operation not found.")

        if merge_op.target_conversation.user != request.user:
            raise PermissionDenied("You do not have permission to resolve conflicts on this merge.")

        serializer = MergeResolveRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        conflicts = list(merge_op.conflicts.all())
        ConflictResolutionService.apply_resolutions(
            conflicts=conflicts,
            resolutions_payload=serializer.validated_data['resolutions'],
            user=request.user
        )

        AnalyticsService.track_event(
            event_name=ProductEvent.EVENT_CONFLICT_RESOLVED,
            user=request.user,
            properties={
                'conflict_count': len(serializer.validated_data.get('resolutions', [])),
                'status': 'resolved'
            }
        )

        return Response(MergeOperationSerializer(merge_op).data, status=status.HTTP_200_OK)


class MergeConflictsListView(generics.ListAPIView):
    """
    GET /api/v1/merges/{id}/conflicts/
    Lists all conflicts associated with a MergeOperation.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = MergeConflictSerializer

    def get_queryset(self):
        merge_id = self.kwargs.get('id')
        try:
            merge_op = MergeOperation.objects.select_related('target_conversation').get(id=merge_id)
        except (MergeOperation.DoesNotExist, ValueError):
            raise NotFound("Merge operation not found.")

        if merge_op.target_conversation.user != self.request.user:
            raise PermissionDenied("You do not have permission to view conflicts for this merge.")

        return merge_op.conflicts.select_related('main_claim', 'side_claim').order_by('created_at')


class ConversationClaimsListView(generics.ListAPIView):
    """
    GET /api/v1/conversations/{id}/claims/
    Lists all structured KnowledgeClaims extracted for a conversation.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = KnowledgeClaimSerializer

    def get_queryset(self):
        conv_id = self.kwargs.get('id')
        try:
            conversation = Conversation.objects.get(id=conv_id)
        except (Conversation.DoesNotExist, ValueError):
            raise NotFound("Conversation not found.")

        if conversation.user != self.request.user:
            raise PermissionDenied("You do not have permission to view this conversation's claims.")

        return KnowledgeClaim.objects.filter(conversation=conversation).order_by('-created_at')


class MergeDetailView(generics.RetrieveAPIView):
    """
    GET /api/v1/merges/{id}/
    Retrieves details of a MergeOperation.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = MergeOperationSerializer

    def get_object(self):
        merge_id = self.kwargs.get('id')
        try:
            merge_op = MergeOperation.objects.select_related(
                'source_conversation',
                'target_conversation',
                'artifact'
            ).prefetch_related('items', 'conflicts').get(id=merge_id)
        except (MergeOperation.DoesNotExist, ValueError):
            raise NotFound("Merge operation not found.")

        if merge_op.target_conversation.user != self.request.user:
            raise PermissionDenied("You do not have permission to view this merge operation.")
        return merge_op


class MergeRollbackView(views.APIView):
    """
    POST /api/v1/merges/{id}/rollback/
    Rolls back an approved merge.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, *args, **kwargs):
        merge_id = self.kwargs.get('id')
        merge_op = MergeService.rollback_merge(
            user=request.user,
            merge_operation_id=str(merge_id)
        )
        return Response(MergeOperationSerializer(merge_op).data, status=status.HTTP_200_OK)


class ConversationMergesListView(generics.ListAPIView):
    """
    GET /api/v1/conversations/{id}/merges/
    Lists all merge operations for target conversation.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = MergeOperationSerializer

    def get_queryset(self):
        conv_id = self.kwargs.get('id')
        try:
            conversation = Conversation.objects.get(id=conv_id)
        except (Conversation.DoesNotExist, ValueError):
            raise NotFound("Conversation not found.")

        if conversation.user != self.request.user:
            raise PermissionDenied("You do not have permission to view this conversation's merges.")

        return MergeOperation.objects.filter(
            target_conversation=conversation
        ).select_related('source_conversation', 'target_conversation', 'artifact').prefetch_related('items', 'conflicts')


class ConversationArtifactsListView(generics.ListAPIView):
    """
    GET /api/v1/conversations/{id}/context-artifacts/
    Lists all context artifacts attached to the conversation.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ContextArtifactSerializer

    def get_queryset(self):
        conv_id = self.kwargs.get('id')
        try:
            conversation = Conversation.objects.get(id=conv_id)
        except (Conversation.DoesNotExist, ValueError):
            raise NotFound("Conversation not found.")

        if conversation.user != self.request.user:
            raise PermissionDenied("You do not have permission to view this conversation's artifacts.")

        status_param = self.request.query_params.get('status', 'active')
        qs = ContextArtifact.objects.filter(target_conversation=conversation)
        if status_param and status_param != 'all':
            qs = qs.filter(status=status_param)
        return qs.select_related('source_conversation', 'target_conversation', 'merge_operation').order_by('version')
