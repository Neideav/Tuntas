'use client';

import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import {
  User,
  Mail,
  Globe,
  Clock,
  CheckCircle2,
  AlertCircle,
  Save,
  Calendar,
  Camera,
  Trash2,
  Loader2,
  Upload,
} from 'lucide-react';
import api, { extractApiErrorMessage, getApiValidationErrors, invalidateApiCache } from '@/lib/api';
import { formatAppDate } from '@/lib/locale';
import { useI18n } from '@/components/i18n/I18nProvider';
import { isSupportedLanguage, type SupportedLanguage } from '@/lib/i18n/languages';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { showToast } from '@/components/ui/Toast';
import { UserProfileData, WorkspacePreferences } from './types';

interface ProfileSectionProps {
  user: UserProfileData;
  preferences: WorkspacePreferences;
  onUserUpdated: (updatedUser: UserProfileData, updatedPrefs?: WorkspacePreferences) => void;
}

const COMMON_TIMEZONES = [
  { value: 'Asia/Jakarta', labelKey: 'settings.profile.timezones.asiaJakarta' },
  { value: 'Asia/Makassar', labelKey: 'settings.profile.timezones.asiaMakassar' },
  { value: 'Asia/Jayapura', labelKey: 'settings.profile.timezones.asiaJayapura' },
  { value: 'Asia/Singapore', labelKey: 'settings.profile.timezones.asiaSingapore' },
  { value: 'Asia/Tokyo', labelKey: 'settings.profile.timezones.asiaTokyo' },
  { value: 'UTC', labelKey: 'settings.profile.timezones.utc' },
  { value: 'Europe/London', labelKey: 'settings.profile.timezones.europeLondon' },
  { value: 'America/New_York', labelKey: 'settings.profile.timezones.americaNewYork' },
  { value: 'America/Los_Angeles', labelKey: 'settings.profile.timezones.americaLosAngeles' },
];

export function ProfileSection({ user, preferences, onUserUpdated }: ProfileSectionProps) {
  const { t } = useTranslation();
  const { language: activeLang, mode: langMode, supportedLanguages, setManualLanguage, enableAutoDetection } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(user.name || '');
  const [email, setEmail] = useState(user.email || '');
  const [avatar, setAvatar] = useState<string | null>(user.avatar || null);
  const [timezone, setTimezone] = useState(user.timezone || 'Asia/Jakarta');
  const [languageChoice, setLanguageChoice] = useState<'auto' | SupportedLanguage>(() => {
    if (preferences?.language_mode === 'manual' && isSupportedLanguage(preferences?.language)) {
      return preferences.language;
    }
    if (preferences?.language_mode === 'auto') {
      return 'auto';
    }
    return langMode === 'manual' ? activeLang : 'auto';
  });

  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [deletingAvatar, setDeletingAvatar] = useState(false);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  // Derive user initials
  const initials = (name || user.name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s.charAt(0).toUpperCase())
    .join('') || 'U';

  const formattedDate = user.created_at
    ? formatAppDate(user.created_at, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : t('settings.profile.memberSinceFallback');

  // Handle avatar file selection & upload
  const handleAvatarFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input so same file can be selected again if needed
    e.target.value = '';

    // Validate MIME type & file extension client-side
    const validMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!validMimes.includes(file.type.toLowerCase())) {
      showToast(t('settings.profile.invalidFileFormat'), 'error');
      return;
    }

    // Validate size (max 2MB = 2 * 1024 * 1024 bytes)
    if (file.size > 2 * 1024 * 1024) {
      showToast(t('settings.profile.fileTooLarge'), 'error');
      return;
    }

    try {
      setUploadingAvatar(true);
      setErrorMsg(null);

      const formData = new FormData();
      formData.append('avatar', file);

      const res = await api.post('/auth/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data?.success && res.data.data?.avatar) {
        const newAvatarUrl = res.data.data.avatar;
        setAvatar(newAvatarUrl);

        // Invalidate API caches so future queries get authoritative fresh data
        invalidateApiCache('/auth/me');

        const updatedUser: UserProfileData = {
          ...user,
          avatar: newAvatarUrl,
        };

        // Notify app components (Navbar, Sidebar)
        if (typeof window !== 'undefined') {
          const stored = localStorage.getItem('tuntas_user');
          if (stored) {
            try {
              const u = JSON.parse(stored);
              localStorage.setItem('tuntas_user', JSON.stringify({ ...u, avatar: newAvatarUrl }));
            } catch {
              // ignore
            }
          }
          window.dispatchEvent(
            new CustomEvent('tuntas:profile-updated', {
              detail: { name, email, avatar: newAvatarUrl },
            })
          );
        }

        onUserUpdated(updatedUser, preferences);
        showToast(t('settings.profile.avatarUploadSuccess'), 'success');
      }
    } catch (err: any) {
      const msg = extractApiErrorMessage(err, t('settings.profile.avatarUploadError'));
      showToast(msg, 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  // Handle avatar removal
  const handleDeleteAvatar = async () => {
    try {
      setDeletingAvatar(true);
      setErrorMsg(null);

      const res = await api.delete('/auth/avatar');
      if (res.data?.success) {
        setAvatar(null);

        invalidateApiCache('/auth/me');

        const updatedUser: UserProfileData = {
          ...user,
          avatar: null,
        };

        if (typeof window !== 'undefined') {
          const stored = localStorage.getItem('tuntas_user');
          if (stored) {
            try {
              const u = JSON.parse(stored);
              localStorage.setItem('tuntas_user', JSON.stringify({ ...u, avatar: null }));
            } catch {
              // ignore
            }
          }
          window.dispatchEvent(
            new CustomEvent('tuntas:profile-updated', {
              detail: { name, email, avatar: null },
            })
          );
        }

        onUserUpdated(updatedUser, preferences);
        showToast(t('settings.profile.avatarRemoveSuccess'), 'info');
      }
    } catch (err: any) {
      showToast(extractApiErrorMessage(err, t('settings.profile.avatarRemoveError')), 'error');
    } finally {
      setDeletingAvatar(false);
    }
  };

  // Handle profile form update
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    setFieldErrors({});

    try {
      setSaving(true);
      const nextLanguageMode = languageChoice === 'auto' ? 'auto' : 'manual';
      const nextLanguageValue = languageChoice === 'auto' ? null : languageChoice;

      const res = await api.put('/auth/profile', {
        name,
        email,
        timezone,
        preferences: {
          ...preferences,
          language: nextLanguageValue,
          language_mode: nextLanguageMode,
        },
      });

      if (res.data?.success) {
        const freshUser = res.data.data;
        const updatedUser: UserProfileData = {
          id: freshUser.id,
          name: freshUser.name,
          email: freshUser.email,
          role: freshUser.role,
          avatar: freshUser.avatar,
          timezone: freshUser.timezone || timezone,
          created_at: freshUser.created_at,
        };

        const updatedPrefs: WorkspacePreferences = {
          ...preferences,
          language: nextLanguageValue,
          language_mode: nextLanguageMode,
        };

        if (languageChoice === 'auto') {
          await enableAutoDetection({ syncServer: false });
        } else {
          await setManualLanguage(languageChoice, { syncServer: false });
        }

        // Invalidate API caches
        invalidateApiCache('/auth/me');
        invalidateApiCache('/settings');

        // Update local session representations
        if (typeof window !== 'undefined') {
          const stored = localStorage.getItem('tuntas_user');
          if (stored) {
            try {
              const u = JSON.parse(stored);
              localStorage.setItem('tuntas_user', JSON.stringify({ ...u, ...updatedUser }));
            } catch {
              // ignore
            }
          }
          window.dispatchEvent(
            new CustomEvent('tuntas:profile-updated', {
              detail: { name: updatedUser.name, email: updatedUser.email, avatar: updatedUser.avatar },
            })
          );
        }

        onUserUpdated(updatedUser, updatedPrefs);
        setStatusMsg(t('settings.profile.saveSuccessMessage'));
        showToast(t('settings.profile.saveSuccessToast'), 'success');
        setTimeout(() => setStatusMsg(null), 4000);
      }
    } catch (err: any) {
      const errors = getApiValidationErrors(err);
      if (errors) {
        setFieldErrors(errors);
      }
      const msg = extractApiErrorMessage(err, t('settings.profile.saveError'));
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Account Overview & Avatar Management */}
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
          <div className="flex items-center gap-4">
            {/* Interactive Avatar with upload overlay */}
            <div className="relative group shrink-0">
              <motion.div
                whileHover={{ scale: 1.03 }}
                transition={{ type: 'spring', stiffness: 350, damping: 25 }}
                className="relative h-20 w-20 rounded-2xl overflow-hidden ring-2 ring-neutral-200 dark:ring-neutral-800 shadow-xs bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020]"
              >
                {avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatar}
                    alt={name}
                    className="h-full w-full object-cover"
                    onError={() => setAvatar(null)}
                  />
                ) : (
                  <div className="h-full w-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold text-2xl flex items-center justify-center select-none">
                    {initials}
                  </div>
                )}

                {/* Uploading Overlay */}
                {uploadingAvatar && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                )}

                {/* Hover Trigger for file picker */}
                {!uploadingAvatar && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title={t('settings.profile.changePhotoTitle')}
                    aria-label={t('settings.profile.changePhotoTitle')}
                    className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white transition-opacity cursor-pointer"
                  >
                    <Camera className="h-5 w-5" />
                    <span className="text-[10px] font-semibold mt-0.5">{t('settings.profile.changePhotoLabel')}</span>
                  </button>
                )}
              </motion.div>

              {/* Hidden File Input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/jpg"
                className="hidden"
                onChange={handleAvatarFileSelected}
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-bold text-foreground tracking-tight">
                  {name || t('settings.profile.defaultUserName')}
                </h3>
                <Badge variant={user.role === 'admin' ? 'in_progress' : 'default'} size="sm">
                  {user.role
                    ? t(`settings.profile.roles.${user.role.toLowerCase()}`, {
                        defaultValue: user.role.toUpperCase(),
                      })
                    : t('settings.profile.roles.member')}
                </Badge>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
                {email}
              </p>
              <p className="text-[11px] text-neutral-400 dark:text-neutral-500 flex items-center gap-1.5">
                <Calendar className="h-3 w-3" />
                {t('settings.profile.joinedLabel', { date: formattedDate })}
              </p>

              {/* Avatar Action Buttons */}
              <div className="pt-2 flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  loading={uploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                  leftIcon={<Upload className="h-3 w-3" />}
                  className="text-xs h-7 px-2.5"
                >
                  {t('settings.profile.uploadPhoto')}
                </Button>

                {avatar && (
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={deletingAvatar}
                    onClick={handleDeleteAvatar}
                    leftIcon={<Trash2 className="h-3 w-3 text-rose-500" />}
                    className="text-xs h-7 px-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    {t('settings.profile.removePhoto')}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Feedback messages */}
        <AnimatePresence>
          {statusMsg && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="mt-4 p-4 rounded-xl bg-card border border-border text-xs font-semibold text-foreground flex items-center gap-2.5 shadow-2xs"
            >
              <CheckCircle2 className="h-4 w-4 text-foreground shrink-0" />
              <span>{statusMsg}</span>
            </motion.div>
          )}

          {errorMsg && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="mt-4 p-4 rounded-xl bg-card border border-rose-300 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2.5 shadow-2xs"
            >
              <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Profile Edit Form */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Input
                label={t('settings.profile.fullNameLabel')}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('settings.profile.fullNamePlaceholder')}
                leftIcon={<User className="h-4 w-4" />}
                required
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.name[0]}</p>
              )}
            </div>

            <div>
              <Input
                label={t('settings.profile.emailLabel')}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('settings.profile.emailPlaceholder')}
                leftIcon={<Mail className="h-4 w-4" />}
                required
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.email[0]}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('settings.profile.timezoneLabel')}
              </label>
              <div className="relative">
                <div className="absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-neutral-400 dark:text-neutral-500">
                  <Clock className="h-4 w-4" />
                </div>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full h-10 ps-10 pe-3 rounded-xl border border-border bg-card text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none focus:ring-2 focus:ring-1 focus:ring-neutral-400 cursor-pointer"
                >
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {t(tz.labelKey)}
                    </option>
                  ))}
                </select>
              </div>
              {fieldErrors.timezone && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.timezone[0]}</p>
              )}
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                {t('settings.profile.timezoneHelper')}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('settings.profile.displayLanguageLabel')}
              </label>
              <div className="relative">
                <div className="absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-neutral-400 dark:text-neutral-500">
                  <Globe className="h-4 w-4" />
                </div>
                <select
                  value={languageChoice}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'auto') {
                      setLanguageChoice('auto');
                    } else if (isSupportedLanguage(val)) {
                      setLanguageChoice(val);
                    }
                  }}
                  className="w-full h-10 ps-10 pe-3 rounded-xl border border-border bg-card text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none focus:ring-2 focus:ring-1 focus:ring-neutral-400 cursor-pointer"
                >
                  <option value="auto">{t('settings.profile.autoLanguageOption')}</option>
                  {supportedLanguages.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.nativeName} ({lang.code})
                    </option>
                  ))}
                </select>
              </div>
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                {t('settings.profile.displayLanguageHelper')}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-border flex justify-end">
            <Button
              type="submit"
              loading={saving}
              leftIcon={<Save className="h-4 w-4" />}
            >
              {t('settings.profile.saveChanges')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
