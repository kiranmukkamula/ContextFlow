import logging
from typing import List, Dict, Any, Generator
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception
from .base import BaseAIProvider, AIProviderError, AIRateLimitError, AIAuthenticationError

logger = logging.getLogger(__name__)

def is_retryable_ai_error(exc: BaseException) -> bool:
    """Predicate determining if an AI error is transient and safe to retry."""
    if isinstance(exc, AIRateLimitError):
        return True
    if isinstance(exc, AIAuthenticationError):
        return False
    if isinstance(exc, AIProviderError):
        msg = str(exc).lower()
        if any(term in msg for term in ['500', '502', '503', '504', 'timeout', 'connection', 'rate limit', 'overloaded']):
            return True
    return False

class GroqProvider(BaseAIProvider):
    """
    Production-hardened Groq API provider with exponential backoff retries,
    timeouts, and standardized error normalization.
    Primary model: openai/gpt-oss-120b (or configurable via GROQ_MODEL).
    """
    def __init__(self, api_key: str, model: str = 'openai/gpt-oss-120b', timeout: float = 30.0, **kwargs):
        super().__init__(api_key=api_key, model=model, **kwargs)
        self.timeout = timeout
        if not self.api_key:
            logger.warning("Groq API key is not configured. Requests will require mock or key input.")
        self._client = None

    def _get_client(self):
        if not self.api_key:
            raise AIAuthenticationError("GROQ_API_KEY is not configured on the backend.")
        if self._client is None:
            from groq import Groq
            self._client = Groq(api_key=self.api_key, timeout=self.timeout)
        return self._client

    def stream_chat(
        self,
        messages: List[Dict[str, str]],
        **kwargs
    ) -> Generator[str, None, None]:
        client = self._get_client()
        try:
            from groq import RateLimitError, AuthenticationError, APIStatusError

            stream = client.chat.completions.create(
                model=self.model,
                messages=messages,
                temperature=kwargs.get('temperature', 0.7),
                max_tokens=kwargs.get('max_tokens', 4096),
                stream=True,
            )

            for chunk in stream:
                if chunk.choices and len(chunk.choices) > 0:
                    delta = chunk.choices[0].delta
                    content = delta.content if hasattr(delta, 'content') else None
                    if content:
                        yield content

        except RateLimitError as e:
            logger.error(f"Groq Rate Limit exceeded: {e}")
            raise AIRateLimitError(f"Groq rate limit exceeded: {str(e)}") from e
        except AuthenticationError as e:
            logger.error(f"Groq Authentication failed: {e}")
            raise AIAuthenticationError(f"Groq authentication error: {str(e)}") from e
        except APIStatusError as e:
            logger.error(f"Groq API status error: {e}")
            raise AIProviderError(f"Groq API error ({e.status_code}): {str(e)}") from e
        except Exception as e:
            logger.error(f"Unexpected Groq provider error: {e}", exc_info=True)
            raise AIProviderError(f"Groq generation failed: {str(e)}") from e

    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=2, max=10),
        retry=retry_if_exception(is_retryable_ai_error),
        reraise=True
    )
    def complete_chat(
        self,
        messages: List[Dict[str, str]],
        **kwargs
    ) -> Dict[str, Any]:
        client = self._get_client()
        try:
            from groq import RateLimitError, AuthenticationError, APIStatusError

            response = client.chat.completions.create(
                model=self.model,
                messages=messages,
                temperature=kwargs.get('temperature', 0.7),
                max_tokens=kwargs.get('max_tokens', 4096),
                stream=False,
            )

            choice = response.choices[0]
            content = choice.message.content or ""
            usage = response.usage

            return {
                'content': content,
                'model': self.model,
                'token_usage': {
                    'prompt_tokens': getattr(usage, 'prompt_tokens', 0) if usage else 0,
                    'completion_tokens': getattr(usage, 'completion_tokens', 0) if usage else 0,
                    'total_tokens': getattr(usage, 'total_tokens', 0) if usage else 0,
                }
            }

        except RateLimitError as e:
            raise AIRateLimitError(f"Groq rate limit exceeded: {str(e)}") from e
        except AuthenticationError as e:
            raise AIAuthenticationError(f"Groq authentication error: {str(e)}") from e
        except APIStatusError as e:
            raise AIProviderError(f"Groq API error ({e.status_code}): {str(e)}") from e
        except Exception as e:
            raise AIProviderError(f"Groq completion failed: {str(e)}") from e
