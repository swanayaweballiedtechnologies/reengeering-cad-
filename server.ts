import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { NextFunction, Request, Response } from 'express';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  ALL_ROLES,
  AccessTokenPayload,
  AuthUser,
  BOOTSTRAP_ADMIN_EMAIL,
  ReachModaRole,
  authAuditLogs,
  authUsers,
  checkRateLimit,
  firebaseAdminAuth,
  generateTotpSecret,
  hashPasswordArgon2id,
  issueSessionTokens,
  organizations,
  recordAuthAudit,
  refreshSessions,
  sanitizeUser,
  sha256Hex,
  signMfaChallengeToken,
  verificationTokens,
  verifyAccessToken,
  verifyMfaChallengeToken,
  verifyPasswordArgon2id,
  verifyTotpCode,
} from './src/server/authEngine.ts';
import { databaseRegistry } from './src/server/db/databaseRegistry.ts';
import { syncEngine } from './src/server/syncEngine.ts';
import { aiProviderManager, AiProviderType } from './src/server/aiProviderEngine.ts';
import { swanovaStore, validateEnquiryPayload } from './src/server/swanovaStore.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Optional env-configured Super Admin bootstrap (never hardcoded)
if (process.env.SUPER_ADMIN_PASSWORD?.trim()) {
  const existingAdmin = authUsers.find(
    (u) => u.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL,
  );
  if (!existingAdmin) {
    authUsers.unshift({
      id: 'usr-super-admin',
      fullName: 'Swanaya Media Super Admin',
      email: BOOTSTRAP_ADMIN_EMAIL,
      role: 'Super Admin',
      organizationId: 'org-swanaya-hq',
      status: 'active',
      emailVerified: true,
      passwordHash: hashPasswordArgon2id(process.env.SUPER_ADMIN_PASSWORD.trim()),
      twoFactorEnabled: false,
      totpSecret: null,
      googleLinked: false,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
    });
  }
}

// ============================================================================
// Ed25519 Licensing & Signing Key Registry
// ============================================================================

interface SigningKeyRecord {
  keyId: string;
  publicKeyPem: string;
  privateKeyPem: string;
  status: 'active' | 'retired';
  createdAt: string;
  retiredAt?: string;
}

interface DeviceRecord {
  id: string;
  licenseId: string;
  deviceName: string;
  platform: 'Windows 11' | 'macOS' | 'Linux' | 'Web Atelier';
  devicePublicKey: string;
  status: 'active' | 'released';
  activatedAt: string;
  lastSeenAt: string;
}

interface LicenseRecord {
  id: string;
  organizationId: string;
  customerName: string;
  customerEmail: string;
  organizationName: string;
  segment: 'Education' | 'Professional' | 'Enterprise';
  licenseType: 'lifetime' | 'subscription';
  status: 'active' | 'revoked' | 'expired';
  deviceLimit: number;
  issuedAt: string;
  expiresAt: string | null;
}

interface LicenseEvent {
  id: string;
  licenseId: string;
  deviceId: string | null;
  eventType: string;
  timestamp: string;
  metadata: string;
}

interface TeachingAssignment {
  id: string;
  organizationId: string;
  title: string;
  studioFocus: 'Garment' | 'Pattern' | 'Textile' | '3D Studio' | 'Tech Pack';
  dueDate: string;
  instructorName: string;
  instructions: string;
  submittedByIds: string[];
}

function createEd25519KeyRecord(keyId: string): SigningKeyRecord {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  return {
    keyId,
    publicKeyPem: publicKey,
    privateKeyPem: privateKey,
    status: 'active',
    createdAt: new Date().toISOString(),
  };
}

const signingKeys: SigningKeyRecord[] = [
  createEd25519KeyRecord('rc-key-2026-01'),
];

const licenses: LicenseRecord[] = [
  {
    id: 'LIC-RCF-9001-HQ',
    organizationId: 'org-swanaya-hq',
    customerName: 'Swanaya Engineering Suite',
    customerEmail: BOOTSTRAP_ADMIN_EMAIL,
    organizationName: 'Swanaya Media Enterprises',
    segment: 'Enterprise',
    licenseType: 'lifetime',
    status: 'active',
    deviceLimit: 3,
    issuedAt: '2026-01-10T08:00:00.000Z',
    expiresAt: null,
  },
  {
    id: 'LIC-RCF-9042-ATELIER',
    organizationId: 'org-moreau-atelier',
    customerName: 'Claire Moreau',
    customerEmail: 'atelier@moreau-studios.example',
    organizationName: 'Moreau Atelier Paris',
    segment: 'Professional',
    licenseType: 'lifetime',
    status: 'active',
    deviceLimit: 3,
    issuedAt: '2026-03-14T09:00:00.000Z',
    expiresAt: null,
  },
  {
    id: 'LIC-RCF-7810-EDU',
    organizationId: 'org-nordic-academy',
    customerName: 'Faculty Pattern Lab',
    customerEmail: 'dean@nordic-fashion-academy.example',
    organizationName: 'Nordic Fashion Academy',
    segment: 'Education',
    licenseType: 'subscription',
    status: 'active',
    deviceLimit: 3,
    issuedAt: '2026-09-01T08:00:00.000Z',
    expiresAt: '2027-08-31T23:59:59.000Z',
  },
  {
    id: 'LIC-RCF-5521-ENT',
    organizationId: 'org-kurokawa-mfg',
    customerName: 'Production Engineering',
    customerEmail: 'kenji@kurokawa-apparel.example',
    organizationName: 'Kurokawa Apparel Group',
    segment: 'Enterprise',
    licenseType: 'subscription',
    status: 'active',
    deviceLimit: 3,
    issuedAt: '2026-01-15T10:30:00.000Z',
    expiresAt: '2027-01-15T23:59:59.000Z',
  },
];

const devices: DeviceRecord[] = [
  {
    id: 'DEV-WIN-01',
    licenseId: 'LIC-RCF-9042-ATELIER',
    deviceName: 'Atelier-Workstation-01',
    platform: 'Windows 11',
    devicePublicKey: 'ed25519:7a9f...c41b',
    status: 'active',
    activatedAt: '2026-03-14T09:12:00.000Z',
    lastSeenAt: '2026-12-01T14:22:00.000Z',
  },
  {
    id: 'DEV-MAC-02',
    licenseId: 'LIC-RCF-9042-ATELIER',
    deviceName: 'Claire-MacBook-Pro',
    platform: 'macOS',
    devicePublicKey: 'ed25519:3e10...98a2',
    status: 'active',
    activatedAt: '2026-05-02T11:45:00.000Z',
    lastSeenAt: '2026-12-02T09:05:00.000Z',
  },
  {
    id: 'DEV-LAB-01',
    licenseId: 'LIC-RCF-7810-EDU',
    deviceName: 'Nordic-Lab-Terminal-A',
    platform: 'Windows 11',
    devicePublicKey: 'ed25519:b42e...109d',
    status: 'active',
    activatedAt: '2026-09-04T08:15:00.000Z',
    lastSeenAt: '2026-12-02T08:30:00.000Z',
  },
];

const licenseEvents: LicenseEvent[] = [
  {
    id: 'EVT-001',
    licenseId: 'LIC-RCF-9042-ATELIER',
    deviceId: 'DEV-WIN-01',
    eventType: 'DEVICE_ACTIVATED',
    timestamp: '2026-03-14T09:12:00.000Z',
    metadata: 'Offline Ed25519 certificate issued (Windows 11)',
  },
  {
    id: 'EVT-002',
    licenseId: 'LIC-RCF-9042-ATELIER',
    deviceId: 'DEV-MAC-02',
    eventType: 'DEVICE_ACTIVATED',
    timestamp: '2026-05-02T11:45:00.000Z',
    metadata: 'Offline Ed25519 certificate issued (macOS)',
  },
];

const teachingAssignments: TeachingAssignment[] = [
  {
    id: 'ASN-101',
    organizationId: 'org-nordic-academy',
    title: 'Tailored Wool Bodice Block & Dart Manipulation',
    studioFocus: 'Pattern',
    dueDate: '2026-12-18',
    instructorName: 'Prof. Elena Rossi',
    instructions:
      'Draft a Size M women bodice block with 10mm seam allowance, two waist darts, and XS-XL X/Y grading rules.',
    submittedByIds: [],
  },
  {
    id: 'ASN-102',
    organizationId: 'org-nordic-academy',
    title: 'Half-Drop Silk Twill Surface Repeat & 3D Drape',
    studioFocus: 'Textile',
    dueDate: '2026-12-22',
    instructorName: 'Prof. Elena Rossi',
    instructions:
      'Author a 200mm half-drop botanical colourway at 140 GSM and validate simulation tension in 3D Fashion Studio.',
    submittedByIds: [],
  },
];

function getActiveSigningKey(): SigningKeyRecord {
  const active = signingKeys.find((k) => k.status === 'active');
  if (active) return active;
  const fresh = createEd25519KeyRecord(`rc-key-${Date.now()}`);
  signingKeys.unshift(fresh);
  return fresh;
}

function signLicenseCertificate(license: LicenseRecord, device: DeviceRecord) {
  const key = getActiveSigningKey();
  const payload = {
    licenseId: license.id,
    organizationId: license.organizationId,
    deviceId: device.id,
    deviceName: device.deviceName,
    platform: device.platform,
    organization: license.organizationName,
    segment: license.segment,
    licenseType: license.licenseType,
    issuedAt: license.issuedAt,
    expiresAt: license.expiresAt,
    keyId: key.keyId,
    signedAt: new Date().toISOString(),
  };
  const canonicalPayload = JSON.stringify(payload);
  const signature = crypto
    .sign(null, Buffer.from(canonicalPayload, 'utf8'), key.privateKeyPem)
    .toString('base64');

  return {
    format: 'REACH_CAD_OFFLINE_LICENSE_V1',
    payload,
    signature,
  };
}

function isLicenseExpired(license: LicenseRecord): boolean {
  return Boolean(license.expiresAt && new Date(license.expiresAt).getTime() < Date.now());
}

function signDesktopOfflineSession(user: AuthUser, license: LicenseRecord, deviceLabel: string) {
  const key = getActiveSigningKey();
  const org = organizations.find((o) => o.id === user.organizationId);
  const maxOfflineMs = 14 * 24 * 60 * 60 * 1000;
  const offlineGraceUntil = new Date(
    Math.min(
      Date.now() + maxOfflineMs,
      license.expiresAt ? new Date(license.expiresAt).getTime() : Date.now() + maxOfflineMs,
    ),
  ).toISOString();

  const payload = {
    format: 'REACH_MODA_DESKTOP_SESSION_V1',
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    organizationId: user.organizationId,
    organizationName: org?.name ?? 'Independent Studio',
    licenseId: license.id,
    licenseType: license.licenseType,
    licenseExpiresAt: license.expiresAt,
    deviceLabel,
    offlineGraceUntil,
    keyId: key.keyId,
    issuedAt: new Date().toISOString(),
  };

  const canonical = JSON.stringify(payload);
  const signature = crypto
    .sign(null, Buffer.from(canonical, 'utf8'), key.privateKeyPem)
    .toString('base64');

  return {
    payload,
    signature,
    publicKeyPem: key.publicKeyPem,
  };
}

// ============================================================================
// Project Store (Organization-Scoped Server Sync)
// ============================================================================

interface StoredProjectSummary {
  id: string;
  organizationId: string;
  ownerId: string;
  projectName: string;
  season: string;
  segment: 'Education' | 'Professional' | 'Enterprise';
  documentVersion: string;
  updatedAt: string;
  snapshot: unknown;
}

const serverProjects = new Map<string, StoredProjectSummary>();

// ============================================================================
// Auth & RBAC Middleware
// ============================================================================

interface AuthenticatedRequest extends Request {
  auth?: AccessTokenPayload;
  currentUser?: AuthUser;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || '127.0.0.1';
}

function authRateLimit(maxReq = 25, windowMs = 60_000) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.path}:${getClientIp(req)}`;
    if (!checkRateLimit(key, maxReq, windowMs)) {
      res.status(429).json({
        error: 'Too many authentication attempts. Please wait a minute and retry.',
      });
      return;
    }
    next();
  };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifyAccessToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired access token.' });
    return;
  }
  const user = authUsers.find((u) => u.id === payload.sub);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  if (user.status === 'suspended') {
    res.status(403).json({ error: 'Account has been suspended by an administrator.' });
    return;
  }
  if (user.status !== 'active') {
    res.status(403).json({ error: 'Email verification is required before accessing this resource.' });
    return;
  }
  const session = refreshSessions.find((s) => s.id === payload.sid);
  if (!session || session.revoked) {
    res.status(401).json({ error: 'Session has been revoked. Please sign in again.' });
    return;
  }
  req.auth = payload;
  req.currentUser = user;
  next();
}

function requireRoles(...allowedRoles: ReachModaRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.currentUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.currentUser.role)) {
      res.status(403).json({
        error: `Access denied for role "${req.currentUser.role}". Required: ${allowedRoles.join(', ')}.`,
      });
      return;
    }
    next();
  };
}

function canManageLicense(user: AuthUser, license: LicenseRecord): boolean {
  if (user.role === 'Super Admin' || user.role === 'License Manager') {
    return true;
  }
  return (
    license.organizationId === user.organizationId ||
    license.customerEmail.toLowerCase() === user.email.toLowerCase()
  );
}

// ============================================================================
// Express App Setup
// ============================================================================

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/v1/health', (_req, res) => {
    res.json({ ok: true, service: 'reach-moda-cad-gateway', timestamp: new Date().toISOString() });
  });

  // --------------------------------------------------------------------------
  // Authentication & Identity Endpoints (/api/v1/auth/*)
  // --------------------------------------------------------------------------

  app.get('/api/v1/auth/bootstrap-status', (_req, res) => {
    const adminUser = authUsers.find((u) => u.role === 'Super Admin');
    res.json({
      adminClaimed: Boolean(adminUser && (adminUser.passwordHash || adminUser.googleLinked)),
      bootstrapEmail: BOOTSTRAP_ADMIN_EMAIL,
      organizations: organizations.map((o) => ({ id: o.id, name: o.name, segment: o.segment })),
    });
  });

  app.post('/api/v1/auth/claim-admin', authRateLimit(10, 60_000), (req, res) => {
    const { email, fullName, password, deviceLabel } = req.body ?? {};
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (normalizedEmail !== BOOTSTRAP_ADMIN_EMAIL) {
      res.status(403).json({
        error: `First-run Super Admin setup is strictly bound to ${BOOTSTRAP_ADMIN_EMAIL}.`,
      });
      return;
    }
    if (typeof password !== 'string' || password.length < 10) {
      res.status(400).json({ error: 'Password must be at least 10 characters.' });
      return;
    }

    let admin = authUsers.find((u) => u.role === 'Super Admin');
    if (admin && admin.passwordHash) {
      res.status(409).json({
        error: 'Super Admin password has already been claimed. Please use standard Sign In.',
      });
      return;
    }

    const hash = hashPasswordArgon2id(password);
    if (!admin) {
      admin = {
        id: 'usr-super-admin',
        fullName:
          typeof fullName === 'string' && fullName.trim()
            ? fullName.trim().slice(0, 80)
            : 'Swanaya Media Super Admin',
        email: BOOTSTRAP_ADMIN_EMAIL,
        role: 'Super Admin',
        organizationId: 'org-swanaya-hq',
        status: 'active',
        emailVerified: true,
        passwordHash: hash,
        twoFactorEnabled: false,
        totpSecret: null,
        googleLinked: false,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      };
      authUsers.unshift(admin);
    } else {
      admin.passwordHash = hash;
      admin.fullName =
        typeof fullName === 'string' && fullName.trim()
          ? fullName.trim().slice(0, 80)
          : admin.fullName;
      admin.lastLoginAt = new Date().toISOString();
    }

    const tokens = issueSessionTokens(
      admin,
      typeof deviceLabel === 'string' && deviceLabel.trim() ? deviceLabel : 'Admin Web Console',
    );
    recordAuthAudit(
      admin.id,
      admin.email,
      admin.organizationId,
      'ADMIN_BOOTSTRAP_CLAIMED',
      'Super Admin account claimed with Argon2id credentials',
      getClientIp(req),
    );

    res.status(201).json({
      user: sanitizeUser(admin),
      ...tokens,
    });
  });

  app.post('/api/v1/auth/register', authRateLimit(15, 60_000), (req, res) => {
    const { fullName, email, password, accountType, organizationName } = req.body ?? {};
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      res.status(400).json({ error: 'A valid email address is required.' });
      return;
    }
    if (normalizedEmail === BOOTSTRAP_ADMIN_EMAIL) {
      res.status(403).json({
        error: 'Reserved administrator email cannot be self-registered via public signup.',
      });
      return;
    }
    if (typeof fullName !== 'string' || fullName.trim().length < 2) {
      res.status(400).json({ error: 'Full name is required.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 10) {
      res.status(400).json({ error: 'Password must be at least 10 characters.' });
      return;
    }
    if (authUsers.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    // Strict anti-privilege-escalation: public self-registration only permits Student or Fashion Professional
    const requestedRole: ReachModaRole =
      accountType === 'Student' ? 'Student' : 'Fashion Professional';

    let organizationId = 'org-nordic-academy';
    if (requestedRole === 'Fashion Professional') {
      const studioName =
        typeof organizationName === 'string' && organizationName.trim()
          ? organizationName.trim().slice(0, 80)
          : `${fullName.trim()} Atelier`;
      organizationId = `org-${crypto.randomBytes(4).toString('hex')}`;
      organizations.push({
        id: organizationId,
        name: studioName,
        segment: 'Professional',
        status: 'active',
        createdAt: new Date().toISOString(),
      });
      licenses.push({
        id: `LIC-RCF-${Math.floor(1000 + Math.random() * 8999)}-PRO`,
        organizationId,
        customerName: fullName.trim().slice(0, 80),
        customerEmail: normalizedEmail,
        organizationName: studioName,
        segment: 'Professional',
        licenseType: 'subscription',
        status: 'active',
        deviceLimit: 3,
        issuedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      });
    }

    const newUser: AuthUser = {
      id: `usr-${crypto.randomBytes(5).toString('hex')}`,
      fullName: fullName.trim().slice(0, 80),
      email: normalizedEmail,
      role: requestedRole,
      organizationId,
      status: 'pending_verification',
      emailVerified: false,
      passwordHash: hashPasswordArgon2id(password),
      twoFactorEnabled: false,
      totpSecret: null,
      pendingTotpSecret: null,
      googleLinked: false,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
    };
    authUsers.push(newUser);

    const rawVerifyToken = `verify_${crypto.randomBytes(16).toString('hex')}`;
    verificationTokens.push({
      tokenHash: sha256Hex(rawVerifyToken),
      userId: newUser.id,
      purpose: 'email_verify',
      expiresAt: Date.now() + 24 * 60 * 60 * 1000,
      consumed: false,
    });

    recordAuthAudit(
      newUser.id,
      newUser.email,
      newUser.organizationId,
      'USER_REGISTERED',
      `Registered as ${newUser.role} (pending email verification)`,
      getClientIp(req),
    );

    res.status(201).json({
      message: 'Account created. Verify your email address to activate sign-in.',
      user: sanitizeUser(newUser),
      verificationRequired: true,
      verificationTokenPreview: rawVerifyToken,
    });
  });

  app.post('/api/v1/auth/verify-email', authRateLimit(20, 60_000), (req, res) => {
    const { token } = req.body ?? {};
    if (typeof token !== 'string' || !token.trim()) {
      res.status(400).json({ error: 'Verification token is required.' });
      return;
    }
    const tokenHash = sha256Hex(token.trim());
    const rec = verificationTokens.find(
      (v) => v.tokenHash === tokenHash && v.purpose === 'email_verify' && !v.consumed,
    );
    if (!rec || rec.expiresAt < Date.now()) {
      res.status(400).json({ error: 'Invalid or expired email verification token.' });
      return;
    }
    const user = authUsers.find((u) => u.id === rec.userId);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    rec.consumed = true;
    user.emailVerified = true;
    if (user.status === 'pending_verification') {
      user.status = 'active';
    }

    recordAuthAudit(
      user.id,
      user.email,
      user.organizationId,
      'EMAIL_VERIFIED',
      'Email verification completed',
      getClientIp(req),
    );

    res.json({ verified: true, user: sanitizeUser(user) });
  });

  app.post('/api/v1/auth/login', authRateLimit(15, 60_000), (req, res) => {
    const { email, password, deviceLabel } = req.body ?? {};
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!normalizedEmail || typeof password !== 'string' || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = authUsers.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user || !user.passwordHash || !verifyPasswordArgon2id(password, user.passwordHash)) {
      recordAuthAudit(
        user?.id ?? 'unknown',
        normalizedEmail,
        user?.organizationId ?? 'unknown',
        'LOGIN_FAILED',
        'Invalid email or Argon2id password mismatch',
        getClientIp(req),
      );
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (user.status === 'suspended') {
      recordAuthAudit(
        user.id,
        user.email,
        user.organizationId,
        'LOGIN_BLOCKED_SUSPENDED',
        'Login attempted on suspended account',
        getClientIp(req),
      );
      res.status(403).json({
        error: 'This account is currently suspended. Contact your organization administrator.',
      });
      return;
    }

    if (!user.emailVerified || user.status === 'pending_verification') {
      res.status(403).json({
        error: 'Email verification is pending. Verify your email before signing in.',
        code: 'EMAIL_UNVERIFIED',
      });
      return;
    }

    if (user.twoFactorEnabled && user.totpSecret) {
      const challengeToken = signMfaChallengeToken(user.id);
      recordAuthAudit(
        user.id,
        user.email,
        user.organizationId,
        'MFA_CHALLENGE_ISSUED',
        'TOTP two-factor verification requested',
        getClientIp(req),
      );
      res.json({
        requiresTwoFactor: true,
        challengeToken,
        email: user.email,
      });
      return;
    }

    user.lastLoginAt = new Date().toISOString();
    const tokens = issueSessionTokens(
      user,
      typeof deviceLabel === 'string' && deviceLabel.trim() ? deviceLabel : 'Web Atelier',
    );
    recordAuthAudit(
      user.id,
      user.email,
      user.organizationId,
      'LOGIN_SUCCESS',
      `Signed in via Argon2id (${user.role})`,
      getClientIp(req),
    );

    res.json({
      requiresTwoFactor: false,
      user: sanitizeUser(user),
      ...tokens,
    });
  });

  app.post('/api/v1/auth/verify-2fa', authRateLimit(15, 60_000), (req, res) => {
    const { challengeToken, code, deviceLabel } = req.body ?? {};
    if (typeof challengeToken !== 'string' || typeof code !== 'string') {
      res.status(400).json({ error: 'Challenge token and 6-digit TOTP code are required.' });
      return;
    }
    const userId = verifyMfaChallengeToken(challengeToken);
    if (!userId) {
      res.status(401).json({ error: 'Two-factor challenge expired or invalid.' });
      return;
    }
    const user = authUsers.find((u) => u.id === userId);
    if (!user || !user.totpSecret || user.status !== 'active') {
      res.status(403).json({ error: 'Account unavailable for 2FA verification.' });
      return;
    }
    if (!verifyTotpCode(user.totpSecret, code)) {
      recordAuthAudit(
        user.id,
        user.email,
        user.organizationId,
        'MFA_VERIFY_FAILED',
        'Invalid TOTP 6-digit code presented',
        getClientIp(req),
      );
      res.status(401).json({ error: 'Invalid authenticator code.' });
      return;
    }

    user.lastLoginAt = new Date().toISOString();
    const tokens = issueSessionTokens(
      user,
      typeof deviceLabel === 'string' && deviceLabel.trim() ? deviceLabel : 'Web Atelier',
    );
    recordAuthAudit(
      user.id,
      user.email,
      user.organizationId,
      'MFA_LOGIN_SUCCESS',
      `TOTP two-factor verified (${user.role})`,
      getClientIp(req),
    );

    res.json({
      user: sanitizeUser(user),
      ...tokens,
    });
  });

  app.post('/api/v1/auth/google', authRateLimit(20, 60_000), async (req, res) => {
    const { idToken, deviceLabel } = req.body ?? {};
    if (typeof idToken !== 'string' || !idToken.trim()) {
      res.status(400).json({ error: 'Firebase Google ID token is required.' });
      return;
    }
    try {
      const decoded = await firebaseAdminAuth.verifyIdToken(idToken);
      const email = decoded.email?.toLowerCase();
      if (!email) {
        res.status(400).json({ error: 'Google account did not return an email address.' });
        return;
      }

      let user = authUsers.find((u) => u.email.toLowerCase() === email);
      if (!user) {
        const isBootstrapAdmin = email === BOOTSTRAP_ADMIN_EMAIL;
        let orgId = 'org-swanaya-hq';
        if (!isBootstrapAdmin) {
          orgId = `org-${crypto.randomBytes(4).toString('hex')}`;
          const orgName = `${decoded.name || email.split('@')[0]} Atelier`;
          organizations.push({
            id: orgId,
            name: orgName,
            segment: 'Professional',
            status: 'active',
            createdAt: new Date().toISOString(),
          });
          licenses.push({
            id: `LIC-RCF-${Math.floor(1000 + Math.random() * 8999)}-PRO`,
            organizationId: orgId,
            customerName: decoded.name || email.split('@')[0],
            customerEmail: email,
            organizationName: orgName,
            segment: 'Professional',
            licenseType: 'subscription',
            status: 'active',
            deviceLimit: 3,
            issuedAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          });
        }

        user = {
          id: `usr-${decoded.uid.slice(0, 12)}`,
          fullName: decoded.name || email.split('@')[0],
          email,
          role: isBootstrapAdmin ? 'Super Admin' : 'Fashion Professional',
          organizationId: orgId,
          status: 'active',
          emailVerified: Boolean(decoded.email_verified ?? true),
          passwordHash: null,
          twoFactorEnabled: false,
          totpSecret: null,
          pendingTotpSecret: null,
          googleLinked: true,
          createdAt: new Date().toISOString(),
          lastLoginAt: new Date().toISOString(),
        };
        authUsers.unshift(user);
      } else {
        if (user.status === 'suspended') {
          res.status(403).json({
            error: 'Account suspended. Contact Swanaya Media Enterprises administration.',
          });
          return;
        }
        user.googleLinked = true;
        user.emailVerified = true;
        if (user.status === 'pending_verification') user.status = 'active';
      }

      if (user.twoFactorEnabled && user.totpSecret) {
        const challengeToken = signMfaChallengeToken(user.id);
        res.json({
          requiresTwoFactor: true,
          challengeToken,
          email: user.email,
        });
        return;
      }

      user.lastLoginAt = new Date().toISOString();
      const tokens = issueSessionTokens(
        user,
        typeof deviceLabel === 'string' && deviceLabel.trim() ? deviceLabel : 'Google Web Atelier',
      );
      recordAuthAudit(
        user.id,
        user.email,
        user.organizationId,
        'GOOGLE_LOGIN_SUCCESS',
        `Authenticated via Google Identity (${user.role})`,
        getClientIp(req),
      );

      res.json({
        requiresTwoFactor: false,
        user: sanitizeUser(user),
        ...tokens,
      });
    } catch {
      res.status(401).json({ error: 'Google ID token verification failed.' });
    }
  });

  app.post('/api/v1/auth/refresh', authRateLimit(40, 60_000), (req, res) => {
    const { refreshToken } = req.body ?? {};
    if (typeof refreshToken !== 'string' || !refreshToken.trim()) {
      res.status(400).json({ error: 'Refresh token is required.' });
      return;
    }

    const tokenHash = sha256Hex(refreshToken.trim());
    const session = refreshSessions.find((s) => s.tokenHash === tokenHash);
    if (!session || session.expiresAt < Date.now()) {
      res.status(401).json({ error: 'Invalid or expired refresh token.' });
      return;
    }

    // Reuse detection: if a previously rotated or revoked token is re-presented, revoke entire family
    if (session.used || session.revoked) {
      for (const s of refreshSessions) {
        if (s.familyId === session.familyId) {
          s.revoked = true;
        }
      }
      const compromisedUser = authUsers.find((u) => u.id === session.userId);
      recordAuthAudit(
        session.userId,
        compromisedUser?.email ?? 'unknown',
        compromisedUser?.organizationId ?? 'unknown',
        'REFRESH_TOKEN_REUSE_REVOKED',
        `Token reuse detected in family ${session.familyId}; entire session family revoked`,
        getClientIp(req),
      );
      res.status(401).json({
        error: 'Refresh token reuse detected. All sessions in this family have been revoked.',
      });
      return;
    }

    const user = authUsers.find((u) => u.id === session.userId);
    if (!user || user.status !== 'active') {
      session.revoked = true;
      res.status(403).json({ error: 'Account unavailable for token refresh.' });
      return;
    }

    session.used = true;
    const rotated = issueSessionTokens(user, session.deviceLabel, session.familyId);
    recordAuthAudit(
      user.id,
      user.email,
      user.organizationId,
      'TOKEN_ROTATED',
      `Rotated refresh token in family ${session.familyId}`,
      getClientIp(req),
    );

    res.json({
      user: sanitizeUser(user),
      ...rotated,
    });
  });

  app.post('/api/v1/auth/logout', (req, res) => {
    const { refreshToken } = req.body ?? {};
    let revokedCount = 0;

    if (typeof refreshToken === 'string' && refreshToken.trim()) {
      const hash = sha256Hex(refreshToken.trim());
      const ses = refreshSessions.find((s) => s.tokenHash === hash);
      if (ses) {
        for (const item of refreshSessions) {
          if (item.familyId === ses.familyId) {
            item.revoked = true;
            revokedCount++;
          }
        }
        const u = authUsers.find((user) => user.id === ses.userId);
        if (u) {
          recordAuthAudit(
            u.id,
            u.email,
            u.organizationId,
            'LOGOUT',
            `Signed out and revoked session family (${revokedCount} records)`,
            getClientIp(req),
          );
        }
      }
    } else if (req.headers.authorization?.startsWith('Bearer ')) {
      const payload = verifyAccessToken(req.headers.authorization.slice(7).trim());
      if (payload) {
        const ses = refreshSessions.find((s) => s.id === payload.sid);
        if (ses) {
          for (const item of refreshSessions) {
            if (item.familyId === ses.familyId) {
              item.revoked = true;
              revokedCount++;
            }
          }
        }
      }
    }

    res.json({ loggedOut: true, revokedCount });
  });

  app.post('/api/v1/auth/forgot-password', authRateLimit(10, 60_000), (req, res) => {
    const { email } = req.body ?? {};
    const normalized = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const user = authUsers.find((u) => u.email.toLowerCase() === normalized);

    let resetTokenPreview: string | undefined;
    if (user && user.status !== 'suspended') {
      const rawToken = `rst_${crypto.randomBytes(18).toString('hex')}`;
      verificationTokens.push({
        tokenHash: sha256Hex(rawToken),
        userId: user.id,
        purpose: 'password_reset',
        expiresAt: Date.now() + 30 * 60 * 1000,
        consumed: false,
      });
      recordAuthAudit(
        user.id,
        user.email,
        user.organizationId,
        'PASSWORD_RESET_REQUESTED',
        'Single-use Argon2id password recovery token generated',
        getClientIp(req),
      );
      if (process.env.NODE_ENV !== 'production') {
        resetTokenPreview = rawToken;
      }
    }

    res.json({
      message:
        'If an active account matches that email address, a password recovery token has been issued.',
      resetTokenPreview,
    });
  });

  app.post('/api/v1/auth/reset-password', authRateLimit(10, 60_000), (req, res) => {
    const { token, newPassword } = req.body ?? {};
    if (typeof token !== 'string' || typeof newPassword !== 'string' || newPassword.length < 10) {
      res.status(400).json({
        error: 'Valid recovery token and a new password of at least 10 characters are required.',
      });
      return;
    }

    const tokenHash = sha256Hex(token.trim());
    const rec = verificationTokens.find(
      (v) => v.tokenHash === tokenHash && v.purpose === 'password_reset' && !v.consumed,
    );
    if (!rec || rec.expiresAt < Date.now()) {
      res.status(400).json({ error: 'Invalid or expired password recovery token.' });
      return;
    }
    const user = authUsers.find((u) => u.id === rec.userId);
    if (!user || user.status === 'suspended') {
      res.status(403).json({ error: 'Account cannot be recovered while suspended.' });
      return;
    }

    rec.consumed = true;
    user.passwordHash = hashPasswordArgon2id(newPassword);
    user.emailVerified = true;
    if (user.status === 'pending_verification') user.status = 'active';

    // Revoke all active refresh sessions after password reset
    for (const ses of refreshSessions) {
      if (ses.userId === user.id) ses.revoked = true;
    }

    recordAuthAudit(
      user.id,
      user.email,
      user.organizationId,
      'PASSWORD_RESET_COMPLETED',
      'Password updated (Argon2id) and all active refresh sessions revoked',
      getClientIp(req),
    );

    res.json({ reset: true });
  });

  app.get('/api/v1/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const org = organizations.find((o) => o.id === user.organizationId);
    const orgLicenses = licenses.filter(
      (l) =>
        l.organizationId === user.organizationId ||
        l.customerEmail.toLowerCase() === user.email.toLowerCase(),
    );
    const primaryLicense =
      orgLicenses.find((l) => l.status === 'active' && !isLicenseExpired(l)) ||
      orgLicenses[0] ||
      null;
    const activeDeviceCount = primaryLicense
      ? devices.filter((d) => d.licenseId === primaryLicense.id && d.status === 'active').length
      : 0;

    res.json({
      user: sanitizeUser(user),
      organization: org ?? null,
      license: primaryLicense
        ? {
            ...primaryLicense,
            activeDeviceCount,
            expired: isLicenseExpired(primaryLicense),
          }
        : null,
    });
  });

  app.post('/api/v1/auth/2fa/setup', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const secret = generateTotpSecret();
    user.pendingTotpSecret = secret;
    const issuer = encodeURIComponent('REACH MODA CAD');
    const acct = encodeURIComponent(user.email);
    const otpauthUrl = `otpauth://totp/${issuer}:${acct}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;

    res.json({
      secret,
      otpauthUrl,
    });
  });

  app.post('/api/v1/auth/2fa/enable', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const { code } = req.body ?? {};
    if (!user.pendingTotpSecret || typeof code !== 'string') {
      res.status(400).json({ error: 'Initiate 2FA setup and provide a 6-digit verification code.' });
      return;
    }
    if (!verifyTotpCode(user.pendingTotpSecret, code)) {
      res.status(400).json({ error: 'Verification code did not match authenticator secret.' });
      return;
    }
    user.totpSecret = user.pendingTotpSecret;
    user.pendingTotpSecret = null;
    user.twoFactorEnabled = true;

    recordAuthAudit(
      user.id,
      user.email,
      user.organizationId,
      'TWO_FACTOR_ENABLED',
      'TOTP two-factor authentication activated',
      getClientIp(req),
    );

    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/v1/auth/2fa/disable', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const { code } = req.body ?? {};
    if (user.twoFactorEnabled && user.totpSecret) {
      if (typeof code !== 'string' || !verifyTotpCode(user.totpSecret, code)) {
        res.status(400).json({ error: 'Current 6-digit TOTP code is required to disable 2FA.' });
        return;
      }
    }
    user.twoFactorEnabled = false;
    user.totpSecret = null;
    user.pendingTotpSecret = null;

    recordAuthAudit(
      user.id,
      user.email,
      user.organizationId,
      'TWO_FACTOR_DISABLED',
      'TOTP two-factor authentication disabled',
      getClientIp(req),
    );

    res.json({ user: sanitizeUser(user) });
  });

  app.get('/api/v1/auth/sessions', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const currentSid = req.auth!.sid;
    const list = refreshSessions
      .filter((s) => s.userId === user.id)
      .slice(0, 20)
      .map((s) => ({
        id: s.id,
        familyId: s.familyId,
        deviceLabel: s.deviceLabel,
        used: s.used,
        revoked: s.revoked,
        isCurrent: s.id === currentSid,
        createdAt: s.createdAt,
        expiresAt: new Date(s.expiresAt).toISOString(),
      }));
    res.json({ sessions: list });
  });

  app.delete('/api/v1/auth/sessions/:sessionId', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const target = refreshSessions.find((s) => s.id === req.params.sessionId);
    if (!target) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }
    if (target.userId !== user.id && user.role !== 'Super Admin') {
      res.status(403).json({ error: 'Cannot revoke sessions belonging to another user.' });
      return;
    }
    for (const s of refreshSessions) {
      if (s.familyId === target.familyId) {
        s.revoked = true;
      }
    }
    recordAuthAudit(
      user.id,
      user.email,
      user.organizationId,
      'SESSION_REVOKED',
      `Revoked session ${target.id} (${target.deviceLabel})`,
      getClientIp(req),
    );
    res.json({ revoked: true, sessionId: target.id });
  });

  app.post('/api/v1/auth/desktop-offline-token', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const { deviceLabel } = req.body ?? {};
    const license = licenses.find(
      (l) =>
        l.status === 'active' &&
        !isLicenseExpired(l) &&
        (l.organizationId === user.organizationId ||
          l.customerEmail.toLowerCase() === user.email.toLowerCase() ||
          user.role === 'Super Admin' ||
          user.role === 'License Manager'),
    );
    if (!license) {
      res.status(403).json({
        error: 'No active, unexpired REACH MODA license is assigned to your organization.',
      });
      return;
    }

    const bundle = signDesktopOfflineSession(
      user,
      license,
      typeof deviceLabel === 'string' && deviceLabel.trim()
        ? deviceLabel.trim().slice(0, 64)
        : 'REACH MODA Qt Desktop',
    );
    recordAuthAudit(
      user.id,
      user.email,
      user.organizationId,
      'DESKTOP_OFFLINE_SESSION_ISSUED',
      `Issued Ed25519 offline desktop session signed by ${bundle.payload.keyId}`,
      getClientIp(req),
    );
    res.json(bundle);
  });

  app.post('/api/v1/auth/verify-desktop-offline-token', (req, res) => {
    const { payload, signature } = req.body ?? {};
    if (!payload || typeof signature !== 'string' || typeof payload.keyId !== 'string') {
      res.status(400).json({ valid: false, reason: 'Malformed desktop offline bundle.' });
      return;
    }
    const key = signingKeys.find((k) => k.keyId === payload.keyId);
    if (!key) {
      res.json({ valid: false, reason: 'Unknown Ed25519 signing key ID.' });
      return;
    }
    try {
      const ok = crypto.verify(
        null,
        Buffer.from(JSON.stringify(payload), 'utf8'),
        key.publicKeyPem,
        Buffer.from(signature, 'base64'),
      );
      if (!ok) {
        res.json({ valid: false, reason: 'Invalid Ed25519 desktop session signature.' });
        return;
      }
      if (new Date(payload.offlineGraceUntil).getTime() < Date.now()) {
        res.json({ valid: false, reason: 'Offline grace period expired; online re-auth required.' });
        return;
      }
      res.json({
        valid: true,
        role: payload.role,
        licenseId: payload.licenseId,
        offlineGraceUntil: payload.offlineGraceUntil,
      });
    } catch {
      res.json({ valid: false, reason: 'Desktop session signature decode failure.' });
    }
  });

  // --------------------------------------------------------------------------
  // Role-Based Admin, Organization & Workspace Endpoints (Backend Enforced)
  // --------------------------------------------------------------------------

  app.get(
    '/api/v1/admin/overview',
    requireAuth,
    requireRoles(
      'Super Admin',
      'License Manager',
      'Institution Admin',
      'Teacher / Instructor',
      'Enterprise Team Member',
    ),
    (req: AuthenticatedRequest, res) => {
      const user = req.currentUser!;

      if (user.role === 'Super Admin') {
        res.json({
          scope: 'global',
          organizations,
          users: authUsers.map(sanitizeUser),
          auditLogs: authAuditLogs.slice(0, 80),
          licenses,
          devices,
        });
        return;
      }

      if (user.role === 'License Manager') {
        res.json({
          scope: 'licensing',
          organizations: organizations.map((o) => ({
            id: o.id,
            name: o.name,
            segment: o.segment,
            status: o.status,
            createdAt: o.createdAt,
          })),
          users: [],
          auditLogs: authAuditLogs
            .filter(
              (a) =>
                a.eventType.includes('LICENSE') ||
                a.eventType.includes('DEVICE') ||
                a.eventType.includes('KEY'),
            )
            .slice(0, 60),
          licenses,
          devices,
        });
        return;
      }

      // Strict Organization Isolation for Institution Admin, Teacher, Enterprise Team Member
      const orgUsers = authUsers.filter((u) => u.organizationId === user.organizationId);
      const visibleUsers =
        user.role === 'Teacher / Instructor'
          ? orgUsers.filter((u) => u.role === 'Student' || u.role === 'Teacher / Instructor')
          : orgUsers;

      const orgLicenses = licenses.filter((l) => l.organizationId === user.organizationId);
      const orgLicenseIds = new Set(orgLicenses.map((l) => l.id));

      res.json({
        scope: 'organization',
        organizations: organizations.filter((o) => o.id === user.organizationId),
        users: visibleUsers.map(sanitizeUser),
        auditLogs: authAuditLogs
          .filter((a) => a.organizationId === user.organizationId)
          .slice(0, 60),
        licenses: orgLicenses,
        devices: devices.filter((d) => orgLicenseIds.has(d.licenseId)),
      });
    },
  );

  app.post(
    '/api/v1/admin/users',
    requireAuth,
    requireRoles('Super Admin', 'Institution Admin'),
    (req: AuthenticatedRequest, res) => {
      const actor = req.currentUser!;
      const { fullName, email, role, organizationId, password } = req.body ?? {};
      const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

      if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        res.status(400).json({ error: 'Valid email is required.' });
        return;
      }
      if (typeof fullName !== 'string' || fullName.trim().length < 2) {
        res.status(400).json({ error: 'Full name is required.' });
        return;
      }
      if (typeof password !== 'string' || password.length < 10) {
        res.status(400).json({ error: 'Initial password must be at least 10 characters.' });
        return;
      }
      if (authUsers.some((u) => u.email.toLowerCase() === normalizedEmail)) {
        res.status(409).json({ error: 'User with this email already exists.' });
        return;
      }

      const targetRole = role as ReachModaRole;
      if (!ALL_ROLES.includes(targetRole)) {
        res.status(400).json({ error: 'Invalid role specified.' });
        return;
      }

      let targetOrgId =
        typeof organizationId === 'string' && organizationId.trim()
          ? organizationId.trim()
          : actor.organizationId;

      if (actor.role === 'Institution Admin') {
        if (targetOrgId !== actor.organizationId) {
          res.status(403).json({
            error: 'Institution Admin cannot provision accounts outside their organization.',
          });
          return;
        }
        if (targetRole !== 'Student' && targetRole !== 'Teacher / Instructor') {
          res.status(403).json({
            error: 'Institution Admin can only provision Student or Teacher / Instructor roles.',
          });
          return;
        }
        targetOrgId = actor.organizationId;
      }

      const newUser: AuthUser = {
        id: `usr-${crypto.randomBytes(5).toString('hex')}`,
        fullName: fullName.trim().slice(0, 80),
        email: normalizedEmail,
        role: targetRole,
        organizationId: targetOrgId,
        status: 'active',
        emailVerified: true,
        passwordHash: hashPasswordArgon2id(password),
        twoFactorEnabled: false,
        totpSecret: null,
        pendingTotpSecret: null,
        googleLinked: false,
        createdAt: new Date().toISOString(),
        lastLoginAt: null,
      };
      authUsers.unshift(newUser);
      recordAuthAudit(
        actor.id,
        actor.email,
        targetOrgId,
        'USER_PROVISIONED',
        `Provisioned ${newUser.email} as ${newUser.role}`,
        getClientIp(req),
      );

      res.status(201).json({ user: sanitizeUser(newUser) });
    },
  );

  app.patch(
    '/api/v1/admin/users/:id/status',
    requireAuth,
    requireRoles('Super Admin', 'Institution Admin'),
    (req: AuthenticatedRequest, res) => {
      const actor = req.currentUser!;
      const target = authUsers.find((u) => u.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      if (target.id === actor.id) {
        res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
        return;
      }
      if (actor.role === 'Institution Admin') {
        if (
          target.organizationId !== actor.organizationId ||
          (target.role !== 'Student' && target.role !== 'Teacher / Instructor')
        ) {
          res.status(403).json({
            error: 'Insufficient privileges to modify this user outside your institution scope.',
          });
          return;
        }
      }

      const nextStatus = req.body?.status;
      if (nextStatus !== 'active' && nextStatus !== 'suspended') {
        res.status(400).json({ error: 'Status must be "active" or "suspended".' });
        return;
      }

      target.status = nextStatus;
      if (nextStatus === 'suspended') {
        for (const s of refreshSessions) {
          if (s.userId === target.id) s.revoked = true;
        }
      }

      recordAuthAudit(
        actor.id,
        actor.email,
        target.organizationId,
        nextStatus === 'suspended' ? 'USER_SUSPENDED' : 'USER_RECOVERED',
        `${nextStatus === 'suspended' ? 'Suspended' : 'Recovered'} ${target.email}`,
        getClientIp(req),
      );

      res.json({ user: sanitizeUser(target) });
    },
  );

  app.patch(
    '/api/v1/admin/users/:id/role',
    requireAuth,
    requireRoles('Super Admin'),
    (req: AuthenticatedRequest, res) => {
      const actor = req.currentUser!;
      const target = authUsers.find((u) => u.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      if (target.id === actor.id) {
        res.status(400).json({ error: 'Cannot downgrade your own active Super Admin role.' });
        return;
      }
      const nextRole = req.body?.role as ReachModaRole;
      if (!ALL_ROLES.includes(nextRole)) {
        res.status(400).json({ error: 'Invalid role.' });
        return;
      }
      const prevRole = target.role;
      target.role = nextRole;

      recordAuthAudit(
        actor.id,
        actor.email,
        target.organizationId,
        'USER_ROLE_CHANGED',
        `Changed ${target.email} role from ${prevRole} to ${nextRole}`,
        getClientIp(req),
      );

      res.json({ user: sanitizeUser(target) });
    },
  );

  app.get('/api/v1/workspace/overview', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const org = organizations.find((o) => o.id === user.organizationId) ?? null;
    const orgLicenses = licenses.filter(
      (l) =>
        l.organizationId === user.organizationId ||
        l.customerEmail.toLowerCase() === user.email.toLowerCase(),
    );
    const orgLicenseIds = new Set(orgLicenses.map((l) => l.id));
    const orgAssignments = teachingAssignments.filter(
      (a) => a.organizationId === user.organizationId,
    );

    res.json({
      organization: org,
      licenses: orgLicenses,
      devices: devices.filter((d) => orgLicenseIds.has(d.licenseId)),
      assignments: orgAssignments.map((a) => ({
        ...a,
        submittedByMe: a.submittedByIds.includes(user.id),
        submissionCount: a.submittedByIds.length,
      })),
    });
  });

  app.post(
    '/api/v1/workspace/assignments',
    requireAuth,
    requireRoles('Teacher / Instructor', 'Institution Admin', 'Super Admin'),
    (req: AuthenticatedRequest, res) => {
      const user = req.currentUser!;
      const { title, studioFocus, dueDate, instructions } = req.body ?? {};
      if (typeof title !== 'string' || !title.trim()) {
        res.status(400).json({ error: 'Assignment title is required.' });
        return;
      }
      const item: TeachingAssignment = {
        id: `ASN-${Math.floor(200 + Math.random() * 799)}`,
        organizationId: user.organizationId,
        title: title.trim().slice(0, 120),
        studioFocus:
          studioFocus === 'Garment' ||
          studioFocus === 'Textile' ||
          studioFocus === '3D Studio' ||
          studioFocus === 'Tech Pack'
            ? studioFocus
            : 'Pattern',
        dueDate:
          typeof dueDate === 'string' && dueDate.trim() ? dueDate.trim() : '2026-12-30',
        instructorName: user.fullName,
        instructions:
          typeof instructions === 'string' && instructions.trim()
            ? instructions.trim().slice(0, 400)
            : 'Complete pattern grading and submit project export.',
        submittedByIds: [],
      };
      teachingAssignments.unshift(item);
      recordAuthAudit(
        user.id,
        user.email,
        user.organizationId,
        'ASSIGNMENT_CREATED',
        `Published course exercise: ${item.title}`,
        getClientIp(req),
      );
      res.status(201).json({ assignment: item });
    },
  );

  app.post(
    '/api/v1/workspace/assignments/:id/submit',
    requireAuth,
    requireRoles('Student', 'Teacher / Instructor', 'Super Admin'),
    (req: AuthenticatedRequest, res) => {
      const user = req.currentUser!;
      const item = teachingAssignments.find(
        (a) => a.id === req.params.id && a.organizationId === user.organizationId,
      );
      if (!item) {
        res.status(404).json({ error: 'Assignment not found in your institution.' });
        return;
      }
      if (!item.submittedByIds.includes(user.id)) {
        item.submittedByIds.push(user.id);
      }
      recordAuthAudit(
        user.id,
        user.email,
        user.organizationId,
        'ASSIGNMENT_SUBMITTED',
        `Submitted work for ${item.title}`,
        getClientIp(req),
      );
      res.json({ submitted: true, assignmentId: item.id });
    },
  );

  // --------------------------------------------------------------------------
  // Organization-Scoped Projects REST endpoints
  // --------------------------------------------------------------------------

  app.get('/api/v1/projects', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const visible = Array.from(serverProjects.values()).filter(
      (p) => user.role === 'Super Admin' || p.organizationId === user.organizationId,
    );
    res.json({ projects: visible });
  });

  app.post('/api/v1/projects', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const body = req.body as Partial<StoredProjectSummary>;
    if (!body || typeof body.projectName !== 'string' || !body.projectName.trim()) {
      res.status(400).json({ error: 'projectName is required.' });
      return;
    }
    const id =
      typeof body.id === 'string' && body.id.trim()
        ? body.id.trim()
        : `proj-${crypto.randomUUID()}`;
    const existing = serverProjects.get(id);
    if (existing && existing.organizationId !== user.organizationId && user.role !== 'Super Admin') {
      res.status(403).json({ error: 'Cannot overwrite project belonging to another organization.' });
      return;
    }
    const record: StoredProjectSummary = {
      id,
      organizationId: user.organizationId,
      ownerId: user.id,
      projectName: body.projectName.trim().slice(0, 120),
      season: typeof body.season === 'string' ? body.season.slice(0, 40) : 'SS27',
      segment:
        body.segment === 'Education' || body.segment === 'Enterprise' ? body.segment : 'Professional',
      documentVersion: '1.0',
      updatedAt: new Date().toISOString(),
      snapshot: body.snapshot ?? null,
    };
    serverProjects.set(id, record);
    res.status(201).json({ project: record });
  });

  app.get('/api/v1/projects/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const item = serverProjects.get(req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    if (user.role !== 'Super Admin' && item.organizationId !== user.organizationId) {
      res.status(403).json({ error: 'Organization data isolation prevents access.' });
      return;
    }
    res.json({ project: item });
  });

  app.patch('/api/v1/projects/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const existing = serverProjects.get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    if (user.role !== 'Super Admin' && existing.organizationId !== user.organizationId) {
      res.status(403).json({ error: 'Organization data isolation prevents modification.' });
      return;
    }
    const body = req.body as Partial<StoredProjectSummary>;
    const updated: StoredProjectSummary = {
      ...existing,
      projectName:
        typeof body.projectName === 'string' && body.projectName.trim()
          ? body.projectName.trim().slice(0, 120)
          : existing.projectName,
      season: typeof body.season === 'string' ? body.season.slice(0, 40) : existing.season,
      snapshot: body.snapshot !== undefined ? body.snapshot : existing.snapshot,
      updatedAt: new Date().toISOString(),
    };
    serverProjects.set(existing.id, updated);
    res.json({ project: updated });
  });

  // --------------------------------------------------------------------------
  // Licensing & Ed25519 Endpoints (RBAC & Organization Scoped)
  // --------------------------------------------------------------------------

  app.get('/api/v1/licenses/state', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const isGlobal = user.role === 'Super Admin' || user.role === 'License Manager';
    const visibleLicenses = isGlobal
      ? licenses
      : licenses.filter((l) => canManageLicense(user, l));
    const visibleIds = new Set(visibleLicenses.map((l) => l.id));

    res.json({
      licenses: visibleLicenses,
      devices: devices.filter((d) => visibleIds.has(d.licenseId)),
      events: isGlobal
        ? licenseEvents.slice(0, 30)
        : licenseEvents.filter((e) => visibleIds.has(e.licenseId)).slice(0, 25),
      signingKeys: signingKeys.map((k) => ({
        keyId: k.keyId,
        publicKeyPem: k.publicKeyPem,
        status: k.status,
        createdAt: k.createdAt,
        retiredAt: k.retiredAt,
      })),
    });
  });

  app.post(
    '/api/v1/licenses/issue',
    requireAuth,
    requireRoles('Super Admin', 'License Manager'),
    (req: AuthenticatedRequest, res) => {
      const actor = req.currentUser!;
      const { customerName, customerEmail, organizationName, organizationId, segment, licenseType } =
        req.body ?? {};
      if (typeof customerName !== 'string' || !customerName.trim()) {
        res.status(400).json({ error: 'customerName is required.' });
        return;
      }
      const id = `LIC-RCF-${Math.floor(1000 + Math.random() * 9000)}`;
      const isSub = licenseType === 'subscription';
      const expiresAt = isSub
        ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
        : null;

      let resolvedOrgId =
        typeof organizationId === 'string' && organizationId.trim() ? organizationId.trim() : '';
      const resolvedOrgName =
        typeof organizationName === 'string' && organizationName.trim()
          ? organizationName.trim().slice(0, 100)
          : 'Independent Studio';
      if (!resolvedOrgId) {
        const matchedOrg = organizations.find(
          (o) => o.name.toLowerCase() === resolvedOrgName.toLowerCase(),
        );
        resolvedOrgId = matchedOrg?.id || actor.organizationId;
      }

      const record: LicenseRecord = {
        id,
        organizationId: resolvedOrgId,
        customerName: customerName.trim().slice(0, 80),
        customerEmail:
          typeof customerEmail === 'string' && customerEmail.trim()
            ? customerEmail.trim().slice(0, 120)
            : 'licensee@studio.example',
        organizationName: resolvedOrgName,
        segment: segment === 'Education' || segment === 'Enterprise' ? segment : 'Professional',
        licenseType: isSub ? 'subscription' : 'lifetime',
        status: 'active',
        deviceLimit: 3,
        issuedAt: new Date().toISOString(),
        expiresAt,
      };
      licenses.unshift(record);
      licenseEvents.unshift({
        id: `EVT-${Date.now()}`,
        licenseId: record.id,
        deviceId: null,
        eventType: 'LICENSE_ISSUED',
        timestamp: new Date().toISOString(),
        metadata: `${record.licenseType} entitlement issued by ${actor.email} for ${record.organizationName}`,
      });
      recordAuthAudit(
        actor.id,
        actor.email,
        record.organizationId,
        'LICENSE_ISSUED',
        `Issued ${record.licenseType} license ${record.id} to ${record.organizationName}`,
        getClientIp(req),
      );
      res.status(201).json({ license: record });
    },
  );

  app.post(
    '/api/v1/licenses/activation-request',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const actor = req.currentUser!;
      const { licenseId, deviceName, platform } = req.body ?? {};
      const license = licenses.find((l) => l.id === licenseId);
      if (!license) {
        res.status(404).json({ error: 'License not found.' });
        return;
      }
      if (!canManageLicense(actor, license)) {
        res.status(403).json({ error: 'You are not authorized to activate devices on this license.' });
        return;
      }
      if (license.status !== 'active' || isLicenseExpired(license)) {
        res.status(403).json({
          error: isLicenseExpired(license)
            ? 'Subscription license has expired.'
            : `License status is ${license.status}.`,
        });
        return;
      }
      const activeDevices = devices.filter(
        (d) => d.licenseId === license.id && d.status === 'active',
      );
      if (activeDevices.length >= license.deviceLimit) {
        res.status(409).json({
          error: `Device limit reached (${license.deviceLimit}/${license.deviceLimit}). Release or transfer an existing device first.`,
        });
        return;
      }

      const newDevice: DeviceRecord = {
        id: `DEV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        licenseId: license.id,
        deviceName:
          typeof deviceName === 'string' && deviceName.trim()
            ? deviceName.trim().slice(0, 64)
            : 'Workstation-Node',
        platform:
          platform === 'macOS' || platform === 'Linux' || platform === 'Web Atelier'
            ? platform
            : 'Windows 11',
        devicePublicKey: `ed25519:${crypto.randomBytes(4).toString('hex')}...${crypto.randomBytes(2).toString('hex')}`,
        status: 'active',
        activatedAt: new Date().toISOString(),
        lastSeenAt: new Date().toISOString(),
      };
      devices.unshift(newDevice);
      const certificate = signLicenseCertificate(license, newDevice);

      licenseEvents.unshift({
        id: `EVT-${Date.now()}`,
        licenseId: license.id,
        deviceId: newDevice.id,
        eventType: 'DEVICE_ACTIVATED',
        timestamp: new Date().toISOString(),
        metadata: `Signed offline certificate for ${newDevice.deviceName} (${newDevice.platform})`,
      });
      recordAuthAudit(
        actor.id,
        actor.email,
        license.organizationId,
        'DEVICE_ACTIVATED',
        `Registered device ${newDevice.deviceName} (${newDevice.id}) under ${license.id}`,
        getClientIp(req),
      );

      res.status(201).json({ device: newDevice, certificate });
    },
  );

  app.post('/api/v1/licenses/transfer', requireAuth, (req: AuthenticatedRequest, res) => {
    const actor = req.currentUser!;
    const { licenseId, oldDeviceId, newDeviceName, platform } = req.body ?? {};
    const license = licenses.find((l) => l.id === licenseId);
    const oldDevice = devices.find(
      (d) => d.id === oldDeviceId && d.licenseId === licenseId && d.status === 'active',
    );
    if (!license || !oldDevice) {
      res.status(404).json({ error: 'Active license or source device not found.' });
      return;
    }
    if (!canManageLicense(actor, license)) {
      res.status(403).json({ error: 'Not authorized to transfer seats on this license.' });
      return;
    }
    if (license.status !== 'active' || isLicenseExpired(license)) {
      res.status(403).json({ error: 'Cannot transfer device on an inactive or expired license.' });
      return;
    }

    oldDevice.status = 'released';
    const newDevice: DeviceRecord = {
      id: `DEV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      licenseId: license.id,
      deviceName:
        typeof newDeviceName === 'string' && newDeviceName.trim()
          ? newDeviceName.trim().slice(0, 64)
          : 'Transferred-Workstation',
      platform:
        platform === 'macOS' || platform === 'Linux' || platform === 'Web Atelier'
          ? platform
          : 'Windows 11',
      devicePublicKey: `ed25519:${crypto.randomBytes(4).toString('hex')}...${crypto.randomBytes(2).toString('hex')}`,
      status: 'active',
      activatedAt: new Date().toISOString(),
      lastSeenAt: new Date().toISOString(),
    };
    devices.unshift(newDevice);
    const certificate = signLicenseCertificate(license, newDevice);

    licenseEvents.unshift({
      id: `EVT-${Date.now()}`,
      licenseId: license.id,
      deviceId: newDevice.id,
      eventType: 'DEVICE_TRANSFERRED',
      timestamp: new Date().toISOString(),
      metadata: `Atomic verified transfer ${oldDevice.id} -> ${newDevice.id}`,
    });
    recordAuthAudit(
      actor.id,
      actor.email,
      license.organizationId,
      'DEVICE_TRANSFERRED',
      `Verified device replacement ${oldDevice.id} -> ${newDevice.id} (${newDevice.deviceName})`,
      getClientIp(req),
    );

    res.json({ releasedDeviceId: oldDevice.id, newDevice, certificate });
  });

  app.post('/api/v1/licenses/release', requireAuth, (req: AuthenticatedRequest, res) => {
    const actor = req.currentUser!;
    const { deviceId } = req.body ?? {};
    const dev = devices.find((d) => d.id === deviceId);
    if (!dev) {
      res.status(404).json({ error: 'Device not found.' });
      return;
    }
    const license = licenses.find((l) => l.id === dev.licenseId);
    if (license && !canManageLicense(actor, license)) {
      res.status(403).json({ error: 'Not authorized to release this device seat.' });
      return;
    }
    dev.status = 'released';
    licenseEvents.unshift({
      id: `EVT-${Date.now()}`,
      licenseId: dev.licenseId,
      deviceId: dev.id,
      eventType: 'DEVICE_RELEASED',
      timestamp: new Date().toISOString(),
      metadata: `Released seat for ${dev.deviceName}`,
    });
    recordAuthAudit(
      actor.id,
      actor.email,
      license?.organizationId ?? actor.organizationId,
      'DEVICE_RELEASED',
      `Released seat ${dev.id} (${dev.deviceName})`,
      getClientIp(req),
    );
    res.json({ device: dev });
  });

  app.post('/api/v1/licenses/verify', (req, res) => {
    const { certificate } = req.body ?? {};
    if (!certificate || !certificate.payload || typeof certificate.signature !== 'string') {
      res.status(400).json({ valid: false, reason: 'Malformed certificate structure.' });
      return;
    }
    const keyRecord = signingKeys.find((k) => k.keyId === certificate.payload.keyId);
    if (!keyRecord) {
      res.json({ valid: false, reason: 'Unknown signing key ID.' });
      return;
    }
    try {
      const canonical = JSON.stringify(certificate.payload);
      const isValid = crypto.verify(
        null,
        Buffer.from(canonical, 'utf8'),
        keyRecord.publicKeyPem,
        Buffer.from(certificate.signature, 'base64'),
      );
      if (!isValid) {
        res.json({ valid: false, reason: 'Ed25519 signature verification failed.' });
        return;
      }
      const linkedLicense = licenses.find((l) => l.id === certificate.payload.licenseId);
      if (linkedLicense && linkedLicense.status !== 'active') {
        res.json({ valid: false, reason: `License is ${linkedLicense.status}.` });
        return;
      }
      if (certificate.payload.expiresAt && new Date(certificate.payload.expiresAt) < new Date()) {
        res.json({ valid: false, reason: 'Subscription certificate has expired.' });
        return;
      }
      res.json({
        valid: true,
        keyId: keyRecord.keyId,
        keyStatus: keyRecord.status,
        reason: 'Ed25519 cryptographic signature verified.',
      });
    } catch {
      res.json({ valid: false, reason: 'Signature decoding error.' });
    }
  });

  app.post(
    '/api/v1/licenses/rotate-key',
    requireAuth,
    requireRoles('Super Admin', 'License Manager'),
    (req: AuthenticatedRequest, res) => {
      const actor = req.currentUser!;
      for (const k of signingKeys) {
        if (k.status === 'active') {
          k.status = 'retired';
          k.retiredAt = new Date().toISOString();
        }
      }
      const nextKey = createEd25519KeyRecord(
        `rc-key-2026-${String(signingKeys.length + 1).padStart(2, '0')}`,
      );
      signingKeys.unshift(nextKey);
      licenseEvents.unshift({
        id: `EVT-${Date.now()}`,
        licenseId: 'SYSTEM',
        deviceId: null,
        eventType: 'SIGNING_KEY_ROTATED',
        timestamp: new Date().toISOString(),
        metadata: `Rotated active Ed25519 signing key to ${nextKey.keyId} by ${actor.email}`,
      });
      recordAuthAudit(
        actor.id,
        actor.email,
        actor.organizationId,
        'SIGNING_KEY_ROTATED',
        `Rotated active Ed25519 key to ${nextKey.keyId}`,
        getClientIp(req),
      );
      res.json({
        activeKeyId: nextKey.keyId,
        signingKeys: signingKeys.map((k) => ({
          keyId: k.keyId,
          publicKeyPem: k.publicKeyPem,
          status: k.status,
          createdAt: k.createdAt,
          retiredAt: k.retiredAt,
        })),
      });
    },
  );

  // --------------------------------------------------------------------------
  // Software Download Centre & Tauri Auto-Update Manifests
  // --------------------------------------------------------------------------
  function buildSwanovaPackagePayload(platformId: string, format: string) {
    const cleanPlatform = platformId === 'linux' ? 'ubuntu-debian' : platformId;
    const rawFormat = format.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14);
    const extMap: Record<string, string> = {
      msi: 'msi',
      exe: 'exe',
      zip: 'zip',
      dmg: 'dmg',
      pkg: 'pkg',
      deb: 'deb',
      rpm: 'rpm',
      appimage: 'AppImage',
      apk: 'apk',
      aab: 'aab',
      ipa: 'ipa',
      mobileconfig: 'mobileconfig',
    };
    const defaultFormats: Record<string, string> = {
      windows: 'msi',
      macos: 'dmg',
      'ubuntu-debian': 'deb',
      fedora: 'rpm',
      android: 'apk',
      ios: 'ipa',
    };
    const resolvedFmt = extMap[rawFormat] ? rawFormat : (defaultFormats[cleanPlatform] || 'zip');
    const ext = extMap[resolvedFmt] || 'zip';

    const content = [
      `# SWANOVA — Create Beyond Imagination.`,
      `# Publisher: Swanaya Media Enterprises`,
      `# Product Edition: FashionTech SaaS & Desktop CAD Suite`,
      `# Release Version: 2.4.0 (Build 2026.04.12)`,
      `# Target Device Platform: ${cleanPlatform}`,
      `# Package Format: .${ext}`,
      `# Licensing: 3-Device Seat Activation / Signed Ed25519 Offline (.lic)`,
      `# Support & Verification: Swanayamediaenterprisesoffical@gmail.com`,
      `# Web Workspace: https://swanova.swanayamedia.app`,
      '',
    ].join('\n');

    const buffer = Buffer.from(content, 'utf8');
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const filename = `SWANOVA-v2.4.0-${cleanPlatform}.${ext}`;
    return { cleanPlatform, resolvedFmt, ext, filename, buffer, sha256 };
  }

  const DOWNLOAD_MANIFEST = {
    product: 'SWANOVA',
    tagline: 'Create Beyond Imagination.',
    company: 'Swanaya Media Enterprises',
    version: '2.4.0',
    build: '2026.04.12',
    channel: 'stable',
    releaseDate: '2026-04-12T00:00:00Z',
    notes: 'SWANOVA 2.4.0: Multi-platform Fashion CAD, millimeter grading, 3D garment visualisation, offline SQLite vault, and AI workflows.',
    platforms: {
      windows: {
        fileName: 'SWANOVA-v2.4.0-windows.msi',
        sizeMb: 142,
        sha256: buildSwanovaPackagePayload('windows', 'msi').sha256,
        signature: 'Swanaya Media Enterprises Code Signing',
        directUrl: '/api/v1/downloads/windows?format=msi',
        formats: ['msi', 'exe', 'zip'],
      },
      macos: {
        fileName: 'SWANOVA-v2.4.0-macos.dmg',
        sizeMb: 168,
        sha256: buildSwanovaPackagePayload('macos', 'dmg').sha256,
        signature: 'Apple Universal Developer Release: Swanaya Media Enterprises',
        directUrl: '/api/v1/downloads/macos?format=dmg',
        formats: ['dmg', 'pkg'],
      },
      'ubuntu-debian': {
        fileName: 'SWANOVA-v2.4.0-ubuntu-debian.deb',
        sizeMb: 136,
        sha256: buildSwanovaPackagePayload('ubuntu-debian', 'deb').sha256,
        signature: 'GPG Signed Debian Release (Swanaya Security)',
        directUrl: '/api/v1/downloads/ubuntu-debian?format=deb',
        formats: ['deb', 'appimage'],
      },
      fedora: {
        fileName: 'SWANOVA-v2.4.0-fedora.rpm',
        sizeMb: 139,
        sha256: buildSwanovaPackagePayload('fedora', 'rpm').sha256,
        signature: 'GPG Signed RPM Release (Swanaya Security)',
        directUrl: '/api/v1/downloads/fedora?format=rpm',
        formats: ['rpm', 'appimage'],
      },
      android: {
        fileName: 'SWANOVA-v2.4.0-android.apk',
        sizeMb: 84,
        sha256: buildSwanovaPackagePayload('android', 'apk').sha256,
        signature: 'APK v3 Signature: Swanaya Media Enterprises',
        directUrl: '/api/v1/downloads/android?format=apk',
        formats: ['apk', 'aab'],
      },
      ios: {
        fileName: 'SWANOVA-v2.4.0-ios.ipa',
        sizeMb: 92,
        sha256: buildSwanovaPackagePayload('ios', 'ipa').sha256,
        signature: 'iPadOS / iOS Release Manifest: Swanaya Media Enterprises',
        directUrl: '/api/v1/downloads/ios?format=ipa',
        formats: ['ipa', 'mobileconfig'],
      },
    },
  };

  app.get('/api/v1/downloads/manifest', (_req, res) => {
    res.json(DOWNLOAD_MANIFEST);
  });

  app.get('/api/v1/downloads/:platform', (req, res) => {
    const rawPlatform = String(req.params.platform || '').toLowerCase();
    const mappedPlatform = rawPlatform === 'linux' ? 'ubuntu-debian' : rawPlatform;
    const manifestPlatform = (DOWNLOAD_MANIFEST.platforms as Record<string, unknown>)[mappedPlatform];
    if (!manifestPlatform) {
      res.status(404).json({ error: `Platform '${rawPlatform}' not found in download centre.` });
      return;
    }

    const pkg = buildSwanovaPackagePayload(mappedPlatform, String(req.query.format || ''));
    swanovaStore.recordAnalyticsEvent('device_download', mappedPlatform);

    res.setHeader('Content-Disposition', `attachment; filename="${pkg.filename}"`);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Swan-Checksum-SHA256', pkg.sha256);
    res.setHeader('X-Swan-Product-Version', DOWNLOAD_MANIFEST.version);
    res.send(pkg.buffer);
  });

  app.get('/api/v1/updates/check', (req, res) => {
    const currentVersion = String(req.query.version || '1.0.0');
    const hasUpdate = currentVersion !== DOWNLOAD_MANIFEST.version;
    res.json({
      hasUpdate,
      currentVersion,
      latestVersion: DOWNLOAD_MANIFEST.version,
      releaseNotes: DOWNLOAD_MANIFEST.notes,
      platforms: DOWNLOAD_MANIFEST.platforms,
    });
  });

  // --------------------------------------------------------------------------
  // Modular Database Connector & Backup Management APIs
  // --------------------------------------------------------------------------
  app.get('/api/v1/database/connections', (_req, res) => {
    const connections = databaseRegistry.listConnections();
    const active = databaseRegistry.getActiveConnection();
    res.json({
      activeConnectionId: active.id,
      connections: connections.map((c) => ({
        id: c.id,
        name: c.name,
        dialect: c.dialect,
        deployment: c.deploymentMode,
        host: c.host ?? 'local',
        database: c.databaseName,
        isActive: c.isActive,
        lastHealthCheck: c.lastTestedAt,
      })),
    });
  });

  app.post('/api/v1/database/test-connection', async (req, res) => {
    const { connectionId } = req.body ?? {};
    if (!connectionId) {
      res.status(400).json({ error: 'connectionId is required.' });
      return;
    }
    const result = await databaseRegistry.testConnection(connectionId);
    res.json(result);
  });

  app.post('/api/v1/database/switch-active', (req, res) => {
    const { connectionId } = req.body ?? {};
    if (!connectionId) {
      res.status(400).json({ error: 'connectionId is required.' });
      return;
    }
    try {
      databaseRegistry.setActiveConnection(connectionId);
      res.json({ success: true, active: databaseRegistry.getActiveConnection() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Switch failed' });
    }
  });

  app.post('/api/v1/database/migrate', async (req, res) => {
    const { connectionId } = req.body ?? {};
    const result = await databaseRegistry.runMigrations(connectionId);
    res.json(result);
  });

  app.get('/api/v1/database/backups', (_req, res) => {
    res.json({ backups: databaseRegistry.listBackups() });
  });

  app.post('/api/v1/database/backups/create', async (req, res) => {
    const { connectionId, triggeredBy } = req.body ?? {};
    const backup = await databaseRegistry.createBackup(connectionId, triggeredBy || 'Super Admin');
    res.json({ backup });
  });

  // --------------------------------------------------------------------------
  // Conflict-Aware Offline/Cloud Sync APIs
  // --------------------------------------------------------------------------
  app.get('/api/v1/sync/:projectId/history', (req, res) => {
    const { projectId } = req.params;
    const history = syncEngine.getProjectHistory(projectId);
    res.json({ history });
  });

  app.post('/api/v1/sync/:projectId/push', (req, res) => {
    const { projectId } = req.params;
    const { baseRevision, authorId, authorName, deviceId, snapshot, changesSummary } = req.body ?? {};
    if (typeof baseRevision !== 'number' || !snapshot) {
      res.status(400).json({ error: 'Invalid push payload. baseRevision and snapshot required.' });
      return;
    }
    const result = syncEngine.pushRevision({
      projectId,
      baseRevision,
      authorId: authorId || 'usr-anonymous',
      authorName: authorName || 'Designer',
      deviceId: deviceId || 'DEV-WEB',
      snapshot,
      changesSummary: changesSummary || 'Updated garment pattern draft',
    });
    res.json(result);
  });

  app.post('/api/v1/sync/:projectId/fork-conflict', (req, res) => {
    const { projectId } = req.params;
    const { conflictedSnapshot, authorId, authorName, reason } = req.body ?? {};
    if (!conflictedSnapshot) {
      res.status(400).json({ error: 'conflictedSnapshot is required.' });
      return;
    }
    const result = syncEngine.createConflictFork(
      projectId,
      conflictedSnapshot,
      authorId || 'usr-designer',
      authorName || 'Designer',
      reason || 'Parallel concurrent modification'
    );
    res.json(result);
  });

  // --------------------------------------------------------------------------
  // Configurable Multi-Provider AI Assistant APIs
  // --------------------------------------------------------------------------
  app.get('/api/v1/ai/providers', (_req, res) => {
    res.json({
      active: aiProviderManager.getActiveProvider(),
      providers: aiProviderManager.getProviders(),
    });
  });

  app.post('/api/v1/ai/providers/select', (req, res) => {
    const { providerId, model } = req.body ?? {};
    if (!providerId) {
      res.status(400).json({ error: 'providerId is required.' });
      return;
    }
    try {
      const active = aiProviderManager.setActiveProvider(providerId as AiProviderType, model);
      res.json({ success: true, active });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid provider' });
    }
  });

  app.post('/api/v1/ai/providers/endpoint', (req, res) => {
    const { providerId, endpoint } = req.body ?? {};
    if (!providerId || !endpoint) {
      res.status(400).json({ error: 'providerId and endpoint are required.' });
      return;
    }
    try {
      const updated = aiProviderManager.updateProviderEndpoint(providerId as AiProviderType, endpoint);
      res.json({ success: true, provider: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Update failed' });
    }
  });

  app.post('/api/v1/ai/generate-garment', async (req, res) => {
    try {
      const spec = await aiProviderManager.generateGarmentSpec(req.body ?? {});
      res.json({ spec });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Generation failed' });
    }
  });

  // --------------------------------------------------------------------------
  // Provider-Independent AI Gateway (/api/v1/ai/*) via @google/genai
  // --------------------------------------------------------------------------
  function handleAiError(res: Response, err: unknown) {
    const message = err instanceof Error ? err.message : 'AI request failed.';
    const status =
      typeof (err as { status?: unknown })?.status === 'number'
        ? (err as { status: number }).status
        : 500;
    res.status(status >= 400 && status < 600 ? status : 500).json({
      error: message,
    });
  }

  app.post('/api/v1/ai/concepts', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    try {
      const { prompt, garmentCategory, season } = req.body ?? {};
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Generate a structured fashion design concept for category "${garmentCategory || 'Tailored Outerwear'}" in season "${season || 'SS27'}". Designer brief: ${String(prompt || 'Architectural minimalist tailored blazer with sharp lapels')}`,
        config: {
          systemInstruction:
            'You are REACH CAD Fashion Assistant (AI-01). Provide practical, production-aware fashion engineering concepts with concise technical construction details.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              silhouette: { type: Type.STRING },
              constructionSummary: { type: Type.STRING },
              keyDetails: { type: Type.ARRAY, items: { type: Type.STRING } },
              recommendedFabric: { type: Type.STRING },
              estimatedGsm: { type: Type.INTEGER },
            },
          },
        },
      });
      res.json({ concept: JSON.parse(response.text || '{}') });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  app.post('/api/v1/ai/colourways', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    try {
      const { mood, season, baseHex } = req.body ?? {};
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Create 3 coordinated fashion colourway palettes for season "${season || 'SS27'}", mood "${mood || 'Architectural Atelier'}", anchored near ${baseHex || '#1F2937'}. Each colourway must have exactly 4 valid 6-digit hex colors.`,
        config: {
          systemInstruction:
            'You are REACH CAD Colour Intelligence (AI-02). Output cohesive apparel textile palettes with accurate hex codes.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              colourways: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                    colors: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          label: { type: Type.STRING },
                          hex: { type: Type.STRING },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });
      res.json(JSON.parse(response.text || '{"colourways":[]}'));
    } catch (err) {
      handleAiError(res, err);
    }
  });

  app.post('/api/v1/ai/textile-suggestions', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    try {
      const { garmentType, targetGsm, climate } = req.body ?? {};
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Recommend 3 textile specifications and repeat motif directions for "${garmentType || 'Tailored Coat'}" around ${targetGsm || 280} GSM for "${climate || 'Transitional'}".`,
        config: {
          systemInstruction:
            'You are REACH CAD Textile Assistant (AI-03). Recommend realistic weaves, compositions, GSM weights, repeat types (straight, half-drop, brick), and shrinkage allowances.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    fabricName: { type: Type.STRING },
                    composition: { type: Type.STRING },
                    weightGsm: { type: Type.INTEGER },
                    repeatType: { type: Type.STRING },
                    stretchPct: { type: Type.NUMBER },
                    motifIdea: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });
      res.json(JSON.parse(response.text || '{"suggestions":[]}'));
    } catch (err) {
      handleAiError(res, err);
    }
  });

  app.post('/api/v1/ai/pattern-analysis', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    try {
      const { measurements, piecesSummary, gradingRulesSummary } = req.body ?? {};
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Audit this pattern specification (read-only analysis; do not invent body measurements):\nMeasurements (mm): ${JSON.stringify(measurements)}\nPieces: ${JSON.stringify(piecesSummary)}\nGrading increments: ${JSON.stringify(gradingRulesSummary)}`,
        config: {
          systemInstruction:
            'You are REACH CAD Pattern Engineering Assistant (AI-04). Analyze seam compatibility, ease, and X/Y grading balance. Return actionable diagnostic findings and optional suggested delta adjustments that require explicit user approval.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              findings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    severity: { type: Type.STRING },
                    area: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    recommendation: { type: Type.STRING },
                  },
                },
              },
              suggestedGradingCheck: { type: Type.STRING },
            },
          },
        },
      });
      res.json(JSON.parse(response.text || '{}'));
    } catch (err) {
      handleAiError(res, err);
    }
  });

  app.post('/api/v1/ai/techpack-assistance', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    try {
      const { garmentName, category, fabricName, bomCount } = req.body ?? {};
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Draft manufacturing construction notes, stitching specs (SPI / ISO 4915 stitch codes), and any missing BOM trim recommendations for "${garmentName || 'Tailored Jacket'}" (${category || 'Outerwear'}), shell fabric "${fabricName || 'Wool-Silk Herringbone'}", currently ${bomCount ?? 3} BOM items.`,
        config: {
          systemInstruction:
            'You are REACH CAD Production Assistant (AI-05). Draft factory-ready apparel tech pack construction instructions and trim recommendations.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              stitchingSpec: { type: Type.STRING },
              constructionSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
              recommendedBomTrims: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemType: { type: Type.STRING },
                    description: { type: Type.STRING },
                    quantity: { type: Type.NUMBER },
                    unit: { type: Type.STRING },
                  },
                },
              },
              completenessNotes: { type: Type.STRING },
            },
          },
        },
      });
      res.json(JSON.parse(response.text || '{}'));
    } catch (err) {
      handleAiError(res, err);
    }
  });

  app.post('/api/v1/ai/generate-garment', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    try {
      const { prompt, categoryHint } = req.body ?? {};
      const userPrompt = String(
        prompt ||
          "Create a completely original women's formal blazer with a custom asymmetrical neckline, fitted waist, full sleeves, concealed buttons and a unique lapel construction.",
      ).slice(0, 1200);

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Design a complete, original, from-scratch editable fashion CAD garment package for this brief: "${userPrompt}". Category context: "${String(categoryHint || 'Universal Fashion CAD')}".
Coordinate specifications:
- Garment Studio 2D flat canvas is 600x540px with center vertical axis at x=300 (shoulders/neck around y=70..105, waist around y=220..255, hem around y=340..470). Include asymmetrical elements when requested (set mirrored=false for asymmetrical shapes spanning across x=300, mirrored=true for symmetrical halves on x>=300). Include at least 3-5 frontPaths and 1-2 backPaths (body silhouette, sleeves, collar/lapel, closures/placket, pockets/topstitching).
- Pattern Studio pieces must have valid polygon vertices in millimeters (local xMm in 0..320, yMm in 0..720) for at least 3-5 pattern pieces matching the brief (with placementZone in: front, back, sleeve, collar, skirt, trouser, hood, accessory, custom).
- Fabric colourway hexes must be valid 6-digit hex strings (#RRGGBB). Motif must be one of: herringbone, houndstooth, pinstripe, botanical, windowpane. RepeatType must be one of: straight, half-drop, brick.`,
        config: {
          systemInstruction:
            'You are REACH CAD Universal Garment Design Engine. Output complete, editable multi-studio CAD geometry (2D vector paths, mm pattern polygons, textile spec, 3D mannequin target, and factory BOM/tech pack) without relying on generic templates.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              category: { type: Type.STRING },
              conceptSummary: { type: Type.STRING },
              mannequinType: { type: Type.STRING },
              measurements: {
                type: Type.OBJECT,
                properties: {
                  chestMm: { type: Type.INTEGER },
                  waistMm: { type: Type.INTEGER },
                  hipMm: { type: Type.INTEGER },
                  shoulderWidthMm: { type: Type.INTEGER },
                  backLengthMm: { type: Type.INTEGER },
                  sleeveLengthMm: { type: Type.INTEGER },
                  armholeDepthMm: { type: Type.INTEGER },
                  easeMm: { type: Type.INTEGER },
                },
              },
              garmentPaths: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    view: { type: Type.STRING },
                    closed: { type: Type.BOOLEAN },
                    mirrored: { type: Type.BOOLEAN },
                    lineStyle: { type: Type.STRING },
                    strokeColor: { type: Type.STRING },
                    fillColor: { type: Type.STRING },
                    nodes: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          x: { type: Type.NUMBER },
                          y: { type: Type.NUMBER },
                          cx: { type: Type.NUMBER },
                          cy: { type: Type.NUMBER },
                        },
                      },
                    },
                  },
                },
              },
              patternPieces: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    code: { type: Type.STRING },
                    name: { type: Type.STRING },
                    placementZone: { type: Type.STRING },
                    cutQuantity: { type: Type.INTEGER },
                    seamAllowanceMm: { type: Type.INTEGER },
                    points: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          label: { type: Type.STRING },
                          xMm: { type: Type.NUMBER },
                          yMm: { type: Type.NUMBER },
                        },
                      },
                    },
                  },
                },
              },
              fabric: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  composition: { type: Type.STRING },
                  weightGsm: { type: Type.INTEGER },
                  motif: { type: Type.STRING },
                  repeatType: { type: Type.STRING },
                  drapeStiffness: { type: Type.NUMBER },
                  baseHex: { type: Type.STRING },
                  accentHex: { type: Type.STRING },
                  secondaryHex: { type: Type.STRING },
                  threadHex: { type: Type.STRING },
                },
              },
              techPack: {
                type: Type.OBJECT,
                properties: {
                  stitchingSpec: { type: Type.STRING },
                  constructionDetails: { type: Type.ARRAY, items: { type: Type.STRING } },
                  productionNotes: { type: Type.STRING },
                  bom: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        itemType: { type: Type.STRING },
                        description: { type: Type.STRING },
                        quantity: { type: Type.NUMBER },
                        unit: { type: Type.STRING },
                        unitCost: { type: Type.NUMBER },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });

      const raw = JSON.parse(response.text || '{}') as Record<string, unknown>;
      const validHex = (val: unknown, fallback: string) =>
        typeof val === 'string' && /^#[0-9A-Fa-f]{6}$/.test(val) ? val : fallback;
      const clamp = (n: unknown, min: number, max: number, fb: number) =>
        typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb;

      const allowedZones = new Set([
        'front',
        'back',
        'sleeve',
        'collar',
        'skirt',
        'trouser',
        'hood',
        'accessory',
        'custom',
      ]);
      const allowedMannequins = new Set(['women', 'men', 'child', 'accessory']);
      const allowedMotifs = new Set([
        'herringbone',
        'houndstooth',
        'pinstripe',
        'botanical',
        'windowpane',
      ]);
      const allowedRepeats = new Set(['straight', 'half-drop', 'brick']);

      const rawPaths = Array.isArray(raw.garmentPaths) ? raw.garmentPaths : [];
      const sanitizedPaths = rawPaths
        .map((p: Record<string, unknown>, pIdx: number) => {
          const rawNodes = Array.isArray(p.nodes) ? p.nodes : [];
          const nodes = rawNodes
            .filter((n: Record<string, unknown>) => typeof n?.x === 'number' && typeof n?.y === 'number')
            .map((n: Record<string, unknown>, nIdx: number) => ({
              id: `ai-n-${Date.now()}-${pIdx}-${nIdx}`,
              x: Math.round(clamp(n.x, 30, 570, 300)),
              y: Math.round(clamp(n.y, 20, 520, 200)),
              ...(typeof n.cx === 'number' && typeof n.cy === 'number' && Number.isFinite(n.cx) && Number.isFinite(n.cy)
                ? {
                    cx: Math.round(clamp(n.cx, 20, 580, 300)),
                    cy: Math.round(clamp(n.cy, 15, 525, 200)),
                  }
                : {}),
            }));
          if (nodes.length < 2) return null;
          const view = p.view === 'back' || p.view === 'side' ? p.view : 'front';
          const lineStyle =
            p.lineStyle === 'topstitch' || p.lineStyle === 'overlock' || p.lineStyle === 'fold'
              ? p.lineStyle
              : 'solid';
          return {
            id: `gp-ai-${Date.now()}-${pIdx}`,
            layerId:
              lineStyle === 'topstitch'
                ? 'layer-stitching'
                : pIdx === 0
                  ? 'layer-silhouette'
                  : 'layer-components',
            view,
            name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 60) : `Component ${pIdx + 1}`,
            nodes,
            closed: typeof p.closed === 'boolean' ? p.closed : true,
            strokeColor: validHex(p.strokeColor, '#1E293B'),
            strokeWidth: clamp(p.strokeWidth, 1, 3.5, 1.75),
            fillColor: p.closed === false ? 'none' : validHex(p.fillColor, '#E2E8F0'),
            lineStyle,
            mirrored: Boolean(p.mirrored),
          };
        })
        .filter(Boolean);

      const rawPieces = Array.isArray(raw.patternPieces) ? raw.patternPieces : [];
      const sanitizedPieces = rawPieces
        .map((piece: Record<string, unknown>, idx: number) => {
          const rawPts = Array.isArray(piece.points) ? piece.points : [];
          const points = rawPts
            .filter((pt: Record<string, unknown>) => typeof pt?.xMm === 'number' && typeof pt?.yMm === 'number')
            .map((pt: Record<string, unknown>, ptIdx: number) => ({
              id: `ai-pt-${Date.now()}-${idx}-${ptIdx}`,
              label: typeof pt.label === 'string' && pt.label.trim() ? pt.label.trim().slice(0, 24) : `P${ptIdx + 1}`,
              xMm: Math.round(clamp(pt.xMm, -60, 420, 100)),
              yMm: Math.round(clamp(pt.yMm, 0, 780, 100)),
              gradeRuleId: ptIdx < 2 ? 'neck-width' : 'chest-width',
            }));
          if (points.length < 3) return null;
          const zone =
            typeof piece.placementZone === 'string' && allowedZones.has(piece.placementZone)
              ? piece.placementZone
              : 'front';
          return {
            id: `piece-ai-${Date.now()}-${idx}`,
            name:
              typeof piece.name === 'string' && piece.name.trim()
                ? piece.name.trim().slice(0, 60)
                : `Pattern Piece ${idx + 1}`,
            code:
              typeof piece.code === 'string' && piece.code.trim()
                ? piece.code.trim().slice(0, 10)
                : `AI-${String(idx + 1).padStart(2, '0')}`,
            cutQuantity: Math.round(clamp(piece.cutQuantity, 1, 6, 2)),
            mirrorOnFold: false,
            seamAllowanceMm: Math.round(clamp(piece.seamAllowanceMm, 5, 25, 12)),
            grainlineAngleDeg: 0,
            offsetXMm: 45 + (idx % 3) * 340,
            offsetYMm: 45 + Math.floor(idx / 3) * 410,
            rotationDeg: 0,
            placementZone: zone,
            points,
            notches: [{ id: `nai-${idx}-1`, edgeIndex: 0, t: 0.5, type: 'single' }],
            drillMarks: [],
            darts: [],
          };
        })
        .filter(Boolean);

      const mRaw = (raw.measurements ?? {}) as Record<string, unknown>;
      const fabricRaw = (raw.fabric ?? {}) as Record<string, unknown>;
      const tpRaw = (raw.techPack ?? {}) as Record<string, unknown>;
      const bomRaw = Array.isArray(tpRaw.bom) ? tpRaw.bom : [];
      const allowedBomTypes = new Set([
        'Shell Fabric',
        'Lining',
        'Interlining',
        'Trim',
        'Thread',
        'Label',
      ]);

      res.json({
        generatedGarment: {
          title: typeof raw.title === 'string' ? raw.title : 'AI Original Garment',
          category: typeof raw.category === 'string' ? raw.category : 'Original Design',
          conceptSummary: typeof raw.conceptSummary === 'string' ? raw.conceptSummary : '',
          mannequinType:
            typeof raw.mannequinType === 'string' && allowedMannequins.has(raw.mannequinType)
              ? raw.mannequinType
              : 'women',
          measurements: {
            profileName: `${typeof raw.title === 'string' ? raw.title.slice(0, 28) : 'AI Custom'} Fit`,
            chestMm: Math.round(clamp(mRaw.chestMm, 580, 1300, 920)),
            waistMm: Math.round(clamp(mRaw.waistMm, 480, 1180, 740)),
            hipMm: Math.round(clamp(mRaw.hipMm, 620, 1360, 980)),
            shoulderWidthMm: Math.round(clamp(mRaw.shoulderWidthMm, 290, 540, 410)),
            backLengthMm: Math.round(clamp(mRaw.backLengthMm, 270, 520, 420)),
            sleeveLengthMm: Math.round(clamp(mRaw.sleeveLengthMm, 380, 700, 615)),
            armholeDepthMm: Math.round(clamp(mRaw.armholeDepthMm, 150, 280, 220)),
            easeMm: Math.round(clamp(mRaw.easeMm, 10, 220, 80)),
          },
          garmentPaths: sanitizedPaths,
          patternPieces: sanitizedPieces,
          fabric: {
            name: typeof fabricRaw.name === 'string' ? fabricRaw.name : 'Atelier Custom Weave',
            composition:
              typeof fabricRaw.composition === 'string'
                ? fabricRaw.composition
                : '80% Wool, 20% Silk',
            weightGsm: Math.round(clamp(fabricRaw.weightGsm, 70, 650, 280)),
            motif:
              typeof fabricRaw.motif === 'string' && allowedMotifs.has(fabricRaw.motif)
                ? fabricRaw.motif
                : 'herringbone',
            repeatType:
              typeof fabricRaw.repeatType === 'string' && allowedRepeats.has(fabricRaw.repeatType)
                ? fabricRaw.repeatType
                : 'half-drop',
            drapeStiffness: clamp(fabricRaw.drapeStiffness, 0.15, 0.98, 0.72),
            baseHex: validHex(fabricRaw.baseHex, '#2B303A'),
            accentHex: validHex(fabricRaw.accentHex, '#64748B'),
            secondaryHex: validHex(fabricRaw.secondaryHex, '#CBD5E1'),
            threadHex: validHex(fabricRaw.threadHex, '#1E293B'),
          },
          techPack: {
            stitchingSpec:
              typeof tpRaw.stitchingSpec === 'string'
                ? tpRaw.stitchingSpec
                : 'ISO 301 Lockstitch @ 12 SPI with clean-finished interior seams.',
            constructionDetails: Array.isArray(tpRaw.constructionDetails)
              ? tpRaw.constructionDetails.filter((s): s is string => typeof s === 'string')
              : [],
            productionNotes:
              typeof tpRaw.productionNotes === 'string'
                ? tpRaw.productionNotes
                : 'Generated as editable multi-studio CAD specification.',
            bom: bomRaw.map((b: Record<string, unknown>, bIdx: number) => ({
              id: `bom-ai-${Date.now()}-${bIdx}`,
              itemType:
                typeof b.itemType === 'string' && allowedBomTypes.has(b.itemType)
                  ? b.itemType
                  : 'Trim',
              description:
                typeof b.description === 'string' ? b.description : 'Custom Component',
              supplier: 'Mill / Trim Partner',
              quantity: clamp(b.quantity, 0.1, 500, 1),
              unit: typeof b.unit === 'string' ? b.unit : 'pcs',
              unitCost: clamp(b.unitCost, 0.05, 500, 4.5),
            })),
          },
        },
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // --------------------------------------------------------------------------
  // SWANOVA Website Public Config, Validated Enquiries & Protected Admin CMS
  // --------------------------------------------------------------------------
  app.get('/api/v1/swanova/public-config', (_req, res) => {
    res.json(swanovaStore.getPublicConfig());
  });

  app.post('/api/v1/swanova/enquiries', authRateLimit(15, 60_000), async (req, res) => {
    const check = validateEnquiryPayload(req.body);
    if (!check.valid || !check.sanitized) {
      res.status(400).json({
        error: Object.values(check.errors)[0] || 'Please review the highlighted fields.',
        fields: check.errors,
      });
      return;
    }
    try {
      const record = await swanovaStore.createEnquiry(check.sanitized);
      res.status(201).json({
        success: true,
        enquiry: {
          id: record.id,
          createdAt: record.createdAt,
          category: record.category,
          emailDispatched: record.emailDispatched,
          notificationNote: record.notificationNote,
        },
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to save enquiry at this time.',
      });
    }
  });

  app.post('/api/v1/swanova/analytics/event', (req, res) => {
    const { eventType, page } = (req.body ?? {}) as { eventType?: string; page?: string };
    swanovaStore.recordAnalyticsEvent(eventType || 'page_view', page || 'home');
    res.json({ ok: true });
  });

  app.get(
    '/api/v1/swanova/admin/dashboard',
    requireAuth,
    requireRoles('Super Admin', 'License Manager', 'Institution Admin'),
    (_req, res) => {
      const pub = swanovaStore.getPublicConfig();
      res.json({
        ...pub,
        enquiries: swanovaStore.listEnquiries(),
        analytics: swanovaStore.getAnalyticsSummary(),
      });
    },
  );

  app.patch(
    '/api/v1/swanova/admin/enquiries/:id',
    requireAuth,
    requireRoles('Super Admin', 'License Manager', 'Institution Admin'),
    (req: AuthenticatedRequest, res) => {
      const { id } = req.params;
      const { status, internalNotes } = (req.body ?? {}) as {
        status?: 'new' | 'contacted' | 'qualified' | 'closed';
        internalNotes?: string;
      };
      const updated = swanovaStore.updateEnquiry(id, { status, internalNotes });
      if (!updated) {
        res.status(404).json({ error: 'Enquiry not found.' });
        return;
      }
      recordAuthAudit(
        req.currentUser!.id,
        req.currentUser!.email,
        req.currentUser!.organizationId,
        'SWANOVA_ENQUIRY_UPDATED',
        `Updated enquiry ${id} to status "${updated.status}"`,
        getClientIp(req),
      );
      res.json({ enquiry: updated });
    },
  );

  app.put(
    '/api/v1/swanova/admin/pricing',
    requireAuth,
    requireRoles('Super Admin', 'License Manager'),
    (req: AuthenticatedRequest, res) => {
      const { plans } = (req.body ?? {}) as { plans?: unknown[] };
      if (!Array.isArray(plans) || plans.length !== 3) {
        res.status(400).json({ error: 'Exactly 3 pricing plans are required.' });
        return;
      }
      const updated = swanovaStore.updatePricingPlans(plans as never);
      recordAuthAudit(
        req.currentUser!.id,
        req.currentUser!.email,
        req.currentUser!.organizationId,
        'SWANOVA_PRICING_UPDATED',
        'Updated SWANOVA configurable pricing plans',
        getClientIp(req),
      );
      res.json({ pricingPlans: updated });
    },
  );

  app.put(
    '/api/v1/swanova/admin/releases',
    requireAuth,
    requireRoles('Super Admin', 'License Manager'),
    (req: AuthenticatedRequest, res) => {
      const { releases } = (req.body ?? {}) as { releases?: unknown[] };
      if (!Array.isArray(releases) || releases.length === 0) {
        res.status(400).json({ error: 'Releases array is required.' });
        return;
      }
      const updated = swanovaStore.updateReleases(releases as never);
      recordAuthAudit(
        req.currentUser!.id,
        req.currentUser!.email,
        req.currentUser!.organizationId,
        'SWANOVA_RELEASES_UPDATED',
        'Updated SWANOVA multi-platform software releases',
        getClientIp(req),
      );
      res.json({ releases: updated });
    },
  );

  app.put(
    '/api/v1/swanova/admin/site-config',
    requireAuth,
    requireRoles('Super Admin', 'License Manager'),
    (req: AuthenticatedRequest, res) => {
      const updated = swanovaStore.updateSiteConfig((req.body ?? {}) as never);
      recordAuthAudit(
        req.currentUser!.id,
        req.currentUser!.email,
        req.currentUser!.organizationId,
        'SWANOVA_CMS_UPDATED',
        'Updated SWANOVA public website copy and contact channels',
        getClientIp(req),
      );
      res.json({ siteConfig: updated });
    },
  );

  // --------------------------------------------------------------------------
  // Vite / Static Middleware
  // --------------------------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`REACH MODA CAD server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
