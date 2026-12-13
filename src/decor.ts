// Background ornaments: grass, flowers, ferns, rocks, ripples, reeds, waves ... drawn on top of the terrain, below lines and sprites.
// They are not objects: positions come from a hash of the world position, so they are identical on every redraw, in exports and in saved maps,
// and they follow the terrain automatically (paint desert and the sand ripples appear). The same drawings exist as "deko_*" sprites for placing by hand.
import { CELL, type Terrain } from './terrain';
import { bitmap, hasSprite, spriteById, worldSize } from './sprites';
import { look } from './look';

const GRID = 72;                                                   // one ornament candidate per 72 x 72 world units
interface Rule { ids: string[]; p: number; s: [number, number]; margin: number }
/** Terrain class -> which ornaments, how likely per cell, size range, and how far from the edge of the area they must stay. */
const RULES: Record<number, Rule> = {
  0: { ids: ['deko_welle1', 'deko_welle2', 'deko_welle3', 'deko_welle2', 'deko_welle1', 'deko_strudel', 'deko_fischschwarm'], p: 0.55, s: [1.25, 1.9], margin: 44 },   // sea: only far from the coast
  1: { ids: ['deko_gras', 'deko_gras', 'deko_blumen', 'deko_gras', 'deko_blumen', 'deko_pfuetze'], p: 0.62, s: [1.2, 1.8], margin: 10 },
  2: { ids: ['deko_farn', 'deko_pilze', 'deko_baumstamm', 'deko_gras', 'deko_farn'], p: 0.55, s: [1.2, 1.7], margin: 10 },
  3: { ids: ['deko_geroell', 'deko_felsbrocken', 'deko_geroell', 'deko_gras'], p: 0.5, s: [1.2, 1.8], margin: 10 },
  4: { ids: ['deko_riffel', 'deko_dornbusch', 'deko_riffel', 'deko_geroell', 'deko_riffel'], p: 0.5, s: [1.25, 1.9], margin: 10 },
  5: { ids: ['deko_schneewehe', 'deko_funkeln', 'deko_schneewehe', 'deko_funkeln', 'deko_geroell'], p: 0.55, s: [1.25, 1.8], margin: 10 },
  6: { ids: ['deko_schilf', 'deko_pfuetze', 'deko_seerose', 'deko_schilf', 'deko_gras'], p: 0.6, s: [1.2, 1.8], margin: 10 },
};
export const DECOR_MIN_ZOOM = 0.45;

function hash(a: number, b: number, c: number): number {
  let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]];

/** alpha = fade-in opacity for the current zoom (0 hides everything). */
export function drawDecor(ctx: CanvasRenderingContext2D, terrain: Terrain, v: { x0: number; y0: number; x1: number; y1: number }, z: number, dpr: number, alpha: number) {
  if (alpha < 0.02 || !terrain.chunks.size) return;
  const gx0 = Math.floor(v.x0 / GRID) - 1, gx1 = Math.floor(v.x1 / GRID) + 1, gy0 = Math.floor(v.y0 / GRID) - 1, gy1 = Math.floor(v.y1 / GRID) + 1;
  if ((gx1 - gx0 + 1) * (gy1 - gy0 + 1) > 12000) return;               // far zoomed out: skip instead of stalling
  const cls = (x: number, y: number) => terrain.get(Math.floor(x / CELL), Math.floor(y / CELL));
  ctx.save(); ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = !look.pixel;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
    const px = (gx + 0.1 + 0.8 * hash(gx, gy, 2)) * GRID, py = (gy + 0.1 + 0.8 * hash(gx, gy, 3)) * GRID;
    const c = cls(px, py), rule = RULES[c];
    if (!rule || hash(gx, gy, 4) > rule.p) continue;
    let inside = true; for (const [dx, dy] of DIRS) if (cls(px + dx * rule.margin, py + dy * rule.margin) !== c) { inside = false; break; }
    if (!inside) continue;
    const id = rule.ids[Math.floor(hash(gx, gy, 5) * rule.ids.length)]; if (!hasSprite(id)) continue;
    const k = spriteById(id), sc = rule.s[0] + (rule.s[1] - rule.s[0]) * hash(gx, gy, 6), { w, h } = worldSize(k, sc);
    if (!k.img.complete || !k.img.naturalWidth) continue;
    ctx.drawImage(bitmap(k, w * z * dpr), px - w / 2, py - h / 2, w, h);
  }
  ctx.restore();
}
