'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Users,
  UserPlus,
  Shield,
  Search,
  Mail,
  Copy,
  Check,
  Trash2,
  Edit2,
  Lock,
  Plus,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { useTranslation, Trans } from 'react-i18next';
import api, { extractApiErrorMessage, invalidateApiCache } from '@/lib/api';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { showToast } from '@/components/ui/Toast';
import { RoleModal, RoleData } from '@/components/roles/RoleModal';
import { PermissionGroup } from '@/components/roles/PermissionMatrix';
import { formatAppNumber } from '@/lib/locale';
import { normalizeLocaleCode } from '@/lib/i18n/languages';

interface MemberItem {
  id: number;
  user_id: number;
  name: string;
  email: string;
  avatar?: string | null;
  role_id: number | null;
  role: string;
  role_name: string;
  role_color: string;
  is_owner: boolean;
  is_builtin: boolean;
  joined_at: string;
}

interface InvitationItem {
  id: number;
  email: string;
  role: string;
  token: string;
  status: string;
  expires_at: string;
  inviter?: { id: number; name: string; email: string };
  project_role?: { id: number; name: string; color: string };
}

interface ProjectMembersModalProps {
  isOpen: boolean;
  projectId: number;
  projectTitle: string;
  onClose: () => void;
}

export function ProjectMembersModal({
  isOpen,
  projectId,
  projectTitle,
  onClose,
}: ProjectMembersModalProps) {
  const { t, i18n } = useTranslation();
  const activeLang = normalizeLocaleCode(i18n.language) ?? undefined;
  const [activeTab, setActiveTab] = useState<'members' | 'invitations' | 'roles'>('members');
  const [loading, setLoading] = useState(false);

  // Data
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [invitations, setInvitations] = useState<InvitationItem[]>([]);
  const [roles, setRoles] = useState<RoleData[]>([]);
  const [catalog, setCatalog] = useState<Record<string, PermissionGroup>>({});
  const [currentUserData, setCurrentUserData] = useState<{
    is_owner: boolean;
    role: string;
    permissions: string[];
  }>({
    is_owner: false,
    role: 'viewer',
    permissions: [],
  });

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');

  // Inline Invite Form State
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRoleId, setInviteRoleId] = useState<number | string>('');
  const [inviting, setInviting] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  // Role Modal State
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [selectedRoleForEdit, setSelectedRoleForEdit] = useState<RoleData | null>(null);

  // Member Action Modals
  const [memberToRemove, setMemberToRemove] = useState<MemberItem | null>(null);
  const [removingMember, setRemovingMember] = useState(false);
  const [memberToChangeRole, setMemberToChangeRole] = useState<MemberItem | null>(null);
  const [newSelectedRole, setNewSelectedRole] = useState<string>('');
  const [changingRole, setChangingRole] = useState(false);

  // Check permissions
  const can = useCallback(
    (perm: string) => {
      if (currentUserData.is_owner || currentUserData.permissions.includes('*')) {
        return true;
      }
      return currentUserData.permissions.includes(perm);
    },
    [currentUserData]
  );

  const fetchMembersAndCurrentUser = useCallback(async () => {
    try {
      invalidateApiCache(`/projects/${projectId}/members`);
      const res = await api.get(`/projects/${projectId}/members`);
      if (res.data?.success) {
        setMembers(res.data.data.members || []);
        setCurrentUserData(
          res.data.data.current_user || {
            is_owner: false,
            role: 'viewer',
            permissions: [],
          }
        );
      }
    } catch (err: unknown) {
      console.error(err);
    }
  }, [projectId]);

  const fetchInvitations = useCallback(async () => {
    try {
      const res = await api.get(`/projects/${projectId}/invitations`);
      if (res.data?.success) {
        setInvitations(res.data.data || []);
      }
    } catch (err: unknown) {
      console.error(err);
    }
  }, [projectId]);

  const fetchRolesAndCatalog = useCallback(async () => {
    try {
      const res = await api.get(`/projects/${projectId}/roles`);
      if (res.data?.success) {
        setRoles(res.data.data.roles || []);
        setCatalog(res.data.data.catalog || {});
      }
    } catch (err: unknown) {
      console.error(err);
    }
  }, [projectId]);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    await Promise.all([
      fetchMembersAndCurrentUser(),
      fetchInvitations(),
      fetchRolesAndCatalog(),
    ]);
    setLoading(false);
  }, [fetchMembersAndCurrentUser, fetchInvitations, fetchRolesAndCatalog]);

  useEffect(() => {
    if (isOpen) {
      loadAllData();
      setSearchQuery('');
      setInviteEmail('');
      setInviteRoleId('');
    }
  }, [isOpen, loadAllData]);

  useEffect(() => {
    if (!isOpen) return;
    const handleFocus = () => {
      fetchMembersAndCurrentUser();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [isOpen, fetchMembersAndCurrentUser]);

  // Set default invite role once roles are loaded
  useEffect(() => {
    if (roles.length > 0 && !inviteRoleId) {
      const defaultRole = roles.find((r) => r.slug === 'member') || roles[0];
      if (defaultRole?.id) {
        setInviteRoleId(defaultRole.id);
      }
    }
  }, [roles, inviteRoleId]);

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) {
      showToast(t('projects.members.toasts.emailRequired'), 'error');
      return;
    }

    try {
      setInviting(true);
      const res = await api.post(`/projects/${projectId}/invitations`, {
        email: inviteEmail.trim(),
        role_id: Number(inviteRoleId) || undefined,
      });

      if (res.data?.success) {
        showToast(res.data.message || t('projects.members.toasts.inviteSent'), 'success');
        setInviteEmail('');
        fetchInvitations();
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('projects.members.toasts.inviteError')), 'error');
    } finally {
      setInviting(false);
    }
  };

  const handleCancelInvite = async (invitationId: number) => {
    try {
      await api.delete(`/projects/${projectId}/invitations/${invitationId}`);
      showToast(t('projects.members.toasts.inviteCancelled'), 'info');
      setInvitations((prev) => prev.filter((i) => i.id !== invitationId));
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('projects.members.toasts.inviteCancelError')), 'error');
    }
  };

  const handleCopyLink = (token: string) => {
    if (typeof window !== 'undefined') {
      const url = `${window.location.origin}/invite/${token}`;
      navigator.clipboard.writeText(url);
      setCopiedToken(token);
      showToast(t('projects.members.toasts.linkCopied'), 'info');
      setTimeout(() => setCopiedToken(null), 2500);
    }
  };

  const handleConfirmRemoveMember = async () => {
    if (!memberToRemove) return;
    try {
      setRemovingMember(true);
      await api.delete(`/projects/${projectId}/members/${memberToRemove.user_id}`);
      showToast(
        t('projects.members.toasts.memberRemoved', { name: memberToRemove.name }),
        'info'
      );
      setMembers((prev) => prev.filter((m) => m.id !== memberToRemove.id));
      setMemberToRemove(null);
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('projects.members.toasts.removeError')), 'error');
    } finally {
      setRemovingMember(false);
    }
  };

  const handleConfirmChangeRole = async () => {
    if (!memberToChangeRole || !newSelectedRole) return;
    try {
      setChangingRole(true);
      const targetRoleObj = roles.find((r) => r.slug === newSelectedRole);
      const res = await api.patch(
        `/projects/${projectId}/members/${memberToChangeRole.user_id}/role`,
        {
          role_id: targetRoleObj?.id,
          role: newSelectedRole,
        }
      );

      if (res.data?.success) {
        showToast(t('projects.members.toasts.roleUpdated'), 'success');
        fetchMembersAndCurrentUser();
        setMemberToChangeRole(null);
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('projects.members.toasts.roleUpdateError')), 'error');
    } finally {
      setChangingRole(false);
    }
  };

  const handleDeleteRole = async (roleObj: RoleData) => {
    if (!confirm(t('projects.members.toasts.deleteRoleConfirm', { name: roleObj.name }))) return;
    try {
      await api.delete(`/projects/${projectId}/roles/${roleObj.id}`);
      showToast(t('projects.members.toasts.roleDeleted', { name: roleObj.name }), 'info');
      setRoles((prev) => prev.filter((r) => r.id !== roleObj.id));
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, t('projects.members.toasts.roleDeleteError')), 'error');
    }
  };

  const filteredMembers = useMemo(() => {
    if (!searchQuery.trim()) return members;
    const q = searchQuery.toLowerCase();
    return members.filter(
      (m) => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)
    );
  }, [members, searchQuery]);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Body scroll lock & Escape key handling
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (memberToRemove) {
          setMemberToRemove(null);
        } else if (memberToChangeRole) {
          setMemberToChangeRole(null);
        } else if (roleModalOpen) {
          setRoleModalOpen(false);
        } else {
          onCloseRef.current();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, memberToRemove, memberToChangeRole, roleModalOpen]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 14 }}
          transition={{ type: 'spring', stiffness: 380, damping: 28 }}
          className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-3xl bg-surface-elevated shadow-2xl border border-neutral-200 dark:border-neutral-800 z-10 overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-surface shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-base text-foreground truncate max-w-md">
                    {projectTitle}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-neutral-100 dark:bg-neutral-800 text-foreground border border-neutral-200 dark:border-neutral-700">
                    {currentUserData.is_owner ? t('projects.members.ownerRole') : currentUserData.role}
                  </span>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {t('projects.members.subtitle')}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t('projects.members.closeAria')}
              className="p-1.5 rounded-xl text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:bg-neutral-800 transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 px-6 pt-3 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] shrink-0 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('members')}
              className={`pb-3 px-3 text-xs font-bold border-b-2 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'members'
                  ? 'border-neutral-900 text-foreground dark:border-white'
                  : 'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:text-neutral-200'
              }`}
            >
              <Users className="h-4 w-4" />
              <span>{t('projects.members.tabs.members')}</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                {formatAppNumber(members.length, undefined, activeLang)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('invitations')}
              className={`pb-3 px-3 text-xs font-bold border-b-2 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'invitations'
                  ? 'border-neutral-900 text-foreground dark:border-white'
                  : 'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:text-neutral-200'
              }`}
            >
              <Mail className="h-4 w-4" />
              <span>{t('projects.members.tabs.invitations')}</span>
              {invitations.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-neutral-100 dark:bg-neutral-800 text-foreground">
                  {formatAppNumber(invitations.length, undefined, activeLang)}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('roles')}
              className={`pb-3 px-3 text-xs font-bold border-b-2 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'roles'
                  ? 'border-neutral-900 text-foreground dark:border-white'
                  : 'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:text-neutral-200'
              }`}
            >
              <Shield className="h-4 w-4" />
              <span>{t('projects.members.tabs.roles')}</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                {formatAppNumber(roles.length, undefined, activeLang)}
              </span>
            </button>
          </div>

          {/* Tab Content Body */}
          <div className="flex-1 overflow-y-auto p-6">
            {loading ? (
              <div className="py-16 flex flex-col items-center justify-center gap-3">
                <div className="h-8 w-8 animate-spin rounded-full border-3 border-neutral-900 dark:border-white border-t-transparent" />
                <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                  {t('projects.members.loading')}
                </p>
              </div>
            ) : (
              <>
                {/* TAB 1: MEMBERS */}
                {activeTab === 'members' && (
                  <div className="space-y-4">
                    {/* Search & Actions Bar */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                      <div className="relative flex-1">
                        <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 dark:text-neutral-500 pointer-events-none" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder={t('projects.members.searchPlaceholder')}
                          className="w-full h-10 ps-9 pe-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-surface text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-neutral-400 focus:border-neutral-900 dark:focus:border-white"
                        />
                      </div>

                      {can('members.invite') && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('invitations')}
                          className="h-10 px-4 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                        >
                          <UserPlus className="h-4 w-4" />
                          <span>{t('projects.members.inviteButton')}</span>
                        </button>
                      )}
                    </div>

                    {/* Members List */}
                    <div className="border border-neutral-200 dark:border-neutral-800 rounded-2xl divide-y divide-neutral-100 dark:divide-neutral-800 overflow-hidden bg-card">
                      {filteredMembers.length === 0 ? (
                        <div className="py-12 text-center text-xs text-neutral-400 dark:text-neutral-500">
                          {t('projects.members.emptySearch')}
                        </div>
                      ) : (
                        filteredMembers.map((member) => (
                          <div
                            key={member.id}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-elevated transition"
                          >
                            <div className="flex items-center gap-3">
                              <UserAvatar
                                src={member.avatar}
                                name={member.name}
                                size="lg"
                                fallbackColor={member.role_color || '#6366F1'}
                                className="rounded-2xl shadow-xs"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <h4 className="font-bold text-xs text-foreground truncate">
                                    {member.name}
                                  </h4>
                                  {member.is_owner && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.2 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                      <Lock className="h-2.5 w-2.5" />
                                      {t('projects.members.ownerRole')}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono truncate">
                                  {member.email}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                              {/* Role Badge */}
                              <span
                                className="px-2.5 py-1 rounded-full text-xs font-bold shadow-xs text-white"
                                style={{ backgroundColor: member.role_color || '#6366F1' }}
                              >
                                {member.role_name}
                              </span>

                              {/* Action Menu */}
                              {!member.is_owner && (
                                <div className="flex items-center gap-1.5">
                                  {can('members.manage') && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setMemberToChangeRole(member);
                                        setNewSelectedRole(member.role);
                                      }}
                                      className="p-2 rounded-xl text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:bg-neutral-800 transition cursor-pointer"
                                      title={t('projects.members.changeRoleTooltip')}
                                      aria-label={t('projects.members.changeRoleTooltip')}
                                    >
                                      <Edit2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}

                                  {can('members.remove') && (
                                    <button
                                      type="button"
                                      onClick={() => setMemberToRemove(member)}
                                      className="p-2 rounded-xl text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                                      title={t('projects.members.removeTooltip')}
                                      aria-label={t('projects.members.removeTooltip')}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: INVITATIONS */}
                {activeTab === 'invitations' && (
                  <div className="space-y-6">
                    {/* Invite Form */}
                    {can('members.invite') && (
                      <div className="p-4 rounded-2xl bg-surface border border-neutral-200 dark:border-neutral-800 space-y-3">
                        <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                          <UserPlus className="h-4 w-4 text-foreground" />
                          <span>{t('projects.members.invitations.title')}</span>
                        </div>

                        <form
                          onSubmit={handleSendInvite}
                          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
                        >
                          <div className="relative flex-1">
                            <Mail className="absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500 pointer-events-none" />
                            <input
                              type="email"
                              value={inviteEmail}
                              onChange={(e) => setInviteEmail(e.target.value)}
                              placeholder={t('projects.members.invitations.emailPlaceholder')}
                              className="w-full h-10 ps-9 pe-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-surface-elevated text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-neutral-400 focus:border-neutral-900 dark:focus:border-white"
                              required
                            />
                          </div>

                          <div className="w-full sm:w-48">
                            <select
                              value={inviteRoleId}
                              onChange={(e) => setInviteRoleId(e.target.value)}
                              className="w-full h-10 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-surface-elevated text-xs font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-neutral-400 focus:border-neutral-900 dark:focus:border-white cursor-pointer"
                            >
                              {roles
                                .filter((r) => r.slug !== 'owner' || currentUserData.is_owner)
                                .map((r) => (
                                   <option key={r.id} value={r.id}>
                                    {r.name}
                                  </option>
                                ))}
                            </select>
                          </div>

                          <button
                            type="submit"
                            disabled={inviting}
                            className="h-10 px-5 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 text-xs font-bold transition flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-60"
                          >
                            {inviting ? (
                              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                            ) : (
                              <span>{t('projects.members.invitations.sendButton')}</span>
                            )}
                          </button>
                        </form>
                      </div>
                    )}

                    {/* Pending Invitations List */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
                        <span>
                          {t('projects.members.invitations.activeTitle', {
                            count: formatAppNumber(invitations.length, undefined, activeLang),
                          })}
                        </span>
                      </h4>

                      <div className="border border-neutral-200 dark:border-neutral-800 rounded-2xl divide-y divide-neutral-100 dark:divide-neutral-800 overflow-hidden bg-card">
                        {invitations.length === 0 ? (
                          <div className="py-10 text-center text-xs text-neutral-400 dark:text-neutral-500">
                            {t('projects.members.invitations.empty')}
                          </div>
                        ) : (
                          invitations.map((inv) => (
                            <div
                              key={inv.id}
                              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-elevated transition"
                            >
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-xs text-foreground">
                                    {inv.email}
                                  </span>
                                  <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                    {inv.status}
                                  </span>
                                </div>
                                <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5">
                                  <Trans
                                    i18nKey="projects.members.invitations.roleMeta"
                                    values={{
                                      role: inv.project_role?.name || inv.role,
                                      inviter: inv.inviter?.name || t('projects.members.invitations.defaultInviter'),
                                    }}
                                    components={{
                                      role: <strong className="text-neutral-700 dark:text-neutral-300 font-semibold" />,
                                    }}
                                  />
                                </p>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleCopyLink(inv.token)}
                                  className="h-8 px-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white hover:bg-neutral-50 dark:bg-neutral-800/30 text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5 transition cursor-pointer"
                                >
                                  {copiedToken === inv.token ? (
                                    <>
                                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                                      <span className="text-emerald-700 font-bold">
                                        {t('projects.members.invitations.copied')}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3.5 w-3.5 text-neutral-500 dark:text-neutral-400" />
                                      <span>{t('projects.members.invitations.copyLink')}</span>
                                    </>
                                  )}
                                </button>

                                {can('members.invite') && (
                                  <button
                                    type="button"
                                    onClick={() => handleCancelInvite(inv.id)}
                                    className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                                    title={t('projects.members.invitations.cancelTooltip')}
                                    aria-label={t('projects.members.invitations.cancelTooltip')}
                                  >
                                    <X className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: ROLES & PERMISSIONS */}
                {activeTab === 'roles' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">
                          {t('projects.members.roles.title')}
                        </h4>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                          {t('projects.members.roles.subtitle')}
                        </p>
                      </div>

                      {can('roles.create') && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRoleForEdit(null);
                            setRoleModalOpen(true);
                          }}
                          className="h-9 px-3.5 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                          <span>{t('projects.members.roles.createCustom')}</span>
                        </button>
                      )}
                    </div>

                    {/* Roles Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {roles.map((r) => {
                        const isRoleOwner = r.slug === 'owner';
                        const isRoleBuiltin = r.is_builtin;

                        return (
                          <div
                            key={r.id}
                            className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-card hover:border-neutral-300 dark:border-neutral-700 transition flex flex-col justify-between gap-3 shadow-xs"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span
                                    className="h-3 w-3 rounded-full shrink-0"
                                    style={{ backgroundColor: r.color || '#6366F1' }}
                                  />
                                  <h4 className="font-bold text-xs text-foreground">{r.name}</h4>
                                </div>

                                <span
                                  className={`px-2 py-0.2 rounded-full text-[10px] font-bold ${
                                    isRoleBuiltin
                                      ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                                      : 'bg-neutral-200 dark:bg-neutral-700 text-foreground border border-neutral-300 dark:border-neutral-600'
                                  }`}
                                >
                                  {isRoleBuiltin
                                    ? t('projects.members.roles.builtin')
                                    : t('projects.members.roles.custom')}
                                </span>
                              </div>

                              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed mt-1 line-clamp-2">
                                {r.description || t('projects.members.roles.noDescription')}
                              </p>
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-neutral-200 dark:border-neutral-800 text-[11px]">
                              <span className="font-semibold text-neutral-500 dark:text-neutral-400">
                                {r.permissions?.includes('*')
                                  ? t('projects.members.roles.fullAccess')
                                  : t('projects.members.roles.permissionsCount', {
                                      count: formatAppNumber(r.permissions?.length || 0, undefined, activeLang),
                                    })}
                              </span>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedRoleForEdit(r);
                                    setRoleModalOpen(true);
                                  }}
                                  className="text-foreground hover:underline font-semibold px-2 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                                >
                                  {isRoleOwner
                                    ? t('projects.members.roles.viewPermissions')
                                    : can('roles.update')
                                    ? t('projects.members.roles.edit')
                                    : t('projects.members.roles.view')}
                                </button>

                                {!isRoleBuiltin && can('roles.delete') && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRole(r)}
                                    className="text-rose-500 hover:text-rose-700 p-1 rounded-md hover:bg-rose-50 transition cursor-pointer"
                                    title={t('projects.members.roles.deleteTooltip')}
                                    aria-label={t('projects.members.roles.deleteTooltip')}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-3 border-t border-neutral-200 dark:border-neutral-800 bg-surface flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400 shrink-0">
            <span>
              {t('projects.members.footer.currentRole')}{' '}
              <strong className="text-foreground font-bold capitalize">
                {currentUserData.is_owner ? t('projects.members.ownerRole') : currentUserData.role}
              </strong>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold hover:opacity-90 transition cursor-pointer"
            >
              {t('projects.members.footer.done')}
            </button>
          </div>

          {/* SUBMODAL: REMOVE MEMBER CONFIRMATION */}
          {memberToRemove && (
            <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
              <div className="w-full max-w-sm rounded-2xl bg-surface-elevated p-5 shadow-2xl border border-neutral-200 dark:border-neutral-800 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-foreground">{t('projects.members.removeModal.title')}</h4>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      <Trans
                        i18nKey="projects.members.removeModal.message"
                        values={{ name: memberToRemove.name }}
                        components={{ name: <strong className="text-foreground" /> }}
                      />
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setMemberToRemove(null)}
                    className="px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-surface transition cursor-pointer"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="button"
                    disabled={removingMember}
                    onClick={handleConfirmRemoveMember}
                    className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition cursor-pointer disabled:opacity-60"
                  >
                    {removingMember
                      ? t('projects.members.removeModal.removing')
                      : t('projects.members.removeModal.remove')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SUBMODAL: CHANGE MEMBER ROLE */}
          {memberToChangeRole && (
            <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
              <div className="w-full max-w-sm rounded-2xl bg-surface-elevated p-5 shadow-2xl border border-neutral-200 dark:border-neutral-800 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-foreground flex items-center justify-center shrink-0">
                    <Shield className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-foreground">
                      {t('projects.members.changeRoleModal.title')}
                    </h4>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      <Trans
                        i18nKey="projects.members.changeRoleModal.subtitle"
                        values={{ name: memberToChangeRole.name }}
                        components={{ name: <strong className="text-foreground" /> }}
                      />
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider block">
                    {t('projects.members.changeRoleModal.selectLabel')}
                  </label>
                  <select
                    value={newSelectedRole}
                    onChange={(e) => setNewSelectedRole(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-surface text-xs font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-neutral-400 focus:border-neutral-900 dark:focus:border-white"
                  >
                    {roles
                      .filter((r) => r.slug !== 'owner' || currentUserData.is_owner)
                      .map((r) => (
                        <option key={r.id} value={r.slug}>
                          {r.name}{' '}
                          {r.is_builtin
                            ? t('projects.members.roles.builtinTag')
                            : t('projects.members.roles.customTag')}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setMemberToChangeRole(null)}
                    className="px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:bg-neutral-800/30 transition cursor-pointer"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="button"
                    disabled={changingRole}
                    onClick={handleConfirmChangeRole}
                    className="px-4 py-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-xs font-bold hover:opacity-90 transition cursor-pointer disabled:opacity-60"
                  >
                    {changingRole
                      ? t('projects.members.changeRoleModal.saving')
                      : t('projects.members.changeRoleModal.apply')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {/* Embedded Role Modal (for creating/editing roles) */}
      <RoleModal
        isOpen={roleModalOpen}
        projectId={projectId}
        role={selectedRoleForEdit}
        catalog={catalog}
        onClose={() => setRoleModalOpen(false)}
        onSuccess={() => {
          setRoleModalOpen(false);
          fetchRolesAndCatalog();
        }}
      />
    </AnimatePresence>
  );
}
