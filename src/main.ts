import { Doc, type Label, type Line, type ObjSnap } from './doc';
import { Terrain } from './terrain';
import { History, type Entry } from './history';
import { render, labelHalfSize, selBox, handlePositions, visible, spreadLabels, type Cam, type Sel, type SelObj } from './render';
import { saveAutosave, loadAutosave, putMap, listMaps, getMapMeta, getMapText, renameMap, deleteMap, type MapMeta } from './store';
import { fillFor } from './biomes';
import { generateCity, cityName, type CityOpts } from './citygen';
import { LINE_DEF, isArea, inPoly, distToSeg, thin, type Pt } from './lines';
import { TEMPLATES } from './templates';
import { SPRITES, spriteById, worldSize, hasSprite, onSpriteLoaded } from './sprites';
import { recBytes, SEA_RGB, type StrokeRec } from './terrain';
import { LABEL_LEVELS, type Tool, type UIState } from './types';
import { createUI, toast } from './ui';

type DragMode = 'pan' | 'paint' | 'scatter' | 'move' | 'vertex' | 'rotate' | 'scale' | 'erase' | 'marquee' | 'lasso';
interface Drag { mode: DragMode; lx: number; ly: number; rec?: StrokeRec; before?: ObjSnap; seen?: Set<string>; add?: boolean; vi?: number; moved?: boolean; startDist?: number; startVal?: number }

const canvas = document.getElementById('c') as HTMLCanvasElement;
const wrap = document.getElementById('canvaswrap')!;
const ctx = canvas.getContext('2d')!;

const doc = new Doc();
const history = new History();
const cam: Cam = { x: 8192, y: 8192, zoom: 0.06 };
const view = { w: 800, h: 600, left: 0, top: 0 };
const ZOOM_MIN = 0.03, ZOOM_MAX = 12;
const ui: UIState = {
  tool: 'select', terrain: 1, radiusPx: 40, kind: 'tanne', scatter: false, lineType: 'river', level: 'region',
  sel: null, hover: null, draft: null, cursor: null, multi: [], marquee: null, density: 1,
  layers: { terrain: true, decor: true, lines: true, sprites: true, labels: true }, lod: true,
  locks: { terrain: false, lines: false, sprites: false, labels: false }, autofill: false, forest: 'nadel', spriteQuery: '',
  city: { kind: 'monarchie', culture: 'mittel', density: 1, wall: true, seed: 1, name: '', replace: true },
};

// ---------- view helpers ----------
const dpr = () => window.devicePixelRatio || 1;
const toWorld = (cx: number, cy: number) => ({ x: cam.x + (cx - view.left - view.w / 2) / cam.zoom, y: cam.y + (cy - view.top - view.h / 2) / cam.zoom });
const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
function resize() {
  const r = wrap.getBoundingClientRect(); view.w = Math.max(1, r.width); view.h = Math.max(1, r.height); view.left = r.left; view.top = r.top;
  canvas.width = Math.round(view.w * dpr()); canvas.height = Math.round(view.h * dpr());
}
new ResizeObserver(resize).observe(wrap); addEventListener('resize', resize); resize();

let anim: { t0: number; dur: number; from: Cam; to: Cam } | null = null;
function animateTo(to: Cam, dur = 260) { wheelT = null; anim = { t0: performance.now(), dur, from: { ...cam }, to }; }
const zoomBy = (f: number) => animateTo({ x: cam.x, y: cam.y, zoom: clampZoom(cam.zoom * f) });
const zoomTo = (z: number) => animateTo({ x: cam.x, y: cam.y, zoom: clampZoom(z) });
function fitCam(): Cam {
  const b = contentBounds(); if (!b) return { x: 8192, y: 8192, zoom: 0.06 };
  return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, zoom: clampZoom(0.88 * Math.min(view.w / Math.max(1, b.x1 - b.x0), view.h / Math.max(1, b.y1 - b.y0))) };
}
const fit = () => animateTo(fitCam(), 400);
let wheelT: { zoom: number; sx: number; sy: number; t: number } | null = null;     // smooth mouse-wheel zoom: target zoom + the screen point that stays fixed
function stepWheel() {
  if (!wheelT) return;
  const now = performance.now(), dt = Math.min(0.05, (now - wheelT.t) / 1000); wheelT.t = now;
  const lz = Math.log(cam.zoom), d = Math.log(wheelT.zoom) - lz, before = toWorld(wheelT.sx, wheelT.sy);
  cam.zoom = Math.abs(d) < 0.002 ? wheelT.zoom : Math.exp(lz + d * (1 - Math.exp(-dt * 14)));
  const after = toWorld(wheelT.sx, wheelT.sy); cam.x += before.x - after.x; cam.y += before.y - after.y;
  if (cam.zoom === wheelT.zoom) wheelT = null;
}
function stepAnim() {
  if (!anim) return;
  const t = Math.min(1, (performance.now() - anim.t0) / anim.dur), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  cam.x = anim.from.x + (anim.to.x - anim.from.x) * e; cam.y = anim.from.y + (anim.to.y - anim.from.y) * e;
  cam.zoom = Math.exp(Math.log(anim.from.zoom) + (Math.log(anim.to.zoom) - Math.log(anim.from.zoom)) * e);
  if (t >= 1) anim = null;
}

// ---------- history, autosave ----------
let saveTimer = 0, saveWarned = false, dirtySave = false, histSerial = 0;
async function autosaveNow() {
  clearTimeout(saveTimer); if (!dirtySave) return; dirtySave = false;
  try { await saveAutosave(doc.serialize()); } catch { if (!saveWarned) { saveWarned = true; toast('Automatisches Sichern nicht möglich. Bitte speichere die Karte als Datei.'); } }
}
let unsaved = false;   // changes since the last save into the library
function markDirty() { unsaved = true; dirtySave = true; clearTimeout(saveTimer); saveTimer = window.setTimeout(autosaveNow, 1200); }
function pushHistory(e: Entry) { history.push(e); histSerial++; markDirty(); }
function commit(before: ObjSnap) {
  const after = doc.snap();
  pushHistory({ undo: () => { doc.restore(before); clearSel(); ui.hover = null; }, redo: () => { doc.restore(after); clearSel(); ui.hover = null; } });
}
// keyboard/slider edits are merged into one undo step
let pending: { before: ObjSnap; timer: number } | null = null;
function flush() { if (pending) { clearTimeout(pending.timer); const b = pending.before; pending = null; commit(b); } }
function keyEdit(fn: () => void) {
  if (!pending) pending = { before: doc.snap(), timer: 0 };
  fn(); clearTimeout(pending.timer); pending.timer = window.setTimeout(flush, 600);
}
function undo() { flush(); ui.draft = null; genSerial = -1; if (history.undo()) markDirty(); }
function redo() { flush(); ui.draft = null; genSerial = -1; if (history.redo()) markDirty(); }

// ---------- files ----------
function download(blob: Blob, name: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function contentBounds() {
  const b = doc.terrain.bounds();
  let x0 = b?.x0 ?? Infinity, y0 = b?.y0 ?? Infinity, x1 = b?.x1 ?? -Infinity, y1 = b?.y1 ?? -Infinity;
  const add = (x: number, y: number, m = 0) => { x0 = Math.min(x0, x - m); y0 = Math.min(y0, y - m); x1 = Math.max(x1, x + m); y1 = Math.max(y1, y + m); };
  for (const s of doc.sprites) { const { w, h } = worldSize(spriteById(s.kind), s.scale); add(s.x, s.y, Math.max(w, h) / 2); }
  for (const l of doc.lines) for (const p of l.pts) add(p[0], p[1]);
  for (const l of doc.labels) { const { hw, hh } = labelHalfSize(ctx, l); add(l.x - hw, l.y - hh); add(l.x + hw, l.y + hh); }
  if (doc.frame) { const f = doc.frame, m = Math.max(34, 0.022 * Math.min(f.x1 - f.x0, f.y1 - f.y0)) * 4.2; add(f.x0 - m, f.y0 - m); add(f.x1 + m, f.y1 + m); }
  return x0 === Infinity ? null : { x0, y0, x1, y1 };
}
/** Whole-map export: every object is drawn (zoom ranges ignored) and the image is as large as is practical. */
const EXPORT_MAX_SIDE = 8192, EXPORT_MAX_PIXELS = 50e6;
function exportSize(bw: number, bh: number) {
  const z = Math.min(2, EXPORT_MAX_SIDE / bw, EXPORT_MAX_SIDE / bh, Math.sqrt(EXPORT_MAX_PIXELS / (bw * bh)));
  return { z, w: Math.ceil(bw * z), h: Math.ceil(bh * z) };
}
/** A canvas the browser really accepts: some (Safari, phones) silently give a blank canvas above their pixel limit. */
function makeCanvas(w: number, h: number): { c: HTMLCanvasElement; f: number } {
  for (let f = 1; ; f *= 0.75) {
    const W = Math.max(1, Math.floor(w * f)), H = Math.max(1, Math.floor(h * f)), c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    if (g) { g.fillStyle = '#fff'; g.fillRect(W - 1, H - 1, 1, 1); if (g.getImageData(W - 1, H - 1, 1, 1).data[3] === 255) { g.clearRect(0, 0, W, H); return { c, f }; } }
    if (W < 256) throw new Error('canvas');
  }
}
function renderWhole(shrink = 1) {
  const b = contentBounds(); if (!b) return null;
  const pad = Math.max(60, 0.03 * Math.max(b.x1 - b.x0, b.y1 - b.y0));
  const { z: z0, w: w0, h: h0 } = exportSize(b.x1 - b.x0 + 2 * pad, b.y1 - b.y0 + 2 * pad);
  const { c, f } = makeCanvas(w0 * shrink, h0 * shrink), z = z0 * shrink * f, w = c.width, h = c.height;
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const labelOffsets = spreadLabels(ctx, doc.labels, ui.layers.labels);
  render(c.getContext('2d')!, doc, { x: cx, y: cy, zoom: z }, w, h, 1, { showAll: true, layers: ui.layers, labelOffsets });
  return { c, z, cx, cy, moved: labelOffsets.size };
}
function exportPng(whole: boolean, shrinkTry = 0) {
  let c: HTMLCanvasElement, name: string;
  if (whole) {
    let r: ReturnType<typeof renderWhole>;
    try { r = renderWhole(Math.pow(0.7, shrinkTry)); } catch { toast('Export fehlgeschlagen: Der Browser kann kein so großes Bild erzeugen.'); return; }
    if (!r) { toast('Die Karte ist leer, es gibt nichts zu exportieren.'); return; }
    c = r.c; name = 'karte-gesamt.png';
    if (r.moved) setTimeout(() => toast(`${r.moved} Beschriftung${r.moved === 1 ? '' : 'en'} im Export verschoben, damit nichts überlappt`), 400);
  } else {
    c = document.createElement('canvas'); c.width = Math.round(view.w * 2); c.height = Math.round(view.h * 2); name = 'karte-ansicht.png';
    render(c.getContext('2d')!, doc, cam, view.w, view.h, 2, { showAll: !ui.lod, layers: ui.layers });
  }
  c.toBlob(bl => {
    if (bl) { download(bl, name); toast(`PNG exportiert (${c.width} × ${c.height} px)`); return; }
    if (whole && shrinkTry < 3) { shrinkTry++; exportPng(true, shrinkTry); return; }          // too big for this browser: retry smaller
    toast('Export fehlgeschlagen: Das Bild ist für den Browser zu groß.');
  }, 'image/png');
}
// ---------- library of saved maps (kept in this browser on this device) ----------
const CUR_KEY = 'dnd-map-creator:current';
let curId: string | null = null, curName = '', defName = '';
try { const c = JSON.parse(localStorage.getItem(CUR_KEY) || 'null'); if (c && typeof c.id === 'string') { curId = c.id; curName = String(c.name ?? ''); } } catch { /* ignore */ }
function setCurrent(id: string | null, name = '') { curId = id; curName = name; try { id ? localStorage.setItem(CUR_KEY, JSON.stringify({ id, name })) : localStorage.removeItem(CUR_KEY); } catch { /* ignore */ } }
/** Small preview image of the whole map for the gallery. */
function renderThumb(): string {
  const b = contentBounds(), W = 360, H = 240, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!; g.fillStyle = '#c9bd96'; g.fillRect(0, 0, W, H);
  if (b) {
    const bw = b.x1 - b.x0, bh = b.y1 - b.y0, pad = Math.max(30, 0.04 * Math.max(bw, bh)), z = Math.min(W / (bw + 2 * pad), H / (bh + 2 * pad));
    try { render(g, doc, { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, zoom: z }, W, H, 1, { showAll: true, layers: ui.layers }); } catch { /* blank preview is fine */ }
  }
  return c.toDataURL('image/jpeg', 0.8);
}
async function save(saveAs = false) {
  flush();
  let name = curName;
  if (saveAs || !curId || !name) {
    const def = name || doc.frame?.title || defName || 'Meine Karte', n = prompt('Name der Karte:', def);
    if (n === null) return;
    name = n.trim().slice(0, 80) || def;
  }
  const id = saveAs || !curId ? 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) : curId;
  const text = doc.serialize();
  try { await putMap({ id, name, updated: Date.now(), thumb: renderThumb(), bytes: text.length, sprites: doc.sprites.length, lines: doc.lines.length, labels: doc.labels.length }, text); }
  catch { toast('Speichern fehlgeschlagen: Der Browser-Speicher ist voll oder nicht verfügbar. Nutze "Exportieren" für eine Datei.', 6000); return; }
  setCurrent(id, name); unsaved = false; toast(`"${name}" auf diesem Gerät gespeichert`);
}
function emptyDoc() { return !(doc.sprites.length || doc.lines.length || doc.labels.length || doc.terrain.chunks.size); }
async function openSaved(id: string) {
  if (unsaved && !emptyDoc() && !confirm('Die aktuelle Karte hat ungespeicherte Änderungen. Trotzdem eine andere Karte öffnen?')) return false;
  const [meta, text] = await Promise.all([getMapMeta(id), getMapText(id)]);
  if (!meta || text === null) { toast('Diese Karte wurde nicht gefunden.'); return false; }
  flush();
  try { doc.load(text); } catch (e) { toast('Laden fehlgeschlagen: ' + (e as Error).message, 5000); return false; }
  history.clear(); clearSel(); ui.hover = null; ui.draft = null; setCurrent(id, meta.name); markDirty(); unsaved = false; animateTo(fitCam(), 300); toast(`"${meta.name}" geöffnet`);
  return true;
}
async function exportSaved(id: string | null) {
  let text: string, name: string;
  if (id) { const [m, t] = await Promise.all([getMapMeta(id), getMapText(id)]); if (!m || t === null) return; text = t; name = m.name; } else { flush(); text = doc.serialize(); name = curName || 'karte'; }
  download(new Blob([text], { type: 'application/json' }), name.replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-').toLowerCase() + '.json'); toast('Als Datei exportiert');
}
const fileIn = document.createElement('input'); fileIn.type = 'file'; fileIn.accept = '.json,application/json'; fileIn.hidden = true; document.body.appendChild(fileIn);
fileIn.onchange = () => { const f = fileIn.files?.[0]; if (f) loadFile(f); fileIn.value = ''; };
async function loadFile(f: File) {
  try { doc.load(await f.text()); } catch (e) { toast('Laden fehlgeschlagen: ' + (e as Error).message, 5000); return; }
  history.clear(); clearSel(); ui.hover = null; ui.draft = null; setCurrent(null); markDirty(); animateTo(fitCam(), 300); toast('Datei importiert. Mit Strg+S legst du sie in deinen Karten ab.');
}
function loadTemplate(id: string) {
  const t = TEMPLATES.find(x => x.id === id); if (!t) return;
  if ((doc.sprites.length || doc.lines.length || doc.labels.length || doc.terrain.chunks.size) && !confirm(`Die Vorlage "${t.name}" ersetzt die aktuelle Karte. Nicht gespeicherte Änderungen gehen verloren. Fortfahren?`)) return;
  flush(); doc.clear(); t.build(doc); setCurrent(null); defName = t.name; history.clear(); clearSel(); ui.hover = null; ui.draft = null; markDirty();
  animateTo(fitCam(), 500); toast(`Vorlage "${t.name}" geladen`);
}
function newMap() {
  if (!confirm('Neue, leere Karte beginnen? Nicht gespeicherte Änderungen gehen verloren.')) return;
  flush(); doc.clear(); setCurrent(null); defName = ''; history.clear(); clearSel(); ui.hover = null; ui.draft = null; markDirty(); toast('Neue Karte');
}

// ---------- editing operations ----------
function setTool(t: Tool) {
  if (ui.tool === 'line' && t !== 'line') finishLine();
  ui.tool = t; ui.draft = ui.tool === 'line' ? ui.draft : null; if (t !== 'select') clearSel(); ui.hover = null;
}
const paintAt = (wx: number, wy: number, rec: StrokeRec) => doc.terrain.paint(wx, wy, ui.radiusPx / cam.zoom, ui.terrain, rec);
function scatter(wx: number, wy: number) {
  const r = ui.radiusPx / cam.zoom, n = Math.max(1, Math.round(ui.radiusPx / 14 * ui.density));
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r;
    doc.sprites.push({ id: doc.id(), kind: ui.kind, x: wx + Math.cos(a) * d, y: wy + Math.sin(a) * d, rot: (Math.random() - 0.5) * 0.4, scale: 0.7 + Math.random() * 0.6 });
  }
}
function finishLine() {
  const d = ui.draft; ui.draft = null;
  if (!d || d.pts.length < 2) return;
  const area = isArea(d.type); if (area && d.pts.length < 3) { toast('Eine Fläche braucht mindestens drei Punkte. Ziehe mit gedrückter Maustaste, um sie frei zu zeichnen.'); return; }
  const before = doc.snap(); const l: Line = { id: doc.id(), type: d.type, pts: d.pts, ...(area ? { closed: true } : {}) }; doc.lines.push(l); commit(before);
  if (area) { setTool('select'); ui.sel = { type: 'line', obj: l }; }
}
function addLabel(wx: number, wy: number) {
  const lv = LABEL_LEVELS[ui.level], before = doc.snap();
  const l: Label = { id: doc.id(), text: 'Neuer Text', x: wx, y: wy, size: lv.size, rot: 0, minZoom: lv.minZoom, maxZoom: lv.maxZoom };
  doc.labels.push(l); commit(before); setTool('select'); ui.sel = { type: 'label', obj: l }; uiApi.requestTextFocus();
}
// ---------- selection, groups, locks ----------
const layerOf = (o: SelObj): 'sprites' | 'lines' | 'labels' => o.type === 'sprite' ? 'sprites' : o.type === 'line' ? 'lines' : 'labels';
const selected = (): SelObj[] => ui.multi.length ? ui.multi : ui.sel ? [ui.sel] : [];
const allObjects = (): SelObj[] => [
  ...doc.sprites.map(obj => ({ type: 'sprite' as const, obj })), ...doc.lines.map(obj => ({ type: 'line' as const, obj })), ...doc.labels.map(obj => ({ type: 'label' as const, obj }))];
function clearSel() { ui.sel = null; ui.multi = []; }
/** Selects the given objects plus every member of their groups. */
function setSelection(list: SelObj[]) {
  const groups = new Set(list.map(o => o.obj.group).filter((g): g is number => g !== undefined));
  const out = new Map<object, SelObj>(); for (const o of list) out.set(o.obj, o);
  if (groups.size) for (const o of allObjects()) if (o.obj.group !== undefined && groups.has(o.obj.group) && !o.obj.locked) out.set(o.obj, o);
  const arr = [...out.values()]; ui.sel = arr.length === 1 ? arr[0] : null; ui.multi = arr.length > 1 ? arr : [];
}
let lockToast = 0;
function layerLocked(layer: 'terrain' | 'lines' | 'sprites' | 'labels') {
  if (!ui.locks[layer]) return false;
  if (performance.now() - lockToast > 1500) { lockToast = performance.now(); toast(`Die Ebene "${{ terrain: 'Terrain', lines: 'Linien', sprites: 'Sprites', labels: 'Texte' }[layer]}" ist gesperrt. Entsperre sie rechts unter "Ebenen".`); }
  return true;
}
function moveObjs(list: SelObj[], dx: number, dy: number) {
  for (const o of list) { if (o.type === 'line') for (const p of o.obj.pts) { p[0] += dx; p[1] += dy; } else { o.obj.x += dx; o.obj.y += dy; } }
}
function mutate(fn: () => void) { flush(); const b = doc.snap(); fn(); commit(b); }
function deleteSel() {
  const list = selected(); if (!list.length) return;
  mutate(() => { const gone = new Set(list.map(o => o.obj)); doc.sprites = doc.sprites.filter(o => !gone.has(o)); doc.lines = doc.lines.filter(o => !gone.has(o)); doc.labels = doc.labels.filter(o => !gone.has(o)); clearSel(); ui.hover = null; });
}
function duplicateSel() {
  const list = selected(); if (!list.length) return;
  const off = 24 / cam.zoom, gmap = new Map<number, number>(), copies: SelObj[] = [];
  mutate(() => {
    const regroup = <T extends { group?: number }>(o: T) => { if (o.group !== undefined) { if (!gmap.has(o.group)) gmap.set(o.group, doc.id()); o.group = gmap.get(o.group); } return o; };
    for (const s of list) {
      if (s.type === 'sprite') { const o = regroup({ ...s.obj, id: doc.id(), x: s.obj.x + off, y: s.obj.y + off }); doc.sprites.push(o); copies.push({ type: 'sprite', obj: o }); }
      else if (s.type === 'label') { const o = regroup({ ...s.obj, id: doc.id(), x: s.obj.x + off, y: s.obj.y + off }); doc.labels.push(o); copies.push({ type: 'label', obj: o }); }
      else { const o = regroup<Line>({ ...s.obj, id: doc.id(), pts: s.obj.pts.map(p => [p[0] + off, p[1] + off] as [number, number]) }); doc.lines.push(o); copies.push({ type: 'line', obj: o }); }
    }
    ui.sel = copies.length === 1 ? copies[0] : null; ui.multi = copies.length > 1 ? copies : [];
  });
}
function groupSel() {
  const list = selected(); if (list.length < 2) { toast('Wähle zuerst mindestens zwei Objekte (Auswahlrahmen aufziehen oder Umschalt+Klick).'); return; }
  mutate(() => { const g = doc.id(); for (const o of list) o.obj.group = g; });
  toast(`${list.length} Objekte gruppiert`);
}
function ungroupSel() {
  const list = selected().filter(o => o.obj.group !== undefined); if (!list.length) { toast('Die Auswahl enthält keine Gruppe.'); return; }
  mutate(() => { for (const o of list) delete o.obj.group; }); toast('Gruppe aufgelöst');
}
function lockSel() {
  const list = selected(); if (!list.length) return;
  mutate(() => { for (const o of list) o.obj.locked = true; clearSel(); ui.hover = null; });
  toast(`${list.length} Objekt${list.length === 1 ? '' : 'e'} gesperrt. Mit "Alle entsperren" rechts unter "Ebenen" wieder freigeben.`, 4000);
}
const lockedCount = () => allObjects().filter(o => o.obj.locked).length;
function unlockAll() { if (!lockedCount()) return; mutate(() => { for (const o of allObjects()) delete o.obj.locked; }); toast('Alle Objekte entsperrt'); }
function selectAll() { setSelection(allObjects().filter(selectable)); }
/** Objects that clicks, the selection frame and Select-all may pick: visible layer, not locked, shown at this zoom. */
function selectable(o: SelObj): boolean {
  const L = layerOf(o); if (!ui.layers[L] || ui.locks[L] || o.obj.locked) return false;
  if (o.type === 'sprite') { const k = spriteById(o.obj.kind); return shown(k.minZoom, k.maxZoom); }
  if (o.type === 'label') return shown(o.obj.minZoom, o.obj.maxZoom);
  return lineShown(o.obj);
}

// ---------- hit testing (respects layers, locks and zoom visibility) ----------
const shown = (min: number, max: number) => !ui.lod || visible(min, max, cam.zoom);
let touchScale = 1;                       // fingers are less precise than a mouse
function segDist(px: number, py: number, a: [number, number], b: [number, number]) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2)) : 0;
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}
function lineDist(l: Line, px: number, py: number) {
  let m = Infinity; for (let i = 0; i + 1 < l.pts.length; i++) m = Math.min(m, segDist(px, py, l.pts[i], l.pts[i + 1]));
  if (l.closed && l.pts.length > 2) m = Math.min(m, segDist(px, py, l.pts[l.pts.length - 1], l.pts[0]));
  return m;
}
const lineShown = (l: Line) => ui.layers.lines && (!ui.lod || cam.zoom >= LINE_DEF[l.type].minZoom);
function hitSprite(wx: number, wy: number) {
  if (!ui.layers.sprites || ui.locks.sprites) return null;
  for (let i = doc.sprites.length - 1; i >= 0; i--) {
    const s = doc.sprites[i], k = spriteById(s.kind); if (s.locked || !k || !shown(k.minZoom, k.maxZoom)) continue;
    const { w, h } = worldSize(k, s.scale), c = Math.cos(-s.rot), sn = Math.sin(-s.rot), dx = wx - s.x, dy = wy - s.y;
    if (Math.abs(dx * c - dy * sn) <= w / 2 && Math.abs(dx * sn + dy * c) <= h / 2) return s;
  }
  return null;
}
function hitLabel(wx: number, wy: number) {
  if (!ui.layers.labels || ui.locks.labels) return null;
  for (let i = doc.labels.length - 1; i >= 0; i--) {
    const l = doc.labels[i]; if (l.locked || !shown(l.minZoom, l.maxZoom)) continue;
    const { hw, hh } = labelHalfSize(ctx, l), c = Math.cos(-l.rot), sn = Math.sin(-l.rot), dx = wx - l.x, dy = wy - l.y;
    if (Math.abs(dx * c - dy * sn) <= hw && Math.abs(dx * sn + dy * c) <= hh) return l;
  }
  return null;
}
function hitLine(wx: number, wy: number) {
  if (ui.locks.lines) return null;
  let best: Line | null = null, bd = Infinity;
  for (const l of doc.lines) {
    if (l.locked || !lineShown(l)) continue;
    const d = lineDist(l, wx, wy);
    if (d <= Math.max(LINE_DEF[l.type].w / 2, 8 * touchScale / cam.zoom) && d < bd) { best = l; bd = d; }
  }
  return best;
}
function hitAny(wx: number, wy: number): Sel {
  const s = hitSprite(wx, wy); if (s) return { type: 'sprite', obj: s };
  const l = hitLabel(wx, wy); if (l) return { type: 'label', obj: l };
  const ln = hitLine(wx, wy); return ln ? { type: 'line', obj: ln } : null;
}
function handleAt(wx: number, wy: number): 'rotate' | 'scale' | null {
  const b = selBox(ctx, ui.sel); if (!b) return null;
  const hp = handlePositions(b, cam.zoom), near = (p: number[], r: number) => Math.hypot(p[0] - wx, p[1] - wy) <= r * touchScale / cam.zoom;
  return near(hp.rotate, 11) ? 'rotate' : near(hp.scale, 10) ? 'scale' : null;
}
function eraseAt(wx: number, wy: number) {
  const r = ui.radiusPx / cam.zoom, n0 = doc.sprites.length + doc.labels.length + doc.lines.length;
  if (ui.layers.sprites && !ui.locks.sprites) doc.sprites = doc.sprites.filter(s => { const k = spriteById(s.kind); return s.locked || !(shown(k.minZoom, k.maxZoom) && Math.hypot(s.x - wx, s.y - wy) <= r); });
  if (ui.layers.labels && !ui.locks.labels) doc.labels = doc.labels.filter(l => l.locked || !(shown(l.minZoom, l.maxZoom) && Math.hypot(l.x - wx, l.y - wy) <= r));
  if (!ui.locks.lines) doc.lines = doc.lines.filter(l => l.locked || !(lineShown(l) && lineDist(l, wx, wy) <= r));
  const removed = n0 - (doc.sprites.length + doc.labels.length + doc.lines.length);
  if (removed) { clearSel(); ui.hover = null; }
  return removed > 0;
}

/** "Sprites mitmalen": places the terrain's sprites on a jittered grid inside the brush circle, each grid cell at most once per stroke.
 *  Forests get dense, pointed firs by default plus a far-view cluster sprite, so the forest is also visible when zoomed far out. */
function autofillAt(wx: number, wy: number, seen: Set<string>) {
  const f = fillFor(ui.terrain, ui.forest); if (!f || ui.locks.sprites) return;
  const r = ui.radiusPx / cam.zoom;
  const lay = (kinds: string[], spacing: number, tag: string, jitter: number, s0: number, s1: number) => {
    const list = kinds.filter(hasSprite); if (!list.length) return;
    const sp = Math.max(spacing, r / 26);
    for (let gy = Math.floor((wy - r) / sp); gy <= Math.floor((wy + r) / sp); gy++) for (let gx = Math.floor((wx - r) / sp); gx <= Math.floor((wx + r) / sp); gx++) {
      const key = `${tag}${sp}:${gx},${gy}`, px = (gx + 0.5 + (Math.random() - 0.5) * jitter) * sp, py = (gy + 0.5 + (Math.random() - 0.5) * jitter) * sp;
      if (seen.has(key) || Math.hypot(px - wx, py - wy) > r * 0.9) continue;
      seen.add(key);
      if (doc.terrain.get(Math.floor(px / 4), Math.floor(py / 4)) !== ui.terrain) continue;       // only on cells of the painted terrain
      doc.sprites.push({ id: doc.id(), kind: list[Math.floor(Math.random() * list.length)], x: px, y: py, rot: (Math.random() - 0.5) * 0.14, scale: s0 + Math.random() * (s1 - s0) });
    }
  };
  lay(f.kinds, f.spacing, 'n', 0.85, 0.85, 1.2);
  if (f.far) lay(f.far.kinds, f.far.spacing, 'f', 0.7, 0.85, 1.15);
}

// ---------- pointer input ----------
let drag: Drag | null = null, spaceDown = false, ready = false;
const effectiveTool = (): Tool => spaceDown ? 'pan' : ui.tool;
const pointers = new Map<number, { x: number; y: number }>();
let pinch: { d: number; mx: number; my: number } | null = null;
const pinchState = () => { const [a, b] = [...pointers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => {
  e.preventDefault(); anim = null;
  const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
  wheelT = { zoom: clampZoom((wheelT?.zoom ?? cam.zoom) * Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015))), sx: e.clientX, sy: e.clientY, t: wheelT?.t ?? performance.now() };
}, { passive: false });

function startPaint(w: { x: number; y: number }, base: { lx: number; ly: number }) {
  if (layerLocked('terrain')) return;
  const rec: StrokeRec = new Map(), fill = ui.autofill && ui.terrain !== 0 && !ui.locks.sprites;
  drag = { mode: 'paint', rec, ...(fill ? { before: doc.snap(), seen: new Set<string>() } : {}), ...base };
  paintAt(w.x, w.y, rec); if (fill) autofillAt(w.x, w.y, drag.seen!);
}

canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); anim = null; flush();
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); touchScale = e.pointerType === 'touch' ? 1.8 : 1;
  if (pointers.size >= 2) { endDrag(); pinch = pinchState(); ui.cursor = null; return; }         // second finger: pinch zoom and two-finger pan
  const w = toWorld(e.clientX, e.clientY), base = { lx: e.clientX, ly: e.clientY };
  if (e.button === 1 || e.button === 2 || effectiveTool() === 'pan') { drag = { mode: 'pan', ...base }; return; }
  if (e.button !== 0) return;
  switch (ui.tool) {
    case 'brush': startPaint(w, base); break;
    case 'sprite':
      if (layerLocked('sprites')) break;
      if (ui.scatter) { drag = { mode: 'scatter', before: doc.snap(), ...base }; scatter(w.x, w.y); }
      else { const before = doc.snap(); doc.sprites.push({ id: doc.id(), kind: ui.kind, x: w.x, y: w.y, rot: 0, scale: 1 }); commit(before); }
      break;
    case 'erase': { const before = doc.snap(); drag = { mode: 'erase', before, moved: eraseAt(w.x, w.y), ...base }; break; }
    case 'line': {
      if (layerLocked('lines')) break;
      if (!ui.draft) ui.draft = { type: ui.lineType, pts: [] };
      const last = ui.draft.pts[ui.draft.pts.length - 1];
      if (!last || Math.hypot(last[0] - w.x, last[1] - w.y) * cam.zoom >= 4) ui.draft.pts.push([w.x, w.y]);
      if (isArea(ui.draft.type) && ui.draft.pts.length <= 1) drag = { mode: 'lasso', moved: false, ...base };     // dragging draws a freehand outline
      break;
    }
    case 'label': if (!layerLocked('labels')) addLabel(w.x, w.y); break;
    case 'select': {
      const h = handleAt(w.x, w.y), s = ui.sel;
      if (h && s && s.type !== 'line') {
        const b = selBox(ctx, s)!, dist = Math.hypot(w.x - b.x, w.y - b.y);
        drag = { mode: h, before: doc.snap(), moved: false, startDist: dist, startVal: s.type === 'sprite' ? s.obj.scale : s.obj.size, ...base }; return;
      }
      if (s?.type === 'line') {
        const vi = s.obj.pts.findIndex(p => Math.hypot(p[0] - w.x, p[1] - w.y) <= 9 * touchScale / cam.zoom);
        if (vi >= 0) { drag = { mode: 'vertex', vi, before: doc.snap(), moved: false, ...base }; return; }
      }
      const hit = hitAny(w.x, w.y), cur = selected();
      if (e.shiftKey || e.ctrlKey || e.metaKey) {                       // add to / remove from the selection
        if (hit) { const has = cur.some(o => o.obj === hit.obj); setSelection(has ? cur.filter(o => o.obj !== hit.obj) : [...cur, hit]); }
        break;
      }
      if (hit) {
        if (!cur.some(o => o.obj === hit.obj)) { if (e.altKey) { ui.sel = hit; ui.multi = []; } else setSelection([hit]); }   // Alt: pick one member of a group
        drag = { mode: 'move', before: doc.snap(), moved: false, ...base };
      } else { clearSel(); ui.marquee = { x0: w.x, y0: w.y, x1: w.x, y1: w.y }; drag = { mode: 'marquee', add: false, ...base }; }
      break;
    }
  }
});

canvas.addEventListener('pointermove', e => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size >= 2) {
    const n = pinchState(), before = toWorld(pinch.mx, pinch.my);
    cam.zoom = clampZoom(cam.zoom * n.d / pinch.d);
    const mid = toWorld(n.mx, n.my); cam.x += before.x - mid.x; cam.y += before.y - mid.y; pinch = n; return;
  }
  const w = toWorld(e.clientX, e.clientY); ui.cursor = [w.x, w.y];
  if (!drag) { if (e.pointerType !== 'touch') updateHover(w.x, w.y); return; }
  const dx = (e.clientX - drag.lx) / cam.zoom, dy = (e.clientY - drag.ly) / cam.zoom;
  if (drag.mode === 'pan') { cam.x -= dx; cam.y -= dy; }
  else if (drag.mode === 'paint' && drag.rec) {
    const dist = Math.hypot(e.clientX - drag.lx, e.clientY - drag.ly), step = Math.max(2, ui.radiusPx / 3);
    for (let t = step; t < dist; t += step) { const p = toWorld(drag.lx + (e.clientX - drag.lx) * t / dist, drag.ly + (e.clientY - drag.ly) * t / dist); paintAt(p.x, p.y, drag.rec); if (drag.seen) autofillAt(p.x, p.y, drag.seen); }
    paintAt(w.x, w.y, drag.rec); if (drag.seen) autofillAt(w.x, w.y, drag.seen);
  } else if (drag.mode === 'scatter') {
    if (Math.hypot(e.clientX - drag.lx, e.clientY - drag.ly) < ui.radiusPx * 0.6) return;
    scatter(w.x, w.y);
  } else if (drag.mode === 'erase') { if (eraseAt(w.x, w.y)) drag.moved = true; }
  else if (drag.mode === 'lasso' && ui.draft) {
    const last = ui.draft.pts[ui.draft.pts.length - 1];
    if (!last || Math.hypot(last[0] - w.x, last[1] - w.y) * cam.zoom >= 12) { ui.draft.pts.push([w.x, w.y]); drag.moved = true; }
    drag.lx = e.clientX; drag.ly = e.clientY; return;
  }
  else if (drag.mode === 'marquee' && ui.marquee) { ui.marquee.x1 = w.x; ui.marquee.y1 = w.y; return; }
  else if (drag.mode === 'move') { moveObjs(selected(), dx, dy); drag.moved = true; }
  else if (drag.mode === 'vertex' && ui.sel?.type === 'line' && drag.vi !== undefined) { ui.sel.obj.pts[drag.vi] = [w.x, w.y]; drag.moved = true; }
  else if ((drag.mode === 'rotate' || drag.mode === 'scale') && ui.sel && ui.sel.type !== 'line') {
    const b = selBox(ctx, ui.sel)!, o = ui.sel.obj;
    if (drag.mode === 'rotate') { let a = Math.atan2(w.y - b.y, w.x - b.x) + Math.PI / 2; if (e.shiftKey) a = Math.round(a / (Math.PI / 12)) * (Math.PI / 12); o.rot = a; }
    else {
      const f = Math.hypot(w.x - b.x, w.y - b.y) / Math.max(1e-6, drag.startDist!), v = drag.startVal! * f;
      if (ui.sel.type === 'sprite') ui.sel.obj.scale = Math.min(20, Math.max(0.05, v)); else ui.sel.obj.size = Math.min(2000, Math.max(6, v));
    }
    drag.moved = true;
  }
  drag.lx = e.clientX; drag.ly = e.clientY;
});
canvas.addEventListener('pointerleave', () => { if (!drag) { ui.cursor = null; ui.hover = null; } });

function updateHover(wx: number, wy: number) {
  ui.hover = null; let cur = 'default';
  const t = effectiveTool();
  if (t === 'pan') cur = 'grab';
  else if (t === 'select') {
    const h = handleAt(wx, wy);
    if (h) cur = h === 'rotate' ? 'grab' : 'nwse-resize';
    else { ui.hover = hitAny(wx, wy); if (ui.hover) cur = 'move'; }
  } else cur = t === 'label' ? 'text' : 'crosshair';
  canvas.style.cursor = drag?.mode === 'pan' ? 'grabbing' : cur;
}

function endDrag() {
  const d = drag; drag = null; if (!d) return;
  if (d.mode === 'paint' && d.rec?.size) {
    const rec = d.rec; doc.terrain.finishRec(rec);
    if (d.before) {                                                     // terrain and the sprites placed with it are one undo step
      const before = d.before, after = doc.snap();
      pushHistory({ undo: () => { doc.terrain.applyRec(rec, false); doc.restore(before); clearSel(); ui.hover = null; }, redo: () => { doc.terrain.applyRec(rec, true); doc.restore(after); clearSel(); ui.hover = null; }, bytes: recBytes(rec) });
    } else pushHistory({ undo: () => doc.terrain.applyRec(rec, false), redo: () => doc.terrain.applyRec(rec, true), bytes: recBytes(rec) });
  }
  else if (d.mode === 'scatter' && d.before) commit(d.before);
  else if (d.mode === 'lasso') { if (d.moved && ui.draft && ui.draft.pts.length >= 4) finishLine(); }
  else if (d.mode === 'marquee' && ui.marquee) {
    const m = ui.marquee, x0 = Math.min(m.x0, m.x1), x1 = Math.max(m.x0, m.x1), y0 = Math.min(m.y0, m.y1), y1 = Math.max(m.y0, m.y1);
    ui.marquee = null;
    if ((x1 - x0) * cam.zoom > 4 || (y1 - y0) * cam.zoom > 4) {
      const inside = (x: number, y: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
      setSelection(allObjects().filter(o => selectable(o) && (o.type === 'line' ? o.obj.pts.some(p => inside(p[0], p[1])) : inside(o.obj.x, o.obj.y))));
      if (!selected().length) toast('Im Rahmen liegt nichts Auswählbares (gesperrte oder ausgeblendete Objekte zählen nicht).');
    }
  }
  else if (d.moved && d.before) commit(d.before);
}
function pointerEnd(e: PointerEvent) {
  pointers.delete(e.pointerId);
  if (pinch) { if (pointers.size < 2) pinch = null; return; }          // the finger left over must lift before it can draw again
  endDrag();
}
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', pointerEnd);

canvas.addEventListener('dblclick', e => {
  const w = toWorld(e.clientX, e.clientY);
  if (ui.tool === 'line') { finishLine(); return; }
  if (ui.tool !== 'select' || !ui.sel) return;
  if (ui.sel.type === 'label') uiApi.requestTextFocus();
  else if (ui.sel.type === 'line') {
    const pts = ui.sel.obj.pts, vi = pts.findIndex(p => Math.hypot(p[0] - w.x, p[1] - w.y) <= 9 / cam.zoom), b = doc.snap();
    if (vi >= 0) { if (pts.length > (ui.sel.obj.closed ? 3 : 2)) { pts.splice(vi, 1); commit(b); } return; }
    for (let i = 0; i + 1 < pts.length; i++) if (segDist(w.x, w.y, pts[i], pts[i + 1]) <= 8 / cam.zoom) { pts.splice(i + 1, 0, [w.x, w.y]); commit(b); return; }
    if (ui.sel.obj.closed && segDist(w.x, w.y, pts[pts.length - 1], pts[0]) <= 8 / cam.zoom) { pts.push([w.x, w.y]); commit(b); return; }
  }
});

// ---------- keyboard ----------
const TOOL_KEYS: Record<string, Tool> = { v: 'select', h: 'pan', b: 'brush', s: 'sprite', l: 'line', t: 'label', e: 'erase' };
addEventListener('keydown', e => {
  const tgt = e.target as HTMLElement;
  if (tgt.tagName === 'INPUT' && (tgt as HTMLInputElement).type === 'text') return;
  if (document.querySelector('dialog[open]')) return;
  if (e.code === 'Space') { spaceDown = true; e.preventDefault(); return; }
  const key = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (key === 'y') { e.preventDefault(); redo(); }
    else if (key === 'd') { e.preventDefault(); duplicateSel(); }
    else if (key === 'g') { e.preventDefault(); e.shiftKey ? ungroupSel() : groupSel(); }
    else if (key === 'a') { e.preventDefault(); setTool('select'); selectAll(); }
    else if (key === 's') { e.preventDefault(); void save(e.shiftKey); }
    else if (key === 'o') { e.preventDefault(); uiApi.openGallery(); }
    else if (key === '0') { e.preventDefault(); fit(); }
    return;
  }
  if (e.key === 'Enter') { finishLine(); return; }
  if (e.key === 'Escape') { if (ui.draft) ui.draft = null; else if (selected().length) clearSel(); else if (ui.tool !== 'select') setTool('select'); return; }
  if (e.key === '?') { uiApi.openHelp(); return; }
  if (ui.draft && e.key === 'Backspace') { ui.draft.pts.pop(); return; }
  if (TOOL_KEYS[key] && !e.altKey) { setTool(TOOL_KEYS[key]); return; }
  if (key === 'x') { setTool('sprite'); ui.scatter = !ui.scatter; return; }
  if (e.key === '[' || e.key === ']') { ui.radiusPx = Math.min(300, Math.max(4, ui.radiusPx * (e.key === ']' ? 1.15 : 1 / 1.15))); return; }
  if (e.key === '0') { fit(); return; }
  const list = selected(), s = ui.sel;
  if (e.key.startsWith('Arrow')) {
    e.preventDefault(); const st = (e.shiftKey ? 10 : 1) / cam.zoom, mx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, my = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!list.length) { cam.x += mx * 60 / cam.zoom; cam.y += my * 60 / cam.zoom; return; }
    keyEdit(() => moveObjs(list, mx * st, my * st));
    return;
  }
  const plus = e.key === '+' || e.key === '=', minus = e.key === '-';
  if (!s || s.type === 'line') { if (plus) zoomBy(1.5); else if (minus) zoomBy(1 / 1.5); }
  if (!list.length) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { deleteSel(); return; }
  if (!s || s.type === 'line') return;
  const rot = key === 'e' ? 0.15 : key === 'q' ? -0.15 : 0, f = plus ? 1.1 : minus ? 1 / 1.1 : 1;
  if (!rot && f === 1) return;
  keyEdit(() => { s.obj.rot += rot; if (s.type === 'sprite') s.obj.scale *= f; else s.obj.size *= f; });
});
addEventListener('keyup', e => { if (e.code === 'Space') spaceDown = false; });
addEventListener('blur', () => { spaceDown = false; });
addEventListener('pagehide', () => { flush(); void autosaveNow(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { flush(); void autosaveNow(); } });

// ---------- map frame ----------
let lastTitle = '';
function toggleFrame() {
  if (doc.frame) { mutate(() => { doc.frame = null; }); return; }
  const b = contentBounds(); if (!b) { toast('Male zuerst etwas auf die Karte, dann passt der Rahmen darum.'); return; }
  const pad = Math.max(120, 0.06 * Math.max(b.x1 - b.x0, b.y1 - b.y0));
  mutate(() => { doc.frame = { x0: b.x0 - pad, y0: b.y0 - pad, x1: b.x1 + pad, y1: b.y1 + pad, title: lastTitle }; });
  animateTo(fitCam(), 400);
}
function setFrameTitle(t: string) { lastTitle = t; if (doc.frame) keyEdit(() => { doc.frame!.title = t; }); }

// ---------- city generator ----------
let genSerial = -1, genBefore: ObjSnap | null = null;
const canReroll = () => genSerial === histSerial && !!genBefore;
function generateFor(l: Line, reroll = false) {
  if (l.type !== 'district') return;
  flush();
  if (reroll && canReroll()) { history.undo(); histSerial--; }
  if (layerLocked('sprites') || layerLocked('lines')) return;
  const district = doc.lines.find(x => x.id === l.id); if (!district) return;
  const before = doc.snap(); genBefore = before;
  const res = generateCity(doc, district, { ...ui.city });
  commit(before); genSerial = histSerial; clearSel(); ui.sel = { type: 'line', obj: district }; ui.hover = null;
  toast(res.note ? res.note : `${res.name}: ${res.houses} Häuser, ${res.shops} Läden, ${res.streets} Straßen erzeugt. "Neu würfeln" probiert eine andere Anordnung.`, 5000);
}
function rerollCity() { const l = ui.sel?.type === 'line' ? ui.sel.obj : null; if (!l) return; ui.city.seed = (ui.city.seed * 1103515245 + 12345) % 2147483647; ui.city.name = ''; generateFor(l, true); }
function newSeed() { ui.city.seed = 1 + Math.floor(Math.random() * 1e6); }

// ---------- UI + frame loop ----------
const uiApi = createUI({
  ui, doc, canUndo: () => history.canUndo, canRedo: () => history.canRedo, zoom: () => cam.zoom,
  setTool, undo, redo, save: () => save(), open: () => fileIn.click(),
  listMaps, openSaved, exportSaved, renameSaved: renameMap, deleteSaved: deleteMap, current: () => ({ id: curId, name: curName }), saveAs: () => save(true), forgetCurrent: (id: string) => { if (id === curId) setCurrent(null); }, newMap, exportPng, zoomBy, zoomTo, fit, keyEdit, deleteSel, duplicateSel,
  groupSel, ungroupSel, lockSel, unlockAll, lockedCount, selected, loadTemplate,
  toggleFrame, setFrameTitle, hasFrame: () => !!doc.frame, frameTitle: () => doc.frame?.title ?? lastTitle,
  generateCity: () => { const l = ui.sel?.type === 'line' ? ui.sel.obj : null; if (l) generateFor(l); }, rerollCity, canReroll, newSeed,
});

// Drawing is skipped while nothing changes (saves CPU and battery, e.g. on a Raspberry Pi): any input event, an animation, pending terrain
// chunks or a changed state signature trigger a redraw.
let needsRender = true, lastSig = '';
const invalidate = () => { needsRender = true; };
for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown', 'keyup', 'click', 'input', 'change', 'dblclick'] as const) addEventListener(ev, invalidate, { capture: true, passive: true });
addEventListener('resize', invalidate); onSpriteLoaded(invalidate);
function stateSig() {
  const sel = ui.sel ? ui.sel.type + ui.sel.obj.id : '';
  return [cam.x, cam.y, cam.zoom, doc.sprites.length, doc.lines.length, doc.labels.length, ui.tool, ui.kind, ui.terrain, ui.radiusPx, ui.scatter, ui.lod, Object.values(ui.layers).join(), sel, ui.multi.length, ui.draft?.pts.length ?? -1, doc.frame ? 1 : 0, view.w, view.h].join('|');
}

function frame() {
  stepWheel(); if (wheelT) needsRender = true;
  stepAnim(); if (anim) needsRender = true;
  const sig = stateSig(); if (sig !== lastSig) { lastSig = sig; needsRender = true; }
  if (needsRender) {
    needsRender = false;
    const t = effectiveTool();
    const pending = render(ctx, doc, cam, view.w, view.h, dpr(), {
      showAll: !ui.lod, layers: ui.layers,
      ov: {
        sel: ui.sel, multi: ui.multi, marquee: ui.marquee, hover: t === 'select' ? ui.hover : null, draft: ui.draft, cursor: ui.cursor,
        ghost: t === 'sprite' && !ui.scatter && ui.cursor ? { kind: ui.kind, x: ui.cursor[0], y: ui.cursor[1] } : null,
        ring: (t === 'brush' || t === 'erase' || (t === 'sprite' && ui.scatter)) && ui.cursor ? ui.radiusPx : null,
      },
    });
    if (pending) needsRender = true;
  }
  uiApi.sync();
  requestAnimationFrame(frame);
}

// restore the last session, if any
requestAnimationFrame(frame);
(async () => {
  let restored = false;
  try {
    const saved = await loadAutosave();
    if (saved && !history.canUndo) { doc.load(saved); if (doc.sprites.length || doc.lines.length || doc.labels.length || doc.terrain.chunks.size) { Object.assign(cam, fitCam()); toast('Letzte Sitzung wiederhergestellt'); restored = true; unsaved = false; } }
  } catch { /* ignore a broken autosave */ }
  ready = true;
  if (!restored) uiApi.showIntro(wrap);
})();

(window as any).__map = {
  invalidate, doc, cam, ui, generateFor, toggleFrame, setFrameTitle, rerollCity, histSerialOf: () => histSerial, history, view, setTool, undo, redo, flush, renderWhole, SPRITES, SEA: SEA_RGB, loadTemplate, save, openSaved, listMaps, selectAll, groupSel, lockSel, unlockAll, TEMPLATES, ready: () => ready,
  /** screen (client) positions of the rotate and scale handles of the selection, for tests */
  handles() {
    const b = selBox(ctx, ui.sel); if (!b) return null;
    const hp = handlePositions(b, cam.zoom), px = (p: number[]) => [view.left + view.w / 2 + (p[0] - cam.x) * cam.zoom, view.top + view.h / 2 + (p[1] - cam.y) * cam.zoom];
    return { rotate: px(hp.rotate), scale: px(hp.scale) };
  },
};
