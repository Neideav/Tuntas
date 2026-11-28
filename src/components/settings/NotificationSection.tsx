'use client';

import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { showToast } from '@/components/ui/Toast';
import { NotificationPreferences } from './types';

interface NotificationSectionProps {
  userTimezone: string;
}

const DEFAULT_PREFS: NotificationPreferences = {
  email_notifications: true,
  in_app_notifications: true,
  daily_digest: true,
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
  quiet_hours_start: '22:00',
  quiet_hours_end: '07:00',
  preferred_reminder_time: '09:00',
};

export function NotificationSection({ userTimezone }: NotificationSectionProps) {
  const [prefs, setPrefs] = useState<NotificationPreferences>(DEFAULT_PREFS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchPreferences();
  }, []);

  const fetchPreferences = async () => {
    try {
      setLoading(true);
      const res = await api.get('/notifications/preferences');
      if (res.data?.success && res.data.data) {
        setPrefs({
          ...DEFAULT_PREFS,
          ...res.data.data,
          timezone: res.data.data.timezone || userTimezone || 'Asia/Jakarta',
        });
      }
    } catch (err) {
      console.error('Failed to load notification preferences:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = (key: keyof NotificationPreferences) => {
    setPrefs((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleTimeChange = (key: 'quiet_hours_start' | 'quiet_hours_end' | 'preferred_reminder_time', val: string) => {
    setPrefs((prev) => ({
      ...prev,
      [key]: val.trim() || null,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);

    // Validate 24h format H:i if provided
    const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    if (prefs.quiet_hours_start && !timePattern.test(prefs.quiet_hours_start)) {
      setErrorMsg('Format waktu mulai Jam Hening harus format 24 jam (JJ:MM, misal 22:00)');
      return;
    }
    if (prefs.quiet_hours_end && !timePattern.test(prefs.quiet_hours_end)) {
      setErrorMsg('Format waktu selesai Jam Hening harus format 24 jam (JJ:MM, misal 07:00)');
      return;
    }
    if (prefs.preferred_reminder_time && !timePattern.test(prefs.preferred_reminder_time)) {
      setErrorMsg('Format Waktu Pengingat Utama harus format 24 jam (JJ:MM, misal 09:00)');
      return;
    }

    try {
      setSaving(true);
      const res = await api.put('/notifications/preferences', {
        ...prefs,
        timezone: userTimezone || prefs.timezone,
      });

      if (res.data?.success) {
        setStatusMsg('Preferensi notifikasi dan jam hening berhasil disimpan.');
        showToast('Preferensi notifikasi diperbarui', 'success');
        setTimeout(() => setStatusMsg(null), 4000);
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
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Main Delivery Channels */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Saluran Pengiriman Notifikasi
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Pilih media yang Anda izinkan untuk menerima pemberitahuan dari Tuntas.
            </p>
          </div>

          {statusMsg && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-800 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-3 pt-2">
            <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 cursor-pointer">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
                  <Mail className="h-4 w-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Email Notifications
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Kirim ringkasan tugas penting, undangan proyek, dan laporan ke email Anda.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.email_notifications}
                onChange={() => handleToggle('email_notifications')}
                className="h-4 w-4 text-sky-600 rounded focus:ring-sky-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 cursor-pointer">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                  <Smartphone className="h-4 w-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    In-App Notification Center & Alerts
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tampilkan badge merah di Navbar, banner peringatan, dan popup audio.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.in_app_notifications}
                onChange={() => handleToggle('in_app_notifications')}
                className="h-4 w-4 text-sky-600 rounded focus:ring-sky-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 cursor-pointer">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                  <Calendar className="h-4 w-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Daily Digest Report
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Ringkasan harian produktivitas dan agenda yang dijadwalkan setiap pagi.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.daily_digest}
                onChange={() => handleToggle('daily_digest')}
                className="h-4 w-4 text-sky-600 rounded focus:ring-sky-500 cursor-pointer"
              />
            </label>
          </div>
        </div>

        {/* Granular Notification Categories */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Kategori & Pemicu Notifikasi
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Atur peristiwa spesifik yang memicu pembuatan notifikasi untuk akun Anda.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {[
              {
                key: 'task_reminders',
                label: 'Tenggat Waktu Tugas (Tasks)',
                desc: 'Pengingat deadline tugas hari ini & mendekati jatuh tempo',
              },
              {
                key: 'project_reminders',
                label: 'Perubahan & Undangan Proyek',
                desc: 'Undangan anggota baru, perubahan status, & milestone',
              },
              {
                key: 'habit_reminders',
                label: 'Pelacak Kebiasaan (Habits)',
                desc: 'Pengingat rutin menjaga konsistensi habit harian',
              },
              {
                key: 'goal_reminders',
                label: 'Sasaran Target (Goals)',
                desc: 'Peringatan progres target triwulan & tahunan',
              },
              {
                key: 'learning_reminders',
                label: 'Modul Belajar (Learning)',
                desc: 'Pengingat sesi belajar kursus yang belum selesai',
              },
              {
                key: 'exam_reminders',
                label: 'Ujian & Evaluasi (Exams)',
                desc: 'Pemberitahuan jadwal ujian mendatang',
              },
              {
                key: 'mention_notifications',
                label: 'Penyebutan (@Mentions)',
                desc: 'Ketika pengguna lain menyebut @nama_anda di catatan/laporan',
              },
              {
                key: 'report_notifications',
                label: 'Laporan Kerja (Work Reports)',
                desc: 'Status review, feedback koreksi, dan persetujuan laporan',
              },
              {
                key: 'note_notifications',
                label: 'Catatan & Komentar (Notes)',
                desc: 'Komentar baru pada catatan yang Anda buat atau ikuti',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-start justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-800/20 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
              >
                <div className="pr-3">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {item.label}
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {item.desc}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(prefs[item.key as keyof NotificationPreferences])}
                  onChange={() => handleToggle(item.key as keyof NotificationPreferences)}
                  className="mt-1 h-4 w-4 text-sky-600 rounded focus:ring-sky-500 cursor-pointer shrink-0"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Quiet Hours & Timing */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Moon className="h-4 w-4 text-indigo-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Jam Hening & Jadwal Pengingat
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Hindari gangguan notifikasi suara dan pop-up selama waktu istirahat Anda.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Mulai Jam Hening
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="22:00"
                  maxLength={5}
                  value={prefs.quiet_hours_start || ''}
                  onChange={(e) => handleTimeChange('quiet_hours_start', e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:border-sky-500 focus:outline-none"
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
                  value={prefs.quiet_hours_end || ''}
                  onChange={(e) => handleTimeChange('quiet_hours_end', e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:border-sky-500 focus:outline-none"
                />
                <Clock className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Format 24 jam (misal 07:00)</p>
            </div>

            <div>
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
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:border-sky-500 focus:outline-none"
                />
                <Clock className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Waktu rekap pagi (misal 09:00)</p>
            </div>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-sky-500 shrink-0" />
            <span>
              Jadwal di atas dikonfigurasi mengikuti zona waktu akun Anda:{' '}
              <strong className="text-slate-700 dark:text-slate-200">{userTimezone || 'Asia/Jakarta'}</strong>.
            </span>
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end pt-2">
          <Button type="submit" loading={saving} leftIcon={<Save className="h-4 w-4" />}>
            Simpan Preferensi Notifikasi
          </Button>
        </div>
      </form>
    </div>
  );
}
