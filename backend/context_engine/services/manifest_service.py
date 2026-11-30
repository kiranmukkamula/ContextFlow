import logging
from typing import Dict, Any, Optional, List
from django.utils import timezone
from django.db import transaction
from conversations.models import Conversation
from conversation_messages.models import Message
from context_engine.models import ContextManifest, ContextManifestItem

logger = logging.getLogger(__name__)

class ManifestService:
    @staticmethod
    def create_pending_manifest(
        conversation: Conversation,
        selection_result: Dict[str, Any],
        provider: str,
        model: str,
        raw_prompt_payload: List[Dict[str, str]],
        reserved_output_tokens: int = 2048
    ) -> ContextManifest:
        """
        Creates an auditable ContextManifest record before dispatching the request to the AI provider.
        Records exact selections, token counts, and creates item breakdowns.
        """
        selection_reasons = {}
        for mid, state in selection_result.get('message_states', {}).items():
            selection_reasons[mid] = state.get('reason', '')

        with transaction.atomic():
            manifest = ContextManifest.objects.create(
                conversation=conversation,
                provider=provider,
                model=model,
                input_token_budget=selection_result.get('input_budget', 6000),
                actual_input_tokens=selection_result.get('total_input_tokens', 0),
                reserved_output_tokens=reserved_output_tokens,
                direct_message_ids=selection_result.get('direct_message_ids', []),
                summary_ids=selection_result.get('summary_ids', []),
                context_artifact_ids=selection_result.get('artifact_ids', []),
                retrieved_message_ids=selection_result.get('retrieved_message_ids', []),
                selection_reasons=selection_reasons,
                request_status=ContextManifest.STATUS_PENDING,
                raw_prompt_payload=raw_prompt_payload
            )

            # Record ContextManifestItem records using bulk_create for high throughput
            items_to_create = []
            order_idx = 0

            # 1. Direct dialogue messages
            for msg in selection_result.get('ordered_direct_messages', []):
                mid = str(msg.id)
                state_info = selection_result['message_states'].get(mid, {})
                items_to_create.append(ContextManifestItem(
                    manifest=manifest,
                    source_type=ContextManifestItem.TYPE_MESSAGE,
                    source_id=mid,
                    token_count=state_info.get('token_count', 0),
                    selection_reason=state_info.get('reason', 'Direct dialogue message'),
                    context_status=ContextManifestItem.STATUS_GREEN,
                    source_message_references=[mid],
                    order=order_idx
                ))
                order_idx += 1

            # 2. Summary
            summary = selection_result.get('summary')
            if summary:
                items_to_create.append(ContextManifestItem(
                    manifest=manifest,
                    source_type=ContextManifestItem.TYPE_SUMMARY,
                    source_id=str(summary.id),
                    token_count=summary.token_count,
                    selection_reason=f"Authoritative summary v{summary.version} covering messages {summary.start_sequence_number}–{summary.end_sequence_number}",
                    context_status=ContextManifestItem.STATUS_BLUE,
                    source_message_references=summary.source_message_ids,
                    order=order_idx
                ))
                order_idx += 1

            # 3. Artifacts
            for art in selection_result.get('artifacts', []):
                items_to_create.append(ContextManifestItem(
                    manifest=manifest,
                    source_type=ContextManifestItem.TYPE_ARTIFACT,
                    source_id=str(art.id),
                    token_count=art.metadata.get('item_count', 1) * 25,
                    selection_reason=f"Approved Context Artifact v{art.version}",
                    context_status=ContextManifestItem.STATUS_PURPLE,
                    source_message_references=art.source_message_references,
                    order=order_idx
                ))
                order_idx += 1

            # 4. Retrieved items
            for r_item in selection_result.get('retrieved_items', []):
                items_to_create.append(ContextManifestItem(
                    manifest=manifest,
                    source_type=ContextManifestItem.TYPE_MESSAGE if r_item['source_type'] == 'message' else ContextManifestItem.TYPE_ARTIFACT,
                    source_id=r_item['id'],
                    token_count=r_item.get('token_count', 0),
                    selection_reason=r_item.get('selection_reason', 'Semantically retrieved'),
                    context_status=ContextManifestItem.STATUS_PURPLE,
                    source_message_references=[r_item['id']],
                    order=order_idx
                ))
                order_idx += 1

            # 5. Excluded messages
            for mid, state in selection_result.get('message_states', {}).items():
                if state.get('status') == 'red':
                    items_to_create.append(ContextManifestItem(
                        manifest=manifest,
                        source_type=ContextManifestItem.TYPE_MESSAGE,
                        source_id=mid,
                        token_count=state.get('token_count', 0),
                        selection_reason=state.get('reason', 'Excluded from context'),
                        context_status=ContextManifestItem.STATUS_RED,
                        source_message_references=[mid],
                        order=order_idx
                    ))
                    order_idx += 1

            if items_to_create:
                ContextManifestItem.objects.bulk_create(items_to_create)

            return manifest

    @staticmethod
    def finalize_manifest(
        manifest: ContextManifest,
        assistant_message: Optional[Message] = None,
        status: str = ContextManifest.STATUS_COMPLETED
    ) -> ContextManifest:
        """
        Finalizes request manifest after stream completion or error.
        Only completed manifests influence the context indicator UI.
        """
        manifest.request_status = status
        manifest.completed_at = timezone.now()
        if assistant_message:
            manifest.assistant_message = assistant_message
        manifest.save(update_fields=['request_status', 'completed_at', 'assistant_message', 'updated_at'])
        return manifest

    @staticmethod
    def get_latest_completed_manifest(conversation: Conversation) -> Optional[ContextManifest]:
        """
        Retrieves the most recent completed ContextManifest for a conversation.
        """
        return ContextManifest.objects.filter(
            conversation=conversation,
            request_status=ContextManifest.STATUS_COMPLETED
        ).prefetch_related('items').order_by('-created_at').first()

    @staticmethod
    def get_message_context_states(
        conversation: Conversation,
        latest_manifest: Optional[ContextManifest] = None
    ) -> Dict[str, Dict[str, Any]]:
        """
        Maps each message in the conversation to its context indicator state,
        selection reason, and provenance based on the latest completed manifest.
        Reuses passed manifest to eliminate redundant queries.
        """
        if latest_manifest is None:
            latest_manifest = ManifestService.get_latest_completed_manifest(conversation)
        all_msgs = list(conversation.messages.order_by('sequence_number'))

        states: Dict[str, Dict[str, Any]] = {}

        if not latest_manifest:
            # Fallback if no completed manifest exists yet (e.g. brand new conversation)
            for m in all_msgs:
                states[str(m.id)] = {
                    'contextState': 'green',
                    'contextReason': 'Direct user input in initial conversation window.',
                    'tokenCount': m.token_count,
                    'timestamp': m.created_at.isoformat()
                }
            return states

        # Index items from the completed manifest
        manifest_items = list(latest_manifest.items.all())
        manifest_items_by_source = {
            item.source_id: item for item in manifest_items
        }
        summarized_by_manifest = set()
        for item in manifest_items:
            if item.source_type == ContextManifestItem.TYPE_SUMMARY:
                for ref_id in item.source_message_references:
                    summarized_by_manifest.add(str(ref_id))

        for m in all_msgs:
            mid = str(m.id)
            item = manifest_items_by_source.get(mid)

            if item:
                states[mid] = {
                    'contextState': item.context_status,
                    'contextReason': item.selection_reason,
                    'tokenCount': item.token_count or m.token_count,
                    'manifestId': str(latest_manifest.request_id),
                    'timestamp': latest_manifest.created_at.isoformat()
                }
            elif mid in summarized_by_manifest:
                states[mid] = {
                    'contextState': 'blue',
                    'contextReason': 'Represented in current LLM context through historical conversation summary.',
                    'tokenCount': m.token_count,
                    'manifestId': str(latest_manifest.request_id),
                    'timestamp': latest_manifest.created_at.isoformat()
                }
            elif mid in latest_manifest.direct_message_ids:
                states[mid] = {
                    'contextState': 'green',
                    'contextReason': latest_manifest.selection_reasons.get(mid, 'Directly included in current LLM context.'),
                    'tokenCount': m.token_count,
                    'manifestId': str(latest_manifest.request_id),
                    'timestamp': latest_manifest.created_at.isoformat()
                }
            elif mid in latest_manifest.retrieved_message_ids:
                states[mid] = {
                    'contextState': 'purple',
                    'contextReason': latest_manifest.selection_reasons.get(mid, 'Cross-retrieved from branch or semantic search.'),
                    'tokenCount': m.token_count,
                    'manifestId': str(latest_manifest.request_id),
                    'timestamp': latest_manifest.created_at.isoformat()
                }
            else:
                # Outside recent window, not in summary, not in manifest items -> Excluded
                states[mid] = {
                    'contextState': 'red',
                    'contextReason': 'Excluded from latest LLM request to respect token budget.',
                    'tokenCount': m.token_count,
                    'manifestId': str(latest_manifest.request_id),
                    'timestamp': latest_manifest.created_at.isoformat()
                }

        return states
