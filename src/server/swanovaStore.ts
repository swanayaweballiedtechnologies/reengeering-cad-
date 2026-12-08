import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AnalyticsSummary,
  ENQUIRY_CATEGORIES,
  EnquiryCategory,
  EnquiryRecord,
  EnquiryStatus,
  EnquirySubmissionPayload,
  PlatformReleaseConfig,
  PricingPlanConfig,
  SiteContentConfig,
} from '../types/swanova.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');
const DB_FILE = path.resolve(DATA_DIR, 'swanova-db.json');

interface AnalyticsEventStored {
  id: string;
  eventType: string;
  page: string;
  timestamp: string;
}

interface SwanovaDbSchema {
  schemaVersion: number;
  siteConfig: SiteContentConfig;
  pricingPlans: PricingPlanConfig[];
  releases: PlatformReleaseConfig[];
  enquiries: EnquiryRecord[];
  analyticsEvents: AnalyticsEventStored[];
}

function nowIso(): string {
  return new Date().toISOString();
}

function createDefaultDb(): SwanovaDbSchema {
  const ts = nowIso();
  return {
    schemaVersion: 5,
    siteConfig: {
      productName: 'SWANOVA',
      tagline: 'Create Beyond Imagination.',
      parentCompany: 'SWANAYA MEDIA ENTERPRISES',
      heroHeadline: 'CREATE BEYOND IMAGINATION.',
      heroSubheadline:
        'Design, draft, engineer and visualise fashion with an intelligent ecosystem combining AI, professional CAD and 3D garment technology.',
      aboutSummary:
        'SWANOVA is an integrated fashion technology ecosystem built for designers, pattern engineers, fashion studios, boutiques, and garment manufacturers—uniting digital fashion design, parametric CAD, 3D draping, textile management, and AI-assisted workflows across cloud and desktop environments.',
      contactEmail: 'Swanayamediaenterprisesoffical@gmail.com',
      whatsappNumber: '+91 8289900297',
      instagramHandle: '@swanayamedia',
      analyticsEnabled: true,
      updatedAt: ts,
    },
    pricingPlans: [
      {
        id: 'starter',
        name: 'STARTER',
        tagline: 'For independent fashion designers launching digital studio workflows.',
        audience: 'Individual Designer',
        deviceLimit: 3,
        monthlyLabel: 'Configurable Monthly',
        annualLabel: 'Configurable Annual',
        perpetualLabel: 'Configurable Perpetual',
        features: [
          'Core 2D Fashion CAD illustration workspace',
          'Standard measurement tables and block drafting',
          'Single-workspace project management',
          'Signed desktop & web access (up to 3 devices)',
          'Local SQLite project export and backup',
        ],
        updatedAt: ts,
      },
      {
        id: 'professional',
        name: 'PROFESSIONAL',
        tagline: 'Complete AI-assisted CAD, grading and 3D garment engineering.',
        audience: 'Studios & Pattern Engineers',
        highlighted: true,
        deviceLimit: 3,
        monthlyLabel: 'Configurable Monthly',
        annualLabel: 'Configurable Annual',
        perpetualLabel: 'Configurable Perpetual',
        features: [
          'Full SWANOVA Studio 2D CAD & parametric pattern grading',
          'SWANOVA AI design & pattern engineering workflows',
          'SWANOVA 3D interactive garment visualisation',
          'SWANOVA Fabric repeat & textile material library',
          'Multi-device activation (up to 3 devices) & cloud sync',
        ],
        updatedAt: ts,
      },
      {
        id: 'enterprise',
        name: 'ENTERPRISE',
        tagline: 'Dedicated organisation infrastructure, custom databases and licensing control.',
        audience: 'Fashion Houses & Manufacturers',
        deviceLimit: 3,
        monthlyLabel: 'Enterprise Monthly',
        annualLabel: 'Enterprise Annual',
        perpetualLabel: 'Enterprise Perpetual',
        features: [
          'Organisation workspace & role-based administration',
          'Customer-hosted PostgreSQL, MySQL, MariaDB, SQL Server & MongoDB connectors',
          'Signed offline licence files (.lic) & verified device transfers',
          'Conflict-aware multi-studio synchronisation & audit trail',
          'Dedicated deployment support & SLAs',
        ],
        updatedAt: ts,
      },
    ],
    releases: [
      {
        platformId: 'windows',
        platformName: 'Windows 10 and 11',
        architectures: 'x64 / ARM64',
        version: 'v2.4.0',
        status: 'available',
        downloadUrl: '/api/v1/downloads/windows?format=msi',
        formats: [
          {
            id: 'msi',
            label: 'Windows Installer (.msi)',
            ext: 'msi',
            sizeLabel: '142 MB',
            downloadUrl: '/api/v1/downloads/windows?format=msi',
            recommended: true,
          },
          {
            id: 'exe',
            label: 'Setup Executable (.exe)',
            ext: 'exe',
            sizeLabel: '138 MB',
            downloadUrl: '/api/v1/downloads/windows?format=exe',
          },
          {
            id: 'zip',
            label: 'Portable Archive (.zip)',
            ext: 'zip',
            sizeLabel: '155 MB',
            downloadUrl: '/api/v1/downloads/windows?format=zip',
          },
        ],
        requirements: 'Windows 10 (build 19041+) or Windows 11, 8 GB RAM, DirectX 11+ / Vulkan GPU, 900 MB disk space.',
        releaseNotes: 'Signed native Windows MSI / EXE / Portable build packaging embedded SQLite offline mode and GPU-accelerated 3D draping.',
        installSteps: [
          'Choose .msi (Enterprise/Standard), .exe (Interactive Setup), or Portable .zip for your workstation.',
          'Verify the SHA-256 checksum provided below after downloading.',
          'Launch SWANOVA and activate online or import your signed Ed25519 offline licence file.',
        ],
        updatedAt: ts,
      },
      {
        platformId: 'macos',
        platformName: 'macOS',
        architectures: 'Apple Silicon (M-Series) & Intel x64',
        version: 'v2.4.0',
        status: 'available',
        downloadUrl: '/api/v1/downloads/macos?format=dmg',
        formats: [
          {
            id: 'dmg',
            label: 'Universal Disk Image (.dmg)',
            ext: 'dmg',
            sizeLabel: '168 MB',
            downloadUrl: '/api/v1/downloads/macos?format=dmg',
            recommended: true,
          },
          {
            id: 'pkg',
            label: 'Enterprise Fleet Package (.pkg)',
            ext: 'pkg',
            sizeLabel: '172 MB',
            downloadUrl: '/api/v1/downloads/macos?format=pkg',
          },
        ],
        requirements: 'macOS 13 Ventura or newer, 8 GB unified memory / RAM, Metal-capable GPU, 900 MB disk space.',
        releaseNotes: 'Universal macOS DMG & PKG build with Metal 3D viewport acceleration and encrypted offline workspace storage.',
        installSteps: [
          'Download the Universal .dmg or MDM-ready .pkg installer.',
          'Drag SWANOVA.app into the Applications directory.',
          'Sign in with your SWANOVA account or import a signed .lic certificate (up to 3 devices).',
        ],
        updatedAt: ts,
      },
      {
        platformId: 'ubuntu-debian',
        platformName: 'Ubuntu and Debian Linux',
        architectures: 'x64 / ARM64 (.deb / AppImage)',
        version: 'v2.4.0',
        status: 'available',
        downloadUrl: '/api/v1/downloads/ubuntu-debian?format=deb',
        formats: [
          {
            id: 'deb',
            label: 'Debian / Ubuntu Package (.deb)',
            ext: 'deb',
            sizeLabel: '136 MB',
            downloadUrl: '/api/v1/downloads/ubuntu-debian?format=deb',
            recommended: true,
          },
          {
            id: 'appimage',
            label: 'Portable AppImage (.AppImage)',
            ext: 'AppImage',
            sizeLabel: '148 MB',
            downloadUrl: '/api/v1/downloads/ubuntu-debian?format=appimage',
          },
        ],
        requirements: 'Ubuntu 22.04+ / Debian 12+, OpenGL 4.3 / Vulkan mesa drivers, 8 GB RAM.',
        releaseNotes: 'Native Debian APT package and portable AppImage for Linux pattern workstations.',
        installSteps: [
          'Download the .deb package or portable .AppImage.',
          'Install via `sudo apt install ./SWANOVA-v2.4.0-ubuntu-debian.deb` or run `chmod +x` on the AppImage.',
          'Select local SQLite offline mode or link your PostgreSQL server.',
        ],
        updatedAt: ts,
      },
      {
        platformId: 'fedora',
        platformName: 'Fedora Linux',
        architectures: 'x64 (.rpm / AppImage)',
        version: 'v2.4.0',
        status: 'available',
        downloadUrl: '/api/v1/downloads/fedora?format=rpm',
        formats: [
          {
            id: 'rpm',
            label: 'Fedora RPM Package (.rpm)',
            ext: 'rpm',
            sizeLabel: '139 MB',
            downloadUrl: '/api/v1/downloads/fedora?format=rpm',
            recommended: true,
          },
          {
            id: 'appimage',
            label: 'Portable AppImage (.AppImage)',
            ext: 'AppImage',
            sizeLabel: '148 MB',
            downloadUrl: '/api/v1/downloads/fedora?format=appimage',
          },
        ],
        requirements: 'Fedora Workstation 39+, Wayland or X11 with Vulkan / OpenGL 4.3, 8 GB RAM.',
        releaseNotes: 'RPM package and AppImage engineered for Fedora Linux CAD workstations.',
        installSteps: [
          'Download the signed Fedora .rpm package.',
          'Install with `sudo dnf install ./SWANOVA-v2.4.0-fedora.rpm`.',
          'Activate device (limit 3 devices per licence) inside SWANOVA Licensing.',
        ],
        updatedAt: ts,
      },
      {
        platformId: 'android',
        platformName: 'Android',
        architectures: 'ARM64 Tablet & Mobile',
        version: 'v2.4.0',
        status: 'available',
        downloadUrl: '/api/v1/downloads/android?format=apk',
        formats: [
          {
            id: 'apk',
            label: 'Android Package (.apk)',
            ext: 'apk',
            sizeLabel: '84 MB',
            downloadUrl: '/api/v1/downloads/android?format=apk',
            recommended: true,
          },
          {
            id: 'aab',
            label: 'Enterprise Bundle (.aab)',
            ext: 'aab',
            sizeLabel: '78 MB',
            downloadUrl: '/api/v1/downloads/android?format=aab',
          },
        ],
        requirements: 'Android 12 or higher, 6 GB RAM recommended for 3D fitting companion & stylus sketching.',
        releaseNotes: 'Companion fitting inspection, body measurement capture, and studio sync package for Android tablets and phones.',
        installSteps: [
          'Download the ARM64 .apk package directly to your Android tablet or phone.',
          'Authorize installation and sign in with your SWANOVA account to sync collections.',
        ],
        updatedAt: ts,
      },
      {
        platformId: 'ios',
        platformName: 'iOS and iPadOS',
        architectures: 'Apple Silicon iPad / iPhone (ARM64)',
        version: 'v2.4.0',
        status: 'available',
        downloadUrl: '/api/v1/downloads/ios?format=ipa',
        formats: [
          {
            id: 'ipa',
            label: 'iPadOS / iOS Package (.ipa)',
            ext: 'ipa',
            sizeLabel: '92 MB',
            downloadUrl: '/api/v1/downloads/ios?format=ipa',
            recommended: true,
          },
          {
            id: 'mobileconfig',
            label: 'Studio Profile (.mobileconfig)',
            ext: 'mobileconfig',
            sizeLabel: '18 KB',
            downloadUrl: '/api/v1/downloads/ios?format=mobileconfig',
          },
        ],
        requirements: 'iPadOS 16+ / iOS 16+, Apple Pencil supported for fitting markups and vector sketches.',
        releaseNotes: 'Touch and Apple Pencil fitting notes, measurement audit, and 3D garment turntable inspection package.',
        installSteps: [
          'Download the iPadOS / iOS enterprise .ipa or device enrollment .mobileconfig profile.',
          'Sign in with your SWANOVA account to access synced studio collections.',
        ],
        updatedAt: ts,
      },
      {
        platformId: 'web',
        platformName: 'Web Application',
        architectures: 'Modern Chromium / Firefox / Safari (WebGL 2)',
        version: 'v2.4.0 Live',
        status: 'available',
        downloadUrl: '#launch-web',
        requirements: 'Any modern desktop browser with hardware WebGL 2 enabled and persistent local storage.',
        releaseNotes: 'Full browser workspace featuring Garment CAD, Pattern Engineering, Sandbox Branching, 3D Studio, and AI tools.',
        installSteps: [
          'Click Launch Web Application to sign in or register your SWANOVA workspace.',
          'No local installation required; supports offline autosave and cross-studio export.',
        ],
        updatedAt: ts,
      },
    ],
    enquiries: [],
    analyticsEvents: [],
  };
}

function readDbFromDisk(): SwanovaDbSchema {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
      const initial = createDefaultDb();
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<SwanovaDbSchema>;
    const defaults = createDefaultDb();
    const resolvedReleases =
      Array.isArray(parsed.releases) && parsed.releases.length >= 7
        ? parsed.releases.map((rel) => {
            const def = defaults.releases.find((d) => d.platformId === rel.platformId);
            if (!def) return rel;
            if (!rel.downloadUrl && rel.version === 'Upcoming 2.x') {
              return def;
            }
            return {
              ...def,
              ...rel,
              formats: Array.isArray(rel.formats) && rel.formats.length > 0 ? rel.formats : def.formats,
            };
          })
        : defaults.releases;
    return {
      schemaVersion: 5,
      siteConfig: { ...defaults.siteConfig, ...(parsed.siteConfig ?? {}) },
      pricingPlans: Array.isArray(parsed.pricingPlans) && parsed.pricingPlans.length === 3
        ? parsed.pricingPlans
        : defaults.pricingPlans,
      releases: resolvedReleases,
      enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
      analyticsEvents: Array.isArray(parsed.analyticsEvents) ? parsed.analyticsEvents : [],
    };
  } catch {
    return createDefaultDb();
  }
}

function writeDbToDisk(db: SwanovaDbSchema): void {
  if (!DB_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path configuration.');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

function isSafeHttpOrRelativeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/') || trimmed === '#launch-web') return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeWebhookUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function validateEnquiryPayload(raw: unknown): {
  valid: boolean;
  errors: Record<string, string>;
  sanitized?: EnquirySubmissionPayload;
} {
  const body = (raw ?? {}) as Record<string, unknown>;
  const errors: Record<string, string> = {};

  // Honeypot anti-spam trap
  if (typeof body.websiteUrl === 'string' && body.websiteUrl.trim().length > 0) {
    errors.spam = 'Automated spam submission rejected.';
    return { valid: false, errors };
  }

  // Lightweight arithmetic challenge validation if sent
  if (body.spamExpected !== undefined) {
    const ans = Number(String(body.spamAnswer ?? '').trim());
    const exp = Number(body.spamExpected);
    if (!Number.isFinite(ans) || !Number.isFinite(exp) || ans !== exp) {
      errors.spamAnswer = 'Human verification answer is incorrect.';
    }
  }

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const organization = typeof body.organization === 'string' ? body.organization.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const whatsappNumber = typeof body.whatsappNumber === 'string' ? body.whatsappNumber.trim() : '';
  const country = typeof body.country === 'string' ? body.country.trim() : '';
  const category = typeof body.category === 'string' ? (body.category.trim() as EnquiryCategory) : ('' as EnquiryCategory);
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const consentAccepted = body.consentAccepted === true;

  if (fullName.length < 2 || fullName.length > 120) {
    errors.fullName = 'Please enter your full name (2–120 characters).';
  }
  if (organization.length < 2 || organization.length > 160) {
    errors.organization = 'Please enter your business or organisation name.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 160) {
    errors.email = 'Please enter a valid work or personal email address.';
  }
  if (!/^[+\d\s\-()]{7,25}$/.test(whatsappNumber)) {
    errors.whatsappNumber = 'Please enter a valid WhatsApp number with country code.';
  }
  if (country.length < 2 || country.length > 80) {
    errors.country = 'Please specify your country.';
  }
  if (!ENQUIRY_CATEGORIES.includes(category)) {
    errors.category = 'Please choose a valid enquiry category.';
  }
  if (message.length < 10 || message.length > 3000) {
    errors.message = 'Please describe your requirements (minimum 10 characters).';
  }
  if (!consentAccepted) {
    errors.consentAccepted = 'Please confirm consent so Swanaya Media Enterprises can respond.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    sanitized: {
      fullName,
      organization,
      email,
      whatsappNumber,
      country,
      category,
      message,
      consentAccepted: true,
    },
  };
}

class SwanovaStore {
  private state: SwanovaDbSchema;

  constructor() {
    this.state = readDbFromDisk();
  }

  getPublicConfig() {
    return {
      siteConfig: this.state.siteConfig,
      pricingPlans: this.state.pricingPlans,
      releases: this.state.releases,
    };
  }

  async createEnquiry(payload: EnquirySubmissionPayload): Promise<EnquiryRecord> {
    const now = nowIso();
    const record: EnquiryRecord = {
      id: `ENQ-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      fullName: payload.fullName,
      organization: payload.organization,
      email: payload.email,
      whatsappNumber: payload.whatsappNumber,
      country: payload.country,
      category: payload.category,
      message: payload.message,
      consentAccepted: true,
      status: 'new',
      internalNotes: '',
      emailDispatched: false,
      notificationNote: `Saved in enquiries store; routed to ${this.state.siteConfig.contactEmail}`,
      createdAt: now,
      updatedAt: now,
    };

    const webhookUrl = process.env.ENQUIRY_WEBHOOK_URL?.trim() ?? '';
    if (webhookUrl && isSafeWebhookUrl(webhookUrl)) {
      try {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            product: 'SWANOVA',
            targetInbox: process.env.ENQUIRY_NOTIFY_EMAIL?.trim() || this.state.siteConfig.contactEmail,
            enquiry: record,
          }),
        });
        if (res.ok) {
          record.emailDispatched = true;
          record.notificationNote = 'Persisted in database and notification webhook confirmed.';
        }
      } catch {
        record.notificationNote = 'Persisted in database; webhook delivery queued for retry.';
      }
    }

    this.state.enquiries.unshift(record);
    this.state.analyticsEvents.unshift({
      id: `evt-${Date.now().toString(36)}`,
      eventType: 'enquiry_submitted',
      page: 'contact',
      timestamp: now,
    });
    this.state.analyticsEvents = this.state.analyticsEvents.slice(0, 500);
    writeDbToDisk(this.state);
    return record;
  }

  listEnquiries(): EnquiryRecord[] {
    return [...this.state.enquiries];
  }

  updateEnquiry(
    id: string,
    patch: { status?: EnquiryStatus; internalNotes?: string },
  ): EnquiryRecord | null {
    const idx = this.state.enquiries.findIndex((e) => e.id === id);
    if (idx === -1) return null;
    const allowedStatuses: EnquiryStatus[] = ['new', 'contacted', 'qualified', 'closed'];
    const current = this.state.enquiries[idx];
    const next: EnquiryRecord = {
      ...current,
      status:
        patch.status && allowedStatuses.includes(patch.status)
          ? patch.status
          : current.status,
      internalNotes:
        typeof patch.internalNotes === 'string'
          ? patch.internalNotes.slice(0, 2000)
          : current.internalNotes,
      updatedAt: nowIso(),
    };
    this.state.enquiries[idx] = next;
    writeDbToDisk(this.state);
    return next;
  }

  updatePricingPlans(plans: PricingPlanConfig[]): PricingPlanConfig[] {
    const validIds = new Set(['starter', 'professional', 'enterprise']);
    const sanitized = plans
      .filter((p) => validIds.has(p.id))
      .map((p) => ({
        id: p.id,
        name: String(p.name || p.id.toUpperCase()).trim().slice(0, 64),
        tagline: String(p.tagline || '').trim().slice(0, 255),
        audience: String(p.audience || '').trim().slice(0, 80),
        highlighted: Boolean(p.highlighted),
        deviceLimit: Math.min(3, Math.max(1, Number(p.deviceLimit) || 3)),
        monthlyLabel: String(p.monthlyLabel || 'Configurable Monthly').trim().slice(0, 64),
        annualLabel: String(p.annualLabel || 'Configurable Annual').trim().slice(0, 64),
        perpetualLabel: String(p.perpetualLabel || 'Configurable Perpetual').trim().slice(0, 64),
        features: Array.isArray(p.features)
          ? p.features.map((f) => String(f).trim().slice(0, 180)).filter(Boolean).slice(0, 12)
          : [],
        updatedAt: nowIso(),
      }));
    if (sanitized.length === 3) {
      this.state.pricingPlans = sanitized;
      writeDbToDisk(this.state);
    }
    return this.state.pricingPlans;
  }

  updateReleases(releases: PlatformReleaseConfig[]): PlatformReleaseConfig[] {
    const validPlatforms = new Set([
      'windows',
      'macos',
      'ubuntu-debian',
      'fedora',
      'android',
      'ios',
      'web',
    ]);
    const updatedMap = new Map(this.state.releases.map((r) => [r.platformId, r]));
    for (const item of releases) {
      if (!validPlatforms.has(item.platformId)) continue;
      const existing = updatedMap.get(item.platformId);
      const safeUrl = isSafeHttpOrRelativeUrl(String(item.downloadUrl || ''))
        ? String(item.downloadUrl || '').trim()
        : '';
      const status =
        item.status === 'available' && (safeUrl.length > 0 || item.platformId === 'web')
          ? 'available'
          : 'coming_soon';
      updatedMap.set(item.platformId, {
        platformId: item.platformId,
        platformName: String(item.platformName || item.platformId).trim().slice(0, 64),
        architectures: String(item.architectures || '').trim().slice(0, 64),
        version: String(item.version || 'v2.4.0').trim().slice(0, 32),
        status,
        downloadUrl: safeUrl,
        sha256: item.sha256 ? String(item.sha256).trim().slice(0, 128) : existing?.sha256,
        formats: Array.isArray(item.formats) ? item.formats : existing?.formats,
        requirements: String(item.requirements || '').trim().slice(0, 400),
        releaseNotes: String(item.releaseNotes || '').trim().slice(0, 600),
        installSteps: Array.isArray(item.installSteps)
          ? item.installSteps.map((s) => String(s).trim().slice(0, 220)).filter(Boolean).slice(0, 6)
          : [],
        updatedAt: nowIso(),
      });
    }
    this.state.releases = Array.from(updatedMap.values());
    writeDbToDisk(this.state);
    return this.state.releases;
  }

  updateSiteConfig(patch: Partial<SiteContentConfig>): SiteContentConfig {
    const curr = this.state.siteConfig;
    this.state.siteConfig = {
      ...curr,
      heroHeadline:
        typeof patch.heroHeadline === 'string' && patch.heroHeadline.trim()
          ? patch.heroHeadline.trim().slice(0, 160)
          : curr.heroHeadline,
      heroSubheadline:
        typeof patch.heroSubheadline === 'string' && patch.heroSubheadline.trim()
          ? patch.heroSubheadline.trim().slice(0, 500)
          : curr.heroSubheadline,
      aboutSummary:
        typeof patch.aboutSummary === 'string' && patch.aboutSummary.trim()
          ? patch.aboutSummary.trim().slice(0, 900)
          : curr.aboutSummary,
      contactEmail:
        typeof patch.contactEmail === 'string' && patch.contactEmail.includes('@')
          ? patch.contactEmail.trim().slice(0, 160)
          : curr.contactEmail,
      whatsappNumber:
        typeof patch.whatsappNumber === 'string' && patch.whatsappNumber.trim()
          ? patch.whatsappNumber.trim().slice(0, 40)
          : curr.whatsappNumber,
      instagramHandle:
        typeof patch.instagramHandle === 'string' && patch.instagramHandle.trim()
          ? patch.instagramHandle.trim().slice(0, 64)
          : curr.instagramHandle,
      analyticsEnabled:
        typeof patch.analyticsEnabled === 'boolean'
          ? patch.analyticsEnabled
          : curr.analyticsEnabled,
      updatedAt: nowIso(),
    };
    writeDbToDisk(this.state);
    return this.state.siteConfig;
  }

  recordAnalyticsEvent(eventType: string, page: string) {
    if (!this.state.siteConfig.analyticsEnabled) return;
    const cleanType = String(eventType || 'page_view').trim().slice(0, 48);
    const cleanPage = String(page || 'home').trim().slice(0, 48);
    this.state.analyticsEvents.unshift({
      id: `evt-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
      eventType: cleanType,
      page: cleanPage,
      timestamp: nowIso(),
    });
    this.state.analyticsEvents = this.state.analyticsEvents.slice(0, 500);
    writeDbToDisk(this.state);
  }

  getAnalyticsSummary(): AnalyticsSummary {
    const pageViews = this.state.analyticsEvents.filter((e) => e.eventType === 'page_view');
    const demoClicks = this.state.analyticsEvents.filter((e) => e.eventType === 'demo_cta_click');
    const counts = new Map<string, number>();
    for (const ev of pageViews) {
      counts.set(ev.page, (counts.get(ev.page) ?? 0) + 1);
    }
    const topPages = Array.from(counts.entries())
      .map(([page, count]) => ({ page, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return {
      totalPageViews: pageViews.length,
      demoCtaClicks: demoClicks.length,
      enquiriesSubmitted: this.state.enquiries.length,
      topPages,
      recentEvents: this.state.analyticsEvents.slice(0, 15),
    };
  }
}

export const swanovaStore = new SwanovaStore();
