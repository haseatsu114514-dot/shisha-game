// 本編に組み込んだ縦画面。旧単体ページの入力比較とは独立して実行する。
import assert from 'node:assert/strict';
import { suite, baseURL } from './support.mjs';
import { assertAxeStuck, flickFromHandle, stanceAt } from './axe_flick_input.mjs';

const root = page => page.locator('[data-test="axe-game"]');
const phase = (page, value) => page.waitForFunction(value => document.querySelector('[data-test="axe-game"]')?.dataset.phase === value, value);
const handle = page => page.locator('[data-test="axe-pull-handle"]');

// 本編の立ち絵（896×1200）での顔の中心。ポーズによって頭の位置が違う。
const faces = {
  player: { ready: ['serious', 472, 196], cheer: ['excited', 488, 196], surprise: ['surprise', 472, 196], watch: ['normal', 472, 196] },
  hiyori: { watch: ['axe_normal', 500, 294], cheer: ['axe_laugh', 500, 294], surprise: ['surprise', 508, 294], windup: ['axe_shout', 454, 286], throw: ['axe_throw', 474, 282] },
  maki: { watch: ['normal', 468, 164], cheer: ['smile', 468, 164], surprise: ['surprise', 468, 164], windup: ['excited', 468, 164], throw: ['excited', 468, 164] },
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
  }, [character === 'maki' ? 896 - x : x, y]);
  assert(new URL(info.src).pathname.endsWith(`/chr_${player ? 'hajime' : character}_${face}.webp`), info.src);
  assert(['clip', 'hidden'].includes(info.overflow));
  assert(info.visible && Math.abs(info.width - info.height) < 1, JSON.stringify(info));
  assert(info.x > .1 && info.x < .9 && info.y > .08 && info.y < .55,
    `${character} ${pose}: ${JSON.stringify(info)}`);
  if (pose === 'windup' || (character === 'maki' && pose === 'throw')) await assertDrawn(sprite.locator('canvas.swing'));
}

async function assertReaction(field, rival, actor, points) {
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
  await assertPose(field, rival, 'windup');
  await page.clock.runFor(450);
  assert.equal(await field.getAttribute('data-actor'), 'opponent');
  assert.equal(await field.getAttribute('data-phase'), 'flight');
  assert.equal(await field.getAttribute('data-opponent-throws'), '0');
  await assertPose(field, rival, 'throw');
  await page.clock.runFor(900);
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
    window.axeTest = runAxeThrow({ host: document.getElementById('stage'), mode, opponent, reducedMotion: !opponent, allowRetry: false });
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
    await press();
    await page.clock.runFor(x);
    await press();
    await page.clock.runFor(y);
    await press();
    await press();
    await page.clock.runFor(90);
    const release = root(page).locator('.hand canvas.release');
    await assertDrawn(release);
    assert(await root(page).locator('.hand .grip').isHidden());
    await page.clock.runFor(1560);
    assert.equal(await root(page).getAttribute('data-phase'), 'result');
    assert(await release.isHidden());
  }
  return { act, press, throwAt };
}

await suite('axe-rush', async check => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    await check(`portrait-${viewport.width}-killshot-and-grip-recovery`, async page => {
      await enter(page);
      const picker = root(page).locator('[data-action="call"]');
      const base = await picker.boundingBox();
      assert(base && base.width >= 44 && base.height >= 40);
      for (const id of ['upper-left', 'upper-right', 'lower-left', 'lower-right', '']) {
        await page.touchscreen.tap(base.x + base.width / 2, base.y + base.height / 2);
        const choice = page.locator(`[data-kill="${id}"]`);
        if (id) {
          const target = await root(page).locator('.board').boundingBox();
          const box = await choice.boundingBox();
          const dx = box.x + box.width / 2 - target.x - target.width / 2;
          const dy = box.y + box.height / 2 - target.y - target.height / 2;
          assert(box.width >= 44 && box.height >= 44);
          assert(Math.abs(dx / target.width - (id.endsWith('left') ? -.20 : .20)) < .01);
          assert(Math.abs(dy / target.height - (id.startsWith('upper') ? -.23 : .23)) < .01);
        }
        await choice.tap();
        assert.equal(await root(page).getAttribute('data-called'), id);
        assert.equal(await root(page).getAttribute('data-player-throws'), '0');
        const next = await picker.boundingBox();
        for (const key of ['x', 'y', 'width', 'height'])
          assert(Math.abs(next[key] - base[key]) <= 1, `killshot hit area moved along ${key}`);
      }
      await stanceAt(page, { touch: true });
      await phase(page, 'power');
      const cue = root(page).locator('.swipe-cue');
      const grip = root(page).locator('.hand canvas.grip');
      await assertDrawn(grip);
      const ready = await grip.boundingBox();
      assert(ready && ready.height > 0 && ready.y < viewport.height);
      const rest = await handle(page).boundingBox();
      assert.equal(await cue.innerText(), '照準固定');
      const cdp = await page.context().newCDPSession(page);
      // Start on the illustrated knuckles as well as the action at the bottom.
      const at = viewport.width === 390
        ? { x: ready.x + ready.width * .4, y: ready.y + ready.height * .55, id: 1 }
        : { x: rest.x + rest.width / 2, y: rest.y + rest.height / 2, id: 1 };
      try {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...at, y: at.y - 60 }] });
        assert.equal(await root(page).getAttribute('data-pulling'), 'true');
        assert.equal(await cue.innerText(), '離して投げる');
        assert((await grip.boundingBox()).y < ready.y - 10, 'the hand rises with the swipe');
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      } finally { await cdp.detach(); }
      assert.equal(await root(page).getAttribute('data-pulling'), 'false');
      assert.equal(await cue.innerText(), '照準固定');
      assert(Math.abs((await grip.boundingBox()).y - ready.y) <= 1, 'the hand returns on touchCancel');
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
    await act('call');
    await page.locator('[data-kill="upper-left"]').tap();
    await throwAt(486, 400);
    assert.equal(await field.getAttribute('data-outcome'), 'killshot');
    assert.equal(Number(await field.locator('.total strong').textContent()), 13);
    await assertReaction(field, 'maki', 'player', 7);
    await page.clock.runFor(3650);
    assert.equal(await field.getAttribute('data-phase'), 'choice');
    await act('call');
    await page.locator('[data-kill="lower-right"]').tap();
    await throwAt(1337, 1400);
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
    // 本物の針を止め、左上の青 → ブル → 右下の青と投げる。
    for (const [target, x, y, label] of [
      ['upper-left', 463, 400, 'KILL SHOT +8'],
      [null, 900, 900, 'BULL +6 2 COMBO'],
      ['lower-right', 1337, 1400, 'KILL SHOT +8 3 COMBO'],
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
}, { entry: new URL('?look=vertical', baseURL).href, readySelector: '[data-test="vt-title-new"]' });
