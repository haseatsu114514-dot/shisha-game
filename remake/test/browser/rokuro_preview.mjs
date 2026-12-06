// ろくろ（陶芸のミニゲーム・remake/previews/rokuro/）を実際のブラウザで: 縦の板が画面に収まる、はじめの札と「？」の遊び方、
// 手で芯出しを進められる、立体（WebGL）の手と道具の絵・2D に戻した時も遊べる、本編から開いた時（iframe・?embed=1）に「これにする」で結果を1回だけ送って閉じる、画像が読める。
// サーバーを8123で起動後: node remake/test/browser/rokuro_preview.mjs（ARTIFACT_DIR に画面を保存）
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE_URL || 'http://127.0.0.1:8123/remake/';
const root = base.endsWith('/') ? base : `${base}/`;
const page_url = query => new URL(`previews/rokuro/index.html?${query}`, root).href;
const out = path.resolve(process.env.ARTIFACT_DIR || 'work/rokuro-preview');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}) });

const snap = frame => frame.evaluate(async () => (await import('./app.mjs')).snapshot());
async function until(frame, label, ok, timeout = 30000) {
  const end = Date.now() + timeout;
  let state;
  do {
    state = await snap(frame);
    if (ok(state)) return state;
    await new Promise(resolve => setTimeout(resolve, 50));
  } while (Date.now() < end);
  assert.fail(`${label} を待てなかった: ${JSON.stringify(state)}`);
}
const fits = page => page.evaluate(() => {
  const r = document.getElementById('board').getBoundingClientRect();
  return { inside: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, scroll: document.documentElement.scrollWidth <= innerWidth + 1, w: r.width, h: r.height };
});

try {
  // 1. 単独で開く（スマホの縦）: 板が収まる。← は出さない。はじめの札 → 手で芯出し
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(page_url('mute=1&tier=normal'));
    await page.locator('#say[data-line=ready]').waitFor();
    const fit = await fits(page);
    assert(fit.inside && fit.scroll, `縦の板が画面に収まる ${JSON.stringify(fit)}`);
    assert(fit.w > 380, 'スマホの幅いっぱいに使う');
    assert(await page.locator('#exit').isHidden(), '← は本編から開いた時だけ');
    assert(await page.locator('#intro').isVisible());
    assert.equal(await page.locator('#say').getAttribute('data-line'), 'ready', '始める前もメグルが一言');
    await page.screenshot({ path: `${out}/phone-intro.png` });
    // 立体（WebGL）で描けるブラウザでは、自分の目から見た手と道具の絵が読める（描けない時は 2D の描き方に戻る）。
    // 芯出しの持ち時間を使わないよう、始める前に確かめる
    if ((await snap(page)).gl) {
      const pov = await page.evaluate(async () => {
        const { POV_ART } = await import('./pov.mjs');
        await Promise.all(Object.values(POV_ART).map(im => im.decode().catch(() => {})));
        return Object.entries(POV_ART).filter(([, im]) => !(im.naturalWidth > 0)).map(([name]) => name);
      });
      assert.deepEqual(pov, [], '手と道具の絵が読めない');
    }
    await page.locator('#start').tap();
    assert.equal((await snap(page)).phase, 'play');
    assert(await page.locator('#intro').isHidden());
    // 「？」で遊び方。開いている間は進まない
    await page.locator('#help').tap();
    assert(await page.locator('#howto').isVisible());
    assert.equal(await page.locator('#howto li').count(), 5, '5工程の説明');
    await page.screenshot({ path: `${out}/phone-help.png` });
    await page.locator('#howto-close').tap();
    assert(await page.locator('#howto').isHidden());
    // ペダルを踏んで、パッドの合図だけを見ながら押す・離すを繰り返す。
    const pedal = await page.locator('.pedal-track').boundingBox(), pad = await page.locator('#pad').boundingBox();
    await page.mouse.click(pedal.x + pedal.width / 2, pedal.y + pedal.height * 0.15);
    assert((await snap(page)).pedal > 0.75, 'ペダルの上を押すと速く回る');
    await page.locator('#coach').filter({ hasText: '押す・離す' }).waitFor();
    await page.mouse.move(pad.x + pad.width / 2, pad.y + pad.height / 2);
    const waitForCue = word => page.waitForFunction(cue =>
      document.getElementById('board').dataset.step !== 'center' || document.getElementById('pad-word').textContent === cue,
    word, { timeout: 5000 });
    for (let i = 0; i < 25 && (await snap(page)).step === 'center'; i++) {
      await waitForCue('押す');
      await page.mouse.down();
      await waitForCue('離す');
      await page.mouse.up();
    }
    const state = await snap(page);
    assert.equal(state.step, 'open', `手で芯出しを終えられる ${JSON.stringify(state)}`);
    assert(state.scores.center >= 85, `合図どおりなら芯出しが安定する ${state.scores.center} ${JSON.stringify({ time: state.time, gl: state.gl, speed: state.speed })}`);
    assert(await page.locator('#lamps li[data-step="center"]').evaluate(el => el.classList.contains('done')), '終えた工程のランプ');
    assert(await page.locator('#lamps li[data-step="open"]').evaluate(el => el.classList.contains('now')), 'いまの工程のランプ');
    assert.deepEqual(errors, []);
    await context.close();
  }

  // 2. 本編から開く（iframe・?embed=1）: 自動操縦で最後まで → 結果の札 → 「これにする」で結果を1回だけ送り、閉じる合図
  for (const [shape, capacity] of [['tsutsu', 18], ['hira', 13]]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(root);
    await page.evaluate(src => {
      window.__messages = [];
      addEventListener('message', event => { if (event.origin === location.origin) window.__messages.push(event.data); });
      document.body.replaceChildren();
      const frame = Object.assign(document.createElement('iframe'), { src, id: 'rokuro' });
      Object.assign(frame.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', border: '0' });
      document.body.append(frame);
    }, page_url(`embed=1&mute=1&pilot=auto&shape=${shape}&rate=4`));
    const frame = await (await page.waitForSelector('#rokuro')).contentFrame();
    await frame.locator('#say[data-line=ready], #board[data-phase=play]').first().waitFor({ state: 'attached' });
    assert(await frame.locator('#exit').isVisible(), '本編から開くと ← が出る');
    await until(frame, '結果の札', s => s.phase === 'result');
    await frame.locator('#result').waitFor();
    const shown = await frame.evaluate(async () => ({
      name: document.getElementById('res-name').textContent,
      capacity: document.getElementById('res-capacity').textContent,
      grade: document.getElementById('res-grade').textContent,
      images: await Promise.all(['res-cool', 'res-hot', 'studio', 'face'].map(async id => {
        const image = document.getElementById(id);
        await image.decode().catch(() => {});
        return [id, image.complete && image.naturalWidth > 0];
      })),
    }));
    assert.equal(shown.capacity, `${capacity}g`);
    assert.equal(shown.grade, 'S');
    assert.match(shown.name, /^雲窯の(筒|平)ハガル$/);
    for (const [id, ok] of shown.images) assert(ok, `画像が読めない: ${id}`);
    assert.deepEqual(await page.evaluate(() => window.__messages), [], '「これにする」の前は何も送らない');
    assert.deepEqual([await frame.locator('#res-tier-name').textContent(), await frame.locator('#res-tier-text').textContent()],
      ['初級', 'クリア！ 中級が開いた'], '結果の札に段とクリア');
    const turntable = frame.locator('#res-fired');
    await turntable.waitFor();
    await frame.getByRole('button', { name: '右に回す' }).click();
    assert.equal(await turntable.getAttribute('data-angle'), '30', '焼き上がりを別の角度から見られる');
    await page.screenshot({ path: `${out}/embed-result-${shape}.png` });
    await frame.locator('#keep').click();
    await page.waitForFunction(() => window.__messages.length >= 2);
    await frame.locator('#keep').click({ force: true }).catch(() => {});
    await page.waitForTimeout(200);
    const messages = await page.evaluate(() => window.__messages);
    assert.equal(messages.length, 2, `結果1回と閉じる合図だけ: ${JSON.stringify(messages)}`);
    const [result, exit] = messages;
    assert.equal(result.type, 'rokuro-result');
    assert.equal(result.version, 2);
    assert.equal(result.shape, shape);
    assert.equal(result.tier, 'easy', '本編が段を渡さなければ初級だけ');
    assert.deepEqual(result.clears, ['easy']);
    assert.equal(result.hagal.capacity, capacity);
    assert.equal(result.hagal.glaze, 'thermo');
    assert.deepEqual(exit, { type: 'rokuro-exit' });
    assert.deepEqual(errors, []);
    await context.close();
  }

  // 段の札: 閉じた段は選べない。クリアすると、「もう一度」で戻ったはじめの札で、ひとつ上の段を選べる
  {
    const context = await browser.newContext({ viewport: { width: 375, height: 667 } });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    // ?gl=0: 立体を使わない 2D の描き方でも最後まで挽ける
    await page.goto(page_url('mute=1&tiers=easy&tier=easy&pilot=auto&shape=wan&rate=4&gl=0'));
    await page.evaluate(async () => {
      for (const name of ['tsutsu', 'wan', 'hira', 'tool_refined', 'hole', 'plug', 'kiln']) {
        const image = new Image();
        image.src = `../../img/ui/rokuro/finish_${name}.webp`;
        await image.decode();
      }
    });
    await page.locator('#finishing').waitFor({ state: 'visible' });
    await page.locator('#finishing[data-finishing-stage="kiln"]').waitFor();
    assert(await page.locator('#finish-count').isHidden(), '窯焼きには穴のカウンターを出さない');
    await until(page, '結果の札', s => s.phase === 'result');
    assert.equal(await page.locator('#finish-count').getAttribute('aria-valuenow'), '5', '焼き上がりまでに5つの穴を開ける');
    const turntable = page.locator('#res-fired');
    await turntable.waitFor();
    const glazePixel = () => turntable.evaluate(canvas => Array.from(canvas.getContext('2d').getImageData(144, 144, 1, 1).data));
    const heatLabel = page.locator('#heat-label');
    assert.equal(await heatLabel.innerText(), '常温・藍');
    const [coldRed, , coldBlue, coldAlpha] = await glazePixel();
    assert(coldAlpha > 0 && coldBlue > coldRed, '冷たい見本は藍が見える');
    await page.locator('#heat-toggle').click();
    await heatLabel.filter({ hasText: '温まった色・朱' }).waitFor();
    const [hotRed, , hotBlue, hotAlpha] = await glazePixel();
    assert(hotAlpha > 0 && hotRed > hotBlue, '温めた見本は朱が見える');
    await page.locator('#heat-toggle').click();
    await heatLabel.filter({ hasText: '常温・藍' }).waitFor();
    assert.equal((await snap(page)).gl, false);
    assert.equal((await snap(page)).tier, 'easy');
    await page.locator('#again').click();
    assert(await page.locator('#intro').isVisible(), '「もう一度」は、はじめの札（段を選び直す）');
    assert(await page.locator('[data-test="rokuro-tier-normal"]').isEnabled(), '初級をクリアすると中級が開く');
    assert(await page.locator('[data-test="rokuro-tier-hard"]').isDisabled(), '上級は中級をクリアするまで閉じたまま');
    assert.equal(await page.locator('[data-test="rokuro-tier-hard"] small').innerText(), '中級クリアで開く');
    const fit = await page.locator('#intro').evaluate(el => {
      const card = el.getBoundingClientRect(), talk = document.querySelector('.talk').getBoundingClientRect();
      return { bottom: card.bottom, talk: talk.top };
    });
    assert(fit.bottom <= fit.talk + 1, `はじめの札がメグルの一言にかからない ${JSON.stringify(fit)}`);
    await page.screenshot({ path: `${out}/tiers-again.png` });
    await page.locator('[data-test="rokuro-tier-normal"]').click();
    assert.equal(await page.locator('[data-test="rokuro-tier-normal"]').getAttribute('aria-pressed'), 'true');
    await page.locator('#start').click();
    const s = await snap(page);
    assert.equal(s.tier, 'normal');
    assert.deepEqual(s.sessionClears, ['easy']);
    assert.deepEqual(errors, []);
    await context.close();
  }

  // 3. 横長の画面（PC）でも、縦の板が真ん中に収まる。← で閉じる合図
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    await page.goto(page_url('mute=1&time=night'));
    await page.locator('#say[data-line=ready]').waitFor();
    await page.locator('#start').click();
    const fit = await fits(page);
    assert(fit.inside, `横長でも収まる ${JSON.stringify(fit)}`);
    assert(fit.h > 700, '高さいっぱいに使う');
    assert(await page.evaluate(() => document.getElementById('studio').src.includes('night')), '?time=night で夜の工房');
    await page.screenshot({ path: `${out}/pc-night.png` });
    await context.close();
  }
} finally {
  await browser.close();
}
console.log('rokuro preview ok');
