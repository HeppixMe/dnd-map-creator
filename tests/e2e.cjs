// End-to-end test. Needs `playwright` (npm i -D playwright) and a running dev server:
//   npm run dev   (in another terminal)   then   node tests/e2e.cjs
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const URL = process.env.BASE_URL || 'http://localhost:5173/';
const OUT = process.env.OUT_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'map-e2e-'));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1300, height: 800 }, acceptDownloads: true });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  let nextDialog = null, seen = '';
  p.on('dialog', d => { seen = d.message(); const r = nextDialog; nextDialog = null; r === null ? d.dismiss() : d.accept(r); });
  await p.goto(URL); await p.waitForTimeout(600);
  const S = () => p.evaluate(() => ({ s: __map.doc.sprites.length, l: __map.doc.lines.length, t: __map.doc.labels.length, c: __map.doc.terrain.chunks.size,
    land: [...__map.doc.terrain.chunks.values()].reduce((n, ch) => n + ch.data.filter(v => v).length, 0), z: __map.cam.zoom }));
  const stroke = async pts => { await p.mouse.move(...pts[0]); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(...q, { steps: 8 }); await p.mouse.up(); };
  const sel = (n, v) => p.selectOption(`#bar select >> nth=${n}`, v); // 0 terrain,1 sprite,2 line type,3 label level
  const tool = t => p.click(`button[data-tool=${t}]`);

  // zoom: continuous, anchored at cursor
  await p.mouse.move(650, 400); const z0 = (await S()).z; await p.mouse.wheel(0, -300); await p.waitForTimeout(50);
  const z1 = (await S()).z; ok(z1 > z0 && z1 / z0 < 2, `stepless zoom ${z0.toFixed(3)} -> ${z1.toFixed(3)}`);
  for (let i = 0; i < 5; i++) await p.mouse.wheel(0, -200);

  // terrain + undo/redo
  await stroke([[300, 300], [700, 250], [1000, 350], [950, 600], [600, 650], [320, 500], [300, 300]]);
  const t1 = await S(); ok(t1.land > 100, `terrain painted (${t1.land} cells)`);
  await p.keyboard.press('Control+z'); const t2 = await S(); ok(t2.land === 0, 'undo removes whole stroke');
  await p.keyboard.press('Control+Shift+z'); const t3 = await S(); ok(t3.land === t1.land, 'redo restores stroke');
  await sel(0, '2'); await stroke([[450, 330], [750, 320]]); await sel(0, '3'); await stroke([[850, 480], [930, 540]]); await sel(0, '1');

  // sprites: scatter + place + select/rotate/scale/delete
  await sel(1, 'crag'); await tool('scatter'); await stroke([[850, 480], [930, 540]]);
  await sel(1, 'pine'); await stroke([[450, 330], [750, 320]]);
  const a = await S(); ok(a.s > 10, `scattered ${a.s} sprites`);
  await sel(1, 'castle'); await tool('sprite'); await p.mouse.click(650, 520);
  await tool('select'); await p.mouse.click(650, 520);
  const r0 = await p.evaluate(() => __map.ui.sel && [__map.ui.sel.obj.rot, __map.ui.sel.obj.scale]);
  ok(r0 !== null, 'castle selectable'); await p.keyboard.press('e'); await p.keyboard.press('+');
  const r1 = await p.evaluate(() => [__map.ui.sel.obj.rot, __map.ui.sel.obj.scale]); ok(r1[0] > r0[0] && r1[1] > r0[1], 'rotate + scale');
  await p.mouse.move(650, 520); await p.mouse.down(); await p.mouse.move(700, 540, { steps: 5 }); await p.mouse.up();
  await p.waitForTimeout(700); // key edit merged into history
  const mv = await p.evaluate(() => __map.ui.sel.obj.x); ok(Math.abs(mv) > 0, 'sprite dragged');
  await p.keyboard.press('Delete'); ok((await S()).s === a.s, 'delete sprite');
  await p.keyboard.press('Control+z'); ok((await S()).s === a.s + 1, 'undo delete');

  // lines: river with 4 points, finish by double click; vertex edit
  await sel(2, 'river'); await p.click('button[data-tool=line]');
  for (const q of [[500, 300], [560, 400], [520, 500]]) await p.mouse.click(...q);
  await p.mouse.dblclick(600, 600);
  ok((await S()).l === 1, 'river created'); const n0 = await p.evaluate(() => __map.doc.lines[0].pts.length); ok(n0 === 4, `river has ${n0} points`);
  await tool('select'); await p.mouse.click(560, 400);
  ok(await p.evaluate(() => __map.ui.sel && __map.ui.sel.type === 'line'), 'line selectable');
  await p.mouse.move(560, 400); await p.mouse.down(); await p.mouse.move(620, 420, { steps: 5 }); await p.mouse.up();
  const vx = await p.evaluate(() => __map.doc.lines[0].pts[1][0]); await p.keyboard.press('Control+z');
  const vx2 = await p.evaluate(() => __map.doc.lines[0].pts[1][0]); ok(vx !== vx2, 'vertex dragged and undone');
  await p.mouse.dblclick(530, 350); ok((await p.evaluate(() => __map.doc.lines[0].pts.length)) === 5, 'double click inserts vertex');
  await p.mouse.dblclick(520, 500); ok((await p.evaluate(() => __map.doc.lines[0].pts.length)) === 4, 'double click on vertex removes it');
  await sel(2, 'road'); await tool('line'); for (const q of [[400, 600], [700, 560], [900, 620]]) await p.mouse.click(...q); await p.keyboard.press('Enter');
  await sel(2, 'border'); await tool('line'); for (const q of [[350, 280], [1000, 300], [980, 640]]) await p.mouse.click(...q); await p.keyboard.press('Enter');
  ok((await S()).l === 3, 'river + road + border');

  // labels
  await sel(3, 'region'); await tool('label'); nextDialog = 'Eldoria'; await p.mouse.click(650, 450);
  ok((await S()).t === 1, 'label created'); await tool('select'); await p.mouse.click(650, 450);
  nextDialog = 'Eldoria-Reich'; await p.mouse.dblclick(650, 450);
  ok(await p.evaluate(() => __map.doc.labels[0].text) === 'Eldoria-Reich', 'label text edited');
  await p.screenshot({ path: path.join(OUT, 'region.png') });

  // LOD: label region fades at city zoom, house shows only when zoomed in
  await sel(1, 'house'); await tool('sprite'); await p.mouse.click(700, 530);
  await p.mouse.move(700, 530); for (let i = 0; i < 9; i++) await p.mouse.wheel(0, -200); await p.waitForTimeout(150);
  await p.screenshot({ path: path.join(OUT, 'city.png') });
  for (let i = 0; i < 30; i++) await p.mouse.wheel(0, 200); await p.waitForTimeout(150);
  await p.screenshot({ path: path.join(OUT, 'continent.png') });

  // save -> clear -> load round-trip
  const before = await p.evaluate(() => JSON.stringify([__map.doc.sprites, __map.doc.lines, __map.doc.labels]));
  const landBefore = (await S()).land;
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('text=Speichern')]);
  const file = path.join(OUT, 'karte.json'); await dl.saveAs(file);
  const json = JSON.parse(fs.readFileSync(file, 'utf8')); ok(json.format === 'dnd-map-creator' && json.version === 1, 'JSON header');
  nextDialog = ''; await p.click('text=Neu'); ok((await S()).s === 0 && (await S()).land === 0, 'cleared');
  await p.setInputFiles('input[type=file]', file); await p.waitForTimeout(300);
  const after = await p.evaluate(() => JSON.stringify([__map.doc.sprites, __map.doc.lines, __map.doc.labels]));
  ok(before === after, 'objects identical after load'); ok((await S()).land === landBefore, 'terrain identical after load');
  await p.screenshot({ path: path.join(OUT, 'loaded.png') });

  // invalid file is rejected without touching the map
  fs.writeFileSync(path.join(OUT, 'bad.json'), '{"format":"x"}'); seen = ''; nextDialog = '';
  await p.setInputFiles('input[type=file]', path.join(OUT, 'bad.json')); await p.waitForTimeout(200); const msg = seen;
  ok(/Laden fehlgeschlagen/.test(msg) && (await S()).land === landBefore, 'bad file rejected: ' + msg);

  // PNG exports
  for (const [label, name] of [['PNG Ansicht', 'view'], ['PNG Karte', 'whole']]) {
    const [d] = await Promise.all([p.waitForEvent('download'), p.click(`text=${label}`)]);
    const f = path.join(OUT, name + '.png'); await d.saveAs(f);
    const buf = fs.readFileSync(f); ok(buf.length > 2000 && buf.slice(1, 4).toString() === 'PNG', `${label}: ${buf.length} bytes`);
  }
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log('output:', OUT); await b.close(); process.exit(fails ? 1 : 0);
})();
