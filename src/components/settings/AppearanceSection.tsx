'use client';

import React, { useState } from 'react';
import { Sun, Moon, Check, SlidersHorizontal, CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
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

interface ThemeCardDef {
  id: 'light' | 'dark';
  labelKey: string;
  badgeKey?: string;
  descriptionKey: string;
  icon: React.ComponentType<{ className?: string }>;
}

const THEME_CARDS: ThemeCardDef[] = [
  {
    id: 'light',
    labelKey: 'settings.appearance.themes.light.label',
    badgeKey: 'settings.appearance.themes.light.badge',
    descriptionKey: 'settings.appearance.themes.light.description',
    icon: Sun,
  },
  {
    id: 'dark',
    labelKey: 'settings.appearance.themes.dark.label',
    descriptionKey: 'settings.appearance.themes.dark.description',
    icon: Moon,
  },
];

interface DensityOptionDef {
  id: Density;
  labelKey: string;
  descriptionKey: string;
}

const DENSITY_OPTIONS: DensityOptionDef[] = [
  {
    id: 'comfortable',
    labelKey: 'settings.appearance.densities.comfortable.label',
    descriptionKey: 'settings.appearance.densities.comfortable.description',
  },
  {
    id: 'compact',
    labelKey: 'settings.appearance.densities.compact.label',
    descriptionKey: 'settings.appearance.densities.compact.description',
  },
];

export function AppearanceSection({ preferences, onPreferencesUpdated }: AppearanceSectionProps) {
  const { t } = useTranslation();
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
        showToast(t('settings.appearance.saveSuccessToast'), 'success');
        setTimeout(() => setSavedSuccess(false), 3000);
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('settings.appearance.saveError')), 'error');
    } finally {
      setSaving(false);
    }
  };

  const activeThemeLabel =
    theme === 'light'
      ? t('settings.appearance.themes.light.label')
      : t('settings.appearance.themes.dark.label');
  const activeDensityLabel =
    density === 'comfortable'
      ? t('settings.appearance.densities.comfortable.label')
      : t('settings.appearance.densities.compact.label');
  const activeMotionLabel = reducedMotion
    ? t('settings.appearance.motionEnabled')
    : t('settings.appearance.motionDisabled');

  return (
    <div className="space-y-6">
      {/* Theme Cards */}
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-4">
        <div>
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
            {t('settings.appearance.themeSectionTitle')}
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            {t('settings.appearance.themeSectionSubtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          {THEME_CARDS.map((card) => {
            const Icon = card.icon;
            const isSelected = theme === card.id;
            const isLight = card.id === 'light';

            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setTheme(card.id)}
                className={`group relative flex flex-col p-5 rounded-2xl border-2 text-start transition-all cursor-pointer ${
                  isSelected
                    ? 'border-neutral-900 dark:border-white bg-surface shadow-xs'
                    : 'border-border bg-card hover:border-neutral-400 dark:hover:border-neutral-600'
                }`}
              >
                {isSelected && (
                  <span className="absolute top-4 end-4 h-5 w-5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                )}

                {/* Visual Miniature Mode Preview */}
                <div
                  className={`w-full h-24 rounded-xl border p-3 flex flex-col justify-between mb-4 shadow-2xs ${
                    isLight
                      ? 'bg-white border-[#E5E5E5]'
                      : 'bg-[#0A0A0A] border-[#292929]'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${isLight ? 'bg-neutral-300' : 'bg-neutral-700'}`} />
                    <span className={`h-2 w-2 rounded-full ${isLight ? 'bg-neutral-300' : 'bg-neutral-700'}`} />
                    <span className={`h-2 w-2 rounded-full ${isLight ? 'bg-neutral-300' : 'bg-neutral-700'}`} />
                    <div className={`ms-auto h-2 w-12 rounded ${isLight ? 'bg-neutral-200' : 'bg-neutral-800'}`} />
                  </div>
                  <div className="space-y-1.5">
                    <div className={`h-2.5 w-3/4 rounded ${isLight ? 'bg-neutral-900' : 'bg-white'}`} />
                    <div className={`h-2 w-1/2 rounded ${isLight ? 'bg-neutral-300' : 'bg-neutral-600'}`} />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-foreground" />
                  <span className="text-sm font-bold text-foreground">
                    {t(card.labelKey)}
                  </span>
                  {card.badgeKey && (
                    <span className="text-[10px] font-bold text-neutral-800 dark:text-neutral-200 bg-neutral-200 dark:bg-neutral-800 px-1.5 py-0.5 rounded-md">
                      {t(card.badgeKey)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                  {t(card.descriptionKey)}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Density & Motion */}
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-6">
        {/* Interface Density */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-foreground" />
            <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">
              {t('settings.appearance.densityTitle')}
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {DENSITY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDensity(opt.id)}
                className={`p-4 rounded-xl border text-start transition-all cursor-pointer ${
                  density === opt.id
                    ? 'border-neutral-900 dark:border-white bg-surface shadow-xs'
                    : 'border-border bg-card hover:border-neutral-400 dark:hover:border-neutral-600'
                }`}
              >
                <div className="font-bold text-xs text-foreground">
                  {t(opt.labelKey)}
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
                  {t(opt.descriptionKey)}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Reduced Motion Toggle */}
        <div className="pt-4 border-t border-border">
          <div className="flex items-center justify-between p-4 rounded-xl border border-border bg-surface">
            <div className="space-y-0.5 pe-4">
              <span className="text-xs font-bold text-foreground">
                {t('settings.appearance.reduceMotionLabel')}
              </span>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {t('settings.appearance.reduceMotionDesc')}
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
            {t('settings.appearance.livePreviewLabel')}
          </div>
          <div
            className={`rounded-xl border transition-all ${
              density === 'compact' ? 'py-2.5 px-3' : 'p-4'
            } bg-surface border-border text-foreground`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-foreground" />
                <span className="text-xs font-bold text-foreground">
                  {t('settings.appearance.livePreviewWorkspace')}
                </span>
              </div>
              <Badge variant="completed" size="sm">
                {t('settings.appearance.livePreviewActiveBadge')}
              </Badge>
            </div>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
              {t('settings.appearance.livePreviewSummary', {
                theme: activeThemeLabel,
                density: activeDensityLabel,
                reducedMotion: activeMotionLabel,
              })}
            </p>
          </div>
        </div>

        {/* Save Button */}
        <div className="pt-2 flex items-center justify-end gap-3">
          {savedSuccess && (
            <span className="text-xs font-semibold text-neutral-900 dark:text-white flex items-center gap-1">
              <CheckCircle2 className="h-4 w-4" />
              {t('settings.appearance.savedLabel')}
            </span>
          )}
          <Button onClick={handleSave} loading={saving}>
            {t('settings.appearance.saveButton')}
          </Button>
        </div>
      </div>
    </div>
  );
}
