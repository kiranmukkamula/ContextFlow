from typing import List, Dict, Any
from django.conf import settings


def is_google_model(model_name: str = '', provider_name: str = '') -> bool:
    """Checks whether a model/provider identifier belongs to Google (Gemini / Gemma)."""
    p = (provider_name or '').lower().strip()
    m = (model_name or '').lower().strip()
    return p in ('gemini', 'google') or 'gemini' in m or 'gemma' in m


# Verified free-tier text models available via Google GenAI API + Groq LPU option
MODEL_CATALOG: List[Dict[str, Any]] = [
    {
        "id": "gemini-3.1-flash-lite",
        "provider": "gemini",
        "model": "gemini-3.1-flash-lite",
        "name": "Gemini 3.1 Flash Lite",
        "tagline": "Fast • Lightweight & Consistent",
        "description": "Google Gemini 3.1 Flash Lite. Crisp, fast responses with stable free-tier availability.",
        "badge": "Gemini",
        "icon": "Sparkles",
        "family": "gemini",
    },
    {
        "id": "gemini-3.5-flash-lite",
        "provider": "gemini",
        "model": "gemini-3.5-flash-lite",
        "name": "Gemini 3.5 Flash Lite",
        "tagline": "Fast • Next-Gen Lite",
        "description": "Newer lightweight Gemini Flash Lite model — great quick alternative during spikes.",
        "badge": "Gemini",
        "icon": "Sparkles",
        "family": "gemini",
    },
    {
        "id": "gemini-3.5-flash",
        "provider": "gemini",
        "model": "gemini-3.5-flash",
        "name": "Gemini 3.5 Flash",
        "tagline": "Balanced • General Reasoning",
        "description": "Balanced Gemini 3.5 Flash for multi-step coding, architecture, and analysis.",
        "badge": "Gemini",
        "icon": "Sparkles",
        "family": "gemini",
    },
    {
        "id": "gemini-3.6-flash",
        "provider": "gemini",
        "model": "gemini-3.6-flash",
        "name": "Gemini 3.6 Flash",
        "tagline": "Smart • Mid-Generation Flash",
        "description": "Gemini 3.6 Flash offering strong structured synthesis and reasoning.",
        "badge": "Gemini",
        "icon": "Sparkles",
        "family": "gemini",
    },
    {
        "id": "gemini-3.7-flash",
        "provider": "gemini",
        "model": "gemini-3.7-flash",
        "name": "Gemini 3.7 Flash",
        "tagline": "Deep • High-Capability Flash",
        "description": "High-capability Gemini 3.7 Flash for complex problem solving.",
        "badge": "Gemini",
        "icon": "Sparkles",
        "family": "gemini",
    },
    {
        "id": "gemini-3.8-flash",
        "provider": "gemini",
        "model": "gemini-3.8-flash",
        "name": "Gemini 3.8 Flash",
        "tagline": "Latest Flash • High Quality",
        "description": "Google's latest Flash generation with strong reasoning quality.",
        "badge": "Gemini",
        "icon": "Sparkles",
        "family": "gemini",
    },
    {
        "id": "gemini-4-hydrogen",
        "provider": "gemini",
        "model": "gemini-4-hydrogen",
        "name": "Gemini 4 Hydrogen",
        "tagline": "Experimental • Next-Gen Series",
        "description": "Next-generation Gemini 4 Hydrogen free-tier model.",
        "badge": "Gemini 4",
        "icon": "Sparkles",
        "family": "gemini",
    },
    {
        "id": "gemma-4-26b-a4b-it",
        "provider": "gemini",
        "model": "gemma-4-26b-a4b-it",
        "name": "Gemma 4 26B (MoE)",
        "tagline": "Backup • Open-Weight Google Model",
        "description": "Gemma 4 26B Mixture-of-Experts on Google API — great fallback when Gemini Flash spikes.",
        "badge": "Gemma",
        "icon": "Sparkles",
        "family": "gemini",
    },
    {
        "id": "gemma-4-31b-it",
        "provider": "gemini",
        "model": "gemma-4-31b-it",
        "name": "Gemma 4 31B IT",
        "tagline": "Backup • Large Open Google Model",
        "description": "Gemma 4 31B instruction-tuned open-weight model hosted on Google AI API.",
        "badge": "Gemma",
        "icon": "Sparkles",
        "family": "gemini",
    },
    {
        "id": "openai/gpt-oss-120b",
        "provider": "groq",
        "model": "openai/gpt-oss-120b",
        "name": "Groq (120B)",
        "tagline": "Ultra-Fast • Groq LPU",
        "description": "120B open-weight model running with instant LPU speeds on Groq.",
        "badge": "Groq",
        "icon": "Zap",
        "family": "groq",
    },
]


def get_available_models() -> List[Dict[str, Any]]:
    """
    Returns catalog entries annotated with which model is configured as primary.
    """
    primary_provider = getattr(settings, 'LLM_PROVIDER', 'gemini').lower()
    primary_model = (
        getattr(settings, 'GEMINI_MODEL', 'gemini-3.1-flash-lite')
        if primary_provider == 'gemini'
        else getattr(settings, 'GROQ_MODEL', 'openai/gpt-oss-120b')
    )

    items = []
    for entry in MODEL_CATALOG:
        item = dict(entry)
        item["is_primary"] = (entry["model"] == primary_model or entry["id"] == primary_model)
        items.append(item)
    return items


def get_model_metadata(model_id: str) -> Dict[str, Any]:
    """Looks up metadata for any model ID, generating clean fallback metadata for unknown IDs."""
    for entry in MODEL_CATALOG:
        if entry["id"] == model_id or entry["model"] == model_id:
            return dict(entry)

    is_google = is_google_model(model_id)
    return {
        "id": model_id,
        "provider": "gemini" if is_google else "groq",
        "model": model_id,
        "name": model_id,
        "tagline": "Custom Model",
        "description": model_id,
        "badge": "Gemini" if is_google else "Groq",
        "icon": "Sparkles" if is_google else "Zap",
        "family": "gemini" if is_google else "groq",
    }
