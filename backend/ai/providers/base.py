from abc import ABC, abstractmethod
from typing import List, Dict, Any, Generator

class AIProviderError(Exception):
    """Base exception for AI provider operations."""
    pass

class AIRateLimitError(AIProviderError):
    """Raised when rate limit is encountered."""
    pass

class AIAuthenticationError(AIProviderError):
    """Raised when API credentials are missing or invalid."""
    pass

class BaseAIProvider(ABC):
    """
    Abstract Base Class for AI model providers.
    Ensures provider-agnostic implementation throughout ContextFlow.
    """
    def __init__(self, api_key: str, model: str, **kwargs):
        self.api_key = api_key
        self.model = model
        self.extra_config = kwargs

    @abstractmethod
    def stream_chat(
        self,
        messages: List[Dict[str, str]],
        **kwargs
    ) -> Generator[str, None, None]:
        """
        Stream LLM chat completion chunk-by-chunk.
        Yields text delta strings.
        """
        pass

    @abstractmethod
    def complete_chat(
        self,
        messages: List[Dict[str, str]],
        **kwargs
    ) -> Dict[str, Any]:
        """
        Synchronous non-streaming chat completion.
        Returns a dict containing 'content', 'model', and 'token_usage'.
        """
        pass
