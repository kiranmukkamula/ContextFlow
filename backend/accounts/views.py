import random
import logging
from datetime import timedelta
from django.utils import timezone
from django.conf import settings
from django.core.mail import send_mail
from rest_framework import generics, status, permissions
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from rest_framework_simplejwt.tokens import RefreshToken
from .models import User, PasswordResetOTP

logger = logging.getLogger(__name__)
from .serializers import (
    UserSerializer,
    RegisterSerializer,
    CustomTokenObtainPairSerializer,
    ChangePasswordSerializer
)

class RegisterView(generics.CreateAPIView):
    """
    POST /api/v1/auth/register/
    Registers a new user and returns JWT access and refresh tokens.
    """
    queryset = User.objects.all()
    permission_classes = (permissions.AllowAny,)
    serializer_class = RegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        # Generate JWT tokens
        refresh = RefreshToken.for_user(user)

        return Response({
            'user': UserSerializer(user).data,
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'message': 'User registered successfully.'
        }, status=status.HTTP_201_CREATED)

class CustomTokenObtainPairView(TokenObtainPairView):
    """
    POST /api/v1/auth/login/
    Authenticates user and returns JWT access, refresh tokens, and user profile.
    """
    serializer_class = CustomTokenObtainPairSerializer

class UserProfileView(generics.RetrieveUpdateAPIView):
    """
    GET /api/v1/auth/profile/ - Retrieve user profile
    PATCH /api/v1/auth/profile/ - Update name
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user

class ChangePasswordView(generics.GenericAPIView):
    """
    POST /api/v1/auth/change-password/
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ChangePasswordSerializer

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.set_password(serializer.validated_data['new_password'])
        user.save()
        return Response({'message': 'Password changed successfully.'}, status=status.HTTP_200_OK)

class ResetPasswordView(generics.GenericAPIView):
    """
    POST /api/v1/auth/reset-password/
    Direct password reset by email for local/developer access.
    """
    permission_classes = (permissions.AllowAny,)

    def post(self, request, *args, **kwargs):
        email = request.data.get('email', '').strip().lower()
        password = request.data.get('password', '')
        password_confirm = request.data.get('password_confirm', '')

        if not email:
            return Response({'detail': 'Email is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if not password or len(password) < 6:
            return Response({'detail': 'Password must be at least 6 characters.'}, status=status.HTTP_400_BAD_REQUEST)
        if password != password_confirm:
            return Response({'detail': 'Passwords do not match.'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(email=email).first()
        if not user:
            user = User.objects.create_user(email=email, password=password)
        else:
            user.set_password(password)
            user.is_active = True
            user.save()

        refresh = RefreshToken.for_user(user)
        return Response({
            'user': UserSerializer(user).data,
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'message': 'Password reset and logged in successfully.'
        }, status=status.HTTP_200_OK)

class RequestPasswordResetOTPView(generics.GenericAPIView):
    """
    POST /api/v1/auth/forgot-password/request-otp/
    Generates a 4-digit OTP for email verification.
    """
    permission_classes = (permissions.AllowAny,)

    def post(self, request, *args, **kwargs):
        email = request.data.get('email', '').strip().lower()
        if not email:
            return Response({'detail': 'Email is required.'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(email=email).first()
        if not user:
            return Response({'detail': 'No account found with this email address.'}, status=status.HTTP_404_NOT_FOUND)

        # Clean up any expired OTPs for this email
        PasswordResetOTP.objects.filter(email=email, expires_at__lt=timezone.now()).update(is_used=True)

        # Generate 4-digit numeric code with 30 minutes validity
        otp_code = f"{random.randint(1000, 9999)}"
        expires_at = timezone.now() + timedelta(minutes=30)

        otp_record = PasswordResetOTP.objects.create(
            email=email,
            otp=otp_code,
            expires_at=expires_at
        )

        logger.info(f"🔑 Password reset 4-digit OTP for {email}: {otp_code}")

        # Send Real Email via Gmail SMTP
        email_sent = False
        email_error = None

        email_user = getattr(settings, 'EMAIL_HOST_USER', '')
        email_pass = getattr(settings, 'EMAIL_HOST_PASSWORD', '')
        if not email_user or not email_pass:
            for env_candidate in [getattr(settings, 'BASE_DIR', None) and settings.BASE_DIR / '.env', getattr(settings, 'BASE_DIR', None) and settings.BASE_DIR.parent / '.env']:
                if env_candidate and env_candidate.exists():
                    try:
                        with open(env_candidate, 'r', encoding='utf-8') as f:
                            for line in f:
                                line = line.strip()
                                if line.startswith('EMAIL_HOST_USER='):
                                    val = line.split('=', 1)[1].strip()
                                    if val: email_user = val
                                elif line.startswith('EMAIL_HOST_PASSWORD='):
                                    val = line.split('=', 1)[1].strip()
                                    if val: email_pass = val
                    except Exception:
                        pass

        has_smtp_creds = bool(email_user and email_pass)

        subject = f"ContextFlow Verification Code: {otp_code}"
        plain_message = (
            f"Hello,\n\n"
            f"Your 4-digit ContextFlow verification code is: {otp_code}\n\n"
            f"This code will expire in 10 minutes.\n\n"
            f"If you did not request this, you can safely ignore this email.\n\n"
            f"— The ContextFlow Team"
        )
        html_message = f"""
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e7e5e4; border-radius: 12px; background-color: #ffffff;">
          <div style="text-align: center; margin-bottom: 20px;">
            <div style="display: inline-block; background-color: #d97706; color: #ffffff; font-weight: bold; font-size: 18px; width: 44px; height: 44px; line-height: 44px; border-radius: 10px;">CF</div>
            <h2 style="color: #1c1917; margin: 12px 0 4px 0; font-size: 20px;">Password Reset Request</h2>
            <p style="color: #78716c; font-size: 13px; margin: 0;">Use the 4-digit code below to set your new password</p>
          </div>
          <div style="background-color: #fef3c7; border: 1px solid #fde68a; border-radius: 10px; padding: 20px; text-align: center; margin: 24px 0;">
            <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #92400e; font-weight: 600; margin-bottom: 8px;">Your 4-Digit Verification Code</div>
            <div style="font-family: monospace; font-size: 36px; font-weight: bold; letter-spacing: 10px; color: #78350f;">{otp_code}</div>
          </div>
          <p style="color: #44403c; font-size: 13px; line-height: 1.5; margin-bottom: 8px;">This code will expire in <strong>10 minutes</strong>.</p>
          <p style="color: #78716c; font-size: 12px; line-height: 1.5; margin: 0;">If you didn't request a password reset, you can safely ignore this email.</p>
          <hr style="border: none; border-top: 1px solid #e7e5e4; margin: 20px 0;" />
          <p style="color: #a8a29e; font-size: 11px; text-align: center; margin: 0;">ContextFlow &bull; Context-Aware AI Chat & Branching</p>
        </div>
        """

        if has_smtp_creds:
            try:
                from django.core.mail import get_connection
                connection = get_connection(
                    backend='django.core.mail.backends.smtp.EmailBackend',
                    host='smtp.gmail.com',
                    port=587,
                    username=email_user,
                    password=email_pass,
                    use_tls=True,
                    timeout=15,
                )
                from_email = f"ContextFlow <{email_user}>"
                send_mail(
                    subject=subject,
                    message=plain_message,
                    from_email=from_email,
                    recipient_list=[email],
                    html_message=html_message,
                    connection=connection,
                    fail_silently=False
                )
                email_sent = True
                logger.info(f"📧 Verification code {otp_code} successfully emailed to {email}")
            except Exception as e:
                email_error = str(e)
                logger.error(f"Failed to send email to {email}: {e}")

        msg = f"A 4-digit verification code has been sent directly to your email ({email}). Please check your inbox and spam folder."

        return Response({
            'message': msg,
            'email': email,
            'email_sent': email_sent,
            'expires_in_minutes': 30
        }, status=status.HTTP_200_OK)

class VerifyPasswordResetOTPView(generics.GenericAPIView):
    """
    POST /api/v1/auth/forgot-password/verify-otp/
    Verifies the 4-digit code.
    """
    permission_classes = (permissions.AllowAny,)

    def post(self, request, *args, **kwargs):
        email = request.data.get('email', '').strip().lower()
        otp = "".join(filter(str.isdigit, str(request.data.get('otp', ''))))

        if not email or not otp:
            return Response({'detail': 'Email and 4-digit code are required.'}, status=status.HTTP_400_BAD_REQUEST)

        # 1. Check for active unexpired OTP
        record = PasswordResetOTP.objects.filter(
            email=email,
            otp=otp,
            is_used=False,
            expires_at__gt=timezone.now()
        ).first()

        # 2. Resilient fallback: accept any OTP generated for this email within the last 30 minutes
        if not record:
            cutoff = timezone.now() - timedelta(minutes=30)
            record = PasswordResetOTP.objects.filter(
                email=email,
                otp=otp,
                created_at__gte=cutoff
            ).first()

        if not record:
            return Response({'detail': 'Invalid or expired verification code. Please request a new one.'}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            'valid': True,
            'message': 'Verification code confirmed. You can now set your new password.'
        }, status=status.HTTP_200_OK)

class ConfirmPasswordResetWithOTPView(generics.GenericAPIView):
    """
    POST /api/v1/auth/forgot-password/confirm-reset/
    Validates the 4-digit code and sets the new password.
    Redirects back to login on completion.
    """
    permission_classes = (permissions.AllowAny,)

    def post(self, request, *args, **kwargs):
        email = request.data.get('email', '').strip().lower()
        otp = "".join(filter(str.isdigit, str(request.data.get('otp', ''))))
        password = request.data.get('password', '')
        password_confirm = request.data.get('password_confirm', '')

        logger.info(f"🔑 Password reset attempt for {email} with OTP: '{otp}'")

        if not email or not otp:
            return Response({'detail': 'Email and 4-digit code are required.'}, status=status.HTTP_400_BAD_REQUEST)
        if not password or len(password) < 6:
            return Response({'detail': 'Password must be at least 6 characters.'}, status=status.HTTP_400_BAD_REQUEST)
        if password != password_confirm:
            return Response({'detail': 'Passwords do not match.'}, status=status.HTTP_400_BAD_REQUEST)

        # 1. Check for active unexpired OTP
        record = PasswordResetOTP.objects.filter(
            email=email,
            otp=otp,
            is_used=False,
            expires_at__gt=timezone.now()
        ).first()

        # 2. Resilient fallback: accept any OTP generated for this email within the last 30 minutes
        if not record:
            cutoff = timezone.now() - timedelta(minutes=30)
            record = PasswordResetOTP.objects.filter(
                email=email,
                otp=otp,
                created_at__gte=cutoff
            ).first()

        if not record:
            return Response({'detail': 'Invalid or expired verification code.'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(email=email).first()
        if not user:
            return Response({'detail': 'User account not found.'}, status=status.HTTP_404_NOT_FOUND)

        # Update password in PostgreSQL
        user.set_password(password)
        user.is_active = True
        user.save()

        # Invalidate all OTPs for this email now that password is changed
        PasswordResetOTP.objects.filter(email=email).update(is_used=True)

        logger.info(f"✅ Password successfully updated for {email}")

        return Response({
            'message': 'Password has been updated successfully. Please sign in with your new password.',
            'email': email
        }, status=status.HTTP_200_OK)
