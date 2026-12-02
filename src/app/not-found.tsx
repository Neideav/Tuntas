'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function NotFound() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md bg-card p-8 rounded-2xl border border-border shadow-sm space-y-4">
        <span className="text-4xl font-extrabold text-foreground">404</span>
        <h1 className="text-xl font-bold text-foreground">{t('ui.notFound.title')}</h1>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          {t('ui.notFound.description')}
        </p>
        <div className="pt-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 text-xs font-semibold transition shadow-xs"
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            {t('ui.notFound.backToDashboard')}
          </Link>
        </div>
      </div>
    </div>
  );
}

