// Sparse chunked terrain raster. Class 0 = sea (empty), 1 land, 2 forest, 3 mountain, 4 desert, 5 snow/ice, 6 swamp.
// Cells are rendered through a smoothing pass (bilinear class weights, 3x upsampling),
// so coastlines and biome borders look organic at every zoom level. The render
// resolution per cell (1-3 px) follows the zoom, so far-out views stay cheap.
export const CELL = 4;            // world units per cell
export const CHUNK = 128;         // cells per chunk side
export const CHUNK_WORLD = CELL * CHUNK;
export const TERRAIN_NAMES = ['Meer', 'Land', 'Wald', 'Gebirge', 'Wüste', 'Schnee', 'Sumpf'] as const;
export const NCLASS = TERRAIN_NAMES.length - 1;          // highest terrain class
export const SEA_RGB = [95, 158, 196];
export const TERRAIN_SWATCH = ['#5f9ec4', '#cfd98f', '#78a85c', '#b8aa96', '#e8c87a', '#f3f8fa', '#8fa57a'];
const COLORS: number[][] = [[0, 0, 0], [207, 217, 143], [120, 168, 92], [184, 170, 150], [232, 200, 122], [243, 248, 250], [143, 165, 122]];
const INK_RGB = [58, 42, 29], SHALLOW_RGB = [168, 214, 232], RIPPLE_RGB = [236, 247, 252];
const R = 7;                      // border cells a chunk needs from its neighbours (widest smoothing kernel)

/** Undo record of one stroke: full copies of every touched chunk, before and after (null = chunk did not exist). */
export type StrokeRec = Map<string, { before: Uint8Array | null; after?: Uint8Array | null }>;
export const recBytes = (rec: StrokeRec) => rec.size * CHUNK * CHUNK * 2;

export class Chunk {
  data = new Uint8Array(CHUNK * CHUNK);
  canvas = document.createElement('canvas');
  private _dirty = true;
  fast = false;                     // canvas currently holds the cheap preview, not the final render
  s = 0;                            // render pixels per cell of the cached canvas (0 = never rendered)
  get dirty() { return this._dirty; }
  set dirty(v: boolean) { this._dirty = v; if (v) this.fast = false; }
  constructor() { this.canvas.width = this.canvas.height = CHUNK; }
}

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Terrain {
  chunks = new Map<string, Chunk>();
  static key(cx: number, cy: number) { return cx + ',' + cy; }

  get(gx: number, gy: number): number {
    const cx = Math.floor(gx / CHUNK), cy = Math.floor(gy / CHUNK);
    const ch = this.chunks.get(Terrain.key(cx, cy));
    return ch ? ch.data[(gy - cy * CHUNK) * CHUNK + (gx - cx * CHUNK)] : 0;
  }

  /** Marks a chunk and its 8 neighbours for re-rendering (the smoothing kernel reaches 2 cells across borders). */
  private touch(cx: number, cy: number, withSelf: boolean) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!withSelf && !dx && !dy) continue;
      const n = this.chunks.get(Terrain.key(cx + dx, cy + dy)); if (n) n.dirty = true;
    }
  }

  private chunkForWrite(cx: number, cy: number, cls: number, rec?: StrokeRec): Chunk | null {
    const k = Terrain.key(cx, cy); let ch = this.chunks.get(k);
    if (!ch) {
      if (cls === 0) return null;
      ch = new Chunk(); this.chunks.set(k, ch); this.touch(cx, cy, true);
      if (rec && !rec.has(k)) rec.set(k, { before: null });
    } else if (rec && !rec.has(k)) rec.set(k, { before: ch.data.slice() });
    return ch;
  }

  /** Paints a filled circle, row by row. */
  paint(wx: number, wy: number, radius: number, cls: number, rec?: StrokeRec) {
    const gy0 = Math.floor((wy - radius) / CELL), gy1 = Math.floor((wy + radius) / CELL);
    for (let gy = gy0; gy <= gy1; gy++) {
      const dy = (gy + 0.5) * CELL - wy, h2 = radius * radius - dy * dy; if (h2 < 0) continue;
      const half = Math.sqrt(h2), ga = Math.ceil((wx - half) / CELL - 0.5), gb = Math.floor((wx + half) / CELL - 0.5);
      if (gb < ga) continue;
      const cy = Math.floor(gy / CHUNK), ly = gy - cy * CHUNK;
      for (let cx = Math.floor(ga / CHUNK); cx <= Math.floor(gb / CHUNK); cx++) {
        const la = Math.max(ga - cx * CHUNK, 0), lb = Math.min(gb - cx * CHUNK, CHUNK - 1);
        const ch = this.chunkForWrite(cx, cy, cls, rec); if (!ch) continue;
        let changed = false; const row = ly * CHUNK;
        for (let i = row + la; i <= row + lb; i++) if (ch.data[i] !== cls) { ch.data[i] = cls; changed = true; }
        if (!changed) continue;
        ch.dirty = true;
        if (la < R || lb >= CHUNK - R || ly < R || ly >= CHUNK - R) this.touch(cx, cy, false);
      }
    }
  }

  /** Call once a stroke is finished: stores the "after" state for redo. */
  finishRec(rec: StrokeRec) { for (const [k, e] of rec) { const ch = this.chunks.get(k); e.after = ch ? ch.data.slice() : null; } }

  /** Re-apply (forward = true) or revert a recorded stroke. */
  applyRec(rec: StrokeRec, forward: boolean) {
    for (const [k, e] of rec) {
      const [cx, cy] = k.split(',').map(Number), data = forward ? e.after : e.before;
      let ch = this.chunks.get(k);
      if (!data) { if (ch) ch.data.fill(0); }
      else { if (!ch) { ch = new Chunk(); this.chunks.set(k, ch); } ch.data.set(data); }
      if (ch) ch.dirty = true; this.touch(cx, cy, false);
    }
  }

  /** Land within R cells of a chunk border needs the neighbouring chunk to exist, so its coast ink and shallows can spill over. */
  private ensureNeighbours(cx: number, cy: number, ch: Chunk) {
    const d = ch.data, lo = (a: number) => a < R, hi = (a: number) => a >= CHUNK - R;
    const hit = (dx: number, dy: number) => {
      for (let y = 0; y < CHUNK; y++) { if ((dy < 0 && !lo(y)) || (dy > 0 && !hi(y))) continue;
        for (let x = 0; x < CHUNK; x++) { if ((dx < 0 && !lo(x)) || (dx > 0 && !hi(x))) continue; if (d[y * CHUNK + x]) return true; } }
      return false;
    };
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const k = Terrain.key(cx + dx, cy + dy);
      if (!this.chunks.has(k) && hit(dx, dy)) this.chunks.set(k, new Chunk());
    }
  }

  /** (CHUNK+2R)^2 grid: this chunk plus an R-cell border taken from the neighbours. */
  private padGrid(cx: number, cy: number) {
    const P = CHUNK + 2 * R, pad = new Uint8Array(P * P), ref: (Chunk | undefined)[] = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) ref.push(this.chunks.get(Terrain.key(cx + dx, cy + dy)));
    for (let y = 0; y < P; y++) {
      const gy = y - R, ry = gy < 0 ? 0 : gy >= CHUNK ? 2 : 1, ly = gy < 0 ? gy + CHUNK : gy >= CHUNK ? gy - CHUNK : gy;
      const Lc = ref[ry * 3], M = ref[ry * 3 + 1], Rc = ref[ry * 3 + 2], o = y * P, r = ly * CHUNK;
      if (Lc) for (let i = 0; i < R; i++) pad[o + i] = Lc.data[r + CHUNK - R + i];
      if (M) pad.set(M.data.subarray(r, r + CHUNK), o + R);
      if (Rc) for (let i = 0; i < R; i++) pad[o + R + CHUNK + i] = Rc.data[r + i];
    }
    return pad;
  }

  /** Colour step for the pixel look (0 = smooth). Gradients from the soft class fields become flat colour bands. */
  static posterize = 0;
  /** After a look change every chunk must be drawn again. */
  invalidateAll() { for (const ch of this.chunks.values()) { ch.dirty = true; ch.s = 0; } }
  private redraw(cx: number, cy: number, ch: Chunk, S: number) {
    this.redrawRaw(cx, cy, ch, S);
    const q = Terrain.posterize; if (!q || !ch.s) return;
    const g = ch.canvas.getContext('2d')!, N = ch.canvas.width, im = g.getImageData(0, 0, N, N), d = im.data;
    for (let i = 0; i < d.length; i += 4) { d[i] = Math.round(d[i] / q) * q; d[i + 1] = Math.round(d[i + 1] / q) * q; d[i + 2] = Math.round(d[i + 2] / q) * q; d[i + 3] = d[i + 3] > 127 ? 255 : 0; }
    g.putImageData(im, 0, 0);
  }
  private redrawRaw(cx: number, cy: number, ch: Chunk, S: number) {
    const N = CHUNK * S; ch.canvas.width = ch.canvas.height = N; ch.s = S; ch.dirty = false; ch.fast = false;
    const ctx = ch.canvas.getContext('2d')!, P = CHUNK + 2 * R;
    this.ensureNeighbours(cx, cy, ch);
    const pad = this.padGrid(cx, cy);
    let any = false, solid = pad[0] !== 0; for (let i = 0; i < pad.length; i++) { if (pad[i]) any = true; if (pad[i] !== pad[0]) solid = false; }
    if (!any) return;                                    // nothing but sea around here
    if (solid) { const c = COLORS[pad[0]]; ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; ctx.fillRect(0, 0, N, N); return; }   // deep inside one biome: no edges to draw
    // tight class fields ([1 2 1] twice): crisp coast with no cell staircase. Only classes that occur here get a field.
    const f: (Float32Array | undefined)[] = [], tmp = new Float32Array(P * P), has = new Uint8Array(NCLASS + 1), pc: number[] = [];
    for (let i = 0; i < pad.length; i++) has[pad[i]] = 1;
    for (let c = 1; c <= NCLASS; c++) {
      if (!has[c]) continue; pc.push(c);
      const out = new Float32Array(P * P); f[c] = out;
      for (let y = 0; y < P; y++) for (let x = 1; x < P - 1; x++) { const i = y * P + x; tmp[i] = ((pad[i - 1] === c ? 1 : 0) + (pad[i] === c ? 2 : 0) + (pad[i + 1] === c ? 1 : 0)) / 4; }
      for (let y = 1; y < P - 1; y++) for (let x = 1; x < P - 1; x++) { const i = y * P + x; out[i] = (tmp[i - P] + 2 * tmp[i] + tmp[i + P]) / 4; }
    }
    // wide land field (box blur, radius 3, two passes): drives the soft shallows and the ripple lines along the coast
    let wide = new Float32Array(P * P); for (let i = 0; i < pad.length; i++) wide[i] = pad[i] ? 1 : 0;
    for (let pass = 0; pass < 2; pass++) {
      const hz = new Float32Array(P * P), vt = new Float32Array(P * P);
      for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) { let a = 0; for (let k = -3; k <= 3; k++) { const xx = x + k; if (xx >= 0 && xx < P) a += wide[y * P + xx]; } hz[y * P + x] = a / 7; }
      for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) { let a = 0; for (let k = -3; k <= 3; k++) { const yy = y + k; if (yy >= 0 && yy < P) a += hz[yy * P + x]; } vt[y * P + x] = a / 7; }
      wide = vt;
    }
    const img = ctx.createImageData(N, N), d = img.data, npc = pc.length;
    const ink = S === 1 ? 0.2 : S === 2 ? 0.14 : 0.11, rip = S === 1 ? 1.9 : S === 2 ? 1.35 : 1;      // thicker lines when sampled coarsely
    for (let oy = 0; oy < N; oy++) {
      const fy = (oy + 0.5) / S - 0.5, y0 = Math.floor(fy), ty = fy - y0;
      for (let ox = 0; ox < N; ox++) {
        const fx = (ox + 0.5) / S - 0.5, x0 = Math.floor(fx), tx = fx - x0, i = (y0 + R) * P + (x0 + R);
        const k00 = (1 - tx) * (1 - ty), k10 = tx * (1 - ty), k01 = (1 - tx) * ty, k11 = tx * ty;
        const wl = wide[i] * k00 + wide[i + 1] * k10 + wide[i + P] * k01 + wide[i + P + 1] * k11;
        if (wl < 0.015) continue;
        let land = 0, cr = 0, cg = 0, cb = 0;
        for (let q = 0; q < npc; q++) {
          const c = pc[q], fc = f[c]!, w = fc[i] * k00 + fc[i + 1] * k10 + fc[i + P] * k01 + fc[i + P + 1] * k11;
          land += w; cr += w * COLORS[c][0]; cg += w * COLORS[c][1]; cb += w * COLORS[c][2];
        }
        const o = (oy * N + ox) * 4, edge = 1 - smooth(0, ink, Math.abs(land - 0.5));   // ink coastline band
        let r: number, g: number, bl: number, al: number;
        if (land > 0.4) {
          const rim = (0.9 + 0.1 * smooth(0.5, 0.95, land)) / land;
          r = cr * rim; g = cg * rim; bl = cb * rim; al = smooth(0.4, 0.6, land);
        } else {
          // shallows: a soft lighter band, plus thin wavy ripple lines that follow the coast
          r = SHALLOW_RGB[0]; g = SHALLOW_RGB[1]; bl = SHALLOW_RGB[2]; al = 0.55 * smooth(0.04, 0.34, wl);
          let ripple = 0;
          for (const [lv, wd, st] of [[0.27, 0.028, 0.95], [0.115, 0.017, 0.75], [0.045, 0.011, 0.55]]) ripple = Math.max(ripple, st * (1 - smooth(0, wd * rip, Math.abs(wl - lv))));
          if (ripple > 0) { r += (RIPPLE_RGB[0] - r) * ripple; g += (RIPPLE_RGB[1] - g) * ripple; bl += (RIPPLE_RGB[2] - bl) * ripple; al = Math.max(al, ripple * 0.9); }
        }
        if (edge > 0) { r += (INK_RGB[0] - r) * edge; g += (INK_RGB[1] - g) * edge; bl += (INK_RGB[2] - bl) * edge; al = Math.max(al, edge * 0.95); }
        d[o] = r; d[o + 1] = g; d[o + 2] = bl; d[o + 3] = al * 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  /** Cheap stand-in for a chunk that has never been rendered, so big strokes never show holes while the real render catches up. */
  private preview(ch: Chunk) {
    const c = ch.canvas; c.width = c.height = CHUNK; ch.s = 1; ch.fast = true;
    const ctx = c.getContext('2d')!, img = ctx.createImageData(CHUNK, CHUNK), d = img.data;
    for (let i = 0; i < ch.data.length; i++) { const v = ch.data[i]; if (!v) continue; const col = COLORS[v]; d[i * 4] = col[0]; d[i * 4 + 1] = col[1]; d[i * 4 + 2] = col[2]; d[i * 4 + 3] = 255; }
    ctx.putImageData(img, 0, 0);
  }

  /**
   * pxPerCell = device pixels one cell covers at the current zoom; picks the render quality.
   * budgetMs limits re-rendering per call (interactive use); chunks left over are drawn stale and caught up next frame.
   */
  draw(ctx: CanvasRenderingContext2D, v: { x0: number; y0: number; x1: number; y1: number }, pxPerCell: number, budgetMs = Infinity, pixel = false): boolean {
    let pending = false;
    const need = pixel ? 4 : pxPerCell <= 1 ? 1 : pxPerCell <= 2 ? 2 : 3, t0 = performance.now();   // pixel look: always 1 world unit per pixel, drawn without smoothing
    ctx.imageSmoothingEnabled = !pixel;
    for (const [k, ch] of this.chunks) {
      const [cx, cy] = k.split(',').map(Number), wx = cx * CHUNK_WORLD, wy = cy * CHUNK_WORLD;
      if (wx > v.x1 || wy > v.y1 || wx + CHUNK_WORLD < v.x0 || wy + CHUNK_WORLD < v.y0) continue;
      if ((ch.dirty || ch.s !== need) && performance.now() - t0 < budgetMs) this.redraw(cx, cy, ch, need);
      else { if (ch.dirty || ch.s !== need) pending = true; if (ch.s === 0) this.preview(ch); }
      if (ch.s) ctx.drawImage(ch.canvas, wx, wy, CHUNK_WORLD, CHUNK_WORLD);
    }
    return pending;
  }

  /** Tight bounds of painted land in world units, or null if empty. */
  bounds() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [k, ch] of this.chunks) {
      const [cx, cy] = k.split(',').map(Number);
      for (let i = 0; i < ch.data.length; i++) if (ch.data[i]) {
        const gx = cx * CHUNK + (i % CHUNK), gy = cy * CHUNK + Math.floor(i / CHUNK);
        x0 = Math.min(x0, gx * CELL); x1 = Math.max(x1, (gx + 1) * CELL); y0 = Math.min(y0, gy * CELL); y1 = Math.max(y1, (gy + 1) * CELL);
      }
    }
    return x0 === Infinity ? null : { x0, y0, x1, y1 };
  }

  clear() { this.chunks.clear(); }

  toJSON() {
    const chunks: Record<string, string> = {};
    for (const [k, ch] of this.chunks) if (ch.data.some(v => v)) chunks[k] = rleEncode(ch.data);
    return { cell: CELL, chunk: CHUNK, chunks };
  }

  fromJSON(t: { cell: number; chunk: number; chunks: Record<string, string> }) {
    if (t.cell !== CELL || t.chunk !== CHUNK) throw new Error('Terrain-Raster passt nicht zu dieser Version');
    this.clear();
    for (const [k, s] of Object.entries(t.chunks)) {
      if (!/^-?\d+,-?\d+$/.test(k)) throw new Error('Ungültiger Terrain-Schlüssel: ' + k);
      const ch = new Chunk(); ch.data.set(rleDecode(s, CHUNK * CHUNK)); this.chunks.set(k, ch);
    }
  }
}

export function rleEncode(data: Uint8Array): string {
  const out: number[] = [];
  for (let i = 0; i < data.length;) {
    const v = data[i]; let r = 1;
    while (i + r < data.length && data[i + r] === v && r < 65535) r++;
    out.push(r & 255, r >> 8, v); i += r;
  }
  let s = ''; for (let i = 0; i < out.length; i += 8192) s += String.fromCharCode(...out.slice(i, i + 8192));
  return btoa(s);
}

export function rleDecode(b64: string, size: number): Uint8Array {
  const s = atob(b64), out = new Uint8Array(size); let p = 0;
  for (let i = 0; i + 2 < s.length; i += 3) {
    const r = s.charCodeAt(i) | (s.charCodeAt(i + 1) << 8), v = s.charCodeAt(i + 2);
    if (v > NCLASS || p + r > size) throw new Error('Terrain-Daten beschädigt');
    out.fill(v, p, p + r); p += r;
  }
  if (p !== size) throw new Error('Terrain-Daten beschädigt');
  return out;
}
