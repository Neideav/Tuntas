'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { formatAppNumber } from '@/lib/locale';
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
  onAutosave?: (content: string) => Promise<boolean | 'conflict'>;
  noteKey?: string | number | null;
  cancelSignal?: number;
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
  noteKey,
  cancelSignal,
  placeholder,
  minHeight = '320px',
  readOnly = false,
  projectMembers = [],
  projectRoles = [],
}: RichTextEditorProps) {
  const { t } = useTranslation();
  const effectivePlaceholder = placeholder ?? t('notes.richEditor.defaultPlaceholder');
  const [content, setContent] = useState(value);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [activeTab, setActiveTab] = useState<'write' | 'preview'>('write');

  // Mention autocomplete popup state
  const [mentionMenuOpen, setMentionMenuOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionType, setMentionType] = useState<'user' | 'role'>('user');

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

  // Reset autosave state cleanly when switching notes or when parent performs a manual save
  useEffect(() => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    setSaveStatus('idle');
    lastSavedContentRef.current = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteKey, cancelSignal]);

  // Sync external changes ONLY when value differs from current local content (e.g. initial load or version restore)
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
        .then((result) => {
          if (result === 'conflict') {
            setSaveStatus('conflict');
          } else if (result) {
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

  // Text insertion helpers (preserving focus & cursor synchronously via requestAnimationFrame)
  const wrapSelection = (before: string, after: string = before, placeholderText: string = '', linePrefix = false) => {
    if (readOnly || activeTab !== 'write' || !textareaRef.current) return;
    const textarea = textareaRef.current;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;

    const needsNewline = linePrefix && start > 0 && text[start - 1] !== '\n';
    const prefix = needsNewline ? `\n${before}` : before;
    const selected = text.substring(start, end) || placeholderText;
    const replacement = `${prefix}${selected}${after}`;

    const updatedText = text.substring(0, start) + replacement + text.substring(end);
    handleContentChange(updatedText);

    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      const selStart = start + prefix.length;
      textareaRef.current.setSelectionRange(selStart, selStart + selected.length);
    });
  };

  const insertAtCursor = (insertion: string, linePrefix = false) => {
    if (readOnly || activeTab !== 'write' || !textareaRef.current) return;
    const textarea = textareaRef.current;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;

    const needsNewline = linePrefix && start > 0 && text[start - 1] !== '\n';
    const finalInsertion = needsNewline ? `\n${insertion}` : insertion;
    const updatedText = text.substring(0, start) + finalInsertion + text.substring(end);
    handleContentChange(updatedText);

    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      const caret = start + finalInsertion.length;
      textareaRef.current.setSelectionRange(caret, caret);
    });
  };

  // Mention selection handler
  const handleInsertMention = (item: { name: string; identifier: string }, type: 'user' | 'role') => {
    const mentionTag = type === 'role' ? `@role:${item.identifier} ` : `@${item.identifier} `;
    insertAtCursor(mentionTag);
    setMentionMenuOpen(false);
  };

  const sanitizeSafeUrl = (rawUrl: string): string | null => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('/') || trimmed.startsWith('#')) return trimmed;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return null;
  };

  // Render markdown preview safely
  const renderPreviewHtml = (rawMarkdown: string) => {
    if (!rawMarkdown.trim()) {
      return '';
    }

    const codeBlocks: string[] = [];
    const withCodeTokens = rawMarkdown.replace(/```([\s\S]*?)```/g, (_match, codeBody: string) => {
      const escapedCode = String(codeBody)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/^\n+|\n+$/g, '');
      const idx = codeBlocks.length;
      codeBlocks.push(
        `<pre class="p-3 my-2 rounded-xl bg-neutral-900 text-neutral-100 font-mono text-xs overflow-x-auto whitespace-pre"><code>${escapedCode}</code></pre>`
      );
      return `\u0000CODEBLOCK_${idx}\u0000`;
    });

    let parsed = withCodeTokens
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Headings
    parsed = parsed
      .replace(/^### (.*$)/gim, '<h3 class="text-base font-bold text-foreground mt-3 mb-1.5">$1</h3>')
      .replace(/^## (.*$)/gim, '<h2 class="text-lg font-bold text-foreground mt-4 mb-2">$1</h2>')
      .replace(/^# (.*$)/gim, '<h1 class="text-xl font-bold text-foreground mt-4 mb-2.5">$1</h1>');

    // Blockquotes (escaped &gt; at line start)
    parsed = parsed.replace(
      /^&gt; (.*$)/gim,
      '<blockquote class="border-s-4 border-foreground ps-3 py-1 my-2 text-neutral-600 dark:text-neutral-400 italic bg-surface rounded-e-lg">$1</blockquote>'
    );

    // Checklists (must run before bullet list)
    parsed = parsed
      .replace(/^- \[ \] (.*$)/gim, '<div class="flex items-center gap-2 py-0.5"><input type="checkbox" disabled class="rounded border-border" /><span>$1</span></div>')
      .replace(/^- \[[xX]\] (.*$)/gim, '<div class="flex items-center gap-2 py-0.5"><input type="checkbox" checked disabled class="rounded border-border text-foreground" /><span class="line-through text-neutral-400 dark:text-neutral-500">$1</span></div>');

    // Bullet lists & Numbered lists wrapped in semantic containers
    parsed = parsed.replace(/(?:^(?:[-*] .*)(?:\n|$))+/gim, (block) => {
      const items = block
        .trimEnd()
        .split('\n')
        .map((line) => `<li class="ms-4 list-disc text-neutral-700 dark:text-neutral-300">${line.replace(/^[-*] /, '')}</li>`)
        .join('');
      return `<ul class="my-1.5 space-y-0.5">${items}</ul>`;
    });

    parsed = parsed.replace(/(?:^(?:\d+\. .*)(?:\n|$))+/gim, (block) => {
      const items = block
        .trimEnd()
        .split('\n')
        .map((line) => `<li class="ms-4 list-decimal text-neutral-700 dark:text-neutral-300">${line.replace(/^\d+\. /, '')}</li>`)
        .join('');
      return `<ol class="my-1.5 space-y-0.5">${items}</ol>`;
    });

    // Inline formatting
    parsed = parsed
      .replace(/\*\*(.*?)\*\*/gim, '<strong class="font-bold text-foreground">$1</strong>')
      .replace(/\*(.*?)\*/gim, '<em class="italic">$1</em>')
      .replace(/~~(.*?)~~/gim, '<s class="line-through text-neutral-400 dark:text-neutral-500">$1</s>')
      .replace(/`([^`]+)`/gim, '<code class="px-1.5 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 font-mono text-xs text-foreground">$1</code>');

    // Images before links (safe URL validation)
    parsed = parsed.replace(/!\[(.*?)\]\((.*?)\)/gim, (_m, alt: string, url: string) => {
      const safe = sanitizeSafeUrl(url);
      if (!safe) return alt || '';
      return `<img src="${safe}" alt="${alt}" class="max-w-full rounded-xl border border-border my-2" loading="lazy" />`;
    });

    parsed = parsed.replace(/\[(.*?)\]\((.*?)\)/gim, (_m, label: string, url: string) => {
      const safe = sanitizeSafeUrl(url);
      if (!safe) return label;
      return `<a href="${safe}" target="_blank" rel="noopener noreferrer" class="text-foreground font-semibold underline hover:opacity-80">${label}</a>`;
    });

    // Tokenize @role:slug first so @username pass never double-wraps it
    const mentionTokens: string[] = [];
    parsed = parsed.replace(/@role:([a-zA-Z0-9_-]+)/gim, (_m, slug: string) => {
      const idx = mentionTokens.length;
      mentionTokens.push(
        `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-neutral-200 dark:bg-neutral-800 text-foreground border border-border">@${slug}</span>`
      );
      return `\u0000MENTION_${idx}\u0000`;
    });
    parsed = parsed.replace(/(^|[\s(>])@([a-zA-Z0-9_.-]+)/gim, '$1<span class="inline-flex items-center px-1.5 py-0.5 rounded-md text-xs font-bold bg-neutral-200 dark:bg-neutral-800 text-foreground border border-border">@$2</span>');
    parsed = parsed.replace(/\u0000MENTION_(\d+)\u0000/g, (_m, idx) => mentionTokens[Number(idx)] || '');

    // Line breaks (skip between block HTML tags)
    parsed = parsed.replace(/\n/g, '<br />');
    parsed = parsed.replace(/\u0000CODEBLOCK_(\d+)\u0000/g, (_m, idx) => codeBlocks[Number(idx)] || '');

    return parsed;
  };

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  return (
    <div className="flex flex-col rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-card overflow-hidden shadow-xs">
      {/* Editor Toolbar */}
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 p-2 bg-surface border-b border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 select-none">
          {/* Formatting Actions */}
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              disabled={activeTab === 'preview'}
              onClick={() => wrapSelection('# ', '', t('notes.richEditor.snippets.heading1'), true)}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={t('notes.richEditor.toolbar.heading1')}
              aria-label={t('notes.richEditor.toolbar.heading1')}
            >
              <Heading1 className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={activeTab === 'preview'}
              onClick={() => wrapSelection('## ', '', t('notes.richEditor.snippets.heading2'), true)}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={t('notes.richEditor.toolbar.heading2')}
              aria-label={t('notes.richEditor.toolbar.heading2')}
            >
              <Heading2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={activeTab === 'preview'}
              onClick={() => wrapSelection('### ', '', t('notes.richEditor.snippets.heading3'), true)}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={t('notes.richEditor.toolbar.heading3')}
              aria-label={t('notes.richEditor.toolbar.heading3')}
            >
              <Heading3 className="h-4 w-4" />
            </button>

            <span className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-1" />

            <button
              type="button"
              disabled={activeTab === 'preview'}
              onClick={() => wrapSelection('**', '**', t('notes.richEditor.snippets.bold'))}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={t('notes.richEditor.toolbar.bold')}
              aria-label={t('notes.richEditor.toolbar.bold')}
            >
              <Bold className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={activeTab === 'preview'}
              onClick={() => wrapSelection('*', '*', t('notes.richEditor.snippets.italic'))}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={t('notes.richEditor.toolbar.italic')}
              aria-label={t('notes.richEditor.toolbar.italic')}
            >
              <Italic className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={activeTab === 'preview'}
              onClick={() => wrapSelection('~~', '~~', t('notes.richEditor.snippets.strikethrough'))}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={t('notes.richEditor.toolbar.strikethrough')}
              aria-label={t('notes.richEditor.toolbar.strikethrough')}
            >
              <Strikethrough className="h-4 w-4" />
            </button>

            <span className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-1" />

            <button
              type="button"
              disabled={activeTab === 'preview'}
              onClick={() => insertAtCursor('- ', true)}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={t('notes.richEditor.toolbar.bulletList')}
              aria-label={t('notes.richEditor.toolbar.bulletList')}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={activeTab === 'preview'}
              onClick={() => insertAtCursor('1. ', true)}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={t('notes.richEditor.toolbar.numberedList')}
              aria-label={t('notes.richEditor.toolbar.numberedList')}
            >
              <ListOrdered className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={activeTab === 'preview'}
              onClick={() => insertAtCursor('- [ ] ', true)}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={t('notes.richEditor.toolbar.checklist')}
              aria-label={t('notes.richEditor.toolbar.checklist')}
            >
              <CheckSquare className="h-4 w-4" />
            </button>

            <span className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-1" />

            <button
              type="button"
              disabled={activeTab === 'preview'}
              onClick={() => wrapSelection('```\n', '\n```', t('notes.richEditor.snippets.code'), true)}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={t('notes.richEditor.toolbar.codeBlock')}
              aria-label={t('notes.richEditor.toolbar.codeBlock')}
            >
              <Code className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={activeTab === 'preview'}
              onClick={() => wrapSelection('> ', '', t('notes.richEditor.snippets.quote'), true)}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={t('notes.richEditor.toolbar.blockquote')}
              aria-label={t('notes.richEditor.toolbar.blockquote')}
            >
              <Quote className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => wrapSelection('[', '](https://example.com)', t('notes.richEditor.snippets.linkText'))}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer"
              title={t('notes.richEditor.toolbar.insertLink')}
              aria-label={t('notes.richEditor.toolbar.insertLink')}
            >
              <LinkIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => wrapSelection('![', '](https://images.unsplash.com/...)', t('notes.richEditor.snippets.imageAlt'))}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer"
              title={t('notes.richEditor.toolbar.insertImage')}
              aria-label={t('notes.richEditor.toolbar.insertImage')}
            >
              <ImageIcon className="h-4 w-4" />
            </button>

            {/* Mention Button */}
            <button
              type="button"
              onClick={() => setMentionMenuOpen((prev) => !prev)}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 transition cursor-pointer text-foreground font-bold"
              title={t('notes.richEditor.toolbar.mention')}
              aria-label={t('notes.richEditor.toolbar.mention')}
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
                <span>{t('notes.richEditor.status.saving')}</span>
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                <Check className="h-3 w-3" />
                <span>{t('notes.richEditor.status.saved')}</span>
              </span>
            )}
            {saveStatus === 'unsaved' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-400 dark:text-neutral-500">
                <span>{t('notes.richEditor.status.unsaved')}</span>
              </span>
            )}
            {saveStatus === 'error' && (
              <button
                type="button"
                onClick={() => triggerAutosave(content)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                <AlertTriangle className="h-3 w-3" />
                <span>{t('notes.richEditor.status.retry')}</span>
              </button>
            )}
            {saveStatus === 'conflict' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-3 w-3" />
                <span>{t('notes.editor.toast.conflictAutosave')}</span>
              </span>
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
                <span>{t('notes.richEditor.tabs.write')}</span>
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
                <span>{t('notes.richEditor.tabs.preview')}</span>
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
            placeholder={effectivePlaceholder}
            aria-label={t('notes.richEditor.ariaLabel')}
            className="w-full h-full min-h-[280px] text-xs font-mono text-neutral-800 dark:text-neutral-200 leading-relaxed bg-transparent resize-y focus:outline-none placeholder:text-neutral-400 dark:placeholder:text-neutral-500"
          />
        ) : !content.trim() ? (
          <p className="text-xs text-neutral-400 dark:text-neutral-500 italic">
            {t('notes.richEditor.emptyPreview')}
          </p>
        ) : (
          <div
            className="prose prose-sm max-w-none text-xs text-neutral-800 dark:text-neutral-200 leading-relaxed font-sans"
            dangerouslySetInnerHTML={{ __html: renderPreviewHtml(content) }}
          />
        )}

        {/* Mention Autocomplete Dropdown */}
        {mentionMenuOpen && !readOnly && (
          <div className="absolute start-6 top-12 z-20 w-64 rounded-2xl bg-surface-elevated shadow-xl border border-neutral-200 dark:border-neutral-800 p-2 space-y-2">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-1.5 px-2">
              <span className="text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
                {t('notes.richEditor.mentionMenu.title')}
              </span>
              <div className="flex gap-1 text-[10px] font-semibold">
                <button
                  type="button"
                  onClick={() => setMentionType('user')}
                  className={`px-1.5 py-0.5 rounded cursor-pointer ${
                    mentionType === 'user' ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold' : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  {t('notes.richEditor.mentionMenu.members')}
                </button>
                <button
                  type="button"
                  onClick={() => setMentionType('role')}
                  className={`px-1.5 py-0.5 rounded cursor-pointer ${
                    mentionType === 'role' ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold' : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  {t('notes.richEditor.mentionMenu.roles')}
                </button>
              </div>
            </div>

            <div className="max-h-44 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800">
              {mentionType === 'user' ? (
                projectMembers.length === 0 ? (
                  <p className="p-2 text-[11px] text-neutral-400 dark:text-neutral-500 italic">
                    {t('notes.richEditor.mentionMenu.noMembers')}
                  </p>
                ) : (
                  projectMembers.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleInsertMention({ name: m.name, identifier: m.email }, 'user')}
                      className="w-full text-start p-2 rounded-lg hover:bg-neutral-50 dark:bg-neutral-800/30 text-xs flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200 truncate">{m.name}</span>
                      <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-mono truncate">{m.email}</span>
                    </button>
                  ))
                )
              ) : projectRoles.length === 0 ? (
                <p className="p-2 text-[11px] text-neutral-400 dark:text-neutral-500 italic">
                  {t('notes.richEditor.mentionMenu.noRoles')}
                </p>
              ) : (
                projectRoles.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleInsertMention({ name: r.name, identifier: r.slug }, 'role')}
                    className="w-full text-start p-2 rounded-lg hover:bg-neutral-50 dark:bg-neutral-800/30 text-xs flex items-center justify-between cursor-pointer"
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
          <span>{t('notes.richEditor.footer.characters', { count: formatAppNumber(content.length) })}</span>
          <span>{t('notes.richEditor.footer.words', { count: formatAppNumber(wordCount) })}</span>
        </div>
        <span>{t('notes.richEditor.footer.supports')}</span>
      </div>
    </div>
  );
}
