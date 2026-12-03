import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal,
  Hexagon,
  Layers,
  Lock,
  Minus,
  MousePointer,
  Pencil,
  PenTool,
  Plus,
  Spline,
  Square,
  Trash2,
  Unlock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  GarmentLayer,
  GarmentVectorPath,
  GarmentView,
  LineStyleType,
  ReachCadProject,
  SavedComponentItem,
  VectorNode,
} from '../../types/cad';
import {
  buildVectorPathD,
  exportSvgAsPng,
  generateGarmentFlatSvg,
  triggerDownload,
} from '../../engine/exporters';

interface GarmentStudioProps {
  project: ReachCadProject;
  onUpdate: (updater: (prev: ReachCadProject) => ReachCadProject) => void;
}

type ToolMode = 'select' | 'pencil' | 'pen' | 'polygon' | 'line' | 'rect' | 'arc';

const SAVED_COMPONENTS_KEY = 'reach_cad_saved_components_v1';

const COMPONENT_PRESETS: {
  id: string;
  label: string;
  category: string;
  nodes: VectorNode[];
  closed: boolean;
  mirrored: boolean;
  fillColor: string;
}[] = [
  {
    id: 'comp-asym-lapel',
    label: 'Asymmetrical Architectural Lapel',
    category: 'Formal · Lapel',
    closed: true,
    mirrored: false,
    fillColor: '#F8FAFC',
    nodes: [
      { id: 'al1', x: 300, y: 78 },
      { id: 'al2', x: 344, y: 72 },
      { id: 'al3', x: 378, y: 132 },
      { id: 'al4', x: 356, y: 150 },
      { id: 'al5', x: 326, y: 245, cx: 344, cy: 198 },
      { id: 'al6', x: 282, y: 230 },
    ],
  },
  {
    id: 'comp-shawl-collar',
    label: 'Sculpted Shawl Collar',
    category: 'Formal · Collar',
    closed: true,
    mirrored: true,
    fillColor: '#F8FAFC',
    nodes: [
      { id: 'sc1', x: 300, y: 72 },
      { id: 'sc2', x: 342, y: 76 },
      { id: 'sc3', x: 356, y: 162, cx: 364, cy: 112 },
      { id: 'sc4', x: 300, y: 235 },
      { id: 'sc5', x: 300, y: 118 },
    ],
  },
  {
    id: 'comp-concealed-placket',
    label: 'Concealed Button Placket',
    category: 'Closure',
    closed: true,
    mirrored: false,
    fillColor: '#E2E8F0',
    nodes: [
      { id: 'cp1', x: 291, y: 120 },
      { id: 'cp2', x: 309, y: 120 },
      { id: 'cp3', x: 309, y: 390 },
      { id: 'cp4', x: 291, y: 390 },
    ],
  },
  {
    id: 'comp-mandarin-collar',
    label: 'Mandarin / Band Collar',
    category: 'Traditional · Shirt',
    closed: true,
    mirrored: true,
    fillColor: '#F8FAFC',
    nodes: [
      { id: 'mc1', x: 300, y: 74 },
      { id: 'mc2', x: 334, y: 66 },
      { id: 'mc3', x: 336, y: 88 },
      { id: 'mc4', x: 300, y: 95 },
    ],
  },
  {
    id: 'comp-raglan-sleeve',
    label: 'Full Tailored / Raglan Sleeve',
    category: 'Sleeve · Sportswear',
    closed: true,
    mirrored: true,
    fillColor: '#DBEAFE',
    nodes: [
      { id: 'rg1', x: 332, y: 74 },
      { id: 'rg2', x: 392, y: 96 },
      { id: 'rg3', x: 452, y: 345 },
      { id: 'rg4', x: 415, y: 352 },
      { id: 'rg5', x: 378, y: 210, cx: 365, cy: 145 },
    ],
  },
  {
    id: 'comp-hood-panel',
    label: 'Streetwear 3-Panel Hood',
    category: 'Streetwear · Hood',
    closed: true,
    mirrored: true,
    fillColor: '#E2E8F0',
    nodes: [
      { id: 'hd1', x: 300, y: 24 },
      { id: 'hd2', x: 346, y: 34, cx: 328, cy: 20 },
      { id: 'hd3', x: 348, y: 92 },
      { id: 'hd4', x: 300, y: 98 },
    ],
  },
  {
    id: 'comp-cargo-pocket',
    label: 'Bellows Cargo Utility Pocket',
    category: 'Streetwear · Pocket',
    closed: true,
    mirrored: true,
    fillColor: '#F1F5F9',
    nodes: [
      { id: 'cg1', x: 330, y: 300 },
      { id: 'cg2', x: 382, y: 300 },
      { id: 'cg3', x: 382, y: 368 },
      { id: 'cg4', x: 330, y: 368 },
    ],
  },
  {
    id: 'comp-pleated-skirt',
    label: 'Flared Skirt / Drape Panel',
    category: "Women's · Traditional",
    closed: true,
    mirrored: true,
    fillColor: '#F1F5F9',
    nodes: [
      { id: 'sk1', x: 300, y: 245 },
      { id: 'sk2', x: 362, y: 245 },
      { id: 'sk3', x: 418, y: 475, cx: 394, cy: 360 },
      { id: 'sk4', x: 300, y: 482 },
    ],
  },
  {
    id: 'comp-trouser-block',
    label: 'Wide / Tailored Trouser Leg',
    category: "Men's & Women's Bottoms",
    closed: true,
    mirrored: true,
    fillColor: '#E2E8F0',
    nodes: [
      { id: 'tr1', x: 302, y: 230 },
      { id: 'tr2', x: 366, y: 230 },
      { id: 'tr3', x: 378, y: 485 },
      { id: 'tr4', x: 320, y: 485 },
      { id: 'tr5', x: 305, y: 305 },
    ],
  },
  {
    id: 'comp-tote-accessory',
    label: 'Structured Tote & Strap',
    category: 'Accessories · Bag',
    closed: true,
    mirrored: false,
    fillColor: '#E2E8F0',
    nodes: [
      { id: 'tb1', x: 230, y: 210 },
      { id: 'tb2', x: 370, y: 210 },
      { id: 'tb3', x: 382, y: 410 },
      { id: 'tb4', x: 218, y: 410 },
    ],
  },
];

export const GarmentStudio: React.FC<GarmentStudioProps> = ({ project, onUpdate }) => {
  const [view, setView] = useState<GarmentView>('front');
  const [tool, setTool] = useState<ToolMode>('select');
  const [selectedPathId, setSelectedPathId] = useState<string | null>(
    project.garmentPaths[0]?.id ?? null,
  );
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const [activeLayerId, setActiveLayerId] = useState<string>(
    project.garmentLayers[0]?.id ?? 'layer-silhouette',
  );
  const [zoom, setZoom] = useState<number>(1);
  const [draftNodes, setDraftNodes] = useState<VectorNode[]>([]);
  const [isDrawingFreehand, setIsDrawingFreehand] = useState(false);
  const [draggingNode, setDraggingNode] = useState<{
    pathId: string;
    nodeId: string;
    isControl: boolean;
  } | null>(null);
  const [newLayerName, setNewLayerName] = useState('');
  const [libraryFilter, setLibraryFilter] = useState<'presets' | 'saved'>('presets');
  const [savedComponents, setSavedComponents] = useState<SavedComponentItem[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_COMPONENTS_KEY);
      return raw ? (JSON.parse(raw) as SavedComponentItem[]) : [];
    } catch {
      return [];
    }
  });
  const [confirmClearView, setConfirmClearView] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_COMPONENTS_KEY, JSON.stringify(savedComponents));
    } catch {
      // Ignore storage quota issues
    }
  }, [savedComponents]);

  const visibleLayerIds = useMemo(
    () => new Set(project.garmentLayers.filter((l) => l.visible).map((l) => l.id)),
    [project.garmentLayers],
  );
  const lockedLayerIds = useMemo(
    () => new Set(project.garmentLayers.filter((l) => l.locked).map((l) => l.id)),
    [project.garmentLayers],
  );

  const viewPaths = useMemo(
    () => project.garmentPaths.filter((p) => p.view === view),
    [project.garmentPaths, view],
  );

  const selectedPath = useMemo(
    () => project.garmentPaths.find((p) => p.id === selectedPathId) ?? null,
    [project.garmentPaths, selectedPathId],
  );

  function getSvgCoords(e: React.PointerEvent<SVGSVGElement>): { x: number; y: number } {
    const svg = svgRef.current;
    if (!svg) return { x: 300, y: 270 };
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 600;
    const y = ((e.clientY - rect.top) / rect.height) * 540;
    return { x: Math.round(x), y: Math.round(y) };
  }

  function commitDraftPath(closed: boolean, customNodes?: VectorNode[], customName?: string) {
    const nodes = customNodes ?? draftNodes;
    if (nodes.length < 2) {
      setDraftNodes([]);
      return;
    }
    const labelMap: Record<ToolMode, string> = {
      select: 'Path',
      pencil: 'Freehand Sketch',
      pen: 'Vector Curve',
      polygon: 'Polygon Panel',
      line: 'Seam Line',
      rect: 'Technical Block',
      arc: 'Curved Panel',
    };
    const newPath: GarmentVectorPath = {
      id: `gp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      layerId: activeLayerId,
      view,
      name: customName ?? `${labelMap[tool]} ${viewPaths.length + 1}`,
      nodes,
      closed,
      strokeColor: '#1E293B',
      strokeWidth: 1.75,
      fillColor: closed ? '#F1F5F9' : 'none',
      lineStyle: 'solid',
      mirrored: tool === 'pencil' ? false : true,
    };
    onUpdate((prev) => ({
      ...prev,
      garmentPaths: [...prev.garmentPaths, newPath],
    }));
    setSelectedPathId(newPath.id);
    setActiveNodeId(null);
    setDraftNodes([]);
    if (tool !== 'pencil') {
      setTool('select');
    }
  }

  function handleCanvasPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (tool === 'select') return;
    const pt = getSvgCoords(e);

    if (tool === 'pencil') {
      setIsDrawingFreehand(true);
      setDraftNodes([{ id: `fh-${Date.now()}-0`, x: pt.x, y: pt.y }]);
      return;
    }

    if (tool === 'rect') {
      if (draftNodes.length === 0) {
        setDraftNodes([{ id: `dn-${Date.now()}`, x: pt.x, y: pt.y }]);
      } else {
        const start = draftNodes[0];
        const rectNodes: VectorNode[] = [
          { id: `rn1-${Date.now()}`, x: start.x, y: start.y },
          { id: `rn2-${Date.now()}`, x: pt.x, y: start.y },
          { id: `rn3-${Date.now()}`, x: pt.x, y: pt.y },
          { id: `rn4-${Date.now()}`, x: start.x, y: pt.y },
        ];
        commitDraftPath(true, rectNodes, `Technical Block ${viewPaths.length + 1}`);
      }
      return;
    }

    if (tool === 'line') {
      if (draftNodes.length === 0) {
        setDraftNodes([{ id: `dn-${Date.now()}`, x: pt.x, y: pt.y }]);
      } else {
        const newPath: GarmentVectorPath = {
          id: `gp-${Date.now()}`,
          layerId: activeLayerId,
          view,
          name: `Seam Line ${viewPaths.length + 1}`,
          nodes: [...draftNodes, { id: `dn2-${Date.now()}`, x: pt.x, y: pt.y }],
          closed: false,
          strokeColor: '#2563EB',
          strokeWidth: 1.5,
          fillColor: 'none',
          lineStyle: 'topstitch',
          mirrored: true,
        };
        onUpdate((prev) => ({
          ...prev,
          garmentPaths: [...prev.garmentPaths, newPath],
        }));
        setSelectedPathId(newPath.id);
        setDraftNodes([]);
        setTool('select');
      }
      return;
    }

    // Pen, Polygon, or Arc curve
    const prevNode = draftNodes[draftNodes.length - 1];
    const nextNode: VectorNode = {
      id: `dn-${Date.now()}-${draftNodes.length}`,
      x: pt.x,
      y: pt.y,
      ...(tool === 'arc' && prevNode
        ? {
            cx: Math.round((prevNode.x + pt.x) / 2 + 18),
            cy: Math.round((prevNode.y + pt.y) / 2 - 14),
          }
        : {}),
    };
    setDraftNodes((d) => [...d, nextNode]);
  }

  function handleCanvasPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    const pt = getSvgCoords(e);
    if (isDrawingFreehand && tool === 'pencil') {
      setDraftNodes((prev) => {
        const last = prev[prev.length - 1];
        if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 12) {
          return [...prev, { id: `fh-${Date.now()}-${prev.length}`, x: pt.x, y: pt.y }];
        }
        return prev;
      });
      return;
    }

    if (!draggingNode) return;
    onUpdate((prev) => ({
      ...prev,
      garmentPaths: prev.garmentPaths.map((path) => {
        if (path.id !== draggingNode.pathId) return path;
        return {
          ...path,
          nodes: path.nodes.map((n) => {
            if (n.id !== draggingNode.nodeId) return n;
            if (draggingNode.isControl) {
              return { ...n, cx: pt.x, cy: pt.y };
            }
            return { ...n, x: pt.x, y: pt.y };
          }),
        };
      }),
    }));
  }

  function handleCanvasPointerUp() {
    setDraggingNode(null);
    if (isDrawingFreehand && tool === 'pencil') {
      setIsDrawingFreehand(false);
      if (draftNodes.length >= 2) {
        const first = draftNodes[0];
        const last = draftNodes[draftNodes.length - 1];
        const isLoop = draftNodes.length >= 3 && Math.hypot(last.x - first.x, last.y - first.y) <= 20;
        // Apply light quadratic smoothing on intermediate nodes
        const smoothed: VectorNode[] = draftNodes.map((n, i) => {
          if (i === 0) return n;
          const prev = draftNodes[i - 1];
          return {
            ...n,
            cx: Math.round((prev.x + n.x) / 2),
            cy: Math.round((prev.y + n.y) / 2),
          };
        });
        commitDraftPath(isLoop, smoothed);
      } else {
        setDraftNodes([]);
      }
    }
  }

  function handleInsertComponent(preset: (typeof COMPONENT_PRESETS)[number]) {
    const newPath: GarmentVectorPath = {
      id: `gp-${Date.now()}`,
      layerId: activeLayerId,
      view,
      name: preset.label,
      nodes: preset.nodes.map((n, idx) => ({ ...n, id: `${n.id}-${Date.now()}-${idx}` })),
      closed: preset.closed,
      strokeColor: '#1E293B',
      strokeWidth: 1.6,
      fillColor: preset.fillColor,
      lineStyle: 'solid',
      mirrored: preset.mirrored,
    };
    onUpdate((prev) => ({
      ...prev,
      garmentPaths: [...prev.garmentPaths, newPath],
    }));
    setSelectedPathId(newPath.id);
    setActiveNodeId(null);
  }

  function handleSaveSelectedToLibrary() {
    if (!selectedPath) return;
    const item: SavedComponentItem = {
      id: `lib-${Date.now()}`,
      name: selectedPath.name,
      category: `Custom (${selectedPath.view})`,
      kind: 'garment-path',
      data: {
        ...selectedPath,
        nodes: selectedPath.nodes.map((n) => ({ ...n })),
      },
      savedAt: new Date().toISOString().slice(0, 10),
    };
    setSavedComponents((prev) => [item, ...prev]);
    setLibraryFilter('saved');
  }

  function handleInsertSavedComponent(item: SavedComponentItem) {
    if (item.kind !== 'garment-path') return;
    const src = item.data as GarmentVectorPath;
    const inserted: GarmentVectorPath = {
      ...src,
      id: `gp-${Date.now()}`,
      view,
      layerId: activeLayerId,
      nodes: src.nodes.map((n, idx) => ({
        ...n,
        id: `${n.id}-lib-${Date.now()}-${idx}`,
      })),
    };
    onUpdate((prev) => ({
      ...prev,
      garmentPaths: [...prev.garmentPaths, inserted],
    }));
    setSelectedPathId(inserted.id);
  }

  function handleAddNodeToSelected() {
    if (!selectedPath || selectedPath.nodes.length < 2) return;
    const nodes = [...selectedPath.nodes];
    const targetIdx = activeNodeId ? nodes.findIndex((n) => n.id === activeNodeId) : nodes.length - 1;
    const idx = targetIdx > 0 ? targetIdx : nodes.length - 1;
    const a = nodes[idx - 1];
    const b = nodes[idx];
    const mid: VectorNode = {
      id: `n-mid-${Date.now()}`,
      x: Math.round((a.x + b.x) / 2),
      y: Math.round((a.y + b.y) / 2),
    };
    nodes.splice(idx, 0, mid);
    updateSelectedPath({ nodes });
    setActiveNodeId(mid.id);
  }

  function handleToggleCurveOnNode() {
    if (!selectedPath || selectedPath.nodes.length < 2) return;
    const idx = activeNodeId
      ? selectedPath.nodes.findIndex((n) => n.id === activeNodeId)
      : selectedPath.nodes.length - 1;
    const targetIdx = idx >= 1 ? idx : 1;
    const prevNode = selectedPath.nodes[targetIdx - 1];
    const targetNode = selectedPath.nodes[targetIdx];
    const hasCurve = targetNode.cx !== undefined && targetNode.cy !== undefined;

    const updated = selectedPath.nodes.map((n, i) => {
      if (i !== targetIdx) return n;
      if (hasCurve) {
        const { cx: _cx, cy: _cy, ...rest } = n;
        return rest;
      }
      return {
        ...n,
        cx: Math.round((prevNode.x + n.x) / 2 + 16),
        cy: Math.round((prevNode.y + n.y) / 2 - 14),
      };
    });
    updateSelectedPath({ nodes: updated });
    setActiveNodeId(targetNode.id);
  }

  function handleRemoveNodeFromSelected() {
    if (!selectedPath || selectedPath.nodes.length <= 2) return;
    const targetId = activeNodeId ?? selectedPath.nodes[selectedPath.nodes.length - 1].id;
    const remaining = selectedPath.nodes.filter((n) => n.id !== targetId);
    updateSelectedPath({ nodes: remaining });
    setActiveNodeId(remaining[remaining.length - 1]?.id ?? null);
  }

  function handleClearCurrentView() {
    onUpdate((prev) => ({
      ...prev,
      garmentPaths: prev.garmentPaths.filter((p) => p.view !== view),
    }));
    setSelectedPathId(null);
    setActiveNodeId(null);
    setConfirmClearView(false);
  }

  function updateSelectedPath(patch: Partial<GarmentVectorPath>) {
    if (!selectedPathId) return;
    onUpdate((prev) => ({
      ...prev,
      garmentPaths: prev.garmentPaths.map((p) =>
        p.id === selectedPathId ? { ...p, ...patch } : p,
      ),
    }));
  }

  function handleDeleteSelected() {
    if (!selectedPathId) return;
    onUpdate((prev) => ({
      ...prev,
      garmentPaths: prev.garmentPaths.filter((p) => p.id !== selectedPathId),
    }));
    setSelectedPathId(null);
    setActiveNodeId(null);
  }

  function handleDuplicateSelected() {
    if (!selectedPath) return;
    const clone: GarmentVectorPath = {
      ...selectedPath,
      id: `gp-${Date.now()}`,
      name: `${selectedPath.name} Copy`,
      nodes: selectedPath.nodes.map((n, idx) => ({
        ...n,
        id: `${n.id}-c-${idx}`,
        x: n.x + 12,
        y: n.y + 12,
        cx: n.cx !== undefined ? n.cx + 12 : undefined,
        cy: n.cy !== undefined ? n.cy + 12 : undefined,
      })),
    };
    onUpdate((prev) => ({
      ...prev,
      garmentPaths: [...prev.garmentPaths, clone],
    }));
    setSelectedPathId(clone.id);
  }

  function handleAddLayer() {
    const name = newLayerName.trim();
    if (!name) return;
    const layer: GarmentLayer = {
      id: `layer-${Date.now()}`,
      name,
      visible: true,
      locked: false,
    };
    onUpdate((prev) => ({
      ...prev,
      garmentLayers: [...prev.garmentLayers, layer],
    }));
    setActiveLayerId(layer.id);
    setNewLayerName('');
  }

  function handleExportSvg() {
    const svg = generateGarmentFlatSvg(project.garmentPaths, visibleLayerIds, view);
    triggerDownload(
      `${project.projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${view}.svg`,
      svg,
      'image/svg+xml',
    );
  }

  function handleExportPng() {
    const svg = generateGarmentFlatSvg(project.garmentPaths, visibleLayerIds, view);
    exportSvgAsPng(
      svg,
      `${project.projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${view}.png`,
    );
  }

  return (
    <div className="flex h-full min-h-[680px] flex-col lg:flex-row bg-[#F4F5F7] dark:bg-[#080A10]">
      {/* Left Tool Rail & Component Library */}
      <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171C28]/90 dark:backdrop-blur-md flex flex-col">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
            From-Scratch Drafting Tools
          </div>
          <div className="grid grid-cols-4 lg:grid-cols-2 gap-1.5">
            {(
              [
                ['select', 'Edit Nodes', MousePointer],
                ['pencil', 'Freehand', Pencil],
                ['pen', 'Bézier Pen', PenTool],
                ['polygon', 'Polygon', Hexagon],
                ['line', 'Seam Line', Plus],
                ['rect', 'Block', Square],
                ['arc', 'Curve Arc', FlipHorizontal],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => {
                  setTool(id);
                  setDraftNodes([]);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                  tool === id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
          {tool === 'pencil' && (
            <p className="mt-2 text-[11px] text-slate-500 leading-snug">
              Drag directly on the canvas to sketch freehand outlines; loop back to start to auto-close.
            </p>
          )}
          {draftNodes.length > 0 && tool !== 'pencil' && (
            <div className="mt-2.5 flex items-center gap-1.5">
              <button
                onClick={() => commitDraftPath(true)}
                className="flex-1 px-2.5 py-1.5 text-xs font-medium bg-emerald-600 text-white rounded hover:bg-emerald-700 whitespace-nowrap"
              >
                Close Shape ({draftNodes.length})
              </button>
              <button
                onClick={() => commitDraftPath(false)}
                className="px-2.5 py-1.5 text-xs font-medium bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 rounded whitespace-nowrap"
              >
                Open
              </button>
            </div>
          )}
        </div>

        {/* Optional Component & Reusable Design Library */}
        <div className="p-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Component Library
            </span>
            <div className="flex rounded border border-slate-200 dark:border-slate-700 overflow-hidden text-[10px] font-medium">
              <button
                type="button"
                onClick={() => setLibraryFilter('presets')}
                className={`px-2 py-0.5 ${
                  libraryFilter === 'presets'
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'bg-white dark:bg-slate-900 text-slate-500'
                }`}
              >
                Blocks
              </button>
              <button
                type="button"
                onClick={() => setLibraryFilter('saved')}
                className={`px-2 py-0.5 ${
                  libraryFilter === 'saved'
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'bg-white dark:bg-slate-900 text-slate-500'
                }`}
              >
                Saved ({savedComponents.filter((c) => c.kind === 'garment-path').length})
              </button>
            </div>
          </div>

          {libraryFilter === 'presets' ? (
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {COMPONENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => handleInsertComponent(preset)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 text-left text-xs rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 hover:border-blue-500 transition-colors"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-medium text-slate-800 dark:text-slate-100 truncate">
                      {preset.label}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {preset.category}
                    </div>
                  </div>
                  <Plus className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {savedComponents.filter((c) => c.kind === 'garment-path').length === 0 ? (
                <div className="text-[11px] text-slate-500 p-2 rounded border border-dashed border-slate-200 dark:border-slate-700">
                  Select any custom panel on canvas and save it here for reuse across garments.
                </div>
              ) : (
                savedComponents
                  .filter((c) => c.kind === 'garment-path')
                  .map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => handleInsertSavedComponent(item)}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="font-medium text-slate-800 dark:text-slate-100 truncate">
                          {item.name}
                        </div>
                        <div className="text-[10px] text-slate-500">{item.savedAt}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSavedComponents((prev) => prev.filter((x) => x.id !== item.id))
                        }
                        title="Remove from library"
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))
              )}
            </div>
          )}
        </div>

        {/* Layer Manager */}
        <div className="p-3 flex-1 overflow-y-auto">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              Layers
            </span>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              {project.garmentLayers.length}
            </span>
          </div>
          <div className="space-y-1">
            {project.garmentLayers.map((layer) => {
              const isActive = layer.id === activeLayerId;
              return (
                <div
                  key={layer.id}
                  onClick={() => setActiveLayerId(layer.id)}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded text-xs cursor-pointer border ${
                    isActive
                      ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 text-slate-900 dark:text-white'
                      : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="truncate font-medium">{layer.name}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title={layer.visible ? 'Hide layer' : 'Show layer'}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdate((prev) => ({
                          ...prev,
                          garmentLayers: prev.garmentLayers.map((l) =>
                            l.id === layer.id ? { ...l, visible: !l.visible } : l,
                          ),
                        }));
                      }}
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      {layer.visible ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdate((prev) => ({
                          ...prev,
                          garmentLayers: prev.garmentLayers.map((l) =>
                            l.id === layer.id ? { ...l, locked: !l.locked } : l,
                          ),
                        }));
                      }}
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      {layer.locked ? (
                        <Lock className="w-3.5 h-3.5 text-amber-600" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex gap-1">
            <input
              type="text"
              value={newLayerName}
              onChange={(e) => setNewLayerName(e.target.value)}
              placeholder="New layer..."
              className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <button
              type="button"
              onClick={handleAddLayer}
              className="px-2 py-1 text-xs font-medium bg-slate-900 dark:bg-slate-700 text-white rounded hover:bg-slate-800 whitespace-nowrap"
            >
              Add
            </button>
          </div>
        </div>
      </aside>

      {/* Center Technical Flat Canvas */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Canvas Toolbar */}
        <div className="h-12 px-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171C28]/90 dark:backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['front', 'back', 'side'] as const).map((v) => (
              <button
                key={v}
                onClick={() => {
                  setView(v);
                  setDraftNodes([]);
                }}
                className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                  view === v
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {v} View
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {viewPaths.length > 0 && (
              confirmClearView ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleClearCurrentView}
                    className="px-2.5 py-1 text-xs font-medium bg-rose-600 text-white rounded hover:bg-rose-700 whitespace-nowrap"
                  >
                    Confirm Clear ({view})
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearView(false)}
                    className="px-2 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearView(true)}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  title="Clear all paths in current view to draw from scratch"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  Clear View
                </button>
              )
            )}
            <div className="flex items-center gap-1 border border-slate-200 dark:border-slate-700 rounded-md px-1.5 py-0.5">
              <button
                onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(2))))}
                className="p-1 text-slate-600 dark:text-slate-300 hover:text-slate-900"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-mono tabular-nums px-1.5">
                {Math.round(zoom * 100)}%
              </span>
              <button
                onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))))}
                className="p-1 text-slate-600 dark:text-slate-300 hover:text-slate-900"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              onClick={handleExportSvg}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              SVG
            </button>
            <button
              onClick={handleExportPng}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white rounded-md hover:bg-slate-800 dark:hover:bg-blue-700 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              PNG Flat
            </button>
          </div>
        </div>

        {/* CAD Canvas Surface */}
        <div className="flex-1 overflow-auto cad-grid-bg flex flex-col items-center justify-center p-6 relative">
          {viewPaths.length === 0 && draftNodes.length === 0 && (
            <div className="mb-3 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white/95 dark:bg-[#171C28]/90 dark:backdrop-blur-md text-xs text-slate-600 dark:text-[#A5A9B5] shadow-xs max-w-xl text-center">
              <span className="font-semibold text-slate-900 dark:text-white">
                Blank {view} canvas
              </span>{' '}
              — Draw any original garment with <span className="font-medium">Freehand</span>,{' '}
              <span className="font-medium">Bézier Pen</span>, or{' '}
              <span className="font-medium">Polygon</span>, insert optional components from the left rail, or prompt the AI Fashion Assistant to draft an editable multi-studio garment.
            </div>
          )}
          <div
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
            className="bg-white dark:bg-[#161B26] border border-slate-300 dark:border-slate-700 shadow-sm rounded-sm transition-transform duration-150"
          >
            <svg
              ref={svgRef}
              viewBox="0 0 600 540"
              className={`w-[620px] h-[558px] max-w-full select-none ${
                tool === 'select' ? 'cursor-default' : 'cursor-crosshair'
              }`}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerLeave={handleCanvasPointerUp}
            >
              {/* Ruler ticks */}
              <g className="text-[9px] fill-slate-400 font-mono">
                {[100, 200, 300, 400, 500].map((x) => (
                  <g key={`rx-${x}`}>
                    <line x1={x} y1={0} x2={x} y2={8} stroke="#CBD5E1" strokeWidth={1} />
                    <text x={x + 3} y={13}>
                      {x}mm
                    </text>
                  </g>
                ))}
                {[100, 200, 300, 400].map((y) => (
                  <g key={`ry-${y}`}>
                    <line x1={0} y1={y} x2={8} y2={y} stroke="#CBD5E1" strokeWidth={1} />
                    <text x={4} y={y - 3}>
                      {y}
                    </text>
                  </g>
                ))}
              </g>

              {/* Center Symmetry Axis */}
              {view !== 'side' && (
                <line
                  x1={300}
                  y1={24}
                  x2={300}
                  y2={516}
                  stroke="#94A3B8"
                  strokeWidth={1}
                  strokeDasharray="6 4"
                />
              )}

              {/* Garment Paths */}
              {viewPaths.map((p) => {
                if (!visibleLayerIds.has(p.layerId)) return null;
                const isSelected = p.id === selectedPathId;
                const isLocked = lockedLayerIds.has(p.layerId);
                const dash =
                  p.lineStyle === 'topstitch'
                    ? '4 3'
                    : p.lineStyle === 'overlock'
                      ? '2 2'
                      : p.lineStyle === 'fold'
                        ? '8 4 2 4'
                        : undefined;
                const dMain = buildVectorPathD(p.nodes, p.closed);
                const dMir = p.mirrored ? buildVectorPathD(p.nodes, p.closed, 300) : null;

                return (
                  <g
                    key={p.id}
                    onPointerDown={(e) => {
                      if (tool !== 'select' || isLocked) return;
                      e.stopPropagation();
                      setSelectedPathId(p.id);
                      setActiveNodeId(null);
                    }}
                    className={tool === 'select' && !isLocked ? 'cursor-pointer' : ''}
                  >
                    {dMir && (
                      <path
                        d={dMir}
                        fill={p.fillColor}
                        stroke={isSelected ? '#2563EB' : p.strokeColor}
                        strokeWidth={p.strokeWidth}
                        strokeDasharray={dash}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        opacity={0.94}
                      />
                    )}
                    <path
                      d={dMain}
                      fill={p.fillColor}
                      stroke={isSelected ? '#2563EB' : p.strokeColor}
                      strokeWidth={isSelected ? p.strokeWidth + 0.6 : p.strokeWidth}
                      strokeDasharray={dash}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />

                    {/* Editable Anchor & Bézier Handles when selected */}
                    {isSelected &&
                      tool === 'select' &&
                      !isLocked &&
                      p.nodes.map((node) => {
                        const isNodeActive = node.id === activeNodeId;
                        return (
                          <g key={node.id}>
                            {node.cx !== undefined && node.cy !== undefined && (
                              <>
                                <line
                                  x1={node.x}
                                  y1={node.y}
                                  x2={node.cx}
                                  y2={node.cy}
                                  stroke="#3B82F6"
                                  strokeWidth={1}
                                  strokeDasharray="2 2"
                                />
                                <circle
                                  cx={node.cx}
                                  cy={node.cy}
                                  r={4}
                                  fill="#FFFFFF"
                                  stroke="#2563EB"
                                  strokeWidth={1.5}
                                  className="cursor-move"
                                  onPointerDown={(e) => {
                                    e.stopPropagation();
                                    setActiveNodeId(node.id);
                                    setDraggingNode({
                                      pathId: p.id,
                                      nodeId: node.id,
                                      isControl: true,
                                    });
                                  }}
                                />
                              </>
                            )}
                            <rect
                              x={node.x - 4}
                              y={node.y - 4}
                              width={8}
                              height={8}
                              fill={isNodeActive ? '#D97706' : '#2563EB'}
                              stroke="#FFFFFF"
                              strokeWidth={1.5}
                              className="cursor-move"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                setActiveNodeId(node.id);
                                setDraggingNode({
                                  pathId: p.id,
                                  nodeId: node.id,
                                  isControl: false,
                                });
                              }}
                            />
                          </g>
                        );
                      })}
                  </g>
                );
              })}

              {/* Active Draft Preview */}
              {draftNodes.length > 0 && (
                <g>
                  <path
                    d={buildVectorPathD(draftNodes, false)}
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth={1.75}
                    strokeDasharray={tool === 'pencil' ? undefined : '4 3'}
                  />
                  {tool !== 'pencil' &&
                    draftNodes.map((n) => (
                      <circle
                        key={n.id}
                        cx={n.x}
                        cy={n.y}
                        r={4}
                        fill="#2563EB"
                        stroke="#FFFFFF"
                        strokeWidth={1}
                      />
                    ))}
                </g>
              )}
            </svg>
          </div>
        </div>
      </main>

      {/* Right Properties & Path Inspector */}
      <aside className="w-full lg:w-72 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171C28]/90 dark:backdrop-blur-md p-4 flex flex-col gap-5 overflow-y-auto">
        <div>
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
            Garment Flat Elements ({view})
          </div>
          {viewPaths.length === 0 ? (
            <div className="text-[11px] text-slate-500 p-2.5 rounded border border-dashed border-slate-200 dark:border-slate-800">
              No paths in {view} view yet. Start sketching on the canvas.
            </div>
          ) : (
            <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
              {viewPaths.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setSelectedPathId(p.id);
                    setActiveNodeId(null);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded border text-left ${
                    p.id === selectedPathId
                      ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 font-medium'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <span className="truncate">{p.name}</span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {p.nodes.length}pt
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {selectedPath ? (
          <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Properties Inspector
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={handleSaveSelectedToLibrary}
                  title="Save to Reusable Component Library"
                  className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-600"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleDuplicateSelected}
                  title="Duplicate path"
                  className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleDeleteSelected}
                  title="Delete path"
                  className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Component Name
              </label>
              <input
                type="text"
                value={selectedPath.name}
                onChange={(e) => updateSelectedPath({ name: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            {/* Vector Node Editing Controls */}
            <div className="p-2.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>Node &amp; Curve Geometry</span>
                <span className="font-mono text-slate-400">{selectedPath.nodes.length} nodes</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={handleAddNodeToSelected}
                  className="flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-500"
                >
                  <Plus className="w-3 h-3" />
                  Node
                </button>
                <button
                  type="button"
                  onClick={handleToggleCurveOnNode}
                  className="flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-500"
                >
                  <Spline className="w-3 h-3" />
                  Curve
                </button>
                <button
                  type="button"
                  disabled={selectedPath.nodes.length <= 2}
                  onClick={handleRemoveNodeFromSelected}
                  className="flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-rose-500 disabled:opacity-40"
                >
                  <Minus className="w-3 h-3" />
                  Del Pt
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Line Style
                </label>
                <select
                  value={selectedPath.lineStyle}
                  onChange={(e) =>
                    updateSelectedPath({ lineStyle: e.target.value as LineStyleType })
                  }
                  className="w-full px-2 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="solid">Solid Seam</option>
                  <option value="topstitch">Topstitch Dashed</option>
                  <option value="overlock">Overlock Edge</option>
                  <option value="fold">Center Fold</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Stroke Width
                </label>
                <input
                  type="number"
                  min={0.5}
                  max={5}
                  step={0.25}
                  value={selectedPath.strokeWidth}
                  onChange={(e) =>
                    updateSelectedPath({ strokeWidth: Number(e.target.value) || 1.5 })
                  }
                  className="w-full px-2 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Stroke Colour
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={selectedPath.strokeColor}
                    onChange={(e) => updateSelectedPath({ strokeColor: e.target.value })}
                    className="w-7 h-7 rounded border border-slate-200 cursor-pointer"
                  />
                  <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
                    {selectedPath.strokeColor}
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Fill Colour
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={
                      selectedPath.fillColor === 'none' ? '#ffffff' : selectedPath.fillColor
                    }
                    onChange={(e) => updateSelectedPath({ fillColor: e.target.value })}
                    className="w-7 h-7 rounded border border-slate-200 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateSelectedPath({
                        fillColor: selectedPath.fillColor === 'none' ? '#E2E8F0' : 'none',
                      })
                    }
                    className="text-[11px] px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700"
                  >
                    {selectedPath.fillColor === 'none' ? 'Set Fill' : 'Clear'}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Mirror Across Center Axis
              </label>
              <button
                type="button"
                onClick={() => updateSelectedPath({ mirrored: !selectedPath.mirrored })}
                className={`px-3 py-1 text-xs font-medium rounded-md border ${
                  selectedPath.mirrored
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {selectedPath.mirrored ? 'Mirrored' : 'Single'}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Closed Path Boundary
              </label>
              <button
                type="button"
                onClick={() => updateSelectedPath({ closed: !selectedPath.closed })}
                className={`px-3 py-1 text-xs font-medium rounded-md border ${
                  selectedPath.closed
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {selectedPath.closed ? 'Closed' : 'Open'}
              </button>
            </div>
          </div>
        ) : (
          <div className="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-4">
            Select a vector path on the garment canvas to inspect nodes, curves, seam line styles, and symmetry.
          </div>
        )}
      </aside>
    </div>
  );
};
