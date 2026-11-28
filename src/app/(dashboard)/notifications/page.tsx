'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  CheckCheck,
  Trash2,
  Clock,
  AlertCircle,
  Info,
  CheckCircle2,
  GraduationCap,
  Sparkles,
  ExternalLink,
  RefreshCw,
  Archive,
  RotateCcw,
  Settings,
  Target,
  Moon,
} from 'lucide-react';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [scanning, setScanning] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Quiet Hours state
  const [quietHoursActive, setQuietHoursActive] = useState(false);
  const [quietHoursEnd, setQuietHoursEnd] = useState<string | null>(null);

  const fetchNotifications = async (cat?: string) => {
    setLoading(true);
    try {
      const params: any = {};
      const currentCat = cat || activeCategory;

      if (currentCat === 'archived') {
        params.is_archived = true;
      } else {
        params.is_archived = false;
        if (currentCat && currentCat !== 'all') {
          params.type = currentCat;
        }
      }

      const response = await api.get('/notifications', { params });
      if (response.data?.success) {
        setNotifications(response.data.data || []);
        setUnreadCount(response.data.unread_count || 0);
      }
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  const checkQuietHoursStatus = async () => {
    try {
      const res = await api.get('/notifications/preferences');
      if (res.data?.success && res.data.data) {
        const p = res.data.data;
        const enabled = p.quiet_hours_enabled ?? Boolean(p.quiet_hours_start && p.quiet_hours_end);
        const start = p.quiet_hours_start;
        const end = p.quiet_hours_end;

        if (enabled && start && end && start !== end) {
          setQuietHoursEnd(end);
          const now = new Date();
          const currentHHMM =
            ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2);

          const isActive =
            start < end
              ? currentHHMM >= start && currentHHMM < end
              : currentHHMM >= start || currentHHMM < end;

          setQuietHoursActive(isActive);
        } else {
          setQuietHoursActive(false);
        }
      }
    } catch {
      // Graceful fallback if preferences fetch fails
    }
  };

  useEffect(() => {
    fetchNotifications(activeCategory);
  }, [activeCategory]);

  useEffect(() => {
    checkQuietHoursStatus();
  }, []);

  const handleCheckReminders = async () => {
    try {
      setScanning(true);
      const res = await api.post('/notifications/check-reminders');
      if (res.data?.success) {
        fetchNotifications(activeCategory);
      }
    } catch (err) {
      console.error('Failed to trigger reminder check:', err);
    } finally {
      setScanning(false);
    }
  };

  const handleMarkAsRead = async (id: number) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.post('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error(err);
    }
  };

  const handleArchive = async (id: number) => {
    try {
      await api.patch(`/notifications/${id}/archive`);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      console.error(err);
    }
  };

  const handleUnarchive = async (id: number) => {
    try {
      await api.patch(`/notifications/${id}/unarchive`);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/notifications/${id}`);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const categories = [
    { id: 'all', label: 'Semua Notifikasi' },
    { id: 'deadline', label: 'Tenggat Waktu', icon: Clock },
    { id: 'exam', label: 'Ujian', icon: GraduationCap },
    { id: 'habit', label: 'Kebiasaan', icon: Sparkles },
    { id: 'goal', label: 'Target / OKR', icon: Target },
    { id: 'system', label: 'Sistem', icon: Info },
    { id: 'archived', label: 'Diarsipkan', icon: Archive },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              Notification Center
            </h2>
            {unreadCount > 0 && (
              <span className="flex h-5 items-center justify-center rounded-full bg-rose-500 px-2 text-[10px] font-bold text-white">
                {unreadCount} Baru
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Pusat peringatan cerdas: pengingat batas waktu, jadwal ujian, kebiasaan, dan progres target.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Centralized Notification Settings Link */}
          <Link href="/settings?tab=notifications">
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Settings className="h-3.5 w-3.5" />}
            >
              Pengaturan
            </Button>
          </Link>

          <Button
            size="sm"
            variant="secondary"
            loading={scanning}
            onClick={handleCheckReminders}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Pindai Jadwal
          </Button>

          {unreadCount > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleMarkAllRead}
              leftIcon={<CheckCheck className="h-4 w-4" />}
            >
              Tandai Dibaca
            </Button>
          )}
        </div>
      </div>

      {/* Quiet Hours Active Notification */}
      {quietHoursActive && (
        <div className="flex items-center justify-between p-4 bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-2xl text-xs text-indigo-900 dark:text-indigo-200 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <Moon className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span>
              <strong>Jam Hening Sedang Berlangsung:</strong> Notifikasi baru tidak akan memicu suara atau popup hingga pukul {quietHoursEnd}.
            </span>
          </div>
          <Link
            href="/settings?tab=notifications"
            className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:underline shrink-0"
          >
            Ubah Pengaturan
          </Link>
        </div>
      )}

      {/* Category Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeCategory === cat.id
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs font-bold'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Notifications List */}
      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-900 dark:border-white border-t-transparent" />
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={
            activeCategory === 'archived'
              ? 'Tidak ada notifikasi yang diarsipkan'
              : 'Tidak ada notifikasi aktif'
          }
          description="Semua jadwal dan tugas Anda dalam kondisi terkini. Peringatan baru akan muncul di sini."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((notif) => (
            <div
              key={notif.id}
              className={`flex items-start justify-between gap-4 p-4 rounded-2xl border transition ${
                notif.is_read
                  ? 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 shadow-2xs'
                  : 'bg-slate-50 dark:bg-slate-850 border-slate-300 dark:border-slate-700 shadow-sm'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    notif.type === 'deadline'
                      ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                      : notif.type === 'exam'
                      ? 'bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400'
                      : notif.type === 'habit'
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                      : notif.type === 'goal'
                      ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {notif.type === 'deadline' ? (
                    <Clock className="h-4 w-4" />
                  ) : notif.type === 'exam' ? (
                    <GraduationCap className="h-4 w-4" />
                  ) : notif.type === 'habit' ? (
                    <Sparkles className="h-4 w-4" />
                  ) : notif.type === 'goal' ? (
                    <Target className="h-4 w-4" />
                  ) : (
                    <Bell className="h-4 w-4" />
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {notif.title}
                    </h4>
                    {!notif.is_read && (
                      <span className="h-2 w-2 rounded-full bg-slate-900 dark:bg-white" />
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {notif.message}
                  </p>
                  <div className="flex items-center gap-3 pt-1">
                    <span className="text-[10px] text-slate-400 font-medium">
                      {new Date(notif.created_at).toLocaleString()}
                    </span>
                    {notif.action_url && (
                      <Link
                        href={notif.action_url}
                        className="text-[11px] font-semibold text-slate-900 dark:text-white hover:underline flex items-center gap-1"
                      >
                        Lihat Detail <ExternalLink className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1.5 shrink-0">
                {!notif.is_read && (
                  <button
                    onClick={() => handleMarkAsRead(notif.id)}
                    title="Tandai Dibaca"
                    className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
                  >
                    <CheckCheck className="h-4 w-4" />
                  </button>
                )}
                {activeCategory === 'archived' ? (
                  <button
                    onClick={() => handleUnarchive(notif.id)}
                    title="Kembalikan dari Arsip"
                    className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    onClick={() => handleArchive(notif.id)}
                    title="Arsipkan / Tutup"
                    className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                )}
                <button
                  onClick={() => handleDelete(notif.id)}
                  title="Hapus Permanen"
                  className="p-1.5 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
