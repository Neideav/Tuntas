'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, Check, Laptop } from 'lucide-react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { getLanguageMetadata, type SupportedLanguage } from '@/lib/i18n/languages';

interface CompactLanguageMenuProps {
  className?: string;
}

export function CompactLanguageMenu({ className = '' }: CompactLanguageMenuProps) {
  const { t } = useTranslation();
  const {
    language,
    mode,
    detectedLanguage,
    supportedLanguages,
    setManualLanguage,
    enableAutoDetection,
  } = useI18n();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const activeMeta = getLanguageMetadata(language);
  const detectedMeta = getLanguageMetadata(detectedLanguage);

  const handleSelect = async (code: SupportedLanguage) => {
    setOpen(false);
    await setManualLanguage(code, { syncServer: true });
  };

  const handleAuto = async () => {
    setOpen(false);
    await enableAutoDetection({ syncServer: true });
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('language.sectionTitle')}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-border bg-card hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-semibold text-foreground transition cursor-pointer"
      >
        <Globe className="h-3.5 w-3.5 shrink-0 text-text-secondary" />
        <span className="truncate max-w-[110px]">{activeMeta.nativeName}</span>
        <span className="text-[10px] font-mono text-text-secondary uppercase">
          {activeMeta.code}
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t('language.availableLanguagesTitle')}
          className="absolute end-0 top-full mt-2 w-60 max-h-80 overflow-y-auto rounded-2xl border border-border bg-popover text-popover-foreground shadow-xl p-1.5 z-50 space-y-0.5"
        >
          <button
            type="button"
            role="option"
            aria-selected={mode === 'auto'}
            onClick={handleAuto}
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs text-start transition cursor-pointer ${
              mode === 'auto'
                ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold'
                : 'hover:bg-neutral-100 dark:hover:bg-neutral-800 text-foreground'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Laptop className="h-3.5 w-3.5 shrink-0" />
              <div className="min-w-0">
                <div className="truncate">{t('language.activeViaAuto')}</div>
                <div
                  className={`text-[10px] truncate ${
                    mode === 'auto'
                      ? 'text-neutral-300 dark:text-neutral-600'
                      : 'text-text-secondary'
                  }`}
                >
                  {detectedMeta.nativeName} ({detectedMeta.code})
                </div>
              </div>
            </div>
            {mode === 'auto' && <Check className="h-3.5 w-3.5 shrink-0" />}
          </button>

          <div className="my-1 border-t border-border" />

          {supportedLanguages.map((item) => {
            const isActive = mode === 'manual' && language === item.code;
            return (
              <button
                key={item.code}
                type="button"
                role="option"
                aria-selected={isActive}
                onClick={() => handleSelect(item.code)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs text-start transition cursor-pointer ${
                  isActive
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold'
                    : 'hover:bg-neutral-100 dark:hover:bg-neutral-800 text-foreground'
                }`}
              >
                <div className="min-w-0 flex items-center gap-2">
                  <span className="truncate font-medium">{item.nativeName}</span>
                  <span
                    className={`text-[10px] font-mono ${
                      isActive
                        ? 'text-neutral-300 dark:text-neutral-600'
                        : 'text-text-secondary'
                    }`}
                  >
                    {item.code}
                  </span>
                </div>
                {isActive && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
