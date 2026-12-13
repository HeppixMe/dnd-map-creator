// Line and area types. Open lines: rivers, roads, borders and walls. Closed areas: city districts, hills (contour lines), fields, plazas, parks.
export type Pt = [number, number];

export type LineGroup = 'water' | 'road' | 'border' | 'area';
export interface LineDef {
  id: string; label: string; group: LineGroup;
  w: number;                 // width in world units
  minPx: number;             // never thinner than this on screen
  color: string;             // main colour (also used for the palette icon)
  minZoom: number;           // visible from this zoom on
  tip: string;
}
export const LINE_DEFS: LineDef[] = [
  { id: 'river', label: 'Fluss', group: 'water', w: 9, minPx: 1.8, color: '#5aa2d6', minZoom: 0, tip: 'Wird zur Mündung hin breiter' },
  { id: 'stream', label: 'Bach', group: 'water', w: 4, minPx: 1.2, color: '#7ab6e0', minZoom: 0.2, tip: 'Schmaler Wasserlauf' },
  { id: 'canal', label: 'Kanal', group: 'water', w: 7, minPx: 1.6, color: '#4f93c4', minZoom: 0.4, tip: 'Gemauerter Wasserlauf mit Ufern' },
  { id: 'path', label: 'Pfad', group: 'road', w: 2.6, minPx: 1.1, color: '#8a6a3a', minZoom: 0.4, tip: 'Gepunkteter Trampelpfad' },
  { id: 'dirt', label: 'Dreckstraße', group: 'road', w: 4.5, minPx: 1.4, color: '#b08a52', minZoom: 0.25, tip: 'Unbefestigter Weg' },
  { id: 'road', label: 'Landstraße', group: 'road', w: 5, minPx: 1.6, color: '#8a5a2b', minZoom: 0.12, tip: 'Befestigte Straße' },
  { id: 'cobble', label: 'Pflasterstraße', group: 'road', w: 6, minPx: 1.6, color: '#9a9484', minZoom: 0.35, tip: 'Mit Kopfsteinen gepflastert' },
  { id: 'avenue', label: 'Prachtstraße', group: 'road', w: 10, minPx: 2, color: '#d9d2c0', minZoom: 0.35, tip: 'Breite Allee mit Mittelstreifen' },
  { id: 'alley', label: 'Gasse', group: 'road', w: 2.8, minPx: 1, color: '#a98a5c', minZoom: 0.8, tip: 'Schmale Gasse zwischen Häusern' },
  { id: 'border', label: 'Grenze', group: 'border', w: 3, minPx: 1.6, color: '#9b2f2f', minZoom: 0, tip: 'Strichpunkt-Linie' },
  { id: 'wall', label: 'Stadtmauer', group: 'border', w: 6, minPx: 2, color: '#a79c89', minZoom: 0.3, tip: 'Mauer mit Zinnen und Türmen an jedem Punkt' },
  { id: 'palisade', label: 'Palisade', group: 'border', w: 4.5, minPx: 1.6, color: '#8b5a2b', minZoom: 0.4, tip: 'Spitze Holzpfähle' },
  { id: 'fence', label: 'Zaun', group: 'border', w: 2.4, minPx: 1, color: '#6b4a2a', minZoom: 0.8, tip: 'Niedriger Holzzaun' },
  { id: 'hedge', label: 'Hecke', group: 'border', w: 5, minPx: 1.4, color: '#5f9f4a', minZoom: 0.6, tip: 'Grüne Hecke' },
  { id: 'district', label: 'Stadtgebiet', group: 'area', w: 3, minPx: 1.6, color: '#c58a54', minZoom: 0.1, tip: 'Fläche einer Stadt. Darin kannst du den Stadtgenerator laufen lassen' },
  { id: 'hill', label: 'Hügel (Höhenlinien)', group: 'area', w: 1.6, minPx: 1, color: '#8a7a3a', minZoom: 0, tip: 'Höhenlinien. Der Stadtgenerator setzt die Burg gern auf einen Hügel' },
  { id: 'field', label: 'Acker', group: 'area', w: 1.6, minPx: 1, color: '#c9a64a', minZoom: 0.3, tip: 'Gepflügtes Feld mit Furchen' },
  { id: 'plaza', label: 'Platz', group: 'area', w: 2, minPx: 1, color: '#bdb6a4', minZoom: 0.6, tip: 'Gepflasterter Platz' },
  { id: 'park', label: 'Park', group: 'area', w: 2, minPx: 1, color: '#8ac45e', minZoom: 0.4, tip: 'Grünanlage mit Bäumen' },
];
export type LineType = string;
export const LINE_DEF: Record<string, LineDef> = Object.fromEntries(LINE_DEFS.map(d => [d.id, d]));
export const LINE_IDS = new Set(LINE_DEFS.map(d => d.id));
export const isArea = (t: string) => LINE_DEF[t]?.group === 'area';
export const GROUP_NAMES: Record<LineGroup, string> = { water: 'Gewässer', road: 'Wege und Straßen', border: 'Grenzen und Mauern', area: 'Flächen' };

// ---------- geometry helpers ----------
export const centroid = (p: Pt[]): Pt => { let x = 0, y = 0; for (const q of p) { x += q[0]; y += q[1]; } return [x / p.length, y / p.length]; };
export function bbox(p: Pt[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of p) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
  return { x0, y0, x1, y1 };
}
export function inPoly(p: Pt[], x: number, y: number) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  return c;
}
export function polyArea(p: Pt[]) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(a) / 2; }
/** Dense points along the smooth curve that a closed line is drawn with (quadratic curves through the edge midpoints). */
export function smoothClosed(p: Pt[], steps = 8): Pt[] {
  const n = p.length, out: Pt[] = [], mid = (i: number): Pt => [(p[i % n][0] + p[(i + 1) % n][0]) / 2, (p[i % n][1] + p[(i + 1) % n][1]) / 2];
  for (let i = 0; i < n; i++) {
    const s = mid(i + n - 1), c = p[i], e = mid(i);
    for (let t = 0; t < steps; t++) { const u = t / steps, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), d = u * u; out.push([a * s[0] + b * c[0] + d * e[0], a * s[1] + b * c[1] + d * e[1]]); }
  }
  return out;
}
export function distToSeg(px: number, py: number, a: Pt, b: Pt) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2)) : 0;
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}
/** Thins a freehand stroke to points at least `minDist` apart (keeps the last point). */
export function thin(p: Pt[], minDist: number): Pt[] {
  const out: Pt[] = []; for (const q of p) { const l = out[out.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) >= minDist) out.push([q[0], q[1]]); }
  return out;
}
