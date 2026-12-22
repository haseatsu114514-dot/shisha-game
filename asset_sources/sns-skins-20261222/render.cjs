// リポジトリ直下で `python3 remake/tools/serve_preview.py --port 8123` を動かしてから: node render.cjs [s1 s2 ...]
const { chromium } = require('playwright');
(async () => {
  const only = process.argv.slice(2), out = process.env.OUT || __dirname + '/out';
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1400 }, deviceScaleFactor: 1 });
  p.on('requestfailed', r => console.log('読み込み失敗', r.url())); p.on('response', r => r.status() >= 400 && console.log(r.status(), r.url()));
  await p.goto('http://127.0.0.1:8123/asset_sources/sns-skins-20261222/slides.html', { waitUntil: 'networkidle' });
  await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode())); });
  for (const id of await p.$$eval('.slide', n => n.map(x => x.id))) if (!only.length || only.includes(id)) await p.locator('#' + id).screenshot({ path: `${out}/${id}.png` });
  await b.close();
})();
