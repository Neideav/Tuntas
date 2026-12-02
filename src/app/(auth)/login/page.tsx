'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslation, Trans } from 'react-i18next';
import api, { extractApiErrorMessage } from '@/lib/api';
import {
  AuthLayout,
  AuthUnderlineInput,
  PasswordInput,
  GoogleAuthButton,
  AuthInteractionState,
  EMAIL_REGEX,
  sanitizeRedirectPath,
} from '@/components/auth';
import { AlertCircle, ArrowRight, UserPlus } from 'lucide-react';

export default function LoginPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [interactionState, setInteractionState] = useState<AuthInteractionState>('idle');
  const router = useRouter();

  // If already authenticated, redirect straight to dashboard or safe internal redirect destination
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('tuntas_token');
      if (token) {
        const params = new URLSearchParams(window.location.search);
        const redirectParam = sanitizeRedirectPath(params.get('redirect'));
        router.replace(redirectParam);
      }
    }
  }, [router]);

  const isNotRegistered =
    serverError &&
    (serverError.toLowerCase().includes('belum terdaftar') ||
      serverError.toLowerCase().includes('buat akun') ||
      serverError.toLowerCase().includes('not registered') ||
      serverError.toLowerCase().includes('create an account') ||
      serverError.toLowerCase().includes('not found') ||
      serverError.toLowerCase().includes('tidak ditemukan'));

  const validate = (): boolean => {
    let isValid = true;
    setEmailError(null);
    setPasswordError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setEmailError(t('auth.validation.emailRequired'));
      isValid = false;
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      setEmailError(t('auth.validation.emailInvalid'));
      isValid = false;
    }

    if (!password) {
      setPasswordError(t('auth.validation.passwordRequired'));
      isValid = false;
    }

    return isValid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setServerError(null);

    if (!validate()) {
      setInteractionState('error');
      setTimeout(() => setInteractionState('idle'), 1500);
      return;
    }

    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const response = await api.post('/auth/login', {
        email: normalizedEmail,
        password,
      });

      if (response.data?.success) {
        setInteractionState('success');

        localStorage.setItem('tuntas_token', response.data.data.token);
        localStorage.setItem('tuntas_user', JSON.stringify(response.data.data.user));
        window.dispatchEvent(new CustomEvent('tuntas:auth-changed'));

        if (rememberMe) {
          localStorage.setItem('tuntas_remember', 'true');
        } else {
          localStorage.removeItem('tuntas_remember');
        }

        // Brief delay to display success animation transition
        const params = new URLSearchParams(window.location.search);
        const redirectParam = sanitizeRedirectPath(params.get('redirect'));
        setTimeout(() => {
          router.replace(redirectParam);
        }, 500);
      }
    } catch (err: any) {
      setInteractionState('error');

      if (err?.response?.status === 401) {
        setServerError(t('auth.errors.invalidCredentials'));
      } else {
        setServerError(
          extractApiErrorMessage(err, t('auth.errors.loginFailed'))
        );
      }

      // Smoothly return characters to idle after error reaction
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
      title={t('auth.welcomeBack')}
      subtitle={t('auth.loginSubtitle')}
    >
      <div className="space-y-4">
        {/* Global Error Banner */}
        {serverError && !isNotRegistered && (
          <div className="flex items-center gap-2.5 rounded-xl bg-card border border-rose-300 dark:border-rose-900 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300 shadow-2xs animate-in fade-in duration-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{serverError}</span>
          </div>
        )}

        {/* Not Registered Assistance Card */}
        {isNotRegistered && (
          <div className="rounded-2xl bg-card border border-border p-4 space-y-2.5 shadow-2xs animate-in fade-in duration-200">
            <div className="flex items-start gap-2.5 text-xs text-foreground font-semibold leading-relaxed">
              <AlertCircle className="h-4 w-4 shrink-0 text-foreground mt-0.5" />
              <div>
                <p className="font-bold text-[13px] text-foreground">
                  {t('auth.accountNotRegisteredTitle')}
                </p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-normal mt-0.5">
                  <Trans
                    i18nKey="auth.accountNotRegisteredDesc"
                    values={{ email }}
                    components={{ strong: <span className="font-semibold text-foreground" /> }}
                  />
                </p>
              </div>
            </div>
            <Link
              href={`/register?email=${encodeURIComponent(email)}`}
              className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-full bg-neutral-900 hover:bg-black dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 active:scale-[0.99] text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{t('auth.createAccountNow')}</span>
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Email Input */}
          <AuthUnderlineInput
            id="login-email"
            name="email"
            label={t('auth.emailLabel')}
            type="email"
            placeholder={t('auth.emailPlaceholder')}
            value={email}
            error={emailError || undefined}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailError) setEmailError(null);
            }}
            onFocus={() => setInteractionState('emailFocus')}
            onBlur={() => {
              setInteractionState((curr) => (curr === 'emailFocus' ? 'idle' : curr));
            }}
            required
            autoComplete="email"
          />

          {/* Password Input */}
          <PasswordInput
            id="login-password"
            name="password"
            label={t('auth.passwordLabel')}
            placeholder={t('auth.passwordPlaceholder')}
            value={password}
            error={passwordError || undefined}
            onChange={(e) => {
              setPassword(e.target.value);
              if (passwordError) setPasswordError(null);
            }}
            onFocus={() => setInteractionState('passwordFocus')}
            onBlur={() => {
              setInteractionState((curr) =>
                curr === 'passwordFocus' || curr === 'passwordVisible' ? 'idle' : curr
              );
            }}
            onVisibilityChange={(visible) =>
              setInteractionState(visible ? 'passwordVisible' : 'passwordFocus')
            }
            required
            autoComplete="current-password"
          />

          {/* Remember me & Forgot Password Row */}
          <div className="flex items-center justify-between text-xs pt-1">
            <label className="flex items-center gap-2 text-neutral-600 dark:text-neutral-400 hover:text-foreground cursor-pointer select-none transition">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white focus:ring-0 accent-neutral-900 dark:accent-neutral-100 cursor-pointer"
              />
              <span className="text-[11px] font-medium">{t('auth.rememberMe')}</span>
            </label>

            <Link
              href="/forgot-password"
              className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400 hover:text-foreground hover:underline transition"
            >
              {t('auth.forgotPasswordLink')}
            </Link>
          </div>

          {/* Primary Action Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-full bg-neutral-900 hover:bg-black dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 active:scale-[0.99] text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed select-none"
          >
            {loading ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white dark:border-neutral-900 border-t-transparent" />
            ) : (
              <span>{t('auth.signIn')}</span>
            )}
          </button>

          {/* Google OAuth Button */}
          <GoogleAuthButton label={t('auth.signInWithGoogle')} disabled={loading} />
        </form>

        {/* Footer Registration Link */}
        <p className="text-center text-xs text-neutral-500 dark:text-neutral-400 pt-2">
          {t('auth.noAccountPrompt')}{' '}
          <Link
            href={email ? `/register?email=${encodeURIComponent(email)}` : '/register'}
            className="font-bold text-foreground hover:underline transition"
          >
            {t('auth.signUp')}
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
