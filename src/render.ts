import type { Doc, Label, Line, LineType, Sprite } from './doc';
import { spriteById, worldSize } from './sprites';

export type Sel = { type: 'sprite'; obj: Sprite } | { type: 'line'; obj: Line } | { type: 'label'; obj: Label } | null;
export interface Cam { x: number; y: number; zoom: number }
export interface Overlay {
  sel: Sel;
  draft: { type: LineType; pts: [number, number][] } | null;
  cursor: [number, number] | null;      // world position
  ring: number | null;                  // brush radius in screen px
}

export const visible = (min: number, max: number, z: number) => z >= min && z < max;

export const LINE_STYLE: Record<LineType, { w: number; minPx: number; color: string; edge: string | null; dash: number[]; minZoom: number }> = {
  river: { w: 9, minPx: 1.8, color: '#5aa2d6', edge: '#2f6a9c', dash: [], minZoom: 0 },
  road: { w: 4, minPx: 1.4, color: '#8a5a2b', edge: null, dash: [2.5, 1.8], minZoom: 0.12 },
  border: { w: 3, minPx: 1.6, color: '#9b2f2f', edge: null, dash: [5, 2, 1, 2], minZoom: 0 },
};

export const labelFont = (l: Label) => `600 ${l.size}px Palatino, "Palatino Linotype", Georgia, serif`;

export function tracePath(ctx: CanvasRenderingContext2D, p: [number, number][]) {
  ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
  if (p.length === 2) { ctx.lineTo(p[1][0], p[1][1]); return; }
  for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
  ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
}

function drawLine(ctx: CanvasRenderingContext2D, type: LineType, pts: [number, number][], z: number) {
  const st = LINE_STYLE[type], lw = Math.max(st.w, st.minPx / z);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  tracePath(ctx, pts);
  if (st.edge) { ctx.setLineDash([]); ctx.strokeStyle = st.edge; ctx.lineWidth = lw + 2.5 / z; ctx.stroke(); }
  ctx.setLineDash(st.dash.map(d => d * lw)); ctx.strokeStyle = st.color; ctx.lineWidth = lw; ctx.stroke(); ctx.setLineDash([]);
}

export function drawLabel(ctx: CanvasRenderingContext2D, l: Label) {
  ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.rot);
  ctx.font = labelFont(l); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  (ctx as any).letterSpacing = l.size > 90 ? `${l.size * 0.12}px` : '0px';
  ctx.lineJoin = 'round'; ctx.lineWidth = l.size * 0.16; ctx.strokeStyle = 'rgba(247,238,214,0.92)'; ctx.strokeText(l.text, 0, 0);
  ctx.fillStyle = '#2b1d0e'; ctx.fillText(l.text, 0, 0); ctx.restore();
}

export function labelHalfSize(ctx: CanvasRenderingContext2D, l: Label) {
  ctx.save(); ctx.font = labelFont(l); (ctx as any).letterSpacing = l.size > 90 ? `${l.size * 0.12}px` : '0px';
  const w = ctx.measureText(l.text).width; ctx.restore(); return { hw: w / 2, hh: l.size * 0.6 };
}

export function render(ctx: CanvasRenderingContext2D, doc: Doc, cam: Cam, W: number, H: number, dpr: number, ov?: Overlay) {
  const z = cam.zoom;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.setLineDash([]);
  ctx.fillStyle = '#2c5f8a'; ctx.fillRect(0, 0, W * dpr, H * dpr);
  ctx.setTransform(z * dpr, 0, 0, z * dpr, (W / 2 - cam.x * z) * dpr, (H / 2 - cam.y * z) * dpr);
  const x0 = cam.x - W / 2 / z, y0 = cam.y - H / 2 / z, x1 = cam.x + W / 2 / z, y1 = cam.y + H / 2 / z;
  doc.terrain.draw(ctx, { x0, y0, x1, y1 });

  for (const t of ['river', 'road', 'border'] as LineType[])
    for (const l of doc.lines) if (l.type === t && z >= LINE_STYLE[t].minZoom) drawLine(ctx, t, l.pts, z);

  const vis = doc.sprites.filter(s => {
    const k = spriteById(s.kind); if (!k || !visible(k.minZoom, k.maxZoom, z)) return false;
    const m = Math.max(k.w, k.h) * k.k * s.scale;
    return s.x > x0 - m && s.x < x1 + m && s.y > y0 - m && s.y < y1 + m;
  }).sort((a, b) => a.y - b.y);
  for (const s of vis) {
    const k = spriteById(s.kind), { w, h } = worldSize(k, s.scale);
    if (!k.img.complete || !k.img.naturalWidth) continue;
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot); ctx.drawImage(k.img, -w / 2, -h / 2, w, h); ctx.restore();
  }
  for (const l of doc.labels) if (visible(l.minZoom, l.maxZoom, z)) drawLabel(ctx, l);
  if (!ov) return;

  // ---- editor overlays ----
  const sel = ov.sel;
  ctx.lineWidth = 2 / z; ctx.strokeStyle = '#ffd24a';
  if (sel?.type === 'sprite') {
    const k = spriteById(sel.obj.kind), { w, h } = worldSize(k, sel.obj.scale);
    ctx.save(); ctx.translate(sel.obj.x, sel.obj.y); ctx.rotate(sel.obj.rot); ctx.strokeRect(-w / 2, -h / 2, w, h); ctx.restore();
  } else if (sel?.type === 'label') {
    const { hw, hh } = labelHalfSize(ctx, sel.obj);
    ctx.save(); ctx.translate(sel.obj.x, sel.obj.y); ctx.rotate(sel.obj.rot); ctx.setLineDash([6 / z, 4 / z]); ctx.strokeRect(-hw, -hh, hw * 2, hh * 2); ctx.restore();
  } else if (sel?.type === 'line') {
    tracePath(ctx, sel.obj.pts); ctx.setLineDash([8 / z, 5 / z]); ctx.stroke(); ctx.setLineDash([]);
    const r = 5 / z; ctx.fillStyle = '#fff';
    for (const [px, py] of sel.obj.pts) { ctx.fillRect(px - r, py - r, 2 * r, 2 * r); ctx.strokeRect(px - r, py - r, 2 * r, 2 * r); }
  }
  if (ov.draft && ov.draft.pts.length) {
    const pts = [...ov.draft.pts]; if (ov.cursor) pts.push(ov.cursor);
    ctx.globalAlpha = 0.8;
    if (pts.length >= 2) drawLine(ctx, ov.draft.type, pts, z);
    ctx.globalAlpha = 1; ctx.fillStyle = '#ffd24a'; const r = 4 / z;
    for (const [px, py] of ov.draft.pts) ctx.fillRect(px - r, py - r, 2 * r, 2 * r);
  }
  if (ov.ring && ov.cursor) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath(); ctx.arc((ov.cursor[0] - cam.x) * z + W / 2, (ov.cursor[1] - cam.y) * z + H / 2, ov.ring, 0, Math.PI * 2);
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
  }
}
