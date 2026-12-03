import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Download,
  Grid,
  Move,
  Plus,
  Printer,
  RefreshCw,
  Ruler,
  Scissors,
  Sliders,
  Target,
  Trash2,
} from 'lucide-react';
import {
  BodyMeasurements,
  PatternDart,
  PatternDrillMark,
  PatternNotch,
  PatternPiece,
  PatternPlacementZone,
  ReachCadProject,
  SIZE_ORDER,
  SizeCode,
} from '../../types/cad';
import {
  computeGradedPoints,
  computeMarkerNesting,
  computePerimeterMm,
  computePolygonAreaCm2,
  computeSeamAllowancePolygon,
  convertGarmentPathToPatternPiece,
  generateParametricPieces,
  validatePatternGeometry,
} from '../../engine/geometry';
import { BODY_MEASUREMENT_PROFILES } from '../../engine/initialProject';
import {
  exportNativeProjectFile,
  exportPatternDxfFile,
  exportPatternSheetSvg,
  triggerDownload,
} from '../../engine/exporters';

interface PatternStudioProps {
  project: ReachCadProject;
  onUpdate: (updater: (prev: ReachCadProject) => ReachCadProject) => void;
}

type PatternSubTab = 'drafting' | 'grading' | 'nesting' | 'measurements';

const SIZE_COLORS: Record<SizeCode, string> = {
  XS: '#0891B2',
  S: '#16A34A',
  M: '#1E293B',
  L: '#2563EB',
  XL: '#D97706',
  XXL: '#DC2626',
};

const PLACEMENT_ZONES: { value: PatternPlacementZone; label: string }[] = [
  { value: 'front', label: 'Front Panel' },
  { value: 'back', label: 'Back Panel' },
  { value: 'sleeve', label: 'Sleeve' },
  { value: 'collar', label: 'Collar / Lapel' },
  { value: 'skirt', label: 'Skirt / Lower Drape' },
  { value: 'trouser', label: 'Trouser / Leg' },
  { value: 'hood', label: 'Hood' },
  { value: 'accessory', label: 'Bag / Accessory' },
  { value: 'custom', label: 'Custom Overlay' },
];

export const PatternStudio: React.FC<PatternStudioProps> = ({ project, onUpdate }) => {
  const [subTab, setSubTab] = useState<PatternSubTab>('drafting');
  const [selectedPieceId, setSelectedPieceId] = useState<string>(
    project.patterns[0]?.id ?? '',
  );
  const [activeSize, setActiveSize] = useState<SizeCode>(project.baseSize);
  const [compareSizes, setCompareSizes] = useState<SizeCode[]>(['XS', 'M', 'XL']);
  const [showSeamAllowance, setShowSeamAllowance] = useState(true);
  const [draftingBlank, setDraftingBlank] = useState(false);
  const [draftPointsMm, setDraftPointsMm] = useState<{ xMm: number; yMm: number }[]>([]);
  const [draftName, setDraftName] = useState('Custom Pattern Panel');
  const [draftZone, setDraftZone] = useState<PatternPlacementZone>('front');
  const [selectedConvertPathId, setSelectedConvertPathId] = useState<string>('');
  const [dragState, setDragState] = useState<
    | { mode: 'piece'; pieceId: string; startX: number; startY: number; origX: number; origY: number }
    | { mode: 'vertex'; pieceId: string; pointId: string }
    | null
  >(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const convertibleGarmentPaths = useMemo(
    () => project.garmentPaths.filter((p) => p.nodes.length >= 3),
    [project.garmentPaths],
  );

  const selectedPiece = useMemo(
    () => project.patterns.find((p) => p.id === selectedPieceId) ?? project.patterns[0] ?? null,
    [project.patterns, selectedPieceId],
  );

  const validationChecks = useMemo(
    () => validatePatternGeometry(project.patterns, project.gradingRules, activeSize),
    [project.patterns, project.gradingRules, activeSize],
  );

  const nestingResult = useMemo(
    () =>
      computeMarkerNesting(
        project.patterns,
        project.gradingRules,
        activeSize,
        project.boltWidthMm,
      ),
    [project.patterns, project.gradingRules, activeSize, project.boltWidthMm],
  );

  function toMmCoords(e: React.PointerEvent<SVGElement>): { x: number; y: number } {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 1150,
      y: ((e.clientY - rect.top) / rect.height) * 920,
    };
  }

  function handleCanvasPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (!draftingBlank) return;
    const pt = toMmCoords(e);
    setDraftPointsMm((prev) => [
      ...prev,
      { xMm: Math.round(pt.x), yMm: Math.round(pt.y) },
    ]);
  }

  function handleFinishBlankPiece() {
    if (draftPointsMm.length < 3) return;
    const minX = Math.min(...draftPointsMm.map((p) => p.xMm));
    const minY = Math.min(...draftPointsMm.map((p) => p.yMm));
    const newId = `piece-custom-${Date.now()}`;
    const newPiece: PatternPiece = {
      id: newId,
      name: draftName.trim() || `Custom Piece ${project.patterns.length + 1}`,
      code: `CP-${String(project.patterns.length + 1).padStart(2, '0')}`,
      cutQuantity: 2,
      mirrorOnFold: false,
      seamAllowanceMm: 12,
      grainlineAngleDeg: 0,
      offsetXMm: minX,
      offsetYMm: minY,
      rotationDeg: 0,
      placementZone: draftZone,
      points: draftPointsMm.map((p, idx) => ({
        id: `pt-${Date.now()}-${idx}`,
        label: `P${idx + 1}`,
        xMm: p.xMm - minX,
        yMm: p.yMm - minY,
        gradeRuleId: idx < 2 ? 'neck-width' : 'chest-width',
      })),
      notches: [],
      drillMarks: [],
      darts: [],
    };
    onUpdate((prev) => ({
      ...prev,
      patterns: [...prev.patterns, newPiece],
    }));
    setSelectedPieceId(newId);
    setDraftPointsMm([]);
    setDraftingBlank(false);
  }

  function handleConvertGarmentPath() {
    const targetId = selectedConvertPathId || convertibleGarmentPaths[0]?.id;
    const path = convertibleGarmentPaths.find((p) => p.id === targetId);
    if (!path) return;
    const converted = convertGarmentPathToPatternPiece(path, project.patterns.length);
    onUpdate((prev) => ({
      ...prev,
      patterns: [...prev.patterns, converted],
    }));
    setSelectedPieceId(converted.id);
  }

  function handleDeleteSelectedPiece() {
    if (!selectedPiece) return;
    const targetId = selectedPiece.id;
    const remaining = project.patterns.filter((p) => p.id !== targetId);
    setSelectedPieceId(remaining[0]?.id ?? '');
    onUpdate((prev) => ({
      ...prev,
      patterns: prev.patterns.filter((p) => p.id !== targetId),
    }));
  }

  function handleAddDartToSelected() {
    if (!selectedPiece || selectedPiece.points.length < 3) return;
    const xs = selectedPiece.points.map((p) => p.xMm);
    const ys = selectedPiece.points.map((p) => p.yMm);
    const cx = Math.round((Math.min(...xs) + Math.max(...xs)) / 2);
    const cy = Math.round((Math.min(...ys) + Math.max(...ys)) / 2);
    const dart: PatternDart = {
      id: `dart-${Date.now()}`,
      xMm: cx,
      yMm: cy,
      widthMm: 24,
      depthMm: 90,
      angleDeg: 0,
      label: `Dart ${(selectedPiece.darts?.length ?? 0) + 1}`,
    };
    updateSelectedPiece({ darts: [...(selectedPiece.darts ?? []), dart] });
  }

  function handleAddNotchToSelected() {
    if (!selectedPiece || selectedPiece.points.length < 2) return;
    const edgeIdx = (selectedPiece.notches.length * 2) % selectedPiece.points.length;
    const notch: PatternNotch = {
      id: `n-${Date.now()}`,
      edgeIndex: edgeIdx,
      t: 0.5,
      type: 'single',
    };
    updateSelectedPiece({ notches: [...selectedPiece.notches, notch] });
  }

  function handleAddDrillMarkToSelected() {
    if (!selectedPiece || selectedPiece.points.length < 3) return;
    const xs = selectedPiece.points.map((p) => p.xMm);
    const ys = selectedPiece.points.map((p) => p.yMm);
    const cx = Math.round((Math.min(...xs) + Math.max(...xs)) / 2);
    const cy = Math.round((Math.min(...ys) + Math.max(...ys)) / 2);
    const mark: PatternDrillMark = {
      id: `dm-${Date.now()}`,
      xMm: cx,
      yMm: cy + 25,
      label: `Mark ${selectedPiece.drillMarks.length + 1}`,
    };
    updateSelectedPiece({ drillMarks: [...selectedPiece.drillMarks, mark] });
  }

  function handleAddVertexToSelected() {
    if (!selectedPiece || selectedPiece.points.length < 2) return;
    const pts = [...selectedPiece.points];
    const a = pts[pts.length - 1];
    const b = pts[0];
    pts.push({
      id: `pt-add-${Date.now()}`,
      label: `P${pts.length + 1}`,
      xMm: Math.round((a.xMm + b.xMm) / 2),
      yMm: Math.round((a.yMm + b.yMm) / 2),
      gradeRuleId: 'chest-width',
    });
    updateSelectedPiece({ points: pts });
  }

  function handleCanvasMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!dragState) return;
    const pt = toMmCoords(e);
    if (dragState.mode === 'piece') {
      const dx = pt.x - dragState.startX;
      const dy = pt.y - dragState.startY;
      onUpdate((prev) => ({
        ...prev,
        patterns: prev.patterns.map((p) =>
          p.id === dragState.pieceId
            ? {
                ...p,
                offsetXMm: Math.round(dragState.origX + dx),
                offsetYMm: Math.round(dragState.origY + dy),
              }
            : p,
        ),
      }));
    } else if (dragState.mode === 'vertex') {
      onUpdate((prev) => ({
        ...prev,
        patterns: prev.patterns.map((p) => {
          if (p.id !== dragState.pieceId) return p;
          return {
            ...p,
            points: p.points.map((v) =>
              v.id === dragState.pointId
                ? {
                    ...v,
                    xMm: Math.round(pt.x - p.offsetXMm),
                    yMm: Math.round(pt.y - p.offsetYMm),
                  }
                : v,
            ),
          };
        }),
      }));
    }
  }

  function updateSelectedPiece(patch: Partial<PatternPiece>) {
    if (!selectedPiece) return;
    onUpdate((prev) => ({
      ...prev,
      patterns: prev.patterns.map((p) =>
        p.id === selectedPiece.id ? { ...p, ...patch } : p,
      ),
    }));
  }

  function updateMeasurement(key: keyof BodyMeasurements, value: number) {
    onUpdate((prev) => {
      const nextMeasurements = { ...prev.measurements, [key]: value };
      const standardIds = new Set([
        'piece-front-bodice',
        'piece-back-bodice',
        'piece-top-sleeve',
        'piece-collar',
      ]);
      const isPureParametric =
        prev.patterns.length > 0 && prev.patterns.every((p) => standardIds.has(p.id));
      return {
        ...prev,
        measurements: nextMeasurements,
        patterns: isPureParametric ? generateParametricPieces(nextMeasurements) : prev.patterns,
      };
    });
  }

  function applyCategoryProfile(profileKey: string) {
    const preset = BODY_MEASUREMENT_PROFILES.find((p) => p.key === profileKey);
    if (!preset) return;
    onUpdate((prev) => ({
      ...prev,
      measurements: { ...preset.measurements },
      studio3d: {
        ...prev.studio3d,
        mannequinType: preset.mannequinType,
      },
    }));
  }

  function toggleCompareSize(size: SizeCode) {
    setCompareSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size],
    );
  }

  function updateGradeRuleDelta(
    ruleId: string,
    size: SizeCode,
    axis: 'dx' | 'dy',
    value: number,
  ) {
    onUpdate((prev) => ({
      ...prev,
      gradingRules: prev.gradingRules.map((r) =>
        r.ruleId === ruleId
          ? {
              ...r,
              sizeDeltas: {
                ...r.sizeDeltas,
                [size]: { ...r.sizeDeltas[size], [axis]: value },
              },
            }
          : r,
      ),
    }));
  }

  function handleExportSvg() {
    const svg = exportPatternSheetSvg(project, activeSize);
    triggerDownload(
      `${project.projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${activeSize}-pattern.svg`,
      svg,
      'image/svg+xml',
    );
  }

  return (
    <div className="flex h-full min-h-[680px] flex-col bg-[#F4F5F7] dark:bg-[#080A10]">
      {/* Studio Sub-Toolbar */}
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171C28]/90 dark:backdrop-blur-md flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {(
            [
              ['drafting', 'Drafting & Pieces', Scissors],
              ['grading', 'Grading & Size Comparison', Grid],
              ['nesting', 'Marker Nesting', Move],
              ['measurements', 'Measurements & Validation', Ruler],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setSubTab(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-500">Active Size:</span>
            <select
              value={activeSize}
              onChange={(e) => setActiveSize(e.target.value as SizeCode)}
              className="px-2 py-1 text-xs font-mono font-semibold rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {SIZE_ORDER.map((s) => (
                <option key={s} value={s}>
                  {s} {s === project.baseSize ? '(Base)' : ''}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={() => exportPatternDxfFile(project, activeSize)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export DXF
          </button>
          <button
            onClick={handleExportSvg}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            1:1 SVG
          </button>
          <button
            onClick={() => exportNativeProjectFile(project, 'rpat')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white rounded-md hover:bg-slate-800 dark:hover:bg-blue-700 whitespace-nowrap"
          >
            Save .rpat
          </button>
        </div>
      </div>

      {/* Sub-tab 1: Drafting & Pattern Piece Editor */}
      {subTab === 'drafting' && (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0">
          {/* Pieces List & From-Scratch Creation */}
          <aside className="w-full lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171C28]/90 dark:backdrop-blur-md p-3 overflow-y-auto space-y-3">
            {/* Blank Custom Drafting & Garment Conversion */}
            <div className="p-2.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-2">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Create Pattern Pieces From Scratch
              </div>
              {!draftingBlank ? (
                <button
                  type="button"
                  onClick={() => {
                    setDraftingBlank(true);
                    setDraftPointsMm([]);
                  }}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Draft Blank Piece on Canvas
                </button>
              ) : (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Piece name..."
                    className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                  <select
                    value={draftZone}
                    onChange={(e) => setDraftZone(e.target.value as PatternPlacementZone)}
                    className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {PLACEMENT_ZONES.map((z) => (
                      <option key={z.value} value={z.value}>
                        3D Zone: {z.label}
                      </option>
                    ))}
                  </select>
                  <div className="text-[11px] text-slate-500">
                    Click points on millimeter table ({draftPointsMm.length} pts).
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={draftPointsMm.length < 3}
                      onClick={handleFinishBlankPiece}
                      className="flex-1 px-2 py-1 text-xs font-medium bg-emerald-600 text-white rounded disabled:opacity-40"
                    >
                      Finish ({draftPointsMm.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftingBlank(false);
                        setDraftPointsMm([]);
                      }}
                      className="px-2 py-1 text-xs border border-slate-300 dark:border-slate-700 rounded"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {convertibleGarmentPaths.length > 0 && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="text-[11px] text-slate-500">
                    Convert Garment Flat Path:
                  </div>
                  <div className="flex gap-1">
                    <select
                      value={selectedConvertPathId || convertibleGarmentPaths[0].id}
                      onChange={(e) => setSelectedConvertPathId(e.target.value)}
                      className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {convertibleGarmentPaths.map((gp) => (
                        <option key={gp.id} value={gp.id}>
                          {gp.name} ({gp.view})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleConvertGarmentPath}
                      title="Convert Garment Path to Millimeter Pattern"
                      className="px-2 py-1 text-xs font-medium bg-slate-900 dark:bg-slate-700 text-white rounded hover:bg-slate-800 shrink-0 flex items-center gap-1"
                    >
                      <ArrowRightLeft className="w-3 h-3" />
                      Convert
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500">
                  Pattern Pieces ({project.patterns.length})
                </span>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showSeamAllowance}
                    onChange={(e) => setShowSeamAllowance(e.target.checked)}
                  />
                  Seam Allow.
                </label>
              </div>
              {project.patterns.length === 0 ? (
                <div className="text-[11px] text-slate-500 p-2.5 rounded border border-dashed border-slate-200 dark:border-slate-700">
                  No pattern pieces yet. Draft a blank piece on the table or convert from Garment Studio.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {project.patterns.map((piece) => {
                    const pts = computeGradedPoints(piece, project.gradingRules, activeSize).map(
                      (pt) => ({ x: pt.xMm, y: pt.yMm }),
                    );
                    const area = computePolygonAreaCm2(pts);
                    const perim = computePerimeterMm(pts);
                    return (
                      <button
                        key={piece.id}
                        onClick={() => setSelectedPieceId(piece.id)}
                        className={`w-full text-left p-2.5 rounded-md border transition-colors ${
                          selectedPiece?.id === piece.id
                            ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {piece.code} · {piece.name}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[11px] font-mono text-slate-500 tabular-nums">
                          <span>Cut ×{piece.cutQuantity}</span>
                          <span>·</span>
                          <span>{area} cm²</span>
                          <span>·</span>
                          <span>{perim} mm</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => {
                  const generated = generateParametricPieces(project.measurements);
                  setSelectedPieceId(generated[0]?.id ?? '');
                  onUpdate((prev) => ({
                    ...prev,
                    patterns: generateParametricPieces(prev.measurements),
                  }));
                }}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Generate Parametric Sloper
              </button>
            </div>
          </aside>

          {/* Millimeter Cutting Table Viewport */}
          <main className="flex-1 cad-grid-bg p-4 overflow-auto flex flex-col items-center justify-center">
            {project.patterns.length === 0 && !draftingBlank && (
              <div className="mb-3 px-4 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white/95 dark:bg-[#171C28]/90 dark:backdrop-blur-md text-xs text-slate-600 dark:text-[#A5A9B5] shadow-xs max-w-xl text-center">
                <span className="font-semibold text-slate-900 dark:text-white">
                  Blank Pattern Table
                </span>{' '}
                — Click <span className="font-medium">Draft Blank Piece on Canvas</span> to plot custom millimeter vertices, convert closed silhouettes from Garment Studio, or generate a parametric sloper block.
              </div>
            )}
            <div className="bg-white dark:bg-[#161B26] border border-slate-300 dark:border-slate-700 rounded-sm shadow-sm w-full max-w-[980px]">
              <svg
                ref={svgRef}
                viewBox="0 0 1150 920"
                className={`w-full h-auto select-none ${draftingBlank ? 'cursor-crosshair' : ''}`}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasMove}
                onPointerUp={() => setDragState(null)}
                onPointerLeave={() => setDragState(null)}
              >
                {/* Millimeter grid markings */}
                {[200, 400, 600, 800, 1000].map((x) => (
                  <g key={`gx-${x}`}>
                    <line
                      x1={x}
                      y1={0}
                      x2={x}
                      y2={920}
                      stroke="#E2E8F0"
                      strokeOpacity={0.5}
                      strokeWidth={1}
                    />
                    <text x={x + 4} y={16} fontSize={11} fill="#94A3B8" fontFamily="monospace">
                      {x}mm
                    </text>
                  </g>
                ))}
                {[200, 400, 600, 800].map((y) => (
                  <g key={`gy-${y}`}>
                    <line
                      x1={0}
                      y1={y}
                      x2={1150}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeOpacity={0.5}
                      strokeWidth={1}
                    />
                    <text x={6} y={y - 4} fontSize={11} fill="#94A3B8" fontFamily="monospace">
                      {y}mm
                    </text>
                  </g>
                ))}

                {project.patterns.map((piece) => {
                  if (piece.points.length < 3) return null;
                  const isSelected = piece.id === selectedPiece?.id;
                  const graded = computeGradedPoints(
                    piece,
                    project.gradingRules,
                    activeSize,
                  ).map((pt) => ({
                    ...pt,
                    x: pt.xMm + piece.offsetXMm,
                    y: pt.yMm + piece.offsetYMm,
                  }));

                  const seamPoly = showSeamAllowance
                    ? computeSeamAllowancePolygon(graded, piece.seamAllowanceMm)
                    : [];

                  const polyStr = graded.map((p) => `${p.x},${p.y}`).join(' ');
                  const seamStr = seamPoly.map((p) => `${p.x},${p.y}`).join(' ');
                  const cx = graded.reduce((s, p) => s + p.x, 0) / graded.length;
                  const cy = graded.reduce((s, p) => s + p.y, 0) / graded.length;

                  const rad = (piece.grainlineAngleDeg * Math.PI) / 180;
                  const gx = Math.sin(rad) * 60;
                  const gy = Math.cos(rad) * 60;

                  return (
                    <g
                      key={piece.id}
                      transform={
                        piece.rotationDeg ? `rotate(${piece.rotationDeg} ${cx} ${cy})` : undefined
                      }
                    >
                      {showSeamAllowance && seamPoly.length > 2 && (
                        <polygon
                          points={seamStr}
                          fill="none"
                          stroke={isSelected ? '#3B82F6' : '#94A3B8'}
                          strokeWidth={1.3}
                          strokeDasharray="6 4"
                        />
                      )}
                      <polygon
                        points={polyStr}
                        fill={
                          isSelected
                            ? 'rgba(37, 99, 235, 0.09)'
                            : 'rgba(148, 163, 184, 0.08)'
                        }
                        stroke={isSelected ? '#2563EB' : '#1E293B'}
                        strokeWidth={isSelected ? 2.2 : 1.6}
                        className="cursor-move"
                        onPointerDown={(e) => {
                          if (draftingBlank) return;
                          e.stopPropagation();
                          setSelectedPieceId(piece.id);
                          const pt = toMmCoords(e);
                          setDragState({
                            mode: 'piece',
                            pieceId: piece.id,
                            startX: pt.x,
                            startY: pt.y,
                            origX: piece.offsetXMm,
                            origY: piece.offsetYMm,
                          });
                        }}
                      />

                      {/* Grainline Annotation */}
                      <g stroke="#475569" strokeWidth={1.3}>
                        <line x1={cx - gx} y1={cy - gy} x2={cx + gx} y2={cy + gy} />
                        <circle cx={cx - gx} cy={cy - gy} r={2.5} fill="#475569" />
                        <circle cx={cx + gx} cy={cy + gy} r={2.5} fill="#475569" />
                      </g>

                      {/* Darts */}
                      {(piece.darts ?? []).map((dart) => {
                        const dx = dart.xMm + piece.offsetXMm;
                        const dy = dart.yMm + piece.offsetYMm;
                        const hw = dart.widthMm / 2;
                        const halfD = dart.depthMm / 2;
                        return (
                          <g key={dart.id} stroke="#7C3AED" strokeWidth={1.4} fill="none">
                            <polygon
                              points={`${dx - hw},${dy - halfD} ${dx},${dy + halfD} ${dx + hw},${dy - halfD}`}
                              fill="rgba(124, 58, 237, 0.08)"
                            />
                            <line
                              x1={dx}
                              y1={dy - halfD}
                              x2={dx}
                              y2={dy + halfD}
                              strokeDasharray="3 2"
                            />
                          </g>
                        );
                      })}

                      {/* Notches */}
                      {piece.notches.map((notch) => {
                        const a = graded[notch.edgeIndex];
                        const b = graded[(notch.edgeIndex + 1) % graded.length];
                        if (!a || !b) return null;
                        const nx = a.x + (b.x - a.x) * notch.t;
                        const ny = a.y + (b.y - a.y) * notch.t;
                        const ex = b.x - a.x;
                        const ey = b.y - a.y;
                        const len = Math.hypot(ex, ey) || 1;
                        const px = (-ey / len) * 9;
                        const py = (ex / len) * 9;
                        return (
                          <line
                            key={notch.id}
                            x1={nx}
                            y1={ny}
                            x2={nx + px}
                            y2={ny + py}
                            stroke="#DC2626"
                            strokeWidth={2}
                          />
                        );
                      })}

                      {/* Drill Marks */}
                      {piece.drillMarks.map((dm) => (
                        <g key={dm.id}>
                          <circle
                            cx={dm.xMm + piece.offsetXMm}
                            cy={dm.yMm + piece.offsetYMm}
                            r={4}
                            fill="none"
                            stroke="#D97706"
                            strokeWidth={1.6}
                          />
                          <circle
                            cx={dm.xMm + piece.offsetXMm}
                            cy={dm.yMm + piece.offsetYMm}
                            r={1.5}
                            fill="#D97706"
                          />
                        </g>
                      ))}

                      {/* Piece Label */}
                      <text
                        x={cx}
                        y={cy - 10}
                        textAnchor="middle"
                        fontSize={13}
                        fontWeight={700}
                        fill="#0F172A"
                        className="pointer-events-none"
                      >
                        {piece.code} · {piece.name}
                      </text>
                      <text
                        x={cx}
                        y={cy + 8}
                        textAnchor="middle"
                        fontSize={11}
                        fontFamily="monospace"
                        fill="#475569"
                        className="pointer-events-none"
                      >
                        Size {activeSize} · SA {piece.seamAllowanceMm}mm · Cut ×{piece.cutQuantity}
                      </text>

                      {/* Editable Vertices on Selected Piece */}
                      {isSelected &&
                        !draftingBlank &&
                        graded.map((v) => (
                          <g key={v.id}>
                            <circle
                              cx={v.x}
                              cy={v.y}
                              r={6}
                              fill="#2563EB"
                              stroke="#FFFFFF"
                              strokeWidth={2}
                              className="cursor-grab"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                setDragState({
                                  mode: 'vertex',
                                  pieceId: piece.id,
                                  pointId: v.id,
                                });
                              }}
                            />
                            <text
                              x={v.x + 8}
                              y={v.y - 6}
                              fontSize={10}
                              fontFamily="monospace"
                              fill="#1D4ED8"
                              className="pointer-events-none"
                            >
                              {v.label}
                            </text>
                          </g>
                        ))}
                    </g>
                  );
                })}

                {/* Active Blank Piece Draft Polygon */}
                {draftingBlank && draftPointsMm.length > 0 && (
                  <g>
                    <polyline
                      points={draftPointsMm.map((p) => `${p.xMm},${p.yMm}`).join(' ')}
                      fill="rgba(37, 99, 235, 0.08)"
                      stroke="#2563EB"
                      strokeWidth={2}
                      strokeDasharray="5 4"
                    />
                    {draftPointsMm.map((p, idx) => (
                      <circle
                        key={`dp-${idx}`}
                        cx={p.xMm}
                        cy={p.yMm}
                        r={5}
                        fill="#2563EB"
                        stroke="#FFFFFF"
                        strokeWidth={1.5}
                      />
                    ))}
                  </g>
                )}
              </svg>
            </div>
          </main>

          {/* Piece Properties Inspector */}
          {selectedPiece && (
            <aside className="w-full lg:w-72 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171C28]/90 dark:backdrop-blur-md p-4 space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <Sliders className="w-3.5 h-3.5" />
                  Piece Parameters ({selectedPiece.code})
                </div>
                <button
                  type="button"
                  onClick={handleDeleteSelectedPiece}
                  title="Delete Pattern Piece"
                  className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Piece Name</label>
                <input
                  type="text"
                  value={selectedPiece.name}
                  onChange={(e) => updateSelectedPiece({ name: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  3D Placement Zone
                </label>
                <select
                  value={selectedPiece.placementZone ?? 'custom'}
                  onChange={(e) =>
                    updateSelectedPiece({
                      placementZone: e.target.value as PatternPlacementZone,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {PLACEMENT_ZONES.map((z) => (
                    <option key={z.value} value={z.value}>
                      {z.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Seam Allowance (mm)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    value={selectedPiece.seamAllowanceMm}
                    onChange={(e) =>
                      updateSelectedPiece({ seamAllowanceMm: Number(e.target.value) || 0 })
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Cut Quantity</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={selectedPiece.cutQuantity}
                    onChange={(e) =>
                      updateSelectedPiece({
                        cutQuantity: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Grainline Angle ({selectedPiece.grainlineAngleDeg}°)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={90}
                    step={15}
                    value={selectedPiece.grainlineAngleDeg}
                    onChange={(e) =>
                      updateSelectedPiece({ grainlineAngleDeg: Number(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Piece Rotation ({selectedPiece.rotationDeg}°)
                  </label>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={5}
                    value={selectedPiece.rotationDeg}
                    onChange={(e) =>
                      updateSelectedPiece({ rotationDeg: Number(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>
              </div>

              {/* Darts, Notches, Drill Marks & Vertices */}
              <div className="p-2.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-2">
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Engineering Features
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleAddDartToSelected}
                    className="flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-500"
                  >
                    <Plus className="w-3 h-3" />
                    Dart ({selectedPiece.darts?.length ?? 0})
                  </button>
                  <button
                    type="button"
                    onClick={handleAddNotchToSelected}
                    className="flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-500"
                  >
                    <Plus className="w-3 h-3" />
                    Notch ({selectedPiece.notches.length})
                  </button>
                  <button
                    type="button"
                    onClick={handleAddDrillMarkToSelected}
                    className="flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-500"
                  >
                    <Target className="w-3 h-3" />
                    Drill ({selectedPiece.drillMarks.length})
                  </button>
                  <button
                    type="button"
                    onClick={handleAddVertexToSelected}
                    className="flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-500"
                  >
                    <Plus className="w-3 h-3" />
                    Vertex
                  </button>
                </div>
                {(selectedPiece.darts?.length ?? 0) > 0 && (
                  <div className="space-y-1 pt-1">
                    {(selectedPiece.darts ?? []).map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between text-[11px] px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                      >
                        <span>
                          {d.label} ({d.widthMm}×{d.depthMm}mm)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedPiece({
                              darts: (selectedPiece.darts ?? []).filter((x) => x.id !== d.id),
                            })
                          }
                          className="text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                <div className="text-[11px] font-semibold text-slate-500 mb-2">
                  Canonical Vertices ({activeSize}, mm)
                </div>
                <div className="space-y-1 max-h-44 overflow-y-auto text-[11px] font-mono tabular-nums">
                  {computeGradedPoints(selectedPiece, project.gradingRules, activeSize).map(
                    (pt) => (
                      <div
                        key={pt.id}
                        className="flex items-center justify-between px-2 py-1 rounded bg-slate-50 dark:bg-slate-800/50"
                      >
                        <span className="truncate font-sans text-slate-700 dark:text-slate-300">
                          {pt.label}
                        </span>
                        <span className="text-slate-500">
                          {pt.xMm.toFixed(0)}, {pt.yMm.toFixed(0)}
                        </span>
                      </div>
                    ),
                  )}
                </div>
              </div>
            </aside>
          )}
        </div>
      )}

      {/* Sub-tab 2: Advanced Pattern Grading & Size Comparison */}
      {subTab === 'grading' && (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0">
          <div className="flex-1 p-5 overflow-auto">
            <div className="bg-white dark:bg-[#161B26] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Nested Size Comparison — {selectedPiece?.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Overlaying explicit X/Y graded outlines in millimetres (Base: {project.baseSize})
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {SIZE_ORDER.map((sz) => {
                    const active = compareSizes.includes(sz);
                    return (
                      <button
                        key={sz}
                        onClick={() => toggleCompareSize(sz)}
                        className={`px-2.5 py-1 text-xs font-mono font-semibold rounded border transition-colors ${
                          active
                            ? 'text-white'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                        }`}
                        style={
                          active
                            ? { backgroundColor: SIZE_COLORS[sz], borderColor: SIZE_COLORS[sz] }
                            : undefined
                        }
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedPiece && (
                <div className="cad-grid-bg border border-slate-200 dark:border-slate-700 rounded p-4 flex justify-center">
                  <svg viewBox="-120 -60 560 760" className="w-full max-w-[540px] h-[520px]">
                    {SIZE_ORDER.filter((s) => compareSizes.includes(s)).map((sz) => {
                      const pts = computeGradedPoints(
                        selectedPiece,
                        project.gradingRules,
                        sz,
                      );
                      const pStr = pts.map((p) => `${p.xMm},${p.yMm}`).join(' ');
                      return (
                        <g key={sz}>
                          <polygon
                            points={pStr}
                            fill="none"
                            stroke={SIZE_COLORS[sz]}
                            strokeWidth={sz === project.baseSize ? 2.4 : 1.6}
                          />
                          {pts.map((pt) => (
                            <circle
                              key={`${sz}-${pt.id}`}
                              cx={pt.xMm}
                              cy={pt.yMm}
                              r={2.5}
                              fill={SIZE_COLORS[sz]}
                            />
                          ))}
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}
            </div>
          </div>

          {/* Explicit X/Y Grading Rule Table */}
          <aside className="w-full lg:w-[460px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171C28]/90 dark:backdrop-blur-md p-4 overflow-y-auto">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Point-Specific X / Y Grading Rules (mm)
            </h3>
            <p className="text-[11px] text-slate-500 mb-3">
              Edit deltas from base size {project.baseSize}. Changes update all graded outlines and DXF exports immediately.
            </p>
            <div className="space-y-3">
              {project.gradingRules.map((rule) => (
                <div
                  key={rule.ruleId}
                  className="p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40"
                >
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 mb-2">
                    {rule.label}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {SIZE_ORDER.map((sz) => (
                      <div key={sz} className="text-[11px]">
                        <div className="font-mono font-semibold text-slate-500 mb-0.5">{sz}</div>
                        <div className="flex gap-1">
                          <input
                            type="number"
                            value={rule.sizeDeltas[sz].dx}
                            onChange={(e) =>
                              updateGradeRuleDelta(rule.ruleId, sz, 'dx', Number(e.target.value))
                            }
                            aria-label={`${rule.label} ${sz} X`}
                            className="w-1/2 px-1.5 py-1 font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                          <input
                            type="number"
                            value={rule.sizeDeltas[sz].dy}
                            onChange={(e) =>
                              updateGradeRuleDelta(rule.ruleId, sz, 'dy', Number(e.target.value))
                            }
                            aria-label={`${rule.label} ${sz} Y`}
                            className="w-1/2 px-1.5 py-1 font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* Sub-tab 3: Marker Nesting Workspace */}
      {subTab === 'nesting' && (
        <div className="flex-1 p-5 overflow-auto space-y-4">
          <div className="bg-white dark:bg-[#171C28]/90 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <div className="text-[11px] text-slate-500">Fabric Utilization</div>
                <div className="text-xl font-semibold font-mono tabular-nums text-emerald-600">
                  {nestingResult.utilizationPct}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Marker Length</div>
                <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                  {(nestingResult.markerLengthMm / 1000).toFixed(2)} m
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Total Net + SA Area</div>
                <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                  {(nestingResult.totalPieceAreaCm2 / 10000).toFixed(2)} m²
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Bolt Width (mm):
              </label>
              <input
                type="number"
                min={900}
                max={2200}
                step={50}
                value={project.boltWidthMm}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    boltWidthMm: Math.max(900, Number(e.target.value) || 1500),
                  }))
                }
                className="w-24 px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="bg-white dark:bg-[#161B26] border border-slate-200 dark:border-slate-800 rounded-lg p-4 overflow-x-auto">
            <svg
              viewBox={`0 0 ${nestingResult.markerLengthMm} ${nestingResult.boltWidthMm}`}
              className="w-full min-w-[780px] h-[380px] border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60"
            >
              {nestingResult.placements.map((pl) => {
                const pts = pl.points
                  .map((p) => `${p.x + pl.xMm},${p.y + pl.yMm}`)
                  .join(' ');
                return (
                  <g key={`${pl.pieceId}-${pl.copyIndex}`}>
                    <polygon
                      points={pts}
                      fill="rgba(37, 99, 235, 0.14)"
                      stroke="#1D4ED8"
                      strokeWidth={4}
                    />
                    <text
                      x={pl.xMm + pl.widthMm / 2}
                      y={pl.yMm + pl.heightMm / 2}
                      textAnchor="middle"
                      fontSize={36}
                      fontWeight={700}
                      fill="#0F172A"
                    >
                      {pl.code} #{pl.copyIndex}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}

      {/* Sub-tab 4: Measurements & Validation */}
      {subTab === 'measurements' && (
        <div className="flex-1 p-5 overflow-auto grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white dark:bg-[#171C28]/90 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Body &amp; Category Measurement Profile (mm)
                </h3>
                <p className="text-xs text-slate-500">
                  Switch fit categories for Women, Men, Children, Sportswear, Streetwear, Traditional, or Accessories.
                </p>
              </div>
              <select
                value={
                  BODY_MEASUREMENT_PROFILES.find(
                    (p) => p.measurements.profileName === project.measurements.profileName,
                  )?.key ?? ''
                }
                onChange={(e) => applyCategoryProfile(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                <option value="" disabled>
                  Select Fit Category...
                </option>
                {BODY_MEASUREMENT_PROFILES.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {(
                [
                  ['chestMm', 'Chest / Bust Circumference', 550, 1350],
                  ['waistMm', 'Waist Circumference', 480, 1200],
                  ['hipMm', 'Hip Circumference', 600, 1400],
                  ['shoulderWidthMm', 'Shoulder Width', 280, 560],
                  ['backLengthMm', 'Center Back Length', 260, 540],
                  ['sleeveLengthMm', 'Sleeve Length', 380, 720],
                  ['armholeDepthMm', 'Armhole Depth', 140, 290],
                  ['easeMm', 'Garment Design Ease', 0, 240],
                ] as const
              ).map(([field, label, min, max]) => (
                <div key={field} className="p-3 rounded border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {label}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-blue-600">
                      {project.measurements[field]} mm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={5}
                    value={project.measurements[field]}
                    onChange={(e) => updateMeasurement(field, Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-[#171C28]/90 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
              Pattern Geometry Validation Report ({activeSize})
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Automated seam-matching and armhole ease checks computed from millimeter geometry.
            </p>
            <div className="space-y-3">
              {validationChecks.map((chk) => (
                <div
                  key={chk.id}
                  className="p-3.5 rounded-md border border-slate-200 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {chk.label}
                    </span>
                    <span
                      className={`flex items-center gap-1 text-xs font-medium ${
                        chk.status === 'pass' ? 'text-emerald-600' : 'text-amber-600'
                      }`}
                    >
                      {chk.status === 'pass' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      {chk.status === 'pass' ? 'Pass' : 'Review'}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 mb-1">
                    <span>Source: {chk.frontOrSourceMm} mm</span>
                    <span>Target: {chk.backOrTargetMm} mm</span>
                    <span>Delta: {chk.deltaMm > 0 ? `+${chk.deltaMm}` : chk.deltaMm} mm</span>
                  </div>
                  <div className="text-xs text-slate-500">{chk.note}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
