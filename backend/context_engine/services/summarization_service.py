import json
import re
import logging
from typing import List, Optional, Dict, Any
from django.db import transaction
from django.db.models import Max
from conversations.models import Conversation
from conversation_messages.models import Message
from ai.services.chat_service import get_ai_provider
from ai.providers.base import AIProviderError
from context_engine.models import ConversationSummary
from .token_counter import TokenCounter
from .embedding_service import EmbeddingService

logger = logging.getLogger(__name__)

SUMMARIZATION_SYSTEM_PROMPT = """You are an expert conversation summarizer for an architectural AI system.
Your goal is to summarize older dialogue while preserving critical decisions, requirements, and questions.

You must extract:
- summary_content: A concise, structured markdown summary of the discussion.
- key_decisions: Array of confirmed decisions and committed technical choices.
- unresolved_questions: Array of open questions, deferred evaluations, or pending topics.
- alternatives: Array of explored alternatives or rejected proposals.

Format strictly as JSON:
{
  "summary_content": "### Conversation History Summary\\n- Discussed database architecture...\\n- Chose PostgreSQL for relational data...",
  "key_decisions": ["Database: PostgreSQL", "Backend: Django"],
  "unresolved_questions": ["Benchmark Redis cache latency under load"],
  "alternatives": ["MongoDB considered as document store alternative"]
}
"""

class SummarizationService:
    @staticmethod
    def identify_messages_to_summarize(
        conversation: Conversation,
        recent_limit: int = 6
    ) -> List[Message]:
        """
        Identifies older messages in the conversation that fall outside the recent window.
        """
        all_msgs = list(conversation.messages.order_by('sequence_number'))
        if len(all_msgs) <= recent_limit:
            return []

        # Candidate messages are all messages before the last `recent_limit` messages
        candidates = all_msgs[:-recent_limit]
        return candidates

    @staticmethod
    def generate_summary(
        conversation: Conversation,
        messages_to_summarize: Optional[List[Message]] = None,
        recent_limit: int = 6,
        force_regenerate: bool = False
    ) -> Optional[ConversationSummary]:
        """
        Generates or updates a structured ConversationSummary for historical messages.
        """
        if messages_to_summarize is None:
            messages_to_summarize = SummarizationService.identify_messages_to_summarize(
                conversation,
                recent_limit=recent_limit
            )

        if not messages_to_summarize:
            return None

        source_ids = [str(m.id) for m in messages_to_summarize]
        start_seq = messages_to_summarize[0].sequence_number
        end_seq = messages_to_summarize[-1].sequence_number

        # Check if an active summary already covers this exact range
        if not force_regenerate:
            existing = ConversationSummary.objects.filter(
                conversation=conversation,
                start_sequence_number=start_seq,
                end_sequence_number=end_seq,
                status=ConversationSummary.STATUS_ACTIVE
            ).first()
            if existing:
                return existing

        # Generate summary via LLM or deterministic fallback
        summary_data = SummarizationService._call_llm_summarizer(messages_to_summarize)
        if not summary_data:
            summary_data = SummarizationService._fallback_summarizer(messages_to_summarize)

        content = summary_data.get('summary_content', '').strip()
        token_count = TokenCounter.count_tokens(content)

        with transaction.atomic():
            # Mark previous active summaries as superseded
            ConversationSummary.objects.filter(
                conversation=conversation,
                status=ConversationSummary.STATUS_ACTIVE
            ).update(status=ConversationSummary.STATUS_SUPERSEDED)

            max_ver = ConversationSummary.objects.filter(
                conversation=conversation
            ).aggregate(Max('version'))['version__max'] or 0
            next_ver = max_ver + 1

            summary_obj = ConversationSummary.objects.create(
                conversation=conversation,
                summary_content=content,
                source_message_ids=source_ids,
                start_sequence_number=start_seq,
                end_sequence_number=end_seq,
                version=next_ver,
                token_count=token_count,
                status=ConversationSummary.STATUS_ACTIVE,
                key_decisions=summary_data.get('key_decisions', []),
                unresolved_questions=summary_data.get('unresolved_questions', []),
                alternatives=summary_data.get('alternatives', []),
                metadata={'message_count': len(messages_to_summarize)}
            )

            # Generate embedding for semantic search
            EmbeddingService.get_or_create_summary_embedding(summary_obj)

            return summary_obj

    @staticmethod
    def _call_llm_summarizer(messages: List[Message]) -> Optional[Dict[str, Any]]:
        provider = get_ai_provider()
        transcript_lines = []
        for m in messages:
            role = "User" if m.role == Message.ROLE_USER else "AI"
            transcript_lines.append(f"{role} (Seq #{m.sequence_number}): {m.content.strip()}")

        prompt = "Summarize the following conversation history:\n\n" + "\n\n".join(transcript_lines)

        try:
            res = provider.complete_chat(
                messages=[
                    {"role": "system", "content": SUMMARIZATION_SYSTEM_PROMPT},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.2
            )
            text = res.get('content', '').strip()
            if text.startswith("```"):
                text = re.sub(r"^```(?:json)?\s*", "", text)
                text = re.sub(r"\s*```$", "", text)
            data = json.loads(text)
            if isinstance(data, dict) and "summary_content" in data:
                return data
        except (AIProviderError, json.JSONDecodeError, Exception) as e:
            logger.warning(f"LLM summarization failed: {e}. Using structured fallback summarizer.")

        return None

    @staticmethod
    def _fallback_summarizer(messages: List[Message]) -> Dict[str, Any]:
        """
        Deterministic extractive summarizer when LLM is offline or in mock tests.
        """
        decisions = []
        questions = []
        bullets = []

        for m in messages:
            content = m.content.strip()
            role = "User" if m.role == Message.ROLE_USER else "AI Assistant"
            # Extract potential decisions
            if any(w in content.lower() for w in ['database is', 'backend is', 'decided', 'let\'s use', 'we will use']):
                decisions.append(content[:100])
            if '?' in content:
                questions.append(content[:100])

            snippet = content.replace('\n', ' ')[:90]
            bullets.append(f"- **{role}** (Seq #{m.sequence_number}): {snippet}...")

        summary_text = (
            f"### [Summary of Historical Dialogue (Messages 1–{len(messages)})]\n" +
            "\n".join(bullets[:6])
        )
        if len(bullets) > 6:
            summary_text += f"\n- *(and {len(bullets) - 6} additional earlier messages)*"

        return {
            "summary_content": summary_text,
            "key_decisions": decisions,
            "unresolved_questions": questions,
            "alternatives": []
        }
