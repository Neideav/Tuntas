'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import {
  Search,
  SlidersHorizontal,
  Plus,
  Kanban as KanbanIcon,
  Table as TableIcon,
  List as ListIcon,
  Calendar as TimelineIcon,
  X,
  Trash2,
  Check,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import api, { getCachedData, extractApiErrorMessage } from '@/lib/api';
import { formatAppNumber } from '@/lib/locale';
import { normalizeLocaleCode } from '@/lib/i18n/languages';
import { showToast } from '@/components/ui/Toast';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Tabs } from '@/components/ui/Tabs';
import { EmptyState } from '@/components/ui/EmptyState';
import { TaskBoardSkeleton } from '@/components/ui/Skeleton';
import { KanbanView } from '@/components/tasks/KanbanView';
import { TableView } from '@/components/tasks/TableView';
import { ListView } from '@/components/tasks/ListView';
import { TimelinesView } from '@/components/tasks/TimelinesView';
import { Task, ProjectMilestoneItem, Subtask, TagItem } from '@/components/tasks/types';

export default function TasksPage() {
  const { t, i18n } = useTranslation();
  const activeLang = normalizeLocaleCode(i18n.language) ?? undefined;
  const searchParams = useSearchParams();
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [tasks, setTasks] = useState<Task[]>(() => getCachedData<Task[]>('/tasks') || []);
  const [loading, setLoading] = useState<boolean>(() => !getCachedData('/tasks'));
  const [viewMode, setViewMode] = useState<'kanban' | 'table' | 'list' | 'timelines'>('kanban');
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [availableTags, setAvailableTags] = useState<TagItem[]>([]);
  const [selectedTagFilter, setSelectedTagFilter] = useState<number | 'all'>('all');
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('tuntas_user');
      if (stored) {
        const u = JSON.parse(stored);
        if (u?.id) setCurrentUserId(u.id);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!searchParams) return;

    // View Mode sync from URL
    const v = searchParams.get('view');
    if (v === 'kanban' || v === 'table' || v === 'list' || v === 'timelines') {
      setViewMode(v);
    }

    // Action sync from URL (e.g. ?action=create&project_id=1)
    const act = searchParams.get('action');
    if (act === 'create') {
      setIsCreateOpen(true);
      const projId = searchParams.get('project_id');
      if (projId) setFormProjectId(projId);
      const statusParam = searchParams.get('status') as Task['status'] | null;
      if (statusParam && ['todo', 'in_progress', 'in_review', 'completed'].includes(statusParam)) {
        setFormStatus(statusParam);
      }
    }

    // Search query sync from URL
    const q = searchParams.get('q');
    if (q !== null) {
      setSearchQuery(q);
    }
  }, [searchParams]);

  // Bulk Selection State
  const [selectedTaskIds, setSelectedTaskIds] = useState<number[]>([]);
  const [isBulkLoading, setIsBulkLoading] = useState(false);

  // Referenced Resources for Dropdowns
  const [projectsList, setProjectsList] = useState<{ id: number; title: string }[]>([]);
  const [goalsList, setGoalsList] = useState<{ id: number; title: string }[]>([]);

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  // Form State (Create)
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formPriority, setFormPriority] = useState<Task['priority']>('medium');
  const [formStatus, setFormStatus] = useState<Task['status']>('todo');
  const [formDueDate, setFormDueDate] = useState('');
  const [formProjectId, setFormProjectId] = useState<string>('');
  const [formGoalId, setFormGoalId] = useState<string>('');
  const [formIsRecurring, setFormIsRecurring] = useState(false);
  const [formRecurrencePattern, setFormRecurrencePattern] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [formRequiresReport, setFormRequiresReport] = useState(false);
  const [formRequiresReview, setFormRequiresReview] = useState(false);
  const [formTags, setFormTags] = useState('');
  const [formSubtasks, setFormSubtasks] = useState<string[]>(['']);
  const [saving, setSaving] = useState(false);

  // Edit Task State
  const [taskEditTitle, setTaskEditTitle] = useState('');
  const [taskEditDescription, setTaskEditDescription] = useState('');
  const [taskEditPriority, setTaskEditPriority] = useState<Task['priority']>('medium');
  const [taskEditStatus, setTaskEditStatus] = useState<Task['status']>('todo');
  const [taskEditDueDate, setTaskEditDueDate] = useState('');
  const [taskEditProjectId, setTaskEditProjectId] = useState<string>('');
  const [taskEditGoalId, setTaskEditGoalId] = useState<string>('');
  const [taskEditDependencies, setTaskEditDependencies] = useState<number[]>([]);
  const [taskEditIsRecurring, setTaskEditIsRecurring] = useState(false);
  const [taskEditRecurrencePattern, setTaskEditRecurrencePattern] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [taskEditRequiresReport, setTaskEditRequiresReport] = useState(false);
  const [taskEditRequiresReview, setTaskEditRequiresReview] = useState(false);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [savingEditTask, setSavingEditTask] = useState(false);
  const [taskRelatedNotes, setTaskRelatedNotes] = useState<any[]>([]);
  const [taskRelatedReports, setTaskRelatedReports] = useState<any[]>([]);

  const openTaskDetail = async (task: Task) => {
    setSelectedTask(task);
    setTaskEditTitle(task.title);
    setTaskEditDescription(task.description || '');
    setTaskEditPriority(task.priority);
    setTaskEditStatus(task.status);
    setTaskEditDueDate(task.due_date ? task.due_date.split('T')[0] : '');
    setTaskEditProjectId(task.project_id ? String(task.project_id) : '');
    setTaskEditGoalId(task.goal_id ? String(task.goal_id) : '');
    setTaskEditDependencies(task.dependencies?.map((d) => d.id) || []);
    setTaskEditIsRecurring(!!task.is_recurring);
    setTaskEditRecurrencePattern(task.recurrence_pattern || 'daily');
    setTaskEditRequiresReport(!!task.requires_report);
    setTaskEditRequiresReview(!!task.requires_review);
    setNewSubtaskTitle('');

    // Fetch related notes & reports
    try {
      const [notesRes, reportsRes] = await Promise.allSettled([
        api.get('/notes', { params: { task_id: task.id } }),
        api.get('/reports', { params: { task_id: task.id } }),
      ]);
      if (notesRes.status === 'fulfilled' && notesRes.value.data?.success) {
        setTaskRelatedNotes(notesRes.value.data.data || []);
      } else {
        setTaskRelatedNotes([]);
      }
      if (reportsRes.status === 'fulfilled' && reportsRes.value.data?.success) {
        setTaskRelatedReports(reportsRes.value.data.data || []);
      } else {
        setTaskRelatedReports([]);
      }
    } catch {
      // silent
    }
  };

  const handleSaveTaskEdits = async () => {
    if (!selectedTask || !taskEditTitle.trim()) return;
    try {
      setSavingEditTask(true);
      const res = await api.put(`/tasks/${selectedTask.id}`, {
        title: taskEditTitle,
        description: taskEditDescription,
        priority: taskEditPriority,
        status: taskEditStatus,
        due_date: taskEditDueDate || null,
        project_id: taskEditProjectId ? Number(taskEditProjectId) : null,
        goal_id: taskEditGoalId ? Number(taskEditGoalId) : null,
        dependencies: taskEditDependencies,
        is_recurring: taskEditIsRecurring,
        recurrence_pattern: taskEditIsRecurring ? taskEditRecurrencePattern : null,
        requires_report: taskEditRequiresReport,
        requires_review: taskEditRequiresReview,
      });

      if (res.data?.success) {
        fetchTasks();
        setSelectedTask(null);
        showToast(t('tasks.toasts.updated'), 'success');
      }
    } catch (err: any) {
      showToast(extractApiErrorMessage(err, t('tasks.toasts.updateError')), 'error');
    } finally {
      setSavingEditTask(false);
    }
  };

  const handleAddModalSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask || !newSubtaskTitle.trim()) return;
    try {
      const res = await api.post(`/tasks/${selectedTask.id}/subtasks`, {
        title: newSubtaskTitle.trim(),
      });
      if (res.data?.success) {
        const added = res.data.data;
        const updatedSubs = [...(selectedTask.subtasks || []), added];
        const updatedTask = { ...selectedTask, subtasks: updatedSubs };
        setSelectedTask(updatedTask);
        setTasks((prev) => prev.map((t) => (t.id === selectedTask.id ? updatedTask : t)));
        setNewSubtaskTitle('');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteSubtask = async (subtaskId: number) => {
    if (!selectedTask) return;
    try {
      const res = await api.delete(`/subtasks/${subtaskId}`);
      if (res.data?.success) {
        const updatedSubs = (selectedTask.subtasks || []).filter((s) => s.id !== subtaskId);
        const updatedTask = { ...selectedTask, subtasks: updatedSubs };
        setSelectedTask(updatedTask);
        setTasks((prev) => prev.map((t) => (t.id === selectedTask.id ? updatedTask : t)));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const urlProjectId = searchParams?.get('project_id') || searchParams?.get('project');
  const urlCategoryId = searchParams?.get('category') || searchParams?.get('category_id');

  const fetchTasks = async (silent = false) => {
    try {
      if (!silent && tasks.length === 0) {
        setLoading(true);
      }
      const taskParams: Record<string, any> = { per_page: 200 };
      if (urlProjectId) taskParams.project_id = urlProjectId;
      if (urlCategoryId) taskParams.category_id = urlCategoryId;

      const [res, tagsRes, projRes, goalsRes] = await Promise.allSettled([
        api.get('/tasks', { params: taskParams }),
        api.get('/tags'),
        api.get('/projects'),
        api.get('/goals'),
      ]);

      if (res.status === 'fulfilled' && res.value.data?.success) {
        setTasks(res.value.data.data || []);
      }
      if (tagsRes.status === 'fulfilled' && tagsRes.value.data?.success) {
        setAvailableTags(tagsRes.value.data.data || []);
      }
      if (projRes.status === 'fulfilled' && projRes.value.data?.success) {
        setProjectsList(projRes.value.data.data || []);
      }
      if (goalsRes.status === 'fulfilled' && goalsRes.value.data?.success) {
        setGoalsList(goalsRes.value.data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const hasCache = !urlProjectId && !urlCategoryId && !!getCachedData('/tasks');
    fetchTasks(hasCache);
  }, [urlProjectId, urlCategoryId]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    try {
      setSaving(true);
      const filteredSubtasks = formSubtasks
        .filter((s) => s.trim().length > 0)
        .map((s) => ({ title: s.trim() }));

      const parsedTags = formTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await api.post('/tasks', {
        title: formTitle,
        description: formDescription,
        priority: formPriority,
        status: formStatus,
        due_date: formDueDate || null,
        project_id: formProjectId ? Number(formProjectId) : null,
        goal_id: formGoalId ? Number(formGoalId) : null,
        is_recurring: formIsRecurring,
        recurrence_pattern: formIsRecurring ? formRecurrencePattern : null,
        requires_report: formRequiresReport,
        requires_review: formRequiresReview,
        subtasks: filteredSubtasks,
        tags: parsedTags,
      });

      if (res.data?.success) {
        setIsCreateOpen(false);
        setFormTitle('');
        setFormDescription('');
        setFormPriority('medium');
        setFormStatus('todo');
        setFormDueDate('');
        setFormProjectId('');
        setFormGoalId('');
        setFormIsRecurring(false);
        setFormRequiresReport(false);
        setFormRequiresReview(false);
        setFormTags('');
        setFormSubtasks(['']);
        fetchTasks();
        showToast(t('tasks.toasts.created'), 'success');
      }
    } catch (err: any) {
      showToast(extractApiErrorMessage(err, t('tasks.toasts.createError')), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSubtask = async (subtask: Subtask, task: Task) => {
    try {
      const res = await api.patch(`/subtasks/${subtask.id}/toggle`);
      if (res.data?.success) {
        const updatedTask = {
          ...task,
          subtasks: task.subtasks?.map((s) =>
            s.id === subtask.id ? { ...s, is_completed: !s.is_completed } : s
          ),
        };
        setTasks((prev) => prev.map((t) => (t.id === task.id ? updatedTask : t)));
        if (selectedTask?.id === task.id) {
          setSelectedTask(updatedTask);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Drag-and-drop status update with optimistic sync
  const handleDropStatus = async (taskId: number, newStatus: Task['status']) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask || targetTask.status === newStatus) return;

    if (newStatus === 'completed' && targetTask.dependencies?.some((d) => d.status !== 'completed')) {
      showToast(t('tasks.toasts.blockedPrereq'), 'warning');
      return;
    }

    const previousStatus = targetTask.status;
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
    );

    try {
      const res = await api.put(`/tasks/${taskId}`, { status: newStatus });
      if (!res.data?.success) {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, status: previousStatus } : t))
        );
      }
    } catch (err: any) {
      showToast(extractApiErrorMessage(err, t('tasks.toasts.moveError')), 'error');
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status: previousStatus } : t))
      );
    }
  };

  const handleQuickToggleTask = async (task: Task) => {
    const newStatus: Task['status'] = task.status === 'completed' ? 'todo' : 'completed';

    if (newStatus === 'completed' && task.dependencies?.some((d) => d.status !== 'completed')) {
      showToast(t('tasks.toasts.blockedPrereq'), 'warning');
      return;
    }

    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: newStatus } : t))
    );
    try {
      const res = await api.patch(`/tasks/${task.id}/toggle`);
      if (!res.data?.success) {
        setTasks((prev) =>
          prev.map((t) => (t.id === task.id ? { ...t, status: task.status } : t))
        );
      }
    } catch (err: any) {
      showToast(extractApiErrorMessage(err, t('tasks.toasts.statusError')), 'error');
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, status: task.status } : t))
      );
    }
  };

  const handleUpdateTask = async (taskId: number, updates: Partial<Task>) => {
    const prevTask = tasks.find((t) => t.id === taskId);
    if (!prevTask) return;

    // Optimistic local update
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, ...updates } : t))
    );

    try {
      const res = await api.put(`/tasks/${taskId}`, updates);
      if (res.data?.success && res.data.data) {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, ...res.data.data } : t))
        );
      } else {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? prevTask : t))
        );
      }
    } catch (err: any) {
      showToast(extractApiErrorMessage(err, t('tasks.toasts.genericUpdateError')), 'error');
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? prevTask : t))
      );
    }
  };

  const handleUpdateTaskDates = async (taskId: number, startDate: string, dueDate: string) => {
    await handleUpdateTask(taskId, { start_date: startDate, due_date: dueDate });
    showToast(t('tasks.toasts.scheduleUpdated'), 'success');
  };

  const handleQuickAddTask = async (defaults?: Partial<Task>) => {
    const effectiveProjectId = defaults?.project_id ?? (urlProjectId ? Number(urlProjectId) : undefined);
    if (defaults?.title) {
      try {
        const payload: any = {
          title: defaults.title,
          status: defaults.status || 'todo',
          priority: defaults.priority || 'medium',
        };
        if (effectiveProjectId) payload.project_id = effectiveProjectId;
        const res = await api.post('/tasks', payload);
        if (res.data?.success && res.data.data) {
          setTasks((prev) => [res.data.data, ...prev]);
          showToast(t('tasks.toasts.quickCreated'), 'success');
          return;
        }
      } catch {
        // Fallback to modal
      }
    }

    setIsCreateOpen(true);
    if (defaults?.status) setFormStatus(defaults.status);
    if (defaults?.priority) setFormPriority(defaults.priority);
    if (effectiveProjectId) setFormProjectId(String(effectiveProjectId));
    if (defaults?.title) setFormTitle(defaults.title);
  };

  const handleDeleteTask = async (taskId: number) => {
    if (!confirm(t('tasks.toasts.deleteConfirm'))) return;
    try {
      await api.delete(`/tasks/${taskId}`);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      if (selectedTask?.id === taskId) {
        setSelectedTask(null);
      }
      showToast(t('tasks.toasts.deleted'), 'info');
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('tasks.toasts.deleteError')), 'error');
      console.error(err);
    }
  };

  // Bulk actions processor (status, priority, delete)
  const handleBulkAction = async (
    action: 'status' | 'priority' | 'delete',
    value?: string,
    targetIds?: number[]
  ) => {
    const ids = targetIds || selectedTaskIds;
    if (ids.length === 0) return;
    if (action === 'delete' && !confirm(t('tasks.toasts.bulkDeleteConfirm', { count: ids.length }))) return;

    try {
      setIsBulkLoading(true);
      const payload: any = {
        action,
        task_ids: ids,
      };
      if (action === 'status') payload.status = value;
      if (action === 'priority') payload.priority = value;

      const res = await api.post('/tasks/bulk', payload);

      if (res.data?.success) {
        const succeeded: number[] = res.data?.succeeded_ids || ids;
        if (action === 'delete') {
          setTasks((prev) => prev.filter((t) => !succeeded.includes(t.id)));
        } else if (action === 'status' && value) {
          setTasks((prev) =>
            prev.map((t) =>
              succeeded.includes(t.id) ? { ...t, status: value as any } : t
            )
          );
        } else if (action === 'priority' && value) {
          setTasks((prev) =>
            prev.map((t) =>
              succeeded.includes(t.id) ? { ...t, priority: value as any } : t
            )
          );
        }
        if (res.data?.failures && res.data.failures.length > 0) {
          const firstFail = res.data.failures[0];
          showToast(
            t('tasks.toasts.bulkPartial', {
              succeeded: res.data.affected_count || 0,
              failed: res.data.failures.length,
              reason: firstFail.reason,
            }),
            'warning'
          );
        } else {
          showToast(res.data?.message || t('tasks.toasts.bulkSuccess'), 'success');
        }
        setSelectedTaskIds([]);
        fetchTasks();
      }
    } catch (err: any) {
      showToast(extractApiErrorMessage(err, t('tasks.toasts.bulkError')), 'error');
    } finally {
      setIsBulkLoading(false);
    }
  };

  const toggleSelectTask = (taskId: number) => {
    setSelectedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const toggleSelectAll = () => {
    if (selectedTaskIds.length === filteredTasks.length) {
      setSelectedTaskIds([]);
    } else {
      setSelectedTaskIds(filteredTasks.map((t) => t.id));
    }
  };

  const milestones: ProjectMilestoneItem[] = useMemo(() => {
    const list: ProjectMilestoneItem[] = [];
    projectsList.forEach((p: any) => {
      if (urlProjectId && p.id !== Number(urlProjectId)) return;
      if (p.milestones && Array.isArray(p.milestones)) {
        p.milestones.forEach((m: any) => {
          list.push({
            id: m.id,
            project_id: p.id,
            title: m.title,
            due_date: m.due_date,
            is_completed: !!m.is_completed,
            order: m.order,
          });
        });
      }
    });
    return list;
  }, [projectsList, urlProjectId]);

  const filteredTasks = useMemo(() => {
    const urlFilter = searchParams?.get('filter');

    return tasks.filter((task) => {
      const matchesSearch =
        searchQuery === '' ||
        task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.description?.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesPriority = priorityFilter === 'all' || task.priority === priorityFilter;
      const matchesTag =
        selectedTagFilter === 'all' ||
        task.tags?.some((t) => t.id === selectedTagFilter);

      const matchesProject = !urlProjectId || task.project_id === Number(urlProjectId);
      const matchesCategory = !urlCategoryId || task.category_id === Number(urlCategoryId);
      const matchesMy =
        urlFilter !== 'my' ||
        (currentUserId !== null && (task.assigned_to === currentUserId || (task as any).user_id === currentUserId));

      return matchesSearch && matchesPriority && matchesTag && matchesProject && matchesCategory && matchesMy;
    });
  }, [tasks, searchQuery, priorityFilter, selectedTagFilter, searchParams, currentUserId, urlProjectId, urlCategoryId]);

  const timelineBuckets = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const nextWeekEnd = new Date(todayEnd.getTime() + 7 * 24 * 60 * 60 * 1000);

    const overdue: Task[] = [];
    const today: Task[] = [];
    const thisWeek: Task[] = [];
    const later: Task[] = [];
    const noDate: Task[] = [];

    filteredTasks.forEach((task) => {
      if (!task.due_date) {
        noDate.push(task);
        return;
      }
      const due = new Date(task.due_date);
      if (due < todayStart && task.status !== 'completed') {
        overdue.push(task);
      } else if (due >= todayStart && due <= todayEnd) {
        today.push(task);
      } else if (due > todayEnd && due <= nextWeekEnd) {
        thisWeek.push(task);
      } else {
        later.push(task);
      }
    });

    return [
      { id: 'overdue', label: t('tasks.buckets.overdue'), color: 'bg-rose-500', badgeBg: 'bg-rose-50 text-rose-700 border-rose-200', tasks: overdue },
      { id: 'today', label: t('tasks.buckets.today'), color: 'bg-neutral-900 text-white', badgeBg: 'bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border-neutral-300 dark:border-neutral-700', tasks: today },
      { id: 'thisWeek', label: t('tasks.buckets.thisWeek'), color: 'bg-amber-500', badgeBg: 'bg-amber-50 text-amber-700 border-amber-200', tasks: thisWeek },
      { id: 'later', label: t('tasks.buckets.later'), color: 'bg-emerald-500', badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200', tasks: later },
      { id: 'noDate', label: t('tasks.buckets.noDate'), color: 'bg-neutral-400', badgeBg: 'bg-neutral-50 dark:bg-neutral-800/30 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800', tasks: noDate },
    ].filter((b) => b.tasks.length > 0);
  }, [filteredTasks, t]);

  const viewTabs = [
    { id: 'kanban', label: t('tasks.tabs.kanban'), icon: <KanbanIcon className="h-4 w-4" /> },
    { id: 'table', label: t('tasks.tabs.table'), icon: <TableIcon className="h-4 w-4" /> },
    { id: 'list', label: t('tasks.tabs.list'), icon: <ListIcon className="h-4 w-4" /> },
    { id: 'timelines', label: t('tasks.tabs.timelines'), icon: <TimelineIcon className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-6">
      {/* Search and Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Full-width Search Input */}
        <div className="relative flex-1">
          <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
          <input
            type="text"
            placeholder={t('tasks.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-11 ps-10 pe-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-surface text-sm text-foreground placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-neutral-900 dark:focus:border-white focus:ring-1 focus:ring-neutral-400 shadow-2xs transition"
          />
        </div>

        {/* Filter and New Task Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className={`h-11 px-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-surface text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-surface-elevated shadow-2xs flex items-center gap-2 cursor-pointer transition ${
                priorityFilter !== 'all' || selectedTagFilter !== 'all'
                  ? 'border-neutral-900 dark:border-white text-foreground bg-neutral-100 dark:bg-neutral-800 font-bold'
                  : ''
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-neutral-500 dark:text-neutral-400" />
              <span>{t('tasks.filterButton')}</span>
              {(priorityFilter !== 'all' || selectedTagFilter !== 'all') && (
                <span className="h-2 w-2 rounded-full bg-neutral-900 dark:bg-white" />
              )}
            </button>

            {/* Filter Popover */}
            <AnimatePresence>
              {isFilterOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                  className="absolute end-0 top-full mt-2 w-72 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-surface-elevated p-4 shadow-xl z-50 space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2">
                    <span className="text-xs font-bold text-foreground">{t('tasks.filterPopover.title')}</span>
                    {(priorityFilter !== 'all' || selectedTagFilter !== 'all') && (
                      <button
                        onClick={() => {
                          setPriorityFilter('all');
                          setSelectedTagFilter('all');
                        }}
                        className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 hover:text-black cursor-pointer"
                      >
                        {t('tasks.filterPopover.reset')}
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider block mb-1.5">
                      {t('tasks.filterPopover.priority')}
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {['all', 'urgent', 'high', 'medium', 'low'].map((p) => (
                        <button
                          key={p}
                          onClick={() => setPriorityFilter(p)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold text-start transition cursor-pointer ${
                            priorityFilter === p
                              ? 'bg-neutral-900 text-white font-bold shadow-xs'
                              : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:bg-neutral-800'
                          }`}
                        >
                          {p === 'all' ? t('tasks.filterPopover.allPriorities') : t(`workspace.priority.${p}`)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {availableTags.length > 0 && (
                    <div>
                      <label className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider block mb-1.5">
                        {t('tasks.filterPopover.tags')}
                      </label>
                      <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                        <button
                          onClick={() => setSelectedTagFilter('all')}
                          className={`px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                            selectedTagFilter === 'all'
                              ? 'bg-neutral-900 text-white font-bold'
                              : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:bg-neutral-700'
                          }`}
                        >
                          {t('tasks.filterPopover.allTags')}
                        </button>
                        {availableTags.map((t) => (
                          <button
                            key={t.id}
                            onClick={() => setSelectedTagFilter(t.id)}
                            className={`px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                              selectedTagFilter === t.id
                                ? 'bg-neutral-900 text-white font-bold'
                                : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:bg-neutral-700'
                            }`}
                          >
                            #{t.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            onClick={() => {
              if (urlProjectId) setFormProjectId(urlProjectId);
              setIsCreateOpen(true);
            }}
            className="h-11 px-5 rounded-xl bg-[#19191D] hover:bg-black active:bg-[#111113] text-white font-semibold text-sm shadow-xs hover:shadow-sm flex items-center gap-2 transition cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{t('tasks.newTask')}</span>
          </button>
        </div>
      </div>

      {/* View Switcher Tabs */}
      <Tabs
        tabs={viewTabs}
        activeTab={viewMode}
        onChange={(id) => setViewMode(id as any)}
        className="pt-1"
      />

      {/* Main Content Area */}
      {loading && tasks.length === 0 ? (
        <TaskBoardSkeleton />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          title={t('tasks.empty.title')}
          description={t('tasks.empty.description')}
          actionLabel={t('tasks.empty.action')}
          onAction={() => {
            if (urlProjectId) setFormProjectId(urlProjectId);
            setIsCreateOpen(true);
          }}
        />
      ) : viewMode === 'kanban' ? (
        <KanbanView
          tasks={filteredTasks}
          onUpdateTaskStatus={handleDropStatus}
          onOpenTaskDetail={openTaskDetail}
          onQuickAddTask={(status, title) => handleQuickAddTask({ status, title })}
          onDeleteTask={handleDeleteTask}
        />
      ) : viewMode === 'table' ? (
        <TableView
          tasks={filteredTasks}
          onUpdateTask={handleUpdateTask}
          onOpenTaskDetail={openTaskDetail}
          onQuickAddTask={handleQuickAddTask}
          onDeleteTask={handleDeleteTask}
          onBulkAction={handleBulkAction}
        />
      ) : viewMode === 'list' ? (
        <ListView
          tasks={filteredTasks}
          onToggleTask={handleQuickToggleTask}
          onOpenTaskDetail={openTaskDetail}
          onQuickAddTask={handleQuickAddTask}
          onDeleteTask={handleDeleteTask}
          onRefreshTasks={fetchTasks}
        />
      ) : (
        <TimelinesView
          tasks={filteredTasks}
          milestones={milestones}
          onUpdateTaskDates={handleUpdateTaskDates}
          onOpenTaskDetail={openTaskDetail}
          onQuickAddTask={handleQuickAddTask}
        />
      )}

      {/* Floating Bulk Action Bar */}
      <AnimatePresence>
        {selectedTaskIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 z-50 flex items-center gap-3 bg-neutral-900 text-white px-5 py-3 rounded-2xl shadow-2xl border border-neutral-700 text-xs font-semibold"
          >
            <span className="font-bold text-neutral-300 dark:text-neutral-600">
              {t('tasks.bulk.selected', {
                count: selectedTaskIds.length,
              })}
            </span>
            <div className="h-4 w-px bg-neutral-700" />
            <button
              onClick={() => handleBulkAction('status', 'completed')}
              disabled={isBulkLoading}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition cursor-pointer flex items-center gap-1.5"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{t('tasks.bulk.markComplete')}</span>
            </button>
            <button
              onClick={() => handleBulkAction('delete')}
              disabled={isBulkLoading}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold transition cursor-pointer flex items-center gap-1.5"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('tasks.bulk.delete')}</span>
            </button>
            <button
              onClick={() => setSelectedTaskIds([])}
              aria-label={t('tasks.bulk.clearAria')}
              className="px-2 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-400 dark:text-neutral-500 hover:text-white transition cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CREATE TASK MODAL */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title={t('tasks.createModal.title')}
        maxWidth="lg"
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          <Input
            label={t('tasks.createModal.taskTitleLabel')}
            placeholder={t('tasks.createModal.taskTitlePlaceholder')}
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
            required
          />

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              {t('tasks.createModal.descriptionLabel')}
            </label>
            <textarea
              rows={3}
              placeholder={t('tasks.createModal.descriptionPlaceholder')}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none focus:ring-2 focus:ring-neutral-100 dark:ring-neutral-800"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('tasks.createModal.priorityLabel')}
              </label>
              <select
                value={formPriority}
                onChange={(e) => setFormPriority(e.target.value as any)}
                className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
              >
                <option value="low">{t('workspace.priority.low')}</option>
                <option value="medium">{t('workspace.priority.medium')}</option>
                <option value="high">{t('workspace.priority.high')}</option>
                <option value="urgent">{t('workspace.priority.urgent')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('tasks.createModal.statusLabel')}
              </label>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as any)}
                className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
              >
                <option value="todo">{t('workspace.status.todo')}</option>
                <option value="in_progress">{t('workspace.status.in_progress')}</option>
                <option value="in_review">{t('workspace.status.in_review')}</option>
                <option value="completed">{t('workspace.status.completed')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('tasks.createModal.projectLabel')}
              </label>
              <select
                value={formProjectId}
                onChange={(e) => setFormProjectId(e.target.value)}
                className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
              >
                <option value="">{t('tasks.createModal.noProject')}</option>
                {projectsList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('tasks.createModal.goalLabel')}
              </label>
              <select
                value={formGoalId}
                onChange={(e) => setFormGoalId(e.target.value)}
                className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
              >
                <option value="">{t('tasks.createModal.noGoal')}</option>
                {goalsList.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Input
            label={t('tasks.createModal.dueDateLabel')}
            type="date"
            value={formDueDate}
            onChange={(e) => setFormDueDate(e.target.value)}
          />

          {/* Recurrence Toggle */}
          <div className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                <RefreshCw className="h-3.5 w-3.5 text-neutral-500 dark:text-neutral-400" /> {t('tasks.createModal.recurrenceTitle')}
              </span>
              <input
                type="checkbox"
                checked={formIsRecurring}
                onChange={(e) => setFormIsRecurring(e.target.checked)}
                className="h-4 w-4 rounded border-neutral-300 dark:border-neutral-700 text-foreground focus:ring-neutral-900 dark:ring-white cursor-pointer"
              />
            </div>
            {formIsRecurring && (
              <div className="flex items-center gap-2 pt-1">
                <label className="text-xs text-neutral-600 dark:text-neutral-400 font-medium">{t('tasks.createModal.repeatPattern')}</label>
                <select
                  value={formRecurrencePattern}
                  onChange={(e) => setFormRecurrencePattern(e.target.value as any)}
                  className="h-8 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-surface text-foreground px-2 text-xs font-semibold"
                >
                  <option value="daily">{t('workspace.recurrence.daily')}</option>
                  <option value="weekly">{t('workspace.recurrence.weekly')}</option>
                  <option value="monthly">{t('workspace.recurrence.monthly')}</option>
                </select>
              </div>
            )}
          </div>

          {/* Completion Requirement Gatekeeping */}
          <div className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 space-y-2">
            <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 block">{t('tasks.createModal.criteriaTitle')}</span>
            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formRequiresReport}
                  onChange={(e) => setFormRequiresReport(e.target.checked)}
                  className="h-4 w-4 rounded border-neutral-300 dark:border-neutral-700 text-foreground focus:ring-neutral-900 dark:ring-white cursor-pointer"
                />
                <span className="text-xs text-neutral-700 dark:text-neutral-300">{t('tasks.createModal.requiresReport')}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formRequiresReview}
                  onChange={(e) => setFormRequiresReview(e.target.checked)}
                  className="h-4 w-4 rounded border-neutral-300 dark:border-neutral-700 text-foreground focus:ring-neutral-900 dark:ring-white cursor-pointer"
                />
                <span className="text-xs text-neutral-700 dark:text-neutral-300">{t('tasks.createModal.requiresReview')}</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              {t('tasks.createModal.tagsLabel')}
            </label>
            <Input
              placeholder={t('tasks.createModal.tagsPlaceholder')}
              value={formTags}
              onChange={(e) => setFormTags(e.target.value)}
            />
          </div>

          {/* Subtasks Builder */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">
                {t('tasks.createModal.subtasksLabel')}
              </label>
              <button
                type="button"
                onClick={() => setFormSubtasks([...formSubtasks, ''])}
                className="text-xs font-bold text-neutral-800 dark:text-neutral-200 hover:text-black flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3 w-3" /> {t('tasks.createModal.addItem')}
              </button>
            </div>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {formSubtasks.map((sub, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    placeholder={t('tasks.createModal.subtaskPlaceholder', { index: idx + 1 })}
                    value={sub}
                    onChange={(e) => {
                      const updated = [...formSubtasks];
                      updated[idx] = e.target.value;
                      setFormSubtasks(updated);
                    }}
                  />
                  {formSubtasks.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setFormSubtasks(formSubtasks.filter((_, i) => i !== idx))}
                      aria-label={t('tasks.createModal.removeSubtaskAria')}
                      className="text-neutral-400 dark:text-neutral-500 hover:text-rose-500 p-1"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-neutral-200 dark:border-neutral-800">
            <Button variant="secondary" onClick={() => setIsCreateOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={saving} className="bg-neutral-900 text-white hover:bg-black">
              {t('tasks.createModal.submit')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* TASK DETAIL / EDIT MODAL */}
      {selectedTask && (
        <Modal
          isOpen={!!selectedTask}
          onClose={() => setSelectedTask(null)}
          title={t('tasks.detailModal.title')}
          maxWidth="lg"
        >
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider mb-1">
                {t('tasks.detailModal.titleLabel')}
              </label>
              <Input
                value={taskEditTitle}
                onChange={(e) => setTaskEditTitle(e.target.value)}
                placeholder={t('tasks.detailModal.titlePlaceholder')}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider mb-1">
                {t('tasks.detailModal.descriptionLabel')}
              </label>
              <textarea
                rows={3}
                value={taskEditDescription}
                onChange={(e) => setTaskEditDescription(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none focus:ring-2 focus:ring-neutral-100 dark:ring-neutral-800"
                placeholder={t('tasks.detailModal.descriptionPlaceholder')}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider mb-1">
                  {t('tasks.detailModal.statusLabel')}
                </label>
                <select
                  value={taskEditStatus}
                  onChange={(e) => setTaskEditStatus(e.target.value as any)}
                  className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-xs font-semibold focus:border-neutral-900 dark:border-white focus:outline-none"
                >
                  <option value="todo">{t('workspace.status.todo')}</option>
                  <option value="in_progress">{t('workspace.status.in_progress')}</option>
                  <option value="in_review">{t('workspace.status.in_review')}</option>
                  <option value="completed">{t('workspace.status.completed')}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider mb-1">
                  {t('tasks.detailModal.priorityLabel')}
                </label>
                <select
                  value={taskEditPriority}
                  onChange={(e) => setTaskEditPriority(e.target.value as any)}
                  className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-xs font-semibold focus:border-neutral-900 dark:border-white focus:outline-none"
                >
                  <option value="low">{t('workspace.priority.low')}</option>
                  <option value="medium">{t('workspace.priority.medium')}</option>
                  <option value="high">{t('workspace.priority.high')}</option>
                  <option value="urgent">{t('workspace.priority.urgent')}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider mb-1">
                  {t('tasks.detailModal.projectLabel')}
                </label>
                <select
                  value={taskEditProjectId}
                  onChange={(e) => setTaskEditProjectId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-xs font-semibold focus:border-neutral-900 dark:border-white focus:outline-none"
                >
                  <option value="">{t('tasks.detailModal.noProject')}</option>
                  {projectsList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider mb-1">
                  {t('tasks.detailModal.goalLabel')}
                </label>
                <select
                  value={taskEditGoalId}
                  onChange={(e) => setTaskEditGoalId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-xs font-semibold focus:border-neutral-900 dark:border-white focus:outline-none"
                >
                  <option value="">{t('tasks.detailModal.noGoal')}</option>
                  {goalsList.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <Input
              label={t('tasks.detailModal.dueDateLabel')}
              type="date"
              value={taskEditDueDate}
              onChange={(e) => setTaskEditDueDate(e.target.value)}
            />

            {/* Report Gatekeeping / Approval Requirements Toggle */}
            <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={taskEditRequiresReport}
                  onChange={(e) => setTaskEditRequiresReport(e.target.checked)}
                  className="h-4 w-4 rounded text-foreground focus:ring-neutral-900 dark:ring-white cursor-pointer"
                />
                <div>
                  <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200">{t('tasks.detailModal.requiresReportTitle')}</span>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{t('tasks.detailModal.requiresReportDesc')}</p>
                </div>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={taskEditRequiresReview}
                  onChange={(e) => setTaskEditRequiresReview(e.target.checked)}
                  className="h-4 w-4 rounded text-foreground focus:ring-neutral-900 dark:ring-white cursor-pointer"
                />
                <div>
                  <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200">{t('tasks.detailModal.requiresReviewTitle')}</span>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{t('tasks.detailModal.requiresReviewDesc')}</p>
                </div>
              </label>
            </div>

            {/* Related Notes & Reports Section */}
            <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">
                  {t('tasks.detailModal.linkedNotes', {
                    count: formatAppNumber(taskRelatedNotes.length, undefined, activeLang),
                  })}
                </label>
                <Link
                  href={`/notes?task_id=${selectedTask.id}`}
                  className="text-[11px] font-semibold text-neutral-900 dark:text-white hover:underline inline-flex items-center gap-0.5"
                >
                  {t('tasks.detailModal.openNotes')} <ExternalLink className="h-2.5 w-2.5 rtl:-scale-x-100" />
                </Link>
              </div>
              {taskRelatedNotes.length > 0 ? (
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {taskRelatedNotes.map((n) => (
                    <div key={n.id} className="p-2 rounded-xl bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800/60 flex items-center justify-between text-xs">
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200 truncate">{n.title}</span>
                      <span className="text-[10px] text-neutral-400 dark:text-neutral-500 capitalize">{n.status}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-neutral-400 dark:text-neutral-500 italic">{t('tasks.detailModal.noNotes')}</p>
              )}

              <div className="flex items-center justify-between pt-2">
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">
                  {t('tasks.detailModal.workReports', {
                    count: formatAppNumber(taskRelatedReports.length, undefined, activeLang),
                  })}
                </label>
                <Link
                  href={`/reports?task_id=${selectedTask.id}`}
                  className="text-[11px] font-semibold text-neutral-900 dark:text-white hover:underline inline-flex items-center gap-0.5"
                >
                  {t('tasks.detailModal.openReports')} <ExternalLink className="h-2.5 w-2.5 rtl:-scale-x-100" />
                </Link>
              </div>
              {taskRelatedReports.length > 0 ? (
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {taskRelatedReports.map((r) => (
                    <div key={r.id} className="p-2 rounded-xl bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800/60 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-neutral-800 dark:text-neutral-200 truncate">{r.title}</p>
                        <p className="text-[10px] text-neutral-400 dark:text-neutral-500">
                          {t('tasks.detailModal.reportVersion', {
                            version: formatAppNumber(r.version || 1, undefined, activeLang),
                          })}
                        </p>
                      </div>
                      <Badge variant={r.status}>{r.status}</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-neutral-400 dark:text-neutral-500 italic">{t('tasks.detailModal.noReports')}</p>
              )}
            </div>

            {/* Subtasks Section */}
            <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800">
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-2">
                {t('tasks.detailModal.subtasksHeading', {
                  completed: selectedTask.subtasks?.filter((s) => s.is_completed).length || 0,
                  total: selectedTask.subtasks?.length || 0,
                })}
              </label>

              <div className="space-y-1.5 max-h-44 overflow-y-auto mb-3">
                {selectedTask.subtasks && selectedTask.subtasks.length > 0 ? (
                  selectedTask.subtasks.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between p-2 rounded-xl bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800/60"
                    >
                      <label className="flex items-center gap-2 text-xs font-medium text-neutral-800 dark:text-neutral-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sub.is_completed}
                          onChange={() => handleToggleSubtask(sub, selectedTask)}
                          className="h-4 w-4 rounded text-foreground focus:ring-neutral-900 dark:ring-white cursor-pointer"
                        />
                        <span className={sub.is_completed ? 'line-through text-neutral-400 dark:text-neutral-500' : ''}>
                          {sub.title}
                        </span>
                      </label>
                      <button
                        onClick={() => handleDeleteSubtask(sub.id)}
                        className="text-neutral-400 dark:text-neutral-500 hover:text-red-500 p-0.5"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-neutral-400 dark:text-neutral-500 italic">{t('tasks.detailModal.noSubtasks')}</p>
                )}
              </div>

              <form onSubmit={handleAddModalSubtask} className="flex gap-2">
                <input
                  type="text"
                  placeholder={t('tasks.detailModal.addSubtaskPlaceholder')}
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  className="flex-1 h-9 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs focus:border-neutral-900 dark:border-white focus:outline-none"
                />
                <Button size="sm" type="submit" className="bg-neutral-900 text-white hover:bg-black">
                  {t('tasks.detailModal.addSubtaskButton')}
                </Button>
              </form>
            </div>

            <div className="flex justify-between items-center pt-4 border-t border-neutral-200 dark:border-neutral-800">
              <Button
                variant="outline"
                onClick={() => handleDeleteTask(selectedTask.id)}
                className="text-rose-600 hover:bg-rose-50 border-rose-200"
              >
                {t('tasks.detailModal.deleteTask')}
              </Button>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setSelectedTask(null)}>
                  {t('common.close')}
                </Button>
                <Button
                  onClick={handleSaveTaskEdits}
                  loading={savingEditTask}
                  className="bg-neutral-900 text-white hover:bg-black"
                >
                  {t('tasks.detailModal.saveChanges')}
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
