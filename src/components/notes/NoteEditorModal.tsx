'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import {
  X,
  FileText,
  Pin,
  CheckSquare,
  History,
  MessageSquare,
  Trash2,
  Check,
  Tag,
  Palette,
  Lock,
  Paperclip,
  Download,
  Upload,
} from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { formatAppNumber } from '@/lib/locale';
import { showToast } from '@/components/ui/Toast';
import { useTheme } from '@/components/theme/ThemeProvider';
import { RichTextEditor } from './RichTextEditor';
import { NoteVersionModal, VersionItem } from './NoteVersionModal';
import { NoteCommentsModal, CommentItem } from './NoteCommentsModal';
import {
  DEFAULT_NOTE_COLOR,
  getNoteSurfaceBackground,
  normalizeNoteColor,
  NOTE_COLORS,
} from './noteColors';

export interface AttachmentItem {
  id: number;
  note_id: number;
  user_id?: number;
  file_name: string;
  file_path: string;
  file_size: number;
  file_type?: string;
  created_at: string;
}

export interface NoteData {
  id?: number;
  user_id?: number;
  context_type?: 'workspace' | 'project' | 'task';
  context_id?: number | null;
  project_id?: number | null;
  task_id?: number | null;
  title: string;
  content: string;
  status?: 'draft' | 'published' | 'archived';
  visibility?: 'private' | 'team' | 'public';
  version?: number;
  color?: string;
  tags?: string[];
  is_pinned?: boolean;
  is_archived?: boolean;
  created_at?: string;
  updated_at?: string;
  user?: { id: number; name: string; email: string };
  project?: { id: number; title: string };
  task?: { id: number; title: string };
  versions?: VersionItem[];
  comments?: CommentItem[];
  attachments?: AttachmentItem[];
}

interface NoteEditorModalProps {
  isOpen: boolean;
  note?: NoteData | null;
  defaultContextType?: 'workspace' | 'project' | 'task';
  defaultProjectId?: number | null;
  defaultTaskId?: number | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function NoteEditorModal({
  isOpen,
  note,
  defaultContextType = 'workspace',
  defaultProjectId = null,
  defaultTaskId = null,
  onClose,
  onSuccess,
}: NoteEditorModalProps) {
  const { t } = useTranslation();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const isEditing = !!note?.id;

  // Form Fields
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [contextType, setContextType] = useState<'workspace' | 'project' | 'task'>(defaultContextType);
  const [projectId, setProjectId] = useState<number | null>(defaultProjectId);
  const [taskId, setTaskId] = useState<number | null>(defaultTaskId);
  const [color, setColor] = useState(DEFAULT_NOTE_COLOR);
  const [status, setStatus] = useState<'draft' | 'published' | 'archived'>('published');
  const [visibility, setVisibility] = useState<'private' | 'team' | 'public'>('team');
  const [isPinned, setIsPinned] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [currentVersion, setCurrentVersion] = useState(1);
  const [currentNoteId, setCurrentNoteId] = useState<number | null>(null);

  // Submodals
  const [versionModalOpen, setVersionModalOpen] = useState(false);
  const [commentsModalOpen, setCommentsModalOpen] = useState(false);
  const [versionsList, setVersionsList] = useState<VersionItem[]>([]);
  const [commentsList, setCommentsList] = useState<CommentItem[]>([]);
  const [attachmentsList, setAttachmentsList] = useState<AttachmentItem[]>([]);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);

  // Project, Task & Mention lists for selection
  const [projectsList, setProjectsList] = useState<{ id: number; title: string }[]>([]);
  const [tasksList, setTasksList] = useState<{ id: number; title: string }[]>([]);
  const [mentionMembers, setMentionMembers] = useState<{ id: number; name: string; email: string }[]>([]);
  const [mentionRoles, setMentionRoles] = useState<{ id: number; name: string; slug: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [cancelSignal, setCancelSignal] = useState(0);
  const inFlightSaveRef = useRef<Promise<number | null> | null>(null);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Lock body scroll and handle Escape key
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (versionModalOpen) {
          setVersionModalOpen(false);
        } else if (commentsModalOpen) {
          setCommentsModalOpen(false);
        } else {
          onCloseRef.current();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, versionModalOpen, commentsModalOpen]);

  // Load Projects & Tasks for dropdowns
  useEffect(() => {
    if (isOpen) {
      api.get('/projects').then((res) => {
        if (res.data?.success) {
          setProjectsList(res.data.data || []);
        }
      }).catch(console.error);
      api.get('/tasks?per_page=100').then((res) => {
        if (res.data?.success) {
          setTasksList(res.data.data || []);
        }
      }).catch(console.error);
    }
  }, [isOpen]);

  // Load project members & roles for @mention autocomplete when scoped to a project
  useEffect(() => {
    if (!isOpen || contextType !== 'project' || !projectId) {
      setMentionMembers([]);
      setMentionRoles([]);
      return;
    }
    api.get(`/mentions/autocomplete?project_id=${projectId}`)
      .then((res) => {
        if (res.data?.success && res.data.data) {
          setMentionMembers(res.data.data.users || []);
          setMentionRoles(res.data.data.roles || []);
        }
      })
      .catch(() => {
        setMentionMembers([]);
        setMentionRoles([]);
      });
  }, [isOpen, contextType, projectId]);

  // Sync Note state
  useEffect(() => {
    if (isOpen) {
      if (note) {
        setCurrentNoteId(note.id || null);
        setTitle(note.title || '');
        setContent(note.content || '');
        setContextType(note.context_type || (note.project_id ? 'project' : note.task_id ? 'task' : 'workspace'));
        setProjectId(note.project_id || null);
        setTaskId(note.task_id || null);
        setColor(normalizeNoteColor(note.color));
        setStatus(note.status || 'published');
        setVisibility(note.visibility || 'team');
        setIsPinned(!!note.is_pinned);
        setTags(note.tags || []);
        setCurrentVersion(note.version || 1);
        setVersionsList(note.versions || []);
        setCommentsList(note.comments || []);
        setAttachmentsList(note.attachments || []);
      } else {
        setCurrentNoteId(null);
        setTitle('');
        setContent('');
        setContextType(defaultContextType);
        setProjectId(defaultProjectId);
        setTaskId(defaultTaskId);
        setColor(DEFAULT_NOTE_COLOR);
        setStatus('published');
        setVisibility('team');
        setIsPinned(false);
        setTags([]);
        setCurrentVersion(1);
        setVersionsList([]);
        setCommentsList([]);
        setAttachmentsList([]);
      }
    }
  }, [isOpen, note, defaultContextType, defaultProjectId, defaultTaskId]);

  // Fetch full details if editing existing note or after version restore
  const refreshNoteDetails = useCallback(async () => {
    if (!currentNoteId) return;
    try {
      const res = await api.get(`/notes/${currentNoteId}`);
      if (res.data?.success) {
        const d = res.data.data;
        setTitle(d.title || '');
        setContent(d.content || '');
        setColor(normalizeNoteColor(d.color));
        setStatus(d.status || 'published');
        setVisibility(d.visibility || 'team');
        setTags(d.tags || []);
        setCurrentVersion(d.version || 1);
        setVersionsList(d.versions || []);
        setCommentsList(d.comments || []);
        setAttachmentsList(d.attachments || []);
        setIsPinned(!!d.is_pinned);
      }
    } catch (err: unknown) {
      console.error(err);
    }
  }, [currentNoteId]);

  // Keep latest metadata ref so debounced autosave never reads stale closure values
  const latestStateRef = useRef({
    title,
    color,
    status,
    visibility,
    tags,
    isPinned,
    currentVersion,
    currentNoteId,
    contextType,
    projectId,
    taskId,
  });
  useEffect(() => {
    latestStateRef.current = {
      title,
      color,
      status,
      visibility,
      tags,
      isPinned,
      currentVersion,
      currentNoteId,
      contextType,
      projectId,
      taskId,
    };
  });

  // Autosave callback for RichTextEditor (serialized with manual saves to prevent duplicate POST /notes)
  const handleAutosave = useCallback(
    async (newContent: string): Promise<boolean | 'conflict'> => {
      if (!newContent.trim()) return false;

      if (inFlightSaveRef.current) {
        await inFlightSaveRef.current.catch(() => null);
      }

      const snap = latestStateRef.current;
      const runSave = async (): Promise<number | null> => {
        if (snap.currentNoteId) {
          const res = await api.put(`/notes/${snap.currentNoteId}`, {
            title: snap.title.trim() || t('notes.editor.untitledNote'),
            content: newContent,
            color: snap.color,
            status: snap.status,
            visibility: snap.visibility,
            tags: snap.tags,
            is_pinned: snap.isPinned,
            version: snap.currentVersion,
          });
          if (res.data?.success) {
            setCurrentVersion(res.data.data.version);
            latestStateRef.current.currentVersion = res.data.data.version;
            return snap.currentNoteId;
          }
          return null;
        } else {
          const res = await api.post('/notes', {
            title: snap.title.trim() || t('notes.editor.untitledNote'),
            content: newContent,
            context_type: snap.contextType,
            project_id: snap.contextType === 'project' ? snap.projectId : null,
            task_id: snap.contextType === 'task' ? snap.taskId : null,
            color: snap.color,
            status: snap.status,
            visibility: snap.visibility,
            tags: snap.tags,
            is_pinned: snap.isPinned,
          });
          if (res.data?.success) {
            const newId = res.data.data.id;
            setCurrentNoteId(newId);
            setCurrentVersion(res.data.data.version);
            latestStateRef.current.currentNoteId = newId;
            latestStateRef.current.currentVersion = res.data.data.version;
            return newId;
          }
          return null;
        }
      };

      const promise = runSave();
      inFlightSaveRef.current = promise;
      try {
        const savedId = await promise;
        return savedId !== null;
      } catch (err: any) {
        if (err.response?.status === 409) {
          showToast(t('notes.editor.toast.conflictAutosave'), 'error');
          return 'conflict';
        }
        return false;
      } finally {
        if (inFlightSaveRef.current === promise) {
          inFlightSaveRef.current = null;
        }
      }
    },
    [t]
  );

  const handleManualSave = async () => {
    if (!content.trim()) {
      showToast(t('notes.editor.toast.emptyContent'), 'error');
      return;
    }

    // Cancel any pending debounced autosave and wait for any in-flight create/update
    setCancelSignal((n) => n + 1);
    if (inFlightSaveRef.current) {
      await inFlightSaveRef.current.catch(() => null);
    }

    const snap = latestStateRef.current;
    const effectiveId = snap.currentNoteId;

    try {
      setSaving(true);
      if (effectiveId) {
        const res = await api.put(`/notes/${effectiveId}`, {
          title: title.trim() || t('notes.editor.untitledNote'),
          content,
          color,
          status,
          visibility,
          tags,
          is_pinned: isPinned,
          version: snap.currentVersion,
        });
        if (res.data?.data?.version !== undefined) {
          setCurrentVersion(res.data.data.version);
        }
        showToast(t('notes.editor.toast.updated'), 'success');
      } else {
        const res = await api.post('/notes', {
          title: title.trim() || t('notes.editor.untitledNote'),
          content,
          context_type: contextType,
          project_id: contextType === 'project' ? projectId : null,
          task_id: contextType === 'task' ? taskId : null,
          color,
          status,
          visibility,
          tags,
          is_pinned: isPinned,
        });
        showToast(t('notes.editor.toast.created'), 'success');
        setCurrentNoteId(res.data?.data?.id);
        if (res.data?.data?.version !== undefined) {
          setCurrentVersion(res.data.data.version);
        }
      }
      onSuccess();
      onClose();
    } catch (err: unknown) {
      if ((err as any)?.response?.status === 409) {
        showToast(t('notes.editor.toast.conflictSave'), 'error');
        refreshNoteDetails();
      } else {
        showToast(extractApiErrorMessage(err, t('notes.editor.toast.saveFailed')), 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUploadAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentNoteId) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      setUploadingAttachment(true);
      const res = await api.post(`/notes/${currentNoteId}/attachments`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success) {
        showToast(t('notes.editor.toast.attachmentUploaded'), 'success');
        refreshNoteDetails();
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('notes.editor.toast.attachmentUploadFailed')), 'error');
    } finally {
      setUploadingAttachment(false);
      e.target.value = '';
    }
  };

  const handleDownloadAttachment = async (att: AttachmentItem) => {
    if (!currentNoteId) return;
    try {
      const res = await api.get(`/notes/${currentNoteId}/attachments/${att.id}/download`, {
        responseType: 'blob',
      });
      const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', att.file_name);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('notes.editor.toast.attachmentDownloadFailed')), 'error');
    }
  };

  const handleDeleteAttachment = async (attId: number) => {
    if (!currentNoteId || !confirm(t('notes.editor.confirmDeleteAttachment'))) return;
    try {
      await api.delete(`/notes/${currentNoteId}/attachments/${attId}`);
      showToast(t('notes.editor.toast.attachmentDeleted'), 'info');
      refreshNoteDetails();
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('notes.editor.toast.attachmentDeleteFailed')), 'error');
    }
  };

  const handleConvertToTask = async () => {
    if (!currentNoteId) {
      showToast(t('notes.editor.toast.saveBeforeConvert'), 'info');
      return;
    }

    if (!confirm(t('notes.editor.confirmConvertToTask'))) return;

    try {
      const res = await api.post(`/notes/${currentNoteId}/convert-to-task`);
      if (res.data?.success) {
        showToast(res.data.message || t('notes.editor.toast.convertedToTask'), 'success');
        refreshNoteDetails();
        onSuccess();
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('notes.editor.toast.convertFailed')), 'error');
    }
  };

  const handleTogglePin = async () => {
    if (!currentNoteId) {
      setIsPinned(!isPinned);
      return;
    }

    try {
      const res = await api.patch(`/notes/${currentNoteId}/pin`);
      if (res.data?.success) {
        setIsPinned(res.data.data.is_pinned);
        showToast(res.data.message || t('notes.editor.toast.pinUpdated'), 'info');
        onSuccess();
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('notes.editor.toast.pinFailed')), 'error');
    }
  };

  const handleDelete = async () => {
    if (!currentNoteId) return;
    if (!confirm(t('notes.editor.confirmDeleteNote'))) return;

    try {
      await api.delete(`/notes/${currentNoteId}`);
      showToast(t('notes.editor.toast.deleted'), 'info');
      onSuccess();
      onClose();
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('notes.editor.toast.deleteFailed')), 'error');
    }
  };

  const handleAddTag = () => {
    const trimmed = tagInput.trim().toLowerCase();
    if (trimmed && !tags.includes(trimmed)) {
      setTags([...tags, trimmed]);
      setTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((item) => item !== tagToRemove));
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        />

        {/* Modal Dialog */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 14 }}
          transition={{ type: 'spring', stiffness: 380, damping: 28 }}
          className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-surface-elevated shadow-2xl border border-neutral-200 dark:border-neutral-800 z-10 overflow-hidden"
          style={getNoteSurfaceBackground(color, isDark) ? { backgroundColor: getNoteSurfaceBackground(color, isDark) } : undefined}
        >
          {/* Header Bar */}
          <div className="flex items-center justify-between px-6 py-3.5 border-b border-border bg-surface shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-foreground shadow-xs">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-foreground">
                  {isEditing ? t('notes.editor.editTitle') : t('notes.editor.createTitle')}
                </h3>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  {currentNoteId
                    ? t('notes.editor.versionSubtitle', { version: currentVersion })
                    : t('notes.editor.newDraftSubtitle')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Quick Actions (if existing note) */}
              {currentNoteId && (
                <>
                  <button
                    type="button"
                    onClick={handleTogglePin}
                    className={`p-2 rounded-xl transition cursor-pointer ${
                      isPinned
                        ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 shadow-xs'
                        : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                    title={isPinned ? t('notes.editor.unpinTitle') : t('notes.editor.pinToTopTitle')}
                    aria-label={isPinned ? t('notes.editor.unpinTitle') : t('notes.editor.pinToTopTitle')}
                  >
                    <Pin className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleConvertToTask}
                    className="h-8 px-3 rounded-xl border border-border bg-card hover:bg-neutral-200 dark:hover:bg-neutral-800 text-foreground text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    title={t('notes.editor.convertToTaskTitle')}
                  >
                    <CheckSquare className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{t('notes.editor.convertToTask')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVersionModalOpen(true)}
                    className="p-2 rounded-xl text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                    title={t('notes.editor.versionHistoryTitle')}
                    aria-label={t('notes.editor.versionHistoryTitle')}
                  >
                    <History className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setCommentsModalOpen(true)}
                    className="p-2 rounded-xl text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer relative"
                    title={t('notes.editor.commentsTitle')}
                    aria-label={t('notes.editor.commentsTitle')}
                  >
                    <MessageSquare className="h-4 w-4" />
                    {commentsList.length > 0 && (
                      <span className="absolute -top-0.5 -end-0.5 h-4 w-4 rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-[9px] font-bold flex items-center justify-center">
                        {formatAppNumber(commentsList.length)}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDelete}
                    className="p-2 rounded-xl text-neutral-400 dark:text-neutral-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                    title={t('notes.editor.deleteTitle')}
                    aria-label={t('notes.editor.deleteTitle')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label={t('common.closeModal')}
                className="p-1.5 rounded-xl text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Form Content Body (Scrollable) */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {/* Title & Color Row */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('notes.editor.titlePlaceholder')}
                className="flex-1 text-base sm:text-lg font-bold text-foreground placeholder:text-neutral-400 dark:placeholder:text-neutral-500 bg-transparent focus:outline-none"
              />

              {/* Color Palette Selector */}
              <div className="flex items-center gap-1.5 shrink-0 bg-surface p-1 rounded-xl border border-neutral-200 dark:border-neutral-800/60">
                {NOTE_COLORS.map((c) => {
                  const swatchBg = isDark ? c.darkHex : c.hex;
                  const isSelected = normalizeNoteColor(color) === c.hex;
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setColor(c.hex)}
                      className={`h-6 w-6 rounded-full border border-neutral-300 dark:border-neutral-600 transition cursor-pointer flex items-center justify-center ${
                        isSelected ? 'scale-110 ring-2 ring-neutral-800 dark:ring-neutral-200 ring-offset-1 ring-offset-surface' : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: swatchBg }}
                      title={t(c.labelKey)}
                      aria-label={t(c.labelKey)}
                    >
                      {isSelected && (
                        <Check className={`h-3 w-3 ${isDark ? 'text-white' : 'text-neutral-900'}`} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Context & Metadata Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-2xl bg-surface border border-neutral-200 dark:border-neutral-800/80 text-xs">
              {/* Context Type */}
              <div>
                <label className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider mb-1">
                  {t('notes.editor.contextLabel')}
                </label>
                <select
                  value={contextType}
                  disabled={!!currentNoteId}
                  onChange={(e) => {
                    const nextCtx = e.target.value as 'workspace' | 'project' | 'task';
                    setContextType(nextCtx);
                    if (nextCtx === 'workspace') {
                      setProjectId(null);
                      setTaskId(null);
                    } else if (nextCtx === 'project') {
                      setTaskId(null);
                    } else if (nextCtx === 'task') {
                      setProjectId(null);
                    }
                  }}
                  className="w-full h-8 px-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-surface-elevated font-semibold text-foreground focus:outline-none disabled:opacity-60 cursor-pointer"
                >
                  <option value="workspace">{t('notes.editor.contextWorkspace')}</option>
                  <option value="project">{t('notes.editor.contextProject')}</option>
                  <option value="task">{t('notes.editor.contextTask')}</option>
                </select>
              </div>

              {/* Project selector if project context */}
              {contextType === 'project' && (
                <div>
                  <label className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider mb-1">
                    {t('notes.editor.selectProjectLabel')}
                  </label>
                  <select
                    value={projectId || ''}
                    disabled={!!currentNoteId}
                    onChange={(e) => setProjectId(e.target.value ? Number(e.target.value) : null)}
                    className="w-full h-8 px-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-surface-elevated font-semibold text-foreground focus:outline-none truncate disabled:opacity-60"
                  >
                    <option value="">{t('notes.editor.selectProjectPlaceholder')}</option>
                    {projectsList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Task selector if task context */}
              {contextType === 'task' && (
                <div>
                  <label className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider mb-1">
                    {t('notes.editor.contextTask')}
                  </label>
                  <select
                    value={taskId || ''}
                    disabled={!!currentNoteId}
                    onChange={(e) => setTaskId(e.target.value ? Number(e.target.value) : null)}
                    className="w-full h-8 px-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-surface-elevated font-semibold text-foreground focus:outline-none truncate disabled:opacity-60"
                  >
                    <option value="">—</option>
                    {tasksList.map((tk) => (
                      <option key={tk.id} value={tk.id}>
                        {tk.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Status Selector */}
              <div>
                <label className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider mb-1">
                  {t('notes.editor.statusLabel')}
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full h-8 px-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-surface-elevated font-semibold text-foreground focus:outline-none"
                >
                  <option value="published">{t('notes.editor.statusPublished')}</option>
                  <option value="draft">{t('notes.editor.statusDraft')}</option>
                  <option value="archived">{t('notes.editor.statusArchived')}</option>
                </select>
              </div>

              {/* Visibility */}
              <div>
                <label className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider mb-1">
                  {t('notes.editor.visibilityLabel')}
                </label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as any)}
                  className="w-full h-8 px-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-surface-elevated font-semibold text-foreground focus:outline-none"
                >
                  <option value="team">{t('notes.editor.visibilityTeam')}</option>
                  <option value="private">{t('notes.editor.visibilityPrivate')}</option>
                  <option value="public">{t('notes.editor.visibilityPublic')}</option>
                </select>
              </div>
            </div>

            {/* Tags Row */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider flex items-center gap-1">
                <Tag className="h-3 w-3" />
                <span>{t('notes.editor.tagsLabel')}</span>
              </span>

              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-elevated border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-foreground shadow-2xs"
                >
                  #{tag}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    className="text-neutral-400 dark:text-neutral-500 hover:text-rose-600 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}

              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder={t('notes.editor.addTagPlaceholder')}
                className="h-7 px-2 text-xs rounded-lg border border-neutral-200 dark:border-neutral-800/80 bg-surface text-foreground focus:outline-none focus:bg-surface-elevated"
              />
            </div>

            {/* Embedded Rich Text Editor with Autosave */}
            <RichTextEditor
              value={content}
              onChange={setContent}
              onAutosave={handleAutosave}
              noteKey={note?.id ?? 'new'}
              cancelSignal={cancelSignal}
              minHeight="340px"
              placeholder={t('notes.editor.bodyPlaceholder')}
              projectMembers={mentionMembers}
              projectRoles={mentionRoles}
            />

            {/* Attachments Section */}
            {currentNoteId && (
              <div className="p-4 rounded-2xl bg-surface border border-border space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <Paperclip className="h-3.5 w-3.5 text-foreground" />
                    <span>{t('notes.editor.attachmentsTitle', { count: attachmentsList.length })}</span>
                  </span>

                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-neutral-200 dark:hover:bg-neutral-800 text-foreground text-xs font-semibold cursor-pointer transition">
                    <Upload className="h-3 w-3" />
                    <span>{uploadingAttachment ? t('notes.editor.uploading') : t('notes.editor.uploadFile')}</span>
                    <input
                      type="file"
                      disabled={uploadingAttachment}
                      onChange={handleUploadAttachment}
                      className="hidden"
                      accept=".jpg,.jpeg,.png,.gif,.webp,.svg,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.md,.zip"
                    />
                  </label>
                </div>

                {attachmentsList.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {attachmentsList.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-card border border-border text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Paperclip className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground truncate" title={att.file_name}>
                              {att.file_name}
                            </p>
                            <p className="text-[10px] text-neutral-400 dark:text-neutral-500">
                              {t('notes.editor.fileSizeKb', {
                                size: formatAppNumber(att.file_size / 1024, { maximumFractionDigits: 1 }),
                              })}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0 ms-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadAttachment(att)}
                            className="p-1.5 rounded-lg text-neutral-500 dark:text-neutral-400 hover:text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                            title={t('notes.editor.downloadAttachment')}
                            aria-label={t('notes.editor.downloadAttachment')}
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAttachment(att.id)}
                            className="p-1.5 rounded-lg text-neutral-400 dark:text-neutral-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                            title={t('notes.editor.deleteAttachment')}
                            aria-label={t('notes.editor.deleteAttachment')}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-neutral-400 dark:text-neutral-500 italic">
                    {t('notes.editor.noAttachments')}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Footer Save & Close */}
          <div className="px-6 py-3.5 border-t border-neutral-200 dark:border-neutral-800 bg-surface-elevated flex items-center justify-between shrink-0">
            <span className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
              {currentNoteId ? t('notes.editor.idLabel', { id: currentNoteId }) : t('notes.editor.newNoteFooter')}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition cursor-pointer"
              >
                {t('common.close')}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleManualSave}
                className="px-5 py-2 rounded-xl bg-neutral-900 text-white hover:bg-black dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 text-xs font-bold transition shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {saving ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <span>{t('notes.editor.saveNote')}</span>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Submodal: Versions History */}
      {currentNoteId && (
        <NoteVersionModal
          isOpen={versionModalOpen}
          noteId={currentNoteId}
          versions={versionsList}
          currentVersion={currentVersion}
          onClose={() => setVersionModalOpen(false)}
          onRestored={() => {
            refreshNoteDetails();
            onSuccess();
          }}
        />
      )}

      {/* Submodal: Threaded Comments */}
      {currentNoteId && (
        <NoteCommentsModal
          isOpen={commentsModalOpen}
          noteId={currentNoteId}
          noteTitle={title}
          comments={commentsList}
          onClose={() => setCommentsModalOpen(false)}
          onCommentAdded={refreshNoteDetails}
        />
      )}
    </AnimatePresence>
  );
}
