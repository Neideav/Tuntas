'use client';

import React, { useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CheckSquare,
  FolderKanban,
  Zap,
  Folder,
  FileText,
  ClipboardCheck,
  Flame,
  Target,
  Sparkles,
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

export function QuickCreateMenu({
  isOpen,
  onClose,
  activeModule,
  activeProjectId,
  onOpenCreateSprint,
  onOpenCreateCategory,
}: QuickCreateMenuProps) {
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

  const items = [
    {
      id: 'task',
      label: 'Tugas Baru',
      desc: 'Tambahkan tugas ke Kanban atau backlog',
      icon: CheckSquare,
      color: 'text-blue-500 bg-blue-500/10',
      action: () =>
        handleAction(
          activeProjectId
            ? `/tasks?action=create&project_id=${activeProjectId}`
            : '/tasks?action=create'
        ),
    },
    {
      id: 'project',
      label: 'Proyek Baru',
      desc: 'Inisialisasi proyek baru dalam workspace',
      icon: FolderKanban,
      color: 'text-emerald-500 bg-emerald-500/10',
      action: () => handleAction('/projects?action=create'),
    },
    {
      id: 'sprint',
      label: 'Sprint / Milestone',
      desc: 'Buat target siklus sprint proyek',
      icon: Zap,
      color: 'text-amber-500 bg-amber-500/10',
      action: () => {
        onClose();
        onOpenCreateSprint();
      },
    },
    {
      id: 'category',
      label: 'Kategori Baru',
      desc: 'Kelompokkan tugas berdasarkan bidang',
      icon: Folder,
      color: 'text-cyan-500 bg-cyan-500/10',
      action: () => {
        onClose();
        onOpenCreateCategory();
      },
    },
    {
      id: 'note',
      label: 'Catatan Dokumen',
      desc: 'Tulis spesifikasi atau dokumentasi',
      icon: FileText,
      color: 'text-purple-500 bg-purple-500/10',
      action: () => handleAction('/notes?action=create'),
    },
    {
      id: 'report',
      label: 'Laporan Progres',
      desc: 'Kirim laporan tugas untuk direview',
      icon: ClipboardCheck,
      color: 'text-rose-500 bg-rose-500/10',
      action: () => handleAction('/reports?action=create'),
    },
  ];

  return (
    <AnimatePresence>
      <motion.div
        ref={menuRef}
        initial={{ opacity: 0, scale: 0.95, y: -6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: -6 }}
        transition={{ duration: 0.15, ease: 'easeOut' }}
        className="absolute top-14 left-2 right-2 z-50 rounded-2xl bg-card border border-border shadow-xl p-2 space-y-1 select-none backdrop-blur-md"
      >
        <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          Quick Actions
        </div>

        <div className="grid grid-cols-1 gap-1">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.action}
                className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800/60 transition text-left cursor-pointer group"
              >
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${item.color} shrink-0 transition-transform group-hover:scale-105`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-foreground leading-snug">
                    {item.label}
                  </div>
                  <div className="text-[10px] text-muted-foreground truncate">
                    {item.desc}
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
