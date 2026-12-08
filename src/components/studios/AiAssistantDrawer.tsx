import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Cpu,
  Globe,
  Layers,
  Palette,
  RefreshCw,
  Scissors,
  Send,
  Settings2,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import {
  BodyMeasurements,
  BomItem,
  GarmentVectorPath,
  MannequinType,
  MotifType,
  PatternPiece,
  ReachCadProject,
  RepeatType,
} from '../../types/cad';

export interface AiProviderInfo {
  id: string;
  name: string;
  description: string;
  status: string;
  models: string[];
  activeModel: string;
  supportsVision: boolean;
  supportsThinking: boolean;
  customEndpoint?: string;
  isSwanayaDomainTrained: boolean;
}

interface AiAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  project: ReachCadProject;
  onUpdate: (updater: (prev: ReachCadProject) => ReachCadProject) => void;
  initialModule?: AiModuleId;
  initialPrompt?: string;
}

export type AiModuleId = 'generate' | 'concept' | 'colour' | 'textile' | 'pattern' | 'techpack';

interface GeneratedGarmentPayload {
  title: string;
  category: string;
  conceptSummary: string;
  mannequinType: MannequinType;
  measurements: BodyMeasurements;
  garmentPaths: GarmentVectorPath[];
  patternPieces: PatternPiece[];
  fabric: {
    name: string;
    composition: string;
    weightGsm: number;
    motif: MotifType;
    repeatType: RepeatType;
    drapeStiffness: number;
    baseHex: string;
    accentHex: string;
    secondaryHex: string;
    threadHex: string;
  };
  techPack: {
    stitchingSpec: string;
    constructionDetails: string[];
    productionNotes: string;
    bom: BomItem[];
  };
}

const EXAMPLE_BRIEFS = [
  "Create a completely original women's formal blazer with a custom asymmetrical neckline, fitted waist, full sleeves, concealed buttons and a unique lapel construction.",
  'Oversized streetwear utility hoodie with 3-panel hood, dropped shoulders, gusseted cargo pockets, and heavyweight 460 GSM fleece.',
  "Men's tailored double-breasted jacket with sharp peak lapels, structured chest, and tapered trousers.",
  'Contemporary Indian-Western fusion draped gown with pleated pallu shoulder sash and silk jacquard bodice.',
];

export const AiAssistantDrawer: React.FC<AiAssistantDrawerProps> = ({
  open,
  onClose,
  project,
  onUpdate,
  initialModule = 'generate',
  initialPrompt,
}) => {
  const [moduleId, setModuleId] = useState<AiModuleId>(initialModule);
  const [prompt, setPrompt] = useState(initialPrompt || EXAMPLE_BRIEFS[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);
  const [providers, setProviders] = useState<AiProviderInfo[]>([]);
  const [activeProvider, setActiveProvider] = useState<AiProviderInfo | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [selectedModel, setSelectedModel] = useState<string>('gemini-2.5-flash');
  const [customEndpoint, setCustomEndpoint] = useState<string>('http://localhost:11434/v1');
  const [temperature, setTemperature] = useState<number>(0.3);

  useEffect(() => {
    fetch('/api/v1/ai/providers')
      .then((res) => res.json())
      .then((data) => {
        if (data.providers) {
          setProviders(data.providers);
          if (data.active) {
            setActiveProvider(data.active);
            setSelectedModel(data.active.activeModel || data.active.models[0]);
            if (data.active.customEndpoint) {
              setCustomEndpoint(data.active.customEndpoint);
            }
          }
        }
      })
      .catch((err) => console.warn('Failed to load AI providers:', err));
  }, []);

  const handleSelectProvider = async (providerId: string, model?: string) => {
    try {
      const res = await fetch('/api/v1/ai/providers/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId, model: model || selectedModel }),
      });
      const data = await res.json();
      if (data.active) {
        setActiveProvider(data.active);
        setSelectedModel(data.active.activeModel);
      }
    } catch (err) {
      console.warn('Failed to switch AI provider:', err);
    }
  };

  const handleUpdateEndpoint = async () => {
    if (!activeProvider) return;
    try {
      await fetch('/api/v1/ai/providers/endpoint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId: activeProvider.id, endpoint: customEndpoint }),
      });
      setAppliedMsg(`Updated endpoint for ${activeProvider.name}`);
    } catch (err) {
      console.warn('Failed to update endpoint:', err);
    }
  };

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      setPrompt(initialPrompt);
      setModuleId('generate');
    }
  }, [initialPrompt]);

  if (!open) return null;

  async function runAiRequest() {
    setLoading(true);
    setError(null);
    setAppliedMsg(null);
    try {
      let endpoint = '/api/v1/ai/generate-garment';
      let body: Record<string, unknown> = {
        prompt,
        categoryHint: project.techPack.category,
        providerId: activeProvider?.id,
        model: selectedModel,
        temperature,
      };

      if (moduleId === 'concept') {
        endpoint = '/api/v1/ai/concepts';
        body = {
          prompt,
          garmentCategory: project.techPack.category,
          season: project.season,
        };
      } else if (moduleId === 'colour') {
        endpoint = '/api/v1/ai/colourways';
        body = {
          mood: prompt,
          season: project.season,
          baseHex: project.textile.colourways[0]?.baseHex ?? '#2B303A',
        };
      } else if (moduleId === 'textile') {
        endpoint = '/api/v1/ai/textile-suggestions';
        body = {
          garmentType: project.techPack.garmentName,
          targetGsm: 280,
          climate: project.season,
        };
      } else if (moduleId === 'pattern') {
        endpoint = '/api/v1/ai/pattern-analysis';
        body = {
          measurements: project.measurements,
          piecesSummary: project.patterns.map((p) => ({
            code: p.code,
            name: p.name,
            seamAllowanceMm: p.seamAllowanceMm,
            vertexCount: p.points.length,
          })),
          gradingRulesSummary: project.gradingRules.map((r) => ({
            label: r.label,
            L: r.sizeDeltas.L,
            XS: r.sizeDeltas.XS,
          })),
        };
      } else if (moduleId === 'techpack') {
        endpoint = '/api/v1/ai/techpack-assistance';
        body = {
          garmentName: project.techPack.garmentName,
          category: project.techPack.category,
          fabricName: project.textile.designName,
          bomCount: project.techPack.bom.length,
        };
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI gateway.');
    } finally {
      setLoading(false);
    }
  }

  function applyGeneratedGarment(g: GeneratedGarmentPayload) {
    const cwId = `cw-ai-${Date.now()}`;
    const swId = `sw-ai-${Date.now()}`;
    onUpdate((prev) => {
      // Ensure standard layers exist so every AI path renders visibly
      const existingLayerIds = new Set(prev.garmentLayers.map((l) => l.id));
      const extraLayers = [
        { id: 'layer-silhouette', name: 'Primary Silhouette', visible: true, locked: false },
        { id: 'layer-components', name: 'Collars, Sleeves & Panels', visible: true, locked: false },
        { id: 'layer-stitching', name: 'Seams & Topstitching', visible: true, locked: false },
      ].filter((l) => !existingLayerIds.has(l.id));

      return {
        ...prev,
        projectName: g.title || prev.projectName,
        garmentLayers: [...prev.garmentLayers, ...extraLayers],
        garmentPaths: g.garmentPaths.length > 0 ? g.garmentPaths : prev.garmentPaths,
        measurements: g.measurements,
        patterns: g.patternPieces.length > 0 ? g.patternPieces : prev.patterns,
        textile: {
          ...prev.textile,
          designName: g.fabric.name,
          motif: g.fabric.motif,
          repeatType: g.fabric.repeatType,
          activeColourwayId: cwId,
          colourways: [
            {
              id: cwId,
              name: `${g.title} Palette`,
              baseHex: g.fabric.baseHex,
              accentHex: g.fabric.accentHex,
              secondaryHex: g.fabric.secondaryHex,
              threadHex: g.fabric.threadHex,
            },
            ...prev.textile.colourways,
          ],
          activeSwatchId: swId,
          swatches: [
            {
              id: swId,
              name: g.fabric.name,
              fabricType: 'AI Engineered Weave',
              composition: g.fabric.composition,
              weightGsm: g.fabric.weightGsm,
              stretchPct: 2.5,
              drapeStiffness: g.fabric.drapeStiffness,
              roughness: 0.72,
              sheen: 0.35,
            },
            ...prev.textile.swatches,
          ],
        },
        studio3d: {
          ...prev.studio3d,
          silhouette: 'custom-from-patterns',
          mannequinType: g.mannequinType,
        },
        techPack: {
          ...prev.techPack,
          garmentName: g.title,
          category: g.category,
          stitchingSpec: g.techPack.stitchingSpec,
          constructionDetails: g.techPack.constructionDetails,
          productionNotes: g.techPack.productionNotes,
          bom: g.techPack.bom.length > 0 ? g.techPack.bom : prev.techPack.bom,
        },
      };
    });
    setAppliedMsg(
      `Applied "${g.title}" across Garment, Pattern, Textile, 3D Studio, and Tech Pack. Every element is now 100% editable.`,
    );
  }

  function applyColourway(cw: {
    name: string;
    colors: { label: string; hex: string }[];
  }) {
    const hexes = cw.colors.map((c) => (/^#[0-9A-Fa-f]{6}$/.test(c.hex) ? c.hex : '#334155'));
    const nextId = `cw-ai-${Date.now()}`;
    onUpdate((prev) => ({
      ...prev,
      textile: {
        ...prev.textile,
        activeColourwayId: nextId,
        colourways: [
          ...prev.textile.colourways,
          {
            id: nextId,
            name: cw.name,
            baseHex: hexes[0] ?? '#2B303A',
            accentHex: hexes[1] ?? '#64748B',
            secondaryHex: hexes[2] ?? '#CBD5E1',
            threadHex: hexes[3] ?? '#1E293B',
          },
        ],
      },
    }));
    setAppliedMsg(`Applied "${cw.name}" to Textile Studio.`);
  }

  function applyTechPackDraft(tp: {
    stitchingSpec?: string;
    constructionSteps?: string[];
    recommendedBomTrims?: {
      itemType: string;
      description: string;
      quantity: number;
      unit: string;
    }[];
  }) {
    onUpdate((prev) => ({
      ...prev,
      techPack: {
        ...prev.techPack,
        stitchingSpec: tp.stitchingSpec || prev.techPack.stitchingSpec,
        constructionDetails: tp.constructionSteps?.length
          ? [...prev.techPack.constructionDetails, ...tp.constructionSteps]
          : prev.techPack.constructionDetails,
        bom: [
          ...prev.techPack.bom,
          ...(tp.recommendedBomTrims ?? []).map((t, idx) => ({
            id: `bom-ai-${Date.now()}-${idx}`,
            itemType: 'Trim' as const,
            description: t.description,
            supplier: 'Suggested Trim Supplier',
            quantity: t.quantity || 1,
            unit: t.unit || 'pcs',
            unitCost: 1.5,
          })),
        ],
      },
    }));
    setAppliedMsg('Approved AI construction details & trims appended to Tech Pack.');
  }

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-white dark:bg-[#171C28]/95 dark:backdrop-blur-xl border-l border-slate-200 dark:border-white/15 shadow-2xl flex flex-col">
      <div className="px-4 py-3.5 border-b border-slate-200 dark:border-white/12 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#C8A96B]" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F7]">
              SWANSTICHORA AI Fashion Assistant
            </h2>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#A5A9B5]">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-mono text-emerald-400">
                {activeProvider?.name.split(' ')[0] || 'Gemini'} ({selectedModel})
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`p-1.5 rounded-md text-xs flex items-center gap-1 transition-colors ${
              showSettings
                ? 'bg-[#C8A96B]/20 text-[#C8A96B] border border-[#C8A96B]/40'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="Configure AI Provider & Model"
          >
            <Settings2 className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Collapsible Provider Configuration Panel */}
      {showSettings && (
        <div className="p-3.5 bg-black/40 border-b border-white/10 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-[#C8A96B]" />
              Select AI Engine &amp; Provider
            </span>
            <span className="text-[10px] text-white/50">Zero Client API Key Leak</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {providers.map((p) => {
              const isSelected = activeProvider?.id === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => handleSelectProvider(p.id, p.activeModel || p.models[0])}
                  className={`p-2 rounded-lg border text-left transition-all ${
                    isSelected
                      ? 'bg-[#C8A96B]/15 border-[#C8A96B] text-white shadow-sm'
                      : 'bg-white/[0.02] border-white/10 text-white/60 hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[11px] truncate">{p.name.split('(')[0]}</span>
                    {p.isSwanayaDomainTrained && (
                      <span className="text-[9px] px-1 py-0.2 rounded bg-amber-500/20 text-[#C8A96B] border border-amber-500/30">
                        Domain
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-white/40 truncate mt-0.5">{p.activeModel}</div>
                </button>
              );
            })}
          </div>

          {activeProvider && (
            <div className="space-y-2 pt-1 border-t border-white/5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] text-white/70">Model Variant:</label>
                <select
                  value={selectedModel}
                  onChange={(e) => {
                    setSelectedModel(e.target.value);
                    handleSelectProvider(activeProvider.id, e.target.value);
                  }}
                  className="bg-black/60 border border-white/15 text-white rounded px-2 py-1 text-[11px]"
                >
                  {activeProvider.models.map((m) => (
                    <option key={m} value={m} className="bg-[#171C28]">
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              {activeProvider.id === 'openai_compatible' && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-white/70">
                    <span className="flex items-center gap-1">
                      <Globe className="w-3 h-3 text-[#8C9EFF]" /> Endpoint / Local Ollama URL:
                    </span>
                    <button
                      onClick={handleUpdateEndpoint}
                      className="text-[10px] text-[#C8A96B] hover:underline"
                    >
                      Save Endpoint
                    </button>
                  </div>
                  <input
                    type="text"
                    value={customEndpoint}
                    onChange={(e) => setCustomEndpoint(e.target.value)}
                    placeholder="http://localhost:11434/v1"
                    className="w-full bg-black/60 border border-white/15 text-white rounded px-2 py-1 text-[11px] font-mono"
                  />
                </div>
              )}

              <div className="flex items-center justify-between text-[11px]">
                <span className="text-white/70 flex items-center gap-1">
                  <Sliders className="w-3 h-3" /> Temperature:
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.05"
                    value={temperature}
                    onChange={(e) => setTemperature(parseFloat(e.target.value))}
                    className="w-24 accent-[#C8A96B]"
                  />
                  <span className="font-mono text-white/80 w-6 text-right">{temperature}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* AI Module Tabs */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1">
        {(
          [
            ['generate', '00 Design Garment'],
            ['concept', '01 Concept'],
            ['colour', '02 Colour'],
            ['textile', '03 Textile'],
            ['pattern', '04 Pattern Audit'],
            ['techpack', '05 Tech Pack'],
          ] as [AiModuleId, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => {
              setModuleId(id);
              setResult(null);
              setError(null);
              setAppliedMsg(null);
            }}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors ${
              moduleId === id
                ? 'bg-blue-600 text-white border-blue-600'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Prompt / Input */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
          {moduleId === 'generate'
            ? 'Describe Any Original Garment (No Template Required)'
            : moduleId === 'pattern'
              ? 'Pattern & Grading Geometry Check (reads current mm pieces)'
              : moduleId === 'techpack'
                ? 'Tech Pack Context (reads current style & BOM)'
                : 'Design Brief / Direction'}
        </label>
        {moduleId !== 'pattern' && moduleId !== 'techpack' && (
          <>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            {moduleId === 'generate' && (
              <div className="flex flex-wrap gap-1">
                {['Asymmetrical Blazer', 'Cargo Hoodie', 'Mens Jacket', 'Fusion Gown'].map(
                  (label, idx) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setPrompt(EXAMPLE_BRIEFS[idx])}
                      className="px-2 py-0.5 text-[10px] font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-500"
                    >
                      {label}
                    </button>
                  ),
                )}
              </div>
            )}
          </>
        )}
        <button
          onClick={runAiRequest}
          disabled={loading}
          className="w-full flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white rounded-md hover:bg-slate-800 disabled:opacity-60"
        >
          <Send className="w-3.5 h-3.5" />
          {loading
            ? 'Generating Editable CAD Package...'
            : moduleId === 'generate'
              ? 'Generate Full Editable Garment'
              : 'Run Assistant'}
        </button>
      </div>

      {/* Results Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
        {error && (
          <div className="p-3 rounded-md border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>{error}</div>
          </div>
        )}

        {appliedMsg && (
          <div className="p-2.5 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-800 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{appliedMsg}</span>
          </div>
        )}

        {result && moduleId === 'generate' && Boolean(result.generatedGarment) && (
          <div className="p-3.5 rounded-md border border-slate-200 dark:border-slate-800 space-y-3">
            {(() => {
              const g = result.generatedGarment as GeneratedGarmentPayload;
              return (
                <>
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {g.title}
                    </div>
                    <div className="text-[11px] text-blue-600 font-medium">
                      {g.category} · Form: {g.mannequinType}
                    </div>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {g.conceptSummary}
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono bg-slate-50 dark:bg-slate-900/50 p-2.5 rounded border border-slate-200 dark:border-slate-800">
                    <div>Vector Paths: {g.garmentPaths.length}</div>
                    <div>Pattern Pieces: {g.patternPieces.length}</div>
                    <div>Textile: {g.fabric.weightGsm} GSM</div>
                    <div>BOM Lines: {g.techPack.bom.length}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[
                      g.fabric.baseHex,
                      g.fabric.accentHex,
                      g.fabric.secondaryHex,
                      g.fabric.threadHex,
                    ].map((hex, i) => (
                      <div
                        key={i}
                        className="w-6 h-6 rounded border border-slate-300"
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                    <span className="text-[11px] text-slate-500 truncate ml-1">
                      {g.fabric.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => applyGeneratedGarment(g)}
                    className="w-full flex items-center justify-center gap-1.5 py-2.5 bg-blue-600 text-white font-semibold rounded-md hover:bg-blue-700"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Apply Full Editable Garment to Workspace
                  </button>
                </>
              );
            })()}
          </div>
        )}

        {result && moduleId === 'concept' && Boolean(result.concept) && (
          <div className="p-3.5 rounded-md border border-slate-200 dark:border-slate-800 space-y-2">
            {(() => {
              const c = result.concept as {
                title?: string;
                silhouette?: string;
                constructionSummary?: string;
                keyDetails?: string[];
                recommendedFabric?: string;
                estimatedGsm?: number;
              };
              return (
                <>
                  <div className="text-sm font-semibold">{c.title}</div>
                  <div className="text-slate-600 dark:text-slate-300">{c.silhouette}</div>
                  <p className="text-slate-500">{c.constructionSummary}</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-200">
                    {(c.keyDetails ?? []).map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-500">
                    Fabric: {c.recommendedFabric} · ~{c.estimatedGsm} GSM
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {result && moduleId === 'colour' && Array.isArray(result.colourways) && (
          <div className="space-y-3">
            {(
              result.colourways as {
                name: string;
                rationale: string;
                colors: { label: string; hex: string }[];
              }[]
            ).map((cw, idx) => (
              <div
                key={idx}
                className="p-3 rounded-md border border-slate-200 dark:border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{cw.name}</span>
                  <button
                    onClick={() => applyColourway(cw)}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-blue-600 text-white rounded"
                  >
                    <Palette className="w-3 h-3" />
                    Apply to Textile
                  </button>
                </div>
                <p className="text-slate-500">{cw.rationale}</p>
                <div className="grid grid-cols-4 gap-1.5">
                  {cw.colors.map((col, cIdx) => (
                    <div key={cIdx}>
                      <div
                        className="h-8 rounded border border-slate-300"
                        style={{ backgroundColor: col.hex }}
                      />
                      <div className="text-[10px] truncate mt-0.5">{col.label}</div>
                      <div className="text-[10px] font-mono text-slate-400">{col.hex}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {result && moduleId === 'textile' && Array.isArray(result.suggestions) && (
          <div className="space-y-3">
            {(
              result.suggestions as {
                fabricName: string;
                composition: string;
                weightGsm: number;
                repeatType: string;
                stretchPct: number;
                motifIdea: string;
              }[]
            ).map((s, idx) => (
              <div
                key={idx}
                className="p-3 rounded-md border border-slate-200 dark:border-slate-800 space-y-1"
              >
                <div className="font-semibold">{s.fabricName}</div>
                <div className="text-slate-500">{s.composition}</div>
                <div className="font-mono text-[11px] text-blue-600">
                  {s.weightGsm} GSM · {s.repeatType} · Stretch {s.stretchPct}%
                </div>
                <p className="text-slate-600 dark:text-slate-300 pt-1">{s.motifIdea}</p>
              </div>
            ))}
          </div>
        )}

        {result && moduleId === 'pattern' && (
          <div className="space-y-3">
            <div className="p-3 rounded-md border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-1.5 font-semibold mb-1">
                <Scissors className="w-3.5 h-3.5 text-blue-600" />
                Pattern Engineering Diagnostic
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                {String(result.summary ?? '')}
              </p>
            </div>
            {Array.isArray(result.findings) &&
              (
                result.findings as {
                  severity: string;
                  area: string;
                  explanation: string;
                  recommendation: string;
                }[]
              ).map((f, i) => (
                <div
                  key={i}
                  className="p-3 rounded-md border border-slate-200 dark:border-slate-800 space-y-1"
                >
                  <div className="font-semibold">
                    [{f.severity}] {f.area}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{f.explanation}</p>
                  <p className="text-blue-600 font-medium">{f.recommendation}</p>
                </div>
              ))}
          </div>
        )}

        {result && moduleId === 'techpack' && (
          <div className="p-3.5 rounded-md border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="font-semibold">Drafted Production Specification</div>
            <p className="text-slate-600 dark:text-slate-300">
              {String(result.stitchingSpec ?? '')}
            </p>
            {Array.isArray(result.constructionSteps) && (
              <ul className="list-disc pl-4 space-y-1">
                {(result.constructionSteps as string[]).map((st, idx) => (
                  <li key={idx}>{st}</li>
                ))}
              </ul>
            )}
            <button
              onClick={() =>
                applyTechPackDraft(
                  result as {
                    stitchingSpec?: string;
                    constructionSteps?: string[];
                    recommendedBomTrims?: {
                      itemType: string;
                      description: string;
                      quantity: number;
                      unit: string;
                    }[];
                  },
                )
              }
              className="w-full py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700"
            >
              Approve & Append to Tech Pack
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
