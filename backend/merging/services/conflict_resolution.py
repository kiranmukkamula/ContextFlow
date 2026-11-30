import json
import re
import logging
from typing import List, Dict, Any, Optional
from conversations.models import Conversation
from conversation_messages.models import Message
from merging.models import KnowledgeClaim, MergeConflict

logger = logging.getLogger(__name__)

class ConflictResolutionService:
    @staticmethod
    def generate_ai_decision(
        entity: str,
        attribute: str,
        main_value: str,
        side_value: str,
        description: str = "",
        context_hint: str = ""
    ) -> Dict[str, Any]:
        """
        Uses the active AI Provider (Gemini Flash) to evaluate conflicting choices:
        e.g. Main (MongoDB) vs Side (PostgreSQL).
        Returns a structured decision:
            - action: 'accept_side' | 'keep_main' | 'custom'
            - chosen_option: 'side' | 'main' | 'hybrid'
            - decision_title: Clear human readable decision, e.g. "Use side conversation (PostgreSQL)"
            - chosen_value: e.g. "PostgreSQL"
            - rationale: Detailed 1-2 sentence architectural justification
            - custom_resolution_text: Recommended resolution text
        """
        prompt = (
            f"You are an expert software architect evaluating two conflicting architectural decisions:\n\n"
            f"- Entity: {entity}\n"
            f"- Attribute: {attribute}\n"
            f"- Main Conversation Choice (Baseline): \"{main_value}\"\n"
            f"- Side Exploration Choice (Proposed): \"{side_value}\"\n"
            f"- Context/Description: {description or 'Comparing baseline vs exploration'}\n\n"
            f"Analyze the technical tradeoffs and select the better approach for modern software development:\n"
            f"1. Choose whether to 'accept_side' (favor side exploration), 'keep_main' (favor established main baseline), or 'custom' (hybrid synthesis).\n"
            f"2. Provide a clear, professional 1-2 sentence rationale explaining why this choice is superior.\n\n"
            f"Respond STRICTLY in valid JSON with no markdown wrapping:\n"
            f"{{\n"
            f'  "action": "accept_side",\n'
            f'  "chosen_option": "side",\n'
            f'  "chosen_value": "{side_value}",\n'
            f'  "decision_title": "Use side conversation ({side_value})",\n'
            f'  "rationale": "<1-2 sentence concise architectural reason>",\n'
            f'  "custom_resolution_text": "<concise summary of adopted decision>"\n'
            f"}}"
        )

        try:
            from ai.services.chat_service import get_ai_provider
            provider = get_ai_provider()
            response = provider.complete_chat(
                messages=[
                    {"role": "system", "content": "You are a pragmatic, authoritative principal software architect. You resolve tech stack merge conflicts objectively based on scalability, developer experience, and maintainability. Respond in raw JSON."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.2
            )
            raw_content = response.get('content', '').strip()
            if raw_content.startswith("```"):
                raw_content = re.sub(r"^```(?:json)?\s*", "", raw_content)
                raw_content = re.sub(r"\s*```$", "", raw_content)
            data = json.loads(raw_content)

            # Sanity validate fields
            action = data.get('action') if data.get('action') in ['accept_side', 'keep_main', 'custom'] else 'accept_side'
            chosen_option = data.get('chosen_option') or ('side' if action == 'accept_side' else ('main' if action == 'keep_main' else 'hybrid'))
            chosen_value = data.get('chosen_value') or (side_value if action == 'accept_side' else main_value)
            decision_title = data.get('decision_title') or (f"Use side conversation ({side_value})" if action == 'accept_side' else f"Use main conversation ({main_value})")
            rationale = data.get('rationale') or f"The side exploration '{side_value}' represents the most recently evaluated and targeted approach for {entity}."
            custom_resolution_text = data.get('custom_resolution_text') or f"Adopt {chosen_value} for {entity} [{attribute}]."

            return {
                "action": action,
                "chosen_option": chosen_option,
                "chosen_value": chosen_value,
                "decision_title": decision_title,
                "rationale": rationale,
                "custom_resolution_text": custom_resolution_text
            }
        except Exception as e:
            logger.warning(f"AI Decision generation failed, falling back to deterministic heuristic: {e}")
            return {
                "action": "accept_side",
                "chosen_option": "side",
                "chosen_value": side_value,
                "decision_title": f"Use side conversation ({side_value})",
                "rationale": f"The side exploration choice '{side_value}' refines the architecture with modern patterns for {entity} ({attribute}).",
                "custom_resolution_text": f"Adopt {side_value} for {entity} [{attribute}]."
            }

    @staticmethod
    def apply_resolutions(
        conflicts: List[MergeConflict],
        resolutions_payload: List[Dict[str, Any]],
        user
    ) -> List[MergeConflict]:
        """
        Applies user-selected resolution strategies to the MergeConflict records.
        Validates resolution actions: keep_main, accept_side, keep_both, custom, defer.
        """
        res_by_id = {}
        for r in resolutions_payload:
            cid = str(r.get('conflict_id') or r.get('id') or '')
            if cid:
                res_by_id[cid] = r

        resolved_conflicts: List[MergeConflict] = []
        for conflict in conflicts:
            cid_str = str(conflict.id)
            user_res = res_by_id.get(cid_str)

            if user_res:
                action = user_res.get('action') or user_res.get('resolution_action')
                valid_actions = dict(MergeConflict.RESOLUTION_CHOICES)
                if action in valid_actions and action != MergeConflict.RESOLUTION_PENDING:
                    conflict.resolution_action = action
                    conflict.custom_resolution_text = user_res.get('custom_resolution_text', '') or user_res.get('custom_text', '')
                    conflict.resolved_by = user
                    conflict.save(update_fields=['resolution_action', 'custom_resolution_text', 'resolved_by', 'updated_at'])
            resolved_conflicts.append(conflict)

        return resolved_conflicts

    @staticmethod
    def synthesize_resolved_patch(
        main_conv: Conversation,
        side_conv: Conversation,
        messages: List[Message],
        conflicts: List[MergeConflict],
        compatible_claims: List[Dict[str, Any]],
        version: int
    ) -> str:
        """
        Synthesizes the final versioned ContextArtifact patch content.
        Incorporates:
        - Resolved decisions (Keep Main, Accept Side, Custom)
        - Documented alternatives (Keep Both)
        - Deferred open questions (Defer)
        - Compatible additions
        - Selected transcript provenance
        """
        sections = [
            f"### [Context Artifact v{version} — Resolved Synthesis from Branch: \"{side_conv.title}\"]"
        ]

        # 1. Resolved Decisions
        resolved_items = [c for c in conflicts if c.resolution_action != MergeConflict.RESOLUTION_PENDING]
        if resolved_items:
            decision_lines = ["#### Resolved Decisions & Choices:"]
            for c in resolved_items:
                sc: KnowledgeClaim = c.side_claim
                mc: Optional[KnowledgeClaim] = c.main_claim

                if c.resolution_action == MergeConflict.RESOLUTION_ACCEPT_SIDE:
                    prev_val = f" (replacing prior \"{mc.value}\")" if mc else ""
                    decision_lines.append(
                        f"- **{sc.entity} [{sc.attribute}]**: **Accepted Side Decision** -> **{sc.value}**{prev_val}."
                    )
                elif c.resolution_action == MergeConflict.RESOLUTION_KEEP_MAIN:
                    main_val = mc.value if mc else "Main baseline"
                    decision_lines.append(
                        f"- **{sc.entity} [{sc.attribute}]**: **Preserved Main Decision** -> **{main_val}** (Side exploration \"{sc.value}\" set aside)."
                    )
                elif c.resolution_action == MergeConflict.RESOLUTION_KEEP_BOTH:
                    main_val = mc.value if mc else "Main"
                    decision_lines.append(
                        f"- **{sc.entity} [{sc.attribute}]**: **Preserved Both as Options** -> Option A (Main): \"{main_val}\", Option B (Side): \"{sc.value}\"."
                    )
                elif c.resolution_action == MergeConflict.RESOLUTION_CUSTOM:
                    decision_lines.append(
                        f"- **{sc.entity} [{sc.attribute}]**: **Custom Resolution** -> {c.custom_resolution_text.strip()}."
                    )
                elif c.resolution_action == MergeConflict.RESOLUTION_DEFER:
                    main_val = mc.value if mc else "Main baseline"
                    decision_lines.append(
                        f"- **{sc.entity} [{sc.attribute}]**: **Deferred Decision** -> Remaining open: \"{main_val}\" vs \"{sc.value}\"."
                    )
            sections.append("\n".join(decision_lines))

        # 2. Compatible Additions
        if compatible_claims:
            add_lines = ["#### Approved Additions:"]
            seen_adds = set()
            for comp in compatible_claims:
                sc = comp.get('side_claim')
                if sc:
                    entity = sc.get('entity') if isinstance(sc, dict) else getattr(sc, 'entity', 'General')
                    attribute = sc.get('attribute') if isinstance(sc, dict) else getattr(sc, 'attribute', 'Property')
                    val = sc.get('value') if isinstance(sc, dict) else getattr(sc, 'value', '')
                    key = (str(entity).lower(), str(attribute).lower(), str(val).lower())
                    if key not in seen_adds:
                        seen_adds.add(key)
                        add_lines.append(f"- **{entity}**: Added {attribute} specification: \"{val}\".")
            if len(add_lines) > 1:
                sections.append("\n".join(add_lines))

        # 3. Source Message Provenance Transcript
        sections.append("#### Merged Message History (Chronological):")
        transcript_lines = []
        for msg in messages:
            role_label = "User" if msg.role == Message.ROLE_USER else "AI Specialist"
            clean_content = msg.content.strip()
            transcript_lines.append(f"- **{role_label}**: {clean_content}")
        sections.append("\n".join(transcript_lines))

        return "\n\n".join(sections)
