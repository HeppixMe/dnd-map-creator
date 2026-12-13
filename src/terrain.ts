// Sparse chunked terrain raster. Class 0 = sea (empty), 1 land, 2 forest, 3 mountain.
// Cells are rendered through a smoothing pass (bilinear class weights, 3x upsampling),
// so coastlines and biome borders look organic at every zoom level. The render
// resolution per cell (1-3 px) follows the zoom, so far-out views stay cheap.
export const CELL = 4;            // world units per cell
export const CHUNK = 128;         // cells per chunk side
export const CHUNK_WORLD = CELL * CHUNK;
export const TERRAIN_NAMES = ['Meer', 'Land', 'Wald', 'Gebirge'] as const;
export const TERRAIN_SWATCH = ['#2c5f8a', '#d0c288', '#709652', '#968c82'];
const COLORS: number[][] = [[0, 0, 0], [208, 194, 136], [112, 150, 82], [150, 140, 130]];

/** Undo record of one stroke: full copies of every touched chunk, before and after (null = chunk did not exist). */
export type StrokeRec = Map<string, { before: Uint8Array | null; after?: Uint8Array | null }>;
export const recBytes = (rec: StrokeRec) => rec.size * CHUNK * CHUNK * 2;

export class Chunk {
  data = new Uint8Array(CHUNK * CHUNK);
  canvas = document.createElement('canvas');
  dirty = true;
  s = 0;                            // render pixels per cell of the cached canvas (0 = never rendered)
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
        if (la <= 1 || lb >= CHUNK - 2 || ly <= 1 || ly >= CHUNK - 2) this.touch(cx, cy, false);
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

  /** (CHUNK+4)^2 grid: this chunk plus a 2-cell border taken from the neighbours. */
  private padGrid(cx: number, cy: number) {
    const P = CHUNK + 4, pad = new Uint8Array(P * P), ref: (Chunk | undefined)[] = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) ref.push(this.chunks.get(Terrain.key(cx + dx, cy + dy)));
    for (let y = 0; y < P; y++) {
      const gy = y - 2, ry = gy < 0 ? 0 : gy >= CHUNK ? 2 : 1, ly = gy < 0 ? gy + CHUNK : gy >= CHUNK ? gy - CHUNK : gy;
      const L = ref[ry * 3], M = ref[ry * 3 + 1], R = ref[ry * 3 + 2], o = y * P, r = ly * CHUNK;
      if (L) { pad[o] = L.data[r + CHUNK - 2]; pad[o + 1] = L.data[r + CHUNK - 1]; }
      if (M) pad.set(M.data.subarray(r, r + CHUNK), o + 2);
      if (R) { pad[o + CHUNK + 2] = R.data[r]; pad[o + CHUNK + 3] = R.data[r + 1]; }
    }
    return pad;
  }

  private redraw(cx: number, cy: number, ch: Chunk, S: number) {
    const N = CHUNK * S; ch.canvas.width = ch.canvas.height = N; ch.s = S; ch.dirty = false;
    const ctx = ch.canvas.getContext('2d')!, P = CHUNK + 4, pad = this.padGrid(cx, cy);
    if (!pad.some(v => v)) return;                       // nothing but sea around here
    // blurred class indicator fields ([1 2 1] twice, separable) so coasts lose their cell staircase
    const f: Float32Array[] = [], tmp = new Float32Array(P * P);
    for (let c = 1; c <= 3; c++) {
      const out = new Float32Array(P * P); f[c] = out;
      for (let y = 0; y < P; y++) for (let x = 1; x < P - 1; x++) {
        const i = y * P + x; tmp[i] = ((pad[i - 1] === c ? 1 : 0) + (pad[i] === c ? 2 : 0) + (pad[i + 1] === c ? 1 : 0)) / 4;
      }
      for (let y = 1; y < P - 1; y++) for (let x = 1; x < P - 1; x++) { const i = y * P + x; out[i] = (tmp[i - P] + 2 * tmp[i] + tmp[i + P]) / 4; }
    }
    const img = ctx.createImageData(N, N), d = img.data, f1 = f[1], f2 = f[2], f3 = f[3];
    for (let oy = 0; oy < N; oy++) {
      const fy = (oy + 0.5) / S - 0.5, y0 = Math.floor(fy), ty = fy - y0;
      for (let ox = 0; ox < N; ox++) {
        const fx = (ox + 0.5) / S - 0.5, x0 = Math.floor(fx), tx = fx - x0, i = (y0 + 2) * P + (x0 + 2);
        const k00 = (1 - tx) * (1 - ty), k10 = tx * (1 - ty), k01 = (1 - tx) * ty, k11 = tx * ty;
        const w1 = f1[i] * k00 + f1[i + 1] * k10 + f1[i + P] * k01 + f1[i + P + 1] * k11;
        const w2 = f2[i] * k00 + f2[i + 1] * k10 + f2[i + P] * k01 + f2[i + P + 1] * k11;
        const w3 = f3[i] * k00 + f3[i + 1] * k10 + f3[i + P] * k01 + f3[i + P + 1] * k11;
        const land = w1 + w2 + w3; if (land <= 0.4) continue;
        const a = smooth(0.4, 0.6, land), o = (oy * N + ox) * 4, rim = 0.72 + 0.28 * smooth(0.5, 0.95, land);
        for (let c = 0; c < 3; c++) d[o + c] = ((w1 * COLORS[1][c] + w2 * COLORS[2][c] + w3 * COLORS[3][c]) / land) * rim;
        d[o + 3] = a * 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  /**
   * pxPerCell = device pixels one cell covers at the current zoom; picks the render quality.
   * budgetMs limits re-rendering per call (interactive use); chunks left over are drawn stale and caught up next frame.
   */
  draw(ctx: CanvasRenderingContext2D, v: { x0: number; y0: number; x1: number; y1: number }, pxPerCell: number, budgetMs = Infinity) {
    const need = pxPerCell <= 1 ? 1 : pxPerCell <= 2 ? 2 : 3, t0 = performance.now();
    ctx.imageSmoothingEnabled = true;
    for (const [k, ch] of this.chunks) {
      const [cx, cy] = k.split(',').map(Number), wx = cx * CHUNK_WORLD, wy = cy * CHUNK_WORLD;
      if (wx > v.x1 || wy > v.y1 || wx + CHUNK_WORLD < v.x0 || wy + CHUNK_WORLD < v.y0) continue;
      if ((ch.dirty || ch.s !== need) && performance.now() - t0 < budgetMs) this.redraw(cx, cy, ch, need);
      if (ch.s) ctx.drawImage(ch.canvas, wx, wy, CHUNK_WORLD, CHUNK_WORLD);
    }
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
    if (v > 3 || p + r > size) throw new Error('Terrain-Daten beschädigt');
    out.fill(v, p, p + r); p += r;
  }
  if (p !== size) throw new Error('Terrain-Daten beschädigt');
  return out;
}
