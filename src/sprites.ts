// Sprite registry. Placeholders are drawn procedurally so the repo ships no third-party art yet.
// To use real art, call registerImage(kind, url) after loading a CC0/CC-BY pack listed in ASSETS.md.
export interface SpriteKind {
  id: string; label: string;
  size: number;                 // base size in world units
  minZoom: number; maxZoom: number; // visible zoom range (screen px per world unit)
  img: CanvasImageSource;
}

function make(draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d')!; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = '#3b2b1a';
  draw(c); return cv;
}
const tri = (c: CanvasRenderingContext2D, pts: number[][], fill: string) => {
  c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
  c.fillStyle = fill; c.fill(); c.stroke();
};

export const SPRITES: SpriteKind[] = [
  { id: 'mountain', label: 'Berg', size: 96, minZoom: 0, maxZoom: 1.2,
    img: make(c => { tri(c, [[10, 112], [50, 20], [90, 112]], '#9a8f84'); tri(c, [[60, 112], [92, 48], [122, 112]], '#7f756b'); tri(c, [[40, 48], [50, 20], [60, 48], [50, 40]], '#fff'); }) },
  { id: 'tree', label: 'Baum', size: 40, minZoom: 0.5, maxZoom: 99,
    img: make(c => { c.fillStyle = '#5b3d22'; c.fillRect(58, 84, 12, 34); tri(c, [[64, 8], [20, 92], [108, 92]], '#3f7d3a'); }) },
  { id: 'house', label: 'Haus', size: 36, minZoom: 1.5, maxZoom: 99,
    img: make(c => { c.fillStyle = '#d8c39a'; c.fillRect(20, 60, 88, 52); c.strokeRect(20, 60, 88, 52); tri(c, [[10, 62], [64, 14], [118, 62]], '#a8472f'); }) },
  { id: 'castle', label: 'Burg', size: 90, minZoom: 0, maxZoom: 99,
    img: make(c => { c.fillStyle = '#b9b2a4'; c.fillRect(16, 48, 96, 68); c.strokeRect(16, 48, 96, 68); for (let i = 0; i < 4; i++) { c.fillRect(16 + i * 26, 34, 18, 14); c.strokeRect(16 + i * 26, 34, 18, 14); } c.fillStyle = '#4a3a28'; c.fillRect(52, 82, 24, 34); }) },
  { id: 'city', label: 'Stadt', size: 110, minZoom: 0, maxZoom: 1.5,
    img: make(c => { c.fillStyle = '#d8c39a'; for (const [x, y, w, h] of [[14, 70, 36, 44], [48, 50, 36, 64], [82, 76, 32, 38]]) { c.fillRect(x, y, w, h); c.strokeRect(x, y, w, h); } tri(c, [[44, 50], [66, 18], [88, 50]], '#a8472f'); }) },
];
export const spriteById = (id: string) => SPRITES.find(s => s.id === id)!;

export async function registerImage(id: string, url: string) {
  const img = new Image(); img.src = url; await img.decode(); spriteById(id).img = img;
}
