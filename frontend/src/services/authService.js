import { apiClient } from './api';

export const authService = {
  async register({ email, name, password, password_confirm }) {
    const response = await apiClient.post('/auth/register/', {
      email,
      name,
      password,
      password_confirm,
    });
    return response.data;
  },

  async verifyEmail({ token }) {
    const response = await apiClient.post('/auth/verify-email/', { token });
    return response.data;
  },

  async resendVerification({ email }) {
    const response = await apiClient.post('/auth/resend-verification/', { email });
    return response.data;
  },

  async login({ email, password }) {
    const response = await apiClient.post('/auth/login/', {
      email,
      password,
    });
    return response.data;
  },

  async requestOTP({ email }) {
    const response = await apiClient.post('/auth/forgot-password/request-otp/', { email });
    return response.data;
  },

  async verifyOTP({ email, otp }) {
    const response = await apiClient.post('/auth/forgot-password/verify-otp/', { email, otp });
    return response.data;
  },

  async confirmResetPasswordWithOTP({ email, otp, password, password_confirm }) {
    const response = await apiClient.post('/auth/forgot-password/confirm-reset/', {
      email,
      otp,
      password,
      password_confirm,
    });
    return response.data;
  },

  async resetPassword({ email, password, password_confirm }) {
    const response = await apiClient.post('/auth/reset-password/', {
      email,
      password,
      password_confirm,
    });
    return response.data;
  },

  async getProfile() {
    const response = await apiClient.get('/auth/profile/');
    return response.data;
  },

  async changePassword({ old_password, new_password }) {
    const response = await apiClient.post('/auth/change-password/', {
      old_password,
      new_password,
    });
    return response.data;
  },
};
