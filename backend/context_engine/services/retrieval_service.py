import logging
from typing import List, Dict, Any, Optional
from conversations.models import Conversation
from conversation_messages.models import Message
from merging.models import ContextArtifact
from .embedding_service import EmbeddingService
from .token_counter import TokenCounter

logger = logging.getLogger(__name__)

class RetrievalService:
    @staticmethod
    def retrieve_relevant_items(
        conversation: Conversation,
        query_text: str,
        exclude_message_ids: Optional[List[str]] = None,
        top_k: int = 3,
        min_similarity: float = 0.25
    ) -> List[Dict[str, Any]]:
        """
        Performs semantic similarity retrieval over historical conversation messages
        and approved context artifacts. Respects ownership and branch isolation.
        """
        if not query_text.strip():
            return []

        exclude_set = set(exclude_message_ids or [])
        query_vec = EmbeddingService.generate_embedding(query_text)

        candidates: List[Dict[str, Any]] = []

        # 1. Evaluate historical messages belonging to this conversation
        historical_msgs = list(conversation.messages.exclude(id__in=exclude_set).order_by('-created_at')[:50])
        batch_embeddings = EmbeddingService.get_or_create_batch_message_embeddings(conversation, historical_msgs)

        for msg in historical_msgs:
            emb_record = batch_embeddings.get(str(msg.id))
            if not emb_record:
                continue
            sim = EmbeddingService.cosine_similarity(query_vec, emb_record.embedding)
            if sim >= min_similarity:
                candidates.append({
                    'source_type': 'message',
                    'id': str(msg.id),
                    'object': msg,
                    'role': msg.role,
                    'content': msg.content,
                    'sequence_number': msg.sequence_number,
                    'score': sim,
                    'token_count': TokenCounter.count_tokens(msg.content),
                    'selection_reason': f"Semantically retrieved (similarity: {sim:.2f})"
                })

        # 2. Evaluate active approved ContextArtifacts
        if hasattr(conversation, 'context_artifacts'):
            artifacts = conversation.context_artifacts.filter(
                status='active',
                merge_operation__status='approved'
            )
            for art in artifacts:
                art_emb = EmbeddingService.get_or_create_artifact_embedding(art)
                sim = EmbeddingService.cosine_similarity(query_vec, art_emb.embedding)
                if sim >= min_similarity:
                    candidates.append({
                        'source_type': 'artifact',
                        'id': str(art.id),
                        'object': art,
                        'content': art.content,
                        'version': art.version,
                        'score': sim,
                        'token_count': TokenCounter.count_tokens(art.content),
                        'selection_reason': f"Relevant context patch v{art.version} (similarity: {sim:.2f})"
                    })

        # Sort by similarity score descending
        candidates.sort(key=lambda x: x['score'], reverse=True)
        return candidates[:top_k]
