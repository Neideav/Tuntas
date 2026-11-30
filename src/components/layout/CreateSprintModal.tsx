'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Zap, Calendar, FileText, Check, AlertCircle } from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { showToast } from '@/components/ui/Toast';

interface CreateSprintModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: number;
  projectTitle?: string;
  onSprintCreated?: () => void;
}

export function CreateSprintModal({
  isOpen,
  onClose,
  projectId,
  projectTitle,
  onSprintCreated,
}: CreateSprintModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !projectId) return;

    try {
      setSaving(true);
      setError(null);

      const res = await api.post(`/projects/${projectId}/milestones`, {
        title: title.trim(),
        description: description.trim() || null,
        due_date: dueDate || null,
      });

      if (res.data?.success) {
        showToast(`Sprint '${title}' berhasil dibuat!`, 'success');
        setTitle('');
        setDescription('');
        setDueDate('');
        onSprintCreated?.();
        onClose();
      }
    } catch (err: unknown) {
      setError(extractApiErrorMessage(err, 'Gagal membuat sprint baru.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 select-none">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/50 dark:bg-black/75 backdrop-blur-xs cursor-pointer"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 12 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
        className="relative w-full max-w-md rounded-3xl bg-card text-foreground border border-border shadow-2xl p-6 space-y-5 z-10"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-foreground">Buat Sprint Baru</h3>
              <p className="text-xs text-muted-foreground">
                {projectTitle ? `Proyek: ${projectTitle}` : 'Tambahkan siklus sprint untuk proyek aktif'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-xl text-muted-foreground hover:text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-foreground block">
              Nama Sprint <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Sprint 1 — User Authentication"
              className="w-full h-10 px-3 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-blue-600 transition"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-foreground block">
              Target Selesai / Deadline
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-border text-xs text-foreground focus:outline-none focus:border-blue-600 transition"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-foreground block">
              Deskripsi & Target Sasaran (Opsional)
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Catatan sprint, scope pekerjaan, dan kriteria penyelesaian..."
              className="w-full p-3 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-blue-600 transition resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 h-10 rounded-xl border border-border hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-bold text-foreground transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="px-5 h-10 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  <span>Simpan Sprint</span>
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

export default CreateSprintModal;
