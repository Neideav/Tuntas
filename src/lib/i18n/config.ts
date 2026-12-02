'use client';

import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import enCommon from '@/locales/en/common.json';
import enWorkspace from '@/locales/en/workspace.json';
import enProductivity from '@/locales/en/productivity.json';
import enSettings from '@/locales/en/settings.json';
import {
  DEFAULT_LANGUAGE,
  detectBrowserLanguage,
  getLanguageDirection,
  LANGUAGE_ACTIVE_STORAGE_KEY,
  normalizeLocaleCode,
  readStoredLanguageState,
  SUPPORTED_LANGUAGE_CODES,
  type SupportedLanguage,
} from './languages';

const enResources = {
  ...enCommon,
  ...enWorkspace,
  ...enProductivity,
  ...enSettings,
};

const loadedLanguages = new Set<SupportedLanguage>(['en']);
const loadingPromises = new Map<SupportedLanguage, Promise<void>>();

async function importLanguageBundle(lang: SupportedLanguage): Promise<Record<string, any>> {
  let parts: Array<{ default?: Record<string, any> }>;
  switch (lang) {
    case 'id':
      parts = await Promise.all([
        import('@/locales/id/common.json'),
        import('@/locales/id/workspace.json'),
        import('@/locales/id/productivity.json'),
        import('@/locales/id/settings.json'),
      ]);
      break;
    case 'ja':
      parts = await Promise.all([
        import('@/locales/ja/common.json'),
        import('@/locales/ja/workspace.json'),
        import('@/locales/ja/productivity.json'),
        import('@/locales/ja/settings.json'),
      ]);
      break;
    case 'ko':
      parts = await Promise.all([
        import('@/locales/ko/common.json'),
        import('@/locales/ko/workspace.json'),
        import('@/locales/ko/productivity.json'),
        import('@/locales/ko/settings.json'),
      ]);
      break;
    case 'zh-CN':
      parts = await Promise.all([
        import('@/locales/zh-CN/common.json'),
        import('@/locales/zh-CN/workspace.json'),
        import('@/locales/zh-CN/productivity.json'),
        import('@/locales/zh-CN/settings.json'),
      ]);
      break;
    case 'es':
      parts = await Promise.all([
        import('@/locales/es/common.json'),
        import('@/locales/es/workspace.json'),
        import('@/locales/es/productivity.json'),
        import('@/locales/es/settings.json'),
      ]);
      break;
    case 'fr':
      parts = await Promise.all([
        import('@/locales/fr/common.json'),
        import('@/locales/fr/workspace.json'),
        import('@/locales/fr/productivity.json'),
        import('@/locales/fr/settings.json'),
      ]);
      break;
    case 'de':
      parts = await Promise.all([
        import('@/locales/de/common.json'),
        import('@/locales/de/workspace.json'),
        import('@/locales/de/productivity.json'),
        import('@/locales/de/settings.json'),
      ]);
      break;
    case 'ar':
      parts = await Promise.all([
        import('@/locales/ar/common.json'),
        import('@/locales/ar/workspace.json'),
        import('@/locales/ar/productivity.json'),
        import('@/locales/ar/settings.json'),
      ]);
      break;
    case 'pt':
      parts = await Promise.all([
        import('@/locales/pt/common.json'),
        import('@/locales/pt/workspace.json'),
        import('@/locales/pt/productivity.json'),
        import('@/locales/pt/settings.json'),
      ]);
      break;
    case 'en':
    default:
      return enResources;
  }

  return parts.reduce<Record<string, any>>((acc, mod) => {
    const obj = mod?.default ?? mod;
    if (obj && typeof obj === 'object') {
      Object.assign(acc, obj);
    }
    return acc;
  }, {});
}

/**
 * Dynamically load translation resources for a supported language so only
 * the canonical English fallback and active language bundle are loaded.
 */
export async function loadLanguageResources(lang: SupportedLanguage): Promise<void> {
  if (loadedLanguages.has(lang)) {
    return;
  }

  const existingPromise = loadingPromises.get(lang);
  if (existingPromise) {
    return existingPromise;
  }

  const loaderPromise = importLanguageBundle(lang)
    .then((bundle) => {
      if (bundle && typeof bundle === 'object') {
        i18n.addResourceBundle(lang, 'translation', bundle, true, true);
        loadedLanguages.add(lang);
      }
    })
    .catch((err) => {
      if (process.env.NODE_ENV === 'development') {
        console.warn(`[i18n] Failed to load locale bundle for "${lang}", falling back to "en".`, err);
      }
    })
    .finally(() => {
      loadingPromises.delete(lang);
    });

  loadingPromises.set(lang, loaderPromise);
  return loaderPromise;
}

/**
 * Custom i18next-browser-languagedetector plugin implementing exact priority:
 * 1. Explicit manual preference
 * 2. Browser/device language (navigator.languages / navigator.language)
 * 3. Canonical English ('en') fallback
 */
const tuntasLanguageDetector = {
  name: 'tuntasDetector',
  lookup(): SupportedLanguage {
    const state = readStoredLanguageState();
    if (state.mode === 'manual' && state.manualLanguage) {
      return state.manualLanguage;
    }
    return detectBrowserLanguage();
  },
  cacheUserLanguage(lng: string) {
    if (typeof window === 'undefined') return;
    const normalized = normalizeLocaleCode(lng);
    if (normalized) {
      try {
        localStorage.setItem(LANGUAGE_ACTIVE_STORAGE_KEY, normalized);
      } catch {
        // Ignore storage errors
      }
    }
  },
};

const languageDetector = new LanguageDetector();
languageDetector.addDetector(tuntasLanguageDetector);

let initialized = false;

export function ensureI18nInitialized(): typeof i18n {
  if (initialized && i18n.isInitialized) {
    return i18n;
  }
  initialized = true;

  i18n
    .use(languageDetector)
    .use(initReactI18next)
    .init({
      resources: {
        en: {
          translation: enResources,
        },
      },
      lng: DEFAULT_LANGUAGE,
      fallbackLng: DEFAULT_LANGUAGE,
      supportedLngs: [...SUPPORTED_LANGUAGE_CODES],
      nonExplicitSupportedLngs: false,
      defaultNS: 'translation',
      interpolation: {
        escapeValue: false, // React JSX escapes interpolated strings safely
      },
      detection: {
        order: ['tuntasDetector', 'navigator'],
        caches: [],
      },
      react: {
        useSuspense: false,
      },
      missingKeyHandler: (_lngs, _ns, key) => {
        if (process.env.NODE_ENV === 'development') {
          console.warn(`[i18n] Missing translation key: "${key}"`);
        }
      },
    });

  return i18n;
}

/**
 * Apply DOM lang and dir attributes cleanly for RTL/LTR support.
 */
export function applyLanguageToDOM(lang: SupportedLanguage): void {
  if (typeof document === 'undefined') return;
  const dir = getLanguageDirection(lang);
  const root = document.documentElement;
  root.lang = lang;
  root.dir = dir;
  root.setAttribute('data-language', lang);
  root.setAttribute('data-dir', dir);
  try {
    localStorage.setItem(LANGUAGE_ACTIVE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Ensure bundle is loaded and switch active i18next language atomically.
 */
export async function applyAppLanguage(lang: SupportedLanguage): Promise<SupportedLanguage> {
  ensureI18nInitialized();
  const target = normalizeLocaleCode(lang) ?? DEFAULT_LANGUAGE;
  await loadLanguageResources(target);
  applyLanguageToDOM(target);
  if (i18n.language !== target) {
    await i18n.changeLanguage(target);
  }
  return target;
}

export default i18n;
