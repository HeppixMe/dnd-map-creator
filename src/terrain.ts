// Sparse chunked terrain raster. Class 0 = sea (empty), 1 land, 2 forest, 3 mountain.
export const CELL = 8;            // world units per cell
export const CHUNK = 128;         // cells per chunk side
export const CHUNK_WORLD = CELL * CHUNK;
export const TERRAIN_COLORS = ['', '#cdbf86', '#7a9a55', '#9b8f84'] as const;

export class Chunk {
  data = new Uint8Array(CHUNK * CHUNK);
  canvas = document.createElement('canvas');
  dirty = true;
  constructor() { this.canvas.width = CHUNK; this.canvas.height = CHUNK; }
  redraw() {
    const ctx = this.canvas.getContext('2d')!;
    const img = ctx.createImageData(CHUNK, CHUNK);
    for (let i = 0; i < this.data.length; i++) {
      const c = this.data[i];
      if (!c) continue;
      const h = TERRAIN_COLORS[c];
      img.data[i * 4] = parseInt(h.slice(1, 3), 16);
      img.data[i * 4 + 1] = parseInt(h.slice(3, 5), 16);
      img.data[i * 4 + 2] = parseInt(h.slice(5, 7), 16);
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    this.dirty = false;
  }
}

export class Terrain {
  chunks = new Map<string, Chunk>();
  key(cx: number, cy: number) { return cx + ',' + cy; }

  paint(wx: number, wy: number, radius: number, cls: number) {
    const x0 = Math.floor((wx - radius) / CELL), x1 = Math.floor((wx + radius) / CELL);
    const y0 = Math.floor((wy - radius) / CELL), y1 = Math.floor((wy + radius) / CELL);
    for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
      const dx = (gx + 0.5) * CELL - wx, dy = (gy + 0.5) * CELL - wy;
      if (dx * dx + dy * dy > radius * radius) continue;
      const cx = Math.floor(gx / CHUNK), cy = Math.floor(gy / CHUNK);
      const k = this.key(cx, cy);
      let ch = this.chunks.get(k);
      if (!ch) { if (cls === 0) continue; ch = new Chunk(); this.chunks.set(k, ch); }
      ch.data[(gy - cy * CHUNK) * CHUNK + (gx - cx * CHUNK)] = cls;
      ch.dirty = true;
    }
  }

  draw(ctx: CanvasRenderingContext2D, view: { x0: number; y0: number; x1: number; y1: number }) {
    ctx.imageSmoothingEnabled = true;
    for (const [k, ch] of this.chunks) {
      const [cx, cy] = k.split(',').map(Number);
      const wx = cx * CHUNK_WORLD, wy = cy * CHUNK_WORLD;
      if (wx > view.x1 || wy > view.y1 || wx + CHUNK_WORLD < view.x0 || wy + CHUNK_WORLD < view.y0) continue;
      if (ch.dirty) ch.redraw();
      ctx.drawImage(ch.canvas, wx, wy, CHUNK_WORLD, CHUNK_WORLD);
    }
  }
}
