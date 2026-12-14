// End-to-end test. Needs `playwright` (npm i --no-save playwright) and a running dev server:
//   npm run dev   (in another terminal)   then   node tests/e2e.cjs
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const URL = process.env.BASE_URL || 'http://localhost:5173/';
const OUT = process.env.OUT_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'map-e2e-'));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const OX = 56, OY = 46;                                   // canvas origin in the 1400x850 viewport
const P = (x, y) => [OX + x, OY + y];

(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1400, height: 850 }, acceptDownloads: true });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  p.on('dialog', d => d.accept());
  await p.goto(URL); await p.waitForTimeout(600);
  const S = () => p.evaluate(() => ({ s: __map.doc.sprites.length, l: __map.doc.lines.length, t: __map.doc.labels.length, z: __map.cam.zoom,
    land: [...__map.doc.terrain.chunks.values()].reduce((n, ch) => n + ch.data.filter(v => v).length, 0) }));
  const stroke = async pts => { await p.mouse.move(...pts[0].map((v, i) => v + (i ? OY : OX))); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(...P(...q), { steps: 8 }); await p.mouse.up(); };
  const click = (x, y) => p.mouse.click(...P(x, y));
  const kind = async id => {   // palette groups are collapsible: search first (retry once: the panel can rebuild while typing)
    for (let t = 0; t < 3; t++) {
      await p.fill('[data-prop=sprite-search]', id); await frame();
      if (await p.locator(`[data-kind="${id}"]`).count()) break; await p.waitForTimeout(300);
    }
    await p.click(`[data-kind="${id}"]`);
  };
  const frame = () => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const tool = async t => { await p.click(`button[data-tool=${t}]`); await frame(); };
  const activeTool = () => p.evaluate(() => __map.ui.tool);
  const toastText = () => p.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent).join('|'));

  // ---- first impression ----
  ok(await p.locator('#intro').count() === 1, 'welcome card shown on first visit');
  ok(await activeTool() === 'select', 'default tool is Auswählen');
  await click(500, 400); ok(await p.locator('#intro').count() === 0, 'welcome card closes on first click');
  ok(await p.locator('button[data-tool]').count() === 7, 'seven tools in the left toolbar');
  ok((await p.locator('button[data-tool=brush]').getAttribute('data-tip')).includes('(B)'), 'tooltips show shortcut');

  // ---- keyboard tool switching and panels ----
  for (const [k, t] of [['b', 'brush'], ['s', 'sprite'], ['l', 'line'], ['t', 'label'], ['e', 'erase'], ['h', 'pan'], ['v', 'select']]) { await p.keyboard.press(k); ok(await activeTool() === t, `key ${k} -> ${t}`); }
  await p.keyboard.press('b'); await frame(); ok(await p.locator('button[data-tool=brush].on').count() === 1, 'active tool highlighted');
  ok(await p.locator('[data-terrain]').count() === 7, 'terrain palette visible for brush (Meer + 6 Typen)');

  // ---- zoom ----
  await p.mouse.move(...P(500, 400)); const z0 = (await S()).z; await p.mouse.wheel(0, -300); await p.waitForTimeout(80);
  const z1 = (await S()).z; ok(z1 > z0 && z1 / z0 < 2, `stepless zoom ${z0.toFixed(3)} -> ${z1.toFixed(3)}`);
  await p.waitForTimeout(700); const z2 = (await S()).z; ok(z2 / z0 > 1.45 && z2 / z0 < 1.7, `wheel zoom glides to its target (${(z2 / z0).toFixed(2)}x)`);
  const fade = await p.evaluate(async () => { const { fadeAlpha } = await import('/src/render.ts'); return [fadeAlpha(0.9, 99, 0.6), fadeAlpha(0.9, 99, 0.9), fadeAlpha(0.9, 99, 1.4), fadeAlpha(0, 3, 1), fadeAlpha(0, 3, 3), fadeAlpha(0, 3, 5)]; });
  ok(fade[0] < 0.02 && Math.abs(fade[1] - 0.5) < 0.02 && fade[2] > 0.98 && fade[3] > 0.98 && Math.abs(fade[4] - 0.5) < 0.02 && fade[5] < 0.02, `objects fade in and out smoothly ${fade.map(v => v.toFixed(2)).join(' ')}`);
  for (let i = 0; i < 5; i++) await p.mouse.wheel(0, -200);
  await p.click('[data-level-zoom=kontinent]'); await p.waitForTimeout(450);
  ok(Math.abs((await S()).z - 0.06) < 0.002, 'level button zooms to Kontinent'); ok(await p.locator('[data-level-zoom=kontinent].on').count() === 1, 'level segment highlights');
  await p.click('[data-level-zoom=region]'); await p.waitForTimeout(450);
  ok(Math.abs((await S()).z - 0.4) < 0.01, 'level button zooms to Region');
  await p.click('[data-action=zoom-in]'); await p.waitForTimeout(450); ok(Math.abs((await S()).z - 0.6) < 0.02, 'zoom + button');

  // ---- terrain + undo/redo (keys and buttons) ----
  await p.click('[data-level-zoom=region]'); await p.waitForTimeout(450);
  await stroke([[250, 250], [600, 200], [850, 300], [800, 560], [500, 600], [280, 450], [250, 250]]);
  const t1 = await S(); ok(t1.land > 100, `terrain painted (${t1.land} cells)`);
  await p.waitForFunction(() => !document.querySelector('[data-action=undo]').disabled, null, { timeout: 8000 }).catch(() => {}); ok(await p.locator('[data-action=undo]').isEnabled(), 'undo button enabled');
  await p.keyboard.press('Control+z'); ok((await S()).land === 0, 'Ctrl+Z removes whole stroke'); await frame();
  ok(await p.locator('[data-action=redo]').isEnabled(), 'redo button enabled');
  await p.click('[data-action=redo]'); ok((await S()).land === t1.land, 'redo button restores stroke');
  await p.click('[data-terrain="2"]'); await stroke([[400, 300], [650, 290]]);
  await p.click('[data-terrain="3"]'); await stroke([[700, 440], [780, 500]]); await p.click('[data-terrain="1"]');
  const r0 = await p.evaluate(() => __map.ui.radiusPx); await p.keyboard.press(']'); ok(await p.evaluate(() => __map.ui.radiusPx) > r0, '] enlarges brush'); await p.keyboard.press('[');

  // ---- sprites: palette, ghost, scatter ----
  await p.keyboard.press('s'); await frame(); ok(await p.evaluate(() => __map.SPRITES.length) === 234, 'manifest holds 234 sprites');
  ok(await p.locator('#palette details').count() >= 10, 'sprite palette is grouped into collapsible sections');
  await p.fill('[data-prop=sprite-search]', 'zauber'); await frame(); ok(await p.locator('[data-kind=laden_zaubershop]').count() === 1, 'palette search finds the wizard shop');
  await p.fill('[data-prop=sprite-search]', 'mountain'); await frame(); ok(await p.locator('[data-kind=mountain] img').count() === 1, 'mountain sprite in palette');
  await p.click('[data-mode=scatter]'); ok(await p.evaluate(() => __map.ui.scatter), 'scatter mode via panel');
  await kind('crag'); await stroke([[700, 440], [780, 500]]);
  await kind('pine'); await stroke([[400, 300], [650, 290]]);
  const a = await S(); ok(a.s > 10, `scattered ${a.s} sprites`);
  await p.keyboard.press('x'); ok(!(await p.evaluate(() => __map.ui.scatter)), 'X toggles scatter off');
  await kind('castle'); await click(500, 470); ok((await S()).s === a.s + 1, 'single click places a sprite');
  await kind('house'); await click(560, 500);

  // ---- select: hover, panel, handles, nudge, duplicate, delete ----
  await p.keyboard.press('v'); await p.mouse.move(...P(500, 470)); await p.waitForTimeout(80);
  ok(await p.evaluate(() => !!__map.ui.hover), 'hover highlights object under cursor');
  await click(500, 470); await frame();
  ok(await p.evaluate(() => __map.ui.sel && __map.ui.sel.type === 'sprite'), 'castle selected');
  ok(await p.locator('[data-prop=kind]').count() === 1, 'properties panel shows sprite');
  const rot = p.locator('#props input[type=range] >> nth=0'); await rot.fill('45'); await p.waitForTimeout(50);
  ok(Math.abs(await p.evaluate(() => __map.ui.sel.obj.rot) - Math.PI / 4) < 0.02, 'rotation slider sets 45°');
  const h = await p.evaluate(() => __map.handles()); const sc0 = await p.evaluate(() => __map.ui.sel.obj.scale);
  await p.mouse.move(...h.scale); await p.mouse.down(); await p.mouse.move(h.scale[0] + 60, h.scale[1] + 60, { steps: 6 }); await p.mouse.up();
  ok(await p.evaluate(() => __map.ui.sel.obj.scale) > sc0 * 1.2, 'scale handle enlarges sprite');
  const h2 = await p.evaluate(() => __map.handles()); const r1 = await p.evaluate(() => __map.ui.sel.obj.rot);
  await p.mouse.move(...h2.rotate); await p.mouse.down(); await p.mouse.move(h2.rotate[0] + 120, h2.rotate[1] + 60, { steps: 6 }); await p.mouse.up();
  ok(Math.abs(await p.evaluate(() => __map.ui.sel.obj.rot) - r1) > 0.2, 'rotate handle turns sprite');
  await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await p.waitForTimeout(50);
  await click(500, 470); const x0 = await p.evaluate(() => __map.ui.sel.obj.x); await p.keyboard.press('Shift+ArrowRight');
  ok(await p.evaluate(() => __map.ui.sel.obj.x) > x0, 'arrow keys nudge selection');
  const n1 = (await S()).s; await p.keyboard.press('Control+d'); ok((await S()).s === n1 + 1, 'Ctrl+D duplicates');
  await p.click('[data-action=delete]'); ok((await S()).s === n1, 'Löschen button removes selection');
  await p.keyboard.press('Control+z'); ok((await S()).s === n1 + 1, 'undo delete');
  await click(500, 470); await p.keyboard.press('Delete'); ok((await S()).s === n1, 'Entf removes selection'); await p.keyboard.press('Control+z');
  await p.keyboard.press('Escape'); ok(await p.evaluate(() => !__map.ui.sel), 'Esc deselects');

  // ---- eraser ----
  await p.keyboard.press('s'); await p.click('[data-mode=scatter]'); await kind('tree'); await stroke([[250, 580], [450, 580]]); await p.keyboard.press('x');
  const before = (await S()).s; await p.keyboard.press('e'); await stroke([[240, 580], [460, 580]]);
  ok((await S()).s < before - 3, `eraser removed ${before - (await S()).s} sprites`);
  await p.keyboard.press('Control+z'); ok((await S()).s === before, 'eraser stroke is one undo step');

  // ---- lines ----
  await p.keyboard.press('l'); await p.click('[data-line=river]');
  for (const q of [[450, 250], [510, 350], [470, 450]]) await click(...q);
  ok(await p.evaluate(() => !!__map.ui.draft), 'draft line in progress'); await p.mouse.dblclick(...P(550, 550));
  ok((await S()).l === 1, 'river created by double click'); ok(await p.evaluate(() => __map.doc.lines[0].pts.length) === 4, 'river has 4 points');
  await p.keyboard.press('v'); await click(510, 350); await frame();
  ok(await p.evaluate(() => __map.ui.sel && __map.ui.sel.type === 'line'), 'line selectable'); ok(await p.locator('[data-line=road]').count() === 1, 'line properties panel');
  const px = await p.evaluate(() => __map.doc.lines[0].pts[1][0]);
  await p.mouse.move(...P(510, 350)); await p.mouse.down(); await p.mouse.move(...P(570, 370), { steps: 5 }); await p.mouse.up();
  ok(await p.evaluate(() => __map.doc.lines[0].pts[1][0]) !== px, 'vertex dragged'); await p.keyboard.press('Control+z');
  await click(510, 350); await frame(); await p.mouse.dblclick(...P(490, 400)); ok(await p.evaluate(() => __map.doc.lines[0].pts.length) === 5, 'double click on line inserts vertex');
  await p.mouse.dblclick(...P(470, 450)); ok(await p.evaluate(() => __map.doc.lines[0].pts.length) === 4, 'double click on vertex removes it');
  await frame(); await p.click('[data-line=road]'); ok(await p.evaluate(() => __map.doc.lines[0].type) === 'road', 'line type changed in panel');
  await p.click('[data-line=river]');
  await p.keyboard.press('l'); await p.click('[data-line=road]'); for (const q of [[300, 600], [550, 560], [780, 620]]) await click(...q); await p.keyboard.press('Enter');
  await p.click('[data-line=border]'); for (const q of [[260, 240], [830, 280], [820, 590]]) await click(...q); await p.keyboard.press('Enter');
  ok((await S()).l === 3, 'river + road + border');
  await p.keyboard.press('l'); await click(100, 100); await click(150, 120); await p.keyboard.press('Escape'); ok((await S()).l === 3, 'Esc cancels a line in progress');

  // ---- text: placed, typed into at once, no dialog ----
  await p.keyboard.press('t'); await p.click('[data-level=region]'); await click(520, 330);
  ok((await S()).t === 1, 'label created'); ok(await activeTool() === 'select', 'back to Auswählen after placing text'); await p.waitForTimeout(150);
  await p.keyboard.type('Eldoria'); ok(await p.evaluate(() => __map.doc.labels[0].text) === 'Eldoria', 'text typed straight into the new label');
  await p.keyboard.press('Enter'); await p.waitForTimeout(700);
  const tsz = p.locator('#props input[type=range] >> nth=0'); await tsz.fill('160'); ok(await p.evaluate(() => __map.doc.labels[0].size) === 160, 'label size slider');
  await p.keyboard.press('Escape'); await click(520, 330); await p.mouse.dblclick(...P(520, 330)); await p.waitForFunction(() => document.activeElement && document.activeElement.dataset && document.activeElement.dataset.prop === 'text');
  await p.keyboard.press('Control+a'); await p.keyboard.type('Eldoria-Reich'); await p.keyboard.press('Enter');
  ok(await p.evaluate(() => __map.doc.labels[0].text) === 'Eldoria-Reich', 'double click edits label text');
  await p.waitForTimeout(700); await p.screenshot({ path: path.join(OUT, 'region.png') });

  // ---- layers and zoom-dependent visibility ----
  await p.keyboard.press('Escape'); await p.uncheck('[data-layer=sprites]'); await click(500, 470);
  ok(await p.evaluate(() => !__map.ui.sel), 'hidden layer is not selectable'); await p.check('[data-layer=sprites]');
  await p.uncheck('[data-layer=lod]'); await p.click('[data-level-zoom=kontinent]'); await p.waitForTimeout(450);
  await p.screenshot({ path: path.join(OUT, 'continent-all.png') }); await p.check('[data-layer=lod]');

  // ---- right-drag pans, 0 fits ----
  await p.click('[data-level-zoom=region]'); await p.waitForTimeout(450);
  const cx0 = await p.evaluate(() => __map.cam.x); await p.mouse.move(...P(300, 300)); await p.mouse.down({ button: 'right' }); await p.mouse.move(...P(400, 300), { steps: 5 }); await p.mouse.up({ button: 'right' });
  ok(await p.evaluate(() => __map.cam.x) < cx0, 'right mouse button pans');
  await p.keyboard.press('0'); await p.waitForTimeout(600); ok((await S()).z > 0.2, 'key 0 fits the map');
  await p.keyboard.press('?'); ok(await p.locator('dialog[open]').count() === 1, '? opens help'); await p.keyboard.press('Escape'); ok(await p.locator('dialog[open]').count() === 0, 'Esc closes help');

  // ---- city zoom screenshot ----
  await p.click('[data-level-zoom=stadt]'); await p.waitForTimeout(450); await p.screenshot({ path: path.join(OUT, 'city.png') });

  // ---- autosave survives a reload ----
  await p.waitForTimeout(1500); const snap = await S();
  ok(await p.evaluate(() => new Promise(res => { const r = indexedDB.open('dnd-map-creator', 1); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('autosave'); q.onsuccess = () => res(typeof q.result === 'string' && q.result.length > 100); q.onerror = () => res(false); }; r.onerror = () => res(false); })), 'autosave written to IndexedDB');
  await p.reload(); await p.waitForTimeout(700);
  const rs = await S(); ok(rs.s === snap.s && rs.l === snap.l && rs.t === snap.t && rs.land === snap.land, 'session restored after reload'); ok((await toastText()).includes('wiederhergestellt'), 'restore toast');
  ok(await p.locator('#intro').count() === 0, 'welcome card not shown again');

  // ---- whole-map export draws everything and is large ----
  await p.click('[data-level-zoom=region]'); await p.waitForTimeout(450);
  const probe = await p.evaluate(() => {
    const house = __map.doc.sprites.find(x => x.kind === 'house'); const r = __map.renderWhole();
    const px = Math.round((house.x - r.cx) * r.z + r.c.width / 2), py = Math.round((house.y - r.cy) * r.z + r.c.height / 2);
    const d = r.c.getContext('2d').getImageData(px, py, 1, 1).data; return { w: r.c.width, h: r.c.height, z: r.z, rgb: [d[0], d[1], d[2]], sea: __map.SEA, hidden: __map.cam.zoom < 1.2 };
  });
  ok(probe.w >= 2000 && probe.w * probe.h <= 50e6 && probe.w <= 8192, `export size ${probe.w}x${probe.h} (zoom ${probe.z.toFixed(2)})`);
  ok(probe.hidden && !(probe.rgb[0] === probe.sea[0] && probe.rgb[1] === probe.sea[1] && probe.rgb[2] === probe.sea[2]), 'export shows object hidden at current zoom ' + probe.rgb);

  // ---- big brush stays responsive ----
  await p.evaluate(() => { __map.cam.zoom = 0.06; __map.cam.x = 8192; __map.cam.y = 8192; __map.ui.radiusPx = 200; });
  await p.keyboard.press('b'); await p.click('[data-terrain="1"]'); const t0 = Date.now(); await stroke([[200, 300], [900, 300], [900, 650], [200, 650]]); await p.waitForTimeout(400);
  const dt = Date.now() - t0; ok(dt < 6000, `large brush stroke took ${dt} ms`); await p.screenshot({ path: path.join(OUT, 'bigbrush.png') });
  await p.keyboard.press('Control+z'); await p.evaluate(() => { __map.ui.radiusPx = 40; });
  await p.click('[data-action=fit]'); await p.waitForTimeout(600);

  // ---- save -> new -> open round-trip ----
  const beforeObj = await p.evaluate(() => JSON.stringify([__map.doc.sprites, __map.doc.lines, __map.doc.labels])); const landBefore = (await S()).land;
  await p.click('[data-action=save]'); await p.waitForTimeout(600); ok((await toastText()).includes('auf diesem Gerät gespeichert'), 'save toast (stored on this device)');
  await p.click('[data-action=gallery]'); await p.waitForSelector('.mapcard'); ok(await p.locator('.mapcard').count() === 1 && await p.locator('.mapcard img').getAttribute('src').then(v => v.startsWith('data:image')), 'gallery shows the saved map with a thumbnail');
  await p.screenshot({ path: path.join(OUT, 'gallery.png') });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('.mapcard button:has-text("Exportieren")')]);
  const file = path.join(OUT, 'karte.json'); await dl.saveAs(file);
  const json = JSON.parse(fs.readFileSync(file, 'utf8')); ok(json.format === 'dnd-map-creator' && json.version === 1, 'JSON export header');
  await p.keyboard.press('Escape'); await p.click('[data-action=new]'); ok((await S()).s === 0 && (await S()).land === 0, 'Neu clears the map');
  await p.click('[data-action=gallery]'); await p.waitForSelector('.mapcard'); await p.click('.mapcard button:has-text("Öffnen")'); await p.waitForTimeout(400);
  ok(beforeObj === await p.evaluate(() => JSON.stringify([__map.doc.sprites, __map.doc.lines, __map.doc.labels])), 'objects identical after opening from the gallery'); ok((await S()).land === landBefore, 'terrain identical after opening from the gallery');
  await p.click('[data-action=new]'); await p.setInputFiles('input[type=file]', file); await p.waitForTimeout(300);
  ok(beforeObj === await p.evaluate(() => JSON.stringify([__map.doc.sprites, __map.doc.lines, __map.doc.labels])), 'objects identical after JSON import');
  await p.click('[data-action=save]'); await p.waitForTimeout(500); await p.click('[data-action=gallery]'); await p.waitForSelector('.mapcard'); ok(await p.locator('.mapcard').count() === 2, 'imported map saved as a second entry');
  await p.click('[data-delete-map] >> nth=0'); await p.waitForTimeout(400); ok(await p.locator('.mapcard').count() === 1, 'delete removes a map from the gallery'); await p.keyboard.press('Escape');
  fs.writeFileSync(path.join(OUT, 'bad.json'), '{"format":"x"}'); await p.setInputFiles('input[type=file]', path.join(OUT, 'bad.json')); await p.waitForTimeout(200);
  ok((await toastText()).includes('Laden fehlgeschlagen') && (await S()).land === landBefore, 'bad file rejected with toast');

  // ---- PNG downloads ----
  for (const [action, name] of [['export-view', 'view'], ['export-whole', 'whole']]) {
    const [d] = await Promise.all([p.waitForEvent('download'), p.click(`[data-action=${action}]`)]);
    const f = path.join(OUT, name + '.png'); await d.saveAs(f); const buf = fs.readFileSync(f);
    ok(buf.length > 2000 && buf.slice(1, 4).toString() === 'PNG', `${action}: ${buf.length} bytes, ${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`);
  }

  // =====================================================================================
  // ---- 32 sprites, all images load ----
  ok(await p.evaluate(() => __map.SPRITES.length === 234 && __map.SPRITES.every(k => k.img.complete && k.img.naturalWidth > 0)), 'all 234 sprite images load');
  await p.click('[data-action=new]'); await frame();
  const dims = await p.evaluate(() => ({ w: __map.view.w, h: __map.view.h }));
  const at = (dx, dy) => [OX + dims.w / 2 + dx, OY + dims.h / 2 + dy];
  await p.evaluate(() => { __map.cam.x = 8192; __map.cam.y = 8192; __map.cam.zoom = 1; });

  // ---- areas, city generator, map frame, template "vier Königreiche" ----
  await p.click('[data-action=new]'); await frame();
  await p.evaluate(() => { __map.cam.x = 8192; __map.cam.y = 8192; __map.cam.zoom = 0.5; __map.invalidate(); });
  await p.evaluate(() => { for (let i = 0; i < 160; i++) __map.doc.terrain.paint(8192 + (i % 16 - 8) * 40, 8192 + (Math.floor(i / 16) - 5) * 40, 70, 1); });
  await p.keyboard.press('l'); await p.click('[data-line=district]');
  const lasso = [[-180, -120], [0, -170], [180, -110], [200, 80], [30, 170], [-170, 110]].map(([x, y]) => P(500 + x, 400 + y));
  await p.mouse.move(...lasso[0]); await p.mouse.down(); for (const q of [...lasso.slice(1), lasso[0]]) await p.mouse.move(...q, { steps: 6 }); await p.mouse.up(); await frame();
  const area = await p.evaluate(() => { const l = __map.doc.lines.find(l => l.type === 'district'); return l && { closed: !!l.closed, n: l.pts.length }; });
  ok(area && area.closed && area.n >= 4, 'freehand lasso creates a closed city area');
  ok(await p.locator('[data-action=city-generate]').count() === 1, 'selected city area offers the generator');
  await p.selectOption('[data-prop=city-kind]', 'monarchie'); await p.selectOption('[data-prop=city-culture]', 'zwerge'); await p.click('[data-action=city-generate]'); await frame();
  const city = await p.evaluate(() => { const k = __map.doc.sprites.map(s => s.kind); return { n: k.length, lines: __map.doc.lines.length, houses: k.filter(x => /^(wohn_|laden_|huette)/.test(x)).length, keep: k.some(x => ['zwergenfestung', 'zwergenhalle'].includes(x)), lbl: __map.doc.labels.length, hill: __map.doc.lines.some(l => l.type === 'hill') }; });
  ok(city.houses >= 25 && city.keep && city.lines > 8 && city.lbl >= 1 && city.hill, `generator built a dwarven royal city: ${JSON.stringify(city)}`);
  const cityBefore = await p.evaluate(() => JSON.stringify(__map.doc.sprites.map(s => [s.kind, Math.round(s.x), Math.round(s.y)])));
  await p.click('[data-action=city-reroll]'); await frame();
  ok(await p.evaluate(b => JSON.stringify(__map.doc.sprites.map(s => [s.kind, Math.round(s.x), Math.round(s.y)])) !== b, cityBefore), 'reroll produces a different city');
  await p.keyboard.press('Control+z'); await frame(); ok(await p.evaluate(() => __map.doc.sprites.length) === 0 && await p.evaluate(() => __map.doc.lines.some(l => l.type === 'district')), 'reroll replaces the old city: one undo removes the generated city, the area stays');
  await p.click('[data-action=frame]'); ok(await p.evaluate(() => !!__map.doc.frame), 'map frame can be added'); await p.fill('[data-prop=frame-title]', 'Testkarte');
  ok(await p.evaluate(() => __map.doc.frame.title) === 'Testkarte', 'frame title editable');
  const frameRt = await p.evaluate(() => { const j = __map.doc.serialize(); __map.doc.load(j); return !!__map.doc.frame && __map.doc.lines.some(l => l.closed); }); ok(frameRt, 'frame and closed areas survive save/load');
  await p.evaluate(() => __map.loadTemplate('koenigreiche')); await p.waitForTimeout(800);
  const kk = await p.evaluate(() => { const d = __map.doc, c = new Map(); for (const s of d.sprites) c.set(s.kind, (c.get(s.kind) || 0) + 1);
    const cls = new Set(); for (const ch of d.terrain.chunks.values()) for (const v of ch.data) cls.add(v);
    return { sprites: d.sprites.length, kinds: c.size, cls: [...cls].sort().join(''), firs: [...c].filter(([k]) => /^tanne/.test(k)).reduce((n, [, v]) => n + v, 0), tower: c.get('erzmagierturm') || 0, dragons: [...c].filter(([k]) => /^drache_|wyrmling/.test(k)).reduce((n, [, v]) => n + v, 0), huts: (c.get('huette1') || 0) + (c.get('huette2') || 0) + (c.get('huette3') || 0), houses: [...c.keys()].filter(k => /^wohn_/.test(k)).length, districts: d.lines.filter(l => l.type === 'district').length, frame: !!d.frame }; });
  ok(kk.sprites > 5000 && kk.cls === '0123456' && kk.tower === 1 && kk.dragons >= 10 && kk.firs > 1500 && kk.huts >= 3 && kk.houses >= 20 && kk.districts >= 12 && kk.frame, 'template "Insel der vier Königreiche": ' + JSON.stringify(kk));
  await p.click('[data-action=new]'); await frame();

  // ---- brush places matching sprites (one undo step) ----
  await p.evaluate(() => { __map.cam.zoom = 0.4; __map.ui.radiusPx = 60; });
  await p.keyboard.press('b'); await frame(); await p.click('[data-terrain="2"]');
  ok(await p.locator('[data-prop=autofill]').count() === 1 && await p.locator('[data-forest]').count() === 3, 'brush panel offers autofill and 3 forest kinds');
  await p.click('[data-prop=autofill]'); ok(await p.evaluate(() => __map.ui.autofill), 'autofill switched on');
  await p.mouse.move(...at(-150, 0)); await p.mouse.down(); await p.mouse.move(...at(100, 0), { steps: 12 }); await p.mouse.up();
  const af = await p.evaluate(() => ({ n: __map.doc.sprites.length, kinds: [...new Set(__map.doc.sprites.map(s => s.kind))].sort().join(','), land: [...__map.doc.terrain.chunks.values()].reduce((n, ch) => n + ch.data.filter(v => v === 2).length, 0) }));
  ok(af.n >= 15 && af.land > 0 && af.kinds.split(',').every(k => /^(tanne|wald_|baum_|birke|bush|tree|pine|laerche)/.test(k)) && af.kinds.includes('tanne'), `forest brush placed ${af.n} sprites (${af.kinds})`);
  await p.keyboard.press('Control+z'); const af2 = await S(); ok(af2.s === 0 && af2.land === 0, 'one undo removes terrain and sprites together');
  await p.keyboard.press('Control+y'); const af3 = await S(); ok(af3.s === af.n && af3.land > 0, 'redo brings both back');
  await p.click('[data-terrain="4"]');
  await p.mouse.move(...at(-150, 200)); await p.mouse.down(); await p.mouse.move(...at(100, 200), { steps: 12 }); await p.mouse.up();
  const dk = await p.evaluate(() => [...new Set(__map.doc.sprites.slice(-40).map(s => s.kind))]); ok(dk.some(k => ['dune', 'cactus', 'palm', 'huegel_sand'].includes(k)), 'desert terrain paints dunes and cacti: ' + dk);
  await p.click('[data-prop=autofill]'); await p.click('[data-action=new]'); await frame();
  await p.evaluate(() => { __map.cam.x = 8192; __map.cam.y = 8192; __map.cam.zoom = 1; __map.ui.radiusPx = 40; });

  // ---- selection frame, groups, locks ----
  await p.evaluate(() => { for (const [dx, dy] of [[-200, 0], [-100, 0], [0, 0], [100, 100], [200, 100]]) __map.doc.sprites.push({ id: __map.doc.id(), kind: 'tree', x: 8192 + dx, y: 8192 + dy, rot: 0, scale: 1 }); });
  await tool('select'); await p.keyboard.press('Escape');
  await p.mouse.move(...at(-260, -80)); await p.mouse.down(); await p.mouse.move(...at(60, 20), { steps: 8 }); await frame();
  ok(await p.evaluate(() => !!__map.ui.marquee), 'selection frame is drawn while dragging'); await p.mouse.up(); await frame();
  ok(await p.evaluate(() => __map.ui.multi.length) === 3, 'selection frame picks 3 objects');
  ok(await p.locator('[data-action=group]').count() === 1 && (await p.locator('#props h3').first().textContent()).includes('3 Objekte'), 'panel shows multi selection');
  await p.keyboard.press('Control+g'); await frame();
  const gid = await p.evaluate(() => [...new Set(__map.doc.sprites.filter(s => s.group).map(s => s.group))]);
  ok(gid.length === 1 && await p.evaluate(() => __map.doc.sprites.filter(s => s.group).length) === 3, 'Strg+G groups the 3 objects');
  await p.keyboard.press('Escape'); await click(0, 0); // dummy: click goes to canvas origin; reselect below
  await p.mouse.click(...at(-100, 0)); await frame();
  ok(await p.evaluate(() => __map.ui.multi.length) === 3, 'clicking one member selects the whole group');
  const x0s = await p.evaluate(() => __map.doc.sprites.slice(0, 3).map(s => s.x));
  await p.mouse.move(...at(-100, 0)); await p.mouse.down(); await p.mouse.move(...at(-50, 30), { steps: 6 }); await p.mouse.up();
  const x1s = await p.evaluate(() => __map.doc.sprites.slice(0, 3).map(s => s.x)); ok(x1s.every((x, i) => Math.abs(x - x0s[i] - 50) < 1.5), 'group moves together');
  await p.keyboard.press('Control+z'); ok((await p.evaluate(() => __map.doc.sprites.slice(0, 3).map(s => s.x))).every((x, i) => Math.abs(x - x0s[i]) < 1e-6), 'undo moves the group back');
  await p.keyboard.press('Escape'); await p.keyboard.down('Alt'); await p.mouse.click(...at(-100, 0)); await p.keyboard.up('Alt'); await frame();
  ok(await p.evaluate(() => !!__map.ui.sel && __map.ui.multi.length === 0), 'Alt+click picks a single group member');
  await p.keyboard.press('Escape'); await p.mouse.click(...at(-200, 0)); await p.keyboard.press('Control+Shift+g'); await frame();
  ok(await p.evaluate(() => __map.doc.sprites.every(s => !s.group)), 'Strg+Umschalt+G dissolves the group');
  // shift-click adds
  await p.keyboard.press('Escape'); await p.mouse.click(...at(100, 100)); await p.keyboard.down('Shift'); await p.mouse.click(...at(200, 100)); await p.keyboard.up('Shift'); await frame();
  ok(await p.evaluate(() => __map.ui.multi.length) === 2, 'Umschalt+Klick extends the selection');
  await p.keyboard.press('Control+d'); await frame(); ok(await p.evaluate(() => __map.doc.sprites.length) === 7, 'duplicating a multi selection copies all');
  await p.keyboard.press('Delete'); await frame(); ok(await p.evaluate(() => __map.doc.sprites.length) === 5, 'delete removes the whole multi selection');
  // lock one object
  await p.keyboard.press('Escape'); await p.mouse.click(...at(200, 100)); await frame(); await p.click('[data-action=lock]'); await frame();
  ok(await p.evaluate(() => __map.doc.sprites.filter(s => s.locked).length === 1 && !__map.ui.sel), 'object locked and deselected');
  await p.mouse.click(...at(200, 100)); await frame(); ok(await p.evaluate(() => !__map.ui.sel && __map.ui.multi.length === 0), 'locked object cannot be selected');
  await tool('erase'); await p.evaluate(() => { __map.ui.radiusPx = 80; }); await p.mouse.move(...at(150, 100)); await p.mouse.down(); await p.mouse.move(...at(250, 100), { steps: 6 }); await p.mouse.up();
  ok(await p.evaluate(() => __map.doc.sprites.some(s => s.locked)), 'eraser spares locked objects'); await tool('select');
  ok(await p.locator('[data-action=unlock-all]').isVisible(), '"Alle entsperren" appears'); await p.click('[data-action=unlock-all]'); await frame();
  ok(await p.evaluate(() => __map.doc.sprites.every(s => !s.locked)), 'unlock all');
  // layer lock
  await p.click('[data-lock=sprites]'); await p.mouse.click(...at(-200, 0)); await frame(); ok(await p.evaluate(() => !__map.ui.sel), 'locked layer: nothing selectable');
  await tool('sprite'); const nb = (await S()).s; await p.mouse.click(...at(0, -150)); await frame(); ok((await S()).s === nb && (await toastText()).includes('gesperrt'), 'locked layer: placing is refused with a hint');
  await p.click('[data-lock=sprites]'); await p.mouse.click(...at(0, -150)); await frame(); ok((await S()).s === nb + 1, 'unlocked layer accepts sprites again');
  await tool('select'); await p.keyboard.press('Escape');
  // group + lock survive save/load
  await p.evaluate(() => { const a = __map.doc.sprites; a[0].group = 99; a[1].group = 99; a[2].locked = true; });
  const rt = await p.evaluate(() => { const t = __map.doc.serialize(); __map.doc.load(t); const a = __map.doc.sprites; return [a[0].group, a[1].group, a[2].locked]; }); ok(rt[0] === 99 && rt[1] === 99 && rt[2] === true, 'groups and locks round-trip through JSON');
  ok(await p.evaluate(() => { try { __map.doc.load(JSON.stringify({ ...JSON.parse(__map.doc.serialize()), sprites: [{ id: 1, kind: 'tree', x: 1, y: 1, rot: 0, scale: 1, group: -3, locked: 'yes' }] })); return __map.doc.sprites[0].group === undefined && __map.doc.sprites[0].locked === undefined; } catch { return false; } }), 'invalid group/lock values are dropped on load');
  await p.evaluate(() => { for (const x of __map.doc.sprites) { delete x.group; delete x.locked; } });

  // ---- templates ----
  for (const t of await p.evaluate(() => __map.TEMPLATES.map(t => t.id))) {
    await p.click('[data-action=templates]'); await p.waitForSelector(`[data-template=${t}]`); await p.click(`[data-template=${t}]`); await p.waitForTimeout(900);
    const st = await S(); ok(st.s > 25 && st.l >= 2 && st.t >= 3 && st.land > 5000, `template ${t}: ${st.s} sprites, ${st.l} lines, ${st.t} labels`);
    await p.evaluate(() => { __map.ui.lod = true; }); await p.waitForTimeout(500); await p.screenshot({ path: path.join(OUT, `tpl-${t}.png`) });
  }
  // ---- background ornaments: part of the terrain, switchable, and also available as sprites ----
  ok(await p.evaluate(() => __map.SPRITES.filter(k => k.group === 'Verzierungen').length) === 20, '20 ornament sprites in the group Verzierungen');
  await p.evaluate(() => { __map.cam.x = 8192; __map.cam.y = 8192 + 100; __map.cam.zoom = 0.9; __map.invalidate(); }); await p.waitForTimeout(1500);
  const withDecor = await p.locator('canvas').first().screenshot();
  await p.locator('[data-layer=decor]').uncheck(); await p.waitForTimeout(500);
  ok(await p.evaluate(() => __map.ui.layers.decor === false), 'ornament layer switches off');
  const noDecor = await p.locator('canvas').first().screenshot();
  await p.locator('[data-layer=decor]').check(); await p.waitForTimeout(500);
  ok(!withDecor.equals(noDecor) && await p.evaluate(() => __map.ui.layers.decor === true), 'ornaments change the picture and come back');
  ok(await p.evaluate(() => { const ks = new Set(__map.doc.sprites.map(s => s.kind)); return ['bridge', 'lighthouse', 'tent', 'steg'].every(k => ks.has(k)) && (ks.has('festung') || ks.has('castle')) && __map.doc.lines.some(l => l.type === 'district'); }), 'harbour template: generated harbour town with piers, fortress, bridge, lighthouse');
  await p.click('[data-template=archipel]').catch(() => {}); // dialog is closed: no-op

  // ---- export: overlapping labels are moved, never dropped ----
  await p.evaluate(() => { __map.doc.labels.length = 0; const L = (text, size) => ({ id: __map.doc.id(), text, x: 8192, y: 8192, size, rot: 0, minZoom: 0, maxZoom: 99 }); __map.doc.labels.push(L('Kontinent', 300), L('Region', 100), L('Ort', 30)); });
  const sp = await p.evaluate(() => { const r = __map.renderWhole(); return { moved: r.moved, labels: __map.doc.labels.length }; }); ok(sp.moved === 2 && sp.labels === 3, `export moves ${sp.moved} overlapping labels, keeps all ${sp.labels}`);
  const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('[data-action=export-whole]')]); await dl2.saveAs(path.join(OUT, 'labels-whole.png')); await p.waitForTimeout(700);
  ok((await toastText()).includes('verschoben'), 'export tells that labels were moved');
  await p.evaluate(() => { __map.doc.labels.length = 0; });

  // ---- two-finger pinch zooms, one finger still works ----
  await p.click('[data-action=new]'); await frame(); await p.evaluate(() => { __map.cam.x = 8192; __map.cam.y = 8192; __map.cam.zoom = 0.5; });
  const cdp = await ctx.newCDPSession(p), [cx, cy] = at(0, 0), tp = (id, x, y) => ({ x, y, id });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [tp(1, cx - 50, cy), tp(2, cx + 50, cy)] });
  for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [tp(1, cx - 50 - i * 10, cy), tp(2, cx + 50 + i * 10, cy)] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frame();
  const zz = await p.evaluate(() => __map.cam.zoom); ok(zz > 0.5 * 1.8 && zz < 0.5 * 2.4, `pinch doubled the zoom: ${zz.toFixed(2)}`);
  await tool('sprite'); const n0 = (await S()).s;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [tp(1, cx, cy)] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frame();
  ok((await S()).s === n0 + 1, 'a single finger tap places a sprite'); await tool('select');

  // ---- phone layout ----
  const mctx = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), mp = await mctx.newPage();
  const merrs = []; mp.on('pageerror', e => merrs.push(e.message)); mp.on('console', m => m.type() === 'error' && merrs.push(m.text()));
  await mp.goto(URL); await mp.waitForTimeout(700);
  const lay = await mp.evaluate(() => { const r = document.getElementById('canvaswrap').getBoundingClientRect(), sd = document.getElementById('side').getBoundingClientRect(); return { sw: document.documentElement.scrollWidth, iw: innerWidth, ch: r.height, cw: r.width, sideTop: sd.top, sideH: sd.height }; });
  ok(lay.sw <= lay.iw && lay.ch > 250 && lay.cw > 250 && lay.sideH > 80, `phone layout fits: canvas ${Math.round(lay.cw)}x${Math.round(lay.ch)}, panel ${Math.round(lay.sideH)} px high`);
  await mp.tap('button[data-tool=sprite]'); await mp.waitForTimeout(150); await mp.tap('#canvaswrap', { position: { x: 150, y: 150 } }); await mp.waitForTimeout(150);
  ok(await mp.evaluate(() => __map.doc.sprites.length) === 1, 'tapping places a sprite on a phone'); await mp.screenshot({ path: path.join(OUT, 'phone.png') });
  ok(merrs.length === 0, 'phone: no console errors ' + JSON.stringify(merrs)); await mctx.close();

  // ---- big maps survive a reload (IndexedDB, far beyond the 5 MB of localStorage) ----
  await p.click('[data-action=new]'); await frame(); await tool('select');
  await p.evaluate(() => { const a = __map.doc.sprites; for (let i = 0; i < 130000; i++) a.push({ id: __map.doc.id(), kind: 'tree', x: 4000 + (i % 400) * 30, y: 4000 + Math.floor(i / 400) * 30, rot: 0, scale: 1 }); });
  await tool('sprite'); await p.mouse.click(...at(0, 0)); await p.waitForTimeout(2200);                                   // the click is a history step, so autosave runs
  const big = await p.evaluate(() => new Promise(res => { const r = indexedDB.open('dnd-map-creator', 1); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('autosave'); q.onsuccess = () => res({ len: q.result ? q.result.length : 0, ls: localStorage.getItem('dnd-map-creator:autosave') }); }; }));
  ok(big.len > 6e6 && !big.ls, `autosave holds ${(big.len / 1e6).toFixed(1)} MB in IndexedDB (localStorage would refuse it)`);
  await p.reload(); await p.waitForFunction(() => window.__map && __map.ready()); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => __map.doc.sprites.length) === 130001, 'the 130,001-object map is restored after reload'); await p.click('[data-action=new]'); await p.waitForTimeout(1500);

  await p.screenshot({ path: path.join(OUT, 'final.png') });
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log('output:', OUT); await b.close(); process.exit(fails ? 1 : 0);
})();
