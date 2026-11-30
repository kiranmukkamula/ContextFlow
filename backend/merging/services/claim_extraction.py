import json
import re
import logging
from typing import List, Dict, Any, Optional
from conversations.models import Conversation
from conversation_messages.models import Message
from ai.services.chat_service import get_ai_provider
from ai.providers.base import AIProviderError
from merging.models import KnowledgeClaim

logger = logging.getLogger(__name__)

CLAIM_EXTRACTION_SYSTEM_PROMPT = """You are an expert knowledge extractor in an AI conversation system.
Your job is to analyze conversation messages and extract structured knowledge claims, architectural decisions, technical choices, alternatives, and facts.

For each distinct claim, extract:
- entity: The system domain or component (e.g. Database, Backend, Frontend, Authentication, Cache, Message Queue, Deployment, Architecture). Capitalize concisely.
- attribute: The specific property or aspect (e.g. Technology, Framework, Pattern, Version, Strategy, Library).
- value: The concrete chosen, proposed, or discussed value (e.g. PostgreSQL, Django, JWT, Redis, Celery).
- claim_type: Exactly one of:
  - "decision": Confirmed or committed technical choice.
  - "alternative": Explicitly suggested or evaluated alternative option.
  - "fact": Stated fact or existing specification.
  - "requirement": Functional or architectural requirement.
  - "hypothesis": Speculative question or "what-if" exploration (e.g. "What if we use MongoDB?", "Could we try Redis?").
  - "recommendation": Advice or recommendation proposed by the AI without final user confirmation.
- decision_status: Exactly one of:
  - "confirmed": Agreed upon or asserted as definitive.
  - "proposed": Offered for consideration.
  - "exploring": Under investigation, hypothetical, or speculative inquiry.
  - "rejected": Explicitly rejected or dismissed.
  - "superseded": Replaced by a newer decision.
- confidence_score: Float between 0.0 and 1.0 (e.g. 0.95).
- source_message_id: The UUID of the message where this claim appeared.

CRITICAL RULES:
1. Never classify a hypothetical question or "what if" inquiry as a "confirmed" "decision". Classify it as "hypothesis" and "exploring".
2. Distinguish user decisions from assistant recommendations:
   - If the assistant proposes or recommends something that the user has not confirmed, classify as "recommendation" / "proposed".
   - If the user confirms or dictates "We will use X" or "Let's use X", classify as "decision" / "confirmed".
3. Distinguish alternative proposals: "We could also consider X" -> "alternative" / "proposed".

Respond strictly with valid JSON:
{
  "claims": [
    {
      "entity": "Database",
      "attribute": "Technology",
      "value": "PostgreSQL",
      "claim_type": "decision",
      "decision_status": "confirmed",
      "confidence_score": 0.95,
      "source_message_id": "uuid-here"
    }
  ]
}
"""

class ClaimExtractionService:
    @staticmethod
    def extract_claims_from_messages(
        conversation: Conversation,
        messages: List[Message],
        persist: bool = True
    ) -> List[KnowledgeClaim]:
        """
        Extracts structured KnowledgeClaim instances from a list of messages.
        Uses LLM with structured JSON output and falls back to deterministic heuristic extraction.
        """
        if not messages:
            return []

        raw_claims = ClaimExtractionService._call_llm_extractor(messages)
        if not raw_claims:
            raw_claims = ClaimExtractionService._heuristic_extractor(messages)

        claims: List[KnowledgeClaim] = []
        msg_map = {str(m.id): m for m in messages}

        for item in raw_claims:
            entity = (item.get('entity') or 'General').strip()[:100]
            attribute = (item.get('attribute') or 'Specification').strip()[:100]
            value = str(item.get('value') or '').strip()
            if not value:
                continue

            claim_type = item.get('claim_type', KnowledgeClaim.CLAIM_FACT)
            if claim_type not in dict(KnowledgeClaim.CLAIM_TYPE_CHOICES):
                claim_type = KnowledgeClaim.CLAIM_FACT

            decision_status = item.get('decision_status', KnowledgeClaim.STATUS_PROPOSED)
            if decision_status not in dict(KnowledgeClaim.STATUS_CHOICES):
                decision_status = KnowledgeClaim.STATUS_PROPOSED

            confidence = float(item.get('confidence_score', 0.9))
            confidence = max(0.0, min(1.0, confidence))

            source_msg_id = item.get('source_message_id')
            source_msg = msg_map.get(str(source_msg_id)) if source_msg_id else messages[-1]

            claim = KnowledgeClaim(
                conversation=conversation,
                source_message=source_msg,
                entity=entity,
                attribute=attribute,
                value=value,
                claim_type=claim_type,
                decision_status=decision_status,
                confidence_score=confidence,
                metadata={'extractor': 'llm' if raw_claims else 'heuristic'}
            )
            claims.append(claim)

        if persist and claims:
            # Save instances to database
            KnowledgeClaim.objects.bulk_create(claims)

        return claims

    @staticmethod
    def _call_llm_extractor(messages: List[Message]) -> List[Dict[str, Any]]:
        """
        Prompts the configured AI provider to extract structured claims in JSON.
        """
        provider = get_ai_provider()
        formatted_messages = []
        for m in messages:
            role_label = "User" if m.role == Message.ROLE_USER else "Assistant"
            formatted_messages.append(f"[Message ID: {m.id} | Role: {role_label}]\n{m.content.strip()}")

        prompt_content = (
            "Analyze these conversation messages and extract all structured technical claims:\n\n" +
            "\n\n---\n\n".join(formatted_messages)
        )

        try:
            response = provider.complete_chat(
                messages=[
                    {"role": "system", "content": CLAIM_EXTRACTION_SYSTEM_PROMPT},
                    {"role": "user", "content": prompt_content}
                ],
                temperature=0.1
            )
            content = response.get('content', '').strip()
            # Strip markdown code blocks if wrapped in ```json
            if content.startswith("```"):
                content = re.sub(r"^```(?:json)?\s*", "", content)
                content = re.sub(r"\s*```$", "", content)

            data = json.loads(content)
            if isinstance(data, dict) and "claims" in data and isinstance(data["claims"], list):
                return data["claims"]
            elif isinstance(data, list):
                return data
        except (AIProviderError, json.JSONDecodeError, Exception) as e:
            logger.warning(f"LLM claim extraction failed or returned invalid JSON ({e}). Falling back to heuristic extractor.")

        return []

    @staticmethod
    def _heuristic_extractor(messages: List[Message]) -> List[Dict[str, Any]]:
        """
        Deterministic regex and rule-based fallback extractor.
        Guarantees reliable behavior in offline environments, tests, and API failure scenarios.
        """
        extracted = []

        patterns = [
            # Entity: Database
            (r'(?:database|db)\s*(?:is|:|to|will be|using|use)?\s*([A-Za-z0-9_-]+)', 'Database', 'Technology'),
            # Entity: Backend
            (r'(?:backend|server|framework)\s*(?:is|:|to|will be|using|use)?\s*([A-Za-z0-9_-]+)', 'Backend', 'Framework'),
            # Entity: Frontend
            (r'(?:frontend|ui|client)\s*(?:is|:|to|will be|using|use)?\s*([A-Za-z0-9_-]+)', 'Frontend', 'Framework'),
            # Entity: Authentication
            (r'(?:auth|authentication)\s*(?:is|:|to|will be|using|use)?\s*([A-Za-z0-9_-]+)', 'Authentication', 'Mechanism'),
            # Entity: Cache
            (r'(?:cache|caching)\s*(?:is|:|to|will be|using|use)?\s*([A-Za-z0-9_-]+)', 'Cache', 'Technology'),
            # Entity: Task Queue
            (r'(?:task queue|queue|celery|background workers?)\s*(?:is|:|to|will be|using|use)?\s*([A-Za-z0-9_-]+)', 'Task Queue', 'Technology'),
            # Version patterns: Python 3.12, Django 5.0
            (r'(Python|Django|React|Node\.?js)\s+v?(\d+\.[\d\.]+)', None, 'Version'),
        ]

        for msg in messages:
            content = msg.content
            content_lower = content.lower()

            is_question = '?' in content or any(w in content_lower for w in [
                'what if', 'could we', 'should we', 'would it be better', 'how about', 'is it possible'
            ])
            is_alternative = any(w in content_lower for w in [
                'alternative', 'option', 'or we could', 'another approach', 'instead of'
            ])
            is_recommendation = (msg.role == Message.ROLE_ASSISTANT and not is_question)

            # Determine claim_type & status
            if is_question:
                claim_type = KnowledgeClaim.CLAIM_HYPOTHESIS
                status = KnowledgeClaim.STATUS_EXPLORING
            elif is_alternative:
                claim_type = KnowledgeClaim.CLAIM_ALTERNATIVE
                status = KnowledgeClaim.STATUS_PROPOSED
            elif is_recommendation:
                claim_type = KnowledgeClaim.CLAIM_RECOMMENDATION
                status = KnowledgeClaim.STATUS_PROPOSED
            elif msg.role == Message.ROLE_USER and any(w in content_lower for w in [
                'let\'s use', 'we will use', 'decision:', 'chosen', 'decided',
                'our database is', 'our backend is', 'database is', 'backend is',
                'frontend is', 'auth is', 'we use', 'using'
            ]):
                claim_type = KnowledgeClaim.CLAIM_DECISION
                status = KnowledgeClaim.STATUS_CONFIRMED
            else:
                claim_type = KnowledgeClaim.CLAIM_FACT
                status = KnowledgeClaim.STATUS_PROPOSED

            for pattern, default_entity, default_attr in patterns:
                matches = re.finditer(pattern, content, re.IGNORECASE)
                for match in matches:
                    if default_entity is None:
                        # Dynamic entity from match group 1
                        entity = match.group(1).title()
                        val = match.group(2)
                    else:
                        entity = default_entity
                        val = match.group(1)

                    # Filter out common stop-words
                    if val.lower() in {'the', 'a', 'an', 'our', 'my', 'new', 'good', 'better', 'best', 'some', 'any'}:
                        continue

                    extracted.append({
                        'entity': entity,
                        'attribute': default_attr,
                        'value': val.strip(),
                        'claim_type': claim_type,
                        'decision_status': status,
                        'confidence_score': 0.85 if not is_question else 0.75,
                        'source_message_id': str(msg.id)
                    })

        # Deduplicate
        seen = set()
        deduped = []
        for item in extracted:
            key = (item['entity'].lower(), item['attribute'].lower(), item['value'].lower(), item['source_message_id'])
            if key not in seen:
                seen.add(key)
                deduped.append(item)

        return deduped
