import {
  DEFAULT_LANGUAGE,
  getIntlLocale,
  normalizeLocaleCode,
  readStoredLanguageState,
  resolveEffectiveLanguage,
  type SupportedLanguage,
} from '@/lib/i18n/languages';

/**
 * Resolve the currently active application language code ('en', 'id', 'ja', etc.)
 * from runtime DOM state / storage without SSR mismatch.
 */
export function getActiveAppLanguage(): SupportedLanguage {
  if (typeof document !== 'undefined') {
    const htmlLang = normalizeLocaleCode(document.documentElement.lang);
    if (htmlLang) return htmlLang;
  }
  if (typeof window !== 'undefined') {
    try {
      const active = normalizeLocaleCode(localStorage.getItem('tuntas_language'));
      if (active) return active;
      const state = readStoredLanguageState();
      return resolveEffectiveLanguage(state).language;
    } catch {
      return DEFAULT_LANGUAGE;
    }
  }
  return DEFAULT_LANGUAGE;
}

/**
 * Resolve the active BCP-47 Intl locale string (e.g. 'en-US', 'id-ID', 'ja-JP', 'ar-SA').
 */
export function getActiveIntlLocale(language?: SupportedLanguage): string {
  const lang = language ?? getActiveAppLanguage();
  return getIntlLocale(lang);
}

/**
 * Canonical locale getter preserved as property-compatible helper for callers.
 */
export const APP_LOCALE = 'en-US' as const;

export function formatAppDate(
  value: string | number | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' },
  language?: SupportedLanguage
): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const intlLocale = getActiveIntlLocale(language);
  try {
    return new Intl.DateTimeFormat(intlLocale, options).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-US', options).format(date);
  }
}

export function formatAppTime(
  value: string | number | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' },
  language?: SupportedLanguage
): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const intlLocale = getActiveIntlLocale(language);
  try {
    return new Intl.DateTimeFormat(intlLocale, options).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-US', options).format(date);
  }
}

export function formatAppDateTime(
  value: string | number | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  },
  language?: SupportedLanguage
): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const intlLocale = getActiveIntlLocale(language);
  try {
    return new Intl.DateTimeFormat(intlLocale, options).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-US', options).format(date);
  }
}

export function formatAppNumber(
  value: number | null | undefined,
  options?: Intl.NumberFormatOptions,
  language?: SupportedLanguage
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '0';
  const intlLocale = getActiveIntlLocale(language);
  try {
    return new Intl.NumberFormat(intlLocale, options).format(value);
  } catch {
    return new Intl.NumberFormat('en-US', options).format(value);
  }
}

export function formatAppRelativeTime(
  value: string | number | Date | null | undefined,
  language?: SupportedLanguage
): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const absSeconds = Math.abs(diffSeconds);
  const intlLocale = getActiveIntlLocale(language);

  try {
    const rtf = new Intl.RelativeTimeFormat(intlLocale, { numeric: 'auto' });
    if (absSeconds < 60) {
      return rtf.format(diffSeconds, 'second');
    }
    const diffMinutes = Math.round(diffSeconds / 60);
    if (Math.abs(diffMinutes) < 60) {
      return rtf.format(diffMinutes, 'minute');
    }
    const diffHours = Math.round(diffMinutes / 60);
    if (Math.abs(diffHours) < 24) {
      return rtf.format(diffHours, 'hour');
    }
    const diffDays = Math.round(diffHours / 24);
    if (Math.abs(diffDays) < 7) {
      return rtf.format(diffDays, 'day');
    }
    return formatAppDate(date, { year: 'numeric', month: 'short', day: 'numeric' }, language);
  } catch {
    return formatAppDate(date, { year: 'numeric', month: 'short', day: 'numeric' }, language);
  }
}

/**
 * Generate localized weekday short headers respecting start day ('monday' | 'sunday').
 */
export function getLocalizedWeekdays(
  startDay: 'monday' | 'sunday' = 'monday',
  style: 'short' | 'narrow' | 'long' = 'short',
  language?: SupportedLanguage
): string[] {
  const intlLocale = getActiveIntlLocale(language);
  // Jan 4, 2026 is Sunday; Jan 5, 2026 is Monday
  const baseDate = new Date(Date.UTC(2026, 0, startDay === 'sunday' ? 4 : 5));
  const fmt = new Intl.DateTimeFormat(intlLocale, { weekday: style, timeZone: 'UTC' });
  const days: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(baseDate);
    d.setUTCDate(baseDate.getUTCDate() + i);
    days.push(fmt.format(d));
  }
  return days;
}

/** @deprecated Use react-i18next useTranslation() keys directly. Retained during migration. */
export const COMMON_MESSAGES = {
  loading: 'Loading...',
  saving: 'Saving...',
  processing: 'Processing...',
  cancel: 'Cancel',
  close: 'Close',
  save: 'Save',
  delete: 'Delete',
  edit: 'Edit',
  create: 'Create',
  confirm: 'Confirm',
  backHome: 'Back to Home',
  unexpectedError: 'An unexpected error occurred. Please try again.',
  networkError: 'Unable to reach the server. Please check your connection and try again.',
  sessionExpired: 'Your session has expired. Please sign in again.',
} as const;

/** @deprecated Use react-i18next useTranslation() keys directly. Retained during migration. */
export const AUTH_MESSAGES = {
  signInTitle: 'Welcome Back',
  signUpTitle: 'Create Your Account',
  forgotPasswordTitle: 'Forgot Password',
  resetPasswordTitle: 'Reset Password',
  emailRequired: 'Please enter your email address.',
  emailInvalid: 'Please enter a valid email address (e.g. user@domain.com).',
  passwordRequired: 'Please enter your password.',
  passwordMinLength: 'Password must be at least 8 characters.',
  passwordMismatch: 'Passwords do not match.',
  nameRequired: 'Please enter your full name.',
} as const;

/** @deprecated Use react-i18next useTranslation() keys directly. Retained during migration. */
export const INVITE_MESSAGES = {
  invalidLink: 'This invitation link is invalid or has expired.',
  invalidCode: 'Invitation code is invalid or could not be found.',
  codeRequired: 'Please enter an invitation code.',
  acceptFailed: 'Failed to accept the project invitation.',
  joinFailed: 'Failed to join the project using this code.',
  sessionExpiredForInvite: 'Your login session has expired. Please sign in again to accept this invitation.',
} as const;
