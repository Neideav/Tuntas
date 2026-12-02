'use client';

import React, { useEffect, useState, use, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import {
  Clock,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Send,
  Save,
  Code,
  Flag,
} from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { formatAppNumber } from '@/lib/locale';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { showToast } from '@/components/ui/Toast';

export default function ExamTakingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const resolvedParams = use(params);
  const attemptId = resolvedParams.id;

  const [attempt, setAttempt] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Student Answers Map: { [questionId: number]: { selected_option_ids: number[], text_response: string } }
  const [answers, setAnswers] = useState<Record<number, { selected_option_ids: number[]; text_response: string }>>({});
  const [flaggedIds, setFlaggedIds] = useState<number[]>([]);

  // Countdown Timer
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  // Proctoring Warnings
  const [integrityAlert, setIntegrityAlert] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'saving' | 'unsaved' | 'error'>('synced');

  // Submit Modal
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Load Attempt on Mount
  useEffect(() => {
    const fetchAttempt = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/exam-attempts/${attemptId}`);
        if (res.data?.success) {
          const data = res.data.data;
          setAttempt(data);

          // If already completed, redirect to review
          if (data.status === 'completed' || data.status === 'submitted') {
            router.replace(`/examinations/review/${attemptId}`);
            return;
          }

          // Populate existing answers if any
          if (Array.isArray(data.answers)) {
            const map: Record<number, any> = {};
            data.answers.forEach((ans: any) => {
              map[ans.question_id] = {
                selected_option_ids: ans.selected_option_ids || [],
                text_response: ans.text_response || '',
              };
            });
            setAnswers(map);
          }

          // Populate flagged questions
          if (Array.isArray(data.flagged_question_ids)) {
            setFlaggedIds(data.flagged_question_ids);
          }

          // Authoritative remaining seconds from server if available
          if (typeof data.remaining_seconds === 'number') {
            setRemainingSeconds(data.remaining_seconds);
          } else if (data.expires_at) {
            const diff = Math.max(
              0,
              Math.floor((new Date(data.expires_at).getTime() - new Date().getTime()) / 1000)
            );
            setRemainingSeconds(diff);
          }
        }
      } catch (err: any) {
        showToast(extractApiErrorMessage(err, t('examinations.take.toast.loadFailed')), 'error');
        router.push('/examinations');
      } finally {
        setLoading(false);
      }
    };

    fetchAttempt();
  }, [attemptId, router]);

  const answersRef = useRef(answers);
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const flaggedIdsRef = useRef(flaggedIds);
  useEffect(() => {
    flaggedIdsRef.current = flaggedIds;
  }, [flaggedIds]);

  // Sync answers heartbeat
  const syncAnswers = useCallback(async (throwOnError = false): Promise<boolean> => {
    const payload = Object.entries(answersRef.current).map(([qId, val]) => ({
      question_id: parseInt(qId),
      selected_option_ids: val.selected_option_ids,
      text_response: val.text_response,
    }));

    try {
      setSyncStatus('saving');
      const res = await api.post(`/exam-attempts/${attemptId}/sync`, {
        answers: payload,
        flagged_question_ids: flaggedIdsRef.current,
      });
      if (res.data?.success) {
        setSyncStatus('synced');
        if (res.data.data?.remaining_seconds !== undefined) {
          setRemainingSeconds(res.data.data.remaining_seconds);
        }
        return true;
      }
      if (throwOnError) {
        throw new Error(res.data?.message || t('examinations.take.toast.saveAnswersFailed'));
      }
      setSyncStatus('error');
      return false;
    } catch (err: any) {
      if (err.response?.status === 410) {
        showToast(t('examinations.take.toast.timeExpiredAutoSubmit'), 'info');
        router.replace(`/examinations/review/${attemptId}`);
        return false;
      }
      setSyncStatus('error');
      if (throwOnError) {
        throw err;
      }
      return false;
    }
  }, [attemptId, router]);

  // Periodic heartbeat sync every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      syncAnswers();
    }, 30000);
    return () => clearInterval(interval);
  }, [syncAnswers]);

  // Countdown ticker
  useEffect(() => {
    if (remainingSeconds === null || remainingSeconds <= 0) return;

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(timer);
          showToast(t('examinations.take.toast.timeExpiredSubmit'), 'info');
          handleSubmitExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [remainingSeconds]);

  // Proctoring: Detect Tab Switch / Blur
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        setIntegrityAlert(t('examinations.take.tabSwitchAlert'));
        api.post(`/exam-attempts/${attemptId}/integrity`, {
          event_type: 'tab_switch',
          details: 'User switched browser tabs or minimized window',
        }).catch(() => {});
      }
    };

    const handleWindowBlur = () => {
      setIntegrityAlert(t('examinations.take.windowBlurAlert'));
      api.post(`/exam-attempts/${attemptId}/integrity`, {
        event_type: 'window_blur',
        details: 'User focused away from examination window',
      }).catch(() => {});
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [attemptId]);

  const questions = attempt?.questions_snapshot || [];
  const currentQuestion = questions[currentIndex];

  const handleToggleFlag = (questionId: number) => {
    setFlaggedIds((prev) => {
      const next = prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId];
      flaggedIdsRef.current = next;
      return next;
    });
    setSyncStatus('unsaved');
  };

  const handleSelectOption = (questionId: number, optionId: number, isMultiple = false) => {
    setSyncStatus('unsaved');
    setAnswers((prev) => {
      const current = prev[questionId] || { selected_option_ids: [], text_response: '' };
      let updatedIds: number[];

      if (isMultiple) {
        if (current.selected_option_ids.includes(optionId)) {
          updatedIds = current.selected_option_ids.filter((id) => id !== optionId);
        } else {
          updatedIds = [...current.selected_option_ids, optionId];
        }
      } else {
        updatedIds = [optionId];
      }

      return {
        ...prev,
        [questionId]: {
          ...current,
          selected_option_ids: updatedIds,
        },
      };
    });
  };

  const handleTextAnswerChange = (questionId: number, text: string) => {
    setSyncStatus('unsaved');
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        selected_option_ids: prev[questionId]?.selected_option_ids || [],
        text_response: text,
      },
    }));
  };

  const handleSubmitExam = async () => {
    try {
      setSubmitting(true);
      // Final sync before submission — must succeed to prevent data loss (BUG-06)
      const synced = await syncAnswers(true);
      if (!synced) {
        throw new Error(t('examinations.take.toast.finalSyncFailed'));
      }

      const res = await api.post(`/exam-attempts/${attemptId}/submit`);
      if (res.data?.success) {
        router.replace(`/examinations/review/${attemptId}`);
      }
    } catch (err: any) {
      showToast(
        extractApiErrorMessage(err, t('examinations.take.toast.submitFailed')),
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading || !attempt) {
    return (
      <div className="flex h-screen items-center justify-center bg-neutral-50 dark:bg-neutral-800/30">
        <div className="text-center space-y-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-900 dark:border-white border-t-transparent mx-auto" />
          <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">{t('examinations.take.preparing')}</p>
        </div>
      </div>
    );
  }

  const answeredCount = Object.keys(answers).length;

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-800/30 flex flex-col">
      {/* Top Authoritative Exam Header Bar */}
      <header className="sticky top-0 z-40 bg-card border-b border-neutral-200 dark:border-neutral-800/80 px-6 py-3 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-white font-bold text-xs">
            {t('examinations.take.badgeCode')}
          </div>
          <div>
            <h1 className="text-sm font-bold text-foreground">{attempt.blueprint?.title || t('examinations.take.defaultTitle')}</h1>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
              {t('examinations.take.headerMeta', {
                subject: attempt.blueprint?.subject || t('examinations.take.defaultSubject'),
                points: formatAppNumber(attempt.total_points_possible),
              })}
            </p>
          </div>
        </div>

        {/* Sync Status & Server Countdown Timer */}
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-1.5 text-xs font-medium">
            {syncStatus === 'saving' && (
              <>
                <Save className="h-3.5 w-3.5 animate-spin text-neutral-900 dark:text-white" />
                <span className="text-neutral-900 dark:text-white font-semibold">{t('examinations.take.syncSaving')}</span>
              </>
            )}
            {syncStatus === 'synced' && (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-emerald-700">{t('examinations.take.syncSaved')}</span>
              </>
            )}
            {syncStatus === 'unsaved' && (
              <button
                type="button"
                onClick={() => syncAnswers()}
                className="flex items-center gap-1.5 text-amber-700 hover:text-amber-800 cursor-pointer"
                title={t('examinations.take.syncUnsavedTitle')}
              >
                <Save className="h-3.5 w-3.5 text-amber-500" />
                <span>{t('examinations.take.syncUnsaved')}</span>
              </button>
            )}
            {syncStatus === 'error' && (
              <button
                type="button"
                onClick={() => syncAnswers()}
                className="flex items-center gap-1.5 text-rose-700 underline font-bold cursor-pointer"
                title={t('examinations.take.syncErrorTitle')}
              >
                <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                <span>{t('examinations.take.syncError')}</span>
              </button>
            )}
          </div>

          {remainingSeconds !== null && (
            <div
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl font-bold text-xs shadow-xs ${
                remainingSeconds < 300
                  ? 'bg-rose-50 text-rose-600 border border-rose-200 animate-pulse'
                  : 'bg-neutral-900 text-white'
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>{formatTimer(remainingSeconds)}</span>
            </div>
          )}

          <Button
            size="sm"
            onClick={() => setIsSubmitModalOpen(true)}
            leftIcon={<Send className="h-3.5 w-3.5" />}
            className="bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20"
          >
            {t('examinations.take.finishExam')}
          </Button>
        </div>
      </header>

      {/* Proctoring Warning Banner */}
      {integrityAlert && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-2 flex items-center justify-between text-xs text-amber-800">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0" />
            <span className="font-semibold">{integrityAlert}</span>
          </div>
          <button
            onClick={() => setIntegrityAlert(null)}
            className="font-bold underline text-amber-900 ms-4"
          >
            {t('examinations.take.dismiss')}
          </button>
        </div>
      )}

      {/* Main Examination Workspace */}
      <div className="flex-1 max-w-6xl w-full mx-auto p-3 sm:p-6 grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6 items-start min-w-0">
        {/* Left Column: Question Viewer */}
        <div className="lg:col-span-3 bg-card rounded-2xl border border-neutral-200 dark:border-neutral-800/80 p-4 sm:p-6 shadow-xs space-y-6 overflow-hidden min-w-0">
          {/* Question Header & Points */}
          <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-4">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-neutral-900 text-white font-bold text-xs uppercase tracking-wider">
                {t('examinations.take.questionProgress', { current: currentIndex + 1, total: questions.length })}
              </span>
              <span className="text-xs text-neutral-400 dark:text-neutral-500 font-medium">
                {t('examinations.take.questionType', {
                  type: currentQuestion?.type ? t(`examinations.questionTypes.${currentQuestion.type}`) : '',
                })}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleToggleFlag(currentQuestion.id)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  flaggedIds.includes(currentQuestion.id)
                    ? 'border-amber-400 bg-amber-50 text-amber-800 font-bold shadow-xs'
                    : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:bg-neutral-800/30'
                }`}
              >
                <Flag
                  className={`h-3.5 w-3.5 ${
                    flaggedIds.includes(currentQuestion.id)
                      ? 'fill-amber-500 text-amber-500'
                      : 'text-neutral-400 dark:text-neutral-500'
                  }`}
                />
                <span>
                  {flaggedIds.includes(currentQuestion.id) ? t('examinations.take.flagged') : t('examinations.take.flagForReview')}
                </span>
              </button>
              <span className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
                {t('examinations.take.points', { points: formatAppNumber(currentQuestion?.points || 1) })}
              </span>
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={currentIndex}
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.14 }}
              className="space-y-6"
            >
              {/* Question Prompt */}
              <div className="space-y-4">
                <p className="text-base font-semibold text-foreground leading-relaxed">
                  {currentQuestion?.prompt}
                </p>

                {/* Code Snippet block if present */}
                {currentQuestion?.code_snippet && (
                  <div className="rounded-xl bg-neutral-900 text-white p-4 text-xs font-mono text-emerald-400 overflow-x-auto border border-neutral-800">
                    <pre>{currentQuestion.code_snippet}</pre>
                  </div>
                )}
              </div>

              {/* Question Options / Input */}
              <div className="space-y-3 pt-2">
                {currentQuestion?.options && currentQuestion.options.length > 0 ? (
                  <div className="space-y-2.5">
                    {currentQuestion.options.map((opt: any) => {
                      const isSelected =
                        answers[currentQuestion.id]?.selected_option_ids?.includes(opt.id) || false;
                      const isMultiple = currentQuestion.type === 'multiple_choice_multiple';

                      return (
                        <motion.label
                          key={opt.id}
                          whileTap={{ scale: 0.99 }}
                          transition={{ type: "spring", stiffness: 450, damping: 30 }}
                          onClick={() => handleSelectOption(currentQuestion.id, opt.id, isMultiple)}
                          className={`flex items-center gap-3 p-4 rounded-xl border text-sm font-medium transition cursor-pointer ${
                            isSelected
                              ? 'border-neutral-900 dark:border-white bg-neutral-100 dark:bg-neutral-800 text-foreground shadow-xs'
                              : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                          }`}
                        >
                          <input
                            type={isMultiple ? 'checkbox' : 'radio'}
                            name={`question_${currentQuestion.id}`}
                            checked={isSelected}
                            onChange={() => {}}
                            className="h-4 w-4 text-neutral-900 dark:text-white focus:ring-neutral-400"
                          />
                          <span>{opt.option_text}</span>
                        </motion.label>
                      );
                    })}
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-2">
                      {t('examinations.take.yourAnswer')}
                    </label>
                    <textarea
                      rows={4}
                      placeholder={t('examinations.take.answerPlaceholder')}
                      value={answers[currentQuestion?.id]?.text_response || ''}
                      onChange={(e) => handleTextAnswerChange(currentQuestion.id, e.target.value)}
                      className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none focus:ring-1 focus:ring-neutral-400"
                    />
                  </div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Navigation Controls */}
          <div className="flex items-center justify-between pt-6 border-t border-neutral-200 dark:border-neutral-800">
            <Button
              variant="outline"
              size="sm"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              leftIcon={<ChevronLeft className="h-4 w-4 rtl:rotate-180" />}
            >
              {t('examinations.take.previous')}
            </Button>

            <span className="text-xs text-neutral-400 dark:text-neutral-500 font-semibold">
              {currentIndex + 1} / {questions.length}
            </span>

            <Button
              variant="outline"
              size="sm"
              disabled={currentIndex === questions.length - 1}
              onClick={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
              rightIcon={<ChevronRight className="h-4 w-4 rtl:rotate-180" />}
            >
              {t('examinations.take.next')}
            </Button>
          </div>
        </div>

        {/* Right Column: Question Palette Navigation Grid */}
        <div className="bg-card rounded-2xl border border-neutral-200 dark:border-neutral-800/80 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">
              {t('examinations.take.questionPalette')}
            </h4>
            <span className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
              {t('examinations.take.answeredCount', { answered: answeredCount, total: questions.length })}
            </span>
          </div>

          {/* Grid of question numbers */}
          <div className="grid grid-cols-5 gap-2">
            {questions.map((q: any, idx: number) => {
              const isAnswered =
                (answers[q.id]?.selected_option_ids?.length || 0) > 0 ||
                (answers[q.id]?.text_response?.trim().length || 0) > 0;
              const isCurrent = idx === currentIndex;
              const isFlagged = flaggedIds.includes(q.id);

              let buttonClass = 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:bg-neutral-700';
              if (isCurrent) {
                buttonClass = 'bg-neutral-900 text-white font-bold ring-2 ring-neutral-900 dark:ring-white ring-offset-1 shadow-sm';
              } else if (isFlagged) {
                buttonClass = 'border-2 border-amber-400 bg-amber-50 text-amber-900 font-bold';
              } else if (isAnswered) {
                buttonClass = 'bg-emerald-50 text-emerald-800 border border-emerald-300 font-semibold';
              }

              return (
                <button
                  key={q.id}
                  onClick={() => setCurrentIndex(idx)}
                  className={`relative h-9 rounded-xl text-xs transition flex items-center justify-center cursor-pointer ${buttonClass}`}
                >
                  {idx + 1}
                  {isFlagged && !isCurrent && (
                    <span className="absolute -top-1 -end-1 flex h-3 w-3 items-center justify-center rounded-full bg-amber-500 text-[8px] text-white font-black">
                      •
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Palette Legend */}
          <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2 text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-md bg-neutral-900 text-white" />
              <span className="font-semibold text-neutral-800 dark:text-neutral-200">{t('examinations.take.legendCurrent')}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-md bg-emerald-50 border border-emerald-300" />
              <span>{t('examinations.take.legendAnswered', { count: answeredCount })}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-md bg-amber-50 border-2 border-amber-400" />
              <span>{t('examinations.take.legendFlagged', { count: flaggedIds.length })}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-md bg-neutral-100 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700" />
              <span>{t('examinations.take.legendUnanswered', { count: questions.length - answeredCount })}</span>
            </div>
          </div>
        </div>
      </div>

      {/* SUBMISSION CONFIRMATION MODAL */}
      <Modal
        isOpen={isSubmitModalOpen}
        onClose={() => setIsSubmitModalOpen(false)}
        title={t('examinations.take.submitModal.title')}
        description={t('examinations.take.submitModal.description')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsSubmitModalOpen(false)}>
              {t('examinations.take.submitModal.keepReviewing')}
            </Button>
            <Button loading={submitting} onClick={handleSubmitExam}>
              {t('examinations.take.submitModal.confirmSubmission')}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs text-neutral-600 dark:text-neutral-400">
          <p>
            {t('examinations.take.submitModal.answeredSummary', { answered: answeredCount, total: questions.length })}
          </p>
          {answeredCount < questions.length && (
            <p className="text-amber-600 font-semibold flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4" />
              {t('examinations.take.submitModal.unansweredWarning', { count: questions.length - answeredCount })}
            </p>
          )}
          <p>
            {t('examinations.take.submitModal.finalNote')}
          </p>
        </div>
      </Modal>
    </div>
  );
}

