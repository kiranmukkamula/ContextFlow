from django.urls import path
from .views import (
    MergePreviewView,
    MergeAnalyzeView,
    MergeAIDecideView,
    MergeCommitView,
    MergeDetailView,
    MergeRollbackView,
    MergeResolveView,
    MergeConflictsListView,
    ConversationClaimsListView,
    ConversationMergesListView,
    ConversationArtifactsListView
)

urlpatterns = [
    # Merges endpoints
    path('merges/preview/', MergePreviewView.as_view(), name='merge_preview'),
    path('merges/analyze/', MergeAnalyzeView.as_view(), name='merge_analyze'),
    path('merges/ai-decide/', MergeAIDecideView.as_view(), name='merge_ai_decide'),
    path('merges/', MergeCommitView.as_view(), name='merge_commit'),
    path('merges/<uuid:id>/', MergeDetailView.as_view(), name='merge_detail'),
    path('merges/<uuid:id>/resolve/', MergeResolveView.as_view(), name='merge_resolve'),
    path('merges/<uuid:id>/conflicts/', MergeConflictsListView.as_view(), name='merge_conflicts'),
    path('merges/<uuid:id>/rollback/', MergeRollbackView.as_view(), name='merge_rollback'),

    # Conversation-scoped claims, merges & artifact endpoints
    path('conversations/<uuid:id>/claims/', ConversationClaimsListView.as_view(), name='conversation_claims'),
    path('conversations/<uuid:id>/merges/', ConversationMergesListView.as_view(), name='conversation_merges'),
    path('conversations/<uuid:id>/context-artifacts/', ConversationArtifactsListView.as_view(), name='conversation_context_artifacts'),
]
