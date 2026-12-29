// 実ブラウザで、回転中のマップ再表示と夜の行動の演出を検証する。
import { savePortrait } from "./browser/portrait.mjs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import fs from "node:fs";
if (process.env.SHOTS) fs.mkdirSync(process.env.SHOTS, { recursive: true });
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const browser = await chromium.launch({
  headless: true,
  chromiumSandbox: true,
  ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}),
});
// CI の旧画面検査サーバーでも実際の縦画面で操作する。
const entry = new URL(process.env.BASE_URL || "http://127.0.0.1:8123/remake/");
entry.searchParams.set("look", "vertical");
entry.searchParams.set("verticalOnly", "1");
const statSum = ({ stats }) => Object.values(stats).reduce((a, b) => a + b, 0);

async function waitForSpin(task, label) {
  let timer;
  try {
    await Promise.race([
      task,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} did not finish within 20 seconds`)), 20000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function checkInstallation(label, run, touch = false, preview = false) {
  const context = await browser.newContext({
    viewport: touch ? { width: 320, height: 568 } : { width: 390, height: 844 }, hasTouch: touch,
  });
  const page = await context.newPage(), errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const boot = async (resume = false) => {
    await page.goto(entry.href);
    await page.locator('[data-test="vt-title-new"]').waitFor({ timeout: 30000 });
    await page.locator("#boot").waitFor({ state: "detached" });
    await page.evaluate(async ({ resume, preview }) => {
      const core = await import("./js/core/state.js"), reel = await import("./js/daily/reel.js");
      const growth = await import("./js/core/growth.js");
      resume ? core.load() : core.newGame();
      growth.setGrowthPreview(preview);
      core.state.phase = "daily";
      if (!resume) core.state.reel.seed = 1;
      core.config.bgmVolume = core.config.seVolume = 0;
      const ui = await import("./js/core/ui.js"), data = await import("./js/core/data.js");
      ui.showScreen("reel-install-test", document.createElement("div"));
      await ui.setBg(data.bgUrl("bg_c_station"), { fast: true });
      window.installProbe = { core, reel, growth };
      window.startInstall = () => { window.installTask = reel.installReel(); };
      window.installSnapshot = () => ({
        count: core.state.reel.count, stats: { ...core.state.stats },
        statXp: Object.fromEntries(core.STAT_KEYS.map(key => [key, core.state.statXp[key] || 0])),
        xp: core.state.growth?.xp || 0, hidane: growth.hidaneTotal(),
        pending: core.state.reel.pending.length, flags: { ...core.state.flags },
        day: core.state.day, slot: core.state.slot, stamina: core.state.stamina, money: core.state.money,
      });
    }, { resume, preview });
  };
  const tap = async () => {
    const intro = page.locator('[data-test="reel-intro"]');
    touch ? await intro.tap() : await intro.click();
  };
  const assertGuide = async (growthMode) => {
    const guide = page.locator('[data-test="reel-guide-card"]');
    const text = await guide.innerText();
    assert.match(text, /追い炭チャンス\s*BIGやフリーズのあとは5回転/);
    if (growthMode) {
      assert.match(text, /チェリー・ベル・ボーナスで経験値/);
      assert.match(text, /ハズレ・リプレイはなし/);
      assert.doesNotMatch(text, /能力は少し伸びる/);
    } else assert.match(text, /能力は少し伸びる 天井で必ず当たる/);
    const widths = await guide.locator('.rn-tile-body').evaluateAll(nodes => nodes.map(n => [n.scrollWidth, n.clientWidth]));
    for (const [scroll, client] of widths) assert(scroll <= client + 1, "遊び方が横にはみ出した");
  };
  const readIntro = async () => {
    const text = page.locator('[data-test="reel-intro"] .ri-text');
    const fits = async () => {
      const panel = page.locator(".ri-panel");
      await page.waitForSelector('#stage[data-portrait-scene="reel"] .ri-panel');
      assert(await panel.evaluate(n => {
        const next = n.querySelector(".ri-next").getBoundingClientRect();
        return n.scrollWidth <= n.clientWidth + 1 && n.scrollHeight <= n.clientHeight + 1
          && next.height >= 44 && next.bottom <= innerHeight;
      }), "初回説明と操作ボタンはスクロールなしで読める");
    };
    assert.match(await text.innerText(), /インストール完了/);
    assert.match(await page.locator('[data-test="reel-intro"] .ri-title').innerText(), /自由行動のあとに自動で回転/);
    assert.match(await page.locator('[data-test="reel-intro"] .ri-flow').innerText(), /体力を使う[\s\S]*自動で回転/);
    await fits();
    await tap();
    assert.match(await text.innerText(), /ポワッとオレンジに光ったらボーナス！.*点滅しても当たり/);
    await fits();
    assert.equal(await page.locator(".ri-example .sym-seven").count(), 5);
    assert.equal(await page.locator(".ri-example .sym-bar").count(), 1);
    assert.equal(await page.locator('[data-test="reel-guide-card"]').count(), 0, "詳しい遊び方はノートで確認する");
    assert.equal(await page.evaluate(() => installProbe.core.state.reel.count), 0, "説明中に先に抽選した");
    await tap();
  };
  const finish = () => waitForSpin(page.evaluate(() => window.installTask), label);
  try {
    await boot();
    await run({ page, boot, tap, readIntro, finish, assertGuide });
    assert.deepEqual(errors, [], `${label}: browser errors`);
    console.log(`[reel install] PASS: ${label}`);
  } finally { await context.close(); }
}

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(entry.href);
  await page.waitForSelector('[data-test="vt-title-new"]');
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    const reel = await import("./js/daily/reel.js");
    const growth = await import("./js/core/growth.js");
    const { on } = await import("./js/core/bus.js");
    const { layers } = await import("./js/core/ui.js");
    core.newGame();
    core.state.phase = "daily";
    core.state.reel.seed = 1;
    core.state.reel.installed = true; core.state.reel.introDone = true;
    // 縦の地図には筐体を常設しない。単体の試遊と同じ縦の舞台で、保留を持つ筐体を再表示する。
    const mountDay = () => {
      const host = document.createElement("section");
      host.dataset.portraitLive = "reel";
      layers.screen.replaceChildren(host);
      return reel.mountReel(host, { pendingOnly: true });
    };
    reel.onAction({ spent: 10 });
    window.reelProbe = { core, reel, growth, on, layers, mountDay };
    // 回り始めた瞬間に画面の中で再表示する。外から待つと、遅いCIでは見に行く前に回転が終わる。
    const spinningReel = () => {
      const strip = document.querySelector('#stage[data-portrait-scene="reel"] .rw-strip.spinning');
      const box = strip?.getBoundingClientRect();
      return !!box && box.width > 0 && box.height > 0 && getComputedStyle(strip).visibility === "visible";
    };
    window.remount = null;
    const observer = new MutationObserver(() => {
      if (!window.daySpin || !spinningReel()) return;
      observer.disconnect();
      const firstWidget = document.querySelector('.reel-widget');
      const task = mountDay();
      window.remount = {
        sameWidget: firstWidget === document.querySelector('.reel-widget'),
        spinning: document.querySelectorAll('.rw-strip.spinning').length,
        visible: spinningReel(),
        sameTask: task === window.daySpin,
      };
    });
    observer.observe(document.querySelector("#stage"), { subtree: true, childList: true, attributes: true });
    window.daySpin = mountDay();
  });
  const remount = await (await page.waitForFunction(() => window.remount)).jsonValue();
  assert(remount.sameWidget, "回転中の筐体が、前回の停止出目の筐体に置き換わった");
  assert(remount.spinning > 0, "マップを戻したら回転済みの出目が表示された");
  assert(remount.sameTask, "再表示で回転の待機処理が分かれた");
  assert(remount.visible, "再表示した筐体の回転が見えない");
  await waitForSpin(page.evaluate(() => window.daySpin), "day spin");
  const final = await page.evaluate(() => {
    const { core, reel } = window.reelProbe;
    return [...document.querySelectorAll('.rw-strip')].map((node, i) => ({
      y: new DOMMatrixReadOnly(getComputedStyle(node).transform).m42,
      expected: -26 * (core.state.reel.shown[i] + reel.core.STRIPS[i].length - 1),
    }));
  });
  assert.equal(final.length, 3, "再表示したリールが3本揃っていない");
  for (const stop of final) assert(Math.abs(stop.y - stop.expected) < 0.1, "再表示したリールの最終出目が抽選結果と違う");

  // 夜の回転では表示開始時の経験値・レベルを保ち、停止後に一度だけ入れる。
  await page.evaluate(() => {
    const { core, reel, growth, on, layers } = window.reelProbe;
    layers.screen.replaceChildren();
    core.state.slot = 2;
    growth.setGrowthPreview(true);
    const g = growth.ensureGrowth();
    growth.gainExp(growth.totalExpFor(g.level + 1) - g.xp - 1, { silent: true });
    core.state.reel.lock = { count: core.state.reel.count, role: "bell", overlap: null, cue: "green" };
    window.nightLevelUps = [];
    on("level-up", () => nightLevelUps.push(document.querySelectorAll('.reel-night .rw-strip.spinning').length));
    reel.onAction({ spent: 10 });
    window.nightBefore = { count: core.state.reel.count, stats: { ...core.state.stats }, xp: g.xp };
    window.nightFirstFrame = null;
    const observer = new MutationObserver(() => {
      const host = document.querySelector('.reel-night.show');
      if (!host) return;
      window.nightFirstFrame = { spinning: host.querySelectorAll('.rw-strip.spinning').length, xp: g.xp,
        applied: core.state.reel.pending[0].applied, levelUps: nightLevelUps.length };
      observer.disconnect();
    });
    observer.observe(layers.fx, { subtree: true, attributes: true });
    window.nightSpin = reel.presentNow();
  });
  await page.waitForFunction(() => window.nightFirstFrame);
  const beforeNight = await page.evaluate(() => window.nightBefore);
  assert.deepEqual(await page.evaluate(() => window.nightFirstFrame),
    { spinning: 3, xp: beforeNight.xp, applied: false, levelUps: 0 }, "夜の表示開始時は回転中・未適用");
  await waitForSpin(page.evaluate(() => window.nightSpin), "night spin");
  const night = await page.evaluate(() => {
    const { core } = window.reelProbe;
    return {
      count: core.state.reel.count,
      stats: core.state.stats,
      xp: core.state.growth.xp,
      levelUps: window.nightLevelUps,
      pending: core.state.reel.pending.length,
      savedPending: JSON.parse(localStorage.getItem(core.SAVE_KEY)).reel.pending.length,
      overlays: document.querySelectorAll('.reel-night').length,
    };
  });
  assert.equal(night.count, beforeNight.count);
  assert.deepEqual(night.stats, beforeNight.stats);
  assert.equal(night.xp, beforeNight.xp + 15);
  assert.deepEqual(night.levelUps, [0], "レベルアップは3本の停止後に一度だけ発火する");
  assert.equal(night.pending, 0, "夜の回転が翌朝に残った");
  assert.equal(night.savedPending, 0, "再生済みの保留を保存から除去した");
  assert.equal(night.overlays, 0, "終わった夜の筐体が残った");
  await page.evaluate(() => window.reelProbe.reel.presentNow());
  assert.equal(await page.evaluate(() => window.reelProbe.core.state.growth.xp), night.xp);
  assert.equal(await page.locator('.reel-night').count(), 0, "表示済みの夜の回転がもう一度出た");

  // 初回説明中に再表示しても、説明・回転・報酬を重複させない。
  await page.evaluate(() => {
    const { core, reel, layers } = window.reelProbe;
    core.state.reel.introDone = false;
    core.state.slot = 1;
    reel.onAction({ spent: 10 });
    layers.screen.replaceChildren();
    window.introSpin = reel.mountReel(layers.screen);
    window.introBox = document.querySelector('.reel-intro');
    layers.screen.replaceChildren();
    window.introRemount = reel.mountReel(layers.screen);
  });
  assert(await page.evaluate(() => window.introBox === document.querySelector('.reel-intro')), "再表示で初回説明が作り直された");
  assert(await page.evaluate(() => window.introSpin === window.introRemount), "初回説明中に回転処理が重複した");
  await page.click('[data-test="reel-intro"]');
  await page.getByRole('button', { name: '説明を閉じる' }).waitFor();
  await page.click('[data-test="reel-intro"]');
  await waitForSpin(page.evaluate(() => window.introSpin), "intro spin");
  assert.equal(await page.locator('.reel-intro').count(), 0);
  assert.deepEqual(errors, []);
  console.log('[reel lifecycle] remount while spinning, correct stops, night spin once, no repeated rewards, intro remount: PASS');

  // #1359: 揃え演出（alignBonus）が例外で落ちても mountReel が固まらず、次の回転まで進める。
  const oldBonus = await page.evaluate(() => {
    const { core, reel, layers } = window.reelProbe;
    layers.screen.replaceChildren();
    core.state.reel.pending.push({
      role: "big", variant: "before", ceiling: null, zone: null, n: 1,
      exp: 0, got: 0, quiet: true, target: null, stops: [0, 0, 0],
    });
    core.save(); core.load();
    // 拡大盤の位置読み取り（DOMMatrixReadOnly）を壊し、alignBonus を reject させる
    window.__RealDOMMatrixReadOnly = window.DOMMatrixReadOnly;
    window.DOMMatrixReadOnly = class { constructor() { throw new Error("forced alignBonus failure (#1359)"); } };
    window.bonusFailSpin = reel.mountReel(layers.screen);
    return { applied: core.state.reel.pending[0].applied, xp: core.state.growth.xp, stats: core.state.stats };
  });
  assert.equal(oldBonus.applied, true, "旧形式のボーナスは読込時に適用済みになる");
  await waitForSpin(page.evaluate(() => window.bonusFailSpin), "bonus failure spin");
  assert.equal(await page.evaluate(() => window.reelProbe.core.state.reel.pending.length), 0);
  const oldMissApplied = await page.evaluate(() => {
    const { core, reel, layers } = window.reelProbe;
    window.DOMMatrixReadOnly = window.__RealDOMMatrixReadOnly;
    // busy が解除されていれば、次の回転も最後まで見せられる
    core.state.reel.pending.push({ role: "miss", stops: [1, 1, 2], ceilingRemain: 99, exp: 0, got: 0, quiet: true, target: null });
    core.save(); core.load();
    window.afterFailSpin = reel.mountReel(layers.screen);
    return core.state.reel.pending[0].applied;
  });
  assert.equal(oldMissApplied, true);
  await waitForSpin(page.evaluate(() => window.afterFailSpin), "spin after bonus failure");
  assert.equal(await page.evaluate(() => window.reelProbe.core.state.reel.pending.length), 0, "ボーナス演出の失敗後に回転が再開できなかった");
  assert.deepEqual(await page.evaluate(() => {
    const { core } = window.reelProbe;
    return { xp: core.state.growth.xp, stats: core.state.stats };
  }), { xp: oldBonus.xp, stats: oldBonus.stats }, "旧形式の結果から追加の報酬を付与した");
  assert.deepEqual(errors, [], "bonus failure spin: browser errors");
  console.log("[reel lifecycle] bonus presentation failure does not wedge the reel: PASS");

  // フリーズの飛行中にセーブを切り替えても、古い画面や当選を持ち越さない。
  await page.evaluate(() => {
    const { core, reel } = window.reelProbe;
    Object.assign(core.state.reel, { settingGuideDone: true, lock: { count: core.state.reel.count, role: "freeze", cue: "" } });
    reel.onAction({ spent: 10, xp: 70 });
    window.longFreeze = reel.presentNow();
  });
  await page.locator(".rc-flight").waitFor({ timeout: 10000 });
  const fresh = await page.evaluate(() => {
    const { core } = window.reelProbe;
    core.newGame();
    return { reel: core.state.reel, xp: core.state.growth?.xp };
  });
  await page.locator(".reel-cutin").waitFor({ state: "detached", timeout: 1000 });
  await waitForSpin(page.evaluate(() => window.longFreeze), "interrupted freeze");
  assert.deepEqual(await page.evaluate(() => {
    const { core } = window.reelProbe;
    return { reel: core.state.reel, xp: core.state.growth?.xp };
  }), fresh);
  assert.equal(await page.locator(".reel-cutin, .power-loss, .reel-night").count(), 0);
  assert.deepEqual(errors, []);
  console.log("[reel lifecycle] switching saves during the movie cancels the freeze: PASS");
  await page.close();

  // 設定の引き直しごとに台データを切り替え、設定表の「今回」も同じ実績を表示する。
  for (const touch of [false, true]) await checkInstallation(`note-periods-${touch ? "320" : "390"}`, async ({ page }) => {
    const before = await page.evaluate(async () => {
      const { core, reel } = installProbe;
      const s = core.state;
      Object.assign(s.reel, { installed: true, introDone: true, settingGuideDone: true });
      s.day = 2;
      for (const roles of [["big", "miss"], ["bell", "reg", "miss"], ["miss", "rare", "bell", "cherry"]]) {
        for (const role of roles) {
          s.reel.lock = { role, count: s.reel.count, overlap: role === "cherry" ? "reg" : null, cue: "" };
          reel.onAction({ spent: 10 });
        }
        s.day += 7;
      }
      s.day -= 7;
      void (await import("./js/daily/menu.js")).openMenu();
      return structuredClone(s.reel);
    });
    const tap = async locator => touch ? locator.tap() : locator.click();
    const menuTab = page.locator('[data-test="vt-chip-tab-reel"]');
    await tap(menuTab);
    const note = page.locator('[data-test="reel-note"]');
    await note.locator(".rn-scores").waitFor();
    const select = text => tap(note.getByRole("button", { name: text, exact: true }));
    const counter = async (spins, big, reg, gap) => {
      assert.deepEqual(await note.locator(".rn-digits").evaluateAll(nodes => nodes.map(n => n.getAttribute("aria-label"))),
        [big, reg, big + reg].map(n => `${n}回`));
      assert.deepEqual((await note.locator(".rn-games b").allTextContents()).slice(0, 2), [`${spins}G`, `${gap}G`]);
      assert.equal(await note.locator(".rn-chart > div").count(), big + reg);
      assert.equal(await note.locator(".rn-history li").count(), big + reg);
      assert(await note.locator(".rn-panel").evaluate(n => n.scrollWidth <= n.clientWidth + 1));
    };
    await counter(4, 1, 1, 0);
    assert.match(await note.locator(".rn-latest").innerText(), /追い炭チャンス\s*残り3G/);
    await select("過去");
    await counter(3, 0, 1, 1);
    assert.doesNotMatch(await note.locator(".rn-latest").innerText(), /追い炭チャンス/);
    await select("‹ 古い");
    await counter(2, 1, 0, 1);
    await select("新しい ›");
    await counter(3, 0, 1, 1);
    await select("累計");
    await counter(9, 2, 2, 0);
    await select("今回");
    await select("設定・ヒント");
    assert.equal(await note.locator(".rn-odds tbody tr").count(), 6);
    assert.deepEqual(await note.locator(".rn-odds tbody tr:first-child td").allTextContents(), ["1/29.8", "1/44.6", "1/17.9", "1/41.7"]);
    assert.deepEqual(await note.locator(".rn-odds tbody tr:last-child td").allTextContents(), ["1/25.0", "1/25.0", "1/12.5", "1/27.8"]);
    assert.deepEqual(await note.locator(".rn-odds tfoot td").allTextContents(), ["1/4.0", "1/4.0", "1/2.0", "1/4.0"]);
    assert(await note.locator(".rn-panel").evaluate(n => n.scrollWidth <= n.clientWidth + 1));
    await tap(note.locator(".rn-close"));
    await menuTab.waitFor();
    assert.deepEqual(await page.evaluate(() => installProbe.core.state.reel), before, "閲覧では抽選・保存済み結果を変えない");
  }, touch);

  for (const touch of [false, true]) for (const preview of [false, true]) await checkInstallation(`first-spin-${preview ? "exp" : "legacy"}-${touch ? "touch" : "pc"}`, async ({ page, readIntro, finish, assertGuide }) => {
    const expected = await page.evaluate(() => {
      const { core, reel, growth } = installProbe;
      const before = installSnapshot();
      const copy = structuredClone(core.state.reel);
      const results = reel.core.spinSeries(copy, { chapterFirst: true, reset: true });
      startInstall();
      const sameTask = installTask === reel.installReel();
      return { count: copy.count, exp: results.reduce((n, r) => n + r.exp, 0),
        xp: results.reduce((n, r) => n + (growth.slotExpForLevel(r.overlap || r.role, core.state.growth?.level || 1)), 0), before, sameTask };
    });
    assert(expected.sameTask, "二重導入が別の説明を作った");
    await readIntro();
    await page.locator('.reel-night .rw-strip.spinning').first().waitFor();
    assert.equal(await page.locator('.rn-label').innerText(), "はじめてのスロット");
    await page.waitForFunction(() => {
      const night = document.querySelector('.reel-night.show');
      return !!night && Number(getComputedStyle(night).opacity) >= .99;
    });
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/first-spin-${touch ? "touch" : "pc"}.png` });
    await finish();
    const after = await page.evaluate(() => installSnapshot());
    assert.equal(after.count, expected.count, "通常抽選と回転数が違う");
    assert.equal(Object.values(after.stats).reduce((a, b) => a + b, 0) - Object.values(expected.before.stats).reduce((a, b) => a + b, 0), preview ? 0 : expected.exp);
    assert.equal(after.xp - expected.before.xp, preview ? expected.xp : 0);
    if (preview) assert.deepEqual(after.statXp, expected.before.statXp);
    for (const key of ["day", "slot", "stamina", "money"]) assert.equal(after[key], expected.before[key], key);
    assert.equal(after.pending, 0);
    assert(!after.flags._pakki_first_spin_pending);
    await page.evaluate(() => installProbe.reel.installReel());
    assert.deepEqual(await page.evaluate(() => installSnapshot()), after, "再訪で体験を繰り返した");
    assert.equal(await page.locator('.reel-night, .reel-intro').count(), 0);
    // 同じノートをモード切替の前後で開き、開いた時点の遊び方を読む。
    for (const mode of [preview, !preview]) {
      await page.evaluate(mode => { installProbe.growth.setGrowthPreview(mode); installProbe.reel.openNote(); }, mode);
      const note = page.locator('[data-test="reel-note"]');
      await (touch ? note.tap() : note.click());
      await assertGuide(mode);
      const review = page.locator('[data-test="reel-note-review"]');
      await (touch ? review.tap() : review.click());
      const next = page.locator('[data-test="reel-intro-next"]');
      await (touch ? next.tap() : next.press("Enter"));
      assert.equal(await next.innerText(), "ノートへ戻る");
      await (touch ? next.tap() : next.press("Space"));
      await review.waitFor();
      await assertGuide(mode);
      assert.deepEqual(await page.evaluate(() => installSnapshot()), after, "説明の再生では抽選しない");
      await (touch ? note.tap() : note.click());
      await (touch ? note.tap() : note.click());
    }
    assert.deepEqual(await page.evaluate(() => installSnapshot()), after, "ノート閲覧で報酬を増やさない");
  }, touch, preview);

  for (const preview of [false, true]) for (const capped of preview ? [false, true] : [false]) {
    await checkInstallation(`saved-${preview ? "exp" : "legacy"}${capped ? "-capped" : ""}-switch-mode`, async ({ page, boot }) => {
      const before = await page.evaluate(capped => {
        const { core, reel, growth } = installProbe;
        Object.assign(core.state.reel, { installed: true, introDone: true, settingGuideDone: true,
          lock: { count: 0, role: "bell", overlap: null, cue: "green" } });
        core.state.flags.pakki_app_installed = true;
        if (capped) growth.gainExp(growth.totalExpFor(growth.MAX_LEVEL), { silent: true });
        reel.onAction({ spent: 10 });
        core.save();
        return installSnapshot();
      }, capped);
      await boot(true);
      assert.deepEqual(await page.evaluate(() => installSnapshot()), before, "LOADで確定済み報酬が変わった");
      await page.evaluate(preview => {
        const { reel, growth } = installProbe;
        growth.setGrowthPreview(!preview);
        window.rewardCards = [];
        new MutationObserver(records => {
          for (const record of records) for (const node of record.addedNodes) {
            if (node.matches?.('.gain-card.slot-bonus')) rewardCards.push({ cls: node.className, text: node.textContent });
          }
        }).observe(document.getElementById('banners'), { childList: true });
        window.savedSpin = reel.presentNow();
      }, preview);
      await page.waitForFunction(({ preview, capped }) => {
        const text = document.querySelector('.rw-bubble')?.textContent || "";
        if (capped) return text.includes('もう成長のてっぺんだよ');
        return preview ? text.includes('すこし') : /【.+】が/.test(text);
      }, { preview, capped });
      const bubble = await page.locator('.rw-bubble').innerText();
      if (capped) assert.equal(bubble, "もう成長のてっぺんだよ！");
      else if (preview) assert.equal(bubble, "ベル！　すこし！");
      else assert.match(bubble, /【.+】が.+上がった/);
      await waitForSpin(page.evaluate(() => window.savedSpin), "saved result");
      const after = await page.evaluate(() => installSnapshot());
      for (const key of ['count', 'statXp', 'hidane', 'day', 'slot', 'money', 'stamina']) {
        assert.deepEqual(after[key], before[key]);
      }
      assert.equal(after.xp - before.xp, preview && !capped ? 15 : 0);
      assert.equal(statSum(after) - statSum(before), preview ? 0 : 3);
      assert.equal(after.pending, 0);
      await page.evaluate(() => installProbe.reel.presentNow());
      assert.deepEqual(await page.evaluate(() => installSnapshot()), after, "再表示で二重付与しない");
      const cards = await page.evaluate(() => window.rewardCards);
      assert.equal(cards.length, preview ? 0 : 1, "旧成長でだけ能力の結果カードが一度出る");
      if (!preview) assert.match(cards[0].cls, /\bstat\b/);
    }, false, preview);
  }

  await checkInstallation("first-spin-keeps-normal-replay-chain", async ({ page, readIntro, finish }) => {
    const expected = await page.evaluate(() => {
      const { core, reel } = installProbe;
      for (let seed = 1; seed <= 1000; seed++) {
        const copy = { ...structuredClone(core.state.reel), seed };
        const results = reel.core.spinSeries(copy, {});
        if (results[0].role === "replay" && results.every(r => !reel.core.PEKA.includes(r.role) && !r.overlap)) {
          core.state.reel.seed = seed; startInstall();
          return { seed, count: copy.count };
        }
      }
      throw new Error("No replay seed found");
    });
    assert(expected.count > 1);
    await readIntro(); await finish();
    assert.equal(await page.evaluate(() => installProbe.core.state.reel.count), expected.count);
    assert.equal(await page.evaluate(() => installProbe.core.state.reel.pending.length), 0);
  });

  await checkInstallation("reload-during-explanation", async ({ page, boot, tap, readIntro, finish }) => {
    await page.evaluate(() => startInstall());
    await tap();
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem(installProbe.core.SAVE_KEY)).flags._pakki_first_spin_pending), true);
    await boot(true);
    await page.evaluate(() => startInstall());
    await readIntro(); await finish();
    assert.equal(await page.evaluate(() => installProbe.core.state.reel.count), 1);
  });

  await checkInstallation("reload-after-explanation-before-draw", async ({ page, boot, finish }) => {
    // 説明完了のsaveと抽選確定の間で中断した、到達可能な保存境界。
    await page.evaluate(() => {
      const { core } = installProbe;
      core.state.reel.installed = core.state.reel.introDone = core.state.reel.settingGuideDone = true;
      core.state.flags._pakki_first_spin_pending = true; core.save();
    });
    await boot(true);
    await page.evaluate(() => startInstall());
    await finish();
    assert.equal(await page.evaluate(() => installProbe.core.state.reel.count), 1);
    assert.equal(await page.locator('.reel-intro').count(), 0);
  });

  await checkInstallation("reload-during-first-spin", async ({ page, boot, readIntro }) => {
    await page.evaluate(() => startInstall()); await readIntro();
    await page.locator('.reel-night .rw-strip.spinning').first().waitFor();
    const committed = await page.evaluate(() => JSON.parse(localStorage.getItem(installProbe.core.SAVE_KEY)));
    assert.equal(committed.reel.count, 1);
    assert.equal(committed.reel.pending[0].applied, false);
    assert(!committed.flags._pakki_first_spin_pending);
    await boot(true);
    await page.evaluate(async () => {
      const { on } = await import("./js/core/bus.js");
      window.spinSaveNotices = 0;
      on("autosave-saved", () => { window.spinSaveNotices++; });
    });
    await page.evaluate(() => installProbe.reel.installReel());
    const after = await page.evaluate(() => installSnapshot());
    assert.equal(after.count, committed.reel.count);
    assert.deepEqual(after.stats, committed.stats, "導入済みの説明で体験を再抽選しない");
    assert.equal(after.pending, 1);
    await waitForSpin(page.evaluate(() => installProbe.reel.presentNow({ label: "前回のスロット" })), "resume first spin");
    const resumed = await page.evaluate(() => installSnapshot());
    assert.equal(resumed.count, committed.reel.count);
    assert.equal(resumed.pending, 0);
    assert.equal(resumed.stats[committed.reel.pending[0].target],
      committed.stats[committed.reel.pending[0].target] + committed.reel.pending[0].exp);
    assert.equal(await page.evaluate(() => window.spinSaveNotices), 0, "reel checkpoints do not repeat the save notice");
    assert.equal(await page.locator('.reel-night, .reel-intro').count(), 0);
    await boot(true);
    assert.deepEqual(await page.evaluate(() => installSnapshot()), resumed, "another reload keeps the settled spin and reward");
  });

  for (const introDone of [false, true]) await checkInstallation(`legacy-installed-${introDone ? "read" : "unread"}`, async ({ page, readIntro, finish }) => {
    await page.evaluate(introDone => {
      const { core } = installProbe;
      core.state.reel.installed = true; core.state.reel.introDone = introDone;
      startInstall();
    }, introDone);
    if (!introDone) await readIntro();
    await finish();
    assert.equal(await page.evaluate(() => installProbe.core.state.reel.count), 0, "旧導入済み保存へ体験を追加した");
  });

  await checkInstallation("existing-action-result-is-not-drawn-again", async ({ page, tap, finish }) => {
    await page.evaluate(() => { startInstall(); installProbe.reel.onAction({ spent: 10 }); });
    const before = await page.evaluate(() => installSnapshot());
    const points = await page.evaluate(() => installProbe.core.state.reel.pending.reduce((sum, r) => sum + r.exp, 0));
    await tap();
    await page.getByRole('button', { name: '説明を閉じる' }).click();
    await finish();
    const after = await page.evaluate(() => installSnapshot());
    assert.equal(after.count, before.count);
    assert.equal(statSum(after) - statSum(before), points);
    assert.equal(after.pending, 0);
  });

  await checkInstallation("new-game-during-explanation", async ({ page }) => {
    await page.evaluate(() => {
      startInstall(); installProbe.core.newGame();
    });
    await waitForSpin(page.evaluate(() => installTask), "cancel old explanation");
    assert.equal(await page.locator('.reel-intro').count(), 0);
    assert.equal(await page.evaluate(() => installProbe.core.state.reel.count), 0);
    assert.equal(await page.evaluate(() => installProbe.core.state.reel.introDone), false);
    assert.equal(await page.evaluate(() => installProbe.core.state.reel.installed), false);
  });
} finally {
  await browser.close();
}
