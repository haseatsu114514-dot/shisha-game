// 5枚目「デートする。」の組み合わせ違いを out/date-*.png へ書き出す（サーバーは render.cjs と同じ）。
// a＝左の大きい枠、b＝右上、c＝右下。[絵, 幅, 左, 上]
const { chromium } = require('playwright');
const path = require('path');
const SAME = '../../remake/img/cgs/portrait/cg_samechan_confession.webp';
// 風呂のスチルは b だけに使う（c は選択肢がタオルに重なり、裸に見える）。
const BATH = ['shots/tsumugi-bath.webp', 760, -12, 0], RIO = ['shots/rio-desk.webp', 800, 0, -140];
const P = {
  a: { a: [SAME, 1120, -330, 0], b: BATH, c: RIO },
  b: { a: ['shots/rio-desk.webp', 1180, -230, 110], b: BATH, c: [SAME, 760, -50, -90] },
  c: { a: ['shots/tsumugi-rain.webp', 1150, -380, 90], b: BATH, c: RIO },
  d: { a: ['shots/noor-sand.webp', 1024, -170, 110], b: BATH, c: RIO },
};
(async () => {
  const only = process.argv.slice(2), b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  await p.goto('http://127.0.0.1:8123/asset_sources/sns-daily-days-20261222/slides.html', { waitUntil: 'networkidle' });
  for (const k of Object.keys(P)) {
    if (only.length && !only.includes(k)) continue;
    await p.evaluate(async (set) => {
      await document.fonts.ready;
      for (const [c, [src, w, l, t]] of Object.entries(set)) {
        const i = document.querySelector(`#s5 .${c} img`);
        i.src = src; i.style.cssText = `width:${w}px;left:${l}px;top:${t}px;` + (c === 'a' && t > 0 ? 'mask-image:linear-gradient(#0000,#000 170px)' : ''); await i.decode();
      }
      await Promise.all([...document.querySelectorAll('#s5 img')].map(i => i.decode()));
    }, P[k]);
    await p.locator('#s5').screenshot({ path: path.join(__dirname, 'out', `date-${k}.png`) });
  }
  await b.close();
})();
