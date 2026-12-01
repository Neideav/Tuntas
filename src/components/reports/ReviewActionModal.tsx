'use client';

import React, { useState } from 'react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { showToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';

interface ReviewActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  action: 'approve' | 'request_revision' | 'reject' | 'resubmit';
  reportId: number;
  reportTitle: string;
  currentVersion: number;
  onSuccess: () => void;
}

export const ReviewActionModal: React.FC<ReviewActionModalProps> = ({
  isOpen,
  onClose,
  action,
  reportId,
  reportTitle,
  currentVersion,
  onSuccess,
}) => {
  const [feedback, setFeedback] = useState('');
  const [summary, setSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isRevision = action === 'request_revision';
  const isReject = action === 'reject';
  const isApprove = action === 'approve';
  const isResubmit = action === 'resubmit';

  const titleText = isApprove
    ? 'Setujui Laporan'
    : isRevision
    ? 'Minta Revisi Laporan'
    : isReject
    ? 'Tolak Laporan'
    : 'Kirim Ulang Laporan Revisi';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if ((isRevision || isReject) && (!feedback || feedback.trim().length < 3)) {
      setError('Umpan balik / alasan wajib diisi (minimal 3 karakter).');
      return;
    }

    setSubmitting(true);
    try {
      if (isApprove) {
        await api.post(`/reports/${reportId}/approve`, { feedback });
        showToast('Laporan berhasil disetujui!', 'success');
      } else if (isRevision) {
        await api.post(`/reports/${reportId}/request-revision`, { feedback });
        showToast('Permintaan revisi berhasil dikirim ke penulis.', 'success');
      } else if (isReject) {
        await api.post(`/reports/${reportId}/reject`, { feedback });
        showToast('Laporan telah ditolak.', 'info');
      } else if (isResubmit) {
        await api.post(`/reports/${reportId}/resubmit`, { summary });
        showToast(`Laporan versi ${currentVersion + 1} berhasil dikirim ulang!`, 'success');
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Gagal memproses aksi review laporan.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={titleText}
      description={reportTitle}
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200/80 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        {isResubmit ? (
          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
              Catatan Revisi / Ringkasan Perubahan
            </label>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Jelaskan perbaikan yang telah Anda lakukan pada versi ini..."
              rows={4}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-xs text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white focus:ring-1 focus:ring-neutral-400 transition"
            />
            <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-1">
              Laporan akan dinaikkan ke <strong>Versi {currentVersion + 1}</strong> dan dikembalikan ke antrean review.
            </p>
          </div>
        ) : (
          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
              {isApprove ? 'Catatan Persetujuan (Opsional)' : 'Umpan Balik / Alasan Keputusan *'}
            </label>
            <textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder={
                isApprove
                  ? 'Bagus sekali, semua deliverable telah dipenuhi...'
                  : isRevision
                  ? 'Mohon lengkapi bagian hasil testing dan bukti implementasi...'
                  : 'Laporan tidak sesuai dengan spesifikasi tugas yang disepakati...'
              }
              rows={4}
              required={isRevision || isReject}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-xs text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white focus:ring-1 focus:ring-neutral-400 transition"
            />
            {(isRevision || isReject) && (
              <p className="text-[11px] text-amber-600 mt-1">
                * Umpan balik wajib diisi dan akan dicatat secara permanen dalam riwayat audit review.
              </p>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:text-neutral-800 hover:bg-neutral-100 dark:bg-neutral-800 rounded-xl transition cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={`px-4 py-2 text-xs font-bold text-white rounded-xl shadow-xs transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50 ${
              isApprove
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : isRevision
                ? 'bg-amber-600 hover:bg-amber-700'
                : isReject
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-neutral-900 hover:bg-black dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900'
            }`}
          >
            {submitting ? 'Memproses...' : titleText}
          </button>
        </div>
      </form>
    </Modal>
  );
};
