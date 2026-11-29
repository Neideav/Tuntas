'use client';

import React, { useState } from 'react';
import { Sun, Moon, Monitor, Check, Sparkles, SlidersHorizontal, CheckCircle2 } from 'lucide-react';
import { useTheme, type Theme } from '@/components/theme/ThemeProvider';
import api, { extractApiErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { showToast } from '@/components/ui/Toast';
import { WorkspacePreferences } from './types';

interface AppearanceSectionProps {
  preferences: WorkspacePreferences;
  onPreferencesUpdated: (prefs: WorkspacePreferences) => void;
}

type AccentColor = 'sky' | 'indigo' | 'emerald' | 'violet' | 'rose' | 'amber';
type Density = 'comfortable' | 'compact';

const ACCENT_OPTIONS: { id: AccentColor; label: string; bgClass: string; ringClass: string }[] = [
  { id: 'sky', label: 'Sky Blue (Default)', bgClass: 'bg-sky-500', ringClass: 'ring-sky-500' },
  { id: 'indigo', label: 'Indigo Core', bgClass: 'bg-indigo-600', ringClass: 'ring-indigo-600' },
  { id: 'emerald', label: 'Emerald Mint', bgClass: 'bg-emerald-500', ringClass: 'ring-emerald-500' },
  { id: 'violet', label: 'Deep Violet', bgClass: 'bg-violet-600', ringClass: 'ring-violet-600' },
  { id: 'rose', label: 'Rose Crimson', bgClass: 'bg-rose-500', ringClass: 'ring-rose-500' },
  { id: 'amber', label: 'Amber Gold', bgClass: 'bg-amber-500', ringClass: 'ring-amber-500' },
];

export function AppearanceSection({ preferences, onPreferencesUpdated }: AppearanceSectionProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();

  const [accentColor, setAccentColor] = useState<AccentColor>(
    preferences.accent_color || 'sky'
  );
  const [density, setDensity] = useState<Density>(
    preferences.interface_density || 'comfortable'
  );
  const [reducedMotion, setReducedMotion] = useState<boolean>(
    Boolean(preferences.reduced_motion)
  );

  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = async () => {
    try {
      setSaving(true);
      const updatedPrefs: WorkspacePreferences = {
        ...preferences,
        accent_color: accentColor,
        interface_density: density,
        reduced_motion: reducedMotion,
      };

      const res = await api.put('/settings', {
        theme,
        preferences: updatedPrefs,
      });

      if (res.data?.success) {
        onPreferencesUpdated(updatedPrefs);
        setSavedSuccess(true);
        showToast('Pengaturan tampilan berhasil disimpan.', 'success');
        setTimeout(() => setSavedSuccess(false), 3000);
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Gagal menyimpan tampilan.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Theme Cards */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            Mode Tema Tampilan
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Pilih tema antarmuka visual yang paling nyaman untuk produktivitas Anda.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
          {/* Light Theme */}
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`group relative flex flex-col p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
              theme === 'light'
                ? 'border-sky-500 bg-sky-50/30 dark:bg-sky-950/20 shadow-xs'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            {theme === 'light' && (
              <span className="absolute top-3 right-3 h-5 w-5 rounded-full bg-sky-500 text-white flex items-center justify-center">
                <Check className="h-3 w-3 stroke-[3]" />
              </span>
            )}
            {/* Visual Miniature Light Mode */}
            <div className="w-full h-24 rounded-xl bg-slate-100 border border-slate-200 p-2.5 flex flex-col justify-between mb-3 shadow-inner">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-400" />
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <div className="ml-auto h-2 w-12 bg-slate-300 rounded" />
              </div>
              <div className="space-y-1.5">
                <div className="h-2.5 w-3/4 bg-white rounded shadow-xs" />
                <div className="h-2 w-1/2 bg-slate-200 rounded" />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Sun className="h-4 w-4 text-amber-500" />
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                Light
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tampilan cerah, kontras tinggi, dan bersih untuk siang hari.
            </p>
          </button>

          {/* Dark Theme */}
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`group relative flex flex-col p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
              theme === 'dark'
                ? 'border-sky-500 bg-slate-950/40 shadow-xs'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            {theme === 'dark' && (
              <span className="absolute top-3 right-3 h-5 w-5 rounded-full bg-sky-500 text-white flex items-center justify-center">
                <Check className="h-3 w-3 stroke-[3]" />
              </span>
            )}
            {/* Visual Miniature Dark Mode */}
            <div className="w-full h-24 rounded-xl bg-slate-900 border border-slate-800 p-2.5 flex flex-col justify-between mb-3 shadow-inner">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-500/80" />
                <span className="h-2 w-2 rounded-full bg-amber-500/80" />
                <span className="h-2 w-2 rounded-full bg-emerald-500/80" />
                <div className="ml-auto h-2 w-12 bg-slate-800 rounded" />
              </div>
              <div className="space-y-1.5">
                <div className="h-2.5 w-3/4 bg-slate-800 rounded" />
                <div className="h-2 w-1/2 bg-slate-700/60 rounded" />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Moon className="h-4 w-4 text-indigo-400" />
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                Dark
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Warna gelap elegan untuk mengurangi kelelahan mata.
            </p>
          </button>

          {/* System Theme */}
          <button
            type="button"
            onClick={() => setTheme('system')}
            className={`group relative flex flex-col p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
              theme === 'system'
                ? 'border-sky-500 bg-sky-50/20 dark:bg-sky-950/20 shadow-xs'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            {theme === 'system' && (
              <span className="absolute top-3 right-3 h-5 w-5 rounded-full bg-sky-500 text-white flex items-center justify-center">
                <Check className="h-3 w-3 stroke-[3]" />
              </span>
            )}
            {/* Visual Miniature System Split Mode */}
            <div className="w-full h-24 rounded-xl border border-slate-200 dark:border-slate-800 flex overflow-hidden mb-3 shadow-inner">
              <div className="w-1/2 bg-slate-100 p-2 flex flex-col justify-between">
                <div className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-rose-400" />
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                </div>
                <div className="space-y-1">
                  <div className="h-2 w-full bg-white rounded shadow-xs" />
                  <div className="h-1.5 w-2/3 bg-slate-200 rounded" />
                </div>
              </div>
              <div className="w-1/2 bg-slate-900 p-2 flex flex-col justify-between border-l border-slate-300 dark:border-slate-700">
                <div className="flex items-center gap-1 justify-end">
                  <div className="h-2 w-6 bg-slate-800 rounded" />
                </div>
                <div className="space-y-1">
                  <div className="h-2 w-full bg-slate-800 rounded" />
                  <div className="h-1.5 w-2/3 bg-slate-700 rounded" />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Monitor className="h-4 w-4 text-sky-500" />
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                System
              </span>
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
                Auto
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Mengikuti tema sistem ({resolvedTheme === 'dark' ? 'Aktif: Dark' : 'Aktif: Light'}).
            </p>
          </button>

          {/* Cyber Theme */}
          <button
            type="button"
            onClick={() => setTheme('cyber')}
            className={`group relative flex flex-col p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
              theme === 'cyber'
                ? 'border-cyan-500 bg-slate-950/80 shadow-xs'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            {theme === 'cyber' && (
              <span className="absolute top-3 right-3 h-5 w-5 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center font-bold">
                <Check className="h-3 w-3 stroke-[3]" />
              </span>
            )}
            {/* Visual Miniature Cyber Mode */}
            <div className="w-full h-24 rounded-xl bg-slate-950 border border-cyan-900/60 p-2.5 flex flex-col justify-between mb-3 shadow-inner">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-xs shadow-cyan-400" />
                <span className="h-2 w-2 rounded-full bg-fuchsia-400 shadow-xs shadow-fuchsia-400" />
                <div className="ml-auto h-2 w-12 bg-cyan-950 rounded border border-cyan-800/60" />
              </div>
              <div className="space-y-1.5">
                <div className="h-2.5 w-3/4 bg-slate-900 border border-cyan-800/40 rounded" />
                <div className="h-2 w-1/2 bg-cyan-950/80 rounded" />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Monitor className="h-4 w-4 text-cyan-400" />
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                Cyber
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Nuansa futuristik neon berenergi tinggi untuk fokus intens.
            </p>
          </button>
        </div>
      </div>

      {/* Accent Color & Density */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-6">
        {/* Accent Color */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Aksen Warna Antarmuka
            </h4>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Aksen warna digunakan pada highlight navigasi, badge penting, dan tombol utama.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pt-1">
            {ACCENT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAccentColor(opt.id)}
                className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                  accentColor === opt.id
                    ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-slate-800/80 shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <span className={`h-4 w-4 rounded-full ${opt.bgClass} shrink-0`} />
                <span className="truncate">{opt.label.split(' ')[0]}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Interface Density */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Kepadatan Tampilan (Interface Density)
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setDensity('comfortable')}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                density === 'comfortable'
                  ? 'border-sky-500 bg-sky-50/40 dark:bg-sky-950/20'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="font-bold text-xs text-slate-900 dark:text-white">
                Nyaman (Comfortable)
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Padding standar, jarak lapang antar item, optimal untuk kenyamanan membaca.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setDensity('compact')}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                density === 'compact'
                  ? 'border-sky-500 bg-sky-50/40 dark:bg-sky-950/20'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="font-bold text-xs text-slate-900 dark:text-white">
                Kompak (Compact)
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Tinggi baris dan padding lebih rapat, menampilkan lebih banyak data dalam satu layar.
              </p>
            </button>
          </div>
        </div>

        {/* Reduced Motion Toggle */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
          <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 cursor-pointer">
            <div className="space-y-0.5 pr-4">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Kurangi Gerakan Animasi (Reduced Motion)
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Menonaktifkan efek transisi dan pegas dinamis untuk performa maksimal dan aksesibilitas.
              </p>
            </div>
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => setReducedMotion(e.target.checked)}
              className="h-4 w-4 text-sky-600 rounded focus:ring-sky-500 cursor-pointer"
            />
          </label>
        </div>

        {/* Live Preview Card */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Pratinjau Langsung (Live Preview)
          </div>
          <div
            className={`p-4 rounded-xl border transition-all ${
              density === 'compact' ? 'py-2.5 px-3' : 'p-4'
            } ${
              theme === 'light'
                ? 'bg-slate-50 border-slate-200 text-slate-900'
                : theme === 'dark'
                ? 'bg-slate-950 border-slate-800 text-slate-100'
                : 'bg-slate-950 border-cyan-800 text-cyan-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    accentColor === 'sky'
                      ? 'bg-sky-500'
                      : accentColor === 'indigo'
                      ? 'bg-indigo-600'
                      : accentColor === 'emerald'
                      ? 'bg-emerald-500'
                      : accentColor === 'violet'
                      ? 'bg-violet-600'
                      : accentColor === 'rose'
                      ? 'bg-rose-500'
                      : 'bg-amber-500'
                  }`}
                />
                <span className="text-xs font-bold">Rilis Tuntas v2.0 Production</span>
              </div>
              <Badge variant="in_progress" size="sm">
                SEDANG BERJALAN
              </Badge>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Pratinjau antarmuka dengan tema {theme.toUpperCase()}, aksen {accentColor}, dan mode {density}.
            </p>
          </div>
        </div>

        {/* Save Button */}
        <div className="pt-2 flex items-center justify-end gap-3">
          {savedSuccess && (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="h-4 w-4" />
              Tersimpan
            </span>
          )}
          <Button onClick={handleSave} loading={saving}>
            Terapkan & Simpan Tampilan
          </Button>
        </div>
      </div>
    </div>
  );
}
