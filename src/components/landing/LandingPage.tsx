import React, { useState } from 'react';
import {
  ArrowRight,
  Box,
  Cpu,
  Download,
  FileSpreadsheet,
  HardDrive,
  Laptop,
  Layers,
  Lock,
  Monitor,
  PenTool,
  QrCode,
  Ruler,
  Scissors,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { AuthUserProfile, LicenseSummary } from '../../types/auth';
import { DownloadCenterModal } from '../download/DownloadCenterModal';

interface LandingPageProps {
  currentUser: AuthUserProfile | null;
  licenseSummary: LicenseSummary | null;
  onEnterAuth: (options?: {
    initialTab?: 'signin' | 'register';
    pendingAiPrompt?: string;
    preferredProfileKey?: string;
  }) => void;
  onReturnToStudio: () => void;
  onOpenMobileCompanion?: () => void;
  onOpenDownloadCenter?: () => void;
}

interface CategoryBlueprint {
  key: string;
  profileKey: string;
  label: string;
  garments: string;
  constructionNote: string;
  specs: { label: string; value: string }[];
  svgOutline: string;
  svgConstruction: string;
  svgAccent: string;
  points: { x: number; y: number; tag: string }[];
}

const CATEGORY_BLUEPRINTS: CategoryBlueprint[] = [
  {
    key: 'women',
    profileKey: 'women-eu38',
    label: "Women's Wear",
    garments: 'Tailored dresses, evening gowns, blouses, structured skirts, bridal couture',
    constructionNote:
      'Multi-dart princess seams, contoured waist suppression, curved lapel roll lines, and asymmetrical drape panels drafted directly from body specifications.',
    specs: [
      { label: 'Profile Baseline', value: 'EU 38 / Sample M' },
      { label: 'Chest / Waist / Hip', value: '920 · 740 · 980 mm' },
      { label: 'Seam Allowance', value: '12 mm standard' },
    ],
    svgOutline:
      'M 150 56 L 195 44 L 245 64 L 260 120 L 242 200 L 258 310 L 142 310 L 158 200 L 140 120 Z',
    svgConstruction:
      'M 200 48 L 200 310 M 162 115 L 175 198 L 166 280 M 238 115 L 225 198 L 234 280 M 156 154 L 244 154',
    svgAccent: 'M 176 46 Q 200 84 224 46 M 158 200 L 242 200',
    points: [
      { x: 195, y: 44, tag: 'SNP' },
      { x: 245, y: 64, tag: 'SHL' },
      { x: 242, y: 200, tag: 'WST' },
      { x: 258, y: 310, tag: 'HEM' },
    ],
  },
  {
    key: 'men',
    profileKey: 'men-eu50',
    label: "Men's Wear",
    garments: 'Bespoke suiting, structured blazers, dress shirts, pleated trousers, overcoats',
    constructionNote:
      'Two-piece pitched sleeve heads, floating canvas chest architecture, notch or peak lapel break lines, and tailored back vent construction.',
    specs: [
      { label: 'Profile Baseline', value: 'EU 50 / 40R Tailored' },
      { label: 'Chest / Shoulder', value: '1020 · 465 mm' },
      { label: 'Sleeve Pitch', value: '650 mm two-piece' },
    ],
    svgOutline:
      'M 136 62 L 182 44 L 218 44 L 264 62 L 284 152 L 262 212 L 260 312 L 140 312 L 138 212 L 116 152 Z',
    svgConstruction:
      'M 200 44 L 200 312 M 182 44 L 192 148 L 200 220 M 218 44 L 208 148 L 200 220 M 138 148 L 262 148',
    svgAccent: 'M 164 88 L 194 114 L 182 146 M 236 88 L 206 114 L 218 146',
    points: [
      { x: 182, y: 44, tag: 'CLR' },
      { x: 264, y: 62, tag: 'ARM' },
      { x: 200, y: 220, tag: 'BTN' },
      { x: 260, y: 312, tag: 'VNT' },
    ],
  },
  {
    key: 'children',
    profileKey: 'children-8y',
    label: "Children's Wear",
    garments: 'Everyday knitwear, woven school uniforms, structured occasion coats, playsuits',
    constructionNote:
      'Proportional pediatric grading curves, generous armscye mobility allowance, reinforced flat-felled seam tolerances, and quick-release closure layouts.',
    specs: [
      { label: 'Profile Baseline', value: 'Age 8Y / 128 cm' },
      { label: 'Chest / Back Length', value: '660 · 300 mm' },
      { label: 'Mobility Ease', value: '+65 mm balanced' },
    ],
    svgOutline:
      'M 152 68 L 184 56 L 216 56 L 248 68 L 274 128 L 254 148 L 236 116 L 236 274 L 164 274 L 164 116 L 146 148 L 126 128 Z',
    svgConstruction:
      'M 200 56 L 200 274 M 164 148 L 236 148 M 164 218 L 236 218',
    svgAccent: 'M 184 56 Q 200 78 216 56 M 174 230 L 226 230',
    points: [
      { x: 184, y: 56, tag: 'NCK' },
      { x: 248, y: 68, tag: 'SHD' },
      { x: 236, y: 274, tag: 'HEM' },
    ],
  },
  {
    key: 'sportswear',
    profileKey: 'sportswear-ergo',
    label: 'Sportswear',
    garments: 'Ergonomic jerseys, compression base layers, articulated active jackets, track kits',
    constructionNote:
      'Zero-chafe raglan armhole seams, breathable mesh gusset panels, negative-ease four-way stretch compensation, and heat-transfer trim callouts.',
    specs: [
      { label: 'Profile Baseline', value: 'Athletic Ergonomic M' },
      { label: 'Design Ease', value: '+30 mm performance' },
      { label: 'Seam Spec', value: '4-needle flatlock' },
    ],
    svgOutline:
      'M 134 78 L 182 50 L 218 50 L 266 78 L 292 164 L 264 176 L 246 128 L 244 294 L 156 294 L 154 128 L 136 176 L 108 164 Z',
    svgConstruction:
      'M 182 50 L 154 128 M 218 50 L 246 128 M 200 54 L 200 294 M 155 190 Q 200 176 245 190',
    svgAccent: 'M 154 128 L 172 288 M 246 128 L 228 288',
    points: [
      { x: 182, y: 50, tag: 'RGL' },
      { x: 292, y: 164, tag: 'CUF' },
      { x: 244, y: 294, tag: 'GRD' },
    ],
  },
  {
    key: 'streetwear',
    profileKey: 'streetwear-boxy',
    label: 'Streetwear',
    garments: 'Heavyweight boxy hoodies, dropped-shoulder tees, multi-pocket cargo pants',
    constructionNote:
      'Extended shoulder drop geometry, three-panel structured hood depth, ribbed cuff shrinkage ratios, and bellowed cargo pocket templates.',
    specs: [
      { label: 'Profile Baseline', value: 'Oversized Boxy Fit' },
      { label: 'Shoulder / Ease', value: '510 · +180 mm' },
      { label: 'Textile Weight', value: '460 gsm French Terry' },
    ],
    svgOutline:
      'M 122 86 L 174 52 L 226 52 L 278 86 L 306 206 L 272 214 L 254 134 L 256 306 L 144 306 L 146 134 L 128 214 L 94 206 Z',
    svgConstruction:
      'M 166 210 L 234 210 L 244 274 L 156 274 Z M 174 52 Q 200 18 226 52',
    svgAccent: 'M 144 290 L 256 290 M 146 134 L 122 86 M 254 134 L 278 86',
    points: [
      { x: 122, y: 86, tag: 'DRP' },
      { x: 234, y: 210, tag: 'KNG' },
      { x: 256, y: 306, tag: 'RIB' },
    ],
  },
  {
    key: 'traditional',
    profileKey: 'traditional-fusion',
    label: 'Traditional Wear',
    garments: 'Indian kurtas, tailored sherwanis, draped saree blouses, Indo-western fusion',
    constructionNote:
      'Precision mandarin band collars, zero-bulk placket overlaps, deep back neckline engineering, and border-matched jacquard repeat alignment.',
    specs: [
      { label: 'Profile Baseline', value: 'Custom Traditional Fit' },
      { label: 'Chest / Hip', value: '940 · 1020 mm' },
      { label: 'Placket / Collar', value: 'Band 34 mm crisp' },
    ],
    svgOutline:
      'M 152 60 L 184 42 L 216 42 L 248 60 L 274 178 L 248 184 L 236 116 L 248 320 L 200 320 L 200 226 L 200 320 L 152 320 L 164 116 L 152 184 L 126 178 Z',
    svgConstruction:
      'M 184 42 L 216 42 L 216 54 L 184 54 Z M 200 54 L 200 176 M 160 220 L 152 320 M 240 220 L 248 320',
    svgAccent: 'M 188 54 L 188 176 L 212 176 L 212 54',
    points: [
      { x: 200, y: 42, tag: 'BND' },
      { x: 200, y: 176, tag: 'PLK' },
      { x: 248, y: 320, tag: 'SLIT' },
    ],
  },
  {
    key: 'accessories',
    profileKey: 'accessories-studio',
    label: 'Accessories',
    garments: 'Architectural totes, structured saddle bags, silk carrés, quilted fabric sleeves',
    constructionNote:
      'Boxed corner gusset math, load-bearing strap anchor drill marks, rolled silk hem margins, and interlining stiffness profiles.',
    specs: [
      { label: 'Profile Baseline', value: 'Dimensional Soft Goods' },
      { label: 'Panel Tolerance', value: '±0.5 mm die-cut' },
      { label: 'Hardware Marks', value: 'Brass D-ring drills' },
    ],
    svgOutline:
      'M 122 128 L 278 128 L 292 294 L 108 294 Z',
    svgConstruction:
      'M 156 128 C 156 54 244 54 244 128 M 122 256 L 278 256 M 142 128 L 142 294 M 258 128 L 258 294',
    svgAccent: 'M 164 148 L 236 148 L 236 218 L 164 218 Z',
    points: [
      { x: 156, y: 128, tag: 'STRP' },
      { x: 292, y: 294, tag: 'GUS' },
      { x: 236, y: 218, tag: 'PKT' },
    ],
  },
];

const AI_PROMPT_CHIPS = [
  'Asymmetrical wool-silk formal blazer with sculptural lapel and concealed placket',
  'Boxy heavyweight streetwear hoodie with dropped shoulders and kangaroo pocket',
  'Bespoke linen kurta with mandarin band collar and reinforced side slits',
  'Structured architectural leather-trimmed canvas tote with boxed gussets',
];

const TECH_PACK_ROWS = [
  { code: 'BOM-01', item: 'Double-faced virgin wool-silk twill (310 gsm)', unit: 'm', qty: '2.15', cost: '48.00' },
  { code: 'BOM-02', item: 'Cupro Bemberg breathable jacquard lining', unit: 'm', qty: '1.45', cost: '14.50' },
  { code: 'BOM-03', item: 'Horn concealed buttons (22 mm · matte noir)', unit: 'pcs', qty: '6', cost: '1.80' },
  { code: 'BOM-04', item: 'Fusible woven horsehair chest canvas', unit: 'm', qty: '0.65', cost: '9.20' },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  currentUser,
  licenseSummary,
  onEnterAuth,
  onReturnToStudio,
  onOpenMobileCompanion,
  onOpenDownloadCenter,
}) => {
  const [activeCategoryKey, setActiveCategoryKey] = useState<string>('women');
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [patternImgFailed, setPatternImgFailed] = useState(false);
  const [simImgFailed, setSimImgFailed] = useState(false);
  const [textileImgFailed, setTextileImgFailed] = useState(false);
  const [aiPromptInput, setAiPromptInput] = useState(AI_PROMPT_CHIPS[0]);

  const activeCategory =
    CATEGORY_BLUEPRINTS.find((c) => c.key === activeCategoryKey) ?? CATEGORY_BLUEPRINTS[0];

  const handleLaunchStudio = (preferredProfileKey?: string, pendingAiPrompt?: string) => {
    if (currentUser) {
      onReturnToStudio();
      return;
    }
    onEnterAuth({
      initialTab: 'signin',
      preferredProfileKey,
      pendingAiPrompt,
    });
  };

  return (
    <div className="min-h-screen bg-[#080A10] text-[#F5F5F7] selection:bg-[#8C9EFF]/30 selection:text-[#F5F5F7] overflow-x-hidden">
      {/* Subtle Architectural Backdrop Ambient Mesh */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 glass-vector-grid opacity-80"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-48 left-1/2 -translate-x-1/2 w-[960px] h-[440px] rounded-full bg-[#8C9EFF]/8 blur-[140px] z-0"
      />

      {/* Zone 1 / 2 / 3 Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-white/12 bg-[#080A10]/80 backdrop-blur-xl">
        <div className="max-w-[1320px] mx-auto px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Single text element wordmark */}
          <div className="flex items-center gap-3">
            <a
              href="#top"
              className="text-lg font-bold tracking-[0.06em] text-[#F5F5F7] whitespace-nowrap shrink-0 font-display flex items-center gap-2"
            >
              <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#C8A96B] to-[#8C9EFF] flex items-center justify-center text-black font-black text-sm">
                S
              </span>
              <span>SWANSTICHORA</span>
            </a>
            <span className="hidden xl:inline text-[11px] text-[#A5A9B5] font-mono border-l border-white/10 pl-3">
              Design. Draft. Stitch. Create.
            </span>
          </div>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#A5A9B5]"
          >
            <a
              href="#platform"
              className="hover:text-[#F5F5F7] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#C8A96B]"
            >
              Platform
            </a>
            <a
              href="#engineering"
              className="hover:text-[#F5F5F7] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#C8A96B]"
            >
              Pattern CAD
            </a>
            <a
              href="#ai-studio"
              className="hover:text-[#F5F5F7] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#C8A96B]"
            >
              3D &amp; AI
            </a>
            <button
              onClick={() => {
                if (onOpenDownloadCenter) onOpenDownloadCenter();
                else setDownloadModalOpen(true);
              }}
              className="hover:text-[#F5F5F7] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#C8A96B] flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#C8A96B]" />
              <span>Downloads</span>
            </button>
            {onOpenMobileCompanion && (
              <button
                onClick={onOpenMobileCompanion}
                className="hover:text-[#F5F5F7] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#8C9EFF] flex items-center gap-1.5 text-[#8C9EFF]"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Mobile App</span>
              </button>
            )}
            <a
              href="#licensing"
              className="hover:text-[#F5F5F7] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#C8A96B]"
            >
              Licensing
            </a>
          </nav>

          {/* Zone 3: Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (onOpenDownloadCenter) onOpenDownloadCenter();
                else setDownloadModalOpen(true);
              }}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-white transition-colors"
            >
              <Laptop className="w-3.5 h-3.5 text-[#C8A96B]" />
              <span>Get Desktop</span>
            </button>
            {currentUser ? (
              <button
                type="button"
                onClick={onReturnToStudio}
                className="px-4 py-2 text-xs font-semibold rounded-md bg-[#C8A96B] text-[#080A10] hover:bg-[#d5b87e] transition-colors whitespace-nowrap shrink-0"
              >
                Return to Studio
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onEnterAuth({ initialTab: 'signin' })}
                className="px-4 py-2 text-xs font-semibold rounded-md border border-[#C8A96B]/60 bg-[#171C28]/80 text-[#F5F5F7] hover:border-[#C8A96B] hover:bg-[#1e2536] transition-colors whitespace-nowrap shrink-0"
              >
                Enter Studio
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="relative z-10">
        {/* 1. Fashion Technology Hero */}
        <section className="max-w-[1320px] mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-22">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Hero Editorial Copy */}
            <div className="lg:col-span-6 flex flex-col justify-center">
              <div className="flex items-center gap-2 text-xs tracking-wide text-[#C8A96B] mb-4">
                <span className="font-bold">SWANSTICHORA</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#A5A9B5]">A Swanaya Media Enterprises Product</span>
              </div>

              <h1
                className="font-editorial font-semibold tracking-tight text-[#F5F5F7] leading-[1.06] max-w-2xl"
                style={{ fontSize: 'clamp(2.5rem, 4.4vw, 4.1rem)', textWrap: 'balance' }}
              >
                Design. Draft. Stitch. Create.
              </h1>
              <p className="mt-4 text-sm sm:text-base text-white/70 max-w-xl leading-relaxed">
                The next-generation modular fashion engineering ecosystem. Universal 2D pattern drafting, millimeter grading, 3D simulation, multi-provider AI assistant, and cross-platform desktop suite for Windows, macOS and Linux.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenDownloadCenter) onOpenDownloadCenter();
                    else setDownloadModalOpen(true);
                  }}
                  className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#C8A96B] to-[#b3955b] text-black text-xs font-bold hover:opacity-95 transition-all flex items-center gap-2 shadow-lg shadow-[#C8A96B]/20"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Desktop Suite (v2.4.0)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLaunchStudio()}
                  className="px-5 py-2.5 rounded-lg border border-white/20 bg-white/5 hover:bg-white/10 text-white text-xs font-semibold transition-all flex items-center gap-2"
                >
                  <span>Launch Web Atelier</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <p className="mt-5 text-[15px] sm:text-base leading-relaxed text-[#A5A9B5] max-w-xl">
                Draft original silhouettes from scratch across men&apos;s, women&apos;s,
                children&apos;s, sportswear, streetwear, traditional wear, and accessories. Engineer
                millimeter patterns, drape real-time 3D fabrics, and export factory tech packs inside
                one unified Glass Vector workspace.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => handleLaunchStudio()}
                  className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold rounded-md bg-[#C8A96B] text-[#080A10] hover:bg-[#d6ba82] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{currentUser ? 'Open Licensed Workspace' : 'Launch Garment Studio'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#platform"
                  className="inline-flex items-center gap-2 px-5 py-3 text-xs font-medium rounded-md border border-white/15 bg-[#171C28]/60 text-[#F5F5F7] hover:border-[#8C9EFF]/60 transition-colors whitespace-nowrap shrink-0"
                >
                  Explore Capabilities
                </a>
              </div>

              {currentUser && licenseSummary && (
                <p className="mt-4 text-xs text-[#A5A9B5]">
                  Signed in as <span className="text-[#F5F5F7] font-medium">{currentUser.fullName}</span>{' '}
                  <span aria-hidden="true">·</span> License{' '}
                  <span className="font-mono text-[#C8A96B]">{licenseSummary.id}</span>
                </p>
              )}
            </div>

            {/* Hero Visual Frame with Animated Vector Overlay */}
            <div className="lg:col-span-6 relative glass-surface-elevated rounded-xl overflow-hidden min-h-[340px] lg:min-h-[460px]">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/hero_atelier_cad_1796279639069.jpg"
                  alt="REACH CAD Fashion Edition digital drafting table and couture blazer dress form"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover object-center lg:h-full"
                />
              ) : (
                <div className="w-full h-full min-h-[340px] bg-gradient-to-br from-[#171C28] via-[#0d111a] to-[#080A10] flex flex-col items-center justify-center p-8 text-center">
                  <PenTool className="w-10 h-10 text-[#C8A96B] mb-3" />
                  <div className="text-sm font-medium text-[#F5F5F7]">
                    REACH CAD Fashion Edition Atelier Viewport
                  </div>
                </div>
              )}

              {/* Measured readability scrim & interactive vector coordinate overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080A10]/90 via-[#080A10]/15 to-transparent"
              />

              <svg
                aria-hidden="true"
                viewBox="0 0 600 400"
                className="pointer-events-none absolute inset-0 w-full h-full opacity-80"
              >
                <path
                  d="M 48 64 L 148 38 L 210 74 L 196 172 L 214 316 L 62 316 L 78 172 Z"
                  fill="none"
                  stroke="#8C9EFF"
                  strokeWidth="1.25"
                  className="animate-vector-trace"
                />
                <path
                  d="M 128 48 L 128 316 M 78 172 L 196 172"
                  fill="none"
                  stroke="#C8A96B"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <circle cx="148" cy="38" r="3.5" fill="#C8A96B" />
                <circle cx="210" cy="74" r="3.5" fill="#8C9EFF" />
                <circle cx="196" cy="172" r="3.5" fill="#8C9EFF" />
              </svg>

              <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-[#F5F5F7]">
                <span>2D Vector · 3D Drape · Millimeter Grading</span>
                <span className="text-[#C8A96B]">Windows · macOS · Linux · Web</span>
              </div>
            </div>
          </div>

          {/* 4-Column Specification Strip below Hero */}
          <div className="mt-10 glass-surface rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-white/10">
            <div className="p-5">
              <div className="text-xl font-semibold font-mono tabular-nums text-[#F5F5F7]">
                0.1 mm
              </div>
              <div className="mt-1 text-xs text-[#A5A9B5]">
                Parametric seam &amp; grading precision
              </div>
            </div>
            <div className="p-5">
              <div className="text-xl font-semibold font-mono tabular-nums text-[#C8A96B]">
                7 Categories
              </div>
              <div className="mt-1 text-xs text-[#A5A9B5]">
                From-scratch fit profiles across all apparel
              </div>
            </div>
            <div className="p-5">
              <div className="text-xl font-semibold font-mono tabular-nums text-[#8C9EFF]">
                DXF / SVG / .rcf
              </div>
              <div className="mt-1 text-xs text-[#A5A9B5]">
                Native CAD plotters &amp; 1:1 cutting sheets
              </div>
            </div>
            <div className="p-5">
              <div className="text-xl font-semibold font-mono tabular-nums text-[#F5F5F7]">
                Ed25519
              </div>
              <div className="mt-1 text-xs text-[#A5A9B5]">
                Cryptographic online &amp; offline licensing
              </div>
            </div>
          </div>
        </section>

        {/* 2. Universal Garment Design Introduction (Interactive Animated Vector Blueprint) */}
        <section id="platform" className="max-w-[1320px] mx-auto px-6 py-16 border-t border-white/10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div>
              <p className="text-xs font-medium text-[#C8A96B] mb-2">
                01. Universal Garment Design Engine
              </p>
              <h2
                className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F5F5F7] max-w-2xl"
                style={{ textWrap: 'balance' }}
              >
                Start with an empty canvas. Draft any silhouette without templates.
              </h2>
            </div>
            <p className="text-sm text-[#A5A9B5] max-w-md">
              Select a garment discipline below to inspect real construction geometry, fit
              measurements, and panel tolerance rules.
            </p>
          </div>

          {/* Interactive Category Tabs */}
          <div
            role="tablist"
            aria-label="Garment design categories"
            className="flex flex-wrap gap-2 mb-6"
          >
            {CATEGORY_BLUEPRINTS.map((cat) => {
              const selected = cat.key === activeCategoryKey;
              return (
                <button
                  key={cat.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveCategoryKey(cat.key)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    selected
                      ? 'border-[#8C9EFF] bg-[#8C9EFF]/15 text-[#F5F5F7]'
                      : 'border-white/12 bg-[#171C28]/65 text-[#A5A9B5] hover:text-[#F5F5F7] hover:border-white/25'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Animated Vector CAD Blueprint Viewer */}
            <div className="lg:col-span-7 glass-surface rounded-xl p-6 flex flex-col justify-between cad-grid-bg">
              <div className="flex items-center justify-between text-xs text-[#A5A9B5] mb-3">
                <span className="font-medium text-[#F5F5F7]">
                  Vector Construction — {activeCategory.label}
                </span>
                <span className="font-mono tabular-nums text-[#8C9EFF]">1:10 Scale Grid</span>
              </div>

              <div className="flex items-center justify-center py-4">
                <svg
                  viewBox="60 15 280 325"
                  className="w-full max-w-[380px] h-[300px]"
                  role="img"
                  aria-label={`${activeCategory.label} vector construction diagram`}
                >
                  {/* Reference Axis */}
                  <line
                    x1="200"
                    y1="20"
                    x2="200"
                    y2="335"
                    stroke="rgba(255,255,255,0.12)"
                    strokeDasharray="3 4"
                  />
                  {/* Primary Vector Garment Contour */}
                  <path
                    key={`out-${activeCategory.key}`}
                    d={activeCategory.svgOutline}
                    fill="rgba(140, 158, 255, 0.08)"
                    stroke="#8C9EFF"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    className="animate-vector-trace"
                  />
                  {/* Internal Construction Lines */}
                  <path
                    d={activeCategory.svgConstruction}
                    fill="none"
                    stroke="rgba(245, 245, 247, 0.48)"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                  />
                  {/* Gold Seam / Dart Highlights */}
                  <path
                    d={activeCategory.svgAccent}
                    fill="none"
                    stroke="#C8A96B"
                    strokeWidth="1.6"
                  />
                  {/* Editable Vector Anchor Points */}
                  {activeCategory.points.map((pt) => (
                    <g key={pt.tag}>
                      <rect
                        x={pt.x - 4}
                        y={pt.y - 4}
                        width="8"
                        height="8"
                        fill="#080A10"
                        stroke="#8C9EFF"
                        strokeWidth="1.6"
                      />
                      <text
                        x={pt.x + 8}
                        y={pt.y + 3}
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                        fill="#C8A96B"
                      >
                        {pt.tag}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>

              <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#A5A9B5]">
                <span>{activeCategory.garments}</span>
              </div>
            </div>

            {/* Discipline Details & Direct Entry */}
            <div className="lg:col-span-5 glass-surface rounded-xl p-7 flex flex-col justify-between">
              <div>
                <h3 className="text-xl font-semibold text-[#F5F5F7]">
                  {activeCategory.label}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#A5A9B5]">
                  {activeCategory.constructionNote}
                </p>

                <div className="mt-6 divide-y divide-white/10 border-t border-b border-white/10">
                  {activeCategory.specs.map((sp) => (
                    <div
                      key={sp.label}
                      className="py-3 flex items-center justify-between gap-4 text-xs"
                    >
                      <span className="text-[#A5A9B5]">{sp.label}</span>
                      <span className="font-mono tabular-nums font-medium text-[#F5F5F7]">
                        {sp.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-7">
                <button
                  type="button"
                  onClick={() => handleLaunchStudio(activeCategory.profileKey)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-md border border-[#8C9EFF]/50 bg-[#8C9EFF]/12 text-[#F5F5F7] hover:bg-[#8C9EFF]/22 transition-colors"
                >
                  <PenTool className="w-3.5 h-3.5 text-[#8C9EFF]" />
                  <span>
                    {currentUser
                      ? `Open ${activeCategory.label} in Studio`
                      : `Start Blank ${activeCategory.label} Workspace`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 3. 2D CAD Feature Showcase & Advanced Pattern Engineering */}
        <section
          id="engineering"
          className="max-w-[1320px] mx-auto px-6 py-16 border-t border-white/10"
        >
          <div className="mb-10">
            <p className="text-xs font-medium text-[#C8A96B] mb-2">
              02. Vector Illustration &amp; Pattern Engineering
            </p>
            <h2
              className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F5F5F7] max-w-2xl"
              style={{ textWrap: 'balance' }}
            >
              Precision technical flats synchronized directly to millimeter patterns.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Photographic Glass Showcase Card */}
            <div className="lg:col-span-5 glass-surface rounded-xl overflow-hidden flex flex-col">
              <div className="relative h-64 sm:h-72 overflow-hidden">
                {!patternImgFailed ? (
                  <img
                    src="/src/assets/images/showcase_2d_pattern_1796279640075.jpg"
                    alt="Cotton muslin pattern blocks laid out on a dark glass drafting table"
                    referrerPolicy="no-referrer"
                    onError={() => setPatternImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[#171C28] flex items-center justify-center">
                    <Scissors className="w-8 h-8 text-[#C8A96B]" />
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#171C28] via-transparent to-transparent"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-[#F5F5F7]">
                    From-Scratch 2D Vector Garment Construction
                  </h3>
                  <p className="mt-2 text-sm text-[#A5A9B5] leading-relaxed">
                    Sketch freehand curves with quadratic smoothing, plot closed polygons, adjust
                    Bezier handles node-by-node, mirror symmetrical fronts, and save reusable collar
                    and pocket components to your studio library.
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between text-xs text-[#A5A9B5]">
                  <span>Garment Studio</span>
                  <span className="font-mono text-[#8C9EFF]">Pen · Freehand · Bezier · Nodes</span>
                </div>
              </div>
            </div>

            {/* Asymmetric Engineering Capabilities Bento */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <article className="glass-surface glass-card-hover rounded-xl p-6 flex flex-col justify-between">
                <div>
                  <Scissors className="w-5 h-5 text-[#C8A96B] mb-4" />
                  <h3 className="text-base font-semibold text-[#F5F5F7]">
                    Custom Millimeter Drafting
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-[#A5A9B5] leading-relaxed">
                    Plot vertices directly on the millimeter cutting table or convert closed
                    Garment Studio paths into seam-ready pattern blocks with one click.
                  </p>
                </div>
                <div className="mt-5 text-xs font-mono tabular-nums text-[#8C9EFF]">
                  Darts · Notches · Drill Marks · Seam Allowance
                </div>
              </article>

              <article className="glass-surface glass-card-hover rounded-xl p-6 flex flex-col justify-between">
                <div>
                  <Ruler className="w-5 h-5 text-[#8C9EFF] mb-4" />
                  <h3 className="text-base font-semibold text-[#F5F5F7]">
                    Point-by-Point X / Y Grading
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-[#A5A9B5] leading-relaxed">
                    Compare stacked XS through XXL outlines in real time with editable grading rules
                    and automated armhole-to-sleeve ease validation checks.
                  </p>
                </div>
                <div className="mt-5 text-xs font-mono tabular-nums text-[#C8A96B]">
                  6 Size Matrix · Live Ease Delta Check
                </div>
              </article>

              <article className="sm:col-span-2 glass-surface glass-card-hover rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="max-w-lg">
                  <Layers className="w-5 h-5 text-[#C8A96B] mb-3" />
                  <h3 className="text-base font-semibold text-[#F5F5F7]">
                    Automated Marker Nesting &amp; Plotter Export
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-[#A5A9B5] leading-relaxed">
                    Compute fabric utilization across custom bolt widths, inspect grainline
                    rotations, and export industry-standard ASTM DXF and 1:1 scale SVG cutting
                    sheets.
                  </p>
                </div>
                <div className="shrink-0 text-right font-mono tabular-nums">
                  <div className="text-2xl font-semibold text-[#F5F5F7]">1500 mm</div>
                  <div className="text-xs text-[#A5A9B5]">Configurable bolt nesting</div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 4. 3D Garment Studio & AI Fashion Assistant */}
        <section
          id="ai-studio"
          className="max-w-[1320px] mx-auto px-6 py-16 border-t border-white/10"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* 3D Garment Studio Showcase */}
            <div className="lg:col-span-6 glass-surface rounded-xl overflow-hidden flex flex-col">
              <div className="relative h-72 sm:h-80 overflow-hidden">
                {!simImgFailed ? (
                  <img
                    src="/src/assets/images/showcase_3d_simulation_1796279639639.jpg"
                    alt="3D wool garment draped on charcoal mannequin with vector mesh overlay"
                    referrerPolicy="no-referrer"
                    onError={() => setSimImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[#171C28] flex items-center justify-center">
                    <Box className="w-10 h-10 text-[#8C9EFF]" />
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#171C28] via-transparent to-transparent"
                />
              </div>
              <div className="p-7 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#8C9EFF] mb-2">
                    <Box className="w-3.5 h-3.5" />
                    <span>Three.js Real-Time Cloth Simulation</span>
                  </div>
                  <h3 className="text-xl font-semibold text-[#F5F5F7]">
                    3D Garment Construction &amp; Drape Studio
                  </h3>
                  <p className="mt-2.5 text-sm text-[#A5A9B5] leading-relaxed">
                    Every custom pattern piece or closed Garment Studio silhouette triangulates
                    into UV-mapped 3D fabric panels draped across tailored women&apos;s, men&apos;s,
                    child, or accessory display forms with wind physics and fabric stiffness tuning.
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap gap-x-6 gap-y-1 text-xs font-mono text-[#A5A9B5]">
                  <span>PBR Textile Maps</span>
                  <span aria-hidden="true">·</span>
                  <span>Cloth Wind Physics</span>
                  <span aria-hidden="true">·</span>
                  <span>Multi-Form Mannequins</span>
                </div>
              </div>
            </div>

            {/* AI Fashion Assistant Interactive Previewer */}
            <div className="lg:col-span-6 glass-gold-card rounded-xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#C8A96B] mb-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Integrated AI Fashion Assistant</span>
                </div>
                <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F5F5F7]">
                  Describe an original garment. Receive editable CAD geometry.
                </h3>
                <p className="mt-2.5 text-sm text-[#A5A9B5] leading-relaxed">
                  Instead of static flat images, the AI Fashion Assistant generates synchronized
                  vector flats, millimeter pattern blocks with seam placement zones, textile weave
                  specifications, and a structured Bill of Materials ready to refine by hand.
                </p>

                <div className="mt-5">
                  <label
                    htmlFor="landing-ai-prompt"
                    className="block text-xs font-medium text-[#F5F5F7] mb-2"
                  >
                    Try a garment brief
                  </label>
                  <textarea
                    id="landing-ai-prompt"
                    rows={3}
                    value={aiPromptInput}
                    onChange={(e) => setAiPromptInput(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#080A10]/80 px-3.5 py-2.5 text-xs sm:text-sm text-[#F5F5F7] placeholder:text-[#A5A9B5]/60 focus:outline-none focus:border-[#8C9EFF]"
                  />
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {AI_PROMPT_CHIPS.map((chip, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setAiPromptInput(chip)}
                      className="text-left text-[11px] px-2.5 py-1.5 rounded border border-white/12 bg-[#080A10]/60 text-[#A5A9B5] hover:text-[#F5F5F7] hover:border-[#C8A96B]/60 transition-colors"
                    >
                      {chip.slice(0, 44)}...
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-white/12 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs text-[#A5A9B5]">
                  <Cpu className="w-4 h-4 text-[#8C9EFF]" />
                  <span>Outputs editable SVG paths, patterns &amp; BOM</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleLaunchStudio(undefined, aiPromptInput)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-md bg-[#C8A96B] text-[#080A10] hover:bg-[#d6ba82] transition-colors whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{currentUser ? 'Generate in AI Studio' : 'Sign In to Draft with AI'}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Textile Design Laboratory & Manufacturing Documentation */}
        <section className="max-w-[1320px] mx-auto px-6 py-16 border-t border-white/10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Textile Design Lab */}
            <div className="lg:col-span-5 glass-surface rounded-xl overflow-hidden flex flex-col">
              <div className="relative h-60 overflow-hidden">
                {!textileImgFailed ? (
                  <img
                    src="/src/assets/images/showcase_textile_lab_1796279640005.jpg"
                    alt="Herringbone wool, silk twill, and gold jacquard fabric swatches on dark glass"
                    referrerPolicy="no-referrer"
                    onError={() => setTextileImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[#171C28]" />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#171C28] via-transparent to-transparent"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs text-[#C8A96B] mb-1.5">03. Textile Design Laboratory</p>
                  <h3 className="text-lg font-semibold text-[#F5F5F7]">
                    Repeat Engineering &amp; Physical Swatch Simulation
                  </h3>
                  <p className="mt-2 text-sm text-[#A5A9B5] leading-relaxed">
                    Design straight, half-drop, brick, and herringbone woven repeats, customize
                    multi-tone colourways, and bind GSM weight, stretch percentage, roughness, and
                    drape stiffness directly to the 3D engine.
                  </p>
                </div>
              </div>
            </div>

            {/* Manufacturing Tech Pack Showcase Table */}
            <div className="lg:col-span-7 glass-surface rounded-xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div>
                    <p className="text-xs text-[#8C9EFF] mb-1">
                      04. Manufacturing Documentation
                    </p>
                    <h3 className="text-xl font-semibold text-[#F5F5F7]">
                      Production-Ready Tech Packs &amp; Bill of Materials
                    </h3>
                  </div>
                  <FileSpreadsheet className="w-5 h-5 text-[#C8A96B] shrink-0" />
                </div>
                <p className="text-sm text-[#A5A9B5] mb-5">
                  Compile flat sketches, point-of-measure specs, stitch construction notes, and
                  costed Bills of Materials with one-click factory PDF print and CSV export.
                </p>

                <div className="overflow-x-auto border border-white/12 rounded-lg bg-[#080A10]/65">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/12 text-[#A5A9B5]">
                        <th className="py-2.5 px-3.5 font-medium">Code</th>
                        <th className="py-2.5 px-3.5 font-medium">Material / Trim Specification</th>
                        <th className="py-2.5 px-3.5 font-medium text-right">Qty</th>
                        <th className="py-2.5 px-3.5 font-medium text-right">Unit Cost ($)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8">
                      {TECH_PACK_ROWS.map((row) => (
                        <tr key={row.code} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 px-3.5 font-mono text-[#C8A96B] whitespace-nowrap">
                            {row.code}
                          </td>
                          <td className="py-2.5 px-3.5 text-[#F5F5F7]">{row.item}</td>
                          <td className="py-2.5 px-3.5 font-mono tabular-nums text-right text-[#A5A9B5] whitespace-nowrap">
                            {row.qty} {row.unit}
                          </td>
                          <td className="py-2.5 px-3.5 font-mono tabular-nums text-right text-[#F5F5F7]">
                            ${row.cost}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#A5A9B5]">
                <span>Includes Collection Line Sheets &amp; Cost Rollups</span>
                <span className="font-mono text-[#8C9EFF]">Print-Ready · CSV · .rcf</span>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Pricing and Licensing */}
        <section
          id="licensing"
          className="max-w-[1320px] mx-auto px-6 py-16 border-t border-white/10"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-medium text-[#C8A96B] mb-2">
                05. Hybrid Lifetime &amp; Subscription Licensing
              </p>
              <h2
                className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F5F5F7]"
                style={{ textWrap: 'balance' }}
              >
                Cryptographic Ed25519 licensing for academies, studios, and factories.
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#A5A9B5] max-w-md">
              Studio access requires verified authentication and an active license supporting up to
              3 registered workstations with online and offline certificate activation.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {/* Education */}
            <div className="glass-surface glass-card-hover rounded-xl p-7 flex flex-col justify-between">
              <div>
                <div className="text-xs font-medium text-[#8C9EFF] mb-2">For Design Academies</div>
                <h3 className="text-xl font-semibold text-[#F5F5F7]">Education Edition</h3>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold font-mono tabular-nums text-[#F5F5F7]">
                    $190
                  </span>
                  <span className="text-xs text-[#A5A9B5]">/ seat annual institutional</span>
                </div>
                <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-[#A5A9B5]">
                  <li>Student, Instructor &amp; Institution Admin roles</li>
                  <li>Guided pattern &amp; measurement coursework labs</li>
                  <li>Offline classroom activation on up to 3 devices</li>
                  <li>Full DXF, SVG, 3D Studio &amp; Tech Pack exports</li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onEnterAuth({ initialTab: 'register' })}
                className="mt-8 w-full py-2.5 px-4 text-xs font-semibold rounded-md border border-white/15 bg-[#080A10]/70 text-[#F5F5F7] hover:border-[#8C9EFF] transition-colors"
              >
                Create Academic Account
              </button>
            </div>

            {/* Professional (Gold Highlight) */}
            <div className="glass-gold-card glass-card-hover rounded-xl p-7 flex flex-col justify-between">
              <div>
                <div className="text-xs font-medium text-[#C8A96B] mb-2">
                  For Independent Designers &amp; Pattern Makers
                </div>
                <h3 className="text-xl font-semibold text-[#F5F5F7]">Professional Atelier</h3>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold font-mono tabular-nums text-[#C8A96B]">
                    $790
                  </span>
                  <span className="text-xs text-[#A5A9B5]">lifetime license or $39/mo</span>
                </div>
                <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-[#F5F5F7]/90">
                  <li>From-scratch universal 2D vector &amp; pattern studio</li>
                  <li>Custom fabric swatches, 3D cloth drape &amp; AI drafting</li>
                  <li>Up to 3 registered Windows, macOS, Linux, or Web devices</li>
                  <li>Signed offline .rlic &amp; .rmoda-session portability</li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onEnterAuth({ initialTab: 'register' })}
                className="mt-8 w-full py-2.5 px-4 text-xs font-semibold rounded-md bg-[#C8A96B] text-[#080A10] hover:bg-[#d6ba82] transition-colors"
              >
                Activate Professional Trial
              </button>
            </div>

            {/* Enterprise */}
            <div className="glass-surface glass-card-hover rounded-xl p-7 flex flex-col justify-between">
              <div>
                <div className="text-xs font-medium text-[#8C9EFF] mb-2">
                  For Apparel Houses &amp; Brands
                </div>
                <h3 className="text-xl font-semibold text-[#F5F5F7]">Enterprise Suite</h3>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold font-mono tabular-nums text-[#F5F5F7]">
                    $1,490
                  </span>
                  <span className="text-xs text-[#A5A9B5]">/ seat annual or perpetual</span>
                </div>
                <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-[#A5A9B5]">
                  <li>Organization-isolated workspaces &amp; RBAC controls</li>
                  <li>License Manager key rotation &amp; audit trail logs</li>
                  <li>Shared textile, grading rule, and BOM repositories</li>
                  <li>Argon2id + RFC 6238 TOTP two-factor security</li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onEnterAuth({ initialTab: 'signin' })}
                className="mt-8 w-full py-2.5 px-4 text-xs font-semibold rounded-md border border-white/15 bg-[#080A10]/70 text-[#F5F5F7] hover:border-[#8C9EFF] transition-colors"
              >
                Sign In to Enterprise Portal
              </button>
            </div>
          </div>
        </section>

        {/* 7. About Swanaya Media Enterprises */}
        <section
          id="about"
          className="max-w-[1320px] mx-auto px-6 py-16 border-t border-white/10"
        >
          <div className="glass-surface rounded-xl p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <p className="text-xs font-medium text-[#C8A96B] mb-2">
                About Swanaya Media Enterprises
              </p>
              <h2 className="font-editorial text-3xl font-semibold text-[#F5F5F7]">
                Engineered by Swanaya Web Allied Technologies for global apparel craft.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#A5A9B5]">
                REACH CAD Fashion Edition (REACH MODA) combines cross-platform desktop performance
                with cloud licensing, institutional coursework management, and AI-assisted pattern
                synthesis—built so fashion houses, independent tailors, and students own every curve
                and millimeter of their garments.
              </p>
            </div>

            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-lg border border-white/10 bg-[#080A10]/60">
                <ShieldCheck className="w-4 h-4 text-[#C8A96B] mb-2" />
                <div className="font-semibold text-[#F5F5F7]">Verified Studio Access</div>
                <p className="mt-1 text-[#A5A9B5]">
                  Argon2id credentials, TOTP 2FA, and signed offline desktop sessions.
                </p>
              </div>
              <div className="p-4 rounded-lg border border-white/10 bg-[#080A10]/60">
                <Lock className="w-4 h-4 text-[#8C9EFF] mb-2" />
                <div className="font-semibold text-[#F5F5F7]">Zero Vendor Lock-In</div>
                <p className="mt-1 text-[#A5A9B5]">
                  Portable .rcf projects, standard ASTM DXF patterns, and 1:1 SVG sheets.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-[#080A10]">
        <div className="max-w-[1320px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#A5A9B5]">
          <div>
            <span className="font-semibold text-[#F5F5F7]">SWANSTICHORA</span>{' '}
            <span aria-hidden="true">·</span> A Swanaya Media Enterprises Product
            <span className="block text-[11px] text-white/40 mt-0.5">Design. Draft. Stitch. Create.</span>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button
              onClick={() => {
                if (onOpenDownloadCenter) onOpenDownloadCenter();
                else setDownloadModalOpen(true);
              }}
              className="text-[#C8A96B] hover:underline font-medium flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Desktop (.msi / .dmg / .AppImage)</span>
            </button>
            <a href="#engineering" className="hover:text-[#F5F5F7] transition-colors">
              Pattern CAD
            </a>
            <a href="#ai-studio" className="hover:text-[#F5F5F7] transition-colors">
              3D &amp; AI
            </a>
            <button
              type="button"
              onClick={() => (currentUser ? onReturnToStudio() : onEnterAuth({ initialTab: 'signin' }))}
              className="text-white hover:underline font-medium"
            >
              {currentUser ? 'Workspace' : 'Studio Login'}
            </button>
          </div>
        </div>
      </footer>

      <DownloadCenterModal
        isOpen={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
      />
    </div>
  );
};
