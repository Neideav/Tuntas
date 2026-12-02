'use client';

import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Flame,
  Shield,
  Plus,
  Check,
  Trash2,
  Snowflake,
  Edit2,
  History,
  AlertCircle,
  Archive,
  RotateCcw,
} from 'lucide-react';
import api, { getCachedData, extractApiErrorMessage } from '@/lib/api';
import { formatAppDate, formatAppNumber } from '@/lib/locale';
import { showToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { HabitsSkeleton } from '@/components/ui/Skeleton';

interface HabitLog {
  id: number;
  log_date: string;
  value: number;
  is_completed: boolean;
  used_freeze: boolean;
}

interface Habit {
  id: number;
  title: string;
  description?: string;
  frequency: 'daily' | 'weekdays' | 'weekly';
  habit_type?: 'boolean' | 'numeric';
  target_count: number;
  target_value?: number;
  selected_days?: number[];
  unit?: string;
  current_streak: number;
  best_streak: number;
  freeze_tokens: number;
  is_archived?: boolean;
  is_completed_today?: boolean;
  today_log?: HabitLog;
}

const DAYS_OF_WEEK = [
  { id: 1, labelKey: 'habits.weekdays.mon' },
  { id: 2, labelKey: 'habits.weekdays.tue' },
  { id: 3, labelKey: 'habits.weekdays.wed' },
  { id: 4, labelKey: 'habits.weekdays.thu' },
  { id: 5, labelKey: 'habits.weekdays.fri' },
  { id: 6, labelKey: 'habits.weekdays.sat' },
  { id: 0, labelKey: 'habits.weekdays.sun' },
] as const;

export default function HabitsPage() {
  const { t } = useTranslation();
  const [habits, setHabits] = useState<Habit[]>(() => getCachedData<Habit[]>('/habits') || []);
  const [loading, setLoading] = useState<boolean>(() => !getCachedData('/habits'));
  const [showArchived, setShowArchived] = useState(false);

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isFreezeModalOpen, setIsFreezeModalOpen] = useState<Habit | null>(null);
  const [freezeDate, setFreezeDate] = useState('');
  const [freezeError, setFreezeError] = useState<string | null>(null);

  // Edit Habit State
  const [editHabit, setEditHabit] = useState<Habit | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editFrequency, setEditFrequency] = useState<'daily' | 'weekdays' | 'weekly'>('daily');
  const [editHabitType, setEditHabitType] = useState<'boolean' | 'numeric'>('boolean');
  const [editTargetValue, setEditTargetValue] = useState('1');
  const [editUnit, setEditUnit] = useState('');
  const [editSelectedDays, setEditSelectedDays] = useState<number[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);

  // History State
  const [historyHabit, setHistoryHabit] = useState<Habit | null>(null);
  const [historyData, setHistoryData] = useState<any | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Create Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState<'daily' | 'weekdays' | 'weekly'>('daily');
  const [habitType, setHabitType] = useState<'boolean' | 'numeric'>('boolean');
  const [targetValue, setTargetValue] = useState('1');
  const [unit, setUnit] = useState('');
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [freezeTokens, setFreezeTokens] = useState(2);
  const [saving, setSaving] = useState(false);

  const fetchHabits = async (silent = false) => {
    try {
      if (!silent && habits.length === 0) {
        setLoading(true);
      }
      const res = await api.get(`/habits?archived=${showArchived ? 1 : 0}`);
      if (res.data?.success) {
        setHabits(res.data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHabits();
  }, [showArchived]);

  const handleToggle = async (habitId: number, numericValue?: number) => {
    try {
      const payload: any = {};
      if (numericValue !== undefined) {
        payload.numeric_value = numericValue;
      }

      const res = await api.post(`/habits/${habitId}/toggle`, payload);
      if (res.data?.success) {
        const updatedHabit = res.data.data.habit;
        const updatedLog = res.data.data.log;

        setHabits((prev) =>
          prev.map((h) =>
            h.id === habitId
              ? {
                  ...h,
                  is_completed_today: updatedLog.is_completed,
                  current_streak: updatedHabit.current_streak,
                  best_streak: updatedHabit.best_streak,
                  today_log: updatedLog,
                }
              : h
          )
        );
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      setSaving(true);
      const res = await api.post('/habits', {
        title,
        description,
        frequency,
        habit_type: habitType,
        target_value: habitType === 'numeric' ? Number(targetValue) : 1,
        unit: habitType === 'numeric' ? unit : null,
        selected_days: selectedDays.length > 0 ? selectedDays : null,
        freeze_tokens: freezeTokens,
      });

      if (res.data?.success) {
        setIsCreateOpen(false);
        setTitle('');
        setDescription('');
        setFrequency('daily');
        setHabitType('boolean');
        setTargetValue('1');
        setUnit('');
        setSelectedDays([]);
        setFreezeTokens(2);
        fetchHabits();
        showToast(t('habits.toast.created'), 'success');
      }
    } catch (err: any) {
      showToast(extractApiErrorMessage(err, t('habits.toast.createFailed')), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (habit: Habit) => {
    setEditHabit(habit);
    setEditTitle(habit.title);
    setEditDescription(habit.description || '');
    setEditFrequency(habit.frequency);
    setEditHabitType(habit.habit_type || 'boolean');
    setEditTargetValue(habit.target_value ? String(habit.target_value) : '1');
    setEditUnit(habit.unit || '');
    setEditSelectedDays(habit.selected_days || []);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editHabit || !editTitle.trim()) return;

    try {
      setSavingEdit(true);
      const res = await api.put(`/habits/${editHabit.id}`, {
        title: editTitle,
        description: editDescription,
        frequency: editFrequency,
        habit_type: editHabitType,
        target_value: editHabitType === 'numeric' ? Number(editTargetValue) : 1,
        unit: editHabitType === 'numeric' ? editUnit : null,
        selected_days: editSelectedDays.length > 0 ? editSelectedDays : null,
      });

      if (res.data?.success) {
        setEditHabit(null);
        fetchHabits();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleArchive = async (habit: Habit) => {
    try {
      const res = await api.put(`/habits/${habit.id}`, {
        is_archived: !habit.is_archived,
      });
      if (res.data?.success) {
        setHabits((prev) => prev.filter((h) => h.id !== habit.id));
        fetchHabits(true);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const openHistoryModal = async (habit: Habit) => {
    setHistoryHabit(habit);
    setHistoryData(null);
    setLoadingHistory(true);
    try {
      const res = await api.get(`/habits/${habit.id}/history`);
      if (res.data?.success) {
        setHistoryData(res.data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleApplyFreeze = async () => {
    if (!isFreezeModalOpen || !freezeDate) return;
    setFreezeError(null);
    try {
      const res = await api.post(`/habits/${isFreezeModalOpen.id}/freeze`, {
        date: freezeDate,
      });
      if (res.data?.success) {
        setIsFreezeModalOpen(null);
        setFreezeDate('');
        fetchHabits();
      }
    } catch (err: any) {
      setFreezeError(err.response?.data?.message || t('habits.freezeModal.errorFallback'));
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm(t('habits.confirmDelete'))) return;
    try {
      await api.delete(`/habits/${id}`);
      setHabits((prev) => prev.filter((h) => h.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-6 rounded-2xl border border-border shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">{t('habits.title')}</h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {t('habits.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Active vs Archived Filter Tabs */}
          <div className="flex rounded-xl bg-neutral-100 dark:bg-[#202020] p-1 border border-neutral-200 dark:border-neutral-700">
            <button
              onClick={() => setShowArchived(false)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                !showArchived ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs font-bold' : 'text-neutral-600 dark:text-neutral-400 hover:text-foreground'
              }`}
            >
              {t('habits.tabs.active')}
            </button>
            <button
              onClick={() => setShowArchived(true)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                showArchived ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs font-bold' : 'text-neutral-600 dark:text-neutral-400 hover:text-foreground'
              }`}
            >
              {t('habits.tabs.archived')}
            </button>
          </div>

          <Button
            onClick={() => setIsCreateOpen(true)}
            leftIcon={<Plus className="h-4 w-4" />}
            className="bg-neutral-900 text-white hover:bg-black dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
          >
            {t('habits.newHabit')}
          </Button>
        </div>
      </div>

      {/* Habits Grid */}
      {loading && habits.length === 0 ? (
        <HabitsSkeleton />
      ) : habits.length === 0 ? (
        <EmptyState
          icon={Flame}
          title={showArchived ? t('habits.empty.archivedTitle') : t('habits.empty.activeTitle')}
          description={showArchived ? t('habits.empty.archivedDescription') : t('habits.empty.activeDescription')}
          actionLabel={showArchived ? undefined : t('habits.empty.createAction')}
          onAction={showArchived ? undefined : () => setIsCreateOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {habits.map((habit) => {
            const isNumeric = habit.habit_type === 'numeric';
            const targetVal = habit.target_value || habit.target_count || 1;
            const currentVal = habit.today_log?.value || 0;
            const progressPct = Math.min(100, Math.round((currentVal / targetVal) * 100));

            return (
              <div
                key={habit.id}
                className="group relative flex flex-col justify-between bg-card rounded-2xl border border-border p-5 shadow-2xs hover:shadow-md transition-shadow space-y-4"
              >
                <div>
                  {/* Top Bar */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] uppercase tracking-wider px-2 py-0.5 rounded-md">
                        {t(`habits.frequencies.${habit.frequency}`)}
                      </span>
                      {isNumeric && (
                        <span className="text-[10px] font-bold text-foreground bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 px-1.5 py-0.5 rounded-md">
                          {t('habits.card.targetBadge', { value: formatAppNumber(targetVal), unit: habit.unit || '' })}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openHistoryModal(habit)}
                        className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-foreground transition cursor-pointer"
                        title={t('habits.card.historyTitle')}
                      >
                        <History className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => openEditModal(habit)}
                        className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-foreground transition cursor-pointer"
                        title={t('habits.card.editTitle')}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleToggleArchive(habit)}
                        className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-amber-600 dark:hover:text-amber-400 transition cursor-pointer"
                        title={habit.is_archived ? t('habits.card.restoreTitle') : t('habits.card.archiveTitle')}
                      >
                        {habit.is_archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        onClick={() => handleDelete(habit.id)}
                        className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                        title={t('habits.card.deleteTitle')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Title & Description */}
                  <div className="mt-3">
                    <h3 className="text-base font-bold text-foreground group-hover:text-black dark:group-hover:text-white transition">
                      {habit.title}
                    </h3>
                    {habit.description && (
                      <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2 leading-relaxed">
                        {habit.description}
                      </p>
                    )}
                  </div>

                  {/* Custom Schedule Days Badges */}
                  {habit.selected_days && habit.selected_days.length > 0 && (
                    <div className="flex items-center gap-1 mt-2.5 flex-wrap">
                      {DAYS_OF_WEEK.map((d) => {
                        const isScheduled = habit.selected_days?.includes(d.id);
                        return (
                          <span
                            key={d.id}
                            className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                              isScheduled ? 'bg-neutral-900 text-white dark:bg-white text-white dark:text-foreground' : 'bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] text-neutral-400 dark:text-neutral-500'
                            }`}
                          >
                            {t(d.labelKey)}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {/* Numeric Target Progress Bar */}
                  {isNumeric && (
                    <div className="mt-3.5 space-y-1.5 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/30 dark:bg-[#202020]/60 border border-border">
                      <div className="flex items-center justify-between text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                        <span>{t('habits.card.todaysProgress')}</span>
                        <span className="font-bold text-foreground">
                          {formatAppNumber(currentVal)} / {formatAppNumber(targetVal)} {habit.unit} ({formatAppNumber(progressPct)}%)
                        </span>
                      </div>
                      <div className="h-2 w-full bg-neutral-200 dark:bg-neutral-700 dark:bg-neutral-700 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-neutral-900 text-white dark:bg-white rounded-full transition-all duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Streak & Freeze Status Counters */}
                  <div className="mt-4 flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/30/80 dark:bg-neutral-800/50 border border-border">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-100 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400">
                        <Flame className="h-4 w-4 fill-orange-500" />
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                          {t('habits.card.streakLabel')}
                        </span>
                        <span className="text-sm font-black text-foreground">
                          {t('habits.card.streakDays', { count: habit.current_streak })}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-100 dark:bg-neutral-800 text-foreground">
                        <Shield className="h-4 w-4" />
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                          {t('habits.card.shieldsLabel')}
                        </span>
                        <span className="text-sm font-black text-foreground">
                          {t('habits.card.shieldsLeft', { count: habit.freeze_tokens })}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Actions: Log Measurement / Complete Button */}
                <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
                  <button
                    onClick={() => setIsFreezeModalOpen(habit)}
                    disabled={habit.freeze_tokens <= 0}
                    className="flex items-center gap-1.5 text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:text-foreground disabled:opacity-40 transition cursor-pointer"
                  >
                    <Snowflake className="h-3.5 w-3.5 text-foreground" />
                    <span>{t('habits.card.freezeToken')}</span>
                  </button>

                  {isNumeric ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        placeholder={t('habits.card.logPlaceholder')}
                        defaultValue={currentVal || ''}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            const val = Number((e.target as HTMLInputElement).value);
                            handleToggle(habit.id, val);
                          }
                        }}
                        className="w-20 h-9 px-2 text-xs font-semibold rounded-xl border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 bg-white dark:bg-[#202020] text-foreground text-center focus:outline-none focus:border-neutral-900 dark:border-white dark:focus:border-neutral-900 dark:focus:border-white"
                      />
                      <button
                        onClick={() => handleToggle(habit.id, habit.is_completed_today ? 0 : targetVal)}
                        className={`h-9 px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                          habit.is_completed_today
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-neutral-900 text-white hover:bg-black dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{habit.is_completed_today ? t('habits.card.done') : t('habits.card.target')}</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => handleToggle(habit.id)}
                      className={`h-9 px-4 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                        habit.is_completed_today
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-neutral-900 text-white hover:bg-black dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{habit.is_completed_today ? t('habits.card.completed') : t('habits.card.checkToday')}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE HABIT MODAL */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title={t('habits.createModal.title')}
        maxWidth="md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label={t('habits.createModal.habitTitleLabel')}
            placeholder={t('habits.createModal.habitTitlePlaceholder')}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              {t('habits.createModal.descriptionLabel')}
            </label>
            <textarea
              rows={2}
              placeholder={t('habits.createModal.descriptionPlaceholder')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none focus:ring-2 focus:ring-neutral-100 dark:ring-neutral-800"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('habits.createModal.typeLabel')}
              </label>
              <select
                value={habitType}
                onChange={(e) => setHabitType(e.target.value as any)}
                className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
              >
                <option value="boolean">{t('habits.createModal.typeBoolean')}</option>
                <option value="numeric">{t('habits.createModal.typeNumeric')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('habits.createModal.frequencyLabel')}
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as any)}
                className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
              >
                <option value="daily">{t('habits.createModal.freqDaily')}</option>
                <option value="weekdays">{t('habits.createModal.freqWeekdays')}</option>
                <option value="weekly">{t('habits.createModal.freqWeekly')}</option>
              </select>
            </div>
          </div>

          {habitType === 'numeric' && (
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800">
              <Input
                label={t('habits.createModal.targetValueLabel')}
                type="number"
                placeholder={t('habits.createModal.targetValuePlaceholder')}
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                required
              />
              <Input
                label={t('habits.createModal.unitLabel')}
                placeholder={t('habits.createModal.unitPlaceholder')}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                required
              />
            </div>
          )}

          {/* Custom Scheduled Days */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              {t('habits.createModal.scheduledDaysLabel')}
            </label>
            <div className="flex items-center gap-1.5 flex-wrap">
              {DAYS_OF_WEEK.map((d) => {
                const isSelected = selectedDays.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setSelectedDays((prev) =>
                        prev.includes(d.id) ? prev.filter((id) => id !== d.id) : [...prev, d.id]
                      );
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      isSelected
                        ? 'bg-neutral-900 text-white shadow-xs'
                        : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:bg-neutral-700'
                    }`}
                  >
                    {t(d.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              {t('habits.createModal.initialShieldsLabel')}
            </label>
            <Input
              type="number"
              min={0}
              max={10}
              value={freezeTokens}
              onChange={(e) => setFreezeTokens(Number(e.target.value))}
            />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-neutral-200 dark:border-neutral-800">
            <Button variant="secondary" onClick={() => setIsCreateOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={saving} className="bg-neutral-900 text-white hover:bg-black">
              {t('habits.createModal.submit')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* EDIT HABIT MODAL */}
      {editHabit && (
        <Modal
          isOpen={!!editHabit}
          onClose={() => setEditHabit(null)}
          title={t('habits.editModal.title')}
          maxWidth="md"
        >
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <Input
              label={t('habits.createModal.habitTitleLabel')}
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              required
            />

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('habits.createModal.descriptionLabel')}
              </label>
              <textarea
                rows={2}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                  {t('habits.createModal.typeLabel')}
                </label>
                <select
                  value={editHabitType}
                  onChange={(e) => setEditHabitType(e.target.value as any)}
                  className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
                >
                  <option value="boolean">{t('habits.editModal.typeBooleanShort')}</option>
                  <option value="numeric">{t('habits.editModal.typeNumericShort')}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                  {t('habits.createModal.frequencyLabel')}
                </label>
                <select
                  value={editFrequency}
                  onChange={(e) => setEditFrequency(e.target.value as any)}
                  className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
                >
                  <option value="daily">{t('habits.frequencies.daily')}</option>
                  <option value="weekdays">{t('habits.frequencies.weekdays')}</option>
                  <option value="weekly">{t('habits.frequencies.weekly')}</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-neutral-200 dark:border-neutral-800">
              <Button variant="secondary" onClick={() => setEditHabit(null)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" loading={savingEdit} className="bg-neutral-900 text-white hover:bg-black">
                {t('habits.editModal.saveChanges')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* FREEZE TOKEN MODAL */}
      {isFreezeModalOpen && (
        <Modal
          isOpen={!!isFreezeModalOpen}
          onClose={() => setIsFreezeModalOpen(null)}
          title={t('habits.freezeModal.title')}
          maxWidth="sm"
        >
          <div className="space-y-4">
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              {t('habits.freezeModal.description')}
            </p>

            <Input
              label={t('habits.freezeModal.missedDateLabel')}
              type="date"
              max={new Date().toISOString().split('T')[0]}
              value={freezeDate}
              onChange={(e) => setFreezeDate(e.target.value)}
            />

            {freezeError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{freezeError}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-4 border-t border-neutral-200 dark:border-neutral-800">
              <Button variant="secondary" onClick={() => setIsFreezeModalOpen(null)}>
                {t('common.cancel')}
              </Button>
              <Button onClick={handleApplyFreeze} className="bg-neutral-900 text-white hover:bg-black">
                {t('habits.freezeModal.applyButton')}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* HISTORY MODAL */}
      {historyHabit && (
        <Modal
          isOpen={!!historyHabit}
          onClose={() => setHistoryHabit(null)}
          title={t('habits.historyModal.title', { title: historyHabit.title })}
          maxWidth="lg"
        >
          <div className="space-y-4">
            {loadingHistory ? (
              <p className="text-xs text-neutral-500 dark:text-neutral-400 py-6 text-center">{t('habits.historyModal.loading')}</p>
            ) : historyData ? (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800 text-center">
                    <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase">{t('habits.historyModal.currentStreak')}</span>
                    <p className="text-xl font-black text-foreground mt-0.5">{t('habits.historyModal.daysValue', { count: historyData.statistics?.current_streak })}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800 text-center">
                    <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase">{t('habits.historyModal.bestRecord')}</span>
                    <p className="text-xl font-black text-foreground mt-0.5">{t('habits.historyModal.daysValue', { count: historyData.statistics?.best_streak })}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800 text-center">
                    <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase">{t('habits.historyModal.consistencyRate')}</span>
                    <p className="text-xl font-black text-foreground mt-0.5">{formatAppNumber(historyData.statistics?.consistency_rate)}%</p>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 mb-2">{t('habits.historyModal.heatmapTitle')}</h4>
                  <div className="flex flex-wrap gap-1 max-h-48 overflow-y-auto p-2 rounded-xl bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800">
                    {historyData.logs?.map((log: any) => (
                      <div
                        key={log.id}
                        title={`${formatAppDate(log.log_date)}: ${log.is_completed ? t('habits.historyModal.statusCompleted') : log.used_freeze ? t('habits.historyModal.statusFreeze') : t('habits.historyModal.statusIncomplete')}`}
                        className={`h-5 w-5 rounded text-[9px] flex items-center justify-center font-bold ${
                          log.is_completed
                            ? 'bg-emerald-500 text-white'
                            : log.used_freeze
                            ? 'bg-neutral-600 dark:bg-neutral-400 text-white dark:text-black'
                            : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {new Date(log.log_date).getDate()}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            <div className="flex justify-end pt-3 border-t border-neutral-200 dark:border-neutral-800">
              <Button variant="secondary" onClick={() => setHistoryHabit(null)}>
                {t('common.close')}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
