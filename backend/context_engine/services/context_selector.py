import logging
from typing import List, Dict, Any, Optional, Tuple, Set
from conversations.models import Conversation
from conversation_messages.models import Message
from context_engine.models import ConversationSummary, ContextRestoration
from .token_counter import TokenCounter
from .retrieval_service import RetrievalService
from .restoration_service import RestorationService
from .summarization_service import SummarizationService

logger = logging.getLogger(__name__)

class ContextSelector:
    @staticmethod
    def select_context(
        conversation: Conversation,
        current_user_content: str,
        input_budget: int = 6000,
        recent_limit: int = 6
    ) -> Dict[str, Any]:
        """
        Intelligently selects and allocates token budget across recent messages,
        summaries, restored pins, semantic search results, and context artifacts.
        Guarantees that input token budget is never exceeded.
        """
        # 1. Base tokens calculation
        system_overhead = 40  # baseline system prompt overhead
        user_msg_tokens = TokenCounter.count_tokens(current_user_content) + 4
        available_budget = max(0, input_budget - system_overhead - user_msg_tokens)

        # 2. Gather conversation messages in sequence
        all_messages = list(conversation.messages.order_by('sequence_number'))
        message_map = {str(m.id): m for m in all_messages}
        total_msg_count = len(all_messages)

        # 3. Retrieve user-pinned restorations
        restorations = RestorationService.get_active_restorations(conversation)
        pinned_msg_ids: Set[str] = {str(r.message_id) for r in restorations}

        # 4. Partition recent messages vs older messages
        recent_cutoff_idx = max(0, total_msg_count - recent_limit)
        recent_candidates = all_messages[recent_cutoff_idx:]
        older_candidates = all_messages[:recent_cutoff_idx]

        # 5. Check or generate summary for older messages
        summary: Optional[ConversationSummary] = None
        if older_candidates:
            summary = SummarizationService.generate_summary(
                conversation,
                messages_to_summarize=older_candidates,
                recent_limit=recent_limit
            )

        summarized_msg_ids: Set[str] = set()
        if summary and summary.status == ConversationSummary.STATUS_ACTIVE:
            summarized_msg_ids = set(str(mid) for mid in summary.source_message_ids)

        # 6. Retrieve semantically relevant older messages (excluding recent and summarized to prevent duplication)
        recent_ids = [str(m.id) for m in recent_candidates]
        exclude_retrieval_ids = recent_ids + list(summarized_msg_ids)
        retrieved_items = RetrievalService.retrieve_relevant_items(
            conversation=conversation,
            query_text=current_user_content,
            exclude_message_ids=exclude_retrieval_ids,
            top_k=3,
            min_similarity=0.30
        )
        retrieved_msg_ids: Set[str] = {
            item['id'] for item in retrieved_items if item['source_type'] == 'message'
        }

        # 7. Collect candidate approved context artifacts / branch snapshot
        approved_artifacts = []
        if hasattr(conversation, 'context_artifacts'):
            approved_artifacts = list(
                conversation.context_artifacts.filter(
                    status='active',
                    merge_operation__status='approved'
                ).select_related('source_conversation').order_by('version')
            )

        inherited_snapshot = getattr(conversation, 'context_snapshot', None)

        # 8. Budget Allocation Pipeline
        # Priority order:
        # A. Restored (pinned) messages
        # B. Recent dialogue messages
        # C. Approved Context Artifacts / Snapshot
        # D. Active Conversation Summary
        # E. Semantically retrieved older messages

        budget_spent = 0
        direct_selected_msgs: Dict[str, Message] = {}
        selected_artifacts = []
        include_summary = False
        message_states: Dict[str, Dict[str, Any]] = {}

        # A. Restored Pins
        for r in restorations:
            m = r.message
            m_tokens = TokenCounter.count_tokens(m.content) + 4
            if budget_spent + m_tokens <= available_budget:
                direct_selected_msgs[str(m.id)] = m
                budget_spent += m_tokens
                message_states[str(m.id)] = {
                    'status': 'green',
                    'reason': f"Explicitly pinned to context: {r.reason or 'User override'}",
                    'token_count': m_tokens
                }

        # B. Recent Messages (from newest to oldest within recent limit)
        for m in reversed(recent_candidates):
            mid = str(m.id)
            if mid in direct_selected_msgs:
                continue
            m_tokens = TokenCounter.count_tokens(m.content) + 4
            if budget_spent + m_tokens <= available_budget:
                direct_selected_msgs[mid] = m
                budget_spent += m_tokens
                message_states[mid] = {
                    'status': 'green',
                    'reason': f"Recent conversation message (Seq #{m.sequence_number})",
                    'token_count': m_tokens
                }
            else:
                message_states[mid] = {
                    'status': 'red',
                    'reason': "Excluded due to input token budget limit.",
                    'token_count': m_tokens
                }

        # C. Approved Context Artifacts
        for art in approved_artifacts:
            art_tokens = TokenCounter.count_tokens(art.content) + 6
            if budget_spent + art_tokens <= available_budget:
                selected_artifacts.append(art)
                budget_spent += art_tokens

        # Snapshot check (if side conversation)
        snapshot_data = None
        if inherited_snapshot and inherited_snapshot.snapshot_data:
            snap_tokens = sum(TokenCounter.count_tokens(item.get('content', '')) + 4 for item in inherited_snapshot.snapshot_data)
            if budget_spent + snap_tokens <= available_budget:
                snapshot_data = inherited_snapshot.snapshot_data
                budget_spent += snap_tokens

        # D. Active Summary
        if summary and summary.status == ConversationSummary.STATUS_ACTIVE:
            summary_tokens = summary.token_count + 6
            if budget_spent + summary_tokens <= available_budget:
                include_summary = True
                budget_spent += summary_tokens

        # E. Semantically retrieved older messages (if budget permits and not already direct)
        retrieved_selected = []
        for r_item in retrieved_items:
            mid = r_item['id']
            if mid in direct_selected_msgs:
                continue
            r_tokens = r_item['token_count'] + 4
            if budget_spent + r_tokens <= available_budget:
                retrieved_selected.append(r_item)
                budget_spent += r_tokens
                if r_item['source_type'] == 'message' and mid in message_map:
                    message_states[mid] = {
                        'status': 'purple',
                        'reason': r_item['selection_reason'],
                        'token_count': r_tokens
                    }

        # 9. Classify remaining unselected older messages
        for m in older_candidates:
            mid = str(m.id)
            if mid not in message_states:
                if include_summary and mid in summarized_msg_ids:
                    message_states[mid] = {
                        'status': 'blue',
                        'reason': f"Represented through Conversation Summary v{summary.version}",
                        'token_count': TokenCounter.count_tokens(m.content),
                        'summary_id': str(summary.id)
                    }
                else:
                    message_states[mid] = {
                        'status': 'red',
                        'reason': "Historical message outside recent window; not retrieved.",
                        'token_count': TokenCounter.count_tokens(m.content)
                    }

        # 10. Final Chronological Ordering for Direct Dialogue Messages
        ordered_direct_msgs = sorted(
            direct_selected_msgs.values(),
            key=lambda msg: msg.sequence_number
        )

        total_input_tokens = budget_spent + system_overhead + user_msg_tokens

        return {
            'ordered_direct_messages': ordered_direct_msgs,
            'summary': summary if include_summary else None,
            'artifacts': selected_artifacts,
            'snapshot_data': snapshot_data,
            'retrieved_items': retrieved_selected,
            'message_states': message_states,
            'direct_message_ids': [str(m.id) for m in ordered_direct_msgs],
            'summary_ids': [str(summary.id)] if (include_summary and summary) else [],
            'artifact_ids': [str(a.id) for a in selected_artifacts],
            'retrieved_message_ids': [item['id'] for item in retrieved_selected if item['source_type'] == 'message'],
            'total_input_tokens': total_input_tokens,
            'input_budget': input_budget,
        }
