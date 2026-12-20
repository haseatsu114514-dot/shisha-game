// 斧投げの的（board.js の timber() と paint() と同じ寸法・色・書体）を、木目なしの透明な層として描く。
// 背景の絵（隣のレーンの的など）に重ねるための素材。キルショットは「宣言できる」印（水色の角）なしの青だけ。
import { chromium } from 'playwright';
import fs from 'node:fs';
const [out, label = '', pxPerUnit = '512', base = 'http://127.0.0.1:8123/remake/'] = process.argv.slice(2);
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 400, height: 400 } });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto(base + 'axe-rush/style.css');
const url = await page.evaluate(async ({ label, unit }) => {
  const { RINGS, LINE, KILLS, CLUSTERS, BOARD } = await import('/remake/js/minigames/axe-model.js');
  const R = 134, ink = '#241820', cyan = '#47f7ff';
  const k = unit / R; // canvas px per board-canvas px
  const half = 1.32 * unit; // ring 1 (=1 unit) plus the corner bolts / label margin
  const W = Math.ceil(BOARD.right * unit + 4), H = Math.ceil(BOARD.bottom * unit + 4);
  const cv = document.createElement('canvas');
  cv.width = 2 * W; cv.height = 2 * H;
  const c = cv.getContext('2d');
  c.translate(W, H); c.scale(k, k);
  const disk = (x, y, r, fill, stroke, width = 1) => { c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); } };
  const line = (x, y, u, v, color, width) => { c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.strokeStyle = color; c.lineWidth = width; c.stroke(); };
  // timber(): ラベル・ハッチ・リングと数字（木目・照明・ボルトは背景の絵のものを使う）
  if (label) {
    for (const d of [-1, 1]) for (let i = 0; i < 4; i++) line(d * (90 + i * 8), -158, d * (85 + i * 8), -148, '#4f2c20', 4);
    c.fillStyle = '#392115'; c.textAlign = 'center'; c.font = 'italic 1000 15px Arial';
    c.fillText(label, 0, -148);
  }
  for (const ring of RINGS.slice(2).reverse()) disk(0, 0, ring.radius * R, ring.score % 2 ? '#b3561610' : '#fff1bf38', ink, 2 * LINE * R);
  for (const d of [-1, 1]) {
    c.font = 'italic 900 16px Arial'; c.fillStyle = ink; c.textAlign = 'center';
    for (let i = 2; i < 6; i++) c.fillText(RINGS[i].score, 0, (d * (RINGS[i].radius + RINGS[i - 1].radius) * R) / 2 + 5);
  }
  // paint(): 何も当たっていない時の赤と5、キルショットの青
  const outer = RINGS[1].radius * R, inner = RINGS[0].radius * R;
  for (const t of CLUSTERS) { const x = t.x * R, y = t.y * R; disk(x, y, outer, '#fff7ce', ink, 2 * LINE * R); disk(x, y, inner, '#fa1839'); }
  for (const kk of KILLS) { const x = kk.x * R, y = kk.y * R; disk(x, y, kk.outer * R + 3, ink, '#fff7df', 1.5); disk(x, y, kk.outer * R, '#116df8'); disk(x, y, kk.inner * R, cyan); }
  return cv.toDataURL('image/png');
}, { label, unit: Number(pxPerUnit) });
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await b.close();
