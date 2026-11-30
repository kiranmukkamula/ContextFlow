from django.urls import path
from .views import (
    ConversationBranchesView,
    BranchDetailView,
    BranchMessagesView
)

urlpatterns = [
    # Conversation-scoped endpoints
    path('conversations/<uuid:conversation_id>/branches/', ConversationBranchesView.as_view(), name='conversation_branches'),

    # Branch-specific endpoints
    path('branches/<uuid:id>/', BranchDetailView.as_view(), name='branch_detail'),
    path('branches/<uuid:id>/messages/', BranchMessagesView.as_view(), name='branch_messages'),
]
