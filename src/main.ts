import { Doc, type Label, type Line, type LineType, type ObjSnap } from './doc';
import { History } from './history';
import { render, labelHalfSize, LINE_STYLE, visible, type Cam, type Overlay, type Sel } from './render';
import { SPRITES, spriteById, worldSize } from './sprites';
import { TERRAIN_NAMES, type StrokeRec } from './terrain';

type Tool = 'pan' | 'brush' | 'sprite' | 'scatter' | 'line' | 'label' | 'select';
type Drag = { mode: 'pan' | 'paint' | 'scatter' | 'move' | 'vertex'; lx: number; ly: number; rec?: StrokeRec; before?: ObjSnap; vi?: number; moved?: boolean };

const canvas = document.getElementById('c') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const bar = document.getElementById('bar')!;
const hud = document.getElementById('hud')!;

const doc = new Doc();
const history = new History();
const cam: Cam = { x: 8192, y: 8192, zoom: 0.06 };
const ZOOM_MIN = 0.03, ZOOM_MAX = 12;
const LABEL_LEVELS = {
  kontinent: { name: 'Kontinent', size: 420, minZoom: 0, maxZoom: 0.25 },
  region: { name: 'Region', size: 120, minZoom: 0.1, maxZoom: 1.2 },
  ort: { name: 'Ort', size: 28, minZoom: 0.5, maxZoom: 99 },
} as const;
const ui = {
  tool: 'brush' as Tool, terrain: 1, radiusPx: 40, kind: 'pine', lineType: 'river' as LineType,
  level: 'region' as keyof typeof LABEL_LEVELS, sel: null as Sel,
  draft: null as { type: LineType; pts: [number, number][] } | null, cursor: null as [number, number] | null,
};

// ---------- helpers ----------
const dpr = () => window.devicePixelRatio || 1;
const toWorld = (sx: number, sy: number) => ({ x: cam.x + (sx - innerWidth / 2) / cam.zoom, y: cam.y + (sy - innerHeight / 2) / cam.zoom });
const levelName = (z: number) => z < 0.15 ? 'Kontinent' : z < 1 ? 'Region' : 'Stadt';

function commit(before: ObjSnap) {
  const after = doc.snap();
  history.push({ undo: () => { doc.restore(before); ui.sel = null; }, redo: () => { doc.restore(after); ui.sel = null; } });
}
// keyboard edits (rotate/scale) are merged into one undo step
let pending: { before: ObjSnap; timer: number } | null = null;
function flush() { if (pending) { clearTimeout(pending.timer); const b = pending.before; pending = null; commit(b); } }
function keyEdit(fn: () => void) {
  if (!pending) pending = { before: doc.snap(), timer: 0 };
  fn(); clearTimeout(pending.timer); pending.timer = window.setTimeout(flush, 600);
}
function undo() { flush(); ui.draft = null; history.undo(); }
function redo() { flush(); ui.draft = null; history.redo(); }

function download(blob: Blob, name: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function contentBounds() {
  const b = doc.terrain.bounds();
  let x0 = b?.x0 ?? Infinity, y0 = b?.y0 ?? Infinity, x1 = b?.x1 ?? -Infinity, y1 = b?.y1 ?? -Infinity;
  const add = (x: number, y: number, m = 0) => { x0 = Math.min(x0, x - m); y0 = Math.min(y0, y - m); x1 = Math.max(x1, x + m); y1 = Math.max(y1, y + m); };
  for (const s of doc.sprites) { const k = spriteById(s.kind), { w, h } = worldSize(k, s.scale); add(s.x, s.y, Math.max(w, h) / 2); }
  for (const l of doc.lines) for (const p of l.pts) add(p[0], p[1]);
  for (const l of doc.labels) { const { hw, hh } = labelHalfSize(ctx, l); add(l.x - hw, l.y - hh); add(l.x + hw, l.y + hh); }
  return x0 === Infinity ? null : { x0, y0, x1, y1 };
}

function exportPng(whole: boolean) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  let name = 'karte-ansicht.png';
  if (whole) {
    const b = contentBounds(); if (!b) { alert('Die Karte ist leer.'); return; }
    const pad = Math.max(120, 0.04 * Math.max(b.x1 - b.x0, b.y1 - b.y0));
    const bw = b.x1 - b.x0 + 2 * pad, bh = b.y1 - b.y0 + 2 * pad, z = Math.min(6, 4096 / bw, 4096 / bh);
    c.width = Math.ceil(bw * z); c.height = Math.ceil(bh * z);
    render(g, doc, { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, zoom: z }, c.width, c.height, 1);
    name = 'karte-gesamt.png';
  } else {
    c.width = innerWidth * 2; c.height = innerHeight * 2; render(g, doc, cam, innerWidth, innerHeight, 2);
  }
  c.toBlob(bl => bl && download(bl, name), 'image/png');
}

function save() { flush(); download(new Blob([doc.serialize()], { type: 'application/json' }), 'karte.json'); }
async function loadFile(f: File) {
  try { doc.load(await f.text()); } catch (e) { alert('Laden fehlgeschlagen: ' + (e as Error).message); return; }
  history.clear(); ui.sel = null; ui.draft = null;
  const b = contentBounds();
  if (b) { cam.x = (b.x0 + b.x1) / 2; cam.y = (b.y0 + b.y1) / 2; cam.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, 0.85 * Math.min(innerWidth / (b.x1 - b.x0 + 1), innerHeight / (b.y1 - b.y0 + 1)))); }
}

// ---------- toolbar ----------
const btns: Record<string, HTMLButtonElement> = {};
function group() { const g = document.createElement('div'); g.className = 'grp'; bar.appendChild(g); return g; }
function button(g: HTMLElement, label: string, onClick: () => void, opts: { tool?: Tool; key?: string; title?: string } = {}) {
  const b = document.createElement('button'); b.textContent = label; if (opts.tool) b.dataset.tool = opts.tool; if (opts.title) b.title = opts.title;
  b.onclick = () => { onClick(); b.blur(); }; g.appendChild(b); if (opts.key) btns[opts.key] = b; return b;
}
function select(g: HTMLElement, options: [string, string][], value: string, onChange: (v: string) => void, title: string) {
  const s = document.createElement('select'); s.title = title; for (const [v, l] of options) s.add(new Option(l, v, false, v === value));
  s.onchange = () => { onChange(s.value); s.blur(); }; g.appendChild(s); return s;
}
function setTool(t: Tool) {
  if (ui.tool === 'line' && t !== 'line') finishLine();
  ui.tool = t; if (t !== 'select') ui.sel = null;
  bar.querySelectorAll('button[data-tool]').forEach(b => b.classList.toggle('on', (b as HTMLElement).dataset.tool === t));
}

let g = group();
button(g, '↶', undo, { key: 'undo', title: 'Rückgängig (Strg+Z)' });
button(g, '↷', redo, { key: 'redo', title: 'Wiederholen (Strg+Y)' });
g = group();
button(g, '✋ Bewegen', () => setTool('pan'), { tool: 'pan', title: 'H' });
button(g, '↖ Auswählen', () => setTool('select'), { tool: 'select', title: 'V' });
g = group();
button(g, '🖌 Terrain', () => setTool('brush'), { tool: 'brush', title: 'B' });
select(g, TERRAIN_NAMES.map((n, i) => [String(i), i === 0 ? 'Meer (radieren)' : n] as [string, string]), '1', v => { ui.terrain = Number(v); setTool('brush'); }, 'Terrain');
const radius = document.createElement('input'); radius.type = 'range'; radius.min = '6'; radius.max = '200'; radius.value = '40'; radius.title = 'Pinselgröße';
radius.oninput = () => { ui.radiusPx = Number(radius.value); }; radius.onchange = () => radius.blur(); g.appendChild(radius);
g = group();
select(g, SPRITES.map(s => [s.id, s.label] as [string, string]), ui.kind, v => { ui.kind = v; }, 'Sprite');
button(g, '📍 Setzen', () => setTool('sprite'), { tool: 'sprite', title: 'P' });
button(g, '🌲 Streuen', () => setTool('scatter'), { tool: 'scatter', title: 'X' });
g = group();
select(g, [['river', 'Fluss'], ['road', 'Straße'], ['border', 'Grenze']], ui.lineType, v => { ui.lineType = v as LineType; setTool('line'); }, 'Linientyp');
button(g, '〰 Linie', () => setTool('line'), { tool: 'line', title: 'L' });
g = group();
select(g, Object.entries(LABEL_LEVELS).map(([k, v]) => [k, v.name] as [string, string]), ui.level, v => { ui.level = v as keyof typeof LABEL_LEVELS; setTool('label'); }, 'Stufe der Beschriftung');
button(g, 'T Text', () => setTool('label'), { tool: 'label', title: 'T' });
g = group();
button(g, 'Kontinent', () => { cam.zoom = 0.06; }, { title: 'Zoom auf Kontinent' });
button(g, 'Region', () => { cam.zoom = 0.4; }, { title: 'Zoom auf Region' });
button(g, 'Stadt', () => { cam.zoom = 2.5; }, { title: 'Zoom auf Stadt' });
g = group();
button(g, '💾 Speichern', save, { title: 'Als JSON speichern' });
const fileIn = document.createElement('input'); fileIn.type = 'file'; fileIn.accept = '.json,application/json'; fileIn.hidden = true;
fileIn.onchange = () => { const f = fileIn.files?.[0]; if (f) loadFile(f); fileIn.value = ''; }; document.body.appendChild(fileIn);
button(g, '📂 Laden', () => fileIn.click(), { title: 'JSON laden' });
button(g, '🖼 PNG Ansicht', () => exportPng(false), { title: 'Aktuelle Ansicht als PNG' });
button(g, '🗺 PNG Karte', () => exportPng(true), { title: 'Ganze Karte als PNG' });
button(g, '🗑 Neu', () => { if (confirm('Karte wirklich leeren?')) { doc.clear(); history.clear(); ui.sel = null; ui.draft = null; } });
setTool('brush');

// ---------- editing operations ----------
function paintAt(wx: number, wy: number, rec: StrokeRec) { doc.terrain.paint(wx, wy, ui.radiusPx / cam.zoom, ui.terrain, rec); }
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
  const before = doc.snap(), line: Line = { id: doc.id(), type: d.type, pts: d.pts };
  doc.lines.push(line); ui.sel = { type: 'line', obj: line }; commit(before);
}
function addLabel(wx: number, wy: number) {
  const text = prompt('Beschriftung:'); if (!text || !text.trim()) return;
  const lv = LABEL_LEVELS[ui.level], before = doc.snap();
  const l: Label = { id: doc.id(), text: text.trim(), x: wx, y: wy, size: lv.size, rot: 0, minZoom: lv.minZoom, maxZoom: lv.maxZoom };
  doc.labels.push(l); ui.sel = { type: 'label', obj: l }; commit(before);
}

function segDist(px: number, py: number, a: [number, number], b: [number, number]) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2)) : 0;
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}
function lineDist(l: Line, px: number, py: number) { let m = Infinity; for (let i = 0; i + 1 < l.pts.length; i++) m = Math.min(m, segDist(px, py, l.pts[i], l.pts[i + 1])); return m; }
function hitSprite(wx: number, wy: number) {
  for (let i = doc.sprites.length - 1; i >= 0; i--) {
    const s = doc.sprites[i], k = spriteById(s.kind); if (!visible(k.minZoom, k.maxZoom, cam.zoom)) continue;
    const { w, h } = worldSize(k, s.scale), c = Math.cos(-s.rot), sn = Math.sin(-s.rot), dx = wx - s.x, dy = wy - s.y;
    if (Math.abs(dx * c - dy * sn) <= w / 2 && Math.abs(dx * sn + dy * c) <= h / 2) return s;
  }
  return null;
}
function hitLabel(wx: number, wy: number) {
  for (let i = doc.labels.length - 1; i >= 0; i--) {
    const l = doc.labels[i]; if (!visible(l.minZoom, l.maxZoom, cam.zoom)) continue;
    const { hw, hh } = labelHalfSize(ctx, l), c = Math.cos(-l.rot), sn = Math.sin(-l.rot), dx = wx - l.x, dy = wy - l.y;
    if (Math.abs(dx * c - dy * sn) <= hw && Math.abs(dx * sn + dy * c) <= hh) return l;
  }
  return null;
}
function hitLine(wx: number, wy: number) {
  let best: Line | null = null, bd = Infinity;
  for (const l of doc.lines) {
    const st = LINE_STYLE[l.type]; if (cam.zoom < st.minZoom) continue;
    const d = lineDist(l, wx, wy);
    if (d <= Math.max(st.w / 2, 8 / cam.zoom) && d < bd) { best = l; bd = d; }
  }
  return best;
}

// ---------- input ----------
function resize() { canvas.width = innerWidth * dpr(); canvas.height = innerHeight * dpr(); }
addEventListener('resize', resize); resize();

canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const before = toWorld(e.clientX, e.clientY);
  cam.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, cam.zoom * Math.exp(-e.deltaY * 0.0015)));
  const after = toWorld(e.clientX, e.clientY); cam.x += before.x - after.x; cam.y += before.y - after.y;
}, { passive: false });

let drag: Drag | null = null, spaceDown = false;

canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId);
  const w = toWorld(e.clientX, e.clientY), base = { lx: e.clientX, ly: e.clientY };
  if (e.button === 1 || spaceDown || ui.tool === 'pan') { drag = { mode: 'pan', ...base }; return; }
  if (e.button !== 0) return;
  switch (ui.tool) {
    case 'brush': { const rec: StrokeRec = new Map(); paintAt(w.x, w.y, rec); drag = { mode: 'paint', rec, ...base }; break; }
    case 'sprite': {
      const before = doc.snap(), s = { id: doc.id(), kind: ui.kind, x: w.x, y: w.y, rot: 0, scale: 1 };
      doc.sprites.push(s); ui.sel = { type: 'sprite', obj: s }; commit(before); break;
    }
    case 'scatter': drag = { mode: 'scatter', before: doc.snap(), ...base }; scatter(w.x, w.y); break;
    case 'line': {
      if (!ui.draft) ui.draft = { type: ui.lineType, pts: [] };
      const last = ui.draft.pts[ui.draft.pts.length - 1];
      if (!last || Math.hypot(last[0] - w.x, last[1] - w.y) * cam.zoom >= 4) ui.draft.pts.push([w.x, w.y]);
      break;
    }
    case 'label': addLabel(w.x, w.y); break;
    case 'select': {
      if (ui.sel?.type === 'line') {
        const vi = ui.sel.obj.pts.findIndex(p => Math.hypot(p[0] - w.x, p[1] - w.y) <= 9 / cam.zoom);
        if (vi >= 0) { drag = { mode: 'vertex', vi, before: doc.snap(), moved: false, ...base }; return; }
      }
      const s = hitSprite(w.x, w.y), l = s ? null : hitLabel(w.x, w.y), ln = s || l ? null : hitLine(w.x, w.y);
      ui.sel = s ? { type: 'sprite', obj: s } : l ? { type: 'label', obj: l } : ln ? { type: 'line', obj: ln } : null;
      if (ui.sel) drag = { mode: 'move', before: doc.snap(), moved: false, ...base };
      break;
    }
  }
});

canvas.addEventListener('pointermove', e => {
  const w = toWorld(e.clientX, e.clientY); ui.cursor = [w.x, w.y];
  if (!drag) return;
  const dx = (e.clientX - drag.lx) / cam.zoom, dy = (e.clientY - drag.ly) / cam.zoom;
  if (drag.mode === 'pan') { cam.x -= dx; cam.y -= dy; }
  else if (drag.mode === 'paint' && drag.rec) {
    const dist = Math.hypot(e.clientX - drag.lx, e.clientY - drag.ly), step = Math.max(2, ui.radiusPx / 3);
    for (let t = step; t < dist; t += step) { const p = toWorld(drag.lx + (e.clientX - drag.lx) * t / dist, drag.ly + (e.clientY - drag.ly) * t / dist); paintAt(p.x, p.y, drag.rec); }
    paintAt(w.x, w.y, drag.rec);
  } else if (drag.mode === 'scatter') {
    if (Math.hypot(e.clientX - drag.lx, e.clientY - drag.ly) < ui.radiusPx * 0.6) return;
    scatter(w.x, w.y);
  } else if (drag.mode === 'move' && ui.sel) {
    if (ui.sel.type === 'line') for (const p of ui.sel.obj.pts) { p[0] += dx; p[1] += dy; } else { ui.sel.obj.x += dx; ui.sel.obj.y += dy; }
    drag.moved = true;
  } else if (drag.mode === 'vertex' && ui.sel?.type === 'line' && drag.vi !== undefined) {
    ui.sel.obj.pts[drag.vi] = [w.x, w.y]; drag.moved = true;
  }
  drag.lx = e.clientX; drag.ly = e.clientY;
});

function endDrag() {
  const d = drag; drag = null; if (!d) return;
  if (d.mode === 'paint' && d.rec?.size) { const rec = d.rec; history.push({ undo: () => doc.terrain.applyRec(rec, false), redo: () => doc.terrain.applyRec(rec, true) }); }
  else if (d.mode === 'scatter' && d.before) commit(d.before);
  else if ((d.mode === 'move' || d.mode === 'vertex') && d.moved && d.before) commit(d.before);
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

canvas.addEventListener('dblclick', e => {
  const w = toWorld(e.clientX, e.clientY);
  if (ui.tool === 'line') { finishLine(); return; }
  if (ui.tool !== 'select' || !ui.sel) return;
  if (ui.sel.type === 'label') {
    const t = prompt('Text ändern:', ui.sel.obj.text);
    if (t && t.trim() && t.trim() !== ui.sel.obj.text) { const b = doc.snap(); ui.sel.obj.text = t.trim(); commit(b); }
  } else if (ui.sel.type === 'line') {
    const pts = ui.sel.obj.pts, vi = pts.findIndex(p => Math.hypot(p[0] - w.x, p[1] - w.y) <= 9 / cam.zoom), b = doc.snap();
    if (vi >= 0) { if (pts.length > 2) { pts.splice(vi, 1); commit(b); } return; }
    for (let i = 0; i + 1 < pts.length; i++) if (segDist(w.x, w.y, pts[i], pts[i + 1]) <= 8 / cam.zoom) { pts.splice(i + 1, 0, [w.x, w.y]); commit(b); return; }
  }
});

const TOOL_KEYS: Record<string, Tool> = { h: 'pan', v: 'select', b: 'brush', p: 'sprite', x: 'scatter', l: 'line', t: 'label' };
addEventListener('keydown', e => {
  if (e.code === 'Space') { spaceDown = true; e.preventDefault(); }
  if (e.ctrlKey || e.metaKey) {
    const k = e.key.toLowerCase();
    if (k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (k === 'y') { e.preventDefault(); redo(); }
    return;
  }
  if (e.key === 'Enter') { finishLine(); return; }
  if (e.key === 'Escape') { ui.draft = null; ui.sel = null; return; }
  if (ui.draft && e.key === 'Backspace') { ui.draft.pts.pop(); return; }
  if (TOOL_KEYS[e.key]) { setTool(TOOL_KEYS[e.key]); return; }
  const s = ui.sel; if (!s) return;
  if (e.key === 'Delete' || e.key === 'Backspace') {
    const b = doc.snap();
    if (s.type === 'sprite') doc.sprites = doc.sprites.filter(o => o !== s.obj);
    else if (s.type === 'line') doc.lines = doc.lines.filter(o => o !== s.obj);
    else doc.labels = doc.labels.filter(o => o !== s.obj);
    ui.sel = null; commit(b); return;
  }
  if (s.type === 'line') return;
  const rot = e.key === 'e' ? 0.15 : e.key === 'q' ? -0.15 : 0, f = e.key === '+' || e.key === '=' ? 1.1 : e.key === '-' ? 1 / 1.1 : 1;
  if (!rot && f === 1) return;
  keyEdit(() => { s.obj.rot += rot; if (s.type === 'sprite') s.obj.scale *= f; else s.obj.size *= f; });
});
addEventListener('keyup', e => { if (e.code === 'Space') spaceDown = false; });

// ---------- frame loop ----------
const HINTS: Record<Tool, string> = {
  pan: 'Ziehen: verschieben',
  brush: 'Ziehen: Terrain malen (Meer = radieren)',
  sprite: 'Klick: Sprite setzen',
  scatter: 'Ziehen: Sprites streuen',
  line: 'Klick: Punkt · Doppelklick/Enter: fertig · Esc: abbrechen · Rück: letzter Punkt',
  label: 'Klick: Beschriftung setzen',
  select: 'Klick: wählen · Ziehen: verschieben · Q/E drehen · +/− Größe · Entf löschen · Linie: Punkt ziehen, Doppelklick auf Punkt löscht, auf Linie fügt ein',
};
let lastHud = '';
function frame() {
  const ov: Overlay = { sel: ui.sel, draft: ui.draft, cursor: ui.cursor, ring: ui.tool === 'brush' || ui.tool === 'scatter' ? ui.radiusPx : null };
  render(ctx, doc, cam, innerWidth, innerHeight, dpr(), ov);
  const hudText = `${levelName(cam.zoom)} · Zoom ${cam.zoom.toFixed(3)} · ${doc.sprites.length} Sprites · ${doc.lines.length} Linien · ${doc.labels.length} Texte · ${HINTS[ui.tool]} · Mausrad: Zoom · Leertaste/Mitteltaste: verschieben`;
  if (hudText !== lastHud) { hud.textContent = hudText; lastHud = hudText; }
  btns.undo.disabled = !history.canUndo; btns.redo.disabled = !history.canRedo;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

(window as any).__map = { doc, cam, ui, history, setTool, undo, redo, flush };
