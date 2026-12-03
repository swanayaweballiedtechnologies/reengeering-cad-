import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  HardDriveDownload,
  KeyRound,
  Lock,
  MailCheck,
  ShieldCheck,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleAuthProvider,
  handleFirestoreError,
  testFirestoreConnection,
} from '../../lib/firebase';
import {
  AuthUserProfile,
  DesktopOfflineBundle,
} from '../../types/auth';

interface AuthPortalProps {
  offlineCacheKey: string;
  initialTab?: 'signin' | 'register';
  onBackToHome?: () => void;
  onAuthenticated: (payload: {
    user: AuthUserProfile;
    accessToken: string;
    refreshToken: string;
  }) => void;
  onEnterOfflineSession: (bundle: DesktopOfflineBundle) => void;
}

type AuthTab =
  | 'signin'
  | 'register'
  | 'verify'
  | 'forgot'
  | 'reset'
  | '2fa'
  | 'claim-admin';

export const AuthPortal: React.FC<AuthPortalProps> = ({
  offlineCacheKey,
  initialTab = 'signin',
  onBackToHome,
  onAuthenticated,
  onEnterOfflineSession,
}) => {
  const [tab, setTab] = useState<AuthTab>(initialTab);
  const [adminClaimed, setAdminClaimed] = useState(true);
  const [bootstrapEmail, setBootstrapEmail] = useState('swanayamediaenterprisesadmins@gmail.com');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [accountType, setAccountType] = useState<'Fashion Professional' | 'Student'>('Fashion Professional');
  const [organizationName, setOrganizationName] = useState('');
  const [deviceLabel, setDeviceLabel] = useState('REACH MODA Desktop (Qt/Web)');

  const [verificationToken, setVerificationToken] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [totpCode, setTotpCode] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cachedOfflineBundle, setCachedOfflineBundle] = useState<DesktopOfflineBundle | null>(null);

  const offlineFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void testFirestoreConnection();

    try {
      const raw = localStorage.getItem(offlineCacheKey);
      if (raw) {
        const parsed = JSON.parse(raw) as DesktopOfflineBundle;
        if (parsed?.payload?.format === 'REACH_MODA_DESKTOP_SESSION_V1') {
          setCachedOfflineBundle(parsed);
        }
      }
    } catch {
      // Ignore malformed cache
    }

    fetch('/api/v1/auth/bootstrap-status')
      .then((res) => res.json())
      .then((data) => {
        if (typeof data.adminClaimed === 'boolean') {
          setAdminClaimed(data.adminClaimed);
          if (!data.adminClaimed && data.bootstrapEmail) {
            setBootstrapEmail(data.bootstrapEmail);
          }
        }
      })
      .catch(() => {
        // Backend offline; cached offline bundle remains usable
      });
  }, [offlineCacheKey]);

  async function syncGoogleUserToFirestore(
    uid: string,
    userEmail: string,
    displayName: string,
    role: string,
    orgId: string,
  ) {
    const safeDisplayName =
      (displayName || userEmail.split('@')[0] || 'REACH MODA User').trim().slice(0, 100) ||
      'REACH MODA User';
    const safeOrgId = orgId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128) || 'org-studio';
    const safeEmail = userEmail.trim().slice(0, 160);

    const publicRef = doc(db, 'users', uid);
    try {
      const existing = await getDoc(publicRef);
      if (!existing.exists()) {
        await setDoc(publicRef, {
          uid,
          displayName: safeDisplayName,
          role,
          organizationId: safeOrgId,
          status: 'active',
          twoFactorEnabled: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
      } catch {
        // Log captured inside handleFirestoreError without blocking backend auth session
      }
    }

    const privateRef = doc(db, 'users', uid, 'private', 'info');
    try {
      const existingPrivate = await getDoc(privateRef);
      if (!existingPrivate.exists()) {
        await setDoc(privateRef, {
          uid,
          email: safeEmail,
          emailVerified: true,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/info`);
      } catch {
        // Logged
      }
    }
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, deviceLabel }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === 'EMAIL_UNVERIFIED') {
          setTab('verify');
        }
        throw new Error(data.error || 'Sign in failed.');
      }
      if (data.requiresTwoFactor) {
        setChallengeToken(data.challengeToken);
        setTotpCode('');
        setTab('2fa');
        return;
      }
      onAuthenticated({
        user: data.user,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  async function handleClaimAdmin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/v1/auth/claim-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: bootstrapEmail,
          fullName: fullName || 'Swanaya Media Super Admin',
          password,
          deviceLabel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Admin bootstrap claim failed.');
      setAdminClaimed(true);
      onAuthenticated({
        user: data.user,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to configure Super Admin.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          password,
          accountType,
          organizationName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed.');
      if (data.verificationTokenPreview) {
        setVerificationToken(data.verificationTokenPreview);
      }
      setNotice(
        'Account created. Enter your verification token below to confirm your email before signing in.',
      );
      setTab('verify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration error.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyEmail(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/v1/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: verificationToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed.');
      setNotice('Email verified. You can now sign in with your Argon2id credentials.');
      setTab('signin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify email.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify2fa(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/auth/verify-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeToken, code: totpCode, deviceLabel }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '2FA verification failed.');
      onAuthenticated({
        user: data.user,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '2FA verification error.');
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/v1/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Recovery request failed.');
      if (data.resetTokenPreview) {
        setResetToken(data.resetTokenPreview);
      }
      setNotice(data.message);
      setTab('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request password recovery.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Password reset failed.');
      setNotice('Password updated and all prior sessions revoked. Sign in with your new password.');
      setPassword('');
      setTab('signin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset error.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const credential = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await credential.user.getIdToken();
      const res = await fetch('/api/v1/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken, deviceLabel }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Google authentication failed.');

      if (data.requiresTwoFactor) {
        setChallengeToken(data.challengeToken);
        setTotpCode('');
        setTab('2fa');
        return;
      }

      await syncGoogleUserToFirestore(
        credential.user.uid,
        data.user.email,
        data.user.fullName,
        data.user.role,
        data.user.organizationId,
      );

      onAuthenticated({
        user: data.user,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setLoading(false);
    }
  }

  function handleImportOfflineSession(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as DesktopOfflineBundle;
        if (
          parsed?.payload?.format !== 'REACH_MODA_DESKTOP_SESSION_V1' ||
          typeof parsed.signature !== 'string'
        ) {
          setError('Invalid .rmoda-session bundle.');
          return;
        }
        if (new Date(parsed.payload.offlineGraceUntil).getTime() < Date.now()) {
          setError('This offline desktop session has expired. Connect online to re-authorize.');
          return;
        }
        localStorage.setItem(offlineCacheKey, JSON.stringify(parsed));
        setCachedOfflineBundle(parsed);
        onEnterOfflineSession(parsed);
      } catch {
        setError('Unable to parse desktop offline session file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <div className="min-h-screen w-screen bg-[#080A10] text-[#F5F5F7] flex flex-col lg:flex-row relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 glass-vector-grid opacity-75"
      />
      {/* Left Architectural Brand Rail */}
      <aside className="relative z-10 lg:w-[440px] shrink-0 bg-[#0d111a]/90 backdrop-blur-xl text-[#F5F5F7] p-8 lg:p-10 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/12">
        <div className="space-y-8">
          <div>
            {onBackToHome && (
              <button
                type="button"
                onClick={onBackToHome}
                className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#A5A9B5] hover:text-[#C8A96B] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to REACH CAD Overview
              </button>
            )}
            <div className="text-xs font-medium tracking-wide text-[#C8A96B]">
              Swanaya Media Enterprises
            </div>
            <h1 className="mt-2 font-editorial text-3xl font-semibold tracking-tight text-[#F5F5F7]">
              REACH CAD Fashion Edition
            </h1>
            <p className="mt-1.5 text-xs text-[#A5A9B5]">
              REACH MODA Studio Access · Swanaya Web Allied Technologies
            </p>
          </div>

          <div className="space-y-3 border-t border-white/12 pt-6 text-xs">
            <div className="font-semibold text-[#F5F5F7]">
              Security &amp; Licensing Architecture
            </div>
            <ul className="space-y-2.5 text-[#A5A9B5]">
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#C8A96B] shrink-0 mt-0.5" />
                <span>Argon2id credential hashing &amp; rotating refresh token families with reuse revocation</span>
              </li>
              <li className="flex items-start gap-2.5">
                <KeyRound className="w-4 h-4 text-[#8C9EFF] shrink-0 mt-0.5" />
                <span>RFC 6238 TOTP two-factor authentication &amp; strict backend role isolation</span>
              </li>
              <li className="flex items-start gap-2.5">
                <HardDriveDownload className="w-4 h-4 text-[#C8A96B] shrink-0 mt-0.5" />
                <span>Ed25519 signed desktop certificates (.rlic) with 3-device enforcement &amp; offline CAD access</span>
              </li>
            </ul>
          </div>

          {!adminClaimed && (
            <div className="p-4 rounded-lg border border-[#8C9EFF]/40 bg-[#171C28]/80 space-y-2">
              <div className="text-xs font-semibold text-[#F5F5F7]">
                First-Run Super Admin Bootstrap Available
              </div>
              <p className="text-[11px] text-[#A5A9B5] leading-relaxed">
                Claim the initial Super Admin account for{' '}
                <span className="font-mono text-[#F5F5F7]">{bootstrapEmail}</span> to manage roles, organizations, and Ed25519 licenses.
              </p>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setNotice(null);
                  setTab('claim-admin');
                }}
                className="w-full py-1.5 px-3 text-xs font-semibold bg-[#8C9EFF] hover:bg-[#a3b1ff] text-[#080A10] rounded transition-colors"
              >
                Configure Super Admin Credentials
              </button>
            </div>
          )}
        </div>

        {/* Desktop Offline Session Access */}
        <div className="mt-8 pt-6 border-t border-white/12 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#F5F5F7] flex items-center gap-1.5">
              <WifiOff className="w-3.5 h-3.5 text-[#C8A96B]" />
              Desktop Offline Authorization
            </span>
          </div>
          {cachedOfflineBundle ? (
            <button
              type="button"
              onClick={() => onEnterOfflineSession(cachedOfflineBundle)}
              className="w-full p-2.5 rounded border border-emerald-500/40 bg-emerald-950/30 text-left hover:bg-emerald-950/50 transition-colors"
            >
              <div className="text-xs font-semibold text-emerald-300 flex items-center justify-between">
                <span>Resume Offline ({cachedOfflineBundle.payload.role})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
              <div className="text-[11px] text-[#A5A9B5] mt-0.5 truncate">
                {cachedOfflineBundle.payload.email} · License {cachedOfflineBundle.payload.licenseId}
              </div>
            </button>
          ) : (
            <p className="text-[11px] text-[#A5A9B5]">
              No cached offline session found. Sign in online once or import a signed{' '}
              <span className="font-mono text-[#F5F5F7]">.rmoda-session</span> file.
            </p>
          )}
          <input
            ref={offlineFileRef}
            type="file"
            accept=".rmoda-session,.json"
            onChange={handleImportOfflineSession}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => offlineFileRef.current?.click()}
            className="w-full py-1.5 px-3 text-[11px] font-medium border border-white/15 hover:border-[#8C9EFF]/60 text-[#F5F5F7] rounded transition-colors"
          >
            Import Signed .rmoda-session File
          </button>
        </div>
      </aside>

      {/* Right Authentication Form Panel */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-6 sm:p-10 overflow-y-auto">
        <div className="w-full max-w-md glass-surface-elevated rounded-xl p-7 shadow-2xl space-y-5">
          {/* Primary Tabs */}
          <div className="flex items-center gap-4 border-b border-white/12 pb-3 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setTab('signin');
                setError(null);
              }}
              className={`pb-1 border-b-2 transition-colors ${
                tab === 'signin' || tab === '2fa'
                  ? 'border-[#C8A96B] text-[#F5F5F7] font-semibold'
                  : 'border-transparent text-[#A5A9B5] hover:text-[#F5F5F7]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError(null);
              }}
              className={`pb-1 border-b-2 transition-colors ${
                tab === 'register'
                  ? 'border-[#C8A96B] text-[#F5F5F7] font-semibold'
                  : 'border-transparent text-[#A5A9B5] hover:text-[#F5F5F7]'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('verify');
                setError(null);
              }}
              className={`pb-1 border-b-2 transition-colors ${
                tab === 'verify'
                  ? 'border-[#C8A96B] text-[#F5F5F7] font-semibold'
                  : 'border-transparent text-[#A5A9B5] hover:text-[#F5F5F7]'
              }`}
            >
              Verify Email
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('forgot');
                setError(null);
              }}
              className={`pb-1 border-b-2 transition-colors ${
                tab === 'forgot' || tab === 'reset'
                  ? 'border-[#C8A96B] text-[#F5F5F7] font-semibold'
                  : 'border-transparent text-[#A5A9B5] hover:text-[#F5F5F7]'
              }`}
            >
              Recovery
            </button>
          </div>

          {error && (
            <div className="p-3 rounded border border-rose-500/40 bg-rose-950/40 text-xs text-rose-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="p-3 rounded border border-emerald-500/40 bg-emerald-950/40 text-xs text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              <span>{notice}</span>
            </div>
          )}

          {tab === 'signin' && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#F5F5F7]">Sign in to REACH CAD</h2>
                <p className="text-xs text-[#A5A9B5] mt-0.5">
                  Role-routed CAD studios, administration, and license management.
                </p>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-[#A5A9B5] mb-1">Work or Academic Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="designer@atelier.com"
                    className="w-full px-3 py-2 rounded border border-white/15 bg-[#080A10]/80 text-[#F5F5F7] focus:outline-none focus:border-[#8C9EFF]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#A5A9B5] mb-1">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 10 characters"
                    className="w-full px-3 py-2 rounded border border-white/15 bg-[#080A10]/80 text-[#F5F5F7] focus:outline-none focus:border-[#8C9EFF]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#A5A9B5] mb-1">Workstation Label</label>
                  <input
                    type="text"
                    value={deviceLabel}
                    onChange={(e) => setDeviceLabel(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-white/15 bg-[#080A10]/80 text-[#F5F5F7] focus:outline-none focus:border-[#8C9EFF]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-xs font-semibold bg-[#C8A96B] text-[#080A10] rounded hover:bg-[#d6ba82] disabled:opacity-60 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Lock className="w-3.5 h-3.5" />
                {loading ? 'Verifying Argon2id Credentials...' : 'Sign In'}
              </button>

              <div className="relative py-1 flex items-center">
                <div className="flex-1 border-t border-white/12" />
                <span className="px-2 text-[11px] text-[#A5A9B5]">or</span>
                <div className="flex-1 border-t border-white/12" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full py-2.5 px-4 text-xs font-medium border border-white/15 bg-[#080A10]/60 text-[#F5F5F7] rounded hover:border-[#8C9EFF] flex items-center justify-center gap-2 transition-colors"
              >
                Continue with Google
              </button>
            </form>
          )}

          {tab === 'claim-admin' && (
            <form onSubmit={handleClaimAdmin} className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#F5F5F7]">Claim Super Admin Account</h2>
                <p className="text-xs text-[#A5A9B5] mt-0.5">
                  One-time cryptographic credential setup for Swanaya Media Enterprises.
                </p>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-[#A5A9B5] mb-1">Super Admin Email</label>
                  <input
                    type="email"
                    readOnly
                    value={bootstrapEmail}
                    className="w-full px-3 py-2 rounded border border-white/15 bg-[#080A10]/60 font-mono text-[#A5A9B5]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#A5A9B5] mb-1">Administrator Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Swanaya Media Super Admin"
                    className="w-full px-3 py-2 rounded border border-white/15 bg-[#080A10]/80 text-[#F5F5F7] focus:outline-none focus:border-[#8C9EFF]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#A5A9B5] mb-1">Set Master Password (Argon2id)</label>
                  <input
                    type="password"
                    required
                    minLength={10}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 10 characters"
                    className="w-full px-3 py-2 rounded border border-white/15 bg-[#080A10]/80 text-[#F5F5F7] focus:outline-none focus:border-[#8C9EFF]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-xs font-semibold bg-[#8C9EFF] text-[#080A10] rounded hover:bg-[#a3b1ff] disabled:opacity-60 transition-colors"
              >
                {loading ? 'Hashing & Provisioning...' : 'Initialize Super Admin'}
              </button>
            </form>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#F5F5F7]">Register REACH CAD Account</h2>
                <p className="text-xs text-[#A5A9B5] mt-0.5">
                  Public signup is scoped to Fashion Professional and Student accounts.
                </p>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-[#A5A9B5] mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aarav Nair"
                    className="w-full px-3 py-2 rounded border border-white/15 bg-[#080A10]/80 text-[#F5F5F7] focus:outline-none focus:border-[#8C9EFF]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#A5A9B5] mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@studio.com"
                    className="w-full px-3 py-2 rounded border border-white/15 bg-[#080A10]/80 text-[#F5F5F7] focus:outline-none focus:border-[#8C9EFF]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#A5A9B5] mb-1">Account Role</label>
                  <select
                    value={accountType}
                    onChange={(e) =>
                      setAccountType(e.target.value as 'Fashion Professional' | 'Student')
                    }
                    className="w-full px-3 py-2 rounded border border-white/15 bg-[#080A10]/80 text-[#F5F5F7] focus:outline-none focus:border-[#8C9EFF]"
                  >
                    <option value="Fashion Professional">Fashion Professional (30-Day Atelier Trial)</option>
                    <option value="Student">Student (Nordic Fashion Academy)</option>
                  </select>
                </div>
                {accountType === 'Fashion Professional' && (
                  <div>
                    <label className="block font-medium text-[#A5A9B5] mb-1">Studio / Atelier Name</label>
                    <input
                      type="text"
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      placeholder="Nair Pattern Studio"
                      className="w-full px-3 py-2 rounded border border-white/15 bg-[#080A10]/80 text-[#F5F5F7] focus:outline-none focus:border-[#8C9EFF]"
                    />
                  </div>
                )}
                <div>
                  <label className="block font-medium text-[#A5A9B5] mb-1">Password (min 10 chars)</label>
                  <input
                    type="password"
                    required
                    minLength={10}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-white/15 bg-[#080A10]/80 text-[#F5F5F7] focus:outline-none focus:border-[#8C9EFF]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-xs font-semibold bg-[#C8A96B] text-[#080A10] rounded hover:bg-[#d6ba82] flex items-center justify-center gap-1.5 transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {loading ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>
          )}

          {tab === 'verify' && (
            <form onSubmit={handleVerifyEmail} className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#F5F5F7]">Email Verification</h2>
                <p className="text-xs text-[#A5A9B5] mt-0.5">
                  Confirm ownership of your email address to activate your account.
                </p>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-[#A5A9B5] mb-1">Verification Token</label>
                  <input
                    type="text"
                    required
                    value={verificationToken}
                    onChange={(e) => setVerificationToken(e.target.value)}
                    placeholder="verify_..."
                    className="w-full px-3 py-2 rounded border border-white/15 bg-[#080A10]/80 text-[#F5F5F7] font-mono focus:outline-none focus:border-[#8C9EFF]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-xs font-semibold bg-[#8C9EFF] text-[#080A10] rounded hover:bg-[#a3b1ff] flex items-center justify-center gap-1.5 transition-colors"
              >
                <MailCheck className="w-3.5 h-3.5" />
                {loading ? 'Confirming Token...' : 'Verify Email'}
              </button>
            </form>
          )}

          {tab === '2fa' && (
            <form onSubmit={handleVerify2fa} className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#F5F5F7]">Two-Factor Authentication</h2>
                <p className="text-xs text-[#A5A9B5] mt-0.5">
                  Enter the 6-digit TOTP code from your authenticator app.
                </p>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-[#A5A9B5] mb-1">6-Digit Authenticator Code</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="000000"
                    className="w-full px-3 py-2 rounded border border-white/15 bg-[#080A10]/80 text-[#F5F5F7] font-mono text-center text-base tracking-[0.3em] tabular-nums focus:outline-none focus:border-[#8C9EFF]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-xs font-semibold bg-[#C8A96B] text-[#080A10] rounded hover:bg-[#d6ba82] transition-colors"
              >
                {loading ? 'Verifying TOTP...' : 'Verify & Continue'}
              </button>
            </form>
          )}

          {tab === 'forgot' && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#F5F5F7]">Password Recovery</h2>
                <p className="text-xs text-[#A5A9B5] mt-0.5">
                  Request a single-use recovery token (revokes all active sessions upon reset).
                </p>
              </div>
              <div className="text-xs">
                <label className="block font-medium text-[#A5A9B5] mb-1">Account Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded border border-white/15 bg-[#080A10]/80 text-[#F5F5F7] focus:outline-none focus:border-[#8C9EFF]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-xs font-semibold bg-[#8C9EFF] text-[#080A10] rounded hover:bg-[#a3b1ff] transition-colors"
              >
                {loading ? 'Issuing Recovery Token...' : 'Request Password Reset'}
              </button>
            </form>
          )}

          {tab === 'reset' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#F5F5F7]">Set New Password</h2>
                <p className="text-xs text-[#A5A9B5] mt-0.5">
                  Enter your recovery token and a new password (Argon2id).
                </p>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-[#A5A9B5] mb-1">Recovery Token</label>
                  <input
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-white/15 bg-[#080A10]/80 text-[#F5F5F7] font-mono focus:outline-none focus:border-[#8C9EFF]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#A5A9B5] mb-1">New Password (min 10 chars)</label>
                  <input
                    type="password"
                    required
                    minLength={10}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-white/15 bg-[#080A10]/80 text-[#F5F5F7] focus:outline-none focus:border-[#8C9EFF]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-xs font-semibold bg-[#C8A96B] text-[#080A10] rounded hover:bg-[#d6ba82] transition-colors"
              >
                {loading ? 'Updating Credentials...' : 'Reset Password'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};
