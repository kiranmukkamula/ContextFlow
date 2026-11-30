import logging
from typing import List, Dict, Any
from django.conf import settings

logger = logging.getLogger(__name__)

class TokenCounter:
    _encoding = None

    @classmethod
    def _get_encoding(cls):
        if cls._encoding is None:
            try:
                import tiktoken
                cls._encoding = tiktoken.get_encoding("cl100k_base")
            except Exception as e:
                logger.debug(f"tiktoken initialization note: {e}. Using robust character heuristic.")
                cls._encoding = False
        return cls._encoding

    @classmethod
    def count_tokens(cls, text: str) -> int:
        """
        Calculates exact token count using tiktoken (cl100k_base) when available,
        falling back to a calibrated length-and-word estimator.
        """
        if not text:
            return 0

        encoding = cls._get_encoding()
        if encoding:
            try:
                return len(encoding.encode(text))
            except Exception:
                pass

        # Robust fallback estimation:
        # Standard english text is ~4 characters per token; words with punctuation average ~1.3 tokens per word.
        char_tokens = len(text) / 4.0
        word_tokens = len(text.split()) * 1.25
        return max(1, int(round((char_tokens + word_tokens) / 2.0)))

    @classmethod
    def count_payload_tokens(cls, messages: List[Dict[str, str]]) -> int:
        """
        Calculates total input tokens for a chat completion message list,
        accounting for chat markup overhead (~3 tokens per message + reply primer).
        """
        total = 3  # baseline priming overhead
        for msg in messages:
            total += 3  # role + delimiter overhead
            total += cls.count_tokens(msg.get("content", ""))
            if "name" in msg:
                total += 1
        return total

    @classmethod
    def get_budget_limits(cls, model_name: str = "") -> Dict[str, int]:
        """
        Retrieves configurable context window and budget thresholds.
        """
        input_budget = getattr(settings, 'CONTEXT_INPUT_TOKEN_BUDGET', 6000)
        output_reserve = getattr(settings, 'CONTEXT_OUTPUT_TOKEN_RESERVE', 2048)
        recent_limit = getattr(settings, 'CONTEXT_RECENT_MESSAGE_LIMIT', 6)

        return {
            'input_token_budget': input_budget,
            'output_reserve': output_reserve,
            'recent_limit': recent_limit,
            'total_window': input_budget + output_reserve,
        }
