import crypto from 'node:crypto';
import fs from 'node:fs';
import { argon2id } from '@noble/hashes/argon2.js';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const firebaseConfig = JSON.parse(
  fs.readFileSync(new URL('../../firebase-applet-config.json', import.meta.url), 'utf8'),
) as { projectId: string; firestoreDatabaseId?: string };

// Initialize Firebase Admin solely for stateless verifyIdToken() (requires zero IAM)
if (!getApps().length) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

export const firebaseAdminAuth = getAuth();

export type ReachModaRole =
  | 'Super Admin'
  | 'License Manager'
  | 'Institution Admin'
  | 'Teacher / Instructor'
  | 'Fashion Professional'
  | 'Student'
  | 'Enterprise Team Member';

export const ALL_ROLES: ReachModaRole[] = [
  'Super Admin',
  'License Manager',
  'Institution Admin',
  'Teacher / Instructor',
  'Fashion Professional',
  'Student',
  'Enterprise Team Member',
];

export const BOOTSTRAP_ADMIN_EMAIL = 'swanayamediaenterprisesadmins@gmail.com';

export interface AuthOrganization {
  id: string;
  name: string;
  segment: 'Education' | 'Professional' | 'Enterprise';
  status: 'active' | 'suspended';
  createdAt: string;
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: ReachModaRole;
  organizationId: string;
  status: 'active' | 'suspended' | 'pending_verification';
  emailVerified: boolean;
  passwordHash: string | null; // Argon2id PHC string
  twoFactorEnabled: boolean;
  totpSecret: string | null;
  pendingTotpSecret?: string | null;
  googleLinked: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface RefreshSessionRecord {
  id: string;
  familyId: string;
  userId: string;
  tokenHash: string;
  deviceLabel: string;
  used: boolean;
  revoked: boolean;
  createdAt: string;
  expiresAt: number;
}

export interface VerificationTokenRecord {
  tokenHash: string;
  userId: string;
  purpose: 'email_verify' | 'password_reset';
  expiresAt: number;
  consumed: boolean;
}

export interface AuthAuditEntry {
  id: string;
  actorId: string;
  actorEmail: string;
  organizationId: string;
  eventType: string;
  summary: string;
  ipAddress: string;
  timestamp: string;
}

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: ReachModaRole;
  orgId: string;
  sid: string;
  iat: number;
  exp: number;
}

const TOKEN_SIGNING_SECRET =
  process.env.AUTH_TOKEN_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

// ============================================================================
// Argon2id Password Hashing (RFC 9106)
// ============================================================================

const ARGON_OPTS = { t: 2, m: 32768, p: 1, dkLen: 32 };

export function hashPasswordArgon2id(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = argon2id(new TextEncoder().encode(password), salt, ARGON_OPTS);
  const saltB64 = Buffer.from(salt).toString('base64');
  const hashB64 = Buffer.from(hash).toString('base64');
  return `$argon2id$v=19$m=${ARGON_OPTS.m},t=${ARGON_OPTS.t},p=${ARGON_OPTS.p}$${saltB64}$${hashB64}`;
}

export function verifyPasswordArgon2id(password: string, phcString: string): boolean {
  try {
    const parts = phcString.split('$');
    if (parts.length !== 6 || parts[1] !== 'argon2id') return false;
    const params = Object.fromEntries(
      parts[3].split(',').map((kv) => {
        const [k, v] = kv.split('=');
        return [k, Number(v)];
      }),
    );
    const salt = Buffer.from(parts[4], 'base64');
    const expected = Buffer.from(parts[5], 'base64');
    const derived = argon2id(new TextEncoder().encode(password), salt, {
      m: params.m || ARGON_OPTS.m,
      t: params.t || ARGON_OPTS.t,
      p: params.p || ARGON_OPTS.p,
      dkLen: expected.length,
    });
    return crypto.timingSafeEqual(Buffer.from(derived), expected);
  } catch {
    return false;
  }
}

// ============================================================================
// RFC 6238 TOTP Two-Factor Authentication
// ============================================================================

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateTotpSecret(): string {
  const bytes = crypto.randomBytes(20);
  let bits = '';
  for (const b of bytes) {
    bits += b.toString(2).padStart(8, '0');
  }
  let base32 = '';
  for (let i = 0; i + 5 <= bits.length; i += 5) {
    base32 += BASE32_ALPHABET[parseInt(bits.slice(i, i + 5), 2)];
  }
  return base32;
}

function decodeBase32(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = '';
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx >= 0) bits += idx.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

export function computeTotpCode(secretBase32: string, stepOffset = 0): string {
  const key = decodeBase32(secretBase32);
  const counter = Math.floor(Date.now() / 1000 / 30) + stepOffset;
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const bin =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(bin % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(secretBase32: string, userCode: string): boolean {
  const clean = userCode.trim();
  if (!/^\d{6}$/.test(clean)) return false;
  for (const offset of [-1, 0, 1]) {
    const expected = computeTotpCode(secretBase32, offset);
    if (crypto.timingSafeEqual(Buffer.from(clean), Buffer.from(expected))) {
      return true;
    }
  }
  return false;
}

// ============================================================================
// Short-Lived Access Token & MFA Challenge Token Signing
// ============================================================================

export function signAccessToken(payload: AccessTokenPayload): string {
  const headerB64 = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const bodyB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', TOKEN_SIGNING_SECRET)
    .update(`${headerB64}.${bodyB64}`)
    .digest('base64url');
  return `${headerB64}.${bodyB64}.${sig}`;
}

export function verifyAccessToken(token: string): AccessTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [h, b, s] = parts;
    const expected = crypto
      .createHmac('sha256', TOKEN_SIGNING_SECRET)
      .update(`${h}.${b}`)
      .digest('base64url');
    if (!crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected))) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(b, 'base64url').toString('utf8')) as AccessTokenPayload;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function signMfaChallengeToken(userId: string): string {
  const exp = Math.floor(Date.now() / 1000) + 300; // 5 min
  const payload = Buffer.from(JSON.stringify({ sub: userId, exp, kind: 'mfa' })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', TOKEN_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyMfaChallengeToken(token: string): string | null {
  try {
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return null;
    const expected = crypto
      .createHmac('sha256', TOKEN_SIGNING_SECRET)
      .update(payload)
      .digest('base64url');
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub: string;
      exp: number;
      kind: string;
    };
    if (data.kind !== 'mfa' || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data.sub;
  } catch {
    return null;
  }
}

export function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

// ============================================================================
// In-Memory Auth Store (Seeded Orgs & Users with Argon2id hashes — no admin backdoor)
// ============================================================================

export const organizations: AuthOrganization[] = [
  {
    id: 'org-swanaya-hq',
    name: 'Swanaya Media Enterprises',
    segment: 'Enterprise',
    status: 'active',
    createdAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'org-nordic-academy',
    name: 'Nordic Fashion Academy',
    segment: 'Education',
    status: 'active',
    createdAt: '2026-02-15T09:00:00.000Z',
  },
  {
    id: 'org-moreau-atelier',
    name: 'Moreau Atelier Paris',
    segment: 'Professional',
    status: 'active',
    createdAt: '2026-03-14T09:00:00.000Z',
  },
  {
    id: 'org-kurokawa-mfg',
    name: 'Kurokawa Apparel Group',
    segment: 'Enterprise',
    status: 'active',
    createdAt: '2026-04-01T10:00:00.000Z',
  },
];

// Non-admin organizational roster metadata (users authenticate via registration, Google Sign-In, or claimed Admin)
export const authUsers: AuthUser[] = [
  {
    id: 'usr-lic-mgr',
    fullName: 'Arjun Deshmukh',
    email: 'licensing@swanayamedia.example',
    role: 'License Manager',
    organizationId: 'org-swanaya-hq',
    status: 'active',
    emailVerified: true,
    passwordHash: null,
    twoFactorEnabled: false,
    totpSecret: null,
    googleLinked: false,
    createdAt: '2026-01-15T08:00:00.000Z',
    lastLoginAt: null,
  },
  {
    id: 'usr-inst-admin',
    fullName: 'Astrid Lindholm',
    email: 'dean@nordic-fashion-academy.example',
    role: 'Institution Admin',
    organizationId: 'org-nordic-academy',
    status: 'active',
    emailVerified: true,
    passwordHash: null,
    twoFactorEnabled: false,
    totpSecret: null,
    googleLinked: false,
    createdAt: '2026-02-16T09:00:00.000Z',
    lastLoginAt: null,
  },
  {
    id: 'usr-teacher-01',
    fullName: 'Prof. Elena Rossi',
    email: 'elena.rossi@nordic-fashion-academy.example',
    role: 'Teacher / Instructor',
    organizationId: 'org-nordic-academy',
    status: 'active',
    emailVerified: true,
    passwordHash: null,
    twoFactorEnabled: false,
    totpSecret: null,
    googleLinked: false,
    createdAt: '2026-02-20T10:00:00.000Z',
    lastLoginAt: null,
  },
  {
    id: 'usr-student-01',
    fullName: 'Maya Lin',
    email: 'maya.lin@students.nordic-fashion.example',
    role: 'Student',
    organizationId: 'org-nordic-academy',
    status: 'active',
    emailVerified: true,
    passwordHash: null,
    twoFactorEnabled: false,
    totpSecret: null,
    googleLinked: false,
    createdAt: '2026-09-01T08:00:00.000Z',
    lastLoginAt: null,
  },
  {
    id: 'usr-pro-01',
    fullName: 'Claire Moreau',
    email: 'atelier@moreau-studios.example',
    role: 'Fashion Professional',
    organizationId: 'org-moreau-atelier',
    status: 'active',
    emailVerified: true,
    passwordHash: null,
    twoFactorEnabled: false,
    totpSecret: null,
    googleLinked: false,
    createdAt: '2026-03-14T09:00:00.000Z',
    lastLoginAt: null,
  },
  {
    id: 'usr-ent-01',
    fullName: 'Kenji Kurokawa',
    email: 'kenji@kurokawa-apparel.example',
    role: 'Enterprise Team Member',
    organizationId: 'org-kurokawa-mfg',
    status: 'active',
    emailVerified: true,
    passwordHash: null,
    twoFactorEnabled: false,
    totpSecret: null,
    googleLinked: false,
    createdAt: '2026-04-02T10:00:00.000Z',
    lastLoginAt: null,
  },
];

export const refreshSessions: RefreshSessionRecord[] = [];
export const verificationTokens: VerificationTokenRecord[] = [];
export const authAuditLogs: AuthAuditEntry[] = [
  {
    id: 'aud-init-1',
    actorId: 'system',
    actorEmail: 'system@reachmoda.local',
    organizationId: 'org-swanaya-hq',
    eventType: 'SYSTEM_INITIALIZED',
    summary: 'REACH MODA authentication & Ed25519 licensing engine ready',
    ipAddress: '127.0.0.1',
    timestamp: new Date().toISOString(),
  },
];

export function recordAuthAudit(
  actorId: string,
  actorEmail: string,
  organizationId: string,
  eventType: string,
  summary: string,
  ipAddress = '127.0.0.1',
) {
  authAuditLogs.unshift({
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    actorId,
    actorEmail,
    organizationId,
    eventType,
    summary,
    ipAddress,
    timestamp: new Date().toISOString(),
  });
  if (authAuditLogs.length > 200) {
    authAuditLogs.length = 200;
  }
}

export function sanitizeUser(u: AuthUser) {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    organizationId: u.organizationId,
    organizationName:
      organizations.find((o) => o.id === u.organizationId)?.name ?? 'Independent Studio',
    status: u.status,
    emailVerified: u.emailVerified,
    twoFactorEnabled: u.twoFactorEnabled,
    googleLinked: u.googleLinked,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
  };
}

// ============================================================================
// Sliding-Window Rate Limiter for Auth Endpoints
// ============================================================================

const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(key: string, maxRequests = 25, windowMs = 60_000): boolean {
  const now = Date.now();
  const hits = (rateBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (hits.length >= maxRequests) {
    rateBuckets.set(key, hits);
    return false;
  }
  hits.push(now);
  rateBuckets.set(key, hits);
  return true;
}

export function issueSessionTokens(user: AuthUser, deviceLabel = 'Web Atelier', familyId?: string) {
  const sid = `ses-${crypto.randomBytes(6).toString('hex')}`;
  const fam = familyId || `fam-${crypto.randomBytes(6).toString('hex')}`;
  const nowSec = Math.floor(Date.now() / 1000);
  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
    orgId: user.organizationId,
    sid,
    iat: nowSec,
    exp: nowSec + 15 * 60, // 15 min short-lived access token
  });

  const rawRefreshToken = `rmrt_${crypto.randomBytes(32).toString('base64url')}`;
  const session: RefreshSessionRecord = {
    id: sid,
    familyId: fam,
    userId: user.id,
    tokenHash: sha256Hex(rawRefreshToken),
    deviceLabel: deviceLabel.slice(0, 64),
    used: false,
    revoked: false,
    createdAt: new Date().toISOString(),
    expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
  };
  refreshSessions.unshift(session);

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    expiresInSeconds: 900,
    sessionId: sid,
  };
}
