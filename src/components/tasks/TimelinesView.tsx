'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Task, ProjectMilestoneItem } from './types';
import { formatAppDate, formatAppNumber } from '@/lib/locale';
import { normalizeLocaleCode } from '@/lib/i18n/languages';
import { UserAvatar } from '@/components/ui/UserAvatar';

interface TimelinesViewProps {
  tasks: Task[];
  milestones?: ProjectMilestoneItem[];
  onUpdateTaskDates: (taskId: number, startDate: string, dueDate: string) => Promise<void>;
  onOpenTaskDetail: (task: Task) => void;
  onQuickAddTask: (defaults?: Partial<Task>) => void;
}

type ZoomLevel = 'D' | 'W' | 'M' | 'Q' | 'Y';

const ZOOM_LEVELS: ReadonlyArray<{ id: ZoomLevel; shortKey: string; labelKey: string }> = [
  { id: 'D', shortKey: 'tasks.timelines.zoomShort.D', labelKey: 'tasks.timelines.zoom.D' },
  { id: 'W', shortKey: 'tasks.timelines.zoomShort.W', labelKey: 'tasks.timelines.zoom.W' },
  { id: 'M', shortKey: 'tasks.timelines.zoomShort.M', labelKey: 'tasks.timelines.zoom.M' },
  { id: 'Q', shortKey: 'tasks.timelines.zoomShort.Q', labelKey: 'tasks.timelines.zoom.Q' },
  { id: 'Y', shortKey: 'tasks.timelines.zoomShort.Y', labelKey: 'tasks.timelines.zoom.Y' },
];

export function TimelinesView({
  tasks,
  milestones = [],
  onUpdateTaskDates,
  onOpenTaskDetail,
  onQuickAddTask,
}: TimelinesViewProps) {
  const { t, i18n } = useTranslation();
  const activeLang = normalizeLocaleCode(i18n.language) ?? undefined;
  const [zoomLevel, setZoomLevel] = useState<ZoomLevel>('W');
  const [baseDate, setBaseDate] = useState<Date>(() => new Date());
  const [draggingTask, setDraggingTask] = useState<{
    taskId: number;
    type: 'move' | 'resize-start' | 'resize-due';
    startX: number;
    initialStart: Date;
    initialDue: Date;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Determine pixels per day based on zoom
  const pxPerDay = useMemo(() => {
    switch (zoomLevel) {
      case 'D':
        return 48;
      case 'W':
        return 20;
      case 'M':
        return 8;
      case 'Q':
        return 3;
      case 'Y':
        return 1.2;
    }
  }, [zoomLevel]);

  // Determine timeline window (start date and end date)
  const { timelineStart, timelineEnd, totalDays, intervals } = useMemo(() => {
    const start = new Date(baseDate);
    // Center around baseDate
    const daysBefore = zoomLevel === 'D' ? 10 : zoomLevel === 'W' ? 30 : zoomLevel === 'M' ? 60 : 120;
    const daysAfter = zoomLevel === 'D' ? 30 : zoomLevel === 'W' ? 90 : zoomLevel === 'M' ? 180 : 360;

    start.setDate(start.getDate() - daysBefore);
    start.setHours(0, 0, 0, 0);

    const end = new Date(baseDate);
    end.setDate(end.getDate() + daysAfter);
    end.setHours(23, 59, 59, 999);

    const diffDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));

    // Generate intervals for header
    const intervalList: { date: Date; label: string; subLabel: string; leftPx: number }[] = [];
    const stepDays = zoomLevel === 'D' ? 1 : zoomLevel === 'W' ? 7 : zoomLevel === 'M' ? 14 : 30;

    for (let i = 0; i < diffDays; i += stepDays) {
      const curDate = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
      intervalList.push({
        date: curDate,
        label: formatAppDate(curDate, { month: 'short', year: 'numeric' }, activeLang),
        subLabel: formatAppDate(curDate, { day: 'numeric', month: 'short' }, activeLang),
        leftPx: i * pxPerDay,
      });
    }

    return {
      timelineStart: start,
      timelineEnd: end,
      totalDays: diffDays,
      intervals: intervalList,
    };
  }, [baseDate, zoomLevel, pxPerDay, activeLang]);

  // Today position in pixels
  const todayPx = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = (today.getTime() - timelineStart.getTime()) / (1000 * 60 * 60 * 24);
    return diff * pxPerDay;
  }, [timelineStart, pxPerDay]);

  // Task bar calculation
  const taskRows = useMemo(() => {
    return tasks.map((task, idx) => {
      // If task has no start_date, fallback to created_at or due_date - 3 days
      const dDate = task.due_date ? new Date(task.due_date) : new Date(Date.now() + 7 * 86400000);
      const sDate = task.start_date
        ? new Date(task.start_date)
        : new Date(dDate.getTime() - 4 * 86400000);

      const startOffsetDays = (sDate.getTime() - timelineStart.getTime()) / (1000 * 60 * 60 * 24);
      const durationDays = Math.max(1, (dDate.getTime() - sDate.getTime()) / (1000 * 60 * 60 * 24));

      const leftPx = startOffsetDays * pxPerDay;
      const widthPx = Math.max(32, durationDays * pxPerDay);

      // Conflict detection: does any prerequisite finish AFTER this task starts?
      const hasConflict = task.dependencies?.some((dep) => {
        const depTask = tasks.find((t) => t.id === dep.id);
        if (!depTask || !depTask.due_date) return false;
        return new Date(depTask.due_date).getTime() > sDate.getTime();
      });

      const isOverdue = dDate < new Date() && task.status !== 'completed';

      return {
        task,
        sDate,
        dDate,
        leftPx,
        widthPx,
        rowIndex: idx,
        topPx: idx * 46 + 12,
        hasConflict,
        isOverdue,
      };
    });
  }, [tasks, timelineStart, pxPerDay]);

  // Milestones positions
  const milestoneMarkers = useMemo(() => {
    return milestones.map((m) => {
      const mDate = m.due_date ? new Date(m.due_date) : new Date();
      const offsetDays = (mDate.getTime() - timelineStart.getTime()) / (1000 * 60 * 60 * 24);
      return {
        ...m,
        date: mDate,
        leftPx: offsetDays * pxPerDay,
      };
    });
  }, [milestones, timelineStart, pxPerDay]);

  // Dependencies SVG connectors (curves from prerequisite task end to dependent task start)
  const dependencyLines = useMemo(() => {
    const lines: {
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      isConflict: boolean;
    }[] = [];

    taskRows.forEach((row) => {
      if (row.task.dependencies && row.task.dependencies.length > 0) {
        row.task.dependencies.forEach((dep) => {
          const parentRow = taskRows.find((r) => r.task.id === dep.id);
          if (parentRow) {
            const x1 = parentRow.leftPx + parentRow.widthPx;
            const y1 = parentRow.topPx + 16;
            const x2 = row.leftPx;
            const y2 = row.topPx + 16;
            const isConflict = parentRow.dDate.getTime() > row.sDate.getTime();
            lines.push({ x1, y1, x2, y2, isConflict });
          }
        });
      }
    });

    return lines;
  }, [taskRows]);

  // Mouse drag handlers for shifting and resizing task bars
  const handleMouseDown = (
    e: React.MouseEvent,
    taskId: number,
    type: 'move' | 'resize-start' | 'resize-due',
    sDate: Date,
    dDate: Date
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setDraggingTask({
      taskId,
      type,
      startX: e.clientX,
      initialStart: new Date(sDate),
      initialDue: new Date(dDate),
    });
  };

  useEffect(() => {
    if (!draggingTask) return;

    const handleMouseMove = (e: MouseEvent) => {
      // Calculate delta in days
      const deltaX = e.clientX - draggingTask.startX;
      const deltaDays = Math.round(deltaX / pxPerDay);
      if (deltaDays === 0) return;

      const newStart = new Date(draggingTask.initialStart);
      const newDue = new Date(draggingTask.initialDue);

      if (draggingTask.type === 'move') {
        newStart.setDate(newStart.getDate() + deltaDays);
        newDue.setDate(newDue.getDate() + deltaDays);
      } else if (draggingTask.type === 'resize-start') {
        newStart.setDate(newStart.getDate() + deltaDays);
        if (newStart >= newDue) newStart.setTime(newDue.getTime() - 86400000);
      } else if (draggingTask.type === 'resize-due') {
        newDue.setDate(newDue.getDate() + deltaDays);
        if (newDue <= newStart) newDue.setTime(newStart.getTime() + 86400000);
      }
    };

    const handleMouseUp = async (e: MouseEvent) => {
      const deltaX = e.clientX - draggingTask.startX;
      const deltaDays = Math.round(deltaX / pxPerDay);

      const newStart = new Date(draggingTask.initialStart);
      const newDue = new Date(draggingTask.initialDue);

      if (draggingTask.type === 'move') {
        newStart.setDate(newStart.getDate() + deltaDays);
        newDue.setDate(newDue.getDate() + deltaDays);
      } else if (draggingTask.type === 'resize-start') {
        newStart.setDate(newStart.getDate() + deltaDays);
        if (newStart >= newDue) newStart.setTime(newDue.getTime() - 86400000);
      } else if (draggingTask.type === 'resize-due') {
        newDue.setDate(newDue.getDate() + deltaDays);
        if (newDue <= newStart) newDue.setTime(newStart.getTime() + 86400000);
      }

      const taskId = draggingTask.taskId;
      setDraggingTask(null);

      if (deltaDays !== 0) {
        await onUpdateTaskDates(
          taskId,
          newStart.toISOString(),
          newDue.toISOString()
        );
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggingTask, pxPerDay, onUpdateTaskDates]);

  // Navigate timeline window
  const shiftTimeline = (days: number) => {
    setBaseDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + days);
      return next;
    });
  };

  const jumpToToday = () => {
    setBaseDate(new Date());
  };

  return (
    <div className="space-y-4">
      {/* Timeline Controls Toolbar matching Image 3 */}
      <div className="p-3 rounded-2xl bg-card border border-border shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {/* Navigation Controls */}
          <button
            type="button"
            onClick={() => shiftTimeline(-14)}
            className="p-1.5 rounded-xl border border-border hover:bg-neutral-100 dark:hover:bg-neutral-800 text-muted-foreground hover:text-foreground transition cursor-pointer"
            title={t('tasks.timelines.shiftBackward')}
            aria-label={t('tasks.timelines.shiftBackward')}
          >
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
          </button>
          <button
            type="button"
            onClick={jumpToToday}
            className="px-3 py-1 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition cursor-pointer"
          >
            {t('tasks.timelines.today')}
          </button>
          <button
            type="button"
            onClick={() => shiftTimeline(14)}
            className="p-1.5 rounded-xl border border-border hover:bg-neutral-100 dark:hover:bg-neutral-800 text-muted-foreground hover:text-foreground transition cursor-pointer"
            title={t('tasks.timelines.shiftForward')}
            aria-label={t('tasks.timelines.shiftForward')}
          >
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          </button>

          <span className="text-xs font-bold text-foreground ms-2">
            {formatAppDate(baseDate, { month: 'long', year: 'numeric' }, activeLang)}
          </span>
        </div>

        {/* Zoom Level Selector matching Image 3 bottom right buttons [D] [W] [M] [Q] [Y] */}
        <div className="flex items-center gap-1 bg-surface p-1 rounded-xl border border-border text-xs">
          {ZOOM_LEVELS.map((lvl) => (
            <button
              key={lvl.id}
              type="button"
              onClick={() => setZoomLevel(lvl.id)}
              className={`h-7 px-2.5 rounded-lg font-extrabold transition cursor-pointer text-xs ${
                zoomLevel === lvl.id
                  ? 'bg-foreground text-background shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              title={t(lvl.labelKey)}
              aria-label={t(lvl.labelKey)}
            >
              {t(lvl.shortKey)}
            </button>
          ))}
        </div>
      </div>

      {/* Gantt Interactive Area (matching Image 3) */}
      <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden flex flex-col">
        <div
          ref={containerRef}
          className="overflow-x-auto overflow-y-hidden relative select-none"
        >
          <div
            style={{ width: `${totalDays * pxPerDay}px`, minHeight: `${Math.max(340, taskRows.length * 46 + 60)}px` }}
            className="relative"
          >
            {/* Timeline Header (Months & Days) */}
            <div className="sticky top-0 z-20 h-11 bg-surface/90 backdrop-blur-xs border-b border-border flex items-center">
              {intervals.map((int, i) => (
                <div
                  key={i}
                  style={{ left: `${int.leftPx}px` }}
                  className="absolute top-0 bottom-0 border-l border-border/80 pl-2 flex flex-col justify-center text-[10px]"
                >
                  <span className="font-extrabold text-foreground">{int.subLabel}</span>
                  <span className="text-muted-foreground text-[9px] uppercase tracking-wider">{int.label}</span>
                </div>
              ))}
            </div>

            {/* Vertical Grid Lines */}
            {intervals.map((int, i) => (
              <div
                key={`grid-${i}`}
                style={{ left: `${int.leftPx}px` }}
                className="absolute top-11 bottom-0 border-l border-border/40 pointer-events-none"
              />
            ))}

            {/* Today's Blue Vertical Marker Line matching Image 3 */}
            {todayPx >= 0 && todayPx <= totalDays * pxPerDay && (
              <div
                style={{ left: `${todayPx}px` }}
                className="absolute top-0 bottom-0 z-30 w-0.5 bg-blue-600 pointer-events-none"
              >
                <div className="sticky top-1 -translate-x-1/2 px-2 py-0.5 rounded-full bg-blue-600 text-white font-extrabold text-[9px] shadow-sm flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                  {t('tasks.timelines.today')}
                </div>
              </div>
            )}

            {/* Milestone Diamond Markers matching Image 3 */}
            {milestoneMarkers.map((m) => (
              <div
                key={`milestone-${m.id}`}
                style={{ left: `${m.leftPx}px` }}
                className="absolute top-12 z-25 -translate-x-1/2 flex flex-col items-center group cursor-pointer"
                title={t('tasks.timelines.milestoneTooltip', { title: m.title })}
              >
                <div className="h-4 w-4 bg-amber-500 rotate-45 rounded-xs shadow-md border-2 border-white dark:border-neutral-900 group-hover:scale-125 transition-transform" />
                <span className="text-[10px] font-extrabold text-amber-600 dark:text-amber-400 mt-1 whitespace-nowrap bg-surface/90 px-1.5 py-0.5 rounded shadow-2xs">
                  ⬥ {m.title}
                </span>
              </div>
            ))}

            {/* SVG Connecting Dependency Lines matching Image 3 */}
            <svg
              className="absolute inset-0 pointer-events-none z-10 w-full h-full"
              style={{ overflow: 'visible' }}
            >
              <defs>
                <marker
                  id="dep-arrow"
                  viewBox="0 0 10 10"
                  refX="6"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#71717A" />
                </marker>
                <marker
                  id="dep-arrow-conflict"
                  viewBox="0 0 10 10"
                  refX="6"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#E11D48" />
                </marker>
              </defs>

              {dependencyLines.map((line, i) => {
                const midX = line.x1 + 16;
                const pathData = `M ${line.x1} ${line.y1} L ${midX} ${line.y1} L ${midX} ${line.y2} L ${line.x2} ${line.y2}`;
                return (
                  <path
                    key={`line-${i}`}
                    d={pathData}
                    fill="none"
                    stroke={line.isConflict ? '#E11D48' : '#71717A'}
                    strokeWidth={line.isConflict ? '2' : '1.5'}
                    strokeDasharray={line.isConflict ? '4,4' : undefined}
                    markerEnd={line.isConflict ? 'url(#dep-arrow-conflict)' : 'url(#dep-arrow)'}
                  />
                );
              })}
            </svg>

            {/* Task Bars (matching Image 3 layout) */}
            <div className="pt-12">
              {taskRows.map((row) => {
                const { task, leftPx, widthPx, topPx, hasConflict, isOverdue } = row;
                const isCompleted = task.status === 'completed';

                return (
                  <div
                    key={task.id}
                    style={{
                      left: `${leftPx}px`,
                      top: `${topPx}px`,
                      width: `${widthPx}px`,
                    }}
                    className={`absolute h-8 rounded-xl flex items-center justify-between px-2.5 shadow-sm text-white transition-shadow group cursor-grab active:cursor-grabbing z-20 ${
                      isCompleted
                        ? 'bg-neutral-600 dark:bg-neutral-700'
                        : hasConflict
                        ? 'bg-rose-600 ring-2 ring-rose-400'
                        : isOverdue
                        ? 'bg-amber-600 ring-1 ring-amber-400'
                        : task.status === 'in_progress'
                        ? 'bg-blue-600'
                        : task.status === 'in_review'
                        ? 'bg-purple-600'
                        : 'bg-cyan-600'
                    }`}
                    onMouseDown={(e) => handleMouseDown(e, task.id, 'move', row.sDate, row.dDate)}
                    onClick={() => onOpenTaskDetail(task)}
                  >
                    {/* Left Resize Handle */}
                    <div
                      onMouseDown={(e) => handleMouseDown(e, task.id, 'resize-start', row.sDate, row.dDate)}
                      className="absolute left-0 top-0 bottom-0 w-2.5 cursor-ew-resize hover:bg-white/30 rounded-l-xl"
                      title={t('tasks.timelines.changeStartDate')}
                    />

                    {/* Task Title & Details */}
                    <div className="flex items-center gap-1.5 min-w-0 pe-1 select-none">
                      {hasConflict && <AlertTriangle className="h-3.5 w-3.5 text-white shrink-0" />}
                      <span className="text-xs font-bold truncate leading-none">
                        {task.title}
                      </span>
                    </div>

                    {/* Assignee Avatar on Bar (matching Image 3 e.g. "PS", "JN") */}
                    {task.assignee ? (
                      <UserAvatar
                        src={task.assignee.avatar}
                        name={task.assignee.name}
                        size="xs"
                        className="shadow-sm border border-neutral-300 ms-1"
                        title={task.assignee.name}
                      />
                    ) : (
                      <div className="h-5 w-5 rounded-full bg-black/20 text-white/80 font-bold text-[8px] flex items-center justify-center shrink-0 ms-1">
                        +
                      </div>
                    )}

                    {/* Right Resize Handle */}
                    <div
                      onMouseDown={(e) => handleMouseDown(e, task.id, 'resize-due', row.sDate, row.dDate)}
                      className="absolute right-0 top-0 bottom-0 w-2.5 cursor-ew-resize hover:bg-white/30 rounded-r-xl"
                      title={t('tasks.timelines.changeDueDate')}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer info matching Image 3 (Total tasks, dependencies count) */}
        <div className="px-4 py-2.5 bg-surface border-t border-border flex items-center justify-between text-xs text-muted-foreground flex-wrap gap-2">
          <div className="flex items-center gap-4">
            <span className="font-semibold">
              {t('tasks.timelines.stats.tasks', {
                count: formatAppNumber(tasks.length, undefined, activeLang),
              })}
            </span>
            <span className="font-semibold">
              {t('tasks.timelines.stats.dependencies', {
                count: formatAppNumber(dependencyLines.length, undefined, activeLang),
              })}
            </span>
            <span className="font-semibold">
              {t('tasks.timelines.stats.milestones', {
                count: formatAppNumber(milestones.length, undefined, activeLang),
              })}
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px]">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> {t('tasks.timelines.legend.inProgress')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-600" /> {t('tasks.timelines.legend.conflict')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500 rotate-45" /> {t('tasks.timelines.legend.milestone')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
