import logging
import time
from datetime import datetime, timezone
from django.db import connection
from django.conf import settings
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny

logger = logging.getLogger(__name__)

class HealthCheckView(APIView):
    """
    Production health check endpoint for load balancers, orchestrators, and monitoring probes.
    GET /api/v1/health/
    """
    permission_classes = [AllowAny]
    throttle_scope = 'health'

    def get(self, request, *args, **kwargs):
        overall_status = "healthy"
        status_code = status.HTTP_200_OK
        components = {}

        # 1. Database Check
        db_start = time.perf_counter()
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1;")
                row = cursor.fetchone()
                if row and row[0] == 1:
                    db_latency_ms = round((time.perf_counter() - db_start) * 1000, 2)
                    components['database'] = {
                        'status': 'connected',
                        'latency_ms': db_latency_ms,
                        'vendor': connection.vendor
                    }
                else:
                    overall_status = "unhealthy"
                    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
                    components['database'] = {'status': 'unexpected_query_result'}
        except Exception as exc:
            logger.error(f"Health check database failure: {exc}")
            overall_status = "unhealthy"
            status_code = status.HTTP_503_SERVICE_UNAVAILABLE
            components['database'] = {
                'status': 'disconnected',
                'error': str(exc)
            }

        # 2. Redis / Cache Check
        redis_start = time.perf_counter()
        try:
            import redis
            redis_url = getattr(settings, 'REDIS_URL', 'redis://localhost:6379/0')
            client = redis.from_url(redis_url, socket_connect_timeout=1, socket_timeout=1)
            if client.ping():
                redis_latency_ms = round((time.perf_counter() - redis_start) * 1000, 2)
                components['redis'] = {
                    'status': 'connected',
                    'latency_ms': redis_latency_ms
                }
            else:
                components['redis'] = {'status': 'ping_failed'}
                if overall_status == "healthy":
                    overall_status = "degraded"
        except Exception as exc:
            # If redis is optional in dev / local test, mark degraded rather than down
            components['redis'] = {
                'status': 'unavailable',
                'detail': str(exc)
            }
            if overall_status == "healthy":
                overall_status = "degraded"

        # 3. AI Providers Configured
        groq_configured = bool(getattr(settings, 'GROQ_API_KEY', '') or __import__('os').environ.get('GROQ_API_KEY'))
        gemini_configured = bool(getattr(settings, 'GEMINI_API_KEY', '') or __import__('os').environ.get('GEMINI_API_KEY'))
        if not groq_configured or not gemini_configured:
            for env_candidate in [getattr(settings, 'BASE_DIR', None) and settings.BASE_DIR / '.env', getattr(settings, 'BASE_DIR', None) and settings.BASE_DIR.parent / '.env']:
                if env_candidate and env_candidate.exists():
                    try:
                        with open(env_candidate, 'r', encoding='utf-8') as f:
                            for line in f:
                                line = line.strip()
                                if line.startswith('GROQ_API_KEY=') and len(line.split('=', 1)[1].strip()) > 5:
                                    groq_configured = True
                                elif line.startswith('GEMINI_API_KEY=') and len(line.split('=', 1)[1].strip()) > 5:
                                    gemini_configured = True
                    except Exception:
                        pass

        components['ai_providers'] = {
            'active_provider': getattr(settings, 'LLM_PROVIDER', 'groq'),
            'groq_configured': groq_configured,
            'gemini_configured': gemini_configured,
        }

        payload = {
            'status': overall_status,
            'timestamp': datetime.now(timezone.utc).isoformat(),
            'version': '1.0.0',
            'components': components
        }

        return Response(payload, status=status_code)
