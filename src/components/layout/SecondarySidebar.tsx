'use client';

import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  Plus,
  Search,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  Zap,
  Kanban,
  Layers,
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
  Sparkles,
  X,
  Home,
} from 'lucide-react';
import api from '@/lib/api';
import { useSidebar } from './sidebar-context';
import { SidebarTooltip } from './SidebarTooltip';
import { CreateSprintModal } from './CreateSprintModal';
import { CreateCategoryModal } from './CreateCategoryModal';
import { QuickCreateMenu } from './QuickCreateMenu';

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
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [expandedProjectIds, setExpandedProjectIds] = useState<number[]>([]);
  const isInitialLoadedRef = useRef(false);

  // Modal triggers
  const [isQuickCreateOpen, setIsQuickCreateOpen] = useState(false);
  const [isSprintModalOpen, setIsSprintModalOpen] = useState(false);
  const [sprintTargetProject, setSprintTargetProject] = useState<{ id: number; title: string } | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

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

  // Fetch contextual projects and categories without resetting UI accordion state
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
      }

      if (catRes.status === 'fulfilled' && catRes.value.data?.success) {
        setCategories(catRes.value.data.data || []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Synchronize initial active and expanded project from URL or first project only once
  useEffect(() => {
    if (projects.length > 0 && !isInitialLoadedRef.current) {
      const urlProjId = searchParams?.get('project_id');
      const initialId = urlProjId ? Number(urlProjId) : projects[0].id;
      setSelectedProjectId(initialId);
      setExpandedProjectIds([initialId]);
      isInitialLoadedRef.current = true;
    }
  }, [projects, searchParams]);

  // When URL project_id changes externally, sync selected and ensure expanded
  useEffect(() => {
    const urlProjId = searchParams?.get('project_id');
    if (urlProjId) {
      const numId = Number(urlProjId);
      setSelectedProjectId(numId);
      setExpandedProjectIds((prev) => (prev.includes(numId) ? prev : [...prev, numId]));
    }
  }, [searchParams]);

  // Toggle minimize / expand for specific project sub-items
  const handleToggleMinimize = (e: React.MouseEvent, projectId: number) => {
    e.preventDefault();
    e.stopPropagation();
    setExpandedProjectIds((prev) =>
      prev.includes(projectId)
        ? prev.filter((id) => id !== projectId)
        : [...prev, projectId]
    );
  };

  // Select project row: navigates to project Kanban and ensures it is expanded
  const handleSelectProject = (project: ProjectItem) => {
    setSelectedProjectId(project.id);
    setExpandedProjectIds((prev) =>
      prev.includes(project.id) ? prev : [...prev, project.id]
    );
    router.push(`/tasks?project_id=${project.id}&view=kanban`);
  };

  // Handler for Home link within current module
  const moduleHomeRoute = useMemo(() => {
    switch (currentModule) {
      case 'dashboard':
        return '/dashboard';
      case 'projects':
        return '/projects';
      case 'tasks':
        return selectedProjectId ? `/tasks?project_id=${selectedProjectId}&view=kanban` : '/tasks';
      case 'notes':
        return '/notes';
      case 'reports':
        return '/reports';
      case 'calendar':
        return '/calendar';
      case 'habits':
        return '/habits';
      case 'goals':
        return '/goals';
      case 'learning':
        return '/learning';
      case 'examinations':
        return '/examinations';
      case 'analytics':
        return '/analytics';
      case 'settings':
        return '/settings';
      default:
        return '/dashboard';
    }
  }, [currentModule, selectedProjectId]);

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

  // Handler for in-module live search execution
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const trimmed = searchFilter.trim();
      if (currentModule === 'projects') {
        router.push(trimmed ? `/projects?q=${encodeURIComponent(trimmed)}` : '/projects');
      } else if (currentModule === 'notes') {
        router.push(trimmed ? `/notes?q=${encodeURIComponent(trimmed)}` : '/notes');
      } else {
        const projParam = selectedProjectId ? `&project_id=${selectedProjectId}` : '';
        router.push(trimmed ? `/tasks?q=${encodeURIComponent(trimmed)}${projParam}` : `/tasks${projParam ? `?${projParam.slice(1)}` : ''}`);
      }
    }
  };

  // Open sprint creation modal for specified project
  const handleOpenSprintModal = (project: ProjectItem) => {
    setSprintTargetProject(project);
    setIsSprintModalOpen(true);
  };

  const activeProj = useMemo(() => {
    return projects.find((p) => p.id === selectedProjectId) || (projects.length > 0 ? projects[0] : null);
  }, [projects, selectedProjectId]);

  return (
    <>
      <aside
        aria-label="Secondary Contextual Navigation"
        className={`fixed inset-y-0 left-[76px] z-30 flex flex-col bg-[#EEEEEF] dark:bg-[#1B1B1B] border-r border-[#E4E4E7] dark:border-[#303030] select-none transition-all duration-200 ${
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
              {/* White [+] Create Button with SidebarTooltip */}
              <SidebarTooltip label="Buat Baru (+)">
                <button
                  type="button"
                  onClick={() => setIsQuickCreateOpen((prev) => !prev)}
                  aria-label="Create New Item"
                  className="flex items-center justify-center h-10 w-10 rounded-2xl bg-white text-black hover:bg-neutral-100 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 active:scale-95 shadow-xs transition-all cursor-pointer"
                >
                  <Plus className="h-5 w-5 stroke-[2.5]" />
                </button>
              </SidebarTooltip>

              {/* Search Icon button */}
              <SidebarTooltip label="Buka Pencarian Modul">
                <button
                  type="button"
                  onClick={() => setSecondaryMode('expanded')}
                  aria-label="Search in module"
                  className="flex items-center justify-center h-8.5 w-8.5 rounded-xl bg-neutral-200/80 dark:bg-[#252525] text-neutral-600 dark:text-[#A1A1AA] hover:text-black dark:hover:text-white hover:bg-neutral-300 dark:hover:bg-[#303030] transition-all cursor-pointer"
                >
                  <Search className="h-4 w-4" />
                </button>
              </SidebarTooltip>

              {/* Divider */}
              <div className="w-7 h-[1px] bg-[#E4E4E7] dark:bg-[#303030] my-0.5" />

              {/* General Tasks Group */}
              <div className="flex flex-col items-center space-y-1.5 w-full">
                {/* My Task */}
                <SidebarTooltip label="Tugas Saya (My Task)">
                  <Link
                    href="/tasks?filter=my"
                    aria-label="My Task"
                    className={`flex items-center justify-center h-8.5 w-8.5 rounded-xl transition ${
                      pathname === '/tasks' && searchParams?.get('filter') === 'my'
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold shadow-2xs'
                        : 'text-[#737373] dark:text-[#A1A1AA] hover:text-foreground hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
                    }`}
                  >
                    <ListTodo className="h-4.5 w-4.5" />
                  </Link>
                </SidebarTooltip>

                {/* Pengajuan Task */}
                <SidebarTooltip label="Pengajuan Task & Laporan">
                  <Link
                    href="/reports?tab=queue"
                    aria-label="Pengajuan Task"
                    className={`flex items-center justify-center h-8.5 w-8.5 rounded-xl transition ${
                      pathname.startsWith('/reports') && searchParams?.get('tab') === 'queue'
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold shadow-2xs'
                        : 'text-[#737373] dark:text-[#A1A1AA] hover:text-foreground hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
                    }`}
                  >
                    <FileCheck className="h-4.5 w-4.5" />
                  </Link>
                </SidebarTooltip>
              </div>

              {/* Divider */}
              <div className="w-7 h-[1px] bg-[#E4E4E7] dark:bg-[#303030] my-0.5" />

              {/* Active Project Capsule Container */}
              {activeProj && (
                <div className="flex flex-col items-center space-y-2 w-full">
                  <div className="w-11.5 py-2 px-1 rounded-2xl bg-neutral-200/90 dark:bg-[#252525] border border-neutral-300 dark:border-[#383838] flex flex-col items-center space-y-2.5 shadow-2xs">
                    {/* [H] Badge */}
                    <SidebarTooltip label={`Proyek: ${activeProj.title}`}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProjectId(activeProj.id);
                          setExpandedProjectIds((prev) => (prev.includes(activeProj.id) ? prev : [...prev, activeProj.id]));
                          router.push(`/tasks?project_id=${activeProj.id}&view=kanban`);
                        }}
                        style={{ backgroundColor: activeProj.color }}
                        className="h-7.5 w-7.5 rounded-xl text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs cursor-pointer hover:scale-105 transition"
                      >
                        {(activeProj.title || 'P').trim()[0].toUpperCase()}
                      </button>
                    </SidebarTooltip>

                    {/* Sprints (Orange Zap) */}
                    <SidebarTooltip label="Sprints & Timeline Proyek">
                      <Link
                        href={`/tasks?project_id=${activeProj.id}&view=timelines`}
                        aria-label="Sprints"
                        className={`p-1.5 rounded-lg transition ${
                          pathname === '/tasks' &&
                          searchParams?.get('project_id') === String(activeProj.id) &&
                          searchParams?.get('view') === 'timelines'
                            ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-amber-500 font-bold'
                            : 'text-amber-500 hover:bg-neutral-300/60 dark:hover:bg-[#303030]'
                        }`}
                      >
                        <Zap className="h-4 w-4 text-amber-500" />
                      </Link>
                    </SidebarTooltip>

                    {/* Kanban (Blue Columns) */}
                    <SidebarTooltip label="Kanban Board Proyek">
                      <Link
                        href={`/tasks?project_id=${activeProj.id}&view=kanban`}
                        aria-label="Kanban"
                        className={`p-1.5 rounded-xl transition ${
                          pathname === '/tasks' &&
                          searchParams?.get('project_id') === String(activeProj.id) &&
                          (searchParams?.get('view') === 'kanban' || !searchParams?.get('view'))
                            ? 'border border-[#2563EB] bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] shadow-xs'
                            : 'text-[#2563EB] hover:bg-neutral-300/60 dark:hover:bg-[#303030]'
                        }`}
                      >
                        <Kanban className="h-4 w-4 text-[#2563EB] dark:text-[#60a5fa]" />
                      </Link>
                    </SidebarTooltip>

                    {/* Backlog (Purple Layers) */}
                    <SidebarTooltip label="Backlog & Daftar Tugas">
                      <Link
                        href={`/tasks?project_id=${activeProj.id}&view=table`}
                        aria-label="Backlog"
                        className={`p-1.5 rounded-lg transition ${
                          pathname === '/tasks' &&
                          searchParams?.get('project_id') === String(activeProj.id) &&
                          searchParams?.get('view') === 'table'
                            ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-purple-500 font-bold'
                            : 'text-purple-500 hover:bg-neutral-300/60 dark:hover:bg-[#303030]'
                        }`}
                      >
                        <Layers className="h-4 w-4 text-purple-500" />
                      </Link>
                    </SidebarTooltip>
                  </div>

                  {/* Inactive Project Badges: [G], [P], [S] */}
                  <div className="flex flex-col items-center space-y-1.5 pt-1">
                    {projects
                      .filter((p) => p.id !== activeProj.id)
                      .slice(0, 5)
                      .map((p) => (
                        <SidebarTooltip key={p.id} label={`Pindah ke ${p.title}`}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProjectId(p.id);
                              setExpandedProjectIds((prev) => (prev.includes(p.id) ? prev : [...prev, p.id]));
                              router.push(`/tasks?project_id=${p.id}&view=kanban`);
                            }}
                            style={{ backgroundColor: p.color }}
                            className="h-7 w-7 rounded-xl text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs hover:scale-110 active:scale-95 transition-all cursor-pointer"
                          >
                            {(p.title || 'P').trim()[0].toUpperCase()}
                          </button>
                        </SidebarTooltip>
                      ))}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Expand Button */}
            <div className="w-full flex flex-col items-center pt-2 border-t border-[#E4E4E7] dark:border-[#303030]">
              <SidebarTooltip label="Buka Panel Penuh">
                <button
                  type="button"
                  onClick={() => setSecondaryMode('expanded')}
                  aria-label="Expand Secondary Panel"
                  className="p-1.5 rounded-xl text-neutral-400 hover:text-foreground hover:bg-neutral-200/60 dark:hover:bg-[#252525] transition cursor-pointer"
                >
                  <ChevronRight className="h-4.5 w-4.5" />
                </button>
              </SidebarTooltip>
            </div>
          </div>
        ) : (
          /* ========================================================================= */
          /* ================== EXPANDED PANEL VIEW (IMAGE 2) ======================== */
          /* ========================================================================= */
          <>
            {/* Panel Top Header: Home / Module Overview + "+ Create" Action Button */}
            <div className="flex items-center justify-between px-3.5 pt-4 pb-3 border-b border-[#E4E4E7] dark:border-[#303030] gap-2">
              <Link
                href={moduleHomeRoute}
                className="flex items-center gap-1.5 min-w-0 group hover:opacity-80 transition cursor-pointer"
                title={`Kembali ke ${moduleHeaderTitle}`}
              >
                <Home className="h-4 w-4 text-[#737373] dark:text-[#A1A1AA] group-hover:text-foreground shrink-0" />
                <span className="font-bold text-sm text-[#18181B] dark:text-[#F5F5F5] truncate tracking-tight">
                  {moduleHeaderTitle}
                </span>
              </Link>

              <div className="flex items-center gap-1 relative">
                {/* Quick Create Action Button */}
                <button
                  type="button"
                  onClick={() => setIsQuickCreateOpen((prev) => !prev)}
                  title="Buat Item Baru"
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

            {/* Quick Create Contextual Menu Popup */}
            <QuickCreateMenu
              isOpen={isQuickCreateOpen}
              onClose={() => setIsQuickCreateOpen(false)}
              activeModule={currentModule}
              activeProjectId={selectedProjectId}
              onOpenCreateSprint={() => {
                if (activeProj) handleOpenSprintModal(activeProj);
              }}
              onOpenCreateCategory={() => setIsCategoryModalOpen(true)}
            />

            {/* Quick Search inside Secondary Panel */}
            <div className="px-3 pt-3 pb-1">
              <div className="relative flex items-center">
                <Search className="absolute left-2.5 h-3.5 w-3.5 text-neutral-400 dark:text-[#A1A1AA]" />
                <input
                  type="text"
                  placeholder="Cari dalam modul... (Enter)"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  className="w-full h-8 pl-8 pr-7 rounded-xl bg-white dark:bg-[#171717] border border-[#E4E4E7] dark:border-[#303030] text-xs text-[#18181B] dark:text-[#F5F5F5] placeholder:text-neutral-400 dark:placeholder:text-[#737373] focus:outline-none focus:border-[#2563EB] transition shadow-2xs"
                />
                {searchFilter && (
                  <button
                    type="button"
                    onClick={() => setSearchFilter('')}
                    className="absolute right-2 text-neutral-400 hover:text-foreground p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Scrollable Navigation Body */}
            <div className="flex-1 overflow-y-auto px-2 py-3 space-y-4 no-scrollbar">
              {/* ======================= CASE 1: PROJECTS & TASKS ======================= */}
              {(currentModule === 'projects' || currentModule === 'tasks' || currentModule === 'dashboard') && (
                <div className="space-y-4">
                  {/* Upper General Tasks Group */}
                  <div className="space-y-0.5">
                    {/* My Task */}
                    <Link
                      href="/tasks?filter=my"
                      className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                        pathname === '/tasks' && searchParams?.get('filter') === 'my'
                          ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                          : 'text-[#737373] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F5F5F5] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <ListTodo className="h-4 w-4" />
                        <span>My Task</span>
                      </div>
                    </Link>

                    {/* Pengajuan Task */}
                    <Link
                      href="/reports?tab=queue"
                      className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                        pathname.startsWith('/reports') && searchParams?.get('tab') === 'queue'
                          ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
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
                        className="hover:text-foreground text-[10px] font-semibold lowercase transition"
                      >
                        view all
                      </Link>
                    </div>

                    <div className="space-y-1">
                      {projects
                        .filter((p) => p.title.toLowerCase().includes(searchFilter.toLowerCase()))
                        .map((project) => {
                          const isExpanded = expandedProjectIds.includes(project.id);
                          const isProjectTasksActive =
                            pathname === '/tasks' && searchParams?.get('project_id') === String(project.id);
                          const activeView = searchParams?.get('view') || 'kanban';
                          const initial = (project.title || 'P').trim()[0].toUpperCase();

                          return (
                            <div key={project.id} className="space-y-0.5">
                              {/* Parent Project Tile */}
                              <div
                                onClick={() => handleSelectProject(project)}
                                className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer select-none group ${
                                  isProjectTasksActive || selectedProjectId === project.id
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

                                {/* Dedicated Minimize / Expand Toggle Button */}
                                <button
                                  type="button"
                                  onClick={(e) => handleToggleMinimize(e, project.id)}
                                  aria-label={isExpanded ? `Minimize menu ${project.title}` : `Expand menu ${project.title}`}
                                  title={isExpanded ? "Tutup / Minimize sub-menu" : "Buka sub-menu"}
                                  className="p-1 -mr-1 rounded-lg text-neutral-400 hover:text-foreground hover:bg-neutral-300/60 dark:hover:bg-[#333333] transition-colors cursor-pointer flex items-center justify-center shrink-0"
                                >
                                  <ChevronDown
                                    className={`h-4 w-4 transition-transform duration-200 ${
                                      isExpanded ? 'rotate-0' : '-rotate-90'
                                    }`}
                                  />
                                </button>
                              </div>

                              {/* Nested Sub-navigation under Active Project */}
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
                                    <div className="flex items-center justify-between group rounded-xl">
                                      <Link
                                        href={`/tasks?project_id=${project.id}&view=timelines`}
                                        className={`flex-1 flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                                          isProjectTasksActive && activeView === 'timelines'
                                            ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold border border-[#2563EB]/40'
                                            : 'text-neutral-600 dark:text-[#A1A1AA] hover:bg-neutral-200/50 dark:hover:bg-[#252525]'
                                        }`}
                                      >
                                        <Zap className="h-3.5 w-3.5 text-amber-500" />
                                        <span>Sprints</span>
                                      </Link>
                                      {/* Functional (+) button opening CreateSprintModal */}
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleOpenSprintModal(project);
                                        }}
                                        title={`Buat Sprint Baru untuk ${project.title}`}
                                        className="p-1 rounded-lg text-neutral-400 hover:text-amber-500 hover:bg-amber-500/10 transition cursor-pointer shrink-0"
                                      >
                                        <Plus className="h-3 w-3" />
                                      </button>
                                    </div>

                                    {/* Kanban Submenu */}
                                    <div className="flex items-center justify-between group rounded-xl">
                                      <Link
                                        href={`/tasks?project_id=${project.id}&view=kanban`}
                                        className={`flex-1 flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                                          isProjectTasksActive && activeView === 'kanban'
                                            ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold border border-[#2563EB]/40'
                                            : 'text-neutral-600 dark:text-[#A1A1AA] hover:bg-neutral-200/50 dark:hover:bg-[#252525]'
                                        }`}
                                      >
                                        <Kanban className="h-3.5 w-3.5 text-[#2563EB]" />
                                        <span>Kanban</span>
                                      </Link>
                                      {/* Functional (+) button opening Task Creation for Kanban */}
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          router.push(`/tasks?action=create&project_id=${project.id}&status=todo`);
                                        }}
                                        title={`Tambah Tugas ke Kanban Board ${project.title}`}
                                        className="p-1 rounded-lg text-neutral-400 hover:text-blue-500 hover:bg-blue-500/10 transition cursor-pointer shrink-0"
                                      >
                                        <Plus className="h-3 w-3" />
                                      </button>
                                    </div>

                                    {/* Backlog Submenu */}
                                    <div className="flex items-center justify-between group rounded-xl">
                                      <Link
                                        href={`/tasks?project_id=${project.id}&view=table`}
                                        className={`flex-1 flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                                          isProjectTasksActive && activeView === 'table'
                                            ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold border border-[#2563EB]/40'
                                            : 'text-neutral-600 dark:text-[#A1A1AA] hover:bg-neutral-200/50 dark:hover:bg-[#252525]'
                                        }`}
                                      >
                                        <Layers className="h-3.5 w-3.5 text-purple-500" />
                                        <span>Backlog</span>
                                      </Link>
                                      {/* Functional (+) button opening Task Creation for Backlog */}
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          router.push(`/tasks?action=create&project_id=${project.id}`);
                                        }}
                                        title={`Tambah Tugas ke Backlog ${project.title}`}
                                        className="p-1 rounded-lg text-neutral-400 hover:text-purple-500 hover:bg-purple-500/10 transition cursor-pointer shrink-0"
                                      >
                                        <Plus className="h-3 w-3" />
                                      </button>
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          );
                        })}

                      {projects.length === 0 && (
                        <div className="p-3 text-center text-xs text-muted-foreground">
                          Belum ada proyek aktif.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Task Categories Section */}
                  <div className="space-y-1 pt-2 border-t border-[#E4E4E7] dark:border-[#303030]">
                    <div className="flex items-center justify-between px-3 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-[#737373]">
                      <span>Categories</span>
                      {/* Functional (+) button to create new category */}
                      <button
                        type="button"
                        onClick={() => setIsCategoryModalOpen(true)}
                        title="Buat Kategori Baru"
                        className="p-0.5 rounded-md hover:text-foreground text-[10px] font-semibold transition cursor-pointer flex items-center gap-0.5"
                      >
                        <Plus className="h-3 w-3" />
                        <span>add</span>
                      </button>
                    </div>

                    <div className="space-y-0.5">
                      {categories.map((cat) => (
                        <Link
                          key={cat.id}
                          href={`/tasks?category=${cat.id}`}
                          className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                            pathname === '/tasks' && searchParams?.get('category') === String(cat.id)
                              ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                              : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/50 dark:hover:bg-[#252525]'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: cat.color || '#06B6D4' }}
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

                      {categories.length === 0 && (
                        <div className="px-3 py-2 text-xs text-muted-foreground">
                          Belum ada kategori.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ======================= CASE 2: NOTES MODULE ======================= */}
              {currentModule === 'notes' && (
                <div className="space-y-1">
                  <Link
                    href="/notes"
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                      pathname === '/notes' && !searchParams?.get('filter')
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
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
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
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
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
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
                      pathname === '/reports' && (!searchParams?.get('tab') || searchParams?.get('tab') === 'all')
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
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
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
                        : 'text-[#737373] dark:text-[#A1A1AA] hover:bg-neutral-200/60 dark:hover:bg-[#252525]'
                    }`}
                  >
                    <Clock className="h-4 w-4 text-neutral-400" />
                    <span>Review Queue (Pengajuan)</span>
                  </Link>

                  <Link
                    href="/reports?tab=my"
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                      pathname === '/reports' && searchParams?.get('tab') === 'my'
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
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
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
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
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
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
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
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
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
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
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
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
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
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
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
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
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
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
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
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
                        ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold'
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

      {/* Global Modals for Sprint and Category Creation */}
      {sprintTargetProject && (
        <CreateSprintModal
          isOpen={isSprintModalOpen}
          onClose={() => setIsSprintModalOpen(false)}
          projectId={sprintTargetProject.id}
          projectTitle={sprintTargetProject.title}
          onSprintCreated={() => fetchData()}
        />
      )}

      <CreateCategoryModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        onCategoryCreated={() => fetchData()}
      />
    </>
  );
}

export default SecondarySidebar;
