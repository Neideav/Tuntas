'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import {
  Target,
  Plus,
  Calendar,
  Trash2,
  Edit2,
  Archive,
  RotateCcw,
  Folder,
  CheckSquare,
} from 'lucide-react';
import api, { getCachedData, extractApiErrorMessage } from '@/lib/api';
import { formatAppDate, formatAppNumber } from '@/lib/locale';
import { showToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { GoalsSkeleton } from '@/components/ui/Skeleton';

interface Milestone {
  id: number;
  title: string;
  target_value: number;
  current_value: number;
  unit: string;
  weight?: number;
  is_completed: boolean;
}

interface Goal {
  id: number;
  title: string;
  description?: string;
  type?: 'standard' | 'okr';
  confidence_level?: 'low' | 'medium' | 'high';
  start_date: string;
  target_date: string;
  status: 'not_started' | 'in_progress' | 'achieved' | 'abandoned';
  progress: number;
  is_archived?: boolean;
  milestones?: Milestone[];
  tasks?: { id: number; title: string; status: string }[];
  projects?: { id: number; title: string }[];
  tasks_count?: number;
  completed_tasks_count?: number;
}

export default function GoalsPage() {
  const { t } = useTranslation();
  const [goals, setGoals] = useState<Goal[]>(() => getCachedData<Goal[]>('/goals') || []);
  const [loading, setLoading] = useState<boolean>(() => !getCachedData('/goals'));
  const [showArchived, setShowArchived] = useState(false);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedGoalForMilestone, setSelectedGoalForMilestone] = useState<Goal | null>(null);

  // Edit Goal State
  const [editGoal, setEditGoal] = useState<Goal | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editType, setEditType] = useState<'standard' | 'okr'>('standard');
  const [editConfidence, setEditConfidence] = useState<'low' | 'medium' | 'high'>('medium');
  const [editStartDate, setEditStartDate] = useState('');
  const [editTargetDate, setEditTargetDate] = useState('');
  const [editStatus, setEditStatus] = useState<Goal['status']>('in_progress');
  const [savingEditGoal, setSavingEditGoal] = useState(false);

  // Create Goal Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [goalType, setGoalType] = useState<'standard' | 'okr'>('okr');
  const [confidenceLevel, setConfidenceLevel] = useState<'low' | 'medium' | 'high'>('medium');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);

  // Key Result / Milestone Form State
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneTarget, setMilestoneTarget] = useState('100');
  const [milestoneUnit, setMilestoneUnit] = useState('%');
  const [milestoneWeight, setMilestoneWeight] = useState('1.0');
  const [savingMilestone, setSavingMilestone] = useState(false);

  const fetchGoals = async (silent = false) => {
    try {
      if (!silent && goals.length === 0) {
        setLoading(true);
      }
      const res = await api.get(`/goals?archived=${showArchived ? 1 : 0}`);
      if (res.data?.success) {
        setGoals(res.data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGoals();
  }, [showArchived]);

  const openEditGoalModal = (goal: Goal) => {
    setEditGoal(goal);
    setEditTitle(goal.title);
    setEditDescription(goal.description || '');
    setEditType(goal.type || 'standard');
    setEditConfidence(goal.confidence_level || 'medium');
    setEditStartDate(goal.start_date ? goal.start_date.split('T')[0] : '');
    setEditTargetDate(goal.target_date ? goal.target_date.split('T')[0] : '');
    setEditStatus(goal.status);
  };

  const handleSaveEditGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editGoal || !editTitle.trim()) return;

    try {
      setSavingEditGoal(true);
      const res = await api.put(`/goals/${editGoal.id}`, {
        title: editTitle,
        description: editDescription,
        type: editType,
        confidence_level: editConfidence,
        start_date: editStartDate,
        target_date: editTargetDate,
        status: editStatus,
      });

      if (res.data?.success) {
        setEditGoal(null);
        fetchGoals();
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('goals.toast.updateFailed')), 'error');
      console.error(err);
    } finally {
      setSavingEditGoal(false);
    }
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      setSavingGoal(true);
      const res = await api.post('/goals', {
        title,
        description,
        type: goalType,
        confidence_level: confidenceLevel,
        start_date: startDate || new Date().toISOString().split('T')[0],
        target_date: targetDate || new Date(Date.now() + 90 * 86400000).toISOString().split('T')[0],
      });

      if (res.data?.success) {
        setIsCreateOpen(false);
        setTitle('');
        setDescription('');
        setStartDate('');
        setTargetDate('');
        fetchGoals();
        showToast(t('goals.toast.created'), 'success');
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('goals.toast.createFailed')), 'error');
      console.error(err);
    } finally {
      setSavingGoal(false);
    }
  };

  const handleToggleArchive = async (goal: Goal) => {
    try {
      const res = await api.patch(`/goals/${goal.id}/archive`);
      if (res.data?.success) {
        setGoals((prev) => prev.filter((g) => g.id !== goal.id));
        fetchGoals(true);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGoalForMilestone || !milestoneTitle.trim()) return;

    try {
      setSavingMilestone(true);
      const res = await api.post(`/goals/${selectedGoalForMilestone.id}/milestones`, {
        title: milestoneTitle,
        target_value: parseFloat(milestoneTarget) || 100,
        current_value: 0,
        unit: milestoneUnit,
        weight: parseFloat(milestoneWeight) || 1.0,
      });

      if (res.data?.success) {
        setSelectedGoalForMilestone(null);
        setMilestoneTitle('');
        setMilestoneTarget('100');
        setMilestoneWeight('1.0');
        fetchGoals();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingMilestone(false);
    }
  };

  const handleUpdateMilestoneProgress = async (
    milestone: Milestone,
    newValue: number
  ) => {
    try {
      const res = await api.patch(`/milestones/${milestone.id}`, {
        current_value: newValue,
      });
      if (res.data?.success) {
        fetchGoals();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteMilestone = async (milestoneId: number) => {
    if (!confirm(t('goals.confirmDeleteMilestone'))) return;
    try {
      const res = await api.delete(`/milestones/${milestoneId}`);
      if (res.data?.success) {
        fetchGoals();
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('goals.toast.deleteKrFailed')), 'error');
    }
  };

  const handleDeleteGoal = async (id: number) => {
    if (!confirm(t('goals.confirmDeleteGoal'))) return;
    try {
      await api.delete(`/goals/${id}`);
      setGoals((prev) => prev.filter((g) => g.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const getConfidenceBadge = (confidence?: string) => {
    switch (confidence) {
      case 'high':
        return <Badge size="sm" variant="in_progress">{t('goals.confidence.highBadge')}</Badge>;
      case 'low':
        return <Badge size="sm" variant="low">{t('goals.confidence.lowBadge')}</Badge>;
      default:
        return <Badge size="sm" variant="default">{t('goals.confidence.mediumBadge')}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-6 rounded-2xl border border-border shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">{t('goals.title')}</h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {t('goals.subtitle')}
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
              {t('goals.tabs.active')}
            </button>
            <button
              onClick={() => setShowArchived(true)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                showArchived ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs font-bold' : 'text-neutral-600 dark:text-neutral-400 hover:text-foreground'
              }`}
            >
              {t('goals.tabs.archived')}
            </button>
          </div>

          <Button
            onClick={() => setIsCreateOpen(true)}
            leftIcon={<Plus className="h-4 w-4" />}
            className="bg-neutral-900 text-white hover:bg-black dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
          >
            {t('goals.newObjective')}
          </Button>
        </div>
      </div>

      {/* Goals Content */}
      {loading && goals.length === 0 ? (
        <GoalsSkeleton />
      ) : goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title={showArchived ? t('goals.empty.archivedTitle') : t('goals.empty.activeTitle')}
          description={showArchived ? t('goals.empty.archivedDescription') : t('goals.empty.activeDescription')}
          actionLabel={showArchived ? undefined : t('goals.empty.createAction')}
          onAction={showArchived ? undefined : () => setIsCreateOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {goals.map((goal) => {
            const milestones = goal.milestones || [];
            const isOkr = goal.type === 'okr';

            return (
              <div
                key={goal.id}
                className="group relative flex flex-col justify-between bg-card rounded-2xl border border-border p-6 shadow-2xs hover:shadow-md transition-shadow space-y-5"
              >
                <div>
                  {/* Top: Status, OKR Tag, Confidence & Actions */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge variant={goal.status === 'achieved' ? 'completed' : goal.status === 'in_progress' ? 'in_progress' : 'todo'}>
                        {t(`goals.statuses.${goal.status}`)}
                      </Badge>
                      {isOkr && (
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-foreground border border-neutral-300 dark:border-neutral-700">
                          {t('goals.card.okrTag')}
                        </span>
                      )}
                      {getConfidenceBadge(goal.confidence_level)}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditGoalModal(goal)}
                        className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:text-neutral-200 dark:hover:text-foreground transition cursor-pointer"
                        title={t('goals.card.editTitle')}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleToggleArchive(goal)}
                        className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-amber-600 dark:hover:text-amber-400 transition cursor-pointer"
                        title={goal.is_archived ? t('goals.card.restoreTitle') : t('goals.card.archiveTitle')}
                      >
                        {goal.is_archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        onClick={() => handleDeleteGoal(goal.id)}
                        className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                        title={t('goals.card.deleteTitle')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Title & Description */}
                  <div className="mt-3">
                    <h3 className="text-base font-bold text-foreground group-hover:text-black dark:group-hover:text-white transition">
                      {goal.title}
                    </h3>
                    {goal.description && (
                      <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2 leading-relaxed">
                        {goal.description}
                      </p>
                    )}
                  </div>

                  {/* Objective Overall Progress */}
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                      <span>{t('goals.card.progressAchieved')}</span>
                      <span className="font-bold text-foreground">{formatAppNumber(goal.progress)}%</span>
                    </div>
                    <div className="h-2.5 w-full bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-neutral-900 text-white dark:bg-white rounded-full transition-all duration-300"
                        style={{ width: `${goal.progress}%` }}
                      />
                    </div>
                  </div>

                  {/* Linked Tasks and Projects Summary */}
                  <div className="mt-3 flex items-center gap-3 text-[11px] text-neutral-600 dark:text-neutral-400 font-semibold">
                    <span className="flex items-center gap-1">
                      <CheckSquare className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
                      {t('goals.card.linkedTasks', {
                        completed: formatAppNumber(goal.completed_tasks_count || 0),
                        total: formatAppNumber(goal.tasks_count || goal.tasks?.length || 0),
                      })}
                    </span>
                    {goal.projects && goal.projects.length > 0 && (
                      <span className="flex items-center gap-1">
                        <Folder className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
                        {t('goals.card.linkedProjects', { count: goal.projects.length })}
                      </span>
                    )}
                  </div>

                  {/* Key Results / Milestones Section */}
                  <div className="mt-5 pt-3 border-t border-border space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground">
                        {t('goals.card.keyResultsTitle', { count: milestones.length })}
                      </span>
                      <button
                        onClick={() => setSelectedGoalForMilestone(goal)}
                        className="text-xs font-bold text-foreground hover:text-black dark:hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" /> {t('goals.card.addKeyResult')}
                      </button>
                    </div>

                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {milestones.length === 0 ? (
                        <p className="text-xs text-neutral-400 dark:text-neutral-500 italic py-1">{t('goals.card.noKeyResults')}</p>
                      ) : (
                        milestones.map((m) => {
                          const ratio = m.target_value > 0 ? Math.min(100, Math.round((m.current_value / m.target_value) * 100)) : 0;
                          return (
                            <div
                              key={m.id}
                              className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/30 dark:bg-[#202020]/60 border border-neutral-200 dark:border-neutral-800/70 dark:border-neutral-700 space-y-2"
                            >
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-bold text-foreground truncate max-w-[200px]">
                                  {m.title}
                                </span>
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-neutral-600 dark:text-neutral-400">
                                    {formatAppNumber(m.current_value)} / {formatAppNumber(m.target_value)} {m.unit} ({formatAppNumber(ratio)}%)
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMilestone(m.id)}
                                    className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                                    title={t('goals.card.deleteKeyResultTitle')}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <input
                                  type="range"
                                  min={0}
                                  max={m.target_value}
                                  step={m.target_value > 10 ? 1 : 0.1}
                                  value={m.current_value}
                                  onChange={(e) => handleUpdateMilestoneProgress(m, parseFloat(e.target.value))}
                                  className="flex-1 accent-neutral-900 dark:accent-white dark:accent-neutral-900 dark:accent-white cursor-pointer h-1.5"
                                />
                                {m.weight && m.weight !== 1 && (
                                  <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-bold shrink-0">
                                    {t('goals.card.weightPrefix', { weight: m.weight })}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>

                {/* Footer Horizon */}
                <div className="pt-3 border-t border-border flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
                    <span>
                      {t('goals.card.targetDateLabel', { date: formatAppDate(goal.target_date) })}
                    </span>
                  </div>

                  <Link
                    href={`/tasks?goal_id=${goal.id}`}
                    className="font-bold text-foreground hover:text-black dark:hover:text-white transition"
                  >
                    {t('goals.card.viewTasks')} <span className="inline-block rtl:rotate-180">→</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE GOAL MODAL */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title={t('goals.createModal.title')}
        maxWidth="md"
      >
        <form onSubmit={handleCreateGoal} className="space-y-4">
          <Input
            label={t('goals.createModal.objectiveTitleLabel')}
            placeholder={t('goals.createModal.objectiveTitlePlaceholder')}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              {t('goals.createModal.descriptionLabel')}
            </label>
            <textarea
              rows={3}
              placeholder={t('goals.createModal.descriptionPlaceholder')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('goals.createModal.frameworkLabel')}
              </label>
              <select
                value={goalType}
                onChange={(e) => setGoalType(e.target.value as any)}
                className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
              >
                <option value="okr">{t('goals.createModal.frameworkOkr')}</option>
                <option value="standard">{t('goals.createModal.frameworkStandard')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('goals.createModal.confidenceLabel')}
              </label>
              <select
                value={confidenceLevel}
                onChange={(e) => setConfidenceLevel(e.target.value as any)}
                className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
              >
                <option value="high">{t('goals.confidence.highOption')}</option>
                <option value="medium">{t('goals.confidence.mediumOption')}</option>
                <option value="low">{t('goals.confidence.lowOption')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label={t('goals.createModal.startDateLabel')}
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              label={t('goals.createModal.targetDateLabel')}
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-neutral-200 dark:border-neutral-800">
            <Button variant="secondary" onClick={() => setIsCreateOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={savingGoal} className="bg-neutral-900 text-white hover:bg-black">
              {t('goals.createModal.submit')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ADD KEY RESULT / MILESTONE MODAL */}
      <Modal
        isOpen={!!selectedGoalForMilestone}
        onClose={() => setSelectedGoalForMilestone(null)}
        title={t('goals.milestoneModal.title', { title: selectedGoalForMilestone?.title || '' })}
        maxWidth="md"
      >
        <form onSubmit={handleAddMilestone} className="space-y-4">
          <Input
            label={t('goals.milestoneModal.krTitleLabel')}
            placeholder={t('goals.milestoneModal.krTitlePlaceholder')}
            value={milestoneTitle}
            onChange={(e) => setMilestoneTitle(e.target.value)}
            required
          />

          <div className="grid grid-cols-3 gap-3">
            <Input
              label={t('goals.milestoneModal.targetValueLabel')}
              type="number"
              value={milestoneTarget}
              onChange={(e) => setMilestoneTarget(e.target.value)}
              required
            />
            <Input
              label={t('goals.milestoneModal.unitLabel')}
              placeholder={t('goals.milestoneModal.unitPlaceholder')}
              value={milestoneUnit}
              onChange={(e) => setMilestoneUnit(e.target.value)}
              required
            />
            <Input
              label={t('goals.milestoneModal.weightLabel')}
              type="number"
              step="0.1"
              value={milestoneWeight}
              onChange={(e) => setMilestoneWeight(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-neutral-200 dark:border-neutral-800">
            <Button variant="secondary" onClick={() => setSelectedGoalForMilestone(null)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={savingMilestone} className="bg-neutral-900 text-white hover:bg-black">
              {t('goals.milestoneModal.submit')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* EDIT GOAL MODAL */}
      {editGoal && (
        <Modal
          isOpen={!!editGoal}
          onClose={() => setEditGoal(null)}
          title={t('goals.editModal.title')}
          maxWidth="md"
        >
          <form onSubmit={handleSaveEditGoal} className="space-y-4">
            <Input
              label={t('goals.editModal.titleLabel')}
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              required
            />

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('goals.createModal.descriptionLabel')}
              </label>
              <textarea
                rows={3}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                  {t('goals.editModal.frameworkLabel')}
                </label>
                <select
                  value={editType}
                  onChange={(e) => setEditType(e.target.value as any)}
                  className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
                >
                  <option value="okr">{t('goals.editModal.frameworkOkrShort')}</option>
                  <option value="standard">{t('goals.editModal.frameworkStandardShort')}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                  {t('goals.editModal.confidenceLabel')}
                </label>
                <select
                  value={editConfidence}
                  onChange={(e) => setEditConfidence(e.target.value as any)}
                  className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
                >
                  <option value="high">{t('goals.confidence.highShort')}</option>
                  <option value="medium">{t('goals.confidence.mediumShort')}</option>
                  <option value="low">{t('goals.confidence.lowShort')}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label={t('goals.createModal.startDateLabel')}
                type="date"
                value={editStartDate}
                onChange={(e) => setEditStartDate(e.target.value)}
              />
              <Input
                label={t('goals.createModal.targetDateLabel')}
                type="date"
                value={editTargetDate}
                onChange={(e) => setEditTargetDate(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-neutral-200 dark:border-neutral-800">
              <Button variant="secondary" onClick={() => setEditGoal(null)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" loading={savingEditGoal} className="bg-neutral-900 text-white hover:bg-black">
                {t('goals.editModal.saveChanges')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
