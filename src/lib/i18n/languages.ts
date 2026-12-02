export const SUPPORTED_LANGUAGE_CODES = [
  'en',
  'id',
  'ja',
  'ko',
  'zh-CN',
  'es',
  'fr',
  'de',
  'ar',
  'pt',
] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGE_CODES)[number];
export type LanguageMode = 'auto' | 'manual';
export type TextDirection = 'ltr' | 'rtl';

export interface LanguageMetadata {
  code: SupportedLanguage;
  englishName: string;
  nativeName: string;
  intlLocale: string;
  dir: TextDirection;
}

export const SUPPORTED_LANGUAGES: readonly LanguageMetadata[] = [
  {
    code: 'en',
    englishName: 'English',
    nativeName: 'English',
    intlLocale: 'en-US',
    dir: 'ltr',
  },
  {
    code: 'id',
    englishName: 'Indonesian',
    nativeName: 'Bahasa Indonesia',
    intlLocale: 'id-ID',
    dir: 'ltr',
  },
  {
    code: 'ja',
    englishName: 'Japanese',
    nativeName: '日本語',
    intlLocale: 'ja-JP',
    dir: 'ltr',
  },
  {
    code: 'ko',
    englishName: 'Korean',
    nativeName: '한국어',
    intlLocale: 'ko-KR',
    dir: 'ltr',
  },
  {
    code: 'zh-CN',
    englishName: 'Chinese (Simplified)',
    nativeName: '简体中文',
    intlLocale: 'zh-CN',
    dir: 'ltr',
  },
  {
    code: 'es',
    englishName: 'Spanish',
    nativeName: 'Español',
    intlLocale: 'es-ES',
    dir: 'ltr',
  },
  {
    code: 'fr',
    englishName: 'French',
    nativeName: 'Français',
    intlLocale: 'fr-FR',
    dir: 'ltr',
  },
  {
    code: 'de',
    englishName: 'German',
    nativeName: 'Deutsch',
    intlLocale: 'de-DE',
    dir: 'ltr',
  },
  {
    code: 'ar',
    englishName: 'Arabic',
    nativeName: 'العربية',
    intlLocale: 'ar-SA',
    dir: 'rtl',
  },
  {
    code: 'pt',
    englishName: 'Portuguese',
    nativeName: 'Português',
    intlLocale: 'pt-BR',
    dir: 'ltr',
  },
] as const;

export const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

export const LANGUAGE_MODE_STORAGE_KEY = 'tuntas_language_mode';
export const LANGUAGE_MANUAL_STORAGE_KEY = 'tuntas_language_manual';
export const LANGUAGE_ACTIVE_STORAGE_KEY = 'tuntas_language';

const LANGUAGE_MAP: Record<SupportedLanguage, LanguageMetadata> = SUPPORTED_LANGUAGES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<SupportedLanguage, LanguageMetadata>
);

export function isSupportedLanguage(code: unknown): code is SupportedLanguage {
  return typeof code === 'string' && (SUPPORTED_LANGUAGE_CODES as readonly string[]).includes(code);
}

/**
 * Normalize an arbitrary BCP-47 / browser locale string into one of the 10 supported
 * application language codes, or null if unsupported.
 *
 * Regional variants (e.g. en-GB, es-MX, fr-CA, pt-PT, de-AT, ar-EG, zh-Hans-SG)
 * are mapped to the matching supported base language.
 */
export function normalizeLocaleCode(raw: string | null | undefined): SupportedLanguage | null {
  if (!raw || typeof raw !== 'string') return null;

  const cleaned = raw.trim().replace(/_/g, '-').toLowerCase();
  if (!cleaned) return null;

  if (cleaned === 'zh-cn' || cleaned === 'zh-sg' || cleaned.startsWith('zh-hans') || cleaned === 'zh') {
    return 'zh-CN';
  }
  if (cleaned.startsWith('zh-')) {
    // Map other Chinese regional variants to Simplified Chinese as supported base
    return 'zh-CN';
  }

  const base = cleaned.split('-')[0];

  switch (base) {
    case 'en':
      return 'en';
    case 'id':
    case 'in': // Legacy ISO 639-1 code for Indonesian returned by older browsers/JVMs
      return 'id';
    case 'ja':
      return 'ja';
    case 'ko':
      return 'ko';
    case 'es':
      return 'es';
    case 'fr':
      return 'fr';
    case 'de':
      return 'de';
    case 'ar':
      return 'ar';
    case 'pt':
      return 'pt';
    default:
      return null;
  }
}

export function getLanguageMetadata(code: SupportedLanguage): LanguageMetadata {
  return LANGUAGE_MAP[code] ?? LANGUAGE_MAP[DEFAULT_LANGUAGE];
}

export function getLanguageDirection(code: SupportedLanguage): TextDirection {
  return getLanguageMetadata(code).dir;
}

export function getIntlLocale(code: SupportedLanguage): string {
  return getLanguageMetadata(code).intlLocale;
}

/**
 * Detect preferred supported language from browser navigator.languages / navigator.language.
 * Falls back to 'en' when no candidate matches a supported language.
 */
export function detectBrowserLanguage(): SupportedLanguage {
  if (typeof navigator === 'undefined') {
    return DEFAULT_LANGUAGE;
  }

  const candidates: string[] = [];
  if (Array.isArray(navigator.languages)) {
    for (const lang of navigator.languages) {
      if (typeof lang === 'string') candidates.push(lang);
    }
  }
  if (typeof navigator.language === 'string') {
    candidates.push(navigator.language);
  }

  for (const candidate of candidates) {
    const normalized = normalizeLocaleCode(candidate);
    if (normalized) {
      return normalized;
    }
  }

  return DEFAULT_LANGUAGE;
}

export interface StoredLanguageState {
  mode: LanguageMode;
  manualLanguage: SupportedLanguage | null;
}

export function readStoredLanguageState(): StoredLanguageState {
  if (typeof window === 'undefined') {
    return { mode: 'auto', manualLanguage: null };
  }
  try {
    const rawMode = localStorage.getItem(LANGUAGE_MODE_STORAGE_KEY);
    const rawManual = localStorage.getItem(LANGUAGE_MANUAL_STORAGE_KEY);
    const normalizedManual = normalizeLocaleCode(rawManual);

    if (rawMode === 'manual' && normalizedManual) {
      return { mode: 'manual', manualLanguage: normalizedManual };
    }
    return { mode: 'auto', manualLanguage: null };
  } catch {
    return { mode: 'auto', manualLanguage: null };
  }
}

/**
 * Resolve effective language according to priority:
 * 1. Explicit manual preference
 * 2. Browser/device language detection
 * 3. English canonical fallback
 */
export function resolveEffectiveLanguage(overrideState?: StoredLanguageState): {
  language: SupportedLanguage;
  mode: LanguageMode;
  detectedLanguage: SupportedLanguage;
} {
  const detectedLanguage = detectBrowserLanguage();
  const state = overrideState ?? readStoredLanguageState();

  if (state.mode === 'manual' && state.manualLanguage && isSupportedLanguage(state.manualLanguage)) {
    return {
      language: state.manualLanguage,
      mode: 'manual',
      detectedLanguage,
    };
  }

  return {
    language: detectedLanguage || DEFAULT_LANGUAGE,
    mode: 'auto',
    detectedLanguage,
  };
}
