import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FilePlus2,
  FolderOpen,
  Laptop,
  Lock,
  Moon,
  Plus,
  Redo2,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Undo2,
  WifiOff,
  X,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { ReachCadProject, StudioId } from './types/cad';
import {
  AuthFetchFn,
  AuthUserProfile,
  DesktopOfflineBundle,
  LicenseSummary,
  ReachModaRole,
  getDefaultDashboardLabel,
} from './types/auth';
import { auth } from './lib/firebase';
import {
  BODY_MEASUREMENT_PROFILES,
  createBlankProject,
  createInitialProject,
} from './engine/initialProject';
import {
  exportNativeProjectFile,
  validateImportedProject,
} from './engine/exporters';
import { GarmentStudio } from './components/studios/GarmentStudio';
import { PatternStudio } from './components/studios/PatternStudio';
import { TextileStudio } from './components/studios/TextileStudio';
import { Fashion3DStudio } from './components/studios/Fashion3DStudio';
import { TechPackStudio } from './components/studios/TechPackStudio';
import { CollectionStudio } from './components/studios/CollectionStudio';
import { AdminLicensingStudio } from './components/studios/AdminLicensingStudio';
import { AiAssistantDrawer } from './components/studios/AiAssistantDrawer';
import { AuthPortal } from './components/auth/AuthPortal';
import { AccountSecurityModal } from './components/auth/AccountSecurityModal';
import { RoleDashboards } from './components/dashboards/RoleDashboards';
import { SwanovaWebsite } from './components/website/SwanovaWebsite';
import { DownloadCenterModal } from './components/download/DownloadCenterModal';
import { MobileCompanionView } from './components/mobile/MobileCompanionView';
import { SandboxBranch, SandboxMergeSelection } from './types/sandbox';
import {
  applySelectiveMerge,
  computeSandboxDiff,
  createSandboxBranch,
  loadSandboxBranches,
  saveSandboxBranches,
} from './engine/sandboxEngine';
import { SandboxToolbar } from './components/studios/SandboxToolbar';
import { SandboxMergeModal } from './components/studios/SandboxMergeModal';

const AUTOSAVE_KEY = 'reach_cad_autosave_v1';
const OFFLINE_BUNDLE_CACHE_KEY = 'reach_moda_offline_session_v1';

const STUDIO_NAV: { id: StudioId; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'garment', label: 'Garment' },
  { id: 'pattern', label: 'Pattern' },
  { id: 'textile', label: 'Textile' },
  { id: '3d', label: '3D Studio' },
  { id: 'techpack', label: 'Tech Pack' },
  { id: 'collection', label: 'Collection' },
  { id: 'admin', label: 'Licensing' },
];

function getLandingStudioForRole(role: ReachModaRole): StudioId {
  if (role === 'Fashion Professional') return 'pattern';
  return 'dashboard';
}

export default function App() {
  // Authentication & Tokens strictly held in React memory (never localStorage)
  const [currentUser, setCurrentUser] = useState<AuthUserProfile | null>(null);
  const [licenseSummary, setLicenseSummary] = useState<LicenseSummary | null>(null);
  const [offlineMode, setOfflineMode] = useState(false);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const accessTokenRef = useRef<string | null>(null);
  const refreshTokenRef = useRef<string | null>(null);

  const [activeStudio, setActiveStudio] = useState<StudioId>('pattern');
  const [history, setHistory] = useState<{
    past: ReachCadProject[];
    present: ReachCadProject;
    future: ReachCadProject[];
  }>(() => {
    let initial: ReachCadProject | null = null;
    try {
      const saved = localStorage.getItem(AUTOSAVE_KEY);
      if (saved) {
        const parsed = validateImportedProject(JSON.parse(saved));
        if (parsed) initial = parsed;
      }
    } catch {
      // Fall back safely to initial project
    }
    return {
      past: [],
      present: initial ?? createInitialProject(),
      future: [],
    };
  });
  const project = history.present;
  const past = history.past;
  const future = history.future;
  const [unauthView, setUnauthView] = useState<'landing' | 'auth'>('landing');
  const [authInitialTab, setAuthInitialTab] = useState<'signin' | 'register'>('signin');
  const [showPublicOverview, setShowPublicOverview] = useState(false);
  const [licenseLoading, setLicenseLoading] = useState(false);
  const [pendingAiPrompt, setPendingAiPrompt] = useState<string | undefined>(undefined);
  const [pendingProfileKey, setPendingProfileKey] = useState<string | undefined>(undefined);

  const [aiOpen, setAiOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(true);
  const [fileError, setFileError] = useState<string | null>(null);
  const [lastSavedTime, setLastSavedTime] = useState<string>('Ready');
  const [newProjectModalOpen, setNewProjectModalOpen] = useState(false);
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [newProfileKey, setNewProfileKey] = useState(BODY_MEASUREMENT_PROFILES[0].key);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sandbox Mode isolated branches & selective merge state
  const [sandboxBranches, setSandboxBranches] = useState<SandboxBranch[]>(() =>
    loadSandboxBranches(project.id),
  );
  const [activeSandboxId, setActiveSandboxId] = useState<string | null>(null);
  const [sandboxMergeModalOpen, setSandboxMergeModalOpen] = useState(false);
  const [sandboxNotice, setSandboxNotice] = useState<string | null>(null);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [mobileCompanionOpen, setMobileCompanionOpen] = useState(false);
  const prevProjectIdRef = useRef(project.id);

  useEffect(() => {
    if (prevProjectIdRef.current !== project.id) {
      prevProjectIdRef.current = project.id;
      setSandboxBranches(loadSandboxBranches(project.id));
      setActiveSandboxId(null);
      setSandboxMergeModalOpen(false);
    }
  }, [project.id]);

  useEffect(() => {
    saveSandboxBranches(project.id, sandboxBranches);
  }, [project.id, sandboxBranches]);

  const activeSandbox = useMemo(
    () => sandboxBranches.find((b) => b.id === activeSandboxId) ?? null,
    [sandboxBranches, activeSandboxId],
  );

  const activeSandboxDiff = useMemo(
    () => (activeSandbox ? computeSandboxDiff(project, activeSandbox) : null),
    [project, activeSandbox],
  );

  const isSandboxStudio =
    activeStudio === 'garment' || activeStudio === 'pattern' || activeStudio === '3d';
  const isEditingSandbox = Boolean(activeSandbox && isSandboxStudio);
  const effectiveProject = isEditingSandbox && activeSandbox ? activeSandbox.workingProject : project;

  useEffect(() => {
    const useDark = Boolean(currentUser) && !showPublicOverview && !mobileCompanionOpen && darkMode;
    document.documentElement.classList.toggle('dark', useDark);
  }, [darkMode, currentUser, showPublicOverview, mobileCompanionOpen]);

  // Offline-first local autosave & crash recovery
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(project));
        setLastSavedTime(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        );
      } catch {
        // Ignore storage quota errors
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [project]);

  const handleSignOut = useCallback(async () => {
    const rt = refreshTokenRef.current;
    const at = accessTokenRef.current;
    accessTokenRef.current = null;
    refreshTokenRef.current = null;
    setCurrentUser(null);
    setLicenseSummary(null);
    setOfflineMode(false);
    setSecurityModalOpen(false);
    try {
      if (rt || at) {
        await fetch('/api/v1/auth/logout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(at ? { Authorization: `Bearer ${at}` } : {}),
          },
          body: JSON.stringify({ refreshToken: rt }),
        });
      }
      await signOut(auth);
    } catch {
      // Ignore network errors on sign-out
    }
  }, []);

  const rotateRefreshToken = useCallback(async (): Promise<boolean> => {
    const rt = refreshTokenRef.current;
    if (!rt) return false;
    try {
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: rt }),
      });
      if (!res.ok) {
        return false;
      }
      const data = await res.json();
      accessTokenRef.current = data.accessToken;
      refreshTokenRef.current = data.refreshToken;
      if (data.user) {
        setCurrentUser(data.user);
      }
      return true;
    } catch {
      return false;
    }
  }, []);

  const authFetch: AuthFetchFn = useCallback(
    async (input, init = {}) => {
      const makeHeaders = (token: string | null) => {
        const headers = new Headers(init.headers);
        if (token) {
          headers.set('Authorization', `Bearer ${token}`);
        }
        return headers;
      };

      let response = await fetch(input, {
        ...init,
        headers: makeHeaders(accessTokenRef.current),
      });

      if (response.status === 401 && refreshTokenRef.current) {
        const rotated = await rotateRefreshToken();
        if (rotated) {
          response = await fetch(input, {
            ...init,
            headers: makeHeaders(accessTokenRef.current),
          });
        } else {
          await handleSignOut();
        }
      }
      return response;
    },
    [rotateRefreshToken, handleSignOut],
  );

  const loadAccountContext = useCallback(async () => {
    setLicenseLoading(true);
    try {
      const res = await authFetch('/api/v1/auth/me');
      if (res.ok) {
        const data = await res.json();
        if (data.user) setCurrentUser(data.user);
        setLicenseSummary(data.license ?? null);
      }
    } catch {
      // Ignore offline
    } finally {
      setLicenseLoading(false);
    }
  }, [authFetch]);

  function handleAuthenticated(payload: {
    user: AuthUserProfile;
    accessToken: string;
    refreshToken: string;
  }) {
    accessTokenRef.current = payload.accessToken;
    refreshTokenRef.current = payload.refreshToken;
    setCurrentUser(payload.user);
    setOfflineMode(false);
    setShowPublicOverview(false);

    if (pendingProfileKey) {
      const fresh = createBlankProject({ profileKey: pendingProfileKey });
      setHistory((curr) => ({
        past: [...curr.past.slice(-29), curr.present],
        present: fresh,
        future: [],
      }));
      setActiveSandboxId(null);
      setActiveStudio('garment');
      setPendingProfileKey(undefined);
    } else if (pendingAiPrompt) {
      setActiveStudio('garment');
      setAiOpen(true);
    } else {
      setActiveStudio(getLandingStudioForRole(payload.user.role));
    }

    void loadAccountContext();
  }

  function handleEnterOfflineSession(bundle: DesktopOfflineBundle) {
    accessTokenRef.current = null;
    refreshTokenRef.current = null;
    setOfflineMode(true);
    setCurrentUser({
      id: bundle.payload.userId,
      fullName: bundle.payload.fullName,
      email: bundle.payload.email,
      role: bundle.payload.role,
      organizationId: bundle.payload.organizationId,
      organizationName: bundle.payload.organizationName,
      status: 'active',
      emailVerified: true,
      twoFactorEnabled: false,
      googleLinked: false,
      createdAt: bundle.payload.issuedAt,
      lastLoginAt: bundle.payload.issuedAt,
    });
    setLicenseSummary({
      id: bundle.payload.licenseId,
      organizationId: bundle.payload.organizationId,
      customerName: bundle.payload.fullName,
      customerEmail: bundle.payload.email,
      organizationName: bundle.payload.organizationName,
      segment: 'Professional',
      licenseType: bundle.payload.licenseType,
      status: 'active',
      deviceLimit: 3,
      issuedAt: bundle.payload.issuedAt,
      expiresAt: bundle.payload.licenseExpiresAt,
      activeDeviceCount: 1,
    });
    setActiveStudio('pattern');
  }

  function handleSaveOfflineBundle(bundle: DesktopOfflineBundle) {
    try {
      localStorage.setItem(OFFLINE_BUNDLE_CACHE_KEY, JSON.stringify(bundle));
    } catch {
      // Ignore storage quota
    }
  }

  const updateProject = useCallback(
    (updater: (prev: ReachCadProject) => ReachCadProject) => {
      setHistory((curr) => {
        const nextPresent = {
          ...updater(curr.present),
          updatedAt: new Date().toISOString(),
        };
        return {
          past: [...curr.past.slice(-29), curr.present],
          present: nextPresent,
          future: [],
        };
      });
    },
    [],
  );

  const effectiveUpdateProject = useCallback(
    (updater: (prev: ReachCadProject) => ReachCadProject) => {
      if (activeSandboxId && isSandboxStudio) {
        const now = new Date().toISOString();
        setSandboxBranches((prev) =>
          prev.map((branch) => {
            if (branch.id !== activeSandboxId) return branch;
            const nextWorking = {
              ...updater(branch.workingProject),
              updatedAt: now,
            };
            return {
              ...branch,
              updatedAt: now,
              past: [...branch.past.slice(-29), branch.workingProject],
              workingProject: nextWorking,
              future: [],
            };
          }),
        );
        return;
      }
      updateProject(updater);
    },
    [activeSandboxId, isSandboxStudio, updateProject],
  );

  function handleUndo() {
    if (activeSandboxId && isSandboxStudio) {
      setSandboxBranches((prev) =>
        prev.map((branch) => {
          if (branch.id !== activeSandboxId || branch.past.length === 0) return branch;
          const previous = branch.past[branch.past.length - 1];
          return {
            ...branch,
            updatedAt: new Date().toISOString(),
            past: branch.past.slice(0, -1),
            workingProject: previous,
            future: [branch.workingProject, ...branch.future],
          };
        }),
      );
      return;
    }
    setHistory((curr) => {
      if (curr.past.length === 0) return curr;
      const previous = curr.past[curr.past.length - 1];
      return {
        past: curr.past.slice(0, -1),
        present: previous,
        future: [curr.present, ...curr.future],
      };
    });
  }

  function handleRedo() {
    if (activeSandboxId && isSandboxStudio) {
      setSandboxBranches((prev) =>
        prev.map((branch) => {
          if (branch.id !== activeSandboxId || branch.future.length === 0) return branch;
          const next = branch.future[0];
          return {
            ...branch,
            updatedAt: new Date().toISOString(),
            past: [...branch.past, branch.workingProject],
            workingProject: next,
            future: branch.future.slice(1),
          };
        }),
      );
      return;
    }
    setHistory((curr) => {
      if (curr.future.length === 0) return curr;
      const next = curr.future[0];
      return {
        past: [...curr.past, curr.present],
        present: next,
        future: curr.future.slice(1),
      };
    });
  }

  function handleCreateSandboxBranch(name: string, notes: string) {
    const originStudio = activeStudio === 'pattern' ? 'pattern' : 'garment';
    const branch = createSandboxBranch(project, {
      name,
      originStudio,
      notes,
    });
    setSandboxBranches((prev) => [branch, ...prev]);
    setActiveSandboxId(branch.id);
    setSandboxNotice(null);
  }

  function handleDiscardSandboxBranch(branchId: string) {
    setSandboxBranches((prev) => prev.filter((b) => b.id !== branchId));
    if (activeSandboxId === branchId) {
      setActiveSandboxId(null);
    }
    setSandboxMergeModalOpen(false);
  }

  function handleConfirmSandboxMerge(
    selection: SandboxMergeSelection,
    archiveAfterMerge: boolean,
  ) {
    if (!activeSandbox) return;
    const { mergedProject, mergedCount, summaryText } = applySelectiveMerge(
      project,
      activeSandbox,
      selection,
    );
    if (mergedCount > 0) {
      updateProject(() => mergedProject);
    }
    if (archiveAfterMerge) {
      setSandboxBranches((prev) => prev.filter((b) => b.id !== activeSandbox.id));
      setActiveSandboxId(null);
    }
    setSandboxMergeModalOpen(false);
    setSandboxNotice(summaryText);
  }

  function handleNewProject() {
    setNewProjectTitle('');
    setNewProjectModalOpen(true);
  }

  function handleCreateBlankWorkspace(openAiAfter = false) {
    const fresh = createBlankProject({
      projectName: newProjectTitle.trim() || undefined,
      profileKey: newProfileKey,
    });
    setHistory((curr) => ({
      past: [...curr.past.slice(-29), curr.present],
      present: fresh,
      future: [],
    }));
    setActiveSandboxId(null);
    setFileError(null);
    setActiveStudio('garment');
    setNewProjectModalOpen(false);
    if (openAiAfter) {
      setAiOpen(true);
    }
  }

  function handleLoadSampleProject() {
    const sample = createInitialProject();
    setHistory((curr) => ({
      past: [...curr.past.slice(-29), curr.present],
      present: sample,
      future: [],
    }));
    setActiveSandboxId(null);
    setFileError(null);
    setActiveStudio('pattern');
    setNewProjectModalOpen(false);
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const validated = validateImportedProject(parsed);
        if (!validated) {
          setFileError(
            `Invalid project file "${file.name}". Expected REACH_CAD_PROJECT_V1 (.rcf) schema.`,
          );
          return;
        }
        setHistory((curr) => ({
          past: [...curr.past.slice(-29), curr.present],
          present: validated,
          future: [],
        }));
        setActiveSandboxId(null);
        setFileError(null);
      } catch {
        setFileError(`Unable to parse "${file.name}" as a valid .rcf project.`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  if (mobileCompanionOpen) {
    return (
      <MobileCompanionView
        project={effectiveProject}
        onUpdateProject={effectiveUpdateProject}
        onExitCompanion={() => setMobileCompanionOpen(false)}
      />
    );
  }

  // Public Homepage (/) remains accessible without login; studio sign-in opens AuthPortal
  if (!currentUser) {
    if (unauthView === 'landing') {
      return (
        <SwanovaWebsite
          currentUser={null}
          licenseSummary={null}
          onEnterAuth={(opts) => {
            setAuthInitialTab(opts?.initialTab ?? 'signin');
            if (opts?.pendingAiPrompt) setPendingAiPrompt(opts.pendingAiPrompt);
            if (opts?.preferredProfileKey) setPendingProfileKey(opts.preferredProfileKey);
            setUnauthView('auth');
          }}
          onReturnToStudio={() => setUnauthView('auth')}
        />
      );
    }
    return (
      <AuthPortal
        offlineCacheKey={OFFLINE_BUNDLE_CACHE_KEY}
        initialTab={authInitialTab}
        onBackToHome={() => setUnauthView('landing')}
        onAuthenticated={handleAuthenticated}
        onEnterOfflineSession={handleEnterOfflineSession}
      />
    );
  }

  if (showPublicOverview) {
    return (
      <SwanovaWebsite
        currentUser={currentUser}
        licenseSummary={licenseSummary}
        onEnterAuth={() => setShowPublicOverview(false)}
        onReturnToStudio={() => setShowPublicOverview(false)}
      />
    );
  }

  const canUndo = isEditingSandbox && activeSandbox ? activeSandbox.past.length > 0 : past.length > 0;
  const canRedo = isEditingSandbox && activeSandbox ? activeSandbox.future.length > 0 : future.length > 0;

  const hasValidLicense = Boolean(
    licenseSummary && licenseSummary.status === 'active' && !licenseSummary.expired,
  );
  const requiresLicensedStudio =
    activeStudio !== 'dashboard' && activeStudio !== 'admin';

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#F4F5F7] dark:bg-[#080A10] text-[#111827] dark:text-[#F5F5F7]">
      {/* Zone 1 / 2 / 3 Top Bar Contract */}
      <header className="no-print h-13 shrink-0 px-5 border-b border-slate-200 dark:border-white/12 bg-white dark:bg-[#0d111a]/90 dark:backdrop-blur-xl flex items-center justify-between gap-6">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => setShowPublicOverview(true)}
          title="View SWANOVA Website"
          className="text-base font-bold tracking-tight text-slate-900 dark:text-[#F5F5F7] hover:text-[#E53945] hover:dark:text-[#C8A96B] transition-colors whitespace-nowrap shrink-0 font-display"
        >
          SWANOVA
        </button>

        {/* Zone 2: Studio & Role Dashboard navigation links */}
        <nav className="flex items-center gap-4 overflow-x-auto text-sm font-medium">
          {STUDIO_NAV.map((item) => {
            const active = activeStudio === item.id;
            const label =
              item.id === 'dashboard'
                ? currentUser.role === 'Fashion Professional'
                  ? 'Workspace'
                  : 'Dashboard'
                : item.label;
            return (
              <button
                key={item.id}
                onClick={() => setActiveStudio(item.id)}
                className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-blue-600 dark:border-[#C8A96B] text-slate-900 dark:text-[#F5F5F7] font-semibold'
                    : 'border-transparent text-slate-500 dark:text-[#A5A9B5] hover:text-slate-900 dark:hover:text-[#F5F5F7]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Desktop, Mobile, Security & AI Assistant actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setDownloadModalOpen(true)}
            title="Desktop Apps (Windows / macOS / Linux)"
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-slate-200 dark:border-white/15 dark:bg-[#171C28]/70 rounded-md hover:bg-slate-50 dark:hover:border-[#8C9EFF]/60 whitespace-nowrap shrink-0 transition-colors"
          >
            <Laptop className="w-3.5 h-3.5 text-slate-600 dark:text-[#A5A9B5]" />
            <span>Desktop App</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileCompanionOpen(true)}
            title="Mobile Fitting Companion"
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-slate-200 dark:border-white/15 dark:bg-[#171C28]/70 rounded-md hover:bg-slate-50 dark:hover:border-[#8C9EFF]/60 whitespace-nowrap shrink-0 transition-colors"
          >
            <Smartphone className="w-3.5 h-3.5 text-slate-600 dark:text-[#A5A9B5]" />
            <span>Mobile</span>
          </button>
          <button
            onClick={() => setSecurityModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-white/15 dark:bg-[#171C28]/70 rounded-md hover:bg-slate-50 dark:hover:border-[#8C9EFF]/60 whitespace-nowrap shrink-0 transition-colors"
            title={getDefaultDashboardLabel(currentUser.role)}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-[#C8A96B]" />
            <span>{currentUser.role}</span>
          </button>
          <button
            onClick={() => setAiOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-slate-900 dark:bg-[#C8A96B] text-white dark:text-[#080A10] rounded-md hover:bg-slate-800 dark:hover:bg-[#d6ba82] transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Assistant
          </button>
        </div>
      </header>

      {/* Secondary Document, License & Desktop Offline Status Toolbar */}
      <div className="no-print h-11 shrink-0 px-5 border-b border-slate-200 dark:border-white/10 bg-[#FAFBFD] dark:bg-[#171C28]/75 dark:backdrop-blur-md flex items-center justify-between gap-4 overflow-x-auto">
        <div className="flex items-center gap-3 min-w-0">
          <input
            type="text"
            value={effectiveProject.projectName}
            onChange={(e) =>
              effectiveUpdateProject((prev) => ({ ...prev, projectName: e.target.value }))
            }
            aria-label="Project Name"
            className="text-xs font-semibold text-slate-900 dark:text-[#F5F5F7] bg-transparent border border-transparent hover:border-slate-300 dark:hover:border-white/20 focus:border-blue-500 dark:focus:border-[#8C9EFF] rounded px-2 py-1 min-w-[170px]"
          />
          <span className="text-xs text-slate-400 dark:text-[#A5A9B5] hidden md:inline whitespace-nowrap tabular-nums">
            {currentUser.organizationName} ·{' '}
            {licenseSummary
              ? `${licenseSummary.id} (${licenseSummary.activeDeviceCount ?? 0}/${licenseSummary.deviceLimit} devices)`
              : effectiveProject.segment}{' '}
            · {isEditingSandbox ? 'Sandbox Isolated' : `Autosaved ${lastSavedTime}`}
          </span>
          {offlineMode && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200 rounded whitespace-nowrap">
              <WifiOff className="w-3 h-3" />
              Offline Desktop Session
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleUndo}
            disabled={!canUndo}
            title={isEditingSandbox ? 'Undo in Sandbox' : 'Undo'}
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleRedo}
            disabled={!canRedo}
            title={isEditingSandbox ? 'Redo in Sandbox' : 'Redo'}
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" />

          <button
            onClick={handleNewProject}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Open .rcf
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".rcf,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            onClick={() => exportNativeProjectFile(effectiveProject, 'rcf')}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Save .rcf
          </button>
          <button
            onClick={() => {
              localStorage.removeItem(AUTOSAVE_KEY);
              handleNewProject();
            }}
            title="Clear autosave and choose Blank Canvas or Sample"
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setDarkMode((d) => !d)}
            title="Toggle studio light/dark theme"
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Contextual Sandbox Mode Bar for Garment, Pattern & 3D Preview Studios */}
      {(!requiresLicensedStudio || hasValidLicense) &&
        (activeStudio === 'garment' || activeStudio === 'pattern' || activeSandbox !== null) && (
          <SandboxToolbar
            mainProject={project}
            branches={sandboxBranches}
            activeBranch={activeSandbox}
            activeDiff={activeSandboxDiff}
            currentStudio={
              activeStudio === 'garment' || activeStudio === 'pattern' ? activeStudio : 'other'
            }
            onSelectBranch={(id) => setActiveSandboxId(id)}
            onCreateBranch={handleCreateSandboxBranch}
            onOpenMergeModal={() => setSandboxMergeModalOpen(true)}
            onDiscardBranch={handleDiscardSandboxBranch}
          />
        )}

      {sandboxNotice && (
        <div className="no-print px-5 py-2 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
          <span>{sandboxNotice}</span>
          <button
            type="button"
            onClick={() => setSandboxNotice(null)}
            className="font-semibold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {fileError && (
        <div className="no-print px-5 py-2 bg-rose-50 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <span>{fileError}</span>
          <button
            onClick={() => setFileError(null)}
            className="font-semibold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Active Role Dashboard or Licensed CAD Studio Viewport */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {requiresLicensedStudio && !licenseLoading && !hasValidLicense ? (
          <div className="h-full flex items-center justify-center p-6 bg-[#080A10]">
            <div className="max-w-md w-full glass-surface-elevated rounded-xl p-7 text-center space-y-4">
              <div className="w-11 h-11 mx-auto rounded-lg border border-[#C8A96B]/40 bg-[#C8A96B]/10 flex items-center justify-center">
                <Lock className="w-5 h-5 text-[#C8A96B]" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#F5F5F7]">
                  Active License Required for CAD Studios
                </h2>
                <p className="mt-1.5 text-xs text-[#A5A9B5] leading-relaxed">
                  {licenseSummary
                    ? `License ${licenseSummary.id} is currently ${licenseSummary.expired ? 'expired' : licenseSummary.status}.`
                    : 'No active organization license is currently attached to this account.'}{' '}
                  Activate or import a valid Ed25519 license to launch Garment, Pattern, Textile, and 3D studios.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveStudio('admin')}
                  className="px-4 py-2 text-xs font-semibold rounded-md bg-[#C8A96B] text-[#080A10] hover:bg-[#d6ba82] transition-colors"
                >
                  Open Licensing Console
                </button>
                <button
                  type="button"
                  onClick={() => setSecurityModalOpen(true)}
                  className="px-4 py-2 text-xs font-medium rounded-md border border-white/15 bg-[#080A10]/60 text-[#F5F5F7] hover:border-[#8C9EFF] transition-colors"
                >
                  Security &amp; Offline Session
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {activeStudio === 'dashboard' && (
              <RoleDashboards
                user={currentUser}
                license={licenseSummary}
                offlineMode={offlineMode}
                authFetch={authFetch}
                project={project}
                onUpdateProject={updateProject}
                onOpenStudio={(st) => setActiveStudio(st)}
              />
            )}
            {activeStudio === 'garment' && (
              <GarmentStudio project={effectiveProject} onUpdate={effectiveUpdateProject} />
            )}
            {activeStudio === 'pattern' && (
              <PatternStudio project={effectiveProject} onUpdate={effectiveUpdateProject} />
            )}
            {activeStudio === 'textile' && (
              <TextileStudio
                project={project}
                onUpdate={updateProject}
                onJumpTo3D={() => setActiveStudio('3d')}
              />
            )}
            {activeStudio === '3d' && (
              <Fashion3DStudio project={effectiveProject} onUpdate={effectiveUpdateProject} />
            )}
            {activeStudio === 'techpack' && (
              <TechPackStudio project={project} onUpdate={updateProject} />
            )}
            {activeStudio === 'collection' && (
              <CollectionStudio project={project} onUpdate={updateProject} />
            )}
            {activeStudio === 'admin' && (
              <AdminLicensingStudio
                project={project}
                onUpdate={updateProject}
                authFetch={authFetch}
                userRole={currentUser.role}
                offlineMode={offlineMode}
              />
            )}
          </>
        )}
      </div>

      <AiAssistantDrawer
        open={aiOpen}
        onClose={() => {
          setAiOpen(false);
          setPendingAiPrompt(undefined);
        }}
        project={isSandboxStudio ? effectiveProject : project}
        onUpdate={isSandboxStudio ? effectiveUpdateProject : updateProject}
        initialPrompt={pendingAiPrompt}
      />

      <SandboxMergeModal
        open={sandboxMergeModalOpen}
        branch={activeSandbox}
        diff={activeSandboxDiff}
        onClose={() => setSandboxMergeModalOpen(false)}
        onConfirmMerge={handleConfirmSandboxMerge}
      />

      <DownloadCenterModal
        isOpen={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        onOpenLicenseStudio={() => {
          setDownloadModalOpen(false);
          setActiveStudio('admin');
        }}
      />

      <AccountSecurityModal
        open={securityModalOpen}
        onClose={() => setSecurityModalOpen(false)}
        user={currentUser}
        license={licenseSummary}
        offlineMode={offlineMode}
        onToggleOfflineMode={() => setOfflineMode((v) => !v)}
        authFetch={authFetch}
        onRotateRefreshToken={rotateRefreshToken}
        onUserUpdated={(u) => setCurrentUser(u)}
        onSaveOfflineBundle={handleSaveOfflineBundle}
        onSignOut={handleSignOut}
      />

      {newProjectModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="New Garment Workspace"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171C28]/95 dark:backdrop-blur-xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Create Garment Workspace
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Start from an empty canvas with zero predefined templates, or generate an editable CAD garment.
                </p>
              </div>
              <button
                onClick={() => setNewProjectModalOpen(false)}
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Garment / Style Name
                </label>
                <input
                  type="text"
                  value={newProjectTitle}
                  onChange={(e) => setNewProjectTitle(e.target.value)}
                  placeholder="e.g. Asymmetrical Wool Blazer, Linen Kurta, Cargo Hoodie..."
                  className="w-full text-xs px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Category & Body Measurement Profile
                </label>
                <select
                  value={newProfileKey}
                  onChange={(e) => setNewProfileKey(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                >
                  {BODY_MEASUREMENT_PROFILES.map((profile) => (
                    <option key={profile.key} value={profile.key}>
                      {profile.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                  Sets target body dimensions and 3D mannequin form while keeping Garment, Pattern, and BOM blank.
                </p>
              </div>

              <div className="pt-2 space-y-2.5">
                <button
                  onClick={() => handleCreateBlankWorkspace(false)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-md bg-blue-600 hover:bg-blue-700 text-white transition-colors"
                >
                  <FilePlus2 className="w-4 h-4" />
                  Start Blank Canvas (Design From Scratch)
                </button>

                <button
                  onClick={() => handleCreateBlankWorkspace(true)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-md bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white border border-slate-800 dark:border-slate-700 transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-blue-400" />
                  Blank Canvas + Draft Original Garment with AI
                </button>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Need an engineered benchmark file?
                  </span>
                  <button
                    onClick={handleLoadSampleProject}
                    className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 underline underline-offset-2"
                  >
                    Load Tailored Coat Sample
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
