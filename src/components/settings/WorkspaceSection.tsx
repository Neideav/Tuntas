'use client';

import React, { useState } from 'react';
import {
  Sliders,
  LayoutList,
  Kanban,
  PanelLeftClose,
  PanelLeftOpen,
  Calendar,
  Clock,
  Save,
  CheckCircle2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api, { extractApiErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { showToast } from '@/components/ui/Toast';
import { WorkspacePreferences } from './types';

interface WorkspaceSectionProps {
  preferences: WorkspacePreferences;
  onPreferencesUpdated: (prefs: WorkspacePreferences) => void;
}

const TASK_VIEW_OPTIONS: Array<{
  value: 'list' | 'board';
  labelKey: string;
  descriptionKey: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    value: 'list',
    labelKey: 'settings.workspace.taskViews.list.label',
    descriptionKey: 'settings.workspace.taskViews.list.description',
    icon: LayoutList,
  },
  {
    value: 'board',
    labelKey: 'settings.workspace.taskViews.board.label',
    descriptionKey: 'settings.workspace.taskViews.board.description',
    icon: Kanban,
  },
];

const SIDEBAR_STATE_OPTIONS: Array<{
  collapsed: boolean;
  labelKey: string;
  descriptionKey: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    collapsed: false,
    labelKey: 'settings.workspace.sidebarStates.expanded.label',
    descriptionKey: 'settings.workspace.sidebarStates.expanded.description',
    icon: PanelLeftOpen,
  },
  {
    collapsed: true,
    labelKey: 'settings.workspace.sidebarStates.collapsed.label',
    descriptionKey: 'settings.workspace.sidebarStates.collapsed.description',
    icon: PanelLeftClose,
  },
];

const CALENDAR_START_OPTIONS: Array<{
  value: 'monday' | 'sunday';
  labelKey: string;
}> = [
  { value: 'monday', labelKey: 'settings.workspace.calendarStartOptions.monday' },
  { value: 'sunday', labelKey: 'settings.workspace.calendarStartOptions.sunday' },
];

const DATE_FORMAT_OPTIONS: Array<{
  value: 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'MM/DD/YYYY';
  labelKey: string;
}> = [
  { value: 'DD/MM/YYYY', labelKey: 'settings.workspace.dateFormatOptions.ddmmyyyy' },
  { value: 'YYYY-MM-DD', labelKey: 'settings.workspace.dateFormatOptions.yyyymmdd' },
  { value: 'MM/DD/YYYY', labelKey: 'settings.workspace.dateFormatOptions.mmddyyyy' },
];

const TIME_FORMAT_OPTIONS: Array<{
  value: '24h' | '12h';
  labelKey: string;
}> = [
  { value: '24h', labelKey: 'settings.workspace.timeFormatOptions.24h' },
  { value: '12h', labelKey: 'settings.workspace.timeFormatOptions.12h' },
];

export function WorkspaceSection({ preferences, onPreferencesUpdated }: WorkspaceSectionProps) {
  const { t } = useTranslation();

  const [taskView, setTaskView] = useState<'list' | 'board'>(
    preferences.default_task_view || 'list'
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    Boolean(preferences.sidebar_collapsed)
  );
  const [calendarStartDay, setCalendarStartDay] = useState<'monday' | 'sunday'>(
    preferences.calendar_start_day || 'monday'
  );
  const [dateFormat, setDateFormat] = useState<'DD/MM/YYYY' | 'YYYY-MM-DD' | 'MM/DD/YYYY'>(
    preferences.date_format || 'DD/MM/YYYY'
  );
  const [timeFormat, setTimeFormat] = useState<'24h' | '12h'>(
    preferences.time_format || '24h'
  );

  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = async () => {
    try {
      setSaving(true);
      const updatedPrefs: WorkspacePreferences = {
        ...preferences,
        default_task_view: taskView,
        sidebar_collapsed: sidebarCollapsed,
        calendar_start_day: calendarStartDay,
        date_format: dateFormat,
        time_format: timeFormat,
      };

      const res = await api.put('/settings', {
        preferences: updatedPrefs,
      });

      if (res.data?.success) {
        onPreferencesUpdated(updatedPrefs);
        setSavedSuccess(true);
        showToast(t('settings.workspace.saveSuccessToast'), 'success');
        setTimeout(() => setSavedSuccess(false), 3000);
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('settings.workspace.saveError')), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-6">
        <div>
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-foreground" />
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
              {t('settings.workspace.title')}
            </h3>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            {t('settings.workspace.subtitle')}
          </p>
        </div>

        {/* Default Task View */}
        <div className="space-y-3 pt-2">
          <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">
            {t('settings.workspace.defaultTaskViewLabel')}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TASK_VIEW_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isSelected = taskView === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTaskView(opt.value)}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border text-start transition-all cursor-pointer ${
                    isSelected
                      ? 'border-neutral-900 dark:border-white bg-neutral-100 dark:bg-neutral-800'
                      : 'border-border hover:border-neutral-300 dark:border-neutral-700 dark:hover:border-neutral-700'
                  }`}
                >
                  <div className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] text-neutral-700 dark:text-neutral-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-foreground">
                      {t(opt.labelKey)}
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                      {t(opt.descriptionKey)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sidebar Default State */}
        <div className="pt-4 border-t border-border space-y-3">
          <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">
            {t('settings.workspace.defaultSidebarLabel')}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SIDEBAR_STATE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isSelected = sidebarCollapsed === opt.collapsed;
              return (
                <button
                  key={String(opt.collapsed)}
                  type="button"
                  onClick={() => setSidebarCollapsed(opt.collapsed)}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border text-start transition-all cursor-pointer ${
                    isSelected
                      ? 'border-neutral-900 dark:border-white bg-neutral-100 dark:bg-neutral-800'
                      : 'border-border hover:border-neutral-300 dark:border-neutral-700 dark:hover:border-neutral-700'
                  }`}
                >
                  <div className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] text-neutral-700 dark:text-neutral-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-foreground">
                      {t(opt.labelKey)}
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                      {t(opt.descriptionKey)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Date and Time Formats */}
        <div className="pt-4 border-t border-border space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('settings.workspace.calendarStartLabel')}
              </label>
              <div className="relative">
                <Calendar className="absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 dark:text-neutral-500 pointer-events-none" />
                <select
                  value={calendarStartDay}
                  onChange={(e) => setCalendarStartDay(e.target.value as 'monday' | 'sunday')}
                  className="w-full h-10 ps-10 pe-3 rounded-xl border border-border bg-card text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none cursor-pointer"
                >
                  {CALENDAR_START_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {t(opt.labelKey)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('settings.workspace.dateFormatLabel')}
              </label>
              <select
                value={dateFormat}
                onChange={(e) =>
                  setDateFormat(e.target.value as 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'MM/DD/YYYY')
                }
                className="w-full h-10 px-3 rounded-xl border border-border bg-card text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none cursor-pointer"
              >
                {DATE_FORMAT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t(opt.labelKey)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('settings.workspace.timeFormatLabel')}
              </label>
              <div className="relative">
                <Clock className="absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 dark:text-neutral-500 pointer-events-none" />
                <select
                  value={timeFormat}
                  onChange={(e) => setTimeFormat(e.target.value as '24h' | '12h')}
                  className="w-full h-10 ps-10 pe-3 rounded-xl border border-border bg-card text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none cursor-pointer"
                >
                  {TIME_FORMAT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {t(opt.labelKey)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="pt-2 flex items-center justify-end gap-3">
          {savedSuccess && (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="h-4 w-4" />
              {t('settings.workspace.savedLabel')}
            </span>
          )}
          <Button onClick={handleSave} loading={saving} leftIcon={<Save className="h-4 w-4" />}>
            {t('settings.workspace.saveButton')}
          </Button>
        </div>
      </div>
    </div>
  );
}
