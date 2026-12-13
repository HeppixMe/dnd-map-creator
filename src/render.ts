import type { Doc, Label, Line, LineType, Sprite } from './doc';
import { spriteById, worldSize } from './sprites';
import { CELL, SEA_RGB } from './terrain';
import type { Layers } from './types';

export type SelObj = { type: 'sprite'; obj: Sprite } | { type: 'line'; obj: Line } | { type: 'label'; obj: Label };
export type Sel = SelObj | null;
export interface Cam { x: number; y: number; zoom: number }
export interface Overlay {
  sel: Sel;
  multi: SelObj[];
  marquee: { x0: number; y0: number; x1: number; y1: number } | null;
  hover: Sel;
  ghost: { kind: string; x: number; y: number } | null;   // sprite preview under the cursor
  draft: { type: LineType; pts: [number, number][] } | null;
  cursor: [number, number] | null;      // world position
  ring: number | null;                  // brush radius in screen px
}

export const ALL_LAYERS: Layers = { terrain: true, lines: true, sprites: true, labels: true };
export const visible = (min: number, max: number, z: number) => z >= min && z < max;

export const LINE_STYLE: Record<LineType, { w: number; minPx: number; color: string; edge: string | null; dash: number[]; minZoom: number }> = {
  river: { w: 9, minPx: 1.8, color: '#5aa2d6', edge: '#2f6a9c', dash: [], minZoom: 0 },
  road: { w: 5, minPx: 1.6, color: '#8a5a2b', edge: null, dash: [2.5, 1.8], minZoom: 0.12 },
  border: { w: 3, minPx: 1.6, color: '#9b2f2f', edge: null, dash: [5, 2, 1, 2], minZoom: 0 },
};

export const labelFont = (l: Label) => `600 ${l.size}px Palatino, "Palatino Linotype", Georgia, serif`;

export function tracePath(ctx: CanvasRenderingContext2D, p: [number, number][]) {
  ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
  if (p.length === 2) { ctx.lineTo(p[1][0], p[1][1]); return; }
  for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
  ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
}

/** Dense points along the same smooth curve that tracePath draws (quadratic curves through the midpoints). */
function samplePath(p: [number, number][], steps = 14): [number, number][] {
  const out: [number, number][] = [[p[0][0], p[0][1]]];
  if (p.length === 2) { for (let t = 1; t <= steps; t++) out.push([p[0][0] + (p[1][0] - p[0][0]) * t / steps, p[0][1] + (p[1][1] - p[0][1]) * t / steps]); return out; }
  let s = p[0];
  for (let i = 1; i < p.length - 1; i++) {
    const c = p[i], e: [number, number] = [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2];
    for (let t = 1; t <= steps; t++) { const u = t / steps, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), d = u * u; out.push([a * s[0] + b * c[0] + d * e[0], a * s[1] + b * c[1] + d * e[1]]); }
    s = e;
  }
  out.push([p[p.length - 1][0], p[p.length - 1][1]]); return out;
}

/** Filled ribbon along a polyline whose width grows from `w0` to `w1` (rivers widen towards the mouth). */
function ribbon(ctx: CanvasRenderingContext2D, pts: [number, number][], w0: number, w1: number, extra: number) {
  const n = pts.length, len = [0]; for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[n - 1] || 1, L: [number, number][] = [], R: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
    const hw = (w0 + (w1 - w0) * (len[i] / total)) / 2 + extra, nx = -dy / m * hw, ny = dx / m * hw;
    L.push([pts[i][0] + nx, pts[i][1] + ny]); R.push([pts[i][0] - nx, pts[i][1] - ny]);
  }
  ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]); for (const q of L) ctx.lineTo(q[0], q[1]); for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(pts[n - 1][0], pts[n - 1][1], (w1 / 2 + extra), 0, Math.PI * 2); ctx.fill();   // rounded mouth
}

function drawLine(ctx: CanvasRenderingContext2D, type: LineType, pts: [number, number][], z: number) {
  const st = LINE_STYLE[type], lw = Math.max(st.w, st.minPx / z);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash([]);
  if (type === 'river') {
    const dense = samplePath(pts);
    ctx.fillStyle = st.edge!; ribbon(ctx, dense, lw * 0.3, lw, 1.3 / z);
    ctx.fillStyle = st.color; ribbon(ctx, dense, lw * 0.3, lw, 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = Math.max(lw * 0.12, 0.8 / z); tracePath(ctx, pts); ctx.stroke();   // glint along the flow
  } else if (type === 'road') {
    tracePath(ctx, pts);
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = lw + 2.4 / z; ctx.stroke();
    ctx.strokeStyle = '#ecd6a0'; ctx.lineWidth = lw; ctx.stroke();
    ctx.setLineDash([lw * 1.5, lw * 1.2]); ctx.strokeStyle = '#a8733a'; ctx.lineWidth = Math.max(lw * 0.26, 0.7 / z); ctx.stroke(); ctx.setLineDash([]);
  } else {
    tracePath(ctx, pts);
    ctx.strokeStyle = 'rgba(255,244,214,0.55)'; ctx.lineWidth = lw + 3.5 / z; ctx.stroke();
    ctx.setLineDash(st.dash.map(d => d * lw)); ctx.strokeStyle = st.color; ctx.lineWidth = lw; ctx.stroke(); ctx.setLineDash([]);
  }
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

/**
 * Whole-map export shows every label at once, so labels of different zoom levels often collide. Biggest labels stay put;
 * each smaller one that overlaps is moved to the nearest free spot (never hidden). Returns the offsets of the moved labels.
 */
export function spreadLabels(ctx: CanvasRenderingContext2D, labels: Label[], enabled = true) {
  const out = new Map<Label, [number, number]>(); if (!enabled) return out;
  type B = { x0: number; y0: number; x1: number; y1: number };
  const box = (l: Label, dx: number, dy: number, hw: number, hh: number): B => {
    const c = Math.abs(Math.cos(l.rot)), s = Math.abs(Math.sin(l.rot)), ex = hw * c + hh * s, ey = hw * s + hh * c;
    return { x0: l.x + dx - ex, y0: l.y + dy - ey, x1: l.x + dx + ex, y1: l.y + dy + ey };
  };
  const hit = (a: B, b: B) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  const placed: B[] = [], dirs: [number, number][] = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  for (const l of [...labels].sort((a, b) => b.size - a.size)) {
    const { hw, hh } = labelHalfSize(ctx, l); let b = box(l, 0, 0, hw, hh);
    if (placed.some(p => hit(p, b))) {
      search: for (let k = 1; k <= 14; k++) for (const [ux, uy] of dirs) {
        const dx = ux * k * hw * 0.35, dy = uy * k * hh * 1.05, nb = box(l, dx, dy, hw, hh);
        if (!placed.some(p => hit(p, nb))) { out.set(l, [dx, dy]); b = nb; break search; }
      }
    }
    placed.push(b);
  }
  return out;
}

/** Box (centre, rotation, half sizes) of a selected sprite or label, in world units. */
export function selBox(ctx: CanvasRenderingContext2D, sel: Sel) {
  if (sel?.type === 'sprite') { const { w, h } = worldSize(spriteById(sel.obj.kind), sel.obj.scale); return { x: sel.obj.x, y: sel.obj.y, rot: sel.obj.rot, hw: w / 2, hh: h / 2 }; }
  if (sel?.type === 'label') { const { hw, hh } = labelHalfSize(ctx, sel.obj); return { x: sel.obj.x, y: sel.obj.y, rot: sel.obj.rot, hw, hh }; }
  return null;
}
type Box = NonNullable<ReturnType<typeof selBox>>;
const local = (b: Box, lx: number, ly: number): [number, number] => [b.x + lx * Math.cos(b.rot) - ly * Math.sin(b.rot), b.y + lx * Math.sin(b.rot) + ly * Math.cos(b.rot)];
/** World positions of the rotate handle (above the box) and the scale handle (bottom-right corner). */
export function handlePositions(b: Box, z: number) { return { rotate: local(b, 0, -(b.hh + 26 / z)), scale: local(b, b.hw, b.hh), top: local(b, 0, -b.hh) }; }

/** Options: ov = editor overlays (omitted for exports), showAll = ignore zoom ranges, layers = visibility toggles. */
export interface RenderOpts { ov?: Overlay; showAll?: boolean; layers?: Layers; labelOffsets?: Map<Label, [number, number]> }
export function render(ctx: CanvasRenderingContext2D, doc: Doc, cam: Cam, W: number, H: number, dpr: number, opts: RenderOpts = {}) {
  const { ov, showAll = false, layers = ALL_LAYERS, labelOffsets } = opts;
  const z = cam.zoom, vis_ = (min: number, max: number) => showAll || visible(min, max, z);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.setLineDash([]);
  ctx.fillStyle = `rgb(${SEA_RGB[0]},${SEA_RGB[1]},${SEA_RGB[2]})`; ctx.fillRect(0, 0, W * dpr, H * dpr);
  ctx.setTransform(z * dpr, 0, 0, z * dpr, (W / 2 - cam.x * z) * dpr, (H / 2 - cam.y * z) * dpr);
  const x0 = cam.x - W / 2 / z, y0 = cam.y - H / 2 / z, x1 = cam.x + W / 2 / z, y1 = cam.y + H / 2 / z;
  if (layers.terrain) doc.terrain.draw(ctx, { x0, y0, x1, y1 }, z * dpr * CELL, ov ? 10 : Infinity);

  if (layers.lines) for (const t of ['river', 'road', 'border'] as LineType[])
    for (const l of doc.lines) if (l.type === t && (showAll || z >= LINE_STYLE[t].minZoom)) drawLine(ctx, t, l.pts, z);

  const vis = !layers.sprites ? [] : doc.sprites.filter(s => {
    const k = spriteById(s.kind); if (!k || !vis_(k.minZoom, k.maxZoom)) return false;
    const m = Math.max(k.w, k.h) * k.k * s.scale;
    return s.x > x0 - m && s.x < x1 + m && s.y > y0 - m && s.y < y1 + m;
  }).sort((a, b) => a.y - b.y);
  for (const s of vis) {
    const k = spriteById(s.kind), { w, h } = worldSize(k, s.scale);
    if (!k.img.complete || !k.img.naturalWidth) continue;
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot); ctx.drawImage(k.img, -w / 2, -h / 2, w, h); ctx.restore();
  }
  if (layers.labels) for (const l of doc.labels) if (vis_(l.minZoom, l.maxZoom)) {
    const off = labelOffsets?.get(l); drawLabel(ctx, off ? { ...l, x: l.x + off[0], y: l.y + off[1] } : l);
  }
  if (!ov) return;

  // ---- editor overlays ----
  if (ov.ghost) {
    const k = spriteById(ov.ghost.kind), { w, h } = worldSize(k, 1);
    if (k.img.complete && k.img.naturalWidth) { ctx.globalAlpha = 0.55; ctx.drawImage(k.img, ov.ghost.x - w / 2, ov.ghost.y - h / 2, w, h); ctx.globalAlpha = 1; }
  }
  const outline = (sel: Sel, color: string, width: number, dashed: boolean) => {
    if (!sel) return; ctx.lineWidth = width / z; ctx.strokeStyle = color; ctx.setLineDash(dashed ? [6 / z, 4 / z] : []);
    if (sel.type === 'line') { tracePath(ctx, sel.obj.pts); ctx.stroke(); ctx.setLineDash([]); return; }
    const b = selBox(ctx, sel)!; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot); ctx.strokeRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2); ctx.restore(); ctx.setLineDash([]);
  };
  {
    const lock = (o: { x: number; y: number; locked?: boolean }, dx: number, dy: number) => {
      const r = 6 / z; ctx.fillStyle = 'rgba(40,30,20,0.85)'; ctx.beginPath(); ctx.arc(o.x + dx, o.y + dy, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd24a'; ctx.fillRect(o.x + dx - r * .42, o.y + dy - r * .1, r * .84, r * .62);
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1.2 / z; ctx.beginPath(); ctx.arc(o.x + dx, o.y + dy - r * .12, r * .32, Math.PI, 0); ctx.stroke();
    };
    if (layers.sprites) for (const sp of doc.sprites) if (sp.locked && vis_(spriteById(sp.kind).minZoom, spriteById(sp.kind).maxZoom)) { const { w, h } = worldSize(spriteById(sp.kind), sp.scale); lock(sp, w / 2, -h / 2); }
    if (layers.labels) for (const l of doc.labels) if (l.locked && vis_(l.minZoom, l.maxZoom)) { const { hw, hh } = labelHalfSize(ctx, l); lock(l, hw, -hh); }
  }
  if (ov.hover && (!ov.sel || ov.hover.obj !== ov.sel.obj)) outline(ov.hover, 'rgba(255,255,255,0.8)', 1.5, false);
  const sel = ov.sel;
  if (sel) outline(sel, '#ffd24a', 2, sel.type !== 'sprite');
  for (const m of ov.multi) outline(m, '#ffd24a', 2, true);
  if (ov.marquee) {
    const m = ov.marquee; ctx.setLineDash([]); ctx.fillStyle = 'rgba(255,210,74,0.12)'; ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1 / z;
    ctx.fillRect(Math.min(m.x0, m.x1), Math.min(m.y0, m.y1), Math.abs(m.x1 - m.x0), Math.abs(m.y1 - m.y0));
    ctx.strokeRect(Math.min(m.x0, m.x1), Math.min(m.y0, m.y1), Math.abs(m.x1 - m.x0), Math.abs(m.y1 - m.y0));
  }
  if (sel?.type === 'line') {
    const r = 5 / z; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1.5 / z;
    for (const [px, py] of sel.obj.pts) { ctx.fillRect(px - r, py - r, 2 * r, 2 * r); ctx.strokeRect(px - r, py - r, 2 * r, 2 * r); }
  } else if (sel) {
    const b = selBox(ctx, sel)!, hp = handlePositions(b, z), r = 5 / z;
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1.5 / z; ctx.beginPath(); ctx.moveTo(hp.top[0], hp.top[1]); ctx.lineTo(hp.rotate[0], hp.rotate[1]); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hp.rotate[0], hp.rotate[1], r * 1.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillRect(hp.scale[0] - r, hp.scale[1] - r, 2 * r, 2 * r); ctx.strokeRect(hp.scale[0] - r, hp.scale[1] - r, 2 * r, 2 * r);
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
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke();
    ctx.beginPath(); ctx.arc((ov.cursor[0] - cam.x) * z + W / 2, (ov.cursor[1] - cam.y) * z + H / 2, 1.5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  }
}
