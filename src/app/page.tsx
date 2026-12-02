'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';

export default function HomePage() {
  const router = useRouter();
  const { t } = useTranslation();

  useEffect(() => {
    // Redirect users to the login page on initial load
    router.replace('/login');
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 dark:bg-neutral-800/30">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-900 dark:border-white border-t-transparent" />
        <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
          {t('auth.redirectingToSignIn')}
        </p>
      </div>
    </div>
  );
}

