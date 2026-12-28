// ろくろ（陶芸のミニゲーム・remake/previews/rokuro/）を実際のブラウザで: 実寸の縦画面が収まる、はじめの札と「？」の遊び方、
// 手で芯出しを進められる、立体（WebGL）の手と道具の絵・2D に戻した時も遊べる、本編から開いた時（iframe・?embed=1）に「これにする」で結果を1回だけ送って閉じる、画像が読める。
// 合図とゲージは操作面の上の帯（押す指で隠れない所）に出し、工程の目安・仕上げの流れ・結果の工程ごとの点を読める（Issue #5149）。
// サーバーを8123で起動後: node remake/test/browser/rokuro_preview.mjs（ARTIFACT_DIR に画面を保存）
import { savePortrait } from "./portrait.mjs";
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
    assert(fit.inside && fit.scroll, `実寸の縦画面が収まる ${JSON.stringify(fit)}`);
    assert(fit.w > 380, 'スマホの幅いっぱいに使う');
    assert.equal(await page.locator('#board').evaluate(el => getComputedStyle(el).transform), 'none', '縦画面をそのまま使う');
    assert.equal(await page.locator('#board').evaluate(el => el.clientHeight), 844);
    assert.deepEqual(await page.locator('.families button').evaluateAll(bs => bs.map(b => b.dataset.family)), ['straight', 'phunnel']);
    await page.locator('.families [data-family=phunnel]').tap();
    assert.equal((await snap(page)).family, 'phunnel');
    assert.match(await page.locator('#pattern-note').innerText(), /保温系/);
    assert.match(await page.locator('#intro-art').getAttribute('src'), /wan_phunnel\.webp$/);
    await page.locator('.families [data-family=straight]').tap();
    assert.match(await page.locator('#pattern-note').innerText(), /直熱系/);
    await page.locator('[data-pattern="hira"]').tap();
    assert.match(await page.locator('#intro-art').getAttribute('src'), /hira\.webp$/);
    assert.match(await page.locator('#pattern-note').innerText(), /13g/);
    await page.locator('#glaze-sample').tap();
    assert.equal(await page.locator('#glaze-sample').getAttribute('aria-pressed'), 'true');
    await page.locator('#glaze-sample').tap();
    assert(await page.locator('#exit').isHidden(), '← は本編から開いた時だけ');
    assert(await page.locator('#intro').isVisible());
    assert.equal(await page.locator('#say').getAttribute('data-line'), 'ready', '始める前もメグルが一言');
    await savePortrait(page, { path: `${out}/phone-intro.png` });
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
    await savePortrait(page, { path: `${out}/phone-help.png` });
    await page.locator('#howto-close').tap();
    assert(await page.locator('#howto').isHidden());
    // ペダルを踏んで、画面上の合図だけを見ながら押す・離すを繰り返す。
    const pedal = await page.locator('.pedal-track').boundingBox(), pad = await page.locator('#pad').boundingBox();
    await page.mouse.click(pedal.x + pedal.width / 2, pedal.y + pedal.height * 0.15);
    assert((await snap(page)).pedal > 0.75, 'ペダルの上を押すと速く回る');
    await page.locator('#coach').filter({ hasText: '押す・離す' }).waitFor();
    // 読む所（合図・ゲージ）は押す所（土）の外。押している指の下で「押す」が「離す」に変わらない
    const cue = await page.locator('#cue').boundingBox();
    assert(cue.y + cue.height <= pad.y + 1, `合図の帯は土より上 ${JSON.stringify({ cue, pad })}`);
    assert.equal(await page.locator('#pad #pad-word, #pad .gauge').count(), 0, '合図とゲージを土の上に置かない');
    assert(await page.locator('#cue .gauge').isVisible(), '芯出しのゲージは合図の帯に出す');
    assert.equal(await page.locator('#coach-why').getAttribute('data-chip'), '目安', '工程の成功の目安を出す');
    assert.match(await page.locator('#coach-why').innerText(), /ぶれ/);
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
    // 適温の幅には比べる基準、評価には工程ごとの点（重み付き）、性能は形で決まること
    assert.equal(await frame.locator('#res-width-base').textContent(), '標準 ×1.00');
    assert.match(await frame.locator('#res-why').textContent(), /性能は形で決まり、評価では変わらない/);
    assert.deepEqual(await frame.locator('#res-steps li small').allTextContents(), ['芯出し', 'くぼみ', '挽き上げ', '形', '糸切り']);
    assert.match(await frame.locator('#res-score-head').textContent(), /^評価S（\d+点）/);
    assert.deepEqual(await page.evaluate(() => window.__messages), [], '「これにする」の前は何も送らない');
    assert.deepEqual([await frame.locator('#res-tier-name').textContent(), await frame.locator('#res-tier-text').textContent()],
      ['初級', 'クリア！ 中級が開いた'], '結果の札に段とクリア');
    const turntable = frame.locator('#res-fired');
    await turntable.waitFor();
    await frame.getByRole('button', { name: '右に回す' }).click();
    assert.equal(await turntable.getAttribute('data-angle'), '30', '焼き上がりを別の角度から見られる');
    await savePortrait(page, { path: `${out}/embed-result-${shape}.png` });
    if (shape === 'tsutsu') {
      // 2作目はファンネル。棚から1作目に戻しても選択だけでは送信しない。
      await frame.locator('#again').click();
      await frame.locator('.families [data-family="phunnel"]').click();
      await frame.locator('#start').click();
      await until(frame, '2作目を見本棚へ', s => s.phase === 'result');
      assert.equal((await snap(frame)).result.family, 'phunnel');
      await frame.locator('#shelf-open').click();
      await frame.locator('#shelf-pieces li:last-child button').click();
      assert.equal((await snap(frame)).result.family, 'straight');
      assert.deepEqual(await page.evaluate(() => window.__messages), []);
    }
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
    assert.equal(result.family, 'straight', '確認中の見本だけを窯に入れる');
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
    // 糸切りのあとは見るだけの仕上げ。操作の欄をしまい、流れの札でいまの段を示す
    assert(await page.locator('.controls').isHidden(), '仕上げの間は操作の欄を出さない');
    assert(await page.locator('.finish-auto').isVisible(), '操作がいらないことを出す');
    assert.equal(await page.locator('#finish-flow li.now').getAttribute('data-stage'), 'holes');
    await page.locator('#finishing[data-finishing-stage="kiln"]').waitFor();
    assert.equal(await page.locator('#finish-flow li.now').getAttribute('data-stage'), 'kiln');
    assert(await page.locator('#finish-count').isHidden(), '窯焼きには穴のカウンターを出さない');
    await until(page, '結果の札', s => s.phase === 'result');
    assert.equal(await page.locator('#finish-count').getAttribute('aria-valuenow'), '5', '焼き上がりまでに5つの穴を開ける');
    const turntable = page.locator('#res-fired');
    await turntable.waitFor();
    const glazePixel = () => turntable.evaluate(canvas => Array.from(canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data));
    assert(await page.locator('#res-steps').isHidden(), '最初は総合点だけ見せる');
    await page.locator('#res-score-head').click();
    assert(await page.locator('#res-steps').isVisible(), '工程ごとの点を開ける');
    const normalSize = await turntable.boundingBox();
    await page.locator('#zoom').click();
    const large = await turntable.boundingBox();
    assert(large.width > normalSize.width * 1.5 && large.y + large.height <= 667, '器を拡大できる');
    assert(await page.locator('#res-steps').isHidden());
    await page.locator('#overhead').click();
    assert.equal(await page.locator('#overhead').getAttribute('aria-pressed'), 'true');
    assert(await turntable.isHidden() && await page.locator('#res-cool').isVisible(), '上から五つの通気穴を見る');
    await page.locator('#overhead').click();
    assert(await turntable.isVisible(), '回転表示に戻る');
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
    await page.locator('#zoom').click();
    assert(await page.locator('#res-steps').isVisible());
    assert.equal((await snap(page)).gl, false);
    assert.equal((await snap(page)).tier, 'easy');
    await page.locator('#again').click();
    assert(await page.locator('#intro').isVisible(), '「もう一度」は、はじめの札（段を選び直す）');
    assert(await page.locator('#tier-picker').isHidden());
    await page.locator('#tier-select').click();
    assert(await page.locator('#tier-picker').isVisible());
    assert(await page.locator('[data-test="rokuro-tier-normal"]').isEnabled(), '初級をクリアすると中級が開く');
    assert(await page.locator('[data-test="rokuro-tier-hard"]').isDisabled(), '上級は中級をクリアするまで閉じたまま');
    assert.equal(await page.locator('[data-test="rokuro-tier-hard"] small').innerText(), '', '閉じた段に開き方は書かない（2026-12-19 オーナー）');
    const fit = await page.locator('#intro').evaluate(el => {
      const card = el.getBoundingClientRect(), talk = document.querySelector('.talk').getBoundingClientRect();
      return { bottom: card.bottom, talk: talk.top };
    });
    assert(fit.bottom <= fit.talk + 1, `はじめの札がメグルの一言にかからない ${JSON.stringify(fit)}`);
    await savePortrait(page, { path: `${out}/tiers-again.png` });
    await page.locator('[data-test="rokuro-tier-normal"]').click();
    assert(await page.locator('#tier-picker').isHidden());
    assert.equal(await page.locator('#tier-select').innerText(), '中級');
    assert.equal(await page.locator('[data-test="rokuro-tier-normal"]').getAttribute('aria-pressed'), 'true');
    await page.locator('#start').click();
    const s = await snap(page);
    assert.equal(s.tier, 'normal');
    assert.deepEqual(s.sessionClears, ['easy']);
    assert.deepEqual(errors, []);
    await context.close();
  }

  // 小さいスマホ（320×568）: 結果の札が空いた高さを使い、「これにする」を押しやすい大きさにする。メグルの一言にかからない
  {
    const context = await browser.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(page_url('mute=1&tier=easy&pilot=auto&shape=hira&family=phunnel&rate=6'));
    await until(page, '結果の札', s => s.phase === 'result');
    assert.equal((await snap(page)).result.hagal.id, 'rokuro_hira_phunnel');
    assert.equal(await page.locator('#finish-count').getAttribute('aria-valuemax'), '1');
    assert.equal(await page.locator('#finish-count').getAttribute('aria-valuenow'), '1');
    assert.match(await page.locator('#res-family').textContent(), /ファンネル.*保温系/);
    await page.locator('#res-fired').waitFor();
    await page.locator('#res-score-head').click();
    assert(await page.locator('#res-steps').isVisible());
    const box = await page.evaluate(() => {
      const r = id => document.querySelector(id).getBoundingClientRect();
      return { keep: r('#keep'), again: r('#again'), card: r('#result'), talk: r('.talk'), steps: r('#res-steps') };
    });
    assert(box.keep.height >= 40 && box.again.height >= 40, `ボタンは40px以上 ${JSON.stringify(box.keep)}`);
    assert(box.keep.bottom <= 568 && box.card.bottom <= box.talk.top + 1, `札はメグルの一言の上に収まる ${JSON.stringify(box)}`);
    assert(box.steps.bottom <= box.keep.top, '工程ごとの点はボタンの上');
    await savePortrait(page, { path: `${out}/small-result.png` });
    assert.deepEqual(errors, []);
    await context.close();
  }

  // 親指だけで土に触れずに成形。短い上スライドと中断・連続入力を小型端末で確認する。
  {
    const context = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(page_url('mute=1&gl=0'));
    await page.locator('#tier-select').tap();
    await page.locator('#tier-close').tap();
    await page.locator('#start').tap();
    const pad = await page.locator('#pad').boundingBox();
    const scene = await page.locator('#scene').boundingBox();
    assert(pad.width >= 260 && pad.height >= 84 && pad.y >= scene.y + scene.height + 44, '指を動かす場所と器を離す');
    const cdp = await context.newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: x == null ? [] : [{ x, y, id: 1 }],
    });
    const x = pad.x + pad.width * .72, y = pad.y + pad.height * .8;
    await touch('touchStart', x, y);
    await until(page, '長押しで芯を出す', s => s.step === 'open');
    assert.equal((await snap(page)).depth, 0);
    await touch('touchEnd');
    await touch('touchStart', x, y - 30);
    await touch('touchMove', x + 8, y - 18);
    await page.locator('#pad-word').filter({ hasText: /^離す$/ }).waitFor();
    await touch('touchEnd');
    await until(page, '長押しでくぼみを作る', s => s.step === 'pull');
    await page.locator('#board[data-step="pull"]').waitFor();
    const stroke = await page.locator('#pad').evaluate(el => parseFloat(el.style.getPropertyValue('--stroke')));
    assert(stroke > 0 && stroke <= pad.height - 40, '指先に余白を残してパッド内で上まで届く');
    await touch('touchStart', x, y);
    await touch('touchMove', x, y - stroke / 2);
    await until(page, '押した位置から相対的に動く', s => Math.abs(s.handY - .5) < .03);
    await savePortrait(page, { path: `${out}/small-pull.png` });
    await touch('touchCancel');
    assert.deepEqual((await snap(page)).pulls, []);
    for (const start of [x, pad.x + pad.width * .26]) {
      await touch('touchStart', start, y);
      await touch('touchMove', start + 5, y - stroke);
      await touch('touchEnd');
    }
    await until(page, '短いスライド2回で形へ', s => s.step === 'shape' && s.pulls.length === 2);
    await page.locator('[data-easy-shape="wan"]').tap();
    await page.locator('#pad').tap();
    await until(page, 'タップで糸切り', s => s.done && !s.result.twisted);
    assert.deepEqual(errors, []);
    await context.close();
  }

  // 3. 夜の工房。スマホを縦にして、実際のタッチで土を直接挽く。自由な順で穴を抜き、焼き上がりまで進める。
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(page_url('mute=1&time=night&gl=0'));
    await page.locator('#say[data-line=ready]').waitFor();
    await page.locator('#start').tap();
    const fit = await fits(page);
    assert(fit.inside && fit.h === 844 && fit.w === 390, `縦の実寸 ${JSON.stringify(fit)}`);
    assert(await page.evaluate(() => document.getElementById('studio').src.includes('night')), '?time=night で夜の工房');
    const cdp = await context.newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: x == null ? [] : [{ x, y, id: 1 }],
    });
    const scene = await page.locator('#scene').boundingBox();
    const x = scene.x + scene.width / 2, y = scene.y + scene.height * .70;
    await touch('touchStart', x - 70, y);
    await touch('touchMove', x, y);
    await until(page, '芯が出る', s => s.step === 'open');
    assert.equal((await snap(page)).depth, 0);
    await touch('touchEnd');
    await touch('touchStart', x, y - 160);
    await touch('touchMove', x, y - 35);
    await page.locator('#pad-word').filter({ hasText: /^離す$/ }).waitFor();
    await touch('touchEnd');
    await until(page, '挽き上げ', s => s.step === 'pull');
    await page.waitForFunction(() => document.getElementById('scene').style.getPropertyValue('--lift-travel'));
    const distance = await page.locator('#scene').evaluate(el => parseFloat(el.style.getPropertyValue('--lift-travel')));
    assert(distance >= 64);
    await touch('touchStart', x, y);
    await touch('touchMove', x, y - distance / 2);
    await until(page, '器の下から挽き始めても半分の移動で半分の高さになる', s => Math.abs(s.handY - .5) < .02);
    await touch('touchCancel');
    assert.deepEqual((await snap(page)).pulls, [], 'OSに中断された指は採点しない');
    const pad = await page.locator('#pad').boundingBox();
    for (const [bottom, distance] of [[y, scene.height * .48], [pad.y + pad.height * .9, pad.height * .84]]) {
      await touch('touchStart', x, bottom);
      for (let i = 1; i <= 10; i++) await touch('touchMove', x, bottom - distance * i / 10);
      await touch('touchEnd');
    }
    await until(page, '形の札', s => s.step === 'shape');
    await touch('touchStart', x, y);
    await touch('touchMove', x + 100, y);
    await touch('touchEnd');
    const preview = await snap(page);
    assert(preview.shapeX > .5 && preview.shape === null, '広げた口を確認してから札を選べる');
    await savePortrait(page, { path: `${out}/phone-night.png` });
    await page.locator('[data-easy-shape="tsutsu"]').tap();
    await until(page, '糸切り', s => s.step === 'cut');
    await touch('touchStart', x, y);
    await touch('touchMove', x + scene.width * .12, y);
    await touch('touchEnd');
    assert.equal((await snap(page)).done, false);
    assert.equal(await page.locator('#pop.show').innerText(), 'もう少し長く横に引こう');
    await touch('touchStart', x - 70, y);
    await touch('touchMove', x + 70, y);
    await touch('touchEnd');
    await until(page, '成形完了', s => s.done);
    const punch = page.locator('#punch');
    await punch.waitFor();
    const r = await punch.boundingBox();
    assert(Math.abs(r.width - r.height) < 1 && r.width > 290, '半乾きの器を真上から大きく見る');
    const punchAt = (a, b) => page.touchscreen.tap(r.x + r.width * (.5 + a * .13), r.y + r.height * (.5 + b * .13));
    await punchAt(1, -1);
    await punchAt(1, -1);
    assert.equal(await page.locator('#finish-count').getAttribute('aria-valuenow'), '1', '同じ場所を二度抜かない');
    await punchAt(-1, 1);
    await savePortrait(page, { path: `${out}/phone-punch.png` });
    await punchAt(0, 0);
    await punchAt(1, 1);
    await punchAt(-1, -1);
    assert.equal(await page.locator('#finish-count').getAttribute('aria-valuenow'), '5');
    await page.locator('#finishing[data-finishing-stage="kiln"]').waitFor();
    await page.waitForTimeout(800);
    await savePortrait(page, { path: `${out}/phone-kiln.png` });
    await page.locator('#keep').tap();
    const end = await snap(page);
    assert(end.kept && end.result.shape === 'tsutsu' && !end.result.twisted, '選んだ器を決定');
    assert.deepEqual(errors, []);
    await context.close();
  }
} finally {
  await browser.close();
}
console.log('rokuro preview ok');
