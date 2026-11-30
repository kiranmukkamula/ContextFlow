import uuid
from django.db import models
from django.conf import settings
from common.models import TimeStampedUUIDModel

class Conversation(TimeStampedUUIDModel):
    """
    Represents an independent conversation thread or side branch.
    """
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='conversations',
        db_index=True
    )
    title = models.CharField(max_length=255, default='New Conversation')
    parent = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='branches'
    )
    fork_message = models.ForeignKey(
        'conversation_messages.Message',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='+'
    )
    is_archived = models.BooleanField(default=False)

    class Meta:
        ordering = ['-updated_at']
        indexes = [
            models.Index(fields=['user', '-updated_at']),
            models.Index(fields=['parent', 'user', '-created_at']),
        ]

    def __str__(self):
        return f"{self.title} ({self.id})"
