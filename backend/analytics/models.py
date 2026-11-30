import uuid
from django.db import models
from django.conf import settings

class ProductEvent(models.Model):
    """
    Privacy-conscious product analytics event model.
    Stores only aggregated usage metrics and event signals.
    Never stores private conversation contents, prompts, passwords, or personal data.
    """
    EVENT_CONVERSATION_CREATED = 'conversation_created'
    EVENT_BRANCH_CREATED = 'branch_created'
    EVENT_MERGE_PREVIEWED = 'merge_previewed'
    EVENT_MERGE_COMMITTED = 'merge_committed'
    EVENT_CONFLICT_RESOLVED = 'conflict_resolved'
    EVENT_CONTEXT_RESTORED = 'context_restored'
    EVENT_AI_REQUEST_COMPLETED = 'ai_request_completed'
    EVENT_AI_REQUEST_FAILED = 'ai_request_failed'

    EVENT_CHOICES = (
        (EVENT_CONVERSATION_CREATED, 'Conversation Created'),
        (EVENT_BRANCH_CREATED, 'Branch Created'),
        (EVENT_MERGE_PREVIEWED, 'Merge Previewed'),
        (EVENT_MERGE_COMMITTED, 'Merge Committed'),
        (EVENT_CONFLICT_RESOLVED, 'Conflict Resolved'),
        (EVENT_CONTEXT_RESTORED, 'Context Restored'),
        (EVENT_AI_REQUEST_COMPLETED, 'AI Request Completed'),
        (EVENT_AI_REQUEST_FAILED, 'AI Request Failed'),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='product_events'
    )
    event_name = models.CharField(max_length=64, choices=EVENT_CHOICES, db_index=True)
    properties = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['event_name', '-created_at']),
            models.Index(fields=['user', '-created_at']),
        ]

    def __str__(self):
        user_label = f"User {self.user_id}" if self.user_id else "Anonymous"
        return f"[{self.event_name}] by {user_label} at {self.created_at.isoformat()}"
