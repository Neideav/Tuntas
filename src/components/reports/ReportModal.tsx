'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, Send, Save, AlertCircle, FileText, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api, { extractApiErrorMessage } from '@/lib/api';
import { showToast } from '@/components/ui/Toast';

const REPORT_TYPE_OPTIONS = [
  { value: 'progress_report', labelKey: 'reports.types.progress_report' },
  { value: 'task_report', labelKey: 'reports.types.task_report' },
  { value: 'completion_report', labelKey: 'reports.types.completion_report' },
] as const;

const REPORT_CONTEXT_OPTIONS = [
  { value: 'workspace', labelKey: 'reports.modal.contextWorkspace' },
  { value: 'project', labelKey: 'reports.modal.contextProject' },
  { value: 'task', labelKey: 'reports.modal.contextTask' },
] as const;

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  report?: any;
  defaultContext?: 'workspace' | 'project' | 'task';
  defaultProjectId?: number;
  defaultTaskId?: number;
  onSuccess: () => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  onClose,
  report,
  defaultContext = 'workspace',
  defaultProjectId,
  defaultTaskId,
  onSuccess,
}) => {
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [summary, setSummary] = useState('');
  const [type, setType] = useState('progress_report');
  const [contextType, setContextType] = useState<'workspace' | 'project' | 'task'>(defaultContext);
  const [projectId, setProjectId] = useState<number | ''>(defaultProjectId || '');
  const [taskId, setTaskId] = useState<number | ''>(defaultTaskId || '');
  const [hoursSpent, setHoursSpent] = useState<number | ''>('');
  const [deliverables, setDeliverables] = useState('');
  const [projects, setProjects] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Lock body scroll & handle Escape key
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      if (report) {
        setTitle(report.title || '');
        setContent(report.content || '');
        setSummary(report.summary || '');
        setType(report.type || 'progress_report');
        setContextType(report.context_type || (report.task_id ? 'task' : report.project_id ? 'project' : 'workspace'));
        setProjectId(report.project_id || '');
        setTaskId(report.task_id || '');
        setHoursSpent(report.metrics?.hours_spent || '');
        setDeliverables(Array.isArray(report.metrics?.deliverables) ? report.metrics.deliverables.join('\n') : '');
      } else {
        setTitle('');
        setContent('');
        setSummary('');
        setType('progress_report');
        setContextType(defaultContext);
        setProjectId(defaultProjectId || '');
        setTaskId(defaultTaskId || '');
        setHoursSpent('');
        setDeliverables('');
      }
      setError(null);
      fetchProjectsAndTasks();
    }
  }, [isOpen, report, defaultContext, defaultProjectId, defaultTaskId]);

  const fetchProjectsAndTasks = async () => {
    try {
      const [projRes, taskRes] = await Promise.all([
        api.get('/projects'),
        api.get('/tasks'),
      ]);
      if (projRes.data?.data) {
        setProjects(projRes.data.data);
      }
      if (taskRes.data?.data) {
        setTasks(taskRes.data.data);
      }
    } catch {
      // Ignored
    }
  };

  if (!isOpen) return null;

  const handleSubmit = async (targetStatus: 'draft' | 'submitted') => {
    if (loading) return;
    if (!title.trim()) {
      setError(t('reports.modal.validation.titleRequired'));
      return;
    }
    if (!content.trim()) {
      setError(t('reports.modal.validation.contentRequired'));
      return;
    }

    setLoading(true);
    setError(null);

    const deliverablesList = deliverables
      .split('\n')
      .map((d) => d.trim())
      .filter(Boolean);

    const metricsData: Record<string, any> = {};
    if (hoursSpent !== '') metricsData.hours_spent = Number(hoursSpent);
    if (deliverablesList.length > 0) metricsData.deliverables = deliverablesList;

    let finalProjectId: number | null = null;
    let finalTaskId: number | null = null;

    if (contextType === 'project') {
      finalProjectId = Number(projectId) || null;
    } else if (contextType === 'task') {
      finalTaskId = Number(taskId) || null;
      const selectedTask = tasks.find((task) => task.id === finalTaskId);
      if (selectedTask?.project_id) {
        finalProjectId = selectedTask.project_id;
      }
    }

    const payload: any = {
      title: title.trim(),
      content: content.trim(),
      summary: summary.trim() || null,
      type,
      context_type: contextType,
      project_id: finalProjectId,
      task_id: finalTaskId,
      metrics: Object.keys(metricsData).length > 0 ? metricsData : null,
      status: targetStatus,
    };

    try {
      if (report?.id) {
        await api.put(`/reports/${report.id}`, payload);
        showToast(t('reports.toast.updated'), 'success');
      } else {
        await api.post('/reports', payload);
        showToast(
          targetStatus === 'draft' ? t('reports.toast.draftSaved') : t('reports.toast.submitted'),
          'success'
        );
      }
      onSuccess();
      onClose();
    } catch (err) {
      setError(extractApiErrorMessage(err, t('reports.toast.saveFailed')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-2xl bg-surface-elevated rounded-2xl shadow-2xl border border-neutral-200 dark:border-neutral-800 flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-neutral-200 dark:border-neutral-800 bg-surface">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">
                {report ? t('reports.modal.editTitle') : t('reports.modal.createTitle')}
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {t('reports.modal.subtitle')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={t('common.closeModal')}
            className="p-1.5 rounded-lg text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200/80 text-xs font-semibold text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Title */}
          <div>
            <label htmlFor="report-title" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
              {t('reports.modal.titleLabel')}
            </label>
            <input
              id="report-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('reports.modal.titlePlaceholder')}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 px-3.5 py-2.5 text-xs text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white focus:ring-1 focus:ring-neutral-400 transition bg-surface"
            />
          </div>

          {/* Type & Context Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="report-type" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                {t('reports.modal.typeLabel')}
              </label>
              <select
                id="report-type"
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 py-2 text-xs text-foreground focus:outline-hidden focus:border-neutral-900 dark:focus:border-white transition bg-surface"
              >
                {REPORT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t(opt.labelKey)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="report-context-type" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                {t('reports.modal.contextLabel')}
              </label>
              <select
                id="report-context-type"
                value={contextType}
                onChange={(e) => setContextType(e.target.value as any)}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 py-2 text-xs text-foreground focus:outline-hidden focus:border-neutral-900 dark:focus:border-white transition bg-surface"
              >
                {REPORT_CONTEXT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t(opt.labelKey)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Context Target Selectors */}
          {contextType === 'project' && (
            <div>
              <label htmlFor="report-project-id" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                {t('reports.modal.selectProjectLabel')}
              </label>
              <select
                id="report-project-id"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value ? Number(e.target.value) : '')}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 py-2 text-xs text-foreground focus:outline-hidden focus:border-neutral-900 dark:focus:border-white transition bg-surface"
              >
                <option value="">{t('reports.modal.selectProjectPlaceholder')}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {contextType === 'task' && (
            <div>
              <label htmlFor="report-task-id" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                {t('reports.modal.selectTaskLabel')}
              </label>
              <select
                id="report-task-id"
                value={taskId}
                onChange={(e) => setTaskId(e.target.value ? Number(e.target.value) : '')}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 py-2 text-xs text-foreground focus:outline-hidden focus:border-neutral-900 dark:focus:border-white transition bg-surface"
              >
                <option value="">{t('reports.modal.selectTaskPlaceholder')}</option>
                {tasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title} {task.requires_report ? t('reports.modal.taskReportRequired') : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Summary */}
          <div>
            <label htmlFor="report-summary" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
              {t('reports.modal.summaryLabel')}
            </label>
            <input
              id="report-summary"
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={t('reports.modal.summaryPlaceholder')}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 px-3.5 py-2 text-xs text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white transition bg-surface"
            />
          </div>

          {/* Content */}
          <div>
            <label htmlFor="report-content" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
              {t('reports.modal.contentLabel')}
            </label>
            <textarea
              id="report-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t('reports.modal.contentPlaceholder')}
              rows={8}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3.5 text-xs text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white focus:ring-1 focus:ring-neutral-400 transition font-mono leading-relaxed bg-surface"
            />
            <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-1">
              {t('reports.modal.mentionHintPrefix')}{' '}
              <code className="text-neutral-900 dark:text-white font-semibold">@user</code>{' '}
              {t('reports.modal.mentionHintAnd')}{' '}
              <code className="text-neutral-900 dark:text-white font-semibold">@role:admin</code>.
            </p>
          </div>

          {/* Metrics: Hours & Deliverables */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
            <div>
              <label htmlFor="report-hours-spent" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                {t('reports.modal.hoursLabel')}
              </label>
              <input
                id="report-hours-spent"
                type="number"
                min="0"
                step="0.5"
                value={hoursSpent}
                onChange={(e) => setHoursSpent(e.target.value ? Number(e.target.value) : '')}
                placeholder={t('reports.modal.hoursPlaceholder')}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white transition bg-surface"
              />
            </div>
            <div>
              <label htmlFor="report-deliverables" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                {t('reports.modal.deliverablesLabel')}
              </label>
              <textarea
                id="report-deliverables"
                value={deliverables}
                onChange={(e) => setDeliverables(e.target.value)}
                placeholder={t('reports.modal.deliverablesPlaceholder')}
                rows={2}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-2 text-xs text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white transition bg-surface"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 border-t border-neutral-200 dark:border-neutral-800 bg-surface">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition cursor-pointer disabled:opacity-50"
          >
            {t('common.cancel')}
          </button>
          <div className="flex items-center gap-2">
            {!report && (
              <button
                type="button"
                onClick={() => handleSubmit('draft')}
                disabled={loading}
                className="px-4 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300 bg-white hover:bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-2xs disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5 text-neutral-500 dark:text-neutral-400" />}
                <span>{t('reports.modal.saveDraft')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSubmit('submitted')}
              disabled={loading}
              className="px-4.5 py-2 text-xs font-bold text-white bg-neutral-900 hover:bg-black dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900 rounded-xl shadow-xs transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5 rtl:rotate-180" />}
              <span>{report ? t('reports.modal.saveChanges') : t('reports.modal.submitForReview')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
