import { savePortrait } from "./portrait.mjs";
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { baseURL, sourceStageSuite, assertFits } from './support.mjs';
import { assertCraftProgress } from './craft_progress_assertions.mjs';

const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

async function assertHeaderControls(page, checkClicks) {
  const boxes = await page.evaluate(() => {
    const rect = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
    return {
      top: rect('.bench-top'), rank: rect('.craft-rank'),
      appearance: rect('.bench-appearance-button'), help: rect('.bench-guide summary'),
      // 新しい配置（一枚の舞台・既定）では「外観を選ぶ」は機材を選ぶ工程だけに出す（CSL）
      appearanceExpected: !document.body.matches('.craft-stage:not(.game-ds)') || document.querySelector('.bench')?.dataset.step === 'setup',
      progress: rect('.bench-progress'),
      phases: [...document.querySelectorAll('.bench-phase')].map(node => node.getBoundingClientRect().toJSON()),
    };
  });
  assert.equal(boxes.phases.length, 6);
  for (const phase of boxes.phases) {
    assert(phase.width > 0 && phase.height > 0);
    for (const container of [boxes.top, boxes.progress]) {
      assert(phase.left >= container.left && phase.right <= container.right + .1
        && phase.top >= container.top && phase.bottom <= container.bottom + .1,
      `Phase clipped: ${JSON.stringify(boxes)}`);
    }
    for (const control of [boxes.rank, boxes.appearance]) {
      assert(!overlaps(phase, control), `Phase covered: ${JSON.stringify(boxes)}`);
    }
  }
  assert(boxes.rank.width > 0 && boxes.rank.height > 0);
  assert(boxes.help.width > 0);
  assert.equal(boxes.appearance.width > 0, boxes.appearanceExpected, `Appearance visibility: ${JSON.stringify(boxes)}`);
  assert(!overlaps(boxes.appearance, boxes.help), `Appearance covered: ${JSON.stringify(boxes)}`);
  if (!checkClicks) return;
  if (boxes.appearanceExpected) await page.locator('.bench-appearance-button').click({ trial: true });
  await page.locator('.bench-guide summary').click({ trial: true });
}

await sourceStageSuite('craft-rank-wire', async check => {
  await check('portrait-rank-music', async page => {
    // 実音源をデコードし、音声時計上の本編とつなぎの開始時刻を記録する。
    await page.evaluate(async () => {
      const core = await import('./js/core/state.js');
      core.newGame();
      const session = await import('./js/craft/session.js');
      const audio = await import('./js/core/audio.js');
      const { CRAFT_STEPS } = await import('./js/craft/practice.js');
      const cs = session.newSession('rehearsal');
      const voices = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.buffer?.sampleRate === 44100 && (this.loop ? this.buffer.length === 1344000 : this.buffer.length >= 168000 && this.buffer.length <= 252000)) {
          voices.push({ node: this, at: args[0], loop: this.loop, ended: false });
          const voice = voices.at(-1);
          this.addEventListener('ended', () => { voice.ended = true; });
        }
        return start.apply(this, args);
      };
      audio.unlockAudio({ warm: false });
      const previous = audio.requestedBgm();
      const bench = session.openBench(cs, { steps: CRAFT_STEPS });
      window.musicTest = { session, cs, bench, audio, voices, previous };
      await bench.ready;
    });
    await page.waitForFunction(() => musicTest.voices.some(v => v.loop && v.node.buffer.length === 1344000));
    const played = await page.evaluate(async () => {
      const { session, cs, audio, bench, voices } = musicTest;
      const grades = [];
      cs.parts = {};
      for (const score of [65, 80, 90, 65, 80, 95, 100]) {
        cs.total = score;
        session.refreshBench();
        grades.push(bench.rankGrade);
      }
      // ミックス中の一瞬の降格を後から再生せず、最新のSS帯まで進む。
      const deadline = performance.now() + 26000;
      const waitForDrop = async i => {
        while (!voices[i] || voices[i].node.context.currentTime < voices[i].at) {
          if (performance.now() > deadline) throw Error("Rank mix did not start");
          await new Promise(requestAnimationFrame);
        }
      };
      await waitForDrop(4);
      for (const score of [90, 80, 65, 80]) {
        cs.total = score;
        session.refreshBench();
        grades.push(bench.rankGrade);
        await waitForDrop(voices.length - 1);
      }
      const loops = voices.filter(v => v.loop).map(v => v.node.buffer);
      const order = loops.map(track => loops.indexOf(track));
      return { grades, order, key: audio.currentBgm(), sources: voices.map(v => [v.loop, v.at, v.node.buffer.duration]) };
    });
    assert.deepEqual(played.grades, ['B','A','S','B','A','SS','SSS','S','A','B','A']);
    assert.deepEqual(played.order, [0, 1, 2, 1, 0, 1]);
    assert.equal(played.key, 'craft_seam');
    assert.deepEqual(played.sources.map(v => v[0]), [true, false, true, false, true, false, true, false, true, false, true]);
    const bar = 240 / 126;
    for (const i of [2, 4, 6, 8, 10]) {
      const [, start, length] = played.sources[i - 1];
      const drop = played.sources[i][1];
      assert(Math.abs((drop - played.sources[0][1]) / bar - Math.round((drop - played.sources[0][1]) / bar)) < .0001);
      assert(Math.abs(start + length - drop - bar) < .0001, 'echo overlaps one bar of the incoming track');
    }
    assert(await page.evaluate(() => {
      const { bench, audio, previous } = musicTest;
      bench.dispose();
      return audio.requestedBgm() === previous;
    }));
    await page.waitForFunction(() => musicTest.voices.every(v => v.ended));
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    pageEntry: new URL('?look=vertical', baseURL).href, pageReadySelector: '[data-test="vt-title-new"]' });

  // DS風（session-ds）は廃止（横画面一本化）。工程の札の検査は横持ちタッチ（session-touch）にも掛ける。
  for (const [name, options] of [
    ['session-pc', {}],
    ['session-pc-1180', { viewport: { width: 1180, height: 740 } }],
    ['session-touch', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }],
  ]) await check(name, async page => {
    await page.evaluate(async () => {
      const core = await import('./js/core/state.js'); core.newGame();
      window.T = { session: await import('./js/craft/session.js'), heat: await import('./js/craft/heat.js'),
        score: await import('./js/craft/score.js'), ui: await import('./js/core/ui.js') };
      const { CRAFT_STEPS } = await import('./js/craft/practice.js');
      T.cs = T.session.newSession('rehearsal');
      T.bench = T.session.openBench(T.cs, { steps: CRAFT_STEPS });
      while (!T.bench.root.isConnected) await new Promise(requestAnimationFrame);
      await T.bench.ready;
      T.session.stepPanel('heat', '炭焼き', '取り頃の合図で縁が光った炭をタップして取り上げる');
    });
    // どの工程が今でも（いちばん長い名前でも）、残りの工程が全部見えること
    {
      const phases = await page.locator('.bench-phase').evaluateAll(nodes => nodes.map(node => ({ step: node.dataset.step, label: node.getAttribute('aria-label') })));
      for (const { step, label } of phases) {
        await page.evaluate(({ step, label }) => T.session.stepPanel(step, label, label), { step, label });
        await assertHeaderControls(page, step === 'heat');
      }
      await page.evaluate(() => T.session.stepPanel('heat', '炭焼き', '取り頃の合図で縁が光った炭をタップして取り上げる'));
    }
    assert.equal(await page.locator('body.game-ds').count(), 0);
    assert.equal(await page.locator('.craft-rank').count(), 1);
    assert.equal(await page.locator('.bench-mode').count(), 1);
    await assertFits(page, '.bench-mode');
    // #4559: 採点される操作がまだ無い開始直後はランク無し（未計測）で、ゲージも出ない
    assert.equal(await page.locator('.craft-rank').getAttribute('data-grade'), 'unavailable');
    assert.equal(await page.locator('.craft-rank-meter').isHidden(), true);
    await page.evaluate(() => { T.session.craftTest.auto = 'good'; window.heatRun = T.heat.runHeat(T.cs); });
    await page.evaluate(() => window.heatRun);
    assert.equal(await page.locator('.craft-rank').getAttribute('data-grade'), 'C');
    // Use the actual session fields and refresh path; no production score override hook.
    // #4567: 工程中のゲージはその工程（ここでは炭焼き）の帯の中の位置。帯の中の次のランクの境目に印が付く。
    const stepMeter = () => page.evaluate(async () => {
      const { cumulativeRankScore, cumulativeRankWindow, cumulativeRankFloors } = await import('./js/craft/cumulative-rank.js');
      const { DB } = await import('./js/core/data.js');
      const band = cumulativeRankWindow(T.cs, DB.flavorById, 'heat');
      const at = value => (value - band.from) / (band.to - band.from);
      const score = cumulativeRankScore(T.cs, DB.flavorById);
      const next = cumulativeRankFloors(T.cs).find(floor => floor > score);
      return { same: band.value === score, value: Math.round(100 * Math.min(1, Math.max(0, at(score)))),
        next: next > band.from && next < band.to ? `${Math.round(at(next) * 1000) / 10}%` : '' };
    });
    for (const [grade, score] of [['B', 70], ['S', 94], ['SS', 98], ['SSS', 100], ['B', 70]]) {
      const change = await page.evaluate(score => {
        T.cs.rankLevel = 50; // 基本の練度が満点になるレベル。
        T.cs.mix = { mint: 12 }; T.cs.masteryAtStart = { mint: 60 };
        T.cs.foilOptIn = true;
        T.cs.mixInfo = { regOk: true }; T.cs.waterResult = { score };
        T.cs.pull = { score };
        T.cs.heat = { score };
        T.cs.holes = { score };
        T.cs.pullDone = true;
        T.cs.stats = { craftQuality: score };
        T.cs.careHistory = [{ score }, { score }];
        T.cs.steam = { score };
        T.session.refreshBench();
        // 降格の印は150msで消える。描画直後の値を同じタスク内で読み、通信待ちと競合させない。
        return document.querySelector('.craft-rank').dataset.change;
      }, score);
      assert.equal(await page.locator('.craft-rank').getAttribute('data-grade'), grade);
      assert(['enter', 'up', 'down'].includes(change));
      const meter = Number(await page.locator('.craft-rank-meter').getAttribute('aria-valuenow'));
      const expected = await stepMeter();
      assert(expected.same, 'a non-negative gauge position is the rank score itself');
      assert.equal(meter, expected.value);
      assert.equal(await page.locator('.craft-rank-meter').evaluate(node => node.style.getPropertyValue('--rank-next')), expected.next);
      await assertFits(page, '.craft-rank, .craft-rank-meter');
      {
        await assertFits(page, '.bench-mode');
        const separated = await page.evaluate(() => {
          const a = document.querySelector('.bench-mode').getBoundingClientRect();
          const b = document.querySelector('.craft-rank').getBoundingClientRect();
          return a.right <= b.left;
        });
        assert(separated, 'Mode context must stay beside the rank');
      }
      await assertCraftProgress(page);
      const overlaps = await page.evaluate(() => {
        const a = document.querySelector('.craft-rank').getBoundingClientRect();
        const b = document.querySelector('.bench-progress').getBoundingClientRect();
        return a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
      });
      assert.equal(overlaps, false);
      if (process.env.SHOTS && ['session-pc', 'session-touch'].includes(name)) {
        fs.mkdirSync(process.env.SHOTS, { recursive: true });
        await page.waitForTimeout(400);
        await savePortrait(page, { path: `${process.env.SHOTS}/U6-${name === 'session-touch' ? 'touch' : 'PC'}-${grade}.png` });
      }
    }

    await page.evaluate(() => {
      T.cs.stats = { craftQuality: 99 };
      T.cs.careHistory = [{ score: 99 }, { score: 99 }];
      T.score.finalize(T.cs);
    });
    const expected = await page.evaluate(() => T.cs.rank);
    assert.equal(await page.locator('.craft-rank').getAttribute('data-grade'), expected);
    assert.equal(await page.locator('.craft-rank').getAttribute('data-provisional'), 'false');
    await page.evaluate(async () => {
      const { resultTable } = await import('./js/craft/result.js');
      T.session.craftTest.auto = null;
      window.resultRun = resultTable(T.cs, 3);
    });
    await page.locator('[data-test="craft-final-rank"]').waitFor();
    assert.equal(await page.locator('[data-test="craft-final-rank"]').textContent(), expected);
    // 総合タイルの評価マークとランク文字は同じ位置に重ならない（#3515）
    const totalMarks = await page.evaluate(() => {
      const tile = document.querySelector('.rt-part.total');
      const rect = node => node.getBoundingClientRect().toJSON();
      return { mark: rect(tile.querySelector('b.craft-evaluation')), rank: rect(tile.querySelector('[data-test="craft-final-rank"]')) };
    });
    assert(totalMarks.mark.width > 0 && totalMarks.rank.width > 0);
    assert(!overlaps(totalMarks.mark, totalMarks.rank), `Total tile marks overlap: ${JSON.stringify(totalMarks)}`);
    await page.waitForFunction(() => !document.querySelector('.craft-rank'));
    await page.locator('[data-test="result-next"]').click();
    await page.evaluate(() => window.resultRun);
    await page.evaluate(async () => {
      const b = T.session.openBench(T.session.newSession('rehearsal'));
      while (!b.root.isConnected) await new Promise(requestAnimationFrame);
      await b.ready;
    });
    assert.equal(await page.locator('.craft-rank').count(), 1);
    await page.evaluate(() => T.ui.retireScreen());
    await page.waitForFunction(() => !document.querySelector('.craft-rank'));
    // Reopening and aborting through a screen replacement also cleans up.
    await page.evaluate(async () => {
      const cs = T.session.newSession('rehearsal');
      const b = T.session.openBench(cs);
      while (!b.root.isConnected) await new Promise(requestAnimationFrame);
      await b.ready;
      T.ui.clearScreen();
    });
    await page.waitForFunction(() => !document.querySelector('.craft-rank'));
  }, options);

  await check('portrait-steam-hit', async page => {
    await page.evaluate(async () => {
      const core = await import('./js/core/state.js'); core.newGame();
      const session = await import('./js/craft/session.js');
      const { CRAFT_STEPS } = await import('./js/craft/practice.js');
      const { runSteamDodge, STEAM_TUNING } = await import('./js/craft/steam.js');
      const cs = session.newSession('rehearsal');
      cs.holes = { score: 95 };
      cs.heat = { score: 95, heatPower: 75 };
      // 章別の弾幕には中央を通らない波がある。静止中の心に向かう練習の弾で、被弾時のランクを検証する。
      cs.stage = 'practice';
      cs.steamSeconds = 90;
      const b = session.openBench(cs, { steps: CRAFT_STEPS });
      await b.ready;
      window.steamCheck = { cs, penalty: STEAM_TUNING.hitPenalty };
      void runSteamDodge(cs);
    });
    await page.locator('.vtc-rank-box').waitFor();
    const readings = await page.evaluate(() => new Promise(resolve => {
      const source = document.querySelector('.craft-rank-meter i');
      const portraitBox = document.querySelector('.vtc-rank-box');
      const read = bar => parseFloat(bar.style.width);
      // #5350: 縦画面は横ゲージを出さず、同じ量をランクの字の染め上げ（data-fill=0..1）で表す。
      const readPortrait = () => parseFloat(portraitBox.dataset.fill) * 100;
      const start = read(source);
      let before = start;
      let hit;
      const observer = new MutationObserver(() => {
        const after = read(source);
        // The live hit count is published with the source rank update, independently of the hit animation.
        if (!hit && window.steamCheck.cs.steamLive?.hits > 0) hit = { before, after };
        before = after;
        if (!hit || Math.abs(readPortrait() - hit.after) > .001) return;
        observer.disconnect();
        resolve({ start, ...hit, portrait: readPortrait(), grade: document.querySelector('.vtc-rank').getAttribute('aria-label'), sourceGrade: document.querySelector('.craft-rank').dataset.grade });
      });
      observer.observe(source, { attributes: true, attributeFilter: ['style'] });
      observer.observe(portraitBox, { attributes: true, attributeFilter: ['data-fill'] });
      setTimeout(() => { observer.disconnect(); resolve({ start, ...hit, portrait: readPortrait() }); }, 45000);
    }));
    assert(readings.before > readings.start && readings.after < readings.before, JSON.stringify(readings));
    assert(Math.abs(readings.after - readings.portrait) < .001, JSON.stringify(readings));
    assert.equal(readings.grade, '制作ランク ' + readings.sourceGrade);
    await page.locator('[data-test="vt-craft-result"]').waitFor({ timeout: 45000 });
    const result = await page.evaluate(async () => {
      const { cumulativeRankScore, cumulativeRankWindow } = await import('./js/craft/cumulative-rank.js');
      const { DB } = await import('./js/core/data.js');
      const { cs, penalty } = window.steamCheck;
      // #4567: 結果札の間も、ゲージは蒸らしの帯の中の位置（被弾の減点込み）
      const band = cumulativeRankWindow(cs, DB.flavorById, 'steam');
      const expectedMeter = 100 * Math.min(1, Math.max(0, (band.value - band.from) / (band.to - band.from)));
      return { expectedMeter, hits: cs.steam.hits, expected: Math.max(0, 100 - cs.steam.hits * penalty), actual: cs.steam.score,
        progress: parseFloat(document.querySelector('.vtc-rank-box').dataset.fill) * 100 };
    });
    assert(result.hits > 0, JSON.stringify(result));
    assert.equal(result.actual, result.expected);
    assert(Math.abs(result.progress - result.expectedMeter) < .001,
      `the result card still shows the reduction to the steam contribution: ${JSON.stringify(result)}`);
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, pageEntry: new URL('?look=vertical', baseURL).href });

  // #4567: 縦画面。水を注ぐまではランク無し、穴あけは境目に届いた一刺しでランクが上がり、確定で下がらない。
  await check('portrait-live-rank-up', async page => {
    await page.evaluate(async () => {
      const core = await import('./js/core/state.js'); core.newGame();
      const session = await import('./js/craft/session.js');
      const { CRAFT_STEPS } = await import('./js/craft/practice.js');
      const { stepWater } = await import('./js/craft/water-view.js');
      const cs = session.newSession('rehearsal');
      cs.foilOptIn = true;
      await session.openBench(cs, { steps: CRAFT_STEPS }).ready;
      window.liveRank = { session, cs, water: stepWater(cs) };
    });
    await page.locator('[data-test="water-step"]').waitFor({ state: 'attached' });
    for (let i = 0; i < 5; i++) await page.evaluate(() => new Promise(requestAnimationFrame));
    assert.equal(await page.locator('.craft-rank').getAttribute('data-grade'), 'unavailable', 'no rank before the first pour');
    assert.equal(await page.locator('.vtc-rank-meter').count(), 0, '#5350: 縦画面に横ゲージは無い（染め上げが代わり）');
    assert.equal(await page.locator('.vtc-rank-box').getAttribute('data-fill'), '0', 'no dye before the first pour');
    const button = label => page.locator('[data-test="vt-craft"] button', { hasText: label });
    if (await button('やってみる').isVisible()) await button('やってみる').click();
    await button('注ぐ').hover();
    await page.evaluate(() => {
      const box = document.querySelector('.vtc-rank-box');
      window.waterDye = new Set();
      const observer = new MutationObserver(() => {
        const value = Number(box.dataset.fill);
        if (value > 0 && value < .99) waterDye.add(value);
        if (value >= .99) observer.disconnect();
      });
      observer.observe(box, { attributes: true, attributeFilter: ['data-fill'] });
    });
    await page.mouse.down(); await page.waitForTimeout(2600); await page.mouse.up();
    assert(await page.evaluate(() => waterDye.size >= 3), 'the water rises through several distinct dye levels');
    await page.waitForFunction(() => document.querySelector('.craft-rank').dataset.grade === 'D');
    await button('決定').click();
    const changes = await page.evaluate(async () => {
      const { session, cs, water } = window.liveRank;
      const { runHoles } = await import('./js/craft/holes.js');
      const rank = document.querySelector('.craft-rank');
      const seen = [];
      new MutationObserver(() => {
        if (seen.at(-1)?.grade !== rank.dataset.grade) seen.push({ grade: rank.dataset.grade, confirmed: !!cs.holes });
      }).observe(rank, { attributes: true, attributeFilter: ['data-grade'] });
      await water;
      const afterWater = rank.dataset.grade;
      session.craftTest.auto = 'good';
      await runHoles(cs);
      return { afterWater, seen, last: rank.dataset.grade, portrait: document.querySelector('.vtc-rank').getAttribute('aria-label') };
    });
    assert.equal(changes.afterWater, 'D', JSON.stringify(changes));
    const rise = changes.seen.findIndex(({ grade }) => grade === 'C');
    assert(rise >= 0 && !changes.seen[rise].confirmed, `the rank rises during the foil, before it is confirmed: ${JSON.stringify(changes)}`);
    assert(changes.seen.slice(rise).every(({ grade }) => grade === 'C'), `confirming the foil keeps the reached rank: ${JSON.stringify(changes)}`);
    assert.equal(changes.portrait, '制作ランク C');
    await page.locator('.vtc-rank-box[data-grade="C"] .vtc-rank-picture').waitFor();
    assert.equal(await page.locator('.vtc-steps li.now b').textContent(), '穴あけ');

  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, pageEntry: new URL('?look=vertical', baseURL).href });

  // 工程終了の自動遷移がない配置選びで、銀地と染めの両方が全段で読めることを確認。
  await check('portrait-rank-dye', async page => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(async () => {
      (await import('./js/core/state.js')).newGame();
      const session = await import('./js/craft/session.js');
      const { CRAFT_STEPS } = await import('./js/craft/practice.js');
      const cs = session.newSession('rehearsal');
      cs.foilOptIn = true;
      const bench = session.openBench(cs, { steps: CRAFT_STEPS });
      await bench.ready;
      // 縦の札は作業台の状態を直接読む。被弾を伴わずに段と染め具合だけを変える。
      window.setDyeRank = (grade, value, step = 'holes') => {
        Object.assign(bench.root.craftRank, { grade, title: '制作ランク ' + grade, step, fill: value / 100 });
        bench.root.onCraftRank();
      };
      const { runHoles } = await import('./js/craft/holes.js');
      void runHoles(cs);
    });
    await page.locator('.vtc-steps li.now').waitFor();
    await page.evaluate(() => document.querySelector('.vtc-intro-skip')?.click());
    const silhouettes = new Set();
    for (const grade of ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS']) {
      await page.evaluate(value => window.setDyeRank(value, 50), grade);
      const box = page.locator('.vtc-rank-box[data-grade="' + grade + '"]');
      await box.locator('.vtc-rank-picture').waitFor();
      assert.equal(await page.locator('.vtc-rank').getAttribute('aria-label'), '制作ランク ' + grade);
      assert.equal(await box.getAttribute('data-fill'), grade === 'SSS' ? '1' : '0.5');
      const lighting = page.locator('.vtc-rank-light');
      assert.equal(await lighting.getAttribute('data-grade'), grade);
      const moving = await lighting.evaluate(node => node.getAnimations({ subtree: true }).map(a =>
        [a.effect.target.className, a.transitionProperty || a.animationName, a.effect.getTiming().duration]));
      assert.deepEqual(moving, [], grade + ' reduced motion: ' + JSON.stringify(moving));
      // 動きを抑えても段ごとに違う形が残る。色を無視し、縮小した光の透過度で比較。
      const alpha = await lighting.locator('canvas').evaluate(pattern => {
        const sample = document.createElement('canvas');
        sample.width = 16;
        sample.height = 20;
        const ctx = sample.getContext('2d');
        ctx.drawImage(pattern, 0, 0, 16, 20);
        return Array.from(ctx.getImageData(0, 0, 16, 20).data.filter((_, i) => i % 4 === 3));
      });
      if (grade === 'B') {
        assert(alpha.some((a, i) => i % 16 < 4 && a > 32), 'B lights the left edge');
        assert(alpha.some((a, i) => i % 16 >= 12 && a > 32), 'B lights the right edge');
      }
      const silhouette = alpha.join(',');
      assert(!silhouettes.has(silhouette), grade + ' has distinct background lighting');
      silhouettes.add(silhouette);
      assert.equal(await page.locator('.vtc-rank-previous').count(), 0);
      const active = await box.evaluate(node => node.getAnimations({ subtree: true }).map(a =>
        [a.effect.target.className, a.transitionProperty || a.animationName, a.effect.getTiming().duration]));
      assert.deepEqual(active, [], grade + ' reduced motion: ' + JSON.stringify(active));
      if (grade === 'A') {
        // 原画484pxの中央ではなく、大文字（98〜417px）の中央に液面が来る。
        const cut = await box.locator('.vtc-rank-fill-art').evaluate(node =>
          parseFloat(getComputedStyle(node).clipPath.slice('inset('.length)));
        assert(Math.abs(cut * 484 / 100 - 257.5) < .1, 'Aromatic at 50%');
      }
    }

    // 同じ作業台のまま降格→回復→飛び級。見た目の寿命はアニメーションの終了に合わせる。
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const states = await page.evaluate(async () => {
      const box = document.querySelector('.vtc-rank-box'), rank = box.parentElement;
      const change = async (grade, value, step = 'holes') => {
        const updated = new Promise(resolve => {
          const observer = new MutationObserver(() => {
            if (box.dataset.grade !== grade || Number(box.dataset.fill) !== value / 100) return;
            observer.disconnect();
            resolve();
          });
          observer.observe(box, { attributes: true });
        });
        window.setDyeRank(grade, value, step);
        await updated;
        return {
          previous: rank.querySelectorAll('.vtc-rank-previous').length,
          lost: box.querySelectorAll('.vtc-rank-lost').length,
          ray: box.querySelectorAll('.vtc-rank-ray').length,
        };
      };
      const fall = await change('B', 35);
      await Promise.all([...box.querySelectorAll('img[src]')].map(img => img.decode()));
      const small = await change('B', 41);
      const surge = await change('B', 80);
      const loss = await change('B', 62);
      const leap = await change('S', 22);
      const reset = await change('S', 0, 'heat');
      // 昇格では絵のサイズと位置を保つ。大幅加点も、染める層は光るだけ。
      const shifted = [], partial = [];
      const picture = box.querySelector('.vtc-rank-picture');
      const axis = box.getBoundingClientRect().x + box.offsetWidth / 2;
      for (const grade of ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS']) {
        const before = picture.getBoundingClientRect();
        await change(grade, grade === 'SSS' ? 100 : 35);
        if (grade === 'SS' || grade === 'SSS') {
          const copy = rank.querySelector('.vtc-rank-previous')?.getBoundingClientRect();
          if (!copy || ['x', 'y', 'width', 'height'].some(k => Math.abs(copy[k] - before[k]) > .1)) {
            shifted.push([grade, 'previous']);
          }
          // 英字ごと一度に表示する。光や色の層だけを動かすのは可。
          for (const a of [...box.getAnimations(), ...picture.getAnimations()]) {
            if (a.effect.getKeyframes().some(k => k.maskImage || k.maskPosition || k.clipPath)) partial.push(grade);
          }
        }
        await Promise.all([...box.querySelectorAll('img[src]')].map(img => img.decode()));
        if (grade.startsWith('S')) {
          const art = picture.getBoundingClientRect();
          if (Math.abs(art.x + art.width / 2 - axis) > .5 || art.top < 0 || art.right > innerWidth) {
            shifted.push([grade, 'center']);
          }
        }
        // 最初のDだけは直前のSからの降格で、破片が落ちる。
        if (grade === 'D') continue;
        if (grade !== 'SSS') await change(grade, 76);
        for (const a of rank.getAnimations({ subtree: true })) {
          const node = a.effect.target;
          if (!node.matches('.vtc-rank-box, .vtc-rank-previous, .vtc-rank-picture')) continue;
          if (a.effect.getKeyframes().some(k => (k.transform && k.transform !== 'none') || k.scale || k.translate)) {
            shifted.push([grade, node.className]);
          }
        }
      }
      return { fall, small, surge, loss, leap, reset, shifted, partial };
    });
    assert.equal(states.fall.previous, 4);
    assert.equal(states.small.ray, 0);
    assert.equal(states.surge.ray, 1);
    assert.equal(states.loss.lost, 1);
    assert.deepEqual(states.leap, { previous: 1, lost: 0, ray: 1 });
    assert.equal(states.reset.lost, 0);
    assert.deepEqual(states.shifted, [], "昇格・大幅加点でもランクの絵は定位置");
    assert.deepEqual(states.partial, [], "SS・SSSの昇格時は先頭のSだけを見せない");
    await page.locator('.vtc-rank-previous, .vtc-rank-ray, .vtc-rank-lost').first().waitFor({ state: 'detached' });
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    pageEntry: new URL('?look=vertical', baseURL).href, pageReadySelector: '[data-test="vt-title-new"]' });

  // 大会の水入れ（機材を選ぶ工程）でも「外観を選ぶ」が「?」の手前に全文見える（#3516）
  for (const [name, options] of [
    ['tournament-setup-pc', {}],
    ['tournament-setup-touch', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }],
    ['tournament-setup-touch-low', { viewport: { width: 844, height: 340 }, isMobile: true, hasTouch: true }],
  ]) await check(name, async page => {
    const boxes = await page.evaluate(async () => {
      const core = await import('./js/core/state.js'); core.newGame();
      const S = await import('./js/craft/session.js');
      const { CRAFT_STEPS } = await import('./js/craft/practice.js');
      const b = S.openBench(S.newSession('tournament'), { steps: CRAFT_STEPS });
      while (!b.root.isConnected) await new Promise(requestAnimationFrame);
      await b.ready;
      S.stepPanel('setup', '機材', '機材を選ぶ');
      await new Promise(requestAnimationFrame);
      const rect = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
      return { appearance: rect('.bench-appearance-button'), help: rect('.bench-guide summary'), rank: rect('.craft-rank'), vw: innerWidth };
    });
    assert(boxes.appearance.width > 0 && boxes.appearance.right <= boxes.vw, `Appearance clipped: ${JSON.stringify(boxes)}`);
    assert(boxes.appearance.right <= boxes.help.left + .5, `Appearance behind help: ${JSON.stringify(boxes)}`);
    assert(!overlaps(boxes.appearance, boxes.rank), `Appearance covered by rank: ${JSON.stringify(boxes)}`);
    await page.locator('.bench-appearance-button').click({ trial: true });
  }, options);

  for (const [name, options] of [
    ['final-care-pc', {}],
    ['final-care-touch', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }],
  ]) await check(name, async page => {
    await page.evaluate(async () => {
      const core = await import('./js/core/state.js');
      const session = await import('./js/craft/session.js');
      const { CRAFT_STEPS } = await import('./js/craft/practice.js');
      const { runCare } = await import('./js/craft/pull.js');
      core.newGame().chapter = 5;
      const cs = session.newSession('tournament');
      cs.pull = { temp: .56 };
      cs.heat = { score: 25 };
      window.finalCare = { cs, refreshBench: session.refreshBench };
      await session.openBench(cs, { steps: CRAFT_STEPS }).ready;
      void runCare(cs, { round: 1 });
    });
    const coals = page.locator('[data-test="care-coal-1"]');
    await coals.waitFor();
    const layout = await page.evaluate(() => {
      const { cs, refreshBench } = window.finalCare;
      cs.pullDone = true; cs.pull = { score: 85 };
      cs.stats = { craftQuality: 85 };
      refreshBench();
      const burst = document.querySelector('.craft-rank-burst[data-grade="C"]');
      const animation = burst.getAnimations()[0];
      // 最大表示が落ち着いたところで、実際の札との位置関係を測る。
      animation.currentTime = 600;
      const rankStyle = getComputedStyle(burst);
      const panel = burst.parentElement.querySelector('.bench-right');
      return {
        burst: burst.getBoundingClientRect().toJSON(),
        opacity: Number(rankStyle.opacity),
        panelInFront: Number(getComputedStyle(panel).zIndex) > Number(rankStyle.zIndex),
        buttons: [...panel.querySelectorAll('.care-coal')].map(button => button.getBoundingClientRect().toJSON()),
      };
    });
    assert(layout.burst.width > 0 && layout.opacity > .9, 'The large rank remains visible');
    assert(layout.buttons.length > 3 && layout.buttons.every(button => !overlaps(layout.burst, button)),
      'The large rank leaves the coal choices clear');
    assert(layout.panelInFront, 'The coal choices remain in front when the rank flies back');
    await page.locator('.craft-rank-burst').waitFor({ state: 'detached' });
    if (options.hasTouch) await coals.tap();
    else await coals.click();
    await page.locator('[data-test="care-confirm"]').click();
    await page.locator('[data-test="care-pull-choice"]').waitFor();
  }, options);

  // 正式絵の未到着はエラーではない。遅い回線でも簡易文字を先に出さず、
  // 必須画像の読み込みが実際に失敗した場合だけ文字に戻す。
  for (const fail of [false, true]) await check(`portrait-rank-art-${fail ? '404' : 'slow'}`, async page => {
    const wet = /\/img\/ui\/craft-rank\/dye\/rank-A-wet\.webp$/;
    if (fail) await page.route(wet, route => route.fulfill({ status: 404, body: '' }));
    const cdp = await page.context().newCDPSession(page);
    try {
      await page.evaluate(async () => {
        const { createRankBadge } = await import('./js/looks/vertical/craft/rank-badge.js');
        const host = document.createElement('div');
        host.id = 'rank-load-probe';
        const wall = document.createElement('div');
        const badge = createRankBadge(wall);
        host.append(wall, badge.box);
        document.body.append(host);
        window.rankLoadProbe = badge;
      });
      await cdp.send('Network.enable');
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      // URL・応答を書き換えず Chromium の通信を遅くして、実画像の待ち状態を観察。
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false, latency: 840, downloadThroughput: 70000, uploadThroughput: 200000,
      });
      const pending = await page.evaluate(() => {
        window.rankLoadProbe.setGrade('A', 0, false);
        const box = window.rankLoadProbe.box;
        const dry = box.querySelector('.vtc-rank-art'), wet = box.querySelector('.vtc-rank-fill-art');
        return {
          pending: [dry, wet].map(img => !img.complete && img.naturalWidth === 0),
          art: !box.querySelector('.vtc-rank-picture').hidden,
          fallback: [...box.querySelectorAll('.vtc-rank-mark')].some(mark => !mark.hidden),
        };
      });
      assert.deepEqual(pending, { pending: [true, true], art: false, fallback: false });
      await page.waitForFunction(() => [...window.rankLoadProbe.box.querySelectorAll('.vtc-rank-art, .vtc-rank-fill-art')].every(img => img.complete), null, { timeout: 12000 });
      const settled = await page.evaluate(() => {
        const box = window.rankLoadProbe.box;
        return {
          decoded: [...box.querySelectorAll('.vtc-rank-art, .vtc-rank-fill-art')].map(img => img.naturalWidth > 0),
          art: !box.querySelector('.vtc-rank-picture').hidden,
          fallback: [...box.querySelectorAll('.vtc-rank-mark')].every(mark => !mark.hidden),
        };
      });
      assert.deepEqual(settled, { decoded: [true, !fail], art: !fail, fallback: fail });
    } finally {
      await cdp.detach();
    }
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    pageEntry: new URL('?look=vertical', baseURL).href, pageReadySelector: '[data-test="vt-title-new"]',
    ignoreFailedResource: req => fail && /\/img\/ui\/craft-rank\/dye\/rank-A-wet\.webp$/.test(req) });
});
