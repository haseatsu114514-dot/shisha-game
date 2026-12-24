// 配布用HTML（suien-qa.zip）で画像を書き出す。リポジトリのルートで
// node asset_sources/x-qa/export.cjs 01-award H01 …（番号なしなら、cards と picks にある全部）
const { chromium } = require('playwright');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { execFileSync } = require('node:child_process');
const here = f => path.join(__dirname, f);
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'x-qa-'));
  execFileSync('unzip', ['-q', here('suien-qa.zip'), '-d', dir]);
  const made = ['cards', 'picks'].flatMap(d => fs.readdirSync(here(d))).map(f => f.slice(6, -4));
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : made;
  const browser = await chromium.launch(), page = await browser.newPage(), alts = {};
  page.on('pageerror', e => { throw e; });
  await page.goto('file://' + path.join(dir, 'suien-qa.html'));
  for (const id of ids) {
    await page.evaluate(id => { const i = cases.findIndex(c => c.file === id); if (i < 0) throw Error(id + ' がありません'); select(i); }, id);
    await page.waitForFunction(() => !document.getElementById('save').disabled, null, { timeout: 5000 });
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
    await file.saveAs(here(`${/^\d/.test(id) ? 'cards' : 'picks'}/suien-${id}.png`));
    alts[id] = await page.inputValue('#alt');
  }
  await page.evaluate(async () => { ctx.save(); background(await rainWindow); ctx.restore(); });
  if (!process.argv[2]) fs.writeFileSync(here('background.png'), Buffer.from((await page.evaluate(() => canvas.toDataURL('image/png'))).split(',')[1], 'base64'));
  console.log(JSON.stringify(alts, null, 1));
  await browser.close();
  fs.rmSync(dir, { recursive: true });
})();
