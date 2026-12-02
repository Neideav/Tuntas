'use client';

import React, { useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import {
  CheckSquare,
  FolderKanban,
  Zap,
  Folder,
  FileText,
  ClipboardCheck,
} from 'lucide-react';
import { useRouter } from 'next/navigation';

interface QuickCreateMenuProps {
  isOpen: boolean;
  onClose: () => void;
  activeModule: string;
  activeProjectId?: number | null;
  onOpenCreateSprint: () => void;
  onOpenCreateCategory: () => void;
}

const QUICK_CREATE_ITEMS = [
  {
    id: 'task',
    labelKey: 'quickCreate.items.task.label',
    descKey: 'quickCreate.items.task.desc',
    icon: CheckSquare,
    color: 'text-blue-500 bg-blue-500/10',
  },
  {
    id: 'project',
    labelKey: 'quickCreate.items.project.label',
    descKey: 'quickCreate.items.project.desc',
    icon: FolderKanban,
    color: 'text-emerald-500 bg-emerald-500/10',
  },
  {
    id: 'sprint',
    labelKey: 'quickCreate.items.sprint.label',
    descKey: 'quickCreate.items.sprint.desc',
    icon: Zap,
    color: 'text-amber-500 bg-amber-500/10',
  },
  {
    id: 'category',
    labelKey: 'quickCreate.items.category.label',
    descKey: 'quickCreate.items.category.desc',
    icon: Folder,
    color: 'text-cyan-500 bg-cyan-500/10',
  },
  {
    id: 'note',
    labelKey: 'quickCreate.items.note.label',
    descKey: 'quickCreate.items.note.desc',
    icon: FileText,
    color: 'text-purple-500 bg-purple-500/10',
  },
  {
    id: 'report',
    labelKey: 'quickCreate.items.report.label',
    descKey: 'quickCreate.items.report.desc',
    icon: ClipboardCheck,
    color: 'text-rose-500 bg-rose-500/10',
  },
] as const;

export function QuickCreateMenu({
  isOpen,
  onClose,
  activeModule,
  activeProjectId,
  onOpenCreateSprint,
  onOpenCreateCategory,
}: QuickCreateMenuProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleAction = (route: string) => {
    onClose();
    router.push(route);
  };

  const handleItemClick = (id: (typeof QUICK_CREATE_ITEMS)[number]['id']) => {
    switch (id) {
      case 'task':
        handleAction(
          activeProjectId
            ? `/tasks?action=create&project_id=${activeProjectId}`
            : '/tasks?action=create'
        );
        break;
      case 'project':
        handleAction('/projects?action=create');
        break;
      case 'sprint':
        onClose();
        onOpenCreateSprint();
        break;
      case 'category':
        onClose();
        onOpenCreateCategory();
        break;
      case 'note':
        handleAction('/notes?action=create');
        break;
      case 'report':
        handleAction('/reports?action=create');
        break;
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        ref={menuRef}
        initial={{ opacity: 0, scale: 0.95, y: -6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: -6 }}
        transition={{ duration: 0.15, ease: 'easeOut' }}
        className="absolute top-14 start-2 end-2 z-50 rounded-2xl bg-card border border-border shadow-xl p-2 space-y-1 select-none backdrop-blur-md"
      >
        <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          {t('quickCreate.heading')}
        </div>

        <div className="grid grid-cols-1 gap-1">
          {QUICK_CREATE_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleItemClick(item.id)}
                className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800/60 transition text-start cursor-pointer group"
              >
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${item.color} shrink-0 transition-transform group-hover:scale-105`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-foreground leading-snug">
                    {t(item.labelKey)}
                  </div>
                  <div className="text-[10px] text-muted-foreground truncate">
                    {t(item.descKey)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

export default QuickCreateMenu;
