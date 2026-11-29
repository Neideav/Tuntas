'use client';

import React, { useState } from 'react';
import { Sun, Moon, Check, SlidersHorizontal, CheckCircle2 } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';
import api, { extractApiErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { showToast } from '@/components/ui/Toast';
import { AnimatedToggle } from '@/components/animations';
import { WorkspacePreferences } from './types';

interface AppearanceSectionProps {
  preferences: WorkspacePreferences;
  onPreferencesUpdated: (prefs: WorkspacePreferences) => void;
}

type Density = 'comfortable' | 'compact';

export function AppearanceSection({ preferences, onPreferencesUpdated }: AppearanceSectionProps) {
  const { theme, setTheme } = useTheme();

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
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-4">
        <div>
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
            Mode Tema Tampilan
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Pilih tema antarmuka visual monokrom. Sistem dirancang konsisten antara mode Terang dan Gelap.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          {/* Light Theme (Putih) */}
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`group relative flex flex-col p-5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
              theme === 'light'
                ? 'border-neutral-900 dark:border-white bg-surface shadow-xs'
                : 'border-border bg-card hover:border-neutral-400 dark:hover:border-neutral-600'
            }`}
          >
            {theme === 'light' && (
              <span className="absolute top-4 right-4 h-5 w-5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center">
                <Check className="h-3 w-3 stroke-[3]" />
              </span>
            )}
            {/* Visual Miniature Light Mode */}
            <div className="w-full h-24 rounded-xl bg-white border border-[#E5E5E5] p-3 flex flex-col justify-between mb-4 shadow-2xs">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-neutral-300" />
                <span className="h-2 w-2 rounded-full bg-neutral-300" />
                <span className="h-2 w-2 rounded-full bg-neutral-300" />
                <div className="ml-auto h-2 w-12 bg-neutral-200 rounded" />
              </div>
              <div className="space-y-1.5">
                <div className="h-2.5 w-3/4 bg-neutral-900 rounded" />
                <div className="h-2 w-1/2 bg-neutral-300 rounded" />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Sun className="h-4 w-4 text-foreground" />
              <span className="text-sm font-bold text-foreground">
                Light (Putih Dominan)
              </span>
              <span className="text-[10px] font-bold text-neutral-800 dark:text-neutral-200 bg-neutral-200 dark:bg-neutral-800 px-1.5 py-0.5 rounded-md">
                Bawaan
              </span>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              Background putih bersih (#FFFFFF), surface abu terang (#FAFAFA), teks hitam pekat (#111111).
            </p>
          </button>

          {/* Dark Theme (Gelap) */}
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`group relative flex flex-col p-5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
              theme === 'dark'
                ? 'border-neutral-900 dark:border-white bg-surface shadow-xs'
                : 'border-border bg-card hover:border-neutral-400 dark:hover:border-neutral-600'
            }`}
          >
            {theme === 'dark' && (
              <span className="absolute top-4 right-4 h-5 w-5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center">
                <Check className="h-3 w-3 stroke-[3]" />
              </span>
            )}
            {/* Visual Miniature Dark Mode */}
            <div className="w-full h-24 rounded-xl bg-[#0A0A0A] border border-[#292929] p-3 flex flex-col justify-between mb-4 shadow-2xs">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-neutral-700" />
                <span className="h-2 w-2 rounded-full bg-neutral-700" />
                <span className="h-2 w-2 rounded-full bg-neutral-700" />
                <div className="ml-auto h-2 w-12 bg-neutral-800 rounded" />
              </div>
              <div className="space-y-1.5">
                <div className="h-2.5 w-3/4 bg-white rounded" />
                <div className="h-2 w-1/2 bg-neutral-600 rounded" />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Moon className="h-4 w-4 text-foreground" />
              <span className="text-sm font-bold text-foreground">
                Dark (Hitam Dominan)
              </span>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              Background hitam absolut (#000000), card gelap (#171717), border (#292929), teks putih (#FFFFFF).
            </p>
          </button>
        </div>
      </div>

      {/* Density & Motion */}
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-6">
        {/* Interface Density */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-foreground" />
            <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">
              Kepadatan Tampilan (Interface Density)
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setDensity('comfortable')}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                density === 'comfortable'
                  ? 'border-neutral-900 dark:border-white bg-surface shadow-xs'
                  : 'border-border bg-card hover:border-neutral-400 dark:hover:border-neutral-600'
              }`}
            >
              <div className="font-bold text-xs text-foreground">
                Nyaman (Comfortable)
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
                Padding standar, jarak lapang antar item, optimal untuk kenyamanan membaca.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setDensity('compact')}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                density === 'compact'
                  ? 'border-neutral-900 dark:border-white bg-surface shadow-xs'
                  : 'border-border bg-card hover:border-neutral-400 dark:hover:border-neutral-600'
              }`}
            >
              <div className="font-bold text-xs text-foreground">
                Kompak (Compact)
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
                Tinggi baris dan padding lebih rapat, menampilkan lebih banyak data dalam satu layar.
              </p>
            </button>
          </div>
        </div>

        {/* Reduced Motion Toggle */}
        <div className="pt-4 border-t border-border">
          <div className="flex items-center justify-between p-4 rounded-xl border border-border bg-surface">
            <div className="space-y-0.5 pr-4">
              <span className="text-xs font-bold text-foreground">
                Kurangi Gerakan Animasi (Reduced Motion)
              </span>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Menonaktifkan efek transisi dan pegas dinamis untuk performa maksimal dan aksesibilitas.
              </p>
            </div>
            <AnimatedToggle
              checked={reducedMotion}
              onChange={setReducedMotion}
              size="sm"
            />
          </div>
        </div>

        {/* Live Preview Card */}
        <div className="pt-4 border-t border-border space-y-2">
          <div className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
            Pratinjau Langsung (Live Preview)
          </div>
          <div
            className={`rounded-xl border transition-all ${
              density === 'compact' ? 'py-2.5 px-3' : 'p-4'
            } bg-surface border-border text-foreground`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-foreground" />
                <span className="text-xs font-bold text-foreground">Tuntas Monochrome Workspace</span>
              </div>
              <Badge variant="completed" size="sm">
                AKTIF
              </Badge>
            </div>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
              Pratinjau tampilan: Tema {theme.toUpperCase()}, Kepadatan {density === 'comfortable' ? 'Comfortable' : 'Compact'}, Reduced Motion {reducedMotion ? 'Aktif' : 'Nonaktif'}.
            </p>
          </div>
        </div>

        {/* Save Button */}
        <div className="pt-2 flex items-center justify-end gap-3">
          {savedSuccess && (
            <span className="text-xs font-semibold text-neutral-900 dark:text-white flex items-center gap-1">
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
