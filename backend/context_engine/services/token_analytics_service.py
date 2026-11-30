import logging
from datetime import datetime, time
from typing import Dict, Any, Optional
from django.utils import timezone
from django.conf import settings
from context_engine.models import ContextManifest

logger = logging.getLogger(__name__)

class TokenAnalyticsService:
    @staticmethod
    def get_token_consumption_by_model(user=None, conversation=None) -> Dict[str, Any]:
        """
        Calculates exact per-model token consumption (daily today vs all-time)
        using completed ContextManifest records and assistant message token counts.
        """
        now = timezone.now()
        start_of_today = timezone.make_aware(datetime.combine(now.date(), time.min))

        qs = ContextManifest.objects.filter(request_status='completed').select_related('assistant_message')
        if user and not user.is_anonymous:
            qs = qs.filter(conversation__user=user)

        models_meta = {
            'gemini-3.1-flash-lite': {
                'id': 'gemini-3.1-flash-lite',
                'name': 'Gemini Flash',
                'provider': 'gemini',
                'badge': 'Gemini',
                'icon': 'Sparkles',
                'color': 'blue'
            },
            'openai/gpt-oss-120b': {
                'id': 'openai/gpt-oss-120b',
                'name': 'Groq (120B)',
                'provider': 'groq',
                'badge': 'Groq LPU',
                'icon': 'Zap',
                'color': 'amber'
            }
        }

        stats = {
            m_id: {
                **meta,
                'today': {'input_tokens': 0, 'output_tokens': 0, 'total_tokens': 0, 'request_count': 0},
                'all_time': {'input_tokens': 0, 'output_tokens': 0, 'total_tokens': 0, 'request_count': 0}
            }
            for m_id, meta in models_meta.items()
        }

        total_today = 0
        total_requests_today = 0
        total_all_time = 0

        for manifest in qs:
            m_model = manifest.model or ''
            m_provider = manifest.provider or ''

            if 'gemini' in m_model.lower() or m_provider == 'gemini':
                target_key = 'gemini-3.1-flash-lite'
            else:
                target_key = 'openai/gpt-oss-120b'

            in_tokens = manifest.actual_input_tokens or 0
            out_tokens = manifest.assistant_message.token_count if manifest.assistant_message else 0
            total = in_tokens + out_tokens

            # All-time
            stats[target_key]['all_time']['input_tokens'] += in_tokens
            stats[target_key]['all_time']['output_tokens'] += out_tokens
            stats[target_key]['all_time']['total_tokens'] += total
            stats[target_key]['all_time']['request_count'] += 1
            total_all_time += total

            # Today
            if manifest.created_at >= start_of_today:
                stats[target_key]['today']['input_tokens'] += in_tokens
                stats[target_key]['today']['output_tokens'] += out_tokens
                stats[target_key]['today']['total_tokens'] += total
                stats[target_key]['today']['request_count'] += 1
                total_today += total
                total_requests_today += 1

        return {
            'date': now.date().isoformat(),
            'formatted_date': now.strftime('%B %d, %Y'),
            'models': list(stats.values()),
            'models_dict': stats,
            'summary': {
                'total_tokens_today': total_today,
                'total_requests_today': total_requests_today,
                'total_tokens_all_time': total_all_time
            }
        }
