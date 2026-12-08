import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Box,
  Check,
  Cloud,
  Copy,
  Cpu,
  Database,
  Download,
  HardDrive,
  KeyRound,
  Laptop,
  Layers,
  Monitor,
  PenTool,
  RefreshCw,
  Ruler,
  Scissors,
  Server,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Terminal,
  X,
} from 'lucide-react';
import {
  BillingCycle,
  EnquiryCategory,
  PlatformReleaseConfig,
  PricingPlanConfig,
  SwanovaPageId,
} from '../../types/swanova';
import { DesktopBridge } from '../../lib/desktopBridge';

export const SWANOVA_IMAGES = {
  heroMannequin: '/src/assets/images/swanova_hero_mannequin_1796731637885.jpg',
  studioCad: '/src/assets/images/swanova_studio_cad_1796731639485.jpg',
  draping3d: '/src/assets/images/swanova_3d_draping_1796731639917.jpg',
  fabricLibrary: '/src/assets/images/swanova_fabric_library_1796731639646.jpg',
  patternDrafting: '/src/assets/images/swanova_pattern_drafting_1796731642037.jpg',
  techIllustration: '/src/assets/images/swanova_tech_illustration_1796731641839.jpg',
};

export const EditorialImage: React.FC<{
  src: string;
  alt: string;
  title: string;
  className?: string;
}> = ({ src, alt, title, className = '' }) => {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F5F8FA] via-white to-[#8CCFF5]/20 p-6 text-center ${className}`}
      >
        <Layers className="w-7 h-7 text-[#E53945] mb-2" />
        <span className="text-xs font-semibold text-[#20242B]">{title}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

// ============================================================================
// 8 Core Product Feature Modules
// ============================================================================

export const PRODUCT_MODULES = [
  {
    code: 'A',
    name: 'SWANOVA Studio',
    subtitle: 'Professional fashion CAD workspace',
    description:
      'Precision 2D garment illustration canvas with layered front, back, and side technical views, mirror axes, stitch styles, and vector Bezier control.',
    icon: PenTool,
    page: 'fashion-cad' as SwanovaPageId,
  },
  {
    code: 'B',
    name: 'SWANOVA AI',
    subtitle: 'AI-assisted fashion design & creative workflows',
    description:
      'Generate original garment concepts, colourway harmonies, measurement checks, textile suggestions, and editable CAD geometry directly inside the studio.',
    icon: Sparkles,
    page: 'ai-studio' as SwanovaPageId,
  },
  {
    code: 'C',
    name: 'SWANOVA 3D',
    subtitle: 'Three-dimensional garment visualisation',
    description:
      'Inspect draped silhouettes on calibrated avatars with turntable orbit, fabric stiffness simulation, seam tension feedback, and real-time textile mapping.',
    icon: Box,
    page: '3d-design' as SwanovaPageId,
  },
  {
    code: 'D',
    name: 'SWANOVA Pattern',
    subtitle: 'Pattern drafting, grading & construction',
    description:
      'Draft millimeter-accurate pattern blocks with notches, darts, seam allowances, grainlines, XS–XXL multi-size grading rules, and Sandbox branching.',
    icon: Scissors,
    page: 'fashion-cad' as SwanovaPageId,
  },
  {
    code: 'E',
    name: 'SWANOVA Fabric',
    subtitle: 'Fabric, textile & material management',
    description:
      'Engineer woven, knitted, and printed repeats with GSM weights, composition specs, drape parameters, and synchronized 3D shader swatches.',
    icon: Layers,
    page: 'features' as SwanovaPageId,
  },
  {
    code: 'F',
    name: 'SWANOVA Connect',
    subtitle: 'External database & integration management',
    description:
      'Connect seamlessly to Swanaya Cloud PostgreSQL or customer-hosted PostgreSQL, MySQL, MariaDB, SQL Server, and MongoDB infrastructure.',
    icon: Database,
    page: 'features' as SwanovaPageId,
  },
  {
    code: 'G',
    name: 'SWANOVA Cloud',
    subtitle: 'Cloud projects & synchronisation',
    description:
      'Revision-tracked cloud workspace with conflict-aware 3-way merge protection, automated backups, and multi-team organisation access control.',
    icon: Cloud,
    page: 'features' as SwanovaPageId,
  },
  {
    code: 'H',
    name: 'SWANOVA Desktop',
    subtitle: 'Downloadable cross-platform software',
    description:
      'Native workstation builds engineered for Windows, macOS, and Linux with local SQLite persistence, signed offline licences, and hardware acceleration.',
    icon: Laptop,
    page: 'downloads' as SwanovaPageId,
  },
];

export const FeatureModulesSection: React.FC<{
  onNavigate: (page: SwanovaPageId) => void;
}> = ({ onNavigate }) => (
  <section id="features" className="py-20 bg-white border-t border-[#E5EAF0]">
    <div className="max-w-6xl mx-auto px-6 space-y-12">
      <div className="max-w-2xl space-y-3">
        <p className="text-xs font-semibold tracking-wider text-[#E53945] uppercase">
          SWANOVA Ecosystem Modules
        </p>
        <h2 className="text-3xl font-bold tracking-tight text-[#20242B] text-balance">
          Eight connected workspaces from first sketch to garment production
        </h2>
        <p className="text-sm text-[#5A6270] leading-relaxed">
          Every module shares a unified millimeter data model so sketches, patterns, fabric repeats, 3D forms, and database records remain continuously synchronised.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {PRODUCT_MODULES.map((mod) => {
          const Icon = mod.icon;
          return (
            <button
              key={mod.name}
              type="button"
              onClick={() => onNavigate(mod.page)}
              className="text-left p-6 rounded-xl bg-[#F5F8FA] border border-[#E2E8F0] swanova-card-lift flex flex-col justify-between gap-4 group"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center text-[#E53945] group-hover:border-[#8CCFF5]">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-mono text-[#5A6270]">{mod.code}</span>
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#20242B]">{mod.name}</h3>
                  <p className="text-xs font-medium text-[#34789C] mt-0.5">{mod.subtitle}</p>
                </div>
                <p className="text-xs text-[#5A6270] leading-relaxed">{mod.description}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#20242B] group-hover:text-[#E53945] transition-colors">
                Explore module
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  </section>
);

// ============================================================================
// AI & 3D Showcase Section
// ============================================================================

export const AiAnd3DShowcaseSection: React.FC<{
  onRequestDemo: () => void;
  onEnterWorkspace: () => void;
}> = ({ onRequestDemo, onEnterWorkspace }) => {
  const [activeTab, setActiveTab] = useState<'ai' | 'cad' | '3d' | 'grading'>('ai');

  const tabs = [
    {
      id: 'ai' as const,
      label: 'AI Design & Concept',
      title: 'SWANOVA AI Creative & Engineering Workflows',
      summary:
        'Describe silhouette details, collar construction, seams, and textile mood. SWANOVA generates structured 2D vector lines, millimeter pattern blocks, fabric specs, and editable construction notes.',
      bullets: [
        'Original silhouette generation from blank canvas briefs',
        'Coordinated seasonal colourway & print repeat suggestions',
        'Automated ease & seam compatibility pattern audits',
      ],
      image: SWANOVA_IMAGES.techIllustration,
    },
    {
      id: 'cad' as const,
      label: '2D Pattern CAD',
      title: 'Precision Parametric Drafting & Sandbox Branching',
      summary:
        'Work with closed contour blocks, dart rotation, curved seam allowances, notches, drill marks, and experimental Sandbox branches that merge selectively back into main production.',
      bullets: [
        'True millimeter coordinate grid with snap-to-vertex geometry',
        'Branch experimental styling or grading studies safely in Sandbox mode',
        'DXF, SVG, and production Tech Pack documentation export',
      ],
      image: SWANOVA_IMAGES.patternDrafting,
    },
    {
      id: '3d' as const,
      label: '3D Garment Visualisation',
      title: 'Real-Time Avatar Draping & Silhouette Verification',
      summary:
        'Review proportions on calibrated women’s, men’s, and children’s mannequins with configurable fabric GSM stiffness, stitch lines, and overhead lighting clarity.',
      bullets: [
        '360° interactive turntable inspection across size grades',
        'Live fabric texture repeat & drape response updates',
        'Mobile companion fitting notes synced directly to pattern teams',
      ],
      image: SWANOVA_IMAGES.draping3d,
    },
    {
      id: 'grading' as const,
      label: 'Measurement & Grading',
      title: 'Automated Multi-Size Grading & Textile Preview',
      summary:
        'Maintain calibrated body measurement profiles, nested XS–XXL X/Y grading deltas, and surface material specs aligned across every team station.',
      bullets: [
        'Custom measurement tables for tailoring, couture, sportswear & kidswear',
        'Per-vertex grading rule assignment with instant delta preview',
        'Direct BOM & fabric consumption calculation across bolt widths',
      ],
      image: SWANOVA_IMAGES.fabricLibrary,
    },
  ];

  const current = tabs.find((t) => t.id === activeTab) ?? tabs[0];

  return (
    <section id="ai-3d-showcase" className="py-20 bg-[#F5F8FA] border-t border-[#E5EAF0]">
      <div className="max-w-6xl mx-auto px-6 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold tracking-wider text-[#E53945] uppercase">
              AI &amp; 3D Product Showcase
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-[#20242B] text-balance">
              Intelligent fashion engineering built for production accuracy
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5 p-1 bg-white rounded-lg border border-[#E2E8F0]">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-[#E53945] text-white'
                    : 'text-[#5A6270] hover:text-[#20242B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden shadow-[0_20px_44px_-28px_rgba(32,36,43,0.16)]">
          <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <h3 className="text-2xl font-bold text-[#20242B] leading-snug">
                {current.title}
              </h3>
              <p className="text-sm text-[#5A6270] leading-relaxed">{current.summary}</p>
              <ul className="space-y-2.5 pt-2">
                {current.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-sm text-[#20242B]">
                    <Check className="w-4 h-4 text-[#63C98B] shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#F1F5F9]">
              <button
                type="button"
                onClick={onEnterWorkspace}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#E53945] text-white hover:bg-[#CC2B36] transition-colors whitespace-nowrap"
              >
                Launch Web Workspace
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onRequestDemo}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg border border-[#D8E1EB] bg-white text-[#20242B] hover:bg-[#F5F8FA] transition-colors whitespace-nowrap"
              >
                Request a Demo
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 min-h-[320px] bg-[#F5F8FA] relative overflow-hidden">
            <EditorialImage
              src={current.image}
              alt={current.title}
              title={current.title}
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
};

// ============================================================================
// Database & Cloud Architecture Comparison
// ============================================================================

export const DatabaseArchitectureSection: React.FC = () => {
  const modes = [
    {
      name: 'Swanaya Cloud',
      subtitle: 'Managed cloud infrastructure',
      icon: Cloud,
      accentBg: 'bg-[#8CCFF5]/20 text-[#1F5E82]',
      features: [
        'Hosted PostgreSQL primary database',
        'Real-time cloud project synchronisation',
        'Central account & organisation administration',
        'Automated cloud backup management',
      ],
    },
    {
      name: 'Customer Hosted',
      subtitle: 'Bring your own database server',
      icon: Server,
      accentBg: 'bg-[#E53945]/10 text-[#B71C27]',
      features: [
        'PostgreSQL (native full feature parity)',
        'MySQL & MariaDB production connectors',
        'Microsoft SQL Server enterprise connector',
        'MongoDB document connector (compatibility checked)',
      ],
    },
    {
      name: 'Offline Desktop',
      subtitle: 'Autonomous air-gapped studio storage',
      icon: HardDrive,
      accentBg: 'bg-[#63C98B]/20 text-[#1E6A3E]',
      features: [
        'Embedded local SQLite project database',
        'Zero-latency local pattern & asset storage',
        'Complete offline CAD & signed .lic licensing',
        'Conflict-aware 3-way synchronisation on reconnect',
      ],
    },
  ];

  const matrixRows = [
    { capability: 'Storage Engine', cloud: 'Hosted PostgreSQL', hosted: 'PG / MySQL / MariaDB / MSSQL / MongoDB', offline: 'Local Embedded SQLite' },
    { capability: 'Offline Continuity', cloud: 'Cached Drafts', hosted: 'Workspace Queue', offline: '100% Native Offline CAD' },
    { capability: 'Sync & Conflict Protection', cloud: 'Continuous Revision Lock', hosted: '3-Way Merge Engine', offline: 'Reconciliation on Reconnect' },
    { capability: 'Data Sovereignty', cloud: 'Swanaya Managed Vault', hosted: 'On-Premise / Private VPC', offline: 'Local Workstation Disk' },
    { capability: 'Backup Governance', cloud: 'Automated Snapshots', hosted: 'Admin Schedule & Export', offline: 'Native .rcf & SQLite Export' },
  ];

  return (
    <section id="database-architecture" className="py-20 bg-white border-t border-[#E5EAF0]">
      <div className="max-w-6xl mx-auto px-6 space-y-12">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold tracking-wider text-[#E53945] uppercase">
            Database &amp; Cloud Infrastructure
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-[#20242B] text-balance">
            Three operating modes built for studios and enterprise IT
          </h2>
          <p className="text-sm text-[#5A6270] leading-relaxed">
            Deploy SWANOVA on Swanaya’s managed PostgreSQL cloud, connect directly to your own enterprise database cluster, or operate offline on workstation SQLite with conflict-aware sync.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {modes.map((m) => {
            const Icon = m.icon;
            return (
              <div
                key={m.name}
                className="p-6 rounded-xl bg-[#F5F8FA] border border-[#E2E8F0] space-y-5"
              >
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${m.accentBg}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#20242B]">{m.name}</h3>
                    <p className="text-xs text-[#5A6270]">{m.subtitle}</p>
                  </div>
                </div>
                <ul className="space-y-2.5 text-xs text-[#20242B]">
                  {m.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#63C98B] shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F5F8FA] border-b border-[#E2E8F0] text-[#20242B]">
                <th className="py-3.5 px-5 font-semibold">Architecture Capability</th>
                <th className="py-3.5 px-5 font-semibold">Swanaya Cloud</th>
                <th className="py-3.5 px-5 font-semibold">Customer Hosted</th>
                <th className="py-3.5 px-5 font-semibold">Offline Desktop</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-[#5A6270]">
              {matrixRows.map((row) => (
                <tr key={row.capability}>
                  <td className="py-3.5 px-5 font-semibold text-[#20242B]">{row.capability}</td>
                  <td className="py-3.5 px-5">{row.cloud}</td>
                  <td className="py-3.5 px-5">{row.hosted}</td>
                  <td className="py-3.5 px-5">{row.offline}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

// ============================================================================
// Multi-Platform Download Centre (/downloads)
// ============================================================================

export const DownloadCentreSection: React.FC<{
  releases: PlatformReleaseConfig[];
  onLaunchWeb: () => void;
  onNotifyRelease: () => void;
}> = ({ releases, onLaunchWeb, onNotifyRelease }) => {
  const [detectedPlatformId, setDetectedPlatformId] = useState<PlatformReleaseConfig['platformId']>('windows');
  const [selectedPlatformId, setSelectedPlatformId] = useState<string>(
    releases[0]?.platformId || 'windows',
  );
  const [selectedFormatId, setSelectedFormatId] = useState<string>('');
  const [manifestChecksums, setManifestChecksums] = useState<Record<string, string>>({});
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const [copiedSha, setCopiedSha] = useState(false);

  useEffect(() => {
    const detected = DesktopBridge.detectSwanovaPlatform();
    setDetectedPlatformId(detected);
    if (releases.some((r) => r.platformId === detected)) {
      setSelectedPlatformId(detected);
    }
  }, [releases.length]);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/downloads/manifest')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.platforms) return;
        const map: Record<string, string> = {};
        for (const [k, v] of Object.entries(data.platforms as Record<string, { sha256?: string }>)) {
          if (v?.sha256) map[k] = v.sha256;
        }
        setManifestChecksums(map);
      })
      .catch(() => {
        // Ignore network errors cleanly
      });
    return () => {
      active = false;
    };
  }, []);

  const selected =
    releases.find((r) => r.platformId === selectedPlatformId) ?? releases[0];
  const detectedRelease =
    releases.find((r) => r.platformId === detectedPlatformId) ?? releases[0];

  const availableFormats = selected?.formats ?? [];
  const activeFormat =
    availableFormats.find((f) => f.id === selectedFormatId) ??
    availableFormats.find((f) => f.recommended) ??
    availableFormats[0];

  const activeDownloadUrl = activeFormat?.downloadUrl || selected?.downloadUrl || '';
  const activeChecksum = selected?.sha256 || manifestChecksums[selected?.platformId || ''] || '';

  function renderOsIcon(id: PlatformReleaseConfig['platformId']) {
    switch (id) {
      case 'windows':
        return <Monitor className="w-5 h-5" />;
      case 'macos':
        return <Laptop className="w-5 h-5" />;
      case 'ubuntu-debian':
      case 'fedora':
        return <Terminal className="w-5 h-5" />;
      case 'android':
        return <Smartphone className="w-5 h-5" />;
      case 'ios':
        return <Tablet className="w-5 h-5" />;
      case 'web':
        return <Cloud className="w-5 h-5" />;
    }
  }

  function triggerDeviceDownload(rel: PlatformReleaseConfig, fmtId?: string, urlOverride?: string) {
    if (rel.platformId === 'web' || urlOverride === '#launch-web') {
      onLaunchWeb();
      return;
    }
    const fmt =
      rel.formats?.find((f) => f.id === fmtId) ??
      rel.formats?.find((f) => f.recommended) ??
      rel.formats?.[0];
    const resolvedFmtId = fmt?.id || 'zip';
    const targetUrl = urlOverride || fmt?.downloadUrl || rel.downloadUrl;
    DesktopBridge.triggerInstallerDownload(rel.platformId, resolvedFmtId, targetUrl);
    setDownloadNotice(
      `Started package download: SWANOVA ${rel.version} for ${rel.platformName} (.${fmt?.ext || resolvedFmtId})`,
    );
    window.setTimeout(() => setDownloadNotice(null), 5000);
  }

  function handleCopySha(hash: string) {
    if (!hash) return;
    navigator.clipboard?.writeText(hash);
    setCopiedSha(true);
    window.setTimeout(() => setCopiedSha(false), 2200);
  }

  return (
    <section id="downloads" className="py-20 bg-[#F5F8FA] border-t border-[#E5EAF0]">
      <div className="max-w-6xl mx-auto px-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold tracking-wider text-[#E53945] uppercase">
              Multi-Platform Device Download Centre
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-[#20242B] text-balance">
              Download SWANOVA for your workstation, tablet, or launch on Web
            </h2>
            <p className="text-sm text-[#5A6270] leading-relaxed">
              Select your operating system and preferred package installer below, or run the full CAD studio directly in your browser.
            </p>
          </div>
        </div>

        {/* Detected Device Quick-Download Strip */}
        {detectedRelease && (
          <div className="bg-white rounded-2xl border border-[#8CCFF5] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_12px_32px_-24px_rgba(32,36,43,0.18)]">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#8CCFF5]/20 text-[#1F5E82] flex items-center justify-center shrink-0">
                {renderOsIcon(detectedRelease.platformId)}
              </div>
              <div>
                <div className="text-xs text-[#5A6270] font-medium">
                  Recommended for your detected device
                </div>
                <div className="text-base font-bold text-[#20242B]">
                  SWANOVA for {detectedRelease.platformName}{' '}
                  <span className="text-xs font-normal text-[#5A6270] tabular-nums">
                    · {detectedRelease.architectures} · {detectedRelease.version}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {detectedRelease.platformId !== 'web' ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPlatformId(detectedRelease.platformId);
                    triggerDeviceDownload(detectedRelease);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#E53945] text-white hover:bg-[#CC2B36] transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download for {detectedRelease.platformName}
                </button>
              ) : null}
              <button
                type="button"
                onClick={onLaunchWeb}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border border-[#D8E1EB] bg-white text-[#20242B] hover:bg-[#F5F8FA] transition-colors whitespace-nowrap"
              >
                Open Web Workspace
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {downloadNotice && (
          <div
            role="status"
            className="rounded-xl border border-[#63C98B] bg-white px-5 py-3 text-xs text-[#1E6A3E] font-medium flex items-center justify-between gap-3"
          >
            <span className="flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              {downloadNotice}
            </span>
            <button
              type="button"
              onClick={() => setDownloadNotice(null)}
              className="text-[#5A6270] hover:text-[#20242B]"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Platform Selector List */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
            {releases.map((rel) => {
              const active = rel.platformId === selected?.platformId;
              const isDetected = rel.platformId === detectedPlatformId;
              return (
                <button
                  key={rel.platformId}
                  type="button"
                  onClick={() => {
                    setSelectedPlatformId(rel.platformId);
                    setSelectedFormatId('');
                  }}
                  className={`p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                    active
                      ? 'bg-white border-[#E53945] shadow-sm'
                      : 'bg-white/80 border-[#E2E8F0] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-[#E53945] text-white'
                          : 'bg-[#F5F8FA] text-[#20242B]'
                      }`}
                    >
                      {renderOsIcon(rel.platformId)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#20242B] truncate">
                        {rel.platformName}
                      </div>
                      <div className="text-xs text-[#5A6270] truncate tabular-nums">
                        {rel.architectures} · {rel.version}
                        {isDetected ? ' · This device' : ''}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                      rel.status === 'available' ? 'text-[#1E6A3E]' : 'text-[#5A6270]'
                    }`}
                  >
                    {rel.status === 'available'
                      ? rel.platformId === 'web'
                        ? 'Web Live'
                        : 'Download'
                      : 'Coming Soon'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Platform Detail Card */}
          {selected && (
            <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] p-7 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F1F5F9] pb-5">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-[#F5F8FA] border border-[#E2E8F0] flex items-center justify-center text-[#E53945]">
                    {renderOsIcon(selected.platformId)}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-[#20242B]">
                      {selected.platformName}
                    </h3>
                    <p className="text-xs text-[#5A6270] mt-0.5 tabular-nums">
                      Architecture: {selected.architectures} · Release: {selected.version}
                    </p>
                  </div>
                </div>

                {selected.status === 'available' ? (
                  selected.platformId === 'web' || activeDownloadUrl === '#launch-web' ? (
                    <button
                      type="button"
                      onClick={onLaunchWeb}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#E53945] text-white hover:bg-[#CC2B36] transition-colors whitespace-nowrap shrink-0"
                    >
                      Launch Web Application
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => triggerDeviceDownload(selected, activeFormat?.id, activeDownloadUrl)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#E53945] text-white hover:bg-[#CC2B36] transition-colors whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download {activeFormat ? `.${activeFormat.ext}` : 'Package'}
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={onNotifyRelease}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border border-[#D8E1EB] bg-[#F5F8FA] text-[#20242B] hover:border-[#8CCFF5] transition-colors whitespace-nowrap shrink-0"
                  >
                    Coming Soon · Request Release Alert
                  </button>
                )}
              </div>

              {/* Package Format Options for Selected Device */}
              {selected.status === 'available' && availableFormats.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[#20242B]">
                    Select Device Package Format
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {availableFormats.map((fmt) => {
                      const isChosen = activeFormat?.id === fmt.id;
                      return (
                        <button
                          key={fmt.id}
                          type="button"
                          onClick={() => setSelectedFormatId(fmt.id)}
                          className={`p-3.5 rounded-xl border text-left transition-colors space-y-1 ${
                            isChosen
                              ? 'border-[#E53945] bg-[#E53945]/[0.04]'
                              : 'border-[#E2E8F0] bg-[#F5F8FA] hover:border-[#8CCFF5]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#20242B]">
                              .{fmt.ext}
                            </span>
                            <span className="text-[11px] font-mono tabular-nums text-[#5A6270]">
                              {fmt.sizeLabel}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#5A6270] leading-snug">
                            {fmt.label}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                <div className="space-y-2">
                  <div className="font-semibold text-[#20242B]">System Requirements</div>
                  <p className="text-[#5A6270] leading-relaxed">{selected.requirements}</p>
                </div>
                <div className="space-y-2">
                  <div className="font-semibold text-[#20242B]">Release Notes</div>
                  <p className="text-[#5A6270] leading-relaxed">{selected.releaseNotes}</p>
                </div>
              </div>

              {activeChecksum && selected.platformId !== 'web' && (
                <div className="p-4 rounded-xl bg-[#F5F8FA] border border-[#E2E8F0] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#20242B]">
                      SHA-256 Package Verification
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopySha(activeChecksum)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#E53945] hover:underline"
                    >
                      {copiedSha ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedSha ? 'Copied' : 'Copy SHA-256'}
                    </button>
                  </div>
                  <div className="font-mono text-[11px] text-[#5A6270] break-all select-all">
                    {activeChecksum}
                  </div>
                </div>
              )}

              <div className="space-y-2.5 pt-2 border-t border-[#F1F5F9]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#20242B]">
                    Installation Instructions
                  </span>
                  <button
                    type="button"
                    onClick={onNotifyRelease}
                    className="text-xs font-medium text-[#5A6270] hover:text-[#E53945] underline underline-offset-2"
                  >
                    Need enterprise MDM / custom deployment?
                  </button>
                </div>
                <ol className="space-y-2 text-xs text-[#5A6270] list-decimal list-inside">
                  {selected.installSteps.map((step) => (
                    <li key={step} className="leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

// ============================================================================
// Pricing & 3-Device Licensing Architecture (/pricing)
// ============================================================================

export const PricingAndLicensingSection: React.FC<{
  plans: PricingPlanConfig[];
  onConfigurePlan: (planName: string, category: EnquiryCategory) => void;
}> = ({ plans, onConfigurePlan }) => {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('annual');

  const licensingFeatures = [
    {
      title: 'Maximum 3 Activated Devices',
      desc: 'Every SWANOVA licence permits up to three simultaneous workstation activations across desktop and studio machines.',
      icon: Laptop,
    },
    {
      title: 'Online Licence Activation',
      desc: 'Instant cryptographic seat provisioning upon sign-in with central device status telemetry.',
      icon: RefreshCw,
    },
    {
      title: 'Signed Offline Licence Files',
      desc: 'Cryptographically signed offline .lic files enable air-gapped studio operation without constant internet access.',
      icon: KeyRound,
    },
    {
      title: 'Verified Device Transfer',
      desc: 'Decommission an outgoing workstation and transfer the activation slot cleanly with full audit logging.',
      icon: ShieldCheck,
    },
    {
      title: 'Central Licence Administration',
      desc: 'Manage user seats, organisation boundaries, and revocation rules from the protected Admin console.',
      icon: Cpu,
    },
    {
      title: 'Software Update Eligibility',
      desc: 'Controlled release channel tracking so teams verify and deploy CAD updates on their schedule.',
      icon: Download,
    },
  ];

  function getCycleLabel(plan: PricingPlanConfig) {
    if (billingCycle === 'monthly') return plan.monthlyLabel;
    if (billingCycle === 'perpetual') return plan.perpetualLabel;
    return plan.annualLabel;
  }

  return (
    <section id="pricing" className="py-20 bg-white border-t border-[#E5EAF0]">
      <div className="max-w-6xl mx-auto px-6 space-y-14">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold tracking-wider text-[#E53945] uppercase">
              Configurable Pricing &amp; Licensing
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-[#20242B] text-balance">
              Flexible licence tiers for independent designers and global houses
            </h2>
            <p className="text-sm text-[#5A6270] leading-relaxed">
              Choose Monthly, Annual, or Perpetual licensing models configured by your account team to match seat volume and database deployment mode.
            </p>
          </div>

          <div className="inline-flex items-center p-1 bg-[#F5F8FA] rounded-lg border border-[#E2E8F0] self-start">
            {(['monthly', 'annual', 'perpetual'] as BillingCycle[]).map((cycle) => (
              <button
                key={cycle}
                type="button"
                onClick={() => setBillingCycle(cycle)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                  billingCycle === cycle
                    ? 'bg-white text-[#20242B] shadow-sm border border-[#E2E8F0]'
                    : 'text-[#5A6270] hover:text-[#20242B]'
                }`}
              >
                {cycle}
              </button>
            ))}
          </div>
        </div>

        {/* 3 Configurable Pricing Tiers */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`rounded-2xl p-7 flex flex-col justify-between gap-6 border ${
                plan.highlighted
                  ? 'bg-white border-[#E53945] shadow-[0_22px_48px_-26px_rgba(229,57,69,0.22)]'
                  : 'bg-[#F5F8FA] border-[#E2E8F0]'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#5A6270]">{plan.audience}</span>
                  <span className="font-mono text-[#20242B] tabular-nums">
                    Up to {plan.deviceLimit} devices
                  </span>
                </div>

                <div>
                  <h3 className="text-xl font-bold text-[#20242B]">{plan.name}</h3>
                  <p className="text-xs text-[#5A6270] mt-1 leading-relaxed">{plan.tagline}</p>
                </div>

                <div className="py-3 border-y border-[#E2E8F0]">
                  <div className="text-xs text-[#5A6270] capitalize">
                    {billingCycle} offering
                  </div>
                  <div className="text-lg font-bold text-[#20242B] mt-0.5">
                    {getCycleLabel(plan)}
                  </div>
                </div>

                <ul className="space-y-2.5 text-xs text-[#20242B]">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#63C98B] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() =>
                  onConfigurePlan(
                    plan.name,
                    plan.id === 'enterprise' ? 'Enterprise Deployment' : 'Pricing',
                  )
                }
                className={`w-full py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  plan.highlighted
                    ? 'bg-[#E53945] text-white hover:bg-[#CC2B36]'
                    : 'bg-[#20242B] text-white hover:bg-[#323843]'
                }`}
              >
                Request {plan.name} Quote
              </button>
            </div>
          ))}
        </div>

        {/* Licensing Features Grid */}
        <div className="pt-4 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5EAF0] pb-4">
            <h3 className="text-lg font-bold text-[#20242B]">
              SWANOVA Cryptographic Licensing Architecture
            </h3>
            <span className="text-xs text-[#5A6270]">
              Ed25519 Signed · 3-Device Governance · Online &amp; Offline Support
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {licensingFeatures.map((lf) => {
              const Icon = lf.icon;
              return (
                <div
                  key={lf.title}
                  className="p-5 rounded-xl bg-[#F5F8FA] border border-[#E2E8F0] space-y-2"
                >
                  <div className="flex items-center gap-2.5 text-sm font-bold text-[#20242B]">
                    <Icon className="w-4 h-4 text-[#E53945] shrink-0" />
                    <span>{lf.title}</span>
                  </div>
                  <p className="text-xs text-[#5A6270] leading-relaxed">{lf.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

// ============================================================================
// Editorial Visual Gallery
// ============================================================================

export const VisualGallerySection: React.FC = () => {
  const [lightboxItem, setLightboxItem] = useState<{
    title: string;
    category: string;
    description: string;
    image: string;
  } | null>(null);

  const items = [
    {
      title: 'Fashion CAD Interface & Studio Table',
      category: 'SWANOVA Studio',
      description: 'Clean digital flat drawing tools paired with precision physical tailoring specifications.',
      image: SWANOVA_IMAGES.studioCad,
    },
    {
      title: 'Pattern Drafting Workspace',
      category: 'SWANOVA Pattern',
      description: 'Millimeter-accurate French curves, grainlines, darts, and cutting contours.',
      image: SWANOVA_IMAGES.patternDrafting,
    },
    {
      title: '3D Garment Model Visualisation',
      category: 'SWANOVA 3D',
      description: 'Architectural pleating and silhouette draping evaluated under calibrated studio lighting.',
      image: SWANOVA_IMAGES.draping3d,
    },
    {
      title: 'Textile & Fabric Material Library',
      category: 'SWANOVA Fabric',
      description: 'Woven silk twill, merino herringbone, crisp poplin, and organza swatches indexed by GSM.',
      image: SWANOVA_IMAGES.fabricLibrary,
    },
    {
      title: 'AI Design & Dress Form Couture',
      category: 'SWANOVA AI',
      description: 'Original garment concept generated and proportioned under soft emerald studio illumination.',
      image: SWANOVA_IMAGES.heroMannequin,
    },
    {
      title: 'Technical Garment Illustrations',
      category: 'Technical Flat Specs',
      description: 'Production-ready front and structural line studies prepared for manufacturing tech packs.',
      image: SWANOVA_IMAGES.techIllustration,
    },
  ];

  return (
    <section id="gallery" className="py-20 bg-white border-t border-[#E5EAF0]">
      <div className="max-w-6xl mx-auto px-6 space-y-10">
        <div className="max-w-2xl space-y-2.5">
          <p className="text-xs font-semibold tracking-wider text-[#E53945] uppercase">
            Studio Gallery
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-[#20242B] text-balance">
            Inside the SWANOVA design and engineering environment
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={() => setLightboxItem(item)}
              className="group text-left rounded-xl border border-[#E2E8F0] bg-[#F5F8FA] overflow-hidden swanova-card-lift"
            >
              <div className="aspect-[4/3] bg-white overflow-hidden">
                <EditorialImage
                  src={item.image}
                  alt={item.title}
                  title={item.title}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-5 space-y-1.5">
                <div className="text-xs font-medium text-[#34789C]">{item.category}</div>
                <h3 className="text-sm font-bold text-[#20242B]">{item.title}</h3>
                <p className="text-xs text-[#5A6270] leading-relaxed">{item.description}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-[#20242B]/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title}
        >
          <div className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden border border-[#E2E8F0] shadow-2xl">
            <div className="px-6 py-4 border-b border-[#F1F5F9] flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-[#E53945]">{lightboxItem.category}</div>
                <h3 className="text-base font-bold text-[#20242B]">{lightboxItem.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                className="p-2 rounded-lg text-[#5A6270] hover:bg-[#F5F8FA]"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-[4/3] bg-[#F5F8FA]">
              <EditorialImage
                src={lightboxItem.image}
                alt={lightboxItem.title}
                title={lightboxItem.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="px-6 py-4 text-xs text-[#5A6270]">{lightboxItem.description}</div>
          </div>
        </div>
      )}
    </section>
  );
};

// ============================================================================
// Legal Policy Views (Privacy, Terms, Licensing)
// ============================================================================

export const LegalPolicyPage: React.FC<{
  type: 'privacy' | 'terms' | 'licensing-policy';
  contactEmail: string;
  onBackHome: () => void;
}> = ({ type, contactEmail, onBackHome }) => {
  const content = {
    privacy: {
      title: 'SWANOVA Privacy Policy',
      subtitle: 'Swanaya Media Enterprises Data Stewardship',
      sections: [
        {
          heading: '1. Data We Process',
          body: 'When you submit an enquiry, register an account, or activate a SWANOVA licence, Swanaya Media Enterprises collects only the contact details, organisation metadata, and device identifiers necessary to deliver software licensing and support.',
        },
        {
          heading: '2. Database Sovereignty',
          body: 'Organisations operating in Customer Hosted or Offline Desktop modes retain direct ownership of garment CAD files, patterns, and measurement libraries within their configured PostgreSQL, MySQL, MariaDB, SQL Server, MongoDB, or local SQLite storage.',
        },
        {
          heading: '3. Enquiries & Contact Rights',
          body: `Enquiry submissions are stored solely to respond to your request. To inspect or remove stored contact records, email ${contactEmail}.`,
        },
      ],
    },
    terms: {
      title: 'SWANOVA Terms of Service',
      subtitle: 'Acceptable Use & Platform Availability',
      sections: [
        {
          heading: '1. Authorised Studio Usage',
          body: 'SWANOVA software, AI drafting tools, and cloud workspaces are licensed to individuals, educational institutions, and apparel enterprises in accordance with their selected plan.',
        },
        {
          heading: '2. Intellectual Property',
          body: 'Designers and organisations retain full ownership of all original garment illustrations, pattern geometry, grading rules, textile motifs, and tech packs created inside SWANOVA.',
        },
        {
          heading: '3. Signed Releases & Updates',
          body: 'Official workstation binaries are distributed strictly via verified, cryptographically signed channels published inside the SWANOVA Download Centre.',
        },
      ],
    },
    'licensing-policy': {
      title: 'SWANOVA Licensing Policy',
      subtitle: 'Hybrid Perpetual & Subscription Governance',
      sections: [
        {
          heading: '1. Three-Device Activation Limit',
          body: 'Each standard SWANOVA licence entitles the licence holder to activate up to three simultaneous workstations (across Windows, macOS, Linux, or Web).',
        },
        {
          heading: '2. Online Activation & Signed Offline Licences',
          body: 'Connected environments validate seats automatically. Air-gapped manufacturing studios may import Ed25519-signed offline licence files generated through the Licence Administration console.',
        },
        {
          heading: '3. Verified Device Transfers',
          body: 'Existing seats can be released and re-assigned to replacement hardware with audit logging through your organisation’s administration console or Swanaya support.',
        },
      ],
    },
  }[type];

  return (
    <section className="py-20 bg-white">
      <div className="max-w-3xl mx-auto px-6 space-y-8">
        <div className="space-y-2 border-b border-[#E5EAF0] pb-6">
          <p className="text-xs font-semibold text-[#E53945] uppercase tracking-wider">
            {content.subtitle}
          </p>
          <h1 className="text-3xl font-bold text-[#20242B]">{content.title}</h1>
        </div>

        <div className="space-y-6">
          {content.sections.map((sec) => (
            <div key={sec.heading} className="space-y-2">
              <h2 className="text-base font-bold text-[#20242B]">{sec.heading}</h2>
              <p className="text-sm text-[#5A6270] leading-relaxed">{sec.body}</p>
            </div>
          ))}
        </div>

        <div className="pt-4">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#20242B] text-white hover:bg-[#323843] transition-colors"
          >
            Return to SWANOVA Home
          </button>
        </div>
      </div>
    </section>
  );
};
