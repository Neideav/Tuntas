import type { LanguageMode, SupportedLanguage } from '@/lib/i18n/languages';

export type SettingsTabId =
  | 'profile'
  | 'language'
  | 'appearance'
  | 'notifications'
  | 'security'
  | 'workspace'
  | 'privacy'
  | 'about';

export interface SettingsTabItem {
  id: SettingsTabId;
  label: string;
  description: string;
  iconName: string;
  badge?: string;
}

export interface UserProfileData {
  id?: number;
  name: string;
  email: string;
  role?: string;
  timezone: string;
  avatar?: string | null;
  created_at?: string;
}

export interface WorkspacePreferences {
  default_task_view?: 'list' | 'board';
  sidebar_collapsed?: boolean;
  calendar_start_day?: 'monday' | 'sunday';
  date_format?: 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'MM/DD/YYYY';
  time_format?: '24h' | '12h';
  interface_density?: 'comfortable' | 'compact';
  accent_color?: 'sky' | 'indigo' | 'emerald' | 'violet' | 'rose' | 'amber';
  reduced_motion?: boolean;
  language?: SupportedLanguage | null;
  language_mode?: LanguageMode | null;
  quiet_hours_start?: string;
  quiet_hours_end?: string;
  preferred_reminder_time?: string;
  [key: string]: any;
}

export interface NotificationPreferences {
  email_notifications: boolean;
  in_app_notifications: boolean;
  daily_digest: boolean;
  timezone: string;
  task_reminders: boolean;
  project_reminders: boolean;
  habit_reminders: boolean;
  goal_reminders: boolean;
  learning_reminders: boolean;
  exam_reminders: boolean;
  mention_notifications: boolean;
  report_notifications: boolean;
  note_notifications: boolean;
  quiet_hours_enabled?: boolean;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  preferred_reminder_time: string | null;
}

export interface AuthSessionToken {
  id: number;
  name: string;
  last_used_at: string | null;
  created_at: string | null;
  is_current: boolean;
}
