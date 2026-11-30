from typing import Optional, Tuple
from django.db import transaction
from rest_framework.exceptions import NotFound, ValidationError
from conversations.models import Conversation
from conversation_messages.models import Message
from .models import ContextSnapshot

class BranchingService:
    @staticmethod
    def create_side_conversation(
        parent_conversation: Conversation,
        user,
        title: Optional[str] = None,
        fork_message_id: Optional[str] = None,
        metadata: Optional[dict] = None
    ) -> Tuple[Conversation, ContextSnapshot]:
        """
        Creates an independent side conversation branched from a parent conversation,
        capturing an immutable Point-In-Time Context Snapshot.
        """
        fork_message = None

        if fork_message_id:
            try:
                fork_message = Message.objects.get(
                    id=fork_message_id,
                    conversation=parent_conversation
                )
            except Message.DoesNotExist:
                raise ValidationError({"fork_message_id": "Fork message not found in parent conversation."})

        # Retrieve source messages up to the fork point (or all messages if no fork point)
        messages_qs = parent_conversation.messages.all().order_by('sequence_number')
        if fork_message:
            messages_qs = messages_qs.filter(sequence_number__lte=fork_message.sequence_number)

        source_messages = list(messages_qs)

        # Default title generation
        if not title:
            if fork_message:
                snippet = fork_message.content.strip().split('\n')[0][:30]
                title = f"Branch: {snippet}..."
            else:
                title = f"Branch of {parent_conversation.title[:30]}"

        with transaction.atomic():
            # 1. Create independent child conversation
            child_conversation = Conversation.objects.create(
                user=user,
                parent=parent_conversation,
                fork_message=fork_message,
                title=title
            )

            # 2. Capture immutable Context Snapshot
            snapshot_data = [
                {
                    'id': str(m.id),
                    'role': m.role,
                    'content': m.content,
                    'sequence_number': m.sequence_number,
                    'token_count': m.token_count
                }
                for m in source_messages
            ]
            source_ids = [str(m.id) for m in source_messages]

            snapshot = ContextSnapshot.objects.create(
                parent_conversation=parent_conversation,
                side_conversation=child_conversation,
                fork_message=fork_message,
                snapshot_version=1,
                source_message_ids=source_ids,
                source_message_count=len(source_ids),
                snapshot_data=snapshot_data,
                metadata=metadata or {}
            )

            return child_conversation, snapshot
