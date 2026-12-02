'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  Flame,
  FolderKanban,
  GraduationCap,
  TrendingUp,
  AlertCircle,
  RefreshCw,
  Award,
  BookOpen,
  Download,
  Lightbulb,
  AlertTriangle,
  Info,
} from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { formatAppNumber } from '@/lib/locale';
import { Button } from '@/components/ui/Button';
import { showToast } from '@/components/ui/Toast';
import { downloadBlobResponse, parseBlobErrorMessage } from '@/lib/download';
import { AnimatedNumber, StaggerContainer, StaggerItem } from '@/components/animations';

const RANGE_OPTIONS = [
  { id: 'today', labelKey: 'analytics.ranges.today' },
  { id: 'this_week', labelKey: 'analytics.ranges.this_week' },
  { id: 'this_month', labelKey: 'analytics.ranges.this_month' },
  { id: 'last_30_days', labelKey: 'analytics.ranges.last_30_days' },
  { id: 'custom', labelKey: 'analytics.ranges.custom' },
] as const;

const EXPORT_TYPE_OPTIONS = [
  { value: 'productivity', labelKey: 'analytics.export.productivity' },
  { value: 'tasks', labelKey: 'analytics.export.tasks' },
  { value: 'projects', labelKey: 'analytics.export.projects' },
  { value: 'reports', labelKey: 'analytics.export.reports' },
  { value: 'learning', labelKey: 'analytics.export.learning' },
  { value: 'exams', labelKey: 'analytics.export.exams' },
] as const;

const STATUS_KEYS = [
  { key: 'todo', labelKey: 'analytics.taskBreakdown.statuses.todo' },
  { key: 'in_progress', labelKey: 'analytics.taskBreakdown.statuses.in_progress' },
  { key: 'in_review', labelKey: 'analytics.taskBreakdown.statuses.in_review' },
  { key: 'completed', labelKey: 'analytics.taskBreakdown.statuses.completed' },
] as const;

const PRIORITY_KEYS = [
  { key: 'urgent', labelKey: 'analytics.taskBreakdown.priorities.urgent' },
  { key: 'high', labelKey: 'analytics.taskBreakdown.priorities.high' },
  { key: 'medium', labelKey: 'analytics.taskBreakdown.priorities.medium' },
  { key: 'low', labelKey: 'analytics.taskBreakdown.priorities.low' },
] as const;

export default function AnalyticsPage() {
  const { t } = useTranslation();
  const [data, setData] = useState<any>(null);
  const [learningData, setLearningData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Date Range State
  const [range, setRange] = useState<'today' | 'this_week' | 'this_month' | 'last_30_days' | 'custom'>('this_month');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Export State
  const [exporting, setExporting] = useState(false);
  const [exportType, setExportType] = useState<'productivity' | 'tasks' | 'projects' | 'reports' | 'learning' | 'exams'>('productivity');

  const fetchAnalytics = async () => {
    if (range === 'custom') {
      if (!startDate || !endDate) {
        return;
      }
      if (startDate > endDate) {
        showToast(t('analytics.customFilter.invalidRange'), 'error');
        return;
      }
    }

    try {
      setLoading(true);
      setError(null);
      const params: any = { range };
      if (range === 'custom' && startDate && endDate) {
        params.start_date = startDate;
        params.end_date = endDate;
      }

      const [prodRes, learnRes] = await Promise.all([
        api.get('/analytics/productivity', { params }),
        api.get('/analytics/learning', { params }),
      ]);

      if (prodRes.data?.success) {
        setData(prodRes.data.data);
      }
      if (learnRes.data?.success) {
        setLearningData(learnRes.data.data);
      }
    } catch (err: unknown) {
      setError(extractApiErrorMessage(err, t('analytics.loadProductivityFailed')));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (range !== 'custom' || (startDate && endDate)) {
      fetchAnalytics();
    }
  }, [range]);

  const handleExport = async (type: string) => {
    if (range === 'custom' && startDate && endDate && startDate > endDate) {
      showToast(t('analytics.customFilter.invalidRange'), 'error');
      return;
    }

    try {
      setExporting(true);
      const params: any = { type, range };
      if (range === 'custom' && startDate && endDate) {
        params.start_date = startDate;
        params.end_date = endDate;
      }

      const response = await api.get('/analytics/export', {
        params,
        responseType: 'blob',
      });

      const defaultFilename = `tuntas-${type}-report-${new Date().toISOString().split('T')[0]}.csv`;
      const filename = await downloadBlobResponse(response, defaultFilename);
      showToast(t('analytics.export.downloaded', { filename }), 'success');
    } catch (err) {
      const msg = await parseBlobErrorMessage(err, t('analytics.export.failed'));
      showToast(msg, 'error');
    } finally {
      setExporting(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-900 dark:border-white border-t-transparent" />
          <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">{t('analytics.loading')}</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h3 className="text-base font-bold text-foreground">{t('analytics.unavailableTitle')}</h3>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">{error || t('analytics.loadFailed')}</p>
        <Button onClick={fetchAnalytics} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>
          {t('common.retry')}
        </Button>
      </div>
    );
  }

  const tasks = data.tasks || {};
  const projects = data.projects || {};
  const habits = data.habits || {};
  const learning = data.learning || {};
  const exams = data.examinations || {};
  const insights = data.insights || [];
  const examAnalytics = learningData?.examination_analytics || {};

  const priorityColors: Record<string, string> = {
    urgent: 'bg-rose-500',
    high: 'bg-amber-500',
    medium: 'bg-neutral-600 dark:bg-neutral-400',
    low: 'bg-neutral-400 dark:bg-neutral-600',
  };

  const statusColors: Record<string, string> = {
    todo: 'bg-neutral-300 dark:bg-neutral-600',
    in_progress: 'bg-neutral-900 dark:bg-white',
    in_review: 'bg-amber-500',
    completed: 'bg-emerald-500',
  };

  return (
    <div className="space-y-8">
      {/* Page Header with Date Filter and Export Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-card p-6 rounded-3xl border border-border shadow-xs">
        <div>
          <h1 className="text-xl font-bold text-foreground tracking-tight">{t('analytics.title')}</h1>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {t('analytics.subtitle')}
          </p>
        </div>

        {/* Filter & Export Toolbar */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Range Selector */}
          <div className="flex items-center gap-1 bg-neutral-100 dark:bg-[#202020] p-1 rounded-xl">
            {RANGE_OPTIONS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRange(r.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  range === r.id
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-foreground'
                }`}
              >
                {t(r.labelKey)}
              </button>
            ))}
          </div>

          {/* Export CSV Button */}
          <div className="flex items-center gap-1.5">
            <select
              value={exportType}
              onChange={(e) => setExportType(e.target.value as any)}
              className="h-9 px-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 bg-white dark:bg-[#202020] text-xs font-semibold text-neutral-700 dark:text-neutral-300"
            >
              {EXPORT_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{t(opt.labelKey)}</option>
              ))}
            </select>
            <Button
              variant="outline"
              size="sm"
              loading={exporting}
              onClick={() => handleExport(exportType)}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              {t('analytics.export.csvButton')}
            </Button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchAnalytics}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            {t('analytics.refresh')}
          </Button>
        </div>
      </div>

      {/* Custom Date Inputs if 'custom' is active */}
      {range === 'custom' && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card p-4 rounded-2xl border border-border flex flex-wrap items-center gap-4 text-xs font-semibold"
        >
          <div className="flex items-center gap-2">
            <span className="text-neutral-500 dark:text-neutral-400">{t('analytics.customFilter.from')}</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-8 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 bg-white dark:bg-[#202020] text-foreground"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-neutral-500 dark:text-neutral-400">{t('analytics.customFilter.to')}</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-8 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 bg-white dark:bg-[#202020] text-foreground"
            />
          </div>
          <Button size="sm" onClick={fetchAnalytics}>
            {t('analytics.customFilter.apply')}
          </Button>
        </motion.div>
      )}

      {/* Transparent Deterministic Rule-Based Insights Banner */}
      {insights.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-foreground uppercase tracking-wider">
            <Lightbulb className="h-4 w-4 text-amber-500" />
            <span>{t('analytics.insightsTitle')}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {insights.map((ins: any) => (
              <div
                key={ins.id}
                className="p-4 rounded-2xl border border-blue-600 dark:border-blue-700 bg-[#2563EB] dark:bg-[#1d4ed8] text-white shadow-xs text-xs flex items-start gap-3 transition"
              >
                <div className="shrink-0 mt-0.5">
                  {ins.type === 'warning' ? (
                    <AlertTriangle className="h-4 w-4 text-amber-200" />
                  ) : ins.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 text-white" />
                  ) : (
                    <Info className="h-4 w-4 text-blue-100" />
                  )}
                </div>
                <div className="space-y-1 min-w-0">
                  <h4 className="font-bold text-white truncate">{ins.title}</h4>
                  <p className="leading-relaxed text-blue-100 dark:text-blue-200">{ins.message}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top 5 High-Level KPI Cards */}
      <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4">
        {/* Total Tasks */}
        <StaggerItem className="p-5 rounded-2xl bg-card border border-border shadow-xs space-y-1">
          <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
            <span className="text-xs font-semibold">{t('analytics.kpi.totalTasks')}</span>
            <CheckCircle2 className="h-4 w-4 text-foreground" />
          </div>
          <div className="text-2xl font-black text-foreground">
            <AnimatedNumber value={tasks.total || 0} />
          </div>
          <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
            {t('analytics.kpi.tasksCompletedSub', {
              count: formatAppNumber(tasks.completed || 0),
              rate: formatAppNumber(tasks.completion_rate || 0),
            })}
          </p>
        </StaggerItem>

        {/* Active Projects */}
        <StaggerItem className="p-5 rounded-2xl bg-card border border-border shadow-xs space-y-1">
          <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
            <span className="text-xs font-semibold">{t('analytics.kpi.activeProjects')}</span>
            <FolderKanban className="h-4 w-4 text-foreground" />
          </div>
          <div className="text-2xl font-black text-foreground">
            <AnimatedNumber value={projects.active || 0} />
          </div>
          <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
            {t('analytics.kpi.avgProgressSub', { rate: formatAppNumber(projects.avg_progress || 0) })}
          </p>
        </StaggerItem>

        {/* Habit Consistency */}
        <StaggerItem className="p-5 rounded-2xl bg-card border border-border shadow-xs space-y-1">
          <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
            <span className="text-xs font-semibold">{t('analytics.kpi.habitConsistency')}</span>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-foreground">
            <AnimatedNumber value={habits.completion_rate_30_days || 0} suffix="%" />
          </div>
          <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
            {t('analytics.kpi.activeStreaksSub', { count: formatAppNumber(habits.active_streaks || 0) })}
          </p>
        </StaggerItem>

        {/* Focus Study Duration */}
        <StaggerItem className="p-5 rounded-2xl bg-card border border-border shadow-xs space-y-1">
          <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
            <span className="text-xs font-semibold">{t('analytics.kpi.studyTime')}</span>
            <BookOpen className="h-4 w-4 text-foreground" />
          </div>
          <div className="text-2xl font-black text-foreground">
            <AnimatedNumber value={learning.total_hours || 0} suffix={t('analytics.kpi.studyHoursSuffix')} />
          </div>
          <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
            {t('analytics.kpi.studySessionsSub', { count: formatAppNumber(learning.total_sessions || 0) })}
          </p>
        </StaggerItem>

        {/* Exam Average Score */}
        <StaggerItem className="p-5 rounded-2xl bg-card border border-border shadow-xs space-y-1">
          <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
            <span className="text-xs font-semibold">{t('analytics.kpi.examAverage')}</span>
            <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-foreground">
            <AnimatedNumber value={exams.avg_score || 0} suffix="%" />
          </div>
          <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
            {t('analytics.kpi.examPassSub', {
              rate: formatAppNumber(exams.pass_rate || 0),
              count: formatAppNumber(exams.total_attempts || 0),
            })}
          </p>
        </StaggerItem>
      </StaggerContainer>

      {/* Main Grid: Task Breakdown & Weekly Velocity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Task Priority & Status Breakdown */}
        <div className="rounded-3xl border border-border bg-card p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
              {t('analytics.taskBreakdown.title')}
            </h3>
            {tasks.overdue > 0 && (
              <span className="flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded-md">
                <AlertCircle className="h-3 w-3" /> {t('analytics.taskBreakdown.overdue', { count: formatAppNumber(tasks.overdue) })}
              </span>
            )}
          </div>

          {/* Status Progress Bars */}
          <div className="space-y-3">
            <p className="text-xs font-bold text-neutral-600 dark:text-neutral-400">{t('analytics.taskBreakdown.byStatus')}</p>
            {STATUS_KEYS.map(({ key: st, labelKey }) => {
              const count = tasks.by_status?.[st] || 0;
              const pct = tasks.total > 0 ? Math.round((count / tasks.total) * 100) : 0;
              return (
                <div key={st} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                      {t(labelKey)}
                    </span>
                    <span className="font-bold text-foreground">
                      {formatAppNumber(count)} ({formatAppNumber(pct)}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.6 }}
                      className={`h-full ${statusColors[st]}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Priority Distribution */}
          <div className="pt-2 border-t border-border space-y-3">
            <p className="text-xs font-bold text-neutral-600 dark:text-neutral-400">{t('analytics.taskBreakdown.byPriority')}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PRIORITY_KEYS.map(({ key: p, labelKey }) => {
                const count = tasks.by_priority?.[p] || 0;
                return (
                  <div key={p} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/30 dark:bg-[#202020]/60 border border-border text-center">
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-neutral-500">{t(labelKey)}</span>
                    <p className="text-base font-black text-foreground mt-0.5">{formatAppNumber(count)}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Weekly Trend Velocity */}
        <div className="rounded-3xl border border-border bg-card p-6 shadow-xs space-y-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
                {t('analytics.velocity.title')}
              </h3>
              <span className="text-xs font-semibold text-neutral-400 dark:text-neutral-500">{t('analytics.velocity.subtitle')}</span>
            </div>

            {/* Weekly Bars Chart */}
            <div className="pt-6 flex items-end justify-between gap-2 h-48">
              {(tasks.weekly_trend || []).map((day: any) => {
                const maxVal = Math.max(1, ...(tasks.weekly_trend || []).map((d: any) => d.count || 0));
                const heightPct = Math.round(((day.count || 0) / maxVal) * 100);

                return (
                  <div key={day.date} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                    <span className="text-[10px] font-bold text-neutral-700 dark:text-neutral-300">{formatAppNumber(day.count)}</span>
                    <div className="w-full max-w-8 bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] rounded-t-lg h-36 flex items-end overflow-hidden">
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${heightPct}%` }}
                        transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                        className="w-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 rounded-t-lg"
                      />
                    </div>
                    <span className="text-[10px] font-semibold text-neutral-400 dark:text-neutral-500 truncate max-w-full">
                      {day.day || day.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020]/60 border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 flex items-center justify-between text-xs text-foreground">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-neutral-700 dark:text-neutral-300" />
              <span className="font-semibold">{t('analytics.velocity.verifiedBadge')}</span>
            </div>
            <span className="text-[11px] text-neutral-600 dark:text-neutral-400 font-bold">{t('analytics.velocity.realDataBadge')}</span>
          </div>
        </div>
      </div>

      {/* Domain Multi-Matrix Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Project Matrix */}
        <div className="rounded-3xl border border-border bg-card p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <FolderKanban className="h-4 w-4 text-foreground" />
            <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">{t('analytics.matrices.projectPortfolio')}</h4>
          </div>

          <div className="space-y-3">
            <div className="flex justify-between text-xs">
              <span className="text-neutral-600 dark:text-neutral-400">{t('analytics.matrices.totalProjects')}</span>
              <span className="font-bold text-foreground">{formatAppNumber(projects.total || 0)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-neutral-600 dark:text-neutral-400">{t('analytics.matrices.activeProjects')}</span>
              <span className="font-bold text-foreground">{formatAppNumber(projects.active || 0)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-neutral-600 dark:text-neutral-400">{t('analytics.matrices.completedProjects')}</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatAppNumber(projects.completed || 0)}</span>
            </div>
            <div className="space-y-1 pt-2">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-neutral-600 dark:text-neutral-400">{t('analytics.matrices.avgPortfolioProgress')}</span>
                <span className="text-foreground">{formatAppNumber(projects.avg_progress || 0)}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${projects.avg_progress || 0}%` }}
                  className="h-full bg-neutral-900 dark:bg-white"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Habits Consistency Matrix */}
        <div className="rounded-3xl border border-border bg-card p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Flame className="h-4 w-4 text-amber-500" />
            <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">{t('analytics.matrices.habitFormation')}</h4>
          </div>

          <div className="space-y-3">
            <div className="flex justify-between text-xs">
              <span className="text-neutral-600 dark:text-neutral-400">{t('analytics.matrices.totalTrackedHabits')}</span>
              <span className="font-bold text-foreground">{formatAppNumber(habits.total || 0)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-neutral-600 dark:text-neutral-400">{t('analytics.matrices.activeStreaks')}</span>
              <span className="font-bold text-amber-600 dark:text-amber-400">{formatAppNumber(habits.active_streaks || 0)}</span>
            </div>
            <div className="space-y-1 pt-2">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-neutral-600 dark:text-neutral-400">{t('analytics.matrices.adherence30Days')}</span>
                <span className="text-foreground">{formatAppNumber(habits.completion_rate_30_days || 0)}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${habits.completion_rate_30_days || 0}%` }}
                  className="h-full bg-amber-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Examination & Assessment Matrix */}
        <div className="rounded-3xl border border-border bg-card p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <GraduationCap className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">{t('analytics.matrices.examinationResults')}</h4>
          </div>

          <div className="space-y-3">
            <div className="flex justify-between text-xs">
              <span className="text-neutral-600 dark:text-neutral-400">{t('analytics.matrices.totalExamAttempts')}</span>
              <span className="font-bold text-foreground">{formatAppNumber(exams.total_attempts || 0)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-neutral-600 dark:text-neutral-400">{t('analytics.matrices.averageScore')}</span>
              <span className="font-bold text-foreground">{formatAppNumber(exams.avg_score || 0)}%</span>
            </div>
            <div className="space-y-1 pt-2">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-neutral-600 dark:text-neutral-400">{t('analytics.matrices.passRate')}</span>
                <span className="text-emerald-700 dark:text-emerald-400">{formatAppNumber(exams.pass_rate || 0)}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${exams.pass_rate || 0}%` }}
                  className="h-full bg-emerald-600"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
