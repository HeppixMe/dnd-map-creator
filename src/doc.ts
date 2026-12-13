import { Terrain } from './terrain';
import { SPRITES } from './sprites';

export interface Sprite { id: number; kind: string; x: number; y: number; rot: number; scale: number }
export type LineType = 'river' | 'road' | 'border';
export interface Line { id: number; type: LineType; pts: [number, number][] }
export interface Label { id: number; text: string; x: number; y: number; size: number; rot: number; minZoom: number; maxZoom: number }
export interface ObjSnap { sprites: Sprite[]; lines: Line[]; labels: Label[]; nextId: number }

export const FORMAT = 'dnd-map-creator';
export const VERSION = 1;

export class Doc {
  terrain = new Terrain();
  sprites: Sprite[] = []; lines: Line[] = []; labels: Label[] = []; nextId = 1;
  id() { return this.nextId++; }
  snap(): ObjSnap { return structuredClone({ sprites: this.sprites, lines: this.lines, labels: this.labels, nextId: this.nextId }); }
  restore(s: ObjSnap) { const c = structuredClone(s); this.sprites = c.sprites; this.lines = c.lines; this.labels = c.labels; this.nextId = c.nextId; }
  clear() { this.terrain.clear(); this.restore({ sprites: [], lines: [], labels: [], nextId: 1 }); }

  serialize(): string {
    return JSON.stringify({ format: FORMAT, version: VERSION, terrain: this.terrain.toJSON(),
      sprites: this.sprites, lines: this.lines, labels: this.labels, nextId: this.nextId });
  }

  /** Parses and validates before touching the document; throws a German message on bad input. */
  load(text: string) {
    let o: any;
    try { o = JSON.parse(text); } catch { throw new Error('Datei ist kein gültiges JSON'); }
    if (!o || o.format !== FORMAT) throw new Error('Das ist keine Karte dieses Editors');
    if (o.version !== VERSION) throw new Error(`Nicht unterstützte Version ${o.version}`);
    const num = (...v: unknown[]) => v.every(x => typeof x === 'number' && Number.isFinite(x));
    const kinds = new Set(SPRITES.map(s => s.id));
    const sprites: Sprite[] = (o.sprites ?? []).filter((s: Sprite) => kinds.has(s.kind) && num(s.id, s.x, s.y, s.rot, s.scale));
    const lines: Line[] = (o.lines ?? []).filter((l: Line) => ['river', 'road', 'border'].includes(l.type) && num(l.id) &&
      Array.isArray(l.pts) && l.pts.length >= 2 && l.pts.every(p => Array.isArray(p) && num(p[0], p[1])));
    const labels: Label[] = (o.labels ?? []).filter((l: Label) => typeof l.text === 'string' && num(l.id, l.x, l.y, l.size, l.rot, l.minZoom, l.maxZoom));
    const t = new Terrain(); t.fromJSON(o.terrain);       // throws on corrupt data, document untouched
    this.terrain.chunks = t.chunks;
    const maxId = Math.max(0, ...[...sprites, ...lines, ...labels].map(x => x.id));
    this.restore({ sprites, lines, labels, nextId: Math.max(maxId + 1, num(o.nextId) ? o.nextId : 1) });
  }
}
