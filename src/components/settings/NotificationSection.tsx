'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Mail,
  Smartphone,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Save,
  Moon,
  Clock,
  RotateCcw,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api, { extractApiErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { showToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';
import { AnimatedToggle } from '@/components/animations';
import { motion, AnimatePresence } from 'motion/react';
import { NotificationPreferences } from './types';

interface NotificationSectionProps {
  userTimezone: string;
}

const DEFAULT_PREFS: NotificationPreferences = {
  email_notifications: true,
  in_app_notifications: true,
  daily_digest: false,
  timezone: 'Asia/Jakarta',
  task_reminders: true,
  project_reminders: true,
  habit_reminders: true,
  goal_reminders: true,
  learning_reminders: true,
  exam_reminders: true,
  mention_notifications: true,
  report_notifications: true,
  note_notifications: true,
  quiet_hours_enabled: false,
  quiet_hours_start: '22:00',
  quiet_hours_end: '07:00',
  preferred_reminder_time: '09:00',
};

interface DeliveryChannelDef {
  key: 'email_notifications' | 'in_app_notifications' | 'daily_digest';
  labelKey: string;
  descriptionKey: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DELIVERY_CHANNELS: DeliveryChannelDef[] = [
  {
    key: 'email_notifications',
    labelKey: 'settings.notifications.channels.email.label',
    descriptionKey: 'settings.notifications.channels.email.description',
    icon: Mail,
  },
  {
    key: 'in_app_notifications',
    labelKey: 'settings.notifications.channels.inApp.label',
    descriptionKey: 'settings.notifications.channels.inApp.description',
    icon: Smartphone,
  },
  {
    key: 'daily_digest',
    labelKey: 'settings.notifications.channels.dailyDigest.label',
    descriptionKey: 'settings.notifications.channels.dailyDigest.description',
    icon: Calendar,
  },
];

interface ReminderModuleDef {
  key: keyof NotificationPreferences;
  labelKey: string;
  descriptionKey: string;
}

const REMINDER_MODULES: ReminderModuleDef[] = [
  {
    key: 'task_reminders',
    labelKey: 'settings.notifications.modules.taskReminders.label',
    descriptionKey: 'settings.notifications.modules.taskReminders.description',
  },
  {
    key: 'project_reminders',
    labelKey: 'settings.notifications.modules.projectReminders.label',
    descriptionKey: 'settings.notifications.modules.projectReminders.description',
  },
  {
    key: 'habit_reminders',
    labelKey: 'settings.notifications.modules.habitReminders.label',
    descriptionKey: 'settings.notifications.modules.habitReminders.description',
  },
  {
    key: 'goal_reminders',
    labelKey: 'settings.notifications.modules.goalReminders.label',
    descriptionKey: 'settings.notifications.modules.goalReminders.description',
  },
  {
    key: 'learning_reminders',
    labelKey: 'settings.notifications.modules.learningReminders.label',
    descriptionKey: 'settings.notifications.modules.learningReminders.description',
  },
  {
    key: 'exam_reminders',
    labelKey: 'settings.notifications.modules.examReminders.label',
    descriptionKey: 'settings.notifications.modules.examReminders.description',
  },
  {
    key: 'mention_notifications',
    labelKey: 'settings.notifications.modules.mentionNotifications.label',
    descriptionKey: 'settings.notifications.modules.mentionNotifications.description',
  },
  {
    key: 'report_notifications',
    labelKey: 'settings.notifications.modules.reportNotifications.label',
    descriptionKey: 'settings.notifications.modules.reportNotifications.description',
  },
  {
    key: 'note_notifications',
    labelKey: 'settings.notifications.modules.noteNotifications.label',
    descriptionKey: 'settings.notifications.modules.noteNotifications.description',
  },
];

export function NotificationSection({ userTimezone }: NotificationSectionProps) {
  const { t } = useTranslation();
  const [prefs, setPrefs] = useState<NotificationPreferences>(DEFAULT_PREFS);
  const [savedPrefs, setSavedPrefs] = useState<NotificationPreferences>(DEFAULT_PREFS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  useEffect(() => {
    fetchPreferences();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchPreferences = async () => {
    try {
      setLoading(true);
      const res = await api.get('/notifications/preferences');
      if (res.data?.success && res.data.data) {
        const loaded: NotificationPreferences = {
          ...DEFAULT_PREFS,
          ...res.data.data,
          timezone: res.data.data.timezone || userTimezone || 'Asia/Jakarta',
          quiet_hours_enabled:
            res.data.data.quiet_hours_enabled ??
            Boolean(res.data.data.quiet_hours_start && res.data.data.quiet_hours_end),
        };
        setPrefs(loaded);
        setSavedPrefs(loaded);
      }
    } catch (err) {
      console.error('Failed to load notification preferences:', err);
    } finally {
      setLoading(false);
    }
  };

  // Determine if there are unsaved pending changes
  const isDirty = useMemo(() => {
    const keys: (keyof NotificationPreferences)[] = [
      'email_notifications',
      'in_app_notifications',
      'daily_digest',
      'task_reminders',
      'project_reminders',
      'habit_reminders',
      'goal_reminders',
      'learning_reminders',
      'exam_reminders',
      'mention_notifications',
      'report_notifications',
      'note_notifications',
      'quiet_hours_enabled',
      'quiet_hours_start',
      'quiet_hours_end',
      'preferred_reminder_time',
    ];

    return keys.some((k) => (prefs[k] ?? null) !== (savedPrefs[k] ?? null));
  }, [prefs, savedPrefs]);

  const handleToggle = (key: keyof NotificationPreferences) => {
    setPrefs((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleTimeChange = (
    key: 'quiet_hours_start' | 'quiet_hours_end' | 'preferred_reminder_time',
    val: string
  ) => {
    setPrefs((prev) => ({
      ...prev,
      [key]: val.trim() || null,
    }));
  };

  const handleDiscardChanges = () => {
    setPrefs(savedPrefs);
    setErrorMsg(null);
    setStatusMsg(null);
    showToast(t('settings.notifications.discardToast'), 'info');
  };

  const handleResetToDefaults = () => {
    const defaultState: NotificationPreferences = {
      ...DEFAULT_PREFS,
      timezone: userTimezone || savedPrefs.timezone || 'Asia/Jakarta',
    };
    setPrefs(defaultState);
    setIsResetModalOpen(false);
    showToast(t('settings.notifications.resetToast'), 'info');
  };

  // Check overnight quiet hours condition
  const isOvernight = useMemo(() => {
    if (!prefs.quiet_hours_start || !prefs.quiet_hours_end) return false;
    return prefs.quiet_hours_start > prefs.quiet_hours_end;
  }, [prefs.quiet_hours_start, prefs.quiet_hours_end]);

  // Check identical start & end times
  const isIdenticalQuietHours = useMemo(() => {
    if (!prefs.quiet_hours_start || !prefs.quiet_hours_end) return false;
    return prefs.quiet_hours_start === prefs.quiet_hours_end;
  }, [prefs.quiet_hours_start, prefs.quiet_hours_end]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);

    // Validate 24h format H:i if provided
    const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    if (prefs.quiet_hours_start && !timePattern.test(prefs.quiet_hours_start)) {
      setErrorMsg(t('settings.notifications.validation.quietStartFormat'));
      return;
    }
    if (prefs.quiet_hours_end && !timePattern.test(prefs.quiet_hours_end)) {
      setErrorMsg(t('settings.notifications.validation.quietEndFormat'));
      return;
    }
    if (prefs.preferred_reminder_time && !timePattern.test(prefs.preferred_reminder_time)) {
      setErrorMsg(t('settings.notifications.validation.preferredTimeFormat'));
      return;
    }

    if (
      prefs.quiet_hours_enabled &&
      prefs.quiet_hours_start &&
      prefs.quiet_hours_end &&
      prefs.quiet_hours_start === prefs.quiet_hours_end
    ) {
      setErrorMsg(t('settings.notifications.validation.quietHoursIdentical'));
      return;
    }

    try {
      setSaving(true);
      const payload = {
        ...prefs,
        timezone: userTimezone || prefs.timezone || 'Asia/Jakarta',
      };

      const res = await api.put('/notifications/preferences', payload);

      if (res.data?.success) {
        const updated: NotificationPreferences = {
          ...DEFAULT_PREFS,
          ...res.data.data,
          timezone: res.data.data.timezone || userTimezone || 'Asia/Jakarta',
          quiet_hours_enabled:
            res.data.data.quiet_hours_enabled ??
            Boolean(res.data.data.quiet_hours_start && res.data.data.quiet_hours_end),
        };
        setPrefs(updated);
        setSavedPrefs(updated);
        setStatusMsg(t('settings.notifications.saveSuccessMessage'));
        showToast(t('settings.notifications.saveSuccessToast'), 'success');
        setTimeout(() => setStatusMsg(null), 5000);
      }
    } catch (err) {
      const msg = extractApiErrorMessage(err, t('settings.notifications.saveError'));
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-card rounded-2xl border border-border p-8 text-center text-xs text-neutral-500 animate-pulse">
        {t('settings.notifications.loading')}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sticky Unsaved Changes Notification Bar */}
      <AnimatePresence>
        {isDirty && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 450, damping: 30 }}
            className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
              <div>
                <p className="text-xs font-bold">{t('settings.notifications.unsavedTitle')}</p>
                <p className="text-[11px] text-amber-700/80 dark:text-amber-300/80">
                  {t('settings.notifications.unsavedSubtitle')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
              <Button size="sm" variant="outline" onClick={handleDiscardChanges} disabled={saving}>
                {t('settings.notifications.discardButton')}
              </Button>
              <Button
                size="sm"
                loading={saving}
                onClick={() => handleSubmit()}
                leftIcon={<Save className="h-3.5 w-3.5" />}
              >
                {t('settings.notifications.saveNowButton')}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Status Alerts */}
      <AnimatePresence>
        {statusMsg && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="p-4 rounded-xl bg-card border border-border text-xs font-semibold text-foreground flex items-center gap-2.5 shadow-2xs"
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
            className="p-4 rounded-xl bg-card border border-rose-300 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2.5 shadow-2xs"
          >
            <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Main Delivery Channels */}
        <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
                {t('settings.notifications.channelsTitle')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                {t('settings.notifications.channelsSubtitle')}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsResetModalOpen(true)}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              className="text-xs text-neutral-500 hover:text-foreground shrink-0"
            >
              {t('settings.notifications.resetButton')}
            </Button>
          </div>

          <div className="space-y-3 pt-2">
            {DELIVERY_CHANNELS.map((channel) => {
              const Icon = channel.icon;
              return (
                <div
                  key={channel.key}
                  className="flex items-center justify-between p-3.5 rounded-xl border border-border bg-surface hover:bg-neutral-100 dark:hover:bg-neutral-800/60 transition-colors"
                >
                  <div className="flex items-center gap-3 pe-3">
                    <div className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white shrink-0">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-foreground">
                        {t(channel.labelKey)}
                      </span>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        {t(channel.descriptionKey)}
                      </p>
                    </div>
                  </div>
                  <AnimatedToggle
                    checked={Boolean(prefs[channel.key])}
                    onChange={() => handleToggle(channel.key)}
                    size="sm"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Granular Notification Categories (All 9 Modules) */}
        <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
              {t('settings.notifications.modulesTitle')}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              {t('settings.notifications.modulesSubtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {REMINDER_MODULES.map((item) => (
              <div
                key={item.key}
                className="flex items-start justify-between p-3.5 rounded-xl border border-border bg-surface hover:bg-neutral-100 dark:hover:bg-neutral-800/60 transition-colors"
              >
                <div className="pe-3">
                  <span className="text-xs font-bold text-foreground">
                    {t(item.labelKey)}
                  </span>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                    {t(item.descriptionKey)}
                  </p>
                </div>
                <AnimatedToggle
                  checked={Boolean(prefs[item.key])}
                  onChange={() => handleToggle(item.key)}
                  size="sm"
                  className="mt-0.5 shrink-0"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Quiet Hours & Timing */}
        <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white">
                <Moon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
                  {t('settings.notifications.quietHoursTitle')}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  {t('settings.notifications.quietHoursSubtitle')}
                </p>
              </div>
            </div>

            {/* Quiet Hours Master Toggle */}
            <div className="inline-flex items-center gap-2 self-start sm:self-auto bg-neutral-100 dark:bg-neutral-800 px-3 py-1.5 rounded-xl border border-border">
              <span className="text-xs font-semibold text-foreground">
                {prefs.quiet_hours_enabled
                  ? t('settings.notifications.quietHoursEnabled')
                  : t('settings.notifications.quietHoursDisabled')}
              </span>
              <AnimatedToggle
                checked={Boolean(prefs.quiet_hours_enabled)}
                onChange={() => handleToggle('quiet_hours_enabled')}
                size="sm"
              />
            </div>
          </div>

          {/* Time Inputs */}
          <div
            className={`grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1 transition-opacity ${
              prefs.quiet_hours_enabled ? 'opacity-100' : 'opacity-60 pointer-events-none'
            }`}
          >
            <div>
              <label className="block text-xs font-semibold text-foreground uppercase tracking-wider mb-1.5">
                {t('settings.notifications.quietStartLabel')}
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="22:00"
                  maxLength={5}
                  disabled={!prefs.quiet_hours_enabled}
                  value={prefs.quiet_hours_start || ''}
                  onChange={(e) => handleTimeChange('quiet_hours_start', e.target.value)}
                  className="w-full h-10 ps-3 pe-10 rounded-xl border border-border bg-surface text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none disabled:bg-neutral-100 dark:disabled:bg-neutral-800/50"
                />
                <Clock className="absolute end-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" />
              </div>
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                {t('settings.notifications.quietStartHelper')}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground uppercase tracking-wider mb-1.5">
                {t('settings.notifications.quietEndLabel')}
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="07:00"
                  maxLength={5}
                  disabled={!prefs.quiet_hours_enabled}
                  value={prefs.quiet_hours_end || ''}
                  onChange={(e) => handleTimeChange('quiet_hours_end', e.target.value)}
                  className="w-full h-10 ps-3 pe-10 rounded-xl border border-border bg-surface text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none disabled:bg-neutral-100 dark:disabled:bg-neutral-800/50"
                />
                <Clock className="absolute end-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" />
              </div>
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                {t('settings.notifications.quietEndHelper')}
              </p>
            </div>

            <div className="opacity-100 pointer-events-auto">
              <label className="block text-xs font-semibold text-foreground uppercase tracking-wider mb-1.5">
                {t('settings.notifications.preferredTimeLabel')}
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="09:00"
                  maxLength={5}
                  value={prefs.preferred_reminder_time || ''}
                  onChange={(e) => handleTimeChange('preferred_reminder_time', e.target.value)}
                  className="w-full h-10 ps-3 pe-10 rounded-xl border border-border bg-surface text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none"
                />
                <Clock className="absolute end-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" />
              </div>
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                {t('settings.notifications.preferredTimeHelper')}
              </p>
            </div>
          </div>

          {/* Overnight Badge and Equality Warnings */}
          {prefs.quiet_hours_enabled && (
            <div className="space-y-2">
              {isOvernight && (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground bg-neutral-100 dark:bg-neutral-800 px-3 py-1.5 rounded-xl border border-border">
                  <Moon className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    <strong>{t('settings.notifications.overnightBadgeLabel')}</strong>{' '}
                    {t('settings.notifications.overnightDescription', {
                      start: prefs.quiet_hours_start,
                      end: prefs.quiet_hours_end,
                    })}
                  </span>
                </div>
              )}

              {isIdenticalQuietHours && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>{t('settings.notifications.identicalQuietHoursWarning')}</span>
                </div>
              )}
            </div>
          )}

          <div className="p-3 bg-neutral-100 dark:bg-neutral-800/50 border border-border rounded-xl text-xs text-neutral-600 dark:text-neutral-400 flex items-center gap-2">
            <Info className="h-4 w-4 text-neutral-500 shrink-0" />
            <span>
              {t('settings.notifications.timezoneNotice', {
                timezone: userTimezone || prefs.timezone || 'Asia/Jakarta',
              })}
            </span>
          </div>
        </div>

        {/* Submit & Reset Bar */}
        <div className="flex items-center justify-between pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setIsResetModalOpen(true)}
            leftIcon={<RotateCcw className="h-4 w-4" />}
            className="text-xs text-neutral-500 dark:text-neutral-400 hover:text-foreground"
          >
            {t('settings.notifications.resetButton')}
          </Button>

          <div className="flex items-center gap-2">
            {isDirty && (
              <Button
                type="button"
                variant="outline"
                onClick={handleDiscardChanges}
                disabled={saving}
              >
                {t('settings.notifications.discardButton')}
              </Button>
            )}
            <Button
              type="submit"
              loading={saving}
              leftIcon={<Save className="h-4 w-4" />}
            >
              {t('settings.notifications.saveButton')}
            </Button>
          </div>
        </div>
      </form>

      {/* Confirmation Modal for Reset to Defaults */}
      <Modal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        title={t('settings.notifications.resetModal.title')}
        description={t('settings.notifications.resetModal.description')}
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="secondary" onClick={() => setIsResetModalOpen(false)}>
              {t('settings.notifications.resetModal.cancel')}
            </Button>
            <Button variant="primary" onClick={handleResetToDefaults}>
              {t('settings.notifications.resetModal.confirm')}
            </Button>
          </div>
        }
      >
        <div className="text-xs text-neutral-600 dark:text-neutral-300 space-y-2 py-2">
          <p>{t('settings.notifications.resetModal.defaultConfigHeading')}</p>
          <ul className="list-disc list-inside space-y-1 text-neutral-500 dark:text-neutral-400">
            <li>{t('settings.notifications.resetModal.itemChannels')}</li>
            <li>{t('settings.notifications.resetModal.itemReminders')}</li>
            <li>{t('settings.notifications.resetModal.itemQuietHours')}</li>
            <li>{t('settings.notifications.resetModal.itemPreferredTime')}</li>
          </ul>
        </div>
      </Modal>
    </div>
  );
}
