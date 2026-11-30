'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  Plus,
  Search,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Zap,
  Kanban,
  Layers,
  CheckCircle2,
  ListTodo,
  FileText,
  Clock,
  Folder,
  FileCheck,
  Calendar,
  Flame,
  Target,
  BookOpen,
  GraduationCap,
  BarChart3,
  User,
  Shield,
  Palette,
  Bell,
  Briefcase,
  Lock,
  Info,
  RotateCcw,
  Sparkles,
  Archive,
  MoreHorizontal,
} from 'lucide-react';
import api from '@/lib/api';
import { useSidebar } from './sidebar-context';

interface ProjectItem {
  id: number;
  title: string;
  status?: string;
  tasks_count?: number;
  color?: string;
}

interface CategoryItem {
  id: number;
  name: string;
  color?: string;
  tasks_count?: number;
}

const PROJECT_PALETTE = ['#2563EB', '#EC4899', '#6B7280', '#10B981', '#8B5CF6', '#F59E0B', '#06B6D4'];

export function SecondarySidebar() {
  const pathname = usePathname() || '';
  const searchParams = useSearchParams();
  const router = useRouter();
  const { secondaryMode, setSecondaryMode, toggleSecondarySidebar } = useSidebar();

  const [searchFilter, setSearchFilter] = useState('');
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [expandedProjectId, setExpandedProjectId] = useState<number | null>(null);

  // Derive active primary module from current route
  const currentModule = useMemo(() => {
    if (pathname === '/dashboard') return 'dashboard';
    if (pathname.startsWith('/projects')) return 'projects';
    if (pathname.startsWith('/tasks')) return 'tasks';
    if (pathname.startsWith('/notes')) return 'notes';
    if (pathname.startsWith('/reports')) return 'reports';
    if (pathname.startsWith('/calendar')) return 'calendar';
    if (pathname.startsWith('/habits')) return 'habits';
    if (pathname.startsWith('/goals')) return 'goals';
    if (pathname.startsWith('/learning')) return 'learning';
    if (pathname.startsWith('/examinations')) return 'examinations';
    if (pathname.startsWith('/analytics')) return 'analytics';
    if (pathname.startsWith('/settings')) return 'settings';
    if (pathname.startsWith('/categories')) return 'tasks';
    return 'dashboard';
  }, [pathname]);

  // Fetch contextual projects and categories
  const fetchData = useCallback(async () => {
    try {
      const [projRes, catRes] = await Promise.allSettled([
        api.get('/projects'),
        api.get('/categories'),
      ]);

      if (projRes.status === 'fulfilled' && projRes.value.data?.success) {
        const fetchedProjects: ProjectItem[] = (projRes.value.data.data || []).map(
          (p: any, idx: number) => ({
            id: p.id,
            title: p.title,
            status: p.status,
            tasks_count: p.tasks_count,
            color: PROJECT_PALETTE[idx % PROJECT_PALETTE.length],
          })
        );
        setProjects(fetchedProjects);

        // Auto-expand first project or currently referenced project
        const urlProjId = searchParams?.get('project_id');
        if (urlProjId) {
          setExpandedProjectId(Number(urlProjId));
        } else if (fetchedProjects.length > 0 && !expandedProjectId) {
          setExpandedProjectId(fetchedProjects[0].id);
        }
      }

      if (catRes.status === 'fulfilled' && catRes.value.data?.success) {
        setCategories(catRes.value.data.data || []);
      }
    } catch {
      // ignore
    }
  }, [searchParams, expandedProjectId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Handler for "+ Create" action button
  const handleCreateAction = () => {
    switch (currentModule) {
      case 'projects':
        router.push('/projects?action=create');
        break;
      case 'tasks':
        router.push('/tasks?action=create');
        break;
      case 'notes':
        router.push('/notes?action=create');
        break;
      case 'reports':
        router.push('/reports?action=create');
        break;
      case 'habits':
        router.push('/habits?action=create');
        break;
      case 'goals':
        router.push('/goals?action=create');
        break;
      default:
        router.push('/tasks?action=create');
        break;
    }
  };

  // Human-readable module header title
  const moduleHeaderTitle = useMemo(() => {
    switch (currentModule) {
      case 'dashboard':
        return 'Home';
      case 'projects':
        return 'Project';
      case 'tasks':
        return 'Tasks';
      case 'notes':
        return 'Notes';
      case 'reports':
        return 'Reports';
      case 'calendar':
        return 'Calendar';
      case 'habits':
        return 'Habits';
      case 'goals':
        return 'Goals';
      case 'learning':
        return 'Learning';
      case 'examinations':
        return 'Exams';
      case 'analytics':
        return 'Analytics';
      case 'settings':
        return 'Settings';
      default:
        return 'Menu';
    }
  }, [currentModule]);

  return (
    <aside
      aria-label="Secondary Contextual Navigation"
      className={`fixed inset-y-0 left-[76px] z-30 flex flex-col bg-[#EEEEEF] dark:bg-[#18181B] border-r border-[#E4E4E7] dark:border-[#262628] select-none transition-all duration-200 ${
        secondaryMode === 'hidden'
          ? 'w-0 -translate-x-full lg:w-0 overflow-hidden opacity-0 pointer-events-none'
          : secondaryMode === 'compact'
          ? 'w-[64px] translate-x-0 opacity-100'
          : 'w-[240px] translate-x-0 opacity-100'
      }`}
    >
      {secondaryMode === 'compact' ? (
        /* ========================================================================= */
        /* =================== COMPACT RAIL VIEW (IMAGE 1) ========================= */
        /* ========================================================================= */
        <div className="flex flex-col items-center justify-between h-full w-full py-3">
          <div className="flex flex-col items-center space-y-2 w-full overflow-y-auto no-scrollbar px-1">
            {/* White [+] Create Button (matching Image 1) */}
            <div className="relative group">
              <button
                type="button"
                onClick={handleCreateAction}
                aria-label="Create New Item"
                className="flex items-center justify-center h-10 w-10 rounded-2xl bg-white text-black hover:bg-neutral-100 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 active:scale-95 shadow-xs transition-all cursor-pointer"
              >
                <Plus className="h-5 w-5 stroke-[2.5]" />
              </button>
              <div className="absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-[#18181B] dark:bg-[#252525] text-white dark:text-[#F5F5F5] text-xs font-semibold whitespace-nowrap shadow-xl border border-[#E4E4E7] dark:border-[#303030] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50">
                Create New
              </div>
            </div>

            {/* Dark Search Button [Q] (matching Image 1) */}
            <div className="relative group">
              <button
                type="button"
                onClick={() => setSecondaryMode('expanded')}
                aria-label="Search in module"
                className="flex items-center justify-center h-8.5 w-8.5 rounded-xl bg-neutral-200/80 dark:bg-[#222226] text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-300 dark:hover:bg-[#2a2a30] transition-all cursor-pointer"
              >
                <Search className="h-4 w-4" />
              </button>
              <div className="absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-[#18181B] dark:bg-[#252525] text-white dark:text-[#F5F5F5] text-xs font-semibold whitespace-nowrap shadow-xl border border-[#E4E4E7] dark:border-[#303030] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50">
                Search
              </div>
            </div>

            {/* Divider */}
            <div className="w-7 h-[1px] bg-[#E4E4E7] dark:bg-[#2A2A2E] my-0.5" />

            {/* General Tasks Group */}
            <div className="flex flex-col items-center space-y-1.5 w-full">
              {/* My Task */}
              <div className="relative group">
                <Link
                  href="/tasks"
                  aria-label="My Task"
                  className={`flex items-center justify-center h-8.5 w-8.5 rounded-xl transition ${
                    pathname === '/tasks' && !searchParams?.get('project_id') && !searchParams?.get('status')
                      ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold shadow-2xs'
                      : 'text-neutral-500 dark:text-[#A1A1AA] hover:text-foreground hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
                  }`}
                >
                  <ListTodo className="h-4.5 w-4.5" />
                </Link>
                <div className="absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-[#18181B] dark:bg-[#252525] text-white dark:text-[#F5F5F5] text-xs font-semibold whitespace-nowrap shadow-xl border border-[#E4E4E7] dark:border-[#303030] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50">
                  My Task
                </div>
              </div>

              {/* Pengajuan Task */}
              <div className="relative group">
                <Link
                  href="/reports?tab=queue"
                  aria-label="Pengajuan Task"
                  className={`flex items-center justify-center h-8.5 w-8.5 rounded-xl transition ${
                    pathname.startsWith('/reports') && searchParams?.get('tab') === 'queue'
                      ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold shadow-2xs'
                      : 'text-neutral-500 dark:text-[#A1A1AA] hover:text-foreground hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
                  }`}
                >
                  <FileCheck className="h-4.5 w-4.5" />
                </Link>
                <div className="absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-[#18181B] dark:bg-[#252525] text-white dark:text-[#F5F5F5] text-xs font-semibold whitespace-nowrap shadow-xl border border-[#E4E4E7] dark:border-[#303030] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50">
                  Pengajuan Task
                </div>
              </div>
            </div>

            {/* Divider */}
            <div className="w-7 h-[1px] bg-[#E4E4E7] dark:bg-[#2A2A2E] my-0.5" />

            {/* Active Project Capsule Container (matching Image 1!) */}
            {(currentModule === 'projects' || currentModule === 'tasks' || currentModule === 'dashboard') && projects.length > 0 && (() => {
              const activeProj = projects.find((p) => p.id === expandedProjectId) || projects[0];
              const isProjectTasksActive =
                pathname === '/tasks' && searchParams?.get('project_id') === String(activeProj.id);
              const activeView = searchParams?.get('view') || 'kanban';
              const initial = (activeProj.title || 'P').trim()[0].toUpperCase();

              return (
                <div className="flex flex-col items-center space-y-2 w-full">
                  {/* The active capsule container */}
                  <div className="w-11.5 py-2 px-1 rounded-2xl bg-neutral-200/90 dark:bg-[#1E1F24] border border-neutral-300 dark:border-neutral-800 flex flex-col items-center space-y-2.5 shadow-2xs">
                    {/* [H] Badge */}
                    <div className="relative group">
                      <span
                        style={{ backgroundColor: activeProj.color }}
                        className="h-7.5 w-7.5 rounded-xl text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs cursor-pointer"
                      >
                        {initial}
                      </span>
                      <div className="absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-[#18181B] dark:bg-[#252525] text-white dark:text-[#F5F5F5] text-xs font-semibold whitespace-nowrap shadow-xl border border-[#E4E4E7] dark:border-[#303030] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50">
                        {activeProj.title}
                      </div>
                    </div>

                    {/* Sprints (Orange Zap) */}
                    <div className="relative group">
                      <Link
                        href={`/tasks?project_id=${activeProj.id}&view=timelines`}
                        aria-label="Sprints"
                        className={`p-1.5 rounded-lg transition ${
                          isProjectTasksActive && activeView === 'timelines'
                            ? 'bg-[#dbeafe] dark:bg-[#172554] text-amber-500 font-bold'
                            : 'text-amber-500 hover:bg-neutral-300/60 dark:hover:bg-[#252525]'
                        }`}
                      >
                        <Zap className="h-4 w-4 text-amber-500" />
                      </Link>
                      <div className="absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-[#18181B] dark:bg-[#252525] text-white dark:text-[#F5F5F5] text-xs font-semibold whitespace-nowrap shadow-xl border border-[#E4E4E7] dark:border-[#303030] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50">
                        Sprints
                      </div>
                    </div>

                    {/* Kanban (Blue Columns, active blue container matching Image 1) */}
                    <div className="relative group">
                      <Link
                        href={`/tasks?project_id=${activeProj.id}&view=kanban`}
                        aria-label="Kanban"
                        className={`p-1.5 rounded-xl transition ${
                          isProjectTasksActive && activeView === 'kanban'
                            ? 'border border-[#2563EB] bg-[#172554] text-[#60a5fa] shadow-xs'
                            : 'text-[#2563EB] hover:bg-neutral-300/60 dark:hover:bg-[#252525]'
                        }`}
                      >
                        <Kanban className="h-4 w-4 text-[#2563EB] dark:text-[#60a5fa]" />
                      </Link>
                      <div className="absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-[#18181B] dark:bg-[#252525] text-white dark:text-[#F5F5F5] text-xs font-semibold whitespace-nowrap shadow-xl border border-[#E4E4E7] dark:border-[#303030] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50">
                        Kanban Board
                      </div>
                    </div>

                    {/* Backlog (Purple Layers) */}
                    <div className="relative group">
                      <Link
                        href={`/tasks?project_id=${activeProj.id}&view=table`}
                        aria-label="Backlog"
                        className={`p-1.5 rounded-lg transition ${
                          isProjectTasksActive && activeView === 'table'
                            ? 'bg-[#dbeafe] dark:bg-[#172554] text-purple-500 font-bold'
                            : 'text-purple-500 hover:bg-neutral-300/60 dark:hover:bg-[#252525]'
                        }`}
                      >
                        <Layers className="h-4 w-4 text-purple-500" />
                      </Link>
                      <div className="absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-[#18181B] dark:bg-[#252525] text-white dark:text-[#F5F5F5] text-xs font-semibold whitespace-nowrap shadow-xl border border-[#E4E4E7] dark:border-[#303030] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50">
                        Backlog
                      </div>
                    </div>
                  </div>

                  {/* Inactive Project Badges: [G], [P], [S] */}
                  <div className="flex flex-col items-center space-y-1.5 pt-1">
                    {projects
                      .filter((p) => p.id !== activeProj.id)
                      .slice(0, 5)
                      .map((p) => {
                        const init = (p.title || 'P').trim()[0].toUpperCase();
                        return (
                          <div key={p.id} className="relative group">
                            <button
                              type="button"
                              onClick={() => {
                                setExpandedProjectId(p.id);
                                router.push(`/tasks?project_id=${p.id}&view=kanban`);
                              }}
                              style={{ backgroundColor: p.color }}
                              className="h-7 w-7 rounded-xl text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs hover:scale-110 active:scale-95 transition-all cursor-pointer"
                            >
                              {init}
                            </button>
                            <div className="absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-[#18181B] dark:bg-[#252525] text-white dark:text-[#F5F5F5] text-xs font-semibold whitespace-nowrap shadow-xl border border-[#E4E4E7] dark:border-[#303030] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50">
                              {p.title}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              );
            })()}

            {/* Compact navigation for other modules */}
            {currentModule === 'notes' && (
              <div className="flex flex-col items-center space-y-1.5 w-full">
                <Link href="/notes" title="All Notes" className="p-1.5 rounded-xl hover:bg-neutral-200/60 dark:hover:bg-[#252525] text-neutral-500">
                  <FileText className="h-4.5 w-4.5" />
                </Link>
                <Link href="/notes?filter=pinned" title="Pinned Notes" className="p-1.5 rounded-xl hover:bg-neutral-200/60 dark:hover:bg-[#252525] text-amber-500">
                  <Sparkles className="h-4.5 w-4.5" />
                </Link>
              </div>
            )}

            {currentModule === 'calendar' && (
              <div className="flex flex-col items-center space-y-1.5 w-full">
                <Link href="/calendar" title="Schedule" className="p-1.5 rounded-xl hover:bg-neutral-200/60 dark:hover:bg-[#252525] text-neutral-500">
                  <Calendar className="h-4.5 w-4.5" />
                </Link>
                <Link href="/calendar?filter=exams" title="Exams" className="p-1.5 rounded-xl hover:bg-neutral-200/60 dark:hover:bg-[#252525] text-[#2563EB]">
                  <GraduationCap className="h-4.5 w-4.5" />
                </Link>
              </div>
            )}

            {currentModule === 'habits' && (
              <Link href="/habits" title="Daily Habits" className="p-1.5 rounded-xl hover:bg-neutral-200/60 dark:hover:bg-[#252525] text-amber-500">
                <Flame className="h-4.5 w-4.5" />
              </Link>
            )}

            {currentModule === 'goals' && (
              <Link href="/goals" title="Goals & OKRs" className="p-1.5 rounded-xl hover:bg-neutral-200/60 dark:hover:bg-[#252525] text-rose-500">
                <Target className="h-4.5 w-4.5" />
              </Link>
            )}

            {(currentModule === 'learning' || currentModule === 'examinations') && (
              <div className="flex flex-col items-center space-y-1.5 w-full">
                <Link href="/learning" title="Study Management" className="p-1.5 rounded-xl hover:bg-neutral-200/60 dark:hover:bg-[#252525] text-neutral-500">
                  <BookOpen className="h-4.5 w-4.5" />
                </Link>
                <Link href="/examinations" title="Examinations" className="p-1.5 rounded-xl hover:bg-neutral-200/60 dark:hover:bg-[#252525] text-neutral-500">
                  <GraduationCap className="h-4.5 w-4.5" />
                </Link>
              </div>
            )}

            {currentModule === 'analytics' && (
              <Link href="/analytics" title="Productivity Telemetry" className="p-1.5 rounded-xl hover:bg-neutral-200/60 dark:hover:bg-[#252525] text-neutral-500">
                <BarChart3 className="h-4.5 w-4.5" />
              </Link>
            )}

            {currentModule === 'settings' && (
              <div className="flex flex-col items-center space-y-1.5 w-full">
                <Link href="/settings" title="My Profile" className="p-1.5 rounded-xl hover:bg-neutral-200/60 dark:hover:bg-[#252525] text-neutral-500">
                  <User className="h-4.5 w-4.5" />
                </Link>
                <Link href="/categories" title="Categories" className="p-1.5 rounded-xl hover:bg-neutral-200/60 dark:hover:bg-[#252525] text-neutral-500">
                  <Folder className="h-4.5 w-4.5" />
                </Link>
              </div>
            )}
          </div>

          {/* Bottom Expand Button */}
          <div className="w-full flex flex-col items-center pt-2 border-t border-[#E4E4E7] dark:border-[#2A2A2E]">
            <div className="relative group">
              <button
                type="button"
                onClick={() => setSecondaryMode('expanded')}
                aria-label="Expand Secondary Panel"
                title="Expand Navigation Panel"
                className="p-1.5 rounded-xl text-neutral-400 hover:text-foreground hover:bg-neutral-200/60 dark:hover:bg-[#252525] transition cursor-pointer"
              >
                <ChevronRight className="h-4.5 w-4.5" />
              </button>
              <div className="absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-[#18181B] dark:bg-[#252525] text-white dark:text-[#F5F5F5] text-xs font-semibold whitespace-nowrap shadow-xl border border-[#E4E4E7] dark:border-[#303030] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50">
                Buka Panel Penuh
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ========================================================================= */
        /* ================== EXPANDED PANEL VIEW (IMAGE 2) ======================== */
        /* ========================================================================= */
        <>
      {/* Panel Top Header: Module Name + "+ Create" Action Button */}
      <div className="flex items-center justify-between px-3.5 pt-4 pb-3 border-b border-[#E4E4E7] dark:border-[#303030] gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-bold text-sm text-[#18181B] dark:text-[#F5F5F5] truncate tracking-tight">
            {moduleHeaderTitle}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {/* Quick Create Action Button matching reference */}
          <button
            type="button"
            onClick={handleCreateAction}
            title="Create New Item"
            className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white text-black hover:bg-neutral-100 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 active:scale-95 text-xs font-bold shadow-xs transition-all cursor-pointer shrink-0"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            <span className="text-[11px]">Create</span>
          </button>

          {/* Collapse Secondary Panel toggle */}
          <button
            type="button"
            onClick={toggleSecondarySidebar}
            title="Collapse Secondary Sidebar"
            className="p-1 rounded-lg text-neutral-400 hover:text-foreground hover:bg-neutral-200/60 dark:hover:bg-[#252525] transition cursor-pointer"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Quick Search inside Secondary Panel */}
      <div className="px-3 pt-3 pb-1">
        <div className="relative flex items-center">
          <Search className="absolute left-2.5 h-3.5 w-3.5 text-neutral-400 dark:text-[#A1A1AA]" />
          <input
            type="text"
            placeholder="Search in module..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="w-full h-8 pl-8 pr-2.5 rounded-xl bg-white dark:bg-[#171717] border border-[#E4E4E7] dark:border-[#303030] text-xs text-[#18181B] dark:text-[#F5F5F5] placeholder:text-neutral-400 dark:placeholder:text-[#737373] focus:outline-none focus:border-[#2563EB] transition shadow-2xs"
          />
        </div>
      </div>

      {/* Scrollable Navigation Body */}
      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-4 no-scrollbar">
        {/* ======================= CASE 1: PROJECTS & TASKS ======================= */}
        {(currentModule === 'projects' || currentModule === 'tasks' || currentModule === 'dashboard') && (
          <div className="space-y-4">
            {/* Upper General Tasks Group */}
            <div className="space-y-0.5">
              <Link
                href="/tasks"
                className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  pathname === '/tasks' && !searchParams?.get('project_id') && !searchParams?.get('status')
                    ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                    : 'text-[#737373] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F5F5F5] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <ListTodo className="h-4 w-4" />
                  <span>My Task</span>
                </div>
              </Link>

              <Link
                href="/reports?tab=queue"
                className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  pathname.startsWith('/reports') && searchParams?.get('tab') === 'queue'
                    ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                    : 'text-[#737373] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F5F5F5] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <FileCheck className="h-4 w-4" />
                  <span>Pengajuan Task</span>
                </div>
              </Link>
            </div>

            {/* Project List Section matching Image 2 */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-3 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-[#737373]">
                <span>Project</span>
                <Link
                  href="/projects"
                  title="View All Projects"
                  className="hover:text-foreground text-[10px] font-semibold lowercase"
                >
                  view all
                </Link>
              </div>

              <div className="space-y-1">
                {projects
                  .filter((p) => p.title.toLowerCase().includes(searchFilter.toLowerCase()))
                  .map((project) => {
                    const isExpanded = expandedProjectId === project.id;
                    const isProjectTasksActive =
                      pathname === '/tasks' && searchParams?.get('project_id') === String(project.id);
                    const activeView = searchParams?.get('view') || 'kanban';

                    const initial = (project.title || 'P').trim()[0].toUpperCase();

                    return (
                      <div key={project.id} className="space-y-0.5">
                        {/* Parent Project Tile */}
                        <div
                          onClick={() => setExpandedProjectId(isExpanded ? null : project.id)}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                            isExpanded || isProjectTasksActive
                              ? 'bg-neutral-200/80 dark:bg-[#252525] text-foreground'
                              : 'text-neutral-700 dark:text-[#A1A1AA] hover:bg-neutral-200/50 dark:hover:bg-[#202020]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              style={{ backgroundColor: project.color }}
                              className="h-6 w-6 rounded-lg text-white font-extrabold text-[11px] flex items-center justify-center shrink-0 shadow-2xs"
                            >
                              {initial}
                            </span>
                            <span className="truncate">{project.title}</span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0 text-neutral-400">
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" />
                            )}
                          </div>
                        </div>

                        {/* Nested Sub-navigation under Active Project (matching Image 2) */}
                        <AnimatePresence>
                          {isExpanded && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.15 }}
                              className="pl-6 space-y-0.5 overflow-hidden"
                            >
                              {/* Sprints Submenu */}
                              <Link
                                href={`/tasks?project_id=${project.id}&view=timelines`}
                                className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                                  isProjectTasksActive && activeView === 'timelines'
                                    ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold border border-[#2563EB]/40'
                                    : 'text-neutral-600 dark:text-[#A1A1AA] hover:bg-neutral-200/50 dark:hover:bg-[#252525]'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <Zap className="h-3.5 w-3.5 text-amber-500" />
                                  <span>Sprints</span>
                                </div>
                                <Plus className="h-3 w-3 opacity-60 hover:opacity-100" />
                              </Link>

                              {/* Kanban Submenu */}
                              <Link
                                href={`/tasks?project_id=${project.id}&view=kanban`}
                                className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                                  isProjectTasksActive && activeView === 'kanban'
                                    ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold border border-[#2563EB]/40'
                                    : 'text-neutral-600 dark:text-[#A1A1AA] hover:bg-neutral-200/50 dark:hover:bg-[#252525]'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <Kanban className="h-3.5 w-3.5 text-[#2563EB]" />
                                  <span>Kanban</span>
                                </div>
                                <Plus className="h-3 w-3 opacity-60 hover:opacity-100" />
                              </Link>

                              {/* Backlog Submenu */}
                              <Link
                                href={`/tasks?project_id=${project.id}&view=table`}
                                className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                                  isProjectTasksActive && activeView === 'table'
                                    ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold border border-[#2563EB]/40'
                                    : 'text-neutral-600 dark:text-[#A1A1AA] hover:bg-neutral-200/50 dark:hover:bg-[#252525]'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <Layers className="h-3.5 w-3.5 text-purple-500" />
                                  <span>Backlog</span>
                                </div>
                                <Plus className="h-3 w-3 opacity-60 hover:opacity-100" />
                              </Link>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Task Categories Section */}
            {categories.length > 0 && (
              <div className="space-y-1 pt-2 border-t border-[#E4E4E7] dark:border-[#303030]">
                <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-[#737373]">
                  Categories
                </div>
                <div className="space-y-0.5">
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      href={`/tasks?category=${cat.id}`}
                      className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                        pathname === '/tasks' && searchParams?.get('category') === String(cat.id)
                          ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                          : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/50 dark:hover:bg-[#252525]'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color || '#525252' }}
                        />
                        <span className="truncate">{cat.name}</span>
                      </div>
                      {cat.tasks_count !== undefined && cat.tasks_count > 0 && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-neutral-200 dark:bg-[#252525] text-neutral-500">
                          {cat.tasks_count}
                        </span>
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================= CASE 2: NOTES MODULE ======================= */}
        {currentModule === 'notes' && (
          <div className="space-y-1">
            <Link
              href="/notes"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                pathname === '/notes' && !searchParams?.get('filter')
                  ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
              }`}
            >
              <FileText className="h-4 w-4" />
              <span>All Notes</span>
            </Link>

            <Link
              href="/notes?filter=pinned"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                pathname === '/notes' && searchParams?.get('filter') === 'pinned'
                  ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
              }`}
            >
              <Sparkles className="h-4 w-4 text-amber-500" />
              <span>Pinned Notes</span>
            </Link>

            <Link
              href="/notes?filter=draft"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                pathname === '/notes' && searchParams?.get('filter') === 'draft'
                  ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
              }`}
            >
              <Clock className="h-4 w-4 text-neutral-400" />
              <span>Recent Drafts</span>
            </Link>
          </div>
        )}

        {/* ======================= CASE 3: REPORTS MODULE ======================= */}
        {currentModule === 'reports' && (
          <div className="space-y-1">
            <Link
              href="/reports"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                pathname === '/reports' && !searchParams?.get('tab')
                  ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
              }`}
            >
              <FileCheck className="h-4 w-4" />
              <span>All Work Reports</span>
            </Link>

            <Link
              href="/reports?tab=queue"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                pathname === '/reports' && searchParams?.get('tab') === 'queue'
                  ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
              }`}
            >
              <Clock className="h-4 w-4 text-neutral-400" />
              <span>Review Queue</span>
            </Link>

            <Link
              href="/reports?tab=my"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                pathname === '/reports' && searchParams?.get('tab') === 'my'
                  ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
              }`}
            >
              <User className="h-4 w-4" />
              <span>My Submissions</span>
            </Link>
          </div>
        )}

        {/* ======================= CASE 4: CALENDAR MODULE ======================= */}
        {currentModule === 'calendar' && (
          <div className="space-y-1">
            <Link
              href="/calendar"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                pathname === '/calendar' && !searchParams?.get('filter')
                  ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
              }`}
            >
              <Calendar className="h-4 w-4" />
              <span>Integrated Schedule</span>
            </Link>

            <Link
              href="/calendar?filter=tasks"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                pathname === '/calendar' && searchParams?.get('filter') === 'tasks'
                  ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
              }`}
            >
              <ListTodo className="h-4 w-4" />
              <span>Task Deadlines</span>
            </Link>

            <Link
              href="/calendar?filter=exams"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                pathname === '/calendar' && searchParams?.get('filter') === 'exams'
                  ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
              }`}
            >
              <GraduationCap className="h-4 w-4" />
              <span>Examinations</span>
            </Link>
          </div>
        )}

        {/* ======================= CASE 5: HABITS MODULE ======================= */}
        {currentModule === 'habits' && (
          <div className="space-y-1">
            <Link
              href="/habits"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                pathname === '/habits'
                  ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
              }`}
            >
              <Flame className="h-4 w-4 text-amber-500" />
              <span>Daily Habits & Streaks</span>
            </Link>
          </div>
        )}

        {/* ======================= CASE 6: GOALS & OKRS ======================= */}
        {currentModule === 'goals' && (
          <div className="space-y-1">
            <Link
              href="/goals"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                pathname === '/goals'
                  ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
              }`}
            >
              <Target className="h-4 w-4 text-rose-500" />
              <span>Objectives & KRs</span>
            </Link>
          </div>
        )}

        {/* ======================= CASE 7: LEARNING & EXAMS ======================= */}
        {(currentModule === 'learning' || currentModule === 'examinations') && (
          <div className="space-y-1">
            <Link
              href="/learning"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                pathname === '/learning'
                  ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              <span>Study Management</span>
            </Link>

            <Link
              href="/examinations"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                pathname === '/examinations'
                  ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
              }`}
            >
              <GraduationCap className="h-4 w-4" />
              <span>Examinations Assessment</span>
            </Link>
          </div>
        )}

        {/* ======================= CASE 8: ANALYTICS ======================= */}
        {currentModule === 'analytics' && (
          <div className="space-y-1">
            <Link
              href="/analytics"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                pathname === '/analytics'
                  ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
              }`}
            >
              <BarChart3 className="h-4 w-4" />
              <span>Productivity Telemetry</span>
            </Link>
          </div>
        )}

        {/* ======================= CASE 9: SETTINGS MODULE ======================= */}
        {currentModule === 'settings' && (
          <div className="space-y-1">
            <Link
              href="/settings"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                pathname === '/settings'
                  ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
              }`}
            >
              <User className="h-4 w-4" />
              <span>My Profile</span>
            </Link>

            <Link
              href="/categories"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                pathname === '/categories'
                  ? 'bg-[#dbeafe] dark:bg-[#172554] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
              }`}
            >
              <Folder className="h-4 w-4" />
              <span>Categories & Tags</span>
            </Link>
          </div>
        )}
      </div>
      </>
      )}
    </aside>
  );
}
