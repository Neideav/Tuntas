'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation, Trans } from 'react-i18next';
import {
  X,
  Mail,
  Link as LinkIcon,
  Hash,
  Copy,
  Check,
  Share2,
  Trash2,
  RefreshCw,
  Send,
  ChevronDown,
  ExternalLink,
} from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { showToast } from '@/components/ui/Toast';

interface InviteModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ProjectOption {
  id: number;
  title: string;
  color?: string;
}

interface ProjectRoleOption {
  id: number;
  name: string;
  slug: string;
}

interface InvitationRecord {
  id: number;
  invitation_method: 'email' | 'link' | 'code';
  email: string | null;
  code: string | null;
  token: string;
  role: string;
  project_role?: { name: string };
  max_uses: number;
  current_uses: number;
  status: string;
  expires_at: string | null;
  created_at: string;
  inviter?: { name: string; email: string };
}

type TabType = 'email' | 'link' | 'code';

export function InviteModal({ isOpen, onClose }: InviteModalProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabType>('link');
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | string>('');
  const [availableRoles, setAvailableRoles] = useState<ProjectRoleOption[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number | string>('');

  // Tab 1: Email state
  const [emailInput, setEmailInput] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);

  // Tab 2: Link state
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [linkExpirationDays, setLinkExpirationDays] = useState<number>(7);
  const [linkMaxUses, setLinkMaxUses] = useState<number>(10);
  const [linkRole, setLinkRole] = useState<string>('member');
  const [linkUsesCount, setLinkUsesCount] = useState<number>(0);
  const [generatingLink, setGeneratingLink] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Tab 3: Code state
  const [invitationCode, setInvitationCode] = useState<string | null>(null);
  const [codeExpirationDays, setCodeExpirationDays] = useState<number>(7);
  const [codeMaxUses, setCodeMaxUses] = useState<number>(10);
  const [codeRole, setCodeRole] = useState<string>('member');
  const [codeUsesCount, setCodeUsesCount] = useState<number>(0);
  const [generatingCode, setGeneratingCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Invitation Management List state
  const [invitationsList, setInvitationsList] = useState<InvitationRecord[]>([]);
  const [loadingInvitations, setLoadingInvitations] = useState(false);
  const [showManageSection, setShowManageSection] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Load user projects (stable callback without selectedProjectId dep)
  const loadProjects = useCallback(async () => {
    try {
      const res = await api.get('/projects');
      if (res.data?.success) {
        const list: ProjectOption[] = res.data.data || [];
        setProjects(list);
        if (list.length > 0) {
          setSelectedProjectId((prev) => prev || list[0].id);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  // Load project invitations & roles whenever selectedProjectId changes (without selectedRoleId dep)
  const loadProjectData = useCallback(async (projId: number | string) => {
    if (!projId) return;

    setLoadingInvitations(true);
    try {
      const [invRes, rolesRes] = await Promise.allSettled([
        api.get(`/projects/${projId}/invitations`),
        api.get(`/projects/${projId}/roles`),
      ]);

      if (invRes.status === 'fulfilled' && invRes.value.data?.success) {
        const records: InvitationRecord[] = invRes.value.data.data || [];
        setInvitationsList(records);

        // Find existing active link if available
        const activeLink = records.find(
          (inv) => inv.invitation_method === 'link' && inv.status === 'pending'
        );
        if (activeLink) {
          setLinkToken(activeLink.token);
          setLinkMaxUses(activeLink.max_uses);
          setLinkUsesCount(activeLink.current_uses);
          setLinkRole(activeLink.role);
        } else {
          setLinkToken(null);
        }

        // Find existing active code if available
        const activeCode = records.find(
          (inv) => inv.invitation_method === 'code' && inv.status === 'pending'
        );
        if (activeCode) {
          setInvitationCode(activeCode.code);
          setCodeMaxUses(activeCode.max_uses);
          setCodeUsesCount(activeCode.current_uses);
          setCodeRole(activeCode.role);
        } else {
          setInvitationCode(null);
        }
      }

      if (rolesRes.status === 'fulfilled' && rolesRes.value.data?.success) {
        const rawData = rolesRes.value.data.data;
        const rList: ProjectRoleOption[] = Array.isArray(rawData)
          ? rawData
          : Array.isArray(rawData?.roles)
          ? rawData.roles
          : [];
        const assignableRoles = rList.filter((r) => r.slug !== 'owner');
        setAvailableRoles(assignableRoles);
        if (assignableRoles.length > 0) {
          const defaultRole = assignableRoles.find((r) => r.slug === 'member') || assignableRoles[0];
          setSelectedRoleId((prev) => prev || defaultRole.id);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoadingInvitations(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';
    loadProjects();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, loadProjects]);

  useEffect(() => {
    if (isOpen && selectedProjectId) {
      loadProjectData(selectedProjectId);
    }
  }, [isOpen, selectedProjectId, loadProjectData]);

  if (!isOpen) return null;

  // Base URL for invite links
  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'https://tuntas.app';
  const fullInviteUrl = linkToken ? `${originUrl}/invite/${linkToken}` : '';

  // Copy Link Handler
  const handleCopyLink = async () => {
    if (!fullInviteUrl) return;
    try {
      await navigator.clipboard.writeText(fullInviteUrl);
      setCopiedLink(true);
      showToast(t('inviteModal.toasts.linkCopied'), 'success');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast(t('inviteModal.toasts.linkCopyFailed'), 'error');
    }
  };

  // Web Share API Handler
  const handleShareLink = async () => {
    if (!fullInviteUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: t('inviteModal.link.shareNativeTitle'),
          text: t('inviteModal.link.shareNativeText'),
          url: fullInviteUrl,
        });
      } catch {
        // user cancelled share
      }
    } else {
      handleCopyLink();
    }
  };

  // Generate / Regenerate Link
  const handleGenerateLink = async () => {
    if (!selectedProjectId) return;
    setGeneratingLink(true);
    try {
      const res = await api.post(`/projects/${selectedProjectId}/invitations/link`, {
        role: linkRole,
        expires_in_days: linkExpirationDays,
        max_uses: linkMaxUses,
      });

      if (res.data?.success) {
        const inv = res.data.data?.invitation;
        setLinkToken(inv.token);
        setLinkUsesCount(0);
        showToast(t('inviteModal.toasts.linkCreated'), 'success');
        loadProjectData(selectedProjectId);
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('inviteModal.toasts.linkGenerateFailed')), 'error');
    } finally {
      setGeneratingLink(false);
    }
  };

  // Copy Code Handler
  const handleCopyCode = async () => {
    if (!invitationCode) return;
    try {
      await navigator.clipboard.writeText(invitationCode);
      setCopiedCode(true);
      showToast(t('inviteModal.toasts.codeCopied'), 'success');
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      showToast(t('inviteModal.toasts.codeCopyFailed'), 'error');
    }
  };

  // Generate / Regenerate Code
  const handleGenerateCode = async () => {
    if (!selectedProjectId) return;
    setGeneratingCode(true);
    try {
      const res = await api.post(`/projects/${selectedProjectId}/invitations/code`, {
        role: codeRole,
        expires_in_days: codeExpirationDays,
        max_uses: codeMaxUses,
      });

      if (res.data?.success) {
        const inv = res.data.data?.invitation;
        setInvitationCode(inv.code);
        setCodeUsesCount(0);
        showToast(t('inviteModal.toasts.codeCreated'), 'success');
        loadProjectData(selectedProjectId);
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('inviteModal.toasts.codeGenerateFailed')), 'error');
    } finally {
      setGeneratingCode(false);
    }
  };

  // Send Email Invites
  const handleSendEmailInvites = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId) {
      showToast(t('inviteModal.toasts.selectProjectFirst'), 'error');
      return;
    }
    if (!emailInput.trim()) {
      showToast(t('inviteModal.toasts.enterEmailFirst'), 'error');
      return;
    }

    setSendingEmail(true);
    try {
      const numericRoleId = Number(selectedRoleId);
      const res = await api.post(`/projects/${selectedProjectId}/invitations`, {
        emails: emailInput.trim(),
        ...(numericRoleId > 0 ? { role_id: numericRoleId } : { role: String(selectedRoleId || 'member') }),
        message: emailMessage.trim() || undefined,
      });

      if (res.data?.success) {
        showToast(res.data.message || t('inviteModal.toasts.emailsSent'), 'success');
        setEmailInput('');
        setEmailMessage('');
        loadProjectData(selectedProjectId);
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('inviteModal.toasts.emailsSendFailed')), 'error');
    } finally {
      setSendingEmail(false);
    }
  };

  // Revoke an invitation
  const handleRevokeInvitation = async (invitationId: number) => {
    if (!selectedProjectId) return;
    try {
      const res = await api.delete(`/projects/${selectedProjectId}/invitations/${invitationId}`);
      if (res.data?.success) {
        showToast(t('inviteModal.toasts.revoked'), 'success');
        loadProjectData(selectedProjectId);
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('inviteModal.toasts.revokeFailed')), 'error');
    }
  };

  // Resend an email invitation
  const handleResendInvitation = async (invitationId: number) => {
    if (!selectedProjectId) return;
    try {
      const res = await api.post(
        `/projects/${selectedProjectId}/invitations/${invitationId}/resend`
      );
      if (res.data?.success) {
        showToast(t('inviteModal.toasts.resent'), 'success');
        loadProjectData(selectedProjectId);
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('inviteModal.toasts.resendFailed')), 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/50 dark:bg-black/75 backdrop-blur-xs cursor-pointer"
      />

      {/* Modal Card matching reference image */}
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={t('inviteModal.title')}
        initial={{ opacity: 0, scale: 0.95, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 14 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto no-scrollbar rounded-3xl bg-card text-foreground border border-border shadow-2xl p-6 sm:p-7 space-y-6 z-10"
      >
        {/* Top Header: Title + Close Button */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-foreground">{t('inviteModal.title')}</h2>
            <p className="text-xs text-muted-foreground mt-1">
              {t('inviteModal.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-1.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Project Selector (if multiple projects exist) */}
        {projects.length > 1 && (
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
              {t('inviteModal.targetProject')}
            </label>
            <div className="relative">
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(Number(e.target.value))}
                className="w-full h-10 px-3 pe-8 rounded-xl bg-neutral-100 dark:bg-[#18181B] border border-border text-xs font-semibold text-foreground focus:outline-none focus:border-blue-600 transition appearance-none cursor-pointer"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            </div>
          </div>
        )}

        {/* 3 Tab Navigation matching reference mockup: [ Email ] [ Link ] [ Code ] */}
        <div className="grid grid-cols-3 p-1 rounded-2xl bg-neutral-100 dark:bg-[#18181B] border border-border text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('email')}
            className={`py-2 rounded-xl transition cursor-pointer flex items-center justify-center gap-2 ${
              activeTab === 'email'
                ? 'bg-white dark:bg-[#27272A] text-foreground font-bold shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Mail className="h-4 w-4" />
            <span>{t('inviteModal.tabs.email')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('link')}
            className={`py-2 rounded-xl transition cursor-pointer flex items-center justify-center gap-2 ${
              activeTab === 'link'
                ? 'bg-white dark:bg-[#27272A] text-foreground font-bold shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <LinkIcon className="h-4 w-4" />
            <span>{t('inviteModal.tabs.link')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('code')}
            className={`py-2 rounded-xl transition cursor-pointer flex items-center justify-center gap-2 ${
              activeTab === 'code'
                ? 'bg-white dark:bg-[#27272A] text-foreground font-bold shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Hash className="h-4 w-4" />
            <span>{t('inviteModal.tabs.code')}</span>
          </button>
        </div>

        {/* ========================================================================= */}
        {/* ======================== TAB 1: INVITE BY EMAIL ========================= */}
        {/* ========================================================================= */}
        {activeTab === 'email' && (
          <form onSubmit={handleSendEmailInvites} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground block">
                {t('inviteModal.email.addressesLabel')}
              </label>
              <textarea
                rows={3}
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder={t('inviteModal.email.addressesPlaceholder')}
                className="w-full p-3 rounded-2xl bg-neutral-100 dark:bg-[#18181B] border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-blue-600 transition resize-none"
              />
              <span className="text-[11px] text-muted-foreground block">
                {t('inviteModal.email.addressesHint')}
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground block">
                {t('inviteModal.email.assignedRole')}
              </label>
              <div className="relative">
                <select
                  value={selectedRoleId}
                  onChange={(e) => setSelectedRoleId(e.target.value)}
                  className="w-full h-10 px-3 pe-8 rounded-xl bg-neutral-100 dark:bg-[#18181B] border border-border text-xs text-foreground focus:outline-none focus:border-blue-600 transition appearance-none cursor-pointer"
                >
                  {availableRoles.length > 0 ? (
                    availableRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.slug})
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="member">{t('inviteModal.roles.member')}</option>
                      <option value="viewer">{t('inviteModal.roles.viewer')}</option>
                      <option value="admin">{t('inviteModal.roles.admin')}</option>
                    </>
                  )}
                </select>
                <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground block">
                {t('inviteModal.email.personalMessage')}
              </label>
              <input
                type="text"
                value={emailMessage}
                onChange={(e) => setEmailMessage(e.target.value)}
                placeholder={t('inviteModal.email.personalMessagePlaceholder')}
                className="w-full h-10 px-3 rounded-xl bg-neutral-100 dark:bg-[#18181B] border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-blue-600 transition"
              />
            </div>

            <button
              type="submit"
              disabled={sendingEmail || !emailInput.trim()}
              className="w-full h-11 rounded-2xl bg-neutral-900 hover:bg-black text-white dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 active:scale-[0.99] disabled:opacity-50 text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              {sendingEmail ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>{t('inviteModal.email.sendButton')}</span>
                </>
              )}
            </button>
          </form>
        )}

        {/* ========================================================================= */}
        {/* ======================== TAB 2: INVITE BY LINK ========================== */}
        {/* ========================================================================= */}
        {activeTab === 'link' && (
          <div className="space-y-5">
            {/* Share invitation link Section */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-foreground">{t('inviteModal.link.sectionTitle')}</h3>
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-muted-foreground block">
                  {t('inviteModal.link.urlLabel')}
                </span>
                <div className="flex items-center gap-2 p-3 rounded-2xl bg-neutral-100 dark:bg-[#18181B] border border-border min-w-0">
                  <span className="text-xs text-foreground font-mono truncate select-all flex-1">
                    {linkToken ? fullInviteUrl : t('inviteModal.link.noActiveLink')}
                  </span>
                  {linkToken && (
                    <a
                      href={fullInviteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted-foreground hover:text-foreground p-1 rounded-lg transition"
                      title={t('inviteModal.link.openPreview')}
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>

              {/* Copy / Share Button matching reference mockup */}
              {linkToken ? (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="flex-1 h-11 rounded-2xl bg-neutral-900 hover:bg-black text-white dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 active:scale-[0.99] text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {copiedLink ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                    <span>{copiedLink ? t('inviteModal.link.copied') : t('inviteModal.link.copy')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleShareLink}
                    title={t('inviteModal.link.shareTitle')}
                    className="h-11 w-11 rounded-2xl bg-neutral-100 dark:bg-[#18181B] border border-border text-foreground hover:bg-neutral-200 dark:hover:bg-[#202024] transition flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Share2 className="h-4.5 w-4.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={generatingLink}
                  onClick={handleGenerateLink}
                  className="w-full h-11 rounded-2xl bg-neutral-900 hover:bg-black text-white dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 active:scale-[0.99] text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {generatingLink ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <>
                      <LinkIcon className="h-4 w-4" />
                      <span>{t('inviteModal.link.generate')}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Invitation settings Section */}
            <div className="space-y-3 pt-3 border-t border-border">
              <h3 className="text-sm font-bold text-foreground">{t('inviteModal.link.settingsTitle')}</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Expiration */}
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted-foreground block">
                    {t('inviteModal.link.expiration')}
                  </label>
                  <div className="relative">
                    <select
                      value={linkExpirationDays}
                      onChange={(e) => setLinkExpirationDays(Number(e.target.value))}
                      className="w-full h-9.5 px-3 pe-8 rounded-xl bg-neutral-100 dark:bg-[#18181B] border border-border text-xs text-foreground focus:outline-none focus:border-blue-600 appearance-none cursor-pointer"
                    >
                      <option value={1}>{t('inviteModal.expirationOptions.oneDay')}</option>
                      <option value={7}>{t('inviteModal.expirationOptions.sevenDaysDefault')}</option>
                      <option value={30}>{t('inviteModal.expirationOptions.thirtyDays')}</option>
                      <option value={0}>{t('inviteModal.expirationOptions.none')}</option>
                    </select>
                    <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                  </div>
                </div>

                {/* Maximum uses */}
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted-foreground block">
                    {t('inviteModal.link.maxUses')}
                  </label>
                  <div className="relative">
                    <select
                      value={linkMaxUses}
                      onChange={(e) => setLinkMaxUses(Number(e.target.value))}
                      className="w-full h-9.5 px-3 pe-8 rounded-xl bg-neutral-100 dark:bg-[#18181B] border border-border text-xs text-foreground focus:outline-none focus:border-blue-600 appearance-none cursor-pointer"
                    >
                      <option value={1}>{t('inviteModal.maxUsesOptions.onePerson')}</option>
                      <option value={5}>{t('inviteModal.maxUsesOptions.fivePeople')}</option>
                      <option value={10}>{t('inviteModal.maxUsesOptions.tenPeopleDefault')}</option>
                      <option value={50}>{t('inviteModal.maxUsesOptions.fiftyPeople')}</option>
                      <option value={0}>{t('inviteModal.maxUsesOptions.unlimited')}</option>
                    </select>
                    <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Assigned Role */}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-muted-foreground block">
                  {t('inviteModal.link.assignedRole')}
                </label>
                <div className="relative">
                  <select
                    value={linkRole}
                    onChange={(e) => setLinkRole(e.target.value)}
                    className="w-full h-9.5 px-3 pe-8 rounded-xl bg-neutral-100 dark:bg-[#18181B] border border-border text-xs text-foreground focus:outline-none focus:border-blue-600 appearance-none cursor-pointer"
                  >
                    {availableRoles.length > 0 ? (
                      availableRoles.map((r) => (
                        <option key={r.id} value={r.slug}>
                          {r.name}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="member">{t('inviteModal.roles.member')}</option>
                        <option value="viewer">{t('inviteModal.roles.viewer')}</option>
                        <option value="admin">{t('inviteModal.roles.admin')}</option>
                      </>
                    )}
                  </select>
                  <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                </div>
              </div>

              {/* Regenerate or update link action */}
              {linkToken && (
                <div className="flex items-center justify-between pt-1 text-xs">
                  <span className="text-muted-foreground">
                    <Trans
                      i18nKey="inviteModal.link.usesCount"
                      values={{ count: linkUsesCount, max: linkMaxUses === 0 ? '∞' : linkMaxUses }}
                      components={{ strong: <strong className="text-foreground" /> }}
                    />
                  </span>
                  <button
                    type="button"
                    disabled={generatingLink}
                    onClick={handleGenerateLink}
                    className="text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer flex items-center gap-1"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>{t('inviteModal.link.updateButton')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* ======================== TAB 3: INVITE BY CODE ========================== */}
        {/* ========================================================================= */}
        {activeTab === 'code' && (
          <div className="space-y-5">
            {/* Share invitation code Section */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-foreground">{t('inviteModal.code.sectionTitle')}</h3>
              <p className="text-xs text-muted-foreground">
                {t('inviteModal.code.description')}
              </p>

              {/* Code Display Card */}
              <div className="p-4 rounded-2xl bg-neutral-100 dark:bg-[#18181B] border border-border text-center space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                  {t('inviteModal.code.cardLabel')}
                </span>
                <div className="text-2xl font-mono font-extrabold tracking-widest text-blue-600 dark:text-blue-400">
                  {invitationCode || 'TNT-••••-••••'}
                </div>
                {invitationCode && (
                  <span className="text-[11px] text-muted-foreground block">
                    <Trans
                      i18nKey="inviteModal.code.usedTimes"
                      values={{ count: codeUsesCount, max: codeMaxUses === 0 ? '∞' : codeMaxUses }}
                      components={{ strong: <strong className="text-foreground" /> }}
                    />
                  </span>
                )}
              </div>

              {/* Copy Code / Generate Button */}
              {invitationCode ? (
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="w-full h-11 rounded-2xl bg-neutral-900 hover:bg-black text-white dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 active:scale-[0.99] text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  {copiedCode ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                  <span>{copiedCode ? t('inviteModal.code.copied') : t('inviteModal.code.copy')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={generatingCode}
                  onClick={handleGenerateCode}
                  className="w-full h-11 rounded-2xl bg-neutral-900 hover:bg-black text-white dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 active:scale-[0.99] text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {generatingCode ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <>
                      <Hash className="h-4 w-4" />
                      <span>{t('inviteModal.code.generate')}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Code Settings */}
            <div className="space-y-3 pt-3 border-t border-border">
              <h3 className="text-sm font-bold text-foreground">{t('inviteModal.code.settingsTitle')}</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted-foreground block">
                    {t('inviteModal.link.expiration')}
                  </label>
                  <div className="relative">
                    <select
                      value={codeExpirationDays}
                      onChange={(e) => setCodeExpirationDays(Number(e.target.value))}
                      className="w-full h-9.5 px-3 pe-8 rounded-xl bg-neutral-100 dark:bg-[#18181B] border border-border text-xs text-foreground focus:outline-none focus:border-blue-600 appearance-none cursor-pointer"
                    >
                      <option value={1}>{t('inviteModal.expirationOptions.oneDay')}</option>
                      <option value={7}>{t('inviteModal.expirationOptions.sevenDaysDefault')}</option>
                      <option value={30}>{t('inviteModal.expirationOptions.thirtyDays')}</option>
                      <option value={0}>{t('inviteModal.expirationOptions.none')}</option>
                    </select>
                    <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted-foreground block">
                    {t('inviteModal.link.maxUses')}
                  </label>
                  <div className="relative">
                    <select
                      value={codeMaxUses}
                      onChange={(e) => setCodeMaxUses(Number(e.target.value))}
                      className="w-full h-9.5 px-3 pe-8 rounded-xl bg-neutral-100 dark:bg-[#18181B] border border-border text-xs text-foreground focus:outline-none focus:border-blue-600 appearance-none cursor-pointer"
                    >
                      <option value={1}>{t('inviteModal.maxUsesOptions.onePerson')}</option>
                      <option value={5}>{t('inviteModal.maxUsesOptions.fivePeople')}</option>
                      <option value={10}>{t('inviteModal.maxUsesOptions.tenPeopleDefault')}</option>
                      <option value={50}>{t('inviteModal.maxUsesOptions.fiftyPeople')}</option>
                      <option value={0}>{t('inviteModal.maxUsesOptions.unlimited')}</option>
                    </select>
                    <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Assigned Role */}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-muted-foreground block">
                  {t('inviteModal.link.assignedRole')}
                </label>
                <div className="relative">
                  <select
                    value={codeRole}
                    onChange={(e) => setCodeRole(e.target.value)}
                    className="w-full h-9.5 px-3 pe-8 rounded-xl bg-neutral-100 dark:bg-[#18181B] border border-border text-xs text-foreground focus:outline-none focus:border-blue-600 appearance-none cursor-pointer"
                  >
                    {availableRoles.length > 0 ? (
                      availableRoles.map((r) => (
                        <option key={r.id} value={r.slug}>
                          {r.name}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="member">{t('inviteModal.roles.member')}</option>
                        <option value="viewer">{t('inviteModal.roles.viewer')}</option>
                        <option value="admin">{t('inviteModal.roles.admin')}</option>
                      </>
                    )}
                  </select>
                  <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                </div>
              </div>

              {invitationCode && (
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    disabled={generatingCode}
                    onClick={handleGenerateCode}
                    className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer flex items-center gap-1"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>{t('inviteModal.code.generateNew')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* ================ SECTION 4: INVITATIONS MANAGEMENT LIST ================== */}
        {/* ========================================================================= */}
        <div className="pt-3 border-t border-border space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowManageSection((prev) => !prev)}
              className="text-xs font-bold text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition cursor-pointer"
            >
              <span>{t('inviteModal.manage.heading', { count: invitationsList.length })}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showManageSection ? 'rotate-180' : ''}`}
              />
            </button>
          </div>

          <AnimatePresence>
            {showManageSection && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-2 overflow-hidden"
              >
                {/* Status Filter Tabs */}
                <div className="flex items-center gap-1 text-[11px]">
                  {(['all', 'pending', 'accepted', 'expired', 'revoked'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-2 py-0.5 rounded-lg transition capitalize cursor-pointer ${
                        statusFilter === st
                          ? 'bg-neutral-900 text-white dark:bg-[#27272A] dark:text-white font-bold'
                          : 'text-muted-foreground hover:text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      }`}
                    >
                      {t(`inviteModal.manage.filters.${st}`)}
                    </button>
                  ))}
                </div>

                {/* Invitations List */}
                <div className="space-y-1.5 max-h-48 overflow-y-auto no-scrollbar pe-1">
                  {invitationsList
                    .filter((inv) => statusFilter === 'all' || inv.status === statusFilter)
                    .map((inv) => {
                      const methodLabel =
                        inv.invitation_method === 'email' ||
                        inv.invitation_method === 'link' ||
                        inv.invitation_method === 'code'
                          ? t(`inviteModal.manage.methods.${inv.invitation_method}`)
                          : inv.invitation_method;
                      const statusLabel =
                        inv.status === 'pending' ||
                        inv.status === 'accepted' ||
                        inv.status === 'expired' ||
                        inv.status === 'revoked'
                          ? t(`inviteModal.manage.filters.${inv.status}`)
                          : inv.status;

                      return (
                        <div
                          key={inv.id}
                          className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#18181B] border border-border text-xs flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="px-1.5 py-0.2 rounded-md bg-neutral-200 dark:bg-[#27272A] text-[9px] font-bold uppercase text-neutral-700 dark:text-[#A1A1AA]">
                                {methodLabel}
                              </span>
                              <span className="font-semibold text-foreground truncate">
                                {inv.invitation_method === 'email'
                                  ? inv.email
                                  : inv.invitation_method === 'code'
                                  ? inv.code
                                  : t('inviteModal.manage.invitationLinkLabel')}
                              </span>
                            </div>
                            <div className="text-[10px] text-muted-foreground flex items-center gap-2 mt-0.5">
                              <span>{t('inviteModal.manage.roleValue', { role: inv.role })}</span>
                              <span>•</span>
                              <span>
                                {inv.max_uses > 0
                                  ? t('inviteModal.manage.usedFraction', {
                                      current: inv.current_uses,
                                      max: inv.max_uses,
                                    })
                                  : t('inviteModal.manage.usedCount', { current: inv.current_uses })}
                              </span>
                              <span>•</span>
                              <span className="capitalize">{statusLabel}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {inv.invitation_method === 'email' && inv.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => handleResendInvitation(inv.id)}
                                title={t('inviteModal.manage.resendEmail')}
                                className="p-1 rounded-lg hover:bg-neutral-200 dark:hover:bg-[#27272A] text-muted-foreground hover:text-foreground transition cursor-pointer"
                              >
                                <Send className="h-3.5 w-3.5" />
                              </button>
                            )}

                            {inv.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => handleRevokeInvitation(inv.id)}
                                title={t('inviteModal.manage.revokeInvitation')}
                                className="p-1 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/40 text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}

                  {invitationsList.length === 0 && (
                    <div className="p-4 text-center text-xs text-muted-foreground">
                      {t('inviteModal.manage.empty')}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
export default InviteModal;
