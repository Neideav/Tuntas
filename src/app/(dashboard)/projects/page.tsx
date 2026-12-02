'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import {
  FolderKanban,
  Plus,
  Clock,
  Trash2,
  Edit2,
  Search,
  Archive,
  RotateCcw,
  Flag,
  Target,
  Users,
  ChevronRight,
} from 'lucide-react';
import api, { getCachedData, extractApiErrorMessage } from '@/lib/api';
import { formatAppDate, formatAppNumber } from '@/lib/locale';
import { normalizeLocaleCode } from '@/lib/i18n/languages';
import { showToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProjectsSkeleton } from '@/components/ui/Skeleton';
import { ProjectMembersModal } from '@/components/projects/ProjectMembersModal';
import { ProjectDetailModal } from '@/components/projects/ProjectDetailModal';

interface Milestone {
  id: number;
  project_id: number;
  title: string;
  description?: string;
  due_date?: string;
  is_completed: boolean;
  order: number;
}

interface Project {
  id: number;
  title: string;
  description?: string;
  status: 'planning' | 'in_progress' | 'completed' | 'on_hold';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  health: 'on_track' | 'at_risk' | 'off_track';
  progress: number;
  start_date?: string;
  deadline?: string;
  is_archived?: boolean;
  tasks_count?: number;
  completed_tasks_count?: number;
  milestones?: Milestone[];
  milestones_count?: number;
  completed_milestones_count?: number;
  members_count?: number;
  category?: { id: number; name: string; color: string } | null;
  goal?: { id: number; title: string };
}

interface ProjectSummary {
  total: number;
  completed: number;
  in_progress: number;
  on_track: number;
  at_risk: number;
  off_track: number;
  archived: number;
}

export default function ProjectsPage() {
  const { t, i18n } = useTranslation();
  const activeLang = normalizeLocaleCode(i18n.language) ?? undefined;
  const [projects, setProjects] = useState<Project[]>(() => getCachedData<Project[]>('/projects') || []);
  const [summary, setSummary] = useState<ProjectSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(() => !getCachedData('/projects'));
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [membersModalProject, setMembersModalProject] = useState<Project | null>(null);
  const [detailModalProject, setDetailModalProject] = useState<Project | null>(null);

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<Project['status']>('planning');
  const [priority, setPriority] = useState<Project['priority']>('medium');
  const [health, setHealth] = useState<Project['health']>('on_track');
  const [startDate, setStartDate] = useState('');
  const [deadline, setDeadline] = useState('');
  const [goalId, setGoalId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [goalsList, setGoalsList] = useState<{ id: number; title: string }[]>([]);
  const [categoriesList, setCategoriesList] = useState<{ id: number; name: string; color?: string }[]>([]);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchProjects = async (silent = false) => {
    try {
      if (!silent && projects.length === 0) {
        setLoading(true);
      }
      const [res, goalsRes, catsRes] = await Promise.allSettled([
        api.get(`/projects?archived=${showArchived ? 1 : 0}`),
        api.get('/goals'),
        api.get('/categories'),
      ]);

      if (res.status === 'fulfilled' && res.value.data?.success) {
        setProjects(res.value.data.data || []);
        if (res.value.data.summary) {
          setSummary(res.value.data.summary);
        }
      }
      if (goalsRes.status === 'fulfilled' && goalsRes.value.data?.success) {
        setGoalsList(goalsRes.value.data.data || []);
      }
      if (catsRes.status === 'fulfilled' && catsRes.value.data?.success) {
        setCategoriesList(catsRes.value.data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, [showArchived]);

  const openCreateModal = () => {
    setEditingProject(null);
    setTitle('');
    setDescription('');
    setStatus('planning');
    setPriority('medium');
    setHealth('on_track');
    setStartDate('');
    setDeadline('');
    setGoalId('');
    setCategoryId('');
    setIsModalOpen(true);
  };

  const openEditModal = (project: Project) => {
    setEditingProject(project);
    setTitle(project.title);
    setDescription(project.description || '');
    setStatus(project.status);
    setPriority(project.priority);
    setHealth(project.health || 'on_track');
    setStartDate(project.start_date || '');
    setDeadline(project.deadline || '');
    setGoalId(project.goal?.id ? String(project.goal.id) : '');
    setCategoryId(project.category?.id ? String(project.category.id) : '');
    setIsModalOpen(true);
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      setSaving(true);
      const payload = {
        title,
        description,
        status,
        priority,
        health,
        start_date: startDate || null,
        deadline: deadline || null,
        goal_id: goalId ? Number(goalId) : null,
        category_id: categoryId ? Number(categoryId) : null,
      };

      if (editingProject) {
        await api.put(`/projects/${editingProject.id}`, payload);
      } else {
        await api.post('/projects', payload);
      }

      setIsModalOpen(false);
      fetchProjects();
      window.dispatchEvent(new CustomEvent('tuntas:projects-changed'));
      showToast(
        editingProject ? t('projects.toasts.updated') : t('projects.toasts.created'),
        'success'
      );
    } catch (err: any) {
      showToast(extractApiErrorMessage(err, t('projects.toasts.saveError')), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleArchive = async (project: Project) => {
    try {
      const res = await api.patch(`/projects/${project.id}/archive`);
      if (res.data?.success) {
        setProjects((prev) => prev.filter((p) => p.id !== project.id));
        fetchProjects(true);
        window.dispatchEvent(new CustomEvent('tuntas:projects-changed'));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleMilestone = async (projectId: number, milestoneId: number) => {
    try {
      const res = await api.patch(`/projects/${projectId}/milestones/${milestoneId}/toggle`);
      if (res.data?.success) {
        const updatedMilestone = res.data.data.milestone;
        const newProgress = res.data.data.project_progress;

        setProjects((prev) =>
          prev.map((p) => {
            if (p.id === projectId) {
              const updatedMilestones = p.milestones?.map((m) =>
                m.id === milestoneId ? updatedMilestone : m
              );
              return {
                ...p,
                progress: newProgress,
                milestones: updatedMilestones,
              };
            }
            return p;
          })
        );
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteMilestone = async (projectId: number, milestoneId: number) => {
    try {
      const res = await api.delete(`/projects/${projectId}/milestones/${milestoneId}`);
      if (res.data?.success) {
        const newProgress = res.data.data?.project_progress;
        setProjects((prev) =>
          prev.map((p) => {
            if (p.id === projectId) {
              return {
                ...p,
                progress: typeof newProgress === 'number' ? newProgress : p.progress,
                milestones: p.milestones?.filter((m) => m.id !== milestoneId),
              };
            }
            return p;
          })
        );
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('projects.toasts.deleteMilestoneError')), 'error');
    }
  };

  const handleAddMilestone = async (projectId: number) => {
    if (!newMilestoneTitle.trim()) return;
    try {
      const res = await api.post(`/projects/${projectId}/milestones`, {
        title: newMilestoneTitle.trim(),
      });
      if (res.data?.success) {
        const added = res.data.data.milestone;
        const newProgress = res.data.data.project_progress;

        setProjects((prev) =>
          prev.map((p) => {
            if (p.id === projectId) {
              return {
                ...p,
                progress: newProgress,
                milestones: [...(p.milestones || []), added],
              };
            }
            return p;
          })
        );
        setNewMilestoneTitle('');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm(t('projects.toasts.deleteConfirm'))) return;
    try {
      await api.delete(`/projects/${id}`);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      showToast(t('projects.toasts.deleted'), 'info');
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('projects.toasts.deleteError')), 'error');
      console.error(err);
    }
  };

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      const matchSearch =
        searchQuery === '' ||
        p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.description?.toLowerCase().includes(searchQuery.toLowerCase());

      const matchStatus = statusFilter === 'all' || p.status === statusFilter;
      const matchHealth = healthFilter === 'all' || p.health === healthFilter;

      return matchSearch && matchStatus && matchHealth;
    });
  }, [projects, searchQuery, statusFilter, healthFilter]);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800/80 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">{t('projects.page.title')}</h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {t('projects.page.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Active vs Archived Filter Tabs */}
          <div className="flex rounded-xl bg-neutral-100 dark:bg-neutral-800 p-1 border border-neutral-200 dark:border-neutral-800">
            <button
              onClick={() => setShowArchived(false)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                !showArchived ? 'bg-neutral-900 text-white shadow-xs font-bold' : 'text-neutral-600 dark:text-neutral-400 hover:text-foreground'
              }`}
            >
              {t('projects.tabs.active')}
            </button>
            <button
              onClick={() => setShowArchived(true)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                showArchived ? 'bg-neutral-900 text-white shadow-xs font-bold' : 'text-neutral-600 dark:text-neutral-400 hover:text-foreground'
              }`}
            >
              {t('projects.tabs.archived', { count: summary?.archived || 0 })}
            </button>
          </div>

          <Button onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />} className="bg-neutral-900 text-white hover:bg-black">
            {t('projects.actions.newProject')}
          </Button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      {summary && !showArchived && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-card border border-neutral-200 dark:border-neutral-800/80 shadow-2xs">
            <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">{t('projects.kpi.activeProjects')}</span>
            <p className="text-2xl font-black text-foreground mt-1">{formatAppNumber(summary.total, undefined, activeLang)}</p>
          </div>
          <div className="p-4 rounded-2xl bg-card border border-neutral-200 dark:border-neutral-800/80 shadow-2xs">
            <span className="text-xs font-semibold text-emerald-600">{t('projects.kpi.completed')}</span>
            <p className="text-2xl font-black text-foreground mt-1">{formatAppNumber(summary.completed, undefined, activeLang)}</p>
          </div>
          <div className="p-4 rounded-2xl bg-card border border-neutral-200 dark:border-neutral-800/80 shadow-2xs">
            <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">{t('projects.kpi.onTrack')}</span>
            <p className="text-2xl font-black text-foreground mt-1">{formatAppNumber(summary.on_track, undefined, activeLang)}</p>
          </div>
          <div className="p-4 rounded-2xl bg-card border border-neutral-200 dark:border-neutral-800/80 shadow-2xs">
            <span className="text-xs font-semibold text-amber-600">{t('projects.kpi.atRiskAttention')}</span>
            <p className="text-2xl font-black text-foreground mt-1">{formatAppNumber(summary.at_risk + summary.off_track, undefined, activeLang)}</p>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
          <input
            type="text"
            placeholder={t('projects.filters.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-10 ps-10 pe-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-surface text-xs text-foreground placeholder:text-neutral-400 dark:text-neutral-500 focus:outline-none focus:border-neutral-900 dark:border-white shadow-sm"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:bg-neutral-800/30 focus:outline-none shadow-sm cursor-pointer"
          >
            <option value="all">{t('projects.filters.allStatuses')}</option>
            <option value="planning">{t('workspace.status.planning')}</option>
            <option value="in_progress">{t('workspace.status.in_progress')}</option>
            <option value="completed">{t('workspace.status.completed')}</option>
            <option value="on_hold">{t('workspace.status.on_hold')}</option>
          </select>

          <select
            value={healthFilter}
            onChange={(e) => setHealthFilter(e.target.value)}
            className="h-10 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:bg-neutral-800/30 focus:outline-none shadow-sm cursor-pointer"
          >
            <option value="all">{t('projects.filters.allHealth')}</option>
            <option value="on_track">{t('projects.filters.healthOnTrack')}</option>
            <option value="at_risk">{t('projects.filters.healthAtRisk')}</option>
            <option value="off_track">{t('projects.filters.healthOffTrack')}</option>
          </select>
        </div>
      </div>

      {/* Projects Grid */}
      {loading && projects.length === 0 ? (
        <ProjectsSkeleton />
      ) : filteredProjects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={showArchived ? t('projects.empty.archivedTitle') : t('projects.empty.defaultTitle')}
          description={showArchived ? t('projects.empty.archivedDesc') : t('projects.empty.defaultDesc')}
          actionLabel={showArchived ? undefined : t('projects.actions.createProject')}
          onAction={showArchived ? undefined : openCreateModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProjects.map((project) => {
            const milestones = project.milestones || [];
            const completedMilestones = milestones.filter((m) => m.is_completed).length;

            return (
              <div
                key={project.id}
                className="group relative flex flex-col justify-between bg-card rounded-2xl border border-neutral-200 dark:border-neutral-800/80 p-5 shadow-2xs hover:shadow-md transition-shadow space-y-4"
              >
                <div>
                  {/* Top Bar: Status, Health & Priority Badges */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge variant={project.status}>{t(`workspace.status.${project.status}`)}</Badge>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                          project.health === 'off_track'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : project.health === 'at_risk'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-border'
                        }`}
                      >
                        {t(`workspace.health.${project.health || 'on_track'}`)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setMembersModalProject(project)}
                        className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-foreground transition cursor-pointer"
                        title={t('projects.card.manageTeamTooltip')}
                      >
                        <Users className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => openEditModal(project)}
                        className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:text-neutral-200 transition cursor-pointer"
                        title={t('projects.card.editTooltip')}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleToggleArchive(project)}
                        className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-amber-600 transition cursor-pointer"
                        title={project.is_archived ? t('projects.card.restoreTooltip') : t('projects.card.archiveTooltip')}
                      >
                        {project.is_archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        onClick={() => handleDelete(project.id)}
                        className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-rose-600 transition cursor-pointer"
                        title={t('projects.card.deleteTooltip')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Title & Description */}
                  <div
                    className="mt-3 cursor-pointer"
                    onClick={() => setDetailModalProject(project)}
                  >
                    <h3 className="text-base font-bold text-foreground group-hover:text-neutral-600 dark:group-hover:text-neutral-300 transition flex items-center justify-between">
                      <span>{project.title}</span>
                      <ChevronRight className="h-4 w-4 text-neutral-400 dark:text-neutral-500 opacity-0 group-hover:opacity-100 transition rtl:rotate-180" />
                    </h3>
                    {project.description && (
                      <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2 leading-relaxed">
                        {project.description}
                      </p>
                    )}
                  </div>

                  {/* Goal Badge */}
                  {project.goal && (
                    <div className="mt-2.5">
                      <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold text-foreground bg-neutral-100 dark:bg-neutral-800 border border-border">
                        <Target className="h-3 w-3" />
                        {project.goal.title}
                      </span>
                    </div>
                  )}

                  {/* Progress Bar */}
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                      <span>{t('projects.card.unifiedProgress')}</span>
                      <span className="font-bold text-foreground">{project.progress}%</span>
                    </div>
                    <div className="h-2 w-full bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-neutral-900 text-white rounded-full transition-all duration-300"
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>
                  </div>

                  {/* Milestones Checklist Accordion */}
                  <div className="mt-4 pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-neutral-700 dark:text-neutral-300">
                      <span className="flex items-center gap-1">
                        <Flag className="h-3.5 w-3.5 text-neutral-500 dark:text-neutral-400" />{' '}
                        {t('projects.card.milestonesCount', {
                          completed: completedMilestones,
                          total: milestones.length,
                        })}
                      </span>
                    </div>

                    {milestones.length > 0 && (
                      <div className="space-y-1.5 max-h-32 overflow-y-auto pt-1">
                        {milestones.map((m) => (
                          <div
                            key={m.id}
                            className="group flex items-center justify-between p-1.5 rounded-lg hover:bg-neutral-50 dark:bg-neutral-800/30 transition text-xs"
                          >
                            <label className="flex items-center gap-2 cursor-pointer truncate flex-1">
                              <input
                                type="checkbox"
                                checked={m.is_completed}
                                onChange={() => handleToggleMilestone(project.id, m.id)}
                                className="h-3.5 w-3.5 rounded border-neutral-300 dark:border-neutral-700 text-foreground focus:ring-neutral-900 dark:ring-white cursor-pointer"
                              />
                              <span className={`truncate ${m.is_completed ? 'line-through text-neutral-400 dark:text-neutral-500' : 'text-neutral-700 dark:text-neutral-300 font-medium'}`}>
                                {m.title}
                              </span>
                            </label>
                            <button
                              type="button"
                              onClick={() => handleDeleteMilestone(project.id, m.id)}
                              className="opacity-0 group-hover:opacity-100 p-0.5 text-neutral-400 dark:text-neutral-500 hover:text-rose-600 transition"
                              title={t('projects.card.deleteMilestoneTooltip')}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Quick Add Milestone Input */}
                    <div className="flex items-center gap-1 pt-1">
                      <input
                        type="text"
                        placeholder={t('projects.card.addMilestonePlaceholder')}
                        value={editingProject?.id === project.id ? newMilestoneTitle : ''}
                        onFocus={() => setEditingProject(project)}
                        onChange={(e) => setNewMilestoneTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddMilestone(project.id);
                          }
                        }}
                        className="flex-1 h-7 px-2 text-[11px] rounded-lg border border-neutral-200 dark:border-neutral-800 bg-surface text-foreground focus:outline-none focus:border-neutral-900 dark:focus:border-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddMilestone(project.id)}
                        className="h-7 px-2 rounded-lg bg-neutral-900 text-white text-[11px] font-semibold hover:bg-black transition cursor-pointer"
                      >
                        {t('projects.card.addMilestoneButton')}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Footer Metadata */}
                <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
                      <span>
                        {project.deadline
                          ? t('projects.card.dueDate', {
                              date: formatAppDate(project.deadline, undefined, activeLang),
                            })
                          : t('projects.card.noDeadline')}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setMembersModalProject(project)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 hover:text-foreground transition cursor-pointer"
                    >
                      <Users className="h-3 w-3" />
                      <span>{t('projects.card.membersCount', { count: project.members_count || 1 })}</span>
                    </button>
                  </div>

                  <Link
                    href={`/tasks?project_id=${project.id}`}
                    className="font-bold text-neutral-800 dark:text-neutral-200 hover:text-black dark:hover:text-white transition inline-flex items-center gap-1"
                  >
                    <span>{t('projects.card.viewTasks', { count: project.tasks_count || 0 })}</span>
                    <span aria-hidden="true" className="inline-block rtl:rotate-180">→</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE / EDIT PROJECT MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingProject ? t('projects.modal.editTitle') : t('projects.modal.createTitle')}
        maxWidth="md"
      >
        <form onSubmit={handleSaveProject} className="space-y-4">
          <Input
            label={t('projects.modal.titleLabel')}
            placeholder={t('projects.modal.titlePlaceholder')}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              {t('projects.modal.descriptionLabel')}
            </label>
            <textarea
              rows={3}
              placeholder={t('projects.modal.descriptionPlaceholder')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none focus:ring-2 focus:ring-neutral-100 dark:ring-neutral-800"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('projects.modal.statusLabel')}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
              >
                <option value="planning">{t('workspace.status.planning')}</option>
                <option value="in_progress">{t('workspace.status.in_progress')}</option>
                <option value="completed">{t('workspace.status.completed')}</option>
                <option value="on_hold">{t('workspace.status.on_hold')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('projects.modal.healthLabel')}
              </label>
              <select
                value={health}
                onChange={(e) => setHealth(e.target.value as any)}
                className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
              >
                <option value="on_track">{t('projects.filters.healthOnTrack')}</option>
                <option value="at_risk">{t('projects.filters.healthAtRisk')}</option>
                <option value="off_track">{t('projects.filters.healthOffTrack')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('projects.modal.priorityLabel')}
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as any)}
                className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
              >
                <option value="low">{t('workspace.priority.low')}</option>
                <option value="medium">{t('workspace.priority.medium')}</option>
                <option value="high">{t('workspace.priority.high')}</option>
                <option value="urgent">{t('workspace.priority.urgent')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('projects.modal.goalLabel')}
              </label>
              <select
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
                className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:border-white focus:outline-none"
              >
                <option value="">{t('projects.modal.noGoal')}</option>
                {goalsList.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              {t('projects.modal.categoryLabel', { defaultValue: 'Category (Optional)' })}
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#202020] text-foreground px-3 text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none"
            >
              <option value="">{t('projects.modal.noCategory', { defaultValue: 'No Category (Uncategorized)' })}</option>
              {categoriesList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label={t('projects.modal.startDateLabel')}
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              label={t('projects.modal.deadlineLabel')}
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-neutral-200 dark:border-neutral-800">
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={saving} className="bg-neutral-900 text-white hover:bg-black">
              {editingProject ? t('projects.actions.saveChanges') : t('projects.actions.createProject')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* TEAM MEMBERS & ROLES MODAL */}
      {membersModalProject && (
        <ProjectMembersModal
          isOpen={!!membersModalProject}
          projectId={membersModalProject.id}
          projectTitle={membersModalProject.title}
          onClose={() => {
            setMembersModalProject(null);
            fetchProjects(true);
          }}
        />
      )}

      {/* PROJECT DETAIL MODAL (8 TABS) */}
      {detailModalProject && (
        <ProjectDetailModal
          isOpen={!!detailModalProject}
          project={detailModalProject}
          onClose={() => setDetailModalProject(null)}
          onProjectUpdated={() => fetchProjects(true)}
        />
      )}
    </div>
  );
}
