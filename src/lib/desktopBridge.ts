/**
 * SWANOVA — Cross-Platform Device & Desktop Runtime Bridge
 * Swanaya Media Enterprises
 *
 * Provides device OS detection and installer dispatch between:
 * - Desktop Packages (Windows .msi/.exe/.zip, macOS .dmg/.pkg, Ubuntu/Debian .deb/.AppImage, Fedora .rpm)
 * - Mobile Companions (Android .apk, iOS/iPadOS .ipa)
 * - Web Atelier Application (Chromium, Firefox, Safari)
 */

export interface SystemSpecs {
  platform: 'windows' | 'macos' | 'linux' | 'web' | 'mobile';
  platformName: string;
  osVersion: string;
  arch: string;
  appVersion: string;
  isNativeDesktop: boolean;
  isMobileCompanion: boolean;
  hardwareFingerprint: string;
}

export interface DownloadReleaseInfo {
  platform: 'windows' | 'macos' | 'linux';
  platformTitle: string;
  version: string;
  releaseDate: string;
  fileName: string;
  fileSizeMb: number;
  sha256: string;
  downloadUrl: string;
  formats: {
    label: string;
    ext: string;
    description: string;
    downloadUrl: string;
  }[];
  systemRequirements: string[];
}

export class DesktopBridge {
  private static cachedSpecs: SystemSpecs | null = null;

  /**
   * Detects if running inside Tauri desktop container
   */
  public static isTauriNative(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean(
      (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ ||
      (window as unknown as { __TAURI__?: unknown }).__TAURI__
    );
  }

  /**
   * Detects mobile screen or user-agent
   */
  public static isMobile(): boolean {
    if (typeof window === 'undefined') return false;
    const ua = navigator.userAgent.toLowerCase();
    const isMobileUa = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(ua);
    const isSmallScreen = window.innerWidth <= 768;
    return isMobileUa || isSmallScreen;
  }

  /**
   * Detects the visitor's target SWANOVA download platform identifier
   */
  public static detectSwanovaPlatform():
    | 'windows'
    | 'macos'
    | 'ubuntu-debian'
    | 'fedora'
    | 'android'
    | 'ios'
    | 'web' {
    if (typeof navigator === 'undefined') return 'windows';
    const ua = navigator.userAgent.toLowerCase();
    if (/android/i.test(ua)) return 'android';
    if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
      return 'ios';
    }
    if (/windows|win32|win64/i.test(ua)) return 'windows';
    if (/macintosh|mac os x/i.test(ua)) return 'macos';
    if (/fedora|rhel|centos/i.test(ua)) return 'fedora';
    if (/ubuntu|debian|linux|x11/i.test(ua)) return 'ubuntu-debian';
    return 'web';
  }

  /**
   * Generates or fetches deterministic machine fingerprint for Ed25519 device registration
   */
  public static getDeviceFingerprint(): string {
    if (typeof window === 'undefined') return 'SWAN-SERVER-INSTANCE';
    let stored = localStorage.getItem('swanstichora_device_fingerprint');
    if (!stored) {
      const screenSpecs = `${window.screen.width}x${window.screen.height}x${window.screen.colorDepth}`;
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const navLangs = navigator.languages ? navigator.languages.join(',') : navigator.language;
      const seed = `${screenSpecs}-${tz}-${navLangs}-${navigator.hardwareConcurrency || 4}-${Date.now().toString(36)}`;
      
      let hash = 0;
      for (let i = 0; i < seed.length; i++) {
        hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
      }
      const hex = Math.abs(hash).toString(16).toUpperCase().padStart(8, '0');
      stored = `SWAN-HW-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
      localStorage.setItem('swanstichora_device_fingerprint', stored);
    }
    return stored;
  }

  /**
   * Inspects host environment specs
   */
  public static getSystemSpecs(): SystemSpecs {
    if (this.cachedSpecs) return this.cachedSpecs;

    const isNative = this.isTauriNative();
    const isMob = this.isMobile();
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';

    let platform: SystemSpecs['platform'] = 'web';
    let platformName = 'Web Atelier (Browser)';

    if (isNative) {
      if (/windows|win32/i.test(ua)) {
        platform = 'windows';
        platformName = 'Windows 11 / 10 (Tauri 2.0 Native)';
      } else if (/macintosh|mac os x/i.test(ua)) {
        platform = 'macos';
        platformName = 'macOS Universal (Apple Silicon / Intel)';
      } else {
        platform = 'linux';
        platformName = 'Linux x64 (Tauri Native)';
      }
    } else if (isMob) {
      platform = 'mobile';
      platformName = 'Mobile Companion (PWA / Touch)';
    } else {
      if (/windows/i.test(ua)) platform = 'windows';
      else if (/mac/i.test(ua)) platform = 'macos';
      else if (/linux/i.test(ua)) platform = 'linux';
      platformName = `${platform.toUpperCase()} (Cloud Web Studio)`;
    }

    this.cachedSpecs = {
      platform,
      platformName,
      osVersion: '2026.1-Production',
      arch: navigator.userAgent.includes('ARM') || navigator.userAgent.includes('AppleWebKit') ? 'arm64' : 'x64',
      appVersion: '2.4.0',
      isNativeDesktop: isNative,
      isMobileCompanion: isMob,
      hardwareFingerprint: this.getDeviceFingerprint(),
    };

    return this.cachedSpecs;
  }

  /**
   * Saves project data offline either to local filesystem (Tauri) or localStorage / IndexedDB (Web)
   */
  public static async saveOfflineProject(projectId: string, jsonContent: string): Promise<boolean> {
    try {
      if (this.isTauriNative()) {
        const tauri = (window as unknown as { __TAURI__?: { invoke: (cmd: string, args: unknown) => Promise<unknown> } }).__TAURI__;
        if (tauri?.invoke) {
          await tauri.invoke('write_local_offline_project', {
            projectId,
            payloadJson: jsonContent,
          });
          return true;
        }
      }
      // Web fallback
      localStorage.setItem(`swancad_offline_${projectId}`, jsonContent);
      return true;
    } catch (err) {
      console.warn('[DesktopBridge] Local save error, falling back to storage:', err);
      try {
        localStorage.setItem(`swancad_offline_${projectId}`, jsonContent);
        return true;
      } catch {
        return false;
      }
    }
  }

  /**
   * Reads project data offline
   */
  public static async readOfflineProject(projectId: string): Promise<string | null> {
    try {
      if (this.isTauriNative()) {
        const tauri = (window as unknown as { __TAURI__?: { invoke: (cmd: string, args: unknown) => Promise<string> } }).__TAURI__;
        if (tauri?.invoke) {
          return await tauri.invoke('read_local_offline_project', { projectId });
        }
      }
      return localStorage.getItem(`swancad_offline_${projectId}`);
    } catch {
      return localStorage.getItem(`swancad_offline_${projectId}`);
    }
  }

  /**
   * Trigger software download from backend download API or signed release URL
   */
  public static triggerInstallerDownload(
    platform:
      | 'windows'
      | 'macos'
      | 'linux'
      | 'ubuntu-debian'
      | 'fedora'
      | 'android'
      | 'ios',
    format: string,
    overrideUrl?: string,
  ) {
    const ext = format.toLowerCase() === 'appimage' ? 'AppImage' : format;
    const downloadUrl =
      overrideUrl && (overrideUrl.startsWith('https://') || overrideUrl.startsWith('/'))
        ? overrideUrl
        : `/api/v1/downloads/${platform}?format=${encodeURIComponent(format)}`;
    const anchor = document.createElement('a');
    anchor.href = downloadUrl;
    anchor.download = `SWANOVA-v2.4.0-${platform}.${ext}`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }
}
