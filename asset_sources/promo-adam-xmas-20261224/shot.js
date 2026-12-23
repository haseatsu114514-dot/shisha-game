// teaser.html を撮る。NODE_PATH=$(npm root -g) node shot.js → teaser.png・teaser-b.png（文言違い）と comic.png（2コマだけ）
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), out = process.argv[2] || '.';
  const p = await b.newPage({ viewport: { width: 900, height: 1200 }, deviceScaleFactor: 2 });
  p.on('requestfailed', r => { console.error('FAIL', r.url()); process.exitCode = 1; });
  await p.goto('file://' + __dirname + '/teaser.html', { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: out + '/teaser.png' });
  const r = await p.evaluate(() => { const [a, z] = [...document.querySelectorAll('.p')].map(e => e.getBoundingClientRect()); return { x: a.x, y: a.y, width: a.width, height: z.bottom - a.y }; });
  await p.screenshot({ path: out + '/comic.png', clip: r });
  await p.goto('about:blank'); await p.goto('file://' + __dirname + '/teaser.html#b', { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: out + '/teaser-b.png' });
  console.log(r);
  await b.close();
})();
