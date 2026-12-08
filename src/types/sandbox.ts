import { ReachCadProject } from './cad';

export type SandboxOriginStudio = 'garment' | 'pattern';

export type DiffChangeKind = 'added' | 'modified' | 'removed';

export interface SandboxBranch {
  id: string;
  projectId: string;
  name: string;
  originStudio: SandboxOriginStudio;
  createdAt: string;
  updatedAt: string;
  baseUpdatedAt: string;
  notes: string;
  /** Snapshot of the main project at the exact moment this sandbox was forked */
  baseSnapshot: ReachCadProject;
  /** Isolated experimental state mutated only while working in this sandbox */
  workingProject: ReachCadProject;
  /** Isolated undo/redo history stacks for this sandbox branch */
  past: ReachCadProject[];
  future: ReachCadProject[];
}

export interface GarmentPathDiffItem {
  id: string;
  name: string;
  view: string;
  kind: DiffChangeKind;
  details: string;
  hasMainConflict: boolean;
}

export interface GarmentLayerDiffItem {
  id: string;
  name: string;
  kind: DiffChangeKind;
  details: string;
  hasMainConflict: boolean;
}

export interface MeasurementDiffItem {
  field: keyof ReachCadProject['measurements'] | 'baseSize' | 'boltWidthMm';
  label: string;
  baseValue: string | number;
  sandboxValue: string | number;
  mainValue: string | number;
  deltaLabel: string;
  hasMainConflict: boolean;
}

export interface PatternPieceDiffItem {
  id: string;
  code: string;
  name: string;
  kind: DiffChangeKind;
  details: string;
  metricsDelta: string;
  hasMainConflict: boolean;
}

export interface GradingRuleDiffItem {
  ruleId: string;
  label: string;
  kind: DiffChangeKind;
  details: string;
  affectedSizes: string[];
  hasMainConflict: boolean;
}

export interface SandboxDiffSummary {
  totalChanges: number;
  conflictCount: number;
  garmentPaths: GarmentPathDiffItem[];
  garmentLayers: GarmentLayerDiffItem[];
  measurements: MeasurementDiffItem[];
  patterns: PatternPieceDiffItem[];
  gradingRules: GradingRuleDiffItem[];
}

export interface SandboxMergeSelection {
  garmentPathIds: string[];
  garmentLayerIds: string[];
  measurementFields: string[];
  patternPieceIds: string[];
  gradingRuleIds: string[];
}
