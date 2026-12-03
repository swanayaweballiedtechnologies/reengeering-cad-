export type StudioId =
  | 'dashboard'
  | 'garment'
  | 'pattern'
  | 'textile'
  | '3d'
  | 'techpack'
  | 'collection'
  | 'admin';

export type CustomerSegment = 'Education' | 'Professional' | 'Enterprise';

export type GarmentView = 'front' | 'back' | 'side';

export type LineStyleType = 'solid' | 'topstitch' | 'overlock' | 'fold';

export type SizeCode = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';

export const SIZE_ORDER: SizeCode[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

export interface VectorNode {
  id: string;
  x: number;
  y: number;
  cx?: number;
  cy?: number;
}

export interface GarmentVectorPath {
  id: string;
  layerId: string;
  view: GarmentView;
  name: string;
  nodes: VectorNode[];
  closed: boolean;
  strokeColor: string;
  strokeWidth: number;
  fillColor: string;
  lineStyle: LineStyleType;
  mirrored: boolean;
}

export interface GarmentLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
}

export interface BodyMeasurements {
  profileName: string;
  chestMm: number;
  waistMm: number;
  hipMm: number;
  shoulderWidthMm: number;
  backLengthMm: number;
  sleeveLengthMm: number;
  armholeDepthMm: number;
  easeMm: number;
}

export interface PatternPoint {
  id: string;
  label: string;
  xMm: number;
  yMm: number;
  gradeRuleId: string;
}

export interface PatternNotch {
  id: string;
  edgeIndex: number;
  t: number; // 0..1 along edge
  type: 'single' | 'double' | 'v-notch';
}

export interface PatternDrillMark {
  id: string;
  xMm: number;
  yMm: number;
  label: string;
}

export interface PatternDart {
  id: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  depthMm: number;
  angleDeg: number;
  label: string;
}

export type PatternPlacementZone =
  | 'front'
  | 'back'
  | 'sleeve'
  | 'skirt'
  | 'collar'
  | 'trouser'
  | 'hood'
  | 'accessory'
  | 'custom';

export interface PatternPiece {
  id: string;
  name: string;
  code: string;
  cutQuantity: number;
  mirrorOnFold: boolean;
  seamAllowanceMm: number;
  grainlineAngleDeg: number;
  offsetXMm: number;
  offsetYMm: number;
  rotationDeg: number;
  placementZone?: PatternPlacementZone;
  points: PatternPoint[];
  notches: PatternNotch[];
  drillMarks: PatternDrillMark[];
  darts?: PatternDart[];
}

export interface GradingIncrement {
  dx: number;
  dy: number;
}

export interface GradingRule {
  ruleId: string;
  label: string;
  sizeDeltas: Record<SizeCode, GradingIncrement>;
}

export type RepeatType = 'straight' | 'half-drop' | 'brick';

export type MotifType =
  | 'herringbone'
  | 'houndstooth'
  | 'pinstripe'
  | 'botanical'
  | 'windowpane';

export interface TextileColourway {
  id: string;
  name: string;
  baseHex: string;
  accentHex: string;
  secondaryHex: string;
  threadHex: string;
}

export interface FabricSwatch {
  id: string;
  name: string;
  fabricType: string;
  composition: string;
  weightGsm: number;
  stretchPct: number;
  drapeStiffness: number; // 0.1 (fluid silk) to 1.0 (structured wool)
  roughness: number; // PBR 0..1
  sheen: number; // PBR 0..1
}

export interface TextileStamp {
  id: string;
  xNorm: number; // 0..1
  yNorm: number; // 0..1
  radiusNorm: number;
  shape: 'circle' | 'diamond' | 'cross';
  colorHex: string;
}

export interface TextileDesign {
  designName: string;
  repeatType: RepeatType;
  motif: MotifType;
  repeatWidthMm: number;
  repeatHeightMm: number;
  motifScale: number;
  activeColourwayId: string;
  colourways: TextileColourway[];
  activeSwatchId: string;
  swatches: FabricSwatch[];
  customStamps: TextileStamp[];
}

export type MannequinType = 'women' | 'men' | 'child' | 'accessory';

export interface Garment3DSettings {
  silhouette:
    | 'custom-from-patterns'
    | 'tailored-coat'
    | 'structured-vest'
    | 'pleated-dress'
    | 'mens-suit'
    | 'hoodie-streetwear'
    | 'trousers-bottom'
    | 'traditional-drape'
    | 'accessory-tote';
  mannequinType?: MannequinType;
  simulationRunning: boolean;
  windIntensity: number;
  showSeamLines: boolean;
  showAvatarMesh: boolean;
  lightingPreset: 'atelier' | 'runway' | 'studio';
}

export interface SavedComponentItem {
  id: string;
  name: string;
  category: string;
  kind: 'garment-path' | 'pattern-piece';
  data: GarmentVectorPath | PatternPiece;
  savedAt: string;
}

export interface BomItem {
  id: string;
  itemType: 'Shell Fabric' | 'Lining' | 'Interlining' | 'Trim' | 'Thread' | 'Label';
  description: string;
  supplier: string;
  quantity: number;
  unit: string;
  unitCost: number;
}

export interface TechPackData {
  styleCode: string;
  garmentName: string;
  category: string;
  revision: string;
  status: 'Concept' | 'Proto Sample' | 'Fit Approved' | 'Production Ready';
  supplierName: string;
  supplierLocation: string;
  stitchingSpec: string;
  constructionDetails: string[];
  productionNotes: string;
  bom: BomItem[];
  toleranceMm: number;
}

export interface CollectionGarmentItem {
  id: string;
  styleCode: string;
  name: string;
  category: string;
  status: 'Draft' | 'Patterning' | '3D Review' | 'Tech Pack Ready';
  targetWholesale: number;
  targetRetail: number;
  estUnitCost: number;
  colourHex: string;
}

export interface MoodBoardCard {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
}

export interface ProjectRevision {
  id: string;
  version: string;
  timestamp: string;
  author: string;
  summary: string;
}

export interface ReachCadProject {
  format: 'REACH_CAD_PROJECT_V1';
  id: string;
  projectName: string;
  season: string;
  segment: CustomerSegment;
  documentVersion: string;
  updatedAt: string;
  garmentLayers: GarmentLayer[];
  garmentPaths: GarmentVectorPath[];
  measurements: BodyMeasurements;
  baseSize: SizeCode;
  patterns: PatternPiece[];
  gradingRules: GradingRule[];
  boltWidthMm: number;
  textile: TextileDesign;
  studio3d: Garment3DSettings;
  techPack: TechPackData;
  collection: {
    collectionName: string;
    season: string;
    year: number;
    colourStory: { name: string; hex: string }[];
    moodBoard: MoodBoardCard[];
    catalog: CollectionGarmentItem[];
  };
  revisions: ProjectRevision[];
}
