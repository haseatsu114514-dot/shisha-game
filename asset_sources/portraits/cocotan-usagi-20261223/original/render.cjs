// draw.py の SVG を透過 PNG にする
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 880, height: 940 } });
  for (const f of fs.readdirSync(__dirname).filter(f => f.endsWith('.svg'))) {
    await p.setContent(`<body style="margin:0;background:transparent">${fs.readFileSync(path.join(__dirname, f), 'utf8').replace('<svg ', '<svg width="880" height="940" ')}</body>`);
    await p.screenshot({ path: path.join(__dirname, f.replace('.svg', '.png')), omitBackground: true }); }
  await b.close(); })();
