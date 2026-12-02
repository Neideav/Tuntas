'use client';

import React, { useEffect, useState, useCallback, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bell,
  CheckCheck,
  RotateCcw,
  Trash2,
  ExternalLink,
  RefreshCw,
  Archive,
  Settings,
  Target,
  Moon,
  Search,
  Filter,
  Check,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  X,
  CheckSquare,
  Square,
  MinusSquare,
} from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { showToast } from '@/components/ui/Toast';
import {
  NotificationItem,
  getNotificationMeta,
  getSafeActionUrl,
  timeAgo,
  notifyNotificationStateChanged,
} from '@/components/notifications/NotificationCenter';

type StatusTab = 'all' | 'unread' | 'read' | 'archived';

interface CategoryFilterOption {
  id: string;
  label: string;
  typeQuery: string;
}

const CATEGORY_OPTIONS: CategoryFilterOption[] = [
  { id: 'all', label: 'All Categories', typeQuery: 'all' },
  { id: 'tasks', label: 'Tasks & Deadlines', typeQuery: 'task_assigned,task_completed,deadline' },
  { id: 'projects', label: 'Projects & Team', typeQuery: 'project_invitation,member_joined,role_changed' },
  { id: 'mentions', label: 'Mentions (@Mention)', typeQuery: 'user_mentioned,role_mentioned,mention' },
  { id: 'reports', label: 'Reports & Reviews', typeQuery: 'report_submitted,report_approved,report_rejected,revision_requested' },
  { id: 'notes', label: 'Notes', typeQuery: 'note_commented' },
  { id: 'exams', label: 'Examinations', typeQuery: 'exam' },
  { id: 'habits', label: 'Habits', typeQuery: 'habit' },
  { id: 'goals', label: 'Goals / OKRs', typeQuery: 'goal' },
  { id: 'learning', label: 'Learning', typeQuery: 'learning' },
  { id: 'system', label: 'System', typeQuery: 'system' },
];

export default function NotificationsPage() {
  const router = useRouter();
  const [, startTransition] = useTransition();

  // Primary data state
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  // Filters & Search
  const [statusTab, setStatusTab] = useState<StatusTab>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Counters & Metadata
  const [unreadCount, setUnreadCount] = useState(0);
  const [readCount, setReadCount] = useState(0);
  const [archivedCount, setArchivedCount] = useState(0);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});

  // Pagination
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [lastPage, setLastPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Bulk Selection
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkActionLoading, setBulkActionLoading] = useState(false);

  // Confirmation Modals
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    mode: 'single' | 'bulk';
    targetId?: number;
    count?: number;
  }>({ isOpen: false, mode: 'single' });

  // Quiet Hours state
  const [quietHoursActive, setQuietHoursActive] = useState(false);
  const [quietHoursEnd, setQuietHoursEnd] = useState<string | null>(null);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch notifications
  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, unknown> = {
        page,
        per_page: perPage,
      };

      // Status tab mapping
      if (statusTab === 'archived') {
        params.is_archived = true;
      } else {
        params.is_archived = false;
        if (statusTab === 'unread') {
          params.is_read = false;
        } else if (statusTab === 'read') {
          params.is_read = true;
        }
      }

      // Category filter mapping
      const selectedCat = CATEGORY_OPTIONS.find((c) => c.id === categoryFilter);
      if (selectedCat && selectedCat.typeQuery !== 'all') {
        params.type = selectedCat.typeQuery;
      }

      // Search keyword
      if (debouncedSearch) {
        params.search = debouncedSearch;
      }

      const res = await api.get('/notifications', { params });
      if (res.data?.success) {
        setNotifications(res.data.data ?? []);
        setUnreadCount(res.data.unread_count ?? 0);
        setReadCount(res.data.read_count ?? 0);
        setArchivedCount(res.data.archived_count ?? 0);
        setCategoryCounts(res.data.category_counts ?? {});

        if (res.data.meta) {
          setPage(res.data.meta.current_page);
          setLastPage(res.data.meta.last_page);
          setTotalItems(res.data.meta.total);
        }
        // Clear selection when data page shifts
        setSelectedIds(new Set());
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, 'Failed to load notifications'), 'error');
    } finally {
      setLoading(false);
    }
  }, [page, perPage, statusTab, categoryFilter, debouncedSearch]);

  // Fetch Quiet Hours Status
  const checkQuietHoursStatus = useCallback(async () => {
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
      // silent
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    checkQuietHoursStatus();

    // Listen to global notification updates dispatched elsewhere
    const handleUpdate = () => {
      fetchNotifications();
    };
    window.addEventListener('tuntas:notification-updated', handleUpdate);
    return () => window.removeEventListener('tuntas:notification-updated', handleUpdate);
  }, [checkQuietHoursStatus, fetchNotifications]);

  // Trigger deadline and schedule scanner
  const handleCheckReminders = async () => {
    try {
      setScanning(true);
      const res = await api.post('/notifications/check-reminders');
      if (res.data?.success) {
        showToast(res.data.message || 'Reminder scan completed!', 'success');
        fetchNotifications();
        notifyNotificationStateChanged();
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, 'Failed to scan schedule'), 'error');
    } finally {
      setScanning(false);
    }
  };

  // Mark all active notifications as read
  const handleMarkAllRead = async () => {
    try {
      await api.post('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
      notifyNotificationStateChanged();
      showToast('All notifications marked as read', 'success');
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, 'Failed to mark all as read'), 'error');
    }
  };

  // Single Item: Read / Unread toggle
  const handleToggleRead = async (id: number, currentRead: boolean) => {
    try {
      const endpoint = currentRead ? `/notifications/${id}/unread` : `/notifications/${id}/read`;
      const res = await api.patch(endpoint);
      if (res.data?.success) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, is_read: !currentRead } : n))
        );
        if (res.data.unread_count !== undefined) {
          setUnreadCount(res.data.unread_count);
        } else {
          setUnreadCount((c) => (currentRead ? c + 1 : Math.max(0, c - 1)));
        }
        notifyNotificationStateChanged();
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, 'Failed to update read status'), 'error');
    }
  };

  // Single Item: Archive
  const handleArchive = async (id: number) => {
    try {
      await api.patch(`/notifications/${id}/archive`);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setUnreadCount((c) => Math.max(0, c - 1));
      setArchivedCount((c) => c + 1);
      notifyNotificationStateChanged();
      showToast('Notification archived', 'info');
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, 'Failed to archive notification'), 'error');
    }
  };

  // Single Item: Unarchive
  const handleUnarchive = async (id: number) => {
    try {
      await api.patch(`/notifications/${id}/unarchive`);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setArchivedCount((c) => Math.max(0, c - 1));
      notifyNotificationStateChanged();
      showToast('Notification restored from archive', 'success');
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, 'Failed to unarchive notification'), 'error');
    }
  };

  // Single Item: Delete execution
  const executeDelete = async (id: number) => {
    try {
      await api.delete(`/notifications/${id}`);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setTotalItems((t) => Math.max(0, t - 1));
      notifyNotificationStateChanged();
      showToast('Notification deleted', 'info');
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, 'Failed to delete notification'), 'error');
    } finally {
      setDeleteModal({ isOpen: false, mode: 'single' });
    }
  };

  // Lock body scroll and Escape key when delete confirmation modal is open
  useEffect(() => {
    if (deleteModal.isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && deleteModal.isOpen) {
        setDeleteModal({ isOpen: false, mode: 'single' });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [deleteModal.isOpen]);

  // Bulk Selection Handlers
  const toggleSelectAll = () => {
    if (selectedIds.size === notifications.length && notifications.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(notifications.map((n) => n.id)));
    }
  };

  const toggleSelectOne = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Bulk Mark as Read
  const handleBulkRead = async () => {
    if (selectedIds.size === 0) return;
    try {
      setBulkActionLoading(true);
      const ids = Array.from(selectedIds);
      const res = await api.post('/notifications/bulk-read', { ids });
      if (res.data?.success) {
        setNotifications((prev) =>
          prev.map((n) => (selectedIds.has(n.id) ? { ...n, is_read: true } : n))
        );
        if (res.data.unread_count !== undefined) {
          setUnreadCount(res.data.unread_count);
        }
        setSelectedIds(new Set());
        notifyNotificationStateChanged();
        showToast(`${res.data.affected ?? ids.length} notifications marked as read`, 'success');
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, 'Failed to process bulk read'), 'error');
    } finally {
      setBulkActionLoading(false);
    }
  };

  // Bulk Archive
  const handleBulkArchive = async () => {
    if (selectedIds.size === 0) return;
    try {
      setBulkActionLoading(true);
      const ids = Array.from(selectedIds);
      const res = await api.post('/notifications/bulk-archive', { ids });
      if (res.data?.success) {
        setNotifications((prev) => prev.filter((n) => !selectedIds.has(n.id)));
        setSelectedIds(new Set());
        notifyNotificationStateChanged();
        showToast(`${res.data.affected ?? ids.length} notifications archived`, 'info');
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, 'Failed to process bulk archive'), 'error');
    } finally {
      setBulkActionLoading(false);
    }
  };

  // Bulk Delete Execution
  const executeBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    try {
      setBulkActionLoading(true);
      const ids = Array.from(selectedIds);
      const res = await api.post('/notifications/bulk-delete', { ids });
      if (res.data?.success) {
        setNotifications((prev) => prev.filter((n) => !selectedIds.has(n.id)));
        setTotalItems((t) => Math.max(0, t - ids.length));
        setSelectedIds(new Set());
        notifyNotificationStateChanged();
        showToast(`${res.data.affected ?? ids.length} notifications deleted`, 'info');
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, 'Failed to process bulk delete'), 'error');
    } finally {
      setBulkActionLoading(false);
      setDeleteModal({ isOpen: false, mode: 'bulk' });
    }
  };

  // Safe navigation on row click
  const handleItemNavigation = (n: NotificationItem) => {
    if (!n.is_read) {
      handleToggleRead(n.id, false);
    }
    const safeUrl = getSafeActionUrl(n.action_url);
    if (safeUrl) {
      startTransition(() => {
        router.push(safeUrl);
      });
    }
  };

  const isAllSelected =
    notifications.length > 0 && selectedIds.size === notifications.length;
  const isPartiallySelected =
    selectedIds.size > 0 && selectedIds.size < notifications.length;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* 1. Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-6 rounded-3xl border border-border shadow-sm theme-transition">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
              Notification Center
            </h2>
            {unreadCount > 0 && (
              <span className="flex h-5 items-center justify-center rounded-full bg-rose-500 px-2 text-[10px] font-bold text-white shadow-xs">
                {unreadCount} New
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            Manage all updates for your tasks, reports, mentions, exam schedules, and deadline alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Notification Preferences Link */}
          <Link href="/settings?tab=notifications">
            <Button size="sm" variant="outline" leftIcon={<Settings className="h-3.5 w-3.5" />}>
              Settings
            </Button>
          </Link>

          {/* Trigger Scan Reminders */}
          <Button
            size="sm"
            variant="secondary"
            loading={scanning}
            onClick={handleCheckReminders}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Scan Schedule
          </Button>

          {/* Mark All Read */}
          {unreadCount > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleMarkAllRead}
              leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
            >
              Mark All Read
            </Button>
          )}
        </div>
      </div>

      {/* 2. Quiet Hours Live Notification Banner */}
      {quietHoursActive && (
        <div className="flex items-center justify-between p-4 bg-card border border-border rounded-2xl text-xs text-foreground shadow-2xs theme-transition">
          <div className="flex items-center gap-2.5">
            <Moon className="h-4 w-4 text-foreground shrink-0" />
            <span>
              <strong>Quiet Hours Active:</strong> New notifications will not trigger sounds or popups until {quietHoursEnd}.
            </span>
          </div>
          <Link
            href="/settings?tab=notifications"
            className="text-xs font-semibold text-foreground hover:underline shrink-0"
          >
            Change Settings
          </Link>
        </div>
      )}

      {/* 3. Controls: Status Tabs, Category Filter & Search Bar */}
      <div className="space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-neutral-100 dark:bg-neutral-800 dark:bg-neutral-800 rounded-2xl w-fit">
            {(
              [
                { id: 'all', label: 'All', count: undefined },
                { id: 'unread', label: 'Unread', count: unreadCount },
                { id: 'read', label: 'Read', count: readCount },
                { id: 'archived', label: 'Archived', count: archivedCount },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusTab(tab.id);
                  setPage(1);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer select-none ${
                  statusTab === tab.id
                    ? 'bg-card text-foreground shadow-2xs font-bold'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-foreground'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                      tab.id === 'unread'
                        ? 'bg-rose-500 text-white'
                        : 'bg-neutral-200 dark:bg-neutral-700 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
            <input
              type="text"
              placeholder="Search notification title or message..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-9 pr-8 rounded-xl border border-border bg-card text-xs text-foreground placeholder:text-neutral-400 dark:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-1 focus:ring-neutral-400 focus:border-neutral-900 dark:focus:border-white transition shadow-2xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-neutral-400 dark:text-neutral-500 hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Category Horizontal Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
          <Filter className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500 shrink-0 ml-1 mr-0.5" />
          {CATEGORY_OPTIONS.map((cat) => {
            const isSelected = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat.id);
                  setPage(1);
                }}
                className={`whitespace-nowrap px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer select-none shrink-0 ${
                  isSelected
                    ? 'bg-neutral-900 text-white dark:bg-white text-white dark:text-foreground shadow-xs font-bold'
                    : 'bg-card border border-border text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:bg-neutral-800/30 dark:hover:bg-neutral-800 hover:text-foreground'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Bulk Action Floating Bar (shown when 1 or more items are selected) */}
      <AnimatePresence>
        {selectedIds.size > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.15 }}
            className="flex items-center justify-between p-3.5 rounded-2xl bg-neutral-900 text-white dark:bg-[#202020] text-white shadow-xl border border-neutral-700/60"
          >
            <div className="flex items-center gap-2.5 text-xs font-semibold pl-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-neutral-900 text-[11px] font-bold">
                {selectedIds.size}
              </span>
              <span>{selectedIds.size === 1 ? 'notification selected' : 'notifications selected'}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={bulkActionLoading}
                onClick={handleBulkRead}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-neutral-200 transition cursor-pointer disabled:opacity-50"
              >
                <CheckCheck className="h-3.5 w-3.5 text-white" />
                <span>Mark Read</span>
              </button>

              <button
                type="button"
                disabled={bulkActionLoading}
                onClick={handleBulkArchive}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-neutral-200 transition cursor-pointer disabled:opacity-50"
              >
                <Archive className="h-3.5 w-3.5 text-amber-400" />
                <span>Archive</span>
              </button>

              <button
                type="button"
                disabled={bulkActionLoading}
                onClick={() =>
                  setDeleteModal({
                    isOpen: true,
                    mode: 'bulk',
                    count: selectedIds.size,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="p-1.5 rounded-xl hover:bg-neutral-800 text-neutral-400 dark:text-neutral-500 hover:text-white transition cursor-pointer"
                title="Clear selection"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 5. Main Notification Items List */}
      <div className="rounded-3xl border border-border bg-card overflow-hidden shadow-2xs theme-transition">
        {/* Table/List Subheader with Select All */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-neutral-50 dark:bg-neutral-800/30/60 dark:bg-card text-xs font-semibold text-neutral-500 dark:text-neutral-400">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleSelectAll}
              disabled={loading || notifications.length === 0}
              className="text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:text-neutral-200 dark:hover:text-foreground transition cursor-pointer disabled:opacity-40"
              title={isAllSelected ? 'Deselect all' : 'Select all'}
            >
              {isAllSelected ? (
                <CheckSquare className="h-4 w-4 text-neutral-500" />
              ) : isPartiallySelected ? (
                <MinusSquare className="h-4 w-4 text-neutral-500" />
              ) : (
                <Square className="h-4 w-4" />
              )}
            </button>
            <span>Notification List</span>
          </div>

          <div className="flex items-center gap-2">
            <span>
              Showing {notifications.length} of {totalItems} items
            </span>
          </div>
        </div>

        {/* Content area */}
        {loading ? (
          <div className="p-6 space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-start gap-4 animate-pulse">
                <div className="h-4 w-4 rounded bg-neutral-200 dark:bg-neutral-700 dark:bg-[#202020] mt-2" />
                <div className="h-9 w-9 rounded-xl bg-neutral-200 dark:bg-neutral-700 dark:bg-[#202020] shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-neutral-200 dark:bg-neutral-700 dark:bg-[#202020] rounded w-1/3" />
                  <div className="h-3 bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020]/60 rounded w-3/4" />
                </div>
              </div>
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-12">
            <EmptyState
              icon={Bell}
              title={
                statusTab === 'archived'
                  ? 'No archived notifications'
                  : statusTab === 'unread'
                  ? 'All notifications read'
                  : 'No active notifications'
              }
              description={
                debouncedSearch
                  ? `No notifications found matching "${debouncedSearch}".`
                  : 'Your schedules and activities are all up to date. New alerts will appear here automatically.'
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800 dark:divide-neutral-800/80">
            <AnimatePresence initial={false}>
              {notifications.map((notif) => {
                const meta = getNotificationMeta(notif.type);
                const safeUrl = getSafeActionUrl(notif.action_url);
                const isSelected = selectedIds.has(notif.id);

                return (
                  <motion.div
                    key={notif.id}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.15 }}
                    className={`group flex items-start gap-3.5 px-5 py-4 transition ${
                      isSelected
                        ? 'bg-neutral-100 dark:bg-neutral-800'
                        : !notif.is_read
                        ? 'bg-neutral-50/80 dark:bg-neutral-800/40 hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
                        : 'bg-card hover:bg-neutral-50 dark:bg-neutral-800/30/80 dark:hover:bg-neutral-800/50'
                    }`}
                  >
                    {/* Checkbox for Bulk Actions */}
                    <button
                      type="button"
                      onClick={() => toggleSelectOne(notif.id)}
                      className="mt-1 text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:text-neutral-200 dark:hover:text-foreground transition cursor-pointer shrink-0"
                    >
                      {isSelected ? (
                        <CheckSquare className="h-4 w-4 text-neutral-500" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>

                    {/* Category Icon */}
                    <div
                      className={`h-9 w-9 rounded-2xl flex items-center justify-center shrink-0 shadow-2xs mt-0.5 ${meta.bg} ${meta.darkBg} ${meta.color}`}
                    >
                      {meta.icon}
                    </div>

                    {/* Main Content Area */}
                    <div
                      onClick={() => handleItemNavigation(notif)}
                      className="flex-1 min-w-0 cursor-pointer space-y-1"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <h4
                          className={`text-xs sm:text-sm tracking-tight truncate ${
                            notif.is_read
                              ? 'font-semibold text-neutral-700 dark:text-neutral-300'
                              : 'font-bold text-foreground'
                          }`}
                        >
                          {notif.title}
                        </h4>

                        {!notif.is_read && (
                          <span className="h-2 w-2 rounded-full bg-neutral-900 dark:bg-white shrink-0" />
                        )}

                        <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-medium ml-auto shrink-0">
                          {timeAgo(notif.created_at)}
                        </span>
                      </div>

                      {/* Notification message (safe text-only rendering, prevents XSS) */}
                      <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed break-words">
                        {notif.message}
                      </p>

                      {/* Safe Action Link & Meta Tag */}
                      <div className="flex items-center gap-3 pt-1">
                        <span className="text-[10px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                          {meta.label}
                        </span>

                        {safeUrl && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-foreground group-hover:underline">
                            <span>Open Related Page</span>
                            <ExternalLink className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Item Hover / Action Buttons */}
                    <div className="flex items-center gap-1 shrink-0 ml-2 pt-0.5">
                      {/* Read / Unread toggle */}
                      <button
                        type="button"
                        onClick={() => handleToggleRead(notif.id, notif.is_read)}
                        title={notif.is_read ? 'Mark as unread' : 'Mark as read'}
                        className="p-1.5 rounded-xl text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:text-neutral-200 dark:hover:text-foreground hover:bg-neutral-100 dark:bg-neutral-800 dark:hover:bg-neutral-800 transition cursor-pointer"
                      >
                        {notif.is_read ? (
                          <RotateCcw className="h-4 w-4" />
                        ) : (
                          <Check className="h-4 w-4 text-neutral-500" />
                        )}
                      </button>

                      {/* Archive / Unarchive */}
                      {statusTab === 'archived' ? (
                        <button
                          type="button"
                          onClick={() => handleUnarchive(notif.id)}
                          title="Restore from archive"
                          className="p-1.5 rounded-xl text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:text-neutral-200 dark:hover:text-foreground hover:bg-neutral-100 dark:bg-neutral-800 dark:hover:bg-neutral-800 transition cursor-pointer"
                        >
                          <RotateCcw className="h-4 w-4 text-emerald-500" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleArchive(notif.id)}
                          title="Archive notification"
                          className="p-1.5 rounded-xl text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:text-neutral-200 dark:hover:text-foreground hover:bg-neutral-100 dark:bg-neutral-800 dark:hover:bg-neutral-800 transition cursor-pointer"
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                      )}

                      {/* Delete */}
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteModal({
                            isOpen: true,
                            mode: 'single',
                            targetId: notif.id,
                          })
                        }
                        title="Delete notification"
                        className="p-1.5 rounded-xl text-neutral-400 dark:text-neutral-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}

        {/* 6. Pagination Footer Bar */}
        {!loading && totalItems > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3 border-t border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-black/60 text-xs text-neutral-500 dark:text-neutral-400">
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>
              <select
                value={perPage}
                onChange={(e) => {
                  setPerPage(Number(e.target.value));
                  setPage(1);
                }}
                className="h-7 px-2 rounded-lg border border-border bg-card text-xs font-semibold text-neutral-700 dark:text-neutral-300 focus:outline-none cursor-pointer"
              >
                <option value={15}>15</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <span>
                Page {page} of {lastPage || 1}
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-border bg-card text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:bg-neutral-800 dark:hover:bg-neutral-800 disabled:opacity-40 transition cursor-pointer"
                  title="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={page >= lastPage}
                  onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
                  className="p-1.5 rounded-lg border border-border bg-card text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:bg-neutral-800 dark:hover:bg-neutral-800 disabled:opacity-40 transition cursor-pointer"
                  title="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 7. Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteModal.isOpen && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteModal({ isOpen: false, mode: 'single' })}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="relative w-full max-w-sm rounded-3xl bg-card p-6 shadow-2xl border border-border z-10 space-y-4 theme-transition"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center text-rose-600 dark:text-rose-400">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-foreground">
                    Confirm Delete Notification
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    This action cannot be undone.
                  </p>
                </div>
              </div>

              <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                {deleteModal.mode === 'bulk'
                  ? `Are you sure you want to permanently delete ${deleteModal.count} selected notifications?`
                  : 'Are you sure you want to permanently delete this notification?'}
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteModal({ isOpen: false, mode: 'single' })}
                  className="px-3.5 py-2 rounded-xl border border-border text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:bg-neutral-800/30 dark:hover:bg-neutral-800 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (deleteModal.mode === 'bulk') {
                      executeBulkDelete();
                    } else if (deleteModal.targetId) {
                      executeDelete(deleteModal.targetId);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white shadow-xs transition cursor-pointer"
                >
                  Delete Permanently
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
