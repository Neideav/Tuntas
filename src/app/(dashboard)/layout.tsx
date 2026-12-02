'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import api, { clearApiCache, type CurrentUser } from '@/lib/api';
import { PrimarySidebar } from '@/components/layout/PrimarySidebar';
import { SecondarySidebar } from '@/components/layout/SecondarySidebar';
import { MobileDrawer } from '@/components/layout/MobileDrawer';
import { Navbar } from '@/components/layout/Navbar';
import { RouteProgressBar } from '@/components/layout/RouteProgressBar';
import { MotionProvider, PageTransition } from '@/components/animations';
import { SidebarProvider, useSidebar } from '@/components/layout/sidebar-context';
import { ToastProvider } from '@/components/ui/Toast';
import { ShieldAlert, ServerCrash, RotateCcw, LogOut } from 'lucide-react';

function DashboardContent({ children }: { children: React.ReactNode }) {
  const { secondaryMode } = useSidebar();
  const pathname = usePathname();

  const paddingStartClass =
    secondaryMode === 'expanded'
      ? 'lg:ps-[316px]'
      : secondaryMode === 'compact'
      ? 'lg:ps-[140px]'
      : 'lg:ps-[76px]';

  return (
    <div
      className={`min-h-screen transition-[padding] duration-200 ease-out ps-0 ${paddingStartClass}`}
    >
      <Navbar />
      <main className="px-3 py-3 sm:px-5 sm:py-5 md:px-8 w-full max-w-full min-w-0">
        <PageTransition key={pathname}>{children}</PageTransition>
      </main>
    </div>
  );
}

type AuthStatus = 'checking' | 'authenticated' | 'unauthenticated' | 'forbidden' | 'server_error';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const [authStatus, setAuthStatus] = useState<AuthStatus>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('tuntas_token') ? 'checking' : 'unauthenticated';
    }
    return 'checking';
  });
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const verifiedTokenRef = useRef<string | null>(null);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('tuntas_token');
    localStorage.removeItem('tuntas_user');
    clearApiCache();
    setAuthStatus('unauthenticated');
    router.replace('/login');
  }, [router]);

  const verifyAuthentication = useCallback(async () => {
    if (typeof window === 'undefined') return;

    const token = localStorage.getItem('tuntas_token');
    if (!token) {
      handleLogout();
      return;
    }

    // Optimization: Skip re-verifying if the same token was already validated in this session
    if (verifiedTokenRef.current === token) {
      setAuthStatus('authenticated');
      return;
    }

    try {
      const res = await api.get('/auth/me');
      if (res.data?.success) {
        if (res.data.data) {
          setCurrentUser(res.data.data);
          localStorage.setItem('tuntas_user', JSON.stringify(res.data.data));
        }
        verifiedTokenRef.current = token;
        setAuthStatus('authenticated');
      } else {
        handleLogout();
      }
    } catch (err: any) {
      const status = err?.response?.status;

      if (status === 401) {
        // Token expired or invalid: perform proper logout
        handleLogout();
      } else if (status === 403) {
        // Forbidden: account disabled or access denied
        setAuthStatus('forbidden');
        setErrorMessage(err?.response?.data?.message || t('layout.accessDeniedDesc'));
      } else if (status >= 500) {
        // Server 5xx: display error view with retry option
        setAuthStatus('server_error');
        setErrorMessage(t('layout.serverError500'));
      } else {
        // Transient network error or timeout: DO NOT delete token!
        // Allow session to continue with cached user data
        if (localStorage.getItem('tuntas_user')) {
          setAuthStatus('authenticated');
        } else {
          setAuthStatus('server_error');
          setErrorMessage(t('layout.connectionLost'));
        }
      }
    }
  }, [handleLogout, t]);

  useEffect(() => {
    verifyAuthentication();
  }, [verifyAuthentication]);

  // Loading State
  if (authStatus === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground select-none">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-3 border-foreground border-t-transparent" />
          <p className="text-xs text-neutral-500 font-medium tracking-wide">
            {t('layout.verifyingSession')}
          </p>
        </div>
      </div>
    );
  }

  // Unauthenticated State (actively redirecting)
  if (authStatus === 'unauthenticated') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground select-none">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-foreground border-t-transparent" />
          <p className="text-xs text-neutral-500 font-medium">
            {t('layout.redirectingToSignIn')}
          </p>
        </div>
      </div>
    );
  }

  // 403 Forbidden Access State
  if (authStatus === 'forbidden') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground p-4">
        <div className="max-w-md w-full p-6 sm:p-8 rounded-3xl bg-card border border-border shadow-xl text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-foreground">{t('layout.accessDeniedTitle')}</h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              {errorMessage || t('layout.accessDeniedFallback')}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={verifyAuthentication}
              className="px-4 py-2 text-xs font-bold rounded-xl border border-border hover:bg-neutral-100 dark:hover:bg-neutral-800 transition flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t('common.retry')}</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 text-xs font-bold rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 transition flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t('layout.signOut')}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 5xx Server Error State
  if (authStatus === 'server_error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground p-4">
        <div className="max-w-md w-full p-6 sm:p-8 rounded-3xl bg-card border border-border shadow-xl text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/60">
            <ServerCrash className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-foreground">{t('layout.temporaryServerError')}</h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              {errorMessage || t('layout.databaseErrorFallback')}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setAuthStatus('checking');
                verifyAuthentication();
              }}
              className="px-5 py-2.5 text-xs font-bold rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 transition flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t('layout.reloadPage')}</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2.5 text-xs font-semibold rounded-xl border border-border hover:bg-neutral-100 dark:hover:bg-neutral-800 transition flex items-center gap-2 cursor-pointer"
            >
              <span>{t('layout.backToSignIn')}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Authenticated Dashboard View
  return (
    <MotionProvider>
      <SidebarProvider initialUser={currentUser}>
        <ToastProvider>
          <RouteProgressBar />
          <div className="min-h-screen bg-background text-foreground theme-transition">
            <div className="hidden lg:contents">
              <PrimarySidebar />
              <SecondarySidebar />
            </div>
            <MobileDrawer />
            <DashboardContent>{children}</DashboardContent>
          </div>
        </ToastProvider>
      </SidebarProvider>
    </MotionProvider>
  );
}
