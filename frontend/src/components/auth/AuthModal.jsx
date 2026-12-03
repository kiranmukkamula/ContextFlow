import React, { useState } from 'react';
import { useAuthStore } from '../../stores/authStore';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { BrandLogo } from '../common/BrandLogo';
import { X, KeyRound, ArrowLeft, CheckCircle2, Mail } from 'lucide-react';

export const AuthModal = ({ isOpen, onClose }) => {
  // 'login' | 'register' | 'verify_email' | 'forgot_password'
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
    resendVerification,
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
        const res = await register(email, password, passwordConfirm, name);
        if (res?.requires_verification) {
          setSuccessNotice(res.message);
          setMode('verify_email');
        } else {
          onClose();
        }
      }
    } catch (err) {
      // Error handled in store
    }
  };

  const handleResendVerification = async () => {
    setLocalError('');
    setSuccessNotice('');
    clearError();
    if (!email.trim()) {
      setLocalError('Please enter your email address first.');
      return;
    }
    try {
      const res = await resendVerification(email.trim());
      if (res?.already_verified) {
        setSuccessNotice(res.message);
        setMode('login');
      } else {
        setSuccessNotice(res.message);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-md p-6.5 bg-white dark:bg-[#1E1D1B] rounded-2xl shadow-2xl border border-claude-border dark:border-[#383733] text-claude-text dark:text-[#F0EFEA]">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-claude-muted hover:text-claude-text dark:hover:text-[#F0EFEA] hover:bg-stone-100 dark:hover:bg-[#2B2A27] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="mb-6 text-center">
          {mode === 'forgot_password' ? (
            <div className="inline-flex items-center justify-center w-12 h-12 mb-3.5 rounded-2xl bg-orange-50 dark:bg-[#2E2820] border border-orange-100 dark:border-[#524128] text-claude-accent shadow-xs">
              <KeyRound className="w-6 h-6" />
            </div>
          ) : (
            <div className="inline-flex items-center justify-center mb-3.5">
              <BrandLogo className="w-12 h-12" />
            </div>
          )}
          <h2 className="text-2xl font-serif font-bold text-claude-text dark:text-[#F0EFEA] tracking-tight">
            {mode === 'login' && 'Welcome back to ContextFlow'}
            {mode === 'register' && 'Create your ContextFlow account'}
            {mode === 'verify_email' && 'Check your email inbox'}
            {mode === 'forgot_password' && (otpStep === 'email' ? 'Forgot your password?' : 'Enter OTP & New Password')}
          </h2>
          <p className="mt-1.5 text-xs text-claude-subtext dark:text-[#A8A79E] font-sans leading-relaxed">
            {mode === 'login' && 'Enter your credentials to continue your conversations'}
            {mode === 'register' && 'Sign up to start branching, merging, and managing contexts'}
            {mode === 'verify_email' && 'Click the one-time confirmation link we sent to activate your account'}
            {mode === 'forgot_password' && (
              otpStep === 'email'
                ? 'Enter your email to receive a 4-digit verification code'
                : 'Enter the verification code and choose a new password'
            )}
          </p>
        </div>

        {/* Success Banner */}
        {successNotice && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>{successNotice}</span>
          </div>
        )}

        {/* Error Notification */}
        {(error || localError) && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-600 dark:text-red-300 space-y-2">
            <div>{localError || error}</div>
            {mode === 'login' && String(error || '').toLowerCase().includes('verify your email') && email.trim() && (
              <button
                type="button"
                onClick={handleResendVerification}
                className="font-semibold text-claude-accent hover:underline cursor-pointer"
              >
                Resend verification link to {email.trim()}
              </button>
            )}
          </div>
        )}

        {/* 0. REGISTRATION VERIFICATION PENDING VIEW */}
        {mode === 'verify_email' ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-[#2E2820] border border-amber-200 dark:border-[#524128] text-xs text-stone-800 dark:text-[#F0EFEA] flex items-start gap-3">
              <Mail className="w-5 h-5 text-claude-accent shrink-0 mt-0.5" />
              <div className="space-y-1.5 leading-relaxed">
                <p className="font-semibold">
                  One-time confirmation link sent to <span className="font-mono">{email}</span>
                </p>
                <p className="text-claude-subtext dark:text-[#A8A79E]">
                  Open that email and click <strong>Verify Email &amp; Open ContextFlow</strong>. Clicking the link will verify your email once and bring you straight into the main chatbot page.
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="secondary"
              onClick={handleResendVerification}
              isLoading={isLoading}
              className="w-full"
            >
              Resend Verification Link
            </Button>
          </div>
        ) : mode === 'forgot_password' ? (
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
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#181822] border border-stone-300 dark:border-[#2C2C38] rounded-xl text-center font-mono text-xl tracking-widest text-claude-text dark:text-white focus:outline-none focus:ring-2 focus:ring-claude-accent/30 focus:border-claude-accent"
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

          {(mode === 'forgot_password' || mode === 'verify_email') && (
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
