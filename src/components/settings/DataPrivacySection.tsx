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
import { useTranslation } from 'react-i18next';
import api, { clearApiCache } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { showToast } from '@/components/ui/Toast';
import { downloadBlobResponse, parseBlobErrorMessage } from '@/lib/download';

type ExportType = 'tasks' | 'projects' | 'productivity' | 'learning' | 'exams';

interface CsvExportCardDef {
  type: ExportType;
  labelKey: string;
  descriptionKey: string;
  icon: React.ComponentType<{ className?: string }>;
}

const CSV_EXPORT_CARDS: CsvExportCardDef[] = [
  {
    type: 'tasks',
    labelKey: 'settings.privacy.exports.tasks.title',
    descriptionKey: 'settings.privacy.exports.tasks.description',
    icon: CheckSquare,
  },
  {
    type: 'projects',
    labelKey: 'settings.privacy.exports.projects.title',
    descriptionKey: 'settings.privacy.exports.projects.description',
    icon: Layers,
  },
  {
    type: 'productivity',
    labelKey: 'settings.privacy.exports.productivity.title',
    descriptionKey: 'settings.privacy.exports.productivity.description',
    icon: Sparkles,
  },
  {
    type: 'learning',
    labelKey: 'settings.privacy.exports.learning.title',
    descriptionKey: 'settings.privacy.exports.learning.description',
    icon: GraduationCap,
  },
  {
    type: 'exams',
    labelKey: 'settings.privacy.exports.exams.title',
    descriptionKey: 'settings.privacy.exports.exams.description',
    icon: Award,
  },
];

export function DataPrivacySection() {
  const { t } = useTranslation();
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

      showToast(t('settings.privacy.exportSuccessToast', { filename }), 'success');
    } catch (err) {
      const card = CSV_EXPORT_CARDS.find((c) => c.type === type);
      const localizedType = card ? t(card.labelKey) : type;
      const msg = await parseBlobErrorMessage(
        err,
        t('settings.privacy.exportError', { type: localizedType })
      );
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
      showToast(t('settings.privacy.clearCacheSuccessToast'), 'success');
      setTimeout(() => setCacheCleared(false), 3000);
    } catch {
      showToast(t('settings.privacy.clearCacheError'), 'error');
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
            {t('settings.privacy.exportTitle')}
          </h3>
        </div>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          {t('settings.privacy.exportSubtitle')}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {CSV_EXPORT_CARDS.map((item) => {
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
                    <span className="text-xs font-bold">{t(item.labelKey)}</span>
                  </div>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {t(item.descriptionKey)}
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
                  {isDownloading
                    ? t('settings.privacy.downloadingCsv')
                    : t('settings.privacy.downloadCsv')}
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
              {t('settings.privacy.pdfTitle')}
            </h4>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 max-w-xl">
              {t('settings.privacy.pdfSubtitle')}
            </p>
          </div>
        </div>
        <Link
          href="/reports"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 transition shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <span>{t('settings.privacy.openReportsButton')}</span>
          <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
        </Link>
      </div>

      {/* Local Storage & Cache Management */}
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Database className="h-4 w-4 text-amber-500" />
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
            {t('settings.privacy.cacheTitle')}
          </h3>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-neutral-800/30">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-foreground">
              {t('settings.privacy.clearCacheLabel')}
            </div>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              {t('settings.privacy.clearCacheDesc')}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {cacheCleared && (
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="h-4 w-4" />
                {t('settings.privacy.clearedLabel')}
              </span>
            )}
            <Button
              size="sm"
              variant="secondary"
              loading={clearingCache}
              onClick={handleClearCache}
              leftIcon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
            >
              {t('settings.privacy.clearCacheButton')}
            </Button>
          </div>
        </div>
      </div>

      {/* Privacy & Tenant Isolation Principles */}
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
            {t('settings.privacy.policyTitle')}
          </h3>
        </div>

        <div className="space-y-3 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
          <p>{t('settings.privacy.policyDescription')}</p>
          <ul className="list-disc ps-5 space-y-1 text-[11px] text-neutral-500 dark:text-neutral-400">
            <li>{t('settings.privacy.policyBullets.noTracking')}</li>
            <li>{t('settings.privacy.policyBullets.directCsv')}</li>
            <li>{t('settings.privacy.policyBullets.sanctumAuth')}</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
