'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import api, { extractApiErrorMessage } from '@/lib/api';
import { AUTH_MESSAGES } from '@/lib/locale';
import {
  AuthLayout,
  AuthUnderlineInput,
  PasswordInput,
  AuthInteractionState,
} from '@/components/auth';
import { AlertCircle, CheckCircle2, ArrowLeft, KeyRound } from 'lucide-react';

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [interactionState, setInteractionState] = useState<AuthInteractionState>('idle');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);

    if (!token.trim()) {
      setError('A password recovery token is required. Please use the link from your email.');
      return;
    }

    if (password.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }

    if (password !== passwordConfirmation) {
      setError(AUTH_MESSAGES.passwordMismatch);
      return;
    }

    setLoading(true);

    try {
      const response = await api.post('/auth/reset-password', {
        email: email.trim(),
        token: token.trim(),
        password,
        password_confirmation: passwordConfirmation,
      });

      if (response.data?.success) {
        setInteractionState('success');
        setStatusMsg(response.data.message || 'Password updated successfully.');
        setTimeout(() => {
          router.push('/login');
        }, 2000);
      }
    } catch (err: unknown) {
      setInteractionState('error');
      setError(
        extractApiErrorMessage(
          err,
          'Failed to update password. Please ensure your recovery token is still valid.'
        )
      );
      setTimeout(() => {
        setInteractionState((curr) => (curr === 'error' ? 'idle' : curr));
      }, 2500);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      interactionState={interactionState}
      title="Reset Password"
      subtitle="Enter your recovery token and create a new password"
    >
      <div className="space-y-5">
        {/* Success Alert */}
        {statusMsg && (
          <div className="rounded-2xl bg-card border border-border p-4 space-y-2 shadow-2xs animate-in fade-in duration-200">
            <div className="flex items-start gap-2.5 text-xs text-foreground font-semibold leading-relaxed">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-foreground mt-0.5" />
              <div>
                <p className="font-bold text-foreground">Password Updated!</p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-normal mt-0.5">
                  {statusMsg} Redirecting to sign in...
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="flex items-center gap-2.5 rounded-xl bg-card border border-rose-300 dark:border-rose-900 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300 shadow-2xs animate-in fade-in duration-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <AuthUnderlineInput
            label="Email Address"
            type="email"
            placeholder="name@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onFocus={() => setInteractionState('emailFocus')}
            onBlur={() => {
              setInteractionState((curr) => (curr === 'emailFocus' ? 'idle' : curr));
            }}
            required
            autoComplete="email"
          />

          <AuthUnderlineInput
            label="Recovery Token"
            type="text"
            placeholder="Paste your recovery token here"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            required
          />

          <PasswordInput
            label="New Password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onFocus={() => setInteractionState('passwordFocus')}
            onBlur={() => {
              setInteractionState((curr) => (curr === 'passwordFocus' ? 'idle' : curr));
            }}
            required
            autoComplete="new-password"
          />

          <PasswordInput
            label="Confirm New Password"
            placeholder="Re-enter your new password"
            value={passwordConfirmation}
            onChange={(e) => setPasswordConfirmation(e.target.value)}
            onFocus={() => setInteractionState('passwordFocus')}
            onBlur={() => {
              setInteractionState((curr) => (curr === 'passwordFocus' ? 'idle' : curr));
            }}
            required
            autoComplete="new-password"
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-full bg-neutral-900 hover:bg-black dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 active:scale-[0.99] text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-4"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 border-2 border-white/40 border-t-white dark:border-neutral-900/40 dark:border-t-neutral-900 rounded-full animate-spin" />
                Updating Password...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <KeyRound className="h-4 w-4" />
                Save New Password
              </span>
            )}
          </button>
        </form>

        <div className="text-center pt-2">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 dark:text-neutral-400 hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-900 dark:border-white border-t-transparent" />
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
