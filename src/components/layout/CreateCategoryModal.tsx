'use client';

import React, { useState } from 'react';
import { Check, AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api, { extractApiErrorMessage } from '@/lib/api';
import { showToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';

interface CreateCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCategoryCreated?: () => void;
}

const CATEGORY_COLORS = [
  '#2563EB', // Blue
  '#06B6D4', // Cyan
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#EF4444', // Rose
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#64748B', // Slate
];

export function CreateCategoryModal({
  isOpen,
  onClose,
  onCategoryCreated,
}: CreateCategoryModalProps) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      setSaving(true);
      setError(null);

      const res = await api.post('/categories', {
        name: name.trim(),
        color,
        type: 'task',
      });

      if (res.data?.success) {
        showToast(t('modals.createCategory.createdToast', { name }), 'success');
        setName('');
        setColor(CATEGORY_COLORS[0]);
        onCategoryCreated?.();
        onClose();
      }
    } catch (err: unknown) {
      setError(extractApiErrorMessage(err, t('modals.createCategory.createFailed')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('modals.createCategory.title')}
      description={t('modals.createCategory.description')}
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
              {t('modals.createCategory.nameLabel')} <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('modals.createCategory.namePlaceholder')}
              className="w-full h-10 px-3 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-blue-600 transition"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground block">
              {t('modals.createCategory.colorLabel')}
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {CATEGORY_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={t('modals.createCategory.selectColorAria', { color: c })}
                  style={{ backgroundColor: c }}
                  className={`h-7 w-7 rounded-xl transition-all cursor-pointer flex items-center justify-center text-white ${
                    color === c ? 'scale-115 ring-2 ring-offset-2 ring-neutral-400 dark:ring-white shadow-xs' : 'opacity-80 hover:opacity-100'
                  }`}
                >
                  {color === c && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </button>
              ))}
            </div>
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
              disabled={saving || !name.trim()}
              className="px-5 h-10 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  <span>{t('modals.createCategory.saveButton')}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}

export default CreateCategoryModal;
