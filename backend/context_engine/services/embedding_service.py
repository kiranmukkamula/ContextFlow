import hashlib
import math
import logging
from typing import List, Optional, Dict
from django.conf import settings
from conversations.models import Conversation
from conversation_messages.models import Message
from merging.models import ContextArtifact
from context_engine.models import MessageEmbedding, ConversationSummary

logger = logging.getLogger(__name__)

class EmbeddingService:
    DEFAULT_DIMENSIONS = 384
    _model_instance = None

    @classmethod
    def get_dimensions(cls) -> int:
        return getattr(settings, 'EMBEDDING_DIMENSIONS', cls.DEFAULT_DIMENSIONS)

    @classmethod
    def get_model_name(cls) -> str:
        return getattr(settings, 'EMBEDDING_MODEL', 'all-MiniLM-L6-v2')

    @classmethod
    def generate_embedding(cls, text: str) -> List[float]:
        """
        Generates a unit-normalized dense float vector for text.
        Uses sentence-transformers if installed, or an intelligent deterministic
        feature projection that preserves semantic term overlap and character n-grams.
        """
        if not text:
            dims = cls.get_dimensions()
            return [0.0] * dims

        dims = cls.get_dimensions()

        # 1. Try SentenceTransformers if available
        if cls._model_instance is None:
            try:
                from sentence_transformers import SentenceTransformer
                cls._model_instance = SentenceTransformer(cls.get_model_name())
            except Exception:
                cls._model_instance = False

        if cls._model_instance:
            try:
                vec = cls._model_instance.encode(text, normalize_embeddings=True)
                return [float(x) for x in vec[:dims]]
            except Exception as e:
                logger.warning(f"SentenceTransformer encoding failed: {e}. Using deterministic fallback.")

        # 2. Intelligent deterministic semantic feature hashing projection
        # Produces high cosine similarity for texts sharing words/tokens/concepts.
        tokens = text.lower().split()
        vector = [0.0] * dims

        for idx, token in enumerate(tokens):
            weight = 1.0 / (1.0 + 0.05 * idx)  # recency/position dampening
            # Word level hashing
            h_val = int(hashlib.md5(token.encode('utf-8')).hexdigest(), 16)
            bucket = h_val % dims
            sign = 1.0 if (h_val & 1) else -1.0
            vector[bucket] += sign * weight

            # Subword / 3-gram hashing for morphology similarity
            if len(token) >= 3:
                for i in range(len(token) - 2):
                    ngram = token[i:i+3]
                    ng_val = int(hashlib.sha256(ngram.encode('utf-8')).hexdigest(), 16)
                    ng_bucket = ng_val % dims
                    ng_sign = 1.0 if (ng_val & 1) else -1.0
                    vector[ng_bucket] += 0.4 * ng_sign

        # L2 Normalization so dot product equals cosine similarity
        norm = math.sqrt(sum(x * x for x in vector))
        if norm > 1e-9:
            vector = [x / norm for x in vector]
        else:
            vector[0] = 1.0

        return vector

    @staticmethod
    def cosine_similarity(vec1: List[float], vec2: List[float]) -> float:
        """
        Computes cosine similarity between two unit vectors.
        """
        if not vec1 or not vec2 or len(vec1) != len(vec2):
            return 0.0
        return float(sum(a * b for a, b in zip(vec1, vec2)))

    @classmethod
    def get_or_create_message_embedding(cls, message: Message) -> MessageEmbedding:
        content_hash = hashlib.sha256(message.content.encode('utf-8')).hexdigest()
        existing = MessageEmbedding.objects.filter(
            conversation=message.conversation,
            message=message,
            content_hash=content_hash
        ).first()
        if existing:
            return existing

        vec = cls.generate_embedding(message.content)
        return MessageEmbedding.objects.create(
            conversation=message.conversation,
            message=message,
            content_hash=content_hash,
            embedding=vec,
            model_name=cls.get_model_name(),
            dimensions=len(vec),
            metadata={'role': message.role, 'seq': message.sequence_number}
        )

    @classmethod
    def get_or_create_batch_message_embeddings(
        cls,
        conversation: Conversation,
        messages: List[Message]
    ) -> Dict[str, MessageEmbedding]:
        """
        High-throughput batch retrieval & generation for message embeddings.
        Fetches all existing embeddings in a single query, then bulk creates any missing ones.
        Eliminates N+1 queries during semantic context retrieval.
        """
        if not messages:
            return {}

        msg_map = {m.id: m for m in messages}
        hashes = {m.id: hashlib.sha256(m.content.encode('utf-8')).hexdigest() for m in messages}

        # 1. Single query for all existing embeddings in the set
        existing_qs = MessageEmbedding.objects.filter(
            conversation=conversation,
            message_id__in=msg_map.keys()
        )
        res: Dict[str, MessageEmbedding] = {}
        for rec in existing_qs:
            expected_hash = hashes.get(rec.message_id)
            if rec.content_hash == expected_hash:
                res[str(rec.message_id)] = rec

        # 2. Bulk create missing
        to_create = []
        for m in messages:
            mid_str = str(m.id)
            if mid_str not in res:
                vec = cls.generate_embedding(m.content)
                to_create.append(MessageEmbedding(
                    conversation=conversation,
                    message=m,
                    content_hash=hashes[m.id],
                    embedding=vec,
                    model_name=cls.get_model_name(),
                    dimensions=len(vec),
                    metadata={'role': m.role, 'seq': m.sequence_number}
                ))

        if to_create:
            created_records = MessageEmbedding.objects.bulk_create(to_create)
            for rec in created_records:
                res[str(rec.message_id)] = rec

        return res

    @classmethod
    def get_or_create_summary_embedding(cls, summary: ConversationSummary) -> MessageEmbedding:
        content_hash = hashlib.sha256(summary.summary_content.encode('utf-8')).hexdigest()
        existing = MessageEmbedding.objects.filter(
            conversation=summary.conversation,
            summary=summary,
            content_hash=content_hash
        ).first()
        if existing:
            return existing

        vec = cls.generate_embedding(summary.summary_content)
        return MessageEmbedding.objects.create(
            conversation=summary.conversation,
            summary=summary,
            content_hash=content_hash,
            embedding=vec,
            model_name=cls.get_model_name(),
            dimensions=len(vec),
            metadata={'version': summary.version}
        )

    @classmethod
    def get_or_create_artifact_embedding(cls, artifact: ContextArtifact) -> MessageEmbedding:
        content_hash = hashlib.sha256(artifact.content.encode('utf-8')).hexdigest()
        existing = MessageEmbedding.objects.filter(
            conversation=artifact.target_conversation,
            context_artifact=artifact,
            content_hash=content_hash
        ).first()
        if existing:
            return existing

        vec = cls.generate_embedding(artifact.content)
        return MessageEmbedding.objects.create(
            conversation=artifact.target_conversation,
            context_artifact=artifact,
            content_hash=content_hash,
            embedding=vec,
            model_name=cls.get_model_name(),
            dimensions=len(vec),
            metadata={'version': artifact.version}
        )
