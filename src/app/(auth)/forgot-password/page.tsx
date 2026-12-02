'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import api, { extractApiErrorMessage } from '@/lib/api';
import {
  AuthLayout,
  AuthUnderlineInput,
  AuthInteractionState,
} from '@/components/auth';
import { AlertCircle, CheckCircle2, ArrowLeft, ArrowRight, Mail } from 'lucide-react';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [interactionState, setInteractionState] = useState<AuthInteractionState>('idle');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    setLoading(true);

    try {
      const response = await api.post('/auth/forgot-password', { email });
      if (response.data?.success) {
        setInteractionState('success');
        setStatusMsg(
          response.data.message || t('auth.success.forgotSent')
        );
      }
    } catch (err: unknown) {
      setInteractionState('error');
      setError(
        extractApiErrorMessage(err, t('auth.errors.forgotFailed'))
      );
      setTimeout(() => {
        setInteractionState((curr) => (curr === 'error' ? 'idle' : curr));
      }, 2000);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      interactionState={interactionState}
      title={t('auth.forgotPasswordTitle')}
      subtitle={t('auth.forgotPasswordSubtitle')}
    >
      <div className="space-y-5">
        {/* Success Alert */}
        {statusMsg && (
          <div className="rounded-2xl bg-card border border-border p-4 space-y-2 shadow-2xs animate-in fade-in duration-200">
            <div className="flex items-start gap-2.5 text-xs text-foreground font-semibold leading-relaxed">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-foreground mt-0.5" />
              <div>
                <p className="font-bold text-foreground">{t('auth.instructionsDispatched')}</p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-normal mt-0.5">
                  {statusMsg}
                </p>
                <div className="mt-2 pt-1 border-t border-border">
                  <Link
                    href={`/reset-password?email=${encodeURIComponent(email)}`}
                    className="text-[11px] font-bold text-foreground underline hover:opacity-80 inline-flex items-center gap-1"
                  >
                    <span>{t('auth.alreadyHaveToken')}</span>
                    <ArrowRight className="h-3 w-3 rtl:rotate-180" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="flex items-center gap-2.5 rounded-xl bg-rose-50 border border-rose-200/80 p-3 text-xs font-semibold text-rose-700 animate-in fade-in duration-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <AuthUnderlineInput
            label={t('auth.emailAddressLabel')}
            type="email"
            placeholder={t('auth.forgotEmailPlaceholder')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onFocus={() => setInteractionState('emailFocus')}
            onBlur={() => {
              setInteractionState((curr) => (curr === 'emailFocus' ? 'idle' : curr));
            }}
            required
            autoComplete="email"
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-full bg-neutral-900 hover:bg-black dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 active:scale-[0.99] text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-2"
          >
            {loading ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white dark:border-neutral-900 border-t-transparent" />
            ) : (
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4" />
                <span>{t('auth.sendRecoveryLink')}</span>
              </div>
            )}
          </button>
        </form>

        {/* Back to Login Link */}
        <div className="text-center pt-2">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground hover:underline transition"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{t('auth.backToSignIn')}</span>
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}

