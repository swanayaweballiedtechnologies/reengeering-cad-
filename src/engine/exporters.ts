import {
  GarmentVectorPath,
  GarmentView,
  ReachCadProject,
  SIZE_ORDER,
  SizeCode,
} from '../types/cad';
import {
  computeGradedPoints,
  computeSeamAllowancePolygon,
  exportPatternsToDXF,
} from './geometry';

export function triggerDownload(filename: string, content: string | Blob, mimeType: string) {
  const blob =
    content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildVectorPathD(
  nodes: GarmentVectorPath['nodes'],
  closed: boolean,
  mirrorXAxis?: number,
): string {
  if (nodes.length === 0) return '';
  const mapX = (x: number) => (mirrorXAxis !== undefined ? 2 * mirrorXAxis - x : x);
  let d = `M ${mapX(nodes[0].x).toFixed(1)} ${nodes[0].y.toFixed(1)}`;
  for (let i = 1; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.cx !== undefined && n.cy !== undefined) {
      d += ` Q ${mapX(n.cx).toFixed(1)} ${n.cy.toFixed(1)} ${mapX(n.x).toFixed(1)} ${n.y.toFixed(1)}`;
    } else {
      d += ` L ${mapX(n.x).toFixed(1)} ${n.y.toFixed(1)}`;
    }
  }
  if (closed) d += ' Z';
  return d;
}

export function generateGarmentFlatSvg(
  paths: GarmentVectorPath[],
  visibleLayerIds: Set<string>,
  view: GarmentView,
): string {
  const viewPaths = paths.filter(
    (p) => p.view === view && visibleLayerIds.has(p.layerId),
  );
  const elements: string[] = [];

  for (const p of viewPaths) {
    const dash =
      p.lineStyle === 'topstitch'
        ? 'stroke-dasharray="4 3"'
        : p.lineStyle === 'overlock'
          ? 'stroke-dasharray="2 2"'
          : p.lineStyle === 'fold'
            ? 'stroke-dasharray="8 4 2 4"'
            : '';

    const dMain = buildVectorPathD(p.nodes, p.closed);
    elements.push(
      `<path d="${dMain}" fill="${p.fillColor}" stroke="${p.strokeColor}" stroke-width="${p.strokeWidth}" stroke-linejoin="round" stroke-linecap="round" ${dash} />`,
    );
    if (p.mirrored) {
      const dMir = buildVectorPathD(p.nodes, p.closed, 300);
      elements.push(
        `<path d="${dMir}" fill="${p.fillColor}" stroke="${p.strokeColor}" stroke-width="${p.strokeWidth}" stroke-linejoin="round" stroke-linecap="round" ${dash} />`,
      );
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 540" width="600" height="540">
  <rect width="600" height="540" fill="#FFFFFF" />
  ${elements.join('\n  ')}
</svg>`;
}

export function exportSvgAsPng(svgString: string, filename: string, width = 1200, height = 1080) {
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((pngBlob) => {
        if (pngBlob) triggerDownload(filename, pngBlob, 'image/png');
        URL.revokeObjectURL(url);
      }, 'image/png');
    } else {
      URL.revokeObjectURL(url);
    }
  };
  img.src = url;
}

export function exportPatternSheetSvg(project: ReachCadProject, size: SizeCode): string {
  const parts: string[] = [];
  for (const piece of project.patterns) {
    if (piece.points.length < 3) continue;
    const graded = computeGradedPoints(piece, project.gradingRules, size).map((pt) => ({
      x: pt.xMm + piece.offsetXMm,
      y: pt.yMm + piece.offsetYMm,
    }));
    const seam = computeSeamAllowancePolygon(graded, piece.seamAllowanceMm);
    const polyPts = graded.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const seamPts = seam.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const cx = graded.reduce((s, p) => s + p.x, 0) / graded.length;
    const cy = graded.reduce((s, p) => s + p.y, 0) / graded.length;
    parts.push(`
      <g>
        <polygon points="${seamPts}" fill="none" stroke="#64748B" stroke-width="1.2" stroke-dasharray="6 4" />
        <polygon points="${polyPts}" fill="rgba(37,99,235,0.06)" stroke="#0F172A" stroke-width="1.8" />
        <text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" font-family="sans-serif" font-size="14" font-weight="600" text-anchor="middle" fill="#0F172A">${piece.code} ${piece.name} (${size})</text>
      </g>
    `);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1150 920" width="1150mm" height="920mm">
  <rect width="1150" height="920" fill="#FFFFFF" />
  ${parts.join('\n')}
</svg>`;
}

export function exportNativeProjectFile(project: ReachCadProject, ext: 'rcf' | 'rgar' | 'rpat' | 'rtxt' | 'rtech' | 'rcol') {
  const slug = project.projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  let payload: unknown = project;
  if (ext === 'rgar') {
    payload = { format: 'REACH_CAD_GARMENT_V1', projectName: project.projectName, layers: project.garmentLayers, paths: project.garmentPaths };
  } else if (ext === 'rpat') {
    payload = { format: 'REACH_CAD_PATTERN_V1', unit: 'mm', baseSize: project.baseSize, measurements: project.measurements, patterns: project.patterns, gradingRules: project.gradingRules };
  } else if (ext === 'rtxt') {
    payload = { format: 'REACH_CAD_TEXTILE_V1', textile: project.textile };
  } else if (ext === 'rtech') {
    payload = { format: 'REACH_CAD_TECHPACK_V1', techPack: project.techPack, measurements: project.measurements };
  } else if (ext === 'rcol') {
    payload = { format: 'REACH_CAD_COLLECTION_V1', collection: project.collection };
  }
  triggerDownload(`${slug}.${ext}`, JSON.stringify(payload, null, 2), 'application/json');
}

export function exportPatternDxfFile(project: ReachCadProject, size: SizeCode) {
  const slug = project.projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const dxf = exportPatternsToDXF(project.patterns, project.gradingRules, size);
  triggerDownload(`${slug}-${size}.dxf`, dxf, 'application/dxf');
}

export function exportTechPackCsv(project: ReachCadProject) {
  const slug = project.projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const rows: string[] = [
    'SECTION,ITEM_OR_POM,DESCRIPTION_OR_SPEC,SUPPLIER_OR_SIZE,QTY_OR_VALUE,UNIT,COST_OR_TOLERANCE',
  ];
  for (const b of project.techPack.bom) {
    rows.push(
      `BOM,"${b.itemType}","${b.description.replace(/"/g, '""')}","${b.supplier.replace(/"/g, '""')}",${b.quantity},${b.unit},${b.unitCost.toFixed(2)}`,
    );
  }
  const m = project.measurements;
  const pomRows: [string, number, number][] = [
    ['Chest / Bust (mm)', m.chestMm, 12],
    ['Waist (mm)', m.waistMm, 11],
    ['Hip (mm)', m.hipMm, 12],
    ['Shoulder Width (mm)', m.shoulderWidthMm, 6],
    ['Center Back Length (mm)', m.backLengthMm, 8],
    ['Sleeve Length (mm)', m.sleeveLengthMm, 7],
  ];
  for (const [label, baseVal, step] of pomRows) {
    const baseIdx = SIZE_ORDER.indexOf(project.baseSize);
    for (let i = 0; i < SIZE_ORDER.length; i++) {
      const val = baseVal + (i - baseIdx) * step;
      rows.push(
        `MEASUREMENT,"${label}","${project.techPack.styleCode}",${SIZE_ORDER[i]},${val},mm,±${project.techPack.toleranceMm}mm`,
      );
    }
  }
  triggerDownload(`${slug}-techpack.csv`, rows.join('\n'), 'text/csv');
}

export function validateImportedProject(raw: unknown): ReachCadProject | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<ReachCadProject>;
  if (
    obj.format !== 'REACH_CAD_PROJECT_V1' ||
    typeof obj.projectName !== 'string' ||
    !Array.isArray(obj.patterns) ||
    !Array.isArray(obj.garmentPaths) ||
    !obj.measurements ||
    !obj.textile ||
    !obj.techPack
  ) {
    return null;
  }
  return obj as ReachCadProject;
}
