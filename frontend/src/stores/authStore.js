import { create } from 'zustand';
import { authService } from '../services/authService';

export const useAuthStore = create((set) => ({
  user: null,
  access: null,
  refresh: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,

  initAuth: () => {
    try {
      const stored = localStorage.getItem('contextflow_auth');
      if (stored) {
        const { user, access, refresh } = JSON.parse(stored);
        if (access) {
          set({ user, access, refresh, isAuthenticated: true, isLoading: false });
          return;
        }
      }
    } catch (err) {
      console.error('Failed to restore auth session:', err);
    }
    set({ user: null, access: null, refresh: null, isAuthenticated: false, isLoading: false });
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const data = await authService.login({ email: email.trim(), password });
      const authData = {
        user: data.user,
        access: data.access,
        refresh: data.refresh,
      };
      localStorage.setItem('contextflow_auth', JSON.stringify(authData));
      set({ ...authData, isAuthenticated: true, isLoading: false });
      return data;
    } catch (err) {
      let msg = 'Login failed. Please check your credentials.';
      if (err.response?.data) {
        const data = err.response.data;
        if (typeof data === 'string') {
          msg = data;
        } else if (data.detail) {
          msg = data.detail;
        } else if (data.non_field_errors) {
          msg = Array.isArray(data.non_field_errors) ? data.non_field_errors.join(' ') : data.non_field_errors;
        } else if (typeof data === 'object') {
          msg = Object.entries(data)
            .map(([field, errs]) => `${field}: ${Array.isArray(errs) ? errs.join(', ') : errs}`)
            .join(' | ');
        }
      } else if (err.message) {
        msg = err.message;
      }
      set({ error: msg, isLoading: false });
      throw new Error(msg);
    }
  },

  register: async (email, password, password_confirm, name) => {
    set({ isLoading: true, error: null });
    try {
      const data = await authService.register({
        email: email.trim(),
        password,
        password_confirm,
        name: name?.trim() || '',
      });
      const authData = {
        user: data.user,
        access: data.access,
        refresh: data.refresh,
      };
      localStorage.setItem('contextflow_auth', JSON.stringify(authData));
      set({ ...authData, isAuthenticated: true, isLoading: false });
      return data;
    } catch (err) {
      let msg = 'Registration failed.';
      if (err.response?.data) {
        const data = err.response.data;
        if (typeof data === 'string') {
          msg = data;
        } else if (data.detail) {
          msg = data.detail;
        } else if (typeof data === 'object') {
          msg = Object.entries(data)
            .map(([field, errs]) => `${field}: ${Array.isArray(errs) ? errs.join(', ') : errs}`)
            .join(' | ');
        }
      } else if (err.message) {
        msg = err.message;
      }
      set({ error: msg, isLoading: false });
      throw new Error(msg);
    }
  },

  requestOTP: async (email) => {
    set({ isLoading: true, error: null });
    try {
      const data = await authService.requestOTP({ email: email.trim() });
      set({ isLoading: false });
      return data;
    } catch (err) {
      const msg = err.response?.data?.detail || err.response?.data?.message || err.message || 'Failed to send OTP code.';
      set({ error: msg, isLoading: false });
      throw new Error(msg);
    }
  },

  verifyOTP: async (email, otp) => {
    set({ isLoading: true, error: null });
    try {
      const data = await authService.verifyOTP({ email: email.trim(), otp: otp.trim() });
      set({ isLoading: false });
      return data;
    } catch (err) {
      const msg = err.response?.data?.detail || err.response?.data?.message || err.message || 'Invalid or expired OTP code.';
      set({ error: msg, isLoading: false });
      throw new Error(msg);
    }
  },

  confirmResetPasswordWithOTP: async (email, otp, password, password_confirm) => {
    set({ isLoading: true, error: null });
    try {
      const data = await authService.confirmResetPasswordWithOTP({
        email: email.trim(),
        otp: otp.trim(),
        password,
        password_confirm,
      });
      set({ isLoading: false });
      return data;
    } catch (err) {
      const msg = err.response?.data?.detail || err.response?.data?.message || err.message || 'Failed to update password.';
      set({ error: msg, isLoading: false });
      throw new Error(msg);
    }
  },

  resetPassword: async (email, password, password_confirm) => {
    set({ isLoading: true, error: null });
    try {
      const data = await authService.resetPassword({
        email: email.trim(),
        password,
        password_confirm,
      });
      const authData = {
        user: data.user,
        access: data.access,
        refresh: data.refresh,
      };
      localStorage.setItem('contextflow_auth', JSON.stringify(authData));
      set({ ...authData, isAuthenticated: true, isLoading: false });
      return data;
    } catch (err) {
      let msg = 'Password reset failed.';
      if (err.response?.data) {
        const data = err.response.data;
        if (typeof data === 'string') {
          msg = data;
        } else if (data.detail) {
          msg = data.detail;
        } else if (typeof data === 'object') {
          msg = Object.entries(data)
            .map(([field, errs]) => `${field}: ${Array.isArray(errs) ? errs.join(', ') : errs}`)
            .join(' | ');
        }
      } else if (err.message) {
        msg = err.message;
      }
      set({ error: msg, isLoading: false });
      throw new Error(msg);
    }
  },

  logout: () => {
    localStorage.removeItem('contextflow_auth');
    set({ user: null, access: null, refresh: null, isAuthenticated: false, isLoading: false, error: null });
  },

  clearError: () => set({ error: null }),
}));
