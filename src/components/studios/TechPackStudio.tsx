import React, { useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  BomItem,
  ReachCadProject,
  SIZE_ORDER,
  TechPackData,
} from '../../types/cad';
import {
  buildVectorPathD,
  exportNativeProjectFile,
  exportTechPackCsv,
} from '../../engine/exporters';
import { getActiveColourway } from '../../engine/textileRenderer';

interface TechPackStudioProps {
  project: ReachCadProject;
  onUpdate: (updater: (prev: ReachCadProject) => ReachCadProject) => void;
}

export const TechPackStudio: React.FC<TechPackStudioProps> = ({
  project,
  onUpdate,
}) => {
  const { techPack, measurements, textile } = project;
  const [newDetail, setNewDetail] = useState('');

  const visibleLayerIds = useMemo(
    () => new Set(project.garmentLayers.filter((l) => l.visible).map((l) => l.id)),
    [project.garmentLayers],
  );

  const activeCw = useMemo(() => getActiveColourway(textile), [textile]);
  const activeSwatch = useMemo(
    () =>
      textile.swatches.find((s) => s.id === textile.activeSwatchId) ??
      textile.swatches[0],
    [textile],
  );

  const totalBomCost = useMemo(
    () =>
      techPack.bom.reduce((sum, item) => sum + item.quantity * item.unitCost, 0),
    [techPack.bom],
  );

  const sizeChartRows = useMemo(() => {
    const baseIdx = SIZE_ORDER.indexOf(project.baseSize);
    const defs: { code: string; label: string; baseMm: number; step: number }[] = [
      { code: 'POM-01', label: 'Chest / Bust Circumference', baseMm: measurements.chestMm, step: 40 },
      { code: 'POM-02', label: 'Waist Circumference', baseMm: measurements.waistMm, step: 38 },
      { code: 'POM-03', label: 'Hip Circumference', baseMm: measurements.hipMm, step: 40 },
      { code: 'POM-04', label: 'Shoulder Width', baseMm: measurements.shoulderWidthMm, step: 14 },
      { code: 'POM-05', label: 'Center Back Length', baseMm: measurements.backLengthMm, step: 12 },
      { code: 'POM-06', label: 'Sleeve Length', baseMm: measurements.sleeveLengthMm, step: 10 },
      { code: 'POM-07', label: 'Armhole Depth', baseMm: measurements.armholeDepthMm, step: 6 },
    ];
    return defs.map((d) => ({
      ...d,
      values: SIZE_ORDER.map((_, idx) => d.baseMm + (idx - baseIdx) * d.step),
    }));
  }, [measurements, project.baseSize]);

  function updateTechPack(patch: Partial<TechPackData>) {
    onUpdate((prev) => ({
      ...prev,
      techPack: { ...prev.techPack, ...patch },
    }));
  }

  function updateBomRow(id: string, patch: Partial<BomItem>) {
    updateTechPack({
      bom: techPack.bom.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    });
  }

  function addBomRow() {
    const item: BomItem = {
      id: `bom-${Date.now()}`,
      itemType: 'Trim',
      description: 'Woven Care & Size Label',
      supplier: 'Studio Label Mill',
      quantity: 1,
      unit: 'pcs',
      unitCost: 0.45,
    };
    updateTechPack({ bom: [...techPack.bom, item] });
  }

  function removeBomRow(id: string) {
    updateTechPack({ bom: techPack.bom.filter((b) => b.id !== id) });
  }

  function addConstructionStep() {
    if (!newDetail.trim()) return;
    updateTechPack({
      constructionDetails: [...techPack.constructionDetails, newDetail.trim()],
    });
    setNewDetail('');
  }

  const renderFlatPreview = (view: 'front' | 'back') => {
    const paths = project.garmentPaths.filter(
      (p) => p.view === view && visibleLayerIds.has(p.layerId),
    );
    return (
      <svg viewBox="110 40 380 460" className="w-full h-56 bg-slate-50 dark:bg-slate-900/50 rounded border border-slate-200 dark:border-slate-800">
        {paths.map((p) => {
          const dash =
            p.lineStyle === 'topstitch'
              ? '4 3'
              : p.lineStyle === 'overlock'
                ? '2 2'
                : undefined;
          return (
            <g key={p.id}>
              {p.mirrored && (
                <path
                  d={buildVectorPathD(p.nodes, p.closed, 300)}
                  fill={p.fillColor}
                  stroke={p.strokeColor}
                  strokeWidth={p.strokeWidth}
                  strokeDasharray={dash}
                />
              )}
              <path
                d={buildVectorPathD(p.nodes, p.closed)}
                fill={p.fillColor}
                stroke={p.strokeColor}
                strokeWidth={p.strokeWidth}
                strokeDasharray={dash}
              />
            </g>
          );
        })}
      </svg>
    );
  };

  return (
    <div className="h-full overflow-y-auto bg-[#F4F5F7] dark:bg-[#080A10] p-5">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Top Action Bar */}
        <div className="no-print bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Manufacturing Tech Pack — {techPack.styleCode}
            </h2>
            <p className="text-xs text-slate-500">
              {techPack.garmentName} · {techPack.revision} · {techPack.status}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => exportTechPackCsv(project)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              onClick={() => exportNativeProjectFile(project, 'rtech')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Save .rtech
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white rounded-md hover:bg-slate-800 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
          </div>
        </div>

        {/* Section 1 & 2: Garment Overview + Live Front/Back Technical Flats */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
            <h3 className="text-xs font-semibold text-slate-500">
              01. Overview & Supplier Metadata
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Style Code</label>
                <input
                  type="text"
                  value={techPack.styleCode}
                  onChange={(e) => updateTechPack({ styleCode: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Revision</label>
                <input
                  type="text"
                  value={techPack.revision}
                  onChange={(e) => updateTechPack({ revision: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Production Status</label>
              <select
                value={techPack.status}
                onChange={(e) =>
                  updateTechPack({ status: e.target.value as TechPackData['status'] })
                }
                className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="Concept">Concept</option>
                <option value="Proto Sample">Proto Sample</option>
                <option value="Fit Approved">Fit Approved</option>
                <option value="Production Ready">Production Ready</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                Factory / Supplier
              </label>
              <input
                type="text"
                value={techPack.supplierName}
                onChange={(e) => updateTechPack({ supplierName: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                Primary Shell & Colourway
              </label>
              <div className="flex items-center gap-2 p-2 rounded border border-slate-200 dark:border-slate-800 text-xs">
                <span
                  className="w-5 h-5 rounded-xs border border-slate-300 shrink-0"
                  style={{ backgroundColor: activeCw.baseHex }}
                />
                <div className="min-w-0">
                  <div className="font-medium truncate">{activeSwatch.name}</div>
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {activeCw.name} · {activeSwatch.weightGsm} GSM
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <h3 className="text-xs font-semibold text-slate-500 mb-3">
              02. Synchronized Front & Back Technical Flats
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="text-[11px] font-medium text-slate-500 mb-1">
                  Front Technical Flat
                </div>
                {renderFlatPreview('front')}
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500 mb-1">
                  Back Technical Flat
                </div>
                {renderFlatPreview('back')}
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Bill of Materials (BOM) */}
        <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-500">
                03. Bill of Materials (BOM)
              </h3>
              <div className="text-xs text-slate-500 mt-0.5">
                Total Material Unit Cost:{' '}
                <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                  ${totalBomCost.toFixed(2)}
                </span>
              </div>
            </div>
            <button
              onClick={addBomRow}
              className="no-print flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Add BOM Item
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Type</th>
                  <th className="py-2 pr-3 font-medium">Material / Trim Description</th>
                  <th className="py-2 pr-3 font-medium">Supplier</th>
                  <th className="py-2 pr-3 font-medium text-right">Qty</th>
                  <th className="py-2 pr-3 font-medium">Unit</th>
                  <th className="py-2 pr-3 font-medium text-right">Unit Cost ($)</th>
                  <th className="py-2 pr-3 font-medium text-right">Subtotal ($)</th>
                  <th className="py-2 w-8 no-print" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {techPack.bom.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-2 pr-3">
                      <select
                        value={row.itemType}
                        onChange={(e) =>
                          updateBomRow(row.id, {
                            itemType: e.target.value as BomItem['itemType'],
                          })
                        }
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      >
                        <option value="Shell Fabric">Shell Fabric</option>
                        <option value="Lining">Lining</option>
                        <option value="Interlining">Interlining</option>
                        <option value="Trim">Trim</option>
                        <option value="Thread">Thread</option>
                        <option value="Label">Label</option>
                      </select>
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="text"
                        value={row.description}
                        onChange={(e) => updateBomRow(row.id, { description: e.target.value })}
                        className="w-full min-w-[200px] px-2 py-1 rounded border border-transparent hover:border-slate-200 dark:hover:border-slate-700 bg-transparent"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="text"
                        value={row.supplier}
                        onChange={(e) => updateBomRow(row.id, { supplier: e.target.value })}
                        className="w-full min-w-[130px] px-2 py-1 rounded border border-transparent hover:border-slate-200 dark:hover:border-slate-700 bg-transparent"
                      />
                    </td>
                    <td className="py-2 pr-3 text-right">
                      <input
                        type="number"
                        step="0.05"
                        value={row.quantity}
                        onChange={(e) =>
                          updateBomRow(row.id, { quantity: Number(e.target.value) || 0 })
                        }
                        className="w-16 text-right font-mono tabular-nums px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                    </td>
                    <td className="py-2 pr-3 font-mono text-slate-500">{row.unit}</td>
                    <td className="py-2 pr-3 text-right">
                      <input
                        type="number"
                        step="0.1"
                        value={row.unitCost}
                        onChange={(e) =>
                          updateBomRow(row.id, { unitCost: Number(e.target.value) || 0 })
                        }
                        className="w-20 text-right font-mono tabular-nums px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                    </td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums font-medium">
                      {(row.quantity * row.unitCost).toFixed(2)}
                    </td>
                    <td className="py-2 text-right no-print">
                      <button
                        onClick={() => removeBomRow(row.id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 4: Graded Measurement Specification Table */}
        <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-slate-500">
              04. Graded Production Size Chart (mm) — Tolerance ±{techPack.toleranceMm}mm
            </h3>
            <span className="text-[11px] font-mono text-slate-500">
              Base Sample Size: {project.baseSize}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3 text-left font-medium">POM Code</th>
                  <th className="py-2 pr-3 text-left font-medium">Point of Measurement</th>
                  {SIZE_ORDER.map((sz) => (
                    <th
                      key={sz}
                      className={`py-2 px-3 text-right font-mono font-semibold ${
                        sz === project.baseSize ? 'text-blue-600' : ''
                      }`}
                    >
                      {sz}
                    </th>
                  ))}
                  <th className="py-2 pl-3 text-right font-medium">Tol (±mm)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {sizeChartRows.map((row) => (
                  <tr key={row.code}>
                    <td className="py-2 pr-3 font-mono text-slate-500">{row.code}</td>
                    <td className="py-2 pr-3 font-medium text-slate-800 dark:text-slate-200">
                      {row.label}
                    </td>
                    {row.values.map((val, idx) => (
                      <td
                        key={SIZE_ORDER[idx]}
                        className={`py-2 px-3 text-right font-mono tabular-nums ${
                          SIZE_ORDER[idx] === project.baseSize
                            ? 'font-semibold text-blue-600'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {val}
                      </td>
                    ))}
                    <td className="py-2 pl-3 text-right font-mono tabular-nums text-slate-500">
                      ±{techPack.toleranceMm}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 5: Stitching & Construction Notes */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
            <h3 className="text-xs font-semibold text-slate-500">
              05. Construction & Stitching Instructions
            </h3>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                Stitching Specification
              </label>
              <textarea
                rows={2}
                value={techPack.stitchingSpec}
                onChange={(e) => updateTechPack({ stitchingSpec: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              {techPack.constructionDetails.map((step, i) => (
                <div
                  key={i}
                  className="flex items-start justify-between gap-2 p-2 rounded bg-slate-50 dark:bg-slate-800/40 text-xs"
                >
                  <span>
                    <strong className="font-mono text-slate-500 mr-1.5">
                      {String(i + 1).padStart(2, '0')}.
                    </strong>
                    {step}
                  </span>
                  <button
                    onClick={() =>
                      updateTechPack({
                        constructionDetails: techPack.constructionDetails.filter(
                          (_, idx) => idx !== i,
                        ),
                      })
                    }
                    className="no-print text-slate-400 hover:text-rose-600 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="no-print flex gap-2">
              <input
                type="text"
                value={newDetail}
                onChange={(e) => setNewDetail(e.target.value)}
                placeholder="Add construction detail..."
                className="flex-1 px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <button
                onClick={addConstructionStep}
                className="px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-slate-700 text-white rounded"
              >
                Add
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
            <h3 className="text-xs font-semibold text-slate-500">
              06. Production & Quality Control Notes
            </h3>
            <textarea
              rows={7}
              value={techPack.productionNotes}
              onChange={(e) => updateTechPack({ productionNotes: e.target.value })}
              className="w-full px-3 py-2 text-xs leading-relaxed rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
