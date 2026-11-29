'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  CheckSquare,
  FolderKanban,
  GraduationCap,
  Flame,
  ArrowUpRight,
  Clock,
  Calendar,
  CheckCircle2,
  TrendingUp,
  Target,
  Sparkles,
  BookOpen,
  Bell,
  Plus,
  ArrowRight,
  Check,
  Lightbulb,
  AlertTriangle,
} from 'lucide-react';
import api, { getCachedData } from '@/lib/api';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DashboardSkeleton } from '@/components/ui/Skeleton';
import {
  FadeIn,
  StaggerContainer,
  StaggerItem,
  AnimatedNumber,
  AnimatedList,
  AnimatedItem,
} from '@/components/animations';
import { SPRING_TRANSITIONS } from '@/lib/animations';

export default function DashboardPage() {
  // Synchronous cache read for 0ms return renders
  const [data, setData] = useState<any>(() => getCachedData<any>('/dashboard'));
  const [loading, setLoading] = useState<boolean>(() => !getCachedData('/dashboard'));

  const fetchDashboard = useCallback(async (silent = false) => {
    try {
      if (!silent && !data) {
        setLoading(true);
      }
      const res = await api.get('/dashboard');
      if (res.data?.success) {
        setData(res.data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [data]);

  useEffect(() => {
    // If we already have cached data, revalidate silently in the background
    const hasCache = !!getCachedData('/dashboard');
    fetchDashboard(hasCache);
  }, []);

  // Smooth, instant Optimistic Task Toggle
  const handleToggleTask = async (taskId: number) => {
    if (!data) return;

    const previousData = data;
    const targetTask = data.today_tasks?.find((t: any) => t.id === taskId);
    if (!targetTask) return;

    const willComplete = targetTask.status !== 'completed';
    const updatedStatus = willComplete ? 'completed' : 'todo';
    const completedDiff = willComplete ? 1 : -1;
    const currentCompleted = data.metrics?.tasks_completed_count || 0;
    const newCompletedCount = Math.max(0, currentCompleted + completedDiff);
    const totalCount = data.metrics?.tasks_total_count || 1;
    const newPercentage = Math.round((newCompletedCount / Math.max(1, totalCount)) * 100);

    // Instant UI update
    setData((prev: any) => ({
      ...prev,
      today_tasks: prev.today_tasks?.map((t: any) =>
        t.id === taskId ? { ...t, status: updatedStatus } : t
      ),
      metrics: {
        ...prev.metrics,
        tasks_completed_count: newCompletedCount,
        completion_rate_percentage: newPercentage,
      },
    }));

    // Background sync
    try {
      const res = await api.patch(`/tasks/${taskId}/toggle`);
      if (!res.data?.success) {
        setData(previousData);
      } else {
        fetchDashboard(true);
      }
    } catch (err) {
      console.error(err);
      setData(previousData);
    }
  };

  // Smooth, instant Optimistic Habit Toggle
  const handleToggleHabit = async (habitId: number) => {
    if (!data) return;

    const previousData = data;
    const targetHabit = data.habits?.find((h: any) => h.id === habitId);
    if (!targetHabit) return;

    const willComplete = !targetHabit.is_completed_today;
    const streakDiff = willComplete ? 1 : -1;
    const newStreak = Math.max(0, (targetHabit.current_streak || 0) + streakDiff);
    const completedTodayDiff = willComplete ? 1 : -1;
    const newCompletedToday = Math.max(
      0,
      (data.metrics?.habits_completed_today_count || 0) + completedTodayDiff
    );

    // Instant UI update
    setData((prev: any) => ({
      ...prev,
      habits: prev.habits?.map((h: any) =>
        h.id === habitId
          ? { ...h, is_completed_today: willComplete, current_streak: newStreak }
          : h
      ),
      metrics: {
        ...prev.metrics,
        habits_completed_today_count: newCompletedToday,
      },
    }));

    // Background sync
    try {
      const res = await api.post(`/habits/${habitId}/toggle`);
      if (!res.data?.success) {
        setData(previousData);
      } else {
        fetchDashboard(true);
      }
    } catch (err) {
      console.error(err);
      setData(previousData);
    }
  };

  if (loading && !data) {
    return <DashboardSkeleton />;
  }

  if (!data) {
    return <DashboardSkeleton />;
  }

  const {
    metrics = {},
    today_tasks = [],
    active_projects = [],
    habits = [],
    goals = [],
    upcoming_examinations = [],
    recent_exam_results = [],
    recent_notifications = [],
    weekly_productivity = [],
  } = data;

  return (
    <div className="space-y-8">
      {/* Top Banner / Workspace Summary */}
      <FadeIn direction="down">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-card p-4 sm:p-6 rounded-2xl border border-border shadow-xs">
          <div>
            <h2 className="text-xl font-bold text-foreground tracking-tight">
              Welcome back to your workspace!
            </h2>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              You have{' '}
              <span className="font-semibold text-foreground">
                <AnimatedNumber value={metrics.tasks_in_progress_count || 0} /> tasks
              </span>{' '}
              in progress,{' '}
              <span className="font-semibold text-foreground">
                <AnimatedNumber value={metrics.upcoming_examinations_count || 0} /> scheduled exams
              </span>
              , and{' '}
              <span className="font-semibold text-foreground">
                <AnimatedNumber value={metrics.total_study_hours || 0} /> hours
              </span>{' '}
              studied.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <Link href="/tasks" prefetch={true}>
              <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />}>
                New Task
              </Button>
            </Link>
            <Link href="/examinations" prefetch={true}>
              <Button size="sm" variant="secondary" leftIcon={<GraduationCap className="h-3.5 w-3.5" />}>
                Exams
              </Button>
            </Link>
            <Link href="/notifications" prefetch={true}>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Bell className="h-3.5 w-3.5" />}
                className="relative"
              >
                Alerts
                {metrics.unread_notifications_count > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-bold">
                    {metrics.unread_notifications_count}
                  </span>
                )}
              </Button>
            </Link>
          </div>
        </div>
      </FadeIn>

      {/* Transparent Rule-Based Insights Banner */}
      {data.insights && data.insights.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.insights.slice(0, 2).map((ins: any) => (
            <div
              key={ins.id}
              className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-3 ${
                ins.type === 'warning'
                  ? 'bg-rose-50/70 border-rose-200 text-rose-950'
                  : ins.type === 'success'
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                  : 'bg-neutral-50 dark:bg-neutral-800/30 border-neutral-200 dark:border-neutral-800 text-foreground'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {ins.type === 'warning' ? (
                  <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                ) : ins.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <Lightbulb className="h-4 w-4 text-amber-500 shrink-0" />
                )}
                <div>
                  <span className="font-bold block">{ins.title}</span>
                  <span className="text-[11px] opacity-90">{ins.message}</span>
                </div>
              </div>
              <Link href="/analytics" className="shrink-0 text-[11px] font-bold underline hover:opacity-80">
                Detail
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* 5 Core Metrics Cards: Clickable to Features with Staggered Entrance & Animated Numbers */}
      <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Metric 1: Tasks Completion */}
        <StaggerItem>
          <Link href="/tasks" prefetch={true} className="block group focus:outline-hidden">
            <Card interactive className="transition-all group-hover:border-neutral-400 dark:group-hover:border-neutral-600">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 group-hover:text-foreground transition-colors">
                    Task Completion
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 group-hover:bg-neutral-200 dark:group-hover:bg-neutral-700 transition-colors">
                    <CheckSquare className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-foreground">
                    <AnimatedNumber value={metrics.completion_rate_percentage || 0} />%
                  </span>
                  <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                    (<AnimatedNumber value={metrics.tasks_completed_count || 0} />/
                    <AnimatedNumber value={metrics.tasks_total_count || 0} />)
                  </span>
                </div>
              </CardContent>
            </Card>
          </Link>
        </StaggerItem>

        {/* Metric 2: Active Projects */}
        <StaggerItem>
          <Link href="/projects" prefetch={true} className="block group focus:outline-hidden">
            <Card interactive className="transition-all group-hover:border-neutral-400 dark:group-hover:border-neutral-600">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 group-hover:text-foreground transition-colors">
                    Active Projects
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 group-hover:bg-neutral-200 dark:group-hover:bg-neutral-700 transition-colors">
                    <FolderKanban className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-foreground">
                    <AnimatedNumber value={metrics.active_projects_count || 0} />
                  </span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                    <AnimatedNumber value={metrics.average_project_progress || 0} />% avg
                  </span>
                </div>
              </CardContent>
            </Card>
          </Link>
        </StaggerItem>

        {/* Metric 3: Active Habit Streaks */}
        <StaggerItem>
          <Link href="/habits" prefetch={true} className="block group focus:outline-hidden">
            <Card interactive className="transition-all group-hover:border-neutral-400 dark:group-hover:border-neutral-600">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 group-hover:text-foreground transition-colors">
                    Habit Streaks
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 group-hover:bg-neutral-200 dark:group-hover:bg-neutral-700 transition-colors">
                    <Flame className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-foreground">
                    <AnimatedNumber value={metrics.habits_active_streak_sum ?? metrics.active_habit_streaks ?? 0} />d
                  </span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                    <AnimatedNumber value={metrics.habits_completed_today_count || 0} /> today
                  </span>
                </div>
              </CardContent>
            </Card>
          </Link>
        </StaggerItem>

        {/* Metric 4: Scheduled Exams */}
        <StaggerItem>
          <Link href="/examinations" prefetch={true} className="block group focus:outline-hidden">
            <Card interactive className="transition-all group-hover:border-neutral-400 dark:group-hover:border-neutral-600">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 group-hover:text-foreground transition-colors">
                    Upcoming Exams
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 group-hover:bg-neutral-200 dark:group-hover:bg-neutral-700 transition-colors">
                    <GraduationCap className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-foreground">
                    <AnimatedNumber value={metrics.upcoming_examinations_count || 0} />
                  </span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">Active Window</span>
                </div>
              </CardContent>
            </Card>
          </Link>
        </StaggerItem>

        {/* Metric 5: Focus Study Hours */}
        <StaggerItem>
          <Link href="/learning" prefetch={true} className="block group focus:outline-hidden">
            <Card interactive className="transition-all group-hover:border-neutral-400 dark:group-hover:border-neutral-600">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 group-hover:text-foreground transition-colors">
                    Study Sessions
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 group-hover:bg-neutral-200 dark:group-hover:bg-neutral-700 transition-colors">
                    <BookOpen className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-foreground">
                    <AnimatedNumber value={metrics.total_study_hours || 0} />h
                  </span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">Deep focus</span>
                </div>
              </CardContent>
            </Card>
          </Link>
        </StaggerItem>
      </StaggerContainer>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Tasks, Projects, Weekly Productivity */}
        <div className="lg:col-span-2 space-y-6">
          {/* Section 1: Today's Priorities */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-foreground" />
                <h3 className="text-base font-bold text-foreground">Today's Priorities & Deadlines</h3>
              </div>
              <Link
                href="/tasks"
                prefetch={true}
                className="text-xs font-semibold text-neutral-500 hover:text-foreground flex items-center gap-1 transition-colors"
              >
                View all tasks <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>

            {today_tasks.length > 0 ? (
              <AnimatedList className="space-y-2.5">
                {today_tasks.map((task: any) => (
                  <AnimatedItem
                    key={task.id}
                    layoutId={`dashboard-task-${task.id}`}
                    className="flex items-center justify-between p-4 rounded-2xl bg-card border border-border shadow-xs hover:border-neutral-400 dark:hover:border-neutral-600 transition"
                  >
                    <div className="flex items-center gap-3">
                      <motion.button
                        whileTap={{ scale: 0.88 }}
                        transition={SPRING_TRANSITIONS.tight}
                        onClick={() => handleToggleTask(task.id)}
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition cursor-pointer ${
                          task.status === 'completed'
                            ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 border-transparent'
                            : 'border-border hover:border-neutral-500 bg-surface'
                        }`}
                      >
                        {task.status === 'completed' && <Check className="h-3.5 w-3.5" />}
                      </motion.button>

                      <div>
                        <h4
                          className={`text-sm font-bold transition-all ${
                            task.status === 'completed'
                              ? 'line-through text-neutral-400 dark:text-neutral-500'
                              : 'text-foreground'
                          }`}
                        >
                          {task.title}
                        </h4>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                          {task.project?.title || 'General Task'} • Due{' '}
                          {task.due_date
                            ? new Date(task.due_date).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'Today'}
                        </p>
                      </div>
                    </div>
                  </AnimatedItem>
                ))}
              </AnimatedList>
            ) : (
              <div className="p-6 text-center rounded-2xl border border-border/60 bg-surface">
                <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                  No priority tasks scheduled for today. Great job!
                </p>
              </div>
            )}
          </div>

          {/* Section 2: Active Projects Portfolio */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderKanban className="h-4 w-4 text-foreground" />
                <h3 className="text-base font-bold text-foreground">Active Projects</h3>
              </div>
              <Link
                href="/projects"
                prefetch={true}
                className="text-xs font-semibold text-neutral-500 hover:text-foreground flex items-center gap-1 transition-colors"
              >
                All projects <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>

            {active_projects.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {active_projects.map((proj: any) => (
                  <Link
                    key={proj.id}
                    href="/projects"
                    prefetch={true}
                    className="block group focus:outline-hidden"
                  >
                    <motion.div
                      whileHover={{ y: -2 }}
                      transition={SPRING_TRANSITIONS.tight}
                      className="p-4 rounded-2xl bg-card border border-border shadow-xs space-y-3 hover:shadow-md hover:border-neutral-400 dark:hover:border-neutral-600 transition"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-foreground group-hover:underline transition-colors truncate">
                          {proj.title}
                        </h4>
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                          <span>Progress</span>
                          <span className="text-foreground font-semibold">{proj.progress}%</span>
                        </div>
                        <div className="h-2 w-full bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${proj.progress}%` }}
                            transition={SPRING_TRANSITIONS.snappy}
                            className="h-full bg-neutral-900 dark:bg-white rounded-full"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
                        <span>
                          {proj.completed_tasks_count || 0}/{proj.tasks_count || 0} Tasks
                        </span>
                        <span>
                          {proj.deadline ? new Date(proj.deadline).toLocaleDateString() : 'No date'}
                        </span>
                      </div>
                    </motion.div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center rounded-2xl border border-border/60 bg-surface">
                <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                  No active projects in progress.
                </p>
              </div>
            )}
          </div>

          {/* Section 3: Weekly Productivity Activity Trend */}
          <div className="bg-card p-5 rounded-2xl border border-border shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
                  Weekly Completion Velocity
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">Tasks completed over the past 7 days.</p>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-2 pt-2">
              {weekly_productivity.map((day: any, i: number) => {
                const count = day.completed || 0;
                const hasActivity = count > 0;
                return (
                  <div key={day.date} className="flex flex-col items-center gap-1.5 text-center min-w-0">
                    <div className="h-24 w-full flex items-end justify-center bg-transparent rounded-xl p-1 overflow-hidden">
                      <motion.div
                        initial={{ height: "0%" }}
                        animate={{
                          height: hasActivity ? `${Math.min(100, Math.max(16, count * 25))}%` : "0%",
                        }}
                        transition={{
                          ...SPRING_TRANSITIONS.snappy,
                          delay: i * 0.04,
                        }}
                        className={`w-full rounded-t-md transition-colors ${
                          hasActivity ? 'bg-neutral-900 dark:bg-white' : 'bg-transparent'
                        }`}
                      />
                    </div>
                    <div className="w-full border-t border-border" />
                    <span className="text-[11px] font-bold text-foreground">
                      <AnimatedNumber value={count} />
                    </span>
                    <span className="text-[10px] sm:text-xs text-neutral-500 dark:text-neutral-400 truncate max-w-full">
                      {typeof day.day === 'string' ? day.day.slice(0, 3) : day.day}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column (1 Col): Habits, Goals, Exams, Notifications */}
        <div className="space-y-6">
          {/* Quick Habit Check-ins */}
          <div className="bg-card p-5 rounded-2xl border border-border shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-foreground" />
                <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
                  Habit Streaks
                </h3>
              </div>
              <Link
                href="/habits"
                prefetch={true}
                className="text-xs font-semibold text-neutral-500 hover:text-foreground flex items-center gap-1 transition-colors"
              >
                All <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>

            <AnimatedList className="space-y-2.5">
              {habits.length > 0 ? (
                habits.map((habit: any) => (
                  <AnimatedItem
                    key={habit.id}
                    layoutId={`dashboard-habit-${habit.id}`}
                    className="flex items-center justify-between p-3 rounded-xl border border-border bg-surface"
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-neutral-200 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 font-bold text-xs">
                        {habit.current_streak}d
                      </div>
                      <span className="text-xs font-bold text-foreground truncate">
                        {habit.title}
                      </span>
                    </div>

                    <Button
                      size="sm"
                      variant={habit.is_completed_today ? 'secondary' : 'primary'}
                      onClick={() => handleToggleHabit(habit.id)}
                      className="h-7 text-xs px-2.5 cursor-pointer"
                    >
                      {habit.is_completed_today ? 'Done ✓' : 'Check'}
                    </Button>
                  </AnimatedItem>
                ))
              ) : (
                <p className="text-xs text-neutral-400 italic">No habits registered yet.</p>
              )}
            </AnimatedList>
          </div>

          {/* Goals & OKRs Snapshot */}
          <div className="bg-card p-5 rounded-2xl border border-border shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-foreground" />
                <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
                  Goals & OKRs
                </h3>
              </div>
              <Link
                href="/goals"
                prefetch={true}
                className="text-xs font-semibold text-neutral-500 hover:text-foreground flex items-center gap-1 transition-colors"
              >
                All <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="space-y-3">
              {goals.length > 0 ? (
                goals.slice(0, 3).map((goal: any) => (
                  <div key={goal.id} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold text-foreground">
                      <span className="truncate">{goal.title}</span>
                      <span className="text-neutral-500 dark:text-neutral-400 font-semibold">{goal.progress}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${goal.progress}%` }}
                        transition={SPRING_TRANSITIONS.snappy}
                        className="h-full bg-neutral-900 dark:bg-white rounded-full"
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-neutral-400 italic">No active goals configured.</p>
              )}
            </div>
          </div>

          {/* Dedicated Examination Countdown & Scorecards */}
          <div className="bg-card p-5 rounded-2xl border border-border shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-foreground" />
                <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
                  Upcoming Exams
                </h3>
              </div>
              <Link
                href="/examinations"
                prefetch={true}
                className="text-xs font-semibold text-neutral-500 hover:text-foreground flex items-center gap-1 transition-colors"
              >
                Portal <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="space-y-2.5">
              {upcoming_examinations.length > 0 ? (
                upcoming_examinations.slice(0, 2).map((exam: any) => (
                  <motion.div
                    key={exam.id}
                    whileHover={{ scale: 1.01 }}
                    transition={SPRING_TRANSITIONS.tight}
                    className="p-3 rounded-xl border border-border bg-surface flex items-center justify-between"
                  >
                    <div>
                      <h4 className="text-xs font-bold text-foreground">{exam.title}</h4>
                      <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                        {exam.duration_minutes} mins • Passing: {exam.passing_score}%
                      </p>
                    </div>
                    <Link href={`/examinations`} prefetch={true}>
                      <Button size="sm" variant="secondary" className="h-7 text-xs px-2.5">
                        Prepare
                      </Button>
                    </Link>
                  </motion.div>
                ))
              ) : (
                <p className="text-xs text-neutral-400 italic">No scheduled exams in this window.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
