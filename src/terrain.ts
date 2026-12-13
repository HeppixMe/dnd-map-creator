// Sparse chunked terrain raster. Class 0 = sea (empty), 1 land, 2 forest, 3 mountain.
// Cells are rendered through a smoothing pass (bilinear class weights, 3x upsampling),
// so coastlines and biome borders look organic at every zoom level.
export const CELL = 8;            // world units per cell
export const CHUNK = 128;         // cells per chunk side
export const CHUNK_WORLD = CELL * CHUNK;
const S = 3;                      // render supersampling per cell
export const TERRAIN_NAMES = ['Meer', 'Land', 'Wald', 'Gebirge'] as const;
const COLORS: number[][] = [[0, 0, 0], [208, 194, 136], [112, 150, 82], [150, 140, 130]];

/** idx -> [old, new] changes of one stroke, per chunk key; used for undo/redo. */
export type StrokeRec = Map<string, Map<number, [number, number]>>;

export class Chunk {
  data = new Uint8Array(CHUNK * CHUNK);
  canvas = document.createElement('canvas');
  dirty = true;
  constructor() { this.canvas.width = this.canvas.height = CHUNK * S; }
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

  private touchNeighbours(cx: number, cy: number, lx: number, ly: number) {
    const dxs = lx <= 1 ? [-1, 0] : lx >= CHUNK - 2 ? [0, 1] : [0];
    const dys = ly <= 1 ? [-1, 0] : ly >= CHUNK - 2 ? [0, 1] : [0];
    for (const dy of dys) for (const dx of dxs) {
      if (!dx && !dy) continue;
      const n = this.chunks.get(Terrain.key(cx + dx, cy + dy)); if (n) n.dirty = true;
    }
  }

  private setCell(gx: number, gy: number, cls: number, rec?: StrokeRec) {
    const cx = Math.floor(gx / CHUNK), cy = Math.floor(gy / CHUNK), k = Terrain.key(cx, cy);
    let ch = this.chunks.get(k);
    if (!ch) {
      if (cls === 0) return;
      ch = new Chunk(); this.chunks.set(k, ch);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const n = this.chunks.get(Terrain.key(cx + dx, cy + dy)); if (n) n.dirty = true; }
    }
    const lx = gx - cx * CHUNK, ly = gy - cy * CHUNK, idx = ly * CHUNK + lx, old = ch.data[idx];
    if (old === cls) return;
    ch.data[idx] = cls; ch.dirty = true;
    this.touchNeighbours(cx, cy, lx, ly);
    if (rec) {
      let m = rec.get(k); if (!m) { m = new Map(); rec.set(k, m); }
      const prev = m.get(idx); m.set(idx, [prev ? prev[0] : old, cls]);
    }
  }

  paint(wx: number, wy: number, radius: number, cls: number, rec?: StrokeRec) {
    const x0 = Math.floor((wx - radius) / CELL), x1 = Math.floor((wx + radius) / CELL);
    const y0 = Math.floor((wy - radius) / CELL), y1 = Math.floor((wy + radius) / CELL);
    for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
      const dx = (gx + 0.5) * CELL - wx, dy = (gy + 0.5) * CELL - wy;
      if (dx * dx + dy * dy <= radius * radius) this.setCell(gx, gy, cls, rec);
    }
  }

  /** Re-apply (forward = true) or revert a recorded stroke. */
  applyRec(rec: StrokeRec, forward: boolean) {
    for (const [k, m] of rec) {
      const [cx, cy] = k.split(',').map(Number);
      for (const [idx, [o, n]] of m) this.setCell(cx * CHUNK + (idx % CHUNK), cy * CHUNK + Math.floor(idx / CHUNK), forward ? n : o);
    }
  }

  private redraw(cx: number, cy: number, ch: Chunk) {
    // class indicator fields, blurred with a [1 2 1] kernel so coasts lose their cell staircase
    const P = CHUNK + 4, raw = new Uint8Array(P * P);
    for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) raw[y * P + x] = this.get(cx * CHUNK + x - 2, cy * CHUNK + y - 2);
    const f = [0, 1, 2, 3].map(() => new Float32Array(P * P)), K = [1, 2, 1];
    for (let y = 1; y < P - 1; y++) for (let x = 1; x < P - 1; x++) {
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) f[raw[(y + j - 1) * P + x + i - 1]][y * P + x] += K[i] * K[j] / 16;
    }
    const N = CHUNK * S, ctx = ch.canvas.getContext('2d')!, img = ctx.createImageData(N, N), d = img.data;
    const w = [0, 0, 0, 0];
    for (let oy = 0; oy < N; oy++) {
      const fy = (oy + 0.5) / S - 0.5, y0 = Math.floor(fy), ty = fy - y0;
      for (let ox = 0; ox < N; ox++) {
        const fx = (ox + 0.5) / S - 0.5, x0 = Math.floor(fx), tx = fx - x0;
        const i = (y0 + 2) * P + (x0 + 2);
        for (let c = 0; c < 4; c++) {
          const a = f[c];
          w[c] = (a[i] * (1 - tx) + a[i + 1] * tx) * (1 - ty) + (a[i + P] * (1 - tx) + a[i + P + 1] * tx) * ty;
        }
        const land = 1 - w[0], a = smooth(0.4, 0.6, land);
        if (a <= 0) continue;
        const o = (oy * N + ox) * 4, rim = 0.72 + 0.28 * smooth(0.5, 0.95, land), sum = w[1] + w[2] + w[3] || 1;
        for (let c = 0; c < 3; c++) d[o + c] = ((w[1] * COLORS[1][c] + w[2] * COLORS[2][c] + w[3] * COLORS[3][c]) / sum) * rim;
        d[o + 3] = a * 255;
      }
    }
    ctx.putImageData(img, 0, 0); ch.dirty = false;
  }

  draw(ctx: CanvasRenderingContext2D, v: { x0: number; y0: number; x1: number; y1: number }) {
    ctx.imageSmoothingEnabled = true;
    for (const [k, ch] of this.chunks) {
      const [cx, cy] = k.split(',').map(Number), wx = cx * CHUNK_WORLD, wy = cy * CHUNK_WORLD;
      if (wx > v.x1 || wy > v.y1 || wx + CHUNK_WORLD < v.x0 || wy + CHUNK_WORLD < v.y0) continue;
      if (ch.dirty) this.redraw(cx, cy, ch);
      ctx.drawImage(ch.canvas, wx, wy, CHUNK_WORLD, CHUNK_WORLD);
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
