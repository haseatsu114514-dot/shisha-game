// A01「ろくろを回すところからです。」用の2枚を書き出す。
// リポジトリのルートで node asset_sources/x-qa/rokuro/build.cjs
const { chromium } = require('playwright');
const fs = require('node:fs'), path = require('node:path');
const uri = f => 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, f)).toString('base64');
const logo = 'data:image/webp;base64,' + fs.readFileSync(path.join(__dirname, '../../../promo/img/logo.webp')).toString('base64');
const bg = uri('../background.png');
// 共通背景の右下のロゴは、スマホ画面の下に隠れるので塗りつぶし、別に置く
const css = `*{box-sizing:border-box;margin:0}body{width:1600px;height:900px;overflow:hidden;color:#1b1722;font-family:"Yu Mincho","Noto Serif CJK JP",serif;position:relative;
background:linear-gradient(#2b2152,#2b2152) 1374px 824px/226px 76px no-repeat,url(${bg}) 0 0/1600px 900px}`;
const cut = 'polygon(.3% 1.2%,24% 0,51% 1.6%,77% .2%,99.6% 1.1%,100% 34%,99.2% 68%,99.8% 99%,73% 100%,46% 98.6%,22% 99.8%,0 98.8%,.7% 61%,0 30%)';
const card = `<style>${css}
.slip{position:absolute;left:48px;top:176px;width:722px;height:520px;background:#fff;clip-path:${cut}}
.q{position:absolute;left:96px;top:212px;font:italic 100px/1 "Georgia","Times New Roman",serif;color:#d93a2b}
.qt{position:absolute;left:196px;top:224px;font-size:56px;font-weight:600;line-height:1.36;white-space:nowrap}
.a{position:absolute;left:104px;top:432px;font-size:78px;font-weight:900;line-height:1.42;white-space:nowrap}
.mark{position:absolute;left:104px;top:800px;width:170px}
.ph{position:absolute;width:368px;height:796px;top:52px;border-radius:26px;overflow:hidden;border:6px solid #fff}.ph img{width:100%;display:block}</style>
<div class=slip></div><div class=q>Q</div><div class=qt>シーシャは<br>どこから作れるの？</div><div class=a>ろくろを回す<br>ところからです。</div><img class=mark src="${logo}">
<div class=ph style="left:800px"><img src="${uri('shots/00-intro.png')}"></div><div class=ph style="left:1188px"><img src="${uri('shots/01-center.png')}"></div>`;
// [画像, 題, 画面の切り出し位置 x,y,幅（390px幅の画面での値）]
const steps = [['01-center', '芯出し', 0, 222, 390], ['02-open', 'くぼみ', 0, 222, 390], ['03b-pull', '挽き上げ', 114, 226, 276], ['04-shape', '形', 0, 209, 390],
  ['05-cut', '糸切り', 0, 205, 390], ['06-holes', '通気穴', 47, 299, 296], ['07-kiln', '窯焼き', 47, 299, 296], ['08-fired', '焼き上がり', 30, 111, 330]];
const W = 350, H = 290;
const process_ = `<style>${css}
h1{position:absolute;left:40px;top:24px;padding:10px 44px 14px 28px;background:#fff;clip-path:${cut};font-weight:900;font-size:50px;line-height:1.3}
.logo{position:absolute;right:44px;top:30px;height:74px}
.g{position:absolute;left:40px;top:130px;display:grid;grid-template-columns:repeat(4,${W + 20}px);gap:16px 13px}
.g>div{background:#fff;padding:10px 10px 0}
.t{width:${W}px;height:${H}px;overflow:hidden;position:relative;background:#fff}.t img{position:absolute}
p{font-size:32px;font-weight:700;line-height:1;padding:11px 4px 14px}</style>
<h1>ろくろで、ハガルを作る。</h1><img class=logo src="${logo}"><div class=g>${steps.map(([f, t, x, y, w]) => { const k = W / w; return `<div><div class=t><img src="${uri(`shots/${f}.png`)}" style="width:${390 * k}px;left:${-x * k}px;top:${-y * k}px"></div><p>${t}</p></div>`; }).join('')}</div>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  for (const [name, html] of [['suien-A01-rokuro', card], ['rokuro-steps', process_]]) {
    await p.setContent('<!doctype html><meta charset=utf-8>' + html); await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(__dirname, name + '.png') });
  }
  await b.close();
})();
