'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  Plus,
  Clock,
  CheckCircle2,
  PlayCircle,
  FileText,
  Trash2,
  ChevronRight,
  ChevronDown,
  Timer,
  Layers,
  BarChart3,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import api, { getCachedData, extractApiErrorMessage } from '@/lib/api';
import { formatAppDate, formatAppNumber } from '@/lib/locale';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { showToast } from '@/components/ui/Toast';
import { EmptyState } from '@/components/ui/EmptyState';
import { Tabs } from '@/components/ui/Tabs';
import { PomodoroTimer } from '@/components/learning/PomodoroTimer';
import { CoursesSkeleton } from '@/components/ui/Skeleton';

interface Lesson {
  id: number;
  title: string;
  content?: string;
  resource_url?: string;
  video_url?: string;
  attachment_url?: string;
  lesson_type?: 'text' | 'video' | 'quiz' | 'assignment';
  notes?: string;
  duration_minutes: number;
  is_completed: boolean;
  order: number;
}

interface Module {
  id: number;
  title: string;
  order: number;
  lessons?: Lesson[];
}

interface Course {
  id: number;
  title: string;
  code?: string;
  description?: string;
  color?: string;
  progress: number;
  modules?: Module[];
}

interface LearningSession {
  id: number;
  topic: string;
  duration_minutes: number;
  session_date: string;
  notes?: string;
  course?: { title: string };
}

interface AnalyticsData {
  total_study_minutes: number;
  total_study_hours: number;
  total_sessions: number;
  consistency_days_30: number;
  courses_overview: Array<{
    id: number;
    title: string;
    code?: string;
    progress: number;
    modules_count: number;
    total_lessons: number;
    completed_lessons: number;
  }>;
  recent_exam_results: Array<{
    id: string;
    title: string;
    subject: string;
    score_percentage: number;
    is_passed: boolean;
    submitted_at?: string;
  }>;
}

const LEARNING_TABS = [
  { id: 'courses', labelKey: 'learning.tabs.courses', iconType: 'courses' },
  { id: 'timer', labelKey: 'learning.tabs.timer', iconType: 'timer' },
  { id: 'sessions', labelKey: 'learning.tabs.sessions', iconType: 'sessions' },
  { id: 'analytics', labelKey: 'learning.tabs.analytics', iconType: 'analytics' },
] as const;

export default function LearningPage() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'courses' | 'timer' | 'sessions' | 'analytics'>('courses');
  const [courses, setCourses] = useState<Course[]>(() => getCachedData<Course[]>('/courses') || []);
  const [sessions, setSessions] = useState<LearningSession[]>(() => getCachedData<LearningSession[]>('/learning-sessions') || []);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(() => getCachedData<AnalyticsData>('/learning-analytics'));
  const [loading, setLoading] = useState<boolean>(() => !getCachedData('/courses'));

  // Expanded courses map
  const [expandedCourses, setExpandedCourses] = useState<Record<number, boolean>>({});

  // Modals
  const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);
  const [isSessionModalOpen, setIsSessionModalOpen] = useState(false);
  const [activeModuleCourseId, setActiveModuleCourseId] = useState<number | null>(null);
  const [activeLessonModuleId, setActiveLessonModuleId] = useState<number | null>(null);

  // Course Form
  const [courseTitle, setCourseTitle] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [courseDescription, setCourseDescription] = useState('');
  const [savingCourse, setSavingCourse] = useState(false);

  // Module Form
  const [moduleTitle, setModuleTitle] = useState('');
  const [savingModule, setSavingModule] = useState(false);

  // Lesson Form
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonContent, setLessonContent] = useState('');
  const [lessonResourceUrl, setLessonResourceUrl] = useState('');
  const [lessonVideoUrl, setLessonVideoUrl] = useState('');
  const [lessonAttachmentUrl, setLessonAttachmentUrl] = useState('');
  const [lessonType, setLessonType] = useState<'text' | 'video' | 'quiz' | 'assignment'>('text');
  const [lessonNotes, setLessonNotes] = useState('');
  const [lessonDuration, setLessonDuration] = useState('20');
  const [savingLesson, setSavingLesson] = useState(false);
  const [viewingLesson, setViewingLesson] = useState<Lesson | null>(null);

  // Session Form
  const [sessionTopic, setSessionTopic] = useState('');
  const [sessionDuration, setSessionDuration] = useState('30');
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().split('T')[0]);
  const [sessionNotes, setSessionNotes] = useState('');
  const [sessionCourseId, setSessionCourseId] = useState<number | undefined>();
  const [savingSession, setSavingSession] = useState(false);

  const fetchData = async (silent = false) => {
    try {
      if (!silent && courses.length === 0) {
        setLoading(true);
      }
      const [coursesRes, sessionsRes, analyticsRes] = await Promise.all([
        api.get('/courses'),
        api.get('/learning-sessions'),
        api.get('/learning-analytics'),
      ]);

      if (coursesRes.data?.success) {
        setCourses(coursesRes.data.data || []);
        if (coursesRes.data.data.length > 0 && Object.keys(expandedCourses).length === 0) {
          setExpandedCourses({ [coursesRes.data.data[0].id]: true });
        }
      }

      if (sessionsRes.data?.success) {
        setSessions(sessionsRes.data.data || []);
      }

      if (analyticsRes.data?.success) {
        setAnalytics(analyticsRes.data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const hasCache = !!getCachedData('/courses');
    fetchData(hasCache);
  }, []);

  const handleToggleLesson = async (lessonId: number) => {
    try {
      const res = await api.patch(`/lessons/${lessonId}/toggle`);
      if (res.data?.success) {
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseTitle.trim()) return;

    try {
      setSavingCourse(true);
      const res = await api.post('/courses', {
        title: courseTitle,
        code: courseCode,
        description: courseDescription,
      });

      if (res.data?.success) {
        setIsCourseModalOpen(false);
        setCourseTitle('');
        setCourseCode('');
        setCourseDescription('');
        fetchData();
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('learning.toast.createCourseFailed')), 'error');
      console.error(err);
    } finally {
      setSavingCourse(false);
    }
  };

  const handleDeleteCourse = async (courseId: number) => {
    if (!confirm(t('learning.confirmDeleteCourse'))) return;
    try {
      await api.delete(`/courses/${courseId}`);
      fetchData();
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('learning.toast.deleteCourseFailed')), 'error');
      console.error(err);
    }
  };

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moduleTitle.trim() || !activeModuleCourseId) return;

    try {
      setSavingModule(true);
      const res = await api.post(`/courses/${activeModuleCourseId}/modules`, {
        title: moduleTitle,
      });

      if (res.data?.success) {
        setActiveModuleCourseId(null);
        setModuleTitle('');
        fetchData();
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('learning.toast.createModuleFailed')), 'error');
      console.error(err);
    } finally {
      setSavingModule(false);
    }
  };

  const handleDeleteModule = async (moduleId: number) => {
    if (!confirm(t('learning.confirmDeleteModule'))) return;
    try {
      await api.delete(`/modules/${moduleId}`);
      fetchData();
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('learning.toast.deleteModuleFailed')), 'error');
      console.error(err);
    }
  };

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonTitle.trim() || !activeLessonModuleId) return;

    try {
      setSavingLesson(true);
      const res = await api.post(`/modules/${activeLessonModuleId}/lessons`, {
        title: lessonTitle,
        content: lessonContent || null,
        resource_url: lessonResourceUrl || null,
        video_url: lessonVideoUrl || null,
        attachment_url: lessonAttachmentUrl || null,
        lesson_type: lessonType,
        notes: lessonNotes || null,
        duration_minutes: parseInt(lessonDuration) || 15,
      });

      if (res.data?.success) {
        setActiveLessonModuleId(null);
        setLessonTitle('');
        setLessonContent('');
        setLessonResourceUrl('');
        setLessonVideoUrl('');
        setLessonAttachmentUrl('');
        setLessonType('text');
        setLessonNotes('');
        setLessonDuration('20');
        fetchData();
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('learning.toast.createLessonFailed')), 'error');
      console.error(err);
    } finally {
      setSavingLesson(false);
    }
  };

  const handleDeleteLesson = async (lessonId: number) => {
    if (!confirm(t('learning.confirmDeleteLesson'))) return;
    try {
      await api.delete(`/lessons/${lessonId}`);
      fetchData();
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('learning.toast.deleteLessonFailed')), 'error');
      console.error(err);
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionTopic.trim()) return;

    try {
      setSavingSession(true);
      const res = await api.post('/learning-sessions', {
        topic: sessionTopic,
        duration_minutes: parseInt(sessionDuration) || 30,
        session_date: sessionDate,
        notes: sessionNotes,
        course_id: sessionCourseId || null,
      });

      if (res.data?.success) {
        setIsSessionModalOpen(false);
        setSessionTopic('');
        setSessionDuration('30');
        setSessionNotes('');
        setSessionCourseId(undefined);
        fetchData();
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('learning.toast.createSessionFailed')), 'error');
      console.error(err);
    } finally {
      setSavingSession(false);
    }
  };

  const tabs = LEARNING_TABS.map((tab) => ({
    id: tab.id,
    label: t(tab.labelKey),
    icon:
      tab.iconType === 'courses' ? (
        <BookOpen className="h-4 w-4" />
      ) : tab.iconType === 'timer' ? (
        <Clock className="h-4 w-4" />
      ) : tab.iconType === 'sessions' ? (
        <Timer className="h-4 w-4" />
      ) : (
        <BarChart3 className="h-4 w-4" />
      ),
  }));

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-6 rounded-2xl border border-border shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">{t('learning.title')}</h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {t('learning.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setIsSessionModalOpen(true)}
            leftIcon={<Timer className="h-4 w-4" />}
          >
            {t('learning.logSession')}
          </Button>
          <Button
            size="sm"
            onClick={() => setIsCourseModalOpen(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            {t('learning.newSubject')}
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as any)}
      />

      {loading && courses.length === 0 ? (
        <CoursesSkeleton />
      ) : activeTab === 'courses' ? (
        /* COURSES TAB */
        courses.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title={t('learning.courses.emptyTitle')}
            description={t('learning.courses.emptyDescription')}
            actionLabel={t('learning.courses.emptyAction')}
            onAction={() => setIsCourseModalOpen(true)}
          />
        ) : (
          <div className="space-y-4">
            {courses.map((course) => {
              const isExpanded = !!expandedCourses[course.id];
              const modules = course.modules || [];
              const totalLessons = modules.reduce(
                (acc, m) => acc + (m.lessons?.length || 0),
                0
              );
              const completedLessons = modules.reduce(
                (acc, m) => acc + (m.lessons?.filter((l) => l.is_completed).length || 0),
                0
              );

              return (
                <div
                  key={course.id}
                  className="bg-card rounded-2xl border border-border p-5 shadow-sm space-y-4"
                >
                  {/* Course Header */}
                  <div
                    onClick={() =>
                      setExpandedCourses((prev) => ({
                        ...prev,
                        [course.id]: !prev[course.id],
                      }))
                    }
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800 text-foreground font-bold text-xs">
                        {course.code || t('learning.courses.defaultCode')}
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-foreground">{course.title}</h3>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                          {t('learning.courses.summary', {
                            modules: formatAppNumber(modules.length),
                            completed: formatAppNumber(completedLessons),
                            total: formatAppNumber(totalLessons),
                          })}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      {/* Progress bar */}
                      <div className="w-32 hidden sm:block">
                        <div className="flex justify-between text-[10px] font-bold text-neutral-500 dark:text-neutral-400 mb-1">
                          <span>{t('learning.courses.progress')}</span>
                          <span className="text-neutral-900 dark:text-white">{formatAppNumber(course.progress)}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-neutral-900 dark:bg-white rounded-full transition-all"
                            style={{ width: `${course.progress}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCourse(course.id);
                          }}
                          className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-rose-600 transition cursor-pointer"
                          title={t('learning.courses.deleteCourseTitle')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                        {isExpanded ? (
                          <ChevronDown className="h-5 w-5 text-neutral-400 dark:text-neutral-500" />
                        ) : (
                          <ChevronRight className="h-5 w-5 text-neutral-400 dark:text-neutral-500 rtl:rotate-180" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Accordion Content: Modules and Lessons */}
                  {isExpanded && (
                    <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
                      <div className="flex items-center justify-between pb-1">
                        <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                          {t('learning.courses.modulesHeading')}
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveModuleCourseId(course.id);
                          }}
                          leftIcon={<Plus className="h-3.5 w-3.5" />}
                        >
                          {t('learning.courses.addModule')}
                        </Button>
                      </div>

                      {modules.length > 0 ? (
                        modules.map((module) => (
                          <div
                            key={module.id}
                            className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/30/60 p-4 space-y-3"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                                <Layers className="h-3.5 w-3.5 text-neutral-900 dark:text-white" />
                                {module.title}
                              </span>
                              <div className="flex items-center gap-2">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setActiveLessonModuleId(module.id)}
                                  leftIcon={<Plus className="h-3 w-3" />}
                                >
                                  {t('learning.courses.addLesson')}
                                </Button>
                                <button
                                  onClick={() => handleDeleteModule(module.id)}
                                  className="text-neutral-400 dark:text-neutral-500 hover:text-rose-600 p-1"
                                  title={t('learning.courses.deleteModuleTitle')}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Lessons List */}
                            <div className="space-y-1.5 ps-2">
                              {module.lessons && module.lessons.length > 0 ? (
                                module.lessons.map((lesson) => (
                                  <div
                                    key={lesson.id}
                                    className="flex items-center justify-between p-2.5 rounded-lg bg-white dark:bg-[#202020] border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 hover:bg-neutral-50 dark:bg-neutral-800/30/80 dark:hover:bg-neutral-700 transition text-xs"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <input
                                        type="checkbox"
                                        checked={lesson.is_completed}
                                        onChange={() => handleToggleLesson(lesson.id)}
                                        className="h-4 w-4 rounded text-neutral-900 dark:text-white focus:ring-neutral-400 cursor-pointer"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => setViewingLesson(lesson)}
                                        className={`font-semibold text-start hover:underline cursor-pointer flex items-center gap-1.5 ${
                                          lesson.is_completed
                                            ? 'line-through text-neutral-400 dark:text-neutral-500'
                                            : 'text-foreground'
                                        }`}
                                      >
                                        {lesson.lesson_type === 'video' ? (
                                          <PlayCircle className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                                        ) : (
                                          <FileText className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500 shrink-0" />
                                        )}
                                        <span>{lesson.title}</span>
                                      </button>
                                      {lesson.resource_url && (
                                        <a
                                          href={lesson.resource_url}
                                          target="_blank"
                                          rel="noreferrer"
                                          onClick={(e) => e.stopPropagation()}
                                          className="text-neutral-900 dark:text-white hover:underline flex items-center gap-1 text-[11px]"
                                        >
                                          <ExternalLink className="h-3 w-3" />
                                          {t('learning.courses.resource')}
                                        </a>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-3">
                                      <span className="text-[11px] text-neutral-400 dark:text-neutral-500 flex items-center gap-1">
                                        <Clock className="h-3 w-3" />
                                        {t('learning.courses.durationShort', { minutes: lesson.duration_minutes })}
                                      </span>
                                      <button
                                        onClick={() => handleDeleteLesson(lesson.id)}
                                        className="text-neutral-300 dark:text-neutral-600 hover:text-rose-500 p-0.5"
                                        title={t('learning.courses.deleteLessonTitle')}
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    </div>
                                  </div>
                                ))
                              ) : (
                                <p className="text-[11px] text-neutral-400 dark:text-neutral-500 italic">{t('learning.courses.noLessons')}</p>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-neutral-400 dark:text-neutral-500 italic">{t('learning.courses.noModules')}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : activeTab === 'timer' ? (
        /* POMODORO TIMER TAB */
        <PomodoroTimer courses={courses} onSessionSaved={fetchData} />
      ) : activeTab === 'sessions' ? (
        /* STUDY SESSIONS HISTORY TAB */
        sessions.length === 0 ? (
          <EmptyState
            icon={Timer}
            title={t('learning.sessions.emptyTitle')}
            description={t('learning.sessions.emptyDescription')}
            actionLabel={t('learning.sessions.emptyAction')}
            onAction={() => setIsSessionModalOpen(true)}
          />
        ) : (
          <div className="bg-card rounded-2xl border border-border shadow-xs overflow-hidden">
            <div className="overflow-x-auto w-full">
              <table className="w-full text-start text-xs min-w-[500px]">
              <thead className="bg-neutral-50 dark:bg-neutral-800/30 dark:bg-[#202020] border-b border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">{t('learning.sessions.table.topic')}</th>
                  <th className="px-4 py-3.5">{t('learning.sessions.table.subject')}</th>
                  <th className="px-4 py-3.5">{t('learning.sessions.table.duration')}</th>
                  <th className="px-4 py-3.5">{t('learning.sessions.table.date')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800 dark:divide-neutral-800">
                {sessions.map((session) => (
                  <tr key={session.id} className="hover:bg-neutral-50 dark:bg-neutral-800/30/70 dark:hover:bg-neutral-800/60 transition">
                    <td className="px-6 py-4 font-bold text-foreground">{session.topic}</td>
                    <td className="px-4 py-4 text-neutral-600 dark:text-neutral-300">{session.course?.title || '-'}</td>
                    <td className="px-4 py-4 font-semibold text-foreground">
                      {t('learning.sessions.minutesValue', { minutes: formatAppNumber(session.duration_minutes) })}
                    </td>
                    <td className="px-4 py-4 text-neutral-500 dark:text-neutral-400">
                      {formatAppDate(session.session_date)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        )
      ) : (
        /* ANALYTICS & PERFORMANCE TAB (Part C Integration) */
        <div className="space-y-6">
          {/* Metrics Banner */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-card p-5 rounded-2xl border border-border shadow-sm flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800 text-foreground">
                <Clock className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">{t('learning.analytics.totalStudyTime')}</p>
                <h4 className="text-xl font-bold text-foreground mt-0.5">
                  {t('learning.analytics.hoursValue', { hours: formatAppNumber(analytics?.total_study_hours || 0) })}
                </h4>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{t('learning.analytics.minutesLogged', { minutes: formatAppNumber(analytics?.total_study_minutes || 0) })}</p>
              </div>
            </div>

            <div className="bg-card p-5 rounded-2xl border border-border shadow-sm flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800 text-foreground">
                <BookOpen className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">{t('learning.analytics.sessionsCompleted')}</p>
                <h4 className="text-xl font-bold text-foreground mt-0.5">
                  {t('learning.analytics.deepSessionsValue', { count: analytics?.total_sessions || 0 })}
                </h4>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{t('learning.analytics.trackedIndependently')}</p>
              </div>
            </div>

            <div className="bg-card p-5 rounded-2xl border border-border shadow-sm flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800 text-foreground">
                <Sparkles className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">{t('learning.analytics.consistency30')}</p>
                <h4 className="text-xl font-bold text-foreground mt-0.5">
                  {t('learning.analytics.activeDaysValue', { count: analytics?.consistency_days_30 || 0 })}
                </h4>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{t('learning.analytics.daysWithActivity')}</p>
              </div>
            </div>
          </div>

          {/* Subjects Progress Matrix */}
          <div className="bg-card p-6 rounded-2xl border border-border shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">{t('learning.analytics.subjectRollup')}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {analytics?.courses_overview.map((c) => (
                <div key={c.id} className="p-4 rounded-xl border border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-neutral-800/50 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-foreground">{c.title}</h4>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        {t('learning.analytics.courseSummary', {
                          modules: formatAppNumber(c.modules_count),
                          completed: formatAppNumber(c.completed_lessons),
                          total: formatAppNumber(c.total_lessons),
                        })}
                      </p>
                    </div>
                    <Badge variant={c.progress === 100 ? 'success' : 'default'} size="sm">
                      {formatAppNumber(c.progress)}%
                    </Badge>
                  </div>
                  <div className="h-2 w-full bg-neutral-200 dark:bg-neutral-700/70 dark:bg-neutral-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-neutral-900 dark:bg-white rounded-full transition-all"
                      style={{ width: `${c.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Associated Examination Performance */}
          <div className="bg-card p-6 rounded-2xl border border-border shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
                  {t('learning.analytics.associatedExamsTitle')}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  {t('learning.analytics.associatedExamsSubtitle')}
                </p>
              </div>
              <Link href="/examinations">
                <Button variant="ghost" size="sm">
                  {t('learning.analytics.viewAllExams')}
                </Button>
              </Link>
            </div>

            {analytics?.recent_exam_results && analytics.recent_exam_results.length > 0 ? (
              <div className="overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800">
                <div className="overflow-x-auto w-full">
                  <table className="w-full text-start text-xs min-w-[500px]">
                  <thead className="bg-neutral-50 dark:bg-neutral-800/30 text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3">{t('learning.analytics.table.examination')}</th>
                      <th className="px-4 py-3">{t('learning.analytics.table.subject')}</th>
                      <th className="px-4 py-3">{t('learning.analytics.table.score')}</th>
                      <th className="px-4 py-3">{t('learning.analytics.table.status')}</th>
                      <th className="px-4 py-3 text-end">{t('learning.analytics.table.action')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {analytics.recent_exam_results.map((exam) => (
                      <tr key={exam.id} className="hover:bg-neutral-50 dark:bg-neutral-800/30/60">
                        <td className="px-4 py-3.5 font-bold text-foreground">{exam.title}</td>
                        <td className="px-4 py-3.5 text-neutral-600 dark:text-neutral-400">{exam.subject}</td>
                        <td className="px-4 py-3.5 font-bold text-foreground">{formatAppNumber(exam.score_percentage)}%</td>
                        <td className="px-4 py-3.5">
                          <Badge variant={exam.is_passed ? 'success' : 'danger'} size="sm">
                            {exam.is_passed ? t('learning.analytics.passed') : t('learning.analytics.failed')}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 text-end">
                          <Link href={`/examinations/review/${exam.id}`}>
                            <Button size="sm" variant="outline">
                              {t('learning.analytics.review')}
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>
            ) : (
              <p className="text-xs text-neutral-400 dark:text-neutral-500 italic py-3">{t('learning.analytics.noExamResults')}</p>
            )}
          </div>
        </div>
      )}

      {/* CREATE COURSE MODAL */}
      <Modal
        isOpen={isCourseModalOpen}
        onClose={() => setIsCourseModalOpen(false)}
        title={t('learning.courseModal.title')}
        description={t('learning.courseModal.description')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsCourseModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button loading={savingCourse} onClick={handleCreateCourse}>
              {t('learning.courseModal.save')}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateCourse} className="space-y-4">
          <Input
            label={t('learning.courseModal.subjectTitleLabel')}
            placeholder={t('learning.courseModal.subjectTitlePlaceholder')}
            value={courseTitle}
            onChange={(e) => setCourseTitle(e.target.value)}
            required
          />

          <Input
            label={t('learning.courseModal.codeLabel')}
            placeholder={t('learning.courseModal.codePlaceholder')}
            value={courseCode}
            onChange={(e) => setCourseCode(e.target.value)}
          />

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              {t('learning.courseModal.descriptionLabel')}
            </label>
            <textarea
              rows={3}
              placeholder={t('learning.courseModal.descriptionPlaceholder')}
              value={courseDescription}
              onChange={(e) => setCourseDescription(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none"
            />
          </div>
        </form>
      </Modal>

      {/* CREATE MODULE MODAL */}
      <Modal
        isOpen={!!activeModuleCourseId}
        onClose={() => setActiveModuleCourseId(null)}
        title={t('learning.moduleModal.title')}
        description={t('learning.moduleModal.description')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setActiveModuleCourseId(null)}>
              {t('common.cancel')}
            </Button>
            <Button loading={savingModule} onClick={handleCreateModule}>
              {t('learning.moduleModal.submit')}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateModule} className="space-y-4">
          <Input
            label={t('learning.moduleModal.moduleTitleLabel')}
            placeholder={t('learning.moduleModal.moduleTitlePlaceholder')}
            value={moduleTitle}
            onChange={(e) => setModuleTitle(e.target.value)}
            required
          />
        </form>
      </Modal>

      {/* CREATE LESSON MODAL */}
      <Modal
        isOpen={!!activeLessonModuleId}
        onClose={() => setActiveLessonModuleId(null)}
        title={t('learning.lessonModal.title')}
        description={t('learning.lessonModal.description')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setActiveLessonModuleId(null)}>
              {t('common.cancel')}
            </Button>
            <Button loading={savingLesson} onClick={handleCreateLesson}>
              {t('learning.lessonModal.save')}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateLesson} className="space-y-4">
          <Input
            label={t('learning.lessonModal.lessonTitleLabel')}
            placeholder={t('learning.lessonModal.lessonTitlePlaceholder')}
            value={lessonTitle}
            onChange={(e) => setLessonTitle(e.target.value)}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('learning.lessonModal.typeLabel')}
              </label>
              <select
                value={lessonType}
                onChange={(e) => setLessonType(e.target.value as any)}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-surface p-2.5 text-xs font-medium text-foreground"
              >
                <option value="text">{t('learning.lessonModal.types.text')}</option>
                <option value="video">{t('learning.lessonModal.types.video')}</option>
                <option value="quiz">{t('learning.lessonModal.types.quiz')}</option>
                <option value="assignment">{t('learning.lessonModal.types.assignment')}</option>
              </select>
            </div>

            <Input
              label={t('learning.lessonModal.durationLabel')}
              type="number"
              min={1}
              value={lessonDuration}
              onChange={(e) => setLessonDuration(e.target.value)}
              required
            />
          </div>

          <Input
            label={t('learning.lessonModal.videoUrlLabel')}
            placeholder={t('learning.lessonModal.videoUrlPlaceholder')}
            value={lessonVideoUrl}
            onChange={(e) => setLessonVideoUrl(e.target.value)}
          />

          <Input
            label={t('learning.lessonModal.resourceUrlLabel')}
            placeholder={t('learning.lessonModal.resourceUrlPlaceholder')}
            value={lessonResourceUrl}
            onChange={(e) => setLessonResourceUrl(e.target.value)}
          />

          <Input
            label={t('learning.lessonModal.attachmentUrlLabel')}
            placeholder={t('learning.lessonModal.attachmentUrlPlaceholder')}
            value={lessonAttachmentUrl}
            onChange={(e) => setLessonAttachmentUrl(e.target.value)}
          />

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              {t('learning.lessonModal.contentLabel')}
            </label>
            <textarea
              rows={3}
              placeholder={t('learning.lessonModal.contentPlaceholder')}
              value={lessonContent}
              onChange={(e) => setLessonContent(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-xs focus:border-neutral-900 dark:border-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              {t('learning.lessonModal.notesLabel')}
            </label>
            <textarea
              rows={2}
              placeholder={t('learning.lessonModal.notesPlaceholder')}
              value={lessonNotes}
              onChange={(e) => setLessonNotes(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-xs focus:border-neutral-900 dark:border-white focus:outline-none"
            />
          </div>
        </form>
      </Modal>

      {/* VIEW LESSON CONTENT MODAL */}
      <Modal
        isOpen={!!viewingLesson}
        onClose={() => setViewingLesson(null)}
        title={viewingLesson?.title || t('learning.viewLessonModal.defaultTitle')}
        description={t('learning.viewLessonModal.description', {
          minutes: viewingLesson?.duration_minutes || 15,
          type: t(`learning.lessonModal.types.${viewingLesson?.lesson_type || 'text'}`),
        })}
        footer={
          <div className="flex items-center justify-between w-full">
            <Button
              variant={viewingLesson?.is_completed ? 'secondary' : 'primary'}
              size="sm"
              onClick={() => {
                if (viewingLesson) {
                  handleToggleLesson(viewingLesson.id);
                  setViewingLesson({ ...viewingLesson, is_completed: !viewingLesson.is_completed });
                }
              }}
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
            >
              {viewingLesson?.is_completed ? t('learning.viewLessonModal.markIncomplete') : t('learning.viewLessonModal.markCompleted')}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setViewingLesson(null)}>
              {t('common.close')}
            </Button>
          </div>
        }
      >
        {viewingLesson && (
          <div className="space-y-4 text-xs text-neutral-700 dark:text-neutral-300">
            {/* Video preview / link if available */}
            {viewingLesson.video_url && (
              <div className="p-3 bg-neutral-900 text-white rounded-xl text-white space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold flex items-center gap-1.5">
                    <PlayCircle className="h-4 w-4 text-rose-400" /> {t('learning.viewLessonModal.videoLectureResource')}
                  </span>
                  <a
                    href={viewingLesson.video_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-foreground hover:underline flex items-center gap-1 font-semibold"
                  >
                    {t('learning.viewLessonModal.openLink')} <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <p className="text-[11px] text-neutral-300 dark:text-neutral-600 break-all">{viewingLesson.video_url}</p>
              </div>
            )}

            {/* Structured Content */}
            {viewingLesson.content ? (
              <div className="space-y-1.5">
                <span className="font-bold text-foreground uppercase tracking-wider text-[11px] block">
                  {t('learning.viewLessonModal.materialHeading')}
                </span>
                <div className="p-3.5 bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800 rounded-xl leading-relaxed whitespace-pre-wrap">
                  {viewingLesson.content}
                </div>
              </div>
            ) : (
              <p className="italic text-neutral-400 dark:text-neutral-500">{t('learning.viewLessonModal.noTextContent')}</p>
            )}

            {/* Notes */}
            {viewingLesson.notes && (
              <div className="space-y-1">
                <span className="font-bold text-foreground uppercase tracking-wider text-[11px] block">
                  {t('learning.viewLessonModal.studyNotesHeading')}
                </span>
                <div className="p-3 bg-amber-50/60 border border-amber-200/60 rounded-xl text-amber-950">
                  {viewingLesson.notes}
                </div>
              </div>
            )}

            {/* Attachments / References */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
              {viewingLesson.resource_url && (
                <a
                  href={viewingLesson.resource_url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:bg-neutral-700 rounded-lg text-neutral-800 dark:text-neutral-200 font-semibold flex items-center gap-1.5"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-neutral-900 dark:text-white" />
                  {t('learning.viewLessonModal.referenceResource')}
                </a>
              )}
              {viewingLesson.attachment_url && (
                <a
                  href={viewingLesson.attachment_url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:bg-neutral-700 rounded-lg text-neutral-800 dark:text-neutral-200 font-semibold flex items-center gap-1.5"
                >
                  <FileText className="h-3.5 w-3.5 text-emerald-600" />
                  {t('learning.viewLessonModal.lessonAttachment')}
                </a>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* LOG STUDY SESSION MODAL */}
      <Modal
        isOpen={isSessionModalOpen}
        onClose={() => setIsSessionModalOpen(false)}
        title={t('learning.sessionModal.title')}
        description={t('learning.sessionModal.description')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsSessionModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button loading={savingSession} onClick={handleCreateSession}>
              {t('learning.sessionModal.submit')}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateSession} className="space-y-4">
          <Input
            label={t('learning.sessionModal.topicLabel')}
            placeholder={t('learning.sessionModal.topicPlaceholder')}
            value={sessionTopic}
            onChange={(e) => setSessionTopic(e.target.value)}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label={t('learning.sessionModal.durationLabel')}
              type="number"
              min={5}
              value={sessionDuration}
              onChange={(e) => setSessionDuration(e.target.value)}
              required
            />
            <Input
              label={t('learning.sessionModal.dateLabel')}
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              {t('learning.sessionModal.courseLabel')}
            </label>
            <select
              value={sessionCourseId || ''}
              onChange={(e) => setSessionCourseId(e.target.value ? parseInt(e.target.value) : undefined)}
              className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none"
            >
              <option value="">{t('learning.sessionModal.courseNone')}</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
        </form>
      </Modal>
    </div>
  );
}
