import logging
from typing import List, Optional
from rest_framework.exceptions import NotFound, PermissionDenied
from conversations.models import Conversation
from conversation_messages.models import Message
from context_engine.models import ContextRestoration

logger = logging.getLogger(__name__)

class RestorationService:
    @staticmethod
    def pin_message(
        user,
        conversation_id: str,
        message_id: str,
        reason: str = ""
    ) -> ContextRestoration:
        """
        Pins an older message so that it is prioritized in subsequent LLM context requests.
        Does not mutate the transcript or message sequence.
        """
        try:
            conversation = Conversation.objects.get(id=conversation_id)
        except (Conversation.DoesNotExist, ValueError):
            raise NotFound("Conversation not found.")

        if conversation.user != user:
            raise PermissionDenied("You do not have permission to pin messages in this conversation.")

        try:
            message = Message.objects.get(id=message_id, conversation=conversation)
        except (Message.DoesNotExist, ValueError):
            raise NotFound("Message not found in this conversation.")

        restoration, created = ContextRestoration.objects.get_or_create(
            conversation=conversation,
            message=message,
            defaults={
                'pinned_by': user,
                'reason': reason or "User manually pinned historical message to context.",
                'is_active': True
            }
        )

        if not created and not restoration.is_active:
            restoration.is_active = True
            restoration.reason = reason or restoration.reason
            restoration.save(update_fields=['is_active', 'reason', 'updated_at'])

        return restoration

    @staticmethod
    def unpin_message(
        user,
        conversation_id: str,
        restoration_id: str
    ) -> ContextRestoration:
        """
        Deactivates a pinned context restoration.
        """
        try:
            restoration = ContextRestoration.objects.select_related('conversation').get(id=restoration_id)
        except (ContextRestoration.DoesNotExist, ValueError):
            raise NotFound("Restoration pin not found.")

        if restoration.conversation.user != user:
            raise PermissionDenied("You do not have permission to modify this restoration pin.")

        restoration.is_active = False
        restoration.save(update_fields=['is_active', 'updated_at'])
        return restoration

    @staticmethod
    def get_active_restorations(conversation: Conversation) -> List[ContextRestoration]:
        """
        Retrieves active context restorations for a conversation.
        """
        return list(
            ContextRestoration.objects.filter(
                conversation=conversation,
                is_active=True
            ).select_related('message')
        )
