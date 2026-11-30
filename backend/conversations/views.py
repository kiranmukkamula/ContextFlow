from rest_framework import viewsets, permissions, filters
from django.db.models import Count
from common.permissions import IsOwner
from analytics.services import AnalyticsService
from analytics.models import ProductEvent
from .models import Conversation
from .serializers import (
    ConversationListSerializer,
    ConversationDetailSerializer,
    ConversationCreateSerializer
)

class ConversationViewSet(viewsets.ModelViewSet):
    """
    CRUD API for user conversations.
    Enforces user isolation and ownership.
    """
    permission_classes = (permissions.IsAuthenticated, IsOwner)
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['title']
    ordering_fields = ['created_at', 'updated_at', 'title']
    ordering = ['-updated_at']

    def get_queryset(self):
        user = self.request.user
        qs = Conversation.objects.filter(user=user)
        is_archived = self.request.query_params.get('is_archived')
        if is_archived is not None:
            qs = qs.filter(is_archived=is_archived.lower() == 'true')

        parents_only = self.request.query_params.get('parents_only')
        if parents_only is not None and parents_only.lower() == 'true':
            qs = qs.filter(parent__isnull=True)

        return qs.select_related('parent', 'fork_message').prefetch_related('branches').annotate(message_count=Count('messages')).order_by('-updated_at')

    def get_serializer_class(self):
        if self.action == 'list':
            return ConversationListSerializer
        elif self.action in ['create', 'update', 'partial_update']:
            return ConversationCreateSerializer
        return ConversationDetailSerializer

    def perform_create(self, serializer):
        conversation = serializer.save(user=self.request.user)
        AnalyticsService.track_event(
            event_name=ProductEvent.EVENT_CONVERSATION_CREATED,
            user=self.request.user,
            properties={'status': 'created'}
        )
