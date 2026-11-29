'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Bell,
  Mail,
  Smartphone,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Save,
  Moon,
  Clock,
  Sparkles,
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
    showToast('Perubahan dibatalkan', 'info');
  };

  const handleResetToDefaults = () => {
    const defaultState: NotificationPreferences = {
      ...DEFAULT_PREFS,
      timezone: userTimezone || savedPrefs.timezone || 'Asia/Jakarta',
    };
    setPrefs(defaultState);
    setIsResetModalOpen(false);
    showToast('Preferensi dikembalikan ke setelan default. Klik Simpan untuk menerapkan.', 'info');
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
      setErrorMsg('Format waktu mulai Jam Hening harus 24 jam (JJ:MM, misal 22:00)');
      return;
    }
    if (prefs.quiet_hours_end && !timePattern.test(prefs.quiet_hours_end)) {
      setErrorMsg('Format waktu selesai Jam Hening harus 24 jam (JJ:MM, misal 07:00)');
      return;
    }
    if (prefs.preferred_reminder_time && !timePattern.test(prefs.preferred_reminder_time)) {
      setErrorMsg('Format Waktu Pengingat Utama harus 24 jam (JJ:MM, misal 09:00)');
      return;
    }

    if (
      prefs.quiet_hours_enabled &&
      prefs.quiet_hours_start &&
      prefs.quiet_hours_end &&
      prefs.quiet_hours_start === prefs.quiet_hours_end
    ) {
      setErrorMsg('Waktu selesai jam hening tidak boleh sama dengan waktu mulai.');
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
        setStatusMsg('Preferensi notifikasi dan jam hening berhasil disimpan.');
        showToast('Preferensi notifikasi diperbarui', 'success');
        setTimeout(() => setStatusMsg(null), 5000);
      }
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Gagal memperbarui preferensi notifikasi.');
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-8 text-center text-xs text-slate-500 animate-pulse">
        Memuat preferensi notifikasi...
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
                <p className="text-xs font-bold">Ada perubahan preferensi yang belum disimpan.</p>
                <p className="text-[11px] text-amber-700/80 dark:text-amber-300/80">
                  Simpan konfigurasi Anda untuk memperbarui jadwal dan filter pengiriman notifikasi.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
              <Button size="sm" variant="outline" onClick={handleDiscardChanges} disabled={saving}>
                Batalkan
              </Button>
              <Button
                size="sm"
                loading={saving}
                onClick={() => handleSubmit()}
                leftIcon={<Save className="h-3.5 w-3.5" />}
              >
                Simpan Sekarang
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
            className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{statusMsg}</span>
          </motion.div>
        )}

        {errorMsg && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-800 dark:text-rose-300 flex items-center gap-2"
          >
            <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Main Delivery Channels */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Saluran Pengiriman Notifikasi
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Pilih media yang Anda izinkan untuk menerima pemberitahuan dari Tuntas.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsResetModalOpen(true)}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
            >
              Atur Ulang ke Default
            </Button>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
                  <Mail className="h-4 w-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Email Notifications
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Kirim ringkasan tugas penting, undangan proyek, dan laporan ke alamat email terdaftar.
                  </p>
                </div>
              </div>
              <AnimatedToggle
                checked={Boolean(prefs.email_notifications)}
                onChange={() => handleToggle('email_notifications')}
                size="sm"
              />
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                  <Smartphone className="h-4 w-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    In-App Notification Center & Alerts
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tampilkan badge merah di Navbar, banner peringatan, dan popup notifikasi aplikasi secara real-time.
                  </p>
                </div>
              </div>
              <AnimatedToggle
                checked={Boolean(prefs.in_app_notifications)}
                onChange={() => handleToggle('in_app_notifications')}
                size="sm"
              />
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                  <Calendar className="h-4 w-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Daily Digest Report
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Kompilasi ringkasan harian produktivitas, jadwal tugas, dan agenda yang dikirim setiap pagi.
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
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Kategori & Pemicu Notifikasi Modul
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Atur modul dan peristiwa spesifik yang diizinkan untuk menghasilkan notifikasi.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {[
              {
                key: 'task_reminders',
                label: 'Tenggat Waktu Tugas (Tasks)',
                desc: 'Pengingat deadline tugas & status penyelesaian',
              },
              {
                key: 'project_reminders',
                label: 'Proyek & Anggota (Projects)',
                desc: 'Undangan anggota baru, perubahan status, & milestone',
              },
              {
                key: 'habit_reminders',
                label: 'Pelacak Kebiasaan (Habits)',
                desc: 'Pengingat rutin menjaga konsistensi habit harian',
              },
              {
                key: 'goal_reminders',
                label: 'Sasaran Target (Goals / OKR)',
                desc: 'Peringatan progres target & jatuh tempo milestone',
              },
              {
                key: 'learning_reminders',
                label: 'Modul Belajar (Learning)',
                desc: 'Pengingat sesi belajar kursus yang sedang berjalan',
              },
              {
                key: 'exam_reminders',
                label: 'Ujian & Evaluasi (Exams)',
                desc: 'Pemberitahuan jadwal ujian mendatang',
              },
              {
                key: 'mention_notifications',
                label: 'Penyebutan (@Mentions)',
                desc: 'Ketika Anda disebut (@nama_anda) di catatan atau laporan',
              },
              {
                key: 'report_notifications',
                label: 'Laporan Kerja (Work Reports)',
                desc: 'Review laporan, revisi diminta, dan approval hasil kerja',
              },
              {
                key: 'note_notifications',
                label: 'Catatan Dokumen (Notes)',
                desc: 'Komentar baru pada catatan kolaboratif Anda',
              },
            ].map((item) => (
              <div
                key={item.key}
                className="flex items-start justify-between p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-800/20 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="pr-3">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {item.label}
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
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
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <Moon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Jam Hening & Pengingat Terjadwal
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Redam suara notifikasi pop-up otomatis selama waktu istirahat atau fokus Anda.
                </p>
              </div>
            </div>

            {/* Quiet Hours Master Toggle */}
            <div className="inline-flex items-center gap-2 self-start sm:self-auto bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 rounded-xl">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {prefs.quiet_hours_enabled ? 'Jam Hening Aktif' : 'Jam Hening Nonaktif'}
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
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Mulai Jam Hening
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="22:00"
                  maxLength={5}
                  disabled={!prefs.quiet_hours_enabled}
                  value={prefs.quiet_hours_start || ''}
                  onChange={(e) => handleTimeChange('quiet_hours_start', e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-100 dark:disabled:bg-slate-800/50"
                />
                <Clock className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Format 24 jam (misal 22:00)</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Selesai Jam Hening
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="07:00"
                  maxLength={5}
                  disabled={!prefs.quiet_hours_enabled}
                  value={prefs.quiet_hours_end || ''}
                  onChange={(e) => handleTimeChange('quiet_hours_end', e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-100 dark:disabled:bg-slate-800/50"
                />
                <Clock className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Format 24 jam (misal 07:00)</p>
            </div>

            <div className="opacity-100 pointer-events-auto">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Waktu Pengingat Utama
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="09:00"
                  maxLength={5}
                  value={prefs.preferred_reminder_time || ''}
                  onChange={(e) => handleTimeChange('preferred_reminder_time', e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <Clock className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Waktu rekap pagi (misal 09:00)</p>
            </div>
          </div>

          {/* Overnight Badge and Equality Warnings */}
          {prefs.quiet_hours_enabled && (
            <div className="space-y-2">
              {isOvernight && (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 px-3 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-800/60">
                  <Moon className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    <strong>Rentang Melewati Tengah Malam:</strong> Jam hening berlangsung mulai{' '}
                    {prefs.quiet_hours_start} malam hingga {prefs.quiet_hours_end} pagi keesokan harinya.
                  </span>
                </div>
              )}

              {isIdenticalQuietHours && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    Waktu mulai dan selesai sama. Jam hening akan diabaikan karena durasi 0 menit.
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-sky-500 shrink-0" />
            <span>
              Jadwal di atas dikonfigurasi mengikuti zona waktu akun Anda:{' '}
              <strong className="text-slate-700 dark:text-slate-200">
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
            className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
          >
            Atur Ulang ke Default
          </Button>

          <div className="flex items-center gap-2">
            {isDirty && (
              <Button
                type="button"
                variant="outline"
                onClick={handleDiscardChanges}
                disabled={saving}
              >
                Batalkan
              </Button>
            )}
            <Button
              type="submit"
              loading={saving}
              leftIcon={<Save className="h-4 w-4" />}
            >
              Simpan Preferensi Notifikasi
            </Button>
          </div>
        </div>
      </form>

      {/* Confirmation Modal for Reset to Defaults */}
      <Modal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        title="Atur Ulang Preferensi Notifikasi?"
        description="Tindakan ini akan mengembalikan semua saluran, kategori pengingat, dan jam hening ke konfigurasi default yang direkomendasikan."
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="secondary" onClick={() => setIsResetModalOpen(false)}>
              Batal
            </Button>
            <Button variant="primary" onClick={handleResetToDefaults}>
              Ya, Atur Ulang
            </Button>
          </div>
        }
      >
        <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2 py-2">
          <p>Konfigurasi default:</p>
          <ul className="list-disc list-inside space-y-1 text-slate-500 dark:text-slate-400">
            <li>Saluran: Email & In-App aktif, Daily Digest nonaktif</li>
            <li>Pengingat: Seluruh 9 modul aktif</li>
            <li>Jam Hening: Nonaktif (jadwal default 22:00 - 07:00)</li>
            <li>Waktu Pengingat Utama: 09:00</li>
          </ul>
        </div>
      </Modal>
    </div>
  );
}
