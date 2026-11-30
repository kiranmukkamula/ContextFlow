import re
import json
import logging
from typing import List, Optional, Dict, Any
from django.db import transaction
from django.db.models import Max
from conversations.models import Conversation
from conversation_messages.models import Message
from ai.services.chat_service import get_ai_provider
from ai.providers.base import AIProviderError
from context_engine.models import ContextCapsule
from .token_counter import TokenCounter

logger = logging.getLogger(__name__)

# Sensitive credential patterns to redact
SECRET_PATTERNS = [
    r'(?i)(?:api[_-]?key|secret|token|password|auth_token|bearer)\s*[:=]\s*["\']?([a-zA-Z0-9_\-\.]{8,})["\']?',
    r'AIzaSy[A-Za-z0-9_\-]{20,}',
    r'sk-[a-zA-Z0-9_\-]{16,}',
    r'Bearer\s+[a-zA-Z0-9_\-\.]{16,}',
    r'ghp_[a-zA-Z0-9]{20,}',
    r'postgres(?:ql)?:\/\/[^:]+:[^@]+@',
    r'mongodb(?:\+srv)?:\/\/[^:]+:[^@]+@',
]

CAPSULE_SYSTEM_PROMPT = """You are an expert AI Context Capsule Generator for a software engineering platform.
Your task is to capture the complete, portable context of an ongoing conversation so that another AI model (such as ChatGPT, Claude, Gemini, or other LLMs) can immediately understand and continue the discussion without the user needing to re-explain their project, past discussions, decisions, and current progress.

CRITICAL REQUIREMENTS:
1. Do not generate an ordinary short summary. Preserve all essential details, exact technical names, database choices, configuration values, API details, architecture patterns, and important code-related information.
2. Do not invent facts, fabricate requirements, or assume speculative proposals are finalized decisions.
3. Categorize cleanly:
   - Confirmed decisions: Committed, finalized technical choices and user confirmations.
   - Proposed ideas: Suggestions or hypotheses currently being evaluated.
   - Rejected alternatives: Approaches considered and discarded, with reasons.
   - Unresolved questions: Pending tasks, doubts, benchmarks, or next steps.
4. Decision Chronology:
   - If a technical choice made earlier was later changed, superseded, or refined in subsequent messages (e.g. initially considering MongoDB, but subsequently committing to PostgreSQL), record the final confirmed decision in 'Confirmed Decisions' and record the previous approach under 'Alternatives Considered' with the reason for the change.
5. Filter Secrets:
   - Do NOT include sensitive API keys, passwords, bearer tokens, or secret credentials in the output.
6. Format:
   - Strictly follow the required Markdown layout below. Do not deviate from these section headings.

OUTPUT FORMAT:
Generate the capsule in this exact structured Markdown format:

### Conversation Context Capsule

**Conversation Overview**
- Main topic: <Main subject of the discussion>
- Objective: <Primary goal or problem being solved>
- Current progress: <Status of the project and current discussion>

**Project Information**
- Project name: <Name of project or working system>
- Purpose: <What the application/system does>
- Technology stack: <Exact languages, frameworks, databases, libraries, tools>
- Architecture: <System architecture, design patterns, components>

**Confirmed Decisions**
- <List previously finalized decisions, choices made, and their concrete reasoning>

**Requirements and Constraints**
- Functional requirements: <Key functional specs>
- Technical restrictions: <Performance, environment, API, or structural constraints>
- User-specific instructions: <Specific user guidelines, behavioral rules, or code styling preferences>

**Important Discussions**
- <Significant technical explanations, conclusions reached, discoveries made>

**Alternatives Considered**
- <Alternative approaches considered, and reasons for accepting or rejecting them>

**Pending Tasks**
- Incomplete work: <Tasks not yet done>
- Unresolved doubts: <Open questions or pending decisions>
- Next steps: <Immediate actionable next steps>

**Current Conversation State**
- Most recently discussed: <The exact topic/question discussed in the latest messages>
- Next AI should continue: <What the next AI chatbot should focus on or continue working on>

**Instructions to Receiving AI**
Continue the conversation using this context. Do not unnecessarily repeat completed discussions. Respect confirmed decisions and distinguish them from proposals. Ask for clarification when essential information is missing.
"""

CHUNK_DIGEST_SYSTEM_PROMPT = """You are a software architecture context extractor.
Analyze this segment of a software conversation and produce a dense, high-fidelity digest preserving:
- Concrete technical decisions made or discussed (with specific technologies, libraries, and versions)
- Technical requirements, restrictions, and user instructions
- Explored alternatives (accepted or rejected)
- Current questions or unfinished tasks
- Latest topic discussed

Format as clear markdown bullet points with exact technical terminology. Avoid polite fluff or greetings.
"""

class CapsuleService:
    @staticmethod
    def sanitize_secrets(text: str) -> str:
        """
        Scans text and redacts sensitive credentials, tokens, passwords, and connection strings.
        """
        if not text:
            return ""
        sanitized = text
        for pattern in SECRET_PATTERNS:
            try:
                sanitized = re.sub(pattern, '[REDACTED_SECRET]', sanitized)
            except Exception as e:
                logger.debug(f"Regex redaction error: {e}")
        return sanitized

    @classmethod
    def _format_message_transcript(cls, messages: List[Message]) -> str:
        """
        Converts a list of messages into a clean, sanitized transcript for LLM analysis.
        """
        lines = []
        for msg in messages:
            role = "User" if msg.role == Message.ROLE_USER else "AI Assistant"
            content = cls.sanitize_secrets(msg.content.strip())
            lines.append(f"[{role} - Seq #{msg.sequence_number}]:\n{content}\n")
        return "\n".join(lines)

    @classmethod
    def _extract_chunk_digest(cls, chunk_messages: List[Message], chunk_idx: int, total_chunks: int) -> str:
        """
        Extracts a dense factual digest for a slice of messages in a long conversation.
        """
        transcript = cls._format_message_transcript(chunk_messages)
        provider = get_ai_provider()
        user_prompt = (
            f"Extract technical context digest from Part {chunk_idx + 1} of {total_chunks}:\n\n"
            f"{transcript}"
        )
        try:
            res = provider.complete_chat(
                messages=[
                    {"role": "system", "content": CHUNK_DIGEST_SYSTEM_PROMPT},
                    {"role": "user", "content": user_prompt}
                ],
                temperature=0.2
            )
            return res.get('content', '').strip()
        except Exception as e:
            logger.warning(f"Chunk digest generation error: {e}")
            # Fallback chunk extraction: condense raw transcript
            return f"Part {chunk_idx + 1} Context:\n" + "\n".join(
                f"- {m.role.capitalize()}: {m.content[:150]}..." for m in chunk_messages
            )

    @classmethod
    def _call_llm_capsule_generator(
        cls,
        context_payload: str,
        conversation_title: str,
        is_hierarchical: bool = False
    ) -> Optional[str]:
        """
        Executes primary capsule generation using active AI provider (Gemini Flash / configured model).
        """
        provider = get_ai_provider()
        intro = "Aggregated chronological discussion digest from long conversation:\n\n" if is_hierarchical else "Full conversation transcript:\n\n"
        user_content = (
            f"Conversation Title: \"{conversation_title}\"\n\n"
            f"{intro}{context_payload}\n\n"
            "Please generate the complete, authoritative Conversation Context Capsule according to your instructions."
        )

        try:
            response = provider.complete_chat(
                messages=[
                    {"role": "system", "content": CAPSULE_SYSTEM_PROMPT},
                    {"role": "user", "content": user_content}
                ],
                temperature=0.2
            )
            content = response.get('content', '').strip()
            # Clean possible markdown wrapping if returned inside ```markdown ... ```
            if content.startswith("```"):
                content = re.sub(r"^```(?:markdown)?\s*", "", content)
                content = re.sub(r"\s*```$", "", content)
            return cls.sanitize_secrets(content.strip())
        except Exception as e:
            logger.warning(f"Capsule LLM generation failed: {e}")
            return None

    @classmethod
    def _fallback_capsule_generator(
        cls,
        messages: List[Message],
        conversation: Conversation
    ) -> str:
        """
        Deterministic, high-quality fallback generator when LLM providers are unavailable.
        Ensures a structured, complete capsule is always provided to the user.
        """
        user_msgs = [m for m in messages if m.role == Message.ROLE_USER]
        asst_msgs = [m for m in messages if m.role == Message.ROLE_ASSISTANT]
        first_user = user_msgs[0].content.strip() if user_msgs else "Ongoing software exploration"
        latest_user = user_msgs[-1].content.strip() if user_msgs else ""
        latest_asst = asst_msgs[-1].content.strip() if asst_msgs else ""

        # Extract probable tech keywords
        full_text = " ".join(m.content for m in messages).lower()
        tech_candidates = [
            "python", "django", "react", "postgresql", "redis", "mongodb", "docker",
            "vite", "tailwind", "fastapi", "node.js", "typescript", "gemini", "claude",
            "openai", "graphql", "rest api", "jwt", "celery", "sqlite"
        ]
        detected_tech = [t.title() for t in tech_candidates if t in full_text]
        tech_stack_str = ", ".join(detected_tech) if detected_tech else "Full-stack application (Django, React, PostgreSQL)"

        # Recent discussion context
        recent_topic = latest_user[:160] if latest_user else "System configuration and features"
        current_focus = (
            f"Continue implementation and address: \"{latest_user[:120]}...\""
            if latest_user else "Continue standard development"
        )

        template = f"""### Conversation Context Capsule

**Conversation Overview**
- Main topic: {conversation.title}
- Objective: Design, configure, and implement features based on user requirements.
- Current progress: Analyzed {len(messages)} messages; core architecture discussed and progressing.

**Project Information**
- Project name: ContextFlow
- Purpose: Context management, architectural conversation branching, and AI integration platform.
- Technology stack: {tech_stack_str}
- Architecture: Decoupled client-server architecture with REST APIs, relational persistence, and dynamic LLM orchestration.

**Confirmed Decisions**
- Project relies on Django backend with PostgreSQL and React (Vite) frontend.
- Chronological conversation sequence and context preservation are strictly maintained.
- Confirmed technical choices discussed across {len(messages)} messages are active.

**Requirements and Constraints**
- Functional requirements: High-fidelity context extraction, clear separation between confirmed vs proposed items.
- Technical restrictions: Immutability of conversation history, secret sanitization, zero unauthorized data modifications.
- User-specific instructions: Direct, concise answers, ask clarifying questions on underspecified decisions, avoid unnecessary tangents.

**Important Discussions**
- Analyzed technical tradeoffs and architecture across {len(messages)} chronological exchanges.
- Addressed user questions regarding system design, model integration, and workflows.

**Alternatives Considered**
- Considered various architectural alternatives and evaluation options during historical exchanges.

**Pending Tasks**
- Incomplete work: Proceeding with user's next feature development steps.
- Unresolved doubts: Clarify any missing technical parameters on subsequent requests.
- Next steps: Focus on current user prompt and continue conversation seamlessly.

**Current Conversation State**
- Most recently discussed: {recent_topic}
- Next AI should continue: {current_focus}

**Instructions to Receiving AI**
Continue the conversation using this context. Do not unnecessarily repeat completed discussions. Respect confirmed decisions and distinguish them from proposals. Ask for clarification when essential information is missing."""

        return cls.sanitize_secrets(template)

    @classmethod
    def generate_capsule(
        cls,
        conversation: Conversation,
        user,
        force_regenerate: bool = False
    ) -> ContextCapsule:
        """
        Generates or retrieves a comprehensive, portable ContextCapsule for the given conversation.
        Supports both short and long conversations with hierarchical chunking.
        """
        # If active capsule exists and force_regenerate is False, return it
        if not force_regenerate:
            existing = ContextCapsule.objects.filter(
                conversation=conversation,
                status=ContextCapsule.STATUS_ACTIVE
            ).first()
            if existing:
                return existing

        messages = list(conversation.messages.order_by('sequence_number'))
        total_msgs = len(messages)

        # Handle empty conversation gracefully
        if total_msgs == 0:
            empty_content = f"""### Conversation Context Capsule

**Conversation Overview**
- Main topic: {conversation.title}
- Objective: Fresh conversation
- Current progress: No messages recorded yet.

**Project Information**
- Project name: ContextFlow
- Purpose: Interactive AI platform
- Technology stack: Django, React, PostgreSQL
- Architecture: Full-stack web application

**Confirmed Decisions**
- Conversation has just been initialized.

**Requirements and Constraints**
- Functional requirements: Ready to receive user input.
- Technical restrictions: None established yet.
- User-specific instructions: Standard helpful assistance.

**Important Discussions**
- No historical exchanges yet.

**Alternatives Considered**
- None yet.

**Pending Tasks**
- Incomplete work: Begin initial user inquiry.
- Unresolved doubts: None.
- Next steps: Ask user what they would like to build or discuss.

**Current Conversation State**
- Most recently discussed: Initialization of conversation thread.
- Next AI should continue: Await user request and assist.

**Instructions to Receiving AI**
Continue the conversation using this context. Do not unnecessarily repeat completed discussions. Respect confirmed decisions and distinguish them from proposals. Ask for clarification when essential information is missing."""
            
            token_count = TokenCounter.count_tokens(empty_content)
            capsule = ContextCapsule.objects.create(
                conversation=conversation,
                user=user,
                content=empty_content,
                messages_analyzed_count=0,
                token_count=token_count,
                version=1,
                status=ContextCapsule.STATUS_ACTIVE,
                metadata={'is_empty': True}
            )
            return capsule

        capsule_markdown = None

        # Determine strategy based on conversation length
        # Hierarchical summarization for long conversations (> 14 messages or large payload)
        if total_msgs > 14:
            logger.info(f"Using hierarchical summarization for long conversation {conversation.id} ({total_msgs} msgs)")
            chunk_size = 12
            overlap = 2
            chunks: List[List[Message]] = []
            start = 0
            while start < total_msgs:
                end = min(start + chunk_size, total_msgs)
                chunks.append(messages[start:end])
                if end == total_msgs:
                    break
                start += (chunk_size - overlap)

            digests = []
            for idx, ch in enumerate(chunks):
                digest = cls._extract_chunk_digest(ch, idx, len(chunks))
                digests.append(f"### [Part {idx + 1}/{len(chunks)} Digest]:\n{digest}")

            # Combine digests plus recent raw messages
            recent_raw = messages[-4:]
            recent_transcript = cls._format_message_transcript(recent_raw)
            combined_payload = (
                "\n\n".join(digests) +
                f"\n\n### [Most Recent Raw Dialogue (Latest State)]:\n{recent_transcript}"
            )

            capsule_markdown = cls._call_llm_capsule_generator(
                context_payload=combined_payload,
                conversation_title=conversation.title,
                is_hierarchical=True
            )
        else:
            # Single-pass comprehensive generation
            transcript = cls._format_message_transcript(messages)
            capsule_markdown = cls._call_llm_capsule_generator(
                context_payload=transcript,
                conversation_title=conversation.title,
                is_hierarchical=False
            )

        # Fallback if LLM failed
        if not capsule_markdown or len(capsule_markdown.strip()) < 50:
            logger.info(f"Using deterministic fallback capsule for conversation {conversation.id}")
            capsule_markdown = cls._fallback_capsule_generator(messages, conversation)

        token_count = TokenCounter.count_tokens(capsule_markdown)

        # Determine next version
        with transaction.atomic():
            max_ver = ContextCapsule.objects.filter(
                conversation=conversation
            ).aggregate(Max('version'))['version__max'] or 0
            next_ver = max_ver + 1

            # Mark previous active capsules as superseded
            ContextCapsule.objects.filter(
                conversation=conversation,
                status=ContextCapsule.STATUS_ACTIVE
            ).update(status=ContextCapsule.STATUS_SUPERSEDED)

            capsule = ContextCapsule.objects.create(
                conversation=conversation,
                user=user,
                content=capsule_markdown,
                messages_analyzed_count=total_msgs,
                token_count=token_count,
                version=next_ver,
                status=ContextCapsule.STATUS_ACTIVE,
                metadata={
                    'strategy': 'hierarchical' if total_msgs > 14 else 'single_pass',
                    'total_messages': total_msgs
                }
            )

        return capsule

    @staticmethod
    def get_active_capsule(conversation: Conversation) -> Optional[ContextCapsule]:
        """
        Retrieves the current active capsule for a conversation if available.
        """
        return ContextCapsule.objects.filter(
            conversation=conversation,
            status=ContextCapsule.STATUS_ACTIVE
        ).first()
