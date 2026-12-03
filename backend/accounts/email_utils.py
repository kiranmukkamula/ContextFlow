import logging
from typing import Tuple, Optional
from urllib.parse import urlparse
from django.conf import settings
from django.core.mail import get_connection, send_mail

logger = logging.getLogger(__name__)


def get_smtp_credentials() -> Tuple[str, str]:
    """
    Retrieves SMTP credentials from Django settings with .env fallback.
    """
    email_user = getattr(settings, 'EMAIL_HOST_USER', '')
    email_pass = getattr(settings, 'EMAIL_HOST_PASSWORD', '')

    if not email_user or not email_pass:
        base_dir = getattr(settings, 'BASE_DIR', None)
        candidates = [base_dir / '.env', base_dir.parent / '.env'] if base_dir else []
        for env_candidate in candidates:
            if env_candidate and env_candidate.exists():
                try:
                    with open(env_candidate, 'r', encoding='utf-8') as f:
                        for line in f:
                            line = line.strip()
                            if line.startswith('EMAIL_HOST_USER='):
                                val = line.split('=', 1)[1].strip()
                                if val:
                                    email_user = val
                            elif line.startswith('EMAIL_HOST_PASSWORD='):
                                val = line.split('=', 1)[1].strip()
                                if val:
                                    email_pass = val
                except Exception:
                    pass

    return email_user, email_pass


def send_contextflow_email(
    recipient_email: str,
    subject: str,
    plain_message: str,
    html_message: str
) -> Tuple[bool, Optional[str]]:
    """
    Sends an email via Gmail SMTP with TLS and explicit timeout.
    Returns (success, error_message).
    """
    email_user, email_pass = get_smtp_credentials()
    if not email_user or not email_pass:
        msg = "SMTP credentials are not configured on the backend."
        logger.warning(msg)
        return False, msg

    try:
        connection = get_connection(
            backend='django.core.mail.backends.smtp.EmailBackend',
            host=getattr(settings, 'EMAIL_HOST', 'smtp.gmail.com'),
            port=getattr(settings, 'EMAIL_PORT', 587),
            username=email_user,
            password=email_pass,
            use_tls=getattr(settings, 'EMAIL_USE_TLS', True),
            timeout=15,
        )
        from_email = f"ContextFlow <{email_user}>"
        send_mail(
            subject=subject,
            message=plain_message,
            from_email=from_email,
            recipient_list=[recipient_email],
            html_message=html_message,
            connection=connection,
            fail_silently=False
        )
        return True, None
    except Exception as exc:
        logger.error(f"Failed to send email to {recipient_email}: {exc}")
        return False, str(exc)


def resolve_frontend_url(request=None) -> str:
    """
    Determines the matching frontend base URL (e.g. http://localhost:5173)
    from trusted Origin/Referer headers or settings.FRONTEND_URL.
    """
    default_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173').rstrip('/')
    if not request:
        return default_url

    allowed = set(getattr(settings, 'CORS_ALLOWED_ORIGINS', []) or [])
    origin = (request.headers.get('Origin') or '').rstrip('/')
    if origin and (origin in allowed or urlparse(origin).hostname in ('localhost', '127.0.0.1')):
        return origin

    return default_url


def send_registration_verification_email(user, token: str, frontend_url: str) -> Tuple[bool, Optional[str]]:
    """
    Emails a one-time confirmation & workspace redirect link to newly registered users.
    """
    verify_link = f"{frontend_url.rstrip('/')}/?verify_token={token}"
    display_name = user.name.strip() if user.name else user.email.split('@')[0]

    subject = "Congrats on registering for ContextFlow — Verify Your Email"
    plain_message = (
        f"Hello {display_name},\n\n"
        f"Congrats on registering with ContextFlow!\n\n"
        f"Please click this one-time link to verify your email address and go straight to the main ContextFlow chatbot workspace:\n"
        f"{verify_link}\n\n"
        f"Note: For your security, this verification link works ONLY ONCE and expires in 24 hours.\n"
        f"If you did not create a ContextFlow account, you can safely ignore this email.\n\n"
        f"— The ContextFlow Team"
    )
    html_message = f"""
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 540px; margin: 0 auto; padding: 28px; border: 1px solid #e7e5e4; border-radius: 14px; background-color: #ffffff;">
      <div style="text-align: center; margin-bottom: 22px;">
        <div style="display: inline-block; background-color: #d97757; color: #ffffff; font-weight: bold; font-size: 18px; width: 46px; height: 46px; line-height: 46px; border-radius: 12px;">CF</div>
        <h2 style="color: #1c1917; margin: 14px 0 6px 0; font-size: 22px;">Congrats on Registering for ContextFlow!</h2>
        <p style="color: #78716c; font-size: 14px; margin: 0;">One quick step left to enter your AI workspace</p>
      </div>
      <p style="color: #44403c; font-size: 14px; line-height: 1.6; margin-bottom: 20px;">
        Hi <strong>{display_name}</strong>, thank you for signing up with <strong>{user.email}</strong>. Click the one-time button below to verify your email address and open the main ContextFlow chatbot page:
      </p>
      <div style="text-align: center; margin: 28px 0;">
        <a href="{verify_link}" style="display: inline-block; background-color: #d97757; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 15px; padding: 13px 28px; border-radius: 10px; box-shadow: 0 2px 6px rgba(217,119,87,0.3);">
          Verify Email &amp; Open ContextFlow
        </a>
      </div>
      <div style="background-color: #faf9f5; border: 1px solid #e7e5e4; border-radius: 10px; padding: 12px 14px; margin-bottom: 18px;">
        <div style="font-size: 11px; color: #78716c; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px;">One-Time Redirect Link</div>
        <div style="font-family: monospace; font-size: 12px; color: #44403c; word-break: break-all;">{verify_link}</div>
      </div>
      <p style="color: #57534e; font-size: 12.5px; line-height: 1.5; margin-bottom: 6px;">
        For security, this link can only be used <strong>once</strong> and expires in <strong>24 hours</strong>.
      </p>
      <p style="color: #78716c; font-size: 12px; line-height: 1.5; margin: 0;">
        If you didn't sign up for ContextFlow, you can safely ignore this message.
      </p>
      <hr style="border: none; border-top: 1px solid #e7e5e4; margin: 22px 0;" />
      <p style="color: #a8a29e; font-size: 11px; text-align: center; margin: 0;">ContextFlow &bull; Context-Aware AI Chat &amp; Branching</p>
    </div>
    """

    return send_contextflow_email(
        recipient_email=user.email,
        subject=subject,
        plain_message=plain_message,
        html_message=html_message,
    )
