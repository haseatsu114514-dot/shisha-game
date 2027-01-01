// #4865: 実際の精算→成長リング→その場の Lv 更新。SHOTS 指定時は縦の証跡を残す。
import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { sourceStageSuite, baseURL } from "./support.mjs";

const shots = process.env.SHOTS;
if (shots) fs.mkdirSync(shots, { recursive: true });
const card = '[data-test="slot-exp-gauge"]';
const cases = [
  { name: "gain", before: 80, role: "bell", gain: 15 },
  { name: "boundary", before: 190, role: "bell", gain: 15 },
  { name: "multiple-levels", before: 200, role: "big", actionXp: 250, gain: 500 },
  { name: "auto-reg", before: 80, role: "reg", actionXp: 70, gain: 90, width: 320, height: 568 },
  { name: "auto-freeze", before: 80, role: "freeze", actionXp: 30, gain: 200 },
  { name: "max-level", before: "max", role: "bell", gain: 15 },
  { name: "reduced-motion", before: 190, role: "bell", gain: 15, reduced: true },
  { name: "short-portrait", before: 190, role: "bell", gain: 15, height: 664 },
  { name: "miss", before: 80, role: "miss", gain: 0 },
];

await sourceStageSuite("slot-growth", async check => {
  for (const test of cases) await check(test.name, async page => {
    if (test.reduced) await page.emulateMedia({ reducedMotion: "reduce" });
    // 撮影時は補間が始まった瞬間にページ内で半分の位置へ止める。外から待つと短い補間を取り逃がす。
    if (shots && test.name === "gain") await page.evaluate(() => {
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (...args) {
        const animation = animate.apply(this, args);
        if (this.classList?.contains("rw-growth-gain") && !window.slotGrowthHeld) {
          window.slotGrowthHeld = animation;
          animation.pause();
          animation.currentTime = Number(animation.effect.getTiming().duration) * .5;
        }
        return animation;
      };
    });
    const expected = await page.evaluate(async test => {
      const core = await import("./js/core/state.js"), reel = await import("./js/daily/reel.js");
      const growth = await import("./js/core/growth.js"), ui = await import("./js/core/ui.js");
      const data = await import("./js/core/data.js");
      const state = core.newGame();
      Object.assign(state, { phase: "daily", chapter: 1, day: 3, slot: 2 });
      Object.assign(core.config, { fastDaily: false, bgmVolume: 0, seVolume: 0, voiceBlip: false });
      growth.setGrowthPreview(true);
      ui.showScreen("map", document.createElement("div"));
      await ui.setBg(data.bgUrl("bg_home", "night"), { fast: true });
      const before = test.before === "max" ? growth.totalExpFor(growth.MAX_LEVEL) - 15 : test.before;
      growth.gainExp(before, { silent: true });
      Object.assign(state.reel, { installed: true, introDone: true, settingGuideDone: true, seed: 1,
        lock: { count: 0, role: test.role, overlap: null, cue: "green" } });
      reel.onAction({ spent: 10, ...(test.actionXp == null ? {} : { xp: test.actionXp }) });
      if (test.name === "multiple-levels") {
        // 旧セーブで抽選済みの大きな上乗せを読み戻し、複数レベルの補間も引き続き検査。
        const [old] = state.reel.pending;
        delete old.slotXp;
        old.actionXp = test.actionXp;
      }
      window.slotGrowthProbe = { core, reel, growth, before, samples: [] };
      // 実際のフレームでリング・Lvと回転中のXPを観測する。
      const sample = () => {
        const node = document.querySelector('[data-test="slot-exp-gauge"]');
        const gain = node?.querySelector('.rw-growth-gain');
        slotGrowthProbe.samples.push({
          xp: state.growth.xp,
          spinning: !!document.querySelector('.rw-strip.spinning, .rc-strip.spinning'),
          level: node?.querySelector('.rw-growth-level')?.textContent,
          arc: gain ? parseFloat(getComputedStyle(gain).strokeDasharray) : 0,
          box: node?.getBoundingClientRect().toJSON() ?? null,
          badge: node && document.querySelector(".rc-exp-count")?.getBoundingClientRect().toJSON(),
        });
        // 台が閉じた後もリングが残っていれば、消えるまで位置を見続ける。
        if (!slotGrowthProbe.done || node) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
      window.slotGrowthTask = reel.presentNow().finally(() => { slotGrowthProbe.done = true; });
      return { before, after: before + test.gain, level: growth.levelForExp(before + test.gain), old: growth.levelForExp(before) };
    }, test);
    if (test.role === "reg") {
      await page.locator(".rc-board.reach .rc-reach-sign").waitFor();
      assert.equal(await page.locator(".rc-strip.spinning").count(), 1);
      assert.equal(await page.locator(".rc-push, .rw-stop, .rc-board button").count(), 0);
      await page.locator(".rc-board.done.reg").waitFor({ timeout: 5000 });
    }
    if (test.role === "freeze") {
      const reels = page.locator(".reel-widget.power-loss .rw-strip");
      await reels.first().waitFor();
      const positions = () => reels.evaluateAll(nodes => nodes.map(node =>
        Math.abs(new DOMMatrixReadOnly(getComputedStyle(node).transform).m42) / 26));
      const jam = await positions();
      assert.equal(jam.length, 3);
      assert(jam.every(p => Math.abs(p - Math.round(p)) > .1), "図柄の途中で止まっていない");
      assert.equal(new Set(jam.map(p => (p % 1).toFixed(1))).size, 3, "3本の境目が揃っている");
      await page.waitForTimeout(1000);
      assert.deepEqual(await positions(), jam);
      assert.equal(await page.locator(".rc-freeze-text, .rc-flight, .rc-board").count(), 0);
      await page.locator(".rc-freeze-text .rc-boot-bar").waitFor();
      await page.locator("canvas.rc-flight").waitFor();
      assert.equal(await page.evaluate(() => slotGrowthProbe.core.state.growth.xp), expected.before);
      await page.locator(".rc-board.done.freeze").waitFor();
      assert.equal(await page.locator(".rc-flight, .power-loss, .rc-freeze-text").count(), 0);
      assert.equal(await page.evaluate(() => slotGrowthProbe.core.state.reel.note.freezeLog.length), 1);
    }
    if (["reg", "freeze", "big"].includes(test.role)) {
      await page.locator(".rc-board.done .rc-emblem").waitFor();
      await page.locator("canvas.rc-celebration").waitFor();
      const symbols = await page.locator(".rc-cellr.is-winning > .sym").evaluateAll(nodes => nodes.map(n => n.className));
      assert.deepEqual(symbols, ["sym sym-seven", "sym sym-seven", test.role === "reg" ? "sym sym-bar" : "sym sym-seven"]);
    }
    if (test.gain) {
      await page.locator(`${card}.show`).waitFor();
      assert.equal(await page.locator(`.reel-widget ${card}, .rc-board ${card}`).count(), 0);
      assert.match(await page.locator(card).innerText(), /はじめの成長/);
      assert.doesNotMatch(await page.locator(card).innerText(), /経験値/);
      const face = page.locator(`${card} img`);
      await face.evaluate(img => img.decode());
      if (shots && test.name === "gain") {
        // 撮影の間だけ補間を止め、途中の弧を確実に記録する。実演出のDOMは変えない。
        await page.waitForFunction(() => window.slotGrowthHeld);
        await savePortrait(page, { path: `${shots}/390x844-gain.png` });
        await page.evaluate(() => window.slotGrowthHeld.play());
      }
      await page.waitForFunction(level => document.querySelector('.rw-growth-level')?.textContent === `Lv.${level}`, expected.level);
      if (expected.level > expected.old) {
        assert.equal(await page.locator('.rw-growth-message').innerText(), "レベルアップ！");
        if (shots && test.name === "boundary") await savePortrait(page, { path: `${shots}/390x844-levelup.png` });
      }
      const bounds = await page.locator(card).boundingBox();
      assert(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= (test.width || 390) + 1
        && bounds.y + bounds.height <= (test.height || 844) + 1, JSON.stringify(bounds));
      const bubble = page.locator('.reel-night .rw-bubble.show');
      if (await bubble.count()) {
        const info = await bubble.evaluate(n => ({ whiteSpace: getComputedStyle(n).whiteSpace, width: n.clientWidth, scroll: n.scrollWidth, text: n.textContent }));
        assert.equal(info.whiteSpace, "normal");
        assert(info.scroll <= info.width + 1, JSON.stringify(info));
        assert.doesNotMatch(info.text, /経験値|EXP|\+\d/);
      }
    }
    await page.evaluate(() => slotGrowthTask);
    assert.equal(await page.locator(".rc-celebration, .rc-flight, .reel-cutin").count(), 0);
    const result = await page.evaluate(() => ({ xp: slotGrowthProbe.core.state.growth.xp, samples: slotGrowthProbe.samples }));
    assert.equal(result.xp, expected.after);
    if (["reg", "freeze", "big"].includes(test.role)) {
      const visible = result.samples.filter(s => s.badge && s.box);
      assert(visible.length > 0 && visible.every(s => s.badge.bottom < s.box.top), "EXPと成長表示の重なり");
    }
    assert(result.samples.filter(s => s.spinning).every(s => s.xp === expected.before), "回転中に精算した");
    if (test.gain && !test.reduced) assert(new Set(result.samples.filter(s => s.arc > 0).map(s => s.arc.toFixed(3))).size > 2, "リングが補間されていない");
    if (!test.gain) assert(result.samples.every(s => s.level == null), "ハズレに成長表示が出た");
    await page.locator(card).waitFor({ state: "detached" });
    const frames = await page.evaluate(() => slotGrowthProbe.samples.map(s => s.box).filter(Boolean));
    const height = test.height || 844;
    const outside = frames.find(b => b.x < 0 || b.y < 0 || b.x + b.width > (test.width || 390) + 1 || b.y + b.height > height + 1);
    assert(!outside, `成長リングが表示中に画面外へずれた: ${JSON.stringify(outside)}`);
    console.log(`[slot-growth] ${test.name}: ${result.samples.length} frames, Lv.${expected.level}`);
  }, { viewport: { width: test.width || 390, height: test.height || 844 }, hasTouch: true, isMobile: true });
}, { entry: `${baseURL}?look=vertical`, acknowledgeGrowth: false });
