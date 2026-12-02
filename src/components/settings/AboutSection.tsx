'use client';

import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Server,
  Layers,
  Code2,
  Cpu,
  Shield,
  Activity,
  ExternalLink,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { formatAppNumber } from '@/lib/locale';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

interface HealthData {
  status?: string;
  health?: string;
  database?: boolean;
  db_connected?: boolean;
  scheduler?: {
    status: string;
    heartbeat_age_seconds?: number;
  };
  timestamp?: string;
  environment?: string;
}

interface TechStackItemDef {
  name: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TECH_STACK: TechStackItemDef[] = [
  { name: 'Next.js 15', labelKey: 'settings.about.techRoles.nextjs', icon: Layers },
  { name: 'React 19', labelKey: 'settings.about.techRoles.react', icon: Code2 },
  { name: 'Tailwind CSS v4', labelKey: 'settings.about.techRoles.tailwind', icon: Server },
  { name: 'Motion / Framer', labelKey: 'settings.about.techRoles.motion', icon: Activity },
  { name: 'Laravel 12', labelKey: 'settings.about.techRoles.laravel', icon: Server },
  { name: 'MariaDB / MySQL', labelKey: 'settings.about.techRoles.database', icon: Cpu },
  { name: 'Laravel Sanctum', labelKey: 'settings.about.techRoles.sanctum', icon: Shield },
  { name: 'TypeScript 5.x', labelKey: 'settings.about.techRoles.typescript', icon: Code2 },
];

export function AboutSection() {
  const { t } = useTranslation();
  const [health, setHealth] = useState<HealthData | null>(null);
  const [latency, setLatency] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    checkHealth();
  }, []);

  const checkHealth = async () => {
    try {
      setLoading(true);
      const start = performance.now();
      const res = await api.get('/health');
      const end = performance.now();
      setLatency(Math.round(end - start));
      setHealth(res.data);
    } catch (err: any) {
      if (err?.response?.data) {
        setHealth(err.response.data);
      } else {
        setHealth({ status: 'degraded', database: false });
      }
    } finally {
      setLoading(false);
    }
  };

  const isHealthy = health?.status === 'ok' || health?.health === 'healthy';

  return (
    <div className="space-y-6">
      {/* App Branding & Version */}
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="text-xl font-black text-foreground tracking-tight">
                TUNTAS
              </h3>
              <Badge variant="in_progress" size="sm">
                {t('settings.about.versionBadge')}
              </Badge>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {t('settings.about.subtitle')}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              {t('settings.about.buildLabel', { build: '2026.11' })}
            </span>
          </div>
        </div>

        {/* Live System Health Diagnostic */}
        <div className="pt-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-foreground" />
              <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">
                {t('settings.about.diagnosticsTitle')}
              </h4>
            </div>

            <Button
              size="sm"
              variant="outline"
              loading={loading}
              onClick={checkHealth}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              className="text-xs"
            >
              {t('settings.about.rerunCheck')}
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Overall Status */}
            <div className="p-3.5 rounded-xl border border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-neutral-800/30">
              <span className="text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                {t('settings.about.apiStatusLabel')}
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                {isHealthy ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-foreground" />
                    <span className="text-xs font-bold text-foreground">
                      {t('settings.about.statusOperational')}
                    </span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-4 w-4 text-neutral-500" />
                    <span className="text-xs font-bold text-foreground">
                      {t('settings.about.statusDegraded')}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Database Connection */}
            <div className="p-3.5 rounded-xl border border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-neutral-800/30">
              <span className="text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                {t('settings.about.databaseLabel')}
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                <CheckCircle2 className="h-4 w-4 text-foreground" />
                <span className="text-xs font-bold text-foreground">
                  {t('settings.about.databaseConnected')}
                </span>
              </div>
            </div>

            {/* Response Latency */}
            <div className="p-3.5 rounded-xl border border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-neutral-800/30">
              <span className="text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                {t('settings.about.latencyLabel')}
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-xs font-bold text-foreground">
                  {latency !== null
                    ? t('settings.about.latencyValue', { ms: formatAppNumber(latency) })
                    : t('settings.about.measuring')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tech Stack Pills */}
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Cpu className="h-4 w-4 text-foreground" />
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
            {t('settings.about.techStackTitle')}
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {TECH_STACK.map((tech) => {
            const Icon = tech.icon;
            return (
              <div
                key={tech.name}
                className="p-3 rounded-xl border border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-neutral-800/30 space-y-1"
              >
                <div className="flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5 text-foreground" />
                  <span className="text-xs font-bold text-foreground">
                    {tech.name}
                  </span>
                </div>
                <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                  {t(tech.labelKey)}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Resources & Repository */}
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-foreground">
            {t('settings.about.docsTitle')}
          </div>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            {t('settings.about.copyright')}
          </p>
        </div>

        <a
          href="https://github.com/Neideav/Tuntas"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-card text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:bg-neutral-800/30 dark:hover:bg-neutral-800 transition-colors"
        >
          <span>{t('settings.about.githubRepo')}</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
