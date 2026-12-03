from typing import List, Optional, Tuple, Dict, Any
from django.db import transaction
from django.db.models import Max
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from conversations.models import Conversation
from conversation_messages.models import Message
from merging.models import MergeOperation, MergeItem, ContextArtifact, KnowledgeClaim, MergeConflict
from .claim_extraction import ClaimExtractionService
from .conflict_detection import ConflictDetectionService
from .conflict_resolution import ConflictResolutionService
from .merge_analysis import MergeAnalysisService

class MergeService:
    @staticmethod
    def validate_merge_request(
        user,
        main_conversation_id: str,
        side_conversation_id: str,
        selected_message_ids: List[str]
    ) -> Tuple[Conversation, Conversation, List[Message]]:
        """
        Validates ownership, branch relationship, non-empty selection,
        and ensures every selected message belongs to the specified side branch.
        """
        # 1. Validate Target (Main) Conversation
        try:
            main_conv = Conversation.objects.get(id=main_conversation_id)
        except (Conversation.DoesNotExist, ValueError):
            raise NotFound("Target main conversation not found.")

        if main_conv.user != user:
            raise PermissionDenied("You do not have permission to access the target conversation.")

        # 2. Validate Source (Side) Conversation
        try:
            side_conv = Conversation.objects.get(id=side_conversation_id)
        except (Conversation.DoesNotExist, ValueError):
            raise NotFound("Source side conversation not found.")

        if side_conv.user != user:
            raise PermissionDenied("You do not have permission to access the source conversation.")

        # 3. Validate Parent-Child Relationship
        if side_conv.parent_id != main_conv.id:
            raise ValidationError({
                "side_conversation_id": "The specified side conversation is not a branch of the target main conversation."
            })

        # 4. Validate Selected Message IDs
        if not selected_message_ids or not isinstance(selected_message_ids, list):
            raise ValidationError({
                "selected_message_ids": "At least one message must be selected to merge."
            })

        unique_selected_ids = list(dict.fromkeys(str(mid) for mid in selected_message_ids if mid))

        # Retrieve messages belonging to the side branch
        found_messages = list(
            Message.objects.filter(
                id__in=unique_selected_ids,
                conversation=side_conv
            ).order_by('sequence_number')
        )

        if len(found_messages) != len(unique_selected_ids):
            found_ids = {str(m.id) for m in found_messages}
            missing_ids = [mid for mid in unique_selected_ids if mid not in found_ids]
            raise ValidationError({
                "selected_message_ids": f"Messages {missing_ids} do not belong to the specified side branch."
            })

        return main_conv, side_conv, found_messages

    @staticmethod
    def format_patch_content(side_conv: Conversation, messages: List[Message], version: int) -> str:
        """
        Synthesizes selected messages into a structured, readable context patch.
        """
        lines = [f"### [Context Artifact v{version} — Synthesized from Branch: \"{side_conv.title}\"]"]
        for msg in messages:
            role_label = "User" if msg.role == Message.ROLE_USER else "AI Specialist"
            lines.append(f"- **{role_label}**: {msg.content.strip()}")
        return "\n\n".join(lines)

    @staticmethod
    def generate_preview(
        user,
        main_conversation_id: str,
        side_conversation_id: str,
        selected_message_ids: List[str],
        title: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Generates a non-committed merge preview and proposed patch with conflict analysis.
        """
        main_conv, side_conv, messages = MergeService.validate_merge_request(
            user=user,
            main_conversation_id=main_conversation_id,
            side_conversation_id=side_conversation_id,
            selected_message_ids=selected_message_ids
        )

        # Run intelligent conflict analysis
        analysis = MergeAnalysisService.analyze_merge(
            main_conv=main_conv,
            side_conv=side_conv,
            selected_messages=messages,
            persist_claims=True
        )

        preview_items = [
            {
                'id': str(m.id),
                'role': m.role,
                'content': m.content,
                'sequence_number': m.sequence_number,
                'created_at': m.created_at
            }
            for m in messages
        ]

        analysis['title'] = title or f"Merge from \"{side_conv.title}\""
        analysis['selected_messages'] = preview_items
        return analysis

    @staticmethod
    def commit_merge(
        user,
        main_conversation_id: str,
        side_conversation_id: str,
        selected_message_ids: List[str],
        title: Optional[str] = None,
        custom_content: Optional[str] = None,
        resolutions: Optional[List[Dict[str, Any]]] = None
    ) -> Tuple[MergeOperation, ContextArtifact]:
        """
        Atomically commits the approved merge:
        - Validates conflicts and ensures user resolutions are supplied when conflicts exist.
        - Creates MergeOperation, MergeItems, MergeConflicts, and ContextArtifact.
        - Guarantees source message and transcript immutability.
        """
        main_conv, side_conv, messages = MergeService.validate_merge_request(
            user=user,
            main_conversation_id=main_conversation_id,
            side_conversation_id=side_conversation_id,
            selected_message_ids=selected_message_ids
        )

        source_refs = [str(m.id) for m in messages]

        # 1. Run conflict analysis
        analysis = MergeAnalysisService.analyze_merge(
            main_conv=main_conv,
            side_conv=side_conv,
            selected_messages=messages,
            persist_claims=True
        )

        detected_conflicts = analysis.get('conflicts', [])
        resolutions = resolutions or []

        # If conflicts exist, verify that user provided explicit resolution actions
        if detected_conflicts and not resolutions:
            raise ValidationError({
                "conflicts": "Meaningful conflicts detected between side exploration and main conversation. Explicit user resolution is required before merging.",
                "conflict_details": detected_conflicts
            })

        # Map user resolutions by index or entity/attribute or conflict id
        user_res_map: Dict[str, Dict[str, Any]] = {}
        for r in resolutions:
            # Can be indexed by 'conflict_id' (e.g. 'conflict-0') or by entity.attribute
            cid = str(r.get('conflict_id') or r.get('id') or '')
            if cid:
                user_res_map[cid] = r
            entity = (r.get('entity') or '').strip().lower()
            attr = (r.get('attribute') or '').strip().lower()
            if entity and attr:
                user_res_map[f"{entity}.{attr}"] = r

        with transaction.atomic():
            # Idempotency protection
            existing = ContextArtifact.objects.filter(
                target_conversation=main_conv,
                source_conversation=side_conv,
                source_message_references=source_refs,
                status=ContextArtifact.STATUS_ACTIVE
            ).first()
            if existing and existing.merge_operation:
                return existing.merge_operation, existing

            max_ver = ContextArtifact.objects.filter(
                target_conversation=main_conv
            ).aggregate(Max('version'))['version__max'] or 0
            next_ver = max_ver + 1

            merge_title = title or f"Merge from \"{side_conv.title}\""

            # 2. Create MergeOperation
            merge_op = MergeOperation.objects.create(
                source_conversation=side_conv,
                target_conversation=main_conv,
                created_by=user,
                status=MergeOperation.STATUS_APPROVED,
                version=next_ver,
                title=merge_title,
                metadata={
                    'approved_by': str(user.id),
                    'message_count': len(messages),
                    'conflicts_count': len(detected_conflicts)
                }
            )

            # 3. Create MergeItem records (frozen snapshots)
            for idx, msg in enumerate(messages):
                MergeItem.objects.create(
                    merge_operation=merge_op,
                    source_message=msg,
                    selected_role=msg.role,
                    selected_content_snapshot=msg.content,
                    action=MergeItem.ACTION_INCLUDE,
                    order=idx
                )

            # 4. Create and record MergeConflict instances
            conflict_instances: List[MergeConflict] = []
            for idx, c_data in enumerate(detected_conflicts):
                cid_key = c_data.get('id') or f"conflict-{idx}"
                ent_key = f"{(c_data.get('entity') or '').strip().lower()}.{(c_data.get('attribute') or '').strip().lower()}"

                user_res = user_res_map.get(cid_key) or user_res_map.get(ent_key) or {}
                action = user_res.get('action') or user_res.get('resolution_action') or MergeConflict.RESOLUTION_KEEP_BOTH
                custom_text = user_res.get('custom_resolution_text', '') or user_res.get('custom_text', '')

                # Retrieve KnowledgeClaim objects
                sc_id = c_data.get('side_claim', {}).get('id') if c_data.get('side_claim') else None
                mc_id = c_data.get('main_claim', {}).get('id') if c_data.get('main_claim') else None

                sc_obj = KnowledgeClaim.objects.filter(id=sc_id).first() if sc_id else None
                mc_obj = KnowledgeClaim.objects.filter(id=mc_id).first() if mc_id else None

                if not sc_obj and c_data.get('side_claim'):
                    sc_dict = c_data['side_claim']
                    sc_obj = KnowledgeClaim.objects.create(
                        conversation=side_conv,
                        entity=sc_dict.get('entity', 'General'),
                        attribute=sc_dict.get('attribute', 'Specification'),
                        value=sc_dict.get('value', ''),
                        claim_type=sc_dict.get('claim_type', KnowledgeClaim.CLAIM_DECISION),
                        decision_status=sc_dict.get('decision_status', KnowledgeClaim.STATUS_PROPOSED)
                    )

                if not mc_obj and c_data.get('main_claim'):
                    mc_dict = c_data['main_claim']
                    mc_obj = KnowledgeClaim.objects.create(
                        conversation=main_conv,
                        entity=mc_dict.get('entity', 'General'),
                        attribute=mc_dict.get('attribute', 'Specification'),
                        value=mc_dict.get('value', ''),
                        claim_type=mc_dict.get('claim_type', KnowledgeClaim.CLAIM_DECISION),
                        decision_status=mc_dict.get('decision_status', KnowledgeClaim.STATUS_CONFIRMED)
                    )

                if sc_obj:
                    conflict_instance = MergeConflict.objects.create(
                        merge_operation=merge_op,
                        main_claim=mc_obj,
                        side_claim=sc_obj,
                        classification=c_data.get('classification', MergeConflict.CLASS_CONFLICTING_TECHNICAL_DECISION),
                        description=c_data.get('description', ''),
                        confidence=c_data.get('confidence', 0.9),
                        resolution_action=action,
                        custom_resolution_text=custom_text,
                        resolved_by=user,
                        resolved_at=merge_op.created_at
                    )
                    conflict_instances.append(conflict_instance)

            # 5. Synthesize ContextArtifact patch incorporating resolutions
            if custom_content:
                artifact_content = custom_content
            else:
                artifact_content = ConflictResolutionService.synthesize_resolved_patch(
                    main_conv=main_conv,
                    side_conv=side_conv,
                    messages=messages,
                    conflicts=conflict_instances,
                    compatible_claims=analysis.get('compatible_additions', []),
                    version=next_ver
                )

            # 6. Create ContextArtifact
            artifact = ContextArtifact.objects.create(
                target_conversation=main_conv,
                source_conversation=side_conv,
                merge_operation=merge_op,
                artifact_type=ContextArtifact.TYPE_MERGE_PATCH,
                content=artifact_content,
                source_message_references=source_refs,
                version=next_ver,
                status=ContextArtifact.STATUS_ACTIVE,
                metadata={
                    'source_branch_title': side_conv.title,
                    'item_count': len(messages),
                    'resolved_conflicts_count': len(conflict_instances)
                }
            )

            # Touch target conversation updated_at
            main_conv.save(update_fields=['updated_at'])

            return merge_op, artifact

    @staticmethod
    def rollback_merge(user, merge_operation_id: str) -> MergeOperation:
        """
        Rolls back an approved merge operation and marks its ContextArtifact rolled back.
        """
        try:
            merge_op = MergeOperation.objects.select_related('target_conversation', 'artifact').get(
                id=merge_operation_id
            )
        except (MergeOperation.DoesNotExist, ValueError):
            raise NotFound("Merge operation not found.")

        if merge_op.target_conversation.user != user:
            raise PermissionDenied("You do not have permission to modify this merge operation.")

        with transaction.atomic():
            merge_op.status = MergeOperation.STATUS_ROLLED_BACK
            merge_op.save(update_fields=['status', 'updated_at'])

            if hasattr(merge_op, 'artifact') and merge_op.artifact:
                merge_op.artifact.status = ContextArtifact.STATUS_ROLLED_BACK
                merge_op.artifact.save(update_fields=['status', 'updated_at'])

            # Touch target conversation updated_at
            merge_op.target_conversation.save(update_fields=['updated_at'])

        return merge_op
