'use client';

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowUpDown,
  ChevronDown,
  Columns3,
  Edit2,
  Plus,
  Trash2,
  X,
  Layers,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Task,
  UserItem,
  TASK_STATUS_OPTIONS,
  TASK_PRIORITY_OPTIONS,
  TASK_STATUS_LABEL_KEYS,
  TASK_PRIORITY_LABEL_KEYS,
} from './types';
import { formatAppNumber } from '@/lib/locale';
import { normalizeLocaleCode } from '@/lib/i18n/languages';
import { UserAvatar } from '@/components/ui/UserAvatar';

interface TableViewProps {
  tasks: Task[];
  users?: UserItem[];
  onUpdateTask: (taskId: number, updates: Partial<Task>) => Promise<void>;
  onOpenTaskDetail: (task: Task) => void;
  onQuickAddTask: (defaults?: Partial<Task>) => void;
  onDeleteTask: (taskId: number) => void;
  onBulkAction: (action: 'status' | 'priority' | 'delete', value?: string, taskIds?: number[]) => Promise<void>;
}

type GroupByOption = 'project' | 'status' | 'priority' | 'none';
type SortField = 'title' | 'status' | 'priority' | 'due_date';

const GROUP_BY_OPTIONS: ReadonlyArray<{ value: GroupByOption; labelKey: string }> = [
  { value: 'project', labelKey: 'tasks.table.groupBy.project' },
  { value: 'status', labelKey: 'tasks.table.groupBy.status' },
  { value: 'priority', labelKey: 'tasks.table.groupBy.priority' },
  { value: 'none', labelKey: 'tasks.table.groupBy.none' },
];

const COLUMN_LABEL_KEYS: Record<string, string> = {
  assignee: 'tasks.table.columns.assignee',
  status: 'tasks.table.columns.status',
  priority: 'tasks.table.columns.priority',
  category: 'tasks.table.columns.category',
  subtasks: 'tasks.table.columns.subtasks',
  dueDate: 'tasks.table.columns.dueDate',
  actions: 'tasks.table.columns.actions',
};

export function TableView({
  tasks,
  users = [],
  onUpdateTask,
  onOpenTaskDetail,
  onQuickAddTask,
  onDeleteTask,
  onBulkAction,
}: TableViewProps) {
  const { t, i18n } = useTranslation();
  const activeLang = normalizeLocaleCode(i18n.language) ?? undefined;
  // State
  const [groupBy, setGroupBy] = useState<GroupByOption>('project');
  const [sortField, setSortField] = useState<SortField>('due_date');
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [selectedTaskIds, setSelectedTaskIds] = useState<number[]>([]);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Column visibility
  const [visibleCols, setVisibleCols] = useState({
    assignee: true,
    status: true,
    priority: true,
    category: true,
    subtasks: true,
    dueDate: true,
    actions: true,
  });
  const [isColsMenuOpen, setIsColsMenuOpen] = useState(false);

  // Inline editing state
  const [editingTitleId, setEditingTitleId] = useState<number | null>(null);
  const [editingTitleVal, setEditingTitleVal] = useState('');
  const [activeDropdownCell, setActiveDropdownCell] = useState<{
    taskId: number;
    type: 'status' | 'priority' | 'assignee';
  } | null>(null);

  // Quick inline add state
  const [addingInGroup, setAddingInGroup] = useState<string | null>(null);
  const [inlineTaskTitle, setInlineTaskTitle] = useState('');

  // Sorting
  const sortedTasks = useMemo(() => {
    return [...tasks].sort((a, b) => {
      let valA: any = a[sortField] || '';
      let valB: any = b[sortField] || '';

      if (sortField === 'due_date') {
        valA = a.due_date ? new Date(a.due_date).getTime() : Infinity;
        valB = b.due_date ? new Date(b.due_date).getTime() : Infinity;
      }

      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });
  }, [tasks, sortField, sortAsc]);

  // Grouping
  const groupedTasks = useMemo(() => {
    if (groupBy === 'none') {
      return [
        {
          key: 'all',
          title: t('tasks.table.groups.allTasks'),
          tasks: sortedTasks,
          icon: '📋',
        },
      ];
    }

    const groupsMap = new Map<string, { title: string; tasks: Task[]; icon?: string }>();

    sortedTasks.forEach((task) => {
      let groupKey = 'ungrouped';
      let groupTitle = t('tasks.table.groups.other');
      let icon = '📁';

      if (groupBy === 'project') {
        if (task.project) {
          groupKey = `proj-${task.project.id}`;
          groupTitle = task.project.title;
          icon = '🚀';
        } else {
          groupKey = 'no-project';
          groupTitle = t('tasks.table.groups.noProject');
          icon = '📂';
        }
      } else if (groupBy === 'status') {
        groupKey = `status-${task.status}`;
        groupTitle = t(TASK_STATUS_LABEL_KEYS[task.status] || 'workspace.status.todo');
        icon = task.status === 'completed' ? '✅' : '⏳';
      } else if (groupBy === 'priority') {
        groupKey = `priority-${task.priority}`;
        groupTitle = t('tasks.table.groups.priorityGroup', {
          priority: t(TASK_PRIORITY_LABEL_KEYS[task.priority] || task.priority),
        });
        icon = task.priority === 'urgent' || task.priority === 'high' ? '🔥' : '⚡';
      }

      if (!groupsMap.has(groupKey)) {
        groupsMap.set(groupKey, { title: groupTitle, tasks: [], icon });
      }
      groupsMap.get(groupKey)!.tasks.push(task);
    });

    return Array.from(groupsMap.entries()).map(([key, val]) => ({
      key,
      title: val.title,
      tasks: val.tasks,
      icon: val.icon,
    }));
  }, [sortedTasks, groupBy, t]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const toggleSelectAll = () => {
    if (selectedTaskIds.length === tasks.length && tasks.length > 0) {
      setSelectedTaskIds([]);
    } else {
      setSelectedTaskIds(tasks.map((t) => t.id));
    }
  };

  const toggleSelectTask = (id: number) => {
    setSelectedTaskIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleGroupCollapse = (key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Inline title save
  const handleSaveTitle = async (taskId: number) => {
    const trimmed = editingTitleVal.trim();
    setEditingTitleId(null);
    if (!trimmed) return;
    await onUpdateTask(taskId, { title: trimmed });
  };

  // Inline quick add submit
  const handleInlineAddSubmit = (groupKey: string) => {
    const trimmed = inlineTaskTitle.trim();
    if (!trimmed) {
      setAddingInGroup(null);
      return;
    }

    const defaults: Partial<Task> = { title: trimmed };
    if (groupBy === 'project' && groupKey.startsWith('proj-')) {
      defaults.project_id = Number(groupKey.replace('proj-', ''));
    } else if (groupBy === 'status' && groupKey.startsWith('status-')) {
      defaults.status = groupKey.replace('status-', '') as Task['status'];
    } else if (groupBy === 'priority' && groupKey.startsWith('priority-')) {
      defaults.priority = groupKey.replace('priority-', '') as Task['priority'];
    }

    onQuickAddTask(defaults);
    setInlineTaskTitle('');
    setAddingInGroup(null);
  };

  return (
    <div className="space-y-4">
      {/* Table Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-card border border-border shadow-2xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-muted-foreground flex items-center gap-1">
            <Layers className="h-3.5 w-3.5" /> {t('tasks.table.groupByLabel')}
          </span>
          <div className="flex items-center gap-1 bg-surface p-1 rounded-xl border border-border text-xs">
            {GROUP_BY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setGroupBy(opt.value)}
                className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                  groupBy === opt.value
                    ? 'bg-foreground text-background font-bold shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t(opt.labelKey)}
              </button>
            ))}
          </div>
        </div>

        {/* Column Visibility Toggler */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsColsMenuOpen(!isColsMenuOpen)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-surface hover:bg-neutral-200/50 dark:hover:bg-neutral-800 text-xs font-semibold transition cursor-pointer"
          >
            <Columns3 className="h-3.5 w-3.5" />
            <span>{t('tasks.table.columnsButton')}</span>
            <ChevronDown className="h-3 w-3 text-muted-foreground" />
          </button>

          {isColsMenuOpen && (
            <div className="absolute end-0 top-full mt-1.5 z-40 w-44 p-2 rounded-xl bg-card border border-border shadow-lg space-y-1 text-xs">
              <p className="px-2 py-1 text-[10px] font-bold uppercase text-muted-foreground">
                {t('tasks.table.showColumns')}
              </p>
              {Object.entries(visibleCols).map(([col, isVisible]) => (
                <label
                  key={col}
                  className="flex items-center justify-between px-2 py-1 rounded-lg hover:bg-surface cursor-pointer"
                >
                  <span>{t(COLUMN_LABEL_KEYS[col] || col)}</span>
                  <input
                    type="checkbox"
                    checked={isVisible}
                    onChange={() =>
                      setVisibleCols((prev) => ({
                        ...prev,
                        [col as keyof typeof visibleCols]: !prev[col as keyof typeof visibleCols],
                      }))
                    }
                    className="h-3.5 w-3.5 rounded border-neutral-300 dark:border-neutral-700 text-blue-600 focus:ring-0"
                  />
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Floating Bulk Actions Bar */}
      <AnimatePresence>
        {selectedTaskIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            className="p-3 rounded-2xl bg-foreground text-background shadow-xl flex items-center justify-between gap-3 flex-wrap"
          >
            <div className="flex items-center gap-2">
              <span className="h-6 w-6 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
                {formatAppNumber(selectedTaskIds.length, undefined, activeLang)}
              </span>
              <span className="text-xs font-bold">
                {t('tasks.table.bulk.selected', { count: selectedTaskIds.length })}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => onBulkAction('status', 'completed', selectedTaskIds)}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition cursor-pointer"
              >
                {t('tasks.table.bulk.markCompleted')}
              </button>
              <button
                type="button"
                onClick={() => onBulkAction('status', 'in_progress', selectedTaskIds)}
                className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition cursor-pointer"
              >
                {t('tasks.table.bulk.setInProgress')}
              </button>
              <button
                type="button"
                onClick={() => onBulkAction('priority', 'urgent', selectedTaskIds)}
                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition cursor-pointer"
              >
                {t('tasks.table.bulk.setUrgent')}
              </button>
              <button
                type="button"
                onClick={() => onBulkAction('delete', undefined, selectedTaskIds)}
                className="px-2.5 py-1 rounded-lg bg-neutral-800 text-rose-400 text-xs font-semibold hover:bg-neutral-700 transition cursor-pointer"
              >
                {t('tasks.table.bulk.delete')}
              </button>
              <button
                type="button"
                onClick={() => setSelectedTaskIds([])}
                className="p-1 text-muted-foreground hover:text-background rounded transition cursor-pointer"
                title={t('tasks.table.bulk.clearTooltip')}
                aria-label={t('tasks.table.bulk.clearTooltip')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Grouped Table Layout (Matching Reference Image 1) */}
      <div className="space-y-6">
        {groupedTasks.map((group) => {
          const isCollapsed = !!collapsedGroups[group.key];

          return (
            <div
              key={group.key}
              className="bg-card rounded-2xl border border-border shadow-xs overflow-hidden"
            >
              {/* Group Header (matching Image 1 e.g. "Thoughts™ Landing Page") */}
              <div
                onClick={() => toggleGroupCollapse(group.key)}
                className="flex items-center justify-between px-4 py-3 bg-neutral-50/80 dark:bg-neutral-900/60 border-b border-border cursor-pointer select-none hover:bg-neutral-100/80 dark:hover:bg-neutral-900 transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-sm">{group.icon}</span>
                  <h3 className="text-xs font-extrabold text-foreground tracking-tight truncate">
                    {group.title}
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-200 dark:bg-neutral-800 text-muted-foreground">
                    {formatAppNumber(group.tasks.length, undefined, activeLang)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAddingInGroup(group.key);
                    }}
                    title={t('tasks.table.addToGroupTooltip')}
                    aria-label={t('tasks.table.addToGroupTooltip')}
                    className="p-1 hover:text-foreground text-muted-foreground rounded transition cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <ChevronDown
                    className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${
                      isCollapsed ? '-rotate-90 rtl:rotate-90' : 'rotate-0'
                    }`}
                  />
                </div>
              </div>

              {/* Group Body Table */}
              {!isCollapsed && (
                <div className="overflow-x-auto">
                  <table className="w-full text-start text-xs border-collapse">
                    <thead className="bg-surface/50 border-b border-border text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                      <tr>
                        <th className="w-10 px-4 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={
                              group.tasks.length > 0 &&
                              group.tasks.every((t) => selectedTaskIds.includes(t.id))
                            }
                            onChange={() => {
                              const groupIds = group.tasks.map((t) => t.id);
                              const allSelected = groupIds.every((id) => selectedTaskIds.includes(id));
                              if (allSelected) {
                                setSelectedTaskIds((prev) => prev.filter((id) => !groupIds.includes(id)));
                              } else {
                                setSelectedTaskIds((prev) => Array.from(new Set([...prev, ...groupIds])));
                              }
                            }}
                            className="h-4 w-4 rounded border-neutral-300 dark:border-neutral-700 text-blue-600 focus:ring-0 cursor-pointer"
                          />
                        </th>
                        <th
                          onClick={() => toggleSort('title')}
                          className="px-4 py-3 cursor-pointer hover:text-foreground"
                        >
                          <div className="flex items-center gap-1.5">
                            <span>{t('tasks.table.columns.taskName')}</span>
                            <ArrowUpDown className="h-3 w-3" />
                          </div>
                        </th>
                        {visibleCols.assignee && <th className="px-4 py-3">{t('tasks.table.columns.assignee')}</th>}
                        {visibleCols.status && (
                          <th
                            onClick={() => toggleSort('status')}
                            className="px-4 py-3 cursor-pointer hover:text-foreground"
                          >
                            <div className="flex items-center gap-1.5">
                              <span>{t('tasks.table.columns.status')}</span>
                              <ArrowUpDown className="h-3 w-3" />
                            </div>
                          </th>
                        )}
                        {visibleCols.priority && (
                          <th
                            onClick={() => toggleSort('priority')}
                            className="px-4 py-3 cursor-pointer hover:text-foreground"
                          >
                            <div className="flex items-center gap-1.5">
                              <span>{t('tasks.table.columns.priority')}</span>
                              <ArrowUpDown className="h-3 w-3" />
                            </div>
                          </th>
                        )}
                        {visibleCols.subtasks && <th className="px-4 py-3">{t('tasks.table.columns.subtasks')}</th>}
                        {visibleCols.category && <th className="px-4 py-3">{t('tasks.table.columns.category')}</th>}
                        {visibleCols.dueDate && (
                          <th
                            onClick={() => toggleSort('due_date')}
                            className="px-4 py-3 cursor-pointer hover:text-foreground"
                          >
                            <div className="flex items-center gap-1.5">
                              <span>{t('tasks.table.columns.dueDate')}</span>
                              <ArrowUpDown className="h-3 w-3" />
                            </div>
                          </th>
                        )}
                        {visibleCols.actions && <th className="px-4 py-3 text-end">{t('tasks.table.columns.actions')}</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {group.tasks.map((task) => {
                        const totalSubs = task.subtasks?.length || 0;
                        const completedSubs = task.subtasks?.filter((s) => s.is_completed).length || 0;
                        const isSelected = selectedTaskIds.includes(task.id);
                        const isEditingThisTitle = editingTitleId === task.id;

                        return (
                          <tr
                            key={task.id}
                            className={`hover:bg-neutral-50/80 dark:hover:bg-neutral-800/40 transition group ${
                              isSelected ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                            }`}
                          >
                            {/* Checkbox */}
                            <td className="px-4 py-3 text-center">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleSelectTask(task.id)}
                                className="h-4 w-4 rounded border-neutral-300 dark:border-neutral-700 text-blue-600 focus:ring-0 cursor-pointer"
                              />
                            </td>

                            {/* Task Name (Inline Editable) */}
                            <td className="px-4 py-3">
                              {isEditingThisTitle ? (
                                <input
                                  type="text"
                                  autoFocus
                                  value={editingTitleVal}
                                  onChange={(e) => setEditingTitleVal(e.target.value)}
                                  onBlur={() => handleSaveTitle(task.id)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleSaveTitle(task.id);
                                    if (e.key === 'Escape') setEditingTitleId(null);
                                  }}
                                  className="w-full text-xs font-semibold px-2 py-1 rounded bg-surface border border-blue-500 text-foreground outline-none"
                                />
                              ) : (
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    onClick={() => onOpenTaskDetail(task)}
                                    className="font-bold text-foreground text-xs hover:underline cursor-pointer truncate"
                                  >
                                    {task.title}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingTitleId(task.id);
                                      setEditingTitleVal(task.title);
                                    }}
                                    title={t('tasks.table.quickEditTooltip')}
                                    aria-label={t('tasks.table.quickEditTooltip')}
                                    className="opacity-0 group-hover:opacity-100 p-0.5 text-muted-foreground hover:text-foreground rounded transition cursor-pointer"
                                  >
                                    <Edit2 className="h-3 w-3" />
                                  </button>
                                </div>
                              )}
                            </td>

                            {/* Assignee Avatar (matching Image 1) */}
                            {visibleCols.assignee && (
                              <td className="px-4 py-3">
                                {task.assignee ? (
                                  <div className="flex items-center gap-1.5">
                                    <UserAvatar
                                      src={task.assignee.avatar}
                                      name={task.assignee.name}
                                      size="sm"
                                      fallbackColor="#2563EB"
                                      initialsLength={1}
                                      className="ring-2 ring-background"
                                      title={task.assignee.name}
                                    />
                                    <span className="text-[11px] font-semibold text-foreground truncate max-w-[100px]">
                                      {task.assignee.name}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-muted-foreground italic">
                                    {t('tasks.table.unassigned')}
                                  </span>
                                )}
                              </td>
                            )}

                            {/* Status Capsule (Inline Selectable) */}
                            {visibleCols.status && (
                              <td className="px-4 py-3 relative">
                                <select
                                  value={task.status}
                                  onChange={(e) =>
                                    onUpdateTask(task.id, {
                                      status: e.target.value as Task['status'],
                                    })
                                  }
                                  className="text-xs font-bold px-2.5 py-1 rounded-xl bg-surface border border-border text-foreground focus:outline-none focus:border-blue-500 cursor-pointer"
                                >
                                  {TASK_STATUS_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {t(opt.labelKey)}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            )}

                            {/* Priority (Inline Selectable) */}
                            {visibleCols.priority && (
                              <td className="px-4 py-3">
                                <select
                                  value={task.priority}
                                  onChange={(e) =>
                                    onUpdateTask(task.id, {
                                      priority: e.target.value as Task['priority'],
                                    })
                                  }
                                  className="text-xs font-bold px-2 py-0.5 rounded-lg bg-surface border border-border text-foreground focus:outline-none focus:border-blue-500 cursor-pointer"
                                >
                                  {TASK_PRIORITY_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {t(opt.labelKey)}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            )}

                            {/* Subtasks Progress */}
                            {visibleCols.subtasks && (
                              <td className="px-4 py-3 font-semibold text-muted-foreground text-[11px]">
                                {totalSubs > 0 ? (
                                  <span className="px-2 py-0.5 rounded-full bg-surface border border-border">
                                    {formatAppNumber(completedSubs, undefined, activeLang)}/
                                    {formatAppNumber(totalSubs, undefined, activeLang)}
                                  </span>
                                ) : (
                                  '-'
                                )}
                              </td>
                            )}

                            {/* Category / List */}
                            {visibleCols.category && (
                              <td className="px-4 py-3 text-[11px] text-foreground font-semibold">
                                {task.category?.name ? (
                                  <span className="inline-block px-2 py-0.5 rounded bg-surface border border-border truncate max-w-[120px]">
                                    {task.category.name}
                                  </span>
                                ) : (
                                  '-'
                                )}
                              </td>
                            )}

                            {/* Due Date (Inline Date Picker) */}
                            {visibleCols.dueDate && (
                              <td className="px-4 py-3">
                                <input
                                  type="date"
                                  value={task.due_date ? task.due_date.split('T')[0] : ''}
                                  onChange={(e) =>
                                    onUpdateTask(task.id, {
                                      due_date: e.target.value ? `${e.target.value}T23:59:59` : null,
                                    })
                                  }
                                  className="text-[11px] px-2 py-1 rounded bg-transparent hover:bg-surface border border-transparent hover:border-border text-foreground focus:outline-none focus:border-blue-500 cursor-pointer"
                                />
                              </td>
                            )}

                            {/* Action Buttons */}
                            {visibleCols.actions && (
                              <td className="px-4 py-3 text-end">
                                <button
                                  type="button"
                                  onClick={() => onDeleteTask(task.id)}
                                  className="p-1 hover:text-rose-600 text-muted-foreground rounded transition cursor-pointer"
                                  title={t('tasks.table.deleteTaskTooltip')}
                                  aria-label={t('tasks.table.deleteTaskTooltip')}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Inline Quick Add at bottom of group */}
              {!isCollapsed && (
                <div className="p-3 bg-surface/30 border-t border-border">
                  {addingInGroup === group.key ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        autoFocus
                        placeholder={t('tasks.table.newTaskPlaceholder')}
                        value={inlineTaskTitle}
                        onChange={(e) => setInlineTaskTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleInlineAddSubmit(group.key);
                          if (e.key === 'Escape') setAddingInGroup(null);
                        }}
                        className="flex-1 text-xs px-3 py-1.5 rounded-xl bg-surface border border-blue-500 text-foreground outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleInlineAddSubmit(group.key)}
                        className="px-3 py-1.5 text-xs font-bold rounded-xl bg-blue-600 text-white cursor-pointer hover:bg-blue-700"
                      >
                        {t('common.save')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddingInGroup(null)}
                        className="px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        {t('common.cancel')}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAddingInGroup(group.key);
                        setInlineTaskTitle('');
                      }}
                      className="text-xs font-semibold text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                      <span>{t('tasks.table.addNewTask')}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
