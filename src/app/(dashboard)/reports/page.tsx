'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  FileText,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Send,
  User,
  Calendar,
  FolderKanban,
  CheckSquare,
  ArrowUpDown,
  RefreshCw,
  Eye,
  Edit2,
  Sparkles,
  Download,
  Loader2,
} from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { showToast } from '@/components/ui/Toast';
import { downloadBlobResponse, parseBlobErrorMessage } from '@/lib/download';
import { ReportModal } from '@/components/reports/ReportModal';
import { ReportDetailModal } from '@/components/reports/ReportDetailModal';

export default function ReportsPage() {
  const [reports, setReports] = useState<any[]>([]);
  const [metrics, setMetrics] = useState({
    total: 0,
    draft: 0,
    submitted: 0,
    in_review: 0,
    revision_requested: 0,
    approved: 0,
    rejected: 0,
  });
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'queue' | 'my' | 'workspace' | 'project' | 'task'>('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [currentUserId, setCurrentUserId] = useState<number | undefined>(undefined);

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

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = {
        sort_by: sortBy,
        sort_dir: sortDir,
      };

      if (search.trim()) params.search = search.trim();
      if (statusFilter !== 'all') params.status = statusFilter;
      if (typeFilter !== 'all') params.type = typeFilter;
      if (projectFilter !== 'all') params.project_id = projectFilter;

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

      const res = await api.get('/reports', { params });
      if (res.data?.data) {
        setReports(res.data.data);
      }
      if (res.data?.meta?.metrics) {
        setMetrics(res.data.meta.metrics);
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Gagal memuat daftar laporan.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [activeTab, search, statusFilter, typeFilter, projectFilter, sortBy, sortDir, currentUserId]);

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
      showToast('Laporan tidak memiliki konten yang valid untuk diekspor ke PDF.', 'error');
      return;
    }

    try {
      setExportingPdfId(report.id);
      const res = await api.get(`/reports/${report.id}/export-pdf`, {
        responseType: 'blob',
      });

      const cleanTitle = (report.title || 'laporan').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const dateStr = (report.submitted_at || report.created_at || new Date().toISOString()).slice(0, 10);
      const defaultFilename = `Laporan-${cleanTitle}-${dateStr}.pdf`;

      const filename = await downloadBlobResponse(res, defaultFilename);
      showToast(`Dokumen PDF "${filename}" berhasil diunduh.`, 'success');
    } catch (err) {
      const msg = await parseBlobErrorMessage(err, 'Gagal mengekspor dokumen PDF laporan.');
      showToast(msg, 'error');
    } finally {
      setExportingPdfId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
            Approved
          </span>
        );
      case 'revision_requested':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
            <AlertTriangle className="h-3 w-3 text-amber-600" />
            Revision
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
            <XCircle className="h-3 w-3 text-rose-600" />
            Rejected
          </span>
        );
      case 'in_review':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-200 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-neutral-700">
            <Clock className="h-3 w-3" />
            In Review
          </span>
        );
      case 'submitted':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-900 text-white dark:bg-white dark:text-neutral-900">
            <Send className="h-3 w-3" />
            Submitted
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
            Draft
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight flex items-center gap-2">
            <FileText className="h-6 w-6 text-foreground" />
            <span>Work Reports & Review Workflow</span>
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Manajemen laporan tugas, kemajuan proyek, antrean review, dan verifikasi persetujuan.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => fetchReports()}
            className="p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white hover:bg-neutral-50 dark:bg-neutral-800/30 text-neutral-600 dark:text-neutral-400 transition shadow-2xs cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 active:scale-[0.99] text-xs font-bold transition shadow-xs flex items-center gap-2 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Buat Laporan</span>
          </button>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-card border border-border shadow-2xs">
          <span className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 block uppercase tracking-wider">
            Total Laporan
          </span>
          <span className="text-2xl font-extrabold text-foreground mt-1 block">
            {metrics.total}
          </span>
          <span className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5 block">
            {metrics.draft} draft tersimpan
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-card border border-border shadow-2xs">
          <span className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 block uppercase tracking-wider flex items-center gap-1">
            <Clock className="h-3 w-3" /> Antrean Review
          </span>
          <span className="text-2xl font-extrabold text-foreground mt-1 block">
            {metrics.submitted + metrics.in_review}
          </span>
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 block">
            Menunggu verifikasi reviewer
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-card border border-amber-100/80 dark:border-amber-900/40 shadow-2xs">
          <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 block uppercase tracking-wider flex items-center gap-1">
            <AlertTriangle className="h-3 w-3" /> Perlu Revisi
          </span>
          <span className="text-2xl font-extrabold text-amber-900 dark:text-amber-300 mt-1 block">
            {metrics.revision_requested}
          </span>
          <span className="text-[11px] text-amber-500 dark:text-amber-400 mt-0.5 block">
            Menunggu revisi penulis
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-card border border-emerald-100/80 dark:border-emerald-900/40 shadow-2xs">
          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 block uppercase tracking-wider flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3" /> Disetujui
          </span>
          <span className="text-2xl font-extrabold text-emerald-900 dark:text-emerald-300 mt-1 block">
            {metrics.approved}
          </span>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5 block">
            Laporan final terverifikasi
          </span>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-border">
        {[
          { id: 'all', label: 'Semua Laporan' },
          { id: 'queue', label: 'Antrean Review (Queue)', highlight: metrics.submitted + metrics.in_review > 0 },
          { id: 'my', label: 'Laporan Saya' },
          { id: 'workspace', label: 'Workspace' },
          { id: 'project', label: 'Proyek' },
          { id: 'task', label: 'Tugas' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
              activeTab === tab.id
                ? 'bg-neutral-900 text-white dark:bg-white dark:text-foreground shadow-2xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-foreground hover:bg-neutral-100 dark:bg-neutral-800 dark:hover:bg-neutral-800'
            }`}
          >
            <span>{tab.label}</span>
            {tab.highlight && activeTab !== tab.id && (
              <span className="h-2 w-2 rounded-full bg-neutral-900 dark:bg-white" />
            )}
          </button>
        ))}
      </div>

      {/* Search & Filters Bar */}
      <div className="p-4 rounded-2xl bg-card border border-border shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul, ringkasan, atau konten..."
            className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 bg-white dark:bg-[#202020] text-foreground placeholder:text-neutral-400 dark:text-neutral-500 dark:placeholder:text-neutral-500 dark:text-neutral-400 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white transition"
          />
        </div>

        {/* Dropdowns */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 bg-white dark:bg-[#202020] text-neutral-700 dark:text-neutral-300 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white transition"
          >
            <option value="all">Semua Status</option>
            <option value="draft">Draft</option>
            <option value="submitted">Submitted</option>
            <option value="in_review">In Review</option>
            <option value="revision_requested">Revision Requested</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 bg-white dark:bg-[#202020] text-neutral-700 dark:text-neutral-300 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white transition"
          >
            <option value="all">Semua Tipe</option>
            <option value="progress_report">Progress Report</option>
            <option value="task_report">Task Report</option>
            <option value="completion_report">Completion Report</option>
          </select>

          {projects.length > 0 && (
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 bg-white dark:bg-[#202020] text-neutral-700 dark:text-neutral-300 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white transition max-w-[160px] truncate"
            >
              <option value="all">Semua Proyek</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
            className="p-2 rounded-xl border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 bg-white dark:bg-[#202020] hover:bg-neutral-50 dark:bg-neutral-800/30 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 transition cursor-pointer"
            title={`Urutan: ${sortDir === 'desc' ? 'Terbaru' : 'Terlama'}`}
          >
            <ArrowUpDown className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Reports Grid */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-neutral-400 dark:text-neutral-500 gap-2">
          <RefreshCw className="h-6 w-6 animate-spin text-foreground" />
          <span className="text-xs">Memuat laporan...</span>
        </div>
      ) : reports.length === 0 ? (
        <div className="py-20 flex flex-col items-center justify-center text-center p-6 bg-card rounded-2xl border border-border">
          <div className="p-4 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 mb-3">
            <FileText className="h-8 w-8" />
          </div>
          <h3 className="text-sm font-bold text-foreground">Tidak ada laporan ditemukan</h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-sm">
            {activeTab === 'queue'
              ? 'Antrean review Anda kosong saat ini.'
              : 'Belum ada laporan yang sesuai dengan filter atau kata kunci ini.'}
          </p>
          <button
            onClick={openCreateModal}
            className="mt-4 px-4 py-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 text-xs font-bold transition shadow-xs cursor-pointer"
          >
            Buat Laporan Baru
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
                        {report.type?.replace('_', ' ') || 'Report'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-[10px] font-mono font-bold text-neutral-500 dark:text-neutral-400">
                        v{report.version || 1}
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
                      <span className="text-neutral-400 dark:text-neutral-500">Workspace</span>
                    )}
                  </div>

                  {/* Author & Actions row */}
                  <div className="flex items-center justify-between pt-2.5 mt-2 border-t border-border text-[11px] text-neutral-400 dark:text-neutral-500">
                    <span className="flex items-center gap-1">
                      <User className="h-3 w-3" />
                      <strong className="text-neutral-700 dark:text-neutral-300 font-medium">
                        {isOwner ? 'Saya' : report.user?.name || 'User'}
                      </strong>
                    </span>

                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleDirectPdfExport(report)}
                        disabled={exportingPdfId === report.id}
                        className="p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 hover:text-foreground transition cursor-pointer disabled:opacity-50"
                        title="Unduh Laporan PDF"
                      >
                        {exportingPdfId === report.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                      </button>
                      {isOwner && report.status === 'draft' && (
                        <button
                          onClick={() => openEditModal(report)}
                          className="p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 hover:text-foreground transition cursor-pointer"
                          title="Edit Draft"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => openDetailModal(report.id)}
                        className="px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 font-bold transition text-[10px] cursor-pointer"
                      >
                        Detail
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
