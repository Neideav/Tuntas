'use client';

import React from 'react';
import { BookOpen, CheckSquare, Flame, GraduationCap, Keyboard } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Modal } from '@/components/ui/Modal';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const HELP_FEATURE_CARDS = [
  {
    id: 'tasks',
    icon: CheckSquare,
    iconClassName: 'text-foreground',
    titleKey: 'helpModal.cards.tasks.title',
    descKey: 'helpModal.cards.tasks.desc',
  },
  {
    id: 'habits',
    icon: Flame,
    iconClassName: 'text-amber-500',
    titleKey: 'helpModal.cards.habits.title',
    descKey: 'helpModal.cards.habits.desc',
  },
  {
    id: 'learning',
    icon: BookOpen,
    iconClassName: 'text-emerald-600',
    titleKey: 'helpModal.cards.learning.title',
    descKey: 'helpModal.cards.learning.desc',
  },
  {
    id: 'examinations',
    icon: GraduationCap,
    iconClassName: 'text-foreground',
    titleKey: 'helpModal.cards.examinations.title',
    descKey: 'helpModal.cards.examinations.desc',
  },
] as const;

const HELP_SHORTCUT_ITEMS = [
  {
    id: 'closeModal',
    labelKey: 'helpModal.shortcuts.closeModal',
    keyLabelKey: 'helpModal.shortcuts.escKey',
  },
  {
    id: 'toggleSidebar',
    labelKey: 'helpModal.shortcuts.toggleSidebar',
    keyLabelKey: 'helpModal.shortcuts.leftArrowKey',
  },
] as const;

export function HelpModal({ isOpen, onClose }: HelpModalProps) {
  const { t } = useTranslation();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('helpModal.title')}
      description={t('helpModal.description')}
      maxWidth="2xl"
      footer={
        <div className="w-full flex items-center justify-between text-xs">
          <span className="text-text-secondary">{t('helpModal.version')}</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold hover:opacity-90 transition cursor-pointer"
          >
            {t('helpModal.gotIt')}
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          {HELP_FEATURE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.id} className="rounded-xl border border-border bg-surface p-4 space-y-2">
                <div className="flex items-center gap-2 font-bold text-foreground">
                  <Icon className={`h-4 w-4 ${card.iconClassName}`} />
                  <span>{t(card.titleKey)}</span>
                </div>
                <p className="text-text-secondary leading-relaxed">{t(card.descKey)}</p>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-foreground">
            <Keyboard className="h-4 w-4 text-text-secondary" />
            <span>{t('helpModal.shortcuts.heading')}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {HELP_SHORTCUT_ITEMS.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between p-2 rounded-lg bg-surface-elevated border border-border"
              >
                <span className="text-text-secondary">{t(item.labelKey)}</span>
                <kbd className="px-2 py-0.5 rounded bg-surface border border-border text-[10px] font-mono font-bold text-foreground">
                  {t(item.keyLabelKey)}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
