from django.urls import path
from .views import ConversationMessageListView

urlpatterns = [
    path('<uuid:conversation_id>/messages/', ConversationMessageListView.as_view(), name='conversation_messages'),
]
