from rest_framework import views, generics, permissions, status
from rest_framework.response import Response
from rest_framework.exceptions import NotFound, PermissionDenied
from django.core.cache import cache
from conversations.models import Conversation
from analytics.services import AnalyticsService
from analytics.models import ProductEvent
from .models import ConversationSummary, ContextManifest, ContextRestoration
from .serializers import (
    ConversationSummarySerializer,
    ContextManifestSerializer,
    ContextRestorationSerializer,
    ContextRestoreRequestSerializer,
    ContextCapsuleSerializer,
    ContextCapsuleGenerateRequestSerializer
)
from .services import (
    ManifestService,
    RestorationService,
    RetrievalService,
    SummarizationService,
    CapsuleService,
    TokenAnalyticsService
)

class LatestContextManifestView(views.APIView):
    """
    GET /api/v1/conversations/{id}/context-manifest/
    Retrieves the latest completed ContextManifest for a conversation.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request, id, *args, **kwargs):
        try:
            conversation = Conversation.objects.get(id=id)
        except (Conversation.DoesNotExist, ValueError):
            raise NotFound("Conversation not found.")

        if conversation.user != request.user:
            raise PermissionDenied("You do not have permission to view this conversation's manifest.")

        manifest = ManifestService.get_latest_completed_manifest(conversation)
        if not manifest:
            return Response({'detail': 'No completed context manifest available yet.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = ContextManifestSerializer(manifest)
        return Response(serializer.data, status=status.HTTP_200_OK)


class ContextManifestsListView(generics.ListAPIView):
    """
    GET /api/v1/conversations/{id}/context-manifests/
    Lists historical manifests for a conversation.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ContextManifestSerializer

    def get_queryset(self):
        conv_id = self.kwargs.get('id')
        try:
            conversation = Conversation.objects.get(id=conv_id)
        except (Conversation.DoesNotExist, ValueError):
            raise NotFound("Conversation not found.")

        if conversation.user != self.request.user:
            raise PermissionDenied("You do not have permission to view these manifests.")

        return ContextManifest.objects.filter(
            conversation=conversation
        ).prefetch_related('items').order_by('-created_at')


class ContextSegmentsView(views.APIView):
    """
    GET /api/v1/conversations/{id}/context-segments/
    Returns real-time context indicator mapping for all conversation messages
    based on the latest completed ContextManifest.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request, id, *args, **kwargs):
        try:
            conversation = Conversation.objects.get(id=id)
        except (Conversation.DoesNotExist, ValueError):
            raise NotFound("Conversation not found.")

        if conversation.user != request.user:
            raise PermissionDenied("You do not have permission to view this conversation's segments.")

        cache_key = f"context_segments:{conversation.id}"
        cached_data = cache.get(cache_key)
        if cached_data is not None:
            return Response(cached_data, status=status.HTTP_200_OK)

        # Single fetch for latest manifest, reused for states
        latest_manifest = ManifestService.get_latest_completed_manifest(conversation)
        states = ManifestService.get_message_context_states(conversation, latest_manifest=latest_manifest)

        # Active restorations
        restorations = RestorationService.get_active_restorations(conversation)
        restorations_data = ContextRestorationSerializer(restorations, many=True).data

        # Latest summary
        latest_summary = ConversationSummary.objects.filter(
            conversation=conversation,
            status=ConversationSummary.STATUS_ACTIVE
        ).first()

        # Determine provider and model from latest manifest or active system settings
        fallback_provider = getattr(settings, 'LLM_PROVIDER', 'gemini').lower()
        fallback_model = getattr(settings, 'GEMINI_MODEL', 'gemini-3.1-flash-lite') if fallback_provider == 'gemini' else getattr(settings, 'GROQ_MODEL', 'openai/gpt-oss-120b')

        active_provider = latest_manifest.provider if (latest_manifest and latest_manifest.provider) else fallback_provider
        active_model = latest_manifest.model if (latest_manifest and latest_manifest.model) else fallback_model

        # Token consumption aggregated per model (today and all-time)
        token_consumption = TokenAnalyticsService.get_token_consumption_by_model(user=request.user, conversation=conversation)

        response_data = {
            'conversation_id': str(conversation.id),
            'manifest_id': str(latest_manifest.request_id) if latest_manifest else None,
            'manifest_timestamp': latest_manifest.created_at.isoformat() if latest_manifest else None,
            'provider': active_provider,
            'model': active_model,
            'input_token_budget': latest_manifest.input_token_budget if latest_manifest else 6000,
            'actual_input_tokens': latest_manifest.actual_input_tokens if latest_manifest else 0,
            'direct_message_ids': latest_manifest.direct_message_ids if latest_manifest else [],
            'message_states': states,
            'active_summary': ConversationSummarySerializer(latest_summary).data if latest_summary else None,
            'restorations': restorations_data,
            'token_consumption': token_consumption
        }
        cache.set(cache_key, response_data, timeout=30)
        return Response(response_data, status=status.HTTP_200_OK)


class ConversationSummariesListView(generics.ListAPIView):
    """
    GET /api/v1/conversations/{id}/summaries/
    Lists all generated summaries for a conversation.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ConversationSummarySerializer

    def get_queryset(self):
        conv_id = self.kwargs.get('id')
        try:
            conversation = Conversation.objects.get(id=conv_id)
        except (Conversation.DoesNotExist, ValueError):
            raise NotFound("Conversation not found.")

        if conversation.user != self.request.user:
            raise PermissionDenied("You do not have permission to view these summaries.")

        return ConversationSummary.objects.filter(
            conversation=conversation
        ).order_by('-version')


class ContextRestoreView(views.APIView):
    """
    POST /api/v1/conversations/{id}/context/restore/
    Pins an excluded historical message into active LLM context.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, id, *args, **kwargs):
        serializer = ContextRestoreRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        restoration = RestorationService.pin_message(
            user=request.user,
            conversation_id=str(id),
            message_id=str(serializer.validated_data['message_id']),
            reason=serializer.validated_data.get('reason', '')
        )
        cache.delete(f"context_segments:{id}")
        AnalyticsService.track_event(
            event_name=ProductEvent.EVENT_CONTEXT_RESTORED,
            user=request.user,
            properties={'status': 'restored'}
        )
        return Response(ContextRestorationSerializer(restoration).data, status=status.HTTP_201_CREATED)


class ContextUnrestoreView(views.APIView):
    """
    DELETE /api/v1/conversations/{id}/context/restore/{item_id}/
    Unpins an active restoration pin.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def delete(self, request, id, item_id, *args, **kwargs):
        restoration = RestorationService.unpin_message(
            user=request.user,
            conversation_id=str(id),
            restoration_id=str(item_id)
        )
        cache.delete(f"context_segments:{id}")
        return Response(ContextRestorationSerializer(restoration).data, status=status.HTTP_200_OK)


class ContextRetrievalPreviewView(views.APIView):
    """
    GET /api/v1/conversations/{id}/context/retrieval/?q=query
    Previews semantically retrieved historical items for a query string.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request, id, *args, **kwargs):
        try:
            conversation = Conversation.objects.get(id=id)
        except (Conversation.DoesNotExist, ValueError):
            raise NotFound("Conversation not found.")

        if conversation.user != request.user:
            raise PermissionDenied("You do not have permission to perform retrieval on this conversation.")

        query_text = request.query_params.get('q', '').strip()
        items = RetrievalService.retrieve_relevant_items(
            conversation=conversation,
            query_text=query_text,
            top_k=5
        )

        results = []
        for it in items:
            results.append({
                'source_type': it['source_type'],
                'id': it['id'],
                'content_snippet': it['content'][:150] + ('...' if len(it['content']) > 150 else ''),
                'score': round(it['score'], 3),
                'token_count': it['token_count'],
                'selection_reason': it['selection_reason']
            })

        return Response({'query': query_text, 'results': results}, status=status.HTTP_200_OK)


class ConversationCapsuleView(views.APIView):
    """
    GET /api/v1/conversations/{id}/capsule/
    Retrieves the latest active ContextCapsule for the conversation.

    POST /api/v1/conversations/{id}/capsule/
    Generates or refreshes a Portable AI Context Capsule.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request, id, *args, **kwargs):
        try:
            conversation = Conversation.objects.get(id=id)
        except (Conversation.DoesNotExist, ValueError):
            raise NotFound("Conversation not found.")

        if conversation.user != request.user:
            raise PermissionDenied("You do not have permission to view this conversation's capsule.")

        capsule = CapsuleService.get_active_capsule(conversation)
        if not capsule:
            return Response({'detail': 'No context capsule generated yet.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = ContextCapsuleSerializer(capsule)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request, id, *args, **kwargs):
        try:
            conversation = Conversation.objects.get(id=id)
        except (Conversation.DoesNotExist, ValueError):
            raise NotFound("Conversation not found.")

        if conversation.user != request.user:
            raise PermissionDenied("You do not have permission to generate a capsule for this conversation.")

        serializer = ContextCapsuleGenerateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        force_regenerate = serializer.validated_data.get('force_regenerate', False)

        capsule = CapsuleService.generate_capsule(
            conversation=conversation,
            user=request.user,
            force_regenerate=force_regenerate
        )

        AnalyticsService.track_event(
            event_name='capsule_generated',
            user=request.user,
            properties={
                'conversation_id': str(conversation.id),
                'messages_analyzed': capsule.messages_analyzed_count,
                'token_count': capsule.token_count,
                'version': capsule.version
            }
        )

        res_serializer = ContextCapsuleSerializer(capsule)
        return Response(res_serializer.data, status=status.HTTP_200_OK)


class TokenConsumptionView(views.APIView):
    """
    GET /api/v1/context/token-consumption/
    Returns calculated token consumption per model (daily today vs all-time).
    """
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request, *args, **kwargs):
        data = TokenAnalyticsService.get_token_consumption_by_model(user=request.user)
        return Response(data, status=status.HTTP_200_OK)


