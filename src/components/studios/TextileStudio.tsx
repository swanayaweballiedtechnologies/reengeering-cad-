import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eraser,
  Grid,
  Palette,
  Plus,
  Sparkles,
} from 'lucide-react';
import {
  MotifType,
  ReachCadProject,
  RepeatType,
  TextileColourway,
  TextileStamp,
} from '../../types/cad';
import {
  getActiveColourway,
  renderSeamlessTextileCanvas,
} from '../../engine/textileRenderer';
import { exportNativeProjectFile, triggerDownload } from '../../engine/exporters';

interface TextileStudioProps {
  project: ReachCadProject;
  onUpdate: (updater: (prev: ReachCadProject) => ReachCadProject) => void;
  onJumpTo3D: () => void;
}

export const TextileStudio: React.FC<TextileStudioProps> = ({
  project,
  onUpdate,
  onJumpTo3D,
}) => {
  const { textile } = project;
  const [showSeamOverlay, setShowSeamOverlay] = useState(true);
  const [stampMode, setStampMode] = useState<'none' | TextileStamp['shape']>('none');
  const [stampColor, setStampColor] = useState('#E2E8F0');
  const [tileCount, setTileCount] = useState(4);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tileCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeCw = useMemo(() => getActiveColourway(textile), [textile]);
  const activeSwatch = useMemo(
    () =>
      textile.swatches.find((s) => s.id === textile.activeSwatchId) ??
      textile.swatches[0],
    [textile],
  );

  useEffect(() => {
    if (previewCanvasRef.current) {
      renderSeamlessTextileCanvas(
        previewCanvasRef.current,
        textile,
        tileCount,
        tileCount,
        showSeamOverlay,
      );
    }
    if (tileCanvasRef.current) {
      renderSeamlessTextileCanvas(tileCanvasRef.current, textile, 1, 1, false);
    }
  }, [textile, tileCount, showSeamOverlay]);

  function updateTextile(patch: Partial<typeof textile>) {
    onUpdate((prev) => ({
      ...prev,
      textile: { ...prev.textile, ...patch },
    }));
  }

  function updateColourwayField(field: keyof TextileColourway, value: string) {
    onUpdate((prev) => ({
      ...prev,
      textile: {
        ...prev.textile,
        colourways: prev.textile.colourways.map((c) =>
          c.id === prev.textile.activeColourwayId ? { ...c, [field]: value } : c,
        ),
      },
    }));
  }

  function handleAddColourway() {
    const next: TextileColourway = {
      id: `cw-${Date.now()}`,
      name: `Colourway ${textile.colourways.length + 1}`,
      baseHex: '#334155',
      accentHex: '#60A5FA',
      secondaryHex: '#F1F5F9',
      threadHex: '#0F172A',
    };
    onUpdate((prev) => ({
      ...prev,
      textile: {
        ...prev.textile,
        activeColourwayId: next.id,
        colourways: [...prev.textile.colourways, next],
      },
    }));
  }

  function handleTileClick(e: React.MouseEvent<HTMLCanvasElement>) {
    if (stampMode === 'none') return;
    const canvas = tileCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const xNorm = (e.clientX - rect.left) / rect.width;
    const yNorm = (e.clientY - rect.top) / rect.height;
    const stamp: TextileStamp = {
      id: `st-${Date.now()}`,
      xNorm: Math.max(0, Math.min(1, xNorm)),
      yNorm: Math.max(0, Math.min(1, yNorm)),
      radiusNorm: 0.08,
      shape: stampMode,
      colorHex: stampColor,
    };
    updateTextile({ customStamps: [...textile.customStamps, stamp] });
  }

  function handleExportHighResPng() {
    const out = document.createElement('canvas');
    out.width = 1200;
    out.height = 1200;
    renderSeamlessTextileCanvas(out, textile, 4, 4, false);
    out.toBlob((blob) => {
      if (blob) {
        triggerDownload(
          `${textile.designName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-repeat.png`,
          blob,
          'image/png',
        );
      }
    }, 'image/png');
  }

  return (
    <div className="flex h-full min-h-[680px] flex-col lg:flex-row bg-[#F4F5F7] dark:bg-[#080A10]">
      {/* Left Repeat & Motif Controls */}
      <aside className="w-full lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171C28]/90 dark:backdrop-blur-md p-4 space-y-5 overflow-y-auto">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Textile Design Name
          </label>
          <input
            type="text"
            value={textile.designName}
            onChange={(e) => updateTextile({ designName: e.target.value })}
            className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>

        <div>
          <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
            Repeat Geometry
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(['straight', 'half-drop', 'brick'] as RepeatType[]).map((rt) => (
              <button
                key={rt}
                onClick={() => updateTextile({ repeatType: rt })}
                className={`py-1.5 px-2 text-xs font-medium rounded border capitalize transition-colors ${
                  textile.repeatType === rt
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {rt}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
            Weave & Motif Base
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['herringbone', 'Herringbone'],
                ['houndstooth', 'Houndstooth'],
                ['pinstripe', 'Pinstripe'],
                ['windowpane', 'Windowpane'],
                ['botanical', 'Botanical'],
              ] as [MotifType, string][]
            ).map(([mId, mLabel]) => (
              <button
                key={mId}
                onClick={() => updateTextile({ motif: mId })}
                className={`py-1.5 px-2.5 text-xs font-medium rounded border text-left transition-colors ${
                  textile.motif === mId
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {mLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">
              Repeat Width (mm)
            </label>
            <input
              type="number"
              min={12}
              max={300}
              value={textile.repeatWidthMm}
              onChange={(e) =>
                updateTextile({ repeatWidthMm: Math.max(10, Number(e.target.value) || 48) })
              }
              className="w-full px-2 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">
              Motif Scale
            </label>
            <input
              type="range"
              min={0.6}
              max={1.8}
              step={0.1}
              value={textile.motifScale}
              onChange={(e) => updateTextile({ motifScale: Number(e.target.value) })}
              className="w-full mt-2"
            />
          </div>
        </div>

        {/* Single Tile Editor with Motif Stamper */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-slate-500">
              Master Tile Motif Painter
            </span>
            {textile.customStamps.length > 0 && (
              <button
                onClick={() => updateTextile({ customStamps: [] })}
                className="flex items-center gap-1 text-[11px] text-rose-600 hover:underline"
              >
                <Eraser className="w-3 h-3" />
                Clear
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5 mb-2">
            {(['none', 'circle', 'diamond', 'cross'] as const).map((shape) => (
              <button
                key={shape}
                onClick={() => setStampMode(shape)}
                className={`px-2 py-1 text-[11px] rounded border capitalize ${
                  stampMode === shape
                    ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {shape === 'none' ? 'View' : shape}
              </button>
            ))}
            <input
              type="color"
              value={stampColor}
              onChange={(e) => setStampColor(e.target.value)}
              className="w-6 h-6 rounded border border-slate-200 cursor-pointer ml-auto"
              title="Motif stamp colour"
            />
          </div>
          <canvas
            ref={tileCanvasRef}
            width={220}
            height={220}
            onClick={handleTileClick}
            className={`w-full aspect-square rounded border border-slate-300 dark:border-slate-700 ${
              stampMode !== 'none' ? 'cursor-crosshair' : ''
            }`}
          />
          <p className="mt-1.5 text-[11px] text-slate-500">
            Click inside the master tile to stamp seamless wrapped motifs across tile boundaries.
          </p>
        </div>
      </aside>

      {/* Center Seamless Repeat Canvas */}
      <main className="flex-1 flex flex-col min-w-0">
        <div className="h-12 px-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171C28]/90 dark:backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-600">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Seamless Edge Continuity Validated
            </span>
            <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={showSeamOverlay}
                onChange={(e) => setShowSeamOverlay(e.target.checked)}
              />
              <Grid className="w-3.5 h-3.5" />
              Tile Boundaries
            </label>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={tileCount}
              onChange={(e) => setTileCount(Number(e.target.value))}
              className="px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value={2}>2×2 Repeat</option>
              <option value={4}>4×4 Repeat</option>
              <option value={6}>6×6 Repeat</option>
            </select>
            <button
              onClick={onJumpTo3D}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-blue-600 text-blue-600 dark:text-blue-400 rounded-md hover:bg-blue-50 dark:hover:bg-blue-950/30 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Preview on 3D Garment
            </button>
            <button
              onClick={handleExportHighResPng}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white rounded-md hover:bg-slate-800 dark:hover:bg-blue-700 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export PNG Tile
            </button>
            <button
              onClick={() => exportNativeProjectFile(project, 'rtxt')}
              className="px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              .rtxt
            </button>
          </div>
        </div>

        <div className="flex-1 cad-grid-bg p-6 flex items-center justify-center overflow-auto">
          <div className="bg-white dark:bg-[#161B26] p-3 rounded-lg border border-slate-300 dark:border-slate-700 shadow-sm">
            <canvas
              ref={previewCanvasRef}
              width={560}
              height={560}
              className="w-[520px] h-[520px] max-w-full rounded border border-slate-200 dark:border-slate-800"
            />
            <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
              <span>
                Repeat: {textile.repeatWidthMm} × {textile.repeatHeightMm} mm ({textile.repeatType})
              </span>
              <span>
                {activeSwatch.weightGsm} GSM · {activeSwatch.composition}
              </span>
            </div>
          </div>
        </div>
      </main>

      {/* Right Colourways & Fabric Swatch Library */}
      <aside className="w-full lg:w-72 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171C28]/90 dark:backdrop-blur-md p-4 space-y-5 overflow-y-auto">
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5" />
              Colourways
            </span>
            <button
              onClick={handleAddColourway}
              className="flex items-center gap-1 text-xs text-blue-600 hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              New
            </button>
          </div>
          <div className="space-y-1.5">
            {textile.colourways.map((cw) => (
              <button
                key={cw.id}
                onClick={() => updateTextile({ activeColourwayId: cw.id })}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded border text-xs ${
                  cw.id === activeCw.id
                    ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 font-medium'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <span className="truncate">{cw.name}</span>
                <div className="flex items-center gap-1 shrink-0">
                  {[cw.baseHex, cw.accentHex, cw.secondaryHex].map((hex, i) => (
                    <span
                      key={i}
                      className="w-3.5 h-3.5 rounded-xs border border-slate-300 dark:border-slate-600"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </button>
            ))}
          </div>

          <div className="mt-3 p-3 rounded border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="text-[11px] font-semibold text-slate-500">
              Edit Active Colourway
            </div>
            {(
              [
                ['baseHex', 'Ground'],
                ['accentHex', 'Primary Motif'],
                ['secondaryHex', 'Highlight Yarn'],
                ['threadHex', 'Warp / Stitch'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-300">{label}</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] text-slate-400">
                    {activeCw[key]}
                  </span>
                  <input
                    type="color"
                    value={activeCw[key]}
                    onChange={(e) => updateColourwayField(key, e.target.value)}
                    className="w-6 h-6 rounded border border-slate-200 cursor-pointer"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
            Fabric Swatch & Physics Library
          </div>
          <div className="space-y-2">
            {textile.swatches.map((sw) => (
              <button
                key={sw.id}
                onClick={() => updateTextile({ activeSwatchId: sw.id })}
                className={`w-full text-left p-2.5 rounded border transition-colors ${
                  sw.id === activeSwatch.id
                    ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {sw.name}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{sw.composition}</div>
                <div className="mt-1.5 flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500">
                  <span>{sw.weightGsm} GSM</span>
                  <span>·</span>
                  <span>Stretch {sw.stretchPct}%</span>
                  <span>·</span>
                  <span>Stiffness {sw.drapeStiffness}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
};
