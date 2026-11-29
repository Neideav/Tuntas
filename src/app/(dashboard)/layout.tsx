'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import api from '@/lib/api';
import { Sidebar } from '@/components/layout/Sidebar';
import { MobileDrawer } from '@/components/layout/MobileDrawer';
import { Navbar } from '@/components/layout/Navbar';
import { RouteProgressBar } from '@/components/layout/RouteProgressBar';
import { MotionProvider, PageTransition } from '@/components/animations';
import { SidebarProvider, useSidebar } from '@/components/layout/sidebar-context';
import { ToastProvider } from '@/components/ui/Toast';

function DashboardContent({ children }: { children: React.ReactNode }) {
  const { isCollapsed } = useSidebar();
  const pathname = usePathname();

  return (
    <div
      className={`min-h-screen transition-[padding] duration-200 ease-out pl-0 ${
        isCollapsed ? 'lg:pl-20' : 'lg:pl-64'
      }`}
    >
      <Navbar />
      <main className="px-3 py-3 sm:px-5 sm:py-5 md:px-8 w-full max-w-full min-w-0">
        <PageTransition key={pathname}>{children}</PageTransition>
      </main>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return !!localStorage.getItem('tuntas_token');
    }
    return false;
  });
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('tuntas_token');
    if (!token) {
      setIsAuthenticated(false);
      router.replace('/login');
      return;
    }

    // Verify validity with backend asynchronously
    api.get('/auth/me')
      .then((res) => {
        if (res.data?.success) {
          setIsAuthenticated(true);
        } else {
          localStorage.removeItem('tuntas_token');
          localStorage.removeItem('tuntas_user');
          setIsAuthenticated(false);
          router.replace('/login');
        }
      })
      .catch((err) => {
        // Only force redirect on definitive 401 unauthenticated response
        if (err?.response?.status === 401) {
          localStorage.removeItem('tuntas_token');
          localStorage.removeItem('tuntas_user');
          setIsAuthenticated(false);
          router.replace('/login');
        }
      });
  }, [router]);

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-foreground border-t-transparent" />
      </div>
    );
  }

  return (
    <MotionProvider>
      <SidebarProvider>
        <ToastProvider>
          <RouteProgressBar />
          <div className="min-h-screen bg-background text-foreground theme-transition">
            <Sidebar />
            <MobileDrawer />
            <DashboardContent>{children}</DashboardContent>
          </div>
        </ToastProvider>
      </SidebarProvider>
    </MotionProvider>
  );
}
