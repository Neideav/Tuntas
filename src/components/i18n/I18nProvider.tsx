'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { I18nextProvider } from 'react-i18next';
import api, { getCachedData } from '@/lib/api';
import i18n, {
  applyAppLanguage,
  ensureI18nInitialized,
} from '@/lib/i18n/config';
import {
  DEFAULT_LANGUAGE,
  detectBrowserLanguage,
  getLanguageDirection,
  LANGUAGE_ACTIVE_STORAGE_KEY,
  LANGUAGE_MANUAL_STORAGE_KEY,
  LANGUAGE_MODE_STORAGE_KEY,
  normalizeLocaleCode,
  readStoredLanguageState,
  resolveEffectiveLanguage,
  SUPPORTED_LANGUAGES,
  type LanguageMetadata,
  type LanguageMode,
  type SupportedLanguage,
  type TextDirection,
} from '@/lib/i18n/languages';

export interface ServerLanguagePreferences {
  language?: string | null;
  language_mode?: string | null;
}

interface I18nContextValue {
  language: SupportedLanguage;
  mode: LanguageMode;
  detectedLanguage: SupportedLanguage;
  dir: TextDirection;
  isRtl: boolean;
  isSwitching: boolean;
  mounted: boolean;
  supportedLanguages: readonly LanguageMetadata[];
  setManualLanguage: (
    lang: SupportedLanguage,
    options?: { syncServer?: boolean }
  ) => Promise<{ ok: boolean; syncedToServer: boolean }>;
  enableAutoDetection: (options?: {
    syncServer?: boolean;
  }) => Promise<{ ok: boolean; resolvedLanguage: SupportedLanguage; syncedToServer: boolean }>;
  syncFromServerPreferences: (prefs?: ServerLanguagePreferences | null) => Promise<void>;
}

const I18nContext = createContext<I18nContextValue>({
  language: DEFAULT_LANGUAGE,
  mode: 'auto',
  detectedLanguage: DEFAULT_LANGUAGE,
  dir: 'ltr',
  isRtl: false,
  isSwitching: false,
  mounted: false,
  supportedLanguages: SUPPORTED_LANGUAGES,
  setManualLanguage: async () => ({ ok: true, syncedToServer: false }),
  enableAutoDetection: async () => ({
    ok: true,
    resolvedLanguage: DEFAULT_LANGUAGE,
    syncedToServer: false,
  }),
  syncFromServerPreferences: async () => {},
});

// Initialize synchronously on client before first render pass so hooks never complain
ensureI18nInitialized();

function writeLocalLanguagePreference(mode: LanguageMode, manualLanguage: SupportedLanguage | null) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LANGUAGE_MODE_STORAGE_KEY, mode);
    if (mode === 'manual' && manualLanguage) {
      localStorage.setItem(LANGUAGE_MANUAL_STORAGE_KEY, manualLanguage);
    } else {
      localStorage.removeItem(LANGUAGE_MANUAL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<SupportedLanguage>(DEFAULT_LANGUAGE);
  const [mode, setMode] = useState<LanguageMode>('auto');
  const [detectedLanguage, setDetectedLanguage] = useState<SupportedLanguage>(DEFAULT_LANGUAGE);
  const [isSwitching, setIsSwitching] = useState(false);
  const [mounted, setMounted] = useState(false);
  const switchCounterRef = useRef(0);

  const commitLanguageChange = useCallback(
    async (nextLang: SupportedLanguage, nextMode: LanguageMode, detected: SupportedLanguage) => {
      const requestId = ++switchCounterRef.current;
      setIsSwitching(true);
      try {
        const applied = await applyAppLanguage(nextLang);
        if (requestId !== switchCounterRef.current) return applied;
        setLanguage(applied);
        setMode(nextMode);
        setDetectedLanguage(detected);
        return applied;
      } finally {
        if (requestId === switchCounterRef.current) {
          setIsSwitching(false);
        }
      }
    },
    []
  );

  const persistServerPreference = useCallback(
    async (nextMode: LanguageMode, nextManualLang: SupportedLanguage | null): Promise<boolean> => {
      if (typeof window === 'undefined') return false;
      const token = localStorage.getItem('tuntas_token');
      if (!token) return false;

      try {
        await api.put('/settings', {
          preferences: {
            language_mode: nextMode,
            language: nextMode === 'manual' ? nextManualLang : null,
          },
        });
        return true;
      } catch {
        return false;
      }
    },
    []
  );

  const syncFromServerPreferences = useCallback(
    async (prefs?: ServerLanguagePreferences | null) => {
      if (!prefs || typeof prefs !== 'object') return;

      const serverMode = prefs.language_mode;
      const normalizedServerLang = normalizeLocaleCode(prefs.language);
      const detected = detectBrowserLanguage();

      if (serverMode === 'manual' && normalizedServerLang) {
        writeLocalLanguagePreference('manual', normalizedServerLang);
        await commitLanguageChange(normalizedServerLang, 'manual', detected);
        return;
      }

      if (serverMode === 'auto') {
        writeLocalLanguagePreference('auto', null);
        await commitLanguageChange(detected, 'auto', detected);
        return;
      }

      // Legacy user settings row without language_mode:
      // Honor explicit server language if present and local preference is not already set manually.
      const localState = readStoredLanguageState();
      if (localState.mode === 'manual' && localState.manualLanguage) {
        return;
      }
      if (normalizedServerLang) {
        writeLocalLanguagePreference('manual', normalizedServerLang);
        await commitLanguageChange(normalizedServerLang, 'manual', detected);
      }
    },
    [commitLanguageChange]
  );

  const fetchAndSyncAuthenticatedUser = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('tuntas_token');
    if (!token) return;

    const cached = getCachedData<{ preferences?: ServerLanguagePreferences }>('/settings');
    if (cached?.preferences) {
      await syncFromServerPreferences(cached.preferences);
      return;
    }

    try {
      const res = await api.get('/settings');
      const serverPrefs = res.data?.data?.preferences as ServerLanguagePreferences | undefined;
      if (serverPrefs) {
        const hasServerPref = Boolean(serverPrefs.language_mode || serverPrefs.language);
        const localState = readStoredLanguageState();
        let guestChanged = false;
        try {
          guestChanged = sessionStorage.getItem('tuntas_language_guest_changed') === '1';
          sessionStorage.removeItem('tuntas_language_guest_changed');
        } catch {}

        if (!hasServerPref && guestChanged && localState.mode === 'manual' && localState.manualLanguage) {
          await persistServerPreference('manual', localState.manualLanguage);
        } else {
          await syncFromServerPreferences(serverPrefs);
        }
      }
    } catch {
      // Gracefully keep local/detected preference when offline or transient failure occurs
    }
  }, [persistServerPreference, syncFromServerPreferences]);

  // Initial resolution after hydration + optional server sync for logged-in accounts
  useEffect(() => {
    setMounted(true);
    const resolved = resolveEffectiveLanguage();
    commitLanguageChange(resolved.language, resolved.mode, resolved.detectedLanguage).then(() => {
      fetchAndSyncAuthenticatedUser();
    });
  }, [commitLanguageChange, fetchAndSyncAuthenticatedUser]);

  // Re-sync when user signs in, signs up, or logs out
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleAuthChanged = () => {
      const token = localStorage.getItem('tuntas_token');
      if (token) {
        fetchAndSyncAuthenticatedUser();
      } else {
        const resolved = resolveEffectiveLanguage();
        commitLanguageChange(resolved.language, resolved.mode, resolved.detectedLanguage);
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (
        e.key === LANGUAGE_MODE_STORAGE_KEY ||
        e.key === LANGUAGE_MANUAL_STORAGE_KEY ||
        e.key === LANGUAGE_ACTIVE_STORAGE_KEY
      ) {
        const resolved = resolveEffectiveLanguage();
        commitLanguageChange(resolved.language, resolved.mode, resolved.detectedLanguage);
      }
    };

    const handleLanguageChangeEvent = () => {
      setDetectedLanguage(detectBrowserLanguage());
      const resolved = resolveEffectiveLanguage();
      if (resolved.mode === 'auto' && resolved.language !== language) {
        commitLanguageChange(resolved.language, 'auto', resolved.detectedLanguage);
      }
    };

    window.addEventListener('tuntas:auth-changed', handleAuthChanged);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('languagechange', handleLanguageChangeEvent);
    return () => {
      window.removeEventListener('tuntas:auth-changed', handleAuthChanged);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('languagechange', handleLanguageChangeEvent);
    };
  }, [commitLanguageChange, fetchAndSyncAuthenticatedUser, language]);

  const setManualLanguage = useCallback(
    async (
      nextLang: SupportedLanguage,
      options: { syncServer?: boolean } = { syncServer: true }
    ) => {
      const normalized = normalizeLocaleCode(nextLang) ?? DEFAULT_LANGUAGE;
      const detected = detectBrowserLanguage();
      writeLocalLanguagePreference('manual', normalized);
      await commitLanguageChange(normalized, 'manual', detected);

      let syncedToServer = false;
      if (options.syncServer !== false && localStorage.getItem('tuntas_token')) {
        syncedToServer = await persistServerPreference('manual', normalized);
      } else {
        try { sessionStorage.setItem('tuntas_language_guest_changed', '1'); } catch {}
      }
      return { ok: true, syncedToServer };
    },
    [commitLanguageChange, persistServerPreference]
  );

  const enableAutoDetection = useCallback(
    async (options: { syncServer?: boolean } = { syncServer: true }) => {
      const detected = detectBrowserLanguage();
      writeLocalLanguagePreference('auto', null);
      await commitLanguageChange(detected, 'auto', detected);

      let syncedToServer = false;
      if (options.syncServer !== false && localStorage.getItem('tuntas_token')) {
        syncedToServer = await persistServerPreference('auto', null);
      } else {
        try { sessionStorage.removeItem('tuntas_language_guest_changed'); } catch {}
      }
      return { ok: true, resolvedLanguage: detected, syncedToServer };
    },
    [commitLanguageChange, persistServerPreference]
  );

  const dir = getLanguageDirection(language);
  const isRtl = dir === 'rtl';

  const contextValue = useMemo<I18nContextValue>(
    () => ({
      language,
      mode,
      detectedLanguage,
      dir,
      isRtl,
      isSwitching,
      mounted,
      supportedLanguages: SUPPORTED_LANGUAGES,
      setManualLanguage,
      enableAutoDetection,
      syncFromServerPreferences,
    }),
    [
      language,
      mode,
      detectedLanguage,
      dir,
      isRtl,
      isSwitching,
      mounted,
      setManualLanguage,
      enableAutoDetection,
      syncFromServerPreferences,
    ]
  );

  return (
    <I18nextProvider i18n={i18n}>
      <I18nContext.Provider value={contextValue}>{children}</I18nContext.Provider>
    </I18nextProvider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
