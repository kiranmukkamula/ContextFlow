import logging
from datetime import datetime, time
from typing import Dict, Any, Optional
from django.utils import timezone
from django.conf import settings
from ai.model_catalog import MODEL_CATALOG, get_model_metadata, is_google_model
from context_engine.models import ContextManifest

logger = logging.getLogger(__name__)


def _empty_bucket():
    return {'input_tokens': 0, 'output_tokens': 0, 'total_tokens': 0, 'request_count': 0}


class TokenAnalyticsService:
    @staticmethod
    def get_token_consumption_by_model(user=None, conversation=None) -> Dict[str, Any]:
        """
        Calculates exact per-model and family token consumption (today vs all-time)
        using completed ContextManifest records and assistant message token counts.
        Supports all Gemini, Gemma, and Groq models dynamically.
        """
        now = timezone.now()
        start_of_today = timezone.make_aware(datetime.combine(now.date(), time.min))

        qs = ContextManifest.objects.filter(request_status='completed').select_related('assistant_message')
        if user and not user.is_anonymous:
            qs = qs.filter(conversation__user=user)

        stats: Dict[str, Dict[str, Any]] = {}
        for meta in MODEL_CATALOG:
            stats[meta['id']] = {
                **meta,
                'today': _empty_bucket(),
                'all_time': _empty_bucket(),
            }

        gemini_aggregate = {'today': _empty_bucket(), 'all_time': _empty_bucket()}
        groq_aggregate = {'today': _empty_bucket(), 'all_time': _empty_bucket()}
        total_today = 0
        total_requests_today = 0
        total_all_time = 0

        for manifest in qs:
            m_model = (manifest.model or '').strip()
            m_provider = (manifest.provider or '').strip()
            is_google = is_google_model(m_model, m_provider)

            if m_model and m_model in stats:
                target_key = m_model
            elif m_model:
                meta = get_model_metadata(m_model)
                stats[m_model] = {
                    **meta,
                    'today': _empty_bucket(),
                    'all_time': _empty_bucket(),
                }
                target_key = m_model
            else:
                target_key = 'gemini-3.1-flash-lite' if is_google else 'openai/gpt-oss-120b'

            in_tokens = manifest.actual_input_tokens or 0
            out_tokens = manifest.assistant_message.token_count if manifest.assistant_message else 0
            total = in_tokens + out_tokens
            fam_agg = gemini_aggregate if is_google else groq_aggregate

            # All-time
            for bucket in (stats[target_key]['all_time'], fam_agg['all_time']):
                bucket['input_tokens'] += in_tokens
                bucket['output_tokens'] += out_tokens
                bucket['total_tokens'] += total
                bucket['request_count'] += 1
            total_all_time += total

            # Today
            if manifest.created_at >= start_of_today:
                for bucket in (stats[target_key]['today'], fam_agg['today']):
                    bucket['input_tokens'] += in_tokens
                    bucket['output_tokens'] += out_tokens
                    bucket['total_tokens'] += total
                    bucket['request_count'] += 1
                total_today += total
                total_requests_today += 1

        gemini_models = [s for s in stats.values() if s.get('family') == 'gemini']
        groq_models = [s for s in stats.values() if s.get('family') != 'gemini']

        # Provide aggregated Google Gemini summary under 'gemini-3.1-flash-lite' fallback or aggregate key
        return {
            'date': now.date().isoformat(),
            'formatted_date': now.strftime('%B %d, %Y'),
            'models': list(stats.values()),
            'models_dict': stats,
            'gemini_models': gemini_models,
            'groq_models': groq_models,
            'families': {
                'gemini': gemini_aggregate,
                'groq': groq_aggregate,
            },
            'summary': {
                'total_tokens_today': total_today,
                'total_requests_today': total_requests_today,
                'total_tokens_all_time': total_all_time
            }
        }
