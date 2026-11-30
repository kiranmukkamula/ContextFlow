from django.urls import path
from .views import ChatAPIView, ModelListAPIView

urlpatterns = [
    path('chat/', ChatAPIView.as_view(), name='ai_chat'),
    path('models/', ModelListAPIView.as_view(), name='ai_models'),
]
