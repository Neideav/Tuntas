'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FileText,
  Plus,
  Search,
  Pin,
  FolderKanban,
  CheckSquare,
  Clock,
  Tag,
  Filter,
  Trash2,
  Edit2,
  Lock,
  Globe,
  Users,
  Archive,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { showToast } from '@/components/ui/Toast';
import { NoteEditorModal, NoteData } from '@/components/notes/NoteEditorModal';
import { EmptyState } from '@/components/ui/EmptyState';

interface NotesSummary {
  total: number;
  workspace_count: number;
  project_count: number;
  task_count: number;
  pinned_count: number;
  drafts_count: number;
}

export default function NotesPage() {
  const [notes, setNotes] = useState<NoteData[]>([]);
  const [summary, setSummary] = useState<NotesSummary | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [contextFilter, setContextFilter] = useState<'all' | 'workspace' | 'project' | 'task'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft' | 'archived'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Modals
  const [editorModalOpen, setEditorModalOpen] = useState(false);
  const [selectedNoteForEdit, setSelectedNoteForEdit] = useState<NoteData | null>(null);

  const fetchNotes = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);

      const params = new URLSearchParams();
      if (contextFilter !== 'all') params.append('context', contextFilter);
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (searchQuery.trim()) params.append('q', searchQuery.trim());
      if (selectedTag) params.append('tag', selectedTag);

      const res = await api.get(`/notes?${params.toString()}`);
      if (res.data?.success) {
        setNotes(res.data.data || []);
        setSummary(res.data.summary || null);
      }
    } catch (err: unknown) {
      console.error(err);
      showToast('Gagal memuat daftar catatan.', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [contextFilter, statusFilter, searchQuery, selectedTag]);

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
        showToast(res.data.message || 'Status sematan diperbarui.', 'info');
        fetchNotes(true);
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, 'Gagal mengubah sematan catatan.'), 'error');
    }
  };

  const handleDeleteNote = async (e: React.MouseEvent, noteId: number) => {
    e.stopPropagation();
    if (!confirm('Hapus catatan ini?')) return;
    try {
      await api.delete(`/notes/${noteId}`);
      showToast('Catatan berhasil dihapus.', 'info');
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      fetchNotes(true);
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, 'Gagal menghapus catatan.'), 'error');
    }
  };

  // Split pinned vs normal notes
  const pinnedNotes = useMemo(() => notes.filter((n) => n.is_pinned), [notes]);
  const otherNotes = useMemo(() => notes.filter((n) => !n.is_pinned), [notes]);

  const getContextBadge = (note: NoteData) => {
    if (note.task_id) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
          <CheckSquare className="h-3 w-3" />
          <span>Tugas</span>
        </span>
      );
    }
    if (note.project_id) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 truncate max-w-[120px]">
          <FolderKanban className="h-3 w-3 shrink-0" />
          <span className="truncate">{note.project?.title || 'Proyek'}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
        <span>Workspace</span>
      </span>
    );
  };

  const renderNoteCard = (note: NoteData) => {
    const isCustomColor = note.color && note.color !== '#ffffff';
    const cardBg = isCustomColor ? note.color : undefined;
    const plainSnippet = note.content
      ? note.content.replace(/[#*`_~\[\]\(\)\->]/g, '').trim()
      : 'Tidak ada konten';

    return (
      <div
        key={note.id}
        onClick={() => handleEditNote(note)}
        className={`group relative flex flex-col justify-between rounded-2xl border border-neutral-200 dark:border-neutral-800/90 dark:border-neutral-800 p-4 shadow-2xs hover:shadow-md hover:border-neutral-300 dark:border-neutral-700 dark:hover:border-neutral-700 transition cursor-pointer select-none ${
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
                  Draf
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
                title={note.is_pinned ? 'Lepas Sematan' : 'Sematkan Catatan'}
              >
                <Pin className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={(e) => note.id && handleDeleteNote(e, note.id)}
                className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-neutral-400 dark:text-neutral-500 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                title="Hapus Catatan"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Title & Snippet */}
          <div className="mt-2.5 space-y-1">
            <h4 className="font-bold text-sm text-foreground group-hover:text-black dark:group-hover:text-sky-300 line-clamp-1">
              {note.title || 'Untitled'}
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
              note.tags.slice(0, 2).map((t) => (
                <span key={t} className="px-1.5 py-0.2 rounded bg-black/5 dark:bg-white/10 text-[10px] font-semibold text-neutral-700 dark:text-neutral-300">
                  #{t}
                </span>
              ))
            ) : (
              <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
                {note.updated_at ? new Date(note.updated_at).toLocaleDateString() : ''}
              </span>
            )}
          </div>

          <span className="text-[10px] font-semibold text-neutral-600 dark:text-neutral-400 truncate">
            {note.user?.name ? note.user.name.split(' ')[0] : 'Saya'}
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
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Catatan & Dokumentasi</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
              {summary?.total || notes.length} Dokumen
            </span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            Kelola ide, dokumentasi proyek tim, dan catatan kontekstual tugas dengan rich text dan autosave.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateNew}
          className="h-10 px-4 rounded-xl bg-neutral-900 text-white dark:bg-sky-500 hover:bg-black dark:hover:bg-sky-600 active:scale-[0.99] text-white text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Buat Catatan Baru</span>
        </button>
      </div>

      {/* Metrics Row */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-card border border-border shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block">Workspace</span>
            <span className="text-lg font-bold text-foreground">{summary.workspace_count}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-card border border-border shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block">Proyek Tim</span>
            <span className="text-lg font-bold text-foreground">{summary.project_count}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-card border border-border shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block">Tugas Terkait</span>
            <span className="text-lg font-bold text-foreground">{summary.task_count}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-card border border-border shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block">Disematkan</span>
            <span className="text-lg font-bold text-amber-600 dark:text-amber-400">{summary.pinned_count}</span>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-card p-3 rounded-2xl border border-border shadow-2xs">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari catatan berdasarkan judul, isi konten, atau tag..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/40 dark:bg-neutral-800/50 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-1 focus:ring-neutral-400/20 focus:border-neutral-900 dark:focus:border-white dark:focus:border-indigo-400 placeholder:text-neutral-400 dark:text-neutral-500 dark:placeholder:text-neutral-500 dark:text-neutral-400"
          />
        </div>

        {/* Context Filters */}
        <div className="flex items-center gap-1 p-0.5 bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] rounded-xl text-xs font-semibold overflow-x-auto">
          <button
            type="button"
            onClick={() => setContextFilter('all')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap ${
              contextFilter === 'all' ? 'bg-white dark:bg-neutral-700 text-foreground shadow-2xs' : 'text-neutral-600 dark:text-neutral-400 hover:text-foreground'
            }`}
          >
            Semua
          </button>
          <button
            type="button"
            onClick={() => setContextFilter('workspace')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap ${
              contextFilter === 'workspace' ? 'bg-white dark:bg-neutral-700 text-foreground shadow-2xs' : 'text-neutral-600 dark:text-neutral-400 hover:text-foreground'
            }`}
          >
            Workspace
          </button>
          <button
            type="button"
            onClick={() => setContextFilter('project')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap ${
              contextFilter === 'project' ? 'bg-white dark:bg-neutral-700 text-foreground shadow-2xs' : 'text-neutral-600 dark:text-neutral-400 hover:text-foreground'
            }`}
          >
            Proyek
          </button>
          <button
            type="button"
            onClick={() => setContextFilter('task')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap ${
              contextFilter === 'task' ? 'bg-white dark:bg-neutral-700 text-foreground shadow-2xs' : 'text-neutral-600 dark:text-neutral-400 hover:text-foreground'
            }`}
          >
            Tugas
          </button>
        </div>

        {/* Status Selector */}
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="h-9 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 bg-white dark:bg-[#202020] text-xs font-semibold text-neutral-700 dark:text-neutral-300 focus:outline-none cursor-pointer"
          >
            <option value="all">Semua Status</option>
            <option value="published">Diterbitkan</option>
            <option value="draft">Draf</option>
            <option value="archived">Diarsipkan</option>
          </select>
        </div>
      </div>

      {/* Content Rendering */}
      {loading && notes.length === 0 ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-indigo-600 border-t-transparent" />
          <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">Memuat catatan...</p>
        </div>
      ) : notes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={searchQuery ? 'Tidak ada catatan yang cocok' : 'Belum ada catatan'}
          description={
            searchQuery
              ? 'Coba gunakan kata kunci pencarian lain atau setel ulang filter.'
              : 'Buat catatan pertama Anda untuk mendokumentasikan riset, ide, atau pedoman kerja.'
          }
          actionLabel="Buat Catatan Sekarang"
          onAction={handleCreateNew}
        />
      ) : (
        <div className="space-y-6">
          {/* Pinned Notes Section */}
          {pinnedNotes.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 flex items-center gap-1.5">
                <Pin className="h-3.5 w-3.5 text-amber-500" />
                <span>Disematkan ({pinnedNotes.length})</span>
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
                  Lainnya ({otherNotes.length})
                </h3>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {otherNotes.map((note) => renderNoteCard(note))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Note Editor Modal */}
      <NoteEditorModal
        isOpen={editorModalOpen}
        note={selectedNoteForEdit}
        defaultContextType={contextFilter === 'all' ? 'workspace' : contextFilter}
        onClose={() => setEditorModalOpen(false)}
        onSuccess={() => {
          fetchNotes(true);
        }}
      />
    </div>
  );
}
