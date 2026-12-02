'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Settings,
  Coffee,
  Brain,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { formatAppNumber } from '@/lib/locale';
import { Button } from '@/components/ui/Button';

interface PomodoroTimerProps {
  courses: Array<{ id: number; title: string }>;
  onSessionSaved?: () => void;
}

type TimerMode = 'focus' | 'short_break' | 'long_break';

export function PomodoroTimer({ courses, onSessionSaved }: PomodoroTimerProps) {
  const { t } = useTranslation();
  // Timer durations in minutes
  const [focusDuration, setFocusDuration] = useState(25);
  const [shortBreakDuration, setShortBreakDuration] = useState(5);
  const [longBreakDuration, setLongBreakDuration] = useState(15);

  const [mode, setMode] = useState<TimerMode>('focus');
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState<number | undefined>();
  const [sessionTopic, setSessionTopic] = useState('');
  const [completedSessionsCount, setCompletedSessionsCount] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [savingSession, setSavingSession] = useState(false);
  const [completedMessage, setCompletedMessage] = useState<string | null>(null);
  const [activeBackendSessionId, setActiveBackendSessionId] = useState<number | null>(null);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const endTimeRef = useRef<number | null>(null);

  // Initialize and restore state from localStorage & backend active session
  useEffect(() => {
    try {
      const savedCount = localStorage.getItem('tuntas_pomo_count');
      if (savedCount) setCompletedSessionsCount(parseInt(savedCount, 10));

      const savedSettings = localStorage.getItem('tuntas_pomo_settings');
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings);
        if (parsed.focus) setFocusDuration(parsed.focus);
        if (parsed.shortBreak) setShortBreakDuration(parsed.shortBreak);
        if (parsed.longBreak) setLongBreakDuration(parsed.longBreak);
      }
    } catch {
      // ignore storage errors
    }

    // Recover active in-flight session from backend
    api.get('/learning-sessions/active').then((res) => {
      if (res.data?.success && res.data.data) {
        const s = res.data.data;
        setActiveBackendSessionId(s.id);
        if (s.course_id) setSelectedCourseId(s.course_id);
        if (s.topic) setSessionTopic(s.topic);
        const accumulated = s.accumulated_seconds || 0;
        let elapsed = accumulated;
        if (s.status === 'active' && s.started_at) {
          elapsed += Math.max(0, Math.floor((Date.now() - new Date(s.started_at).getTime()) / 1000));
        }
        const totalSec = focusDuration * 60;
        const remain = Math.max(0, totalSec - elapsed);
        setTimeLeft(remain);
        if (s.status === 'active' && remain > 0) {
          endTimeRef.current = Date.now() + remain * 1000;
          setIsActive(true);
        } else {
          setIsActive(false);
        }
      }
    }).catch(() => {});
  }, [focusDuration]);

  const getDurationForMode = (m: TimerMode) => {
    switch (m) {
      case 'focus':
        return focusDuration * 60;
      case 'short_break':
        return shortBreakDuration * 60;
      case 'long_break':
        return longBreakDuration * 60;
    }
  };

  // Switch mode
  const switchMode = (newMode: TimerMode) => {
    setIsActive(false);
    if (timerRef.current) clearInterval(timerRef.current);
    endTimeRef.current = null;
    setMode(newMode);
    setTimeLeft(getDurationForMode(newMode));
  };

  // Timer Tick Engine using real Date.now() to prevent background drift
  useEffect(() => {
    if (isActive) {
      if (!endTimeRef.current) {
        endTimeRef.current = Date.now() + timeLeft * 1000;
      }

      timerRef.current = setInterval(() => {
        if (!endTimeRef.current) return;
        const remaining = Math.max(0, Math.round((endTimeRef.current - Date.now()) / 1000));
        setTimeLeft(remaining);

        if (remaining <= 0) {
          handleSessionCompletion();
        }
      }, 500);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      endTimeRef.current = null;
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive, mode]);

  const handleTogglePlay = async () => {
    if (!isActive) {
      endTimeRef.current = Date.now() + timeLeft * 1000;
      setIsActive(true);

      if (mode === 'focus') {
        try {
          if (activeBackendSessionId) {
            await api.post(`/learning-sessions/${activeBackendSessionId}/resume`);
          } else {
            const course = courses.find((c) => c.id === selectedCourseId);
            const topic = sessionTopic.trim() || (course ? t('learning.pomodoro.studyCourseTopic', { title: course.title }) : t('learning.pomodoro.defaultTopic'));
            const res = await api.post('/learning-sessions/start', {
              topic,
              course_id: selectedCourseId || null,
            });
            if (res.data?.success && res.data.data?.id) {
              setActiveBackendSessionId(res.data.data.id);
            }
          }
        } catch (e) {
          console.error(e);
        }
      }
    } else {
      setIsActive(false);
      endTimeRef.current = null;
      if (activeBackendSessionId && mode === 'focus') {
        try {
          await api.post(`/learning-sessions/${activeBackendSessionId}/pause`);
        } catch (e) {
          console.error(e);
        }
      }
    }
  };

  const handleReset = async () => {
    setIsActive(false);
    endTimeRef.current = null;
    setTimeLeft(getDurationForMode(mode));

    if (activeBackendSessionId && mode === 'focus') {
      try {
        await api.post(`/learning-sessions/${activeBackendSessionId}/complete`, {
          notes: t('learning.pomodoro.resetNote'),
        });
        setActiveBackendSessionId(null);
        if (onSessionSaved) onSessionSaved();
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleSkip = () => {
    if (mode === 'focus') {
      const nextMode = (completedSessionsCount + 1) % 4 === 0 ? 'long_break' : 'short_break';
      switchMode(nextMode);
    } else {
      switchMode('focus');
    }
  };

  const handleSessionCompletion = async () => {
    setIsActive(false);
    endTimeRef.current = null;

    if (mode === 'focus') {
      const newCount = completedSessionsCount + 1;
      setCompletedSessionsCount(newCount);
      try {
        localStorage.setItem('tuntas_pomo_count', String(newCount));
      } catch {}

      // Persist study session to backend
      setSavingSession(true);
      try {
        if (activeBackendSessionId) {
          await api.post(`/learning-sessions/${activeBackendSessionId}/complete`, {
            notes: t('learning.pomodoro.completedNote', { minutes: focusDuration, count: newCount }),
          });
          setActiveBackendSessionId(null);
        } else {
          const course = courses.find((c) => c.id === selectedCourseId);
          const topic = sessionTopic.trim() || (course ? t('learning.pomodoro.studyCourseTopic', { title: course.title }) : t('learning.pomodoro.defaultTopic'));
          const today = new Date().toISOString().split('T')[0];

          await api.post('/learning-sessions', {
            topic,
            duration_minutes: focusDuration,
            session_date: today,
            course_id: selectedCourseId || null,
            notes: t('learning.pomodoro.completedManualNote', { minutes: focusDuration, count: newCount }),
          });
        }

        setCompletedMessage(t('learning.pomodoro.completedFocusMsg', { minutes: focusDuration }));
        if (onSessionSaved) onSessionSaved();
      } catch (err) {
        console.error('Failed to log pomodoro study session:', err);
      } finally {
        setSavingSession(false);
      }

      // Next mode: long break every 4 sessions, otherwise short break
      const nextMode = newCount % 4 === 0 ? 'long_break' : 'short_break';
      setMode(nextMode);
      setTimeLeft(getDurationForMode(nextMode));
    } else {
      // Break finished
      setCompletedMessage(t('learning.pomodoro.completedBreakMsg'));
      setMode('focus');
      setTimeLeft(getDurationForMode('focus'));
    }
  };

  // Calculate circular progress
  const totalDuration = getDurationForMode(mode);
  const progressRatio = totalDuration > 0 ? (totalDuration - timeLeft) / totalDuration : 0;
  const strokeDashoffset = 100 - progressRatio * 100;

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const modeColors = {
    focus: {
      bg: 'bg-neutral-100 dark:bg-neutral-800 text-foreground border-neutral-300 dark:border-neutral-700',
      stroke: 'currentColor',
      label: t('learning.pomodoro.modes.focus'),
      icon: Brain,
    },
    short_break: {
      bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      stroke: '#10b981',
      label: t('learning.pomodoro.modes.short_break'),
      icon: Coffee,
    },
    long_break: {
      bg: 'bg-neutral-100 dark:bg-neutral-800 text-foreground border-neutral-300 dark:border-neutral-700',
      stroke: 'currentColor',
      label: t('learning.pomodoro.modes.long_break'),
      icon: Sparkles,
    },
  };

  const currentTheme = modeColors[mode];
  const ModeIcon = currentTheme.icon;

  return (
    <div className="rounded-3xl border border-neutral-200 dark:border-neutral-800/80 bg-card p-6 md:p-8 shadow-xs space-y-6">
      {/* Top Mode Selectors & Settings Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800 pb-5">
        <div className="flex items-center gap-2">
          {(['focus', 'short_break', 'long_break'] as TimerMode[]).map((m) => (
            <button
              key={m}
              onClick={() => switchMode(m)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                mode === m
                  ? `${modeColors[m].bg} border shadow-xs`
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-foreground hover:bg-neutral-50 dark:bg-neutral-800/30'
              }`}
            >
              {modeColors[m].label}
            </button>
          ))}
        </div>

        <button
          onClick={() => setShowSettings(!showSettings)}
          title={t('learning.pomodoro.configureTitle')}
          className="flex items-center gap-1.5 rounded-xl border border-neutral-200 dark:border-neutral-800 p-2 text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:bg-neutral-800/30 transition"
        >
          <Settings className="h-4 w-4" />
          <span className="hidden sm:inline">{t('learning.pomodoro.settings')}</span>
        </button>
      </div>

      {/* Settings Panel */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden rounded-2xl bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200 dark:border-neutral-800/70 p-4 text-xs space-y-3"
          >
            <div className="font-bold text-foreground">{t('learning.pomodoro.customDurations')}</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400">{t('learning.pomodoro.focusDuration')}</label>
                <input
                  type="number"
                  min="5"
                  max="90"
                  value={focusDuration}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10) || 25;
                    setFocusDuration(v);
                    if (mode === 'focus') setTimeLeft(v * 60);
                  }}
                  className="mt-1 w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-surface px-3 py-1.5 font-bold text-foreground"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400">{t('learning.pomodoro.shortBreak')}</label>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={shortBreakDuration}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10) || 5;
                    setShortBreakDuration(v);
                    if (mode === 'short_break') setTimeLeft(v * 60);
                  }}
                  className="mt-1 w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-surface px-3 py-1.5 font-bold text-foreground"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400">{t('learning.pomodoro.longBreak')}</label>
                <input
                  type="number"
                  min="5"
                  max="60"
                  value={longBreakDuration}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10) || 15;
                    setLongBreakDuration(v);
                    if (mode === 'long_break') setTimeLeft(v * 60);
                  }}
                  className="mt-1 w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-surface px-3 py-1.5 font-bold text-foreground"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Completion Toast Notification */}
      <AnimatePresence>
        {completedMessage && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex items-center justify-between p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span className="font-semibold">{completedMessage}</span>
            </div>
            <button
              onClick={() => setCompletedMessage(null)}
              className="text-xs text-emerald-700 hover:text-emerald-900 font-bold"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Course & Topic Association */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
            {t('learning.pomodoro.associateCourse')}
          </label>
          <select
            value={selectedCourseId ?? ''}
            onChange={(e) => setSelectedCourseId(e.target.value ? Number(e.target.value) : undefined)}
            className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-surface px-3 py-2 text-xs font-medium text-foreground shadow-xs focus:border-neutral-900 dark:focus:border-white focus:outline-hidden"
          >
            <option value="">{t('learning.pomodoro.noCourse')}</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
            {t('learning.pomodoro.topicLabel')}
          </label>
          <input
            type="text"
            placeholder={t('learning.pomodoro.topicPlaceholder')}
            value={sessionTopic}
            onChange={(e) => setSessionTopic(e.target.value)}
            className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-surface px-3 py-2 text-xs text-foreground placeholder:text-neutral-400 dark:placeholder:text-neutral-500 shadow-xs focus:border-neutral-900 dark:focus:border-white focus:outline-hidden"
          />
        </div>
      </div>

      {/* Main Circular Countdown Display */}
      <div className="flex flex-col items-center justify-center py-6">
        <div className="relative flex h-64 w-64 items-center justify-center">
          {/* Background circle */}
          <svg className="h-full w-full -rotate-90 transform" viewBox="0 0 100 100">
            <circle
              cx="50"
              cy="50"
              r="44"
              className="stroke-neutral-200 dark:stroke-neutral-700"
              strokeWidth="6"
              fill="transparent"
            />
            {/* Animated progress circle */}
            <motion.circle
              cx="50"
              cy="50"
              r="44"
              stroke={currentTheme.stroke}
              strokeWidth="6"
              strokeDasharray="276.46"
              strokeDashoffset={276.46 * (1 - progressRatio)}
              strokeLinecap="round"
              fill="transparent"
              transition={{ duration: 0.5, ease: 'linear' }}
            />
          </svg>

          {/* Center Time & Status */}
          <div className="absolute flex flex-col items-center text-center">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              <ModeIcon className="h-4 w-4" style={{ color: currentTheme.stroke }} />
              <span>{currentTheme.label}</span>
            </div>

            <motion.span
              key={formattedTime}
              initial={{ scale: 0.98 }}
              animate={{ scale: 1 }}
              className="mt-1 font-mono text-5xl font-black tracking-tight text-foreground"
            >
              {formattedTime}
            </motion.span>

            <span className="mt-1 text-[11px] font-semibold text-neutral-400 dark:text-neutral-500">
              {isActive ? t('learning.pomodoro.inSession') : t('learning.pomodoro.paused')}
            </span>
          </div>
        </div>

        {/* Playback Controls */}
        <div className="mt-6 flex items-center gap-3">
          <Button
            variant="outline"
            size="md"
            onClick={handleReset}
            title={t('learning.pomodoro.resetTitle')}
            className="rounded-2xl"
          >
            <RotateCcw className="h-4 w-4" />
          </Button>

          <Button
            size="lg"
            onClick={handleTogglePlay}
            className={`min-w-36 rounded-2xl px-6 font-bold shadow-xs ${
              isActive ? 'bg-amber-600 hover:bg-amber-700 text-white' : 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90'
            }`}
          >
            {isActive ? (
              <>
                <Pause className="h-4 w-4 me-2" />
                {t('learning.pomodoro.pause')}
              </>
            ) : (
              <>
                <Play className="h-4 w-4 me-2" />
                {timeLeft === totalDuration ? t('learning.pomodoro.startFocus') : t('learning.pomodoro.resume')}
              </>
            )}
          </Button>

          <Button
            variant="outline"
            size="md"
            onClick={handleSkip}
            title={t('learning.pomodoro.skipTitle')}
            className="rounded-2xl"
          >
            <SkipForward className="h-4 w-4 rtl:rotate-180" />
          </Button>
        </div>
      </div>

      {/* Focus Session Counter & Analytics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-neutral-200 dark:border-neutral-800 pt-5 text-center">
        <div className="p-3 rounded-2xl bg-neutral-50 dark:bg-neutral-800/30">
          <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">{t('learning.pomodoro.pomodorosDone')}</p>
          <p className="text-xl font-bold text-foreground">{formatAppNumber(completedSessionsCount)}</p>
        </div>
        <div className="p-3 rounded-2xl bg-neutral-50 dark:bg-neutral-800/30">
          <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">{t('learning.pomodoro.totalFocusedTime')}</p>
          <p className="text-xl font-bold text-foreground">{t('learning.pomodoro.totalFocusedMinutes', { minutes: formatAppNumber(completedSessionsCount * focusDuration) })}</p>
        </div>
        <div className="p-3 rounded-2xl bg-neutral-50 dark:bg-neutral-800/30">
          <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">{t('learning.pomodoro.nextLongRestIn')}</p>
          <p className="text-xl font-bold text-foreground">
            {t('learning.pomodoro.sessionsRemaining', {
              count: 4 - (completedSessionsCount % 4 === 0 && completedSessionsCount > 0 ? 4 : completedSessionsCount % 4),
            })}
          </p>
        </div>
      </div>
    </div>
  );
}

