from django.contrib import admin
from django.urls import path, include
from common.health import HealthCheckView

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/v1/health/', HealthCheckView.as_view(), name='health-check'),
    path('api/v1/auth/', include('accounts.urls')),
    path('api/v1/conversations/', include('conversations.urls')),
    path('api/v1/conversations/', include('conversation_messages.urls')),
    path('api/v1/', include('branching.urls')),
    path('api/v1/', include('merging.urls')),
    path('api/v1/', include('context_engine.urls')),
    path('api/v1/ai/', include('ai.urls')),
    path('api/v1/analytics/', include('analytics.urls')),
]
