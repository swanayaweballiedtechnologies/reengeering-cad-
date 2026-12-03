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

export interface AuthUserProfile {
  id: string;
  fullName: string;
  email: string;
  role: ReachModaRole;
  organizationId: string;
  organizationName: string;
  status: 'active' | 'suspended' | 'pending_verification';
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  googleLinked: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  segment: 'Education' | 'Professional' | 'Enterprise';
  status: 'active' | 'suspended';
  createdAt?: string;
}

export interface LicenseSummary {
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
  activeDeviceCount?: number;
  expired?: boolean;
}

export interface DeviceSummary {
  id: string;
  licenseId: string;
  deviceName: string;
  platform: 'Windows 11' | 'macOS' | 'Linux' | 'Web Atelier';
  devicePublicKey: string;
  status: 'active' | 'released';
  activatedAt: string;
  lastSeenAt?: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorEmail: string;
  organizationId: string;
  eventType: string;
  summary: string;
  ipAddress: string;
  timestamp: string;
}

export interface DesktopOfflineBundle {
  payload: {
    format: 'REACH_MODA_DESKTOP_SESSION_V1';
    userId: string;
    email: string;
    fullName: string;
    role: ReachModaRole;
    organizationId: string;
    organizationName: string;
    licenseId: string;
    licenseType: 'lifetime' | 'subscription';
    licenseExpiresAt: string | null;
    deviceLabel: string;
    offlineGraceUntil: string;
    keyId: string;
    issuedAt: string;
  };
  signature: string;
  publicKeyPem?: string;
}

export type AuthFetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export function getDefaultDashboardLabel(role: ReachModaRole): string {
  switch (role) {
    case 'Super Admin':
      return 'Administration Dashboard';
    case 'License Manager':
      return 'License Management Dashboard';
    case 'Institution Admin':
      return 'Institution Dashboard';
    case 'Teacher / Instructor':
      return 'Teaching Dashboard';
    case 'Student':
      return 'Learning Dashboard';
    case 'Fashion Professional':
      return 'REACH MODA Design Workspace';
    case 'Enterprise Team Member':
      return 'Enterprise Workspace';
  }
}
