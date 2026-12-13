import { Terrain } from './terrain';
import { SPRITES, spriteById, worldSize } from './sprites';

interface Placed { id: number; kind: string; x: number; y: number; rot: number; scale: number }
type Tool = 'pan' | 'brush' | 'sprite' | 'scatter' | 'select';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const bar = document.getElementById('bar')!;
const hud = document.getElementById('hud')!;

const cam = { x: 8192, y: 8192, zoom: 0.06 };
const ZOOM_MIN = 0.03, ZOOM_MAX = 12;
const terrain = new Terrain();
const sprites: Placed[] = [];
let nextId = 1;
const ui = { tool: 'brush' as Tool, terrain: 1, radiusPx: 40, kind: 'pine', selected: null as Placed | null };

// ---------- toolbar ----------
function button(label: string, onClick: () => void, tool?: Tool) {
  const b = document.createElement('button'); b.textContent = label;
  if (tool) b.dataset.tool = tool;
  b.onclick = onClick; bar.appendChild(b); return b;
}
const setTool = (t: Tool) => { ui.tool = t; bar.querySelectorAll('button[data-tool]').forEach(b => b.classList.toggle('on', (b as HTMLElement).dataset.tool === t)); };
button('✋ Bewegen', () => setTool('pan'), 'pan');
button('🖌 Terrain', () => setTool('brush'), 'brush');
const terrSel = document.createElement('select');
['Meer (radieren)', 'Land', 'Wald', 'Gebirge'].forEach((n, i) => terrSel.add(new Option(n, String(i), false, i === 1)));
terrSel.onchange = () => { ui.terrain = Number(terrSel.value); setTool('brush'); }; bar.appendChild(terrSel);
const radius = document.createElement('input'); radius.type = 'range'; radius.min = '8'; radius.max = '200'; radius.value = '40';
radius.title = 'Pinselgröße'; radius.oninput = () => ui.radiusPx = Number(radius.value); bar.appendChild(radius);
const sep = document.createElement('div'); sep.className = 'sep'; bar.appendChild(sep);
const kindSel = document.createElement('select');
SPRITES.forEach(s => kindSel.add(new Option(s.label, s.id, false, s.id === ui.kind)));
kindSel.onchange = () => ui.kind = kindSel.value; bar.appendChild(kindSel);
button('📍 Platzieren', () => setTool('sprite'), 'sprite');
button('🌲 Streuen', () => setTool('scatter'), 'scatter');
button('↖ Auswählen', () => setTool('select'), 'select');
setTool('brush');

// ---------- camera ----------
const dpr = () => window.devicePixelRatio || 1;
function resize() { canvas.width = innerWidth * dpr(); canvas.height = innerHeight * dpr(); }
addEventListener('resize', resize); resize();
const toWorld = (sx: number, sy: number) => ({ x: cam.x + (sx - innerWidth / 2) / cam.zoom, y: cam.y + (sy - innerHeight / 2) / cam.zoom });

canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const before = toWorld(e.clientX, e.clientY);
  cam.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, cam.zoom * Math.exp(-e.deltaY * 0.0015)));
  const after = toWorld(e.clientX, e.clientY);
  cam.x += before.x - after.x; cam.y += before.y - after.y;
}, { passive: false });

// ---------- input ----------
let drag: null | { mode: 'pan' | 'paint' | 'scatter' | 'move'; lx: number; ly: number } = null;
let spaceDown = false;
addEventListener('keydown', e => {
  if (e.code === 'Space') spaceDown = true;
  const s = ui.selected; if (!s) return;
  if (e.key === 'q') s.rot -= 0.15; else if (e.key === 'e') s.rot += 0.15;
  else if (e.key === '+' || e.key === '=') s.scale *= 1.1; else if (e.key === '-') s.scale /= 1.1;
  else if (e.key === 'Delete' || e.key === 'Backspace') { sprites.splice(sprites.indexOf(s), 1); ui.selected = null; }
});
addEventListener('keyup', e => { if (e.code === 'Space') spaceDown = false; });

function hit(wx: number, wy: number) {
  for (let i = sprites.length - 1; i >= 0; i--) {
    const s = sprites[i], k = spriteById(s.kind);
    if (!visible(k, cam.zoom)) continue;
    const { w, h } = worldSize(k, s.scale);
    if (Math.abs(s.x - wx) <= w / 2 && Math.abs(s.y - wy) <= h / 2) return s;
  }
  return null;
}
function add(kind: string, x: number, y: number, rot = 0, scale = 1) {
  const s = { id: nextId++, kind, x, y, rot, scale }; sprites.push(s); return s;
}
function scatter(wx: number, wy: number) {
  const r = ui.radiusPx / cam.zoom;
  const n = Math.max(1, Math.round(ui.radiusPx / 14));
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r;
    add(ui.kind, wx + Math.cos(a) * d, wy + Math.sin(a) * d, (Math.random() - 0.5) * 0.4, 0.7 + Math.random() * 0.6);
  }
}

canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId);
  const w = toWorld(e.clientX, e.clientY);
  if (e.button === 1 || spaceDown || ui.tool === 'pan') { drag = { mode: 'pan', lx: e.clientX, ly: e.clientY }; return; }
  if (e.button !== 0) return;
  if (ui.tool === 'brush') { terrain.paint(w.x, w.y, ui.radiusPx / cam.zoom, ui.terrain); drag = { mode: 'paint', lx: e.clientX, ly: e.clientY }; }
  else if (ui.tool === 'sprite') ui.selected = add(ui.kind, w.x, w.y);
  else if (ui.tool === 'scatter') { scatter(w.x, w.y); drag = { mode: 'scatter', lx: e.clientX, ly: e.clientY }; }
  else if (ui.tool === 'select') { ui.selected = hit(w.x, w.y); if (ui.selected) drag = { mode: 'move', lx: e.clientX, ly: e.clientY }; }
});
canvas.addEventListener('pointermove', e => {
  if (!drag) return;
  const w = toWorld(e.clientX, e.clientY);
  if (drag.mode === 'pan') { cam.x -= (e.clientX - drag.lx) / cam.zoom; cam.y -= (e.clientY - drag.ly) / cam.zoom; }
  else if (drag.mode === 'paint') {
    // interpolate so fast strokes leave no gaps
    const step = Math.max(2, ui.radiusPx / 3);
    const dist = Math.hypot(e.clientX - drag.lx, e.clientY - drag.ly);
    for (let t = step; t <= dist; t += step) {
      const p = toWorld(drag.lx + (e.clientX - drag.lx) * t / dist, drag.ly + (e.clientY - drag.ly) * t / dist);
      terrain.paint(p.x, p.y, ui.radiusPx / cam.zoom, ui.terrain);
    }
    terrain.paint(w.x, w.y, ui.radiusPx / cam.zoom, ui.terrain);
    if (dist < step) { drag.lx = e.clientX; drag.ly = e.clientY; return; }
  }
  else if (drag.mode === 'scatter') { if (Math.hypot(e.clientX - drag.lx, e.clientY - drag.ly) < ui.radiusPx * 0.6) return; scatter(w.x, w.y); }
  else if (drag.mode === 'move' && ui.selected) { ui.selected.x += (e.clientX - drag.lx) / cam.zoom; ui.selected.y += (e.clientY - drag.ly) / cam.zoom; }
  drag.lx = e.clientX; drag.ly = e.clientY;
});
canvas.addEventListener('pointerup', () => drag = null);

// ---------- rendering ----------
const visible = (k: { minZoom: number; maxZoom: number }, z: number) => z >= k.minZoom && z < k.maxZoom;
const levelName = (z: number) => z < 0.15 ? 'Kontinent' : z < 1 ? 'Region' : 'Stadt';

function frame() {
  const d = dpr(), z = cam.zoom;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#2c5f8a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(z * d, 0, 0, z * d, (innerWidth / 2 - cam.x * z) * d, (innerHeight / 2 - cam.y * z) * d);
  const tl = toWorld(0, 0), br = toWorld(innerWidth, innerHeight);
  terrain.draw(ctx, { x0: tl.x, y0: tl.y, x1: br.x, y1: br.y });

  const vis = sprites.filter(s => { const k = spriteById(s.kind); return visible(k, z) && s.x > tl.x - k.w * k.k * 2 && s.x < br.x + k.w * k.k * 2 && s.y > tl.y - k.h * k.k * 2 && s.y < br.y + k.h * k.k * 2; });
  vis.sort((a, b) => a.y - b.y);
  for (const s of vis) {
    const k = spriteById(s.kind), { w, h } = worldSize(k, s.scale);
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot);
    ctx.drawImage(k.img, -w / 2, -h / 2, w, h);
    if (s === ui.selected) { ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 3 / z; ctx.strokeRect(-w / 2, -h / 2, w, h); }
    ctx.restore();
  }
  hud.textContent = `${levelName(z)} · Zoom ${z.toFixed(3)} · ${sprites.length} Objekte · Leertaste/Mitteltaste: verschieben, Mausrad: zoomen, Q/E drehen, +/- skalieren, Entf löschen`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// test hook
(window as any).__map = { cam, terrain, sprites, ui, setTool };
