'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Calendar as CalendarIcon,
  CheckSquare,
  FolderKanban,
  GraduationCap,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';

export default function CalendarPage() {
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  useEffect(() => {
    fetchEvents();
  }, [currentDate]);

  const formatLocalDate = (d: Date): string => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const firstOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
      const lastOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);

      // Pad 7 days before and after so grid leading/trailing days are covered
      const startPadded = new Date(firstOfMonth);
      startPadded.setDate(startPadded.getDate() - 7);
      const endPadded = new Date(lastOfMonth);
      endPadded.setDate(endPadded.getDate() + 7);

      const response = await api.get('/calendar/events', {
        params: {
          start: formatLocalDate(startPadded),
          end: formatLocalDate(endPadded),
        },
      });

      if (response.data?.success) {
        setEvents(response.data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const monthName = currentDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });

  // Compute days in month
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const calendarDays = [];
  for (let i = 0; i < firstDay; i++) {
    calendarDays.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarDays.push(new Date(year, month, d));
  }

  const getDayEvents = (date: Date) => {
    const targetDateStr = formatLocalDate(date);

    return events.filter((e) => {
      const raw = e.start || e.date;
      if (!raw) return false;

      // If raw contains T (ISO 8601 timestamp), parse with Date to evaluate in user's local timezone
      if (typeof raw === 'string' && raw.includes('T')) {
        const parsed = new Date(raw);
        if (!isNaN(parsed.getTime())) {
          return formatLocalDate(parsed) === targetDateStr;
        }
      }

      // If raw is a plain YYYY-MM-DD or date-first string
      const dateOnly = String(raw).split(' ')[0].split('T')[0];
      return dateOnly === targetDateStr;
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-6 rounded-2xl border border-border shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">Calendar & Schedule</h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            Unified schedule synchronizing task deadlines, project deliveries, and scheduled examinations.
          </p>
        </div>

        {/* Month Selector */}
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setCurrentDate(new Date())}
            className="text-xs font-semibold"
          >
            Today
          </Button>
          <button
            onClick={prevMonth}
            aria-label="Previous Month"
            className="rounded-xl border border-border bg-surface-elevated p-2 text-foreground hover:bg-surface transition shadow-xs cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-36 text-center text-xs font-bold text-foreground">
            {monthName}
          </span>
          <button
            onClick={nextMonth}
            aria-label="Next Month"
            className="rounded-xl border border-border bg-surface-elevated p-2 text-foreground hover:bg-surface transition shadow-xs cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-5 p-4 rounded-2xl bg-card border border-border text-xs font-semibold shadow-xs">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-neutral-900 dark:bg-white" />
          <span className="text-neutral-700 dark:text-neutral-300">Task Deadline</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-neutral-600 dark:bg-neutral-400" />
          <span className="text-neutral-700 dark:text-neutral-300">Project Delivery</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-neutral-400 dark:bg-neutral-600" />
          <span className="text-neutral-700 dark:text-neutral-300">Examination Date</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-neutral-500 dark:bg-neutral-500" />
          <span className="text-neutral-700 dark:text-neutral-300">Study Session</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-emerald-600 dark:bg-emerald-400" />
          <span className="text-neutral-700 dark:text-neutral-300">Habit Logged</span>
        </div>
      </div>

      {/* Monthly Grid */}
      <div className="bg-card rounded-2xl border border-border shadow-xs overflow-hidden p-3 sm:p-6 space-y-4">
        <div className="overflow-x-auto w-full">
          <div className="min-w-[560px] space-y-4">
            {/* Days of Week Header */}
            <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
              <div>Sun</div>
              <div>Mon</div>
              <div>Tue</div>
              <div>Wed</div>
              <div>Thu</div>
              <div>Fri</div>
              <div>Sat</div>
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-2">
              {calendarDays.map((day, idx) => {
                if (!day) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="h-28 rounded-xl bg-surface/50 border border-border/50 p-2"
                    />
                  );
                }

                const isToday = day.toDateString() === new Date().toDateString();
                const dayEvents = getDayEvents(day);

                return (
                  <div
                    key={formatLocalDate(day)}
                    onClick={() => {
                      setSelectedDay(day);
                      setIsDetailOpen(true);
                    }}
                    className={`h-28 rounded-xl p-2 border transition overflow-y-auto space-y-1 cursor-pointer select-none ${
                      isToday
                        ? 'border-neutral-900 dark:border-white bg-surface-elevated ring-1 ring-neutral-400 dark:ring-neutral-600'
                        : 'border-border bg-card hover:border-neutral-400 dark:hover:border-neutral-600 hover:bg-surface-elevated'
                    }`}
                  >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span
                    className={`h-5 w-5 rounded-full flex items-center justify-center text-[10px] ${
                      isToday ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900' : 'text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    {day.getDate()}
                  </span>
                  {dayEvents.length > 0 && (
                    <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-semibold">
                      {dayEvents.length} items
                    </span>
                  )}
                </div>

                {/* Day events pills */}
                <div className="space-y-1">
                  {dayEvents.slice(0, 2).map((ev: any, i: number) => {
                    const isExam = ev.type === 'examination' || ev.type === 'exam';
                    const isProject = ev.type === 'project';
                    const isSession = ev.type === 'learning_session' || ev.type === 'study_session';
                    const isHabit = ev.type === 'habit';

                    let pillClass = 'bg-neutral-100 dark:bg-neutral-800 text-foreground border border-neutral-300 dark:border-neutral-700';
                    if (isExam) pillClass = 'bg-neutral-200 dark:bg-neutral-700 text-foreground border border-neutral-400 dark:border-neutral-600';
                    else if (isProject) pillClass = 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900';
                    else if (isSession) pillClass = 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800';
                    else if (isHabit) pillClass = 'bg-neutral-100 dark:bg-neutral-800 text-foreground border border-neutral-300 dark:border-neutral-700';

                    return (
                      <div
                        key={i}
                        title={ev.title}
                        className={`truncate text-[10px] font-bold px-1.5 py-0.5 rounded-md ${pillClass}`}
                      >
                        {ev.title}
                      </div>
                    );
                  })}
                  {dayEvents.length > 2 && (
                    <span className="text-[9px] font-bold text-neutral-400 dark:text-neutral-500 pl-1 block">
                      +{dayEvents.length - 2} more
                    </span>
                  )}
                </div>
              </div>
            );
          })}
            </div>
          </div>
        </div>
      </div>

      {/* DAY EVENT DETAILS MODAL */}
      {selectedDay && (
        <Modal
          isOpen={isDetailOpen}
          onClose={() => setIsDetailOpen(false)}
          title={`Schedule for ${selectedDay.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}`}
          description="Detailed breakdown of scheduled tasks, deliveries, sessions, and examinations."
          footer={
            <Button size="sm" onClick={() => setIsDetailOpen(false)}>
              Close
            </Button>
          }
        >
          {(() => {
            const dayEvents = getDayEvents(selectedDay);
            if (dayEvents.length === 0) {
              return (
                <div className="py-8 text-center space-y-2">
                  <CalendarIcon className="h-8 w-8 text-neutral-300 dark:text-neutral-600 mx-auto" />
                  <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">No events scheduled for this day</p>
                  <p className="text-xs text-neutral-400 dark:text-neutral-500">Tasks with due dates or scheduled examinations will automatically populate here.</p>
                </div>
              );
            }

            return (
              <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                {dayEvents.map((ev: any, idx: number) => {
                  const isExam = ev.type === 'examination' || ev.type === 'exam';
                  const isProject = ev.type === 'project';
                  const isSession = ev.type === 'learning_session' || ev.type === 'study_session';
                  const isHabit = ev.type === 'habit';

                  let badgeVariant: any = 'todo';
                  let targetHref = '/tasks';
                  let typeLabel = 'Task';

                  if (isExam) {
                    badgeVariant = 'urgent';
                    targetHref = '/examinations';
                    typeLabel = 'Examination';
                  } else if (isProject) {
                    badgeVariant = 'in_progress';
                    targetHref = '/projects';
                    typeLabel = 'Project Delivery';
                  } else if (isSession) {
                    badgeVariant = 'secondary';
                    targetHref = '/learning';
                    typeLabel = 'Study Session';
                  } else if (isHabit) {
                    badgeVariant = 'completed';
                    targetHref = '/habits';
                    typeLabel = 'Habit Routine';
                  }

                  return (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl border border-border bg-card hover:bg-surface-elevated transition space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Badge variant={badgeVariant}>{typeLabel}</Badge>
                            {ev.status && (
                              <span className="text-[10px] font-semibold uppercase text-text-secondary">
                                {ev.status}
                              </span>
                            )}
                          </div>
                          <h4 className="text-sm font-bold text-foreground leading-snug">
                            {ev.title}
                          </h4>
                        </div>

                        <Link
                          href={targetHref}
                          className="shrink-0 text-xs font-semibold text-foreground hover:opacity-80 flex items-center gap-1 hover:underline"
                        >
                          View <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>

                      {ev.description && (
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                          {ev.description}
                        </p>
                      )}

                      {(ev.start || ev.date) && (
                        <div className="flex items-center gap-1.5 text-[11px] text-neutral-400 dark:text-neutral-500 font-medium">
                          <Clock className="h-3 w-3" />
                          <span>
                            {(() => {
                              const raw = ev.start || ev.date;
                              if (typeof raw === 'string' && !raw.includes('T') && !raw.includes(':')) {
                                return 'All Day';
                              }
                              const d = new Date(raw);
                              if (isNaN(d.getTime()) || (d.getHours() === 0 && d.getMinutes() === 0)) {
                                return 'All Day';
                              }
                              return d.toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              });
                            })()}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </Modal>
      )}
    </div>
  );
}
