'use client';

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
  const [feedback, setFeedback] = useState('');
  const [summary, setSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isRevision = action === 'request_revision';
  const isReject = action === 'reject';
  const isApprove = action === 'approve';
  const isResubmit = action === 'resubmit';

  const titleText = isApprove
    ? t('reports.reviewModal.approveTitle')
    : isRevision
    ? t('reports.reviewModal.revisionTitle')
    : isReject
    ? t('reports.reviewModal.rejectTitle')
    : t('reports.reviewModal.resubmitTitle');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if ((isRevision || isReject) && (!feedback || feedback.trim().length < 3)) {
      setError(t('reports.reviewModal.feedbackMinLength'));
      return;
    }

    setSubmitting(true);
    try {
      if (isApprove) {
        await api.post(`/reports/${reportId}/approve`, { feedback });
        showToast(t('reports.toast.approved'), 'success');
      } else if (isRevision) {
        await api.post(`/reports/${reportId}/request-revision`, { feedback });
        showToast(t('reports.toast.revisionSent'), 'success');
      } else if (isReject) {
        await api.post(`/reports/${reportId}/reject`, { feedback });
        showToast(t('reports.toast.rejected'), 'info');
      } else if (isResubmit) {
        await api.post(`/reports/${reportId}/resubmit`, { summary });
        showToast(t('reports.toast.resubmitted', { version: currentVersion + 1 }), 'success');
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(extractApiErrorMessage(err, t('reports.toast.reviewActionFailed')));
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
              {t('reports.reviewModal.revisionNotesLabel')}
            </label>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={t('reports.reviewModal.revisionNotesPlaceholder')}
              rows={4}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-xs text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white focus:ring-1 focus:ring-neutral-400 transition"
            />
            <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-1">
              {t('reports.reviewModal.resubmitHintPrefix')}{' '}
              <strong>{t('reports.reviewModal.resubmitVersionLabel', { version: currentVersion + 1 })}</strong>{' '}
              {t('reports.reviewModal.resubmitHintSuffix')}
            </p>
          </div>
        ) : (
          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
              {isApprove ? t('reports.reviewModal.approvalNoteLabel') : t('reports.reviewModal.feedbackRequiredLabel')}
            </label>
            <textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder={
                isApprove
                  ? t('reports.reviewModal.approvalPlaceholder')
                  : isRevision
                  ? t('reports.reviewModal.revisionPlaceholder')
                  : t('reports.reviewModal.rejectPlaceholder')
              }
              rows={4}
              required={isRevision || isReject}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-xs text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white focus:ring-1 focus:ring-neutral-400 transition"
            />
            {(isRevision || isReject) && (
              <p className="text-[11px] text-amber-600 mt-1">
                {t('reports.reviewModal.feedbackRequiredHint')}
              </p>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition cursor-pointer"
          >
            {t('common.cancel')}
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
            {submitting ? t('common.processing') : titleText}
          </button>
        </div>
      </form>
    </Modal>
  );
};
