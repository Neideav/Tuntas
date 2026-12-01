'use client';

import React, { useState } from 'react';
import { RotateCcw, User as UserIcon } from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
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
  const [selectedVersion, setSelectedVersion] = useState<VersionItem | null>(() =>
    versions.length > 0 ? versions[0] : null
  );
  const [restoring, setRestoring] = useState(false);

  const handleRestore = async (versionObj: VersionItem) => {
    if (!confirm(`Pulihkan catatan ke versi ${versionObj.version}? Snapshot baru akan dicatat.`)) return;

    try {
      setRestoring(true);
      const res = await api.post(`/notes/${noteId}/restore/${versionObj.id}`);
      if (res.data?.success) {
        showToast(res.data.message || 'Catatan berhasil dipulihkan.', 'success');
        onRestored();
        onClose();
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, 'Gagal memulihkan versi catatan.'), 'error');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Riwayat Versi Dokumen"
      description={`Total ${versions.length} rekaman versi historis tercatat`}
      maxWidth="4xl"
    >
      <div className="flex flex-col sm:flex-row -mx-5 sm:-mx-6 -my-5 min-h-[380px] max-h-[68vh] overflow-hidden">
        <div className="w-full sm:w-72 border-r border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 shrink-0">
          {versions.length === 0 ? (
            <p className="p-4 text-xs text-neutral-400 dark:text-neutral-500 italic">Belum ada riwayat versi.</p>
          ) : (
            versions.map((v) => {
              const isCurrent = v.version === currentVersion;
              const isSelected = selectedVersion?.id === v.id;

              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVersion(v)}
                  className={`w-full text-left p-3.5 transition flex flex-col gap-1 cursor-pointer ${
                    isSelected
                      ? 'bg-neutral-200 dark:bg-neutral-800 border-l-2 border-neutral-900 dark:border-white text-foreground'
                      : 'hover:bg-neutral-100 dark:hover:bg-neutral-800/60 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs flex items-center gap-1.5">
                      <span>Versi {v.version}</span>
                      {isCurrent && (
                        <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                          Aktif
                        </span>
                      )}
                    </span>
                    <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
                      {new Date(v.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                    {v.summary || v.title || 'Pembaruan tanpa judul'}
                  </p>

                  <div className="flex items-center gap-1 text-[10px] text-neutral-400 dark:text-neutral-500">
                    <UserIcon className="h-2.5 w-2.5" />
                    <span>{v.user?.name || 'Penulis'}</span>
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
                    {selectedVersion.title || 'Untitled'}
                  </h4>
                  <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">
                    Versi {selectedVersion.version} • Dicatat pada{' '}
                    {new Date(selectedVersion.created_at).toLocaleString()}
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
                    <span>{restoring ? 'Memulihkan...' : 'Pulihkan Versi Ini'}</span>
                  </button>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800 text-xs font-mono text-neutral-800 dark:text-neutral-200 leading-relaxed whitespace-pre-wrap max-h-96 overflow-y-auto">
                {selectedVersion.content || '<konten kosong>'}
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-neutral-400 dark:text-neutral-500">
              Pilih versi untuk melihat isi snapshot dokumen.
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
