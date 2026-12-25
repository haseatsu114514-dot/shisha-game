// editor.html を suien-qa.zip にまとめ直し、その画面で画像を書き出して、ALT.md も更新する。リポジトリのルートで
// node asset_sources/x-qa/export.cjs 01-award H01 …（番号なしなら、cards と picks にある全部。H01-multi のように書くと複数枚の投稿用）
const { chromium } = require('playwright');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { execFileSync } = require('node:child_process');
const here = f => path.join(__dirname, f);
const save = (f, url) => fs.writeFileSync(here(f), Buffer.from(url.split(',')[1], 'base64'));
(async () => {
  // 明朝体が無いと、別の書体のまま出力されてしまう
  if (process.platform === 'linux' && !/Noto Serif CJK/.test(execFileSync('fc-list', { encoding: 'utf8' })))
    throw Error('明朝体がありません。先に apt-get install -y fonts-noto-cjk を実行してください。');
  execFileSync('python3', [here('pack.py')]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'x-qa-'));
  execFileSync('unzip', ['-q', here('suien-qa.zip'), '-d', dir]);
  const made = ['cards', 'picks'].flatMap(d => fs.readdirSync(here(d))).map(f => f.slice(6, -4));
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : made;
  const browser = await chromium.launch(), page = await browser.newPage();
  let alts = fs.readFileSync(here('ALT.md'), 'utf8');
  page.on('pageerror', e => { throw e; });
  await page.goto('file://' + path.join(dir, 'suien-qa.html'));
  for (const id of ids) {
    const { png, alt, post } = await page.evaluate(async id => {
      document.getElementById('tall').checked = id.endsWith('-multi');
      const i = cases.findIndex(c => c.file === id.replace('-multi', ''));
      if (i < 0) throw Error(id + ' がありません');
      select(i); await render();
      if (document.getElementById('save').disabled) throw Error(id + ' ' + notice.textContent);
      return { png: canvas.toDataURL('image/png'), alt: document.getElementById('alt').value, post: document.getElementById('post').value };
    }, id);
    const file = `${/^\d/.test(id) ? 'cards' : 'picks'}/suien-${id}.png`;
    save(file, png);
    // 見出しがあれば中身を差し替え、無ければろくろの節の前に足す
    const at = alts.indexOf(`](${file})`);
    if (at < 0) alts = alts.replace('## A01 とろくろ', () => `### [${id}](${file})\n\n\`\`\`text\n${alt}\n\`\`\`\n\n## A01 とろくろ`);
    else {
      const from = alts.indexOf('```text\n', at) + 8;
      alts = alts.slice(0, from) + alt + alts.slice(alts.indexOf('\n```', from));
    }
    if (process.argv[2]) console.log(`${here(file)}\n\n【投稿本文】\n${post}\n\n【代替テキスト】\n${alt}\n`);
  }
  if (!process.argv[2]) save('background.png', await page.evaluate(async () => { document.getElementById('tall').checked = false; shape(false); ctx.save(); background(await towel); ctx.restore(); return canvas.toDataURL('image/png'); }));
  fs.writeFileSync(here('ALT.md'), alts);
  await browser.close();
  fs.rmSync(dir, { recursive: true });
})();
