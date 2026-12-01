'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import api, { extractApiErrorMessage } from '@/lib/api';
import {
  AuthLayout,
  AuthUnderlineInput,
  PasswordInput,
  GoogleAuthButton,
  AuthInteractionState,
} from '@/components/auth';
import { AlertCircle } from 'lucide-react';

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

function sanitizeRedirectPath(raw: string | null): string {
  if (!raw) return '/dashboard';
  const trimmed = raw.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('://')) {
    return trimmed;
  }
  return '/dashboard';
}

export default function RegisterPage() {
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
      setNameError('Silakan masukkan nama lengkap Anda.');
      isValid = false;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setEmailError('Silakan masukkan alamat email Anda.');
      isValid = false;
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      setEmailError('Format email tidak valid (contoh: user@domain.com).');
      isValid = false;
    }

    if (!password) {
      setPasswordError('Silakan masukkan kata sandi Anda.');
      isValid = false;
    } else if (password.length < 8) {
      setPasswordError('Kata sandi minimal harus 8 karakter.');
      isValid = false;
    }

    if (!passwordConfirmation) {
      setConfirmError('Silakan konfirmasi kata sandi Anda.');
      isValid = false;
    } else if (password !== passwordConfirmation) {
      setConfirmError('Konfirmasi kata sandi tidak cocok.');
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

        const params = new URLSearchParams(window.location.search);
        const redirectParam = sanitizeRedirectPath(params.get('redirect'));
        setTimeout(() => {
          router.replace(redirectParam);
        }, 500);
      }
    } catch (err: any) {
      setInteractionState('error');

      if (err?.code === 'ECONNABORTED' || err?.message?.toLowerCase().includes('timeout')) {
        setServerError('Koneksi ke server timeout. Silakan periksa jaringan dan coba lagi.');
      } else if (err?.response?.status >= 500) {
        setServerError('Terjadi gangguan pada server (500). Silakan coba beberapa saat lagi.');
      } else {
        setServerError(
          extractApiErrorMessage(
            err,
            'Pendaftaran akun gagal. Silakan periksa kembali data Anda.'
          )
        );
      }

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
      title="Daftar Akun Baru"
      subtitle="Mulai perjalanan produktivitas Anda bersama Tuntas"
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
            label="Nama Lengkap"
            type="text"
            placeholder="Muhammad Pratama"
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
            label="Alamat Email"
            type="email"
            placeholder="pratama@email.com"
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
            label="Kata Sandi (Min. 8 Karakter)"
            placeholder="••••••••••••"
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
            label="Ulangi Kata Sandi"
            placeholder="••••••••••••"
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
            Dengan mendaftar, Anda menyetujui Ketentuan Layanan dan Kebijakan Privasi platform Tuntas.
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
              <span>Buat Akun Tuntas</span>
            )}
          </button>

          {/* Google OAuth Button */}
          <GoogleAuthButton label="Daftar dengan Google" disabled={loading} />
        </form>

        {/* Footer Link to Login */}
        <p className="text-center text-xs text-neutral-500 dark:text-neutral-400 pt-2">
          Sudah memiliki akun?{' '}
          <Link
            href="/login"
            className="font-bold text-foreground hover:underline transition"
          >
            Masuk Sekarang
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
