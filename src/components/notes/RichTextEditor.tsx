'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Bold,
  Italic,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  CheckSquare,
  Code,
  Quote,
  Link as LinkIcon,
  Image as ImageIcon,
  AtSign,
  Check,
  Clock,
  AlertTriangle,
  Eye,
  FileCode,
} from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  onAutosave?: (content: string) => Promise<boolean>;
  placeholder?: string;
  minHeight?: string;
  readOnly?: boolean;
  projectMembers?: { id: number; name: string; email: string }[];
  projectRoles?: { id: number; name: string; slug: string }[];
}

export type SaveStatus = 'idle' | 'unsaved' | 'saving' | 'saved' | 'error' | 'conflict';

export function RichTextEditor({
  value,
  onChange,
  onAutosave,
  placeholder = 'Tuliskan catatan, ide, atau dokumentasi Anda di sini...',
  minHeight = '320px',
  readOnly = false,
  projectMembers = [],
  projectRoles = [],
}: RichTextEditorProps) {
  const [content, setContent] = useState(value);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [activeTab, setActiveTab] = useState<'write' | 'preview'>('write');

  // Mention autocomplete popup state
  const [mentionMenuOpen, setMentionMenuOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionType, setMentionType] = useState<'user' | 'role'>('user');
  const [mentionPosition, setMentionPosition] = useState({ top: 0, left: 0 });

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const autosaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastSavedContentRef = useRef<string>(value);

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
      }
    };
  }, []);

  // Sync external changes ONLY when value differs from current local content (e.g. initial load or note switch)
  useEffect(() => {
    if (value !== content) {
      setContent(value);
      lastSavedContentRef.current = value;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Debounced Autosave Trigger
  const triggerAutosave = useCallback(
    (textToSave: string) => {
      if (!onAutosave || readOnly || textToSave === lastSavedContentRef.current) {
        return;
      }

      setSaveStatus('saving');
      onAutosave(textToSave)
        .then((success) => {
          if (success) {
            lastSavedContentRef.current = textToSave;
            setSaveStatus('saved');
            setTimeout(() => {
              setSaveStatus((curr) => (curr === 'saved' ? 'idle' : curr));
            }, 3000);
          } else {
            setSaveStatus('error');
          }
        })
        .catch(() => {
          setSaveStatus('error');
        });
    },
    [onAutosave, readOnly]
  );

  const handleContentChange = (newText: string) => {
    setContent(newText);
    onChange(newText);

    if (newText !== lastSavedContentRef.current) {
      setSaveStatus('unsaved');
    }

    // Clear existing timer and queue autosave after 1600ms debounce
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }

    autosaveTimerRef.current = setTimeout(() => {
      triggerAutosave(newText);
    }, 1600);
  };

  // Text insertion helpers
  const wrapSelection = (before: string, after: string = before, placeholderText: string = '') => {
    if (readOnly || !textareaRef.current) return;
    const textarea = textareaRef.current;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;

    const selected = text.substring(start, end) || placeholderText;
    const replacement = `${before}${selected}${after}`;

    const updatedText = text.substring(0, start) + replacement + text.substring(end);
    handleContentChange(updatedText);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + before.length, start + before.length + selected.length);
    }, 10);
  };

  const insertAtCursor = (insertion: string) => {
    if (readOnly || !textareaRef.current) return;
    const textarea = textareaRef.current;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;

    const updatedText = text.substring(0, start) + insertion + text.substring(end);
    handleContentChange(updatedText);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + insertion.length, start + insertion.length);
    }, 10);
  };

  // Mention selection handler
  const handleInsertMention = (item: { name: string; identifier: string }, type: 'user' | 'role') => {
    const mentionTag = type === 'role' ? `@role:${item.identifier} ` : `@${item.identifier} `;
    insertAtCursor(mentionTag);
    setMentionMenuOpen(false);
  };

  // Render markdown preview safely
  const renderPreviewHtml = (rawMarkdown: string) => {
    if (!rawMarkdown.trim()) {
      return '<p class="text-neutral-400 dark:text-neutral-500 italic">Belum ada konten untuk ditampilkan.</p>';
    }

    let parsed = rawMarkdown
      // Escape HTML entities to prevent raw HTML execution
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      // Headings
      .replace(/^### (.*$)/gim, '<h3 class="text-base font-bold text-foreground mt-3 mb-1.5">$1</h3>')
      .replace(/^## (.*$)/gim, '<h2 class="text-lg font-bold text-foreground mt-4 mb-2">$1</h2>')
      .replace(/^# (.*$)/gim, '<h1 class="text-xl font-bold text-foreground mt-4 mb-2.5">$1</h1>')
      // Bold & Italic
      .replace(/\*\*(.*?)\*\*/gim, '<strong class="font-bold text-foreground">$1</strong>')
      .replace(/\*(.*?)\*/gim, '<em class="italic">$1</em>')
      .replace(/~~(.*?)~~/gim, '<s class="line-through text-neutral-400 dark:text-neutral-500">$1</s>')
      // Checklists
      .replace(/^- \[ \] (.*$)/gim, '<div class="flex items-center gap-2 py-0.5"><input type="checkbox" disabled class="rounded border-border" /><span>$1</span></div>')
      .replace(/^- \[x\] (.*$)/gim, '<div class="flex items-center gap-2 py-0.5"><input type="checkbox" checked disabled class="rounded border-border text-foreground" /><span class="line-through text-neutral-400 dark:text-neutral-500">$1</span></div>')
      // Bullet lists
      .replace(/^- (.*$)/gim, '<li class="ml-4 list-disc text-neutral-700 dark:text-neutral-300">$1</li>')
      // Code blocks
      .replace(/```([\s\S]*?)```/gim, '<pre class="p-3 my-2 rounded-xl bg-neutral-900 text-neutral-100 font-mono text-xs overflow-x-auto"><code>$1</code></pre>')
      // Inline code
      .replace(/`([^`]+)`/gim, '<code class="px-1.5 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 font-mono text-xs text-foreground">$1</code>')
      // Mentions styling
      .replace(/@role:([a-zA-Z0-9_-]+)/gim, '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-neutral-200 dark:bg-neutral-800 text-foreground border border-border">@$1</span>')
      .replace(/@([a-zA-Z0-9_\.-]+)/gim, '<span class="inline-flex items-center px-1.5 py-0.5 rounded-md text-xs font-bold bg-neutral-200 dark:bg-neutral-800 text-foreground border border-border">@$1</span>')
      // Blockquotes
      .replace(/^> (.*$)/gim, '<blockquote class="border-l-4 border-foreground pl-3 py-1 my-2 text-neutral-600 dark:text-neutral-400 italic bg-surface rounded-r-lg">$1</blockquote>')
      // Links
      .replace(/\[(.*?)\]\((.*?)\)/gim, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-foreground font-semibold underline hover:opacity-80">$1</a>')
      // Line breaks
      .replace(/\n/gim, '<br />');

    return parsed;
  };

  return (
    <div className="flex flex-col rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-card overflow-hidden shadow-xs">
      {/* Editor Toolbar */}
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 p-2 bg-surface border-b border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 select-none">
          {/* Formatting Actions */}
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => wrapSelection('# ', '', 'Judul Dokumen')}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer"
              title="Heading 1"
            >
              <Heading1 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => wrapSelection('## ', '', 'Subjudul')}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer"
              title="Heading 2"
            >
              <Heading2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => wrapSelection('### ', '', 'Bagian')}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer"
              title="Heading 3"
            >
              <Heading3 className="h-4 w-4" />
            </button>

            <span className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-1" />

            <button
              type="button"
              onClick={() => wrapSelection('**', '**', 'teks tebal')}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer"
              title="Tebal (Bold)"
            >
              <Bold className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => wrapSelection('*', '*', 'teks miring')}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer"
              title="Miring (Italic)"
            >
              <Italic className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => wrapSelection('~~', '~~', 'teks coret')}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer"
              title="Coret (Strikethrough)"
            >
              <Strikethrough className="h-4 w-4" />
            </button>

            <span className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-1" />

            <button
              type="button"
              onClick={() => insertAtCursor('- ')}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer"
              title="Daftar Poin (Bullet List)"
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => insertAtCursor('1. ')}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer"
              title="Daftar Nomor (Numbered List)"
            >
              <ListOrdered className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => insertAtCursor('- [ ] ')}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer"
              title="Daftar Periksa (Checklist)"
            >
              <CheckSquare className="h-4 w-4" />
            </button>

            <span className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-1" />

            <button
              type="button"
              onClick={() => wrapSelection('```\n', '\n```', '// tulis kode di sini')}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer"
              title="Blok Kode (Code Block)"
            >
              <Code className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => wrapSelection('> ', '', 'Kutipan penting...')}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer"
              title="Kutipan (Quote)"
            >
              <Quote className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => wrapSelection('[', '](https://example.com)', 'Teks Tautan')}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer"
              title="Sisipkan Tautan"
            >
              <LinkIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => wrapSelection('![', '](https://images.unsplash.com/...)', 'Keterangan Gambar')}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer"
              title="Sisipkan Gambar"
            >
              <ImageIcon className="h-4 w-4" />
            </button>

            {/* Mention Button */}
            <button
              type="button"
              onClick={() => setMentionMenuOpen((prev) => !prev)}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 transition cursor-pointer text-foreground font-bold"
              title="Sebut Anggota atau Peran (@mention)"
            >
              <AtSign className="h-4 w-4" />
            </button>
          </div>

          {/* Mode Switch & Autosave Indicator */}
          <div className="flex items-center gap-2">
            {/* Autosave Status Indicator */}
            {saveStatus === 'saving' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                <Clock className="h-3 w-3 animate-spin" />
                <span>Menyimpan...</span>
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                <Check className="h-3 w-3" />
                <span>Tersimpan</span>
              </span>
            )}
            {saveStatus === 'unsaved' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-400 dark:text-neutral-500">
                <span>Belum disimpan</span>
              </span>
            )}
            {saveStatus === 'error' && (
              <button
                type="button"
                onClick={() => triggerAutosave(content)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                <AlertTriangle className="h-3 w-3" />
                <span>Gagal simpan (Coba lagi)</span>
              </button>
            )}

            {/* Write / Preview Tab Pill */}
            <div className="flex items-center p-0.5 bg-neutral-200 dark:bg-neutral-800 rounded-lg text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('write')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer flex items-center gap-1 ${
                  activeTab === 'write'
                    ? 'bg-surface-elevated text-foreground shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-foreground'
                }`}
              >
                <FileCode className="h-3.5 w-3.5" />
                <span>Tulis</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer flex items-center gap-1 ${
                  activeTab === 'preview'
                    ? 'bg-surface-elevated text-foreground shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-foreground'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Pratinjau</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Editor Body */}
      <div className="relative flex-1 p-4" style={{ minHeight }}>
        {activeTab === 'write' && !readOnly ? (
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => handleContentChange(e.target.value)}
            placeholder={placeholder}
            aria-label="Editor Catatan"
            className="w-full h-full min-h-[280px] text-xs font-mono text-neutral-800 dark:text-neutral-200 leading-relaxed bg-transparent resize-y focus:outline-none placeholder:text-neutral-400 dark:placeholder:text-neutral-500"
          />
        ) : (
          <div
            className="prose prose-sm max-w-none text-xs text-neutral-800 dark:text-neutral-200 leading-relaxed font-sans"
            dangerouslySetInnerHTML={{ __html: renderPreviewHtml(content) }}
          />
        )}

        {/* Mention Autocomplete Dropdown */}
        {mentionMenuOpen && !readOnly && (
          <div className="absolute left-6 top-12 z-20 w-64 rounded-2xl bg-surface-elevated shadow-xl border border-neutral-200 dark:border-neutral-800 p-2 space-y-2">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-1.5 px-2">
              <span className="text-[11px] font-bold text-neutral-700 dark:text-neutral-300">Sebut (@mention)</span>
              <div className="flex gap-1 text-[10px] font-semibold">
                <button
                  type="button"
                  onClick={() => setMentionType('user')}
                  className={`px-1.5 py-0.5 rounded cursor-pointer ${
                    mentionType === 'user' ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold' : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  Anggota
                </button>
                <button
                  type="button"
                  onClick={() => setMentionType('role')}
                  className={`px-1.5 py-0.5 rounded cursor-pointer ${
                    mentionType === 'role' ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold' : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  Peran
                </button>
              </div>
            </div>

            <div className="max-h-44 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800">
              {mentionType === 'user' ? (
                projectMembers.length === 0 ? (
                  <p className="p-2 text-[11px] text-neutral-400 dark:text-neutral-500 italic">Tidak ada anggota tim terdaftar</p>
                ) : (
                  projectMembers.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleInsertMention({ name: m.name, identifier: m.email }, 'user')}
                      className="w-full text-left p-2 rounded-lg hover:bg-neutral-50 dark:bg-neutral-800/30 text-xs flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200 truncate">{m.name}</span>
                      <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-mono truncate">{m.email}</span>
                    </button>
                  ))
                )
              ) : projectRoles.length === 0 ? (
                <p className="p-2 text-[11px] text-neutral-400 dark:text-neutral-500 italic">Tidak ada peran proyek terdaftar</p>
              ) : (
                projectRoles.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleInsertMention({ name: r.name, identifier: r.slug }, 'role')}
                    className="w-full text-left p-2 rounded-lg hover:bg-neutral-50 dark:bg-neutral-800/30 text-xs flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200">{r.name}</span>
                    <span className="text-[10px] text-amber-700 bg-amber-50 px-1.5 rounded">@{r.slug}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Editor Footer Status Bar */}
      <div className="flex items-center justify-between px-4 py-2 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 text-[11px] text-neutral-400 dark:text-neutral-500">
        <div className="flex items-center gap-3">
          <span>{content.length} karakter</span>
          <span>{content.trim() ? content.trim().split(/\s+/).length : 0} kata</span>
        </div>
        <span>Mendukung Markdown & Matriks Izin</span>
      </div>
    </div>
  );
}
