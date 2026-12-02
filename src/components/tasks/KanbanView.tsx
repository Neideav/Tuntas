'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Plus,
  CheckCircle2,
  Clock,
  FileText,
  Hourglass,
  FileSearch,
  Lock,
  ListChecks,
  Sliders,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  User,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Task, TASK_PRIORITY_LABEL_KEYS } from './types';
import { Badge } from '@/components/ui/Badge';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { formatAppDate, formatAppNumber } from '@/lib/locale';
import { normalizeLocaleCode } from '@/lib/i18n/languages';

interface KanbanViewProps {
  tasks: Task[];
  onUpdateTaskStatus: (taskId: number, newStatus: Task['status']) => Promise<void>;
  onOpenTaskDetail: (task: Task) => void;
  onQuickAddTask: (status: Task['status'], title?: string) => void;
  onDeleteTask: (taskId: number) => void;
}

interface ColumnConfig {
  id: Task['status'];
  labelKey: string;
  badgeBg: string;
  badgeText: string;
  icon: any;
  iconColor: string;
}

const DEFAULT_COLUMNS: ColumnConfig[] = [
  {
    id: 'todo',
    labelKey: 'workspace.status.todo',
    badgeBg: 'bg-neutral-800 text-neutral-100',
    badgeText: 'text-neutral-100',
    icon: FileText,
    iconColor: 'text-neutral-500',
  },
  {
    id: 'in_progress',
    labelKey: 'workspace.status.in_progress',
    badgeBg: 'bg-blue-600 text-white',
    badgeText: 'text-white',
    icon: Hourglass,
    iconColor: 'text-blue-500',
  },
  {
    id: 'in_review',
    labelKey: 'workspace.status.in_review',
    badgeBg: 'bg-amber-600 text-white',
    badgeText: 'text-white',
    icon: FileSearch,
    iconColor: 'text-amber-500',
  },
  {
    id: 'completed',
    labelKey: 'workspace.status.completed',
    badgeBg: 'bg-emerald-600 text-white',
    badgeText: 'text-white',
    icon: CheckCircle2,
    iconColor: 'text-emerald-500',
  },
];

export function KanbanView({
  tasks,
  onUpdateTaskStatus,
  onOpenTaskDetail,
  onQuickAddTask,
  onDeleteTask,
}: KanbanViewProps) {
  const { t, i18n } = useTranslation();
  const activeLang = normalizeLocaleCode(i18n.language) ?? undefined;
  const [columns, setColumns] = useState<ColumnConfig[]>(DEFAULT_COLUMNS);
  const [dragOverColumn, setDragOverColumn] = useState<Task['status'] | null>(null);
  const [wipLimits, setWipLimits] = useState<Record<string, number>>({});
  const [editingWipCol, setEditingWipCol] = useState<string | null>(null);
  const [quickInputStatus, setQuickInputStatus] = useState<Task['status'] | null>(null);
  const [quickTitle, setQuickTitle] = useState('');

  // Restore WIP limits from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('tuntas_kanban_wip_limits');
      if (saved) setWipLimits(JSON.parse(saved));
    } catch {
      // ignore
    }
  }, []);

  const handleSaveWipLimit = (colId: string, limit: number) => {
    const updated = { ...wipLimits, [colId]: limit > 0 ? limit : 0 };
    setWipLimits(updated);
    try {
      localStorage.setItem('tuntas_kanban_wip_limits', JSON.stringify(updated));
    } catch {
      // ignore
    }
    setEditingWipCol(null);
  };

  const handleMoveColumn = (index: number, direction: 'left' | 'right') => {
    const newIdx = direction === 'left' ? index - 1 : index + 1;
    if (newIdx < 0 || newIdx >= columns.length) return;
    const reordered = [...columns];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(newIdx, 0, moved);
    setColumns(reordered);
  };

  const handleQuickAddSubmit = (status: Task['status']) => {
    const trimmed = quickTitle.trim();
    if (!trimmed) {
      setQuickInputStatus(null);
      return;
    }
    onQuickAddTask(status, trimmed);
    setQuickTitle('');
    setQuickInputStatus(null);
  };

  // Board completion stats
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const progressPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Board Progress Overview Bar */}
      <div className="p-3 rounded-2xl bg-card border border-border shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs">
            {formatAppNumber(progressPercent, undefined, activeLang)}%
          </div>
          <div>
            <p className="text-xs font-bold text-foreground">{t('tasks.kanban.progressTitle')}</p>
            <p className="text-[11px] text-muted-foreground">
              {t('tasks.kanban.progressSummary', {
                completed: formatAppNumber(completedTasks, undefined, activeLang),
                total: formatAppNumber(totalTasks, undefined, activeLang),
              })}
            </p>
          </div>
        </div>

        {/* Global Progress Bar */}
        <div className="w-full sm:w-64 flex items-center gap-2">
          <div className="flex-1 h-2 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              className="h-full bg-blue-600 dark:bg-blue-500 rounded-full"
            />
          </div>
          <span className="text-xs font-bold text-foreground shrink-0">
            {formatAppNumber(progressPercent, undefined, activeLang)}%
          </span>
        </div>
      </div>

      {/* Columns Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4.5 items-start">
        {columns.map((column, colIdx) => {
          const colTasks = tasks.filter((t) => t.status === column.id);
          const isColumnOver = dragOverColumn === column.id;
          const wipLimit = wipLimits[column.id] || 0;
          const isOverWip = wipLimit > 0 && colTasks.length > wipLimit;

          return (
            <div
              key={column.id}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                setDragOverColumn(column.id);
              }}
              onDragLeave={() => {
                if (dragOverColumn === column.id) setDragOverColumn(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverColumn(null);
                const taskIdStr = e.dataTransfer.getData('text/plain');
                const tId = Number(taskIdStr);
                if (tId) {
                  onUpdateTaskStatus(tId, column.id);
                }
              }}
              className={`flex flex-col gap-3 min-w-0 w-full rounded-2xl p-1.5 transition-colors ${
                isColumnOver
                  ? 'bg-blue-50/50 dark:bg-blue-950/20 ring-2 ring-blue-500 ring-dashed'
                  : 'bg-neutral-100/60 dark:bg-neutral-900/40'
              }`}
            >
              {/* Column Header */}
              <div className="flex flex-col p-3 rounded-xl bg-card border border-border shadow-2xs gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <column.icon className={`h-4 w-4 ${column.iconColor} shrink-0`} />
                    <span className="text-xs font-bold text-foreground truncate">{t(column.labelKey)}</span>
                    <span
                      className={`flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold shrink-0 ${
                        isOverWip
                          ? 'bg-rose-600 text-white animate-pulse'
                          : column.badgeBg
                      }`}
                    >
                      {formatAppNumber(colTasks.length, undefined, activeLang)}
                      {wipLimit > 0 && ` / ${formatAppNumber(wipLimit, undefined, activeLang)}`}
                    </span>
                  </div>

                  {/* Column Settings / Reordering Controls */}
                  <div className="flex items-center gap-1 shrink-0 text-muted-foreground">
                    {colIdx > 0 && (
                      <button
                        type="button"
                        onClick={() => handleMoveColumn(colIdx, 'left')}
                        title={t('tasks.kanban.moveLeftTooltip')}
                        aria-label={t('tasks.kanban.moveLeftTooltip')}
                        className="p-1 hover:text-foreground hover:bg-neutral-200/60 dark:hover:bg-neutral-800 rounded transition cursor-pointer"
                      >
                        <ChevronLeft className="h-3 w-3 rtl:rotate-180" />
                      </button>
                    )}
                    {colIdx < columns.length - 1 && (
                      <button
                        type="button"
                        onClick={() => handleMoveColumn(colIdx, 'right')}
                        title={t('tasks.kanban.moveRightTooltip')}
                        aria-label={t('tasks.kanban.moveRightTooltip')}
                        className="p-1 hover:text-foreground hover:bg-neutral-200/60 dark:hover:bg-neutral-800 rounded transition cursor-pointer"
                      >
                        <ChevronRight className="h-3 w-3 rtl:rotate-180" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingWipCol(editingWipCol === column.id ? null : column.id)}
                      title={t('tasks.kanban.setWipTooltip')}
                      aria-label={t('tasks.kanban.setWipTooltip')}
                      className={`p-1 hover:text-foreground hover:bg-neutral-200/60 dark:hover:bg-neutral-800 rounded transition cursor-pointer ${
                        wipLimit > 0 ? 'text-blue-600 dark:text-blue-400 font-bold' : ''
                      }`}
                    >
                      <Sliders className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {/* WIP Limit Exceeded Alert */}
                {isOverWip && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-[10px] font-bold">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {t('tasks.kanban.wipExceeded', {
                        current: formatAppNumber(colTasks.length, undefined, activeLang),
                        limit: formatAppNumber(wipLimit, undefined, activeLang),
                      })}
                    </span>
                  </div>
                )}

                {/* WIP Limit Editor Input */}
                {editingWipCol === column.id && (
                  <div className="flex items-center gap-1.5 pt-1 border-t border-border mt-1">
                    <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                      {t('tasks.kanban.wipLabel')}
                    </span>
                    <input
                      type="number"
                      min="0"
                      defaultValue={wipLimit || ''}
                      placeholder={t('tasks.kanban.wipPlaceholder')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          handleSaveWipLimit(column.id, Number((e.target as HTMLInputElement).value) || 0);
                        }
                      }}
                      className="w-16 h-6 px-1.5 text-[11px] rounded bg-surface border border-border focus:outline-none focus:border-blue-500 text-foreground"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        const input = e.currentTarget.previousElementSibling as HTMLInputElement;
                        handleSaveWipLimit(column.id, Number(input.value) || 0);
                      }}
                      className="px-2 h-6 text-[10px] font-bold rounded bg-foreground text-background cursor-pointer"
                    >
                      {t('common.save')}
                    </button>
                  </div>
                )}
              </div>

              {/* Tasks List */}
              <div className="space-y-3 min-h-[180px]">
                <AnimatePresence mode="popLayout">
                  {colTasks.map((task) => {
                    const totalSubs = task.subtasks?.length || 0;
                    const completedSubs = task.subtasks?.filter((s) => s.is_completed).length || 0;
                    const subProgress = totalSubs > 0 ? Math.round((completedSubs / totalSubs) * 100) : 0;
                    const hasDependencies = (task.dependencies?.length || 0) > 0;
                    const isBlocked = task.dependencies?.some((d) => d.status !== 'completed');

                    return (
                      <motion.div
                        layout
                        layoutId={`kanban-task-${task.id}`}
                        initial={{ opacity: 0, y: 10, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.12 } }}
                        whileHover={{ y: -2 }}
                        transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                        key={task.id}
                        draggable
                        onDragStart={(e: any) => {
                          e.dataTransfer?.setData('text/plain', String(task.id));
                        }}
                        onClick={() => onOpenTaskDetail(task)}
                        className="group bg-card text-foreground rounded-2xl border border-border/80 p-3.5 shadow-2xs hover:shadow-md transition cursor-grab active:cursor-grabbing space-y-2.5 relative"
                      >
                        {/* Header: Priority & Quick Actions */}
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant={task.priority}>
                            {t(TASK_PRIORITY_LABEL_KEYS[task.priority] || task.priority)}
                          </Badge>

                          <div className="flex items-center gap-1.5 text-muted-foreground">
                            {task.project && (
                              <span
                                style={{ backgroundColor: task.project.color || '#2563EB' }}
                                className="h-5 w-5 rounded-md text-white font-extrabold text-[10px] flex items-center justify-center shrink-0 shadow-2xs"
                                title={t('tasks.kanban.projectTooltip', { title: task.project.title })}
                              >
                                {(task.project.title || 'P')[0].toUpperCase()}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteTask(task.id);
                              }}
                              title={t('tasks.kanban.deleteTaskTooltip')}
                              aria-label={t('tasks.kanban.deleteTaskTooltip')}
                              className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-600 rounded transition cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Title and Description */}
                        <div>
                          <h4 className="text-xs font-bold text-foreground leading-snug line-clamp-2">
                            {task.title}
                          </h4>
                          {task.description && (
                            <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                              {task.description}
                            </p>
                          )}
                        </div>

                        {/* Dependency Blocked Badge */}
                        {hasDependencies && isBlocked && (
                          <div className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                            <Lock className="h-3 w-3 shrink-0" />
                            <span>
                              {t('tasks.kanban.waitingDependencies', {
                                count: task.dependencies?.length || 0,
                              })}
                            </span>
                          </div>
                        )}

                        {/* Subtask Progress Bar */}
                        {totalSubs > 0 && (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[10px] font-semibold text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <ListChecks className="h-3 w-3" />
                                {t('tasks.kanban.subtasks')}
                              </span>
                              <span>
                                {formatAppNumber(completedSubs, undefined, activeLang)}/
                                {formatAppNumber(totalSubs, undefined, activeLang)} (
                                {formatAppNumber(subProgress, undefined, activeLang)}%)
                              </span>
                            </div>
                            <div className="h-1.5 w-full bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
                              <div
                                style={{ width: `${subProgress}%` }}
                                className={`h-full rounded-full transition-all duration-300 ${
                                  subProgress === 100 ? 'bg-emerald-500' : 'bg-blue-600'
                                }`}
                              />
                            </div>
                          </div>
                        )}

                        {/* Footer: Due date & Assignee Avatar */}
                        <div className="flex items-center justify-between pt-1 border-t border-border/60 text-[11px]">
                          {task.due_date ? (
                            <span
                              className={`flex items-center gap-1 text-[10px] font-semibold ${
                                new Date(task.due_date) < new Date() && task.status !== 'completed'
                                  ? 'text-rose-600 dark:text-rose-400 font-bold'
                                  : 'text-muted-foreground'
                              }`}
                            >
                              <Clock className="h-3 w-3" />
                              {formatAppDate(task.due_date, { day: 'numeric', month: 'short' }, activeLang)}
                            </span>
                          ) : (
                            <span className="text-[10px] text-muted-foreground">{t('tasks.kanban.noDueDate')}</span>
                          )}

                          {/* Assignee */}
                          {task.assignee ? (
                            <UserAvatar
                              src={task.assignee.avatar}
                              name={task.assignee.name}
                              size="sm"
                              fallbackColor="#2563EB"
                              initialsLength={1}
                              className="shadow-2xs ring-1 ring-background"
                              title={t('tasks.kanban.assignedTo', { name: task.assignee.name })}
                            />
                          ) : (
                            <div
                              className="h-6 w-6 rounded-full bg-neutral-200 dark:bg-neutral-800 text-muted-foreground text-[10px] flex items-center justify-center shrink-0"
                              title={t('tasks.kanban.unassigned')}
                            >
                              <User className="h-3 w-3" />
                            </div>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                {/* Inline Quick-Add Input inside Column */}
                {quickInputStatus === column.id ? (
                  <div className="p-2.5 rounded-xl bg-card border border-blue-500 shadow-sm space-y-2">
                    <input
                      type="text"
                      autoFocus
                      placeholder={t('tasks.kanban.quickAddPlaceholder')}
                      value={quickTitle}
                      onChange={(e) => setQuickTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleQuickAddSubmit(column.id);
                        if (e.key === 'Escape') setQuickInputStatus(null);
                      }}
                      className="w-full text-xs font-semibold bg-transparent border-none outline-none text-foreground placeholder:text-muted-foreground"
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setQuickInputStatus(null)}
                        className="px-2 py-1 text-[10px] font-semibold text-muted-foreground hover:text-foreground rounded cursor-pointer"
                      >
                        {t('common.cancel')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickAddSubmit(column.id)}
                        className="px-2.5 py-1 text-[10px] font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                      >
                        {t('tasks.kanban.add')}
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Quick Add Button */
                  <button
                    type="button"
                    onClick={() => {
                      setQuickInputStatus(column.id);
                      setQuickTitle('');
                    }}
                    className="w-full py-2 px-3 rounded-xl border border-dashed border-border hover:border-blue-500 hover:bg-blue-50/20 dark:hover:bg-blue-950/20 text-muted-foreground hover:text-blue-600 dark:hover:text-blue-400 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                    <span>{t('tasks.kanban.addTask')}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
