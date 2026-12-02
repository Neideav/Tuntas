'use client';

import React, { Suspense, useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  FileText,
  Plus,
  Search,
  Pin,
  FolderKanban,
  CheckSquare,
  Trash2,
} from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { showToast } from '@/components/ui/Toast';
import { useTheme } from '@/components/theme/ThemeProvider';
import { NoteEditorModal, NoteData } from '@/components/notes/NoteEditorModal';
import { getNoteSurfaceBackground } from '@/components/notes/noteColors';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatAppDate, formatAppNumber } from '@/lib/locale';

const CONTEXT_FILTERS = [
  { id: 'all', labelKey: 'notes.page.filters.all' },
  { id: 'workspace', labelKey: 'notes.page.filters.workspace' },
  { id: 'project', labelKey: 'notes.page.filters.project' },
  { id: 'task', labelKey: 'notes.page.filters.task' },
] as const;

const STATUS_FILTERS = [
  { id: 'all', labelKey: 'notes.page.filters.allStatuses' },
  { id: 'published', labelKey: 'notes.page.filters.published' },
  { id: 'draft', labelKey: 'notes.page.filters.draft' },
  { id: 'archived', labelKey: 'notes.page.filters.archived' },
] as const;

interface NotesSummary {
  total: number;
  workspace_count: number;
  project_count: number;
  task_count: number;
  pinned_count: number;
  drafts_count: number;
}

function NotesPageContent() {
  const { t } = useTranslation();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const searchParams = useSearchParams();
  const router = useRouter();

  const urlFilter = searchParams.get('filter');
  const urlQuery = searchParams.get('q') || '';
  const urlAction = searchParams.get('action');

  const isPinnedView = urlFilter === 'pinned';
  const isDraftView = urlFilter === 'draft';

  const [notes, setNotes] = useState<NoteData[]>([]);
  const [summary, setSummary] = useState<NotesSummary | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [contextFilter, setContextFilter] = useState<'all' | 'workspace' | 'project' | 'task'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft' | 'archived'>(() =>
    urlFilter === 'draft' ? 'draft' : 'all'
  );
  const [searchQuery, setSearchQuery] = useState(urlQuery);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Modals
  const [editorModalOpen, setEditorModalOpen] = useState(false);
  const [selectedNoteForEdit, setSelectedNoteForEdit] = useState<NoteData | null>(null);

  // Sync URL ?filter=draft / ?q= / ?action=create with local state
  useEffect(() => {
    if (urlFilter === 'draft') {
      setStatusFilter('draft');
    } else if (urlFilter === 'pinned' || !urlFilter) {
      setStatusFilter((prev) => (prev === 'draft' && urlFilter !== 'draft' ? 'all' : prev));
    }
    if (urlQuery !== searchQuery) {
      setSearchQuery(urlQuery);
    }
    if (urlAction === 'create') {
      setSelectedNoteForEdit(null);
      setEditorModalOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlFilter, urlQuery, urlAction]);

  const fetchNotes = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);

      const params = new URLSearchParams();
      if (contextFilter !== 'all') params.append('context', contextFilter);
      const effectiveStatus = isDraftView ? 'draft' : statusFilter;
      if (effectiveStatus !== 'all') params.append('status', effectiveStatus);
      if (isPinnedView) params.append('pinned_only', 'true');
      if (searchQuery.trim()) params.append('q', searchQuery.trim());
      if (selectedTag) params.append('tag', selectedTag);

      const res = await api.get(`/notes?${params.toString()}`);
      if (res.data?.success) {
        setNotes(res.data.data || []);
        setSummary(res.data.summary || null);
      }
    } catch (err: unknown) {
      console.error(err);
      showToast(t('notes.page.toast.loadFailed'), 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [contextFilter, statusFilter, isDraftView, isPinnedView, searchQuery, selectedTag, t]);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const handleCreateNew = () => {
    setSelectedNoteForEdit(null);
    setEditorModalOpen(true);
  };

  const handleEditNote = (note: NoteData) => {
    setSelectedNoteForEdit(note);
    setEditorModalOpen(true);
  };

  const handleTogglePin = async (e: React.MouseEvent, noteId: number) => {
    e.stopPropagation();
    try {
      const res = await api.patch(`/notes/${noteId}/pin`);
      if (res.data?.success) {
        showToast(res.data.message || t('notes.page.toast.pinUpdated'), 'info');
        fetchNotes(true);
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('notes.page.toast.pinFailed')), 'error');
    }
  };

  const handleDeleteNote = async (e: React.MouseEvent, noteId: number) => {
    e.stopPropagation();
    if (!confirm(t('notes.page.confirmDelete'))) return;
    try {
      await api.delete(`/notes/${noteId}`);
      showToast(t('notes.page.toast.deleted'), 'info');
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      fetchNotes(true);
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('notes.page.toast.deleteFailed')), 'error');
    }
  };

  // Split pinned vs normal notes (exclusively pinned in Pinned Notes view)
  const pinnedNotes = useMemo(() => notes.filter((n) => n.is_pinned), [notes]);
  const otherNotes = useMemo(() => (isPinnedView ? [] : notes.filter((n) => !n.is_pinned)), [notes, isPinnedView]);

  const getContextBadge = (note: NoteData) => {
    if (note.task_id) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
          <CheckSquare className="h-3 w-3" />
          <span>{t('notes.page.card.taskBadge')}</span>
        </span>
      );
    }
    if (note.project_id) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-100 dark:bg-neutral-800 text-foreground border border-border truncate max-w-[120px]">
          <FolderKanban className="h-3 w-3 shrink-0" />
          <span className="truncate">{note.project?.title || t('notes.page.card.projectFallback')}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
        <span>{t('notes.page.card.workspaceBadge')}</span>
      </span>
    );
  };

  const renderNoteCard = (note: NoteData) => {
    const cardBg = getNoteSurfaceBackground(note.color, isDark);
    const isCustomColor = Boolean(cardBg);
    const plainSnippet = note.content
      ? note.content.replace(/[#*`_~\[\]\(\)\->]/g, '').trim()
      : t('notes.page.card.noContent');

    return (
      <div
        key={note.id}
        onClick={() => handleEditNote(note)}
        className={`group relative flex flex-col justify-between rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 shadow-2xs hover:shadow-md hover:border-neutral-300 dark:hover:border-neutral-700 transition cursor-pointer select-none ${
          !isCustomColor ? 'bg-card' : ''
        }`}
        style={cardBg ? { backgroundColor: cardBg } : undefined}
      >
        <div>
          {/* Card Top: Badges & Pin Action */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {getContextBadge(note)}
              {note.status === 'draft' && (
                <span className="px-1.5 py-0.2 rounded-md bg-neutral-200 dark:bg-neutral-700 dark:bg-[#202020] text-neutral-700 dark:text-neutral-300 text-[9px] font-bold uppercase tracking-wider">
                  {t('notes.page.card.draftBadge')}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={(e) => note.id && handleTogglePin(e, note.id)}
                className={`p-1 rounded-lg transition cursor-pointer ${
                  note.is_pinned
                    ? 'text-amber-600 bg-amber-100/80 dark:bg-amber-950/60 shadow-2xs'
                    : 'opacity-0 group-hover:opacity-100 text-neutral-400 dark:text-neutral-500 hover:text-foreground'
                }`}
                title={note.is_pinned ? t('notes.page.card.unpinTitle') : t('notes.page.card.pinTitle')}
                aria-label={note.is_pinned ? t('notes.page.card.unpinTitle') : t('notes.page.card.pinTitle')}
              >
                <Pin className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={(e) => note.id && handleDeleteNote(e, note.id)}
                className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-neutral-400 dark:text-neutral-500 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                title={t('notes.page.card.deleteTitle')}
                aria-label={t('notes.page.card.deleteTitle')}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Title & Snippet */}
          <div className="mt-2.5 space-y-1">
            <h4 className="font-bold text-sm text-foreground group-hover:text-black dark:group-hover:text-white line-clamp-1">
              {note.title || t('notes.page.card.untitled')}
            </h4>
            <p className="text-xs text-neutral-600 dark:text-neutral-300 line-clamp-3 leading-relaxed font-sans">
              {plainSnippet}
            </p>
          </div>
        </div>

        {/* Card Footer: Tags & Author/Date */}
        <div className="mt-4 pt-2.5 border-t border-neutral-200 dark:border-neutral-800/60 dark:border-neutral-800 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
          <div className="flex items-center gap-1 flex-wrap truncate max-w-[65%]">
            {note.tags && note.tags.length > 0 ? (
              note.tags.slice(0, 2).map((tag) => (
                <span key={tag} className="px-1.5 py-0.2 rounded bg-black/5 dark:bg-white/10 text-[10px] font-semibold text-neutral-700 dark:text-neutral-300">
                  #{tag}
                </span>
              ))
            ) : (
              <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
                {note.updated_at ? formatAppDate(note.updated_at) : ''}
              </span>
            )}
          </div>

          <span className="text-[10px] font-semibold text-neutral-600 dark:text-neutral-400 truncate">
            {note.user?.name ? note.user.name.split(' ')[0] : t('notes.page.card.authorMe')}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{t('notes.page.title')}</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-neutral-100 dark:bg-neutral-800 text-foreground border border-neutral-200 dark:border-neutral-700">
              {t('notes.page.documentsCount', { count: summary?.total || notes.length })}
            </span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            {t('notes.page.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateNew}
          className="h-10 px-4 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 active:scale-[0.99] text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{t('notes.page.createNew')}</span>
        </button>
      </div>

      {/* Metrics Row */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-card border border-border shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block">
              {t('notes.page.metrics.workspace')}
            </span>
            <span className="text-lg font-bold text-foreground">{formatAppNumber(summary.workspace_count)}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-card border border-border shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block">
              {t('notes.page.metrics.teamProjects')}
            </span>
            <span className="text-lg font-bold text-foreground">{formatAppNumber(summary.project_count)}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-card border border-border shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block">
              {t('notes.page.metrics.linkedTasks')}
            </span>
            <span className="text-lg font-bold text-foreground">{formatAppNumber(summary.task_count)}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-card border border-border shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block">
              {t('notes.page.metrics.pinned')}
            </span>
            <span className="text-lg font-bold text-amber-600 dark:text-amber-400">{formatAppNumber(summary.pinned_count)}</span>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-card p-3 rounded-2xl border border-border shadow-2xs">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('notes.page.searchPlaceholder')}
            className="w-full h-9 ps-9 pe-3 rounded-xl border border-border bg-surface text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring focus:border-foreground placeholder:text-neutral-400 dark:placeholder:text-neutral-500"
          />
        </div>

        {/* Context Filters */}
        <div className="flex items-center gap-1 p-0.5 bg-neutral-100 dark:bg-[#202020] rounded-xl text-xs font-semibold overflow-x-auto">
          {CONTEXT_FILTERS.map((cf) => (
            <button
              key={cf.id}
              type="button"
              onClick={() => setContextFilter(cf.id)}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap ${
                contextFilter === cf.id
                  ? 'bg-white dark:bg-neutral-700 text-foreground shadow-2xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-foreground'
              }`}
            >
              {t(cf.labelKey)}
            </button>
          ))}
        </div>

        {/* Status Selector */}
        <div className="flex items-center gap-2">
          <select
            value={isDraftView ? 'draft' : statusFilter}
            onChange={(e) => {
              const val = e.target.value as 'all' | 'published' | 'draft' | 'archived';
              setStatusFilter(val);
              if (isDraftView && val !== 'draft') {
                router.replace('/notes', { scroll: false });
              }
            }}
            className="h-9 px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#202020] text-xs font-semibold text-neutral-700 dark:text-neutral-300 focus:outline-none cursor-pointer"
          >
            {STATUS_FILTERS.map((sf) => (
              <option key={sf.id} value={sf.id}>
                {t(sf.labelKey)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Content Rendering */}
      {loading && notes.length === 0 ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-900 dark:border-white border-t-transparent" />
          <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">{t('notes.page.loading')}</p>
        </div>
      ) : notes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={searchQuery ? t('notes.page.emptySearchTitle') : t('notes.page.emptyTitle')}
          description={
            searchQuery
              ? t('notes.page.emptySearchDescription')
              : t('notes.page.emptyDescription')
          }
          actionLabel={t('notes.page.emptyAction')}
          onAction={handleCreateNew}
        />
      ) : (
        <div className="space-y-6">
          {isPinnedView ? (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 flex items-center gap-1.5">
                <Pin className="h-3.5 w-3.5 text-amber-500" />
                <span>{t('notes.page.pinnedSection', { count: pinnedNotes.length })}</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {pinnedNotes.map((note) => renderNoteCard(note))}
              </div>
            </div>
          ) : isDraftView ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {notes.map((note) => renderNoteCard(note))}
            </div>
          ) : (
            <>
              {/* Pinned Notes Section */}
              {pinnedNotes.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 flex items-center gap-1.5">
                    <Pin className="h-3.5 w-3.5 text-amber-500" />
                    <span>{t('notes.page.pinnedSection', { count: pinnedNotes.length })}</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {pinnedNotes.map((note) => renderNoteCard(note))}
                  </div>
                </div>
              )}

              {/* Regular Notes Section */}
              {otherNotes.length > 0 && (
                <div className="space-y-3">
                  {pinnedNotes.length > 0 && (
                    <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                      {t('notes.page.otherSection', { count: otherNotes.length })}
                    </h3>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {otherNotes.map((note) => renderNoteCard(note))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Note Editor Modal */}
      <NoteEditorModal
        isOpen={editorModalOpen}
        note={selectedNoteForEdit}
        defaultContextType={contextFilter === 'all' ? 'workspace' : contextFilter}
        onClose={() => {
          setEditorModalOpen(false);
          if (urlAction === 'create') {
            router.replace(urlFilter ? `/notes?filter=${urlFilter}` : '/notes', { scroll: false });
          }
        }}
        onSuccess={() => {
          fetchNotes(true);
        }}
      />
    </div>
  );
}

export default function NotesPage() {
  const { t } = useTranslation();
  return (
    <Suspense
      fallback={
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-900 dark:border-white border-t-transparent" />
          <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">{t('notes.page.loading')}</p>
        </div>
      }
    >
      <NotesPageContent />
    </Suspense>
  );
}
