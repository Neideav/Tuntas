'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { X, UserPlus, Copy, Check, Mail, FolderKanban } from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { showToast } from '@/components/ui/Toast';

interface InviteModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ProjectOption {
  id: number;
  title: string;
}

export function InviteModal({ isOpen, onClose }: InviteModalProps) {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | string>('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [copiedWorkspace, setCopiedWorkspace] = useState(false);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      setGeneratedInviteUrl(null);
      setEmail('');
      setLoadingProjects(true);
      api
        .get('/projects')
        .then((res) => {
          if (res.data?.success) {
            const list = res.data.data || [];
            setProjects(list);
            if (list.length > 0) {
              setSelectedProjectId(list[0].id);
            }
          }
        })
        .catch((err) => console.error(err))
        .finally(() => setLoadingProjects(false));
    } else {
      document.body.style.overflow = '';
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId) {
      showToast('Pilih proyek tujuan undangan.', 'error');
      return;
    }
    if (!email.trim()) {
      showToast('Masukkan alamat email kolaborator.', 'error');
      return;
    }

    try {
      setInviting(true);
      const res = await api.post(`/projects/${selectedProjectId}/invitations`, {
        email: email.trim(),
        role,
      });

      if (res.data?.success) {
        showToast(res.data.message || 'Undangan berhasil dikirim!', 'success');
        const token = res.data.data?.invite_token;
        if (token && typeof window !== 'undefined') {
          setGeneratedInviteUrl(`${window.location.origin}/invite/${token}`);
        }
        setEmail('');
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, 'Gagal mengirim undangan.'), 'error');
    } finally {
      setInviting(false);
    }
  };

  const handleCopyInviteLink = () => {
    if (generatedInviteUrl && typeof window !== 'undefined') {
      navigator.clipboard.writeText(generatedInviteUrl);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2500);
      showToast('Tautan undangan berhasil disalin!', 'info');
    }
  };

  const handleCopyWorkspace = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.origin);
      setCopiedWorkspace(true);
      setTimeout(() => setCopiedWorkspace(false), 2500);
      showToast('Tautan workspace disalin!', 'info');
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/70 backdrop-blur-xs"
        />

        {/* Modal Dialog */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 14 }}
          transition={{ type: 'spring', stiffness: 380, damping: 28 }}
          className="relative w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl bg-white dark:bg-[#171717] p-6 shadow-2xl border border-neutral-200 dark:border-neutral-800 z-10 space-y-5 text-foreground theme-transition"
        >
          {/* Header */}
          <div className="flex items-start justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs">
                <UserPlus className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-foreground">Kolaborasi Proyek & Tim</h3>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Undang anggota ke proyek Anda</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-neutral-400 hover:text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {loadingProjects ? (
            <div className="py-8 space-y-3 text-center">
              <div className="h-4 w-32 bg-neutral-200 dark:bg-neutral-800 rounded mx-auto animate-pulse" />
              <div className="h-10 w-full bg-neutral-100 dark:bg-neutral-800/60 rounded-xl animate-pulse" />
            </div>
          ) : projects.length === 0 ? (
            /* Clear helpful state when user has no projects yet */
            <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 space-y-3.5 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-neutral-200 dark:bg-neutral-700 text-foreground mx-auto">
                <FolderKanban className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-foreground">Belum Ada Proyek Aktif</h4>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed">
                  Undangan kolaborator memerlukan proyek tujuan. Silakan buat proyek terlebih dahulu untuk mulai bekerja bersama rekan tim.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  router.push('/projects');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-xs font-bold hover:opacity-90 transition cursor-pointer shadow-xs"
              >
                <FolderKanban className="h-3.5 w-3.5" />
                <span>+ Buat Proyek Pertama</span>
              </button>
            </div>
          ) : (
            /* Active Invitation Form */
            <form onSubmit={handleSendInvite} className="space-y-3.5">
              {/* Select Project */}
              <div>
                <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider mb-1">
                  Pilih Proyek
                </label>
                <div className="relative">
                  <FolderKanban className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                  <select
                    value={selectedProjectId}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/60 text-xs font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-neutral-400 focus:border-neutral-900 dark:focus:border-white cursor-pointer"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Email and Role Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2 relative">
                  <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider mb-1">
                    Email Anggota
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@email.com"
                      autoFocus
                      className="w-full h-10 pl-9 pr-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/60 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-neutral-400 focus:border-neutral-900 dark:focus:border-white"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider mb-1">
                    Peran
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/60 text-xs font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-neutral-400 focus:border-neutral-900 dark:focus:border-white cursor-pointer"
                  >
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                    <option value="viewer">Viewer</option>
                  </select>
                </div>
              </div>

              {/* Submit Button (Monochrome: Black in Light, White in Dark) */}
              <button
                type="submit"
                disabled={inviting}
                className="w-full h-10 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 active:scale-[0.99] text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {inviting ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    <span>Kirim Undangan Proyek</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Generated Invite Link Banner */}
          {generatedInviteUrl && (
            <div className="p-3.5 rounded-2xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>Tautan Undangan Siap Dibagikan:</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={generatedInviteUrl}
                  className="flex-1 h-8 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#171717] text-[11px] font-mono text-foreground select-all focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopyInviteLink}
                  className="h-8 px-3 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-[11px] font-bold flex items-center gap-1 hover:opacity-90 transition cursor-pointer shrink-0"
                >
                  {copiedInvite ? (
                    <>
                      <Check className="h-3 w-3" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Workspace Link Fallback */}
          <div className="space-y-1.5 pt-1 border-t border-neutral-200 dark:border-neutral-800">
            <label className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider block">
              Tautan Web Workspace
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={typeof window !== 'undefined' ? window.location.origin : 'https://tuntas.app'}
                className="flex-1 h-9 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/60 text-xs font-mono text-neutral-600 dark:text-neutral-300 select-all focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopyWorkspace}
                className="h-9 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-semibold text-foreground flex items-center gap-1.5 transition cursor-pointer shrink-0"
              >
                {copiedWorkspace ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="font-bold">Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-neutral-400" />
                    <span>Salin</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
