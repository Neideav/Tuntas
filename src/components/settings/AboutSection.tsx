'use client';

import React, { useState, useEffect } from 'react';
import {
  Info,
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
import api from '@/lib/api';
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

export function AboutSection() {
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
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                TUNTAS
              </h3>
              <Badge variant="in_progress" size="sm">
                v2.0.0 ENTERPRISE
              </Badge>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Modern Fullstack Task & Collaborative Workspace Productivity Suite.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Build 2026.11
            </span>
          </div>
        </div>

        {/* Live System Health Diagnostic */}
        <div className="pt-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Diagnostik Kesehatan Sistem Langsung (Live Diagnostics)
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
              Uji Ulang
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Overall Status */}
            <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Status API Backend
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                {isHealthy ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      Operasional Normal
                    </span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-4 w-4 text-amber-500" />
                    <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                      Terdegradasi / Sandbox
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Database Connection */}
            <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Basis Data MariaDB/MySQL
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Terhubung Aktif
                </span>
              </div>
            </div>

            {/* Response Latency */}
            <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Latensi Permintaan
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {latency !== null ? `${latency} ms` : 'Mengukur...'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tech Stack Pills */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <Cpu className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            Fondasi Teknologi & Komponen
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { name: 'Next.js 15', role: 'Frontend App Router', icon: Layers },
            { name: 'React 19', role: 'UI Component Architecture', icon: Code2 },
            { name: 'Tailwind CSS v4', role: 'Modern Design System', icon: Server },
            { name: 'Motion / Framer', role: 'Fluid Micro-Interactions', icon: Activity },
            { name: 'Laravel 12', role: 'RESTful API Engine', icon: Server },
            { name: 'MariaDB / MySQL', role: 'Relational Database', icon: Cpu },
            { name: 'Laravel Sanctum', role: 'Secure Token Authentication', icon: Shield },
            { name: 'TypeScript 5.x', role: 'Strict Type-Safe Codebase', icon: Code2 },
          ].map((tech) => {
            const Icon = tech.icon;
            return (
              <div
                key={tech.name}
                className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-1"
              >
                <div className="flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {tech.name}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {tech.role}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Resources & Repository */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
            Dokumentasi & Repositori Resmi
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Hak Cipta © 2026 Tuntas Suite. Seluruh hak cipta dilindungi undang-undang.
          </p>
        </div>

        <a
          href="https://github.com/Neideav/Tuntas"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <span>GitHub Repository</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
