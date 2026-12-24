// A01「ろくろを回すところからです。」用の2枚を書き出す。
// リポジトリのルートで node asset_sources/x-qa/rokuro/build.cjs
const { chromium } = require('playwright');
const fs = require('node:fs'), path = require('node:path');
const uri = f => 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, f)).toString('base64');
const logo = 'data:image/webp;base64,' + fs.readFileSync(path.join(__dirname, '../../../promo/img/logo.webp')).toString('base64');
const bg = uri('../background.png');
// 共通背景の右下のロゴは、スマホ画面の下でにじむので塗りつぶし、別に置く
const plain = `linear-gradient(#1d1830,#1d1830) 1370px 826px/230px 74px no-repeat,url(${bg}) 0 0/1600px 900px`;
const css = `*{box-sizing:border-box;margin:0}body{width:1600px;height:900px;overflow:hidden;background:#070b14;color:#fffbf1;font-family:"Yu Mincho","Noto Serif CJK JP",serif;position:relative}
.bg{position:absolute;inset:0;background:${plain}}`;
const card = `<style>${css}
.right{position:absolute;inset:0;background:${plain};filter:blur(14px) brightness(.55);-webkit-mask:linear-gradient(90deg,transparent 680px,#000 860px)}
.q{position:absolute;left:112px;top:150px;font:italic 100px/1 Georgia,serif;color:#f0cf9e}
.qt{position:absolute;left:214px;top:158px;font-size:60px;line-height:1.5;white-space:nowrap}
.a{position:absolute;left:132px;top:440px;font-size:64px;line-height:1.6;white-space:nowrap;color:#f1f3f6}
.qt,.a,.q{text-shadow:0 0 16px #1d1830}.qt,.a{font-weight:700}.qt{color:#ffe3b5}
.mark{position:absolute;left:112px;top:832px;width:150px}
.ph{position:absolute;width:368px;height:796px;top:52px;border-radius:26px;overflow:hidden;border:3px solid #f0cf9e55;box-shadow:0 18px 50px #000a}.ph img{width:100%;display:block}</style>
<div class=bg></div><div class=right></div><div class=q>Q</div><div class=qt>シーシャは<br>どこから作れるの？</div><div class=a>ろくろを回す<br>ところからです。</div><img class=mark src="${logo}">
<div class=ph style="left:800px"><img src="${uri('shots/00-intro.png')}"></div><div class=ph style="left:1188px"><img src="${uri('shots/01-center.png')}"></div>`;
// [画像, 題, 画面の切り出し位置 x,y,幅（390px幅の画面での値）]
const steps = [['01-center', '芯出し', 0, 222, 390], ['02-open', 'くぼみ', 0, 222, 390], ['03b-pull', '挽き上げ', 114, 226, 276], ['04-shape', '形', 0, 209, 390],
  ['05-cut', '糸切り', 0, 205, 390], ['06-holes', '通気穴', 47, 299, 296], ['07-kiln', '窯焼き', 47, 299, 296], ['08-fired', '焼き上がり', 30, 111, 330]];
const W = 366, H = 306;
const process_ = `<style>${css}
.bg{filter:blur(16px) brightness(.45);inset:-30px}
h1{position:absolute;left:44px;top:30px;font-weight:500;font-size:50px;letter-spacing:.04em}
.logo{position:absolute;right:44px;top:26px;height:70px}
.g{position:absolute;left:44px;top:122px;display:grid;grid-template-columns:repeat(4,${W}px);gap:18px 16px}
.t{width:${W}px;height:${H}px;overflow:hidden;border-radius:12px;position:relative;background:#fff}.t img{position:absolute}
p{font-size:30px;line-height:1;padding:12px 4px 4px}</style>
<div class=bg></div><h1>ろくろで、ハガルを作る。</h1><img class=logo src="${logo}"><div class=g>${steps.map(([f, t, x, y, w]) => { const k = W / w; return `<div><div class=t><img src="${uri(`shots/${f}.png`)}" style="width:${390 * k}px;left:${-x * k}px;top:${-y * k}px"></div><p>${t}</p></div>`; }).join('')}</div>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  for (const [name, html] of [['suien-A01-rokuro', card], ['rokuro-steps', process_]]) {
    await p.setContent('<!doctype html><meta charset=utf-8>' + html); await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(__dirname, name + '.png') });
  }
  await b.close();
})();
