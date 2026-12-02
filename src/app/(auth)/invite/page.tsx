'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'motion/react';
import { KeyRound, Check, AlertCircle, Search } from 'lucide-react';
import { useTranslation, Trans } from 'react-i18next';
import api, { extractApiErrorMessage } from '@/lib/api';
import { showToast } from '@/components/ui/Toast';
import { InvitePreviewCard, type InvitePreviewData } from '@/components/auth';

interface CodePreview extends InvitePreviewData {
  id: number;
  project_id: number;
  invitation_method: 'code';
  code: string;
  role_id: number;
  is_valid: boolean;
  can_join: boolean;
  error_reason: string | null;
}

export default function JoinByCodePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [code, setCode] = useState('');
  const [validating, setValidating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [preview, setPreview] = useState<CodePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  const validateInvitationCode = useCallback(async (codeToValidate: string) => {
    const trimmed = codeToValidate.trim().toUpperCase();
    if (!trimmed) {
      setError(t('invite.codeRequired'));
      return;
    }

    try {
      setValidating(true);
      setError(null);
      setPreview(null);

      const res = await api.post('/invitations/code/validate', { code: trimmed });

      if (res.data?.success) {
        const data = res.data.data;
        const valid = Boolean(data.is_valid ?? data.can_join);
        setPreview({ ...data, is_valid: valid });
        if (!valid) {
          setError(data.error_reason || t('invite.codeCannotBeUsed'));
        }
      }
    } catch (err: unknown) {
      setError(extractApiErrorMessage(err, t('invite.invalidCode')));
    } finally {
      setValidating(false);
    }
  }, [t]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedToken = localStorage.getItem('tuntas_token');
      setIsLoggedIn(!!storedToken);

      // Check URL query param ?code=...
      const params = new URLSearchParams(window.location.search);
      const codeParam = params.get('code');
      if (codeParam) {
        setCode(codeParam.toUpperCase());
        // Automatically validate if code parameter is present
        validateInvitationCode(codeParam.toUpperCase());
      }
    }
  }, [validateInvitationCode]);

  const formatCodeInput = (value: string) => {
    // Keep uppercase alphanumeric and dashes
    const cleaned = value.toUpperCase().replace(/[^A-Z0-9-]/g, '');
    return cleaned;
  };

  const handleJoin = async () => {
    const codeToJoin = preview?.code || code.trim().toUpperCase();
    if (!codeToJoin) return;

    try {
      setJoining(true);
      setError(null);

      const res = await api.post('/invitations/code/join', { code: codeToJoin });

      if (res.data?.success) {
        setSuccess(true);
        const title = res.data.data?.project_title || preview?.project_title || t('invite.projectFallback');
        setProjectName(title);
        showToast(res.data.message || t('invite.joinedSuccessToast'), 'success');
        setTimeout(() => {
          router.push('/projects');
        }, 1500);
      }
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 401 && typeof window !== 'undefined') {
        localStorage.removeItem('tuntas_token');
        localStorage.removeItem('tuntas_user');
        setIsLoggedIn(false);
        setError(t('invite.sessionExpiredForInvite'));
      } else {
        setError(extractApiErrorMessage(err, t('invite.joinFailed')));
      }
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
        className="w-full max-w-md rounded-3xl bg-card p-6 sm:p-8 shadow-xl border border-border text-center space-y-6"
      >
        {/* Header Icon */}
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shadow-xs">
          <KeyRound className="h-8 w-8" />
        </div>

        {/* Title */}
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-foreground">{t('invite.joinWithCodeTitle')}</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t('invite.joinWithCodeSubtitle')}
          </p>
        </div>

        {/* Success State */}
        {success ? (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-5 space-y-2 text-emerald-800 dark:text-emerald-300">
            <Check className="h-8 w-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <h4 className="font-bold text-sm">{t('invite.welcomeAboard')}</h4>
            <p className="text-xs text-muted-foreground">
              <Trans
                i18nKey="invite.joinedMemberNotice"
                values={{ project: projectName }}
                components={{ strong: <strong className="text-foreground" /> }}
              />
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                validateInvitationCode(code);
              }}
              className="space-y-3"
            >
              <div className="relative">
                <input
                  type="text"
                  value={code}
                  maxLength={17}
                  placeholder={t('invite.codePlaceholder')}
                  onChange={(e) => {
                    setCode(formatCodeInput(e.target.value));
                    if (preview) setPreview(null);
                    if (error) setError(null);
                  }}
                  disabled={validating || joining}
                  className="w-full h-13 text-center font-mono text-base font-bold tracking-widest uppercase rounded-2xl bg-neutral-50 dark:bg-neutral-900 border border-border focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-hidden transition px-4 text-foreground placeholder:text-muted-foreground/50 disabled:opacity-50"
                />
              </div>

              {!(preview && preview.is_valid) && (
                <button
                  type="submit"
                  disabled={validating || !code.trim()}
                  className="w-full h-11 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {validating ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                  ) : (
                    <>
                      <Search className="h-4 w-4" />
                      <span>{t('invite.verifyCode')}</span>
                    </>
                  )}
                </button>
              )}
            </form>

            {/* Error Message */}
            {error && (
              <div className="rounded-2xl bg-rose-500/10 border border-rose-500/20 p-3.5 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300 text-start">
                <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {/* Valid Preview Card */}
            {preview && preview.is_valid && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                <InvitePreviewCard
                  preview={preview}
                  isLoggedIn={isLoggedIn}
                  submitting={joining}
                  onJoin={handleJoin}
                  actionLabel={t('invite.joinProjectNow')}
                  actionClassName="bg-blue-600 hover:bg-blue-700 text-white"
                  redirectPath={`/invite?code=${preview.code}`}
                  authPromptText={t('invite.authPromptCode')}
                />
              </motion.div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="pt-2 border-t border-border/60 flex items-center justify-center gap-4 text-xs text-muted-foreground">
          <Link
            href="/dashboard"
            className="hover:text-foreground font-medium transition"
          >
            {t('common.backHome')}
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
