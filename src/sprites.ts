// Sprite registry. All art is original work (CC0): vector drawings from tools/make_sprites*.py built by tools/build_sprites.sh (see ASSETS.md).
// src/sprites.json (written by the generators) holds every sprite's size, world width, label, palette group and the zoom range in which it is visible.
import manifest from './sprites.json';

export interface SpriteKind {
  id: string; label: string; group: string; w: number; h: number; k: number;
  minZoom: number; maxZoom: number; img: HTMLImageElement;
}
type Entry = { w: number; h: number; world: number; label: string; group: string; min: number; max: number };
const url = (id: string) => `${import.meta.env.BASE_URL}sprites/${id}.svg`;
export const SPRITES: SpriteKind[] = Object.entries(manifest as Record<string, Entry>).map(([id, m]) => {
  const img = new Image(); img.src = url(id);
  img.decode().then(() => { cache.clear(); for (const f of onLoad) f(); }).catch(() => { /* a missing file only leaves that sprite blank */ });
  return { id, label: m.label, group: m.group, w: m.w, h: m.h, k: m.world / m.w, minZoom: m.min, maxZoom: m.max, img };
});
const onLoad: (() => void)[] = [];
export const onSpriteLoaded = (f: () => void) => { onLoad.push(f); };
const byId = new Map(SPRITES.map(s => [s.id, s]));
export const spriteById = (id: string) => byId.get(id)!;
export const hasSprite = (id: string) => byId.has(id);
export const worldSize = (k: SpriteKind, scale: number) => ({ w: k.w * k.k * scale, h: k.h * k.k * scale });
/** Palette groups in display order. */
export const GROUP_ORDER = ['Wohnhäuser Menschen', 'Wohnhäuser Zwerge', 'Wohnhäuser Wüste', 'Wohnhäuser Nord', 'Wohnhäuser Elfen', 'Läden und Gewerbe', 'Hütten und Höfe', 'Wahrzeichen und Burgen',
  'Plätze und Stadtmöbel', 'Bäume und Wälder', 'Berge und Hügel', 'Wüste und Eis', 'Drachen und Ungeheuer', 'Hafen und Schiffe'];

// ---------- bitmap cache ----------
// Drawing a filtered SVG scales and rasterises it every time. Instead each sprite is rendered once per power-of-two size and that bitmap is drawn.
const cache = new Map<string, HTMLCanvasElement>();
export function bitmap(k: SpriteKind, pxWide: number): CanvasImageSource {
  if (!k.img.complete || !k.img.naturalWidth) return k.img;
  let n = 32; while (n < pxWide && n < k.w * 2) n *= 2;                  // never bigger than twice the native width
  const key = k.id + ':' + n, hit = cache.get(key); if (hit) return hit;
  const c = document.createElement('canvas'), f = n / k.w; c.width = Math.max(1, Math.round(k.w * f)); c.height = Math.max(1, Math.round(k.h * f));
  const g = c.getContext('2d'); if (!g) return k.img;
  g.drawImage(k.img, 0, 0, c.width, c.height); cache.set(key, c); return c;
}
