import uuid
from django.db import models
from django.conf import settings
from common.models import TimeStampedUUIDModel

class MergeOperation(TimeStampedUUIDModel):
    """
    Represents a selective merge operation from a source (branch) conversation
    into a target (main) conversation.
    """
    STATUS_PENDING = 'pending'
    STATUS_PREVIEWED = 'previewed'
    STATUS_PENDING_RESOLUTION = 'pending_resolution'
    STATUS_APPROVED = 'approved'
    STATUS_REJECTED = 'rejected'
    STATUS_ROLLED_BACK = 'rolled_back'

    STATUS_CHOICES = (
        (STATUS_PENDING, 'Pending'),
        (STATUS_PREVIEWED, 'Previewed'),
        (STATUS_PENDING_RESOLUTION, 'Pending Resolution'),
        (STATUS_APPROVED, 'Approved'),
        (STATUS_REJECTED, 'Rejected'),
        (STATUS_ROLLED_BACK, 'Rolled Back'),
    )

    source_conversation = models.ForeignKey(
        'conversations.Conversation',
        on_delete=models.CASCADE,
        related_name='outgoing_merges',
        db_index=True
    )
    target_conversation = models.ForeignKey(
        'conversations.Conversation',
        on_delete=models.CASCADE,
        related_name='incoming_merges',
        db_index=True
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='merge_operations'
    )
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_PREVIEWED,
        db_index=True
    )
    version = models.PositiveIntegerField(default=1)
    title = models.CharField(max_length=255, blank=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['target_conversation', 'status']),
            models.Index(fields=['source_conversation', 'target_conversation']),
        ]

    def __str__(self):
        return f"MergeOp {self.id} (v{self.version}) [{self.status}]: {self.source_conversation_id} -> {self.target_conversation_id}"


class MergeItem(TimeStampedUUIDModel):
    """
    Records an individually selected message included in a MergeOperation.
    Captures a frozen content snapshot to preserve historical integrity.
    """
    ACTION_INCLUDE = 'include'
    ACTION_SYNTHESIZE = 'synthesize'
    ACTION_EXCLUDE = 'exclude'

    ACTION_CHOICES = (
        (ACTION_INCLUDE, 'Include'),
        (ACTION_SYNTHESIZE, 'Synthesize'),
        (ACTION_EXCLUDE, 'Exclude'),
    )

    merge_operation = models.ForeignKey(
        MergeOperation,
        on_delete=models.CASCADE,
        related_name='items'
    )
    source_message = models.ForeignKey(
        'conversation_messages.Message',
        on_delete=models.CASCADE,
        related_name='merge_items'
    )
    selected_role = models.CharField(max_length=20)
    selected_content_snapshot = models.TextField()
    action = models.CharField(max_length=20, choices=ACTION_CHOICES, default=ACTION_INCLUDE)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'created_at']
        indexes = [
            models.Index(fields=['merge_operation', 'order']),
        ]

    def __str__(self):
        return f"MergeItem {self.id} for Msg {self.source_message_id} ({self.selected_role})"


class ContextArtifact(TimeStampedUUIDModel):
    """
    Represents an approved context patch or synthesis attached to a target conversation.
    Influences future LLM context without modifying the underlying conversation transcript.
    """
    TYPE_MERGE_PATCH = 'merge_patch'
    TYPE_SUMMARY = 'summary'
    TYPE_DECISION = 'decision'

    TYPE_CHOICES = (
        (TYPE_MERGE_PATCH, 'Merge Patch'),
        (TYPE_SUMMARY, 'Summary'),
        (TYPE_DECISION, 'Decision Record'),
    )

    STATUS_ACTIVE = 'active'
    STATUS_ARCHIVED = 'archived'
    STATUS_ROLLED_BACK = 'rolled_back'

    STATUS_CHOICES = (
        (STATUS_ACTIVE, 'Active'),
        (STATUS_ARCHIVED, 'Archived'),
        (STATUS_ROLLED_BACK, 'Rolled Back'),
    )

    target_conversation = models.ForeignKey(
        'conversations.Conversation',
        on_delete=models.CASCADE,
        related_name='context_artifacts',
        db_index=True
    )
    source_conversation = models.ForeignKey(
        'conversations.Conversation',
        on_delete=models.CASCADE,
        related_name='derived_artifacts',
        db_index=True
    )
    merge_operation = models.OneToOneField(
        MergeOperation,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='artifact'
    )
    artifact_type = models.CharField(max_length=30, choices=TYPE_CHOICES, default=TYPE_MERGE_PATCH)
    content = models.TextField()
    source_message_references = models.JSONField(default=list)  # List of source message UUIDs
    version = models.PositiveIntegerField(default=1)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_ACTIVE, db_index=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ['version', 'created_at']
        indexes = [
            models.Index(fields=['target_conversation', 'status', 'version']),
        ]

    def __str__(self):
        return f"ContextArtifact v{self.version} ({self.artifact_type}) [{self.status}] on Conv {self.target_conversation_id}"


class KnowledgeClaim(TimeStampedUUIDModel):
    """
    Structured knowledge claim extracted from conversation messages.
    Preserves semantic facts, technical choices, and alternatives with provenance.
    """
    CLAIM_DECISION = 'decision'
    CLAIM_ALTERNATIVE = 'alternative'
    CLAIM_FACT = 'fact'
    CLAIM_REQUIREMENT = 'requirement'
    CLAIM_HYPOTHESIS = 'hypothesis'
    CLAIM_RECOMMENDATION = 'recommendation'

    CLAIM_TYPE_CHOICES = (
        (CLAIM_DECISION, 'Decision'),
        (CLAIM_ALTERNATIVE, 'Alternative'),
        (CLAIM_FACT, 'Fact'),
        (CLAIM_REQUIREMENT, 'Requirement'),
        (CLAIM_HYPOTHESIS, 'Hypothesis'),
        (CLAIM_RECOMMENDATION, 'Recommendation'),
    )

    STATUS_CONFIRMED = 'confirmed'
    STATUS_PROPOSED = 'proposed'
    STATUS_EXPLORING = 'exploring'
    STATUS_REJECTED = 'rejected'
    STATUS_SUPERSEDED = 'superseded'

    STATUS_CHOICES = (
        (STATUS_CONFIRMED, 'Confirmed'),
        (STATUS_PROPOSED, 'Proposed'),
        (STATUS_EXPLORING, 'Exploring'),
        (STATUS_REJECTED, 'Rejected'),
        (STATUS_SUPERSEDED, 'Superseded'),
    )

    conversation = models.ForeignKey(
        'conversations.Conversation',
        on_delete=models.CASCADE,
        related_name='knowledge_claims',
        db_index=True
    )
    source_message = models.ForeignKey(
        'conversation_messages.Message',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='knowledge_claims'
    )
    entity = models.CharField(max_length=100, db_index=True)
    attribute = models.CharField(max_length=100, db_index=True)
    value = models.TextField()
    claim_type = models.CharField(
        max_length=30,
        choices=CLAIM_TYPE_CHOICES,
        default=CLAIM_FACT
    )
    decision_status = models.CharField(
        max_length=30,
        choices=STATUS_CHOICES,
        default=STATUS_PROPOSED
    )
    confidence_score = models.FloatField(default=1.0)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['conversation', 'entity', 'attribute']),
            models.Index(fields=['entity', 'attribute']),
        ]

    def __str__(self):
        return f"[{self.entity}.{self.attribute}={self.value}] ({self.claim_type}/{self.decision_status})"


class MergeConflict(TimeStampedUUIDModel):
    """
    Identifies a conflict detected between a side-branch claim and existing main-conversation context.
    Stores auditable user resolution decisions.
    """
    CLASS_DIRECT_CONTRADICTION = 'direct_contradiction'
    CLASS_CONFLICTING_TECHNICAL_DECISION = 'conflicting_technical_decision'
    CLASS_UPDATED_OR_OUTDATED = 'updated_or_outdated'
    CLASS_ALTERNATIVE_PROPOSAL = 'alternative_proposal'
    CLASS_COMPATIBLE_ADDITION = 'compatible_addition'
    CLASS_HYPOTHETICAL_STATEMENT = 'hypothetical_statement'
    CLASS_UNRESOLVED_DECISION = 'unresolved_decision'

    CLASSIFICATION_CHOICES = (
        (CLASS_DIRECT_CONTRADICTION, 'Direct Contradiction'),
        (CLASS_CONFLICTING_TECHNICAL_DECISION, 'Conflicting Technical Decision'),
        (CLASS_UPDATED_OR_OUTDATED, 'Updated/Outdated Information'),
        (CLASS_ALTERNATIVE_PROPOSAL, 'Alternative Proposal'),
        (CLASS_COMPATIBLE_ADDITION, 'Compatible Additional Information'),
        (CLASS_HYPOTHETICAL_STATEMENT, 'Hypothetical Statement'),
        (CLASS_UNRESOLVED_DECISION, 'Unresolved Decision'),
    )

    RESOLUTION_PENDING = 'pending'
    RESOLUTION_KEEP_MAIN = 'keep_main'
    RESOLUTION_ACCEPT_SIDE = 'accept_side'
    RESOLUTION_KEEP_BOTH = 'keep_both'
    RESOLUTION_CUSTOM = 'custom'
    RESOLUTION_DEFER = 'defer'

    RESOLUTION_CHOICES = (
        (RESOLUTION_PENDING, 'Pending Resolution'),
        (RESOLUTION_KEEP_MAIN, 'Keep Main Decision'),
        (RESOLUTION_ACCEPT_SIDE, 'Accept Side Decision'),
        (RESOLUTION_KEEP_BOTH, 'Keep Both as Alternatives'),
        (RESOLUTION_CUSTOM, 'Custom Resolution'),
        (RESOLUTION_DEFER, 'Defer Resolution'),
    )

    merge_operation = models.ForeignKey(
        MergeOperation,
        on_delete=models.CASCADE,
        related_name='conflicts',
        null=True,
        blank=True
    )
    main_claim = models.ForeignKey(
        KnowledgeClaim,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='main_conflicts'
    )
    side_claim = models.ForeignKey(
        KnowledgeClaim,
        on_delete=models.CASCADE,
        related_name='side_conflicts'
    )
    classification = models.CharField(
        max_length=40,
        choices=CLASSIFICATION_CHOICES,
        default=CLASS_CONFLICTING_TECHNICAL_DECISION
    )
    description = models.TextField(blank=True)
    confidence = models.FloatField(default=1.0)
    resolution_action = models.CharField(
        max_length=30,
        choices=RESOLUTION_CHOICES,
        default=RESOLUTION_PENDING
    )
    custom_resolution_text = models.TextField(blank=True)
    resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='resolved_conflicts'
    )
    resolved_at = models.DateTimeField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ['created_at']
        indexes = [
            models.Index(fields=['merge_operation', 'resolution_action']),
            models.Index(fields=['classification']),
        ]

    def __str__(self):
        return f"Conflict {self.id} [{self.classification}]: Main {self.main_claim_id} vs Side {self.side_claim_id} -> {self.resolution_action}"

