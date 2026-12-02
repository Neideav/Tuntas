/**
 * Centralized English localization & formatting utilities for Tuntas.
 * Provides consistent locale-aware date/time formatting and shared UI copy
 * without adding external i18n dependencies.
 */

export const APP_LOCALE = 'en-US' as const;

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

export const INVITE_MESSAGES = {
  invalidLink: 'This invitation link is invalid or has expired.',
  invalidCode: 'Invitation code is invalid or could not be found.',
  codeRequired: 'Please enter an invitation code.',
  acceptFailed: 'Failed to accept the project invitation.',
  joinFailed: 'Failed to join the project using this code.',
  sessionExpiredForInvite: 'Your login session has expired. Please sign in again to accept this invitation.',
} as const;

export function formatAppDate(
  value: string | number | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }
): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(APP_LOCALE, options);
}

export function formatAppDateTime(
  value: string | number | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }
): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(APP_LOCALE, options);
}
