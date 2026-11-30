import json
import re
import logging
from typing import List, Dict, Any, Tuple, Optional
from merging.models import KnowledgeClaim, MergeConflict
from ai.services.chat_service import get_ai_provider
from ai.providers.base import AIProviderError

logger = logging.getLogger(__name__)

CONFLICT_CLASSIFICATION_SYSTEM_PROMPT = """You are an expert software architecture conflict detector.
You analyze technical claims from a main project conversation versus claims from a side exploration branch.

For each pair of comparing claims, classify their relationship into EXACTLY ONE of these 7 categories:
1. "direct_contradiction": Direct, mutually exclusive clash where both sides assert conflicting confirmed facts or decisions (e.g. "Database is MongoDB" vs "Database is PostgreSQL").
2. "conflicting_technical_decision": Conflicting architectural/tech choices where one side explores or proposes a replacement for an established decision.
3. "updated_or_outdated": A temporal or version upgrade/downgrade (e.g. Python 3.10 vs Python 3.13, or newer spec replacing older spec).
4. "alternative_proposal": A suggested or evaluated alternative option without claiming to overwrite the existing decision (e.g. "PostgreSQL is an alternative option").
5. "compatible_addition": Additive information, complementary components, or non-conflicting facts (e.g. Main uses Django, Side adds Redis for caching).
6. "hypothetical_statement": A speculative inquiry, question, or "what-if" scenario (e.g. "What if we switch databases?").
7. "unresolved_decision": An open question, benchmark pending, or undecided technical choice.

CRITICAL RULES:
- Do not classify every different suggestion as a contradiction.
- A hypothetical question must never be classified as a direct contradiction.
- Distinguish user confirmed decisions from assistant recommendations or alternatives.

Respond strictly in valid JSON:
{
  "classifications": [
    {
      "pair_id": 0,
      "classification": "conflicting_technical_decision",
      "confidence": 0.95,
      "description": "Main conversation confirmed MongoDB for database, while side branch explored PostgreSQL."
    }
  ]
}
"""

class ConflictDetectionService:
    # Synonym mappings for semantic entity/attribute normalization
    SYNONYM_MAP = {
        'db': 'database',
        'auth': 'authentication',
        'ui': 'frontend',
        'client': 'frontend',
        'server': 'backend',
        'queue': 'task queue',
        'caching': 'cache',
    }

    @classmethod
    def normalize_key(cls, entity: str, attribute: str) -> Tuple[str, str]:
        e = entity.strip().lower()
        a = attribute.strip().lower()
        e = cls.SYNONYM_MAP.get(e, e)
        a = cls.SYNONYM_MAP.get(a, a)
        return e, a

    @staticmethod
    def detect_conflicts(
        main_claims: List[KnowledgeClaim],
        side_claims: List[KnowledgeClaim]
    ) -> List[Dict[str, Any]]:
        """
        Analyzes side claims against main claims.
        Returns a list of conflict dictionaries containing:
        - main_claim: KnowledgeClaim or None
        - side_claim: KnowledgeClaim
        - classification: one of the 7 classification categories
        - confidence: float score
        - description: explanation of the relationship
        - requires_resolution: boolean (True for contradictions, technical decisions, outdated)
        """
        if not side_claims:
            return []

        # Index main claims by normalized (entity, attribute)
        main_claim_index: Dict[Tuple[str, str], List[KnowledgeClaim]] = {}
        for mc in main_claims:
            key = ConflictDetectionService.normalize_key(mc.entity, mc.attribute)
            main_claim_index.setdefault(key, []).append(mc)

        candidate_pairs: List[Dict[str, Any]] = []
        compatible_additions: List[Dict[str, Any]] = []

        for sc in side_claims:
            key = ConflictDetectionService.normalize_key(sc.entity, sc.attribute)
            matching_main = main_claim_index.get(key, [])

            if not matching_main:
                # No corresponding main claim for this entity/attribute -> Compatible addition
                compatible_additions.append({
                    'main_claim': None,
                    'side_claim': sc,
                    'classification': MergeConflict.CLASS_COMPATIBLE_ADDITION,
                    'confidence': 0.95,
                    'description': f"Introduces new specification for {sc.entity} ({sc.attribute}: {sc.value}).",
                    'requires_resolution': False
                })
                continue

            # Compare against each matching main claim
            for mc in matching_main:
                # If exact value match
                if sc.value.strip().lower() == mc.value.strip().lower():
                    # Same value -> Compatible / confirmed agreement
                    compatible_additions.append({
                        'main_claim': mc,
                        'side_claim': sc,
                        'classification': MergeConflict.CLASS_COMPATIBLE_ADDITION,
                        'confidence': 1.0,
                        'description': f"Consistent agreement on {mc.entity} {mc.attribute}: {mc.value}.",
                        'requires_resolution': False
                    })
                else:
                    candidate_pairs.append({
                        'main_claim': mc,
                        'side_claim': sc,
                    })

        # Classify candidate pairs (using LLM or fallback heuristics)
        classified_results = ConflictDetectionService._classify_candidate_pairs(candidate_pairs)
        return classified_results + compatible_additions

    @staticmethod
    def _classify_candidate_pairs(pairs: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        if not pairs:
            return []

        llm_results = ConflictDetectionService._call_llm_classifier(pairs)
        results = []

        for idx, pair in enumerate(pairs):
            mc: KnowledgeClaim = pair['main_claim']
            sc: KnowledgeClaim = pair['side_claim']

            classification_data = llm_results.get(idx)
            if classification_data:
                classification = classification_data['classification']
                confidence = classification_data['confidence']
                description = classification_data['description']
            else:
                classification, confidence, description = ConflictDetectionService._heuristic_classifier(mc, sc)

            requires_res = classification in {
                MergeConflict.CLASS_DIRECT_CONTRADICTION,
                MergeConflict.CLASS_CONFLICTING_TECHNICAL_DECISION,
                MergeConflict.CLASS_UPDATED_OR_OUTDATED
            }

            results.append({
                'main_claim': mc,
                'side_claim': sc,
                'classification': classification,
                'confidence': confidence,
                'description': description,
                'requires_resolution': requires_res
            })

        return results

    @staticmethod
    def _call_llm_classifier(pairs: List[Dict[str, Any]]) -> Dict[int, Dict[str, Any]]:
        """
        Prompts LLM to classify candidate pairs.
        """
        if not pairs:
            return {}

        provider = get_ai_provider()
        payload_pairs = []
        for idx, p in enumerate(pairs):
            mc: KnowledgeClaim = p['main_claim']
            sc: KnowledgeClaim = p['side_claim']
            payload_pairs.append({
                'pair_id': idx,
                'main_claim': {
                    'entity': mc.entity,
                    'attribute': mc.attribute,
                    'value': mc.value,
                    'claim_type': mc.claim_type,
                    'decision_status': mc.decision_status
                },
                'side_claim': {
                    'entity': sc.entity,
                    'attribute': sc.attribute,
                    'value': sc.value,
                    'claim_type': sc.claim_type,
                    'decision_status': sc.decision_status
                }
            })

        user_content = (
            "Analyze and classify these candidate claim pairs:\n\n" +
            json.dumps(payload_pairs, indent=2)
        )

        try:
            response = provider.complete_chat(
                messages=[
                    {"role": "system", "content": CONFLICT_CLASSIFICATION_SYSTEM_PROMPT},
                    {"role": "user", "content": user_content}
                ],
                temperature=0.1
            )
            content = response.get('content', '').strip()
            if content.startswith("```"):
                content = re.sub(r"^```(?:json)?\s*", "", content)
                content = re.sub(r"\s*```$", "", content)

            data = json.loads(content)
            classifications = data.get("classifications", [])
            valid_choices = dict(MergeConflict.CLASSIFICATION_CHOICES)

            result_map = {}
            for item in classifications:
                pid = item.get('pair_id')
                cls_name = item.get('classification')
                if pid is not None and cls_name in valid_choices:
                    result_map[int(pid)] = {
                        'classification': cls_name,
                        'confidence': float(item.get('confidence', 0.9)),
                        'description': item.get('description', '')
                    }
            return result_map
        except (AIProviderError, json.JSONDecodeError, Exception) as e:
            logger.warning(f"LLM conflict classifier failed ({e}). Using deterministic heuristics.")
            return {}

    @staticmethod
    def _heuristic_classifier(
        mc: KnowledgeClaim,
        sc: KnowledgeClaim
    ) -> Tuple[str, float, str]:
        """
        Deterministic classification rules when LLM is unavailable or for unit tests.
        """
        # 1. Hypothetical Statement
        if sc.claim_type == KnowledgeClaim.CLAIM_HYPOTHESIS or sc.decision_status == KnowledgeClaim.STATUS_EXPLORING:
            return (
                MergeConflict.CLASS_HYPOTHETICAL_STATEMENT,
                0.90,
                f"Side conversation explored hypothetical question for {sc.entity}: \"{sc.value}\" vs main \"{mc.value}\"."
            )

        # 2. Alternative Proposal
        if sc.claim_type == KnowledgeClaim.CLAIM_ALTERNATIVE or sc.claim_type == KnowledgeClaim.CLAIM_RECOMMENDATION:
            return (
                MergeConflict.CLASS_ALTERNATIVE_PROPOSAL,
                0.88,
                f"Side conversation proposed \"{sc.value}\" as an alternative for {sc.entity} ({mc.value} in main)."
            )

        # 3. Updated or Outdated Information
        # Check if attribute relates to version or numbers
        if 'version' in mc.attribute.lower() or 'version' in sc.attribute.lower() or re.match(r'^\d+(\.\d+)*$', mc.value) or re.match(r'^\d+(\.\d+)*$', sc.value):
            return (
                MergeConflict.CLASS_UPDATED_OR_OUTDATED,
                0.92,
                f"Version discrepancy detected for {mc.entity}: {mc.value} in main vs {sc.value} in side."
            )

        # 4. Direct Contradiction
        # Both are confirmed decisions or stated facts for the same entity/attribute with different values
        if (mc.decision_status == KnowledgeClaim.STATUS_CONFIRMED and
            sc.decision_status == KnowledgeClaim.STATUS_CONFIRMED and
            mc.claim_type in [KnowledgeClaim.CLAIM_DECISION, KnowledgeClaim.CLAIM_FACT] and
            sc.claim_type in [KnowledgeClaim.CLAIM_DECISION, KnowledgeClaim.CLAIM_FACT]):
            return (
                MergeConflict.CLASS_DIRECT_CONTRADICTION,
                0.95,
                f"Direct contradiction on {mc.entity} {mc.attribute}: Main asserts \"{mc.value}\", but side asserts \"{sc.value}\"."
            )

        # 5. Conflicting Technical Decision
        # One or both are technical decisions, or divergent values on the same technical entity
        if (mc.claim_type == KnowledgeClaim.CLAIM_DECISION or
            sc.claim_type == KnowledgeClaim.CLAIM_DECISION or
            mc.claim_type == KnowledgeClaim.CLAIM_FACT or
            sc.claim_type == KnowledgeClaim.CLAIM_FACT or
            mc.value.strip().lower() != sc.value.strip().lower()):
            return (
                MergeConflict.CLASS_CONFLICTING_TECHNICAL_DECISION,
                0.90,
                f"Conflicting technical choices for {mc.entity} {mc.attribute}: Main \"{mc.value}\" vs Side \"{sc.value}\"."
            )

        # 6. Unresolved Decision
        if mc.decision_status == KnowledgeClaim.STATUS_REJECTED or sc.decision_status == KnowledgeClaim.STATUS_REJECTED:
            return (
                MergeConflict.CLASS_UNRESOLVED_DECISION,
                0.85,
                f"Status mismatch on {mc.entity}: Main status \"{mc.decision_status}\" vs Side status \"{sc.decision_status}\"."
            )

        # Default fallback
        return (
            MergeConflict.CLASS_ALTERNATIVE_PROPOSAL,
            0.80,
            f"Divergent specification for {mc.entity} {mc.attribute}: \"{mc.value}\" vs \"{sc.value}\"."
        )
