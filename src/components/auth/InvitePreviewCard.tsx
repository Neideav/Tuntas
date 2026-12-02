'use client';

import React from 'react';
import Link from 'next/link';
import { Shield, Clock, Users, ArrowRight, LogIn } from 'lucide-react';
import { useTranslation, Trans } from 'react-i18next';
import { formatAppDate } from '@/lib/locale';

export interface InvitePreviewData {
  project_title: string;
  project_description?: string;
  inviter_name: string;
  role_name: string;
  expires_at: string | null;
  max_uses: number | null;
  current_uses: number;
}

interface InvitePreviewCardProps {
  preview: InvitePreviewData;
  isLoggedIn: boolean;
  submitting: boolean;
  onJoin: () => void;
  actionLabel: string;
  actionClassName?: string;
  redirectPath: string;
  authPromptText: string;
  footerHint?: string;
}

export function InvitePreviewCard({
  preview,
  isLoggedIn,
  submitting,
  onJoin,
  actionLabel,
  actionClassName = 'bg-primary hover:bg-primary/90 text-primary-foreground',
  redirectPath,
  authPromptText,
  footerHint,
}: InvitePreviewCardProps) {
  const { t } = useTranslation();
  const encodedRedirect = encodeURIComponent(redirectPath);

  return (
    <div className="space-y-4 text-start">
      <div className="rounded-2xl border border-border bg-neutral-50/50 dark:bg-neutral-900/50 p-4 space-y-3">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
            {preview.project_title.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-bold text-sm text-foreground truncate">{preview.project_title}</h3>
            <p className="text-[11px] text-muted-foreground">
              <Trans
                i18nKey="invite.invitedBy"
                values={{ name: preview.inviter_name }}
                components={{ strong: <span className="font-semibold text-foreground" /> }}
              />
            </p>
          </div>
        </div>

        {preview.project_description && (
          <p className="text-xs text-muted-foreground line-clamp-2">{preview.project_description}</p>
        )}

        <div className="pt-2 border-t border-border/60 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium">
            <Shield className="h-3 w-3" />
            {t('invite.roleLabel', { role: preview.role_name })}
          </span>

          {preview.expires_at && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium">
              <Clock className="h-3 w-3" />
              {t('invite.validUntil', { date: formatAppDate(preview.expires_at) })}
            </span>
          )}

          {typeof preview.max_uses === 'number' && preview.max_uses > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-neutral-500/10 text-neutral-600 dark:text-neutral-400 font-medium">
              <Users className="h-3 w-3" />
              {t('invite.usesCount', { current: preview.current_uses, max: preview.max_uses })}
            </span>
          )}
        </div>
      </div>

      {isLoggedIn ? (
        <div className="space-y-3 text-center">
          <button
            type="button"
            disabled={submitting}
            onClick={onJoin}
            className={`w-full h-12 rounded-full active:scale-[0.99] text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${actionClassName}`}
          >
            {submitting ? (
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              <>
                <span>{actionLabel}</span>
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </>
            )}
          </button>
          {footerHint && <p className="text-[11px] text-muted-foreground">{footerHint}</p>}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-neutral-900 border border-border text-xs text-muted-foreground space-y-1">
            <p className="font-bold text-foreground">{t('invite.signInRequired')}</p>
            <p className="text-[11px]">{authPromptText}</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Link
              href={`/login?redirect=${encodedRedirect}`}
              className="h-11 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              <span>{t('auth.signIn')}</span>
            </Link>
            <Link
              href={`/register?redirect=${encodedRedirect}`}
              className="h-11 rounded-full border border-border hover:bg-neutral-100 dark:hover:bg-neutral-800 text-foreground text-xs font-bold flex items-center justify-center transition cursor-pointer"
            >
              <span>{t('auth.signUp')}</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
