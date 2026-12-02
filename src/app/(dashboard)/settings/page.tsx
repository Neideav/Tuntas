'use client';

import React, { Suspense, useEffect, useState, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { Settings } from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { showToast } from '@/components/ui/Toast';
import { SettingsNav } from '@/components/settings/SettingsNav';
import { ProfileSection } from '@/components/settings/ProfileSection';
import { LanguageSection } from '@/components/settings/LanguageSection';
import { AppearanceSection } from '@/components/settings/AppearanceSection';
import { NotificationSection } from '@/components/settings/NotificationSection';
import { SecuritySection } from '@/components/settings/SecuritySection';
import { WorkspaceSection } from '@/components/settings/WorkspaceSection';
import { DataPrivacySection } from '@/components/settings/DataPrivacySection';
import { AboutSection } from '@/components/settings/AboutSection';
import { useI18n } from '@/components/i18n/I18nProvider';
import { useTranslation } from 'react-i18next';
import {
  SettingsTabId,
  UserProfileData,
  WorkspacePreferences,
} from '@/components/settings/types';

const VALID_TABS: SettingsTabId[] = [
  'profile',
  'language',
  'appearance',
  'notifications',
  'security',
  'workspace',
  'privacy',
  'about',
];

function SettingsContent() {
  const { t } = useTranslation();
  const { syncFromServerPreferences } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();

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
    language: null,
    language_mode: 'auto',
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
        if (s.preferences && typeof s.preferences === 'object') {
          setPreferences((prev) => ({
            ...prev,
            ...s.preferences,
          }));
          await syncFromServerPreferences(s.preferences);
        }
      }
    } catch (err) {
      console.error('Failed to load settings data:', err);
      showToast(extractApiErrorMessage(err, t('settings.loadError')), 'error');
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
      <div className="bg-card p-6 rounded-2xl border border-border shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white border border-border">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground tracking-tight">
                {t('settings.page.title')}
              </h1>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                {t('settings.page.subtitle')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-border">
              {t('settings.page.timezoneBadge', { timezone: user.timezone || 'Asia/Jakarta' })}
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
            <div className="bg-card rounded-2xl border border-border p-8 shadow-xs space-y-4 animate-pulse">
              <div className="h-6 w-1/3 bg-neutral-200 dark:bg-neutral-800 rounded-lg" />
              <div className="h-4 w-1/2 bg-neutral-100 dark:bg-neutral-800/60 rounded-lg" />
              <div className="pt-4 space-y-3">
                <div className="h-10 w-full bg-neutral-100 dark:bg-neutral-800/40 rounded-xl" />
                <div className="h-10 w-full bg-neutral-100 dark:bg-neutral-800/40 rounded-xl" />
                <div className="h-10 w-full bg-neutral-100 dark:bg-neutral-800/40 rounded-xl" />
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

                {activeTab === 'language' && (
                  <LanguageSection
                    preferences={preferences}
                    onPreferencesUpdated={handlePreferencesUpdated}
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
  const { t } = useTranslation();
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto p-8 text-center text-xs text-neutral-500 dark:text-neutral-400 animate-pulse">
          {t('settings.page.loading')}
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
