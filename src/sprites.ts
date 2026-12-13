// Sprite registry. All art is original work (CC0): vector drawings from tools/make_sprites*.py turned into pixel art by tools/build_sprites.sh (see ASSETS.md).
// src/sprites.json (written by the generators) holds every sprite's size, world width, label, palette group and the zoom range in which it is visible.
import manifest from './sprites.json';

export interface SpriteKind {
  id: string; label: string; group: string; w: number; h: number; k: number;
  minZoom: number; maxZoom: number; img: HTMLImageElement;
}
type Entry = { w: number; h: number; world: number; label: string; group: string; min: number; max: number };
export const SPRITES: SpriteKind[] = Object.entries(manifest as Record<string, Entry>).map(([id, m]) => {
  const img = new Image(); img.src = `${import.meta.env.BASE_URL}sprites/${id}.png`;
  img.decode().then(() => { for (const f of onLoad) f(); }).catch(() => { /* a missing file only leaves that sprite blank */ });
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

/** Pixel-art PNGs are drawn straight from the image (the renderer switches smoothing off); this stays a function so callers need no change. */
export function bitmap(k: SpriteKind, _pxWide: number): CanvasImageSource { return k.img; }
