// City generator: fills a closed "Stadtgebiet" area with streets, plazas, houses, shops, landmarks, walls and a name.
// Idea: a centre (market plaza), radial avenues to gates, a ring road, alleys between them, buildings lined up along the streets
// (outskirts get huts, farms and fields), landmarks on the hill / near the plaza. Inspired by the ward-based look of
// watabou's Medieval Fantasy City Generator and by the road networks of Azgaar's Fantasy Map Generator (ideas only, no code taken).
import type { Doc, Line } from './doc';
import { bbox, centroid, inPoly, polyArea, smoothClosed, distToSeg, type Pt } from './lines';
import { hasSprite, spriteById, worldSize } from './sprites';

export type CityKind = 'monarchie' | 'handel' | 'hafen' | 'magier' | 'festung' | 'dorf';
export type Culture = 'mittel' | 'zwerge' | 'wueste' | 'nord' | 'elfen';
export const CITY_KINDS: Record<CityKind, { name: string; desc: string }> = {
  monarchie: { name: 'Residenzstadt', desc: 'Burg oder Schloss auf einem Hügel, Prachtstraße, Kathedrale, Rathaus' },
  handel: { name: 'Handelsstadt', desc: 'Großer Marktplatz, viele Läden, Gildehaus und Bank' },
  hafen: { name: 'Hafenstadt', desc: 'Stege, Schiffe und Kran an der Küste (Gebiet an das Meer legen)' },
  magier: { name: 'Magierstadt', desc: 'Akademie, Magiertürme, Zauberläden und Bibliothek' },
  festung: { name: 'Festungsstadt', desc: 'Festung auf dem Hügel, Wachhäuser, Schmieden, starke Mauern' },
  dorf: { name: 'Dorf', desc: 'Wenige Häuser, Höfe, Felder, Brunnen und Kirche' },
};
export const CULTURES: Record<Culture, string> = { mittel: 'Menschen', zwerge: 'Zwerge', wueste: 'Wüstenvolk', nord: 'Nordvolk', elfen: 'Elfen' };
export interface CityOpts { kind: CityKind; culture: Culture; density: number; wall: boolean; seed: number; name: string; replace: boolean }

const range = (p: string, n: number) => Array.from({ length: n }, (_, i) => p + (i + 1));
const POOL: Record<Culture, { homes: string[]; shops: string[]; huts: string[]; trees: string[]; keep: string[]; wall: string; names: [string[], string[]] }> = {
  mittel: { homes: range('wohn_m', 10), huts: ['huette1', 'huette2', 'cottage', 'barn', 'huette3'], trees: ['tree', 'baum_dunkel', 'birke', 'bush'], keep: ['castle', 'schloss', 'festung'], wall: 'wall',
    shops: ['laden_taverne', 'laden_baecker', 'laden_metzger', 'laden_haendler', 'laden_schneider', 'laden_kraeuter', 'laden_buchladen', 'laden_schmiede', 'laden_apotheke', 'laden_weber', 'laden_toepfer', 'laden_bogner', 'laden_gerber', 'laden_fischer', 'laden_heiler', 'laden_waffen', 'laden_juwelier', 'laden_post'],
    names: [['Wald', 'Stein', 'Eichen', 'Falken', 'Rosen', 'Silber', 'Raben', 'Löwen', 'Linden', 'Nebel', 'Gold', 'Weiden'], ['burg', 'feld', 'heim', 'stadt', 'furt', 'au', 'berg', 'hafen', 'bach', 'tal']] },
  zwerge: { homes: range('wohn_z', 10), huts: ['huette3', 'wohn_z1', 'wohn_z8'], trees: ['tanne_dunkel', 'rock', 'bush'], keep: ['zwergenfestung', 'zwergenhalle'], wall: 'wall',
    shops: ['laden_zwergenschmiede', 'laden_ruestung', 'laden_waffen', 'laden_taverne', 'laden_alchemist', 'laden_juwelier', 'laden_gilde', 'laden_zwergenschmiede', 'laden_bank'],
    names: [['Khaz', 'Dur', 'Bar', 'Thor', 'Gim', 'Kaz', 'Mor', 'Bal', 'Dwal', 'Gron'], ['-Dûm', '-Grund', '-heim', '-Baraz', '-Zahl', '-gard', '-Hall']] },
  wueste: { homes: range('wohn_w', 10), huts: ['wohn_w1', 'wohn_w9', 'tent', 'wohn_w5'], trees: ['palm', 'cactus', 'dune', 'rock'], keep: ['wuestenpalast'], wall: 'wall',
    shops: ['laden_wuestenbasar', 'laden_gewuerz', 'laden_wuestenbasar', 'laden_haendler', 'laden_taverne', 'laden_toepfer', 'laden_juwelier', 'laden_badehaus', 'laden_alchemist', 'laden_heiler'],
    names: [['Al', 'Sa', 'Kha', 'Ra', 'Zah', 'Ma', 'Be', 'Ta', 'Ha', 'Nur'], ['-hara', '-mir', '-dun', '-zar', '-bad', '-rim', '-yat']] },
  nord: { homes: range('wohn_n', 10), huts: ['huette1', 'huette2', 'huette3', 'wohn_n1', 'wohn_n3'], trees: ['tanne_schnee', 'tanne_schnee_hoch', 'tanne_dunkel', 'rock'], keep: ['methalle', 'holzburg'], wall: 'palisade',
    shops: ['laden_nordhalle', 'laden_schmiede', 'laden_fischer', 'laden_gerber', 'laden_haendler', 'laden_waffen', 'laden_heiler', 'laden_bogner', 'laden_nordhalle'],
    names: [['Skar', 'Vin', 'Hjal', 'Ulf', 'Bjorn', 'Eir', 'Thryn', 'Sval', 'Orm', 'Frost'], ['-heim', '-vik', '-fjord', '-gard', '-ness', '-holm', '-borg']] },
  elfen: { homes: range('wohn_e', 10), huts: ['baumhaus1', 'baumhaus2', 'wohn_e3', 'wohn_e6'], trees: ['baum_elfen', 'birke', 'trauerweide', 'blumen'], keep: ['weltenbaum', 'elfenturm'], wall: 'hedge',
    shops: ['laden_elfenladen', 'laden_kraeuter', 'laden_buchladen', 'laden_bogner', 'laden_heiler', 'laden_weber', 'laden_elfenladen'],
    names: [['Ael', 'Lor', 'Sil', 'Thal', 'Eri', 'Vae', 'Cel', 'Ilu', 'Mith', 'Nar'], ['-indel', '-aris', '-wen', '-loth', '-ael', '-orë', '-dil']] },
};

function rng(seed: number) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function cityName(culture: Culture, seed: number): string {
  const r = rng(seed * 7 + 3), [a, b] = POOL[culture].names, first = a[Math.floor(r() * a.length)], last = b[Math.floor(r() * b.length)];
  return last.startsWith('-') ? first + last.slice(1) : first + last;
}

interface Placed { x: number; y: number; r: number }
export interface CityResult { houses: number; shops: number; streets: number; name: string; note?: string }

export function generateCity(doc: Doc, district: Line, o: CityOpts): CityResult {
  const rnd = rng(o.seed), P = POOL[o.culture], poly = smoothClosed(district.pts, 6), c0 = centroid(poly), A = polyArea(poly), R = Math.sqrt(A / Math.PI), bb = bbox(poly);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const ok = (id: string) => hasSprite(id);
  if (o.replace) {                                         // remove what is already inside the area (but not the area itself or hills)
    doc.sprites = doc.sprites.filter(s => s.locked || !inPoly(poly, s.x, s.y));
    doc.lines = doc.lines.filter(l => l === district || l.locked || l.type === 'hill' || !l.pts.every(p => inPoly(poly, p[0], p[1])));
    doc.labels = doc.labels.filter(l => l.locked || !inPoly(poly, l.x, l.y));
  }
  const placed: Placed[] = [], cell = 40, grid = new Map<string, number[]>();
  const gk = (x: number, y: number) => Math.floor(x / cell) + ',' + Math.floor(y / cell);
  const free = (x: number, y: number, r: number) => {
    for (let gx = Math.floor((x - r - 60) / cell); gx <= Math.floor((x + r + 60) / cell); gx++) for (let gy = Math.floor((y - r - 60) / cell); gy <= Math.floor((y + r + 60) / cell); gy++)
      for (const i of grid.get(gx + ',' + gy) ?? []) { const q = placed[i]; if (Math.hypot(q.x - x, q.y - y) < (q.r + r) * 0.92) return false; }
    return true;
  };
  const reserve = (x: number, y: number, r: number) => { placed.push({ x, y, r }); const k = gk(x, y); (grid.get(k) ?? grid.set(k, []).get(k)!).push(placed.length - 1); };
  const edgeDist = (x: number, y: number) => { let m = Infinity; for (let i = 0; i < poly.length; i++) m = Math.min(m, distToSeg(x, y, poly[i], poly[(i + 1) % poly.length])); return m; };
  const add = (kind: string, x: number, y: number, scale = 1, rot = 0) => { if (!ok(kind)) return null; const s = { id: doc.id(), kind, x, y, rot, scale }; doc.sprites.push(s); return s; };
  const line = (type: string, pts: Pt[], closed = false) => { doc.lines.push({ id: doc.id(), type, pts, ...(closed ? { closed: true } : {}) }); };
  const radius = (kind: string, sc = 1) => { const { w, h } = worldSize(spriteById(kind), sc); return Math.max(w * 0.34, h * 0.2); };
  const rayLen = (a: number) => { const dx = Math.cos(a), dy = Math.sin(a); let t = 0; while (t < R * 3 && inPoly(poly, c0[0] + dx * t, c0[1] + dy * t)) t += 6; return t; };
  let houses = 0, shops = 0, streets = 0;
  const kind = o.kind, dense = o.density;

  // ----- hill (monarchy / fortress): reuse a drawn hill inside the area, or add one
  let hillC: Pt | null = null;
  for (const l of doc.lines) if (l.type === 'hill' && l.pts.length >= 3) { const c = centroid(l.pts); if (inPoly(poly, c[0], c[1])) { hillC = c; break; } }
  if ((kind === 'monarchie' || kind === 'festung') && !hillC) {
    const a = rnd() * Math.PI * 2, d = R * 0.38, hc: Pt = [c0[0] + Math.cos(a) * d, c0[1] + Math.sin(a) * d], hr = Math.max(60, R * 0.26);
    if (!inPoly(poly, hc[0], hc[1])) { hc[0] = c0[0]; hc[1] = c0[1]; }
    line('hill', Array.from({ length: 8 }, (_, i): Pt => [hc[0] + Math.cos(i * Math.PI / 4) * hr * (0.85 + rnd() * 0.3), hc[1] + Math.sin(i * Math.PI / 4) * hr * (0.8 + rnd() * 0.3)]), true);
    hillC = hc;
  }
  const hillR = hillC ? Math.max(60, R * 0.26) : 0;
  if (hillC) reserve(hillC[0], hillC[1], hillR * 0.8);

  // ----- centre: market plaza (shifted away from the hill)
  let pc: Pt = [...c0];
  if (hillC) { const dx = c0[0] - hillC[0], dy = c0[1] - hillC[1], m = Math.hypot(dx, dy) || 1; pc = [c0[0] + dx / m * R * 0.14, c0[1] + dy / m * R * 0.14]; if (!inPoly(poly, pc[0], pc[1])) pc = [...c0]; }
  const plazaR = Math.min(kind === 'handel' ? R * 0.2 : R * 0.13, 90);
  if (kind !== 'dorf' || R > 150) {
    line('plaza', Array.from({ length: 9 }, (_, i): Pt => [pc[0] + Math.cos(i * Math.PI * 2 / 9) * plazaR * (0.9 + rnd() * 0.2), pc[1] + Math.sin(i * Math.PI * 2 / 9) * plazaR * (0.9 + rnd() * 0.2)]), true);
    reserve(pc[0], pc[1], plazaR * 0.9);
  }

  // ----- streets: avenues from the plaza to gates, a ring road, alleys
  const mainType = kind === 'monarchie' ? 'avenue' : kind === 'dorf' ? 'dirt' : 'cobble';
  const gates = kind === 'dorf' ? 2 + Math.floor(rnd() * 2) : 3 + Math.floor(rnd() * 3), a0 = rnd() * Math.PI * 2, gatePts: { p: Pt; a: number }[] = [];
  const segs: [Pt, Pt][] = [];
  const addStreet = (type: string, pts: Pt[]) => { line(type, pts); streets++; for (let i = 0; i + 1 < pts.length; i++) segs.push([pts[i], pts[i + 1]]); };
  const wobble = (a: Pt, b: Pt, n: number, amp: number): Pt[] => { const out: Pt[] = [a]; const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1; for (let i = 1; i < n; i++) { const t = i / n, off = (rnd() - 0.5) * amp + Math.sin(t * Math.PI * 2 + a[0]) * amp * 0.4; out.push([a[0] + dx * t - dy / m * off, a[1] + dy * t + dx / m * off]); } out.push(b); return out; };
  for (let g = 0; g < gates; g++) {
    const a = a0 + g * Math.PI * 2 / gates + (rnd() - 0.5) * 0.5, t = rayLen(a) - 4, gp: Pt = [c0[0] + Math.cos(a) * t, c0[1] + Math.sin(a) * t];
    gatePts.push({ p: gp, a });
    const from: Pt = [pc[0] + Math.cos(a) * plazaR, pc[1] + Math.sin(a) * plazaR];
    addStreet(mainType, wobble(from, gp, 5, R * 0.1));
    addStreet(kind === 'dorf' ? 'dirt' : 'road', wobble(gp, [gp[0] + Math.cos(a) * R * 0.55, gp[1] + Math.sin(a) * R * 0.55], 3, R * 0.12));   // road leaving the town
  }
  const ringK = 0.55, ringPts: Pt[] = []; for (let i = 0; i < poly.length; i += 3) ringPts.push([c0[0] + (poly[i][0] - c0[0]) * ringK, c0[1] + (poly[i][1] - c0[1]) * ringK]);
  if (kind !== 'dorf' && R > 120) { const rp = [...ringPts, ringPts[0]]; addStreet(kind === 'monarchie' ? 'cobble' : 'dirt', rp); }
  const alleys = Math.round((kind === 'dorf' ? 3 : 8) * Math.max(0.6, Math.min(2, R / 220)));
  for (let i = 0; i < alleys; i++) {
    const a = rnd() * Math.PI * 2, t0 = rayLen(a), r0 = t0 * (0.3 + rnd() * 0.15), r1 = t0 * (0.8 + rnd() * 0.12);
    const A0: Pt = [c0[0] + Math.cos(a) * r0, c0[1] + Math.sin(a) * r0], A1: Pt = [c0[0] + Math.cos(a + (rnd() - 0.5) * 0.4) * r1, c0[1] + Math.sin(a + (rnd() - 0.5) * 0.4) * r1];
    if (inPoly(poly, A0[0], A0[1]) && inPoly(poly, A1[0], A1[1])) addStreet('alley', wobble(A0, A1, 4, R * 0.06));
  }
  const nearRoad = (x: number, y: number) => { let m = Infinity; for (const [a, b] of segs) m = Math.min(m, distToSeg(x, y, a, b)); return m; };

  // ----- landmarks
  const kind0 = (arr: string[]) => arr.find(ok) ?? arr[0];
  const place = (id: string, x: number, y: number, sc = 1, force = false) => {
    if (!ok(id)) return false; const r = radius(id, sc);
    if (!force && (!inPoly(poly, x, y) || !free(x, y, r))) return false;
    add(id, x, y, sc, 0); reserve(x, y, r); return true;
  };
  const near = (id: string, sc: number, cx: number, cy: number, rmin: number, rmax: number, tries = 80) => {
    for (let i = 0; i < tries; i++) { const a = rnd() * Math.PI * 2, d = rmin + rnd() * (rmax - rmin); if (place(id, cx + Math.cos(a) * d, cy + Math.sin(a) * d, sc)) return true; }
    return false;
  };
  const sc0 = Math.max(0.7, Math.min(1.5, R / 260));
  if (kind === 'monarchie' || kind === 'festung') {
    const keep = kind === 'festung' ? (o.culture === 'mittel' ? 'festung' : kind0(P.keep)) : (o.culture === 'mittel' ? pick(['castle', 'schloss']) : kind0(P.keep));
    const hc = hillC!; if (!place(keep, hc[0], hc[1] + hillR * 0.1, sc0 * 1.1, true)) add(keep, hc[0], hc[1], sc0 * 1.1);
    if (o.culture === 'mittel') { near('kathedrale', sc0, pc[0], pc[1], plazaR * 1.1, plazaR * 2.2); near('rathaus', sc0, pc[0], pc[1], plazaR * 1.05, plazaR * 1.8); }
  } else if (kind === 'magier') {
    near('akademie', sc0, pc[0], pc[1], plazaR * 1.3, plazaR * 2.4); near('magierturm', sc0, c0[0], c0[1], R * 0.3, R * 0.6); near('magierturm', sc0 * 0.9, c0[0], c0[1], R * 0.4, R * 0.7);
    for (let i = 0; i < 3 + Math.round(R / 200); i++) { near('laden_zaubershop', 1, pc[0], pc[1], plazaR, R * 0.7); shops++; }
    for (let i = 0; i < 2; i++) { near('laden_alchemist', 1, pc[0], pc[1], plazaR, R * 0.7); shops++; } near('laden_bibliothek', 1, pc[0], pc[1], plazaR, R * 0.6); near('laden_buchladen', 1, pc[0], pc[1], plazaR, R * 0.7);
    if (R > 380) near('erzmagierturm', sc0 * 0.8, c0[0], c0[1], R * 0.1, R * 0.4);
  } else if (kind === 'handel') {
    near('laden_gilde', 1, pc[0], pc[1], plazaR * 1.05, plazaR * 1.8); near('laden_bank', 1, pc[0], pc[1], plazaR * 1.05, plazaR * 1.8);
    if (o.culture === 'mittel') { near('rathaus', sc0, pc[0], pc[1], plazaR * 1.1, plazaR * 1.8); near('laden_theater', 1, pc[0], pc[1], plazaR * 1.2, R * 0.6); }
    else near(kind0(P.keep.slice(-1)), sc0 * 0.8, pc[0], pc[1], plazaR * 1.3, R * 0.6);
    for (let i = 0; i < 2; i++) near(`stand${i + 1}`, 1, pc[0], pc[1], plazaR * 0.1, plazaR * 0.75);
  } else if (kind === 'hafen') {
    near('laden_fischer', 1, pc[0], pc[1], plazaR * 1.1, R * 0.6); near('laden_taverne', 1, pc[0], pc[1], plazaR * 1.1, R * 0.5);
    if (o.culture === 'mittel') near('rathaus', sc0, pc[0], pc[1], plazaR * 1.1, plazaR * 2);
  } else {
    near('brunnen', 1, pc[0], pc[1], 6, plazaR * 0.7);
    if (R > 120) near(o.culture === 'mittel' ? 'church' : kind0(P.keep.slice(-1)), sc0 * 0.8, pc[0], pc[1], plazaR * 1.1, R * 0.5);
  }
  if (kind !== 'dorf') { near('brunnen', 1, pc[0], pc[1], 4, plazaR * 0.6); near('statue', 1, pc[0], pc[1], plazaR * 0.1, plazaR * 0.7); }
  if (kind !== 'dorf' && kind !== 'magier') near(o.culture === 'mittel' ? 'church' : kind0(P.shops.slice(0, 1)), sc0, pc[0], pc[1], plazaR * 1.2, R * 0.55);
  if (kind === 'festung') for (let i = 0; i < 4; i++) { near('laden_wachhaus', 1, c0[0], c0[1], R * 0.3, R * 0.85); near('laden_schmiede', 1, c0[0], c0[1], R * 0.3, R * 0.8); }
  if (kind === 'hafen') {   // docks: find the shore and put piers, boats, crane and a lighthouse there
    const water: number[] = []; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, d = rayLen(a) + 24; if (doc.terrain.get(Math.floor((c0[0] + Math.cos(a) * d) / 4), Math.floor((c0[1] + Math.sin(a) * d) / 4)) === 0) water.push(a); }
    if (!water.length) { return finish('Keine Küste am Stadtgebiet gefunden: Lege das Gebiet an das Meer, damit Stege und Schiffe entstehen.'); }
    const sx = water.reduce((s, a) => s + Math.cos(a), 0), sy = water.reduce((s, a) => s + Math.sin(a), 0), base = Math.atan2(sy, sx);
    for (let i = 0; i < 4 + Math.round(R / 160); i++) {
      const a = base + (i - 2) * 0.28 + (rnd() - 0.5) * 0.1, d = rayLen(a) - 8, px = c0[0] + Math.cos(a) * d, py = c0[1] + Math.sin(a) * d;
      if (doc.terrain.get(Math.floor((px + Math.cos(a) * 30) / 4), Math.floor((py + Math.sin(a) * 30) / 4)) !== 0 && i > 1) continue;
      const rot = Math.atan2(-Math.cos(a), Math.sin(a)); add('steg', px + Math.cos(a) * 20, py + Math.sin(a) * 20, 1, rot); reserve(px, py, 26);
      add(pick(['fischerboot', 'fischerboot', o.culture === 'nord' ? 'drachenboot' : 'galeone']), px + Math.cos(a) * 80 + (rnd() - 0.5) * 30, py + Math.sin(a) * 80 + (rnd() - 0.5) * 30, 0.9, (rnd() - 0.5) * 0.3);
    }
    const ca = base + 0.9; place('hafenkran', c0[0] + Math.cos(ca) * (rayLen(ca) - 40), c0[1] + Math.sin(ca) * (rayLen(ca) - 40), 1);
    const la = base - 1.0; add('lighthouse', c0[0] + Math.cos(la) * (rayLen(la) - 10), c0[1] + Math.sin(la) * (rayLen(la) - 10), 1);
  }

  // ----- houses: along the streets first, then fill the gaps
  const wantShops = kind === 'handel' ? 0.34 : kind === 'dorf' ? 0.06 : kind === 'magier' ? 0.28 : 0.2;
  const spawn = (x: number, y: number) => {
    if (!inPoly(poly, x, y) || edgeDist(x, y) < 16) return false;
    const t = Math.hypot(x - c0[0], y - c0[1]) / Math.max(R, 1);
    const shop = t < 0.75 && rnd() < wantShops * (1.25 - t) && P.shops.length;
    const id = shop ? pick(P.shops) : t > 0.78 && rnd() < 0.55 ? pick(P.huts) : pick(P.homes);
    const sc = 0.9 + rnd() * 0.2, r = radius(id, sc);
    if (!ok(id) || nearRoad(x, y) < r * 0.7 + 7 || !free(x, y, r)) return false;
    add(id, x, y, sc, (rnd() - 0.5) * 0.06); reserve(x, y, r); shop ? shops++ : houses++; return true;
  };
  const pitch = 40 / Math.max(0.5, dense);
  for (const [a, b] of segs) {                                         // lined up along streets
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(len / pitch), dx = (b[0] - a[0]) / len, dy = (b[1] - a[1]) / len;
    for (let i = 0; i <= n; i++) for (const side of [-1, 1]) { const off = 24 + rnd() * 8, x = a[0] + dx * i * pitch - dy * off * side + (rnd() - 0.5) * 8, y = a[1] + dy * i * pitch + dx * off * side + (rnd() - 0.5) * 8; spawn(x, y); }
  }
  for (let gy = Math.floor(bb.y0 / pitch); gy <= Math.floor(bb.y1 / pitch); gy++) for (let gx = Math.floor(bb.x0 / pitch); gx <= Math.floor(bb.x1 / pitch); gx++)
    spawn((gx + 0.5 + (rnd() - 0.5) * 0.7) * pitch, (gy + 0.5 + (rnd() - 0.5) * 0.7) * pitch);

  // ----- outskirts: fields, farms, trees, a park
  if (kind === 'dorf' || R > 200) for (let i = 0; i < (kind === 'dorf' ? 4 : 2); i++) {
    const a = rnd() * Math.PI * 2, d = rayLen(a) * 0.82, fx = c0[0] + Math.cos(a) * d, fy = c0[1] + Math.sin(a) * d, w = 50 + rnd() * 40, h = 36 + rnd() * 30;
    const f: Pt[] = [[fx - w, fy - h], [fx + w, fy - h * 0.8], [fx + w * 0.9, fy + h], [fx - w * 0.8, fy + h * 0.9]];
    if (f.every(p => inPoly(poly, p[0], p[1])) && free(fx, fy, w * 0.6)) { line('field', f, true); reserve(fx, fy, w * 0.9); }
  }
  if (kind !== 'dorf' && R > 220) for (let i = 0; i < 8; i++) {
    const a = rnd() * Math.PI * 2, d = R * (0.2 + rnd() * 0.45), px = c0[0] + Math.cos(a) * d, py = c0[1] + Math.sin(a) * d, pr = 28 + rnd() * 22;
    if (inPoly(poly, px, py) && free(px, py, pr * 1.3) && nearRoad(px, py) > pr + 8) { line('park', Array.from({ length: 7 }, (_, k): Pt => [px + Math.cos(k * Math.PI * 2 / 7) * pr * (0.8 + rnd() * 0.4), py + Math.sin(k * Math.PI * 2 / 7) * pr * (0.8 + rnd() * 0.4)]), true); reserve(px, py, pr * 1.1); break; }
  }
  const treeN = Math.round(A / 5200 * dense);
  for (let i = 0; i < treeN; i++) { const x = bb.x0 + rnd() * (bb.x1 - bb.x0), y = bb.y0 + rnd() * (bb.y1 - bb.y0), id = pick(P.trees); if (inPoly(poly, x, y) && edgeDist(x, y) > 10 && nearRoad(x, y) > 14 && free(x, y, 12)) { add(id, x, y, 0.8 + rnd() * 0.4); reserve(x, y, 10); } }

  // ----- wall with gate houses
  if (o.wall && kind !== 'dorf') {
    const wk = 0.97, pts: Pt[] = []; for (let i = 0; i < poly.length; i += 4) pts.push([c0[0] + (poly[i][0] - c0[0]) * wk, c0[1] + (poly[i][1] - c0[1]) * wk]);
    line(P.wall, [...pts, pts[0]]);
    for (const g of gatePts) add(o.culture === 'wueste' || o.culture === 'mittel' || o.culture === 'zwerge' ? 'torhaus' : 'wachturm', g.p[0], g.p[1] + 4, 0.7, 0);
  }
  // ----- town symbol for far-out views, name label
  add('town', c0[0], c0[1], Math.max(0.8, Math.min(2.4, R / 120)));
  return finish();

  function finish(note?: string): CityResult {
    const name = o.name.trim() || cityName(o.culture, o.seed), size = Math.max(22, Math.min(64, R * 0.16));
    doc.labels.push({ id: doc.id(), text: name, x: c0[0], y: bb.y0 - size * 0.9, size, rot: 0, minZoom: 0.25, maxZoom: 99 });
    return { houses, shops, streets, name, note };
  }
}
