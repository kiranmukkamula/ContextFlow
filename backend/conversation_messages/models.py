import uuid
from django.db import models
from django.conf import settings
from common.models import TimeStampedUUIDModel

class Message(TimeStampedUUIDModel):
    """
    Individual user or assistant message belonging to a conversation.
    Chronological ordering is enforced via sequence_number.
    """
    ROLE_USER = 'user'
    ROLE_ASSISTANT = 'assistant'
    ROLE_SYSTEM = 'system'

    ROLE_CHOICES = (
        (ROLE_USER, 'User'),
        (ROLE_ASSISTANT, 'Assistant'),
        (ROLE_SYSTEM, 'System'),
    )

    conversation = models.ForeignKey(
        'conversations.Conversation',
        on_delete=models.CASCADE,
        related_name='messages',
        db_index=True
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='messages'
    )
    role = models.CharField(max_length=20, choices=ROLE_CHOICES)
    content = models.TextField()
    sequence_number = models.PositiveIntegerField(db_index=True)
    token_count = models.PositiveIntegerField(default=0)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ['sequence_number']
        constraints = [
            models.UniqueConstraint(
                fields=['conversation', 'sequence_number'],
                name='unique_conversation_sequence'
            )
        ]
        indexes = [
            models.Index(fields=['conversation', 'sequence_number']),
            models.Index(fields=['conversation', '-created_at']),
        ]

    def __str__(self):
        return f"[{self.role}] {self.conversation_id} #{self.sequence_number}: {self.content[:30]}"
