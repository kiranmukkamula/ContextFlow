import uuid
from django.db import models
from django.conf import settings
from common.models import TimeStampedUUIDModel

class ConversationSummary(TimeStampedUUIDModel):
    """
    Stores an authoritative point-in-time summary of an older conversation segment.
    Compresses historical dialogue while preserving key decisions, alternatives, and unresolved issues.
    """
    STATUS_ACTIVE = 'active'
    STATUS_SUPERSEDED = 'superseded'
    STATUS_ARCHIVED = 'archived'

    STATUS_CHOICES = (
        (STATUS_ACTIVE, 'Active'),
        (STATUS_SUPERSEDED, 'Superseded'),
        (STATUS_ARCHIVED, 'Archived'),
    )

    conversation = models.ForeignKey(
        'conversations.Conversation',
        on_delete=models.CASCADE,
        related_name='summaries',
        db_index=True
    )
    summary_content = models.TextField()
    source_message_ids = models.JSONField(default=list)  # List of message UUID strings
    start_sequence_number = models.PositiveIntegerField(default=1)
    end_sequence_number = models.PositiveIntegerField(default=1)
    version = models.PositiveIntegerField(default=1)
    token_count = models.PositiveIntegerField(default=0)
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_ACTIVE,
        db_index=True
    )
    key_decisions = models.JSONField(default=list, blank=True)
    unresolved_questions = models.JSONField(default=list, blank=True)
    alternatives = models.JSONField(default=list, blank=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ['-version', '-created_at']
        indexes = [
            models.Index(fields=['conversation', 'status']),
            models.Index(fields=['start_sequence_number', 'end_sequence_number']),
        ]

    def __str__(self):
        return f"Summary v{self.version} for Conv {self.conversation_id} (seq {self.start_sequence_number}-{self.end_sequence_number}) [{self.status}]"


class MessageEmbedding(TimeStampedUUIDModel):
    """
    Vector embedding for semantic search and context retrieval.
    Stores dense float embeddings for messages, summaries, and context artifacts.
    """
    conversation = models.ForeignKey(
        'conversations.Conversation',
        on_delete=models.CASCADE,
        related_name='embeddings',
        db_index=True
    )
    message = models.ForeignKey(
        'conversation_messages.Message',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='embeddings'
    )
    summary = models.ForeignKey(
        ConversationSummary,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='embeddings'
    )
    context_artifact = models.ForeignKey(
        'merging.ContextArtifact',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='embeddings'
    )
    content_hash = models.CharField(max_length=64, db_index=True)
    embedding = models.JSONField(default=list)  # Normalized float vector
    model_name = models.CharField(max_length=100, default='all-MiniLM-L6-v2')
    dimensions = models.PositiveIntegerField(default=384)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['conversation', 'content_hash']),
            models.Index(fields=['conversation', 'message']),
            models.Index(fields=['model_name']),
        ]

    def __str__(self):
        target = f"Msg {self.message_id}" if self.message_id else (f"Summary {self.summary_id}" if self.summary_id else f"Artifact {self.context_artifact_id}")
        return f"Embedding for {target} ({self.dimensions}d, {self.model_name})"


class ContextManifest(TimeStampedUUIDModel):
    """
    Auditable record of the exact context payload sent to the LLM for a given request.
    Permits exact verification and powers the live context indicator UI.
    """
    STATUS_PENDING = 'pending'
    STATUS_COMPLETED = 'completed'
    STATUS_FAILED = 'failed'
    STATUS_INTERRUPTED = 'interrupted'

    STATUS_CHOICES = (
        (STATUS_PENDING, 'Pending'),
        (STATUS_COMPLETED, 'Completed'),
        (STATUS_FAILED, 'Failed'),
        (STATUS_INTERRUPTED, 'Interrupted'),
    )

    conversation = models.ForeignKey(
        'conversations.Conversation',
        on_delete=models.CASCADE,
        related_name='manifests',
        db_index=True
    )
    request_id = models.UUIDField(default=uuid.uuid4, unique=True, db_index=True)
    assistant_message = models.ForeignKey(
        'conversation_messages.Message',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='manifest'
    )
    provider = models.CharField(max_length=50)
    model = models.CharField(max_length=100)
    input_token_budget = models.PositiveIntegerField(default=6000)
    actual_input_tokens = models.PositiveIntegerField(default=0)
    reserved_output_tokens = models.PositiveIntegerField(default=2048)

    direct_message_ids = models.JSONField(default=list)      # Green: Included directly
    summary_ids = models.JSONField(default=list)             # Blue: Represented through summary
    context_artifact_ids = models.JSONField(default=list)    # Purple/Merged: Merged context artifacts
    retrieved_message_ids = models.JSONField(default=list)   # Purple/Cross-branch or semantically retrieved
    selection_reasons = models.JSONField(default=dict)       # { [source_id]: reason }

    request_status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_PENDING,
        db_index=True
    )
    raw_prompt_payload = models.JSONField(default=list, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['conversation', 'request_status']),
            models.Index(fields=['conversation', 'request_status', '-created_at']),
            models.Index(fields=['conversation', '-created_at']),
        ]

    def __str__(self):
        return f"Manifest {self.request_id} for Conv {self.conversation_id} [{self.request_status}] ({self.actual_input_tokens}/{self.input_token_budget} tokens)"


class ContextManifestItem(TimeStampedUUIDModel):
    """
    Individual item breakdown for each source represented in a ContextManifest.
    """
    TYPE_MESSAGE = 'message'
    TYPE_SUMMARY = 'summary'
    TYPE_ARTIFACT = 'artifact'
    TYPE_SNAPSHOT = 'snapshot'
    TYPE_RESTORED = 'restored'
    TYPE_SYSTEM = 'system'

    TYPE_CHOICES = (
        (TYPE_MESSAGE, 'Message'),
        (TYPE_SUMMARY, 'Summary'),
        (TYPE_ARTIFACT, 'Context Artifact'),
        (TYPE_SNAPSHOT, 'Branch Snapshot'),
        (TYPE_RESTORED, 'Restored Message'),
        (TYPE_SYSTEM, 'System Instructions'),
    )

    STATUS_GREEN = 'green'
    STATUS_BLUE = 'blue'
    STATUS_RED = 'red'
    STATUS_PURPLE = 'purple'

    STATUS_CHOICES = (
        (STATUS_GREEN, 'Green (Direct)'),
        (STATUS_BLUE, 'Blue (Summarized)'),
        (STATUS_RED, 'Red (Excluded)'),
        (STATUS_PURPLE, 'Purple (Cross-Branch/Retrieved)'),
    )

    manifest = models.ForeignKey(
        ContextManifest,
        on_delete=models.CASCADE,
        related_name='items'
    )
    source_type = models.CharField(max_length=20, choices=TYPE_CHOICES)
    source_id = models.CharField(max_length=64, blank=True)
    token_count = models.PositiveIntegerField(default=0)
    selection_reason = models.CharField(max_length=255)
    context_status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_GREEN)
    source_message_references = models.JSONField(default=list)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'created_at']
        indexes = [
            models.Index(fields=['manifest', 'context_status']),
        ]

    def __str__(self):
        return f"ManifestItem {self.source_type}:{self.source_id} [{self.context_status}] ({self.token_count}t)"


class ContextRestoration(TimeStampedUUIDModel):
    """
    Overrides exclusion by pinning an older message into active LLM context.
    Does not mutate the transcript or change chronological ordering.
    """
    conversation = models.ForeignKey(
        'conversations.Conversation',
        on_delete=models.CASCADE,
        related_name='restorations',
        db_index=True
    )
    message = models.ForeignKey(
        'conversation_messages.Message',
        on_delete=models.CASCADE,
        related_name='restoration_pins'
    )
    pinned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE
    )
    reason = models.CharField(max_length=255, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['conversation', 'is_active']),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=['conversation', 'message'],
                condition=models.Q(is_active=True),
                name='unique_active_conversation_message_restoration'
            )
        ]

    def __str__(self):
        status_label = "Active" if self.is_active else "Inactive"
        return f"Restoration on Msg {self.message_id} ({status_label})"


class ContextCapsule(TimeStampedUUIDModel):
    """
    Stores an authoritative, portable AI Context Capsule for a conversation.
    Captures complete summarized context for seamless transfer to ChatGPT, Claude, Gemini, etc.
    """
    STATUS_ACTIVE = 'active'
    STATUS_SUPERSEDED = 'superseded'

    STATUS_CHOICES = (
        (STATUS_ACTIVE, 'Active'),
        (STATUS_SUPERSEDED, 'Superseded'),
    )

    conversation = models.ForeignKey(
        'conversations.Conversation',
        on_delete=models.CASCADE,
        related_name='capsules',
        db_index=True
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='capsules'
    )
    content = models.TextField()
    messages_analyzed_count = models.PositiveIntegerField(default=0)
    token_count = models.PositiveIntegerField(default=0)
    version = models.PositiveIntegerField(default=1)
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_ACTIVE,
        db_index=True
    )
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ['-version', '-created_at']
        indexes = [
            models.Index(fields=['conversation', 'status']),
            models.Index(fields=['conversation', '-created_at']),
        ]

    def __str__(self):
        return f"Capsule v{self.version} for Conv {self.conversation_id} ({self.messages_analyzed_count} msgs) [{self.status}]"

