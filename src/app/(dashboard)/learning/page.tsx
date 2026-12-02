'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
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

export default function LearningPage() {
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
      showToast(extractApiErrorMessage(err, 'Failed to create subject / course.'), 'error');
      console.error(err);
    } finally {
      setSavingCourse(false);
    }
  };

  const handleDeleteCourse = async (courseId: number) => {
    if (!confirm('Are you sure you want to delete this course and all its modules/lessons?')) return;
    try {
      await api.delete(`/courses/${courseId}`);
      fetchData();
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Failed to delete course.'), 'error');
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
      showToast(extractApiErrorMessage(err, 'Failed to create module.'), 'error');
      console.error(err);
    } finally {
      setSavingModule(false);
    }
  };

  const handleDeleteModule = async (moduleId: number) => {
    if (!confirm('Are you sure you want to delete this module and its lessons?')) return;
    try {
      await api.delete(`/modules/${moduleId}`);
      fetchData();
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Failed to delete module.'), 'error');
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
      showToast(extractApiErrorMessage(err, 'Failed to create lesson / material.'), 'error');
      console.error(err);
    } finally {
      setSavingLesson(false);
    }
  };

  const handleDeleteLesson = async (lessonId: number) => {
    if (!confirm('Delete this lesson?')) return;
    try {
      await api.delete(`/lessons/${lessonId}`);
      fetchData();
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Failed to delete lesson.'), 'error');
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
      showToast(extractApiErrorMessage(err, 'Failed to log study session.'), 'error');
      console.error(err);
    } finally {
      setSavingSession(false);
    }
  };

  const tabs = [
    { id: 'courses', label: 'Subjects & Curriculum', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'timer', label: 'Pomodoro Focus Timer', icon: <Clock className="h-4 w-4" /> },
    { id: 'sessions', label: 'Study Sessions History', icon: <Timer className="h-4 w-4" /> },
    { id: 'analytics', label: 'Learning & Exam Analytics', icon: <BarChart3 className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-6 rounded-2xl border border-border shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">Learning Management</h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            Structure your course curriculum, track lesson completion, and log deep study sessions.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setIsSessionModalOpen(true)}
            leftIcon={<Timer className="h-4 w-4" />}
          >
            Log Session
          </Button>
          <Button
            size="sm"
            onClick={() => setIsCourseModalOpen(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            New Subject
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
            title="No subjects or courses created"
            description="Create your first learning subject to organize modules, materials, and lessons."
            actionLabel="Create Subject"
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
                        {course.code || 'CS'}
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-foreground">{course.title}</h3>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                          {modules.length} Modules • {completedLessons}/{totalLessons} Lessons Completed
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      {/* Progress bar */}
                      <div className="w-32 hidden sm:block">
                        <div className="flex justify-between text-[10px] font-bold text-neutral-500 dark:text-neutral-400 mb-1">
                          <span>Progress</span>
                          <span className="text-neutral-900 dark:text-white">{course.progress}%</span>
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
                          title="Delete Course"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                        {isExpanded ? (
                          <ChevronDown className="h-5 w-5 text-neutral-400 dark:text-neutral-500" />
                        ) : (
                          <ChevronRight className="h-5 w-5 text-neutral-400 dark:text-neutral-500" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Accordion Content: Modules and Lessons */}
                  {isExpanded && (
                    <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
                      <div className="flex items-center justify-between pb-1">
                        <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                          Course Modules & Lessons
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
                          Add Module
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
                                  Add Lesson
                                </Button>
                                <button
                                  onClick={() => handleDeleteModule(module.id)}
                                  className="text-neutral-400 dark:text-neutral-500 hover:text-rose-600 p-1"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Lessons List */}
                            <div className="space-y-1.5 pl-2">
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
                                        className={`font-semibold text-left hover:underline cursor-pointer flex items-center gap-1.5 ${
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
                                          Resource
                                        </a>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-3">
                                      <span className="text-[11px] text-neutral-400 dark:text-neutral-500 flex items-center gap-1">
                                        <Clock className="h-3 w-3" />
                                        {lesson.duration_minutes}m
                                      </span>
                                      <button
                                        onClick={() => handleDeleteLesson(lesson.id)}
                                        className="text-neutral-300 dark:text-neutral-600 hover:text-rose-500 p-0.5"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    </div>
                                  </div>
                                ))
                              ) : (
                                <p className="text-[11px] text-neutral-400 dark:text-neutral-500 italic">No lessons in this module.</p>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-neutral-400 dark:text-neutral-500 italic">No modules added to this course yet.</p>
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
            title="No study sessions logged"
            description="Log your daily learning activities to track study duration over time."
            actionLabel="Log First Session"
            onAction={() => setIsSessionModalOpen(true)}
          />
        ) : (
          <div className="bg-card rounded-2xl border border-border shadow-xs overflow-hidden">
            <div className="overflow-x-auto w-full">
              <table className="w-full text-left text-xs min-w-[500px]">
              <thead className="bg-neutral-50 dark:bg-neutral-800/30 dark:bg-[#202020] border-b border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Study Topic</th>
                  <th className="px-4 py-3.5">Subject</th>
                  <th className="px-4 py-3.5">Duration</th>
                  <th className="px-4 py-3.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800 dark:divide-neutral-800">
                {sessions.map((session) => (
                  <tr key={session.id} className="hover:bg-neutral-50 dark:bg-neutral-800/30/70 dark:hover:bg-neutral-800/60 transition">
                    <td className="px-6 py-4 font-bold text-foreground">{session.topic}</td>
                    <td className="px-4 py-4 text-neutral-600 dark:text-neutral-300">{session.course?.title || '-'}</td>
                    <td className="px-4 py-4 font-semibold text-foreground">
                      {session.duration_minutes} Minutes
                    </td>
                    <td className="px-4 py-4 text-neutral-500 dark:text-neutral-400">
                      {new Date(session.session_date).toLocaleDateString()}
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
                <p className="text-xs font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">Total Study Time</p>
                <h4 className="text-xl font-bold text-foreground mt-0.5">
                  {analytics?.total_study_hours || 0} Hours
                </h4>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{analytics?.total_study_minutes || 0} minutes logged</p>
              </div>
            </div>

            <div className="bg-card p-5 rounded-2xl border border-border shadow-sm flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800 text-foreground">
                <BookOpen className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">Sessions Completed</p>
                <h4 className="text-xl font-bold text-foreground mt-0.5">
                  {analytics?.total_sessions || 0} Deep Sessions
                </h4>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Tracked independently</p>
              </div>
            </div>

            <div className="bg-card p-5 rounded-2xl border border-border shadow-sm flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800 text-foreground">
                <Sparkles className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">30-Day Consistency</p>
                <h4 className="text-xl font-bold text-foreground mt-0.5">
                  {analytics?.consistency_days_30 || 0} Active Days
                </h4>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Days with study activity</p>
              </div>
            </div>
          </div>

          {/* Subjects Progress Matrix */}
          <div className="bg-card p-6 rounded-2xl border border-border shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Subject Progress Rollup</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {analytics?.courses_overview.map((c) => (
                <div key={c.id} className="p-4 rounded-xl border border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-neutral-800/50 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-foreground">{c.title}</h4>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        {c.modules_count} Modules • {c.completed_lessons}/{c.total_lessons} Lessons
                      </p>
                    </div>
                    <Badge variant={c.progress === 100 ? 'success' : 'default'} size="sm">
                      {c.progress}%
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
                  Associated Examination Results
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Exam performance for subjects linked to your learning roadmap.
                </p>
              </div>
              <Link href="/examinations">
                <Button variant="ghost" size="sm">
                  View All Exams
                </Button>
              </Link>
            </div>

            {analytics?.recent_exam_results && analytics.recent_exam_results.length > 0 ? (
              <div className="overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800">
                <div className="overflow-x-auto w-full">
                  <table className="w-full text-left text-xs min-w-[500px]">
                  <thead className="bg-neutral-50 dark:bg-neutral-800/30 text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3">Examination</th>
                      <th className="px-4 py-3">Subject</th>
                      <th className="px-4 py-3">Score</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {analytics.recent_exam_results.map((exam) => (
                      <tr key={exam.id} className="hover:bg-neutral-50 dark:bg-neutral-800/30/60">
                        <td className="px-4 py-3.5 font-bold text-foreground">{exam.title}</td>
                        <td className="px-4 py-3.5 text-neutral-600 dark:text-neutral-400">{exam.subject}</td>
                        <td className="px-4 py-3.5 font-bold text-foreground">{exam.score_percentage}%</td>
                        <td className="px-4 py-3.5">
                          <Badge variant={exam.is_passed ? 'success' : 'danger'} size="sm">
                            {exam.is_passed ? 'Passed' : 'Failed'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <Link href={`/examinations/review/${exam.id}`}>
                            <Button size="sm" variant="outline">
                              Review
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
              <p className="text-xs text-neutral-400 dark:text-neutral-500 italic py-3">No examination results recorded yet.</p>
            )}
          </div>
        </div>
      )}

      {/* CREATE COURSE MODAL */}
      <Modal
        isOpen={isCourseModalOpen}
        onClose={() => setIsCourseModalOpen(false)}
        title="Create New Subject"
        description="Add an academic subject or training course to your learning hub."
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsCourseModalOpen(false)}>
              Cancel
            </Button>
            <Button loading={savingCourse} onClick={handleCreateCourse}>
              Save Subject
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateCourse} className="space-y-4">
          <Input
            label="Subject Title"
            placeholder="e.g. Distributed Systems Architecture"
            value={courseTitle}
            onChange={(e) => setCourseTitle(e.target.value)}
            required
          />

          <Input
            label="Course Code / Subject Code"
            placeholder="e.g. CS-501"
            value={courseCode}
            onChange={(e) => setCourseCode(e.target.value)}
          />

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              placeholder="Syllabus overview or learning objectives..."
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
        title="Add Course Module"
        description="Add a structured learning unit or chapter to this subject."
        footer={
          <>
            <Button variant="secondary" onClick={() => setActiveModuleCourseId(null)}>
              Cancel
            </Button>
            <Button loading={savingModule} onClick={handleCreateModule}>
              Add Module
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateModule} className="space-y-4">
          <Input
            label="Module Title"
            placeholder="e.g. Concurrency & Mutexes"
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
        title="Add Learning Lesson / Material"
        description="Create a lesson with estimated study time and resource reference."
        footer={
          <>
            <Button variant="secondary" onClick={() => setActiveLessonModuleId(null)}>
              Cancel
            </Button>
            <Button loading={savingLesson} onClick={handleCreateLesson}>
              Save Lesson
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateLesson} className="space-y-4">
          <Input
            label="Lesson Title"
            placeholder="e.g. Peterson Algorithm Analysis"
            value={lessonTitle}
            onChange={(e) => setLessonTitle(e.target.value)}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                Lesson Type
              </label>
              <select
                value={lessonType}
                onChange={(e) => setLessonType(e.target.value as any)}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-surface p-2.5 text-xs font-medium text-foreground"
              >
                <option value="text">Structured Reading / Text</option>
                <option value="video">Video Lecture</option>
                <option value="quiz">Interactive Quiz</option>
                <option value="assignment">Assignment</option>
              </select>
            </div>

            <Input
              label="Estimated Duration (Min)"
              type="number"
              min={1}
              value={lessonDuration}
              onChange={(e) => setLessonDuration(e.target.value)}
              required
            />
          </div>

          <Input
            label="Video URL (Optional)"
            placeholder="https://youtube.com/watch?v=... or direct mp4"
            value={lessonVideoUrl}
            onChange={(e) => setLessonVideoUrl(e.target.value)}
          />

          <Input
            label="Resource Link URL (Optional)"
            placeholder="https://mit.edu/notes/mutex.pdf"
            value={lessonResourceUrl}
            onChange={(e) => setLessonResourceUrl(e.target.value)}
          />

          <Input
            label="Attachment URL (Optional)"
            placeholder="https://storage.example.com/slides.pdf"
            value={lessonAttachmentUrl}
            onChange={(e) => setLessonAttachmentUrl(e.target.value)}
          />

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              Structured Lesson Content
            </label>
            <textarea
              rows={3}
              placeholder="Lecture notes, reading instructions, or theoretical summary..."
              value={lessonContent}
              onChange={(e) => setLessonContent(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-xs focus:border-neutral-900 dark:border-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              Personal Study Notes
            </label>
            <textarea
              rows={2}
              placeholder="Key takeaways, formulas, or reminders..."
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
        title={viewingLesson?.title || 'Lesson Overview'}
        description={`Estimated Duration: ${viewingLesson?.duration_minutes || 15} minutes • Type: ${viewingLesson?.lesson_type || 'text'}`}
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
              {viewingLesson?.is_completed ? 'Mark as Incomplete' : 'Mark as Completed'}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setViewingLesson(null)}>
              Close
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
                    <PlayCircle className="h-4 w-4 text-rose-400" /> Video Lecture Resource
                  </span>
                  <a
                    href={viewingLesson.video_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-foreground hover:underline flex items-center gap-1 font-semibold"
                  >
                    Open Link <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <p className="text-[11px] text-neutral-300 dark:text-neutral-600 break-all">{viewingLesson.video_url}</p>
              </div>
            )}

            {/* Structured Content */}
            {viewingLesson.content ? (
              <div className="space-y-1.5">
                <span className="font-bold text-foreground uppercase tracking-wider text-[11px] block">
                  Lesson Material & Summary:
                </span>
                <div className="p-3.5 bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800 rounded-xl leading-relaxed whitespace-pre-wrap">
                  {viewingLesson.content}
                </div>
              </div>
            ) : (
              <p className="italic text-neutral-400 dark:text-neutral-500">No written text content provided for this lesson.</p>
            )}

            {/* Notes */}
            {viewingLesson.notes && (
              <div className="space-y-1">
                <span className="font-bold text-foreground uppercase tracking-wider text-[11px] block">
                  Study Notes:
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
                  Reference Resource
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
                  Lesson Attachment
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
        title="Log Study Session"
        description="Record your study time and topic."
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsSessionModalOpen(false)}>
              Cancel
            </Button>
            <Button loading={savingSession} onClick={handleCreateSession}>
              Log Session
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateSession} className="space-y-4">
          <Input
            label="Topic Studied"
            placeholder="e.g. Raft Consensus Leader Election"
            value={sessionTopic}
            onChange={(e) => setSessionTopic(e.target.value)}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Duration (Minutes)"
              type="number"
              min={5}
              value={sessionDuration}
              onChange={(e) => setSessionDuration(e.target.value)}
              required
            />
            <Input
              label="Session Date"
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              Related Subject (Optional)
            </label>
            <select
              value={sessionCourseId || ''}
              onChange={(e) => setSessionCourseId(e.target.value ? parseInt(e.target.value) : undefined)}
              className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none"
            >
              <option value="">None / General</option>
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
