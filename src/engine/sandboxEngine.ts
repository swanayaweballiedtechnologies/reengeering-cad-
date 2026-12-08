import { BodyMeasurements, ReachCadProject, SIZE_ORDER } from '../types/cad';
import {
  DiffChangeKind,
  GarmentLayerDiffItem,
  GarmentPathDiffItem,
  GradingRuleDiffItem,
  MeasurementDiffItem,
  PatternPieceDiffItem,
  SandboxBranch,
  SandboxDiffSummary,
  SandboxMergeSelection,
  SandboxOriginStudio,
} from '../types/sandbox';

const SANDBOX_STORAGE_KEY = 'swanstichora_sandbox_branches_v1';

export function cloneProjectSnapshot(project: ReachCadProject): ReachCadProject {
  if (typeof structuredClone === 'function') {
    return structuredClone(project);
  }
  return JSON.parse(JSON.stringify(project)) as ReachCadProject;
}

export function createSandboxBranch(
  mainProject: ReachCadProject,
  options: {
    name: string;
    originStudio: SandboxOriginStudio;
    notes?: string;
  },
): SandboxBranch {
  const now = new Date().toISOString();
  const baseSnapshot = cloneProjectSnapshot(mainProject);
  const workingProject = cloneProjectSnapshot(mainProject);

  return {
    id: `sbx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    projectId: mainProject.id,
    name: options.name.trim() || `Experimental Branch ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
    originStudio: options.originStudio,
    createdAt: now,
    updatedAt: now,
    baseUpdatedAt: mainProject.updatedAt,
    notes: options.notes?.trim() || '',
    baseSnapshot,
    workingProject,
    past: [],
    future: [],
  };
}

function stableStringify(val: unknown): string {
  return JSON.stringify(val);
}

const MEASUREMENT_LABELS: Record<keyof BodyMeasurements, string> = {
  profileName: 'Measurement Profile',
  chestMm: 'Chest / Bust Girth',
  waistMm: 'Waist Girth',
  hipMm: 'Hip Girth',
  shoulderWidthMm: 'Shoulder Width',
  backLengthMm: 'Center Back Length',
  sleeveLengthMm: 'Sleeve Length',
  armholeDepthMm: 'Armhole Depth',
  easeMm: 'Garment Ease',
};

export function computeSandboxDiff(
  mainProject: ReachCadProject,
  branch: SandboxBranch,
): SandboxDiffSummary {
  const base = branch.baseSnapshot;
  const sbx = branch.workingProject;

  // 1. Garment Vector Paths diff
  const basePaths = new Map(base.garmentPaths.map((p) => [p.id, p]));
  const sbxPaths = new Map(sbx.garmentPaths.map((p) => [p.id, p]));
  const mainPaths = new Map(mainProject.garmentPaths.map((p) => [p.id, p]));
  const allPathIds = new Set([...basePaths.keys(), ...sbxPaths.keys()]);
  const garmentPaths: GarmentPathDiffItem[] = [];

  for (const id of allPathIds) {
    const b = basePaths.get(id);
    const s = sbxPaths.get(id);
    const m = mainPaths.get(id);

    if (!b && s) {
      garmentPaths.push({
        id,
        name: s.name,
        view: s.view,
        kind: 'added',
        details: `New ${s.view} path · ${s.nodes.length} nodes · ${s.lineStyle}`,
        hasMainConflict: Boolean(m),
      });
    } else if (b && !s) {
      const mainDiverged = !m || stableStringify(b) !== stableStringify(m);
      garmentPaths.push({
        id,
        name: b.name,
        view: b.view,
        kind: 'removed',
        details: `Removed ${b.view} path (${b.nodes.length} nodes)`,
        hasMainConflict: mainDiverged,
      });
    } else if (b && s && stableStringify(b) !== stableStringify(s)) {
      const mainDiverged = !m || stableStringify(b) !== stableStringify(m);
      const nodeDelta = s.nodes.length - b.nodes.length;
      const detailsParts: string[] = [];
      if (nodeDelta !== 0) {
        detailsParts.push(`${nodeDelta > 0 ? '+' : ''}${nodeDelta} nodes`);
      }
      if (b.lineStyle !== s.lineStyle) {
        detailsParts.push(`style ${b.lineStyle} -> ${s.lineStyle}`);
      }
      if (b.strokeColor !== s.strokeColor || b.fillColor !== s.fillColor) {
        detailsParts.push('color updated');
      }
      if (b.mirrored !== s.mirrored) {
        detailsParts.push(s.mirrored ? 'mirrored enabled' : 'mirrored off');
      }
      if (detailsParts.length === 0) {
        detailsParts.push('geometry coordinates adjusted');
      }
      garmentPaths.push({
        id,
        name: s.name,
        view: s.view,
        kind: 'modified',
        details: detailsParts.join(' · '),
        hasMainConflict: mainDiverged,
      });
    }
  }

  // 2. Garment Layers diff
  const baseLayers = new Map(base.garmentLayers.map((l) => [l.id, l]));
  const sbxLayers = new Map(sbx.garmentLayers.map((l) => [l.id, l]));
  const mainLayers = new Map(mainProject.garmentLayers.map((l) => [l.id, l]));
  const allLayerIds = new Set([...baseLayers.keys(), ...sbxLayers.keys()]);
  const garmentLayers: GarmentLayerDiffItem[] = [];

  for (const id of allLayerIds) {
    const b = baseLayers.get(id);
    const s = sbxLayers.get(id);
    const m = mainLayers.get(id);

    if (!b && s) {
      garmentLayers.push({
        id,
        name: s.name,
        kind: 'added',
        details: 'New garment illustration layer',
        hasMainConflict: Boolean(m),
      });
    } else if (b && !s) {
      garmentLayers.push({
        id,
        name: b.name,
        kind: 'removed',
        details: 'Layer deleted',
        hasMainConflict: !m || stableStringify(b) !== stableStringify(m),
      });
    } else if (b && s && stableStringify(b) !== stableStringify(s)) {
      garmentLayers.push({
        id,
        name: s.name,
        kind: 'modified',
        details: `Visibility: ${s.visible ? 'Shown' : 'Hidden'} · ${s.locked ? 'Locked' : 'Unlocked'}`,
        hasMainConflict: !m || stableStringify(b) !== stableStringify(m),
      });
    }
  }

  // 3. Body Measurements & Base Size diff
  const measurements: MeasurementDiffItem[] = [];
  const measurementKeys = Object.keys(MEASUREMENT_LABELS) as (keyof BodyMeasurements)[];
  for (const field of measurementKeys) {
    const bVal = base.measurements[field];
    const sVal = sbx.measurements[field];
    const mVal = mainProject.measurements[field];
    if (bVal !== sVal) {
      const isNum = typeof bVal === 'number' && typeof sVal === 'number';
      const delta = isNum ? sVal - bVal : 0;
      measurements.push({
        field,
        label: MEASUREMENT_LABELS[field],
        baseValue: bVal,
        sandboxValue: sVal,
        mainValue: mVal,
        deltaLabel: isNum ? `${delta > 0 ? '+' : ''}${delta} mm` : `${bVal} -> ${sVal}`,
        hasMainConflict: mVal !== bVal,
      });
    }
  }
  if (base.baseSize !== sbx.baseSize) {
    measurements.push({
      field: 'baseSize',
      label: 'Pattern Base Sample Size',
      baseValue: base.baseSize,
      sandboxValue: sbx.baseSize,
      mainValue: mainProject.baseSize,
      deltaLabel: `${base.baseSize} -> ${sbx.baseSize}`,
      hasMainConflict: mainProject.baseSize !== base.baseSize,
    });
  }
  if (base.boltWidthMm !== sbx.boltWidthMm) {
    const delta = sbx.boltWidthMm - base.boltWidthMm;
    measurements.push({
      field: 'boltWidthMm',
      label: 'Fabric Marker Bolt Width',
      baseValue: base.boltWidthMm,
      sandboxValue: sbx.boltWidthMm,
      mainValue: mainProject.boltWidthMm,
      deltaLabel: `${delta > 0 ? '+' : ''}${delta} mm`,
      hasMainConflict: mainProject.boltWidthMm !== base.boltWidthMm,
    });
  }

  // 4. Pattern Pieces diff
  const basePieces = new Map(base.patterns.map((p) => [p.id, p]));
  const sbxPieces = new Map(sbx.patterns.map((p) => [p.id, p]));
  const mainPieces = new Map(mainProject.patterns.map((p) => [p.id, p]));
  const allPieceIds = new Set([...basePieces.keys(), ...sbxPieces.keys()]);
  const patterns: PatternPieceDiffItem[] = [];

  for (const id of allPieceIds) {
    const b = basePieces.get(id);
    const s = sbxPieces.get(id);
    const m = mainPieces.get(id);

    if (!b && s) {
      patterns.push({
        id,
        code: s.code,
        name: s.name,
        kind: 'added',
        details: `New piece (${s.points.length} vertices · ${s.seamAllowanceMm}mm SA)`,
        metricsDelta: `Cut ×${s.cutQuantity}`,
        hasMainConflict: Boolean(m),
      });
    } else if (b && !s) {
      patterns.push({
        id,
        code: b.code,
        name: b.name,
        kind: 'removed',
        details: `Removed pattern piece (${b.points.length} vertices)`,
        metricsDelta: 'Deleted',
        hasMainConflict: !m || stableStringify(b) !== stableStringify(m),
      });
    } else if (b && s && stableStringify(b) !== stableStringify(s)) {
      const mainDiverged = !m || stableStringify(b) !== stableStringify(m);
      const changes: string[] = [];
      if (stableStringify(b.points) !== stableStringify(s.points)) {
        const ptDelta = s.points.length - b.points.length;
        changes.push(ptDelta !== 0 ? `vertices ${ptDelta > 0 ? '+' : ''}${ptDelta}` : 'contour vertices edited');
      }
      if (b.seamAllowanceMm !== s.seamAllowanceMm) {
        changes.push(`SA ${b.seamAllowanceMm} -> ${s.seamAllowanceMm}mm`);
      }
      if (b.grainlineAngleDeg !== s.grainlineAngleDeg) {
        changes.push(`grain ${b.grainlineAngleDeg}° -> ${s.grainlineAngleDeg}°`);
      }
      if (b.cutQuantity !== s.cutQuantity || b.mirrorOnFold !== s.mirrorOnFold) {
        changes.push(`cut ×${s.cutQuantity}${s.mirrorOnFold ? ' fold' : ''}`);
      }
      if (stableStringify(b.notches) !== stableStringify(s.notches)) {
        changes.push(`notches (${s.notches.length})`);
      }
      if (stableStringify(b.darts ?? []) !== stableStringify(s.darts ?? [])) {
        changes.push(`darts (${(s.darts ?? []).length})`);
      }
      if (changes.length === 0) {
        changes.push('placement/properties updated');
      }
      patterns.push({
        id,
        code: s.code,
        name: s.name,
        kind: 'modified',
        details: changes.join(' · '),
        metricsDelta: `${s.points.length} pts · ${s.seamAllowanceMm}mm SA`,
        hasMainConflict: mainDiverged,
      });
    }
  }

  // 5. Grading Rules diff
  const baseRules = new Map(base.gradingRules.map((r) => [r.ruleId, r]));
  const sbxRules = new Map(sbx.gradingRules.map((r) => [r.ruleId, r]));
  const mainRules = new Map(mainProject.gradingRules.map((r) => [r.ruleId, r]));
  const allRuleIds = new Set([...baseRules.keys(), ...sbxRules.keys()]);
  const gradingRules: GradingRuleDiffItem[] = [];

  for (const ruleId of allRuleIds) {
    const b = baseRules.get(ruleId);
    const s = sbxRules.get(ruleId);
    const m = mainRules.get(ruleId);

    if (!b && s) {
      gradingRules.push({
        ruleId,
        label: s.label,
        kind: 'added',
        details: 'New grading rule created',
        affectedSizes: SIZE_ORDER,
        hasMainConflict: Boolean(m),
      });
    } else if (b && !s) {
      gradingRules.push({
        ruleId,
        label: b.label,
        kind: 'removed',
        details: 'Grading rule removed',
        affectedSizes: SIZE_ORDER,
        hasMainConflict: !m || stableStringify(b) !== stableStringify(m),
      });
    } else if (b && s && stableStringify(b) !== stableStringify(s)) {
      const affectedSizes = SIZE_ORDER.filter(
        (sz) => stableStringify(b.sizeDeltas[sz]) !== stableStringify(s.sizeDeltas[sz]),
      );
      gradingRules.push({
        ruleId,
        label: s.label,
        kind: 'modified',
        details: `Updated mm increments across ${affectedSizes.length || 1} size(s)`,
        affectedSizes,
        hasMainConflict: !m || stableStringify(b) !== stableStringify(m),
      });
    }
  }

  const allItems = [
    ...garmentPaths,
    ...garmentLayers,
    ...measurements,
    ...patterns,
    ...gradingRules,
  ];

  return {
    totalChanges: allItems.length,
    conflictCount: allItems.filter((i) => i.hasMainConflict).length,
    garmentPaths,
    garmentLayers,
    measurements,
    patterns,
    gradingRules,
  };
}

export function buildDefaultMergeSelection(diff: SandboxDiffSummary): SandboxMergeSelection {
  return {
    garmentPathIds: diff.garmentPaths.map((p) => p.id),
    garmentLayerIds: diff.garmentLayers.map((l) => l.id),
    measurementFields: diff.measurements.map((m) => String(m.field)),
    patternPieceIds: diff.patterns.map((p) => p.id),
    gradingRuleIds: diff.gradingRules.map((g) => g.ruleId),
  };
}

export function applySelectiveMerge(
  mainProject: ReachCadProject,
  branch: SandboxBranch,
  selection: SandboxMergeSelection,
): {
  mergedProject: ReachCadProject;
  mergedCount: number;
  summaryText: string;
} {
  const next = cloneProjectSnapshot(mainProject);
  const sbx = branch.workingProject;
  let mergedCount = 0;

  // 1. Merge selected Garment Layers
  const selectedLayerSet = new Set(selection.garmentLayerIds);
  if (selectedLayerSet.size > 0) {
    const sbxLayerMap = new Map(sbx.garmentLayers.map((l) => [l.id, l]));
    const updatedLayers = next.garmentLayers
      .filter((l) => !(selectedLayerSet.has(l.id) && !sbxLayerMap.has(l.id)))
      .map((l) => (selectedLayerSet.has(l.id) && sbxLayerMap.has(l.id) ? cloneProjectSnapshotLayer(sbxLayerMap.get(l.id)!) : l));
    const existingLayerIds = new Set(updatedLayers.map((l) => l.id));
    for (const sl of sbx.garmentLayers) {
      if (selectedLayerSet.has(sl.id) && !existingLayerIds.has(sl.id)) {
        updatedLayers.push({ ...sl });
      }
    }
    next.garmentLayers = updatedLayers;
    mergedCount += selectedLayerSet.size;
  }

  // 2. Merge selected Garment Vector Paths
  const selectedPathSet = new Set(selection.garmentPathIds);
  if (selectedPathSet.size > 0) {
    const sbxPathMap = new Map(sbx.garmentPaths.map((p) => [p.id, p]));
    const updatedPaths = next.garmentPaths
      .filter((p) => !(selectedPathSet.has(p.id) && !sbxPathMap.has(p.id)))
      .map((p) =>
        selectedPathSet.has(p.id) && sbxPathMap.has(p.id)
          ? (JSON.parse(JSON.stringify(sbxPathMap.get(p.id)!)) as typeof p)
          : p,
      );
    const existingPathIds = new Set(updatedPaths.map((p) => p.id));
    for (const sp of sbx.garmentPaths) {
      if (selectedPathSet.has(sp.id) && !existingPathIds.has(sp.id)) {
        updatedPaths.push(JSON.parse(JSON.stringify(sp)));
      }
    }
    next.garmentPaths = updatedPaths;
    mergedCount += selectedPathSet.size;
  }

  // 3. Merge selected Measurements & Base Size
  const selectedMeasSet = new Set(selection.measurementFields);
  if (selectedMeasSet.size > 0) {
    for (const key of selectedMeasSet) {
      if (key === 'baseSize') {
        next.baseSize = sbx.baseSize;
      } else if (key === 'boltWidthMm') {
        next.boltWidthMm = sbx.boltWidthMm;
      } else if (key in sbx.measurements) {
        const mKey = key as keyof BodyMeasurements;
        (next.measurements as unknown as Record<string, unknown>)[mKey] = sbx.measurements[mKey];
      }
    }
    mergedCount += selectedMeasSet.size;
  }

  // 4. Merge selected Pattern Pieces
  const selectedPieceSet = new Set(selection.patternPieceIds);
  if (selectedPieceSet.size > 0) {
    const sbxPieceMap = new Map(sbx.patterns.map((p) => [p.id, p]));
    const updatedPieces = next.patterns
      .filter((p) => !(selectedPieceSet.has(p.id) && !sbxPieceMap.has(p.id)))
      .map((p) =>
        selectedPieceSet.has(p.id) && sbxPieceMap.has(p.id)
          ? (JSON.parse(JSON.stringify(sbxPieceMap.get(p.id)!)) as typeof p)
          : p,
      );
    const existingPieceIds = new Set(updatedPieces.map((p) => p.id));
    for (const sp of sbx.patterns) {
      if (selectedPieceSet.has(sp.id) && !existingPieceIds.has(sp.id)) {
        updatedPieces.push(JSON.parse(JSON.stringify(sp)));
      }
    }
    next.patterns = updatedPieces;
    mergedCount += selectedPieceSet.size;
  }

  // 5. Merge selected Grading Rules
  const selectedRuleSet = new Set(selection.gradingRuleIds);
  if (selectedRuleSet.size > 0) {
    const sbxRuleMap = new Map(sbx.gradingRules.map((r) => [r.ruleId, r]));
    const updatedRules = next.gradingRules
      .filter((r) => !(selectedRuleSet.has(r.ruleId) && !sbxRuleMap.has(r.ruleId)))
      .map((r) =>
        selectedRuleSet.has(r.ruleId) && sbxRuleMap.has(r.ruleId)
          ? (JSON.parse(JSON.stringify(sbxRuleMap.get(r.ruleId)!)) as typeof r)
          : r,
      );
    const existingRuleIds = new Set(updatedRules.map((r) => r.ruleId));
    for (const sr of sbx.gradingRules) {
      if (selectedRuleSet.has(sr.ruleId) && !existingRuleIds.has(sr.ruleId)) {
        updatedRules.push(JSON.parse(JSON.stringify(sr)));
      }
    }
    next.gradingRules = updatedRules;
    mergedCount += selectedRuleSet.size;
  }

  const summaryParts: string[] = [];
  if (selectedPathSet.size > 0) summaryParts.push(`${selectedPathSet.size} garment path(s)`);
  if (selectedLayerSet.size > 0) summaryParts.push(`${selectedLayerSet.size} layer(s)`);
  if (selectedMeasSet.size > 0) summaryParts.push(`${selectedMeasSet.size} measurement(s)`);
  if (selectedPieceSet.size > 0) summaryParts.push(`${selectedPieceSet.size} pattern piece(s)`);
  if (selectedRuleSet.size > 0) summaryParts.push(`${selectedRuleSet.size} grading rule(s)`);

  const summaryText =
    summaryParts.length > 0
      ? `Merged from Sandbox "${branch.name}": ${summaryParts.join(', ')}.`
      : `No changes merged from Sandbox "${branch.name}".`;

  next.updatedAt = new Date().toISOString();
  if (mergedCount > 0) {
    next.revisions = [
      {
        id: `rev-sbx-${Date.now()}`,
        version: `Sandbox Merge`,
        timestamp: next.updatedAt,
        author: 'Studio Designer',
        summary: summaryText,
      },
      ...next.revisions,
    ];
  }

  return {
    mergedProject: next,
    mergedCount,
    summaryText,
  };
}

function cloneProjectSnapshotLayer(layer: ReachCadProject['garmentLayers'][number]) {
  return { ...layer };
}

export function loadSandboxBranches(projectId: string): SandboxBranch[] {
  try {
    const raw = localStorage.getItem(SANDBOX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<string, SandboxBranch[]>;
    const list = parsed[projectId];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveSandboxBranches(projectId: string, branches: SandboxBranch[]) {
  try {
    const raw = localStorage.getItem(SANDBOX_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, SandboxBranch[]>) : {};
    // Persist branches without overflowing quota by keeping up to 6 branches and trimming deep undo history
    parsed[projectId] = branches.slice(0, 6).map((b) => ({
      ...b,
      past: b.past.slice(-5),
      future: [],
    }));
    localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function getDiffKindLabel(kind: DiffChangeKind): string {
  switch (kind) {
    case 'added':
      return 'Added';
    case 'modified':
      return 'Modified';
    case 'removed':
      return 'Removed';
  }
}
