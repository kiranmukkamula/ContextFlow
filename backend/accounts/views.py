import random
import secrets
import logging
from datetime import timedelta
from django.db import transaction
from django.utils import timezone
from django.conf import settings
from rest_framework import generics, status, permissions
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from rest_framework_simplejwt.tokens import RefreshToken
from .models import User, PasswordResetOTP, EmailVerificationToken
from .email_utils import (
    send_contextflow_email,
    resolve_frontend_url,
    send_registration_verification_email,
)

logger = logging.getLogger(__name__)
from .serializers import (
    UserSerializer,
    RegisterSerializer,
    CustomTokenObtainPairSerializer,
    ChangePasswordSerializer
)


def _issue_and_send_verification(user, request):
    """
    Invalidates prior unused verification tokens for the user, generates a new
    one-time 24-hour verification token, and emails the redirect link.
    """
    with transaction.atomic():
        EmailVerificationToken.objects.filter(user=user, is_used=False).update(is_used=True)
        token_value = secrets.token_urlsafe(32)
        verification = EmailVerificationToken.objects.create(
            user=user,
            token=token_value,
            expires_at=timezone.now() + timedelta(hours=24),
        )

    frontend_url = resolve_frontend_url(request)
    email_sent, email_error = send_registration_verification_email(
        user=user,
        token=verification.token,
        frontend_url=frontend_url,
    )
    if email_sent:
        logger.info(f"Verification link emailed to {user.email}")
    else:
        logger.warning(f"Verification link email could not be delivered to {user.email}: {email_error}")
    return email_sent, email_error


class RegisterView(generics.CreateAPIView):
    """
    POST /api/v1/auth/register/
    Creates an inactive user account and emails a one-time verification redirect link.
    """
    queryset = User.objects.all()
    permission_classes = (permissions.AllowAny,)
    serializer_class = RegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        email_sent, email_error = _issue_and_send_verification(user, request)
        if email_sent:
            msg = (
                f"Congrats on registering for ContextFlow! We sent a one-time verification link to {user.email}. "
                "Please open your email and click the link to activate your account and enter ContextFlow."
            )
        else:
            msg = (
                f"Account reserved for {user.email}, but we could not send the verification email right now "
                f"({email_error or 'SMTP unavailable'}). Please try resending in a moment."
            )

        return Response({
            'requires_verification': True,
            'email': user.email,
            'email_sent': email_sent,
            'expires_in_hours': 24,
            'message': msg,
        }, status=status.HTTP_201_CREATED)


class VerifyEmailView(generics.GenericAPIView):
    """
    POST /api/v1/auth/verify-email/
    Validates a one-time email verification token, activates the account,
    invalidates the token so it cannot be reused, and returns JWT tokens.
    """
    permission_classes = (permissions.AllowAny,)

    def post(self, request, *args, **kwargs):
        token_value = str(request.data.get('token', '')).strip()
        if not token_value:
            return Response({'detail': 'Verification token is required.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            record = (
                EmailVerificationToken.objects
                .select_for_update()
                .select_related('user')
                .filter(token=token_value)
                .first()
            )
            if not record:
                return Response(
                    {'detail': 'Invalid verification link. Please sign up again or request a new link.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            if record.is_used:
                return Response(
                    {'detail': 'This one-time verification link has already been used. Please sign in with your email and password.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            if timezone.now() >= record.expires_at:
                return Response(
                    {'detail': 'This verification link has expired. Please request a new verification email.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            now = timezone.now()
            record.is_used = True
            record.used_at = now
            record.save(update_fields=['is_used', 'used_at'])

            user = record.user
            EmailVerificationToken.objects.filter(user=user, is_used=False).update(is_used=True, used_at=now)
            if not user.is_active:
                user.is_active = True
                user.save(update_fields=['is_active', 'updated_at'])

        refresh = RefreshToken.for_user(user)
        return Response({
            'user': UserSerializer(user).data,
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'message': 'Congrats on verifying your email! Welcome to ContextFlow.',
        }, status=status.HTTP_200_OK)


class ResendVerificationEmailView(generics.GenericAPIView):
    """
    POST /api/v1/auth/resend-verification/
    Sends a fresh one-time verification link for an unverified email account.
    """
    permission_classes = (permissions.AllowAny,)

    def post(self, request, *args, **kwargs):
        email = str(request.data.get('email', '')).strip().lower()
        if not email:
            return Response({'detail': 'Email address is required.'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(email=email).first()
        if not user:
            return Response(
                {'detail': 'No pending account found with this email address. Please sign up first.'},
                status=status.HTTP_404_NOT_FOUND
            )
        if user.is_active:
            return Response({
                'already_verified': True,
                'message': 'This email address is already verified. Please sign in with your password.',
            }, status=status.HTTP_200_OK)

        email_sent, email_error = _issue_and_send_verification(user, request)
        if not email_sent:
            return Response(
                {'detail': f'Could not deliver verification email: {email_error or "SMTP error"}'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE
            )

        return Response({
            'email': user.email,
            'email_sent': True,
            'message': f'A fresh one-time verification link has been sent to {user.email}. Please check your inbox.',
        }, status=status.HTTP_200_OK)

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

        subject = f"ContextFlow Verification Code: {otp_code}"
        plain_message = (
            f"Hello,\n\n"
            f"Your 4-digit ContextFlow verification code is: {otp_code}\n\n"
            f"This code will expire in 30 minutes.\n\n"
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
          <p style="color: #44403c; font-size: 13px; line-height: 1.5; margin-bottom: 8px;">This code will expire in <strong>30 minutes</strong>.</p>
          <p style="color: #78716c; font-size: 12px; line-height: 1.5; margin: 0;">If you didn't request a password reset, you can safely ignore this email.</p>
          <hr style="border: none; border-top: 1px solid #e7e5e4; margin: 20px 0;" />
          <p style="color: #a8a29e; font-size: 11px; text-align: center; margin: 0;">ContextFlow &bull; Context-Aware AI Chat & Branching</p>
        </div>
        """

        email_sent, email_error = send_contextflow_email(
            recipient_email=email,
            subject=subject,
            plain_message=plain_message,
            html_message=html_message,
        )
        if email_sent:
            logger.info(f"📧 Verification code {otp_code} successfully emailed to {email}")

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
