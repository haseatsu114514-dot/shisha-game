// 本編に組み込んだ縦画面。旧単体ページの入力比較とは独立して実行する。
import assert from 'node:assert/strict';
import { suite, baseURL, assertFits } from './support.mjs';
import { assertAxeStuck, flickFromHandle, stanceAt } from './axe_flick_input.mjs';

const root = page => page.locator('[data-test="axe-game"]');
const phase = (page, value) => page.waitForFunction(value => document.querySelector('[data-test="axe-game"]')?.dataset.phase === value, value);
const handle = page => page.locator('[data-test="axe-pull-handle"]');

// 本編の立ち絵（896×1200）での顔の中心。ポーズによって頭の位置が違う。
const faces = {
  player: { ready: ['serious', 472, 196], cheer: ['excited', 488, 196], surprise: ['surprise', 472, 196], watch: ['normal', 472, 196] },
  hiyori: { watch: ['axe_normal', 500, 294], cheer: ['axe_laugh', 500, 294], surprise: ['surprise', 508, 294], windup: ['ready', 454, 286] },
  maki: { watch: ['normal', 468, 164], cheer: ['smile', 468, 164], surprise: ['surprise', 468, 164], windup: ['ready', 428, 164] },
  adam: { watch: ['intense', 428, 172] },
};

// Canvas の表示だけでなく、実際に手や道具の不透明な部分が描かれたことも確認する。
async function assertDrawn(canvas) {
  assert(await canvas.isVisible());
  const pixels = await canvas.evaluate(source => {
    const sample = document.createElement('canvas');
    sample.width = sample.height = 48;
    const ctx = sample.getContext('2d');
    ctx.drawImage(source, 0, 0, 48, 48);
    return ctx.getImageData(0, 0, 48, 48).data.filter((v, i) => i % 4 === 3 && v > 128).length;
  });
  assert(pixels > 10, `${canvas} is empty`);
}

async function assertPose(field, character, pose, selector) {
  const player = character === 'player';
  const sprite = field.locator(selector || (player ? '.hajime.pose' : '.cut.pose'));
  const [face, x, y] = faces[character][pose];
  assert.equal(await sprite.getAttribute('data-pose'), pose);
  const info = await sprite.evaluate(async (frame, [x, y]) => {
    const img = frame.querySelector('img');
    await img.decode();
    // 手番の切替で横から戻ってくる位置まで待つ。
    await Promise.allSettled(frame.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished));
    const box = frame.getBoundingClientRect(), art = img.getBoundingClientRect();
    const cx = art.x + art.width * x / img.naturalWidth, cy = art.y + art.height * y / img.naturalHeight;
    return { src: img.currentSrc, overflow: getComputedStyle(frame).overflow,
      visible: cx > 0 && cx < innerWidth && cy > 0 && cy < innerHeight,
      width: box.width, height: box.height, x: (cx - box.x) / box.width, y: (cy - box.y) / box.height };
  }, [character === 'maki' && pose !== 'windup' ? 896 - x : x, y]);
  // 相手選びの構えは、手と斧を一体で描いた専用の絵を使う。
  const file = pose === 'windup' ? `/axe-rush/${character}-ready.webp` : `/chr_${player ? 'hajime' : character}_${face}.webp`;
  assert(new URL(info.src).pathname.endsWith(file), info.src);
  assert(['clip', 'hidden'].includes(info.overflow));
  assert(info.visible && Math.abs(info.width - info.height) < 1, JSON.stringify(info));
  assert(info.x > .1 && info.x < .9 && info.y > .08 && info.y < .55,
    `${character} ${pose}: ${JSON.stringify(info)}`);
  if (pose === 'windup') assert(await sprite.locator('canvas.swing').isHidden());
}

// page.clock advances the game independently of the CSS camera transition.
const settleCamera = field => field.locator('.play .lane').evaluate(el =>
  Promise.allSettled(el.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished)));

// 選択画面と会話は正面のまま。投げる二姿勢では、相手の背中越しに的が見える。
async function assertRearPose(field, rival, pose) {
  const sprite = field.locator('.cut.pose');
  assert.equal(await sprite.getAttribute('data-id'), rival);
  assert.equal(await sprite.getAttribute('data-pose'), pose);
  assert.equal(await sprite.getAttribute('data-view'), 'back');
  assert(await sprite.locator('img').isHidden());
  const canvas = sprite.locator('canvas.swing');
  await assertDrawn(canvas);
  await settleCamera(field);
  const board = await field.locator('.board').boundingBox(), body = await canvas.boundingBox();
  assert(body.x + body.width / 2 < board.x + board.width / 2 && body.y > board.y + board.height / 2,
    JSON.stringify({ rival, pose, board, body }));
  const screen = await field.boundingBox();
  assert(board.width < screen.width * .6, 'the side lanes should remain visible');
  if (pose === 'throw') {
    // 着弾前に、手の上に斧が浮いたままになっていないかを実際の描画で確認する。
    const flight = await field.evaluate(root => {
      function edge(canvas, bottom) {
        const box = canvas.getBoundingClientRect();
        const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
        const opaque = (v, i) => i % 4 === 3 && v > 200;
        const index = bottom ? data.findLastIndex(opaque) : data.findIndex(opaque);
        if (index < 0) throw Error('empty canvas during flight');
        const row = Math.floor(index / (4 * canvas.width)) + Number(bottom);
        return box.top + row * box.height / canvas.height;
      }
      const fx = root.querySelector('.board canvas + canvas');
      return { width: fx.getBoundingClientRect().width, bottom: edge(fx, true), hand: edge(root.querySelector('.cut canvas'), false) };
    });
    assert(flight.width >= screen.width && flight.bottom < flight.hand, JSON.stringify({ rival, flight }));
  }
}

async function assertReaction(field, rival, actor, points) {
  await settleCamera(field);
  assert.equal(await field.getAttribute('data-actor'), actor);
  assert.equal(await field.getAttribute('data-phase'), 'result');
  assert((await field.locator('.advice').innerText()).includes(`${points}点`));
  const bubble = field.locator('.bubble');
  assert.equal(await bubble.isVisible(), points === 8);
  if (points !== 8) assert.equal((await bubble.textContent()).trim(), '');
  await assertPose(field, 'player', points !== 8 ? 'watch' : actor === 'player' ? 'cheer' : 'surprise');
  await assertPose(field, rival, points !== 8 ? 'watch' : actor === 'opponent' ? 'cheer' : 'surprise');
  const opacity = await field.locator('.hajime, .cut').evaluateAll(poses => poses.map(el => getComputedStyle(el).opacity));
  assert.deepEqual(opacity, points === 8 ? ['1', '1'] : ['0', '0']);
  if (points !== 8) {
    const board = await field.locator('.board').boundingBox();
    const badge = await field.locator('.burst').boundingBox();
    const advice = await field.locator('.advice').boundingBox();
    if (points >= 5) {
      const screen = await field.boundingBox();
      assert(board.width > screen.width * .7 && badge.width > screen.width * .8,
        JSON.stringify({ points, board, badge, screen }));
    }
    assert(badge.y >= board.y + board.height && badge.y + badge.height <= advice.y,
      JSON.stringify({ board, badge, advice }));
  }
}

// 最初のブルの直後から、相手が投げ終えて次の投球に戻るまで。
async function checkOpponentTurn(page, rival) {
  const field = root(page);
  assert.equal(Number(await field.locator('.total strong').textContent()), 6);
  await assertReaction(field, rival, 'player', 6);
  await page.clock.runFor(400);
  assert.equal(await field.getAttribute('data-actor'), 'opponent');
  assert(await field.locator('.bubble').isVisible());
  await assertRearPose(field, rival, 'windup');
  // 自分の斧の飛行が長くなった分、相手の斧が手を離れてから位置を確認する。
  await page.clock.runFor(560);
  assert.equal(await field.getAttribute('data-actor'), 'opponent');
  assert.equal(await field.getAttribute('data-phase'), 'flight');
  assert.equal(await field.getAttribute('data-opponent-throws'), '0');
  // 自分の振りと飛行が計504msから628msに延びた分、相手のリリースも遅くなる。
  // 飛行開始の検査はそのままに、斧が手を離れたコマを測り、着弾後の時刻は変えない。
  const releaseDelay = 628 - 504;
  await page.clock.runFor(releaseDelay);
  await assertRearPose(field, rival, 'throw');
  await page.clock.runFor(900 - releaseDelay);
  assert.equal(await field.getAttribute('data-opponent-throws'), '1');
  const points = Number(await field.locator('.rival strong').textContent());
  await assertReaction(field, rival, 'opponent', points);
  await page.clock.runFor(1500);
  assert.equal(await field.getAttribute('data-actor'), 'player');
  assert.equal(await field.getAttribute('data-phase'), 'choice');
  await assertPose(field, 'player', 'ready');
  await assertPose(field, rival, 'watch');
}

async function enter(page, opponent = null, mode = 'practice') {
  await page.evaluate(async ({ opponent, mode }) => {
    const { runAxeThrow } = await import('./js/minigames/axe.js');
    const { showScreen } = await import('./js/core/ui.js');
    showScreen('none', null);
    window.axeTest = runAxeThrow({ host: document.getElementById('stage'), mode, opponent,
      difficulty: opponent === 'adam' ? 'secret' : 'normal', reducedMotion: !opponent, allowRetry: false });
  }, { opponent, mode });
  await phase(page, 'choice');
}

async function timedGame(page, mode = 'practice', open = () => enter(page, 'hiyori', mode)) {
  const start = new Date('2026-02-01T00:00:00Z');
  await page.clock.install({ time: start });
  await open();
  await page.clock.pauseAt(new Date(+start + 60000));
  const act = action => page.locator(`[data-action="${action}"]`).tap();
  const press = () => page.keyboard.press('Space');
  async function throwAt(x, y) {
    const field = root(page);
    const target = field.locator('.board');
    const wide = await target.evaluate(el => el.offsetWidth);
    await press();
    assert.equal(await field.locator('.declaration').count(), 0);
    // The first sweep waits for the camera and ignores an accidental second tap.
    await page.clock.runFor(200);
    assert.equal(await field.getAttribute('data-timing'), '0');
    await press();
    assert.equal(await field.getAttribute('data-phase'), 'horizontal');
    // The camera enlarges the target and gauge without resizing the canvas layout.
    await settleCamera(field);
    assert.equal(await target.evaluate(el => el.offsetWidth), wide);
    const zoomed = await target.boundingBox();
    const rail = await target.locator('.rail').boundingBox();
    assert(zoomed.width > (await field.boundingBox()).width * .85);
    assert(Math.abs(rail.width / zoomed.width - .8246) < .01);
    await page.clock.runFor(50 + x);
    await press();
    await page.clock.runFor(y);
    await press();
    const hand = field.locator('.hand');
    const grip = hand.locator('canvas.grip');
    const reach = hand.locator('canvas.reach');
    const release = hand.locator('canvas.release');
    const throws = await field.getAttribute('data-player-throws');
    const handCenter = () => hand.evaluate(el => {
      const box = el.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    });
    const { x: left, width } = await field.boundingBox();
    await assertDrawn(reach);
    assert(await grip.isHidden());
    const ready = await handCenter();
    await press();
    await assertDrawn(grip);
    assert(await reach.isHidden(), 'the open hand closes on the handle in the first frame');
    await page.clock.runFor(112);
    assert(await grip.isVisible());
    assert(await release.isHidden());
    const top = await handCenter();
    assert(top.x > left + width * .75 && top.y < ready.y - width * .5, 'the axe goes back over the right shoulder');
    await page.clock.runFor(32);
    assert(await grip.isVisible());
    assert(await release.isHidden());
    const chop = await handCenter();
    assert(chop.x < top.x - width * .05 && chop.y > top.y + width * .03, 'the hand swings over and down while gripping the axe');
    await page.clock.runFor(32);
    await assertDrawn(release);
    assert(await grip.isHidden());
    await assertDrawn(field.locator('.board canvas + canvas'));
    const open = await handCenter();
    assert(open.y > top.y + width * .2, 'the hand opens on the way down');
    await page.clock.runFor(64);
    assert(await release.isVisible());
    assert((await handCenter()).y > open.y + width * .5, 'the open hand follows through downwards');
    assert.equal(await field.getAttribute('data-player-throws'), throws);
    await page.clock.runFor(1274);
    assert.equal(await field.getAttribute('data-phase'), 'result');
    assert(await release.isHidden());
  }
  return { act, press, throwAt };
}

await suite('axe-rush', async check => {
  for (const [file, options, retry] of [
    ['axe-rush/hiyori-back.webp', { mode: 'versus', opponent: 'hiyori', difficulty: 'normal' }, true],
    ['dialogue/axe_tutorial.json', { tutorial: true, opponent: null, lessonContext: 'first' }, false],
  ]) {
    await check(retry ? 'stalled-rival-retry' : 'stalled-lesson-return', async page => {
      await page.clock.install();
      const gate = Promise.withResolvers();
      await page.route('**/' + file, async route => {
        await gate.promise;
        await route.continue();
      }, { times: 1 });
      try {
        await Promise.all([page.waitForRequest('**/' + file), page.evaluate(async options => {
          const { runAxeThrow } = await import('./js/minigames/axe.js');
          const { showScreen } = await import('./js/core/ui.js');
          showScreen('none', null);
          window.axeTest = runAxeThrow({ host: document.getElementById('stage'), ...options });
        }, options)]);
        await page.clock.fastForward(30001);
        const prompt = page.locator('.axe-rush dialog[open]');
        await prompt.waitFor();
        if (retry) {
          await prompt.locator('[data-action="start"]').tap();
          await phase(page, 'choice');
          assert.equal(await root(page).count(), 1);
        } else {
          await prompt.locator('[data-action="load-back"]').tap();
          const result = await page.evaluate(() => window.axeTest);
          assert(result.cancelled && result.loadFailed && !result.completed);
          assert.equal(result.throws.length, 0);
          assert.equal(await page.locator('.axe-rush').count(), 0);
        }
      } finally { gate.resolve(); }
    }, { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
  }

  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    await check(`portrait-${viewport.width}-maki-guide`, async page => {
      await page.evaluate(async () => {
        const { runAxeThrow } = await import('./js/minigames/axe.js');
        const { showScreen } = await import('./js/core/ui.js');
        showScreen('none', null);
        window.axeTest = runAxeThrow({ host: document.getElementById('stage'), extra: true,
          mode: 'practice', division: 'rec', divisions: ['rec'], axes: ['house'] });
      });
      const home = page.locator('.axe-rush .home');
      const guide = home.locator('[data-test="venue-host-maki"]');
      const line = guide.locator('[data-test="venue-host-line"]');
      const greeting = await line.innerText();
      await home.locator('img').evaluateAll(nodes => Promise.all(nodes.map(img => img.decode())));
      await assertFits(page, '.axe-rush .home button');
      await guide.tap();
      assert.notEqual(await line.innerText(), greeting);
      await guide.locator('img').evaluate(img => img.decode());
      await home.locator('[data-mode="versus"]').tap();
      await page.locator('.axe-rush [data-action="menu"]').tap();
      assert.equal(await line.innerText(), greeting);
      await home.locator('[data-test="axe-cancel"]').tap();
      await home.waitFor({ state: 'detached' });
    }, { viewport, isMobile: true, hasTouch: true, pageReadySelector: '[data-test="vt-title-menu"]' });

    await check(`portrait-${viewport.width}-killshot-and-grip-recovery`, async page => {
      await enter(page);
      const picker = root(page).locator('[data-action="call"]');
      const declaration = root(page).locator('.board .declaration');
      const base = await picker.boundingBox();
      assert(base && base.width >= 44 && base.height >= 40);
      let blue;
      for (const [id, name] of [['upper-left', '左上'], ['upper-right', '右上'], ['lower-left', '左下'], ['lower-right', '右下'], ['']]) {
        await page.touchscreen.tap(base.x + base.width / 2, base.y + base.height / 2);
        const choice = page.locator(`[data-kill="${id}"]`);
        if (id) {
          const target = await root(page).locator('.board').boundingBox();
          const box = await choice.boundingBox();
          blue = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
          const dx = blue.x - target.x - target.width / 2;
          const dy = blue.y - target.y - target.height / 2;
          assert(box.width >= 44 && box.height >= 44);
          assert(Math.abs(dx / target.width - (id.endsWith('left') ? -.20 : .20)) < .01);
          assert(Math.abs(dy / target.height - (id.startsWith('upper') ? -.23 : .23)) < .01);
        }
        await choice.tap();
        if (id) {
          assert.equal(await declaration.getAttribute('data-kill-id'), id);
          assert((await declaration.locator('.shout').textContent()).includes(name));
          const style = await declaration.evaluate(el => [getComputedStyle(el).pointerEvents, el.getAnimations({ subtree: true }).length]);
          assert.deepEqual(style, ['none', 0]);
          const pin = await declaration.locator('.pin').boundingBox();
          assert(Math.hypot(pin.x + pin.width / 2 - blue.x, pin.y + pin.height / 2 - blue.y) < 1.5, id);
          assert(Math.abs(pin.width - pin.height) < 1, JSON.stringify(pin));
          const banner = await declaration.locator('.shout').boundingBox();
          assert(banner.height > pin.height && (id.startsWith('upper') ? banner.y > blue.y : banner.y + banner.height < blue.y),
            JSON.stringify({ id, banner, blue }));
        } else assert.equal(await declaration.count(), 0);
        assert.equal(await root(page).getAttribute('data-called'), id);
        assert.equal(await root(page).getAttribute('data-player-throws'), '0');
        const next = await picker.boundingBox();
        for (const key of ['x', 'y', 'width', 'height'])
          assert(Math.abs(next[key] - base[key]) <= 1, `killshot hit area moved along ${key}`);
      }
      // 青そのものを触れた場合も宣言・取り消しができ、演出が次のタップを遮らない。
      await page.touchscreen.tap(blue.x + 18, blue.y);
      assert.equal(await declaration.getAttribute('data-kill-id'), 'lower-right');
      await page.touchscreen.tap(blue.x, blue.y);
      assert.equal(await declaration.count(), 0);
      assert.equal(await root(page).getAttribute('data-called'), '');
      await stanceAt(page, { touch: true });
      await phase(page, 'power');
      const cue = root(page).locator('.swipe-cue');
      const reach = root(page).locator('.hand canvas.reach');
      const grip = root(page).locator('.hand canvas.grip');
      await assertDrawn(reach);
      assert(await grip.isHidden());
      const ready = await reach.boundingBox();
      assert(ready && ready.height > 0 && ready.y < viewport.height);
      const rest = await handle(page).boundingBox();
      assert.match(await handle(page).innerText(), /上へスワイプして投げる/);
      await assertFits(page, '[data-test="axe-pull-handle"]');
      assert.equal(await cue.innerText(), '照準固定');
      const cdp = await page.context().newCDPSession(page);
      // The canvas extends past the hand for the sleeve. Locate the knuckles in the hand frame.
      const hand = await root(page).locator('.hand').boundingBox();
      const at = viewport.width === 390
        ? { x: hand.x + hand.width * .4, y: hand.y + hand.height * .55, id: 1 }
        : { x: rest.x + rest.width / 2, y: rest.y + rest.height / 2, id: 1 };
      try {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...at, y: at.y - 60 }] });
        assert.equal(await root(page).getAttribute('data-pulling'), 'true');
        assert.equal(await cue.innerText(), '離して投げる');
        await assertDrawn(grip);
        assert(await reach.isHidden(), 'the touch closes the hand on the handle');
        assert((await grip.boundingBox()).y < ready.y - 10, 'the hand rises with the swipe');
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      } finally { await cdp.detach(); }
      assert.equal(await root(page).getAttribute('data-pulling'), 'false');
      assert.equal(await cue.innerText(), '照準固定');
      assert(await grip.isHidden());
      assert(Math.abs((await reach.boundingBox()).y - ready.y) <= 1, 'the open hand returns on touchCancel');
      assert(Math.abs((await handle(page).boundingBox()).y - rest.y) <= 1, 'a cancelled swipe keeps the control in its original position');
      assert.equal(await root(page).getAttribute('data-player-throws'), '0');
      await flickFromHandle(page, { touch: true, rise: 65, duration: 1100 });
      await phase(page, 'result');
      assert.equal(await root(page).getAttribute('data-player-throws'), '1');
      await assertAxeStuck(page);
    }, {
      viewport, isMobile: true, hasTouch: true,
      pageEntry: new URL('?look=vertical', baseURL).href, pageReadySelector: '[data-test="vt-title-new"]',
    });
  }

  await check('versus-both-throwers-share-the-lane', async page => {
    const { throwAt } = await timedGame(page, 'versus');
    const field = root(page);
    const hajime = field.locator('.hajime'), hiyori = field.locator('.cut');
    assert.match(await field.locator('.total').innerText(), /はじめ/);
    assert.match(await field.locator('.rival').innerText(), /ひより/);
    assert((await hajime.boundingBox()).x < (await hiyori.boundingBox()).x);
    await assertPose(field, 'player', 'ready');
    await assertPose(field, 'hiyori', 'watch');
    await throwAt(900, 900);
    await checkOpponentTurn(page, 'hiyori');
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  await check('adam-facing-the-target', async page => {
    const { throwAt } = await timedGame(page, 'versus', () => enter(page, 'adam', 'versus'));
    await throwAt(900, 900);
    await checkOpponentTurn(page, 'adam');
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  await check('extra-choose-maki-on-the-lane', async page => {
    const field = root(page);
    const { act, throwAt } = await timedGame(page, 'versus', async () => {
      await page.evaluate(async () => {
        const { runAxeThrow } = await import('./js/minigames/axe.js');
        const { showScreen } = await import('./js/core/ui.js');
        showScreen('none', null);
        window.axeTest = runAxeThrow({ host: document.getElementById('stage'), extra: true,
          mode: 'practice', opponent: null, division: 'rec', divisions: ['rec'], axes: ['house'], reducedMotion: false });
      });
      const lane = page.locator('.axe-rush');
      const title = lane.locator(".home .hero");
      await title.evaluate(img => img.decode());
      assert.match(await title.getAttribute("src"), /chr_hajime_smug\.webp$/);
      await assertDrawn(lane.locator(".cover-axe"));
      await lane.locator('[data-mode="versus"]').tap();
      assert.equal(await lane.locator('dialog[open], .settings, [data-value="adam"]').count(), 0);
      await assertPose(lane, 'hiyori', 'windup', '.featured');
      const maki = lane.locator('.rivals [data-value="maki"]');
      await maki.tap();
      await assertPose(lane, 'maki', 'windup', '.featured');
      await lane.locator('[data-action="tune"]').tap();
      await lane.locator('[data-value="hard"]').tap();
      await page.keyboard.press('Escape');
      assert.equal(await maki.getAttribute('aria-pressed'), 'true');
      assert.match(await lane.locator('.rules-link').innerText(), /むずかしい/);
      await lane.locator('[data-action="start"]').tap();
      await phase(page, 'choice');
    });
    assert.match(await field.locator('.rival').innerText(), /マキ/);
    await assertPose(field, 'maki', 'watch');
    assert.match(await field.locator('.bubble p').innerText(), /先にいきな/);
    await throwAt(900, 900);
    await checkOpponentTurn(page, 'maki');
    // 同じキルショットでも、外側の7点では静かに、中心の8点だけ二人が反応する。
    // 青を宣言した投げは針が1.2倍速い（一往復3.6秒→3.0秒）ので、止める時刻も早い。
    await act('call');
    await page.locator('[data-kill="upper-left"]').tap();
    const cue = field.locator('.board .declaration[data-kill-id="upper-left"]');
    assert(await cue.isVisible());
    assert(await cue.evaluate(el => el.getAnimations({ subtree: true }).length > 0));
    await page.clock.runFor(1200);
    assert.equal(await cue.count(), 0);
    assert.equal(await field.getAttribute('data-called'), 'upper-left');
    await throwAt(405, 333);
    assert.equal(await field.getAttribute('data-outcome'), 'killshot');
    assert.equal(Number(await field.locator('.total strong').textContent()), 13);
    await assertReaction(field, 'maki', 'player', 7);
    await page.clock.runFor(3650);
    assert.equal(await field.getAttribute('data-phase'), 'choice');
    await act('call');
    await page.locator('[data-kill="lower-right"]').tap();
    await throwAt(1114, 1167);
    assert.equal(await field.getAttribute('data-outcome'), 'killshot');
    assert.equal(Number(await field.locator('.total strong').textContent()), 21);
    await assertReaction(field, 'maki', 'player', 8);
    assert.match(await field.locator('.bubble p').innerText(), /入ったあ！/);
    await page.clock.runFor(3650);
    await act('quit');
    await act('home');
    assert(await page.locator('.axe-rush .home').isVisible());
  }, { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });

  await check('normal-score-effects-and-confirm', async page => {
    const { act, press, throwAt } = await timedGame(page);
    // 5点でコンボ開始、ブルで2連続、4点でコンボと強演出が消える。
    for (const [x, score, effect, label, total] of [
      [945, 5, 'five', 'FIVE +5', 5],
      [900, 6, 'bull', 'BULL +6 2 COMBO', 11],
      [1050, 4, 'hit', '+4', 15],
    ]) {
      await throwAt(x, 900);
      const burst = root(page).locator('.burst');
      assert.equal(await burst.getAttribute('aria-label'), label);
      const effects = await burst.evaluate(el => ['five', 'bull', 'kill', 'hit', 'drop'].filter(name => el.classList.contains(name)));
      assert.deepEqual(effects, [effect]);
      assert.equal(await burst.locator('svg .rush-wings').isVisible(), score >= 5);
      const crest = burst.locator('svg .rush-crest');
      assert.equal(await crest.isVisible(), score >= 5);
      assert.equal(await crest.locator('circle').first().isVisible(), effect === 'bull');
      const badge = burst.locator('svg .rush-score text');
      assert(await badge.isVisible());
      assert.equal(await badge.textContent(), `+${score}`);
      assert.deepEqual(await burst.locator('svg .rush-chain text').allTextContents(), score === 6 ? ['2'] : []);
      assert.equal(Number(await root(page).locator('.total strong').textContent()), total);
      await press();
    }
    await act('confirm');
    const result = await page.evaluate(() => window.axeTest);
    assert(result.completed);
    assert.deepEqual(result.throws.map(shot => shot.score), [5, 6, 4]);
    assert.equal(result.total, 15);
    assert.equal(result.stats.bulls, 1);
    assert.equal(result.stats.killshots, 0);
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  await check('killshot-combo-and-confirm', async page => {
    const { act, press, throwAt } = await timedGame(page);
    // 本物の針を止め、左上の青 → ブル → 右下の青と投げる。青は針が1.2倍速い。
    for (const [target, x, y, label] of [
      ['upper-left', 386, 333, 'KILL SHOT +8'],
      [null, 900, 900, 'BULL +6 2 COMBO'],
      ['lower-right', 1114, 1167, 'KILL SHOT +8 3 COMBO'],
    ]) {
      if (target) {
        await act('call');
        await page.locator(`[data-kill="${target}"]`).tap();
      }
      await throwAt(x, y);
      assert.equal(await root(page).locator('.burst').getAttribute('aria-label'), label);
      assert(await root(page).locator('.burst svg').isVisible());
      const bubble = root(page).locator('.bubble p');
      assert.equal(await bubble.isVisible(), !!target);
      assert(await bubble.evaluate(p => p.scrollHeight <= p.clientHeight + 1));
      assert.doesNotMatch(await bubble.innerText(), /小さ\n[いな]|こほ\nん/);
      await press();
    }
    await act('confirm');
    const result = await page.evaluate(() => window.axeTest);
    assert(result.completed);
    assert.equal(result.total, 22);
    assert.equal(result.stats.killshots, 2);
    assert.equal(result.stats.streak, 3);
    assert.equal(await root(page).count(), 0);
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
}, { isMobile: false, hasTouch: false, entry: new URL('?look=vertical', baseURL).href, readySelector: '[data-test="vt-title-new"]' });
