'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  RotateCcw,
  AtSign,
  ClipboardCheck,
  FileText,
  Users,
  UserCheck,
  UserPlus,
  StickyNote,
  X,
  Settings,
  Archive,
  ExternalLink,
  Loader2,
  Clock,
  GraduationCap,
  Sparkles,
  Target,
  BookOpen,
  AlertCircle,
  XCircle,
  Shield,
  Filter,
} from 'lucide-react';
import api from '@/lib/api';
import { APP_LOCALE } from '@/lib/locale';
import { dropdown, SPRING_TRANSITIONS } from '@/lib/animations';
import { showToast } from '@/components/ui/Toast';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface NotificationItem {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: string;
  action_url: string | null;
  meta: Record<string, unknown> | null;
  is_read: boolean;
  read_at: string | null;
  is_archived: boolean;
  archived_at: string | null;
  created_at: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Action URL Security Validation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Validates and sanitizes notification action_url to ensure only safe internal routes.
 * Strictly blocks javascript:, data:, external urls (http:, https:, //), and unknown paths.
 */
export function getSafeActionUrl(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();

  // Reject dangerous pseudo-protocols
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:') ||
    lower.startsWith('blob:')
  ) {
    return null;
  }

  // Reject external protocols and scheme-relative URLs
  if (lower.startsWith('http://') || lower.startsWith('https://') || lower.startsWith('//')) {
    return null;
  }

  // Must begin with a single slash (relative internal route)
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return null;
  }

  // Whitelist of valid internal Tuntas route prefixes
  const validPrefixes = [
    '/dashboard',
    '/tasks',
    '/projects',
    '/reports',
    '/notes',
    '/calendar',
    '/habits',
    '/goals',
    '/learning',
    '/examinations',
    '/analytics',
    '/settings',
    '/categories',
    '/invite',
    '/invitations',
    '/notifications',
  ];

  const pathOnly = trimmed.split('?')[0].split('#')[0];
  const isValidRoute = validPrefixes.some(
    (prefix) => pathOnly === prefix || pathOnly.startsWith(prefix + '/')
  );

  return isValidRoute ? trimmed : null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Category Icons and Color Mapping
// ─────────────────────────────────────────────────────────────────────────────

export interface TypeMeta {
  icon: React.ReactNode;
  label: string;
  color: string;
  bg: string;
  darkBg: string;
}

export function getNotificationMeta(type: string): TypeMeta {
  const map: Record<string, TypeMeta> = {
    // Tasks
    task_assigned: {
      icon: <UserCheck className="h-4 w-4" />,
      label: 'Task Assigned',
      color: 'text-foreground',
      bg: 'bg-neutral-100',
      darkBg: 'dark:bg-neutral-800',
    },
    task_completed: {
      icon: <Check className="h-4 w-4" />,
      label: 'Task Completed',
      color: 'text-emerald-600 dark:text-emerald-400',
      bg: 'bg-emerald-50',
      darkBg: 'dark:bg-emerald-950/50',
    },
    deadline: {
      icon: <Clock className="h-4 w-4" />,
      label: 'Deadline',
      color: 'text-rose-600 dark:text-rose-400',
      bg: 'bg-rose-50',
      darkBg: 'dark:bg-rose-950/50',
    },

    // Projects & Collaborations
    project_invitation: {
      icon: <UserPlus className="h-4 w-4" />,
      label: 'Project Invitation',
      color: 'text-foreground',
      bg: 'bg-neutral-100 dark:bg-neutral-800',
      darkBg: 'dark:bg-neutral-800',
    },
    member_joined: {
      icon: <Users className="h-4 w-4" />,
      label: 'Member Joined',
      color: 'text-foreground',
      bg: 'bg-neutral-100 dark:bg-neutral-800',
      darkBg: 'dark:bg-neutral-800',
    },
    role_changed: {
      icon: <Shield className="h-4 w-4" />,
      label: 'Role Changed',
      color: 'text-foreground',
      bg: 'bg-neutral-100 dark:bg-neutral-800',
      darkBg: 'dark:bg-neutral-800',
    },

    // Mentions
    mention: {
      icon: <AtSign className="h-4 w-4" />,
      label: 'Mention (@Mention)',
      color: 'text-foreground',
      bg: 'bg-neutral-100 dark:bg-neutral-800',
      darkBg: 'dark:bg-neutral-800',
    },
    user_mentioned: {
      icon: <AtSign className="h-4 w-4" />,
      label: 'User Mention',
      color: 'text-foreground',
      bg: 'bg-neutral-100 dark:bg-neutral-800',
      darkBg: 'dark:bg-neutral-800',
    },
    role_mentioned: {
      icon: <Users className="h-4 w-4" />,
      label: 'Team Role Mention',
      color: 'text-foreground',
      bg: 'bg-neutral-100 dark:bg-neutral-800',
      darkBg: 'dark:bg-neutral-800',
    },

    // Reports
    report_submitted: {
      icon: <FileText className="h-4 w-4" />,
      label: 'Report Submitted',
      color: 'text-foreground',
      bg: 'bg-neutral-100 dark:bg-neutral-800',
      darkBg: 'dark:bg-neutral-800',
    },
    report_approved: {
      icon: <ClipboardCheck className="h-4 w-4" />,
      label: 'Report Approved',
      color: 'text-emerald-600 dark:text-emerald-400',
      bg: 'bg-emerald-50',
      darkBg: 'dark:bg-emerald-950/50',
    },
    revision_requested: {
      icon: <AlertCircle className="h-4 w-4" />,
      label: 'Revision Requested',
      color: 'text-amber-600 dark:text-amber-400',
      bg: 'bg-amber-50',
      darkBg: 'dark:bg-amber-950/50',
    },
    report_rejected: {
      icon: <XCircle className="h-4 w-4" />,
      label: 'Report Rejected',
      color: 'text-rose-600 dark:text-rose-400',
      bg: 'bg-rose-50',
      darkBg: 'dark:bg-rose-950/50',
    },

    // Notes
    note_commented: {
      icon: <StickyNote className="h-4 w-4" />,
      label: 'Note Comment',
      color: 'text-foreground',
      bg: 'bg-neutral-100 dark:bg-neutral-800',
      darkBg: 'dark:bg-neutral-800',
    },

    // Academic & Self-development
    exam: {
      icon: <GraduationCap className="h-4 w-4" />,
      label: 'Exam Schedule',
      color: 'text-foreground',
      bg: 'bg-neutral-100 dark:bg-neutral-800',
      darkBg: 'dark:bg-neutral-800',
    },
    habit: {
      icon: <Sparkles className="h-4 w-4" />,
      label: 'Daily Habit',
      color: 'text-amber-500 dark:text-amber-400',
      bg: 'bg-amber-50',
      darkBg: 'dark:bg-amber-950/50',
    },
    goal: {
      icon: <Target className="h-4 w-4" />,
      label: 'Goals & Milestones',
      color: 'text-pink-600 dark:text-pink-400',
      bg: 'bg-pink-50',
      darkBg: 'dark:bg-pink-950/50',
    },
    learning: {
      icon: <BookOpen className="h-4 w-4" />,
      label: 'Learning',
      color: 'text-teal-600 dark:text-teal-400',
      bg: 'bg-teal-50',
      darkBg: 'dark:bg-teal-950/50',
    },

    // System
    system: {
      icon: <Bell className="h-4 w-4" />,
      label: 'Tuntas System',
      color: 'text-neutral-600 dark:text-neutral-400',
      bg: 'bg-neutral-100 dark:bg-neutral-800',
      darkBg: 'dark:bg-[#202020]',
    },
  };

  return (
    map[type] ?? {
      icon: <Bell className="h-4 w-4" />,
      label: 'Notification',
      color: 'text-neutral-600 dark:text-neutral-400',
      bg: 'bg-neutral-100 dark:bg-neutral-800',
      darkBg: 'dark:bg-[#202020]',
    }
  );
}

export function timeAgo(dateStr: string): string {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString(APP_LOCALE, { day: 'numeric', month: 'short' });
}

// ─────────────────────────────────────────────────────────────────────────────
// Centralized Event Synchronization Helper
// ─────────────────────────────────────────────────────────────────────────────

export function notifyNotificationStateChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tuntas:notification-updated'));
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// NotificationBell Component
// ─────────────────────────────────────────────────────────────────────────────

interface NotificationBellProps {
  onClick: () => void;
  unreadCount: number;
  ariaExpanded?: boolean;
}

export function NotificationBell({ onClick, unreadCount, ariaExpanded }: NotificationBellProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={unreadCount > 0 ? `${unreadCount} unread ${unreadCount === 1 ? 'notification' : 'notifications'}` : 'Notification Center'}
      aria-label={`Notification Center${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
      aria-haspopup="menu"
      aria-expanded={ariaExpanded}
      className="relative p-2 text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400 rounded-lg cursor-pointer select-none"
    >
      <Bell className="h-5 w-5 stroke-[1.75]" />
      <AnimatePresence>
        {unreadCount > 0 && (
          <motion.span
            key="badge"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={SPRING_TRANSITIONS.tight}
            className="absolute top-1 right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-black text-white dark:bg-white dark:text-black text-[9px] font-bold"
            aria-live="polite"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// NotificationDropdown Component (Navbar Quick Dropdown)
// ─────────────────────────────────────────────────────────────────────────────

interface NotificationDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCenter: () => void;
  anchorRef: React.RefObject<HTMLElement | null>;
}

export function NotificationDropdown({
  isOpen,
  onClose,
  onOpenCenter,
  anchorRef,
}: NotificationDropdownProps) {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const dropRef = useRef<HTMLDivElement>(null);

  const fetchRecent = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications', { params: { per_page: 8 } });
      if (res.data?.success) {
        setItems(res.data.data ?? []);
        setUnread(res.data.unread_count ?? 0);
      }
    } catch {
      // silent failover
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchRecent();
    }
  }, [isOpen, fetchRecent]);

  // Close on outside click or Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleClick = (e: MouseEvent) => {
      if (
        dropRef.current &&
        !dropRef.current.contains(e.target as Node) &&
        anchorRef.current &&
        !anchorRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, anchorRef]);

  const markRead = async (id: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      const res = await api.patch(`/notifications/${id}/read`);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      if (res.data?.unread_count !== undefined) {
        setUnread(res.data.unread_count);
      } else {
        setUnread((u) => Math.max(0, u - 1));
      }
      notifyNotificationStateChanged();
    } catch {
      showToast('Failed to mark notification as read', 'error');
    }
  };

  const markUnread = async (id: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      const res = await api.patch(`/notifications/${id}/unread`);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: false } : n)));
      if (res.data?.unread_count !== undefined) {
        setUnread(res.data.unread_count);
      } else {
        setUnread((u) => u + 1);
      }
      notifyNotificationStateChanged();
    } catch {
      showToast('Failed to update notification status', 'error');
    }
  };

  const archiveItem = async (id: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      await api.patch(`/notifications/${id}/archive`);
      setItems((prev) => prev.filter((n) => n.id !== id));
      setUnread((u) => Math.max(0, u - 1));
      notifyNotificationStateChanged();
      showToast('Notification archived', 'info');
    } catch {
      showToast('Failed to archive notification', 'error');
    }
  };

  const markAllRead = async () => {
    try {
      await api.post('/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnread(0);
      notifyNotificationStateChanged();
      showToast('All notifications marked as read', 'success');
    } catch {
      showToast('Failed to mark all as read', 'error');
    }
  };

  const handleItemClick = (n: NotificationItem) => {
    if (!n.is_read) {
      markRead(n.id);
    }
    const safeUrl = getSafeActionUrl(n.action_url);
    if (safeUrl) {
      onClose();
      router.push(safeUrl);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={dropRef}
          role="menu"
          aria-label="Quick Notification Center"
          variants={dropdown}
          initial="initial"
          animate="animate"
          exit="exit"
          className="absolute right-0 top-full mt-2 w-[calc(100vw-2rem)] max-w-sm sm:w-96 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] shadow-2xl z-50 overflow-hidden theme-transition opacity-100 ring-1 ring-black/5 dark:ring-white/10"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-foreground">Notifications</span>
              {unread > 0 && (
                <span className="rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-[10px] font-bold px-2 py-0.5">
                  {unread} new
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {unread > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  title="Mark all as read"
                  className="inline-flex items-center gap-1 text-[11px] text-foreground font-semibold px-2 py-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>Mark All Read</span>
                </button>
              )}

              <Link
                href="/settings?tab=notifications"
                onClick={onClose}
                title="Notification Settings"
                className="p-1.5 text-neutral-400 hover:text-foreground rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
              >
                <Settings className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Notification List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 dark:divide-neutral-800/80 no-scrollbar">
            {loading && (
              <div className="flex flex-col items-center justify-center py-10 space-y-2">
                <Loader2 className="h-5 w-5 text-neutral-500 animate-spin" />
                <span className="text-xs text-neutral-400 dark:text-neutral-500">Loading notifications...</span>
              </div>
            )}

            {!loading && items.length === 0 && (
              <div className="py-10 px-4 text-center">
                <div className="h-10 w-10 mx-auto mb-2 rounded-2xl bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] flex items-center justify-center text-neutral-400 dark:text-neutral-500">
                  <BellOff className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">No new notifications</p>
                <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5">
                  Task alerts and team activity will appear here.
                </p>
              </div>
            )}

            <AnimatePresence initial={false}>
              {!loading &&
                items.map((n) => {
                  const meta = getNotificationMeta(n.type);
                  const safeUrl = getSafeActionUrl(n.action_url);

                  return (
                    <motion.div
                      layout
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.15 } }}
                      key={n.id}
                      onClick={() => handleItemClick(n)}
                      className={`group relative flex items-start gap-3 p-3.5 transition cursor-pointer ${
                        !n.is_read
                          ? 'bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                          : 'bg-card hover:bg-neutral-50 dark:bg-neutral-800/30 dark:hover:bg-neutral-800/60'
                      }`}
                    >
                      {/* Category Icon */}
                      <div
                        className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${meta.bg} ${meta.darkBg} ${meta.color}`}
                      >
                        {meta.icon}
                      </div>

                      {/* Content */}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-foreground truncate">
                            {n.title}
                          </p>
                          <span className="text-[10px] text-neutral-400 dark:text-neutral-500 shrink-0 font-medium">
                            {timeAgo(n.created_at)}
                          </span>
                        </div>

                        <p className="text-[11px] text-neutral-600 dark:text-neutral-300 leading-relaxed line-clamp-2">
                          {n.message}
                        </p>

                        {safeUrl && (
                          <div className="pt-0.5">
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-foreground group-hover:underline">
                              View Details <ExternalLink className="h-2.5 w-2.5" />
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Quick Hover Actions & Unread Indicator */}
                      <div className="flex flex-col items-end gap-1 shrink-0 pt-0.5">
                        {!n.is_read && (
                          <span className="h-2 w-2 rounded-full bg-neutral-900 dark:bg-white shadow-xs" title="Unread" />
                        )}

                        <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 transition-opacity">
                          {n.is_read ? (
                            <button
                              type="button"
                              onClick={(e) => markUnread(n.id, e)}
                              title="Mark as unread"
                              className="p-1 rounded-md text-neutral-400 dark:text-neutral-500 hover:text-foreground hover:bg-neutral-100 dark:bg-neutral-800 dark:hover:bg-neutral-800 transition"
                            >
                              <RotateCcw className="h-3 w-3" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => markRead(n.id, e)}
                              title="Mark as read"
                              className="p-1 rounded-md text-neutral-400 dark:text-neutral-500 hover:text-foreground hover:bg-neutral-100 dark:bg-neutral-800 dark:hover:bg-neutral-800 transition"
                            >
                              <Check className="h-3 w-3" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={(e) => archiveItem(n.id, e)}
                            title="Archive"
                            className="p-1 rounded-md text-neutral-400 dark:text-neutral-500 hover:text-foreground hover:bg-neutral-100 dark:bg-neutral-800 dark:hover:bg-neutral-800 transition"
                          >
                            <Archive className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
            </AnimatePresence>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-border p-2 bg-card">
            <Link
              href="/notifications"
              onClick={onClose}
              className="flex-1 flex items-center justify-center gap-1 text-xs font-semibold text-foreground hover:underline py-1.5 rounded-xl transition"
            >
              <span>Open Full Notification Inbox</span>
              <ExternalLink className="h-3 w-3" />
            </Link>

            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 text-[11px] font-semibold text-neutral-500 hover:text-foreground rounded-lg transition"
            >
              Close
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// NotificationCenter Modal Component (Retained for quick modal overlay)
// ─────────────────────────────────────────────────────────────────────────────

interface NotificationCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function NotificationCenter({ isOpen, onClose }: NotificationCenterModalProps) {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread' | 'archived'>('all');
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, unknown> = { per_page: 30 };
      if (filter === 'unread') {
        params.is_read = false;
        params.is_archived = false;
      } else if (filter === 'archived') {
        params.is_archived = true;
      } else {
        params.is_archived = false;
      }
      const res = await api.get('/notifications', { params });
      if (res.data?.success) {
        setItems(res.data.data ?? []);
        setUnreadCount(res.data.unread_count ?? 0);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    if (isOpen) {
      fetchItems();
    }
  }, [isOpen, fetchItems]);

  // Body scroll lock & Escape key handler
  useEffect(() => {
    if (!isOpen) return;

    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          onClick={onClose}
        />

        {/* Modal Window */}
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="notification-center-title"
          initial={{ opacity: 0, scale: 0.95, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 16 }}
          transition={{ type: 'spring', stiffness: 380, damping: 28 }}
          className="relative bg-card rounded-3xl shadow-2xl border border-border w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden z-10 theme-transition"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-foreground">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <h2 id="notification-center-title" className="text-base font-bold text-foreground">
                  Notification Center
                </h2>
                <p className="text-xs text-neutral-400 dark:text-neutral-500">
                  {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/notifications"
                onClick={onClose}
                className="text-xs font-semibold text-foreground hover:underline flex items-center gap-1 px-2.5 py-1.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
              >
                <span>Full Page</span>
                <ExternalLink className="h-3 w-3" />
              </Link>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close notification center"
                className="p-1.5 text-neutral-400 dark:text-neutral-500 hover:text-foreground rounded-xl hover:bg-neutral-100 dark:bg-neutral-800 dark:hover:bg-neutral-800 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Quick Filter Tabs */}
          <div className="flex items-center gap-2 px-6 py-2.5 border-b border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-black/60">
            {(['all', 'unread', 'archived'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  filter === tab
                    ? 'bg-neutral-900 text-white dark:bg-white text-white dark:text-foreground shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:bg-neutral-800 dark:hover:bg-neutral-800'
                }`}
              >
                {tab === 'all' ? 'All' : tab === 'unread' ? 'Unread' : 'Archived'}
              </button>
            ))}
          </div>

          {/* Items Content */}
          <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 dark:divide-neutral-800 p-2">
            {loading ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="h-6 w-6 text-neutral-500 animate-spin" />
              </div>
            ) : items.length === 0 ? (
              <div className="py-12 text-center text-neutral-400 dark:text-neutral-500">
                <BellOff className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-xs">No notifications in this category.</p>
              </div>
            ) : (
              items.map((n) => {
                const meta = getNotificationMeta(n.type);
                const safeUrl = getSafeActionUrl(n.action_url);

                return (
                  <div
                    key={n.id}
                    onClick={() => {
                      if (safeUrl) {
                        onClose();
                        router.push(safeUrl);
                      }
                    }}
                    className={`flex items-start gap-3 p-3.5 rounded-2xl transition cursor-pointer ${
                      !n.is_read
                        ? 'bg-neutral-100 dark:bg-neutral-800'
                        : 'hover:bg-neutral-50 dark:bg-neutral-800/30 dark:hover:bg-neutral-800/40'
                    }`}
                  >
                    <div
                      className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${meta.bg} ${meta.darkBg} ${meta.color}`}
                    >
                      {meta.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-bold text-foreground truncate">
                          {n.title}
                        </h4>
                        <span className="text-[10px] text-neutral-400 dark:text-neutral-500 shrink-0">
                          {timeAgo(n.created_at)}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed mt-0.5">
                        {n.message}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Centralized useNotifications Hook
// ─────────────────────────────────────────────────────────────────────────────

export function useNotifications() {
  const [unreadCount, setUnreadCount] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const res = await api.get('/notifications', { params: { per_page: 1 } });
      if (res.data?.success) {
        setUnreadCount(res.data.unread_count ?? 0);
      }
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    refresh();

    // Controlled smart polling: pause when browser tab is hidden
    let intervalId: NodeJS.Timeout | null = null;

    const startPolling = () => {
      if (!intervalId && typeof window !== 'undefined') {
        intervalId = setInterval(() => {
          if (document.visibilityState === 'visible') {
            refresh();
          }
        }, 30000); // 30-second interval
      }
    };

    const stopPolling = () => {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refresh(); // Immediate fresh fetch upon returning to tab
        startPolling();
      } else {
        stopPolling();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    startPolling();

    // Listen to local custom events dispatched across views
    const handleUpdate = () => refresh();
    window.addEventListener('tuntas:notification-updated', handleUpdate);

    return () => {
      stopPolling();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('tuntas:notification-updated', handleUpdate);
    };
  }, [refresh]);

  return { unreadCount, refresh };
}
