import uuid
from django.db import models
from common.models import TimeStampedUUIDModel

class ContextSnapshot(TimeStampedUUIDModel):
    """
    Captures an immutable point-in-time snapshot of context from a parent conversation
    at the moment of branching.
    """
    parent_conversation = models.ForeignKey(
        'conversations.Conversation',
        on_delete=models.CASCADE,
        related_name='child_snapshots',
        db_index=True
    )
    side_conversation = models.OneToOneField(
        'conversations.Conversation',
        on_delete=models.CASCADE,
        related_name='context_snapshot'
    )
    fork_message = models.ForeignKey(
        'conversation_messages.Message',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='snapshots_forked_here'
    )
    snapshot_version = models.PositiveIntegerField(default=1)
    source_message_ids = models.JSONField(default=list)  # Ordered list of source message UUIDs
    source_message_count = models.PositiveIntegerField(default=0)
    snapshot_data = models.JSONField(default=list, blank=True)  # Frozen list of {id, role, content, sequence_number}
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['parent_conversation', '-created_at']),
        ]

    def __str__(self):
        return f"Snapshot {self.id} (Parent: {self.parent_conversation_id} -> Child: {self.side_conversation_id})"
