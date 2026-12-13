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
  ok(await p.locator('[data-terrain]').count() === 4, 'terrain palette visible for brush');

  // ---- zoom ----
  await p.mouse.move(...P(500, 400)); const z0 = (await S()).z; await p.mouse.wheel(0, -300); await p.waitForTimeout(80);
  const z1 = (await S()).z; ok(z1 > z0 && z1 / z0 < 2, `stepless zoom ${z0.toFixed(3)} -> ${z1.toFixed(3)}`);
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
  ok(await p.locator('[data-action=undo]').isEnabled(), 'undo button enabled');
  await p.keyboard.press('Control+z'); ok((await S()).land === 0, 'Ctrl+Z removes whole stroke');
  ok(await p.locator('[data-action=redo]').isEnabled(), 'redo button enabled');
  await p.click('[data-action=redo]'); ok((await S()).land === t1.land, 'redo button restores stroke');
  await p.click('[data-terrain="2"]'); await stroke([[400, 300], [650, 290]]);
  await p.click('[data-terrain="3"]'); await stroke([[700, 440], [780, 500]]); await p.click('[data-terrain="1"]');
  const r0 = await p.evaluate(() => __map.ui.radiusPx); await p.keyboard.press(']'); ok(await p.evaluate(() => __map.ui.radiusPx) > r0, '] enlarges brush'); await p.keyboard.press('[');

  // ---- sprites: palette, ghost, scatter ----
  await p.keyboard.press('s'); await frame(); ok(await p.locator('[data-kind]').count() === 22, 'sprite palette with thumbnails');
  ok(await p.locator('[data-kind=mountain] img').count() === 1, 'mountain sprite in palette');
  await p.click('[data-mode=scatter]'); ok(await p.evaluate(() => __map.ui.scatter), 'scatter mode via panel');
  await p.click('[data-kind=crag]'); await stroke([[700, 440], [780, 500]]);
  await p.click('[data-kind=pine]'); await stroke([[400, 300], [650, 290]]);
  const a = await S(); ok(a.s > 10, `scattered ${a.s} sprites`);
  await p.keyboard.press('x'); ok(!(await p.evaluate(() => __map.ui.scatter)), 'X toggles scatter off');
  await p.click('[data-kind=castle]'); await click(500, 470); ok((await S()).s === a.s + 1, 'single click places a sprite');
  await p.click('[data-kind=house]'); await click(560, 500);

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
  await p.keyboard.press('s'); await p.click('[data-mode=scatter]'); await p.click('[data-kind=tree]'); await stroke([[250, 580], [450, 580]]); await p.keyboard.press('x');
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
  await p.keyboard.press('Escape'); await click(520, 330); await p.mouse.dblclick(...P(520, 330)); await p.waitForTimeout(150);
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
  ok(await p.evaluate(() => !!localStorage.getItem('dnd-map-creator:autosave')), 'autosave written');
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
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-action=save]')]);
  const file = path.join(OUT, 'karte.json'); await dl.saveAs(file);
  const json = JSON.parse(fs.readFileSync(file, 'utf8')); ok(json.format === 'dnd-map-creator' && json.version === 1, 'JSON header'); ok((await toastText()).includes('gespeichert'), 'save toast');
  await p.click('[data-action=new]'); ok((await S()).s === 0 && (await S()).land === 0, 'Neu clears the map');
  await p.setInputFiles('input[type=file]', file); await p.waitForTimeout(300);
  ok(beforeObj === await p.evaluate(() => JSON.stringify([__map.doc.sprites, __map.doc.lines, __map.doc.labels])), 'objects identical after open'); ok((await S()).land === landBefore, 'terrain identical after open');
  fs.writeFileSync(path.join(OUT, 'bad.json'), '{"format":"x"}'); await p.setInputFiles('input[type=file]', path.join(OUT, 'bad.json')); await p.waitForTimeout(200);
  ok((await toastText()).includes('Laden fehlgeschlagen') && (await S()).land === landBefore, 'bad file rejected with toast');

  // ---- PNG downloads ----
  for (const [action, name] of [['export-view', 'view'], ['export-whole', 'whole']]) {
    const [d] = await Promise.all([p.waitForEvent('download'), p.click(`[data-action=${action}]`)]);
    const f = path.join(OUT, name + '.png'); await d.saveAs(f); const buf = fs.readFileSync(f);
    ok(buf.length > 2000 && buf.slice(1, 4).toString() === 'PNG', `${action}: ${buf.length} bytes, ${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`);
  }
  await p.screenshot({ path: path.join(OUT, 'final.png') });
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log('output:', OUT); await b.close(); process.exit(fails ? 1 : 0);
})();
