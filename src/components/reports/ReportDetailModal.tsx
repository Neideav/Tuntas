'use client';

import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  RotateCcw,
  Send,
  User,
  Calendar,
  FolderKanban,
  CheckSquare,
  FileText,
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
} from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { formatAppDate, formatAppDateTime, formatAppNumber } from '@/lib/locale';
import { showToast } from '@/components/ui/Toast';
import { downloadBlobResponse, parseBlobErrorMessage } from '@/lib/download';
import { ReviewActionModal } from './ReviewActionModal';
import { Badge } from '@/components/ui/Badge';

const REPORT_TYPE_LABEL_KEYS: Record<string, string> = {
  progress_report: 'reports.types.progress_report',
  task_report: 'reports.types.task_report',
  completion_report: 'reports.types.completion_report',
};

const REPORT_STATUS_META: Record<string, { variant: 'completed' | 'warning' | 'danger' | 'in_review' | 'in_progress' | 'default'; labelKey: string }> = {
  approved: { variant: 'completed', labelKey: 'reports.statuses.approved' },
  revision_requested: { variant: 'warning', labelKey: 'reports.statuses.revision_requested' },
  rejected: { variant: 'danger', labelKey: 'reports.statuses.rejected' },
  in_review: { variant: 'in_review', labelKey: 'reports.statuses.in_review' },
  submitted: { variant: 'in_progress', labelKey: 'reports.statuses.submitted' },
  draft: { variant: 'default', labelKey: 'reports.statuses.draft' },
};

interface ReportDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportId: number | null;
  currentUserId?: number;
  onRefresh: () => void;
}

export const ReportDetailModal: React.FC<ReportDetailModalProps> = ({
  isOpen,
  onClose,
  reportId,
  currentUserId,
  onRefresh,
}) => {
  const { t } = useTranslation();
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [actionModal, setActionModal] = useState<{
    isOpen: boolean;
    action: 'approve' | 'request_revision' | 'reject' | 'resubmit';
  }>({ isOpen: false, action: 'approve' });
  const [expandedSnapshots, setExpandedSnapshots] = useState<Record<number, boolean>>({});
  const [exportingPdf, setExportingPdf] = useState(false);

  // Lock body scroll & handle Escape key
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        if (actionModal.isOpen) {
          setActionModal({ isOpen: false, action: 'approve' });
        } else {
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, actionModal.isOpen, onClose]);

  useEffect(() => {
    if (isOpen && reportId) {
      fetchReportDetails();
    }
  }, [isOpen, reportId]);

  const fetchReportDetails = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/reports/${reportId}`);
      if (res.data?.data) {
        setReport(res.data.data);
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('reports.toast.loadDetailFailed')), 'error');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !reportId) return null;

  const isAuthor = currentUserId && report?.user_id === currentUserId;
  const isApproved = report?.status === 'approved';
  const isRevisionRequested = report?.status === 'revision_requested';
  const isSubmitted = report?.status === 'submitted';
  const isInReview = report?.status === 'in_review';
  const isDraft = report?.status === 'draft';

  const handleStartReview = async () => {
    try {
      await api.post(`/reports/${report.id}/start-review`);
      showToast(t('reports.toast.reviewStarted'), 'success');
      fetchReportDetails();
      onRefresh();
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('reports.toast.startReviewFailed')), 'error');
    }
  };

  const handleSubmitDraft = async () => {
    try {
      await api.post(`/reports/${report.id}/submit`);
      showToast(t('reports.toast.submitted'), 'success');
      fetchReportDetails();
      onRefresh();
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('reports.toast.submitFailed')), 'error');
    }
  };

  const handleExportPdf = async () => {
    if (!report) return;

    const title = (report.title || '').trim();
    const content = (report.content || '').replace(/<[^>]*>/g, '').trim();
    const summary = (report.summary || '').replace(/<[^>]*>/g, '').trim();

    if (!title && !content && !summary) {
      showToast(t('reports.toast.noPdfContent'), 'error');
      return;
    }

    try {
      setExportingPdf(true);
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
      setExportingPdf(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const meta = REPORT_STATUS_META[status] ?? REPORT_STATUS_META.draft;
    return <Badge variant={meta.variant}>{t(meta.labelKey)}</Badge>;
  };

  const getReportTypeLabel = (type?: string) => {
    const key = type ? REPORT_TYPE_LABEL_KEYS[type] : undefined;
    return key ? t(key) : type?.replace(/_/g, ' ') || t('reports.types.default');
  };

  const toggleSnapshot = (reviewId: number) => {
    setExpandedSnapshots((prev) => ({ ...prev, [reviewId]: !prev[reviewId] }));
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-3xl bg-surface-elevated rounded-2xl shadow-2xl border border-border flex flex-col max-h-[92vh] overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-border bg-surface">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-surface-elevated shadow-2xs border border-border">
              <FileText className="h-5 w-5 text-neutral-900 dark:text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  {getReportTypeLabel(report?.type)}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-neutral-200 dark:bg-neutral-700/80 text-[10px] font-bold text-neutral-700 dark:text-neutral-300">
                  {t('reports.page.card.version', { version: report?.version || 1 })}
                </span>
                {report && getStatusBadge(report.status)}
              </div>
              <h2 className="text-lg font-bold text-foreground line-clamp-1 mt-0.5">
                {report?.title || t('common.loading')}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {report && (
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={exportingPdf}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-foreground bg-surface-elevated hover:bg-neutral-100 dark:hover:bg-neutral-800 border border-border shadow-2xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                title={t('reports.detail.exportPdfTooltip')}
              >
                {exportingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {exportingPdf ? t('reports.detail.exporting') : t('reports.detail.exportPdf')}
                </span>
              </button>
            )}
            <button
              onClick={onClose}
              aria-label={t('common.closeModal')}
              className="p-1.5 rounded-lg text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {loading ? (
            <div className="py-12 flex justify-center text-xs text-neutral-400 dark:text-neutral-500 animate-pulse">
              {t('reports.detail.loading')}
            </div>
          ) : report ? (
            <>
              {/* Meta Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800 text-xs">
                <div>
                  <span className="text-[11px] text-neutral-400 dark:text-neutral-500 block">{t('reports.detail.author')}</span>
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-1 mt-0.5">
                    <User className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
                    {report.user?.name || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-400 dark:text-neutral-500 block">{t('reports.detail.reviewer')}</span>
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-1 mt-0.5">
                    <User className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
                    {report.reviewer?.name || t('reports.detail.unassigned')}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-400 dark:text-neutral-500 block">{t('reports.detail.context')}</span>
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-1 mt-0.5 capitalize">
                    {report.project ? (
                      <span className="text-neutral-900 dark:text-white font-medium flex items-center gap-1">
                        <FolderKanban className="h-3.5 w-3.5" />
                        {report.project.title}
                      </span>
                    ) : report.task ? (
                      <span className="text-neutral-900 dark:text-white font-medium flex items-center gap-1">
                        <CheckSquare className="h-3.5 w-3.5" />
                        {report.task.title}
                      </span>
                    ) : (
                      t('reports.detail.workspace')
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-400 dark:text-neutral-500 block">{t('reports.detail.submittedOn')}</span>
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-1 mt-0.5">
                    <Calendar className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
                    {report.submitted_at
                      ? formatAppDate(report.submitted_at, {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                      : t('reports.statuses.draft')}
                  </span>
                </div>
              </div>

              {/* Task Link Alert if applicable */}
              {report.task && (
                <div className="p-3.5 rounded-xl bg-neutral-100 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 flex items-center justify-between text-xs text-foreground">
                  <div className="flex items-center gap-2">
                    <CheckSquare className="h-4 w-4 text-foreground shrink-0" />
                    <div>
                      <span className="font-bold">{t('reports.detail.linkedTask', { title: report.task.title })}</span>
                      <span className="ms-2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200">
                        {t('reports.detail.taskStatus', { status: report.task.status })}
                      </span>
                    </div>
                  </div>
                  {isApproved && (
                    <span className="text-[11px] font-bold text-neutral-900 dark:text-white bg-neutral-200 dark:bg-neutral-700 px-2 py-0.5 rounded-md">
                      {t('reports.detail.requirementMet')}
                    </span>
                  )}
                </div>
              )}

              {/* Executive Summary */}
              {report.summary && (
                <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200 dark:border-neutral-800">
                  <h4 className="text-xs font-bold text-foreground mb-1">{t('reports.detail.executiveSummary')}</h4>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">{report.summary}</p>
                </div>
              )}

              {/* Content Box */}
              <div>
                <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 mb-2">{t('reports.detail.reportContent')}</h4>
                <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 text-xs text-neutral-800 dark:text-neutral-200 leading-relaxed whitespace-pre-wrap font-mono">
                  {report.content}
                </div>
              </div>

              {/* Metrics */}
              {report.metrics && (
                <div className="p-4 rounded-xl border border-border bg-card space-y-2">
                  <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200">{t('reports.detail.metricsTitle')}</h4>
                  <div className="flex flex-wrap gap-4 text-xs text-neutral-700 dark:text-neutral-300">
                    {report.metrics.hours_spent !== undefined && (
                      <div className="px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 font-medium">
                        {t('reports.detail.hoursSpent')}{' '}
                        <strong className="text-foreground">
                          {t('reports.detail.hoursValue', { hours: formatAppNumber(report.metrics.hours_spent) })}
                        </strong>
                      </div>
                    )}
                  </div>
                  {Array.isArray(report.metrics.deliverables) && report.metrics.deliverables.length > 0 && (
                    <div className="pt-2">
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-semibold block mb-1">
                        {t('reports.detail.deliverablesList')}
                      </span>
                      <ul className="list-disc list-inside space-y-1 text-xs text-neutral-700 dark:text-neutral-300">
                        {report.metrics.deliverables.map((d: string, idx: number) => (
                          <li key={idx}>{d}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Reviewer / Decision History Section */}
              <div className="pt-2">
                <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 mb-3 flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-foreground" />
                  <span>{t('reports.detail.auditHistoryTitle', { count: report.reviews?.length || 0 })}</span>
                </h4>

                {report.reviews && report.reviews.length > 0 ? (
                  <div className="space-y-3">
                    {report.reviews.map((rev: any) => (
                      <div
                        key={rev.id}
                        className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-card space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getStatusBadge(rev.status)}
                            <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                              {t('reports.detail.reviewedBy')}{' '}
                              <strong>{rev.reviewer?.name || t('reports.detail.reviewerFallback')}</strong>{' '}
                              {t('reports.detail.versionBadge', { version: rev.version })}
                            </span>
                          </div>
                          <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                            {formatAppDateTime(rev.created_at)}
                          </span>
                        </div>

                        {rev.feedback && (
                          <div className="p-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 italic">
                            &ldquo;{rev.feedback}&rdquo;
                          </div>
                        )}

                        {rev.report_snapshot && (
                          <div>
                            <button
                              type="button"
                              onClick={() => toggleSnapshot(rev.id)}
                              className="text-[11px] text-foreground hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              {expandedSnapshots[rev.id] ? (
                                <>
                                  <ChevronUp className="h-3 w-3" /> {t('reports.detail.hideSnapshot')}
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="h-3 w-3" /> {t('reports.detail.viewSnapshot')}
                                </>
                              )}
                            </button>
                            {expandedSnapshots[rev.id] && (
                              <div className="mt-2 p-3 rounded-lg bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 text-[11px] font-mono whitespace-pre-wrap text-neutral-700 dark:text-neutral-300">
                                <p className="font-bold text-foreground mb-1">
                                  {t('reports.detail.snapshotTitle', { title: rev.report_snapshot.title })}
                                </p>
                                <p className="mb-1 text-neutral-800 dark:text-neutral-200">
                                  {rev.report_snapshot.summary || t('reports.detail.snapshotNoSummary')}
                                </p>
                                <hr className="my-2 border-neutral-300 dark:border-neutral-700" />
                                {rev.report_snapshot.content}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-neutral-400 dark:text-neutral-500 italic">{t('reports.detail.noReviewHistory')}</p>
                )}
              </div>
            </>
          ) : null}
        </div>

        {/* Footer Actions Bar */}
        <div className="p-4 border-t border-border bg-surface flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition cursor-pointer"
            >
              {t('common.close')}
            </button>
            {report && (
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={exportingPdf}
                className="px-3.5 py-2 text-xs font-semibold text-foreground bg-surface hover:bg-surface-elevated border border-border rounded-xl shadow-2xs transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                title={t('reports.detail.exportPdfA4Tooltip')}
              >
                {exportingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>{exportingPdf ? t('reports.detail.exportingPdf') : t('reports.detail.exportPdf')}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Author actions */}
            {isAuthor && isDraft && (
              <button
                type="button"
                onClick={handleSubmitDraft}
                className="px-4 py-2 text-xs font-bold text-white bg-neutral-900 hover:bg-black dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900 rounded-xl shadow-xs transition cursor-pointer flex items-center gap-1.5"
              >
                <Send className="h-3.5 w-3.5 rtl:rotate-180" />
                <span>{t('reports.detail.actions.submitForReview')}</span>
              </button>
            )}

            {isAuthor && isRevisionRequested && (
              <button
                type="button"
                onClick={() => setActionModal({ isOpen: true, action: 'resubmit' })}
                className="px-4 py-2 text-xs font-bold text-white bg-neutral-900 hover:bg-black dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900 rounded-xl shadow-xs transition cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t('reports.detail.actions.resubmitRevision')}</span>
              </button>
            )}

            {/* Reviewer actions (ONLY if NOT author AND user has review/approve permission) */}
            {!isAuthor && (isSubmitted || isInReview) && (report.can_review || report.can_approve) && (
              <>
                {isSubmitted && (
                  <button
                    type="button"
                    onClick={handleStartReview}
                    className="px-3.5 py-2 text-xs font-semibold text-foreground bg-surface hover:bg-surface-elevated border border-border rounded-xl transition cursor-pointer flex items-center gap-1.5"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    <span>{t('reports.detail.actions.startReview')}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActionModal({ isOpen: true, action: 'request_revision' })}
                  className="px-3.5 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 border border-amber-200 dark:border-amber-800 rounded-xl transition cursor-pointer flex items-center gap-1.5"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>{t('reports.detail.actions.requestRevision')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActionModal({ isOpen: true, action: 'reject' })}
                  className="px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 border border-rose-200 dark:border-rose-800 rounded-xl transition cursor-pointer flex items-center gap-1.5"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  <span>{t('reports.detail.actions.reject')}</span>
                </button>

                {report.can_approve !== false && (
                  <button
                    type="button"
                    onClick={() => setActionModal({ isOpen: true, action: 'approve' })}
                    className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition cursor-pointer flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{t('reports.detail.actions.approveReport')}</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Review Action Sub-Modal */}
      {actionModal.isOpen && (
        <ReviewActionModal
          isOpen={actionModal.isOpen}
          onClose={() => setActionModal({ isOpen: false, action: 'approve' })}
          action={actionModal.action}
          reportId={report.id}
          reportTitle={report.title}
          currentVersion={report.version}
          onSuccess={() => {
            fetchReportDetails();
            onRefresh();
          }}
        />
      )}
    </div>
  );
};
