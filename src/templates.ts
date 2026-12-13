// Starter maps, built in code with a fixed seed so they are identical every time.
import type { Doc } from './doc';
import { vierKoenigreiche } from './kingdoms';
import { generateCity, type CityOpts } from './citygen';

export interface Template { id: string; name: string; desc: string; build(doc: Doc): void }
const C = 8192;                                   // map centre in world units

function rng(seed: number) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
type R = () => number;

function blob(doc: Doc, cx: number, cy: number, rx: number, ry: number, cls: number, n: number, rnd: R, rmin: number, rmax: number) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd());
    doc.terrain.paint(cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, rmin + rnd() * (rmax - rmin), cls);
  }
}
const add = (doc: Doc, kind: string, x: number, y: number, scale = 1, rot = 0) => doc.sprites.push({ id: doc.id(), kind, x, y, rot, scale });
function scatterIn(doc: Doc, kinds: string[], cx: number, cy: number, rx: number, ry: number, n: number, rnd: R, s0 = 0.8, s1 = 1.2) {
  for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()); add(doc, kinds[Math.floor(rnd() * kinds.length)], cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, s0 + rnd() * (s1 - s0), (rnd() - .5) * .2); }
}
const line = (doc: Doc, type: 'river' | 'road' | 'border', pts: [number, number][]) => doc.lines.push({ id: doc.id(), type, pts });
const label = (doc: Doc, text: string, x: number, y: number, level: 'kontinent' | 'region' | 'ort', rot = 0, size?: number) => {
  const lv = { kontinent: { size: 300, minZoom: 0, maxZoom: 0.25 }, region: { size: 100, minZoom: 0.1, maxZoom: 1.2 }, ort: { size: 30, minZoom: 0.5, maxZoom: 99 } }[level];
  doc.labels.push({ id: doc.id(), text, x, y, size: size ?? lv.size, rot, minZoom: lv.minZoom, maxZoom: lv.maxZoom });
};

// A generated settlement: draws a district area and lets the city generator fill it (streets, houses, walls, name).
function city(doc: Doc, kind: CityOpts['kind'], culture: CityOpts['culture'], x: number, y: number, r: number, seed: number, name: string, wall = kind !== 'dorf') {
  const rnd = rng(seed * 31 + 1);
  const pts = Array.from({ length: 14 }, (_, i): [number, number] => { const a = i / 14 * Math.PI * 2, rr = r * (0.88 + 0.12 * Math.sin(i * 2.3 + seed) + (rnd() - 0.5) * 0.1); return [x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.9]; });
  const d = { id: doc.id(), type: 'district', pts, closed: true }; doc.lines.push(d);
  generateCity(doc, d, { kind, culture, density: kind === 'dorf' ? 1 : 1.1, wall, seed, name, replace: true });
}

function insel(doc: Doc) {
  const rnd = rng(7), cx = C, cy = C;
  blob(doc, cx, cy, 1200, 760, 1, 40, rnd, 220, 480);
  blob(doc, cx - 600, cy - 200, 360, 240, 2, 14, rnd, 120, 220);
  blob(doc, cx + 700, cy - 300, 250, 150, 3, 10, rnd, 90, 170);
  scatterIn(doc, ['mountain'], cx + 700, cy - 300, 330, 190, 26, rnd, .6, 1.1);
  scatterIn(doc, ['pine', 'tree', 'pine'], cx - 600, cy - 200, 360, 250, 44, rnd);
  scatterIn(doc, ['hills'], cx, cy + 330, 450, 120, 8, rnd);
  scatterIn(doc, ['pine', 'pine', 'tree', 'pine'], cx + 150, cy + 420, 800, 220, 110, rnd, .7, 1.2);      // dense firs along the south coast
  scatterIn(doc, ['pine', 'tree', 'pine'], cx - 800, cy + 150, 320, 300, 70, rnd, .7, 1.2);
  scatterIn(doc, ['pine', 'pine'], cx + 300, cy - 420, 520, 200, 60, rnd, .7, 1.2);
  scatterIn(doc, ['bush', 'rock'], cx, cy, 900, 520, 40, rnd, .7, 1.1);
  add(doc, 'windmill', cx - 330, cy + 330);
  add(doc, 'ship', cx - 1500, cy - 400, 1.2); add(doc, 'serpent', cx + 1650, cy + 500, 1.2); add(doc, 'dragon', cx + 650, cy - 560, 1.2); add(doc, 'compass', cx + 1700, cy - 800, 1.1);
  add(doc, 'waves', cx - 1350, cy + 300); add(doc, 'waves', cx - 1500, cy + 450); add(doc, 'waves', cx + 1400, cy - 300); add(doc, 'crag', cx + 900, cy + 40);
  line(doc, 'river', [[cx + 650, cy - 280], [cx + 520, cy - 80], [cx + 380, cy + 40], [cx + 300, cy + 220], [cx + 200, cy + 420], [cx + 120, cy + 560]]);
  line(doc, 'road', [[cx - 150, cy + 200], [cx - 40, cy + 120], [cx + 100, cy + 70], [cx + 300, cy + 130], [cx + 450, cy + 260]]);
  line(doc, 'border', [[cx - 900, cy - 500], [cx - 400, cy - 100], [cx - 250, cy + 100], [cx - 450, cy + 450], [cx - 600, cy + 700]]);
  city(doc, 'monarchie', 'mittel', cx + 140, cy + 20, 190, 21, 'Falkenstein');
  city(doc, 'dorf', 'mittel', cx - 170, cy + 210, 105, 22, 'Brunnental');
  city(doc, 'dorf', 'mittel', cx + 470, cy + 280, 95, 23, 'Ostfurt');
  label(doc, 'Eldoria', cx - 100, cy - 520, 'kontinent', -.05);
  label(doc, 'Nebelwald', cx - 600, cy - 420, 'region', -.1);
  label(doc, 'Drachenzähne', cx + 700, cy - 470, 'region', .05, 80);
}

function archipel(doc: Doc) {
  const rnd = rng(11), cx = C, cy = C;
  // main island with a green heart and a mountain spine
  blob(doc, cx, cy, 650, 420, 1, 26, rnd, 170, 320);
  blob(doc, cx - 80, cy + 40, 300, 180, 2, 10, rnd, 90, 160);
  blob(doc, cx + 330, cy - 80, 150, 100, 3, 6, rnd, 70, 120);
  scatterIn(doc, ['tree', 'pine'], cx - 80, cy + 40, 300, 180, 36, rnd);
  scatterIn(doc, ['mountain'], cx + 330, cy - 80, 170, 110, 10, rnd, .6, 1);
  add(doc, 'lighthouse', cx - 600, cy + 40); add(doc, 'windmill', cx + 40, cy + 330);
  scatterIn(doc, ['tree', 'pine', 'tree', 'bush'], cx, cy + 20, 520, 330, 90, rnd, .7, 1.2);
  // snowy north
  blob(doc, cx - 200, cy - 1150, 520, 300, 1, 18, rnd, 150, 260);
  blob(doc, cx - 150, cy - 1180, 260, 140, 3, 8, rnd, 80, 130);
  scatterIn(doc, ['snowpine'], cx - 200, cy - 1130, 430, 230, 34, rnd);
  scatterIn(doc, ['mountain', 'crag'], cx - 150, cy - 1190, 260, 130, 9, rnd, .6, 1);
  scatterIn(doc, ['snowpine', 'snowpine', 'crag'], cx - 200, cy - 1130, 480, 260, 40, rnd);
  // desert east
  blob(doc, cx + 1250, cy + 150, 480, 340, 1, 18, rnd, 150, 260);
  scatterIn(doc, ['dune'], cx + 1250, cy + 150, 380, 240, 10, rnd);
  scatterIn(doc, ['cactus', 'palm', 'rock'], cx + 1250, cy + 150, 400, 260, 20, rnd);
  add(doc, 'ruin', cx + 1380, cy + 20); add(doc, 'tent', cx + 1160, cy + 290);
  scatterIn(doc, ['cactus', 'palm', 'dune', 'rock'], cx + 1250, cy + 150, 450, 300, 30, rnd);
  // swamp south-west
  blob(doc, cx - 1000, cy + 900, 450, 280, 1, 16, rnd, 140, 240);
  scatterIn(doc, ['swamp', 'deadtree', 'bush'], cx - 1000, cy + 900, 360, 210, 18, rnd);
  add(doc, 'bridge', cx - 650, cy + 520, 1.2);
  line(doc, 'river', [[cx + 330, cy - 100], [cx + 220, cy + 20], [cx + 60, cy + 80], [cx - 60, cy + 200], [cx - 160, cy + 330]]);
  line(doc, 'road', [[cx - 330, cy + 120], [cx - 100, cy + 150], [cx + 120, cy + 130]]);
  add(doc, 'ship', cx - 550, cy - 550, 1.3); add(doc, 'ship', cx + 620, cy + 700, 1.3); add(doc, 'serpent', cx + 300, cy - 700, 1.3); add(doc, 'dragon', cx + 1100, cy - 450, 1.3); add(doc, 'compass', cx + 1700, cy - 1100, 1.2);
  for (const [x, y] of [[-900, -300], [800, -300], [-300, 800], [1500, 700], [-1600, 200]]) add(doc, 'waves', cx + x, cy + y);
  label(doc, 'Die Sieben Inseln', cx, cy - 1500, 'kontinent', 0, 260);
  label(doc, 'Wintermark', cx - 200, cy - 1330, 'region', 0, 90);
  label(doc, 'Sandsee', cx + 1250, cy - 60, 'region', 0, 90);
  label(doc, 'Moorland', cx - 1000, cy + 700, 'region', 0, 90);
  city(doc, 'handel', 'mittel', cx - 340, cy + 120, 150, 31, 'Salzwind');
  city(doc, 'monarchie', 'mittel', cx + 190, cy + 110, 170, 32, 'Adlerhorst');
  city(doc, 'dorf', 'nord', cx - 330, cy - 1060, 100, 33, 'Eisfurt');
  city(doc, 'dorf', 'wueste', cx + 1230, cy + 120, 100, 34, 'Sahr');
}

function hafenstadt(doc: Doc) {
  const rnd = rng(3), cx = C, cy = C;
  blob(doc, cx, cy + 40, 760, 380, 1, 30, rnd, 150, 260);
  blob(doc, cx + 470, cy - 120, 180, 130, 2, 8, rnd, 70, 110);
  scatterIn(doc, ['tree', 'pine'], cx + 470, cy - 120, 190, 140, 24, rnd);
  scatterIn(doc, ['hills'], cx - 520, cy + 30, 170, 80, 4, rnd);
  // town centre
  scatterIn(doc, ['tree', 'pine', 'bush'], cx, cy + 40, 700, 300, 70, rnd, .7, 1.2);
  city(doc, 'festung', 'mittel', cx - 40, cy - 150, 170, 41, 'Möwenfels');
  city(doc, 'hafen', 'mittel', cx - 150, cy + 290, 190, 42, 'Salzhafen');
  add(doc, 'windmill', cx - 420, cy + 120); add(doc, 'windmill', cx + 380, cy + 90);
  add(doc, 'lighthouse', cx - 600, cy + 260); add(doc, 'ship', cx - 420, cy + 520, 1.4); add(doc, 'ship', cx + 80, cy + 640, 1.6); add(doc, 'ship', cx + 380, cy + 540, 1.3);
  add(doc, 'tent', cx + 560, cy + 60);
  line(doc, 'river', [[cx + 520, cy - 400], [cx + 440, cy - 220], [cx + 300, cy - 110], [cx + 180, cy + 40], [cx + 200, cy + 200], [cx + 230, cy + 420]]);
  add(doc, 'bridge', cx + 190, cy + 60, 1.1);
  line(doc, 'road', [[cx - 700, cy + 100], [cx - 420, cy + 150], [cx - 120, cy + 110], [cx + 190, cy + 100], [cx + 560, cy + 80]]);
  line(doc, 'road', [[cx - 30, cy + 20], [cx - 30, cy + 160], [cx - 80, cy + 380]]);
  label(doc, 'Salzhafen', cx - 30, cy - 420, 'region', 0, 110);
  label(doc, 'Alte Brücke', cx + 195, cy + 20, 'ort', 0, 22);
  label(doc, 'Leuchtturm', cx - 600, cy + 200, 'ort', 0, 22);
}

export const TEMPLATES: Template[] = [
  { id: 'koenigreiche', name: 'Insel der vier Königreiche', desc: 'Große Insel mit Spiegelsee und Erzmagierturm in der Mitte: Zwerge im Gebirge, Wüstenvolk, Nordvolk im Eis und Elfen im Tannenwald. Mit Städten, Dörfern, Flüssen, Straßen, Drachen und Rahmen.', build: vierKoenigreiche },
  { id: 'insel', name: 'Insel Eldoria', desc: 'Eine Insel mit Wald, Gebirge, Burg, Fluss und Straße. Gut zum Ausprobieren aller Zoomstufen.', build: insel },
  { id: 'archipel', name: 'Die Sieben Inseln', desc: 'Inselgruppe mit Schnee-, Wüsten- und Sumpfinsel, Schiffen und Seeungeheuern.', build: archipel },
  { id: 'hafenstadt', name: 'Hafenstadt Salzhafen', desc: 'Detailkarte einer Küstenstadt mit Burg, Brücke, Leuchtturm und Mühlen. Zoome auf Stadt.', build: hafenstadt },
];
