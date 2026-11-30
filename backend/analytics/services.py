import logging
from typing import Dict, Any, Optional
from .models import ProductEvent

logger = logging.getLogger(__name__)

# Strict whitelist of allowed numeric, boolean, or identifier property keys
ALLOWED_PROPERTY_KEYS = {
    'model',
    'provider',
    'duration_ms',
    'input_tokens',
    'output_tokens',
    'total_tokens',
    'message_count',
    'item_count',
    'conflict_count',
    'resolution_strategy',
    'artifact_version',
    'is_streaming',
    'status',
    'error_type',
    'fork_point_sequence',
}

class AnalyticsService:
    @staticmethod
    def sanitize_properties(raw_properties: Optional[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Enforces privacy by stripping any unwhitelisted key, message contents,
        personal identifiers, tokens, passwords, or excessively long strings.
        """
        if not raw_properties or not isinstance(raw_properties, dict):
            return {}

        sanitized = {}
        for key, val in raw_properties.items():
            if key not in ALLOWED_PROPERTY_KEYS:
                continue

            # Type sanitization: only allow numbers, booleans, and short identifier strings
            if isinstance(val, (int, float, bool)):
                sanitized[key] = val
            elif isinstance(val, str):
                # Clean and truncate identifiers, strip sensitive tokens
                clean_val = val.strip()
                if len(clean_val) <= 64 and not any(s in key.lower() for s in ['token', 'key', 'auth', 'pass', 'content', 'prompt']):
                    sanitized[key] = clean_val
                elif key in ['input_tokens', 'output_tokens', 'total_tokens'] and clean_val.isdigit():
                    sanitized[key] = int(clean_val)
        return sanitized

    @classmethod
    def track_event(
        cls,
        event_name: str,
        user=None,
        properties: Optional[Dict[str, Any]] = None
    ) -> Optional[ProductEvent]:
        """
        Records an anonymized product analytics event safely.
        Never raises exceptions or breaks the calling business transaction.
        """
        try:
            safe_props = cls.sanitize_properties(properties)
            actual_user = user if (user and getattr(user, 'is_authenticated', False)) else None

            event = ProductEvent.objects.create(
                user=actual_user,
                event_name=event_name,
                properties=safe_props
            )
            return event
        except Exception as e:
            logger.warning(f"Analytics event tracking failed silently: {e}")
            return None
