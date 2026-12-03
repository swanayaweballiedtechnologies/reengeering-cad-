import { TextileColourway, TextileDesign } from '../types/cad';

export function getActiveColourway(textile: TextileDesign): TextileColourway {
  return (
    textile.colourways.find((c) => c.id === textile.activeColourwayId) ??
    textile.colourways[0]
  );
}

export function drawMotifCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  textile: TextileDesign,
  cw: TextileColourway,
) {
  ctx.save();
  ctx.translate(x, y);

  if (textile.motif === 'herringbone') {
    const step = Math.max(8, Math.round(12 / Math.max(0.5, textile.motifScale)));
    ctx.strokeStyle = cw.accentHex;
    ctx.lineWidth = Math.max(1.5, w * 0.025);
    for (let yy = -h; yy < h * 2; yy += step) {
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(w * 0.5, yy + step * 0.8);
      ctx.lineTo(w, yy);
      ctx.stroke();
    }
    ctx.strokeStyle = cw.secondaryHex;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    for (let yy = -h + step / 2; yy < h * 2; yy += step) {
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(w * 0.5, yy + step * 0.8);
      ctx.lineTo(w, yy);
      ctx.stroke();
    }
  } else if (textile.motif === 'houndstooth') {
    const cell = w / 2;
    ctx.fillStyle = cw.accentHex;
    ctx.fillRect(0, 0, cell, cell);
    ctx.fillStyle = cw.secondaryHex;
    ctx.beginPath();
    ctx.moveTo(cell, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(cell, cell);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, cell);
    ctx.lineTo(cell, cell);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = cw.threadHex;
    ctx.fillRect(cell * 0.75, cell * 0.75, cell * 0.5, cell * 0.5);
  } else if (textile.motif === 'pinstripe') {
    const spacing = Math.max(14, w / 4);
    for (let xx = spacing / 2; xx < w; xx += spacing) {
      ctx.strokeStyle = cw.secondaryHex;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(xx, 0);
      ctx.lineTo(xx, h);
      ctx.stroke();
      ctx.strokeStyle = cw.accentHex;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(xx + 4, 0);
      ctx.lineTo(xx + 4, h);
      ctx.stroke();
    }
  } else if (textile.motif === 'windowpane') {
    ctx.strokeStyle = cw.secondaryHex;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
    ctx.strokeStyle = cw.accentHex;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
  } else {
    // Botanical woven motif
    const cx = w / 2;
    const cy = h / 2;
    const r = Math.min(w, h) * 0.24 * textile.motifScale;
    ctx.strokeStyle = cw.secondaryHex;
    ctx.lineWidth = 1.6;
    for (let a = 0; a < 6; a++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((a * Math.PI) / 3);
      ctx.beginPath();
      ctx.ellipse(r * 0.75, 0, r * 0.65, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fillStyle = cw.accentHex;
      ctx.globalAlpha = 0.55;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = cw.secondaryHex;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Render custom user motif stamps wrapped seamlessly across cell boundaries
  for (const st of textile.customStamps) {
    const sx = st.xNorm * w;
    const sy = st.yNorm * h;
    const sr = st.radiusNorm * Math.min(w, h);
    ctx.fillStyle = st.colorHex;
    for (const ox of [-w, 0, w]) {
      for (const oy of [-h, 0, h]) {
        const px = sx + ox;
        const py = sy + oy;
        if (px < -sr || px > w + sr || py < -sr || py > h + sr) continue;
        ctx.beginPath();
        if (st.shape === 'circle') {
          ctx.arc(px, py, sr, 0, Math.PI * 2);
        } else if (st.shape === 'diamond') {
          ctx.moveTo(px, py - sr);
          ctx.lineTo(px + sr, py);
          ctx.lineTo(px, py + sr);
          ctx.lineTo(px - sr, py);
          ctx.closePath();
        } else {
          ctx.rect(px - sr, py - sr * 0.28, sr * 2, sr * 0.56);
          ctx.rect(px - sr * 0.28, py - sr, sr * 0.56, sr * 2);
        }
        ctx.fill();
      }
    }
  }

  ctx.restore();
}

export function renderSeamlessTextileCanvas(
  canvas: HTMLCanvasElement,
  textile: TextileDesign,
  tileCols = 4,
  tileRows = 4,
  showSeamGrid = false,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const cw = getActiveColourway(textile);
  const w = canvas.width;
  const h = canvas.height;
  const cellW = w / tileCols;
  const cellH = h / tileRows;

  ctx.fillStyle = cw.baseHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle woven yarn micro-grain
  ctx.fillStyle = cw.threadHex;
  ctx.globalAlpha = 0.12;
  for (let y = 0; y < h; y += 3) {
    ctx.fillRect(0, y, w, 1);
  }
  ctx.globalAlpha = 1;

  for (let col = -1; col <= tileCols; col++) {
    for (let row = -1; row <= tileRows; row++) {
      let drawX = col * cellW;
      let drawY = row * cellH;
      if (textile.repeatType === 'half-drop' && Math.abs(col) % 2 === 1) {
        drawY += cellH * 0.5;
      } else if (textile.repeatType === 'brick' && Math.abs(row) % 2 === 1) {
        drawX += cellW * 0.5;
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(drawX, drawY, cellW, cellH);
      ctx.clip();
      drawMotifCell(ctx, drawX, drawY, cellW, cellH, textile, cw);
      ctx.restore();

      if (showSeamGrid) {
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.55)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(drawX, drawY, cellW, cellH);
        ctx.setLineDash([]);
      }
    }
  }
}
