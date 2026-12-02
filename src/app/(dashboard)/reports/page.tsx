'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  FileText,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  User,
  FolderKanban,
  CheckSquare,
  ArrowUpDown,
  RefreshCw,
  Edit2,
  Download,
  Loader2,
} from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { formatAppNumber } from '@/lib/locale';
import { showToast } from '@/components/ui/Toast';
import { downloadBlobResponse, parseBlobErrorMessage } from '@/lib/download';
import { ReportModal } from '@/components/reports/ReportModal';
import { ReportDetailModal } from '@/components/reports/ReportDetailModal';
import { Badge } from '@/components/ui/Badge';

const REPORT_TABS = [
  { id: 'all', labelKey: 'reports.page.tabs.all' },
  { id: 'queue', labelKey: 'reports.page.tabs.queue' },
  { id: 'my', labelKey: 'reports.page.tabs.my' },
  { id: 'workspace', labelKey: 'reports.page.tabs.workspace' },
  { id: 'project', labelKey: 'reports.page.tabs.project' },
  { id: 'task', labelKey: 'reports.page.tabs.task' },
] as const;

const REPORT_STATUS_FILTERS = [
  { value: 'all', labelKey: 'reports.page.filters.allStatuses' },
  { value: 'draft', labelKey: 'reports.statuses.draft' },
  { value: 'submitted', labelKey: 'reports.statuses.submitted' },
  { value: 'in_review', labelKey: 'reports.statuses.in_review' },
  { value: 'revision_requested', labelKey: 'reports.statuses.revision_requested' },
  { value: 'approved', labelKey: 'reports.statuses.approved' },
  { value: 'rejected', labelKey: 'reports.statuses.rejected' },
] as const;

const REPORT_TYPE_FILTERS = [
  { value: 'all', labelKey: 'reports.page.filters.allTypes' },
  { value: 'progress_report', labelKey: 'reports.types.progress_report' },
  { value: 'task_report', labelKey: 'reports.types.task_report' },
  { value: 'completion_report', labelKey: 'reports.types.completion_report' },
] as const;

const REPORT_TYPE_LABEL_KEYS: Record<string, string> = {
  progress_report: 'reports.types.progress_report',
  task_report: 'reports.types.task_report',
  completion_report: 'reports.types.completion_report',
};

const REPORT_STATUS_BADGE_MAP: Record<
  string,
  { variant: 'completed' | 'warning' | 'danger' | 'in_review' | 'in_progress' | 'default'; labelKey: string }
> = {
  approved: { variant: 'completed', labelKey: 'reports.statuses.approved' },
  revision_requested: { variant: 'warning', labelKey: 'reports.statuses.revisionShort' },
  rejected: { variant: 'danger', labelKey: 'reports.statuses.rejected' },
  in_review: { variant: 'in_review', labelKey: 'reports.statuses.in_review' },
  submitted: { variant: 'in_progress', labelKey: 'reports.statuses.submitted' },
  draft: { variant: 'default', labelKey: 'reports.statuses.draft' },
};

const REPORT_PERIOD_FILTERS = [
  { value: 'all', labelKey: 'reports.page.filters.allPeriods' },
  { value: 'today', labelKey: 'reports.page.filters.today' },
  { value: 'this_week', labelKey: 'reports.page.filters.thisWeek' },
  { value: '30_days', labelKey: 'reports.page.filters.last30Days' },
  { value: 'custom', labelKey: 'reports.page.filters.custom' },
] as const;

function ReportsPageContent() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [reports, setReports] = useState<any[]>([]);
  const [metrics, setMetrics] = useState({
    total: 0,
    draft: 0,
    submitted: 0,
    in_review: 0,
    revision_requested: 0,
    approved: 0,
    rejected: 0,
    review_queue: 0,
  });
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'queue' | 'my' | 'workspace' | 'project' | 'task'>('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState<'all' | 'today' | 'this_week' | '30_days' | 'custom'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [currentUserId, setCurrentUserId] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (!searchParams) return;
    const tabParam = searchParams.get('tab');
    if (tabParam && ['all', 'queue', 'my', 'workspace', 'project', 'task'].includes(tabParam)) {
      setActiveTab(tabParam as any);
    }
    const statusParam = searchParams.get('status');
    if (statusParam) setStatusFilter(statusParam);
    const typeParam = searchParams.get('type');
    if (typeParam) setTypeFilter(typeParam);
    const projectParam = searchParams.get('project_id');
    if (projectParam) setProjectFilter(projectParam);
    const periodParam = searchParams.get('period');
    if (periodParam && ['all', 'today', 'this_week', '30_days', 'custom'].includes(periodParam)) {
      setPeriodFilter(periodParam as any);
    }
    const sortDirParam = searchParams.get('sort_dir');
    if (sortDirParam === 'asc' || sortDirParam === 'desc') {
      setSortDir(sortDirParam);
    }
  }, [searchParams]);

  // Modals state
  const [editorModalOpen, setEditorModalOpen] = useState(false);
  const [editingReport, setEditingReport] = useState<any>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedReportId, setSelectedReportId] = useState<number | null>(null);
  const [exportingPdfId, setExportingPdfId] = useState<number | null>(null);

  // Fetch current user
  useEffect(() => {
    try {
      const storedUser = localStorage.getItem('tuntas_user');
      if (storedUser) {
        const parsed = JSON.parse(storedUser);
        setCurrentUserId(parsed.id);
      }
    } catch {
      // Ignored
    }
  }, []);

  const buildFilterParams = useCallback(() => {
    const params: Record<string, any> = {
      sort_by: sortBy,
      sort_dir: sortDir,
    };

    if (search.trim()) params.search = search.trim();
    if (statusFilter !== 'all') params.status = statusFilter;
    if (typeFilter !== 'all') params.type = typeFilter;
    if (projectFilter !== 'all') params.project_id = projectFilter;
    if (periodFilter !== 'all') params.period = periodFilter;
    if (periodFilter === 'custom') {
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
    }

    if (activeTab === 'queue') {
      params.queue = 'pending';
    } else if (activeTab === 'my') {
      if (currentUserId) params.author_id = currentUserId;
    } else if (activeTab === 'workspace') {
      params.context = 'workspace';
    } else if (activeTab === 'project') {
      params.context = 'project';
    } else if (activeTab === 'task') {
      params.context = 'task';
    }
    return params;
  }, [activeTab, search, statusFilter, typeFilter, projectFilter, periodFilter, startDate, endDate, sortBy, sortDir, currentUserId]);

  const updateUrlParam = useCallback((key: string, value: string, defaultVal = 'all') => {
    if (!pathname) return;
    const next = new URLSearchParams(searchParams?.toString() || '');
    if (!value || value === defaultVal) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [pathname, router, searchParams]);

  const fetchReports = useCallback(async () => {
    if (periodFilter === 'custom') {
      if (!startDate || !endDate) {
        return;
      }
      if (startDate > endDate) {
        showToast(t('reports.page.filters.invalidDateRange'), 'error');
        return;
      }
    }

    setLoading(true);
    try {
      const params = buildFilterParams();
      const res = await api.get('/reports', { params });
      if (res.data?.data) {
        setReports(res.data.data);
      }
      if (res.data?.meta?.metrics) {
        setMetrics(res.data.meta.metrics);
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('reports.toast.loadFailed')), 'error');
    } finally {
      setLoading(false);
    }
  }, [buildFilterParams, periodFilter, startDate, endDate, t]);

  const handleExportCsv = async () => {
    if (periodFilter === 'custom' && startDate && endDate && startDate > endDate) {
      showToast(t('reports.page.filters.invalidDateRange'), 'error');
      return;
    }

    try {
      setExportingCsv(true);
      const params = buildFilterParams();
      const res = await api.get('/reports/export-csv', {
        params,
        responseType: 'blob',
      });
      const defaultFilename = `tuntas-reports-${new Date().toISOString().split('T')[0]}.csv`;
      const filename = await downloadBlobResponse(res, defaultFilename);
      showToast(t('reports.toast.csvDownloaded', { filename }), 'success');
    } catch (err) {
      const msg = await parseBlobErrorMessage(err, t('reports.toast.csvExportFailed'));
      showToast(msg, 'error');
    } finally {
      setExportingCsv(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  useEffect(() => {
    const loadProjects = async () => {
      try {
        const res = await api.get('/projects');
        if (res.data?.data) {
          setProjects(res.data.data);
        }
      } catch {
        // Ignored
      }
    };
    loadProjects();
  }, []);

  const openCreateModal = () => {
    setEditingReport(null);
    setEditorModalOpen(true);
  };

  const openEditModal = (report: any) => {
    setEditingReport(report);
    setEditorModalOpen(true);
  };

  const openDetailModal = (reportId: number) => {
    setSelectedReportId(reportId);
    setDetailModalOpen(true);
  };

  const handleDirectPdfExport = async (report: any) => {
    const title = (report.title || '').trim();
    const content = (report.content || '').replace(/<[^>]*>/g, '').trim();
    const summary = (report.summary || '').replace(/<[^>]*>/g, '').trim();

    if (!title && !content && !summary) {
      showToast(t('reports.toast.noPdfContent'), 'error');
      return;
    }

    try {
      setExportingPdfId(report.id);
      const res = await api.get(`/reports/${report.id}/export-pdf`, {
        responseType: 'blob',
      });

      const cleanTitle = (report.title || 'report').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const dateStr = (report.submitted_at || report.created_at || new Date().toISOString()).slice(0, 10);
      const defaultFilename = `Report-${cleanTitle}-${dateStr}.pdf`;

      const filename = await downloadBlobResponse(res, defaultFilename);
      showToast(t('reports.toast.pdfDownloaded', { filename }), 'success');
    } catch (err) {
      const msg = await parseBlobErrorMessage(err, t('reports.toast.pdfExportFailed'));
      showToast(msg, 'error');
    } finally {
      setExportingPdfId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    const meta = REPORT_STATUS_BADGE_MAP[status] ?? REPORT_STATUS_BADGE_MAP.draft;
    return <Badge size="sm" variant={meta.variant}>{t(meta.labelKey)}</Badge>;
  };

  const getReportTypeLabel = (type?: string) => {
    const key = type ? REPORT_TYPE_LABEL_KEYS[type] : undefined;
    return key ? t(key) : type?.replace(/_/g, ' ') || t('reports.types.default');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight flex items-center gap-2">
            <FileText className="h-6 w-6 text-foreground" />
            <span>{t('reports.page.title')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            {t('reports.page.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exportingCsv}
            className="px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#202020] hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 transition shadow-2xs flex items-center gap-2 text-xs font-bold cursor-pointer disabled:opacity-50"
            title={t('reports.page.filters.exportCsvTitle')}
          >
            {exportingCsv ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span className="hidden sm:inline">{t('reports.page.filters.exportCsv')}</span>
          </button>
          <button
            onClick={() => fetchReports()}
            className="p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#202020] hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400 transition shadow-2xs cursor-pointer"
            title={t('reports.page.refreshTitle')}
            aria-label={t('reports.page.refreshTitle')}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 active:scale-[0.99] text-xs font-bold transition shadow-xs flex items-center gap-2 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{t('reports.page.createReport')}</span>
          </button>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-card border border-border shadow-2xs">
          <span className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 block uppercase tracking-wider">
            {t('reports.page.metrics.total')}
          </span>
          <span className="text-2xl font-extrabold text-foreground mt-1 block">
            {formatAppNumber(metrics.total)}
          </span>
          <span className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5 block">
            {t('reports.page.metrics.savedDrafts', { count: formatAppNumber(metrics.draft) })}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-card border border-border shadow-2xs">
          <span className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 block uppercase tracking-wider flex items-center gap-1">
            <Clock className="h-3 w-3" /> {t('reports.page.metrics.reviewQueue')}
          </span>
          <span className="text-2xl font-extrabold text-foreground mt-1 block">
            {formatAppNumber(metrics.review_queue ?? (metrics.submitted + metrics.in_review))}
          </span>
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 block">
            {t('reports.page.metrics.awaitingVerification')}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-card border border-border shadow-2xs">
          <span className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 block uppercase tracking-wider flex items-center gap-1">
            <AlertTriangle className="h-3 w-3" /> {t('reports.page.metrics.needsRevision')}
          </span>
          <span className="text-2xl font-extrabold text-foreground mt-1 block">
            {formatAppNumber(metrics.revision_requested)}
          </span>
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 block">
            {t('reports.page.metrics.awaitingRevision')}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-card border border-border shadow-2xs">
          <span className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 block uppercase tracking-wider flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3" /> {t('reports.page.metrics.approved')}
          </span>
          <span className="text-2xl font-extrabold text-foreground mt-1 block">
            {formatAppNumber(metrics.approved)}
          </span>
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 block">
            {t('reports.page.metrics.verifiedFinal')}
          </span>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-border">
        {REPORT_TABS.map((tab) => {
          const highlight = tab.id === 'queue' && (metrics.review_queue ?? (metrics.submitted + metrics.in_review)) > 0;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as any);
                updateUrlParam('tab', tab.id);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                activeTab === tab.id
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-2xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <span>{t(tab.labelKey)}</span>
              {highlight && activeTab !== tab.id && (
                <span className="h-2 w-2 rounded-full bg-neutral-900 dark:bg-white" />
              )}
            </button>
          );
        })}
      </div>

      {/* Search & Filters Bar */}
      <div className="p-4 rounded-2xl bg-card border border-border shadow-2xs flex flex-col gap-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('reports.page.searchPlaceholder')}
              className="w-full ps-9 pe-3.5 py-2 text-xs rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#202020] text-foreground placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white transition"
            />
          </div>

          {/* Dropdowns */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={periodFilter}
              onChange={(e) => {
                const val = e.target.value as any;
                setPeriodFilter(val);
                updateUrlParam('period', val);
              }}
              className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#202020] text-neutral-700 dark:text-neutral-300 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white transition"
            >
              {REPORT_PERIOD_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {t(opt.labelKey)}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                updateUrlParam('status', e.target.value);
              }}
              className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#202020] text-neutral-700 dark:text-neutral-300 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white transition"
            >
              {REPORT_STATUS_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {t(opt.labelKey)}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                updateUrlParam('type', e.target.value);
              }}
              className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#202020] text-neutral-700 dark:text-neutral-300 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white transition"
            >
              {REPORT_TYPE_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {t(opt.labelKey)}
                </option>
              ))}
            </select>

            {projects.length > 0 && (
              <select
                value={projectFilter}
                onChange={(e) => {
                  setProjectFilter(e.target.value);
                  updateUrlParam('project_id', e.target.value);
                }}
                className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#202020] text-neutral-700 dark:text-neutral-300 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white transition max-w-[160px] truncate"
              >
                <option value="all">{t('reports.page.filters.allProjects')}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            )}

            <button
              onClick={() => {
                const nextDir = sortDir === 'desc' ? 'asc' : 'desc';
                setSortDir(nextDir);
                updateUrlParam('sort_dir', nextDir, 'desc');
              }}
              className="p-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#202020] hover:bg-neutral-50 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 transition cursor-pointer"
              title={sortDir === 'desc' ? t('reports.page.filters.sortNewest') : t('reports.page.filters.sortOldest')}
              aria-label={sortDir === 'desc' ? t('reports.page.filters.sortNewest') : t('reports.page.filters.sortOldest')}
            >
              <ArrowUpDown className="h-4 w-4" />
            </button>
          </div>
        </div>

        {periodFilter === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border text-xs">
            <div className="flex items-center gap-2">
              <span className="text-neutral-500 dark:text-neutral-400 font-semibold">{t('analytics.customFilter.from')}</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#202020] text-foreground"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-neutral-500 dark:text-neutral-400 font-semibold">{t('analytics.customFilter.to')}</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#202020] text-foreground"
              />
            </div>
            <button
              type="button"
              onClick={() => fetchReports()}
              className="px-3 py-1.5 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold text-xs cursor-pointer hover:opacity-90"
            >
              {t('analytics.customFilter.apply')}
            </button>
          </div>
        )}
      </div>

      {/* Reports Grid */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-neutral-400 dark:text-neutral-500 gap-2">
          <RefreshCw className="h-6 w-6 animate-spin text-foreground" />
          <span className="text-xs">{t('reports.page.loading')}</span>
        </div>
      ) : reports.length === 0 ? (
        <div className="py-20 flex flex-col items-center justify-center text-center p-6 bg-card rounded-2xl border border-border">
          <div className="p-4 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 mb-3">
            <FileText className="h-8 w-8" />
          </div>
          <h3 className="text-sm font-bold text-foreground">{t('reports.page.emptyTitle')}</h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-sm">
            {activeTab === 'queue'
              ? t('reports.page.emptyQueueDescription')
              : t('reports.page.emptyDefaultDescription')}
          </p>
          <button
            onClick={openCreateModal}
            className="mt-4 px-4 py-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 text-xs font-bold transition shadow-xs cursor-pointer"
          >
            {t('reports.page.emptyAction')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {reports.map((report) => {
            const isOwner = currentUserId && report.user_id === currentUserId;
            return (
              <div
                key={report.id}
                onClick={() => openDetailModal(report.id)}
                className="group p-5 rounded-2xl bg-card border border-border hover:border-neutral-400 dark:hover:border-neutral-600 shadow-2xs hover:shadow-xs transition cursor-pointer flex flex-col justify-between"
              >
                <div>
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-[10px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
                        {getReportTypeLabel(report.type)}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-[10px] font-mono font-bold text-neutral-500 dark:text-neutral-400">
                        {t('reports.page.card.version', { version: report.version || 1 })}
                      </span>
                    </div>
                    {getStatusBadge(report.status)}
                  </div>

                  {/* Title & Summary */}
                  <h3 className="text-sm font-bold text-foreground group-hover:text-neutral-600 dark:group-hover:text-neutral-300 transition line-clamp-1 mb-1">
                    {report.title}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2 leading-relaxed mb-3">
                    {report.summary || report.content}
                  </p>
                </div>

                <div>
                  {/* Context Tag */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border text-[11px] text-neutral-500 dark:text-neutral-400">
                    {report.project ? (
                      <span className="inline-flex items-center gap-1 text-foreground font-semibold truncate max-w-[150px]">
                        <FolderKanban className="h-3 w-3 shrink-0" />
                        {report.project.title}
                      </span>
                    ) : report.task ? (
                      <span className="inline-flex items-center gap-1 text-foreground font-semibold truncate max-w-[150px]">
                        <CheckSquare className="h-3 w-3 shrink-0" />
                        {report.task.title}
                      </span>
                    ) : (
                      <span className="text-neutral-400 dark:text-neutral-500">{t('reports.page.card.workspace')}</span>
                    )}
                  </div>

                  {/* Author & Actions row */}
                  <div className="flex items-center justify-between pt-2.5 mt-2 border-t border-border text-[11px] text-neutral-400 dark:text-neutral-500">
                    <span className="flex items-center gap-1">
                      <User className="h-3 w-3" />
                      <strong className="text-neutral-700 dark:text-neutral-300 font-medium">
                        {isOwner ? t('reports.page.card.authorMe') : report.user?.name || t('reports.page.card.userFallback')}
                      </strong>
                    </span>

                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleDirectPdfExport(report)}
                        disabled={exportingPdfId === report.id}
                        className="p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 hover:text-foreground transition cursor-pointer disabled:opacity-50"
                        title={t('reports.page.card.downloadPdfTitle')}
                        aria-label={t('reports.page.card.downloadPdfTitle')}
                      >
                        {exportingPdfId === report.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                      </button>
                      {isOwner && (report.status === 'draft' || report.status === 'revision_requested') && (
                        <button
                          onClick={() => openEditModal(report)}
                          className="p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 hover:text-foreground transition cursor-pointer"
                          title={t('reports.page.card.editDraftTitle')}
                          aria-label={t('reports.page.card.editDraftTitle')}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => openDetailModal(report.id)}
                        className="px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 font-bold transition text-[10px] cursor-pointer"
                      >
                        {t('reports.page.card.details')}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      {editorModalOpen && (
        <ReportModal
          isOpen={editorModalOpen}
          onClose={() => setEditorModalOpen(false)}
          report={editingReport}
          onSuccess={fetchReports}
        />
      )}

      {detailModalOpen && (
        <ReportDetailModal
          isOpen={detailModalOpen}
          onClose={() => setDetailModalOpen(false)}
          reportId={selectedReportId}
          currentUserId={currentUserId}
          onRefresh={fetchReports}
        />
      )}
    </div>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<div className="py-20 flex items-center justify-center"><RefreshCw className="h-6 w-6 animate-spin text-neutral-400" /></div>}>
      <ReportsPageContent />
    </Suspense>
  );
}
