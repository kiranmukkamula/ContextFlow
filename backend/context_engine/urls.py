from django.urls import path
from .views import (
    LatestContextManifestView,
    ContextManifestsListView,
    ContextSegmentsView,
    ConversationSummariesListView,
    ContextRestoreView,
    ContextUnrestoreView,
    ContextRetrievalPreviewView,
    ConversationCapsuleView,
    TokenConsumptionView
)

urlpatterns = [
    path('context/token-consumption/', TokenConsumptionView.as_view(), name='context_token_consumption'),
    path('conversations/<uuid:id>/capsule/', ConversationCapsuleView.as_view(), name='conversation_capsule'),
    path('conversations/<uuid:id>/context-manifest/', LatestContextManifestView.as_view(), name='conversation_latest_manifest'),
    path('conversations/<uuid:id>/context-manifests/', ContextManifestsListView.as_view(), name='conversation_manifest_history'),
    path('conversations/<uuid:id>/context-segments/', ContextSegmentsView.as_view(), name='conversation_context_segments'),
    path('conversations/<uuid:id>/summaries/', ConversationSummariesListView.as_view(), name='conversation_summaries'),
    path('conversations/<uuid:id>/context/restore/', ContextRestoreView.as_view(), name='conversation_context_restore'),
    path('conversations/<uuid:id>/context/restore/<uuid:item_id>/', ContextUnrestoreView.as_view(), name='conversation_context_unrestore'),
    path('conversations/<uuid:id>/context/retrieval/', ContextRetrievalPreviewView.as_view(), name='conversation_context_retrieval'),
]
