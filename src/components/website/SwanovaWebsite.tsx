import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Box,
  Check,
  Cloud,
  Database,
  Download,
  Instagram,
  Layers,
  Laptop,
  LogIn,
  Mail,
  Menu,
  MessageCircle,
  PenTool,
  Ruler,
  Scissors,
  Sparkles,
  X,
} from 'lucide-react';
import { DesktopBridge } from '../../lib/desktopBridge';
import { AuthUserProfile, LicenseSummary } from '../../types/auth';
import {
  EnquiryCategory,
  PlatformReleaseConfig,
  PricingPlanConfig,
  SiteContentConfig,
  SwanovaPageId,
} from '../../types/swanova';
import {
  AiAnd3DShowcaseSection,
  DatabaseArchitectureSection,
  DownloadCentreSection,
  EditorialImage,
  FeatureModulesSection,
  LegalPolicyPage,
  PricingAndLicensingSection,
  SWANOVA_IMAGES,
  VisualGallerySection,
} from './SwanovaPages';
import { SwanovaEnquirySection } from './SwanovaEnquirySection';

interface SwanovaWebsiteProps {
  currentUser: AuthUserProfile | null;
  licenseSummary: LicenseSummary | null;
  onEnterAuth: (options?: {
    initialTab?: 'signin' | 'register';
    pendingAiPrompt?: string;
    preferredProfileKey?: string;
  }) => void;
  onReturnToStudio: () => void;
}

const DEFAULT_SITE_CONFIG: SiteContentConfig = {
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
  updatedAt: new Date().toISOString(),
};

const DEFAULT_PLANS: PricingPlanConfig[] = [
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
    updatedAt: '',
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
    updatedAt: '',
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
    updatedAt: '',
  },
];

const DEFAULT_RELEASES: PlatformReleaseConfig[] = [
  {
    platformId: 'windows',
    platformName: 'Windows 10 and 11',
    architectures: 'x64 / ARM64',
    version: 'v2.4.0',
    status: 'available',
    downloadUrl: '/api/v1/downloads/windows?format=msi',
    formats: [
      { id: 'msi', label: 'Windows Installer (.msi)', ext: 'msi', sizeLabel: '142 MB', downloadUrl: '/api/v1/downloads/windows?format=msi', recommended: true },
      { id: 'exe', label: 'Setup Executable (.exe)', ext: 'exe', sizeLabel: '138 MB', downloadUrl: '/api/v1/downloads/windows?format=exe' },
      { id: 'zip', label: 'Portable Archive (.zip)', ext: 'zip', sizeLabel: '155 MB', downloadUrl: '/api/v1/downloads/windows?format=zip' },
    ],
    requirements: 'Windows 10 (build 19041+) or Windows 11, 8 GB RAM, DirectX 11+ / Vulkan GPU.',
    releaseNotes: 'Signed native Windows MSI / EXE / Portable build packaging local SQLite and 3D viewport acceleration.',
    installSteps: ['Choose .msi, .exe, or Portable .zip.', 'Verify SHA-256 signature and activate online or via offline .lic file.'],
    updatedAt: '',
  },
  {
    platformId: 'macos',
    platformName: 'macOS',
    architectures: 'Apple Silicon & Intel',
    version: 'v2.4.0',
    status: 'available',
    downloadUrl: '/api/v1/downloads/macos?format=dmg',
    formats: [
      { id: 'dmg', label: 'Universal Disk Image (.dmg)', ext: 'dmg', sizeLabel: '168 MB', downloadUrl: '/api/v1/downloads/macos?format=dmg', recommended: true },
      { id: 'pkg', label: 'Enterprise Fleet Package (.pkg)', ext: 'pkg', sizeLabel: '172 MB', downloadUrl: '/api/v1/downloads/macos?format=pkg' },
    ],
    requirements: 'macOS 13+, 8 GB RAM, Metal GPU.',
    releaseNotes: 'Universal macOS DMG & PKG installer.',
    installSteps: ['Mount .dmg or install .pkg.', 'Drag SWANOVA to Applications.'],
    updatedAt: '',
  },
  {
    platformId: 'ubuntu-debian',
    platformName: 'Ubuntu and Debian Linux',
    architectures: 'x64 / ARM64 (.deb / AppImage)',
    version: 'v2.4.0',
    status: 'available',
    downloadUrl: '/api/v1/downloads/ubuntu-debian?format=deb',
    formats: [
      { id: 'deb', label: 'Debian / Ubuntu Package (.deb)', ext: 'deb', sizeLabel: '136 MB', downloadUrl: '/api/v1/downloads/ubuntu-debian?format=deb', recommended: true },
      { id: 'appimage', label: 'Portable AppImage (.AppImage)', ext: 'AppImage', sizeLabel: '148 MB', downloadUrl: '/api/v1/downloads/ubuntu-debian?format=appimage' },
    ],
    requirements: 'Ubuntu 22.04+ / Debian 12+, OpenGL 4.3 / Vulkan.',
    releaseNotes: 'Native Debian package and portable AppImage.',
    installSteps: ['Download .deb or .AppImage.', 'Install via apt or mark AppImage executable.'],
    updatedAt: '',
  },
  {
    platformId: 'fedora',
    platformName: 'Fedora Linux',
    architectures: 'x64 (.rpm / AppImage)',
    version: 'v2.4.0',
    status: 'available',
    downloadUrl: '/api/v1/downloads/fedora?format=rpm',
    formats: [
      { id: 'rpm', label: 'Fedora RPM Package (.rpm)', ext: 'rpm', sizeLabel: '139 MB', downloadUrl: '/api/v1/downloads/fedora?format=rpm', recommended: true },
      { id: 'appimage', label: 'Portable AppImage (.AppImage)', ext: 'AppImage', sizeLabel: '148 MB', downloadUrl: '/api/v1/downloads/fedora?format=appimage' },
    ],
    requirements: 'Fedora 39+, Wayland or X11 with Vulkan.',
    releaseNotes: 'RPM package and AppImage for Fedora Linux.',
    installSteps: ['Install RPM package via dnf or run AppImage.'],
    updatedAt: '',
  },
  {
    platformId: 'android',
    platformName: 'Android',
    architectures: 'ARM64 Tablet & Mobile',
    version: 'v2.4.0',
    status: 'available',
    downloadUrl: '/api/v1/downloads/android?format=apk',
    formats: [
      { id: 'apk', label: 'Android Package (.apk)', ext: 'apk', sizeLabel: '84 MB', downloadUrl: '/api/v1/downloads/android?format=apk', recommended: true },
      { id: 'aab', label: 'Enterprise Bundle (.aab)', ext: 'aab', sizeLabel: '78 MB', downloadUrl: '/api/v1/downloads/android?format=aab' },
    ],
    requirements: 'Android 12+, 6 GB RAM recommended.',
    releaseNotes: 'Companion fitting and measurement studio for Android.',
    installSteps: ['Download ARM64 .apk and sign in with your SWANOVA account.'],
    updatedAt: '',
  },
  {
    platformId: 'ios',
    platformName: 'iOS and iPadOS',
    architectures: 'ARM64 iPad / iPhone',
    version: 'v2.4.0',
    status: 'available',
    downloadUrl: '/api/v1/downloads/ios?format=ipa',
    formats: [
      { id: 'ipa', label: 'iPadOS / iOS Package (.ipa)', ext: 'ipa', sizeLabel: '92 MB', downloadUrl: '/api/v1/downloads/ios?format=ipa', recommended: true },
      { id: 'mobileconfig', label: 'Studio Profile (.mobileconfig)', ext: 'mobileconfig', sizeLabel: '18 KB', downloadUrl: '/api/v1/downloads/ios?format=mobileconfig' },
    ],
    requirements: 'iPadOS 16+ / iOS 16+.',
    releaseNotes: 'Touch & Apple Pencil fitting inspection companion.',
    installSteps: ['Download enterprise .ipa or enrollment profile.'],
    updatedAt: '',
  },
  {
    platformId: 'web',
    platformName: 'Web Application',
    architectures: 'Modern WebGL 2 Browser',
    version: 'v2.4.0 Live',
    status: 'available',
    downloadUrl: '#launch-web',
    requirements: 'Modern Chromium, Firefox, or Safari with WebGL 2.',
    releaseNotes: 'Complete online CAD studio workspace available right away.',
    installSteps: ['Launch directly inside your browser—no local installation required.'],
    updatedAt: '',
  },
];

const NAV_ITEMS: { id: SwanovaPageId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'features', label: 'Features' },
  { id: 'ai-studio', label: 'AI Studio' },
  { id: 'fashion-cad', label: 'Fashion CAD' },
  { id: '3d-design', label: '3D Design' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'pricing', label: 'Pricing' },
  { id: 'about', label: 'About Swanaya' },
  { id: 'contact', label: 'Contact' },
];

const VALID_PAGES = new Set<SwanovaPageId>([
  'home',
  'features',
  'ai-studio',
  'fashion-cad',
  '3d-design',
  'downloads',
  'pricing',
  'about',
  'contact',
  'privacy',
  'terms',
  'licensing-policy',
]);

function readPageFromHash(): SwanovaPageId {
  const raw = window.location.hash.replace(/^#\/?/, '').trim() as SwanovaPageId;
  return VALID_PAGES.has(raw) ? raw : 'home';
}

export const SwanovaLogoMark: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <rect x="2" y="2" width="28" height="28" rx="7" fill="#20242B" />
    <path
      d="M9 21.5L16 8.5L23 21.5"
      stroke="#FFFFFF"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M11.5 18.5C13.5 15.8 18.5 15.8 20.5 18.5"
      stroke="#8CCFF5"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    <circle cx="16" cy="9.2" r="2.1" fill="#E53945" />
  </svg>
);

export const SwanovaWebsite: React.FC<SwanovaWebsiteProps> = ({
  currentUser,
  onEnterAuth,
  onReturnToStudio,
}) => {
  const [activePage, setActivePage] = useState<SwanovaPageId>(() => readPageFromHash());
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [siteConfig, setSiteConfig] = useState<SiteContentConfig>(DEFAULT_SITE_CONFIG);
  const [pricingPlans, setPricingPlans] = useState<PricingPlanConfig[]>(DEFAULT_PLANS);
  const [releases, setReleases] = useState<PlatformReleaseConfig[]>(DEFAULT_RELEASES);
  const [enquiryCategory, setEnquiryCategory] = useState<EnquiryCategory>('Product Demo');
  const [heroPreviewTab, setHeroPreviewTab] = useState<'cad' | 'pattern' | '3d' | 'ai'>('cad');
  const [detectedPlatform] = useState(() => DesktopBridge.detectSwanovaPlatform());

  useEffect(() => {
    let mounted = true;
    fetch('/api/v1/swanova/public-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!mounted || !data) return;
        if (data.siteConfig) setSiteConfig(data.siteConfig);
        if (Array.isArray(data.pricingPlans) && data.pricingPlans.length === 3) {
          setPricingPlans(data.pricingPlans);
        }
        if (Array.isArray(data.releases) && data.releases.length >= 7) {
          setReleases(data.releases);
        }
      })
      .catch(() => {
        // Fallback smoothly to embedded baseline config
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const onHashChange = () => setActivePage(readPageFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const pageTitles: Record<SwanovaPageId, string> = {
      home: 'SWANOVA — Create Beyond Imagination. | AI Fashion CAD & 3D Design',
      features: 'SWANOVA Ecosystem Features | Studio, AI, 3D, Pattern, Fabric & Cloud',
      'ai-studio': 'SWANOVA AI Studio | Intelligent Fashion Design Workflows',
      'fashion-cad': 'SWANOVA Fashion CAD & Pattern Engineering',
      '3d-design': 'SWANOVA 3D Garment Visualisation & Draping',
      downloads: 'SWANOVA Download Centre | Windows, macOS, Linux, Mobile & Web',
      pricing: 'SWANOVA Pricing & 3-Device Licensing Plans',
      about: 'About Swanaya Media Enterprises | Makers of SWANOVA',
      contact: 'Contact Swanaya Media Enterprises | Request a SWANOVA Demo',
      privacy: 'Privacy Policy | SWANOVA by Swanaya Media Enterprises',
      terms: 'Terms of Service | SWANOVA by Swanaya Media Enterprises',
      'licensing-policy': 'Licensing Policy | SWANOVA by Swanaya Media Enterprises',
    };
    document.title = pageTitles[activePage];
    void trackEvent('page_view', activePage);
  }, [activePage]);

  async function trackEvent(eventType: string, page: string) {
    try {
      await fetch('/api/v1/swanova/analytics/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventType, page }),
      });
    } catch {
      // Ignore offline telemetry failure silently
    }
  }

  function navigateTo(page: SwanovaPageId) {
    setActivePage(page);
    setMobileNavOpen(false);
    window.location.hash = `#/${page}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleRequestDemo(category: EnquiryCategory = 'Product Demo') {
    setEnquiryCategory(category);
    void trackEvent('demo_cta_click', activePage);
    if (activePage === 'home') {
      const contactEl = document.getElementById('contact');
      if (contactEl) {
        contactEl.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    navigateTo('contact');
  }

  function handleEnterWorkspace() {
    if (currentUser) {
      onReturnToStudio();
    } else {
      onEnterAuth({ initialTab: 'signin' });
    }
  }

  const cleanWhatsappDigits = siteConfig.whatsappNumber.replace(/[^\d]/g, '') || '918289900297';

  // Reusable About SWANOVA & About Swanaya Brand section
  const renderAboutSection = () => (
    <section id="about-swanova" className="py-20 bg-white border-t border-[#E5EAF0]">
      <div className="max-w-6xl mx-auto px-6 space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-semibold tracking-wider text-[#E53945] uppercase">
              About SWANOVA
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-[#20242B] text-balance">
              An integrated fashion technology ecosystem from concept to cut
            </h2>
            <p className="text-sm text-[#5A6270] leading-relaxed">
              {siteConfig.aboutSummary}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs font-medium text-[#20242B]">
              {[
                'Digital fashion design & flat CAD',
                'Intelligent parametric pattern engineering',
                'Professional millimeter grading & Sandbox',
                'Real-time 3D garment visualisation',
                'AI-powered drafting & fabric assistance',
                'Cross-platform cloud & desktop availability',
              ].map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-[#63C98B] shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-[#E2E8F0] bg-[#F5F8FA]">
            <div className="aspect-[16/10]">
              <EditorialImage
                src={SWANOVA_IMAGES.studioCad}
                alt="SWANOVA Fashion CAD workstation desk"
                title="SWANOVA Studio Workstation"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Dedicated Swanaya Brand Section */}
        <div className="rounded-2xl bg-[#F5F8FA] border border-[#E2E8F0] p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="text-xs font-bold tracking-widest text-[#E53945] uppercase">
              A SWANAYA MEDIA ENTERPRISES PRODUCT
            </div>
            <h3 className="text-2xl font-bold text-[#20242B]">
              Engineered by {siteConfig.parentCompany}
            </h3>
            <p className="text-sm text-[#5A6270] leading-relaxed">
              Swanaya Media Enterprises leads research, core CAD engine architecture, cryptographic licensing security, and cross-platform product delivery across the SWANOVA fashion ecosystem—supporting designers, pattern technologists, academies, boutiques, and apparel manufacturers worldwide.
            </p>
          </div>

          <div className="lg:col-span-5 bg-white rounded-xl border border-[#E2E8F0] p-5 space-y-3 text-xs">
            <div className="font-bold text-[#20242B] text-sm">Official Company Channels</div>
            <a
              href={`mailto:${siteConfig.contactEmail}`}
              className="flex items-center gap-2.5 text-[#5A6270] hover:text-[#E53945] break-all"
            >
              <Mail className="w-4 h-4 text-[#E53945] shrink-0" />
              <span>{siteConfig.contactEmail}</span>
            </a>
            <a
              href={`https://wa.me/${cleanWhatsappDigits}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2.5 text-[#5A6270] hover:text-[#20242B] tabular-nums"
            >
              <MessageCircle className="w-4 h-4 text-[#63C98B] shrink-0" />
              <span>WhatsApp: {siteConfig.whatsappNumber}</span>
            </a>
            <a
              href={`https://instagram.com/${siteConfig.instagramHandle.replace(/^@/, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2.5 text-[#5A6270] hover:text-[#20242B]"
            >
              <Instagram className="w-4 h-4 text-[#34789C] shrink-0" />
              <span>Instagram: {siteConfig.instagramHandle}</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );

  // Page Header Banner for non-Home pages
  const renderPageHeader = (eyebrow: string, title: string, desc: string) => (
    <section className="swanova-hero-stage border-b border-[#E5EAF0] py-16">
      <div className="max-w-6xl mx-auto px-6 space-y-4">
        <p className="text-xs font-semibold tracking-wider text-[#E53945] uppercase">{eyebrow}</p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#20242B] max-w-3xl text-balance">
          {title}
        </h1>
        <p className="text-sm sm:text-base text-[#5A6270] max-w-2xl leading-relaxed">{desc}</p>
      </div>
    </section>
  );

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#20242B] flex flex-col">
      {/* Sticky Minimal Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E5EAF0]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* SWANOVA Logo */}
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus:outline-none"
          >
            <SwanovaLogoMark className="w-7 h-7" />
            <span className="text-lg font-extrabold tracking-tight text-[#20242B]">
              SWANOVA
            </span>
          </button>

          {/* Desktop Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden xl:flex items-center gap-5 text-[13px] font-medium text-[#5A6270]"
          >
            {NAV_ITEMS.map((item) => {
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#E53945] text-[#20242B] font-semibold'
                      : 'border-transparent hover:text-[#20242B] hover:border-[#8CCFF5]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleEnterWorkspace}
              className="inline-flex items-center gap-1.5 py-1 border-b-2 border-transparent text-[#20242B] font-semibold hover:border-[#E53945] transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5 text-[#E53945]" />
              {currentUser ? 'Workspace' : 'Login'}
            </button>
          </nav>

          {/* Primary CTA + Mobile Menu Toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleEnterWorkspace}
              className="xl:hidden px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#D8E1EB] text-[#20242B] hover:bg-[#F5F8FA] whitespace-nowrap shrink-0"
            >
              {currentUser ? 'Workspace' : 'Login'}
            </button>
            <button
              type="button"
              onClick={() => handleRequestDemo('Product Demo')}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#E53945] text-white hover:bg-[#CC2B36] transition-colors whitespace-nowrap shrink-0"
            >
              Request a Demo
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="xl:hidden p-2 rounded-lg border border-[#E2E8F0] text-[#20242B] hover:bg-[#F5F8FA]"
              aria-label="Toggle navigation menu"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="xl:hidden border-t border-[#E5EAF0] bg-white px-6 py-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`text-left px-3 py-2 rounded-lg text-xs font-semibold ${
                  activePage === item.id
                    ? 'bg-[#E53945]/10 text-[#E53945]'
                    : 'text-[#20242B] hover:bg-[#F5F8FA]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Active Page Content */}
      <main className="flex-1">
        {activePage === 'home' && (
          <>
            {/* HERO SECTION with Subtle Green Overhead Ambient Lighting + Light Blue Glass CAD Accents */}
            <section className="swanova-hero-stage relative overflow-hidden border-b border-[#E5EAF0]">
              {/* Subtle Overhead Green (#63C98B) & Light Blue (#8CCFF5) Studio Lighting Vectors */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/4 w-[680px] h-[300px] rounded-full blur-3xl opacity-35"
                style={{
                  background:
                    'radial-gradient(circle, rgba(99,201,139,0.55) 0%, rgba(140,207,245,0.22) 60%, transparent 100%)',
                }}
              />

              <div className="max-w-6xl mx-auto px-6 py-16 lg:py-22 relative z-10 space-y-14">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                  {/* Left: Proposition */}
                  <div className="lg:col-span-6 space-y-6">
                    <div className="text-xs font-semibold tracking-wider text-[#5A6270] uppercase">
                      AI-Powered Fashion Design &amp; Engineering
                    </div>

                    <h1
                      className="font-bold tracking-tight text-[#20242B] leading-[1.04] text-balance"
                      style={{ fontSize: 'clamp(2.4rem, 4.5vw, 3.85rem)' }}
                    >
                      {siteConfig.heroHeadline}
                    </h1>

                    <p className="text-base sm:text-lg text-[#5A6270] leading-relaxed max-w-xl">
                      {siteConfig.heroSubheadline}
                    </p>

                    <div className="flex flex-wrap items-center gap-3.5 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          const el = document.getElementById('features');
                          if (el) el.scrollIntoView({ behavior: 'smooth' });
                          else navigateTo('features');
                        }}
                        className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg bg-[#E53945] text-white hover:bg-[#CC2B36] transition-colors whitespace-nowrap"
                      >
                        Explore SWANOVA
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRequestDemo('Product Demo')}
                        className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg border border-[#D8E1EB] bg-white text-[#20242B] hover:border-[#8CCFF5] hover:bg-[#F5F8FA] transition-colors whitespace-nowrap"
                      >
                        Request a Demo
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const el = document.getElementById('downloads');
                          if (el) el.scrollIntoView({ behavior: 'smooth' });
                          else navigateTo('downloads');
                        }}
                        className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg border border-[#D8E1EB] bg-[#F5F8FA] text-[#20242B] hover:border-[#E53945] transition-colors whitespace-nowrap"
                      >
                        <Download className="w-4 h-4 text-[#E53945]" />
                        {detectedPlatform === 'windows'
                          ? 'Download for Windows'
                          : detectedPlatform === 'macos'
                          ? 'Download for macOS'
                          : detectedPlatform === 'ubuntu-debian' || detectedPlatform === 'fedora'
                          ? 'Download for Linux'
                          : detectedPlatform === 'android'
                          ? 'Download for Android'
                          : detectedPlatform === 'ios'
                          ? 'Download for iPadOS / iOS'
                          : 'Device Downloads'}
                      </button>
                    </div>

                    <div className="pt-4 border-t border-[#E2E8F0]/80 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#5A6270]">
                      <span>2D Professional CAD</span>
                      <span aria-hidden="true">·</span>
                      <span>Parametric Pattern Grading</span>
                      <span aria-hidden="true">·</span>
                      <span>3D Garment Simulation</span>
                      <span aria-hidden="true">·</span>
                      <span>A SWANAYA MEDIA ENTERPRISES Product</span>
                    </div>
                  </div>

                  {/* Right: 3D Fashion Mannequin Visual with Floating CAD Pattern Panels & Green Overhead Light */}
                  <div className="lg:col-span-6 relative">
                    <div className="relative rounded-2xl overflow-hidden border border-[#E2E8F0] bg-white shadow-[0_28px_60px_-32px_rgba(32,36,43,0.22)]">
                      {/* Overhead Emerald Ambient Light Strip */}
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-20 pointer-events-none z-10"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(99, 201, 139, 0.24) 0%, rgba(140, 207, 245, 0.08) 55%, transparent 100%)',
                        }}
                      />

                      <div className="aspect-[4/3] bg-[#F5F8FA]">
                        <EditorialImage
                          src={SWANOVA_IMAGES.heroMannequin}
                          alt="SWANOVA 3D tailored fashion mannequin under subtle green studio overhead lighting"
                          title="SWANOVA 3D Mannequin Showcase"
                          className="w-full h-full object-cover"
                        />
                      </div>

                      {/* Floating Light-Blue Glass CAD Pattern Panels */}
                      <div className="hidden sm:block absolute top-5 left-5 z-20 swanova-glass-light rounded-xl p-3.5 w-52 border-[#8CCFF5]/60">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-[#20242B] mb-2">
                          <span>Front Bodice Block</span>
                          <span className="font-mono text-[#34789C] tabular-nums">M</span>
                        </div>
                        <svg viewBox="0 0 120 68" className="w-full h-14">
                          <path
                            d="M16 12 L48 8 C62 24 72 22 86 12 L106 24 L98 60 L20 60 Z"
                            fill="rgba(140, 207, 245, 0.22)"
                            stroke="#34789C"
                            strokeWidth="1.4"
                          />
                          <line x1="20" y1="36" x2="98" y2="36" stroke="#E53945" strokeWidth="1" strokeDasharray="3 2" />
                        </svg>
                        <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-[#5A6270] tabular-nums">
                          <span>442.0 × 618.0 mm</span>
                          <span>SA 12mm</span>
                        </div>
                      </div>

                      <div className="hidden sm:block absolute bottom-5 right-5 z-20 swanova-glass-light rounded-xl p-3.5 w-56 border-[#8CCFF5]/60">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-[#20242B]">
                          <span>3D Draping &amp; Grading</span>
                          <span className="font-mono text-[#2E8F56]">XS–XXL</span>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-[#5A6270] tabular-nums">
                          <div>
                            <div>Chest Target</div>
                            <div className="font-mono font-semibold text-[#20242B]">920 mm</div>
                          </div>
                          <div>
                            <div>Fabric Weight</div>
                            <div className="font-mono font-semibold text-[#20242B]">285 GSM</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live SWANOVA Product Interface Preview Strip */}
                <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden shadow-[0_20px_50px_-30px_rgba(32,36,43,0.16)]">
                  <div className="px-6 py-3.5 bg-[#F5F8FA] border-b border-[#E5EAF0] flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3 text-xs font-semibold text-[#20242B]">
                      <span>SWANOVA Workspace Preview</span>
                      <span aria-hidden="true" className="text-[#CBD5E1]">|</span>
                      <span className="text-[#5A6270] font-normal">
                        Interactive CAD, Pattern, 3D &amp; AI Environment
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'cad', label: '2D Garment CAD' },
                          { id: 'pattern', label: 'Pattern & Grading' },
                          { id: '3d', label: '3D Simulation' },
                          { id: 'ai', label: 'AI Drafting' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setHeroPreviewTab(tab.id)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                            heroPreviewTab === tab.id
                              ? 'bg-[#20242B] text-white'
                              : 'bg-white text-[#5A6270] border border-[#E2E8F0] hover:text-[#20242B]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                    <div className="lg:col-span-5 space-y-4">
                      <div className="text-xs font-semibold text-[#E53945] uppercase tracking-wider">
                        {heroPreviewTab === 'cad' && 'SWANOVA Studio'}
                        {heroPreviewTab === 'pattern' && 'SWANOVA Pattern'}
                        {heroPreviewTab === '3d' && 'SWANOVA 3D'}
                        {heroPreviewTab === 'ai' && 'SWANOVA AI'}
                      </div>
                      <h3 className="text-xl font-bold text-[#20242B]">
                        {heroPreviewTab === 'cad' && 'Vector Technical Illustration & Seam Layering'}
                        {heroPreviewTab === 'pattern' && 'Parametric Pattern Blocks with Sandbox Branching'}
                        {heroPreviewTab === '3d' && 'Multi-Size 3D Fit & Fabric Stiffness Preview'}
                        {heroPreviewTab === 'ai' && 'Generative Concept-to-Pattern Garment Drafting'}
                      </h3>
                      <p className="text-xs text-[#5A6270] leading-relaxed">
                        {heroPreviewTab === 'cad' &&
                          'Draft front, back, and side flat garments from a blank canvas using symmetrical mirroring, bezier curve handles, topstitch markers, and structured garment layers.'}
                        {heroPreviewTab === 'pattern' &&
                          'Construct production blocks with grainlines, seam allowances, notches, XS–XXL grading rules, and isolated Sandbox branches for safe experimentation.'}
                        {heroPreviewTab === '3d' &&
                          'Evaluate drape stiffness, seam lines, and silhouette balance on calibrated mannequins with synced mobile fitting inspection.'}
                        {heroPreviewTab === 'ai' &&
                          'Generate structured multi-studio garment designs, seasonal colourways, and pattern engineering audits with configurable AI providers.'}
                      </p>
                      <button
                        type="button"
                        onClick={handleEnterWorkspace}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#E53945] text-white hover:bg-[#CC2B36] transition-colors"
                      >
                        {currentUser ? 'Open Active Workspace' : 'Sign In to Open Studio'}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="lg:col-span-7 rounded-xl border border-[#E2E8F0] bg-[#F5F8FA] p-4 glass-vector-grid">
                      <div className="bg-white rounded-lg border border-[#E2E8F0] p-4 grid grid-cols-12 gap-4 items-center">
                        <div className="col-span-12 sm:col-span-7 aspect-[16/10] rounded-md overflow-hidden border border-[#E5EAF0] bg-[#F5F8FA]">
                          <EditorialImage
                            src={
                              heroPreviewTab === 'cad'
                                ? SWANOVA_IMAGES.studioCad
                                : heroPreviewTab === 'pattern'
                                  ? SWANOVA_IMAGES.patternDrafting
                                  : heroPreviewTab === '3d'
                                    ? SWANOVA_IMAGES.draping3d
                                    : SWANOVA_IMAGES.techIllustration
                            }
                            alt="SWANOVA studio workspace view"
                            title="SWANOVA Interface"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="col-span-12 sm:col-span-5 space-y-2.5 text-xs">
                          <div className="font-bold text-[#20242B]">Active Studio Telemetry</div>
                          <div className="p-2.5 rounded bg-[#F5F8FA] border border-[#E5EAF0] space-y-1 tabular-nums">
                            <div className="flex justify-between text-[#5A6270]">
                              <span>Grid Resolution</span>
                              <span className="font-mono font-semibold text-[#20242B]">1.0 mm</span>
                            </div>
                            <div className="flex justify-between text-[#5A6270]">
                              <span>Base Grade Size</span>
                              <span className="font-mono font-semibold text-[#20242B]">EU 38 / M</span>
                            </div>
                            <div className="flex justify-between text-[#5A6270]">
                              <span>Sandbox Isolation</span>
                              <span className="font-mono font-semibold text-[#2E8F56]">Ready</span>
                            </div>
                          </div>
                          <div className="text-[11px] text-[#5A6270]">
                            Exports to .rcf, DXF, SVG &amp; Production Tech Pack PDF.
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* ABOUT SWANOVA + ABOUT SWANAYA */}
            {renderAboutSection()}

            {/* 8 PRODUCT FEATURES */}
            <FeatureModulesSection onNavigate={navigateTo} />

            {/* AI & 3D PRODUCT SHOWCASE */}
            <AiAnd3DShowcaseSection
              onRequestDemo={() => handleRequestDemo('Product Demo')}
              onEnterWorkspace={handleEnterWorkspace}
            />

            {/* DATABASE & CLOUD COMPARISON */}
            <DatabaseArchitectureSection />

            {/* DOWNLOAD CENTRE SUMMARY */}
            <DownloadCentreSection
              releases={releases}
              onLaunchWeb={handleEnterWorkspace}
              onNotifyRelease={() => handleRequestDemo('General Enquiry')}
            />

            {/* PRICING & 3-DEVICE LICENSING */}
            <PricingAndLicensingSection
              plans={pricingPlans}
              onConfigurePlan={(_planName, cat) => handleRequestDemo(cat)}
            />

            {/* EDITORIAL GALLERY */}
            <VisualGallerySection />

            {/* CONTACT & FUNCTIONAL ENQUIRY FORM */}
            <SwanovaEnquirySection
              siteConfig={siteConfig}
              initialCategory={enquiryCategory}
              onTrackEvent={trackEvent}
            />
          </>
        )}

        {activePage === 'features' && (
          <>
            {renderPageHeader(
              'SWANOVA Features',
              'Unified fashion design, engineering, database and cloud architecture',
              'Explore how all eight SWANOVA workspaces eliminate disconnected file handoffs between illustration, pattern grading, 3D fit review, and manufacturing.',
            )}
            <FeatureModulesSection onNavigate={navigateTo} />
            <DatabaseArchitectureSection />
          </>
        )}

        {activePage === 'ai-studio' && (
          <>
            {renderPageHeader(
              'SWANOVA AI Studio',
              'Intelligent creative workflows grounded in real apparel geometry',
              'Convert natural-language garment specifications into structured 2D vector lines, millimeter pattern blocks, fabric swatches, and ease diagnostics.',
            )}
            <AiAnd3DShowcaseSection
              onRequestDemo={() => handleRequestDemo('Product Demo')}
              onEnterWorkspace={handleEnterWorkspace}
            />
            <VisualGallerySection />
          </>
        )}

        {activePage === 'fashion-cad' && (
          <>
            {renderPageHeader(
              'SWANOVA Fashion CAD & Pattern Engineering',
              'Precision 2D garment drawing, parametric blocks, grading & Sandbox branching',
              'Design men’s, women’s, children’s, sportswear, streetwear, and traditional wear from scratch with live measurement tables and selective Sandbox merges.',
            )}
            <AiAnd3DShowcaseSection
              onRequestDemo={() => handleRequestDemo('Product Demo')}
              onEnterWorkspace={handleEnterWorkspace}
            />
            <DatabaseArchitectureSection />
          </>
        )}

        {activePage === '3d-design' && (
          <>
            {renderPageHeader(
              'SWANOVA 3D Garment Visualisation',
              'Evaluate drape, proportions, and fabric finishes before physical sampling',
              'Inspect calibrated digital forms with synchronized texture repeats, seam overlays, and mobile atelier fitting collaboration.',
            )}
            <AiAnd3DShowcaseSection
              onRequestDemo={() => handleRequestDemo('Product Demo')}
              onEnterWorkspace={handleEnterWorkspace}
            />
            <VisualGallerySection />
          </>
        )}

        {activePage === 'downloads' && (
          <>
            {renderPageHeader(
              'Multi-Platform Download Centre',
              'SWANOVA for Desktop, Linux, Mobile & Web',
              'Inspect platform architectures, system requirements, and signed release availability across Windows, macOS, Ubuntu/Debian, Fedora, Android, iOS/iPadOS, and Web.',
            )}
            <DownloadCentreSection
              releases={releases}
              onLaunchWeb={handleEnterWorkspace}
              onNotifyRelease={() => handleRequestDemo('General Enquiry')}
            />
          </>
        )}

        {activePage === 'pricing' && (
          <>
            {renderPageHeader(
              'Pricing & Licensing',
              'Configurable Monthly, Annual & Perpetual plans with 3-device activation',
              'Select the SWANOVA plan matching your studio workflow, online/offline licensing model, and cloud or customer-hosted database architecture.',
            )}
            <PricingAndLicensingSection
              plans={pricingPlans}
              onConfigurePlan={(_planName, cat) => handleRequestDemo(cat)}
            />
          </>
        )}

        {activePage === 'about' && (
          <>
            {renderPageHeader(
              'About Swanaya Media Enterprises',
              'Engineering international-grade fashion CAD & 3D software',
              'Discover the team and engineering roadmap behind SWANOVA and Swanaya Media Enterprises.',
            )}
            {renderAboutSection()}
            <VisualGallerySection />
          </>
        )}

        {activePage === 'contact' && (
          <>
            {renderPageHeader(
              'Contact & Enquiries',
              'Connect directly with Swanaya Media Enterprises',
              'Request a personalised SWANOVA demo, inquire about multi-seat pricing, or plan an enterprise database deployment.',
            )}
            <SwanovaEnquirySection
              siteConfig={siteConfig}
              initialCategory={enquiryCategory}
              onTrackEvent={trackEvent}
            />
          </>
        )}

        {(activePage === 'privacy' ||
          activePage === 'terms' ||
          activePage === 'licensing-policy') && (
          <LegalPolicyPage
            type={activePage}
            contactEmail={siteConfig.contactEmail}
            onBackHome={() => navigateTo('home')}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="bg-[#FFFFFF] border-t border-[#E5EAF0] text-[#5A6270]">
        <div className="max-w-6xl mx-auto px-6 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <SwanovaLogoMark className="w-6 h-6" />
              <span className="text-base font-extrabold text-[#20242B]">SWANOVA</span>
            </div>
            <p className="text-xs leading-relaxed max-w-sm">
              AI-powered fashion design, professional CAD, parametric pattern engineering, and 3D garment visualisation software built for modern fashion studios and manufacturers.
            </p>
            <div className="pt-2 text-xs font-semibold text-[#20242B]">
              SWANOVA — Create Beyond Imagination.
            </div>
            <div className="text-xs text-[#E53945] font-semibold">
              A SWANAYA MEDIA ENTERPRISES Product.
            </div>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-xs">
            <div className="font-bold text-[#20242B]">Product</div>
            <div className="flex flex-col gap-2 items-start">
              <button type="button" onClick={() => navigateTo('features')} className="hover:text-[#E53945]">
                Features
              </button>
              <button type="button" onClick={() => navigateTo('downloads')} className="hover:text-[#E53945]">
                Downloads
              </button>
              <button type="button" onClick={() => navigateTo('pricing')} className="hover:text-[#E53945]">
                Pricing
              </button>
              <button type="button" onClick={() => navigateTo('contact')} className="hover:text-[#E53945]">
                Contact
              </button>
            </div>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-xs">
            <div className="font-bold text-[#20242B]">Governance</div>
            <div className="flex flex-col gap-2 items-start">
              <button type="button" onClick={() => navigateTo('privacy')} className="hover:text-[#E53945]">
                Privacy Policy
              </button>
              <button type="button" onClick={() => navigateTo('terms')} className="hover:text-[#E53945]">
                Terms of Service
              </button>
              <button
                type="button"
                onClick={() => navigateTo('licensing-policy')}
                className="hover:text-[#E53945]"
              >
                Licensing Policy
              </button>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-xs">
            <div className="font-bold text-[#20242B]">Swanaya Media Enterprises</div>
            <a
              href={`mailto:${siteConfig.contactEmail}`}
              className="block hover:text-[#E53945] break-all"
            >
              {siteConfig.contactEmail}
            </a>
            <a
              href={`https://wa.me/${cleanWhatsappDigits}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block hover:text-[#20242B] tabular-nums"
            >
              WhatsApp: {siteConfig.whatsappNumber}
            </a>
            <a
              href={`https://instagram.com/${siteConfig.instagramHandle.replace(/^@/, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block hover:text-[#20242B]"
            >
              Instagram: {siteConfig.instagramHandle}
            </a>
          </div>
        </div>

        <div className="border-t border-[#F1F5F9] py-5 px-6 max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#5A6270]">
          <span>
            © {new Date().getFullYear()} SWANAYA MEDIA ENTERPRISES. All rights reserved.
          </span>
          <span>SWANOVA — Create Beyond Imagination.</span>
        </div>
      </footer>
    </div>
  );
};
