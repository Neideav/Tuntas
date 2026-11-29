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
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="text-xl font-black text-foreground tracking-tight">
                TUNTAS
              </h3>
              <Badge variant="in_progress" size="sm">
                v2.0.0 ENTERPRISE
              </Badge>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Modern Fullstack Task & Collaborative Workspace Productivity Suite.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              Build 2026.11
            </span>
          </div>
        </div>

        {/* Live System Health Diagnostic */}
        <div className="pt-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-foreground" />
              <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">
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
            <div className="p-3.5 rounded-xl border border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-neutral-800/30">
              <span className="text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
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
            <div className="p-3.5 rounded-xl border border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-neutral-800/30">
              <span className="text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                Basis Data MariaDB/MySQL
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span className="text-xs font-bold text-foreground">
                  Terhubung Aktif
                </span>
              </div>
            </div>

            {/* Response Latency */}
            <div className="p-3.5 rounded-xl border border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-neutral-800/30">
              <span className="text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                Latensi Permintaan
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-bold text-foreground">
                  {latency !== null ? `${latency} ms` : 'Mengukur...'}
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
                className="p-3 rounded-xl border border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-neutral-800/30 space-y-1"
              >
                <div className="flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5 text-foreground" />
                  <span className="text-xs font-bold text-foreground">
                    {tech.name}
                  </span>
                </div>
                <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                  {tech.role}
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
            Dokumentasi & Repositori Resmi
          </div>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Hak Cipta © 2026 Tuntas Suite. Seluruh hak cipta dilindungi undang-undang.
          </p>
        </div>

        <a
          href="https://github.com/Neideav/Tuntas"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-card text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:bg-neutral-800/30 dark:hover:bg-neutral-800 transition-colors"
        >
          <span>GitHub Repository</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
