'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    // Saat membuka web, selalu arahkan pengguna ke halaman login terlebih dahulu
    router.replace('/login');
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 dark:bg-neutral-800/30">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-900 dark:border-white border-t-transparent" />
        <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">Mengarahkan ke halaman login...</p>
      </div>
    </div>
  );
}

