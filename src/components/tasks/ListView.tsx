'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Calendar,
  Check,
  ChevronDown,
  Plus,
  Trash2,
  ChevronsUpDown,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Task, Subtask } from './types';
import api from '@/lib/api';
import { showToast } from '@/components/ui/Toast';
import { formatAppDate, formatAppNumber } from '@/lib/locale';
import { normalizeLocaleCode } from '@/lib/i18n/languages';

interface ListViewProps {
  tasks: Task[];
  onToggleTask: (task: Task) => Promise<void>;
  onOpenTaskDetail: (task: Task) => void;
  onQuickAddTask: (defaults?: Partial<Task>) => void;
  onDeleteTask: (taskId: number) => void;
  onRefreshTasks: () => void;
}

export function ListView({
  tasks,
  onToggleTask,
  onOpenTaskDetail,
  onQuickAddTask,
  onDeleteTask,
  onRefreshTasks,
}: ListViewProps) {
  const { t, i18n } = useTranslation();
  const activeLang = normalizeLocaleCode(i18n.language) ?? undefined;
  const [expandedTaskIds, setExpandedTaskIds] = useState<number[]>(() =>
    tasks.filter((t) => (t.subtasks?.length || 0) > 0).map((t) => t.id)
  );
  const [addingSubtaskForId, setAddingSubtaskForId] = useState<number | null>(null);
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [isSubmittingSubtask, setIsSubmittingSubtask] = useState(false);
  const [newParentTitle, setNewParentTitle] = useState('');
  const [isAddingParent, setIsAddingParent] = useState(false);

  // Toggle expand/collapse for a specific parent task
  const toggleTaskExpand = (taskId: number) => {
    setExpandedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  // Expand / collapse all
  const toggleAllExpand = () => {
    if (expandedTaskIds.length > 0) {
      setExpandedTaskIds([]);
    } else {
      setExpandedTaskIds(tasks.map((t) => t.id));
    }
  };

  // Toggle subtask completion directly via API
  const handleToggleSubtask = async (e: React.MouseEvent, subtask: Subtask) => {
    e.stopPropagation();
    try {
      await api.patch(`/subtasks/${subtask.id}/toggle`);
      onRefreshTasks();
    } catch {
      showToast(t('tasks.list.toasts.subtaskToggleError'), 'error');
    }
  };

  // Delete subtask directly via API
  const handleDeleteSubtask = async (e: React.MouseEvent, subtaskId: number) => {
    e.stopPropagation();
    try {
      await api.delete(`/subtasks/${subtaskId}`);
      showToast(t('tasks.list.toasts.subtaskDeleted'), 'success');
      onRefreshTasks();
    } catch {
      showToast(t('tasks.list.toasts.subtaskDeleteError'), 'error');
    }
  };

  // Create new subtask inline
  const handleCreateSubtask = async (taskId: number) => {
    const trimmed = subtaskTitle.trim();
    if (!trimmed) {
      setAddingSubtaskForId(null);
      return;
    }

    setIsSubmittingSubtask(true);
    try {
      await api.post(`/tasks/${taskId}/subtasks`, { title: trimmed });
      setSubtaskTitle('');
      setAddingSubtaskForId(null);
      if (!expandedTaskIds.includes(taskId)) {
        setExpandedTaskIds((prev) => [...prev, taskId]);
      }
      onRefreshTasks();
      showToast(t('tasks.list.toasts.subtaskAdded'), 'success');
    } catch {
      showToast(t('tasks.list.toasts.subtaskAddError'), 'error');
    } finally {
      setIsSubmittingSubtask(false);
    }
  };

  // Priority ring color mapping matching Image 2
  const getPriorityRingColor = (priority: Task['priority']) => {
    switch (priority) {
      case 'urgent':
      case 'high':
        return 'border-rose-500 text-rose-500';
      case 'medium':
        return 'border-amber-500 text-amber-500';
      case 'low':
        return 'border-yellow-500 text-yellow-500';
      default:
        return 'border-neutral-400 text-neutral-400';
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Header matching Image 2 e.g. "All Tasks (6)" */}
      <div className="flex items-center justify-between px-2 pt-1 pb-2">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-extrabold text-foreground tracking-tight">
            {t('tasks.list.allTasks', { count: formatAppNumber(tasks.length, undefined, activeLang) })}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleAllExpand}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-semibold text-muted-foreground hover:text-foreground transition cursor-pointer"
          >
            <ChevronsUpDown className="h-3.5 w-3.5" />
            <span>
              {expandedTaskIds.length > 0 ? t('tasks.list.collapseAll') : t('tasks.list.expandAll')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddingParent(true)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>{t('tasks.list.addTask')}</span>
          </button>
        </div>
      </div>

      {/* Quick Add Top Bar */}
      {isAddingParent && (
        <div className="p-3 rounded-2xl bg-card border border-blue-500 shadow-sm flex items-center gap-2">
          <input
            type="text"
            autoFocus
            placeholder={t('tasks.list.quickAddPlaceholder')}
            value={newParentTitle}
            onChange={(e) => setNewParentTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newParentTitle.trim()) {
                onQuickAddTask({ title: newParentTitle.trim() });
                setNewParentTitle('');
                setIsAddingParent(false);
              }
              if (e.key === 'Escape') setIsAddingParent(false);
            }}
            className="flex-1 text-xs font-semibold bg-transparent border-none outline-none text-foreground placeholder:text-muted-foreground"
          />
          <button
            type="button"
            onClick={() => {
              if (newParentTitle.trim()) {
                onQuickAddTask({ title: newParentTitle.trim() });
                setNewParentTitle('');
                setIsAddingParent(false);
              }
            }}
            className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 cursor-pointer"
          >
            {t('common.save')}
          </button>
          <button
            type="button"
            onClick={() => setIsAddingParent(false)}
            className="px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
          >
            {t('common.cancel')}
          </button>
        </div>
      )}

      {/* Tasks List */}
      <div className="divide-y divide-border/60 bg-card rounded-2xl border border-border shadow-xs overflow-hidden">
        {tasks.map((task) => {
          const subtasks = task.subtasks || [];
          const hasSubtasks = subtasks.length > 0;
          const isExpanded = expandedTaskIds.includes(task.id);
          const isCompleted = task.status === 'completed';
          const priorityRing = getPriorityRingColor(task.priority);

          return (
            <div key={task.id} className="p-4 hover:bg-surface/50 transition-colors">
              {/* Parent Task Row (matching Image 2) */}
              <div className="flex items-start gap-3">
                {/* Expand / Collapse Caret (matching Image 2) */}
                <button
                  type="button"
                  onClick={() => toggleTaskExpand(task.id)}
                  className={`mt-0.5 p-1 text-muted-foreground hover:text-foreground transition rounded cursor-pointer ${
                    hasSubtasks ? 'opacity-100' : 'opacity-20 cursor-default'
                  }`}
                  disabled={!hasSubtasks}
                >
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-200 ${
                      isExpanded ? 'rotate-0' : '-rotate-90 rtl:rotate-90'
                    }`}
                  />
                </button>

                {/* Priority Colored Circle Indicator / Checkbox (matching Image 2) */}
                <button
                  type="button"
                  onClick={() => onToggleTask(task)}
                  className={`mt-0.5 h-5 w-5 rounded-full border-2 flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                    isCompleted
                      ? 'bg-neutral-900 border-neutral-900 dark:bg-white dark:border-white text-white dark:text-neutral-900 shadow-2xs'
                      : `${priorityRing} hover:scale-110 bg-transparent`
                  }`}
                  title={isCompleted ? t('tasks.list.markIncomplete') : t('tasks.list.markCompleted')}
                  aria-label={isCompleted ? t('tasks.list.markIncomplete') : t('tasks.list.markCompleted')}
                >
                  {isCompleted && <Check className="h-3 w-3 stroke-[3]" />}
                </button>

                {/* Task Title & Meta Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      onClick={() => onOpenTaskDetail(task)}
                      className={`text-sm font-bold tracking-tight cursor-pointer hover:underline truncate ${
                        isCompleted
                          ? 'line-through text-muted-foreground'
                          : 'text-foreground'
                      }`}
                    >
                      {task.title}
                    </span>

                    {/* Due Date Indicator (matching Image 2: e.g. "📅 Oct 25") */}
                    {task.due_date && (
                      <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground shrink-0">
                        <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                        {formatAppDate(task.due_date, { month: 'short', day: 'numeric' }, activeLang)}
                      </span>
                    )}
                  </div>

                  {/* Badges row: Project badge e.g. "Work Projects 💼 · 2" */}
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    {task.project && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800/80 px-2 py-0.5 rounded-md">
                        <span>{task.project.title}</span>
                        <span>💼</span>
                        {hasSubtasks && <span>· {formatAppNumber(subtasks.length, undefined, activeLang)}</span>}
                      </span>
                    )}

                    {task.category && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800/80 px-2 py-0.5 rounded-md">
                        {task.category.name}
                      </span>
                    )}

                    {/* Quick Add Subtask Button */}
                    <button
                      type="button"
                      onClick={() => {
                        setAddingSubtaskForId(task.id);
                        setSubtaskTitle('');
                        if (!expandedTaskIds.includes(task.id)) {
                          setExpandedTaskIds((prev) => [...prev, task.id]);
                        }
                      }}
                      className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-0.5 ms-1 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{t('tasks.list.addSubtask')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      className="text-muted-foreground hover:text-rose-600 text-xs p-1 ms-auto transition cursor-pointer"
                      title={t('tasks.list.deleteTaskTooltip')}
                      aria-label={t('tasks.list.deleteTaskTooltip')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Nested Subtasks List (matching Image 2) */}
              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.15 }}
                    className="ps-12 pt-3 space-y-2 overflow-hidden"
                  >
                    {subtasks.map((sub) => (
                      <div
                        key={sub.id}
                        className="flex items-center justify-between group/sub py-1 px-2 rounded-lg hover:bg-neutral-100/60 dark:hover:bg-neutral-800/60 transition"
                      >
                        <label className="flex items-center gap-2.5 text-xs cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={sub.is_completed}
                            onChange={(e) => handleToggleSubtask(e as any, sub)}
                            className="h-4 w-4 rounded border-neutral-300 dark:border-neutral-700 text-foreground focus:ring-0 cursor-pointer"
                          />
                          <span
                            className={`truncate ${
                              sub.is_completed
                                ? 'line-through text-muted-foreground'
                                : 'text-foreground font-medium'
                            }`}
                          >
                            {sub.title}
                          </span>
                        </label>

                        <button
                          type="button"
                          onClick={(e) => handleDeleteSubtask(e, sub.id)}
                          className="opacity-0 group-hover/sub:opacity-100 p-1 text-muted-foreground hover:text-rose-600 rounded transition cursor-pointer"
                          title={t('tasks.list.deleteSubtaskTooltip')}
                          aria-label={t('tasks.list.deleteSubtaskTooltip')}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}

                    {/* Inline Quick Add Subtask Input Form */}
                    {addingSubtaskForId === task.id && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          autoFocus
                          placeholder={t('tasks.list.newSubtaskPlaceholder')}
                          value={subtaskTitle}
                          onChange={(e) => setSubtaskTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleCreateSubtask(task.id);
                            if (e.key === 'Escape') setAddingSubtaskForId(null);
                          }}
                          className="flex-1 text-xs px-2.5 py-1 rounded-lg bg-surface border border-blue-500 text-foreground outline-none"
                        />
                        <button
                          type="button"
                          disabled={isSubmittingSubtask}
                          onClick={() => handleCreateSubtask(task.id)}
                          className="px-2.5 py-1 text-xs font-bold rounded-lg bg-blue-600 text-white cursor-pointer hover:bg-blue-700"
                        >
                          {t('common.save')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setAddingSubtaskForId(null)}
                          className="px-2 py-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          {t('common.cancel')}
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}
