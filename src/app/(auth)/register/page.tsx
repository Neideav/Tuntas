'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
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
import { AlertCircle } from 'lucide-react';

export default function RegisterPage() {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [interactionState, setInteractionState] = useState<AuthInteractionState>('idle');
  const router = useRouter();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('tuntas_token');
      const params = new URLSearchParams(window.location.search);
      const redirectParam = sanitizeRedirectPath(params.get('redirect'));
      if (token) {
        router.replace(redirectParam);
        return;
      }

      const emailParam = params.get('email');
      if (emailParam) {
        setEmail(emailParam);
      }
    }
  }, [router]);

  const validate = (): boolean => {
    let isValid = true;
    setNameError(null);
    setEmailError(null);
    setPasswordError(null);
    setConfirmError(null);

    if (!name.trim()) {
      setNameError(t('auth.validation.nameRequired'));
      isValid = false;
    }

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
    } else if (password.length < 8) {
      setPasswordError(t('auth.validation.passwordMinLength'));
      isValid = false;
    }

    if (!passwordConfirmation) {
      setConfirmError(t('auth.validation.confirmPasswordRequired'));
      isValid = false;
    } else if (password !== passwordConfirmation) {
      setConfirmError(t('auth.validation.passwordMismatch'));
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
      const response = await api.post('/auth/register', {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        password_confirmation: passwordConfirmation,
      });

      if (response.data?.success) {
        setInteractionState('success');

        localStorage.setItem('tuntas_token', response.data.data.token);
        localStorage.setItem('tuntas_user', JSON.stringify(response.data.data.user));
        window.dispatchEvent(new CustomEvent('tuntas:auth-changed'));

        const params = new URLSearchParams(window.location.search);
        const redirectParam = sanitizeRedirectPath(params.get('redirect'));
        setTimeout(() => {
          router.replace(redirectParam);
        }, 500);
      }
    } catch (err: any) {
      setInteractionState('error');

      setServerError(
        extractApiErrorMessage(err, t('auth.errors.registerFailed'))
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
      title={t('auth.createAccountTitle')}
      subtitle={t('auth.registerSubtitle')}
    >
      <div className="space-y-4">
        {/* Global Error Alert */}
        {serverError && (
          <div className="flex items-center gap-2.5 rounded-xl bg-card border border-rose-300 dark:border-rose-900 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300 shadow-2xs animate-in fade-in duration-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Full Name Input */}
          <AuthUnderlineInput
            id="register-name"
            name="name"
            label={t('auth.fullNameLabel')}
            type="text"
            placeholder={t('auth.fullNamePlaceholder')}
            value={name}
            error={nameError || undefined}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError(null);
            }}
            onFocus={() => setInteractionState('idle')}
            required
            autoComplete="name"
          />

          {/* Email Input */}
          <AuthUnderlineInput
            id="register-email"
            name="email"
            label={t('auth.emailAddressLabel')}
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
            id="register-password"
            name="password"
            label={t('auth.passwordMinLabel')}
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
            autoComplete="new-password"
          />

          {/* Password Confirmation Input */}
          <PasswordInput
            id="register-password-confirm"
            name="password_confirmation"
            label={t('auth.confirmPasswordLabel')}
            placeholder={t('auth.passwordPlaceholder')}
            value={passwordConfirmation}
            error={confirmError || undefined}
            onChange={(e) => {
              setPasswordConfirmation(e.target.value);
              if (confirmError) setConfirmError(null);
            }}
            onFocus={() => setInteractionState('passwordFocus')}
            onBlur={() => {
              setInteractionState((curr) =>
                curr === 'passwordFocus' || curr === 'passwordVisible' ? 'idle' : curr
              );
            }}
            required
            autoComplete="new-password"
          />

          {/* Terms & Privacy Notice */}
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 pt-1 leading-relaxed">
            {t('auth.termsNotice')}
          </p>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-full bg-neutral-900 hover:bg-black dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 active:scale-[0.99] text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed select-none"
          >
            {loading ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white dark:border-neutral-900 border-t-transparent" />
            ) : (
              <span>{t('auth.createTuntasAccount')}</span>
            )}
          </button>

          {/* Google OAuth Button */}
          <GoogleAuthButton label={t('auth.signUpWithGoogle')} disabled={loading} />
        </form>

        {/* Footer Link to Login */}
        <p className="text-center text-xs text-neutral-500 dark:text-neutral-400 pt-2">
          {t('auth.haveAccountPrompt')}{' '}
          <Link
            href="/login"
            className="font-bold text-foreground hover:underline transition"
          >
            {t('auth.signIn')}
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
