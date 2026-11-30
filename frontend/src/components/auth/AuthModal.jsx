import React, { useState } from 'react';
import { useAuthStore } from '../../stores/authStore';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { X, Sparkles, KeyRound, ArrowLeft, CheckCircle2, Mail } from 'lucide-react';

export const AuthModal = ({ isOpen, onClose }) => {
  // 'login' | 'register' | 'forgot_password'
  const [mode, setMode] = useState('login');
  // 'email' | 'verify_and_change'
  const [otpStep, setOtpStep] = useState('email');

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [otp, setOtp] = useState('');
  const [localError, setLocalError] = useState('');
  const [successNotice, setSuccessNotice] = useState('');

  const {
    login,
    register,
    requestOTP,
    confirmResetPasswordWithOTP,
    isLoading,
    error,
    clearError,
  } = useAuthStore();

  if (!isOpen) return null;

  const handleRequestOTP = async (e) => {
    e.preventDefault();
    setLocalError('');
    clearError();
    setSuccessNotice('');

    if (!email.trim()) {
      setLocalError('Please enter your email address.');
      return;
    }

    try {
      await requestOTP(email.trim());
      setOtpStep('verify_and_change');
      setSuccessNotice('');
    } catch (err) {
      // Error handled in store
    }
  };

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    setLocalError('');
    clearError();

    if (!otp.trim() || otp.trim().length !== 4) {
      setLocalError('Please enter the 4-digit verification code.');
      return;
    }
    if (!password || password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    if (password !== passwordConfirm) {
      setLocalError('Passwords do not match.');
      return;
    }

    try {
      await confirmResetPasswordWithOTP(email.trim(), otp.trim(), password, passwordConfirm);
      // Redirect to login as requested!
      setSuccessNotice('Password changed successfully! Please sign in with your new password.');
      setMode('login');
      setOtpStep('email');
      setOtp('');
      setPassword('');
      setPasswordConfirm('');
    } catch (err) {
      // Error handled in store
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    clearError();
    setSuccessNotice('');

    try {
      if (mode === 'login') {
        await login(email, password);
        onClose();
      } else if (mode === 'register') {
        if (password !== passwordConfirm) {
          setLocalError('Passwords do not match.');
          return;
        }
        await register(email, password, passwordConfirm, name);
        onClose();
      }
    } catch (err) {
      // Error handled in store
    }
  };

  const switchMode = (newMode) => {
    setMode(newMode);
    setOtpStep('email');
    setOtp('');
    setPassword('');
    setPasswordConfirm('');
    setLocalError('');
    setSuccessNotice('');
    clearError();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-md p-6 bg-white rounded-2xl shadow-xl border border-claude-border">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1 rounded-lg text-claude-muted hover:text-claude-text hover:bg-stone-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="mb-6 text-center">
          <div className="inline-flex items-center justify-center w-11 h-11 mb-3 rounded-xl bg-orange-50 border border-orange-100 text-claude-accent">
            {mode === 'forgot_password' ? <KeyRound className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
          </div>
          <h2 className="text-xl font-semibold text-claude-text">
            {mode === 'login' && 'Welcome back to ContextFlow'}
            {mode === 'register' && 'Create your ContextFlow account'}
            {mode === 'forgot_password' && (otpStep === 'email' ? 'Forgot your password?' : 'Enter OTP & New Password')}
          </h2>
          <p className="mt-1 text-xs text-claude-subtext">
            {mode === 'login' && 'Enter your credentials to continue your conversations'}
            {mode === 'register' && 'Sign up to start branching, merging, and managing contexts'}
            {mode === 'forgot_password' && (
              otpStep === 'email'
                ? 'Enter your email to receive a 4-digit verification code'
                : 'Enter the verification code and choose a new password'
            )}
          </p>
        </div>

        {/* Success Banner */}
        {successNotice && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{successNotice}</span>
          </div>
        )}

        {/* Error Notification */}
        {(error || localError) && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-600">
            {localError || error}
          </div>
        )}

        {/* 1. FORGOT PASSWORD FLOW */}
        {mode === 'forgot_password' ? (
          otpStep === 'email' ? (
            <form onSubmit={handleRequestOTP} className="space-y-3.5">
              <Input
                label="Account Email Address"
                type="email"
                placeholder="you@domain.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <Button
                type="submit"
                className="w-full mt-4"
                isLoading={isLoading}
              >
                Send 4-Digit Code
              </Button>
            </form>
          ) : (
            <form onSubmit={handleConfirmReset} className="space-y-3.5">
              {/* Email Sent Information Notice */}
              <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-medium text-blue-950">Verification code sent to your inbox</p>
                  <p className="text-blue-800 leading-relaxed">
                    We sent a 4-digit code to <strong>{email}</strong>. Please check your Gmail inbox (and spam folder) and enter it below.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-claude-text mb-1">
                  4-Digit Verification Code
                </label>
                <input
                  type="text"
                  maxLength={4}
                  pattern="[0-9]*"
                  placeholder="e.g. 4821"
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-center font-mono text-lg tracking-widest text-claude-text focus:outline-none focus:ring-2 focus:ring-claude-accent/30 focus:border-claude-accent"
                />
              </div>

              <Input
                label="New Password"
                type="password"
                placeholder="At least 6 characters"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              <Input
                label="Confirm New Password"
                type="password"
                placeholder="Re-enter password"
                required
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
              />

              <Button
                type="submit"
                className="w-full mt-4"
                isLoading={isLoading}
              >
                Save New Password & Return to Login
              </Button>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={handleRequestOTP}
                  className="text-xs text-claude-subtext hover:text-claude-accent hover:underline"
                >
                  Didn't receive code? Resend 4-digit code
                </button>
              </div>
            </form>
          )
        ) : (
          /* 2. LOGIN / REGISTER FORM */
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <Input
                label="Full Name"
                type="text"
                placeholder="e.g. Alex Turing"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            )}

            <Input
              label="Email Address"
              type="email"
              placeholder="you@domain.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <Input
              label="Password"
              type="password"
              placeholder="At least 6 characters"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            {mode === 'register' && (
              <Input
                label="Confirm Password"
                type="password"
                placeholder="Re-enter password"
                required
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
              />
            )}

            <Button
              type="submit"
              className="w-full mt-4"
              isLoading={isLoading}
            >
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </Button>
          </form>
        )}

        {/* Footer Navigation Links */}
        <div className="mt-5 space-y-2 text-center text-xs text-claude-subtext">
          {mode === 'login' && (
            <>
              <div>
                Forgot your password?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('forgot_password')}
                  className="font-medium text-claude-accent hover:underline"
                >
                  Reset with 4-digit OTP
                </button>
              </div>
              <div>
                Don't have an account yet?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-medium text-claude-accent hover:underline"
                >
                  Sign up
                </button>
              </div>
            </>
          )}

          {mode === 'register' && (
            <div>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="font-medium text-claude-accent hover:underline"
              >
                Sign in
              </button>
            </div>
          )}

          {mode === 'forgot_password' && (
            <div>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="inline-flex items-center gap-1 font-medium text-claude-accent hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
