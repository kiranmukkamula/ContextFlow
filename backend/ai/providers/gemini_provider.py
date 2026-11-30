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
                from google import genai
                self._client = genai.Client(api_key=self.api_key)
            except Exception as e:
                raise AIProviderError(f"Failed to initialize Gemini client: {e}") from e
        return self._client

    def _prepare_contents_and_config(self, messages: List[Dict[str, str]], **kwargs):
        from google.genai import types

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
            logger.error(f"Gemini streaming error: {e}", exc_info=True)
            raise AIProviderError(f"Gemini streaming failed: {str(e)}") from e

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
            return {
                'content': text,
                'model': self.model,
                'token_usage': {
                    'prompt_tokens': 0,
                    'completion_tokens': 0,
                    'total_tokens': 0
                }
            }
        except Exception as e:
            raise AIProviderError(f"Gemini completion failed: {str(e)}") from e
