import { Terrain } from './terrain';
import { SPRITES } from './sprites';
import { LINE_IDS, type LineType } from './lines';
export type { LineType };

/** Optional on every object: `group` links objects that move together, `locked` makes an object immune to selecting, moving and erasing. */
export interface Meta { group?: number; locked?: boolean }
export interface Sprite extends Meta { id: number; kind: string; x: number; y: number; rot: number; scale: number }
export interface Line extends Meta { id: number; type: LineType; pts: [number, number][]; closed?: boolean }
/** Decorative map frame (parchment border outside, ornamental edge). */
export interface Frame { x0: number; y0: number; x1: number; y1: number; title: string }
export interface Label extends Meta { id: number; text: string; x: number; y: number; size: number; rot: number; minZoom: number; maxZoom: number }
export interface ObjSnap { sprites: Sprite[]; lines: Line[]; labels: Label[]; nextId: number; frame: Frame | null }

export const FORMAT = 'dnd-map-creator';
export const VERSION = 1;

export class Doc {
  terrain = new Terrain();
  sprites: Sprite[] = []; lines: Line[] = []; labels: Label[] = []; nextId = 1; frame: Frame | null = null;
  id() { return this.nextId++; }
  snap(): ObjSnap { return structuredClone({ sprites: this.sprites, lines: this.lines, labels: this.labels, nextId: this.nextId, frame: this.frame }); }
  restore(s: ObjSnap) { const c = structuredClone(s); this.sprites = c.sprites; this.lines = c.lines; this.labels = c.labels; this.nextId = c.nextId; this.frame = c.frame ?? null; }
  clear() { this.terrain.clear(); this.restore({ sprites: [], lines: [], labels: [], nextId: 1, frame: null }); }

  serialize(): string {
    return JSON.stringify({ format: FORMAT, version: VERSION, terrain: this.terrain.toJSON(),
      sprites: this.sprites, lines: this.lines, labels: this.labels, nextId: this.nextId, ...(this.frame ? { frame: this.frame } : {}) });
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
    const lines: Line[] = (o.lines ?? []).filter((l: Line) => LINE_IDS.has(l.type) && num(l.id) &&
      Array.isArray(l.pts) && l.pts.length >= (l.closed ? 3 : 2) && l.pts.every(p => Array.isArray(p) && num(p[0], p[1])));
    for (const l of lines) if (l.closed !== undefined && l.closed !== true) delete l.closed;
    const fr = o.frame, frame: Frame | null = fr && num(fr.x0, fr.y0, fr.x1, fr.y1) && fr.x1 > fr.x0 && fr.y1 > fr.y0 ? { x0: fr.x0, y0: fr.y0, x1: fr.x1, y1: fr.y1, title: typeof fr.title === 'string' ? fr.title.slice(0, 80) : '' } : null;
    const labels: Label[] = (o.labels ?? []).filter((l: Label) => typeof l.text === 'string' && num(l.id, l.x, l.y, l.size, l.rot, l.minZoom, l.maxZoom));
    for (const x of [...sprites, ...lines, ...labels] as Meta[]) {
      if (x.group !== undefined && !(Number.isInteger(x.group) && x.group > 0)) delete x.group;
      if (x.locked !== undefined && x.locked !== true) delete x.locked;
    }
    const t = new Terrain(); t.fromJSON(o.terrain);       // throws on corrupt data, document untouched
    this.terrain.chunks = t.chunks;
    let maxId = 0;                                   // a loop, not Math.max(...all): spreading 100k+ objects overflows the call stack
    for (const list of [sprites, lines, labels] as Meta[][]) for (const x of list as (Meta & { id: number })[]) maxId = Math.max(maxId, x.id, x.group ?? 0);
    this.restore({ sprites, lines, labels, nextId: Math.max(maxId + 1, num(o.nextId) ? o.nextId : 1), frame });
  }
}
