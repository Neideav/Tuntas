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
  Check,
  AlertTriangle,
  Info,
} from 'lucide-react';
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

export function NotificationSection({ userTimezone }: NotificationSectionProps) {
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
    showToast('Changes discarded', 'info');
  };

  const handleResetToDefaults = () => {
    const defaultState: NotificationPreferences = {
      ...DEFAULT_PREFS,
      timezone: userTimezone || savedPrefs.timezone || 'Asia/Jakarta',
    };
    setPrefs(defaultState);
    setIsResetModalOpen(false);
    showToast('Preferences reset to defaults. Click Save to apply.', 'info');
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
      setErrorMsg('Quiet Hours start time must use 24-hour format (HH:MM, e.g. 22:00).');
      return;
    }
    if (prefs.quiet_hours_end && !timePattern.test(prefs.quiet_hours_end)) {
      setErrorMsg('Quiet Hours end time must use 24-hour format (HH:MM, e.g. 07:00).');
      return;
    }
    if (prefs.preferred_reminder_time && !timePattern.test(prefs.preferred_reminder_time)) {
      setErrorMsg('Preferred Reminder Time must use 24-hour format (HH:MM, e.g. 09:00).');
      return;
    }

    if (
      prefs.quiet_hours_enabled &&
      prefs.quiet_hours_start &&
      prefs.quiet_hours_end &&
      prefs.quiet_hours_start === prefs.quiet_hours_end
    ) {
      setErrorMsg('Quiet Hours end time cannot be the same as the start time.');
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
        setStatusMsg('Notification preferences and quiet hours saved successfully.');
        showToast('Notification preferences updated', 'success');
        setTimeout(() => setStatusMsg(null), 5000);
      }
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Failed to update notification preferences.');
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-card rounded-2xl border border-border p-8 text-center text-xs text-neutral-500 animate-pulse">
        Loading notification preferences...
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
            transition={{ type: "spring", stiffness: 450, damping: 30 }}
            className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
              <div>
                <p className="text-xs font-bold">You have unsaved preference changes.</p>
                <p className="text-[11px] text-amber-700/80 dark:text-amber-300/80">
                  Save your configuration to update notification delivery schedules and filters.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
              <Button size="sm" variant="outline" onClick={handleDiscardChanges} disabled={saving}>
                Discard
              </Button>
              <Button
                size="sm"
                loading={saving}
                onClick={() => handleSubmit()}
                leftIcon={<Save className="h-3.5 w-3.5" />}
              >
                Save Now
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
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
                Notification Delivery Channels
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                Choose how you want to receive notifications from Tuntas.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsResetModalOpen(true)}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              className="text-xs text-neutral-500 hover:text-foreground"
            >
              Reset to Defaults
            </Button>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between p-3.5 rounded-xl border border-border bg-surface hover:bg-neutral-100 dark:hover:bg-neutral-800/60 transition-colors">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white">
                  <Mail className="h-4 w-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-foreground">
                    Email Notifications
                  </span>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Send important task summaries, project invitations, and reports to your registered email address.
                  </p>
                </div>
              </div>
              <AnimatedToggle
                checked={Boolean(prefs.email_notifications)}
                onChange={() => handleToggle('email_notifications')}
                size="sm"
              />
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl border border-border bg-surface hover:bg-neutral-100 dark:hover:bg-neutral-800/60 transition-colors">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white">
                  <Smartphone className="h-4 w-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-foreground">
                    In-App Notification Center & Alerts
                  </span>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Display navbar badges, alert banners, and real-time in-app notification popups.
                  </p>
                </div>
              </div>
              <AnimatedToggle
                checked={Boolean(prefs.in_app_notifications)}
                onChange={() => handleToggle('in_app_notifications')}
                size="sm"
              />
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl border border-border bg-surface hover:bg-neutral-100 dark:hover:bg-neutral-800/60 transition-colors">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white">
                  <Calendar className="h-4 w-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-foreground">
                    Daily Digest Report
                  </span>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Daily summary compilation of productivity, task schedules, and agenda delivered every morning.
                  </p>
                </div>
              </div>
              <AnimatedToggle
                checked={Boolean(prefs.daily_digest)}
                onChange={() => handleToggle('daily_digest')}
                size="sm"
              />
            </div>
          </div>
        </div>

        {/* Granular Notification Categories (All 9 Modules) */}
        <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
              Module Notification Categories & Triggers
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              Configure specific modules and events allowed to trigger notifications.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {[
              {
                key: 'task_reminders',
                label: 'Task Deadlines',
                desc: 'Task deadline reminders & completion updates',
              },
              {
                key: 'project_reminders',
                label: 'Projects & Members',
                desc: 'New member invitations, status updates, & milestones',
              },
              {
                key: 'habit_reminders',
                label: 'Habit Tracker',
                desc: 'Routine reminders to keep up your daily habit streak',
              },
              {
                key: 'goal_reminders',
                label: 'Goals & OKRs',
                desc: 'Goal progress alerts & milestone due dates',
              },
              {
                key: 'learning_reminders',
                label: 'Learning Modules',
                desc: 'Reminders for ongoing course study sessions',
              },
              {
                key: 'exam_reminders',
                label: 'Exams & Evaluations',
                desc: 'Notifications for upcoming exam schedules',
              },
              {
                key: 'mention_notifications',
                label: 'Mentions (@Mentions)',
                desc: 'When you are mentioned (@your_name) in notes or reports',
              },
              {
                key: 'report_notifications',
                label: 'Work Reports',
                desc: 'Report reviews, requested revisions, and approvals',
              },
              {
                key: 'note_notifications',
                label: 'Document Notes',
                desc: 'New comments on your collaborative notes',
              },
            ].map((item) => (
              <div
                key={item.key}
                className="flex items-start justify-between p-3.5 rounded-xl border border-border bg-surface hover:bg-neutral-100 dark:hover:bg-neutral-800/60 transition-colors"
              >
                <div className="pr-3">
                  <span className="text-xs font-bold text-foreground">
                    {item.label}
                  </span>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                    {item.desc}
                  </p>
                </div>
                <AnimatedToggle
                  checked={Boolean(prefs[item.key as keyof NotificationPreferences])}
                  onChange={() => handleToggle(item.key as keyof NotificationPreferences)}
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
                  Quiet Hours & Scheduled Reminders
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Silence automatic pop-up notifications during your rest or focus hours.
                </p>
              </div>
            </div>

            {/* Quiet Hours Master Toggle */}
            <div className="inline-flex items-center gap-2 self-start sm:self-auto bg-neutral-100 dark:bg-neutral-800 px-3 py-1.5 rounded-xl border border-border">
              <span className="text-xs font-semibold text-foreground">
                {prefs.quiet_hours_enabled ? 'Quiet Hours Enabled' : 'Quiet Hours Disabled'}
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
                Quiet Hours Start
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="22:00"
                  maxLength={5}
                  disabled={!prefs.quiet_hours_enabled}
                  value={prefs.quiet_hours_start || ''}
                  onChange={(e) => handleTimeChange('quiet_hours_start', e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-border bg-surface text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none disabled:bg-neutral-100 dark:disabled:bg-neutral-800/50"
                />
                <Clock className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" />
              </div>
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">24-hour format (e.g. 22:00)</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground uppercase tracking-wider mb-1.5">
                Quiet Hours End
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="07:00"
                  maxLength={5}
                  disabled={!prefs.quiet_hours_enabled}
                  value={prefs.quiet_hours_end || ''}
                  onChange={(e) => handleTimeChange('quiet_hours_end', e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-border bg-surface text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none disabled:bg-neutral-100 dark:disabled:bg-neutral-800/50"
                />
                <Clock className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" />
              </div>
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">24-hour format (e.g. 07:00)</p>
            </div>

            <div className="opacity-100 pointer-events-auto">
              <label className="block text-xs font-semibold text-foreground uppercase tracking-wider mb-1.5">
                Preferred Reminder Time
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="09:00"
                  maxLength={5}
                  value={prefs.preferred_reminder_time || ''}
                  onChange={(e) => handleTimeChange('preferred_reminder_time', e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-border bg-surface text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none"
                />
                <Clock className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" />
              </div>
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">Morning digest time (e.g. 09:00)</p>
            </div>
          </div>

          {/* Overnight Badge and Equality Warnings */}
          {prefs.quiet_hours_enabled && (
            <div className="space-y-2">
              {isOvernight && (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground bg-neutral-100 dark:bg-neutral-800 px-3 py-1.5 rounded-xl border border-border">
                  <Moon className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    <strong>Overnight Range:</strong> Quiet hours run from{' '}
                    {prefs.quiet_hours_start} until {prefs.quiet_hours_end} the next morning.
                  </span>
                </div>
              )}

              {isIdenticalQuietHours && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    Start and end times are identical. Quiet hours will be ignored due to a 0-minute duration.
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="p-3 bg-neutral-100 dark:bg-neutral-800/50 border border-border rounded-xl text-xs text-neutral-600 dark:text-neutral-400 flex items-center gap-2">
            <Info className="h-4 w-4 text-neutral-500 shrink-0" />
            <span>
              Schedules above are configured according to your account timezone:{' '}
              <strong className="text-foreground">
                {userTimezone || prefs.timezone || 'Asia/Jakarta'}
              </strong>
              .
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
            Reset to Defaults
          </Button>

          <div className="flex items-center gap-2">
            {isDirty && (
              <Button
                type="button"
                variant="outline"
                onClick={handleDiscardChanges}
                disabled={saving}
              >
                Discard
              </Button>
            )}
            <Button
              type="submit"
              loading={saving}
              leftIcon={<Save className="h-4 w-4" />}
            >
              Save Notification Preferences
            </Button>
          </div>
        </div>
      </form>

      {/* Confirmation Modal for Reset to Defaults */}
      <Modal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        title="Reset Notification Preferences?"
        description="This will restore all delivery channels, reminder categories, and quiet hours to the recommended default settings."
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="secondary" onClick={() => setIsResetModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleResetToDefaults}>
              Yes, Reset
            </Button>
          </div>
        }
      >
        <div className="text-xs text-neutral-600 dark:text-neutral-300 space-y-2 py-2">
          <p>Default configuration:</p>
          <ul className="list-disc list-inside space-y-1 text-neutral-500 dark:text-neutral-400">
            <li>Channels: Email & In-App enabled, Daily Digest disabled</li>
            <li>Reminders: All 9 modules enabled</li>
            <li>Quiet Hours: Disabled (default schedule 22:00 – 07:00)</li>
            <li>Preferred Reminder Time: 09:00</li>
          </ul>
        </div>
      </Modal>
    </div>
  );
}
