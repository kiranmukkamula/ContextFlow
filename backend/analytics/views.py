from rest_framework import views, permissions, status
from rest_framework.response import Response
from django.db.models import Count, Avg
from .models import ProductEvent

class AnalyticsSummaryView(views.APIView):
    """
    GET /api/v1/analytics/summary/
    Returns privacy-safe aggregated product usage metrics.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request, *args, **kwargs):
        user = request.user
        qs = ProductEvent.objects.all() if user.is_staff else ProductEvent.objects.filter(user=user)

        total_events = qs.count()

        # Group by event_name
        event_counts = dict(
            qs.values('event_name')
            .annotate(count=Count('id'))
            .values_list('event_name', 'count')
        )

        completed_ai_events = qs.filter(event_name=ProductEvent.EVENT_AI_REQUEST_COMPLETED).count()
        failed_ai_events = qs.filter(event_name=ProductEvent.EVENT_AI_REQUEST_FAILED).count()
        total_ai = completed_ai_events + failed_ai_events
        success_rate = round((completed_ai_events / total_ai) * 100, 1) if total_ai > 0 else 100.0

        return Response({
            'total_events': total_events,
            'event_breakdown': {
                'conversations_created': event_counts.get(ProductEvent.EVENT_CONVERSATION_CREATED, 0),
                'branches_created': event_counts.get(ProductEvent.EVENT_BRANCH_CREATED, 0),
                'merges_previewed': event_counts.get(ProductEvent.EVENT_MERGE_PREVIEWED, 0),
                'merges_committed': event_counts.get(ProductEvent.EVENT_MERGE_COMMITTED, 0),
                'conflicts_resolved': event_counts.get(ProductEvent.EVENT_CONFLICT_RESOLVED, 0),
                'context_restored': event_counts.get(ProductEvent.EVENT_CONTEXT_RESTORED, 0),
                'ai_requests_completed': completed_ai_events,
                'ai_requests_failed': failed_ai_events,
            },
            'ai_performance': {
                'total_ai_requests': total_ai,
                'success_rate_percent': success_rate,
            }
        }, status=status.HTTP_200_OK)
