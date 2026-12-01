'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  KeyRound,
  Shield,
  Check,
  ArrowRight,
  AlertCircle,
  LogIn,
  Search,
  Users,
  Clock,
  Sparkles,
} from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { showToast } from '@/components/ui/Toast';

interface CodePreview {
  id: number;
  project_id: number;
  project_title: string;
  project_description?: string;
  inviter_name: string;
  invitation_method: 'code';
  code: string;
  role_id: number;
  role_name: string;
  expires_at: string | null;
  max_uses: number | null;
  current_uses: number;
  is_valid: boolean;
  can_join: boolean;
  error_reason: string | null;
}

export default function JoinByCodePage() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [validating, setValidating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [preview, setPreview] = useState<CodePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedToken = localStorage.getItem('tuntas_token');
      setIsLoggedIn(!!storedToken);

      // Check URL query param ?code=...
      const params = new URLSearchParams(window.location.search);
      const codeParam = params.get('code');
      if (codeParam) {
        setCode(codeParam.toUpperCase());
        // Automatically validate if code parameter is present
        validateInvitationCode(codeParam.toUpperCase());
      }
    }
  }, []);

  const formatCodeInput = (value: string) => {
    // Keep uppercase alphanumeric and dashes
    const cleaned = value.toUpperCase().replace(/[^A-Z0-9-]/g, '');
    return cleaned;
  };

  const validateInvitationCode = async (codeToValidate: string) => {
    const trimmed = codeToValidate.trim().toUpperCase();
    if (!trimmed) {
      setError('Silakan masukkan kode undangan.');
      return;
    }

    try {
      setValidating(true);
      setError(null);
      setPreview(null);

      const res = await api.post('/invitations/code/validate', { code: trimmed });

      if (res.data?.success) {
        const data = res.data.data;
        const valid = Boolean(data.is_valid ?? data.can_join);
        setPreview({ ...data, is_valid: valid });
        if (!valid) {
          setError(data.error_reason || 'Kode undangan tidak dapat digunakan.');
        }
      }
    } catch (err: unknown) {
      setError(extractApiErrorMessage(err, 'Kode undangan tidak valid atau tidak ditemukan.'));
    } finally {
      setValidating(false);
    }
  };

  const handleJoin = async () => {
    const codeToJoin = preview?.code || code.trim().toUpperCase();
    if (!codeToJoin) return;

    try {
      setJoining(true);
      setError(null);

      const res = await api.post('/invitations/code/join', { code: codeToJoin });

      if (res.data?.success) {
        setSuccess(true);
        const title = res.data.data?.project_title || preview?.project_title || 'Proyek';
        setProjectName(title);
        showToast(res.data.message || 'Berhasil bergabung dengan proyek!', 'success');
        setTimeout(() => {
          router.push('/projects');
        }, 1500);
      }
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 401 && typeof window !== 'undefined') {
        localStorage.removeItem('tuntas_token');
        localStorage.removeItem('tuntas_user');
        setIsLoggedIn(false);
        setError('Sesi login Anda telah berakhir. Silakan masuk kembali untuk bergabung menggunakan kode.');
      } else {
        setError(extractApiErrorMessage(err, 'Gagal bergabung dengan proyek menggunakan kode.'));
      }
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
        className="w-full max-w-md rounded-3xl bg-card p-6 sm:p-8 shadow-xl border border-border text-center space-y-6"
      >
        {/* Header Icon */}
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shadow-xs">
          <KeyRound className="h-8 w-8" />
        </div>

        {/* Title */}
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-foreground">Gabung dengan Kode Undangan</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Masukkan kode undangan 12 karakter yang dibagikan oleh pemilik proyek (contoh: TNT-7K9P-X2MW).
          </p>
        </div>

        {/* Success State */}
        {success ? (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-5 space-y-2 text-emerald-800 dark:text-emerald-300">
            <Check className="h-8 w-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <h4 className="font-bold text-sm">Selamat Bergabung!</h4>
            <p className="text-xs text-muted-foreground">
              Anda kini telah terdaftar sebagai anggota di proyek <strong className="text-foreground">{projectName}</strong>. Mengarahkan Anda ke workspace...
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                validateInvitationCode(code);
              }}
              className="space-y-3"
            >
              <div className="relative">
                <input
                  type="text"
                  value={code}
                  maxLength={17}
                  placeholder="TNT-XXXX-XXXX"
                  onChange={(e) => {
                    setCode(formatCodeInput(e.target.value));
                    if (preview) setPreview(null);
                    if (error) setError(null);
                  }}
                  disabled={validating || joining}
                  className="w-full h-13 text-center font-mono text-base font-bold tracking-widest uppercase rounded-2xl bg-neutral-50 dark:bg-neutral-900 border border-border focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-hidden transition px-4 text-foreground placeholder:text-muted-foreground/50 disabled:opacity-50"
                />
              </div>

              {!(preview && preview.is_valid) && (
                <button
                  type="submit"
                  disabled={validating || !code.trim()}
                  className="w-full h-11 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {validating ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                  ) : (
                    <>
                      <Search className="h-4 w-4" />
                      <span>Periksa Kode</span>
                    </>
                  )}
                </button>
              )}
            </form>

            {/* Error Message */}
            {error && (
              <div className="rounded-2xl bg-rose-500/10 border border-rose-500/20 p-3.5 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300 text-left">
                <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {/* Valid Preview Card */}
            {preview && preview.is_valid && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4 text-left"
              >
                <div className="rounded-2xl border border-border bg-neutral-50/50 dark:bg-neutral-900/50 p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="h-10 w-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
                      {preview.project_title.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-sm text-foreground truncate">
                        {preview.project_title}
                      </h3>
                      <p className="text-[11px] text-muted-foreground">
                        Diundang oleh <span className="font-semibold text-foreground">{preview.inviter_name}</span>
                      </p>
                    </div>
                  </div>

                  {preview.project_description && (
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {preview.project_description}
                    </p>
                  )}

                  <div className="pt-2 border-t border-border/60 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium">
                      <Shield className="h-3 w-3" />
                      Peran: {preview.role_name}
                    </span>

                    {preview.expires_at && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium">
                        <Clock className="h-3 w-3" />
                        Berlaku s/d {new Date(preview.expires_at).toLocaleDateString('id-ID')}
                      </span>
                    )}

                    {typeof preview.max_uses === 'number' && preview.max_uses > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-neutral-500/10 text-neutral-600 dark:text-neutral-400 font-medium">
                        <Users className="h-3 w-3" />
                        Kuota: {preview.current_uses}/{preview.max_uses}
                      </span>
                    )}
                  </div>
                </div>

                {isLoggedIn ? (
                  <button
                    type="button"
                    disabled={joining}
                    onClick={handleJoin}
                    className="w-full h-12 rounded-full bg-blue-600 hover:bg-blue-700 text-white active:scale-[0.99] text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {joining ? (
                      <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <>
                        <span>Gabung Sekarang ke Proyek</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-neutral-900 border border-border text-xs text-muted-foreground space-y-1">
                      <p className="font-bold text-foreground">Perlu Masuk Terlebih Dahulu</p>
                      <p className="text-[11px]">
                        Silakan masuk untuk menautkan keanggotaan proyek ini ke akun Anda.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <Link
                        href={`/login?redirect=${encodeURIComponent(`/invite?code=${preview.code}`)}`}
                        className="h-11 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <LogIn className="h-4 w-4" />
                        <span>Masuk</span>
                      </Link>
                      <Link
                        href={`/register?redirect=${encodeURIComponent(`/invite?code=${preview.code}`)}`}
                        className="h-11 rounded-full border border-border hover:bg-neutral-100 dark:hover:bg-neutral-800 text-foreground text-xs font-bold flex items-center justify-center transition cursor-pointer"
                      >
                        <span>Daftar Akun</span>
                      </Link>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="pt-2 border-t border-border/60 flex items-center justify-center gap-4 text-xs text-muted-foreground">
          <Link
            href="/dashboard"
            className="hover:text-foreground font-medium transition"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
