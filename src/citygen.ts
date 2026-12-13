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
  wueste: { homes: range('wohn_w', 10), huts: ['wohn_w1', 'wohn_w9', 'tent', 'wohn_w5'], trees: ['palm', 'cactus', 'bush', 'rock'], keep: ['wuestenpalast'], wall: 'wall',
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
  const free = (x: number, y: number, r: number, k = 0.92) => {
    for (let gx = Math.floor((x - r - 60) / cell); gx <= Math.floor((x + r + 60) / cell); gx++) for (let gy = Math.floor((y - r - 60) / cell); gy <= Math.floor((y + r + 60) / cell); gy++)
      for (const i of grid.get(gx + ',' + gy) ?? []) { const q = placed[i]; if (Math.hypot(q.x - x, q.y - y) < (q.r + r) * k) return false; }
    return true;
  };
  const reserve = (x: number, y: number, r: number) => { placed.push({ x, y, r }); const k = gk(x, y); (grid.get(k) ?? grid.set(k, []).get(k)!).push(placed.length - 1); };
  const edgeDist = (x: number, y: number) => { let m = Infinity; for (let i = 0; i < poly.length; i++) m = Math.min(m, distToSeg(x, y, poly[i], poly[(i + 1) % poly.length])); return m; };
  const add = (kind: string, x: number, y: number, scale = 1, rot = 0) => { if (!ok(kind)) return null; const s = { id: doc.id(), kind, x, y, rot, scale }; doc.sprites.push(s); return s; };
  const line = (type: string, pts: Pt[], closed = false) => { doc.lines.push({ id: doc.id(), type, pts, ...(closed ? { closed: true } : {}) }); };
  const radius = (kind: string, sc = 1) => { const { w, h } = worldSize(spriteById(kind), sc); return Math.max(w * 0.34, h * 0.2); };
  const rayLen = (a: number) => { const dx = Math.cos(a), dy = Math.sin(a); let t = 0; while (t < R * 3 && inPoly(poly, c0[0] + dx * t, c0[1] + dy * t)) t += 6; return t; };
  let houses = 0, shops = 0, streets = 0, hafenNote: string | undefined;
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
  const plazaR = Math.max(kind === 'dorf' ? 16 : 0, Math.min(kind === 'handel' ? R * 0.2 : R * 0.13, 90));
  {
    line(kind === 'dorf' ? 'park' : 'plaza', Array.from({ length: 9 }, (_, i): Pt => [pc[0] + Math.cos(i * Math.PI * 2 / 9) * plazaR * (0.9 + rnd() * 0.2), pc[1] + Math.sin(i * Math.PI * 2 / 9) * plazaR * (0.9 + rnd() * 0.2)]), true);
  }

  // ----- street network. Towns: avenues to the gates, 1-2 ring roads that cross every avenue, alleys that join avenue and ring
  // (so blocks form between them). Villages: one winding dirt road through the green, a few lanes ending at farmsteads.
  const TAU = Math.PI * 2, village = kind === 'dorf';
  const roadHalf: Record<string, number> = { dirt: 2.3, road: 2.3, cobble: 3, avenue: 5, alley: 1.4 };
  const segs: { a: Pt; b: Pt; hw: number }[] = [], streetList: { type: string; pts: Pt[] }[] = [];
  const addStreet = (type: string, pts: Pt[], houses = true) => {
    if (pts.length < 2) return; line(type, pts); streets++;
    for (let i = 0; i + 1 < pts.length; i++) segs.push({ a: pts[i], b: pts[i + 1], hw: roadHalf[type] ?? 3 });
    if (houses) streetList.push({ type, pts });
  };
  const wobble = (a: Pt, b: Pt, n: number, amp: number): Pt[] => { const out: Pt[] = [a]; const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1; for (let i = 1; i < n; i++) { const t = i / n, off = (rnd() - 0.5) * amp + Math.sin(t * Math.PI * 2 + a[0]) * amp * 0.4; out.push([a[0] + dx * t - dy / m * off, a[1] + dy * t + dx / m * off]); } out.push(b); return out; };
  const PT = (a: number, f: number): Pt => { const t = rayLen(a) * f; return [c0[0] + Math.cos(a) * t, c0[1] + Math.sin(a) * t]; };
  const inHill = (p: Pt) => !!hillC && Math.hypot(p[0] - hillC[0], p[1] - hillC[1]) < hillR * 0.95;
  const norm = (a: number) => ((a % TAU) + TAU) % TAU;
  const gatePts: { p: Pt; a: number }[] = [];
  const mainType = kind === 'monarchie' ? 'avenue' : 'cobble';
  const clear = (x: number, y: number) => { let m = Infinity; for (const s of segs) m = Math.min(m, distToSeg(x, y, s.a, s.b) - s.hw); return m; };
  const gateExit = (a: number, gp: Pt) => addStreet(village ? 'dirt' : 'road', wobble(gp, [gp[0] + Math.cos(a) * R * 0.55, gp[1] + Math.sin(a) * R * 0.55], 3, R * 0.12), false);
  const pr = plazaR / Math.max(R, 1);
  let gateAngles: number[] = [];
  if (!village) {
    const n = R > 320 ? 5 : R > 180 ? 4 : 3, a0 = rnd() * TAU;
    let cand = Array.from({ length: n }, (_, i) => norm(a0 + i * TAU / n + (rnd() - 0.5) * 0.25));
    if (hillC) {   // keep the avenues out of the castle hill; a dedicated castle road leads up to it instead
      const ha = Math.atan2(hillC[1] - c0[1], hillC[0] - c0[0]), hd = Math.hypot(hillC[0] - c0[0], hillC[1] - c0[1]), hw = Math.asin(Math.min(1, hillR / Math.max(hd, 1))) + 0.1;
      const f = cand.filter(a => Math.abs(Math.atan2(Math.sin(a - ha), Math.cos(a - ha))) > hw); if (f.length >= 2) cand = f;
    }
    gateAngles = cand.sort((x, y) => x - y);
    const rf = R > 260 ? [0.5, 0.76] : R > 120 ? [0.58] : [];
    const B = [pr + 0.05, ...rf, 0.92].sort((x, y) => x - y);
    const tang = B.slice(0, -1).map((b0, i) => (B[i + 1] - b0) * R > 110 ? (b0 + B[i + 1]) / 2 : 0);   // bands wide enough for a cross street
    const fr = [...new Set([...rf, ...tang.filter(Boolean), 0.92])].sort((x, y) => x - y).filter(f => f > pr + 0.04);
    const delta = (g: number, f: number) => 0.07 * Math.sin(f * 6.5 + g * 2.1);       // gentle sideways bend, shared with the rings
    const avPt = (g: number, f: number) => PT(gateAngles[g] + delta(g, f), f);
    gateAngles.forEach((a, g) => {
      const gp: Pt = [c0[0] + Math.cos(a) * (rayLen(a) - 4), c0[1] + Math.sin(a) * (rayLen(a) - 4)];
      gatePts.push({ p: gp, a });
      addStreet(mainType, [[pc[0] + Math.cos(a) * plazaR, pc[1] + Math.sin(a) * plazaR], ...fr.map(f => avPt(g, f)), gp]);
      gateExit(a, gp);
    });
    for (const f of rf) {                                  // ring roads: pass exactly through the avenue points
      const angs = [...gateAngles.map((a, g) => a + delta(g, f))]; for (let i = 0; i < 30; i++) angs.push(i * TAU / 30);
      angs.sort((x, y) => norm(x) - norm(y));
      const pts = angs.map(a => PT(a, f)), runs: Pt[][] = []; let run: Pt[] = [], hit = false;
      for (const p of pts) { if (inHill(p)) { hit = true; if (run.length) runs.push(run); run = []; } else run.push(p); }
      if (run.length) runs.push(run);
      if (!hit) { runs[0].push(runs[0][0]); } else if (runs.length > 1 && !inHill(pts[0]) && !inHill(pts[pts.length - 1])) runs[0] = [...runs.pop()!, ...runs[0]];
      for (const r of runs) addStreet(f === rf[0] && kind !== 'monarchie' ? 'dirt' : 'cobble', r);
    }
    gateAngles.forEach((a0g, g) => {                       // alleys inside every wedge between two avenues
      const a1 = gateAngles[(g + 1) % gateAngles.length], wedge = norm(a1 - a0g) || TAU;
      for (let bi = 0; bi < B.length - 1; bi++) {
        const b0 = B[bi], b1 = B[bi + 1], cnt = wedge > 1.5 ? 2 : 1;
        for (let k = 1; k <= cnt; k++) {
          const am = a0g + wedge * k / (cnt + 1), pa = PT(am, b0), pm = PT(am + (rnd() - 0.5) * 0.06, (b0 + b1) / 2), pb = PT(am, b1);
          if ((b1 - b0) * R > 30 && ![pa, pm, pb].some(inHill) && (bi > 0 || R > 150)) addStreet('alley', [pa, pm, pb]);
        }
        const fm = tang[bi];
        if (fm) { const arc: Pt[] = []; for (let s = 0; s <= 5; s++) { const g0 = g, a = a0g + delta(g0, fm) + (wedge - delta(g0, fm) + delta((g + 1) % gateAngles.length, fm)) * s / 5; arc.push(PT(a, fm)); } if (!arc.some(inHill)) addStreet('alley', arc); }
      }
    });
    if (hillC) {                                            // castle road from the plaza up the hill
      const ha = Math.atan2(hillC[1] - pc[1], hillC[0] - pc[0]), top: Pt = [hillC[0] - Math.cos(ha) * hillR * 0.3, hillC[1] - Math.sin(ha) * hillR * 0.3];
      addStreet(mainType, wobble([pc[0] + Math.cos(ha) * plazaR, pc[1] + Math.sin(ha) * plazaR], top, 4, R * 0.04), false);
    }
  } else {
    const aa = rnd() * TAU, ab = aa + Math.PI + (rnd() - 0.5) * 0.8;
    const ga: Pt = [c0[0] + Math.cos(aa) * (rayLen(aa) - 4), c0[1] + Math.sin(aa) * (rayLen(aa) - 4)], gb: Pt = [c0[0] + Math.cos(ab) * (rayLen(ab) - 4), c0[1] + Math.sin(ab) * (rayLen(ab) - 4)];
    gatePts.push({ p: ga, a: aa }, { p: gb, a: ab });
    const main = [...wobble(ga, pc, 4, R * 0.1), ...wobble(pc, gb, 4, R * 0.1).slice(1)];
    addStreet('dirt', main); gateExit(aa, ga); gateExit(ab, gb);
    const lanes = R > 130 ? 3 + (rnd() < 0.5 ? 1 : 0) : 2, along = (u: number): Pt => { const i = Math.min(main.length - 2, Math.floor(u * (main.length - 1))); const t = u * (main.length - 1) - i; return [main[i][0] + (main[i + 1][0] - main[i][0]) * t, main[i][1] + (main[i + 1][1] - main[i][1]) * t]; };
    for (let l = 0; l < lanes; l++) {                      // lanes branch off the main road and end at a farmstead
      for (let tryN = 0; tryN < 12; tryN++) {
        const u = 0.15 + rnd() * 0.7, q = along(u), u2 = along(Math.min(1, u + 0.05)), dir = Math.atan2(u2[1] - q[1], u2[0] - q[0]) + (rnd() < 0.5 ? 1 : -1) * (1.1 + rnd() * 0.5), len = R * (0.35 + rnd() * 0.25);
        const e: Pt = [q[0] + Math.cos(dir) * len, q[1] + Math.sin(dir) * len];
        if (inPoly(poly, e[0], e[1]) && edgeDist(e[0], e[1]) > 14 && !inHill(e) && Math.hypot(e[0] - pc[0], e[1] - pc[1]) > plazaR * 2) { addStreet('dirt', wobble(q, e, 3, R * 0.05)); break; }
      }
    }
    if (hillC) addStreet('dirt', wobble(pc, hillC, 3, R * 0.03), false);
  }
  const nearRoad = (x: number, y: number) => clear(x, y);

  // ----- landmarks
  const kind0 = (arr: string[]) => arr.find(ok) ?? arr[0];
  const place = (id: string, x: number, y: number, sc = 1, force = false) => {
    if (!ok(id)) return false; const r = radius(id, sc);
    if (!force && (!inPoly(poly, x, y) || !free(x, y, r) || clear(x, y) < r * 0.5)) return false;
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
  reserve(pc[0], pc[1], plazaR * 0.9);                      // from here on the plaza is off limits for houses (its furniture is placed above)
  if (kind !== 'dorf' && kind !== 'magier') near(o.culture === 'mittel' ? 'church' : kind0(P.shops.slice(0, 1)), sc0, pc[0], pc[1], plazaR * 1.2, R * 0.55);
  if (kind === 'festung') for (let i = 0; i < 4; i++) { near('laden_wachhaus', 1, c0[0], c0[1], R * 0.3, R * 0.85); near('laden_schmiede', 1, c0[0], c0[1], R * 0.3, R * 0.8); }
  if (kind === 'hafen') {   // docks: find the shore and put piers, boats, crane and a lighthouse there
    const water: number[] = []; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, d = rayLen(a) + 24; if (doc.terrain.get(Math.floor((c0[0] + Math.cos(a) * d) / 4), Math.floor((c0[1] + Math.sin(a) * d) / 4)) === 0) water.push(a); }
    if (!water.length) hafenNote = 'Keine Küste am Stadtgebiet gefunden: Die Stadt wurde ohne Stege und Schiffe gebaut. Lege das Gebiet an das Meer, damit sie entstehen.';
    else {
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
  }

  // ----- buildings. Towns: terraced rows hugging both sides of every street, then the block interiors filled shoulder to shoulder.
  // Villages: farmsteads with gaps, each with barn / garden plot behind, a few houses around the green.
  const wantShops = kind === 'handel' ? 0.34 : kind === 'dorf' ? 0.05 : kind === 'magier' ? 0.28 : 0.2;
  const foot = (id: string, sc: number) => { const { w, h } = worldSize(spriteById(id), sc); return Math.max(w * 0.4, h * 0.17); };
  const kk = village ? Math.max(1.12, 1.5 / Math.sqrt(dense)) : Math.max(0.82, Math.min(1.3, 1 / Math.sqrt(dense)));
  const tOf = (x: number, y: number) => Math.hypot(x - c0[0], y - c0[1]) / Math.max(R, 1);
  const pickBuilding = (t: number, type: string) => {
    const front = type === 'avenue' || type === 'cobble' ? 1.5 : type === 'alley' ? 0.3 : 0.8;
    const shop = P.shops.length > 0 && (village ? rnd() < wantShops : t < 0.8 && rnd() < wantShops * front * (1.3 - t));
    const id = shop ? pick(P.shops) : village ? (rnd() < 0.6 ? pick(P.huts) : pick(P.homes)) : t > 0.82 && rnd() < 0.5 ? pick(P.huts) : pick(P.homes);
    return { id, sc: 0.92 + rnd() * 0.16, shop };
  };
  const commit = (x: number, y: number, b: { id: string; sc: number; shop: boolean }, minClear = 0.55) => {
    if (!ok(b.id) || !inPoly(poly, x, y) || edgeDist(x, y) < (village ? 14 : 12) || inHill([x, y])) return false;
    const fr = foot(b.id, b.sc);
    if (clear(x, y) < fr * minClear || !free(x, y, fr, kk)) return false;
    add(b.id, x, y, b.sc, (rnd() - 0.5) * 0.04); reserve(x, y, fr); b.shop ? shops++ : houses++; return true;
  };
  for (const st of streetList) {                               // frontage: walk along each street, both sides
    const pts = st.pts, hw = roadHalf[st.type] ?? 3, cum = [0];
    for (let i = 0; i + 1 < pts.length; i++) cum.push(cum[i] + Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]));
    const L = cum[cum.length - 1];
    const at = (s: number) => { let i = 0; while (i < pts.length - 2 && cum[i + 1] < s) i++; const sl = Math.max(1e-6, cum[i + 1] - cum[i]), u = Math.min(1, Math.max(0, (s - cum[i]) / sl)), dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], m = Math.hypot(dx, dy) || 1; return { x: pts[i][0] + dx * u, y: pts[i][1] + dy * u, tx: dx / m, ty: dy / m }; };
    for (const side of [-1, 1]) {
      let s = 4 + rnd() * 10;
      while (s < L - 4) {
        const c0s = at(s), b = pickBuilding(tOf(c0s.x, c0s.y), st.type), w = worldSize(spriteById(b.id), b.sc).w, fr = foot(b.id, b.sc);
        const c = at(Math.min(L - 1, s + w * 0.5)), off = hw + fr * 0.6 + (village ? 4 + rnd() * 10 : 2.5), x = c.x - c.ty * off * side, y = c.y + c.tx * off * side;
        const done = commit(x, y, b);
        if (done && village) {                                   // farmstead: barn behind the house, sometimes a garden plot
          const bx = x - c.ty * side * fr * 2.3, by = y + c.tx * side * fr * 2.3;
          if (rnd() < 0.5 && commit(bx, by, { id: 'barn', sc: 0.8, shop: false }, 0.4)) houses--;
          else if (rnd() < 0.5) { const gx = x - c.ty * side * fr * 3.6, gy = y + c.tx * side * fr * 3.6, gw = 22 + rnd() * 14, gh = 16 + rnd() * 10;
            const f: Pt[] = [[gx - gw, gy - gh], [gx + gw, gy - gh * 0.9], [gx + gw * 0.9, gy + gh], [gx - gw * 0.9, gy + gh * 0.9]];
            if (f.every(p => inPoly(poly, p[0], p[1]) && edgeDist(p[0], p[1]) > 6 && clear(p[0], p[1]) > 2) && free(gx, gy, gw * 0.7, 1)) { line('field', f, true); reserve(gx, gy, gw * 0.8); } }
        }
        s += done ? w * (village ? 1.0 + rnd() * 1.1 : 0.88 + rnd() * 0.1) : 9;
      }
    }
  }
  if (village) for (let i = 0, n = 5 + Math.round(R / 40); i < n; i++) { const a = rnd() * TAU, d = plazaR * (1.5 + rnd() * 1.2); commit(pc[0] + Math.cos(a) * d, pc[1] + Math.sin(a) * d, pickBuilding(0.1, 'dirt')); }
  else {                                                        // block interiors
    const step = 27 / Math.sqrt(dense), jit = step * 0.35;
    for (let gy = Math.floor(bb.y0 / step); gy <= Math.floor(bb.y1 / step); gy++) for (let gx = Math.floor(bb.x0 / step); gx <= Math.floor(bb.x1 / step); gx++) {
      const x = (gx + 0.5) * step + (rnd() - 0.5) * jit, y = (gy + 0.5) * step + (rnd() - 0.5) * jit;
      commit(x, y, pickBuilding(tOf(x, y), 'alley'), 0.7);
    }
  }

  // ----- outskirts: fields, farms, trees, a park
  if (kind === 'dorf' || R > 200) for (let i = 0; i < (kind === 'dorf' ? 4 + Math.round(R / 50) : 2); i++) {
    const a = rnd() * Math.PI * 2, d = rayLen(a) * 0.82, fx = c0[0] + Math.cos(a) * d, fy = c0[1] + Math.sin(a) * d, w = 50 + rnd() * 40, h = 36 + rnd() * 30;
    const f: Pt[] = [[fx - w, fy - h], [fx + w, fy - h * 0.8], [fx + w * 0.9, fy + h], [fx - w * 0.8, fy + h * 0.9]];
    if (f.every(p => inPoly(poly, p[0], p[1]) && clear(p[0], p[1]) > 4) && free(fx, fy, w * 0.6)) { line('field', f, true); reserve(fx, fy, w * 0.9); }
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
  return finish(hafenNote);

  function finish(note?: string): CityResult {
    const name = o.name.trim() || cityName(o.culture, o.seed), size = Math.max(22, Math.min(64, R * 0.16));
    doc.labels.push({ id: doc.id(), text: name, x: c0[0], y: bb.y0 - size * 0.9, size, rot: 0, minZoom: 0.25, maxZoom: 99 });
    return { houses, shops, streets, name, note };
  }
}
