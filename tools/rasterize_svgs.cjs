// Rasterises the vector sprites to transparent PNGs at 2x (input for tools/pixelize.py).
// Needs playwright:  node tools/rasterize_svgs.cjs <svg-dir> <out-dir>
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const svgDir = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]);
const man = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/sprites.json'), 'utf8'));
(async () => {
  fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch();
  for (const [id, m] of Object.entries(man)) {
    const ctx = await b.newContext({ viewport: { width: m.w, height: m.h }, deviceScaleFactor: 2 }); const p = await ctx.newPage();
    await p.goto('file://' + path.join(svgDir, id + '.svg')); await p.screenshot({ path: path.join(out, id + '.png'), omitBackground: true, clip: { x: 0, y: 0, width: m.w, height: m.h } }); await ctx.close();
  }
  await b.close(); console.log('rasterised', Object.keys(man).length);
})();
