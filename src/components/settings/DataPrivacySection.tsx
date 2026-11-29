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

      showToast(`Ekspor CSV "${filename}" berhasil diunduh.`, 'success');
    } catch (err) {
      const msg = await parseBlobErrorMessage(err, `Gagal mengunduh data ekspor ${type}.`);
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
      showToast('Cache API lokal peramban berhasil dibersihkan.', 'success');
      setTimeout(() => setCacheCleared(false), 3000);
    } catch (err) {
      showToast('Gagal membersihkan cache lokal.', 'error');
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
            Ekspor Data Anda (Authoritative CSV Export)
          </h3>
        </div>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Unduh data Anda kapan saja dalam format CSV standar yang kompatibel dengan Excel, Google Sheets, atau alat analisis data lainnya.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {[
            {
              type: 'tasks' as ExportType,
              title: 'Daftar Tugas (Tasks)',
              desc: 'Semua tugas, status, prioritas, dan tenggat waktu',
              icon: CheckSquare,
            },
            {
              type: 'projects' as ExportType,
              title: 'Data Proyek (Projects)',
              desc: 'Daftar proyek aktif, peran anggota, dan ringkasan',
              icon: Layers,
            },
            {
              type: 'productivity' as ExportType,
              title: 'Metrik Produktivitas',
              desc: 'Tingkat penyelesaian tugas, skor, dan waktu fokus',
              icon: Sparkles,
            },
            {
              type: 'learning' as ExportType,
              title: 'Progres Belajar (Learning)',
              desc: 'Aktivitas materi pembelajaran dan modul kursus',
              icon: GraduationCap,
            },
            {
              type: 'exams' as ExportType,
              title: 'Riwayat Ujian (Exams)',
              desc: 'Hasil evaluasi, skor nilai ujian, dan jadwal',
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
                  {isDownloading ? 'Mengunduh...' : 'Unduh CSV'}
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
              Ekspor Dokumen Laporan Naratif & Hasil Kerja (Format PDF)
            </h4>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 max-w-xl">
              Laporan kerja, narasi sprint, ringkasan aktivitas, dan pengesahan review diekspor dalam format dokumen resmi PDF A4 berstandar profesional.
            </p>
          </div>
        </div>
        <Link
          href="/reports"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 transition shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <span>Buka Menu Laporan</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Local Storage & Cache Management */}
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Database className="h-4 w-4 text-amber-500" />
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
            Manajemen Cache & Memori Peramban
          </h3>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-neutral-800/30">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-foreground">
              Bersihkan Cache API Lokal
            </div>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Menghapus memori request API sementara di peramban untuk memaksa pengambilan data terbaru dari server.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {cacheCleared && (
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="h-4 w-4" />
                Dibersihkan
              </span>
            )}
            <Button
              size="sm"
              variant="secondary"
              loading={clearingCache}
              onClick={handleClearCache}
              leftIcon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
            >
              Bersihkan Cache
            </Button>
          </div>
        </div>
      </div>

      {/* Privacy & Tenant Isolation Principles */}
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
            Kebijakan Privasi & Isolasi Data (Tenant Isolation)
          </h3>
        </div>

        <div className="space-y-3 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
          <p>
            Tuntas dirancang dengan arsitektur <strong>Multi-Tenant Isolation</strong> yang ketat. Setiap kueri basis data, laporan, catatan, dan tugas secara eksplisit dibatasi hanya pada akun dan proyek di mana Anda memiliki keanggotaan aktif.
          </p>
          <ul className="list-disc pl-5 space-y-1 text-[11px] text-neutral-500 dark:text-neutral-400">
            <li>Tidak ada pelacakan pihak ketiga (zero third-party tracking scripts).</li>
            <li>Data ekspor CSV dihasilkan secara langsung dan aman tanpa melalui perantara.</li>
            <li>Autentikasi menggunakan token kriptografis Laravel Sanctum dengan revokasi otomatis saat logout.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
