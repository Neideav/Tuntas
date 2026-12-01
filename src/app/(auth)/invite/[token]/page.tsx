'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  UserPlus,
  Shield,
  Check,
  ArrowRight,
  AlertCircle,
  LogIn,
  FolderKanban,
  Clock,
  Users,
  KeyRound,
  XCircle,
  Sparkles,
} from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { showToast } from '@/components/ui/Toast';

interface InvitationPreview {
  id: number;
  project_id: number;
  project_title: string;
  project_description?: string;
  inviter_name: string;
  invitation_method: 'email' | 'link' | 'code';
  role_id: number;
  role_name: string;
  expires_at: string | null;
  max_uses: number | null;
  current_uses: number;
  is_valid: boolean;
  can_join: boolean;
  error_reason: string | null;
}

export default function AcceptInvitationPage() {
  const params = useParams();
  const token = params?.token as string;
  const router = useRouter();

  const [previewLoading, setPreviewLoading] = useState(true);
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [projectName, setProjectName] = useState<string>('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedToken = localStorage.getItem('tuntas_token');
      setIsLoggedIn(!!storedToken);
    }
  }, []);

  useEffect(() => {
    if (!token) return;

    let mounted = true;
    const fetchPreview = async () => {
      try {
        setPreviewLoading(true);
        setError(null);
        const res = await api.get(`/invitations/${token}/preview`);
        if (mounted && res.data?.success) {
          const data = res.data.data;
          const valid = Boolean(data.is_valid ?? data.can_join);
          setPreview({ ...data, is_valid: valid });
          if (!valid) {
            setError(data.error_reason || 'Tautan undangan tidak dapat digunakan.');
          }
        }
      } catch (err: unknown) {
        if (mounted) {
          setError(extractApiErrorMessage(err, 'Tautan undangan tidak valid atau telah kedaluwarsa.'));
        }
      } finally {
        if (mounted) {
          setPreviewLoading(false);
        }
      }
    };

    fetchPreview();
    return () => {
      mounted = false;
    };
  }, [token]);

  const handleAccept = async () => {
    if (!token) return;

    try {
      setAccepting(true);
      setError(null);
      const res = await api.post(`/invitations/${token}/accept`);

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
        setError('Sesi login Anda telah berakhir. Silakan masuk kembali untuk menerima undangan.');
      } else {
        setError(extractApiErrorMessage(err, 'Gagal menerima undangan proyek.'));
      }
    } finally {
      setAccepting(false);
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
          <UserPlus className="h-8 w-8" />
        </div>

        {/* Title & Subtitle */}
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-foreground">Undangan Kolaborasi Proyek</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Anda telah diundang untuk bergabung dan berkolaborasi dalam proyek di platform Tuntas.
          </p>
        </div>

        {/* Loading state */}
        {previewLoading && (
          <div className="py-8 flex flex-col items-center justify-center gap-3">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <p className="text-xs text-muted-foreground">Memverifikasi tautan undangan...</p>
          </div>
        )}

        {/* Success State */}
        {!previewLoading && success && (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-5 space-y-2 text-emerald-800 dark:text-emerald-300">
            <Check className="h-8 w-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <h4 className="font-bold text-sm">Selamat Bergabung!</h4>
            <p className="text-xs text-muted-foreground">
              Anda kini telah menjadi anggota proyek <strong className="text-foreground">{projectName}</strong>. Mengarahkan Anda ke workspace...
            </p>
          </div>
        )}

        {/* Error / Invalid State */}
        {!previewLoading && !success && error && (
          <div className="rounded-2xl bg-rose-500/10 border border-rose-500/20 p-4 space-y-2 text-left">
            <div className="flex items-center gap-2 text-xs font-bold text-rose-600 dark:text-rose-400">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Tautan Tidak Dapat Digunakan</span>
            </div>
            <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed pl-6">
              {error}
            </p>
          </div>
        )}

        {/* Valid Preview State */}
        {!previewLoading && !success && preview && preview.is_valid && (
          <div className="space-y-4">
            {/* Project Preview Card */}
            <div className="rounded-2xl border border-border bg-neutral-50/50 dark:bg-neutral-900/50 p-4 text-left space-y-3">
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

            {/* Actions */}
            {isLoggedIn ? (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={accepting}
                  onClick={handleAccept}
                  className="w-full h-12 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground active:scale-[0.99] text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {accepting ? (
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                  ) : (
                    <>
                      <span>Terima Undangan & Gabung</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
                <p className="text-[11px] text-muted-foreground">
                  Dengan bergabung, Anda akan dapat mengakses tugas, catatan, dan dokumen proyek sesuai izin peran Anda.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-neutral-900 border border-border text-xs text-muted-foreground space-y-1 text-left">
                  <p className="font-bold text-foreground">Perlu Masuk Terlebih Dahulu</p>
                  <p className="text-[11px]">
                    Silakan masuk atau daftarkan akun Tuntas Anda untuk menautkan undangan ini ke profil Anda.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    href={`/login?redirect=/invite/${token}`}
                    className="h-11 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>Masuk</span>
                  </Link>
                  <Link
                    href={`/register?redirect=/invite/${token}`}
                    className="h-11 rounded-full border border-border hover:bg-neutral-100 dark:hover:bg-neutral-800 text-foreground text-xs font-bold flex items-center justify-center transition cursor-pointer"
                  >
                    <span>Daftar Akun</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer links */}
        <div className="pt-2 border-t border-border/60 flex items-center justify-center gap-4 text-xs text-muted-foreground">
          <Link
            href="/invite"
            className="inline-flex items-center gap-1.5 hover:text-foreground font-medium transition"
          >
            <KeyRound className="h-3.5 w-3.5 text-blue-500" />
            <span>Punya Kode Undangan?</span>
          </Link>
          <span>•</span>
          <Link
            href="/dashboard"
            className="hover:text-foreground font-medium transition"
          >
            Ke Beranda
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
