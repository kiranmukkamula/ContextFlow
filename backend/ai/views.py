from rest_framework import views, permissions, status
from rest_framework.response import Response
from rest_framework.exceptions import NotFound, PermissionDenied
from django.http import StreamingHttpResponse
from django.conf import settings
from conversations.models import Conversation
from .serializers import ChatRequestSerializer
from .services.chat_service import ChatService
from .model_catalog import get_available_models

class ModelListAPIView(views.APIView):
    """
    GET /api/v1/ai/models/
    Returns list of available Gemini, Gemma & Groq models and the configured primary default.
    """
    permission_classes = (permissions.AllowAny,)

    def get(self, request, *args, **kwargs):
        primary_provider = getattr(settings, 'LLM_PROVIDER', 'gemini').lower()
        primary_model = getattr(settings, 'GEMINI_MODEL', 'gemini-3.1-flash-lite') if primary_provider == 'gemini' else getattr(settings, 'GROQ_MODEL', 'openai/gpt-oss-120b')

        return Response({
            "active_provider": primary_provider,
            "active_model": primary_model,
            "models": get_available_models()
        }, status=status.HTTP_200_OK)

class ChatAPIView(views.APIView):
    """
    POST /api/v1/ai/chat/
    Accepts: { conversation_id, content, stream, provider, model }
    Returns: Server-Sent Events (SSE) stream if stream=True, or JSON payload if stream=False.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, *args, **kwargs):
        serializer = ChatRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        conversation_id = serializer.validated_data.get('conversation_id')
        content = serializer.validated_data['content']
        stream = serializer.validated_data.get('stream', True)
        provider = serializer.validated_data.get('provider')
        model = serializer.validated_data.get('model')

        # Resolve or create conversation
        if conversation_id:
            try:
                conversation = Conversation.objects.get(id=conversation_id)
            except Conversation.DoesNotExist:
                raise NotFound("Conversation not found.")

            if conversation.user != request.user:
                raise PermissionDenied("You do not have permission to access this conversation.")
        else:
            # Create a new conversation automatically
            conversation = Conversation.objects.create(
                user=request.user,
                title='New Conversation'
            )

        if stream:
            response = StreamingHttpResponse(
                ChatService.stream_chat_response(
                    conversation=conversation,
                    user=request.user,
                    user_content=content,
                    provider_name=provider,
                    model_name=model
                ),
                content_type='text/event-stream'
            )
            response['Cache-Control'] = 'no-cache'
            response['X-Accel-Buffering'] = 'no'
            return response
        else:
            result = ChatService.complete_chat_response(
                conversation=conversation,
                user=request.user,
                user_content=content,
                provider_name=provider,
                model_name=model
            )
            return Response(result, status=status.HTTP_200_OK)
