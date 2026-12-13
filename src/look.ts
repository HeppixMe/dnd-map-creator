// Two visual styles, switchable at runtime and remembered in the browser.
//  vector (default): high-detail vector art with smooth terrain, lines and serif labels.
//  pixel: hard pixel edges for terrain, lines, text and sprites, like a pixel-art game map.
export type LookMode = 'vector' | 'pixel';
export const look = { mode: 'vector' as LookMode, pixel: false, artPx: 1.0, posterize: 12 };   // artPx = world units per art pixel (pixel look)
const KEY = 'dnd-map-look', listeners: (() => void)[] = [];
export const onLookChange = (f: () => void) => { listeners.push(f); };
export function setLook(m: LookMode, remember = true) {
  look.mode = m; look.pixel = m === 'pixel';
  if (remember) { try { localStorage.setItem(KEY, m); } catch { /* private mode: no persistence */ } }
  for (const f of listeners) f();
}
try { const s = localStorage.getItem(KEY); if (s === 'pixel' || s === 'vector') { look.mode = s; look.pixel = s === 'pixel'; } } catch { /* ignore */ }
