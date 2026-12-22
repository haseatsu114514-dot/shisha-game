// 使い方: リポジトリ直下で `python3 remake/tools/serve_preview.py --port 8123` を起動し、
//   node asset_sources/sns-extra-seats-20261222/render.cjs [s1 s2 ...]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const only = process.argv.slice(2), b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  await p.goto('http://127.0.0.1:8123/asset_sources/sns-extra-seats-20261222/slides.html', { waitUntil: 'networkidle' });
  await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode())); });
  for (const id of await p.$$eval('.slide', ns => ns.map(n => n.id))) {
    if (!only.length || only.includes(id)) await p.locator('#' + id).screenshot({ path: path.join(__dirname, 'out', id + '.png') });
  }
  await b.close();
})();
