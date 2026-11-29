import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-800/30 flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md bg-white p-8 rounded-2xl border border-neutral-200 dark:border-neutral-800/80 shadow-sm space-y-4">
        <span className="text-4xl font-extrabold text-neutral-900 dark:text-white">404</span>
        <h1 className="text-xl font-bold text-foreground">Page Not Found</h1>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          The requested page or resource could not be found. Please check the URL or navigate back to your workspace.
        </p>
        <div className="pt-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#19191D] hover:bg-black active:bg-[#111113] text-white text-xs font-semibold transition shadow-xs hover:shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

