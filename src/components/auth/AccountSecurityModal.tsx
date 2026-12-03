import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  KeyRound,
  Laptop,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AuthFetchFn,
  AuthUserProfile,
  DesktopOfflineBundle,
  LicenseSummary,
} from '../../types/auth';
import { triggerDownload } from '../../engine/exporters';

interface SessionRow {
  id: string;
  familyId: string;
  deviceLabel: string;
  used: boolean;
  revoked: boolean;
  isCurrent: boolean;
  createdAt: string;
  expiresAt: string;
}

interface AccountSecurityModalProps {
  open: boolean;
  onClose: () => void;
  user: AuthUserProfile;
  license: LicenseSummary | null;
  offlineMode: boolean;
  onToggleOfflineMode: () => void;
  authFetch: AuthFetchFn;
  onRotateRefreshToken: () => Promise<boolean>;
  onUserUpdated: (u: AuthUserProfile) => void;
  onSaveOfflineBundle: (bundle: DesktopOfflineBundle) => void;
  onSignOut: () => void;
}

export const AccountSecurityModal: React.FC<AccountSecurityModalProps> = ({
  open,
  onClose,
  user,
  license,
  offlineMode,
  onToggleOfflineMode,
  authFetch,
  onRotateRefreshToken,
  onUserUpdated,
  onSaveOfflineBundle,
  onSignOut,
}) => {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [otpauthUrl, setOtpauthUrl] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [offlineBundle, setOfflineBundle] = useState<DesktopOfflineBundle | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function loadSessions() {
    if (offlineMode) return;
    try {
      const res = await authFetch('/api/v1/auth/sessions');
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions ?? []);
      }
    } catch {
      // Ignore while offline
    }
  }

  useEffect(() => {
    if (open) {
      setErrorMsg(null);
      setStatusMsg(null);
      void loadSessions();
    }
  }, [open, offlineMode]);

  if (!open) return null;

  async function handleStart2faSetup() {
    setErrorMsg(null);
    setStatusMsg(null);
    const res = await authFetch('/api/v1/auth/2fa/setup', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Unable to start 2FA setup.');
      return;
    }
    setTotpSecret(data.secret);
    setOtpauthUrl(data.otpauthUrl);
  }

  async function handleEnable2fa(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const res = await authFetch('/api/v1/auth/2fa/enable', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: totpCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'TOTP verification failed.');
      return;
    }
    onUserUpdated(data.user);
    setTotpSecret(null);
    setOtpauthUrl(null);
    setTotpCode('');
    setStatusMsg('TOTP Two-Factor Authentication is now active on your account.');
  }

  async function handleDisable2fa(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const res = await authFetch('/api/v1/auth/2fa/disable', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: disableCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Unable to disable 2FA.');
      return;
    }
    onUserUpdated(data.user);
    setDisableCode('');
    setStatusMsg('Two-Factor Authentication disabled.');
  }

  async function handleRevokeSession(sessionId: string) {
    setErrorMsg(null);
    const res = await authFetch(`/api/v1/auth/sessions/${sessionId}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setStatusMsg(`Revoked session ${sessionId}.`);
      await loadSessions();
    }
  }

  async function handleManualTokenRotation() {
    setErrorMsg(null);
    const ok = await onRotateRefreshToken();
    if (ok) {
      setStatusMsg('Refresh token rotated safely; prior refresh token marked used.');
      await loadSessions();
    } else {
      setErrorMsg('Token rotation failed or session already revoked.');
    }
  }

  async function handleIssueOfflineBundle() {
    setErrorMsg(null);
    const res = await authFetch('/api/v1/auth/desktop-offline-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceLabel: 'REACH MODA Qt Workstation' }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Failed to issue desktop offline session.');
      return;
    }
    setOfflineBundle(data);
    onSaveOfflineBundle(data);
    setStatusMsg('Ed25519 offline desktop session issued and cached for offline CAD access.');
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white dark:bg-[#171C28]/95 dark:backdrop-blur-xl border border-slate-200 dark:border-white/15 rounded-xl shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-white/12 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Account Security, 2FA & Desktop Offline Access</h2>
            <p className="text-xs text-slate-500">
              {user.fullName} · {user.email} · {user.role}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-xs">
          {errorMsg && (
            <div className="p-2.5 rounded border border-rose-200 bg-rose-50 text-rose-700">
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="p-2.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* Desktop Offline Mode & Signed Session */}
          <div className="p-4 rounded border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-semibold flex items-center gap-1.5">
                <WifiOff className="w-3.5 h-3.5 text-blue-600" />
                Desktop Cloud & Offline Authorization Status
              </div>
              <button
                type="button"
                onClick={onToggleOfflineMode}
                className={`px-2.5 py-1 rounded border font-medium ${
                  offlineMode
                    ? 'border-amber-500 bg-amber-50 text-amber-800'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {offlineMode ? 'Offline Mode Active (Switch Online)' : 'Simulate Cloud Offline'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-500">
              <div>
                Organization: <span className="text-slate-900 dark:text-white font-medium">{user.organizationName}</span>
              </div>
              <div>
                License:{' '}
                <span className="font-mono text-slate-900 dark:text-white">
                  {license ? `${license.id} (${license.licenseType})` : 'No active org license'}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={offlineMode}
                onClick={handleIssueOfflineBundle}
                className="px-3 py-1.5 bg-slate-900 dark:bg-blue-600 text-white rounded font-medium disabled:opacity-50"
              >
                Authorize Offline Desktop Session (.rmoda-session)
              </button>
              {offlineBundle && (
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload(
                      'reach-moda-desktop.rmoda-session',
                      JSON.stringify(offlineBundle, null, 2),
                      'application/json',
                    )
                  }
                  className="flex items-center gap-1 px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download .rmoda-session
                </button>
              )}
            </div>
          </div>

          {/* TOTP Two-Factor Authentication */}
          <div className="p-4 rounded border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-semibold flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                Two-Factor Authentication (RFC 6238 TOTP)
              </div>
              <span
                className={`font-medium ${
                  user.twoFactorEnabled ? 'text-emerald-600' : 'text-slate-400'
                }`}
              >
                {user.twoFactorEnabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>

            {!user.twoFactorEnabled && !totpSecret && (
              <button
                type="button"
                disabled={offlineMode}
                onClick={handleStart2faSetup}
                className="px-3 py-1.5 bg-blue-600 text-white rounded font-medium disabled:opacity-50"
              >
                Enroll Authenticator App
              </button>
            )}

            {totpSecret && (
              <form onSubmit={handleEnable2fa} className="space-y-3 pt-1">
                <div className="p-3 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1.5">
                  <div className="font-medium">Authenticator Base32 Secret Key:</div>
                  <div className="font-mono text-xs select-all break-all text-blue-600">
                    {totpSecret}
                  </div>
                  {otpauthUrl && (
                    <div className="text-[11px] text-slate-400 break-all font-mono">
                      {otpauthUrl}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="Enter 6-digit code"
                    className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-emerald-600 text-white rounded font-medium"
                  >
                    Confirm & Enable 2FA
                  </button>
                </div>
              </form>
            )}

            {user.twoFactorEnabled && (
              <form onSubmit={handleDisable2fa} className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={disableCode}
                  onChange={(e) => setDisableCode(e.target.value)}
                  placeholder="Current 6-digit TOTP"
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums"
                />
                <button
                  type="submit"
                  disabled={offlineMode}
                  className="px-3 py-1.5 border border-rose-300 text-rose-700 rounded hover:bg-rose-50 disabled:opacity-50"
                >
                  Disable 2FA
                </button>
              </form>
            )}
          </div>

          {/* Rotating Refresh Sessions */}
          <div className="p-4 rounded border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-semibold flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                Active & Rotated Refresh Sessions
              </div>
              <button
                type="button"
                disabled={offlineMode}
                onClick={handleManualTokenRotation}
                className="flex items-center gap-1 px-2.5 py-1 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                <RefreshCw className="w-3 h-3" />
                Rotate Refresh Token
              </button>
            </div>

            <div className="space-y-1.5 max-h-44 overflow-y-auto">
              {sessions.length === 0 && (
                <div className="text-slate-400">
                  {offlineMode ? 'Session list unavailable in offline mode.' : 'No recorded sessions.'}
                </div>
              )}
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="p-2 rounded border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Laptop className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium truncate">
                        {s.deviceLabel}{' '}
                        {s.isCurrent && (
                          <span className="text-blue-600 font-mono">(Current)</span>
                        )}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400">
                        {s.id} · {s.revoked ? 'REVOKED' : s.used ? 'ROTATED' : 'ACTIVE'}
                      </div>
                    </div>
                  </div>
                  {!s.revoked && !offlineMode && (
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(s.id)}
                      className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                      title="Revoke session family"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onSignOut}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 text-white rounded font-medium hover:bg-rose-700"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out & Revoke Session
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
