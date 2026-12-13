import { Doc, type Label, type Line, type ObjSnap } from './doc';
import { History, type Entry } from './history';
import { render, labelHalfSize, selBox, handlePositions, LINE_STYLE, visible, type Cam, type Sel } from './render';
import { SPRITES, spriteById, worldSize } from './sprites';
import { recBytes, SEA_RGB, type StrokeRec } from './terrain';
import { LABEL_LEVELS, type Tool, type UIState } from './types';
import { createUI, toast } from './ui';

type DragMode = 'pan' | 'paint' | 'scatter' | 'move' | 'vertex' | 'rotate' | 'scale' | 'erase';
interface Drag { mode: DragMode; lx: number; ly: number; rec?: StrokeRec; before?: ObjSnap; vi?: number; moved?: boolean; startDist?: number; startVal?: number }

const canvas = document.getElementById('c') as HTMLCanvasElement;
const wrap = document.getElementById('canvaswrap')!;
const ctx = canvas.getContext('2d')!;

const doc = new Doc();
const history = new History();
const cam: Cam = { x: 8192, y: 8192, zoom: 0.06 };
const view = { w: 800, h: 600, left: 0, top: 0 };
const ZOOM_MIN = 0.03, ZOOM_MAX = 12;
const ui: UIState = {
  tool: 'select', terrain: 1, radiusPx: 40, kind: 'pine', scatter: false, lineType: 'river', level: 'region',
  sel: null, hover: null, draft: null, cursor: null,
  layers: { terrain: true, lines: true, sprites: true, labels: true }, lod: true,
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
function animateTo(to: Cam, dur = 260) { anim = { t0: performance.now(), dur, from: { ...cam }, to }; }
const zoomBy = (f: number) => animateTo({ x: cam.x, y: cam.y, zoom: clampZoom(cam.zoom * f) });
const zoomTo = (z: number) => animateTo({ x: cam.x, y: cam.y, zoom: clampZoom(z) });
function fitCam(): Cam {
  const b = contentBounds(); if (!b) return { x: 8192, y: 8192, zoom: 0.06 };
  return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, zoom: clampZoom(0.88 * Math.min(view.w / Math.max(1, b.x1 - b.x0), view.h / Math.max(1, b.y1 - b.y0))) };
}
const fit = () => animateTo(fitCam(), 400);
function stepAnim() {
  if (!anim) return;
  const t = Math.min(1, (performance.now() - anim.t0) / anim.dur), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  cam.x = anim.from.x + (anim.to.x - anim.from.x) * e; cam.y = anim.from.y + (anim.to.y - anim.from.y) * e;
  cam.zoom = Math.exp(Math.log(anim.from.zoom) + (Math.log(anim.to.zoom) - Math.log(anim.from.zoom)) * e);
  if (t >= 1) anim = null;
}

// ---------- history, autosave ----------
const AUTOSAVE = 'dnd-map-creator:autosave';
let saveTimer = 0, saveWarned = false;
function markDirty() {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try { localStorage.setItem(AUTOSAVE, doc.serialize()); } catch { if (!saveWarned) { saveWarned = true; toast('Automatisches Sichern nicht möglich. Bitte speichere die Karte als Datei.'); } }
  }, 1200);
}
function pushHistory(e: Entry) { history.push(e); markDirty(); }
function commit(before: ObjSnap) {
  const after = doc.snap();
  pushHistory({ undo: () => { doc.restore(before); ui.sel = null; ui.hover = null; }, redo: () => { doc.restore(after); ui.sel = null; ui.hover = null; } });
}
// keyboard/slider edits are merged into one undo step
let pending: { before: ObjSnap; timer: number } | null = null;
function flush() { if (pending) { clearTimeout(pending.timer); const b = pending.before; pending = null; commit(b); } }
function keyEdit(fn: () => void) {
  if (!pending) pending = { before: doc.snap(), timer: 0 };
  fn(); clearTimeout(pending.timer); pending.timer = window.setTimeout(flush, 600);
}
function undo() { flush(); ui.draft = null; if (history.undo()) markDirty(); }
function redo() { flush(); ui.draft = null; if (history.redo()) markDirty(); }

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
  return x0 === Infinity ? null : { x0, y0, x1, y1 };
}
/** Whole-map export: every object is drawn (zoom ranges ignored) and the image is as large as is practical. */
const EXPORT_MAX_SIDE = 8192, EXPORT_MAX_PIXELS = 50e6;
function exportSize(bw: number, bh: number) {
  const z = Math.min(2, EXPORT_MAX_SIDE / bw, EXPORT_MAX_SIDE / bh, Math.sqrt(EXPORT_MAX_PIXELS / (bw * bh)));
  return { z, w: Math.ceil(bw * z), h: Math.ceil(bh * z) };
}
function renderWhole() {
  const b = contentBounds(); if (!b) return null;
  const pad = Math.max(60, 0.03 * Math.max(b.x1 - b.x0, b.y1 - b.y0));
  const { z, w, h } = exportSize(b.x1 - b.x0 + 2 * pad, b.y1 - b.y0 + 2 * pad);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  render(c.getContext('2d')!, doc, { x: cx, y: cy, zoom: z }, w, h, 1, { showAll: true, layers: ui.layers });
  return { c, z, cx, cy };
}
function exportPng(whole: boolean) {
  let c: HTMLCanvasElement, name: string;
  if (whole) {
    const r = renderWhole(); if (!r) { toast('Die Karte ist leer, es gibt nichts zu exportieren.'); return; }
    c = r.c; name = 'karte-gesamt.png';
  } else {
    c = document.createElement('canvas'); c.width = Math.round(view.w * 2); c.height = Math.round(view.h * 2); name = 'karte-ansicht.png';
    render(c.getContext('2d')!, doc, cam, view.w, view.h, 2, { showAll: !ui.lod, layers: ui.layers });
  }
  c.toBlob(bl => { if (bl) { download(bl, name); toast(`PNG exportiert (${c.width} × ${c.height} px)`); } else toast('Export fehlgeschlagen: Das Bild ist für den Browser zu groß.'); }, 'image/png');
}
function save() { flush(); download(new Blob([doc.serialize()], { type: 'application/json' }), 'karte.json'); toast('Karte als karte.json gespeichert'); }
const fileIn = document.createElement('input'); fileIn.type = 'file'; fileIn.accept = '.json,application/json'; fileIn.hidden = true; document.body.appendChild(fileIn);
fileIn.onchange = () => { const f = fileIn.files?.[0]; if (f) loadFile(f); fileIn.value = ''; };
async function loadFile(f: File) {
  try { doc.load(await f.text()); } catch (e) { toast('Laden fehlgeschlagen: ' + (e as Error).message, 5000); return; }
  history.clear(); ui.sel = null; ui.hover = null; ui.draft = null; markDirty(); animateTo(fitCam(), 300); toast('Karte geladen');
}
function newMap() {
  if (!confirm('Neue, leere Karte beginnen? Nicht gespeicherte Änderungen gehen verloren.')) return;
  flush(); doc.clear(); history.clear(); ui.sel = null; ui.hover = null; ui.draft = null; markDirty(); toast('Neue Karte');
}

// ---------- editing operations ----------
function setTool(t: Tool) {
  if (ui.tool === 'line' && t !== 'line') finishLine();
  ui.tool = t; ui.draft = ui.tool === 'line' ? ui.draft : null; if (t !== 'select') ui.sel = null; ui.hover = null;
}
const paintAt = (wx: number, wy: number, rec: StrokeRec) => doc.terrain.paint(wx, wy, ui.radiusPx / cam.zoom, ui.terrain, rec);
function scatter(wx: number, wy: number) {
  const r = ui.radiusPx / cam.zoom, n = Math.max(1, Math.round(ui.radiusPx / 14));
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r;
    doc.sprites.push({ id: doc.id(), kind: ui.kind, x: wx + Math.cos(a) * d, y: wy + Math.sin(a) * d, rot: (Math.random() - 0.5) * 0.4, scale: 0.7 + Math.random() * 0.6 });
  }
}
function finishLine() {
  const d = ui.draft; ui.draft = null;
  if (!d || d.pts.length < 2) return;
  const before = doc.snap(); doc.lines.push({ id: doc.id(), type: d.type, pts: d.pts }); commit(before);
}
function addLabel(wx: number, wy: number) {
  const lv = LABEL_LEVELS[ui.level], before = doc.snap();
  const l: Label = { id: doc.id(), text: 'Neuer Text', x: wx, y: wy, size: lv.size, rot: 0, minZoom: lv.minZoom, maxZoom: lv.maxZoom };
  doc.labels.push(l); commit(before); setTool('select'); ui.sel = { type: 'label', obj: l }; uiApi.requestTextFocus();
}
function deleteSel() {
  const s = ui.sel; if (!s) return; flush();
  const b = doc.snap();
  if (s.type === 'sprite') doc.sprites = doc.sprites.filter(o => o !== s.obj);
  else if (s.type === 'line') doc.lines = doc.lines.filter(o => o !== s.obj);
  else doc.labels = doc.labels.filter(o => o !== s.obj);
  ui.sel = null; ui.hover = null; commit(b);
}
function duplicateSel() {
  const s = ui.sel; if (!s) return; flush();
  const b = doc.snap(), off = 24 / cam.zoom;
  if (s.type === 'sprite') { const o = { ...s.obj, id: doc.id(), x: s.obj.x + off, y: s.obj.y + off }; doc.sprites.push(o); ui.sel = { type: 'sprite', obj: o }; }
  else if (s.type === 'label') { const o = { ...s.obj, id: doc.id(), x: s.obj.x + off, y: s.obj.y + off }; doc.labels.push(o); ui.sel = { type: 'label', obj: o }; }
  else { const o: Line = { id: doc.id(), type: s.obj.type, pts: s.obj.pts.map(p => [p[0] + off, p[1] + off] as [number, number]) }; doc.lines.push(o); ui.sel = { type: 'line', obj: o }; }
  commit(b);
}

// ---------- hit testing (respects layers and zoom visibility) ----------
const shown = (min: number, max: number) => !ui.lod || visible(min, max, cam.zoom);
function segDist(px: number, py: number, a: [number, number], b: [number, number]) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2)) : 0;
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}
function lineDist(l: Line, px: number, py: number) { let m = Infinity; for (let i = 0; i + 1 < l.pts.length; i++) m = Math.min(m, segDist(px, py, l.pts[i], l.pts[i + 1])); return m; }
const lineShown = (l: Line) => ui.layers.lines && (!ui.lod || cam.zoom >= LINE_STYLE[l.type].minZoom);
function hitSprite(wx: number, wy: number) {
  if (!ui.layers.sprites) return null;
  for (let i = doc.sprites.length - 1; i >= 0; i--) {
    const s = doc.sprites[i], k = spriteById(s.kind); if (!k || !shown(k.minZoom, k.maxZoom)) continue;
    const { w, h } = worldSize(k, s.scale), c = Math.cos(-s.rot), sn = Math.sin(-s.rot), dx = wx - s.x, dy = wy - s.y;
    if (Math.abs(dx * c - dy * sn) <= w / 2 && Math.abs(dx * sn + dy * c) <= h / 2) return s;
  }
  return null;
}
function hitLabel(wx: number, wy: number) {
  if (!ui.layers.labels) return null;
  for (let i = doc.labels.length - 1; i >= 0; i--) {
    const l = doc.labels[i]; if (!shown(l.minZoom, l.maxZoom)) continue;
    const { hw, hh } = labelHalfSize(ctx, l), c = Math.cos(-l.rot), sn = Math.sin(-l.rot), dx = wx - l.x, dy = wy - l.y;
    if (Math.abs(dx * c - dy * sn) <= hw && Math.abs(dx * sn + dy * c) <= hh) return l;
  }
  return null;
}
function hitLine(wx: number, wy: number) {
  let best: Line | null = null, bd = Infinity;
  for (const l of doc.lines) {
    if (!lineShown(l)) continue;
    const d = lineDist(l, wx, wy);
    if (d <= Math.max(LINE_STYLE[l.type].w / 2, 8 / cam.zoom) && d < bd) { best = l; bd = d; }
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
  const hp = handlePositions(b, cam.zoom), near = (p: number[], r: number) => Math.hypot(p[0] - wx, p[1] - wy) <= r / cam.zoom;
  return near(hp.rotate, 11) ? 'rotate' : near(hp.scale, 10) ? 'scale' : null;
}
function eraseAt(wx: number, wy: number) {
  const r = ui.radiusPx / cam.zoom, n0 = doc.sprites.length + doc.labels.length + doc.lines.length;
  if (ui.layers.sprites) doc.sprites = doc.sprites.filter(s => { const k = spriteById(s.kind); return !(shown(k.minZoom, k.maxZoom) && Math.hypot(s.x - wx, s.y - wy) <= r); });
  if (ui.layers.labels) doc.labels = doc.labels.filter(l => !(shown(l.minZoom, l.maxZoom) && Math.hypot(l.x - wx, l.y - wy) <= r));
  doc.lines = doc.lines.filter(l => !(lineShown(l) && lineDist(l, wx, wy) <= r));
  const removed = n0 - (doc.sprites.length + doc.labels.length + doc.lines.length);
  if (removed) { ui.sel = null; ui.hover = null; }
  return removed > 0;
}

// ---------- pointer input ----------
let drag: Drag | null = null, spaceDown = false;
const effectiveTool = (): Tool => spaceDown ? 'pan' : ui.tool;

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => {
  e.preventDefault(); anim = null;
  const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY, before = toWorld(e.clientX, e.clientY);
  cam.zoom = clampZoom(cam.zoom * Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015)));
  const after = toWorld(e.clientX, e.clientY); cam.x += before.x - after.x; cam.y += before.y - after.y;
}, { passive: false });

canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); anim = null; flush();
  const w = toWorld(e.clientX, e.clientY), base = { lx: e.clientX, ly: e.clientY };
  if (e.button === 1 || e.button === 2 || effectiveTool() === 'pan') { drag = { mode: 'pan', ...base }; return; }
  if (e.button !== 0) return;
  switch (ui.tool) {
    case 'brush': { const rec: StrokeRec = new Map(); paintAt(w.x, w.y, rec); drag = { mode: 'paint', rec, ...base }; break; }
    case 'sprite':
      if (ui.scatter) { drag = { mode: 'scatter', before: doc.snap(), ...base }; scatter(w.x, w.y); }
      else { const before = doc.snap(); doc.sprites.push({ id: doc.id(), kind: ui.kind, x: w.x, y: w.y, rot: 0, scale: 1 }); commit(before); }
      break;
    case 'erase': { const before = doc.snap(); drag = { mode: 'erase', before, moved: eraseAt(w.x, w.y), ...base }; break; }
    case 'line': {
      if (!ui.draft) ui.draft = { type: ui.lineType, pts: [] };
      const last = ui.draft.pts[ui.draft.pts.length - 1];
      if (!last || Math.hypot(last[0] - w.x, last[1] - w.y) * cam.zoom >= 4) ui.draft.pts.push([w.x, w.y]);
      break;
    }
    case 'label': addLabel(w.x, w.y); break;
    case 'select': {
      const h = handleAt(w.x, w.y), s = ui.sel;
      if (h && s && s.type !== 'line') {
        const b = selBox(ctx, s)!, dist = Math.hypot(w.x - b.x, w.y - b.y);
        drag = { mode: h, before: doc.snap(), moved: false, startDist: dist, startVal: s.type === 'sprite' ? s.obj.scale : s.obj.size, ...base }; return;
      }
      if (s?.type === 'line') {
        const vi = s.obj.pts.findIndex(p => Math.hypot(p[0] - w.x, p[1] - w.y) <= 9 / cam.zoom);
        if (vi >= 0) { drag = { mode: 'vertex', vi, before: doc.snap(), moved: false, ...base }; return; }
      }
      ui.sel = hitAny(w.x, w.y);
      if (ui.sel) drag = { mode: 'move', before: doc.snap(), moved: false, ...base };
      break;
    }
  }
});

canvas.addEventListener('pointermove', e => {
  const w = toWorld(e.clientX, e.clientY); ui.cursor = [w.x, w.y];
  if (!drag) { updateHover(w.x, w.y); return; }
  const dx = (e.clientX - drag.lx) / cam.zoom, dy = (e.clientY - drag.ly) / cam.zoom;
  if (drag.mode === 'pan') { cam.x -= dx; cam.y -= dy; }
  else if (drag.mode === 'paint' && drag.rec) {
    const dist = Math.hypot(e.clientX - drag.lx, e.clientY - drag.ly), step = Math.max(2, ui.radiusPx / 3);
    for (let t = step; t < dist; t += step) { const p = toWorld(drag.lx + (e.clientX - drag.lx) * t / dist, drag.ly + (e.clientY - drag.ly) * t / dist); paintAt(p.x, p.y, drag.rec); }
    paintAt(w.x, w.y, drag.rec);
  } else if (drag.mode === 'scatter') {
    if (Math.hypot(e.clientX - drag.lx, e.clientY - drag.ly) < ui.radiusPx * 0.6) return;
    scatter(w.x, w.y);
  } else if (drag.mode === 'erase') { if (eraseAt(w.x, w.y)) drag.moved = true; }
  else if (drag.mode === 'move' && ui.sel) {
    if (ui.sel.type === 'line') for (const p of ui.sel.obj.pts) { p[0] += dx; p[1] += dy; } else { ui.sel.obj.x += dx; ui.sel.obj.y += dy; }
    drag.moved = true;
  } else if (drag.mode === 'vertex' && ui.sel?.type === 'line' && drag.vi !== undefined) { ui.sel.obj.pts[drag.vi] = [w.x, w.y]; drag.moved = true; }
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
  if (d.mode === 'paint' && d.rec?.size) { const rec = d.rec; doc.terrain.finishRec(rec); pushHistory({ undo: () => doc.terrain.applyRec(rec, false), redo: () => doc.terrain.applyRec(rec, true), bytes: recBytes(rec) }); }
  else if (d.mode === 'scatter' && d.before) commit(d.before);
  else if (d.moved && d.before) commit(d.before);
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

canvas.addEventListener('dblclick', e => {
  const w = toWorld(e.clientX, e.clientY);
  if (ui.tool === 'line') { finishLine(); return; }
  if (ui.tool !== 'select' || !ui.sel) return;
  if (ui.sel.type === 'label') uiApi.requestTextFocus();
  else if (ui.sel.type === 'line') {
    const pts = ui.sel.obj.pts, vi = pts.findIndex(p => Math.hypot(p[0] - w.x, p[1] - w.y) <= 9 / cam.zoom), b = doc.snap();
    if (vi >= 0) { if (pts.length > 2) { pts.splice(vi, 1); commit(b); } return; }
    for (let i = 0; i + 1 < pts.length; i++) if (segDist(w.x, w.y, pts[i], pts[i + 1]) <= 8 / cam.zoom) { pts.splice(i + 1, 0, [w.x, w.y]); commit(b); return; }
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
    else if (key === 's') { e.preventDefault(); save(); }
    else if (key === 'o') { e.preventDefault(); fileIn.click(); }
    else if (key === '0') { e.preventDefault(); fit(); }
    return;
  }
  if (e.key === 'Enter') { finishLine(); return; }
  if (e.key === 'Escape') { if (ui.draft) ui.draft = null; else if (ui.sel) ui.sel = null; else if (ui.tool !== 'select') setTool('select'); return; }
  if (e.key === '?') { uiApi.openHelp(); return; }
  if (ui.draft && e.key === 'Backspace') { ui.draft.pts.pop(); return; }
  if (TOOL_KEYS[key] && !e.altKey) { setTool(TOOL_KEYS[key]); return; }
  if (key === 'x') { setTool('sprite'); ui.scatter = !ui.scatter; return; }
  if (e.key === '[' || e.key === ']') { ui.radiusPx = Math.min(300, Math.max(4, ui.radiusPx * (e.key === ']' ? 1.15 : 1 / 1.15))); return; }
  if (e.key === '0') { fit(); return; }
  const s = ui.sel;
  if (e.key.startsWith('Arrow')) {
    e.preventDefault(); const st = (e.shiftKey ? 10 : 1) / cam.zoom, mx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, my = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!s) { cam.x += mx * 60 / cam.zoom; cam.y += my * 60 / cam.zoom; return; }
    keyEdit(() => { if (s.type === 'line') for (const p of s.obj.pts) { p[0] += mx * st; p[1] += my * st; } else { s.obj.x += mx * st; s.obj.y += my * st; } });
    return;
  }
  const plus = e.key === '+' || e.key === '=', minus = e.key === '-';
  if (!s || s.type === 'line') { if (plus) zoomBy(1.5); else if (minus) zoomBy(1 / 1.5); }
  if (!s) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { deleteSel(); return; }
  if (s.type === 'line') return;
  const rot = key === 'e' ? 0.15 : key === 'q' ? -0.15 : 0, f = plus ? 1.1 : minus ? 1 / 1.1 : 1;
  if (!rot && f === 1) return;
  keyEdit(() => { s.obj.rot += rot; if (s.type === 'sprite') s.obj.scale *= f; else s.obj.size *= f; });
});
addEventListener('keyup', e => { if (e.code === 'Space') spaceDown = false; });
addEventListener('blur', () => { spaceDown = false; });
addEventListener('beforeunload', () => { try { localStorage.setItem(AUTOSAVE, doc.serialize()); } catch { /* ignore */ } });

// ---------- UI + frame loop ----------
const uiApi = createUI({
  ui, doc, canUndo: () => history.canUndo, canRedo: () => history.canRedo, zoom: () => cam.zoom,
  setTool, undo, redo, save, open: () => fileIn.click(), newMap, exportPng, zoomBy, zoomTo, fit, keyEdit, deleteSel, duplicateSel,
});

function frame() {
  stepAnim();
  const t = effectiveTool();
  render(ctx, doc, cam, view.w, view.h, dpr(), {
    showAll: !ui.lod, layers: ui.layers,
    ov: {
      sel: ui.sel, hover: t === 'select' ? ui.hover : null, draft: ui.draft, cursor: ui.cursor,
      ghost: t === 'sprite' && !ui.scatter && ui.cursor ? { kind: ui.kind, x: ui.cursor[0], y: ui.cursor[1] } : null,
      ring: t === 'brush' || t === 'erase' || (t === 'sprite' && ui.scatter) ? ui.radiusPx : null,
    },
  });
  uiApi.sync();
  requestAnimationFrame(frame);
}

// restore the last session, if any
try {
  const saved = localStorage.getItem(AUTOSAVE);
  if (saved) { doc.load(saved); if (doc.sprites.length || doc.lines.length || doc.labels.length || doc.terrain.chunks.size) { Object.assign(cam, fitCam()); toast('Letzte Sitzung wiederhergestellt'); } }
} catch { /* ignore a broken autosave */ }
uiApi.showIntro(wrap);
requestAnimationFrame(frame);

(window as any).__map = {
  doc, cam, ui, history, view, setTool, undo, redo, flush, renderWhole, SPRITES, SEA: SEA_RGB,
  /** screen (client) positions of the rotate and scale handles of the selection, for tests */
  handles() {
    const b = selBox(ctx, ui.sel); if (!b) return null;
    const hp = handlePositions(b, cam.zoom), px = (p: number[]) => [view.left + view.w / 2 + (p[0] - cam.x) * cam.zoom, view.top + view.h / 2 + (p[1] - cam.y) * cam.zoom];
    return { rotate: px(hp.rotate), scale: px(hp.scale) };
  },
};
