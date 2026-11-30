import logging
from typing import List, Dict, Any, Tuple, Optional
from django.db.models import Max
from conversations.models import Conversation
from conversation_messages.models import Message
from merging.models import KnowledgeClaim, MergeConflict, ContextArtifact
from .claim_extraction import ClaimExtractionService
from .conflict_detection import ConflictDetectionService
from .conflict_resolution import ConflictResolutionService

logger = logging.getLogger(__name__)

class MergeAnalysisService:
    @staticmethod
    def get_or_extract_main_claims(main_conv: Conversation) -> List[KnowledgeClaim]:
        """
        Retrieves existing KnowledgeClaim instances for the main conversation.
        If none exist yet, extracts them from the main conversation's messages and active artifacts.
        """
        existing_claims = list(main_conv.knowledge_claims.all())
        if existing_claims:
            return existing_claims

        main_messages = list(main_conv.messages.order_by('sequence_number'))
        extracted = ClaimExtractionService.extract_claims_from_messages(
            conversation=main_conv,
            messages=main_messages,
            persist=True
        )
        return extracted

    @staticmethod
    def analyze_merge(
        main_conv: Conversation,
        side_conv: Conversation,
        selected_messages: List[Message],
        persist_claims: bool = True
    ) -> Dict[str, Any]:
        """
        Performs full end-to-end conflict analysis for a proposed selective merge.
        Returns categorized claims, candidate conflicts, and preview metadata.
        """
        # 1. Retrieve or extract main claims
        main_claims = MergeAnalysisService.get_or_extract_main_claims(main_conv)

        # 2. Extract claims from selected side messages
        side_claims = ClaimExtractionService.extract_claims_from_messages(
            conversation=side_conv,
            messages=selected_messages,
            persist=persist_claims
        )

        # 3. Detect conflicts between main and side claims
        analysis_items = ConflictDetectionService.detect_conflicts(main_claims, side_claims)

        # 4. Group results
        conflicts = []
        compatible_additions = []
        alternatives = []
        unresolved = []

        for item in analysis_items:
            cls_type = item['classification']
            if item.get('requires_resolution'):
                conflicts.append(item)
            elif cls_type == MergeConflict.CLASS_COMPATIBLE_ADDITION:
                compatible_additions.append(item)
            elif cls_type in [MergeConflict.CLASS_ALTERNATIVE_PROPOSAL, MergeConflict.CLASS_HYPOTHETICAL_STATEMENT]:
                alternatives.append(item)
            elif cls_type == MergeConflict.CLASS_UNRESOLVED_DECISION:
                unresolved.append(item)
            else:
                compatible_additions.append(item)

        # 5. Format conflict output representations
        def serialize_claim(claim: Optional[KnowledgeClaim]):
            if not claim:
                return None
            return {
                'id': str(claim.id),
                'entity': claim.entity,
                'attribute': claim.attribute,
                'value': claim.value,
                'claim_type': claim.claim_type,
                'decision_status': claim.decision_status,
                'confidence_score': claim.confidence_score,
                'source_message_id': str(claim.source_message_id) if claim.source_message_id else None
            }

        def serialize_item(idx: int, item: Dict[str, Any], is_conflict: bool = False):
            sc = item['side_claim']
            mc = item.get('main_claim')
            entity = sc.entity if sc else (mc.entity if mc else 'General')
            attribute = sc.attribute if sc else (mc.attribute if mc else 'Property')
            main_val = mc.value if mc else 'Baseline'
            side_val = sc.value if sc else 'Side exploration'
            desc = item.get('description', '')

            ai_rec = None
            if is_conflict:
                try:
                    ai_rec = ConflictResolutionService.generate_ai_decision(
                        entity=entity,
                        attribute=attribute,
                        main_value=main_val,
                        side_value=side_val,
                        description=desc
                    )
                except Exception as ex:
                    logger.warning(f"Failed to generate AI recommendation for conflict {idx}: {ex}")
                    ai_rec = {
                        "action": "accept_side",
                        "chosen_option": "side",
                        "chosen_value": side_val,
                        "decision_title": f"Use side conversation ({side_val})",
                        "rationale": f"The side exploration '{side_val}' introduces the latest specialized approach for {entity}.",
                        "custom_resolution_text": f"Adopt {side_val} for {entity} [{attribute}]."
                    }

            return {
                'id': f"conflict-{idx}",
                'entity': entity,
                'attribute': attribute,
                'main_claim': serialize_claim(mc),
                'side_claim': serialize_claim(sc),
                'classification': item['classification'],
                'confidence': item['confidence'],
                'description': item['description'],
                'requires_resolution': item.get('requires_resolution', False),
                'ai_recommendation': ai_rec
            }

        serialized_conflicts = [serialize_item(idx, item, is_conflict=True) for idx, item in enumerate(conflicts)]
        serialized_compatibles = [serialize_item(idx, item) for idx, item in enumerate(compatible_additions)]
        serialized_alternatives = [serialize_item(idx, item) for idx, item in enumerate(alternatives)]
        serialized_unresolved = [serialize_item(idx, item) for idx, item in enumerate(unresolved)]

        # Calculate next version
        max_ver = ContextArtifact.objects.filter(
            target_conversation=main_conv
        ).aggregate(Max('version'))['version__max'] or 0
        next_ver = max_ver + 1

        # Synthesize tentative preview patch (with pending resolutions or raw messages)
        proposed_content = ConflictResolutionService.synthesize_resolved_patch(
            main_conv=main_conv,
            side_conv=side_conv,
            messages=selected_messages,
            conflicts=[],
            compatible_claims=compatible_additions,
            version=next_ver
        )

        return {
            'main_conversation_id': str(main_conv.id),
            'main_conversation_title': main_conv.title,
            'side_conversation_id': str(side_conv.id),
            'side_conversation_title': side_conv.title,
            'version': next_ver,
            'selected_messages_count': len(selected_messages),
            'has_conflicts': len(conflicts) > 0,
            'conflicts_count': len(conflicts),
            'conflicts': serialized_conflicts,
            'compatible_additions': serialized_compatibles,
            'alternatives': serialized_alternatives,
            'unresolved': serialized_unresolved,
            'side_claims': [serialize_claim(c) for c in side_claims],
            'main_claims': [serialize_claim(c) for c in main_claims],
            'proposed_content': proposed_content,
            'status': 'previewed'
        }
