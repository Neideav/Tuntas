'use client';

import React, { useEffect, useState } from 'react';
import { RotateCcw, User as UserIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api, { extractApiErrorMessage } from '@/lib/api';
import { formatAppDate, formatAppDateTime } from '@/lib/locale';
import { showToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';

export interface VersionItem {
  id: number;
  note_id: number;
  user_id: number;
  version: number;
  title: string | null;
  content: string;
  summary: string | null;
  created_at: string;
  user?: { id: number; name: string };
}

interface NoteVersionModalProps {
  isOpen: boolean;
  noteId: number;
  versions: VersionItem[];
  currentVersion: number;
  onClose: () => void;
  onRestored: () => void;
}

export function NoteVersionModal({
  isOpen,
  noteId,
  versions,
  currentVersion,
  onClose,
  onRestored,
}: NoteVersionModalProps) {
  const { t } = useTranslation();
  const [selectedVersion, setSelectedVersion] = useState<VersionItem | null>(() =>
    versions.length > 0 ? versions[0] : null
  );
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (versions.length > 0) {
      setSelectedVersion((prev) =>
        prev && versions.some((v) => v.id === prev.id) ? prev : versions[0]
      );
    } else {
      setSelectedVersion(null);
    }
  }, [isOpen, versions]);

  const handleRestore = async (versionObj: VersionItem) => {
    if (!confirm(t('notes.versions.confirmRestore', { version: versionObj.version }))) return;

    try {
      setRestoring(true);
      const res = await api.post(`/notes/${noteId}/restore/${versionObj.id}`);
      if (res.data?.success) {
        showToast(res.data.message || t('notes.versions.toast.restored'), 'success');
        onRestored();
        onClose();
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('notes.versions.toast.restoreFailed')), 'error');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('notes.versions.title')}
      description={t('notes.versions.description', { count: versions.length })}
      maxWidth="4xl"
    >
      <div className="flex flex-col sm:flex-row -mx-5 sm:-mx-6 -my-5 min-h-[380px] max-h-[68vh] overflow-hidden">
        <div className="w-full sm:w-72 border-e border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 shrink-0">
          {versions.length === 0 ? (
            <p className="p-4 text-xs text-neutral-400 dark:text-neutral-500 italic">
              {t('notes.versions.emptyHistory')}
            </p>
          ) : (
            versions.map((v) => {
              const isCurrent = v.version === currentVersion;
              const isSelected = selectedVersion?.id === v.id;

              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVersion(v)}
                  className={`w-full text-start p-3.5 transition flex flex-col gap-1 cursor-pointer ${
                    isSelected
                      ? 'bg-neutral-200 dark:bg-neutral-800 border-s-2 border-neutral-900 dark:border-white text-foreground'
                      : 'hover:bg-neutral-100 dark:hover:bg-neutral-800/60 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs flex items-center gap-1.5">
                      <span>{t('notes.versions.versionNumber', { version: v.version })}</span>
                      {isCurrent && (
                        <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                          {t('notes.versions.currentBadge')}
                        </span>
                      )}
                    </span>
                    <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
                      {formatAppDate(v.created_at)}
                    </span>
                  </div>

                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                    {v.summary || v.title || t('notes.versions.untitledUpdate')}
                  </p>

                  <div className="flex items-center gap-1 text-[10px] text-neutral-400 dark:text-neutral-500">
                    <UserIcon className="h-2.5 w-2.5" />
                    <span>{v.user?.name || t('notes.versions.authorFallback')}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {selectedVersion ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800">
                <div>
                  <h4 className="font-bold text-base text-foreground">
                    {selectedVersion.title || t('notes.versions.untitled')}
                  </h4>
                  <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">
                    {t('notes.versions.recordedOn', {
                      version: selectedVersion.version,
                      date: formatAppDateTime(selectedVersion.created_at),
                    })}
                  </p>
                </div>

                {selectedVersion.version !== currentVersion && (
                  <button
                    type="button"
                    disabled={restoring}
                    onClick={() => handleRestore(selectedVersion)}
                    className="px-3.5 py-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{restoring ? t('notes.versions.restoring') : t('notes.versions.restoreButton')}</span>
                  </button>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800 text-xs font-mono text-neutral-800 dark:text-neutral-200 leading-relaxed whitespace-pre-wrap max-h-96 overflow-y-auto">
                {selectedVersion.content || t('notes.versions.emptyContent')}
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-neutral-400 dark:text-neutral-500">
              {t('notes.versions.selectPrompt')}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
