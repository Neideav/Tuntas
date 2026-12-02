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
import api, { extractApiErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { showToast } from '@/components/ui/Toast';
import { WorkspacePreferences } from './types';

interface WorkspaceSectionProps {
  preferences: WorkspacePreferences;
  onPreferencesUpdated: (prefs: WorkspacePreferences) => void;
}

export function WorkspaceSection({ preferences, onPreferencesUpdated }: WorkspaceSectionProps) {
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
        showToast('Workspace preferences saved successfully.', 'success');
        setTimeout(() => setSavedSuccess(false), 3000);
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Failed to save workspace preferences.'), 'error');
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
              Workspace Defaults
            </h3>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Customize default behavior for task views, calendar, and Tuntas navigation.
          </p>
        </div>

        {/* Default Task View */}
        <div className="space-y-3 pt-2">
          <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">
            Default Task View
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTaskView('list')}
              className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                taskView === 'list'
                  ? 'border-neutral-900 dark:border-white bg-neutral-100 dark:bg-neutral-800'
                  : 'border-border hover:border-neutral-300 dark:border-neutral-700 dark:hover:border-neutral-700'
              }`}
            >
              <div className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] text-neutral-700 dark:text-neutral-300">
                <LayoutList className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-foreground">
                  List View
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Sequential tabular layout with clean due dates and tags.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTaskView('board')}
              className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                taskView === 'board'
                  ? 'border-neutral-900 dark:border-white bg-neutral-100 dark:bg-neutral-800'
                  : 'border-border hover:border-neutral-300 dark:border-neutral-700 dark:hover:border-neutral-700'
              }`}
            >
              <div className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] text-neutral-700 dark:text-neutral-300">
                <Kanban className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-foreground">
                  Kanban Board View
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Interactive visual columns organized by status (Pending, In Progress, Review, Completed).
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Sidebar Default State */}
        <div className="pt-4 border-t border-border space-y-3">
          <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">
            Default Desktop Sidebar State
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                !sidebarCollapsed
                  ? 'border-neutral-900 dark:border-white bg-neutral-100 dark:bg-neutral-800'
                  : 'border-border hover:border-neutral-300 dark:border-neutral-700 dark:hover:border-neutral-700'
              }`}
            >
              <div className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] text-neutral-700 dark:text-neutral-300">
                <PanelLeftOpen className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-foreground">
                  Expanded
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Displays full navigation menu labels and category groups.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                sidebarCollapsed
                  ? 'border-neutral-900 dark:border-white bg-neutral-100 dark:bg-neutral-800'
                  : 'border-border hover:border-neutral-300 dark:border-neutral-700 dark:hover:border-neutral-700'
              }`}
            >
              <div className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] text-neutral-700 dark:text-neutral-300">
                <PanelLeftClose className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-foreground">
                  Collapsed
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Displays navigation icons only, providing a wider workspace area.
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Date and Time Formats */}
        <div className="pt-4 border-t border-border space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                Calendar Start Day
              </label>
              <div className="relative">
                <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 dark:text-neutral-500 pointer-events-none" />
                <select
                  value={calendarStartDay}
                  onChange={(e) => setCalendarStartDay(e.target.value as 'monday' | 'sunday')}
                  className="w-full h-10 pl-10 pr-3 rounded-xl border border-border bg-card text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none cursor-pointer"
                >
                  <option value="monday">Monday (ISO Standard)</option>
                  <option value="sunday">Sunday</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                Date Format
              </label>
              <select
                value={dateFormat}
                onChange={(e) =>
                  setDateFormat(e.target.value as 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'MM/DD/YYYY')
                }
                className="w-full h-10 px-3 rounded-xl border border-border bg-card text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none cursor-pointer"
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY (e.g. 29/11/2026)</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD (ISO - e.g. 2026-11-29)</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY (US - e.g. 11/29/2026)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                Time Format
              </label>
              <div className="relative">
                <Clock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 dark:text-neutral-500 pointer-events-none" />
                <select
                  value={timeFormat}
                  onChange={(e) => setTimeFormat(e.target.value as '24h' | '12h')}
                  className="w-full h-10 pl-10 pr-3 rounded-xl border border-border bg-card text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none cursor-pointer"
                >
                  <option value="24h">24-hour (e.g. 14:30)</option>
                  <option value="12h">12-hour (e.g. 02:30 PM)</option>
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
              Saved
            </span>
          )}
          <Button onClick={handleSave} loading={saving} leftIcon={<Save className="h-4 w-4" />}>
            Save Workspace Preferences
          </Button>
        </div>
      </div>
    </div>
  );
}
