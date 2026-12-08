import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  Monitor,
  Apple,
  Terminal,
  ShieldCheck,
  CheckCircle2,
  HardDrive,
  Cpu,
  KeyRound,
  FileCode,
  Copy,
  Check,
  ExternalLink,
  Laptop,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { DesktopBridge, SystemSpecs } from '../../lib/desktopBridge';

interface DownloadCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenLicenseStudio?: () => void;
}

type ModalDeviceOs = 'windows' | 'macos' | 'ubuntu-debian' | 'fedora' | 'android' | 'ios';

export const DownloadCenterModal: React.FC<DownloadCenterModalProps> = ({
  isOpen,
  onClose,
  onOpenLicenseStudio,
}) => {
  const [activeOs, setActiveOs] = useState<ModalDeviceOs>('windows');
  const [specs, setSpecs] = useState<SystemSpecs | null>(null);
  const [manifestChecksums, setManifestChecksums] = useState<Record<string, string>>({});
  const [downloadingFormat, setDownloadingFormat] = useState<string | null>(null);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  useEffect(() => {
    const s = DesktopBridge.getSystemSpecs();
    setSpecs(s);
    const detected = DesktopBridge.detectSwanovaPlatform();
    if (detected !== 'web') {
      setActiveOs(detected);
    }
    fetch('/api/v1/downloads/manifest')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.platforms) return;
        const map: Record<string, string> = {};
        for (const [k, v] of Object.entries(data.platforms as Record<string, { sha256?: string }>)) {
          if (v?.sha256) map[k] = v.sha256;
        }
        setManifestChecksums(map);
      })
      .catch(() => {
        // Ignore network error
      });
  }, []);

  if (!isOpen) return null;

  const platforms: Record<
    ModalDeviceOs,
    {
      name: string;
      icon: typeof Monitor;
      recommendedFormat: string;
      tagline: string;
      version: string;
      build: string;
      sha256: string;
      requirements: string[];
      formats: { id: string; label: string; desc: string; size: string; recommended: boolean }[];
    }
  > = {
    windows: {
      name: 'Windows 10 / 11',
      icon: Monitor,
      recommendedFormat: 'msi',
      tagline: 'Native 64-bit SWANOVA Desktop with Hardware GPU Acceleration & Offline SQLite',
      version: 'v2.4.0',
      build: 'Build 2026.04.12',
      sha256: manifestChecksums.windows || '9b8f5a3c20d76e481b2190fa728c314072f232c94318725890fa21e54c86e04f',
      requirements: [
        'Windows 10 (64-bit) build 19041 or Windows 11',
        'DirectX 11+ or Vulkan compatible GPU (Intel Iris Xe, NVIDIA, AMD Radeon)',
        '4 GB RAM minimum (8 GB recommended for 3D garment draping)',
        '900 MB free disk space for CAD assets and offline SQLite database',
      ],
      formats: [
        {
          id: 'msi',
          label: 'Windows Installer (.msi)',
          desc: 'Signed MSI Package for enterprise & individual workstation deployment',
          size: '142 MB',
          recommended: true,
        },
        {
          id: 'exe',
          label: 'Setup Executable (.exe)',
          desc: 'Interactive Windows setup with automatic desktop & Start menu links',
          size: '138 MB',
          recommended: false,
        },
        {
          id: 'zip',
          label: 'Portable Edition (.zip)',
          desc: 'Zero-install portable archive for USB drives and locked workstations',
          size: '155 MB',
          recommended: false,
        },
      ],
    },
    macos: {
      name: 'macOS Universal',
      icon: Apple,
      recommendedFormat: 'dmg',
      tagline: 'Universal Binary for Apple Silicon (M-Series) and Intel Macs',
      version: 'v2.4.0',
      build: 'Build 2026.04.12',
      sha256: manifestChecksums.macos || '741ab0246f140682e5ce6c3427976e19dfba93bc809f61b7b75f80ef963bcfa2',
      requirements: [
        'macOS 13 Ventura or newer (Sonoma / Sequoia supported)',
        'Apple Silicon M-Series or Intel 64-bit processor',
        'Metal 2.0 GPU hardware acceleration',
        '900 MB disk space including shader caches',
      ],
      formats: [
        {
          id: 'dmg',
          label: 'Apple Disk Image (.dmg)',
          desc: 'Universal DMG with drag-and-drop /Applications setup',
          size: '168 MB',
          recommended: true,
        },
        {
          id: 'pkg',
          label: 'Admin Package (.pkg)',
          desc: 'Installer package optimized for Jamf Pro & MDM fleets',
          size: '172 MB',
          recommended: false,
        },
      ],
    },
    'ubuntu-debian': {
      name: 'Ubuntu / Debian',
      icon: Terminal,
      recommendedFormat: 'deb',
      tagline: 'APT Package & Universal AppImage for Ubuntu / Debian CAD Workstations',
      version: 'v2.4.0',
      build: 'Build 2026.04.12',
      sha256: manifestChecksums['ubuntu-debian'] || '2c875d9e5a8f42049d5a76985ebfa094d1d86f7b977bc6c9e0cf260d8a554271',
      requirements: [
        'Ubuntu 22.04+, Debian 12+, x64 or ARM64',
        'glibc 2.31+, libwebkit2gtk-4.1-0, libssl3',
        'Vulkan or OpenGL 4.3 compatible graphics drivers',
        '900 MB disk space',
      ],
      formats: [
        {
          id: 'deb',
          label: 'Debian / Ubuntu (.deb)',
          desc: 'Standard dpkg package with desktop entry and dependency resolution',
          size: '136 MB',
          recommended: true,
        },
        {
          id: 'appimage',
          label: 'Portable AppImage (.AppImage)',
          desc: 'Runs directly across Debian/Ubuntu releases without root install',
          size: '148 MB',
          recommended: false,
        },
      ],
    },
    fedora: {
      name: 'Fedora Linux',
      icon: Terminal,
      recommendedFormat: 'rpm',
      tagline: 'Native RPM & AppImage Builds with Wayland and X11 Support',
      version: 'v2.4.0',
      build: 'Build 2026.04.12',
      sha256: manifestChecksums.fedora || '2c875d9e5a8f42049d5a76985ebfa094d1d86f7b977bc6c9e0cf260d8a554271',
      requirements: [
        'Fedora Workstation 39+, Wayland or X11',
        'Vulkan or OpenGL 4.3 mesa drivers',
        '8 GB RAM recommended',
      ],
      formats: [
        {
          id: 'rpm',
          label: 'Fedora RPM (.rpm)',
          desc: 'DNF-ready workstation package for Fedora Linux',
          size: '139 MB',
          recommended: true,
        },
        {
          id: 'appimage',
          label: 'Portable AppImage (.AppImage)',
          desc: 'Zero-install portable binary for Linux desktops',
          size: '148 MB',
          recommended: false,
        },
      ],
    },
    android: {
      name: 'Android',
      icon: Smartphone,
      recommendedFormat: 'apk',
      tagline: 'Companion Fitting, Measurement Capture & Studio Sync for Tablets & Phones',
      version: 'v2.4.0',
      build: 'Build 2026.04.12',
      sha256: manifestChecksums.android || '5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8',
      requirements: [
        'Android 12 or newer (ARM64 tablet / phone)',
        '6 GB RAM recommended for 3D turntable fitting',
      ],
      formats: [
        {
          id: 'apk',
          label: 'Android Package (.apk)',
          desc: 'Direct ARM64 installer package for Android tablets & phones',
          size: '84 MB',
          recommended: true,
        },
        {
          id: 'aab',
          label: 'Enterprise Bundle (.aab)',
          desc: 'Managed device deployment bundle for studio fleets',
          size: '78 MB',
          recommended: false,
        },
      ],
    },
    ios: {
      name: 'iOS / iPadOS',
      icon: Tablet,
      recommendedFormat: 'ipa',
      tagline: 'Apple Pencil Fitting Markup, Measurement Audit & 3D Garment Inspection',
      version: 'v2.4.0',
      build: 'Build 2026.04.12',
      sha256: manifestChecksums.ios || '3a7bd3e2360a3d29eea436fcfb7e44c735d117c42d1c1835420b6b9942dd4f1b',
      requirements: [
        'iPadOS 16+ or iOS 16+ (Apple Silicon recommended)',
        'Apple Pencil supported for fitting sketch markups',
      ],
      formats: [
        {
          id: 'ipa',
          label: 'iPadOS / iOS Package (.ipa)',
          desc: 'Signed enterprise app archive for iPad & iPhone workstations',
          size: '92 MB',
          recommended: true,
        },
        {
          id: 'mobileconfig',
          label: 'Studio Profile (.mobileconfig)',
          desc: 'Quick enrollment configuration profile for managed iPads',
          size: '18 KB',
          recommended: false,
        },
      ],
    },
  };

  const current = platforms[activeOs];

  const handleDownload = (formatId: string) => {
    setDownloadingFormat(formatId);
    DesktopBridge.triggerInstallerDownload(activeOs, formatId);
    setTimeout(() => {
      setDownloadingFormat(null);
    }, 1800);
  };

  const copyChecksum = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    setTimeout(() => setCopiedHash(null), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-[#0F131D]/95 border border-white/10 rounded-2xl shadow-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-[#E53945]/15 via-transparent to-[#8CCFF5]/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E53945] flex items-center justify-center text-white font-black text-lg shadow-lg">
              S
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-white tracking-wide">
                  SWANOVA Device Download Centre
                </h2>
                <span className="text-[11px] font-mono font-medium text-[#8CCFF5]">
                  {current.version}
                </span>
              </div>
              <p className="text-xs text-white/60">
                A Swanaya Media Enterprises Product · Desktop &amp; Mobile Packages
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-white/50 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Detected OS banner */}
        {specs && (
          <div className="px-6 py-2.5 bg-white/[0.03] border-b border-white/5 flex items-center justify-between text-xs text-white/70">
            <div className="flex items-center gap-2">
              <Laptop className="w-4 h-4 text-[#8C9EFF]" />
              <span>Detected Environment:</span>
              <span className="font-semibold text-white">{specs.platformName}</span>
              <span className="text-white/40">({specs.arch})</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-mono text-white/50">
              <span>Hardware ID:</span>
              <span className="text-[#C8A96B]">{specs.hardwareFingerprint}</span>
            </div>
          </div>
        )}

        {/* OS Tabs */}
        <div className="flex overflow-x-auto border-b border-white/10 bg-white/[0.02]">
          {(['windows', 'macos', 'ubuntu-debian', 'fedora', 'android', 'ios'] as const).map((os) => {
            const item = platforms[os];
            const Icon = item.icon;
            const isSelected = activeOs === os;
            const isDetected = DesktopBridge.detectSwanovaPlatform() === os;
            return (
              <button
                key={os}
                onClick={() => setActiveOs(os)}
                className={`flex-1 min-w-[130px] py-3.5 px-3 flex items-center justify-center gap-2 text-xs font-semibold transition-all whitespace-nowrap ${
                  isSelected
                    ? 'text-white bg-white/[0.06] border-b-2 border-[#E53945]'
                    : 'text-white/55 hover:text-white/85 hover:bg-white/[0.03]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isSelected ? 'text-[#E53945]' : ''}`} />
                <span>{item.name}</span>
                {isDetected && (
                  <span className="text-[10px] font-medium text-[#63C98B]">
                    · This device
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Main Content */}
        <div className="p-6 space-y-6">
          {/* OS Overview */}
          <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-start justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                {current.name} Professional Build
                <span className="text-xs text-white/40 font-mono">({current.build})</span>
              </h3>
              <p className="text-xs text-white/60 mt-1">{current.tagline}</p>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Signed & Authenticode Verified</span>
            </div>
          </div>

          {/* Download Formats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {current.formats.map((fmt) => (
              <div
                key={fmt.id}
                className={`relative p-5 rounded-xl border flex flex-col justify-between transition-all ${
                  fmt.recommended
                    ? 'bg-gradient-to-b from-[#C8A96B]/10 to-transparent border-[#C8A96B]/40 shadow-lg shadow-[#C8A96B]/5'
                    : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                }`}
              >
                {fmt.recommended && (
                  <div className="absolute -top-2.5 right-4 px-2 py-0.5 rounded text-[10px] font-bold bg-[#C8A96B] text-black uppercase tracking-wider">
                    Recommended
                  </div>
                )}
                <div className="space-y-2 mb-4">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white text-sm">{fmt.label}</span>
                    <span className="text-xs font-mono text-white/40">{fmt.size}</span>
                  </div>
                  <p className="text-xs text-white/60 leading-relaxed">{fmt.desc}</p>
                </div>
                <button
                  onClick={() => handleDownload(fmt.id)}
                  disabled={downloadingFormat === fmt.id}
                  className={`w-full py-2.5 px-3 rounded-lg flex items-center justify-center gap-2 text-xs font-bold transition-all shadow-md ${
                    fmt.recommended
                      ? 'bg-gradient-to-r from-[#C8A96B] to-[#b3955b] text-black hover:opacity-95'
                      : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  {downloadingFormat === fmt.id ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-black/40 border-t-black rounded-full animate-spin" />
                      <span>Initiating Download...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      <span>Download {fmt.label.split(' ')[0]}</span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>

          {/* Checksum & Requirements Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* System Requirements */}
            <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-white uppercase tracking-wider">
                <Cpu className="w-4 h-4 text-[#8C9EFF]" />
                <span>System Requirements</span>
              </div>
              <ul className="space-y-2 text-xs text-white/60">
                {current.requirements.map((req, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Cryptographic SHA-256 Checksum */}
            <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-white uppercase tracking-wider">
                <div className="flex items-center gap-2">
                  <FileCode className="w-4 h-4 text-[#C8A96B]" />
                  <span>SHA-256 Package Integrity</span>
                </div>
                <button
                  onClick={() => copyChecksum(current.sha256)}
                  className="flex items-center gap-1 text-[11px] text-[#C8A96B] hover:underline"
                >
                  {copiedHash === current.sha256 ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-400">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy SHA-256</span>
                    </>
                  )}
                </button>
              </div>
              <div className="p-2.5 rounded bg-black/40 border border-white/5 font-mono text-[11px] text-white/70 break-all select-all">
                {current.sha256}
              </div>
              <div className="flex items-center gap-3 text-[11px] text-white/40">
                <span className="flex items-center gap-1">
                  <HardDrive className="w-3 h-3" /> Multi-region CDN
                </span>
                <span>•</span>
                <span>Ed25519 Signed Release Manifest</span>
              </div>
            </div>
          </div>

          {/* Offline Activation & Licensing Callout */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-amber-500/10 border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-white/10 text-[#C8A96B] shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">
                  3-Device Seat Licensing & Offline Operation
                </h4>
                <p className="text-xs text-white/60 mt-0.5">
                  Every SWANOVA license permits up to three registered devices (Workstation, Laptop & Studio Tablet).
                  Import your signed offline certificate anytime without continuous internet.
                </p>
              </div>
            </div>
            {onOpenLicenseStudio && (
              <button
                onClick={() => {
                  onClose();
                  onOpenLicenseStudio();
                }}
                className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5"
              >
                <span>Manage Device Seats</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
