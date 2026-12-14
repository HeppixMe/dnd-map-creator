import type { Doc, LineType } from './doc';
import type { MapMeta } from './store';
import { FOREST_KINDS, type ForestKind } from './biomes';
import { CITY_KINDS, CULTURES, type CityKind, type Culture } from './citygen';
import { GROUP_NAMES, LINE_DEF, LINE_DEFS, isArea, type LineGroup } from './lines';
import type { SelObj } from './render';
import { GROUP_ORDER, SPRITES, spriteById } from './sprites';
import { TERRAIN_NAMES, TERRAIN_SWATCH } from './terrain';
import { TEMPLATES } from './templates';
import { LABEL_LEVELS, type LabelLevel, type Tool, type UIState } from './types';

export interface UIApi {
  ui: UIState; doc: Doc;
  canUndo(): boolean; canRedo(): boolean; zoom(): number;
  setTool(t: Tool): void; undo(): void; redo(): void; save(): Promise<void>; saveAs(): Promise<void>; open(): void;
  listMaps(): Promise<MapMeta[]>; openSaved(id: string): Promise<boolean>; exportSaved(id: string | null): Promise<void>; renameSaved(id: string, name: string): Promise<void>; deleteSaved(id: string): Promise<void>;
  current(): { id: string | null; name: string }; forgetCurrent(id: string): void;
  newMap(): void; exportPng(whole: boolean): void;
  zoomBy(f: number): void; zoomTo(z: number): void; fit(): void;
  keyEdit(fn: () => void): void; deleteSel(): void; duplicateSel(): void;
  groupSel(): void; ungroupSel(): void; lockSel(): void; unlockAll(): void; lockedCount(): number; selected(): SelObj[];
  loadTemplate(id: string): void;
  toggleFrame(): void; setFrameTitle(t: string): void; hasFrame(): boolean; frameTitle(): string;
  generateCity(): void; rerollCity(): void; canReroll(): boolean; newSeed(): void;
}

export const TOOLS: { tool: Tool; icon: string; name: string; key: string; hint: string }[] = [
  { tool: 'select', icon: '↖', name: 'Auswählen', key: 'V', hint: 'Klick: auswählen · Ziehen: verschieben · Griffe: drehen und skalieren · Entf: löschen' },
  { tool: 'pan', icon: '✋', name: 'Verschieben', key: 'H', hint: 'Ziehen: Karte verschieben (geht immer auch mit Leertaste, Mitteltaste oder rechter Maustaste)' },
  { tool: 'brush', icon: '🖌', name: 'Terrain', key: 'B', hint: 'Ziehen: Terrain malen · [ und ]: Pinselgröße' },
  { tool: 'sprite', icon: '🌲', name: 'Sprites', key: 'S', hint: 'Klick: Sprite setzen · im Streu-Modus Ziehen: Sprites verteilen · X: Modus wechseln' },
  { tool: 'line', icon: '〰', name: 'Linien', key: 'L', hint: 'Klick: Punkt setzen · Doppelklick oder Enter: fertig · Flächen: auch freihand ziehen · Esc: abbrechen · Rück: letzten Punkt entfernen' },
  { tool: 'label', icon: 'T', name: 'Text', key: 'T', hint: 'Klick: Beschriftung setzen, danach direkt tippen' },
  { tool: 'erase', icon: '⌫', name: 'Radierer', key: 'E', hint: 'Ziehen: entfernt Sprites, Texte und Linien unter dem Ring · [ und ]: Größe' },
];

const SHORTCUTS: [string, string][] = [
  ['V H B S L T E', 'Werkzeuge: Auswählen, Verschieben, Terrain, Sprites, Linien, Text, Radierer'],
  ['Mausrad', 'Zoomen (um den Mauszeiger)'],
  ['Leertaste + Ziehen', 'Karte verschieben (auch Mitteltaste oder rechte Maustaste)'],
  ['[  ]', 'Pinselgröße verkleinern / vergrößern'],
  ['X', 'Sprites: zwischen Einzeln und Streuen wechseln'],
  ['Strg+Z / Strg+Y', 'Rückgängig / Wiederholen'],
  ['Strg+D', 'Auswahl duplizieren'],
  ['Auswahlrahmen', 'Auswählen: auf leerer Fläche ziehen, um mehrere Objekte zu wählen. Umschalt+Klick fügt hinzu oder entfernt.'],
  ['Strg+G / Strg+Umschalt+G', 'Auswahl gruppieren / Gruppe auflösen (Alt+Klick wählt ein einzelnes Gruppenmitglied)'],
  ['Strg+A', 'Alles auswählen'],
  ['Zwei Finger', 'Touch: zusammenziehen zoomt, gemeinsam ziehen verschiebt'],
  ['Entf', 'Auswahl löschen'],
  ['Pfeiltasten', 'Auswahl verschieben (Umschalt: größere Schritte), sonst Karte verschieben'],
  ['Q  E  + −', 'Auswahl drehen / skalieren'],
  ['Strg+S', 'Karte auf diesem Gerät speichern (Umschalt: unter neuem Namen)'],
  ['Strg+O', 'Meine Karten: Galerie der gespeicherten Karten'],
  ['0', 'Ganze Karte anzeigen'],
  ['Esc', 'Auswahl aufheben, Linie abbrechen, zurück zu Auswählen'],
  ['Doppelklick', 'Linie: Punkt einfügen oder löschen · Text: bearbeiten'],
  ['Linien → Fläche', 'Stadtgebiet, Hügel, Acker, Platz, Park: mit gedrückter Maustaste frei umranden. Ein ausgewähltes Stadtgebiet bietet den Stadtgenerator an.'],
];

type Attrs = Record<string, unknown>;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on')) (el as any)[k] = v; else if (k === 'class') el.className = String(v); else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) el.append(c);
  return el;
}
const $ = (id: string) => document.getElementById(id)!;

export function toast(msg: string, ms = 2600) {
  const t = h('div', { class: 'toast' }, msg); $('toasts').append(t); setTimeout(() => t.remove(), ms);
}

export function createUI(api: UIApi) {
  const { ui } = api;
  const binders: (() => void)[] = [];
  let sig = '', wantTextFocus = false;
  const ids = new WeakMap<object, number>(); let nextObj = 1;   // identity of the selected object: undo/redo replace objects with clones
  const objKey = (o: object) => { let k = ids.get(o); if (!k) { k = nextObj++; ids.set(o, k); } return k; };
  const tip = (name: string, key?: string) => key ? `${name} (${key})` : name;

  // ---------- top bar ----------
  const act = (action: string, label: string, name: string, fn: () => void, key?: string) =>
    h('button', { 'data-action': action, 'data-tip': tip(name, key), 'aria-label': name, onclick: (e: Event) => { fn(); (e.currentTarget as HTMLElement).blur(); } }, label);
  const top = $('top');
  const undoB = act('undo', '↶', 'Rückgängig', api.undo, 'Strg+Z'), redoB = act('redo', '↷', 'Wiederholen', api.redo, 'Strg+Y');
  const zoomLabel = h('span', { id: 'zoomlabel' });
  const levelBtns = (['kontinent', 'region', 'stadt'] as const).map(k =>
    h('button', { 'data-level-zoom': k, 'data-tip': 'Zoom auf ' + k[0].toUpperCase() + k.slice(1), onclick: (e: Event) => { api.zoomTo({ kontinent: 0.06, region: 0.4, stadt: 2.5 }[k]); (e.currentTarget as HTMLElement).blur(); } }, k[0].toUpperCase() + k.slice(1)));
  top.append(
    h('div', { class: 'brand' }, '🗺 Weltenkarte'),
    h('div', { class: 'grp' }, act('new', '＋ Neu', 'Neue Karte', api.newMap), act('gallery', '🗂 Meine Karten', 'Alle auf diesem Gerät gespeicherten Karten ansehen und öffnen', () => openGallery(), 'Strg+O'), act('save', '💾 Speichern', 'Auf diesem Gerät speichern (im Browser dieses Geräts)', api.save, 'Strg+S'), act('templates', '📚 Vorlagen', 'Beispielkarten und Vorlagen laden', () => openTemplates())),
    h('div', { class: 'grp' }, act('export-whole', '⬇ PNG Karte', 'Ganze Karte als PNG, alle Objekte sichtbar', () => api.exportPng(true)), act('export-view', '⬇ PNG Ansicht', 'Aktuellen Ausschnitt als PNG', () => api.exportPng(false))),
    h('div', { class: 'grp' }, undoB, redoB),
    h('div', { class: 'spacer' }),
    h('div', { class: 'grp seg' }, ...levelBtns),
    h('div', { class: 'grp' }, act('zoom-out', '−', 'Auszoomen', () => api.zoomBy(1 / 1.5)), zoomLabel, act('zoom-in', '+', 'Einzoomen', () => api.zoomBy(1.5)), act('fit', '⤢', 'Ganze Karte zeigen', api.fit, '0')),
    h('div', { class: 'grp' }, act('help', '?', 'Hilfe und Tastenkürzel', openHelp)),
  );

  // ---------- tool bar ----------
  const toolBtns = TOOLS.map(t => h('button', { 'data-tool': t.tool, 'data-tip': tip(t.name, t.key), 'aria-label': t.name, onclick: (e: Event) => { api.setTool(t.tool); (e.currentTarget as HTMLElement).blur(); } }, t.icon, h('small', {}, t.key)));
  $('tools').append(...toolBtns);

  // ---------- reusable controls ----------
  function slider(label: string, min: number, max: number, step: number, get: () => number, set: (v: number) => void, fmt: (v: number) => string) {
    const input = h('input', { type: 'range', min, max, step }) as HTMLInputElement, val = h('span', { class: 'val' });
    input.oninput = () => { set(Number(input.value)); val.textContent = fmt(Number(input.value)); };
    input.onchange = () => input.blur();
    binders.push(() => { if (document.activeElement !== input) input.value = String(get()); val.textContent = fmt(get()); });
    return h('div', { class: 'row' }, h('label', {}, label), input, val);
  }
  function chips<T extends string | number>(items: { v: T; label: string; icon?: Node; attr: string }[], isOn: (v: T) => boolean, pick: (v: T) => void) {
    const wrap = h('div', { class: 'chips' });
    for (const it of items) {
      const b = h('button', { class: 'chip', [it.attr]: String(it.v), onclick: (e: Event) => { pick(it.v); (e.currentTarget as HTMLElement).blur(); } }, ...(it.icon ? [it.icon] : []), it.label);
      binders.push(() => b.classList.toggle('on', isOn(it.v))); wrap.append(b);
    }
    return wrap;
  }
  const section = (title: string, ...kids: (Node | string)[]) => [h('h3', {}, title), ...kids];
  const note = (t: string) => h('p', { class: 'note' }, t);
  const actionsRow = () => h('div', { class: 'actions' },
    h('button', { 'data-action': 'duplicate', onclick: () => api.duplicateSel() }, 'Duplizieren'),
    h('button', { class: 'danger', 'data-action': 'delete', onclick: () => api.deleteSel() }, 'Löschen'));
  const lockRow = (o: SelObj) => h('div', { class: 'actions' },
    h('button', { 'data-action': 'lock', 'data-tip-below': 'Gesperrte Objekte lassen sich nicht mehr anklicken, verschieben oder wegradieren', onclick: () => api.lockSel() }, '🔒 Sperren'),
    ...(o.obj.group !== undefined ? [h('button', { 'data-action': 'ungroup', onclick: () => api.ungroupSel() }, 'Gruppe lösen')] : []));
  const deg = (r: number) => Math.round(((r * 180 / Math.PI + 540) % 360) - 180);
  const lineIcon = (t: LineType) => {
    const d = LINE_DEF[t], ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 34 10');
    if (isArea(t)) { const r = document.createElementNS(ns, 'rect'); r.setAttribute('x', '2'); r.setAttribute('y', '1.5'); r.setAttribute('width', '30'); r.setAttribute('height', '7'); r.setAttribute('rx', '3'); r.setAttribute('fill', d.color); r.setAttribute('fill-opacity', '.45'); r.setAttribute('stroke', d.color); r.setAttribute('stroke-width', '1.4'); if (t === 'district') r.setAttribute('stroke-dasharray', '4 2'); svg.append(r); return svg as unknown as Node; }
    const l = document.createElementNS(ns, 'line'); l.setAttribute('x1', '1'); l.setAttribute('x2', '33'); l.setAttribute('y1', '5'); l.setAttribute('y2', '5');
    l.setAttribute('stroke', d.color); l.setAttribute('stroke-width', String(Math.max(1.6, Math.min(6, d.w * 0.6)))); l.setAttribute('stroke-linecap', 'round');
    const dash: Record<string, string> = { border: '8 3 2 3', path: '1.5 4', wall: '4 2', palisade: '3 1', fence: '4 3', hedge: '1 3' }; if (dash[t]) l.setAttribute('stroke-dasharray', dash[t]);
    svg.append(l); return svg as unknown as Node;
  };
  const lineGroups = (isOn: (v: LineType) => boolean, pick: (v: LineType) => void) => (['water', 'road', 'border', 'area'] as LineGroup[]).flatMap(g => [
    h('h3', { style: 'margin:10px 0 4px;font-size:11px' }, GROUP_NAMES[g]),
    chips(LINE_DEFS.filter(d => d.group === g).map(d => ({ v: d.id, label: d.label, icon: lineIcon(d.id), attr: 'data-line' })), isOn, pick)]);
  const levelItems = (Object.keys(LABEL_LEVELS) as LabelLevel[]).map(k => ({ v: k, label: LABEL_LEVELS[k].name, attr: 'data-level' }));

  // ---------- city generator panel (shown for a selected "Stadtgebiet") ----------
  function cityPanel(): Node[] {
    const c = ui.city, sel = (id: string, items: [string, string][], get: () => string, set: (v: string) => void) => {
      const el = h('select', { 'data-prop': id }, ...items.map(([v, l]) => h('option', { value: v }, l))) as HTMLSelectElement;
      el.onchange = () => { set(el.value); el.blur(); sig = ''; }; binders.push(() => { if (document.activeElement !== el) el.value = get(); }); return el;
    };
    const kindEl = sel('city-kind', Object.entries(CITY_KINDS).map(([k, v]) => [k, v.name]), () => c.kind, v => { c.kind = v as CityKind; });
    const cultEl = sel('city-culture', Object.entries(CULTURES), () => c.culture, v => { c.culture = v as Culture; });
    const desc = h('p', { class: 'note', style: 'margin:4px 0 6px' }); binders.push(() => { desc.textContent = CITY_KINDS[c.kind].desc; });
    const name = h('input', { type: 'text', 'data-prop': 'city-name', placeholder: 'Name (leer = zufällig)', maxlength: 40 }) as HTMLInputElement;
    name.oninput = () => { c.name = name.value; }; name.onkeydown = e => { if (e.key === 'Enter') name.blur(); e.stopPropagation(); }; binders.push(() => { if (document.activeElement !== name) name.value = c.name; });
    const wall = h('input', { type: 'checkbox', 'data-prop': 'city-wall' }) as HTMLInputElement; wall.onchange = () => { c.wall = wall.checked; wall.blur(); }; binders.push(() => { wall.checked = c.wall; });
    const rep = h('input', { type: 'checkbox', 'data-prop': 'city-replace' }) as HTMLInputElement; rep.onchange = () => { c.replace = rep.checked; rep.blur(); }; binders.push(() => { rep.checked = c.replace; });
    const regen = h('button', { 'data-action': 'city-reroll', onclick: () => api.rerollCity() }, '🎲 Neu würfeln'); binders.push(() => { regen.toggleAttribute('disabled', !api.canReroll()); });
    return [h('div', { class: 'citybox' }, h('h3', { style: 'margin:0 0 6px;color:#ffd24a' }, '🏰 Stadt generieren'),
      h('div', { class: 'row' }, h('label', {}, 'Art'), kindEl), desc, h('div', { class: 'row' }, h('label', {}, 'Volk'), cultEl),
      h('div', { class: 'row' }, name),
      slider('Dichte', 50, 200, 10, () => Math.round(c.density * 100), v => { c.density = v / 100; }, v => v + ' %'),
      h('label', { class: 'layer', style: 'justify-content:flex-start' }, wall, 'Stadtmauer mit Toren'),
      h('label', { class: 'layer', style: 'justify-content:flex-start' }, rep, 'Vorhandenes in der Fläche ersetzen'),
      h('div', { class: 'actions' }, h('button', { class: 'primary', 'data-action': 'city-generate', onclick: () => api.generateCity() }, 'Stadt erzeugen'), regen),
      note('Zeichne die Fläche mit "Linien" → "Stadtgebiet" (freihand ziehen). Eine eingezeichnete Fläche "Hügel" innerhalb nimmt der Generator für die Burg. Alles ist ein Undo-Schritt und danach normal bearbeitbar.'))];
  }

  // ---------- properties panel ----------
  const props = $('props'), openGroups = new Set<string>(['Wahrzeichen und Burgen', 'Bäume und Wälder']);
  function buildProps() {
    binders.length = 0; props.replaceChildren();
    const add = (...n: (Node | string)[]) => props.append(...n);
    const sel = ui.sel;
    if (ui.tool === 'select' && ui.multi.length) {
      const n = ui.multi.length, groups = new Set(ui.multi.map(o => o.obj.group).filter(g => g !== undefined)).size;
      add(...section(`${n} Objekte ausgewählt`,
        h('div', { class: 'actions' }, h('button', { 'data-action': 'group', onclick: () => api.groupSel() }, '⛓ Gruppieren'),
          h('button', { 'data-action': 'ungroup', disabled: groups === 0, onclick: () => api.ungroupSel() }, 'Gruppe lösen')),
        h('div', { class: 'actions' }, h('button', { 'data-action': 'lock', onclick: () => api.lockSel() }, '🔒 Sperren'),
          h('button', { 'data-action': 'duplicate', onclick: () => api.duplicateSel() }, 'Duplizieren')),
        h('div', { class: 'actions' }, h('button', { class: 'danger', 'data-action': 'delete', onclick: () => api.deleteSel() }, 'Löschen')),
        note(groups ? `${groups} Gruppe${groups === 1 ? '' : 'n'} in der Auswahl: Gruppen werden immer gemeinsam bewegt, gelöscht und dupliziert. Alt+Klick wählt ein einzelnes Mitglied.` : 'Ziehen verschiebt alle gemeinsam. Mit Strg+G machst du daraus eine Gruppe, die beim nächsten Anklicken komplett gewählt wird.')));
      return;
    }
    if (ui.tool === 'select' && sel) {
      if (sel.type === 'sprite') {
        const o = sel.obj, k = spriteById(o.kind);
        const kindSel = h('select', { 'data-prop': 'kind' }, ...GROUP_ORDER.map(g => h('optgroup', { label: g }, ...SPRITES.filter(s => s.group === g).map(s => h('option', { value: s.id }, s.label))))) as HTMLSelectElement;
        kindSel.onchange = () => { api.keyEdit(() => { o.kind = kindSel.value; }); kindSel.blur(); };
        binders.push(() => { kindSel.value = o.kind; });
        add(...section('Sprite · ' + k.label,
          h('div', { class: 'row' }, h('label', {}, 'Art'), kindSel),
          slider('Drehung', -180, 180, 1, () => deg(o.rot), v => api.keyEdit(() => { o.rot = v * Math.PI / 180; }), v => v + '°'),
          slider('Größe', 10, 500, 5, () => Math.round(o.scale * 100), v => api.keyEdit(() => { o.scale = v / 100; }), v => v + ' %'),
          actionsRow(), lockRow(sel), note('Tipp: Ziehe die Griffe am Rahmen zum Drehen und Skalieren.')));
      } else if (sel.type === 'label') {
        const o = sel.obj, input = h('input', { type: 'text', 'data-prop': 'text', maxlength: 80, placeholder: 'Text' }) as HTMLInputElement;
        input.oninput = () => api.keyEdit(() => { o.text = input.value; });
        input.onkeydown = e => { if (e.key === 'Enter' || e.key === 'Escape') input.blur(); e.stopPropagation(); };
        input.onblur = () => { if (!input.value.trim()) api.deleteSel(); };
        binders.push(() => { if (document.activeElement !== input) input.value = o.text; });
        const lvl = chips(levelItems, v => o.minZoom === LABEL_LEVELS[v].minZoom && o.maxZoom === LABEL_LEVELS[v].maxZoom,
          v => api.keyEdit(() => { o.minZoom = LABEL_LEVELS[v].minZoom; o.maxZoom = LABEL_LEVELS[v].maxZoom; }));
        add(...section('Text', h('div', { class: 'row' }, input),
          h('div', { class: 'row' }, h('label', {}, 'Sichtbar'), lvl),
          slider('Größe', 8, 600, 1, () => Math.round(o.size), v => api.keyEdit(() => { o.size = v; }), v => String(v)),
          slider('Drehung', -180, 180, 1, () => deg(o.rot), v => api.keyEdit(() => { o.rot = v * Math.PI / 180; }), v => v + '°'),
          actionsRow(), lockRow(sel), note('Doppelklick auf einen Text springt in das Textfeld.')));
        if (wantTextFocus) { wantTextFocus = false; setTimeout(() => { input.focus(); input.select(); }, 0); }
      } else {
        const o = sel.obj, area = isArea(o.type);
        const typeChips = lineGroups(v => o.type === v, v => api.keyEdit(() => { if (isArea(v) === area) o.type = v; }));
        const cityBox = o.type === 'district' ? cityPanel() : [];
        add(...section(area ? 'Fläche · ' + LINE_DEF[o.type].label : 'Linie · ' + LINE_DEF[o.type].label, ...cityBox,
          h('h3', { style: 'margin:12px 0 2px' }, 'Art ändern'), note(area ? 'Flächen lassen sich nur in andere Flächen umwandeln.' : 'Linien lassen sich nur in andere Linien umwandeln.'), ...typeChips.filter((_, i) => (i < 6) === !area),
          h('div', { class: 'actions' }, h('button', { class: 'danger', 'data-action': 'delete', onclick: () => api.deleteSel() }, 'Löschen')), lockRow(sel),
          note('Punkte ziehen. Doppelklick auf die Kante fügt einen Punkt ein, Doppelklick auf einen Punkt entfernt ihn.')));
      }
      return;
    }
    switch (ui.tool) {
      case 'select': add(...section('Auswahl', note('Klicke ein Objekt an. Ziehen verschiebt es, die Griffe am Rahmen drehen und skalieren es. Auf leerer Fläche aufgezogen wählt ein Rahmen mehrere Objekte, die du mit Strg+G gruppieren kannst. Strg+D dupliziert.'))); break;
      case 'pan': add(...section('Verschieben', note('Ziehen verschiebt die Karte. Mausrad zoomt. Mit gedrückter Leertaste, Mitteltaste oder rechter Maustaste verschiebst du in jedem Werkzeug.'))); break;
      case 'brush': add(...section('Terrain',
        chips([1, 2, 3, 4, 5, 6, 0].map(i => ({ v: i, label: i === 0 ? 'Meer (radiert)' : TERRAIN_NAMES[i], icon: h('i', { style: `background:${TERRAIN_SWATCH[i]}` }), attr: 'data-terrain' })), v => ui.terrain === v, v => { ui.terrain = v; }),
        slider('Größe', 4, 300, 1, () => Math.round(ui.radiusPx), v => { ui.radiusPx = v; }, v => v + ' px'),
        (() => {
          const cb = h('input', { type: 'checkbox', 'data-prop': 'autofill' }) as HTMLInputElement;
          cb.onchange = () => { ui.autofill = cb.checked; cb.blur(); };
          binders.push(() => { cb.checked = ui.autofill; });
          return h('label', { class: 'layer', style: 'margin-top:10px;justify-content:flex-start' }, cb, 'Passende Sprites mitmalen');
        })(),
        h('div', { class: 'row', style: 'margin-top:4px' }, h('label', {}, 'Waldart'), chips(Object.entries(FOREST_KINDS).map(([k, l]) => ({ v: k as ForestKind, label: l, attr: 'data-forest' })), v => ui.forest === v, v => { ui.forest = v; })),
        note('Mit "Sprites mitmalen" setzt der Pinsel dicht stehende, spitze Tannen auf Wald, Berge auf Gebirge, Dünen und Kakteen auf Wüste, Schneetannen auf Schnee und Schilf auf Sumpf. Für die Fernsicht kommen große Waldflächen-Symbole dazu. Alles zusammen ist ein Undo-Schritt.'),
        note('Die Größe gilt am Bildschirm, nicht in der Welt: heranzoomen = feiner malen. Tasten [ und ] ändern sie.'))); break;
      case 'sprite': {
        const mode = chips([{ v: 'single', label: 'Einzeln', attr: 'data-mode' }, { v: 'scatter', label: 'Streuen', attr: 'data-mode' }], v => (v === 'scatter') === ui.scatter, v => { ui.scatter = v === 'scatter'; });
        const search = h('input', { type: 'text', 'data-prop': 'sprite-search', placeholder: '🔍 Sprite suchen (z. B. Tanne, Drache, Haus)', value: ui.spriteQuery }) as HTMLInputElement;
        const pal = h('div', { id: 'palette' });
        const btn = (id: string) => { const k = spriteById(id); return h('button', { 'data-kind': id, 'data-tip': k.label, 'aria-label': k.label, onclick: (e: Event) => { ui.kind = id; (e.currentTarget as HTMLElement).blur(); } }, h('img', { src: k.img.src, alt: k.label, loading: 'lazy' })); };
        const fill = () => {
          const q = ui.spriteQuery.trim().toLowerCase(); pal.replaceChildren();
          if (q) { const hit = SPRITES.filter(k => (k.label + ' ' + k.id + ' ' + k.group).toLowerCase().includes(q)); pal.append(hit.length ? h('div', { class: 'grid' }, ...hit.map(k => btn(k.id))) : note('Nichts gefunden.')); return; }
          for (const g of GROUP_ORDER) { const list = SPRITES.filter(k => k.group === g); if (!list.length) continue;
            pal.append(h('details', { open: openGroups.has(g) || undefined, 'data-group': g, ontoggle: (e: Event) => { const d = e.currentTarget as HTMLDetailsElement; d.open ? openGroups.add(g) : openGroups.delete(g); } }, h('summary', {}, `${g} (${list.length})`), h('div', { class: 'grid' }, ...list.map(k => btn(k.id))))); }
        };
        search.oninput = () => { ui.spriteQuery = search.value; fill(); }; search.onkeydown = e => { if (e.key === 'Escape') search.blur(); e.stopPropagation(); };
        fill();
        binders.push(() => { pal.querySelectorAll<HTMLElement>('button[data-kind]').forEach(b => b.classList.toggle('on', b.dataset.kind === ui.kind)); });
        add(...section('Sprites', mode,
          ...(ui.scatter ? [slider('Streu-Größe', 6, 300, 1, () => Math.round(ui.radiusPx), v => { ui.radiusPx = v; }, v => v + ' px'),
            slider('Dichte', 20, 300, 10, () => Math.round(ui.density * 100), v => { ui.density = v / 100; }, v => v + ' %')] : []),
          h('div', { class: 'row', style: 'margin-top:8px' }, search), pal,
          note('Sprites erscheinen nur in ihrer Zoomstufe: Berge weit draußen, Häuser erst in der Stadt. Drachen streust du am besten über Gebirge.'))); break;
      }
      case 'line': add(...section('Linien und Flächen', ...lineGroups(v => ui.lineType === v, v => { ui.lineType = v; if (ui.draft && isArea(ui.draft.type) !== isArea(v)) ui.draft = null; }),
        note('Klick setzt Punkte, Doppelklick oder Enter beendet die Linie, Esc bricht ab. Flächen (Stadtgebiet, Hügel, Acker, Platz, Park) zeichnest du auch frei: Maustaste gedrückt halten und umranden. Danach lässt sich alles mit dem Auswahlwerkzeug bearbeiten; ein Stadtgebiet bekommt dort den Stadtgenerator.'))); break;
      case 'label': add(...section('Text', chips(levelItems, v => ui.level === v, v => { ui.level = v; }),
        note('Die Stufe bestimmt Größe und Zoombereich: "Kontinent" ist groß und nur weit draußen sichtbar, "Ort" klein und nur nah dran. Klicke auf die Karte und tippe den Text.'))); break;
      case 'erase': add(...section('Radierer', slider('Größe', 6, 300, 1, () => Math.round(ui.radiusPx), v => { ui.radiusPx = v; }, v => v + ' px'),
        note('Entfernt Sprites, Texte und Linien unter dem Ring. Terrain radierst du mit dem Terrain-Pinsel und "Meer".'))); break;
    }
  }

  // ---------- layers ----------
  const layersEl = $('layers');
  layersEl.append(h('h3', {}, 'Ebenen'));
  const lockBtns: [HTMLButtonElement, 'terrain' | 'lines' | 'sprites' | 'labels'][] = [];
  for (const [k, label] of [['terrain', 'Terrain'], ['lines', 'Linien'], ['sprites', 'Sprites'], ['labels', 'Texte']] as const) {
    const cb = h('input', { type: 'checkbox', 'data-layer': k, checked: true }) as HTMLInputElement;
    cb.onchange = () => { ui.layers[k] = cb.checked; if (!cb.checked) { ui.sel = null; ui.multi = []; } cb.blur(); };
    const lk = h('button', { class: 'lockb', 'data-lock': k, 'data-tip-below': 'Ebene sperren: nichts darin lässt sich auswählen, verschieben, setzen oder radieren', 'aria-label': label + ' sperren',
      onclick: (e: Event) => { ui.locks[k] = !ui.locks[k]; if (ui.locks[k]) { ui.sel = null; ui.multi = []; } (e.currentTarget as HTMLElement).blur(); } }, '🔓') as HTMLButtonElement;
    lockBtns.push([lk, k]);
    layersEl.append(h('div', { class: 'layer' }, h('label', { class: 'lyl' }, cb, label), lk));
    if (k === 'terrain') {   // background ornaments: part of the terrain, no lock
      const dc = h('input', { type: 'checkbox', 'data-layer': 'decor', checked: true }) as HTMLInputElement;
      dc.onchange = () => { ui.layers.decor = dc.checked; dc.blur(); };
      layersEl.append(h('div', { class: 'layer sub' }, h('label', { class: 'lyl', title: 'Gras, Blumen, Felsen, Sandriffel, Wellen und mehr im Hintergrund. Dieselben Motive gibt es als Sprites in der Gruppe Verzierungen.' }, dc, 'Verzierungen')));
    }
  }
  const unlockRow = h('div', { class: 'actions', style: 'display:none' });
  const unlockBtn = h('button', { 'data-action': 'unlock-all', onclick: () => api.unlockAll() }, 'Alle entsperren'); unlockRow.append(unlockBtn); layersEl.append(unlockRow);
  const lod = h('input', { type: 'checkbox', 'data-layer': 'lod', checked: true }) as HTMLInputElement;
  lod.onchange = () => { ui.lod = lod.checked; lod.blur(); };
  layersEl.append(h('label', { class: 'layer', style: 'margin-top:8px;justify-content:flex-start' }, lod, 'Nach Zoomstufe ein-/ausblenden'),
    note('Ausschalten zeigt alle Objekte in jeder Zoomstufe.'));

  // ---------- map frame ----------
  layersEl.append(h('h3', { style: 'margin-top:14px' }, 'Kartenrahmen'));
  const frameBtn = h('button', { 'data-action': 'frame', 'data-tip-below': 'Pergament-Rahmen mit Zierleiste, Eckornamenten und Titelband um die ganze Karte', onclick: () => api.toggleFrame() }, 'Rahmen hinzufügen');
  const frameTitle = h('input', { type: 'text', 'data-prop': 'frame-title', placeholder: 'Titel der Karte', maxlength: 60 }) as HTMLInputElement;
  frameTitle.oninput = () => api.setFrameTitle(frameTitle.value); frameTitle.onkeydown = e => { if (e.key === 'Enter' || e.key === 'Escape') frameTitle.blur(); e.stopPropagation(); };
  layersEl.append(h('div', { class: 'row' }, frameTitle), h('div', { class: 'actions' }, frameBtn));

  // ---------- templates ----------
  const tplDlg = $('templates') as HTMLDialogElement;
  function openTemplates() {
    tplDlg.replaceChildren(h('h3', { style: 'margin-top:0' }, 'Vorlagen'),
      h('p', { class: 'note', style: 'color:var(--mute);margin-top:0' }, 'Fertige Karten zum Ausprobieren und Weiterbauen. Sie ersetzen die aktuelle Karte (Undo geht danach nicht mehr).'),
      ...TEMPLATES.map(t => h('button', { class: 'tpl', 'data-template': t.id, onclick: () => { tplDlg.close(); api.loadTemplate(t.id); } }, h('b', {}, t.name), h('span', {}, t.desc))),
      h('div', { class: 'actions' }, h('button', { onclick: () => tplDlg.close() }, 'Abbrechen')));
    tplDlg.showModal();
  }

  // ---------- gallery of saved maps ----------
  const galDlg = $('gallery') as HTMLDialogElement;
  const fmtDate = (t: number) => new Date(t).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
  const fmtSize = (b: number) => b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';
  async function openGallery() {
    if (!galDlg.open) galDlg.showModal();
    let maps: MapMeta[] = [];
    try { maps = await api.listMaps(); } catch { /* unavailable storage: show empty list */ }
    const cur = api.current().id;
    const card = (m: MapMeta) => h('div', { class: 'mapcard' + (m.id === cur ? ' cur' : ''), 'data-map': m.id },
      h('button', { class: 'thumb', 'data-open-map': m.id, 'aria-label': `${m.name} öffnen`, onclick: async () => { if (await api.openSaved(m.id)) galDlg.close(); } }, h('img', { src: m.thumb, alt: '' })),
      h('div', { class: 'mi' }, h('b', {}, m.name, m.id === cur ? ' (geöffnet)' : ''), h('span', {}, `${fmtDate(m.updated)} · ${fmtSize(m.bytes)}`), h('span', {}, `${m.sprites} Sprites · ${m.lines} Linien · ${m.labels} Texte`)),
      h('div', { class: 'ma' },
        h('button', { onclick: async () => { if (await api.openSaved(m.id)) galDlg.close(); } }, 'Öffnen'),
        h('button', { 'data-rename-map': m.id, onclick: async () => { const n = prompt('Neuer Name:', m.name); if (n && n.trim()) { await api.renameSaved(m.id, n.trim().slice(0, 80)); void openGallery(); } } }, 'Umbenennen'),
        h('button', { onclick: () => void api.exportSaved(m.id) }, 'Exportieren'),
        h('button', { class: 'danger', 'data-delete-map': m.id, onclick: async () => { if (confirm(`"${m.name}" endgültig von diesem Gerät löschen?`)) { await api.deleteSaved(m.id); api.forgetCurrent(m.id); void openGallery(); } } }, 'Löschen')));
    galDlg.replaceChildren(h('h3', { style: 'margin-top:0' }, 'Meine Karten'),
      h('p', { class: 'note', style: 'color:var(--mute);margin-top:0' }, 'Diese Karten sind in diesem Browser auf diesem Gerät gespeichert. Sie werden nicht hochgeladen. Wenn du die Browserdaten löschst, sind sie weg: sichere wichtige Karten mit "Exportieren".'),
      maps.length ? h('div', { class: 'mapgrid' }, ...maps.map(card)) : h('p', { class: 'note empty' }, 'Noch keine Karte gespeichert. Mit "Speichern" (Strg+S) erscheint sie hier.'),
      h('div', { class: 'actions' },
        h('button', { 'data-action': 'save-now', onclick: async () => { await api.save(); void openGallery(); } }, '💾 Aktuelle Karte speichern'),
        h('button', { 'data-action': 'save-as', onclick: async () => { await api.saveAs(); void openGallery(); } }, 'Speichern unter …'),
        h('button', { onclick: () => void api.exportSaved(null) }, 'Aktuelle als Datei'),
        h('button', { onclick: () => { galDlg.close(); api.open(); } }, 'Datei importieren')),
      h('div', { class: 'actions' }, h('button', { onclick: () => galDlg.close() }, 'Schließen')));
  }

  // ---------- help ----------
  const help = $('help') as HTMLDialogElement;
  function openHelp() {
    help.replaceChildren(h('h3', { style: 'margin-top:0' }, 'Bedienung'),
      h('table', {}, ...SHORTCUTS.map(([k, d]) => h('tr', {}, h('td', {}, k), h('td', {}, d)))),
      h('p', { class: 'note', style: 'color:var(--mute)' }, 'Die Karte wird automatisch im Browser gesichert (IndexedDB, auch große Karten). Mit "Speichern" legst du sie zusätzlich unter einem Namen in "Meine Karten" ab (nur auf diesem Gerät, in diesem Browser), mit "PNG Karte" ein großes Bild mit allen Objekten.'),
      h('div', { class: 'actions' }, h('button', { onclick: () => help.close() }, 'Schließen')));
    help.showModal();
  }

  // ---------- first-run card ----------
  function showIntro(host: HTMLElement) {
    if (localStorage.getItem('dnd-map-creator:intro')) return;
    const close = () => { card.remove(); try { localStorage.setItem('dnd-map-creator:intro', '1'); } catch { /* ignore */ } };
    const card = h('div', { id: 'intro' }, h('h4', {}, 'Willkommen im Karteneditor'),
      h('ol', {}, h('li', {}, h('b', {}, 'Terrain'), ' wählen (B) und Land auf das Wasser malen.'), h('li', {}, h('b', {}, 'Sprites'), ' (S) setzen oder streuen: Wälder, Berge, Städte.'),
        h('li', {}, h('b', {}, 'Mausrad'), ' zoomt: Kontinent, Region, Stadt. Je nach Zoom erscheinen andere Objekte.'), h('li', {}, h('b', {}, 'Linien'), ' (L) für Flüsse und Straßen, ', h('b', {}, 'Text'), ' (T) für Namen.')),
      h('div', { class: 'actions' }, h('button', { onclick: close }, 'Los geht\'s'), h('button', { 'data-action': 'intro-templates', onclick: () => { close(); openTemplates(); } }, 'Vorlage laden'), h('button', { onclick: () => { close(); openHelp(); } }, 'Tastenkürzel')));
    host.append(card);
    host.addEventListener('pointerdown', close, { once: true, capture: true });
  }

  // ---------- per-frame sync ----------
  const hint = $('hint'), coords = $('coords');
  function levelOf(z: number) { return z < 0.15 ? 'kontinent' : z < 1 ? 'region' : 'stadt'; }
  function sync() {
    const s = ui.sel, next = `${ui.tool}|${ui.scatter}|${s ? s.type + objKey(s.obj) + (s.obj.group ?? '') : ''}|${ui.multi.map(o => objKey(o.obj)).join(',')}`;
    if (next !== sig) { sig = next; buildProps(); }
    for (const b of binders) b();
    undoB.disabled = !api.canUndo(); redoB.disabled = !api.canRedo();
    frameBtn.textContent = api.hasFrame() ? 'Rahmen entfernen' : 'Rahmen hinzufügen'; if (document.activeElement !== frameTitle && frameTitle.value !== api.frameTitle()) frameTitle.value = api.frameTitle();
    for (const [b, k] of lockBtns) { b.textContent = ui.locks[k] ? '🔒' : '🔓'; b.classList.toggle('on', ui.locks[k]); }
    const lc = api.lockedCount(); unlockRow.style.display = lc ? '' : 'none'; unlockBtn.textContent = `Alle entsperren (${lc} gesperrt)`;
    toolBtns.forEach(b => b.classList.toggle('on', b.dataset.tool === ui.tool));
    const z = api.zoom(), lv = levelOf(z);
    levelBtns.forEach(b => b.classList.toggle('on', b.dataset.levelZoom === lv));
    zoomLabel.textContent = Math.round(z * 100) + ' %';
    const t = TOOLS.find(x => x.tool === ui.tool)!;
    const msg = ui.draft ? TOOLS[4].hint : ui.tool === 'sprite' && ui.scatter ? 'Ziehen: Sprites streuen · X: Modus wechseln' : t.hint;
    if (hint.textContent !== msg) hint.textContent = msg;
    const c = ui.cursor ? `x ${Math.round(ui.cursor[0])} · y ${Math.round(ui.cursor[1])} · ` : '';
    const ct = c + lv[0].toUpperCase() + lv.slice(1) + ' · ' + doc_counts();
    if (coords.textContent !== ct) coords.textContent = ct;
  }
  const doc_counts = () => `${api.doc.sprites.length} Sprites · ${api.doc.lines.length} Linien · ${api.doc.labels.length} Texte`;

  return { sync, toast, openHelp, openTemplates, openGallery, showIntro, requestTextFocus() { wantTextFocus = true; sig = ''; } };
}
