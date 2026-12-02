'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Shield,
  Save,
  Laptop,
  Smartphone,
  Monitor,
  Globe,
  Trash2,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import api, { extractApiErrorMessage, getApiValidationErrors } from '@/lib/api';
import { APP_LOCALE } from '@/lib/locale';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { showToast } from '@/components/ui/Toast';
import { AuthSessionToken } from './types';

export function SecuritySection() {
  // Password State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [logoutOtherDevices, setLogoutOtherDevices] = useState(false);

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordStatusMsg, setPasswordStatusMsg] = useState<string | null>(null);
  const [passwordErrorMsg, setPasswordErrorMsg] = useState<string | null>(null);
  const [passwordFieldErrors, setPasswordFieldErrors] = useState<Record<string, string[]>>({});

  // Session Tokens State
  const [tokens, setTokens] = useState<AuthSessionToken[]>([]);
  const [loadingTokens, setLoadingTokens] = useState(true);
  const [revokingTokenId, setRevokingTokenId] = useState<number | null>(null);
  const [revokingOthers, setRevokingOthers] = useState(false);

  // Modal State for session revocation
  const [selectedTokenToRevoke, setSelectedTokenToRevoke] = useState<AuthSessionToken | null>(null);
  const [isRevokeOthersModalOpen, setIsRevokeOthersModalOpen] = useState(false);

  // Password strength checks
  const hasMinLength = newPassword.length >= 8;
  const hasNumber = /\d/.test(newPassword);
  const hasMixedCase = /[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword);
  const hasSpecial = /[^A-Za-z0-9]/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;

  const strengthScore = [hasMinLength, hasNumber, hasMixedCase, hasSpecial].filter(Boolean).length;

  const fetchTokens = useCallback(async () => {
    try {
      setLoadingTokens(true);
      const res = await api.get('/auth/tokens');
      if (res.data?.success && Array.isArray(res.data.data)) {
        setTokens(res.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch session tokens:', err);
    } finally {
      setLoadingTokens(false);
    }
  }, []);

  useEffect(() => {
    fetchTokens();
  }, [fetchTokens]);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordStatusMsg(null);
    setPasswordErrorMsg(null);
    setPasswordFieldErrors({});

    if (!hasMinLength) {
      setPasswordErrorMsg('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordErrorMsg('New password confirmation does not match.');
      return;
    }

    try {
      setSavingPassword(true);
      const res = await api.put('/auth/password', {
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
        logout_other_devices: logoutOtherDevices,
      });

      if (res.data?.success) {
        setPasswordStatusMsg('Password changed successfully.');
        showToast('Password updated successfully', 'success');

        // Clean up password input state immediately
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setLogoutOtherDevices(false);

        // Refresh sessions list
        fetchTokens();

        setTimeout(() => setPasswordStatusMsg(null), 4000);
      }
    } catch (err: any) {
      const errors = getApiValidationErrors(err);
      if (errors) {
        setPasswordFieldErrors(errors);
      }
      const msg = extractApiErrorMessage(
        err,
        'Failed to update password. Please verify your current password.'
      );
      setPasswordErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleConfirmRevokeSingle = async () => {
    if (!selectedTokenToRevoke) return;

    const token = selectedTokenToRevoke;
    try {
      setRevokingTokenId(token.id);
      const res = await api.delete(`/auth/tokens/${token.id}`);

      if (res.data?.success) {
        if (res.data.is_current) {
          showToast('Your session has been revoked. Redirecting to sign in...', 'info');
          localStorage.removeItem('tuntas_token');
          localStorage.removeItem('tuntas_user');
          window.location.href = '/login';
          return;
        }

        showToast('Device session revoked successfully.', 'success');
        setTokens((prev) => prev.filter((t) => t.id !== token.id));
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Failed to revoke device session.'), 'error');
    } finally {
      setRevokingTokenId(null);
      setSelectedTokenToRevoke(null);
    }
  };

  const handleConfirmRevokeOthers = async () => {
    try {
      setRevokingOthers(true);
      const res = await api.post('/auth/tokens/revoke-others');

      if (res.data?.success) {
        showToast(res.data.message || 'All other device sessions signed out successfully.', 'success');
        fetchTokens();
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Failed to sign out other sessions.'), 'error');
    } finally {
      setRevokingOthers(false);
      setIsRevokeOthersModalOpen(false);
    }
  };

  const getDeviceIcon = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.includes('phone') || lower.includes('android') || lower.includes('ios')) {
      return <Smartphone className="h-4 w-4" />;
    }
    if (lower.includes('mac') || lower.includes('laptop')) {
      return <Laptop className="h-4 w-4" />;
    }
    if (lower.includes('windows') || lower.includes('desktop') || lower.includes('linux')) {
      return <Monitor className="h-4 w-4" />;
    }
    return <Globe className="h-4 w-4" />;
  };

  const formatDate = (isoString: string | null) => {
    if (!isoString) return 'Unknown';
    try {
      return new Date(isoString).toLocaleString(APP_LOCALE, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="space-y-6">
      {/* Change Password Card */}
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <KeyRound className="h-4 w-4 text-foreground" />
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
            Change Account Password
          </h3>
        </div>

        <AnimatePresence>
          {passwordStatusMsg && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="p-4 rounded-xl bg-card border border-border text-xs font-semibold text-foreground flex items-center gap-2.5 shadow-2xs"
            >
              <CheckCircle2 className="h-4 w-4 text-foreground shrink-0" />
              <span>{passwordStatusMsg}</span>
            </motion.div>
          )}

          {passwordErrorMsg && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="p-4 rounded-xl bg-card border border-rose-300 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2.5 shadow-2xs"
            >
              <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{passwordErrorMsg}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleUpdatePassword} className="space-y-4">
          {/* Current Password */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              Current Password
            </label>
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter your current password"
                required
                className="w-full h-10 px-3.5 pr-10 rounded-xl border border-border bg-card text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none focus:ring-2 focus:ring-1 focus:ring-neutral-400"
              />
              <button
                type="button"
                onClick={() => setShowCurrent(!showCurrent)}
                aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500 hover:text-foreground cursor-pointer"
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {passwordFieldErrors.current_password && (
              <p className="mt-1 text-xs text-rose-600">{passwordFieldErrors.current_password[0]}</p>
            )}
          </div>

          {/* New Password & Confirm */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showNew ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  required
                  className="w-full h-10 px-3.5 pr-10 rounded-xl border border-border bg-card text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none focus:ring-2 focus:ring-1 focus:ring-neutral-400"
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500 hover:text-foreground cursor-pointer"
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {passwordFieldErrors.password && (
                <p className="mt-1 text-xs text-rose-600">{passwordFieldErrors.password[0]}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  required
                  className="w-full h-10 px-3.5 pr-10 rounded-xl border border-border bg-card text-foreground text-sm focus:border-neutral-900 dark:focus:border-white focus:outline-none focus:ring-2 focus:ring-1 focus:ring-neutral-400"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500 hover:text-foreground cursor-pointer"
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {passwordFieldErrors.password_confirmation && (
                <p className="mt-1 text-xs text-rose-600">{passwordFieldErrors.password_confirmation[0]}</p>
              )}
            </div>
          </div>

          {/* Password Strength Meter */}
          {newPassword.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/30 dark:bg-neutral-800/40 border border-border space-y-2 overflow-hidden"
            >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-neutral-600 dark:text-neutral-300">Password Strength:</span>
                <span
                  className={
                    strengthScore >= 4
                      ? 'text-emerald-600 font-bold'
                      : strengthScore >= 2
                      ? 'text-amber-600 font-bold'
                      : 'text-rose-600 font-bold'
                  }
                >
                  {strengthScore >= 4 ? 'Strong' : strengthScore >= 2 ? 'Fair' : 'Weak'}
                </span>
              </div>

              {/* Strength Bar */}
              <div className="h-1.5 w-full bg-neutral-200 dark:bg-neutral-700 dark:bg-neutral-700 rounded-full overflow-hidden flex gap-1">
                <div
                  className={`h-full transition-all duration-300 ${
                    strengthScore >= 1 ? (strengthScore >= 3 ? 'bg-emerald-500' : 'bg-amber-500') : 'bg-rose-500'
                  }`}
                  style={{ width: `${(strengthScore / 4) * 100}%` }}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                <span className={hasMinLength ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-neutral-400 dark:text-neutral-500'}>
                  ✓ Min. 8 characters
                </span>
                <span className={hasNumber ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-neutral-400 dark:text-neutral-500'}>
                  ✓ Contains a number
                </span>
                <span className={hasMixedCase ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-neutral-400 dark:text-neutral-500'}>
                  ✓ Upper & lowercase
                </span>
                <span className={passwordsMatch ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-neutral-400 dark:text-neutral-500'}>
                  {passwordsMatch ? '✓ Passwords match' : '✗ Do not match'}
                </span>
              </div>
            </motion.div>
          )}

          {/* Logout other devices option */}
          <div className="pt-2">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={logoutOtherDevices}
                onChange={(e) => setLogoutOtherDevices(e.target.checked)}
                className="h-4 w-4 text-neutral-900 dark:text-white rounded focus:ring-neutral-400 cursor-pointer"
              />
              <span className="text-xs text-neutral-700 dark:text-neutral-300">
                Sign out all other device sessions after changing password
              </span>
            </label>
          </div>

          <div className="pt-2 flex justify-end">
            <Button
              type="submit"
              loading={savingPassword}
              leftIcon={<Save className="h-4 w-4" />}
            >
              Update Password
            </Button>
          </div>
        </form>
      </div>

      {/* Active Sessions & Devices Management */}
      <div className="bg-card rounded-2xl border border-border p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-foreground" />
            <div>
              <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
                Active Sessions & Devices
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                List of authenticated Sanctum session tokens across your devices.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              loading={loadingTokens}
              onClick={fetchTokens}
              leftIcon={<RefreshCw className="h-3 w-3" />}
              className="text-xs h-8"
            >
              Refresh
            </Button>

            {tokens.length > 1 && (
              <Button
                size="sm"
                variant="danger"
                onClick={() => setIsRevokeOthersModalOpen(true)}
                leftIcon={<LogOut className="h-3 w-3" />}
                className="text-xs h-8"
              >
                Sign Out All Other Sessions
              </Button>
            )}
          </div>
        </div>

        {loadingTokens ? (
          <div className="p-8 text-center text-xs text-neutral-400 dark:text-neutral-500 animate-pulse">
            Loading active sessions...
          </div>
        ) : tokens.length === 0 ? (
          <div className="p-6 text-center text-xs text-neutral-500 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-800/30 dark:bg-neutral-800/40 rounded-xl">
            No active sessions found.
          </div>
        ) : (
          <div className="space-y-3">
            {tokens.map((token) => (
              <motion.div
                key={token.id}
                layout
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  token.is_current
                    ? 'border-neutral-900 dark:border-white bg-neutral-100 dark:bg-neutral-800'
                    : 'border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-neutral-800/20'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`p-2.5 rounded-lg shrink-0 ${
                      token.is_current
                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs'
                        : 'bg-neutral-200 dark:bg-neutral-700 dark:bg-[#202020] text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {getDeviceIcon(token.name)}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-foreground">
                        {token.name}
                      </span>
                      {token.is_current && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-200 dark:bg-neutral-700 text-foreground border border-neutral-300 dark:border-neutral-600">
                          This Device
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-neutral-500 dark:text-neutral-400 flex-wrap">
                      <span>Created: {formatDate(token.created_at)}</span>
                      {token.last_used_at && (
                        <span>• Last active: {formatDate(token.last_used_at)}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="self-end sm:self-center shrink-0">
                  <Button
                    size="sm"
                    variant={token.is_current ? 'outline' : 'ghost'}
                    onClick={() => setSelectedTokenToRevoke(token)}
                    leftIcon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
                    className={`text-xs h-8 ${
                      token.is_current
                        ? 'text-neutral-700 dark:text-neutral-300'
                        : 'text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                    }`}
                  >
                    {token.is_current ? 'Sign Out This Session' : 'Revoke Access'}
                  </Button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Confirmation Modal: Revoke Single Session */}
      <Modal
        isOpen={Boolean(selectedTokenToRevoke)}
        onClose={() => setSelectedTokenToRevoke(null)}
        title={selectedTokenToRevoke?.is_current ? 'End Current Session?' : 'Revoke Device Access?'}
        maxWidth="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedTokenToRevoke(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={revokingTokenId === selectedTokenToRevoke?.id}
              onClick={handleConfirmRevokeSingle}
            >
              {selectedTokenToRevoke?.is_current ? 'Yes, Sign Out Now' : 'Yes, Revoke Access'}
            </Button>
          </div>
        }
      >
        <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
          {selectedTokenToRevoke?.is_current
            ? 'You will be signed out of this browser session and redirected to the sign-in page.'
            : `Device "${selectedTokenToRevoke?.name}" will immediately lose access to your account.`}
        </p>
      </Modal>

      {/* Confirmation Modal: Revoke All Other Sessions */}
      <Modal
        isOpen={isRevokeOthersModalOpen}
        onClose={() => setIsRevokeOthersModalOpen(false)}
        title="Sign Out All Other Sessions?"
        maxWidth="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsRevokeOthersModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={revokingOthers}
              onClick={handleConfirmRevokeOthers}
            >
              Sign Out All
            </Button>
          </div>
        }
      >
        <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
          All other connected device sessions will be revoked immediately. Only your current browser session will remain active.
        </p>
      </Modal>
    </div>
  );
}
