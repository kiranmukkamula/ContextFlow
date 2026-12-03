import logging
from typing import List, Dict, Any, Generator
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception
from .base import BaseAIProvider, AIProviderError, AIRateLimitError, AIAuthenticationError
from .groq_provider import is_retryable_ai_error

logger = logging.getLogger(__name__)

class GeminiProvider(BaseAIProvider):
    """
    Google Gemini provider implementation using google-genai SDK
    with retry policies and timeout controls.
    Model: gemini-3.1-flash-lite (or configurable via GEMINI_MODEL).
    """
    def __init__(self, api_key: str, model: str = 'gemini-3.1-flash-lite', timeout: float = 30.0, **kwargs):
        super().__init__(api_key=api_key, model=model, **kwargs)
        self.timeout = timeout
        self._client = None

    def _get_client(self):
        if not self.api_key:
            raise AIAuthenticationError("GEMINI_API_KEY is not configured on the backend.")
        if self._client is None:
            try:
                try:
                    from google import genai
                    from google.genai import types
                except (ImportError, AttributeError):
                    import importlib
                    genai = importlib.import_module("google.genai")
                    types = importlib.import_module("google.genai.types")
                # Enforce safe request timeout (>= 15s as required by Google GenAI API deadlines)
                timeout_ms = int(max(self.timeout, 15.0) * 1000)
                self._client = genai.Client(
                    api_key=self.api_key,
                    http_options=types.HttpOptions(timeout=timeout_ms),
                )
            except Exception as e:
                raise AIProviderError(f"Failed to initialize Gemini client: {e}") from e
        return self._client

    def _classify_gemini_error(self, exc: Exception, operation: str) -> AIProviderError:
        raw = str(exc)
        lower = raw.lower()
        if '401' in lower or '403' in lower or 'api_key' in lower or 'permission_denied' in lower or 'unauthenticated' in lower:
            if 'not allowed by policy' not in lower:
                return AIAuthenticationError(f"Gemini authentication error for {self.model}: {raw}")
        if '503' in lower or 'high demand' in lower or 'unavailable' in lower or 'overloaded' in lower or '504' in lower or 'deadline' in lower:
            return AIRateLimitError(
                f"{self.model} is currently experiencing high demand or slow response ({raw.split('.')[0]}). "
                f"Try switching to another Gemini model or Groq in the model selector."
            )
        if '429' in lower or 'resource_exhausted' in lower or 'quota' in lower or 'rate limit' in lower or 'rate_limit' in lower:
            return AIRateLimitError(
                f"{self.model} hit a free-tier rate/quota limit. Try switching to another Gemini model (e.g. Gemini 3.5 Flash Lite or Gemma 4) or Groq."
            )
        return AIProviderError(f"Gemini {operation} failed ({self.model}): {raw}")

    def _prepare_contents_and_config(self, messages: List[Dict[str, str]], **kwargs):
        try:
            from google.genai import types
        except (ImportError, AttributeError):
            import importlib
            types = importlib.import_module("google.genai.types")

        system_parts = []
        contents = []

        for m in messages:
            role = m.get('role', 'user')
            content = m.get('content', '')
            if not content:
                continue

            if role == 'system':
                system_parts.append(content)
            elif role in ['assistant', 'model']:
                contents.append({'role': 'model', 'parts': [{'text': content}]})
            else:
                contents.append({'role': 'user', 'parts': [{'text': content}]})

        if not contents:
            contents = [{'role': 'user', 'parts': [{'text': 'Hello'}]}]

        system_instruction = "\n\n".join(system_parts) if system_parts else None
        temperature = kwargs.get('temperature', 0.4)
        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=temperature
        )
        return contents, config

    def stream_chat(
        self,
        messages: List[Dict[str, str]],
        **kwargs
    ) -> Generator[str, None, None]:
        client = self._get_client()
        try:
            contents, config = self._prepare_contents_and_config(messages, **kwargs)
            response = client.models.generate_content_stream(
                model=self.model,
                contents=contents,
                config=config
            )
            for chunk in response:
                if hasattr(chunk, 'text') and chunk.text:
                    yield chunk.text

        except Exception as e:
            logger.error(f"Gemini streaming error ({self.model}): {e}", exc_info=True)
            raise self._classify_gemini_error(e, "streaming") from e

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
            contents, config = self._prepare_contents_and_config(messages, **kwargs)
            response = client.models.generate_content(
                model=self.model,
                contents=contents,
                config=config
            )
            text = response.text or ""
            usage = getattr(response, 'usage_metadata', None)
            prompt_tokens = getattr(usage, 'prompt_token_count', 0) or 0 if usage else 0
            completion_tokens = getattr(usage, 'candidates_token_count', 0) or 0 if usage else 0
            total_tokens = getattr(usage, 'total_token_count', 0) or (prompt_tokens + completion_tokens) if usage else 0
            return {
                'content': text,
                'model': self.model,
                'token_usage': {
                    'prompt_tokens': prompt_tokens,
                    'completion_tokens': completion_tokens,
                    'total_tokens': total_tokens
                }
            }
        except Exception as e:
            raise self._classify_gemini_error(e, "completion") from e
