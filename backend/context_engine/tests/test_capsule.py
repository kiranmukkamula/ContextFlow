import uuid
from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status
from conversations.models import Conversation
from conversation_messages.models import Message
from context_engine.models import ContextCapsule
from context_engine.services.capsule_service import CapsuleService

User = get_user_model()

class ContextCapsuleServiceTestCase(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='capsule_tester@example.com',
            password='TestPassword123!'
        )
        self.other_user = User.objects.create_user(
            email='other_capsule@example.com',
            password='TestPassword123!'
        )
        self.client = APIClient()

    def test_empty_conversation_capsule(self):
        """
        Verify that an empty conversation generates a clean, structured capsule
        without crashing and records 0 messages analyzed.
        """
        conv = Conversation.objects.create(
            user=self.user,
            title="Empty Project Inquiry"
        )
        capsule = CapsuleService.generate_capsule(conv, self.user)
        self.assertIsNotNone(capsule)
        self.assertEqual(capsule.messages_analyzed_count, 0)
        self.assertIn("### Conversation Context Capsule", capsule.content)
        self.assertIn("**Conversation Overview**", capsule.content)
        self.assertIn("**Project Information**", capsule.content)
        self.assertIn("**Instructions to Receiving AI**", capsule.content)
        self.assertTrue(capsule.metadata.get('is_empty', False))

    def test_short_conversation_capsule(self):
        """
        Verify short conversation processes through single-pass generation
        and extracts key decisions.
        """
        conv = Conversation.objects.create(
            user=self.user,
            title="Event-Driven Microservices Setup"
        )
        Message.objects.create(
            conversation=conv,
            user=self.user,
            role=Message.ROLE_USER,
            content="We need to build a distributed payment gateway using Django and PostgreSQL.",
            sequence_number=1,
            token_count=15
        )
        Message.objects.create(
            conversation=conv,
            user=self.user,
            role=Message.ROLE_ASSISTANT,
            content="I recommend using Django REST Framework for the API endpoints and PostgreSQL for ACID transaction integrity.",
            sequence_number=2,
            token_count=20
        )
        Message.objects.create(
            conversation=conv,
            user=self.user,
            role=Message.ROLE_USER,
            content="Agreed. Let's confirm PostgreSQL and use Redis for idempotency key caching.",
            sequence_number=3,
            token_count=15
        )
        Message.objects.create(
            conversation=conv,
            user=self.user,
            role=Message.ROLE_ASSISTANT,
            content="Confirmed! We will use PostgreSQL as primary database and Redis with a 24-hour TTL for idempotency tokens.",
            sequence_number=4,
            token_count=22
        )

        capsule = CapsuleService.generate_capsule(conv, self.user)
        self.assertIsNotNone(capsule)
        self.assertEqual(capsule.messages_analyzed_count, 4)
        self.assertIn("### Conversation Context Capsule", capsule.content)
        self.assertIn("**Confirmed Decisions**", capsule.content)
        self.assertIn("**Instructions to Receiving AI**", capsule.content)
        self.assertEqual(capsule.metadata.get('strategy'), 'single_pass')

    def test_long_conversation_hierarchical_capsule(self):
        """
        Verify that conversations with > 14 messages trigger the hierarchical
        chunking and consolidation strategy.
        """
        conv = Conversation.objects.create(
            user=self.user,
            title="Complex Architecture Discussion"
        )

        # Generate 18 sequential messages to trigger hierarchical strategy
        for seq in range(1, 19):
            role = Message.ROLE_USER if seq % 2 == 1 else Message.ROLE_ASSISTANT
            content = f"Discussion point #{seq}: evaluating architecture component #{seq} with Redis and Django."
            Message.objects.create(
                conversation=conv,
                user=self.user,
                role=role,
                content=content,
                sequence_number=seq,
                token_count=15
            )

        capsule = CapsuleService.generate_capsule(conv, self.user)
        self.assertIsNotNone(capsule)
        self.assertEqual(capsule.messages_analyzed_count, 18)
        self.assertEqual(capsule.metadata.get('strategy'), 'hierarchical')
        self.assertIn("### Conversation Context Capsule", capsule.content)

    def test_secret_sanitization(self):
        """
        Verify that API keys, passwords, and tokens are redacted to [REDACTED_SECRET].
        """
        text_with_secrets = (
            "Here is my database config: postgres://admin:SuperSecretPass123!@localhost:5432/mydb "
            "and my token is Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.secret1234567890.signature "
            "with apiKey: 'sk-1234567890abcdef1234567890' and AIzaSyD987654321abcdef01234567890abc"
        )
        sanitized = CapsuleService.sanitize_secrets(text_with_secrets)
        self.assertNotIn("SuperSecretPass123!", sanitized)
        self.assertNotIn("sk-1234567890abcdef1234567890", sanitized)
        self.assertNotIn("AIzaSyD987654321abcdef01234567890abc", sanitized)
        self.assertIn("[REDACTED_SECRET]", sanitized)

    def test_changed_decisions_capsule(self):
        """
        Verify that changed or superseded technical decisions are cleanly captured.
        """
        conv = Conversation.objects.create(
            user=self.user,
            title="Database Architecture Evolution"
        )
        Message.objects.create(
            conversation=conv,
            user=self.user,
            role=Message.ROLE_USER,
            content="Initially we considered SQLite for caching.",
            sequence_number=1,
            token_count=10
        )
        Message.objects.create(
            conversation=conv,
            user=self.user,
            role=Message.ROLE_ASSISTANT,
            content="SQLite was explored, but for concurrent throughput Redis is far more optimal.",
            sequence_number=2,
            token_count=18
        )
        Message.objects.create(
            conversation=conv,
            user=self.user,
            role=Message.ROLE_USER,
            content="Let's discard SQLite and confirm Redis for distributed caching.",
            sequence_number=3,
            token_count=14
        )
        Message.objects.create(
            conversation=conv,
            user=self.user,
            role=Message.ROLE_ASSISTANT,
            content="Confirmed! We have finalized Redis for caching; SQLite is rejected.",
            sequence_number=4,
            token_count=15
        )

        capsule = CapsuleService.generate_capsule(conv, self.user)
        self.assertIsNotNone(capsule)
        self.assertIn("### Conversation Context Capsule", capsule.content)
        self.assertIn("**Confirmed Decisions**", capsule.content)
        self.assertIn("**Alternatives Considered**", capsule.content)


    def test_api_endpoints(self):
        """
        Verify GET and POST API endpoints for conversation capsule.
        """
        conv = Conversation.objects.create(
            user=self.user,
            title="API Endpoint Test"
        )
        Message.objects.create(
            conversation=conv,
            user=self.user,
            role=Message.ROLE_USER,
            content="Please summarize our authentication architecture.",
            sequence_number=1,
            token_count=10
        )

        # 1. Unauthenticated request should be 401
        res = self.client.post(f"/api/v1/conversations/{conv.id}/capsule/")
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

        # 2. Authenticated user request should generate capsule
        self.client.force_authenticate(user=self.user)
        post_res = self.client.post(f"/api/v1/conversations/{conv.id}/capsule/", data={'force_regenerate': True}, format='json')
        self.assertEqual(post_res.status_code, status.HTTP_200_OK)
        self.assertIn('content', post_res.data)
        self.assertEqual(post_res.data['messages_analyzed_count'], 1)

        # 3. GET active capsule
        get_res = self.client.get(f"/api/v1/conversations/{conv.id}/capsule/")
        self.assertEqual(get_res.status_code, status.HTTP_200_OK)
        self.assertEqual(get_res.data['id'], post_res.data['id'])

        # 4. Other user should be 403 Forbidden
        self.client.force_authenticate(user=self.other_user)
        other_res = self.client.get(f"/api/v1/conversations/{conv.id}/capsule/")
        self.assertEqual(other_res.status_code, status.HTTP_403_FORBIDDEN)
