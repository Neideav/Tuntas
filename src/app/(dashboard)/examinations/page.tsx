'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  GraduationCap,
  Plus,
  Calendar,
  Clock,
  MapPin,
  Trash2,
  Play,
  Layers,
  History,
  ChevronRight,
  ShieldCheck,
  FileCheck,
  Edit2,
} from 'lucide-react';
import api, { extractApiErrorMessage, getCachedData } from '@/lib/api';
import { formatAppDate, formatAppDateTime, formatAppNumber } from '@/lib/locale';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { showToast } from '@/components/ui/Toast';
import { EmptyState } from '@/components/ui/EmptyState';
import { Tabs } from '@/components/ui/Tabs';
import { ExaminationsSkeleton } from '@/components/ui/Skeleton';

const EXAM_TABS = [
  { id: 'schedules', labelKey: 'examinations.tabs.schedules' },
  { id: 'blueprints', labelKey: 'examinations.tabs.blueprints' },
  { id: 'banks', labelKey: 'examinations.tabs.banks' },
  { id: 'grading', labelKey: 'examinations.tabs.grading' },
  { id: 'history', labelKey: 'examinations.tabs.history' },
] as const;

const QUESTION_TYPE_OPTIONS = [
  { value: 'multiple_choice_single', labelKey: 'examinations.questionTypes.multiple_choice_single' },
  { value: 'multiple_choice_multiple', labelKey: 'examinations.questionTypes.multiple_choice_multiple' },
  { value: 'true_false', labelKey: 'examinations.questionTypes.true_false' },
  { value: 'short_answer', labelKey: 'examinations.questionTypes.short_answer' },
  { value: 'essay', labelKey: 'examinations.questionTypes.essay' },
  { value: 'code_analysis', labelKey: 'examinations.questionTypes.code_analysis' },
] as const;

export default function ExaminationsPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'schedules' | 'blueprints' | 'banks' | 'grading' | 'history'>('schedules');
  const [loading, setLoading] = useState<boolean>(() => !getCachedData('/examinations'));

  // Data states with instant cached restoration
  const [examinations, setExaminations] = useState<any[]>(() => getCachedData<any[]>('/examinations') || []);
  const [blueprints, setBlueprints] = useState<any[]>(() => getCachedData<any[]>('/exam-blueprints') || []);
  const [banks, setBanks] = useState<any[]>(() => getCachedData<any[]>('/question-banks') || []);
  const [attempts, setAttempts] = useState<any[]>(() => getCachedData<any[]>('/exam-attempts') || []);
  const [courses, setCourses] = useState<any[]>(() => getCachedData<any[]>('/courses') || []);
  const [gradingQueue, setGradingQueue] = useState<any[]>(() => getCachedData<any[]>('/exam-grading') || []);

  // Modals
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [isBlueprintModalOpen, setIsBlueprintModalOpen] = useState(false);
  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [isEditBankModalOpen, setIsEditBankModalOpen] = useState<any | null>(null);
  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState<any | null>(null);
  const [activeGradingAttempt, setActiveGradingAttempt] = useState<any | null>(null);

  // Schedule Form
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [examinationDate, setExaminationDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [locationPlatform, setLocationPlatform] = useState('');
  const [savingSchedule, setSavingSchedule] = useState(false);

  // Blueprint Form
  const [bpTitle, setBpTitle] = useState('');
  const [bpSubject, setBpSubject] = useState('');
  const [bpCourseId, setBpCourseId] = useState<number | undefined>();
  const [bpDuration, setBpDuration] = useState('60');
  const [bpPassingScore, setBpPassingScore] = useState('70');
  const [savingBp, setSavingBp] = useState(false);

  // Bank Form
  const [bankTitle, setBankTitle] = useState('');
  const [bankSubject, setBankSubject] = useState('');
  const [bankDescription, setBankDescription] = useState('');
  const [savingBank, setSavingBank] = useState(false);

  // Question Form (All 6 question types)
  const [qType, setQType] = useState('multiple_choice_single');
  const [qPrompt, setQPrompt] = useState('');
  const [qCodeSnippet, setQCodeSnippet] = useState('');
  const [qExplanation, setQExplanation] = useState('');
  const [qPoints, setQPoints] = useState('5');
  const [qDifficulty, setQDifficulty] = useState('medium');
  const [qOptions, setQOptions] = useState([
    { option_text: '', is_correct: true },
    { option_text: '', is_correct: false },
    { option_text: '', is_correct: false },
  ]);
  const [savingQuestion, setSavingQuestion] = useState(false);

  // Grading Form State
  const [gradesInput, setGradesInput] = useState<Record<number, { awarded_points: number; feedback: string }>>({});
  const [submittingGrade, setSubmittingGrade] = useState(false);

  const fetchData = async (silent = false) => {
    try {
      if (!silent && examinations.length === 0) {
        setLoading(true);
      }
      const [examRes, bpRes, bankRes, attemptsRes, coursesRes, gradingRes] = await Promise.all([
        api.get('/examinations'),
        api.get('/exam-blueprints'),
        api.get('/question-banks'),
        api.get('/exam-attempts'),
        api.get('/courses'),
        api.get('/exam-grading'),
      ]);

      if (examRes.data?.success) setExaminations(examRes.data.data || []);
      if (bpRes.data?.success) setBlueprints(bpRes.data.data || []);
      if (bankRes.data?.success) setBanks(bankRes.data.data || []);
      if (attemptsRes.data?.success) setAttempts(attemptsRes.data.data || []);
      if (coursesRes.data?.success) setCourses(coursesRes.data.data || []);
      if (gradingRes.data?.success) setGradingQueue(gradingRes.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const hasCache = !!getCachedData('/examinations');
    fetchData(hasCache);
  }, []);

  const handleStartExam = async (blueprintId: number) => {
    try {
      const res = await api.post(`/exam-blueprints/${blueprintId}/start`);
      if (res.data?.success && res.data.data?.id) {
        router.push(`/examinations/take/${res.data.data.id}`);
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('examinations.toast.startFailed')), 'error');
    }
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !examinationDate) return;

    try {
      setSavingSchedule(true);
      const res = await api.post('/examinations', {
        title,
        subject,
        examination_date: examinationDate,
        start_time: startTime,
        duration_minutes: parseInt(durationMinutes, 10) || 60,
        location_platform: locationPlatform,
        status: 'upcoming',
      });

      if (res.data?.success) {
        setIsScheduleModalOpen(false);
        setTitle('');
        setSubject('');
        setLocationPlatform('');
        fetchData();
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleCreateBlueprint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bpTitle.trim() || !bpSubject.trim()) return;

    try {
      setSavingBp(true);
      const res = await api.post('/exam-blueprints', {
        title: bpTitle,
        subject: bpSubject,
        course_id: bpCourseId || null,
        duration_minutes: parseInt(bpDuration, 10) || 60,
        passing_score: parseFloat(bpPassingScore) || 70,
        shuffle_questions: true,
        shuffle_options: true,
        max_attempts: 3,
      });

      if (res.data?.success) {
        setIsBlueprintModalOpen(false);
        setBpTitle('');
        setBpSubject('');
        fetchData();
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setSavingBp(false);
    }
  };

  const handleCreateBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankTitle.trim() || !bankSubject.trim()) return;

    try {
      setSavingBank(true);
      const res = await api.post('/question-banks', {
        title: bankTitle,
        subject: bankSubject,
        description: bankDescription,
      });

      if (res.data?.success) {
        setIsBankModalOpen(false);
        setBankTitle('');
        setBankSubject('');
        setBankDescription('');
        fetchData();
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setSavingBank(false);
    }
  };

  const handleUpdateBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditBankModalOpen) return;

    try {
      setSavingBank(true);
      const res = await api.put(`/question-banks/${isEditBankModalOpen.id}`, {
        title: bankTitle,
        subject: bankSubject,
        description: bankDescription,
      });

      if (res.data?.success) {
        setIsEditBankModalOpen(null);
        setBankTitle('');
        setBankSubject('');
        setBankDescription('');
        fetchData();
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setSavingBank(false);
    }
  };

  const handleDeleteBank = async (bankId: number) => {
    if (!confirm(t('examinations.confirmDeleteBank'))) return;
    try {
      await api.delete(`/question-banks/${bankId}`);
      fetchData();
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err), 'error');
    }
  };

  const handleDeleteSchedule = async (scheduleId: number) => {
    if (!confirm(t('examinations.confirmDeleteSchedule'))) return;
    try {
      await api.delete(`/examinations/${scheduleId}`);
      fetchData();
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('examinations.toast.deleteScheduleFailed')), 'error');
    }
  };

  const handleDeleteBlueprint = async (blueprintId: number) => {
    if (!confirm(t('examinations.confirmDeleteBlueprint'))) return;
    try {
      await api.delete(`/exam-blueprints/${blueprintId}`);
      fetchData();
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('examinations.toast.deleteBlueprintFailed')), 'error');
    }
  };

  const handleDeleteQuestion = async (questionId: number) => {
    if (!confirm(t('examinations.confirmDeleteQuestion'))) return;
    try {
      await api.delete(`/questions/${questionId}`);
      fetchData();
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('examinations.toast.deleteQuestionFailed')), 'error');
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isQuestionModalOpen || !qPrompt.trim()) return;

    try {
      setSavingQuestion(true);
      const payload: any = {
        type: qType,
        prompt: qPrompt,
        explanation: qExplanation,
        points: parseFloat(qPoints) || 5,
        difficulty: qDifficulty,
      };

      if (qType === 'code_analysis' && qCodeSnippet.trim()) {
        payload.code_snippet = qCodeSnippet.trim();
      }

      if (['multiple_choice_single', 'multiple_choice_multiple', 'true_false', 'short_answer'].includes(qType)) {
        payload.options = qOptions.filter((o) => o.option_text.trim().length > 0);
      }

      const res = await api.post(`/question-banks/${isQuestionModalOpen.id}/questions`, payload);

      if (res.data?.success) {
        setIsQuestionModalOpen(null);
        setQPrompt('');
        setQCodeSnippet('');
        setQExplanation('');
        fetchData();
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleOpenGrading = async (attemptId: string) => {
    try {
      const res = await api.get(`/exam-grading/${attemptId}`);
      if (res.data?.success) {
        setActiveGradingAttempt(res.data.data);
        const initialGrades: Record<number, { awarded_points: number; feedback: string }> = {};
        (res.data.data.questions || []).forEach((q: any) => {
          initialGrades[q.question_id] = {
            awarded_points: q.awarded_points || 0,
            feedback: q.evaluator_feedback || '',
          };
        });
        setGradesInput(initialGrades);
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('examinations.toast.loadGradingFailed')), 'error');
    }
  };

  const handleSubmitEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGradingAttempt) return;

    try {
      setSubmittingGrade(true);
      const gradesArray = Object.entries(gradesInput).map(([qId, val]) => ({
        question_id: Number(qId),
        awarded_points: val.awarded_points,
        feedback: val.feedback,
      }));

      const res = await api.post(`/exam-grading/${activeGradingAttempt.attempt.id}`, {
        grades: gradesArray,
      });

      if (res.data?.success) {
        setActiveGradingAttempt(null);
        fetchData();
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('examinations.toast.submitEvaluationFailed')), 'error');
    } finally {
      setSubmittingGrade(false);
    }
  };

  const tabs = EXAM_TABS.map((tab) => ({
    id: tab.id,
    label:
      tab.id === 'grading' && gradingQueue.length > 0
        ? t('examinations.tabs.gradingWithCount', { count: gradingQueue.length })
        : t(tab.labelKey),
    icon:
      tab.id === 'schedules' ? (
        <Calendar className="h-4 w-4" />
      ) : tab.id === 'blueprints' ? (
        <Play className="h-4 w-4" />
      ) : tab.id === 'banks' ? (
        <Layers className="h-4 w-4" />
      ) : tab.id === 'grading' ? (
        <FileCheck className="h-4 w-4" />
      ) : (
        <History className="h-4 w-4" />
      ),
  }));

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-6 rounded-3xl border border-border shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">{t('examinations.title')}</h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {t('examinations.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {activeTab === 'schedules' && (
            <Button
              size="sm"
              onClick={() => setIsScheduleModalOpen(true)}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              {t('examinations.actions.scheduleExam')}
            </Button>
          )}
          {activeTab === 'blueprints' && (
            <Button
              size="sm"
              onClick={() => setIsBlueprintModalOpen(true)}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              {t('examinations.actions.newBlueprint')}
            </Button>
          )}
          {activeTab === 'banks' && (
            <Button
              size="sm"
              onClick={() => {
                setBankTitle('');
                setBankSubject('');
                setBankDescription('');
                setIsBankModalOpen(true);
              }}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              {t('examinations.actions.newBank')}
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as any)}
      />

      {loading && examinations.length === 0 ? (
        <ExaminationsSkeleton />
      ) : activeTab === 'schedules' ? (
        /* SCHEDULES TAB */
        examinations.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title={t('examinations.schedules.emptyTitle')}
            description={t('examinations.schedules.emptyDescription')}
            actionLabel={t('examinations.schedules.emptyAction')}
            onAction={() => setIsScheduleModalOpen(true)}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {examinations.map((exam) => (
              <div
                key={exam.id}
                className="bg-card rounded-2xl border border-border p-5 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    {exam.subject}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Badge variant={exam.status === 'completed' ? 'success' : 'default'}>
                      {t(`examinations.schedules.statuses.${exam.status || 'upcoming'}`)}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => handleDeleteSchedule(exam.id)}
                      className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-rose-600 transition cursor-pointer"
                      title={t('examinations.schedules.deleteTitle')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <h3 className="text-base font-bold text-foreground leading-tight">{exam.title}</h3>
                <div className="space-y-1.5 text-xs text-neutral-500 dark:text-neutral-400 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
                    <span>{formatAppDate(exam.examination_date)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
                    <span>{exam.start_time} {t('examinations.schedules.durationMins', { minutes: formatAppNumber(exam.duration_minutes) })}</span>
                  </div>
                  {exam.location_platform && (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
                      <span>{exam.location_platform}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : activeTab === 'blueprints' ? (
        /* BLUEPRINTS TAB */
        blueprints.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title={t('examinations.blueprints.emptyTitle')}
            description={t('examinations.blueprints.emptyDescription')}
            actionLabel={t('examinations.blueprints.emptyAction')}
            onAction={() => setIsBlueprintModalOpen(true)}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {blueprints.map((bp) => (
              <div
                key={bp.id}
                className="bg-card rounded-2xl border border-border p-5 shadow-xs hover:shadow-md transition space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-foreground">
                      {bp.subject}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
                      <ShieldCheck className="h-3 w-3" /> {t('examinations.blueprints.antiLeak')}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-foreground leading-tight">{bp.title}</h3>

                  <div className="grid grid-cols-2 gap-2 text-xs text-neutral-600 dark:text-neutral-300 bg-neutral-50 dark:bg-neutral-800/30 dark:bg-[#202020] p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-neutral-400 dark:text-neutral-500">{t('examinations.blueprints.duration')}</p>
                      <p className="font-bold text-foreground">{t('examinations.blueprints.durationMins', { minutes: formatAppNumber(bp.duration_minutes) })}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-neutral-400 dark:text-neutral-500">{t('examinations.blueprints.passingScore')}</p>
                      <p className="font-bold text-foreground">{formatAppNumber(bp.passing_score)}%</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-neutral-400 dark:text-neutral-500">{t('examinations.blueprints.questions')}</p>
                      <p className="font-bold text-foreground">{t('examinations.blueprints.questionsItems', { count: bp.questions_count || 1 })}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-neutral-400 dark:text-neutral-500">{t('examinations.blueprints.attempts')}</p>
                      <p className="font-bold text-foreground">{t('examinations.blueprints.attemptsTaken', { count: bp.attempts_count || 0 })}</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    onClick={() => handleStartExam(bp.id)}
                    leftIcon={<Play className="h-4 w-4" />}
                    className="flex-1 font-bold"
                  >
                    {t('examinations.blueprints.startExam')}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleDeleteBlueprint(bp.id)}
                    title={t('examinations.blueprints.deleteTitle')}
                    className="px-3"
                  >
                    <Trash2 className="h-4 w-4 text-neutral-400 dark:text-neutral-500 hover:text-rose-600" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : activeTab === 'banks' ? (
        /* QUESTION BANKS TAB */
        banks.length === 0 ? (
          <EmptyState
            icon={Layers}
            title={t('examinations.banks.emptyTitle')}
            description={t('examinations.banks.emptyDescription')}
            actionLabel={t('examinations.banks.emptyAction')}
            onAction={() => {
              setBankTitle('');
              setBankSubject('');
              setBankDescription('');
              setIsBankModalOpen(true);
            }}
          />
        ) : (
          <div className="space-y-4">
            {banks.map((bank) => (
              <div
                key={bank.id}
                className="bg-card rounded-2xl border border-border p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                      {bank.subject}
                    </span>
                    <h3 className="text-base font-bold text-foreground">{bank.title}</h3>
                    {bank.description && (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{bank.description}</p>
                    )}
                    <p className="text-[11px] font-semibold text-foreground mt-1">
                      {t('examinations.banks.questionsInRepo', { count: bank.questions_count || bank.questions?.length || 0 })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setIsEditBankModalOpen(bank);
                        setBankTitle(bank.title);
                        setBankSubject(bank.subject);
                        setBankDescription(bank.description || '');
                      }}
                      leftIcon={<Edit2 className="h-3.5 w-3.5" />}
                    >
                      {t('examinations.banks.editBank')}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setIsQuestionModalOpen(bank)}
                      leftIcon={<Plus className="h-3.5 w-3.5" />}
                    >
                      {t('examinations.banks.addQuestion')}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => handleDeleteBank(bank.id)}
                      title={t('examinations.banks.deleteBankTitle')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {bank.questions && bank.questions.length > 0 && (
                  <div className="space-y-2 pt-1 border-t border-neutral-200 dark:border-neutral-800 max-h-60 overflow-y-auto">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                      {t('examinations.banks.questionsList', { count: bank.questions.length })}
                    </p>
                    {bank.questions.map((q: any, idx: number) => (
                      <div
                        key={q.id}
                        className="group flex items-start justify-between gap-3 p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800/60 text-xs"
                      >
                        <div className="space-y-1 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-neutral-500 dark:text-neutral-400">#{idx + 1}</span>
                            <Badge variant="outline" className="text-[10px] uppercase">
                              {t(`examinations.questionTypes.${q.type}`)}
                            </Badge>
                            <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                              {t('examinations.banks.pointsShort', { points: formatAppNumber(q.points || 1) })}
                            </span>
                          </div>
                          <p className="text-neutral-800 dark:text-neutral-200 font-medium line-clamp-2">{q.prompt}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="opacity-0 group-hover:opacity-100 p-1 text-neutral-400 dark:text-neutral-500 hover:text-rose-600 transition cursor-pointer"
                          title={t('examinations.banks.deleteQuestionTitle')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : activeTab === 'grading' ? (
        /* INSTRUCTOR MANUAL GRADING QUEUE TAB */
        gradingQueue.length === 0 ? (
          <EmptyState
            icon={FileCheck}
            title={t('examinations.grading.emptyTitle')}
            description={t('examinations.grading.emptyDescription')}
          />
        ) : (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between">
              <span className="font-semibold">
                {t('examinations.grading.pendingBanner', { count: gradingQueue.length })}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {gradingQueue.map((item) => (
                <div
                  key={item.id}
                  className="bg-card rounded-2xl border border-border p-5 shadow-xs space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                        {item.blueprint?.subject}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                        {t('examinations.grading.pendingEvaluation')}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-foreground">{item.blueprint?.title}</h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-300">
                      {t('examinations.grading.studentLabel')} <span className="font-semibold text-foreground">{item.student?.name}</span> ({item.student?.email})
                    </p>

                    <div className="grid grid-cols-2 gap-2 text-xs bg-neutral-50 dark:bg-neutral-800/30 dark:bg-[#202020] p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700">
                      <div>
                        <span className="text-[10px] text-neutral-400 dark:text-neutral-500 block font-semibold">{t('examinations.grading.submittedLabel')}</span>
                        <span className="font-bold text-neutral-700 dark:text-neutral-300">{formatAppDateTime(item.submitted_at)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-neutral-400 dark:text-neutral-500 block font-semibold">{t('examinations.grading.pendingQuestionsLabel')}</span>
                        <span className="font-bold text-amber-600 dark:text-amber-400">{t('examinations.grading.pendingItems', { count: item.pending_questions_count })}</span>
                      </div>
                    </div>
                  </div>

                  <Button
                    onClick={() => handleOpenGrading(item.id)}
                    leftIcon={<FileCheck className="h-4 w-4" />}
                    className="w-full font-bold"
                  >
                    {t('examinations.grading.gradeAttempt')}
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )
      ) : (
        /* PAST ATTEMPTS & SCORECARDS TAB */
        attempts.length === 0 ? (
          <EmptyState
            icon={History}
            title={t('examinations.history.emptyTitle')}
            description={t('examinations.history.emptyDescription')}
            actionLabel={t('examinations.history.emptyAction')}
            onAction={() => setActiveTab('blueprints')}
          />
        ) : (
          <div className="bg-card rounded-2xl border border-border shadow-xs overflow-hidden">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">{t('examinations.history.title')}</h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">{t('examinations.history.subtitle')}</p>
              </div>
            </div>

            <div className="divide-y divide-neutral-100 dark:divide-neutral-800 dark:divide-neutral-800">
              {attempts.map((att) => (
                <div key={att.id} className="p-4 flex items-center justify-between hover:bg-neutral-50 dark:bg-neutral-800/40 dark:hover:bg-neutral-800/50 transition">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-foreground">{att.blueprint?.title}</h4>
                      <Badge variant={att.status === 'completed' ? (att.is_passed ? 'success' : 'danger') : 'warning'}>
                        {att.status === 'grading' ? t('examinations.history.underReview') : att.is_passed ? t('examinations.history.passed') : t('examinations.history.notPassed')}
                      </Badge>
                    </div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {t('examinations.history.scoreSummary', {
                        percentage: formatAppNumber(att.score_percentage),
                        earned: formatAppNumber(att.total_points_earned),
                        possible: formatAppNumber(att.total_points_possible),
                        date: formatAppDate(att.started_at),
                      })}
                    </p>
                  </div>

                  {att.status === 'completed' && (
                    <Link href={`/examinations/review/${att.id}`}>
                      <Button size="sm" variant="outline" rightIcon={<ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />}>
                        {t('examinations.history.viewScorecard')}
                      </Button>
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </div>
        )
      )}

      {/* SCHEDULE MODAL */}
      <Modal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        title={t('examinations.scheduleModal.title')}
        description={t('examinations.scheduleModal.description')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsScheduleModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button loading={savingSchedule} onClick={handleCreateSchedule}>
              {t('examinations.scheduleModal.save')}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateSchedule} className="space-y-4">
          <Input
            label={t('examinations.scheduleModal.examTitleLabel')}
            placeholder={t('examinations.scheduleModal.examTitlePlaceholder')}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <Input
            label={t('examinations.scheduleModal.subjectLabel')}
            placeholder={t('examinations.scheduleModal.subjectPlaceholder')}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label={t('examinations.scheduleModal.dateLabel')}
              type="date"
              value={examinationDate}
              onChange={(e) => setExaminationDate(e.target.value)}
              required
            />
            <Input
              label={t('examinations.scheduleModal.startTimeLabel')}
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label={t('examinations.scheduleModal.durationLabel')}
              type="number"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
            />
            <Input
              label={t('examinations.scheduleModal.platformLabel')}
              placeholder={t('examinations.scheduleModal.platformPlaceholder')}
              value={locationPlatform}
              onChange={(e) => setLocationPlatform(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* BLUEPRINT MODAL */}
      <Modal
        isOpen={isBlueprintModalOpen}
        onClose={() => setIsBlueprintModalOpen(false)}
        title={t('examinations.blueprintModal.title')}
        description={t('examinations.blueprintModal.description')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsBlueprintModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button loading={savingBp} onClick={handleCreateBlueprint}>
              {t('examinations.blueprintModal.save')}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateBlueprint} className="space-y-4">
          <Input
            label={t('examinations.blueprintModal.examTitleLabel')}
            placeholder={t('examinations.blueprintModal.examTitlePlaceholder')}
            value={bpTitle}
            onChange={(e) => setBpTitle(e.target.value)}
            required
          />
          <Input
            label={t('examinations.blueprintModal.subjectLabel')}
            placeholder={t('examinations.blueprintModal.subjectPlaceholder')}
            value={bpSubject}
            onChange={(e) => setBpSubject(e.target.value)}
            required
          />
          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              {t('examinations.blueprintModal.courseLabel')}
            </label>
            <select
              value={bpCourseId || ''}
              onChange={(e) => setBpCourseId(e.target.value ? parseInt(e.target.value, 10) : undefined)}
              className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-xs focus:border-neutral-900 dark:focus:border-white focus:outline-hidden"
            >
              <option value="">{t('examinations.blueprintModal.courseNone')}</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} {c.code ? `(${c.code})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label={t('examinations.blueprintModal.durationLabel')}
              type="number"
              value={bpDuration}
              onChange={(e) => setBpDuration(e.target.value)}
              required
            />
            <Input
              label={t('examinations.blueprintModal.passingScoreLabel')}
              type="number"
              value={bpPassingScore}
              onChange={(e) => setBpPassingScore(e.target.value)}
              required
            />
          </div>
        </form>
      </Modal>

      {/* QUESTION BANK MODAL */}
      <Modal
        isOpen={isBankModalOpen || !!isEditBankModalOpen}
        onClose={() => {
          setIsBankModalOpen(false);
          setIsEditBankModalOpen(null);
        }}
        title={isEditBankModalOpen ? t('examinations.bankModal.editTitle') : t('examinations.bankModal.createTitle')}
        description={t('examinations.bankModal.description')}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setIsBankModalOpen(false);
                setIsEditBankModalOpen(null);
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button
              loading={savingBank}
              onClick={isEditBankModalOpen ? handleUpdateBank : handleCreateBank}
            >
              {isEditBankModalOpen ? t('examinations.bankModal.update') : t('examinations.bankModal.save')}
            </Button>
          </>
        }
      >
        <form onSubmit={isEditBankModalOpen ? handleUpdateBank : handleCreateBank} className="space-y-4">
          <Input
            label={t('examinations.bankModal.bankTitleLabel')}
            placeholder={t('examinations.bankModal.bankTitlePlaceholder')}
            value={bankTitle}
            onChange={(e) => setBankTitle(e.target.value)}
            required
          />
          <Input
            label={t('examinations.bankModal.subjectLabel')}
            placeholder={t('examinations.bankModal.subjectPlaceholder')}
            value={bankSubject}
            onChange={(e) => setBankSubject(e.target.value)}
            required
          />
          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              {t('examinations.bankModal.descriptionLabel')}
            </label>
            <textarea
              rows={2}
              placeholder={t('examinations.bankModal.descriptionPlaceholder')}
              value={bankDescription}
              onChange={(e) => setBankDescription(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-xs focus:border-neutral-900 dark:focus:border-white focus:outline-hidden"
            />
          </div>
        </form>
      </Modal>

      {/* ADD QUESTION MODAL (ALL 6 TYPES SUPPORTED) */}
      {isQuestionModalOpen && (
        <Modal
          isOpen={!!isQuestionModalOpen}
          onClose={() => setIsQuestionModalOpen(null)}
          title={t('examinations.questionModal.title', { title: isQuestionModalOpen.title })}
          description={t('examinations.questionModal.description')}
          footer={
            <>
              <Button variant="secondary" onClick={() => setIsQuestionModalOpen(null)}>
                {t('common.cancel')}
              </Button>
              <Button loading={savingQuestion} onClick={handleAddQuestion}>
                {t('examinations.questionModal.save')}
              </Button>
            </>
          }
        >
          <form onSubmit={handleAddQuestion} className="space-y-4 max-h-[70vh] overflow-y-auto pe-1">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                  {t('examinations.questionModal.typeLabel')}
                </label>
                <select
                  value={qType}
                  onChange={(e) => setQType(e.target.value)}
                  className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-xs focus:border-neutral-900 dark:focus:border-white focus:outline-hidden"
                >
                  {QUESTION_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{t(opt.labelKey)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                  {t('examinations.questionModal.pointsLabel')}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={qPoints}
                  onChange={(e) => setQPoints(e.target.value)}
                  className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 text-xs focus:border-neutral-900 dark:focus:border-white focus:outline-hidden"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('examinations.questionModal.promptLabel')}
              </label>
              <textarea
                rows={3}
                placeholder={t('examinations.questionModal.promptPlaceholder')}
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-xs focus:border-neutral-900 dark:focus:border-white focus:outline-hidden"
                required
              />
            </div>

            {/* Code Snippet for code analysis */}
            {qType === 'code_analysis' && (
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                  {t('examinations.questionModal.codeSnippetLabel')}
                </label>
                <textarea
                  rows={4}
                  placeholder={t('examinations.questionModal.codeSnippetPlaceholder')}
                  value={qCodeSnippet}
                  onChange={(e) => setQCodeSnippet(e.target.value)}
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-900 text-white p-3 font-mono text-xs text-emerald-400 focus:border-neutral-900 dark:focus:border-white focus:outline-hidden"
                />
              </div>
            )}

            {/* Multiple Choice / Options Configuration */}
            {['multiple_choice_single', 'multiple_choice_multiple', 'true_false', 'short_answer'].includes(qType) && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">
                  {t('examinations.questionModal.optionsLabel')}
                </label>
                {qOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type={qType === 'multiple_choice_multiple' ? 'checkbox' : 'radio'}
                      name="correct_option"
                      checked={opt.is_correct}
                      onChange={(e) => {
                        if (qType === 'multiple_choice_multiple') {
                          const updated = [...qOptions];
                          updated[idx].is_correct = e.target.checked;
                          setQOptions(updated);
                        } else {
                          const updated = qOptions.map((o, i) => ({
                            ...o,
                            is_correct: i === idx,
                          }));
                          setQOptions(updated);
                        }
                      }}
                      className="h-4 w-4 text-neutral-900 dark:text-white focus:ring-neutral-400 cursor-pointer"
                    />
                    <Input
                      placeholder={t('examinations.questionModal.optionPlaceholder', { number: idx + 1 })}
                      value={opt.option_text}
                      onChange={(e) => {
                        const updated = [...qOptions];
                        updated[idx].option_text = e.target.value;
                        setQOptions(updated);
                      }}
                      required
                    />
                  </div>
                ))}
              </div>
            )}

            {['essay', 'code_analysis'].includes(qType) && (
              <div className="p-3 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs text-foreground">
                <p className="font-semibold">{t('examinations.questionModal.subjectiveTitle')}</p>
                <p className="mt-0.5 text-neutral-500 dark:text-neutral-400 text-[11px]">
                  {t('examinations.questionModal.subjectiveInfo')}
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('examinations.questionModal.explanationLabel')}
              </label>
              <textarea
                rows={2}
                placeholder={t('examinations.questionModal.explanationPlaceholder')}
                value={qExplanation}
                onChange={(e) => setQExplanation(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-xs focus:border-neutral-900 dark:focus:border-white focus:outline-hidden"
              />
            </div>
          </form>
        </Modal>
      )}

      {/* INSTRUCTOR MANUAL GRADING MODAL */}
      {activeGradingAttempt && (
        <Modal
          isOpen={!!activeGradingAttempt}
          onClose={() => setActiveGradingAttempt(null)}
          title={t('examinations.grading.modalTitle', { name: activeGradingAttempt.student?.name || '' })}
          description={t('examinations.grading.modalDescription', {
            title: activeGradingAttempt.blueprint?.title || '',
            score: activeGradingAttempt.blueprint?.passing_score || 0,
          })}
          footer={
            <>
              <Button variant="secondary" onClick={() => setActiveGradingAttempt(null)}>
                {t('common.cancel')}
              </Button>
              <Button loading={submittingGrade} onClick={handleSubmitEvaluation}>
                {t('examinations.grading.finalizeGrades')}
              </Button>
            </>
          }
        >
          <form onSubmit={handleSubmitEvaluation} className="space-y-6 max-h-[70vh] overflow-y-auto pe-1">
            {(activeGradingAttempt.questions || []).map((q: any, idx: number) => {
              const currentGrade = gradesInput[q.question_id] || { awarded_points: 0, feedback: '' };

              return (
                <div key={q.question_id} className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/30 space-y-3">
                  <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2">
                    <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
                      {t('examinations.grading.questionHeader', {
                        number: idx + 1,
                        type: t(`examinations.questionTypes.${q.type}`),
                      })}
                    </span>
                    <span className="text-xs font-bold text-foreground">
                      {t('examinations.grading.maxPossible', { points: formatAppNumber(q.points_possible) })}
                    </span>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-foreground">{q.prompt}</p>
                    {q.code_snippet && (
                      <div className="mt-2 p-3 bg-neutral-900 text-white rounded-xl font-mono text-xs text-emerald-400 overflow-x-auto">
                        <pre>{q.code_snippet}</pre>
                      </div>
                    )}
                  </div>

                  {/* Student response */}
                  <div className="p-3 rounded-xl bg-card border border-neutral-200 dark:border-neutral-800 text-xs space-y-1">
                    <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider block">
                      {t('examinations.grading.studentResponse')}
                    </span>
                    <p className="text-neutral-800 dark:text-neutral-200 leading-relaxed font-medium">
                      {q.text_response || t('examinations.grading.noResponse')}
                    </p>
                  </div>

                  {/* Instructor evaluation inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="text-[11px] font-bold text-neutral-700 dark:text-neutral-300 block mb-1">
                        {t('examinations.grading.awardedPoints', { max: q.points_possible })}
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max={q.points_possible}
                        value={currentGrade.awarded_points}
                        onChange={(e) => {
                          const val = Math.min(q.points_possible, Math.max(0, parseFloat(e.target.value) || 0));
                          setGradesInput({
                            ...gradesInput,
                            [q.question_id]: {
                              ...currentGrade,
                              awarded_points: val,
                            },
                          });
                        }}
                        className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-surface px-3 py-2 text-xs font-bold text-foreground focus:border-neutral-900 dark:focus:border-white focus:outline-hidden"
                        required
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-neutral-700 dark:text-neutral-300 block mb-1">
                        {t('examinations.grading.evaluatorFeedback')}
                      </label>
                      <input
                        type="text"
                        placeholder={t('examinations.grading.feedbackPlaceholder')}
                        value={currentGrade.feedback}
                        onChange={(e) => {
                          setGradesInput({
                            ...gradesInput,
                            [q.question_id]: {
                              ...currentGrade,
                              feedback: e.target.value,
                            },
                          });
                        }}
                        className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-surface px-3 py-2 text-xs text-foreground focus:border-neutral-900 dark:focus:border-white focus:outline-hidden"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </form>
        </Modal>
      )}
    </div>
  );
}
