'use client';

import React from 'react';
import { BookOpen, CheckSquare, Flame, GraduationCap, Keyboard } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HelpModal({ isOpen, onClose }: HelpModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Tuntas Help & Knowledge Base"
      description="Quick reference guide and navigation tips for your productivity workspace."
      maxWidth="2xl"
      footer={
        <div className="w-full flex items-center justify-between text-xs">
          <span className="text-text-secondary">Tuntas Platform Version 2.0.0</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold hover:opacity-90 transition cursor-pointer"
          >
            Got it
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="rounded-xl border border-border bg-surface p-4 space-y-2">
            <div className="flex items-center gap-2 font-bold text-foreground">
              <CheckSquare className="h-4 w-4 text-foreground" />
              <span>Tasks & Kanban</span>
            </div>
            <p className="text-text-secondary leading-relaxed">
              Organize items across To-Do, In Progress, In Review, and Completed columns. Manage subtasks, tags, and category filters.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 space-y-2">
            <div className="flex items-center gap-2 font-bold text-foreground">
              <Flame className="h-4 w-4 text-amber-500" />
              <span>Habit Streak & Freeze</span>
            </div>
            <p className="text-text-secondary leading-relaxed">
              Check in daily to build consistency. When a day is missed, apply a Freeze Token to safeguard your active streak count.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 space-y-2">
            <div className="flex items-center gap-2 font-bold text-foreground">
              <BookOpen className="h-4 w-4 text-emerald-600" />
              <span>Learning & Pomodoro</span>
            </div>
            <p className="text-text-secondary leading-relaxed">
              Structured courses with modules and lessons. Use the integrated Pomodoro focus timer to record dedicated study sessions.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 space-y-2">
            <div className="flex items-center gap-2 font-bold text-foreground">
              <GraduationCap className="h-4 w-4 text-foreground" />
              <span>Dedicated Examinations</span>
            </div>
            <p className="text-text-secondary leading-relaxed">
              Secure anti-leak assessment engine with real-time answer sync, integrity tracking, automated grading, and instructor queues.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-foreground">
            <Keyboard className="h-4 w-4 text-text-secondary" />
            <span>Keyboard & Navigation Shortcuts</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center justify-between p-2 rounded-lg bg-surface-elevated border border-border">
              <span className="text-text-secondary">Close open modal / drawer</span>
              <kbd className="px-2 py-0.5 rounded bg-surface border border-border text-[10px] font-mono font-bold text-foreground">Esc</kbd>
            </div>
            <div className="flex items-center justify-between p-2 rounded-lg bg-surface-elevated border border-border">
              <span className="text-text-secondary">Toggle Sidebar</span>
              <kbd className="px-2 py-0.5 rounded bg-surface border border-border text-[10px] font-mono font-bold text-foreground">Left Arrow</kbd>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
