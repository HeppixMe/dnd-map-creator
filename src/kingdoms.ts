// Template "Insel der vier Königreiche": built entirely in code with a fixed seed, so it is identical every time.
// An island with a lake in the middle (archmage tower on its own islet) and four kingdoms, one per terrain:
// west = mountains (dwarves), east = desert (desert folk), north = ice desert (northmen), south = forest (elves).
import type { Doc } from './doc';
import { generateCity, type CityOpts } from './citygen';
import { CELL } from './terrain';
import { distToSeg, inPoly, type Pt } from './lines';

const C = 8192;
/** Whole-map zoom: every position, brush radius, sprite and label size is multiplied by S (the island is S times as big). Cities and villages are additionally enlarged in `cities` below. */
const S = 1.6;
const TAU = Math.PI * 2;
type R = () => number;
function rng(seed: number): R { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

// ---------- geometry of the island ----------
const RX = 2000, RY = 1600, LAKE_RX = 370, LAKE_RY = 290;
const wob = (t: number) => 1 + 0.1 * Math.sin(3 * t + 1) + 0.06 * Math.sin(5 * t + 2) + 0.04 * Math.sin(8 * t + .5);
/** Is (x,y) (relative to the map centre) on the island? `k` widens the shoreline (k>1 = include the surrounding shallows). */
const onIsland = (x: number, y: number, k = 1) => { const t = Math.atan2(y / RY, x / RX), r = Math.hypot(x / RX, y / RY); return r < wob(t) * k; };
const inLake = (x: number, y: number, k = 1) => { const t = Math.atan2(y / LAKE_RY, x / LAKE_RX); return Math.hypot(x / LAKE_RX, y / LAKE_RY) < (1 + 0.08 * Math.sin(4 * t + 1)) * k; };
type Region = 'W' | 'E' | 'N' | 'S';
const region = (x: number, y: number): Region => {
  const a = Math.atan2(y, x) + 0.16 * Math.sin(Math.hypot(x, y) / 260) + 0.1 * Math.sin(x / 190 + y / 230);
  const q = (((a + TAU) % TAU) + Math.PI / 4) % TAU;   // quadrants centred on E, S, W, N
  return ['E', 'S', 'W', 'N'][Math.floor(q / (Math.PI / 2))] as Region;
};
const noise = (x: number, y: number) => (Math.sin(x / 170 + Math.sin(y / 260) * 2) + Math.sin(y / 140 - x / 330) + Math.sin((x + y) / 95) * .5) / 2.5;

export function vierKoenigreiche(doc: Doc) {
  const rnd = rng(20260101), cx = C, cy = C;
  const X = (x: number) => cx + x * S, Y = (y: number) => cy + y * S;
  const cls = (x: number, y: number) => doc.terrain.get(Math.floor(X(x) / CELL), Math.floor(Y(y) / CELL));
  const add = (kind: string, x: number, y: number, scale = 1, rot = 0) => doc.sprites.push({ id: doc.id(), kind, x: X(x), y: Y(y), rot, scale: scale * S });
  const line = (type: string, pts: Pt[], closed = false) => { const l = { id: doc.id(), type, pts: pts.map(p => [X(p[0]), Y(p[1])] as Pt), ...(closed ? { closed: true } : {}) }; doc.lines.push(l); return l; };
  const label = (text: string, x: number, y: number, level: 'kontinent' | 'region' | 'ort', size?: number, rot = 0) => {
    const lv = { kontinent: { size: 300, minZoom: 0, maxZoom: 0.25 }, region: { size: 100, minZoom: 0.1, maxZoom: 1.2 }, ort: { size: 30, minZoom: 0.5, maxZoom: 99 } }[level];
    doc.labels.push({ id: doc.id(), text, x: X(x), y: Y(y), size: (size ?? lv.size) * S, rot, minZoom: lv.minZoom, maxZoom: lv.maxZoom });
  };
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

  // ================= terrain =================
  const STEP = 80;
  for (let y = -RY * 1.3; y <= RY * 1.3; y += STEP) for (let x = -RX * 1.3; x <= RX * 1.3; x += STEP) {
    const jx = x + (rnd() - .5) * 40, jy = y + (rnd() - .5) * 40;
    if (!onIsland(jx, jy, 0.97)) continue;
    const reg = region(jx, jy), n = noise(jx, jy), d = Math.hypot(jx / RX, jy / RY), lakeD = Math.hypot(jx / LAKE_RX, jy / LAKE_RY);
    let c = 1;
    if (lakeD > 1.9) {                                          // beyond the green belt around the lake
      if (reg === 'W') c = n > -0.25 ? 3 : (n > -0.5 ? 2 : 1);
      else if (reg === 'E') c = n > -0.55 ? 4 : 1;
      else if (reg === 'N') c = n > 0.35 ? 3 : (n > -0.45 ? 5 : 2);
      else c = n > -0.4 ? 2 : 1;
    } else if (lakeD > 1.45 && n > 0.2) c = 2;                 // a few groves near the lake
    if (d > 0.93 && reg === 'N') c = 5;
    doc.terrain.paint(X(jx), Y(jy), 112 * S, c);
  }
  // swamp in the south-east where the river reaches the sea, green valleys around the capitals
  for (let i = 0; i < 26; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()); doc.terrain.paint(X(980 + Math.cos(a) * d * 330), Y(1030 + Math.sin(a) * d * 230), (70 + rnd() * 60) * S, 6); }
  for (const [x, y] of [[-1230, -60], [1240, 40]] as Pt[]) for (let i = 0; i < 12; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()); doc.terrain.paint(X(x + Math.cos(a) * d * 300), Y(y + Math.sin(a) * d * 300), (70 + rnd() * 40) * S, 1); }
  // the lake (sea class) with an islet in the middle
  for (let y = -LAKE_RY * 1.2; y <= LAKE_RY * 1.2; y += 40) for (let x = -LAKE_RX * 1.2; x <= LAKE_RX * 1.2; x += 40) if (inLake(x, y, 1)) doc.terrain.paint(X(x), Y(y), 60 * S, 0);
  doc.terrain.paint(X(0), Y(0), 125 * S, 1);

  // ================= rivers, roads, borders =================
  const meander = (pts: Pt[], amp: number, per = 70): Pt[] => {
    const out: Pt[] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / per)), nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
      for (let k = 1; k <= n; k++) { const t = k / n, w = k === n ? 0 : Math.sin(k * 1.7 + i) * amp * (0.5 + rnd() * .5); out.push([x0 + (x1 - x0) * t + nx * w, y0 + (y1 - y0) * t + ny * w]); }
    }
    return out;
  };
  const coastward = (x: number, y: number, ang: number): Pt => { let t = 0; while (onIsland(x + Math.cos(ang) * t, y + Math.sin(ang) * t, 0.99) && t < 3000) t += 20; return [x + Math.cos(ang) * (t + 30), y + Math.sin(ang) * (t + 30)]; };
  const rivers: Pt[][] = [];
  const river = (type: string, pts: Pt[], amp = 36) => { const m = meander(pts, amp); rivers.push(m); line(type, m); };
  river('river', [[200, -255], [440, -520], [560, -820], [690, -1120], coastward(690, -1120, -1.25)]);
  river('river', [[-90, 285], [-310, 560], [-520, 820], [-640, 1120], coastward(-640, 1120, 1.45)]);
  river('river', [[250, 240], [520, 540], [740, 780], [960, 960], coastward(960, 960, 0.8)]);
  river('river', [[372, -40], [620, -110], [850, -190], [1060, -240]]);                 // dries out in the oasis
  river('stream', [[-1010, -520], [-840, -380], [-640, -270], [-440, -140], [-360, -60]]);
  river('stream', [[-980, 520], [-800, 400], [-620, 290], [-430, 160], [-345, 60]]);
  river('stream', [[-120, -420], [-300, -560], [-540, -720], [-640, -900]]);
  river('stream', [[420, 520], [330, 760], [300, 1010], [380, 1260]]);

  const roads: Pt[][] = [];
  const road = (type: string, pts: Pt[], amp = 18) => { const m = meander(pts, amp, 60); roads.push(m); line(type, m); };
  const ang = { E: 0, S: Math.PI / 2, W: Math.PI, N: -Math.PI / 2 };
  const ring = (a: number): Pt => [Math.cos(a) * 660, Math.sin(a) * 570];
  const arc = (a0: number, a1: number): Pt[] => { const out: Pt[] = []; const n = 14; for (let i = 0; i <= n; i++) out.push(ring(a0 + (a1 - a0) * i / n)); return out; };
  const caps: Record<Region, Pt> = { W: [-1240, -60], E: [1250, 40], N: [40, -1040], S: [-30, 1040] };
  road('cobble', [...arc(0, TAU), ring(0)], 6);                                          // ring road around the lake
  for (const r of ['W', 'E', 'N', 'S'] as Region[]) { const c = caps[r], a = ang[r]; road('road', [ring(a), [(ring(a)[0] + c[0]) / 2, (ring(a)[1] + c[1]) / 2], [c[0] - Math.cos(a) * 330, c[1] - Math.sin(a) * 330]]); }
  road('cobble', [[300, 270], [430, 380], ring(0.8)]);                                   // lake port
  const villages: { p: Pt; culture: CityOpts['culture']; name: string }[] = [
    { p: [-1580, 430], culture: 'zwerge', name: 'Eisenbruch' }, { p: [-940, -500], culture: 'zwerge', name: 'Steinfurt-Dûm' },
    { p: [1620, -420], culture: 'wueste', name: 'Sandnest' }, { p: [1010, 570], culture: 'wueste', name: 'Oase Bahar' },
    { p: [-570, -1190], culture: 'nord', name: 'Rimvik' }, { p: [700, -840], culture: 'nord', name: 'Hjalfjord' },
    { p: [-660, 800], culture: 'elfen', name: 'Ilumen' }, { p: [570, 1130], culture: 'elfen', name: 'Thal-Aris' },
  ];
  for (const v of villages) {                                                            // every village gets a dirt road to the nearest ring-road spoke
    const rg = ring(Math.atan2(v.p[1], v.p[0]));
    road('dirt', [v.p, [(v.p[0] + rg[0]) / 2 + (rnd() - .5) * 60, (v.p[1] + rg[1]) / 2 + (rnd() - .5) * 60], rg], 24);
  }
  road('path', [[-1580, 430], [-1420, 300], [-1240, -60]], 20); road('path', [[1620, -420], [1420, -150], [1250, 40]], 20);
  road('dirt', [[-570, -1190], [-300, -1110], [40, -1040]], 18); road('dirt', [[-660, 800], [-400, 930], [-30, 1040]], 18);

  // four borders from the lake belt to the coast, along the diagonals
  for (const a of [Math.PI / 4, 3 * Math.PI / 4, 5 * Math.PI / 4, 7 * Math.PI / 4]) {
    const s: Pt = [Math.cos(a) * 520, Math.sin(a) * 440], e = coastward(s[0], s[1], a);
    line('border', meander([s, [s[0] + (e[0] - s[0]) * .33, s[1] + (e[1] - s[1]) * .33], [s[0] + (e[0] - s[0]) * .66, s[1] + (e[1] - s[1]) * .66], e], 45, 110));
  }
  // bridges where a road crosses a river
  const cross = (a: Pt, b: Pt, c: Pt, d: Pt): Pt | null => {
    const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0]; if (Math.abs(den) < 1e-9) return null;
    const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null;
  };
  const bridges: Pt[] = [];
  for (const rd of roads) for (let i = 1; i < rd.length; i++) for (const rv of rivers) for (let j = 1; j < rv.length; j++) {
    const p = cross(rd[i - 1], rd[i], rv[j - 1], rv[j]); if (!p || bridges.some(b => Math.hypot(b[0] - p[0], b[1] - p[1]) < 120)) continue;
    bridges.push(p); add('bridge', p[0], p[1], 0.8, Math.atan2(rd[i][1] - rd[i - 1][1], rd[i][0] - rd[i - 1][0]));
  }

  // ================= city areas (reserved so that nothing else is scattered there) =================
  interface City { p: Pt; r: number; kind: CityOpts['kind']; culture: CityOpts['culture']; name: string; seed: number; hill?: boolean }
  const cities: City[] = [
    { p: caps.W, r: 370, kind: 'festung', culture: 'zwerge', name: 'Khazad-Thor', seed: 11, hill: true },
    { p: caps.E, r: 370, kind: 'handel', culture: 'wueste', name: 'Al-Zahrat', seed: 12 },
    { p: caps.N, r: 360, kind: 'monarchie', culture: 'nord', name: 'Skarheim', seed: 13, hill: true },
    { p: caps.S, r: 360, kind: 'magier', culture: 'elfen', name: 'Silvanost', seed: 14 },
    { p: [330, 300], r: 200, kind: 'hafen', culture: 'mittel', name: 'Spiegelhafen', seed: 15 },
    ...villages.map((v, i) => ({ p: v.p, r: 165, kind: 'dorf' as const, culture: v.culture, name: v.name, seed: 30 + i })),
  ];
  const nearCity = (x: number, y: number, m = 0) => cities.some(c => Math.hypot(x - c.p[0], y - c.p[1]) < c.r * 1.05 + m);
  const nearPath = (x: number, y: number, w: number) => { for (const set of [rivers, roads]) for (const pl of set) for (let i = 1; i < pl.length; i++) { if (Math.abs(pl[i][0] - x) > 400 && Math.abs(pl[i - 1][0] - x) > 400) continue; if (distToSeg(x, y, pl[i - 1], pl[i]) < w) return true; } return false; };

  // ================= population =================
  const TREES_FIR = ['tanne', 'tanne_hoch', 'tanne_breit', 'tanne_dunkel', 'tanne', 'tanne_hoch', 'tanne_jung'];
  const SNOW_FIR = ['tanne_schnee', 'tanne_schnee_hoch', 'tanne_schnee', 'tanne_dunkel'];
  interface Layer { step: number; classes: number[]; p: number; kind: (x: number, y: number, c: number, r: Region) => string | null; s0?: number; s1?: number; avoidPath?: number; noCity?: boolean }
  const layer = (L: Layer) => {
    const lo = -RX * 1.25, hi = RX * 1.25, loY = -RY * 1.25, hiY = RY * 1.25, s0 = L.s0 ?? .85, s1 = L.s1 ?? 1.2;
    for (let y = loY; y < hiY; y += L.step) for (let x = lo; x < hi; x += L.step) {
      const px = x + rnd() * L.step, py = y + rnd() * L.step;
      if (rnd() > L.p) continue;
      if (inLake(px, py, 1.05) || !onIsland(px, py, 1.0)) continue;
      const c = cls(px, py); if (!L.classes.includes(c)) continue;
      if (L.noCity !== false && nearCity(px, py, 24)) continue;
      if (L.avoidPath && nearPath(px, py, L.avoidPath)) continue;
      const k = L.kind(px, py, c, region(px, py)); if (k) add(k, px, py, s0 + rnd() * (s1 - s0), 0);
    }
  };
  // far-view forest clusters, then individual trees: dense, pointed firs
  layer({ step: 78, classes: [2], p: .9, s0: .9, s1: 1.3, kind: (_x, _y, _c, r) => r === 'N' ? 'wald_schnee' : r === 'S' ? pick(['wald_tanne_dicht', 'wald_tanne', 'wald_tanne_dicht']) : pick(['wald_tanne', 'wald_misch']) });
  layer({ step: 18, classes: [2], p: .92, avoidPath: 20, s0: .8, s1: 1.25, kind: (_x, _y, _c, r) => r === 'N' ? pick(SNOW_FIR) : (r === 'S' && rnd() < .1 ? pick(['baum_elfen', 'birke']) : pick(TREES_FIR)) });
  // mountains: ranges and single peaks, plus rocks and a few firs between
  layer({ step: 58, classes: [3], p: .9, s0: .75, s1: 1.4, kind: (_x, _y, _c, r) => { const b = r === 'N' ? 'berg_eis' : r === 'E' ? 'berg_wueste' : 'berg_dunkel'; return rnd() < .22 ? b + '_kette' : b; } });
  layer({ step: 30, classes: [3], p: .55, avoidPath: 16, kind: (_x, _y, _c, r) => r === 'N' ? pick(['tanne_schnee', 'rock', 'eisspitzen']) : pick(['rock', 'tanne_dunkel', 'crag', 'rock', 'tanne_dunkel']) });
  layer({ step: 26, classes: [3], p: .2, kind: () => 'tanne_dunkel', s0: .8, s1: 1.1 });
  // desert
  layer({ step: 76, classes: [4], p: .75, kind: () => pick(['dune', 'dune', 'huegel_sand']) });
  layer({ step: 36, classes: [4], p: .24, avoidPath: 16, kind: () => pick(['cactus', 'cactus', 'palm', 'rock', 'bush', 'knochen', 'cactus']) });
  layer({ step: 190, classes: [4], p: .6, kind: () => pick(['mesa', 'berg_wueste', 'berg_rot']), s0: .7, s1: 1.2 });
  // ice desert
  layer({ step: 82, classes: [5], p: .7, kind: () => pick(['huegel_schnee', 'huegel_schnee', 'hills']) });
  layer({ step: 46, classes: [5], p: .34, avoidPath: 16, kind: () => pick(['eisspitzen', 'rock', 'tanne_schnee', 'tanne_schnee_hoch']) });
  layer({ step: 24, classes: [5], p: .16, avoidPath: 18, kind: () => pick(SNOW_FIR), s0: .75, s1: 1.1 });
  layer({ step: 230, classes: [5], p: .5, kind: () => 'berg_eis', s0: .6, s1: 1 });
  // meadows around the lake and in the valleys
  layer({ step: 30, classes: [1], p: .6, avoidPath: 18, kind: (_x, _y, _c, r) => r === 'W' ? pick(['tanne_dunkel', 'rock', 'bush', 'birke']) : r === 'E' ? pick(['palm', 'bush', 'cactus', 'baum_bluete']) : r === 'N' ? pick(['tanne_schnee', 'birke', 'bush', 'rock']) : pick(['baum_elfen', 'birke', 'baum_bluete', 'bush', 'tanne', 'baum_herbst', 'tree']) });
  layer({ step: 110, classes: [1], p: .5, kind: () => pick(['hills', 'hills', 'huegel_moor']) });
  layer({ step: 60, classes: [1], p: .35, avoidPath: 18, s0: 1, s1: 1.5, kind: () => pick(['blumen', 'blumen', 'bush']) });
  // swamp
  layer({ step: 36, classes: [6], p: .65, avoidPath: 12, kind: () => pick(['swamp', 'schilf', 'schilf', 'trauerweide', 'baumstumpf', 'swamp']) });

  // ================= landmarks =================
  const towerId = doc.id(); doc.sprites.push({ id: towerId, kind: 'erzmagierturm', x: X(0), y: Y(-110), rot: 0, scale: 1.1 * S });  // the archmage tower: its rocky base (at 90% of the image height) sits in the middle of the islet
  for (const [x, y] of [[-230, 60], [210, -150], [130, 190]] as Pt[]) add('waves', x, y, .8);
  add('fischerboot', -200, -130, 1); add('fischerboot', 230, 100, 1); add('drache_gold', 250, -190, .9);
  // dwarves: mines, a volcano, dragon lairs
  for (const [x, y] of [[-1450, -330], [-1620, -90], [-1100, 320], [-1380, 560]] as Pt[]) add('zwergenmine', x, y, 1);
  add('vulkan', -1750, -520, 1.4); add('drache_schwarz', -1680, -650, 1.1);
  add('drachenhort', -1500, -760, 1.1); add('hoehle', -1380, -690, 1); add('drache_rot', -1440, -840, 1.2); add('hoehle', -1210, -840, 1);
  add('drache_rot', -1130, -560, 1); add('wyrmling', -1320, -520, 1); add('wyrmling', -1260, -910, 1); add('drache_schwarz', -1580, -420, 1.2); add('hoehle', -1700, 150, 1); add('drache_rot', -1750, 280, 1.1);
  add('drache_gold', -1020, 660, 1); add('wyrmling', -1180, 760, 1); add('drachenhort', -1340, 820, 1);
  // desert: pyramids, obelisks, oases, ruins, tents, bones
  for (const [x, y] of [[1620, -150], [1150, -430], [1750, 220]] as Pt[]) add('pyramide', x, y, 1.2);
  add('oase', 1060, -240, 1.2); add('oase', 1500, 420, 1); add('oase', 1330, -440, .9);
  for (const [x, y] of [[1330, -250], [1460, 230], [900, 250]] as Pt[]) add('obelisk', x, y, 1);
  for (const [x, y] of [[1600, 400], [1180, 640], [1760, -420]] as Pt[]) add('ruin', x, y, 1);
  for (const [x, y] of [[1090, -190], [1030, -280], [1540, 450]] as Pt[]) add('tent', x, y, 1);
  // ice desert: igloos, ice peaks, a lair
  for (const [x, y] of [[-250, -1330], [300, -1280], [-800, -1000]] as Pt[]) add('iglu', x, y, 1);
  add('drache_eis', -120, -1420, 1.3); add('drache_eis', 700, -1250, 1.1); add('hoehle', -40, -1390, 1); add('drachenhort', 460, -1380, 1);
  add('knochen', 150, -1180, 1); add('ruin', 580, -1030, 1);
  // forest: world tree, tree houses, elf towers, stone circle
  add('weltenbaum', -330, 1260, 1.5); add('elfenturm', -240, 1080, 1); add('elfenturm', 260, 1090, 1); add('elfenturm', -700, 1100, 1);
  for (const [x, y] of [[-420, 1120], [-140, 1230], [150, 1260], [520, 1280], [-880, 960], [-560, 1260]] as Pt[]) add(pick(['baumhaus1', 'baumhaus2']), x, y, 1);
  add('steinkreis', 420, 820, 1); add('friedhof', -820, 640, 1); add('ruin', 760, 1180, 1);
  // around the lake: farms, mills, huts, a lighthouse
  for (const [x, y] of [[-560, 160], [-540, -330], [430, -280], [-300, 460], [520, 150]] as Pt[]) add('bauernhof', x, y, 1);
  add('windmill', -480, 340, 1); add('windmill', 610, 330, 1); add('wassermuehle', 560, -110, 1);
  for (const [x, y] of [[-420, -430], [-250, -500], [380, -410], [610, 20], [-640, 40], [-370, 520]] as Pt[]) add(pick(['huette1', 'huette2', 'huette3']), x, y, 1);
  add('lighthouse', 0, -RY * .93 - 20, 1.1);
  // sea: waves, ships, monsters, icebergs, compass
  const rs = rng(77);
  const sea = (step: number, p: number, kinds: string[], s0: number, s1: number, k0 = 1.08) => {
    for (let y = -2380; y < 2380; y += step) for (let x = -2950; x < 2950; x += step) {
      const px = x + rs() * step, py = y + rs() * step; if (rs() > p || onIsland(px, py, k0) || Math.abs(px) > 2900 || Math.abs(py) > 2400) continue;
      add(kinds[Math.floor(rs() * kinds.length)], px, py, s0 + rs() * (s1 - s0), 0);
    }
  };
  sea(150, .6, ['waves'], .8, 1.3); sea(400, .5, ['fischerboot', 'galeone', 'drachenboot', 'kriegsschiff'], .9, 1.3, 1.2);
  add('kraken', -2150, 900, 1.5); add('kraken', 2250, -1250, 1.4); add('wal', 2400, 1000, 1.3); add('wal', -2400, -1100, 1.2); add('wal', 300, 2050, 1.3);
  for (const [x, y] of [[-400, -1980], [250, -2060], [900, -1900], [-1000, -1850], [1500, -1700], [-1700, -1500]] as Pt[]) add('eisberg', x, y, .9 + rs() * .6);
  add('compass', 2480, 1900, 1.8);
  for (const [x, y] of [[-1980, 1500], [-1900, 1800]] as Pt[]) add('galeone', x, y, 1.2);

  // ================= cities and villages =================
  for (const c of cities) {
    const pts: Pt[] = Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU, r = c.r * (0.86 + 0.14 * Math.sin(i * 2.3 + c.seed) + (rnd() - .5) * .1); return [X(c.p[0] + Math.cos(a) * r), Y(c.p[1] + Math.sin(a) * r * .9)] as Pt; });
    const district = { id: doc.id(), type: 'district', pts, closed: true }; doc.lines.push(district);
    if (c.hill) { const hp: Pt[] = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU; return [X(c.p[0] + 80 + Math.cos(a) * 125 * (0.9 + rnd() * .2)), Y(c.p[1] - 50 + Math.sin(a) * 105 * (0.9 + rnd() * .2))] as Pt; }); doc.lines.push({ id: doc.id(), type: 'hill', pts: hp, closed: true }); }
    generateCity(doc, district, { kind: c.kind, culture: c.culture, density: c.kind === 'dorf' ? 1 : 1.1, wall: c.kind !== 'dorf', seed: c.seed, name: c.name, replace: true });
    doc.sprites = doc.sprites.filter(sp => sp.kind !== 'erzmagierturm' || sp.id === towerId);   // big magic cities would add a second archmage tower; there is only one
  }

  // ================= labels =================
  label('Valdoria', 0, -2250, 'kontinent', 330);
  label('Das Sturmmeer', -2050, 1180, 'kontinent', 150, -.2); label('Das Nebelmeer', 2150, -1650, 'kontinent', 130, .15);
  label('Khazadur', -1280, 260, 'region', 130, -.08); label('Zahrâm', 1300, -230, 'region', 130, .06);
  label('Skarmark', -60, -1290, 'region', 130, -.03); label('Aelindor', 60, 1230, 'region', 130, .02);
  label('Spiegelsee', 0, 240, 'region', 56);
  label('Die Drachenzähne', -1500, -990, 'region', 78, -.12); label('Die Goldene Wüste', 1560, 80, 'region', 74, .1);
  label('Das Ewige Eis', 480, -1230, 'region', 76, -.06); label('Der Immerwald', -480, 1130, 'region', 76, .05);
  label('Moor von Dunkelwasser', 1010, 1130, 'region', 60);
  label('Turm des Erzmagiers', 0, 165, 'ort', 24);
  label('Drachenhort', -1480, -690, 'ort', 22); label('Weltenbaum', -330, 1370, 'ort', 24); label('Oase Zahr', 1060, -150, 'ort', 22);

  // ================= frame =================
  doc.frame = { x0: X(-3000), y0: Y(-2450), x1: X(3000), y1: Y(2450), title: 'Die Vier Königreiche von Valdoria' };
  void inPoly;
}
