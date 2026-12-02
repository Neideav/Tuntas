'use client';

import React from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, Check, Laptop, Sparkles } from 'lucide-react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { getLanguageMetadata, type SupportedLanguage } from '@/lib/i18n/languages';
import { showToast } from '@/components/ui/Toast';
import { WorkspacePreferences } from './types';

interface LanguageSectionProps {
  preferences: WorkspacePreferences;
  onPreferencesUpdated: (updated: WorkspacePreferences) => void;
}

export function LanguageSection({ preferences, onPreferencesUpdated }: LanguageSectionProps) {
  const { t } = useTranslation();
  const {
    language,
    mode,
    detectedLanguage,
    dir,
    isSwitching,
    supportedLanguages,
    setManualLanguage,
    enableAutoDetection,
  } = useI18n();

  const activeMeta = getLanguageMetadata(language);
  const detectedMeta = getLanguageMetadata(detectedLanguage);

  const handleSelectLanguage = async (code: SupportedLanguage) => {
    const res = await setManualLanguage(code, { syncServer: true });
    onPreferencesUpdated({
      ...preferences,
      language: code,
      language_mode: 'manual',
    });

    const targetMeta = getLanguageMetadata(code);
    showToast(t('language.savedToast', { language: targetMeta.nativeName }), 'success');
    if (!res.syncedToServer && typeof window !== 'undefined' && localStorage.getItem('tuntas_token')) {
      showToast(t('language.syncErrorWarning'), 'warning');
    }
  };

  const handleToggleAutoDetect = async () => {
    if (mode === 'auto') {
      // Turning off auto-detection preserves current resolved language as explicit manual selection
      await handleSelectLanguage(language);
      return;
    }

    const res = await enableAutoDetection({ syncServer: true });
    const resolvedMeta = getLanguageMetadata(res.resolvedLanguage);
    onPreferencesUpdated({
      ...preferences,
      language: null,
      language_mode: 'auto',
    });
    showToast(
      t('language.autoEnabledToast', { language: resolvedMeta.nativeName }),
      'success'
    );
    if (!res.syncedToServer && typeof window !== 'undefined' && localStorage.getItem('tuntas_token')) {
      showToast(t('language.syncErrorWarning'), 'warning');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-card p-6 rounded-2xl border border-border shadow-xs space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-foreground border border-border shrink-0">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground tracking-tight">
                {t('language.sectionTitle')}
              </h2>
              <p className="text-xs text-text-secondary mt-0.5">
                {t('language.sectionSubtitle')}
              </p>
            </div>
          </div>

          {isSwitching && (
            <span className="text-xs font-semibold text-text-secondary animate-pulse">
              {t('language.switching')}
            </span>
          )}
        </div>

        {/* Active Language Summary Banner */}
        <div className="rounded-2xl border border-border bg-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
              {t('language.activeLanguageLabel')}
            </p>
            <div className="flex items-center flex-wrap gap-2">
              <span className="text-base font-bold text-foreground">
                {activeMeta.nativeName}
              </span>
              <span className="text-xs text-text-secondary">
                ({activeMeta.englishName} · {activeMeta.code})
              </span>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase border border-border bg-card text-foreground">
                {dir === 'rtl' ? t('language.rtlBadge') : t('language.ltrBadge')}
              </span>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border self-start sm:self-auto ${
              mode === 'auto'
                ? 'bg-neutral-100 dark:bg-neutral-800 text-foreground border-border'
                : 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 border-neutral-900 dark:border-white'
            }`}
          >
            {mode === 'auto' ? (
              <Laptop className="h-3.5 w-3.5" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>
              {mode === 'auto' ? t('language.activeViaAuto') : t('language.activeViaManual')}
            </span>
          </span>
        </div>

        {/* Automatic Device Detection Toggle */}
        <div className="rounded-2xl border border-border bg-surface p-4 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="auto-detect-language-switch"
                  className="text-sm font-bold text-foreground cursor-pointer"
                >
                  {t('language.autoDetectLabel')}
                </label>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                {t('language.autoDetectDescription')}
              </p>
            </div>

            <button
              id="auto-detect-language-switch"
              type="button"
              role="switch"
              aria-checked={mode === 'auto'}
              aria-label={t('language.autoDetectLabel')}
              onClick={handleToggleAutoDetect}
              disabled={isSwitching}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60 ${
                mode === 'auto'
                  ? 'bg-neutral-900 dark:bg-white'
                  : 'bg-neutral-300 dark:bg-neutral-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow-sm transition duration-200 ease-in-out ${
                  mode === 'auto'
                    ? 'translate-x-5 rtl:-translate-x-5 bg-white dark:bg-neutral-900'
                    : 'translate-x-0 bg-white dark:bg-neutral-200'
                }`}
              />
            </button>
          </div>

          <div className="pt-2 border-t border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-text-secondary">
            <span>
              {t('language.detectedBrowserLanguage', {
                language: detectedMeta.nativeName,
                code: detectedMeta.code,
              })}
            </span>
            <span>{t('language.unsupportedFallbackNote')}</span>
          </div>

          <p className="text-[11px] text-text-secondary">
            {mode === 'manual' ? t('language.manualOverrideHint') : t('language.autoActiveHint')}
          </p>
        </div>

        {/* All 10 Languages Selector */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
              {t('language.availableLanguagesTitle')}
            </h3>
            <span className="text-[11px] text-text-secondary font-medium">
              {t('language.availableLanguagesCount', { count: supportedLanguages.length })}
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label={t('language.availableLanguagesTitle')}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            {supportedLanguages.map((item) => {
              const isSelected = language === item.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={`${item.nativeName} (${item.englishName}, ${item.code})`}
                  onClick={() => handleSelectLanguage(item.code)}
                  disabled={isSwitching}
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border text-start transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60 ${
                    isSelected
                      ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-900 dark:border-white shadow-xs'
                      : 'bg-surface hover:bg-neutral-100 dark:hover:bg-neutral-800/70 text-foreground border-border'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold truncate">{item.nativeName}</span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                          isSelected
                            ? 'border-white/30 bg-white/15 text-white dark:border-neutral-900/30 dark:bg-neutral-900/10 dark:text-neutral-900'
                            : 'border-border bg-card text-text-secondary'
                        }`}
                      >
                        {item.code}
                      </span>
                      {item.dir === 'rtl' && (
                        <span
                          className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                            isSelected
                              ? 'border-white/30 bg-white/15 text-white dark:border-neutral-900/30 dark:bg-neutral-900/10 dark:text-neutral-900'
                              : 'border-border bg-card text-foreground'
                          }`}
                        >
                          {t('language.rtlBadge')}
                        </span>
                      )}
                      {item.code === 'en' && (
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                            isSelected
                              ? 'border-white/30 bg-white/15 text-white dark:border-neutral-900/30 dark:bg-neutral-900/10 dark:text-neutral-900'
                              : 'border-border bg-card text-text-secondary'
                          }`}
                        >
                          {t('language.fallbackBadge')}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs truncate ${
                        isSelected
                          ? 'text-neutral-300 dark:text-neutral-600'
                          : 'text-text-secondary'
                      }`}
                    >
                      {item.englishName}
                    </p>
                  </div>

                  <div className="shrink-0 flex items-center gap-1.5">
                    {isSelected && (
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-neutral-900 dark:bg-neutral-900 dark:text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
