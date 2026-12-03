import {
  BodyMeasurements,
  GarmentVectorPath,
  GradingRule,
  PatternPiece,
  PatternPlacementZone,
  PatternPoint,
  SizeCode,
} from '../types/cad';

export function convertGarmentPathToPatternPiece(
  path: GarmentVectorPath,
  existingCount: number,
): PatternPiece {
  // Garment Studio canvas is 600x540; map ~1px -> 1.8mm real garment scale centered at origin
  const scale = 1.8;
  const xs = path.nodes.map((n) => n.x);
  const ys = path.nodes.map((n) => n.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);

  const rawPoints = path.nodes.map((n, idx) => ({
    id: `cp-${Date.now()}-${idx}`,
    label: `V${idx + 1}`,
    xMm: Math.round((n.x - minX) * scale),
    yMm: Math.round((n.y - minY) * scale),
    gradeRuleId: idx < 2 ? 'neck-width' : 'chest-width',
  }));

  const lower = path.name.toLowerCase();
  let zone: PatternPlacementZone = path.view === 'back' ? 'back' : 'front';
  if (lower.includes('sleeve')) zone = 'sleeve';
  else if (lower.includes('collar') || lower.includes('lapel')) zone = 'collar';
  else if (lower.includes('skirt')) zone = 'skirt';
  else if (lower.includes('pant') || lower.includes('trouser') || lower.includes('cargo')) zone = 'trouser';
  else if (lower.includes('hood')) zone = 'hood';
  else if (lower.includes('bag') || lower.includes('tote') || lower.includes('scarf')) zone = 'accessory';

  return {
    id: `piece-conv-${Date.now()}`,
    name: path.name,
    code: `CP-${String(existingCount + 1).padStart(2, '0')}`,
    cutQuantity: path.mirrored ? 2 : 1,
    mirrorOnFold: false,
    seamAllowanceMm: 12,
    grainlineAngleDeg: 0,
    offsetXMm: 60 + (existingCount % 3) * 280,
    offsetYMm: 50 + Math.floor(existingCount / 3) * 320,
    rotationDeg: 0,
    placementZone: zone,
    points: rawPoints.length >= 3 ? rawPoints : [
      { id: 'fb1', label: 'P1', xMm: 0, yMm: 0, gradeRuleId: 'center-front' },
      { id: 'fb2', label: 'P2', xMm: 180, yMm: 0, gradeRuleId: 'chest-width' },
      { id: 'fb3', label: 'P3', xMm: 180, yMm: 260, gradeRuleId: 'hem-length' },
      { id: 'fb4', label: 'P4', xMm: 0, yMm: 260, gradeRuleId: 'hem-length' },
    ],
    notches: [],
    drillMarks: [],
    darts: [],
  };
}

export interface Vec2 {
  x: number;
  y: number;
}

export function generateParametricPieces(m: BodyMeasurements): PatternPiece[] {
  const halfChest = m.chestMm / 2 + m.easeMm / 2;
  const halfWaist = m.waistMm / 2 + m.easeMm * 0.45;
  const halfHip = m.hipMm / 2 + m.easeMm * 0.5;
  const shoulder = m.shoulderWidthMm / 2;
  const backLen = m.backLengthMm;
  const armDepth = m.armholeDepthMm;
  const sleeveLen = m.sleeveLengthMm;

  const frontWidth = halfChest * 0.52;
  const backWidth = halfChest * 0.48;
  const waistFrontX = halfWaist * 0.51;
  const hipFrontX = halfHip * 0.52;
  const waistBackX = halfWaist * 0.49;
  const hipBackX = halfHip * 0.48;
  const totalLen = backLen + 230; // coat / blazer hip drop

  const frontPiece: PatternPiece = {
    id: 'piece-front-bodice',
    name: 'Front Bodice Panel',
    code: 'FB-01',
    cutQuantity: 2,
    mirrorOnFold: false,
    seamAllowanceMm: 15,
    grainlineAngleDeg: 0,
    offsetXMm: 40,
    offsetYMm: 40,
    rotationDeg: 0,
    placementZone: 'front',
    points: [
      { id: 'f1', label: 'CF Neck', xMm: 0, yMm: 78, gradeRuleId: 'neck-drop' },
      { id: 'f2', label: 'Lapel Break', xMm: -22, yMm: 210, gradeRuleId: 'center-front' },
      { id: 'f3', label: 'CF Hem', xMm: -22, yMm: totalLen, gradeRuleId: 'hem-length' },
      { id: 'f4', label: 'Side Hem', xMm: hipFrontX, yMm: totalLen, gradeRuleId: 'hip-width' },
      { id: 'f5', label: 'Side Waist', xMm: waistFrontX, yMm: backLen, gradeRuleId: 'waist-width' },
      { id: 'f6', label: 'Underarm', xMm: frontWidth, yMm: armDepth, gradeRuleId: 'chest-width' },
      { id: 'f7', label: 'Armhole Mid', xMm: shoulder * 0.92, yMm: armDepth * 0.55, gradeRuleId: 'shoulder-width' },
      { id: 'f8', label: 'Shoulder Tip', xMm: shoulder, yMm: 22, gradeRuleId: 'shoulder-width' },
      { id: 'f9', label: 'Neck Point', xMm: 76, yMm: 0, gradeRuleId: 'neck-width' },
    ],
    notches: [
      { id: 'nf1', edgeIndex: 4, t: 0.5, type: 'single' },
      { id: 'nf2', edgeIndex: 6, t: 0.45, type: 'single' },
    ],
    drillMarks: [
      { id: 'df1', xMm: frontWidth * 0.45, yMm: armDepth + 26, label: 'Bust Apex' },
      { id: 'df2', xMm: frontWidth * 0.55, yMm: backLen + 55, label: 'Pocket Flap' },
    ],
  };

  const backPiece: PatternPiece = {
    id: 'piece-back-bodice',
    name: 'Back Bodice Panel',
    code: 'BB-02',
    cutQuantity: 2,
    mirrorOnFold: false,
    seamAllowanceMm: 15,
    grainlineAngleDeg: 0,
    offsetXMm: 380,
    offsetYMm: 40,
    rotationDeg: 0,
    placementZone: 'back',
    points: [
      { id: 'b1', label: 'CB Neck', xMm: 0, yMm: 20, gradeRuleId: 'center-back' },
      { id: 'b2', label: 'CB Waist', xMm: 10, yMm: backLen, gradeRuleId: 'center-back' },
      { id: 'b3', label: 'CB Hem', xMm: 8, yMm: totalLen, gradeRuleId: 'hem-length' },
      { id: 'b4', label: 'Side Hem', xMm: hipBackX, yMm: totalLen, gradeRuleId: 'hip-width' },
      { id: 'b5', label: 'Side Waist', xMm: waistBackX, yMm: backLen, gradeRuleId: 'waist-width' },
      { id: 'b6', label: 'Underarm', xMm: backWidth, yMm: armDepth, gradeRuleId: 'chest-width' },
      { id: 'b7', label: 'Back Armhole', xMm: shoulder * 0.94, yMm: armDepth * 0.52, gradeRuleId: 'shoulder-width' },
      { id: 'b8', label: 'Shoulder Tip', xMm: shoulder, yMm: 18, gradeRuleId: 'shoulder-width' },
      { id: 'b9', label: 'Neck Point', xMm: 78, yMm: 0, gradeRuleId: 'neck-width' },
    ],
    notches: [
      { id: 'nb1', edgeIndex: 4, t: 0.5, type: 'single' },
      { id: 'nb2', edgeIndex: 6, t: 0.5, type: 'double' },
    ],
    drillMarks: [
      { id: 'db1', xMm: backWidth * 0.42, yMm: backLen, label: 'Back Dart' },
    ],
  };

  const sleeveWidth = Math.max(150, armDepth * 0.78);
  const capHeight = armDepth * 0.62;
  const cuffHalf = 135;

  const sleevePiece: PatternPiece = {
    id: 'piece-top-sleeve',
    name: 'Two-Piece Top Sleeve',
    code: 'SL-03',
    cutQuantity: 2,
    mirrorOnFold: false,
    seamAllowanceMm: 12,
    grainlineAngleDeg: 0,
    offsetXMm: 710,
    offsetYMm: 40,
    rotationDeg: 0,
    placementZone: 'sleeve',
    points: [
      { id: 's1', label: 'Cap Crown', xMm: sleeveWidth / 2, yMm: 0, gradeRuleId: 'sleeve-cap' },
      { id: 's2', label: 'Front Cap', xMm: sleeveWidth * 0.88, yMm: capHeight * 0.52, gradeRuleId: 'chest-width' },
      { id: 's3', label: 'Front Underarm', xMm: sleeveWidth, yMm: capHeight, gradeRuleId: 'chest-width' },
      { id: 's4', label: 'Front Cuff', xMm: (sleeveWidth + cuffHalf) / 2, yMm: sleeveLen, gradeRuleId: 'hem-length' },
      { id: 's5', label: 'Back Cuff', xMm: (sleeveWidth - cuffHalf) / 2, yMm: sleeveLen, gradeRuleId: 'hem-length' },
      { id: 's6', label: 'Back Underarm', xMm: 0, yMm: capHeight, gradeRuleId: 'center-back' },
      { id: 's7', label: 'Back Cap', xMm: sleeveWidth * 0.14, yMm: capHeight * 0.5, gradeRuleId: 'center-back' },
    ],
    notches: [
      { id: 'ns1', edgeIndex: 0, t: 0.1, type: 'single' },
      { id: 'ns2', edgeIndex: 6, t: 0.5, type: 'double' },
    ],
    drillMarks: [],
  };

  const collarPiece: PatternPiece = {
    id: 'piece-collar',
    name: 'Tailored Collar Stand',
    code: 'CL-04',
    cutQuantity: 2,
    mirrorOnFold: true,
    seamAllowanceMm: 10,
    grainlineAngleDeg: 90,
    offsetXMm: 710,
    offsetYMm: 700,
    rotationDeg: 0,
    placementZone: 'collar',
    points: [
      { id: 'c1', label: 'CB Fold Top', xMm: 0, yMm: 0, gradeRuleId: 'center-back' },
      { id: 'c2', label: 'Outer Collar Tip', xMm: 175, yMm: 24, gradeRuleId: 'neck-width' },
      { id: 'c3', label: 'Notch Corner', xMm: 162, yMm: 72, gradeRuleId: 'neck-width' },
      { id: 'c4', label: 'CB Neck Seam', xMm: 0, yMm: 64, gradeRuleId: 'center-back' },
    ],
    notches: [{ id: 'nc1', edgeIndex: 2, t: 0.5, type: 'single' }],
    drillMarks: [],
  };

  return [frontPiece, backPiece, sleevePiece, collarPiece];
}

export function computeGradedPoints(
  piece: PatternPiece,
  rules: GradingRule[],
  size: SizeCode,
): PatternPoint[] {
  const ruleMap = new Map(rules.map((r) => [r.ruleId, r]));
  return piece.points.map((pt) => {
    const rule = ruleMap.get(pt.gradeRuleId);
    const delta = rule?.sizeDeltas[size] ?? { dx: 0, dy: 0 };
    return {
      ...pt,
      xMm: pt.xMm + delta.dx,
      yMm: pt.yMm + delta.dy,
    };
  });
}

function polygonSignedArea(pts: Vec2[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}

export function computeSeamAllowancePolygon(points: Vec2[], offsetMm: number): Vec2[] {
  if (points.length < 3 || offsetMm <= 0) return points;

  // Ensure consistent winding for outward normals
  const signedArea = polygonSignedArea(points);
  const ccw = signedArea < 0; // In screen Y-down coordinates, negative signedArea is clockwise visually, positive is CCW
  const sign = ccw ? -1 : 1;

  const result: Vec2[] = [];
  const n = points.length;

  for (let i = 0; i < n; i++) {
    const prev = points[(i - 1 + n) % n];
    const curr = points[i];
    const next = points[(i + 1) % n];

    const e1x = curr.x - prev.x;
    const e1y = curr.y - prev.y;
    const len1 = Math.hypot(e1x, e1y) || 1;
    const n1x = (e1y / len1) * sign;
    const n1y = (-e1x / len1) * sign;

    const e2x = next.x - curr.x;
    const e2y = next.y - curr.y;
    const len2 = Math.hypot(e2x, e2y) || 1;
    const n2x = (e2y / len2) * sign;
    const n2y = (-e2x / len2) * sign;

    // Offset line 1: P1 + n1*d along direction (e1x, e1y)
    const p1x = curr.x + n1x * offsetMm;
    const p1y = curr.y + n1y * offsetMm;
    // Offset line 2: P2 + n2*d along direction (e2x, e2y)
    const p2x = curr.x + n2x * offsetMm;
    const p2y = curr.y + n2y * offsetMm;

    // Line-line intersection
    const det = e1x * e2y - e1y * e2x;
    if (Math.abs(det) < 1e-4) {
      result.push({ x: (p1x + p2x) / 2, y: (p1y + p2y) / 2 });
    } else {
      const dx = p2x - p1x;
      const dy = p2y - p1y;
      const t = (dx * e2y - dy * e2x) / det;
      const ix = p1x + t * e1x;
      const iy = p1y + t * e1y;
      // Miter clamp to prevent extreme spikes at acute corners
      const dist = Math.hypot(ix - curr.x, iy - curr.y);
      if (dist > offsetMm * 2.4) {
        const bx = n1x + n2x;
        const by = n1y + n2y;
        const blen = Math.hypot(bx, by) || 1;
        result.push({
          x: curr.x + (bx / blen) * offsetMm * 1.4,
          y: curr.y + (by / blen) * offsetMm * 1.4,
        });
      } else {
        result.push({ x: ix, y: iy });
      }
    }
  }
  return result;
}

export function computePolygonAreaCm2(points: Vec2[]): number {
  const areaMm2 = Math.abs(polygonSignedArea(points));
  return Number((areaMm2 / 100).toFixed(1));
}

export function computePerimeterMm(points: Vec2[]): number {
  let len = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    len += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return Number(len.toFixed(1));
}

export function distanceBetween(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export interface PatternValidationCheck {
  id: string;
  label: string;
  frontOrSourceMm: number;
  backOrTargetMm: number;
  deltaMm: number;
  status: 'pass' | 'warning';
  note: string;
}

export function validatePatternGeometry(
  pieces: PatternPiece[],
  rules: GradingRule[],
  size: SizeCode,
): PatternValidationCheck[] {
  const graded = pieces.map((p) => ({
    piece: p,
    pts: computeGradedPoints(p, rules, size).map((pt) => ({ x: pt.xMm, y: pt.yMm })),
  }));

  const front = graded.find((g) => g.piece.code === 'FB-01');
  const back = graded.find((g) => g.piece.code === 'BB-02');
  const sleeve = graded.find((g) => g.piece.code === 'SL-03');

  const checks: PatternValidationCheck[] = [];

  if (front && back && front.pts.length >= 9 && back.pts.length >= 9) {
    // Side seam length: index 3->4->5
    const frontSide =
      distanceBetween(front.pts[3], front.pts[4]) +
      distanceBetween(front.pts[4], front.pts[5]);
    const backSide =
      distanceBetween(back.pts[3], back.pts[4]) +
      distanceBetween(back.pts[4], back.pts[5]);
    const sideDelta = Number((frontSide - backSide).toFixed(1));
    checks.push({
      id: 'chk-side-seam',
      label: 'Side Seam Balance (FB-01 vs BB-02)',
      frontOrSourceMm: Number(frontSide.toFixed(1)),
      backOrTargetMm: Number(backSide.toFixed(1)),
      deltaMm: sideDelta,
      status: Math.abs(sideDelta) <= 4 ? 'pass' : 'warning',
      note:
        Math.abs(sideDelta) <= 4
          ? 'Within ±4.0mm tailoring tolerance.'
          : 'Side seam mismatch exceeds 4.0mm; review waist/hip drop.',
    });

    // Shoulder seam length: index 7->8
    const frontShoulder = distanceBetween(front.pts[7], front.pts[8]);
    const backShoulder = distanceBetween(back.pts[7], back.pts[8]);
    const shoulderDelta = Number((backShoulder - frontShoulder).toFixed(1));
    checks.push({
      id: 'chk-shoulder-seam',
      label: 'Shoulder Seam & Back Ease',
      frontOrSourceMm: Number(frontShoulder.toFixed(1)),
      backOrTargetMm: Number(backShoulder.toFixed(1)),
      deltaMm: shoulderDelta,
      status: shoulderDelta >= -2 && shoulderDelta <= 10 ? 'pass' : 'warning',
      note:
        shoulderDelta >= -2 && shoulderDelta <= 10
          ? 'Appropriate shoulder ease for tailored drape.'
          : 'Check shoulder point grade deltas between front & back.',
    });

    if (sleeve && sleeve.pts.length >= 7) {
      const armholeLen =
        distanceBetween(front.pts[5], front.pts[6]) +
        distanceBetween(front.pts[6], front.pts[7]) +
        distanceBetween(back.pts[5], back.pts[6]) +
        distanceBetween(back.pts[6], back.pts[7]);
      const sleeveCapLen =
        distanceBetween(sleeve.pts[5], sleeve.pts[6]) +
        distanceBetween(sleeve.pts[6], sleeve.pts[0]) +
        distanceBetween(sleeve.pts[0], sleeve.pts[1]) +
        distanceBetween(sleeve.pts[1], sleeve.pts[2]);
      const capEase = Number((sleeveCapLen - armholeLen).toFixed(1));
      checks.push({
        id: 'chk-sleeve-ease',
        label: 'Armhole vs Sleeve Cap Ease',
        frontOrSourceMm: Number(armholeLen.toFixed(1)),
        backOrTargetMm: Number(sleeveCapLen.toFixed(1)),
        deltaMm: capEase,
        status: capEase >= -12 && capEase <= 45 ? 'pass' : 'warning',
        note: 'Target sleeve cap ease: 5mm to 35mm for set-in tailored sleeve.',
      });
    }
  }

  if (pieces.length === 0) {
    return [
      {
        id: 'chk-empty',
        label: 'Blank Pattern Workspace',
        frontOrSourceMm: 0,
        backOrTargetMm: 0,
        deltaMm: 0,
        status: 'warning',
        note: 'Draft custom pattern pieces from scratch, import paths from Garment Studio, or generate a parametric base block.',
      },
    ];
  }

  // Universal piece integrity checks for custom/from-scratch pieces
  for (const g of graded) {
    const area = computePolygonAreaCm2(g.pts);
    const hasSa = g.piece.seamAllowanceMm > 0;
    if (g.pts.length < 3 || area < 10) {
      checks.push({
        id: `chk-area-${g.piece.id}`,
        label: `Geometry Check (${g.piece.code} ${g.piece.name})`,
        frontOrSourceMm: area,
        backOrTargetMm: 10,
        deltaMm: Number((area - 10).toFixed(1)),
        status: 'warning',
        note: 'Pattern piece requires at least 3 distinct vertices and >= 10 cm² net area.',
      });
    } else if (!hasSa) {
      checks.push({
        id: `chk-sa-${g.piece.id}`,
        label: `Seam Allowance (${g.piece.code} ${g.piece.name})`,
        frontOrSourceMm: g.piece.seamAllowanceMm,
        backOrTargetMm: 10,
        deltaMm: -10,
        status: 'warning',
        note: 'Zero seam allowance set; confirm raw-edge laser/overlock finish or add 10-15mm.',
      });
    }
  }

  return checks;
}

export interface NestedPlacement {
  pieceId: string;
  name: string;
  code: string;
  copyIndex: number;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  points: Vec2[];
}

export interface MarkerNestingResult {
  boltWidthMm: number;
  markerLengthMm: number;
  utilizationPct: number;
  totalPieceAreaCm2: number;
  placements: NestedPlacement[];
}

export function computeMarkerNesting(
  pieces: PatternPiece[],
  rules: GradingRule[],
  size: SizeCode,
  boltWidthMm: number,
): MarkerNestingResult {
  interface BoxItem {
    pieceId: string;
    name: string;
    code: string;
    copyIndex: number;
    widthMm: number;
    heightMm: number;
    areaMm2: number;
    points: Vec2[];
  }

  const items: BoxItem[] = [];
  for (const piece of pieces) {
    if (piece.points.length < 3) continue;
    const graded = computeGradedPoints(piece, rules, size).map((p) => ({
      x: p.xMm,
      y: p.yMm,
    }));
    const withSeam = computeSeamAllowancePolygon(graded, piece.seamAllowanceMm);
    const minX = Math.min(...withSeam.map((p) => p.x));
    const maxX = Math.max(...withSeam.map((p) => p.x));
    const minY = Math.min(...withSeam.map((p) => p.y));
    const maxY = Math.max(...withSeam.map((p) => p.y));
    const normPts = withSeam.map((p) => ({ x: p.x - minX, y: p.y - minY }));
    const widthMm = maxX - minX;
    const heightMm = maxY - minY;
    const areaMm2 = Math.abs(polygonSignedArea(normPts));

    for (let c = 0; c < piece.cutQuantity; c++) {
      items.push({
        pieceId: piece.id,
        name: piece.name,
        code: piece.code,
        copyIndex: c + 1,
        widthMm,
        heightMm,
        areaMm2,
        points: normPts,
      });
    }
  }

  // Sort tallest height first (horizontal marker layout: X = marker length, Y = bolt width)
  // For horizontal bolt: length along X, boltWidth along Y
  const gapMm = 12;
  items.sort((a, b) => b.heightMm - a.heightMm);

  let cursorX = gapMm;
  let cursorY = gapMm;
  let columnMaxWidth = 0;
  const placements: NestedPlacement[] = [];

  for (const item of items) {
    if (cursorY + item.heightMm + gapMm > boltWidthMm && cursorY > gapMm) {
      cursorX += columnMaxWidth + gapMm;
      cursorY = gapMm;
      columnMaxWidth = 0;
    }
    placements.push({
      pieceId: item.pieceId,
      name: item.name,
      code: item.code,
      copyIndex: item.copyIndex,
      xMm: cursorX,
      yMm: cursorY,
      widthMm: item.widthMm,
      heightMm: item.heightMm,
      points: item.points,
    });
    cursorY += item.heightMm + gapMm;
    columnMaxWidth = Math.max(columnMaxWidth, item.widthMm);
  }

  const markerLengthMm = Math.max(400, Math.round(cursorX + columnMaxWidth + gapMm));
  const totalPieceAreaMm2 = items.reduce((acc, it) => acc + it.areaMm2, 0);
  const boltAreaMm2 = markerLengthMm * boltWidthMm;
  const utilizationPct = Number(
    Math.min(98, (totalPieceAreaMm2 / Math.max(1, boltAreaMm2)) * 100).toFixed(1),
  );

  return {
    boltWidthMm,
    markerLengthMm,
    utilizationPct,
    totalPieceAreaCm2: Number((totalPieceAreaMm2 / 100).toFixed(1)),
    placements,
  };
}

export function exportPatternsToDXF(
  pieces: PatternPiece[],
  rules: GradingRule[],
  size: SizeCode,
): string {
  const lines: string[] = [
    '0',
    'SECTION',
    '2',
    'HEADER',
    '9',
    '$INSUNITS',
    '70',
    '4', // 4 = Millimeters
    '0',
    'ENDSEC',
    '0',
    'SECTION',
    '2',
    'ENTITIES',
  ];

  for (const piece of pieces) {
    if (piece.points.length < 3) continue;
    const pts = computeGradedPoints(piece, rules, size).map((p) => ({
      x: p.xMm + piece.offsetXMm,
      y: -(p.yMm + piece.offsetYMm), // CAD Y-up
    }));
    const seamPts = computeSeamAllowancePolygon(
      computeGradedPoints(piece, rules, size).map((p) => ({
        x: p.xMm + piece.offsetXMm,
        y: p.yMm + piece.offsetYMm,
      })),
      piece.seamAllowanceMm,
    ).map((p) => ({ x: p.x, y: -p.y }));

    // Net Sew Line (Layer SEAM)
    lines.push('0', 'LWPOLYLINE', '8', 'SEAM', '90', String(pts.length), '70', '1');
    for (const p of pts) {
      lines.push('10', p.x.toFixed(2), '20', p.y.toFixed(2));
    }

    // Cut Line with Seam Allowance (Layer CUT)
    lines.push('0', 'LWPOLYLINE', '8', 'CUT', '90', String(seamPts.length), '70', '1');
    for (const p of seamPts) {
      lines.push('10', p.x.toFixed(2), '20', p.y.toFixed(2));
    }

    // Piece label annotation
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    lines.push(
      '0',
      'TEXT',
      '8',
      'ANNOTATION',
      '10',
      cx.toFixed(2),
      '20',
      cy.toFixed(2),
      '40',
      '14',
      '1',
      `${piece.code} ${piece.name} [${size}] CUT x${piece.cutQuantity}`,
    );
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n');
}
