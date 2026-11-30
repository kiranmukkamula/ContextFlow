import logging
from celery import shared_task
from conversations.models import Conversation
from conversation_messages.models import Message
from .services import SummarizationService, EmbeddingService

logger = logging.getLogger(__name__)

@shared_task(bind=True, max_retries=3, default_retry_delay=10)
def generate_conversation_summary_task(self, conversation_id: str, recent_limit: int = 6):
    """
    Celery background task to compute authoritative conversation summaries without blocking chat responses.
    """
    try:
        conversation = Conversation.objects.get(id=conversation_id)
        summary = SummarizationService.generate_summary(conversation, recent_limit=recent_limit)
        return {"status": "success", "summary_id": str(summary.id) if summary else None}
    except Exception as exc:
        logger.error(f"Failed to generate summary for conversation {conversation_id}: {exc}")
        raise self.retry(exc=exc)

@shared_task(bind=True, max_retries=3, default_retry_delay=10)
def generate_message_embedding_task(self, message_id: str):
    """
    Celery background task to compute message embedding for semantic search.
    """
    try:
        message = Message.objects.get(id=message_id)
        emb = EmbeddingService.get_or_create_message_embedding(message)
        return {"status": "success", "embedding_id": str(emb.id)}
    except Exception as exc:
        logger.error(f"Failed to generate embedding for message {message_id}: {exc}")
        raise self.retry(exc=exc)
