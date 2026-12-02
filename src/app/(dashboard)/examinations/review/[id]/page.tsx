'use client';

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  Award,
  ShieldCheck,
  ShieldAlert,
  ArrowLeft,
  HelpCircle,
  Check,
  X,
} from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { formatAppDateTime, formatAppNumber } from '@/lib/locale';
import { Button } from '@/components/ui/Button';
import { showToast } from '@/components/ui/Toast';
import { AnimatedNumber, FadeIn, StaggerContainer, StaggerItem } from '@/components/animations';

export default function ExamReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const resolvedParams = use(params);
  const attemptId = resolvedParams.id;

  const [reviewData, setReviewData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchReview = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/exam-attempts/${attemptId}/review`);
        if (res.data?.success) {
          setReviewData(res.data.data);
        }
      } catch (err: any) {
        showToast(extractApiErrorMessage(err, t('examinations.review.toast.loadFailed')), 'error');
        router.push('/examinations');
      } finally {
        setLoading(false);
      }
    };

    fetchReview();
  }, [attemptId, router]);

  if (loading || !reviewData) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-900 dark:border-white border-t-transparent" />
      </div>
    );
  }

  const { attempt, blueprint, questions, integrity_summary } = reviewData;
  const isPassed = attempt.is_passed;
  const totalIntegrityEvents: number = Object.values(integrity_summary || {}).reduce(
    (acc: number, v: any) => acc + (parseInt(v) || 0),
    0
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Return button */}
      <div>
        <Link href="/examinations">
          <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="h-4 w-4 rtl:rotate-180" />}>
            {t('examinations.review.backToHub')}
          </Button>
        </Link>
      </div>

      {/* Scorecard Hero Banner */}
      <FadeIn direction="down">
        <div
          className={`p-6 sm:p-8 rounded-3xl border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6 ${
            isPassed
              ? 'bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-white border-emerald-200'
              : 'bg-gradient-to-br from-rose-500/10 via-rose-500/5 to-white border-rose-200'
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  isPassed ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                }`}
              >
                {isPassed ? t('examinations.review.passed') : t('examinations.review.notPassed')}
              </span>
              <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                {t('examinations.review.submittedAt', { date: formatAppDateTime(attempt.submitted_at || attempt.updated_at) })}
              </span>
            </div>
            <h2 className="text-2xl font-black text-foreground tracking-tight">
              {blueprint?.title || t('examinations.review.defaultTitle')}
            </h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              {t('examinations.review.subjectAndPassing', {
                subject: blueprint?.subject || '',
                score: formatAppNumber(blueprint?.passing_score),
              })}
            </p>
          </div>

          {/* Score Metric Circular/Box */}
          <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center border-t sm:border-t-0 sm:border-s border-neutral-200 dark:border-neutral-800/80 pt-4 sm:pt-0 sm:ps-8">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
              {t('examinations.review.finalScore')}
            </span>
            <div className="text-3xl sm:text-4xl font-black text-foreground">
              <AnimatedNumber value={attempt.score_percentage || 0} />%
            </div>
            <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
              <AnimatedNumber value={attempt.total_points_earned || 0} /> {t('examinations.review.pointsSummary', { possible: formatAppNumber(attempt.total_points_possible) })}
            </p>
          </div>
        </div>
      </FadeIn>

      {/* Proctoring Integrity Summary Box */}
      <div className="bg-card rounded-2xl border border-neutral-200 dark:border-neutral-800/80 p-5 shadow-sm space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {totalIntegrityEvents === 0 ? (
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-amber-600" />
            )}
            <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">
              {t('examinations.review.integrityTitle')}
            </h4>
          </div>
          <span
            className={`text-xs font-bold px-2 py-0.5 rounded-md ${
              totalIntegrityEvents === 0
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            {totalIntegrityEvents === 0
              ? t('examinations.review.cleanSession')
              : t('examinations.review.eventsFlagged', { count: totalIntegrityEvents })}
          </span>
        </div>

        {totalIntegrityEvents > 0 ? (
          <div className="pt-2 flex flex-wrap gap-2">
            {Object.entries(integrity_summary || {}).map(([event, count]: any) => (
              <span
                key={event}
                className="text-xs bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800 px-2.5 py-1 rounded-lg text-neutral-700 dark:text-neutral-300 font-medium"
              >
                {event.replace('_', ' ')}: <strong className="text-foreground">{count}</strong>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {t('examinations.review.cleanDescription')}
          </p>
        )}
      </div>

      {/* Detailed Question Review List */}
      <StaggerContainer className="space-y-4">
        <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
          {t('examinations.review.detailedAnalysis', { count: questions.length })}
        </h3>

        {questions.map((q: any, idx: number) => {
          const isCorrect = q.is_correct;

          return (
            <StaggerItem
              key={q.id}
              className="bg-card rounded-2xl border border-neutral-200 dark:border-neutral-800/80 p-5 shadow-sm space-y-4"
            >
              {/* Question Header */}
              <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                      isCorrect
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {isCorrect ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                  </span>
                  <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200">{t('examinations.review.questionNumber', { number: idx + 1 })}</span>
                </div>

                <span className="text-xs font-bold text-neutral-600 dark:text-neutral-400">
                  {t('examinations.review.pointsRatio', {
                    earned: formatAppNumber(q.points_awarded),
                    possible: formatAppNumber(q.points_possible),
                  })}
                </span>
              </div>

              {/* Prompt */}
              <div>
                <p className="text-sm font-semibold text-foreground">{q.prompt}</p>
                {q.code_snippet && (
                  <div className="mt-2 rounded-xl bg-neutral-900 text-white p-3 text-xs font-mono text-emerald-400 overflow-x-auto">
                    <pre>{q.code_snippet}</pre>
                  </div>
                )}
              </div>

              {/* Options Breakdown */}
              {q.options && q.options.length > 0 ? (
                <div className="space-y-2 pt-1">
                  {q.options.map((opt: any) => {
                    const isSelected = q.selected_option_ids?.includes(opt.id);
                    const isOptionCorrect = opt.is_correct;

                    let optionStyle = 'border-neutral-200 dark:border-neutral-800 bg-surface text-neutral-700 dark:text-neutral-300';
                    if (isOptionCorrect && isSelected) {
                      optionStyle = 'border-emerald-500 bg-emerald-50/80 text-emerald-950 font-semibold';
                    } else if (isOptionCorrect && !isSelected) {
                      optionStyle = 'border-emerald-300 bg-emerald-50/40 text-emerald-900 border-dashed';
                    } else if (!isOptionCorrect && isSelected) {
                      optionStyle = 'border-rose-400 bg-rose-50/70 text-rose-950 font-semibold';
                    }

                    return (
                      <div
                        key={opt.id}
                        className={`flex items-center justify-between p-3 rounded-xl border text-xs transition ${optionStyle}`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? isOptionCorrect
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-rose-600 text-white border-rose-600'
                                : 'border-neutral-300 dark:border-neutral-700'
                            }`}
                          >
                            {isSelected && <span className="h-1.5 w-1.5 bg-white rounded-full" />}
                          </span>
                          <span>{opt.option_text}</span>
                        </div>

                        {isOptionCorrect && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-md">
                            {t('examinations.review.correctKey')}
                          </span>
                        )}
                        {!isOptionCorrect && isSelected && (
                          <span className="text-[10px] font-bold text-rose-700 bg-rose-100/70 px-2 py-0.5 rounded-md">
                            {t('examinations.review.yourChoice')}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Text response */
                <div className="p-3 bg-neutral-50 dark:bg-neutral-800/30 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs">
                  <span className="font-bold text-neutral-700 dark:text-neutral-300 block mb-1">{t('examinations.review.yourResponse')}</span>
                  <p className="text-neutral-800 dark:text-neutral-200">{q.text_response || t('examinations.review.noResponse')}</p>
                </div>
              )}

              {/* Authoritative Explanation */}
              {q.explanation && (
                <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800 p-3 text-xs space-y-1">
                  <span className="font-bold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                    <HelpCircle className="h-3.5 w-3.5 text-neutral-900 dark:text-white" /> {t('examinations.review.explanation')}
                  </span>
                  <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed ps-5">{q.explanation}</p>
                </div>
              )}

              {/* Instructor Evaluation / Rubric Feedback */}
              {q.evaluator_feedback && (
                <div className="rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 p-3 text-xs space-y-1">
                  <span className="font-bold text-foreground flex items-center gap-1.5">
                    <Award className="h-3.5 w-3.5 text-foreground" /> {t('examinations.review.instructorFeedback')}
                  </span>
                  <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed ps-5">{q.evaluator_feedback}</p>
                </div>
              )}
            </StaggerItem>
          );
        })}
      </StaggerContainer>
    </div>
  );
}
