'use client';

import React, { useState } from 'react';
import { User, Mail, Globe, Clock, Shield, CheckCircle2, AlertCircle, Save, Calendar } from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { showToast } from '@/components/ui/Toast';
import { UserProfileData, WorkspacePreferences } from './types';

interface ProfileSectionProps {
  user: UserProfileData;
  preferences: WorkspacePreferences;
  onUserUpdated: (updatedUser: UserProfileData, updatedPrefs?: WorkspacePreferences) => void;
}

const COMMON_TIMEZONES = [
  { value: 'Asia/Jakarta', label: 'Asia/Jakarta (WIB • UTC+07:00)' },
  { value: 'Asia/Makassar', label: 'Asia/Makassar (WITA • UTC+08:00)' },
  { value: 'Asia/Jayapura', label: 'Asia/Jayapura (WIT • UTC+09:00)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (SGT • UTC+08:00)' },
  { value: 'Asia/Tokyo', label: 'Asia/Tokyo (JST • UTC+09:00)' },
  { value: 'UTC', label: 'UTC (Coordinated Universal Time • UTC+00:00)' },
  { value: 'Europe/London', label: 'Europe/London (GMT/BST • UTC+00:00 / +01:00)' },
  { value: 'America/New_York', label: 'America/New_York (EST/EDT • UTC-05:00 / -04:00)' },
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles (PST/PDT • UTC-08:00 / -07:00)' },
];

export function ProfileSection({ user, preferences, onUserUpdated }: ProfileSectionProps) {
  const [name, setName] = useState(user.name || '');
  const [email, setEmail] = useState(user.email || '');
  const [avatar, setAvatar] = useState(user.avatar || '');
  const [timezone, setTimezone] = useState(user.timezone || 'Asia/Jakarta');
  const [language, setLanguage] = useState<'id' | 'en'>(preferences?.language || 'id');
  
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Derive user initials
  const initials = (name || user.name || 'User')
    .split(' ')
    .slice(0, 2)
    .map((s) => s.charAt(0).toUpperCase())
    .join('');

  const formattedDate = user.created_at
    ? new Date(user.created_at).toLocaleDateString('id-ID', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'Member sejak 2026';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);

    try {
      setSaving(true);
      const res = await api.put('/auth/profile', {
        name,
        email,
        avatar: avatar.trim() || null,
        timezone,
        preferences: {
          ...preferences,
          language,
        },
      });

      if (res.data?.success) {
        const updatedUser: UserProfileData = {
          ...user,
          name,
          email,
          avatar: avatar.trim() || null,
          timezone,
        };

        const updatedPrefs: WorkspacePreferences = {
          ...preferences,
          language,
        };

        // Update localStorage
        if (typeof window !== 'undefined') {
          const stored = localStorage.getItem('tuntas_user');
          if (stored) {
            try {
              const u = JSON.parse(stored);
              localStorage.setItem('tuntas_user', JSON.stringify({ ...u, ...updatedUser }));
            } catch {
              // ignore
            }
          }
          window.dispatchEvent(
            new CustomEvent('tuntas:profile-updated', {
              detail: { name, email, avatar: avatar.trim() || null },
            })
          );
        }

        onUserUpdated(updatedUser, updatedPrefs);
        setStatusMsg('Profil dan preferensi akun berhasil diperbarui.');
        showToast('Profil akun berhasil disimpan', 'success');
        setTimeout(() => setStatusMsg(null), 4000);
      }
    } catch (err: any) {
      const msg = extractApiErrorMessage(err, 'Gagal memperbarui profil akun.');
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Account Overview Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-4">
            {/* Avatar display */}
            <div className="relative group">
              {avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatar}
                  alt={name}
                  className="h-16 w-16 rounded-2xl object-cover ring-2 ring-slate-100 dark:ring-slate-800 shadow-xs"
                  onError={() => setAvatar('')}
                />
              ) : (
                <div className="h-16 w-16 rounded-2xl bg-gradient-to-tr from-sky-600 to-indigo-600 text-white font-bold text-xl flex items-center justify-center shadow-xs select-none">
                  {initials}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                  {name || 'Pengguna Tuntas'}
                </h3>
                <Badge variant={user.role === 'admin' ? 'in_progress' : 'default'} size="sm">
                  {user.role ? user.role.toUpperCase() : 'MEMBER'}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                {email}
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                <Calendar className="h-3 w-3" />
                Terdaftar: {formattedDate}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Sesi Aktif
            </span>
          </div>
        </div>

        {/* Feedback messages */}
        {statusMsg && (
          <div className="mt-4 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-xs font-semibold text-rose-800 dark:text-rose-300 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Edit Form */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Nama Lengkap"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              leftIcon={<User className="h-4 w-4" />}
              required
            />

            <Input
              label="Alamat Email Akun"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@perusahaan.com"
              leftIcon={<Mail className="h-4 w-4" />}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Zona Waktu (IANA)
              </label>
              <div className="relative">
                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                  <Clock className="h-4 w-4" />
                </div>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/10 cursor-pointer"
                >
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Semua jadwal pengingat dan riwayat aktivitas disesuaikan dengan zona waktu ini.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Bahasa Tampilan
              </label>
              <div className="relative">
                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                  <Globe className="h-4 w-4" />
                </div>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'id' | 'en')}
                  className="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/10 cursor-pointer"
                >
                  <option value="id">Bahasa Indonesia</option>
                  <option value="en">English (US)</option>
                </select>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Pilihan bahasa preferensi untuk label dan format tanggal aplikasi.
              </p>
            </div>
          </div>

          <div>
            <Input
              label="URL Foto Profil (Opsional)"
              type="url"
              value={avatar}
              onChange={(e) => setAvatar(e.target.value)}
              placeholder="https://example.com/foto-anda.jpg"
              leftIcon={<Globe className="h-4 w-4" />}
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Kosongkan untuk menggunakan inisial otomatis dari nama Anda.
            </p>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
            <Button
              type="submit"
              loading={saving}
              leftIcon={<Save className="h-4 w-4" />}
            >
              Simpan Perubahan Profil
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
