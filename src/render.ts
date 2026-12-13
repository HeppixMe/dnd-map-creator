import type { Doc, Frame, Label, Line, LineType, Sprite } from './doc';
import { LINE_DEF, centroid, isArea, smoothClosed, type Pt } from './lines';
import { bitmap, spriteById, worldSize } from './sprites';
import { CELL, SEA_RGB } from './terrain';
import type { Layers } from './types';
import { drawDecor, DECOR_MIN_ZOOM } from './decor';

/** Tileable open-water texture (world-space, 512 units per tile): soft swells plus fine wave strokes. */
let seaPat: CanvasPattern | null = null;
function seaPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (seaPat) return seaPat;
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d')!;
  let seed = 90210; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const wrap = (fn: (ox: number, oy: number) => void) => { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) fn(ox, oy); };
  for (let i = 0; i < 70; i++) {                     // soft light/dark swells
    const x = rnd() * N, y = rnd() * N, r = 50 + rnd() * 120, dark = rnd() < 0.5;
    wrap((ox, oy) => { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); const a = 0.05 + rnd() * 0.0; gr.addColorStop(0, dark ? `rgba(20,70,120,${a})` : `rgba(190,235,250,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); });
  }
  g.lineCap = 'round';
  for (let i = 0; i < 260; i++) {                    // fine wave strokes
    const x = rnd() * N, y = rnd() * N, w = 14 + rnd() * 26, hi = rnd() < 0.7;
    g.strokeStyle = hi ? 'rgba(235,250,255,0.20)' : 'rgba(30,80,130,0.16)'; g.lineWidth = hi ? 1.4 : 1.8;
    wrap((ox, oy) => { g.beginPath(); g.moveTo(x + ox - w / 2, y + oy); g.quadraticCurveTo(x + ox - w / 4, y + oy - 4, x + ox, y + oy); g.quadraticCurveTo(x + ox + w / 4, y + oy + 4, x + ox + w / 2, y + oy); g.stroke(); });
  }
  seaPat = ctx.createPattern(c, 'repeat'); seaPat?.setTransform(new DOMMatrix().scale(0.5, 0.5));
  return seaPat;
}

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

export const ALL_LAYERS: Layers = { terrain: true, decor: true, lines: true, sprites: true, labels: true };
export const visible = (min: number, max: number, z: number) => z >= min && z < max;
/** Opacity for an object that lives between zoom min and max: it fades in/out over a zoom factor of 1.25 on either side of each limit instead of popping. */
const FADE = 1.25, sstep = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
export function fadeAlpha(min: number, max: number, z: number): number {
  let a = 1; const span = Math.log(FADE * FADE);
  if (min > 0) a *= sstep(Math.log(z / (min / FADE)) / span);
  if (max < 90) a *= 1 - sstep(Math.log(z / (max / FADE)) / span);
  return a;
}

export const LINE_STYLE = LINE_DEF;

/** Drawing order: areas underneath, then water, roads, borders. */
const LINE_ORDER = ['field', 'park', 'hill', 'district', 'plaza', 'river', 'stream', 'canal', 'path', 'dirt', 'road', 'cobble', 'avenue', 'alley', 'border', 'fence', 'hedge', 'palisade', 'wall'];

export const labelFont = (l: Label) => `600 ${l.size}px Palatino, "Palatino Linotype", Georgia, serif`;

export function tracePath(ctx: CanvasRenderingContext2D, p: [number, number][], closed = false) {
  const n = p.length;
  if (closed && n >= 3) {
    const mid = (i: number): Pt => [(p[i % n][0] + p[(i + 1) % n][0]) / 2, (p[i % n][1] + p[(i + 1) % n][1]) / 2], m0 = mid(n - 1);
    ctx.beginPath(); ctx.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) { const e = mid(i); ctx.quadraticCurveTo(p[i][0], p[i][1], e[0], e[1]); }
    ctx.closePath(); return;
  }
  ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
  if (n === 2) { ctx.lineTo(p[1][0], p[1][1]); return; }
  for (let i = 1; i < n - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
  ctx.lineTo(p[n - 1][0], p[n - 1][1]);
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

const hash = (a: number, b: number) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const scaled = (p: Pt[], c: Pt, k: number): Pt[] => p.map(q => [c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k]);

/** Open lines (water, roads, borders). */
function drawStroke(ctx: CanvasRenderingContext2D, type: LineType, pts: Pt[], z: number) {
  const st = LINE_DEF[type], lw = Math.max(st.w, st.minPx / z), px = 1 / z;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash([]);
  const band = (edge: string, fill: string, e: number, w = lw) => { tracePath(ctx, pts); ctx.strokeStyle = edge; ctx.lineWidth = w + e; ctx.stroke(); ctx.strokeStyle = fill; ctx.lineWidth = w; ctx.stroke(); };
  switch (type) {
    case 'river': case 'stream': {
      const dense = samplePath(pts), w0 = type === 'river' ? lw * 0.3 : lw * 0.45;
      ctx.fillStyle = type === 'river' ? '#2f6a9c' : '#3f7fb0'; ribbon(ctx, dense, w0, lw, 1.3 * px);
      ctx.fillStyle = st.color; ribbon(ctx, dense, w0, lw, 0);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = Math.max(lw * 0.12, 0.8 * px); tracePath(ctx, pts); ctx.stroke(); break;
    }
    case 'canal': band('#7a6a58', st.color, 4 * px * 1.2 + lw * 0.5); tracePath(ctx, pts); ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = Math.max(lw * 0.1, 0.8 * px); ctx.stroke(); break;
    case 'path': tracePath(ctx, pts); ctx.setLineDash([lw * 0.9, lw * 1.5]); ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = lw * 1.1; ctx.stroke(); ctx.setLineDash([]); break;
    case 'dirt': band('#7a5a30', '#cfae72', 2.2 * px); ctx.setLineDash([lw * 0.35, lw * 1.2]); tracePath(ctx, pts); ctx.strokeStyle = 'rgba(122,90,48,0.55)'; ctx.lineWidth = lw * 0.35; ctx.stroke(); ctx.setLineDash([]); break;
    case 'road': band('#6b4a2a', '#ecd6a0', 2.4 * px); tracePath(ctx, pts); ctx.setLineDash([lw * 1.5, lw * 1.2]); ctx.strokeStyle = '#a8733a'; ctx.lineWidth = Math.max(lw * 0.26, 0.7 * px); ctx.stroke(); ctx.setLineDash([]); break;
    case 'cobble': band('#5a5448', '#cfc8b6', 2.4 * px); tracePath(ctx, pts); ctx.setLineDash([lw * 0.28, lw * 0.5]); ctx.strokeStyle = '#8a8478'; ctx.lineWidth = lw * 0.55; ctx.stroke(); ctx.setLineDash([]); break;
    case 'avenue': band('#5a5448', '#e4ddca', 2.6 * px); tracePath(ctx, pts); ctx.strokeStyle = '#b79a5c'; ctx.lineWidth = Math.max(lw * 0.18, 0.8 * px); ctx.stroke();
      ctx.setLineDash([lw * 0.3, lw * 0.9]); ctx.strokeStyle = '#8a8478'; ctx.lineWidth = lw * 0.3; ctx.stroke(); ctx.setLineDash([]); break;
    case 'alley': band('#7a5f3a', '#d2b684', 1.6 * px); break;
    case 'border': tracePath(ctx, pts); ctx.strokeStyle = 'rgba(255,244,214,0.55)'; ctx.lineWidth = lw + 3.5 * px; ctx.stroke();
      ctx.setLineDash([5 * lw, 2 * lw, 1 * lw, 2 * lw]); ctx.strokeStyle = st.color; ctx.lineWidth = lw; ctx.stroke(); ctx.setLineDash([]); break;
    case 'wall': {
      band('#3a2a1d', '#a79c89', 2.6 * px); tracePath(ctx, pts);
      ctx.setLineDash([lw * 0.55, lw * 0.45]); ctx.strokeStyle = '#e6dcc8'; ctx.lineWidth = lw * 0.42; ctx.stroke(); ctx.setLineDash([]);
      const r = lw * 0.95; ctx.lineWidth = 2 * px;
      for (const [x, y] of pts) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = '#b8ad98'; ctx.fill(); ctx.strokeStyle = '#3a2a1d'; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, Math.PI * 2); ctx.fillStyle = '#8f8473'; ctx.fill(); }
      break;
    }
    case 'palisade': tracePath(ctx, pts); ctx.strokeStyle = '#3a2a1d'; ctx.lineWidth = lw + 2 * px; ctx.setLineDash([lw * 0.7, lw * 0.18]); ctx.stroke(); ctx.strokeStyle = '#a8743e'; ctx.lineWidth = lw; ctx.stroke(); ctx.setLineDash([]); break;
    case 'fence': tracePath(ctx, pts); ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = Math.max(lw * 0.45, 0.9 * px); ctx.stroke(); ctx.setLineDash([lw * 0.3, lw * 2.2]); ctx.lineWidth = lw * 2.2; ctx.stroke(); ctx.setLineDash([]); break;
    case 'hedge': tracePath(ctx, pts); ctx.setLineDash([0.01, lw * 0.75]); ctx.strokeStyle = '#2f5a28'; ctx.lineWidth = lw * 1.25; ctx.stroke(); ctx.strokeStyle = '#5f9f4a'; ctx.lineWidth = lw * 0.95; ctx.stroke(); ctx.strokeStyle = '#9ad07a'; ctx.lineWidth = lw * 0.3; ctx.stroke(); ctx.setLineDash([]); break;
  }
}

/** Closed areas: a soft fill, a pattern inside and a clear edge. */
function drawArea(ctx: CanvasRenderingContext2D, type: LineType, pts: Pt[], z: number) {
  const px = 1 / z; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash([]);
  const c = centroid(pts);
  switch (type) {
    case 'district': {
      tracePath(ctx, pts, true); ctx.fillStyle = 'rgba(214,170,112,0.28)'; ctx.fill();
      ctx.save(); tracePath(ctx, pts, true); ctx.clip(); tracePath(ctx, pts, true); ctx.strokeStyle = 'rgba(160,100,50,0.28)'; ctx.lineWidth = 26 * px * 2; ctx.stroke(); ctx.restore();   // inner glow along the edge
      tracePath(ctx, pts, true); ctx.strokeStyle = 'rgba(255,244,214,0.6)'; ctx.lineWidth = 5 * px; ctx.stroke();
      ctx.setLineDash([9 * px * 1.6, 4 * px * 1.6]); ctx.strokeStyle = '#7a3a2a'; ctx.lineWidth = Math.max(2.4, 1.6 * px * z) * px; ctx.stroke(); ctx.setLineDash([]); break;
    }
    case 'hill': {
      const rings = [1, 0.78, 0.56, 0.34];
      rings.forEach((k, i) => {
        tracePath(ctx, scaled(pts, c, k), true); ctx.fillStyle = `rgba(176,150,86,${i === 0 ? 0.2 : 0.11})`; ctx.fill();
        ctx.strokeStyle = i === 0 ? '#6e5a2a' : 'rgba(110,90,42,0.75)'; ctx.lineWidth = Math.max(i === 0 ? 1.6 : 1.1, 1.2 * px * z) * px; ctx.stroke();
      });
      const d = smoothClosed(pts, 6), step = Math.max(3, Math.round(d.length / 40));        // hachures on the outer slope
      ctx.strokeStyle = 'rgba(110,90,42,0.7)'; ctx.lineWidth = Math.max(1, px * z) * px;
      for (let i = 0; i < d.length; i += step) { const a = d[i], dx = c[0] - a[0], dy = c[1] - a[1], m = Math.hypot(dx, dy) || 1, len = Math.min(10, m * 0.12); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0] + dx / m * len, a[1] + dy / m * len); ctx.stroke(); }
      break;
    }
    case 'field': {
      tracePath(ctx, pts, true); ctx.fillStyle = 'rgba(232,213,138,0.6)'; ctx.fill();
      ctx.save(); tracePath(ctx, pts, true); ctx.clip();
      const bb = pts.reduce((m, q) => ({ x0: Math.min(m.x0, q[0]), y0: Math.min(m.y0, q[1]), x1: Math.max(m.x1, q[0]), y1: Math.max(m.y1, q[1]) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
      const ang = (hash(Math.round(c[0]), Math.round(c[1])) - 0.5) * 1.0 + 0.5, ca = Math.cos(ang), sa = Math.sin(ang), R = Math.hypot(bb.x1 - bb.x0, bb.y1 - bb.y0) / 2, sp = Math.max(8, 5 * px);
      ctx.beginPath(); for (let t = -R; t <= R; t += sp) { ctx.moveTo(c[0] - sa * t - ca * R, c[1] + ca * t - sa * R); ctx.lineTo(c[0] - sa * t + ca * R, c[1] + ca * t + sa * R); }
      ctx.strokeStyle = 'rgba(160,120,40,0.55)'; ctx.lineWidth = Math.max(1.4, 1 * px * z) * px; ctx.stroke(); ctx.restore();
      tracePath(ctx, pts, true); ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = Math.max(1.4, px * z) * px; ctx.stroke(); break;
    }
    case 'plaza': {
      tracePath(ctx, pts, true); ctx.fillStyle = 'rgba(205,198,182,0.92)'; ctx.fill();
      ctx.save(); tracePath(ctx, pts, true); ctx.clip();
      const bb = pts.reduce((m, q) => ({ x0: Math.min(m.x0, q[0]), y0: Math.min(m.y0, q[1]), x1: Math.max(m.x1, q[0]), y1: Math.max(m.y1, q[1]) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
      const sp = 7; ctx.fillStyle = 'rgba(110,104,92,0.55)';
      for (let y = Math.floor(bb.y0 / sp) * sp; y < bb.y1; y += sp) for (let x = Math.floor(bb.x0 / sp) * sp + ((Math.round(y / sp) & 1) ? sp / 2 : 0); x < bb.x1; x += sp) { ctx.beginPath(); ctx.arc(x, y, 1.1, 0, 6.3); ctx.fill(); }
      ctx.restore(); tracePath(ctx, pts, true); ctx.strokeStyle = '#6b6458'; ctx.lineWidth = Math.max(1.6, px * z * 1.4) * px; ctx.stroke(); break;
    }
    case 'park': {
      tracePath(ctx, pts, true); ctx.fillStyle = 'rgba(150,200,104,0.75)'; ctx.fill();
      ctx.save(); tracePath(ctx, pts, true); ctx.clip();
      const bb = pts.reduce((m, q) => ({ x0: Math.min(m.x0, q[0]), y0: Math.min(m.y0, q[1]), x1: Math.max(m.x1, q[0]), y1: Math.max(m.y1, q[1]) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
      const sp = 16; for (let y = Math.floor(bb.y0 / sp) * sp; y < bb.y1; y += sp) for (let x = Math.floor(bb.x0 / sp) * sp; x < bb.x1; x += sp) {
        const h1 = hash(x, y); if (h1 < 0.45) continue; const cx = x + hash(y, x) * sp, cy = y + h1 * sp, r = 3 + h1 * 3;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.3); ctx.fillStyle = '#5f9f4a'; ctx.fill(); ctx.beginPath(); ctx.arc(cx - r * 0.25, cy - r * 0.3, r * 0.5, 0, 6.3); ctx.fillStyle = '#8ac45e'; ctx.fill();
      }
      ctx.restore(); tracePath(ctx, pts, true); ctx.strokeStyle = '#4a7c3f'; ctx.lineWidth = Math.max(1.4, px * z) * px; ctx.stroke(); break;
    }
  }
}

export function drawLine(ctx: CanvasRenderingContext2D, l: { type: LineType; pts: Pt[]; closed?: boolean }, z: number) {
  if (isArea(l.type)) { if (l.pts.length >= 3) drawArea(ctx, l.type, l.pts, z); else if (l.pts.length >= 2) { tracePath(ctx, l.pts); ctx.strokeStyle = LINE_DEF[l.type].color; ctx.lineWidth = 2 / z; ctx.stroke(); } }
  else drawStroke(ctx, l.type, l.pts, z);
}

/** Decorative frame: parchment outside the map, a neatline band with alternating blocks, corner ornaments and a title ribbon. */
export function drawFrame(ctx: CanvasRenderingContext2D, f: Frame, z: number, v: { x0: number; y0: number; x1: number; y1: number }) {
  const w = f.x1 - f.x0, h = f.y1 - f.y0, m = Math.max(34, 0.022 * Math.min(w, h)), ink = '#3a2a1d';
  ctx.save(); ctx.setLineDash([]); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.rect(v.x0 - 50, v.y0 - 50, v.x1 - v.x0 + 100, v.y1 - v.y0 + 100); ctx.rect(f.x0 - m, f.y0 - m, w + 2 * m, h + 2 * m);
  ctx.fillStyle = '#eddfb8'; ctx.fill('evenodd');
  // paper speckle around the frame: a few big soft stains (clipped to the parchment, never over the map)
  ctx.save(); ctx.clip('evenodd'); ctx.fillStyle = 'rgba(160,120,60,0.06)';
  for (let i = 0; i < 24; i++) { const a = hash(i, 3) * Math.PI * 2, r = (0.5 + hash(i, 9) * 0.6) * Math.max(w, h) * 0.6; ctx.beginPath(); ctx.arc(f.x0 + w / 2 + Math.cos(a) * r, f.y0 + h / 2 + Math.sin(a) * r, m * (2 + hash(i, 5) * 5), 0, 6.3); ctx.fill(); }
  ctx.restore();
  // neatline band
  ctx.beginPath(); ctx.rect(f.x0 - m, f.y0 - m, w + 2 * m, h + 2 * m); ctx.rect(f.x0, f.y0, w, h); ctx.fillStyle = '#f6edcf'; ctx.fill('evenodd');
  const seg = m * 2.2, half = m * 0.5;
  ctx.strokeStyle = ink; ctx.lineWidth = half; ctx.setLineDash([seg, seg]);
  for (const [ax, ay, bx, by] of [[f.x0 - m / 2, f.y0 - m / 2, f.x1 + m / 2, f.y0 - m / 2], [f.x1 + m / 2, f.y0 - m / 2, f.x1 + m / 2, f.y1 + m / 2], [f.x1 + m / 2, f.y1 + m / 2, f.x0 - m / 2, f.y1 + m / 2], [f.x0 - m / 2, f.y1 + m / 2, f.x0 - m / 2, f.y0 - m / 2]]) { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
  ctx.setLineDash([]); ctx.lineWidth = Math.max(m * 0.1, 1.2 / z); ctx.strokeStyle = ink;
  ctx.strokeRect(f.x0, f.y0, w, h); ctx.strokeRect(f.x0 - m, f.y0 - m, w + 2 * m, h + 2 * m);
  ctx.lineWidth = Math.max(m * 0.05, 0.8 / z); ctx.strokeRect(f.x0 - m * 1.35, f.y0 - m * 1.35, w + 2.7 * m, h + 2.7 * m);
  // corner ornaments
  for (const [cx, cy, sx, sy] of [[f.x0, f.y0, -1, -1], [f.x1, f.y0, 1, -1], [f.x1, f.y1, 1, 1], [f.x0, f.y1, -1, 1]]) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sx, sy);
    ctx.fillStyle = '#f6edcf'; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(m * 0.07, 1 / z);
    ctx.beginPath(); ctx.arc(-m / 2, -m / 2, m * 1.25, 0, 6.3); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-m / 2, -m / 2, m * 0.95, 0, 6.3); ctx.stroke();
    ctx.fillStyle = ink; ctx.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, r = k % 2 ? m * 0.28 : m * 0.82; ctx.lineTo(-m / 2 + Math.cos(a) * r, -m / 2 + Math.sin(a) * r); } ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-m * 1.7, -m / 2); ctx.bezierCurveTo(-m * 2.4, -m * 1.4, -m * 3.2, -m * 0.2, -m * 3.8, -m * 0.7); ctx.moveTo(-m / 2, -m * 1.7); ctx.bezierCurveTo(-m * 1.4, -m * 2.4, -m * 0.2, -m * 3.2, -m * 0.7, -m * 3.8); ctx.stroke();
    ctx.restore();
  }
  // title ribbon
  if (f.title) {
    const fs = m * 1.5; ctx.font = `700 ${fs}px Palatino, "Palatino Linotype", Georgia, serif`; (ctx as any).letterSpacing = `${fs * 0.12}px`;
    const tw = ctx.measureText(f.title).width + fs * 1.6, cx = f.x0 + w / 2, cy = f.y0 - m * 0.5;
    ctx.beginPath(); ctx.moveTo(cx - tw / 2 - fs * 0.9, cy - fs * 0.7); ctx.lineTo(cx - tw / 2, cy - fs * 0.7); ctx.quadraticCurveTo(cx, cy - fs * 1.0, cx + tw / 2, cy - fs * 0.7); ctx.lineTo(cx + tw / 2 + fs * 0.9, cy - fs * 0.7);
    ctx.lineTo(cx + tw / 2 + fs * 0.5, cy + fs * 0.05); ctx.lineTo(cx + tw / 2 + fs * 0.9, cy + fs * 0.8); ctx.lineTo(cx + tw / 2, cy + fs * 0.8); ctx.quadraticCurveTo(cx, cy + fs * 0.5, cx - tw / 2, cy + fs * 0.8); ctx.lineTo(cx - tw / 2 - fs * 0.9, cy + fs * 0.8);
    ctx.lineTo(cx - tw / 2 - fs * 0.5, cy + fs * 0.05); ctx.closePath(); ctx.fillStyle = '#c9a24a'; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = Math.max(fs * 0.07, 1 / z); ctx.stroke();
    ctx.fillStyle = '#2b1d0e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(f.title, cx + fs * 0.06, cy + fs * 0.05); (ctx as any).letterSpacing = '0px';
  }
  ctx.restore();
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

function drawLines(ctx: CanvasRenderingContext2D, doc: Doc, z: number, showAll: boolean, zv = z) {   // z = drawing scale, zv = real zoom (they differ in the pixel look)
  const byType = new Map<string, Line[]>(), alpha = (t: string) => showAll ? 1 : fadeAlpha(LINE_DEF[t].minZoom, 99, zv);
  for (const l of doc.lines) { if (!LINE_DEF[l.type] || alpha(l.type) < 0.02) continue; (byType.get(l.type) ?? byType.set(l.type, []).get(l.type)!).push(l); }
  for (const t of LINE_ORDER) { const a = byType.has(t) ? alpha(t) : 1; ctx.globalAlpha = a; for (const l of byType.get(t) ?? []) drawLine(ctx, l, z); }
  ctx.globalAlpha = 1;
}

/** Options: ov = editor overlays (omitted for exports), showAll = ignore zoom ranges, layers = visibility toggles. */
export interface RenderOpts { ov?: Overlay; showAll?: boolean; layers?: Layers; labelOffsets?: Map<Label, [number, number]> }
export function render(ctx: CanvasRenderingContext2D, doc: Doc, cam: Cam, W: number, H: number, dpr: number, opts: RenderOpts = {}): boolean {
  const { ov, showAll = false, layers = ALL_LAYERS, labelOffsets } = opts;
  const z = cam.zoom, vis_ = (min: number, max: number) => showAll || visible(min, max, z), fa = (min: number, max: number) => showAll ? 1 : fadeAlpha(min, max, z);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.setLineDash([]);
  ctx.fillStyle = `rgb(${SEA_RGB[0]},${SEA_RGB[1]},${SEA_RGB[2]})`; ctx.fillRect(0, 0, W * dpr, H * dpr);
  ctx.setTransform(z * dpr, 0, 0, z * dpr, (W / 2 - cam.x * z) * dpr, (H / 2 - cam.y * z) * dpr);
  const x0 = cam.x - W / 2 / z, y0 = cam.y - H / 2 / z, x1 = cam.x + W / 2 / z, y1 = cam.y + H / 2 / z;
  if (layers.terrain) { const sp = seaPattern(ctx), sa = Math.min(1, Math.max(0, (z - 0.12) / 0.3)); if (sp && sa > 0.01) { ctx.globalAlpha = sa; ctx.fillStyle = sp; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); ctx.globalAlpha = 1; } }
  let pending = false;
  if (layers.terrain) pending = doc.terrain.draw(ctx, { x0, y0, x1, y1 }, z * dpr * CELL, ov ? 10 : Infinity);

  if (layers.terrain && layers.decor) drawDecor(ctx, doc.terrain, { x0, y0, x1, y1 }, z, dpr, fa(DECOR_MIN_ZOOM, 99));

  if (layers.lines) {
    drawLines(ctx, doc, z, showAll);
  }

  const vis = !layers.sprites ? [] : doc.sprites.filter(s => {
    const k = spriteById(s.kind); if (!k || fa(k.minZoom, k.maxZoom) < 0.02) return false;
    const m = Math.max(k.w, k.h) * k.k * s.scale;
    return s.x > x0 - m && s.x < x1 + m && s.y > y0 - m && s.y < y1 + m;
  }).sort((a, b) => a.y - b.y);
  for (const s of vis) {
    const k = spriteById(s.kind), { w, h } = worldSize(k, s.scale);
    if (!k.img.complete || !k.img.naturalWidth) continue;
    ctx.globalAlpha = fa(k.minZoom, k.maxZoom);
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot); ctx.drawImage(bitmap(k, w * z * dpr), -w / 2, -h / 2, w, h); ctx.restore();
  }
  ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true;
  if (doc.frame && layers.terrain) drawFrame(ctx, doc.frame, z, { x0, y0, x1, y1 });
  if (layers.labels) {
    const drawAll = (c: CanvasRenderingContext2D) => { for (const l of doc.labels) { const a = fa(l.minZoom, l.maxZoom); if (a < 0.02) continue; const off = labelOffsets?.get(l); c.globalAlpha = a; drawLabel(c, off ? { ...l, x: l.x + off[0], y: l.y + off[1] } : l); c.globalAlpha = 1; } };
    drawAll(ctx);
  }
  if (!ov) return pending;

  // ---- editor overlays ----
  if (ov.ghost) {
    const k = spriteById(ov.ghost.kind), { w, h } = worldSize(k, 1);
    if (k.img.complete && k.img.naturalWidth) { ctx.globalAlpha = 0.55; ctx.drawImage(k.img, ov.ghost.x - w / 2, ov.ghost.y - h / 2, w, h); ctx.globalAlpha = 1; }
  }
  const outline = (sel: Sel, color: string, width: number, dashed: boolean) => {
    if (!sel) return; ctx.lineWidth = width / z; ctx.strokeStyle = color; ctx.setLineDash(dashed ? [6 / z, 4 / z] : []);
    if (sel.type === 'line') { tracePath(ctx, sel.obj.pts, !!sel.obj.closed); ctx.stroke(); ctx.setLineDash([]); return; }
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
    if (pts.length >= 2) drawLine(ctx, { type: ov.draft.type, pts }, z);
    ctx.globalAlpha = 1; ctx.fillStyle = '#ffd24a'; const r = 4 / z;
    for (const [px, py] of ov.draft.pts) ctx.fillRect(px - r, py - r, 2 * r, 2 * r);
  }
  if (ov.ring && ov.cursor) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath(); ctx.arc((ov.cursor[0] - cam.x) * z + W / 2, (ov.cursor[1] - cam.y) * z + H / 2, ov.ring, 0, Math.PI * 2);
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke();
    ctx.beginPath(); ctx.arc((ov.cursor[0] - cam.x) * z + W / 2, (ov.cursor[1] - cam.y) * z + H / 2, 1.5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  }
  return pending;
}
