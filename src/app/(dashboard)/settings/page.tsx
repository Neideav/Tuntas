'use client';

import React, { Suspense, useEffect, useState, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { Settings, Shield, Sliders } from 'lucide-react';
import api from '@/lib/api';
import { useTheme, type Theme } from '@/components/theme/ThemeProvider';
import { SettingsNav } from '@/components/settings/SettingsNav';
import { ProfileSection } from '@/components/settings/ProfileSection';
import { AppearanceSection } from '@/components/settings/AppearanceSection';
import { NotificationSection } from '@/components/settings/NotificationSection';
import { SecuritySection } from '@/components/settings/SecuritySection';
import { WorkspaceSection } from '@/components/settings/WorkspaceSection';
import { DataPrivacySection } from '@/components/settings/DataPrivacySection';
import { AboutSection } from '@/components/settings/AboutSection';
import {
  SettingsTabId,
  UserProfileData,
  WorkspacePreferences,
} from '@/components/settings/types';

const VALID_TABS: SettingsTabId[] = [
  'profile',
  'appearance',
  'notifications',
  'security',
  'workspace',
  'privacy',
  'about',
];

function SettingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setTheme } = useTheme();

  const tabParam = searchParams.get('tab') as SettingsTabId | null;
  const initialTab: SettingsTabId =
    tabParam && VALID_TABS.includes(tabParam) ? tabParam : 'profile';

  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  const [loading, setLoading] = useState(true);

  const [user, setUser] = useState<UserProfileData>({
    name: '',
    email: '',
    timezone: 'Asia/Jakarta',
  });

  const [preferences, setPreferences] = useState<WorkspacePreferences>({
    default_task_view: 'list',
    sidebar_collapsed: false,
    calendar_start_day: 'monday',
    date_format: 'DD/MM/YYYY',
    time_format: '24h',
    interface_density: 'comfortable',
    accent_color: 'sky',
    reduced_motion: false,
    language: 'id',
  });

  // Sync tab with URL
  useEffect(() => {
    if (tabParam && VALID_TABS.includes(tabParam) && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [tabParam, activeTab]);

  const handleSelectTab = useCallback(
    (tab: SettingsTabId) => {
      setActiveTab(tab);
      const params = new URLSearchParams(searchParams.toString());
      params.set('tab', tab);
      router.replace(`/settings?${params.toString()}`, { scroll: false });
    },
    [router, searchParams]
  );

  useEffect(() => {
    fetchSettingsData();
  }, []);

  const fetchSettingsData = async () => {
    try {
      setLoading(true);
      const [userRes, settingsRes] = await Promise.all([
        api.get('/auth/me'),
        api.get('/settings'),
      ]);

      if (userRes.data?.success && userRes.data.data) {
        const u = userRes.data.data;
        setUser({
          id: u.id,
          name: u.name || '',
          email: u.email || '',
          role: u.role || 'member',
          timezone: u.timezone || 'Asia/Jakarta',
          avatar: u.avatar || null,
          created_at: u.created_at,
        });
      }

      if (settingsRes.data?.success && settingsRes.data.data) {
        const s = settingsRes.data.data;
        if (s.theme) {
          setTheme(s.theme as Theme);
        }
        if (s.preferences && typeof s.preferences === 'object') {
          setPreferences((prev) => ({
            ...prev,
            ...s.preferences,
          }));
        }
      }
    } catch (err) {
      console.error('Failed to load settings data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleUserUpdated = (
    updatedUser: UserProfileData,
    updatedPrefs?: WorkspacePreferences
  ) => {
    setUser(updatedUser);
    if (updatedPrefs) {
      setPreferences(updatedPrefs);
    }
  };

  const handlePreferencesUpdated = (updatedPrefs: WorkspacePreferences) => {
    setPreferences(updatedPrefs);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Top Header Card */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border border-sky-100 dark:border-sky-800">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                Pusat Pengaturan (Settings Center)
              </h1>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Kelola profil, keamanan, notifikasi, tema antarmuka, dan preferensi ruang kerja Tuntas.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700">
              Zona Waktu: {user.timezone || 'Asia/Jakarta'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Grid: Navigation + Active Section */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Navigation Sidebar */}
        <div className="md:col-span-4 lg:col-span-3 sticky top-4">
          <SettingsNav activeTab={activeTab} onSelectTab={handleSelectTab} />
        </div>

        {/* Tab Content Panel */}
        <main className="md:col-span-8 lg:col-span-9 min-w-0">
          {loading ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-8 shadow-xs space-y-4 animate-pulse">
              <div className="h-6 w-1/3 bg-slate-200 dark:bg-slate-800 rounded-lg" />
              <div className="h-4 w-1/2 bg-slate-100 dark:bg-slate-800/60 rounded-lg" />
              <div className="pt-4 space-y-3">
                <div className="h-10 w-full bg-slate-100 dark:bg-slate-800/40 rounded-xl" />
                <div className="h-10 w-full bg-slate-100 dark:bg-slate-800/40 rounded-xl" />
                <div className="h-10 w-full bg-slate-100 dark:bg-slate-800/40 rounded-xl" />
              </div>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                {activeTab === 'profile' && (
                  <ProfileSection
                    user={user}
                    preferences={preferences}
                    onUserUpdated={handleUserUpdated}
                  />
                )}

                {activeTab === 'appearance' && (
                  <AppearanceSection
                    preferences={preferences}
                    onPreferencesUpdated={handlePreferencesUpdated}
                  />
                )}

                {activeTab === 'notifications' && (
                  <NotificationSection userTimezone={user.timezone} />
                )}

                {activeTab === 'security' && <SecuritySection />}

                {activeTab === 'workspace' && (
                  <WorkspaceSection
                    preferences={preferences}
                    onPreferencesUpdated={handlePreferencesUpdated}
                  />
                )}

                {activeTab === 'privacy' && <DataPrivacySection />}

                {activeTab === 'about' && <AboutSection />}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto p-8 text-center text-xs text-slate-500 animate-pulse">
          Memuat Pusat Pengaturan...
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
