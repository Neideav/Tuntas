'use client';

import React, { useState } from 'react';
import { Check, AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api, { extractApiErrorMessage } from '@/lib/api';
import { showToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';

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
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        showToast(t('modals.createSprint.createdToast', { title }), 'success');
        setTitle('');
        setDescription('');
        setDueDate('');
        onSprintCreated?.();
        onClose();
      }
    } catch (err: unknown) {
      setError(extractApiErrorMessage(err, t('modals.createSprint.createFailed')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('modals.createSprint.title')}
      description={
        projectTitle
          ? t('modals.createSprint.projectDescription', { title: projectTitle })
          : t('modals.createSprint.defaultDescription')
      }
      maxWidth="md"
    >
      <div className="space-y-4">
        {error && (
          <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-foreground block">
              {t('modals.createSprint.nameLabel')} <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('modals.createSprint.namePlaceholder')}
              className="w-full h-10 px-3 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-blue-600 transition"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-foreground block">
              {t('modals.createSprint.dueDateLabel')}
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
              {t('modals.createSprint.descriptionLabel')}
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('modals.createSprint.descriptionPlaceholder')}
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
              {t('common.cancel')}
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
                  <span>{t('modals.createSprint.saveButton')}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}

export default CreateSprintModal;
