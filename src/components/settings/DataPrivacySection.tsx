'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Database,
  Download,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  FileSpreadsheet,
  Layers,
  CheckSquare,
  GraduationCap,
  Award,
  Sparkles,
  FileText,
  ArrowRight,
} from 'lucide-react';
import api, { clearApiCache, extractApiErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { showToast } from '@/components/ui/Toast';
import { downloadBlobResponse, parseBlobErrorMessage } from '@/lib/download';

type ExportType = 'tasks' | 'projects' | 'productivity' | 'learning' | 'exams';

export function DataPrivacySection() {
  const [downloadingType, setDownloadingType] = useState<ExportType | null>(null);
  const [clearingCache, setClearingCache] = useState(false);
  const [cacheCleared, setCacheCleared] = useState(false);

  const handleExportCsv = async (type: ExportType) => {
    try {
      setDownloadingType(type);
      const res = await api.get(`/analytics/export?type=${type}`, {
        responseType: 'blob',
      });

      const defaultFilename = `tuntas-${type}-report-${new Date().toISOString().slice(0, 10)}.csv`;
      const filename = await downloadBlobResponse(res, defaultFilename);

      showToast(`CSV export "${filename}" downloaded successfully.`, 'success');
    } catch (err) {
      const msg = await parseBlobErrorMessage(err, `Failed to download ${type} export.`);
      showToast(msg, 'error');
    } finally {
      setDownloadingType(null);
    }
  };

  const handleClearCache = () => {
    setClearingCache(true);
    try {
      clearApiCache();
      setCacheCleared(true);
      showToast('Local browser API cache cleared successfully.', 'success');
      setTimeout(() => setCacheCleared(false), 3000);
    } catch (err) {
      showToast('Failed to clear local cache.', 'error');
    } finally {
      setClearingCache(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Export Data Card */}
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <FileSpreadsheet className="h-4 w-4 text-foreground" />
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
            Export Your Data (Authoritative CSV Export)
          </h3>
        </div>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Download your data anytime in standard CSV format compatible with Excel, Google Sheets, or other data analysis tools.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {[
            {
              type: 'tasks' as ExportType,
              title: 'Tasks List',
              desc: 'All tasks, statuses, priorities, and deadlines',
              icon: CheckSquare,
            },
            {
              type: 'projects' as ExportType,
              title: 'Projects Data',
              desc: 'Active projects, member roles, and summaries',
              icon: Layers,
            },
            {
              type: 'productivity' as ExportType,
              title: 'Productivity Metrics',
              desc: 'Task completion rates, scores, and focus time',
              icon: Sparkles,
            },
            {
              type: 'learning' as ExportType,
              title: 'Learning Progress',
              desc: 'Learning material activities and course modules',
              icon: GraduationCap,
            },
            {
              type: 'exams' as ExportType,
              title: 'Exam History',
              desc: 'Evaluation results, exam scores, and schedules',
              icon: Award,
            },
          ].map((item) => {
            const Icon = item.icon;
            const isDownloading = downloadingType === item.type;
            return (
              <div
                key={item.type}
                className="p-4 rounded-xl border border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-neutral-800/20 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-foreground">
                    <Icon className="h-4 w-4 text-foreground" />
                    <span className="text-xs font-bold">{item.title}</span>
                  </div>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {item.desc}
                  </p>
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  loading={isDownloading}
                  onClick={() => handleExportCsv(item.type)}
                  leftIcon={<Download className="h-3.5 w-3.5" />}
                  className="w-full text-xs"
                >
                  {isDownloading ? 'Downloading...' : 'Download CSV'}
                </Button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Narrative PDF Report Callout */}
      <div className="bg-card rounded-2xl border border-border p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-foreground shrink-0 mt-0.5">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-foreground">
              Export Narrative & Work Reports (PDF Format)
            </h4>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 max-w-xl">
              Work reports, sprint narratives, activity summaries, and review approvals are exported in official, professional A4 PDF format.
            </p>
          </div>
        </div>
        <Link
          href="/reports"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 transition shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <span>Open Reports</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Local Storage & Cache Management */}
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Database className="h-4 w-4 text-amber-500" />
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
            Browser Cache & Storage Management
          </h3>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-neutral-800/30">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-foreground">
              Clear Local API Cache
            </div>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Clears temporary API request cache in your browser to fetch the latest data from the server.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {cacheCleared && (
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="h-4 w-4" />
                Cleared
              </span>
            )}
            <Button
              size="sm"
              variant="secondary"
              loading={clearingCache}
              onClick={handleClearCache}
              leftIcon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
            >
              Clear Cache
            </Button>
          </div>
        </div>
      </div>

      {/* Privacy & Tenant Isolation Principles */}
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
            Privacy Policy & Tenant Isolation
          </h3>
        </div>

        <div className="space-y-3 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
          <p>
            Tuntas is built with strict <strong>Multi-Tenant Isolation</strong>. Every database query, report, note, and task is explicitly scoped to the account and projects where you hold active membership.
          </p>
          <ul className="list-disc pl-5 space-y-1 text-[11px] text-neutral-500 dark:text-neutral-400">
            <li>Zero third-party tracking scripts.</li>
            <li>CSV exports are generated directly and securely without intermediaries.</li>
            <li>Authentication uses cryptographic Laravel Sanctum tokens with automatic revocation on sign out.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
