"""
ContextFlow Development Database Seeder Management Command
Creates identifiable, reproducible, idempotent test data for local development and QA testing.
Guarded against accidental execution in production.
"""

import uuid
from django.core.management.base import BaseCommand, CommandError
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from accounts.models import User
from conversations.models import Conversation
from conversation_messages.models import Message
from branching.models import ContextSnapshot
from merging.models import (
    MergeOperation, MergeItem, ContextArtifact, KnowledgeClaim, MergeConflict
)
from context_engine.models import (
    ConversationSummary, MessageEmbedding, ContextManifest,
    ContextManifestItem, ContextRestoration
)
from analytics.models import ProductEvent


SEED_USER_EMAIL = "dev_seed_user@contextflow.internal"
SEED_USER_NAME = "Development Seed User"
SEED_USER_PASSWORD = "DevSeedPassword123!@#"

SEED_ROOT_TITLE = "[SEED] ContextFlow Distributed Architecture Planning"
SEED_BRANCH_TITLE = "[SEED] Side Branch: Vector Database Evaluation"


class Command(BaseCommand):
    help = "Seeds database with reproducible, clearly identifiable development test data."

    def add_arguments(self, parser):
        parser.add_argument(
            '--clear',
            action='store_true',
            help='Removes existing seed records before re-seeding.',
        )
        parser.add_argument(
            '--force',
            action='store_true',
            help='Forces execution even if DJANGO_DEBUG is False (production mode).',
        )

    def handle(self, *args, **options):
        # 1. Production Safety Guard
        if not settings.DEBUG and not options['force']:
            raise CommandError(
                "SAFETY GUARD: Seeding is disabled in production environments (DJANGO_DEBUG=False). "
                "To override, pass --force explicitly."
            )

        self.stdout.write(self.style.NOTICE("=" * 70))
        self.stdout.write(self.style.NOTICE(" ContextFlow Idempotent Development Database Seeder"))
        self.stdout.write(self.style.NOTICE("=" * 70))

        with transaction.atomic():
            # 2. Clear Existing Seed Data If Requested
            if options['clear']:
                self.stdout.write("Purging existing seed records...")
                existing_users = User.objects.filter(email=SEED_USER_EMAIL)
                if existing_users.exists():
                    existing_users.delete()
                    self.stdout.write(self.style.SUCCESS("Existing seed records removed."))

            # 3. Create or Retrieve Seed User
            seed_user, created_user = User.objects.get_or_create(
                email=SEED_USER_EMAIL,
                defaults={
                    'name': SEED_USER_NAME,
                    'is_active': True,
                    'is_staff': False
                }
            )
            if created_user:
                seed_user.set_password(SEED_USER_PASSWORD)
                seed_user.save()
                self.stdout.write(self.style.SUCCESS(f"[1/8] Seed User created: {seed_user.email}"))
            else:
                self.stdout.write(f"[1/8] Seed User already exists: {seed_user.email}")

            # 4. Create or Retrieve Root Conversation
            root_conv, created_conv = Conversation.objects.get_or_create(
                user=seed_user,
                title=SEED_ROOT_TITLE,
                parent=None,
                defaults={'is_archived': False}
            )
            self.stdout.write(f"[2/8] Root Conversation: {root_conv.title} ({root_conv.id})")

            # 5. Create Root Conversation Messages
            msg1, _ = Message.objects.get_or_create(
                conversation=root_conv,
                sequence_number=1,
                defaults={
                    'user': seed_user,
                    'role': Message.ROLE_USER,
                    'content': "We need to finalize our primary database and vector search architecture for ContextFlow.",
                    'token_count': 16,
                    'metadata': {'seed': True, 'category': 'architecture'}
                }
            )
            msg2, _ = Message.objects.get_or_create(
                conversation=root_conv,
                sequence_number=2,
                defaults={
                    'user': seed_user,
                    'role': Message.ROLE_ASSISTANT,
                    'content': "I recommend PostgreSQL 16 with pgvector. It provides ACID relational guarantees and cosine distance vector search.",
                    'token_count': 22,
                    'metadata': {'seed': True, 'recommendation': 'postgresql'}
                }
            )
            self.stdout.write(f"[3/8] Created 2 root transcript messages (Sequence 1 and 2)")

            # 6. Create Side Branch Conversation
            branch_conv, _ = Conversation.objects.get_or_create(
                user=seed_user,
                title=SEED_BRANCH_TITLE,
                parent=root_conv,
                defaults={
                    'fork_message': msg2,
                    'is_archived': False
                }
            )

            # 7. Create ContextSnapshot for the Branch
            snapshot, _ = ContextSnapshot.objects.get_or_create(
                side_conversation=branch_conv,
                defaults={
                    'parent_conversation': root_conv,
                    'fork_message': msg2,
                    'snapshot_version': 1,
                    'source_message_ids': [str(msg1.id), str(msg2.id)],
                    'source_message_count': 2,
                    'snapshot_data': [
                        {'id': str(msg1.id), 'role': msg1.role, 'content': msg1.content, 'sequence_number': 1},
                        {'id': str(msg2.id), 'role': msg2.role, 'content': msg2.content, 'sequence_number': 2}
                    ],
                    'metadata': {'seed': True, 'fork_reason': 'Vector DB benchmark exploration'}
                }
            )
            self.stdout.write(f"[4/8] Side Branch ({branch_conv.id}) and ContextSnapshot ({snapshot.id}) verified")

            # 8. Create Side Branch Messages
            branch_msg1, _ = Message.objects.get_or_create(
                conversation=branch_conv,
                sequence_number=1,
                defaults={
                    'user': seed_user,
                    'role': Message.ROLE_USER,
                    'content': "Could we consider Milvus or Qdrant for dedicated vector storage?",
                    'token_count': 12,
                    'metadata': {'seed': True}
                }
            )
            branch_msg2, _ = Message.objects.get_or_create(
                conversation=branch_conv,
                sequence_number=2,
                defaults={
                    'user': seed_user,
                    'role': Message.ROLE_ASSISTANT,
                    'content': "Milvus scales well for billions of vectors, but pgvector eliminates cross-database sync overhead for our sub-million scale.",
                    'token_count': 24,
                    'metadata': {'seed': True}
                }
            )
            self.stdout.write(f"[5/8] Side Branch transcript created (Sequence 1 and 2)")

            # 9. Create Merge Operation and Frozen Merge Items
            merge_op, _ = MergeOperation.objects.get_or_create(
                source_conversation=branch_conv,
                target_conversation=root_conv,
                version=1,
                defaults={
                    'created_by': seed_user,
                    'status': MergeOperation.STATUS_APPROVED,
                    'title': "[SEED] Merge: pgvector decision validation",
                    'metadata': {'seed': True}
                }
            )
            MergeItem.objects.get_or_create(
                merge_operation=merge_op,
                source_message=branch_msg2,
                defaults={
                    'selected_role': branch_msg2.role,
                    'selected_content_snapshot': branch_msg2.content,
                    'action': MergeItem.ACTION_INCLUDE,
                    'order': 1
                }
            )

            # 10. Create ContextArtifact Attached to Root Conversation
            ContextArtifact.objects.get_or_create(
                target_conversation=root_conv,
                source_conversation=branch_conv,
                merge_operation=merge_op,
                version=1,
                defaults={
                    'artifact_type': ContextArtifact.TYPE_DECISION,
                    'content': "DECISION: Confirmed PostgreSQL + pgvector as unified storage. Eliminated dedicated vector cluster complexity.",
                    'source_message_references': [str(branch_msg2.id)],
                    'status': ContextArtifact.STATUS_ACTIVE,
                    'metadata': {'seed': True}
                }
            )

            # 11. Knowledge Claims and Conflict Tracking
            claim_main, _ = KnowledgeClaim.objects.get_or_create(
                conversation=root_conv,
                source_message=msg2,
                entity="Database",
                attribute="Primary",
                defaults={
                    'value': "PostgreSQL 16",
                    'claim_type': KnowledgeClaim.CLAIM_DECISION,
                    'decision_status': KnowledgeClaim.STATUS_CONFIRMED,
                    'confidence_score': 1.0
                }
            )
            claim_branch, _ = KnowledgeClaim.objects.get_or_create(
                conversation=branch_conv,
                source_message=branch_msg1,
                entity="Database",
                attribute="Primary",
                defaults={
                    'value': "Milvus Dedicated Cluster",
                    'claim_type': KnowledgeClaim.CLAIM_ALTERNATIVE,
                    'decision_status': KnowledgeClaim.STATUS_EXPLORING,
                    'confidence_score': 0.8
                }
            )
            MergeConflict.objects.get_or_create(
                merge_operation=merge_op,
                main_claim=claim_main,
                side_claim=claim_branch,
                defaults={
                    'classification': MergeConflict.CLASS_ALTERNATIVE_PROPOSAL,
                    'description': "Explored dedicated vector database (Milvus) vs unified pgvector.",
                    'confidence': 0.95,
                    'resolution_action': MergeConflict.RESOLUTION_KEEP_MAIN,
                    'resolved_by': seed_user,
                    'resolved_at': timezone.now()
                }
            )
            self.stdout.write(f"[6/8] Merging, Artifacts, Claims, and Conflict records verified")

            # 12. Context Engine: Summaries, Embeddings, Manifests
            summary, _ = ConversationSummary.objects.get_or_create(
                conversation=root_conv,
                start_sequence_number=1,
                end_sequence_number=2,
                version=1,
                defaults={
                    'summary_content': "Initial discussion on ContextFlow database architecture. Decided on PostgreSQL and pgvector.",
                    'source_message_ids': [str(msg1.id), str(msg2.id)],
                    'token_count': 18,
                    'status': ConversationSummary.STATUS_ACTIVE,
                    'key_decisions': [{"decision": "Unified PostgreSQL + pgvector"}],
                    'metadata': {'seed': True}
                }
            )
            MessageEmbedding.objects.get_or_create(
                conversation=root_conv,
                message=msg2,
                model_name="all-MiniLM-L6-v2",
                defaults={
                    'content_hash': "seed_hash_msg2",
                    'embedding': [0.05] * 384,
                    'dimensions': 384,
                    'metadata': {'seed': True}
                }
            )

            manifest_req_id = uuid.uuid5(uuid.NAMESPACE_DNS, "seed.manifest.contextflow.internal")
            manifest, _ = ContextManifest.objects.get_or_create(
                conversation=root_conv,
                request_id=manifest_req_id,
                defaults={
                    'provider': "groq",
                    'model': "openai/gpt-oss-120b",
                    'input_token_budget': 6000,
                    'actual_input_tokens': 38,
                    'reserved_output_tokens': 2048,
                    'direct_message_ids': [str(msg2.id)],
                    'summary_ids': [str(summary.id)],
                    'request_status': ContextManifest.STATUS_COMPLETED,
                    'raw_prompt_payload': [{'role': 'user', 'content': msg1.content}]
                }
            )
            ContextManifestItem.objects.get_or_create(
                manifest=manifest,
                order=1,
                defaults={
                    'source_type': ContextManifestItem.TYPE_MESSAGE,
                    'source_id': str(msg2.id),
                    'token_count': 22,
                    'selection_reason': "Recent transcript window",
                    'context_status': ContextManifestItem.STATUS_GREEN
                }
            )
            ContextRestoration.objects.get_or_create(
                conversation=root_conv,
                message=msg1,
                defaults={
                    'pinned_by': seed_user,
                    'reason': "Architecture requirement definition",
                    'is_active': True
                }
            )
            self.stdout.write(f"[7/8] Context Engine summary, embedding, manifest, and restoration verified")

            # 13. Product Analytics Event
            ProductEvent.objects.get_or_create(
                user=seed_user,
                event_name=ProductEvent.EVENT_CONVERSATION_CREATED,
                defaults={
                    'properties': {'seed': True, 'title': SEED_ROOT_TITLE}
                }
            )
            self.stdout.write(f"[8/8] Product analytics signal logged successfully")

        self.stdout.write(self.style.NOTICE("=" * 70))
        self.stdout.write(self.style.SUCCESS(" Database seeding complete! Test user credentials:"))
        self.stdout.write(f" Email   : {SEED_USER_EMAIL}")
        self.stdout.write(f" Password: {SEED_USER_PASSWORD}")
        self.stdout.write(self.style.NOTICE("=" * 70))
