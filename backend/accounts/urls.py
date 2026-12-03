from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    RegisterView,
    VerifyEmailView,
    ResendVerificationEmailView,
    CustomTokenObtainPairView,
    UserProfileView,
    ChangePasswordView,
    ResetPasswordView,
    RequestPasswordResetOTPView,
    VerifyPasswordResetOTPView,
    ConfirmPasswordResetWithOTPView
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='auth_register'),
    path('verify-email/', VerifyEmailView.as_view(), name='auth_verify_email'),
    path('resend-verification/', ResendVerificationEmailView.as_view(), name='auth_resend_verification'),
    path('login/', CustomTokenObtainPairView.as_view(), name='auth_login'),
    path('reset-password/', ResetPasswordView.as_view(), name='auth_reset_password'),
    path('forgot-password/request-otp/', RequestPasswordResetOTPView.as_view(), name='auth_request_otp'),
    path('forgot-password/verify-otp/', VerifyPasswordResetOTPView.as_view(), name='auth_verify_otp'),
    path('forgot-password/confirm-reset/', ConfirmPasswordResetWithOTPView.as_view(), name='auth_confirm_reset'),
    path('refresh/', TokenRefreshView.as_view(), name='auth_refresh'),
    path('profile/', UserProfileView.as_view(), name='auth_profile'),
    path('change-password/', ChangePasswordView.as_view(), name='auth_change_password'),
]