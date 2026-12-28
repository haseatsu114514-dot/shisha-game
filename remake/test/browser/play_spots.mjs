import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { sourceStageSuite, assertFits, baseURL } from "./support.mjs";
import { onlyPart } from "./part.mjs";
import { travelToCity as travel } from "./station_helpers.mjs";
import { assertAxeStuck, flickFromHandle, stanceAt } from "./axe_flick_input.mjs";
import { revealTrpgSpot, rollTrpgCheck, startTrpgStory, trpgCafeOptions, turnToTrpgBook, waitForTrpgShelf, waitForTrpgTable } from "./trpg_start.mjs";
const shots = process.env.COMPARISON_DIR;
if (shots) fs.mkdirSync(shots, { recursive: true });
const capture = async (page, name) => { if (shots) await savePortrait(page, { path: `${shots}/${name}.png` }); };
const t = id => `[data-test="${id}"]`;
const map = '[data-destination-selection]:not(.done)';
async function hit(page, id) {
  await turnToTrpgBook(page, id); // ボドゲカフェの本の中の操作は、その本の頁を開いてから押す
  if (id.startsWith("trpg-spot-")) await revealTrpgSpot(page, t(id));
  const button = page.locator(t(id));
  if (await page.evaluate(() => matchMedia("(pointer:coarse)").matches)) await button.tap(); else await button.click();
}
async function setup(page, { chapter = 1, day = chapter === 1 ? 5 : 16, slot = chapter === 1 ? 1 : 0, money = 12000, club = false, clubIds = ["hiyori"], run = true, lessonDone = true } = {}) {
  page.setDefaultTimeout(20000);
  await page.evaluate(async ({ chapter, day, slot, money, club, clubIds, run, lessonDone }) => {
    const core = await import("./js/core/state.js"), s = core.newGame();
    s.flags._kuraudo_trpg_introduced = true; s.flags._axe_bar_legacy_access = true; // #577: 既存店舗の精算・取消回帰は互換保存として維持
    if (lessonDone) s.flags._axe_lesson_done = true; // AXR08: 初回の店主レッスンは first-play の検査で扱う
    Object.assign(s.flags, { _axe_bar_sighting_done: true, _axe_bar_sighting_day: day - 1, _axe_bar_sighting_chapter: chapter }); // 目撃後の既存店舗回帰
    Object.assign(s, { chapter, day, slot, money, phase: "daily", stamina: 80 });
    Object.assign(s.flags, { ["_morning_" + s.day]: true, _errand_scout_done: true, _delivery_adam_done: true,
      _delivery_minto_done: true, _lime_tut: true, _lime_opened: true,
      _tsumugi_contest_research: true, _tsumugi_contest_progress: true,
      _ch2_day1: { startDay: 15, stage: "complete", titleSeen: true } });
    // DAY5までに読んだ必須会話。LOAD時の旧保存救済とは切り分けて店の消費を比べる。
    s.met.tsumugi = true; s.affinity.tsumugi = 21; s.contacts.push("tsumugi");
    if (club) {
      for (const id of clubIds) { s.met[id] = true; s.affinity[id] = 100; }
      s.trpg.club = { founded: { chapter: 2, day: 15 }, members: Object.fromEntries(clubIds.map(id => [id, { chapter: 2, day: 15 }])) };
    }
    core.config.bgmVolume = 0; core.config.textSpeed = 4;
    __remake.vnTest.turbo = true;
    (await import("./js/chapters/ch1.js")).setupHooks(); core.save();
    window.spotCore = core;
    if (!run) return;
    if (chapter === 2) {
      await (await import("./js/chapters/ch2-city-data.js")).loadPreparationDialogues();
      void (await import("./js/chapters/ch2-preparation.js")).runChapterTwoPreparation();
    } else void (await import("./js/daily/calendar.js")).runDaily({ nightEvents: {}, onQuit() {} });
  }, { chapter, day, slot, money, club, clubIds, run, lessonDone });
  if (run && await vertical(page)) {
    await page.locator(".vt-map").waitFor();
    if (!await page.evaluate(() => spotCore.state.flags._vertical_map_tutorial_done)) await hit(page, "vt-map-tutorial-skip");
  } else if (run) await page.locator(map).waitFor();
}
// 店の案内役（マキ・サイ）は初回の登場カットインで面識が付く（8100c4f6・recent_intros.mjs で検証）。
// ここでは店の精算・取消が状態を変えないことだけを比べるため、その面識は比較から外す。
const HOST_INTROS = ["maki", "sai"];
const withoutHostIntros = met => Object.fromEntries(Object.entries(met || {}).filter(([id]) => !HOST_INTROS.includes(id)));
async function value(page) {
  return page.evaluate(hosts => {
    const s = spotCore.state;
    return structuredClone({ money: s.money, stamina: s.stamina, day: s.day, slot: s.slot, stats: s.stats, xp: s.growth?.xp ?? 0, affinity: s.affinity,
      story: s.story, met: Object.fromEntries(Object.entries(s.met).filter(([id]) => !hosts.includes(id))), reel: s.reel, records: s.flags._axe_bar_records || null,
      axeVisited: s.visitedDay.axe_bar || null, trpg: s.trpg,
      hiyoriFlags: Object.fromEntries(Object.entries(s.flags).filter(([key]) => key.includes("hiyori"))),
      lovers: s.lovers, relationshipMemories: s.relationshipMemories, tiers: s.growth?.playTiers?.axe || null });
  }, HOST_INTROS);
}
// #3779 10投の難しさの札（初級・中級・上級）: 段・押せるか・選んでいるか。閉じた段に開き方は書かない（2026-12-19 オーナー）
async function tierRow(page) {
  return page.locator(".axe-bar-divisions .axe-bar-tier").evaluateAll(nodes => nodes.map(node => ({ tier: node.dataset.tier,
    name: node.querySelector(".axe-bar-tier-name").textContent, lock: node.querySelector(".axe-bar-tier-lock")?.textContent || null,
    disabled: node.disabled, pressed: node.getAttribute("aria-pressed") === "true" })));
}
const vertical = page => page.evaluate(() => document.documentElement.dataset.vt === "on");
async function go(page, id) {
  await page.waitForFunction(() => !document.querySelector('.map[data-revealing="true"]')); // #796: 新ピンの解錠演出中は選択を受け付けない
  if (await vertical(page)) {
    // 地図を全体表示にしてから画面上のピンを押す。
    await hit(page, "vt-chip-wide");
    await page.locator(".vt-map.overview").waitFor();
    await page.waitForFunction(() => {
      const image = document.querySelector(".vt-map-img");
      return image?.naturalWidth && !image.parentElement.getAnimations().length;
    });
    // .vt-pin は寸法の無い座標。地図全体で各看板の実際のタップ領域を測る。
    const pins = await page.locator(".vt-map.overview .vt-pin-hit").evaluateAll(nodes => nodes.map(node => {
      const box = node.getBoundingClientRect(), frame = node.closest(".vt-map").getBoundingClientRect();
      return { id: node.dataset.test, fits: !!node.getAttribute("aria-label") && box.width > 0 && box.height > 0
        && box.left >= frame.left - 1 && box.top >= frame.top - 1 && box.right <= frame.right + 1 && box.bottom <= frame.bottom + 1 };
    }));
    assert(pins.length && pins.every(pin => pin.fits), JSON.stringify(pins));
    await hit(page, "vt-pin-" + id);
    await page.locator(`.vt-pin[data-spot="${id}"][aria-current="true"]`).waitFor({ state: "attached" });
    const caption = page.locator(t("vt-map-name"));
    await caption.waitFor();
    assert(await caption.evaluate(n => {
      const title = n.querySelector("b"), category = n.querySelector(".vt-dest-type").getBoundingClientRect();
      const range = document.createRange(); range.selectNodeContents(title);
      const label = range.getBoundingClientRect();
      return title.textContent.trim() && label.width > 0 && label.height > 0 && label.left >= -1
        && label.top >= -1 && label.right <= category.left + 1 && label.bottom <= innerHeight + 1
        && category.right <= innerWidth + 1 && n.scrollWidth <= n.clientWidth + 1;
    }), "Map caption and category fit without overlap");
    await hit(page, "vt-a");
  } else {
    await hit(page, "pin-" + id); await hit(page, "map-go");
  }
  if (id === "axe_bar") await page.locator(t("axe-bar-practice")).waitFor();
  if (id === "trpg_bar") await waitForTrpgShelf(page);
}
// 案内役から各段の札までスクロールする施設メニュー。すべての札が実際に枠内まで動き、文字も収まること。
async function assertMenuFits(page, part = "button") {
  const menu = page.locator(".axe-bar-menu");
  const count = await menu.locator(part).count();
  assert(count > 0, `Missing menu controls: ${part}`);
  const top = await menu.evaluate(node => node.scrollTop);
  for (let index = 1; index <= count; index++) {
    const selector = `:nth-match(.axe-bar-menu ${part}, ${index})`;
    const control = page.locator(selector);
    await control.scrollIntoViewIfNeeded();
    await assertFits(page, selector);
    assert(await control.evaluate(node => {
      const frame = node.closest(".axe-bar-menu").getBoundingClientRect(), box = node.getBoundingClientRect();
      return box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1
        && box.left >= frame.left - 1 && box.right <= frame.right + 1;
    }), `Unreachable menu control: ${selector}`);
  }
  await menu.evaluate((node, y) => { node.scrollTop = y; }, top);
}
async function phase(page, phase) { await page.waitForFunction(p => document.querySelector('[data-test="axe-game"]')?.dataset.phase === p, phase); }
// 斧投げBarは、投げ終えても中止しても店のメニューへ戻る（2026-12-19 オーナー「中は何度でも」MGX04）。帰るのはメニューの「マップに戻る」
async function barMenu(page) {
  await page.locator('.axe-bar-menu:not([hidden]) [data-test="axe-bar-practice"]').waitFor();
  assert.equal(await page.locator('[data-test="axe-game"]').count(), 0, "The game closes before the bar menu returns");
}
// Drive the new default with real board taps and a real mouse/touch drag; never inject scores.
async function aimAxe(page, touch = false, aim = .5) {
  assert.equal(await page.locator('[data-test="axe-game"]').getAttribute('data-input-mode'), 'tap-pull');
  // 2026-11-13: 狙いは的のタップで横→縦の針を止める（投げる時だけ上へ弾く）。レッスンの説明が開いたらそこで止まる
  await stanceAt(page, { touch, x: aim, y: aim });
  if (!await page.locator('[data-test="axe-coach"]').count()) await page.waitForFunction(() => document.querySelector('[data-test="axe-game"]')?.dataset.phase === 'power');
}
async function pullAxe(page, touch = false) {
  await flickFromHandle(page, { touch });
  await page.waitForFunction(() => document.querySelector('[data-test="axe-game"]')?.dataset.phase === 'result');
  await assertAxeStuck(page);
}
async function finishAxe(page, count, confirm = true, aimed = false) {
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  const portrait = await vertical(page);
  for (let i = 0; i < count; i++) {
    await phase(page, "choice");
    if (portrait) {
      // 画面遷移直後のタップ取りこぼしを避け、本編の決定ボタンが有効になってから進む。
      await hit(page, "axe-action");
      await phase(page, "horizontal");
    }
    await aimAxe(page, touch, aimed ? .5 : .96);
    await pullAxe(page, touch);
    await hit(page, "axe-action");
  }
  await phase(page, "summary");
  assert(!await page.locator(t("axe-retry")).isVisible());
  if (confirm) {
    await page.evaluate(() => { window.oldAxeFinish = document.querySelector('[data-test="axe-action"]'); });
    await hit(page, "axe-action");
  }
}
async function lines(page) { for (let i = 0; i < 35 && await page.locator(t("trpg-next")).isVisible(); i++) await hit(page, "trpg-next"); }

// New scenes: two questions for the story's character after the first roll, a twist after the guess.
async function interviewStep(page) {
  const snap = () => page.evaluate(() => window.__trpg?.snapshot?.() ?? null);
  if ((await snap())?.phase !== "interview" && !(await page.locator('[data-test="trpg-interview-done"], [data-test^="trpg-topic-"]').count())) return;
  for (let n = 0; n < 2; n++) {
    const topic = page.locator('[data-test^="trpg-topic-"]:not([disabled]):not(.selected)').first();
    if (!await topic.count()) break;
    if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await topic.tap(); else await topic.click();
    for (let i = 0; i < 40 && await page.locator('[data-test="trpg-next"]').isVisible(); i++) await page.locator('[data-test="trpg-next"]').click();
  }
  const done = page.locator('[data-test="trpg-interview-done"]');
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await done.tap(); else await done.click();
}
async function twistStep(page) {
  const option = page.locator('[data-test^="trpg-plan-tactic-"]').first();
  if (!await option.count()) return;
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  if (touch) await option.tap(); else await option.click();
  const open = page.locator('[data-test="trpg-twist-open"]');
  if (touch) await open.tap(); else await open.click();
  const card = page.locator('[data-test^="trpg-approach-"]').first();
  if (touch) await card.tap(); else await card.click();
  for (let i = 0; i < 40 && await page.locator('[data-test="trpg-next"]').isVisible(); i++) await page.locator('[data-test="trpg-next"]').click();
  await rollTrpgCheck(page); // 振り直せる出目は、劇場の中の「振り直す？」で「このまま続ける」
  const settle = page.locator('[data-test="trpg-settle"]');
  if (touch) await settle.tap(); else await settle.click();
  for (let i = 0; i < 60 && await page.locator('[data-test="trpg-next"]').isVisible(); i++) await page.locator('[data-test="trpg-next"]').click();
}
async function declare(page) {
  const card = page.locator('[data-test^="trpg-approach-"]').first();
  if (await card.count() && await card.isVisible()) { await card.click(); await lines(page); }
}
// 振って結果の窓へ。スキル（助力・振り直し）は劇場の中で選ぶので、ここでは「使わずに振る」「このまま続ける」で進む（rollTrpgCheck）
async function roll(page) { await declare(page); await rollTrpgCheck(page); await hit(page, "trpg-settle"); await lines(page); }
// 初めての卓では表紙が出た後にサイの案内が重なる。案内を閉じてから物語を始める。
async function startFirstTable(page, book) {
  await hit(page, "trpg-play-" + book);
  await waitForTrpgTable(page);
  const guide = page.locator('[data-test="activity-tutorial"][data-activity="trpg"]');
  await guide.waitFor();
  await hit(page, "activity-tutorial-skip");
  await guide.waitFor({ state: "detached" });
  await lines(page); await startTrpgStory(page); await lines(page);
}
async function returnFromTable(page) {
  await page.locator(t("trpg-replay-save-question")).waitFor();
  await hit(page, "trpg-replay-save-no");
  await hit(page, "trpg-finish");
  await page.locator(t("trpg-team-growth")).waitFor();
  assert.equal(await page.locator('[data-test^="trpg-reflect-"]').count(), 0);
}
async function checkpoint(page) {
  assert(await page.evaluate(async () => (await import("./js/core/state.js")).save()));

}

await sourceStageSuite("play-spots", async runCheck => {
  runCheck = onlyPart(runCheck);
  const check = (name, ...args) => !process.env.CASE_FILTER || name.includes(process.env.CASE_FILTER) ? runCheck(name, ...args) : Promise.resolve();
  async function resumeMapSave(page) {
    await page.reload();
    await page.locator("#boot").waitFor({ state: "detached" });
    await hit(page, "vt-title-continue");
    await page.locator(".vt-map").waitFor();
    await page.evaluate(async () => { window.spotCore = await import("./js/core/state.js"); __remake.vnTest.turbo = true; });
  }
  for (const [label, mode, count, aimed] of [
    ["touch", "practice", 3, false], ["touch-league", "league", 10, true], ["touch-league-low", "league", 10, false],
  ]) await check(label + "-map-solo-record-save", async page => {
    await setup(page); const before = await value(page);
    assert.equal(await page.locator(t("vt-pin-trpg_bar")).count(), 0);
    await go(page, "axe_bar"); await assertMenuFits(page);
    await hit(page, "axe-bar-gear-open"); await assertMenuFits(page);
    await capture(page, label + "-axe-shop");
    await hit(page, "axe-bar-gear-back"); await assertMenuFits(page);
    await page.locator('[data-test="venue-host-maki"] img').evaluate(img => img.decode());
    await capture(page, label + "-axe-entry");
    assert.deepEqual(await value(page), before);
    if (mode === "practice") {
      // Repeating a real throw in free practice cannot settle a paid visit.
      await hit(page, "axe-bar-free");
      for (let i = 0; i < 2; i++) {
        await phase(page, "power");
        await pullAxe(page, true);
        await hit(page, "axe-action");
      }
      await phase(page, "power");
      await hit(page, "axe-cancel"); await barMenu(page);
      assert.deepEqual(await value(page), before, "Free practice left the visit and records untouched");
    }
    await hit(page, "axe-bar-" + mode); await phase(page, "choice");
    assert.equal(await page.locator(".axe-rush .dialogue.solo").count(), 1);
    assert.equal(await page.locator(".axe-rush .bubble, .axe-rush .cut img").count(), 0, "Solo must not reveal an unmet character");
    await assertFits(page, ".axe-rush button:visible:not(.board)");
    // The transparent effects canvas extends below the square for the hanging grip. The target fills the tap area.
    await assertFits(page, ".axe-rush .board canvas:first-child");
    assert.deepEqual(await page.locator(".axe-rush .board").boundingBox(), await page.locator(".axe-rush .board canvas:first-child").boundingBox());
    await finishAxe(page, count, false, aimed);
    if (mode === "practice") {
      await page.locator('.axe-rush [data-action="review"]').first().tap();
      await page.locator('.axe-rush [data-action="back"]').tap();
      assert.deepEqual(await value(page), before, "Reviewing a throw must not confirm the score");
    }
    await capture(page, label + "-axe-result");
    const rank = await page.locator(".axe-rush .results .rank strong").textContent();
    const goals = await page.locator(".axe-rush .results + h3").textContent();
    const challenge = goals.match(/チャレンジ　(\d+\/3) /);
    assert(challenge, goals);
    await page.evaluate(() => { window.oldAxeFinish = document.querySelector('[data-test="axe-action"]'); });
    await hit(page, "axe-action"); await barMenu(page);
    // 一度払えば、その夜は何度でも投げられる。もう一回始めて中止しても、料金も行動も増えない
    const paid = await value(page);
    assert.equal(paid.money, before.money - 3000); assert.equal(paid.slot, before.slot, "The action is used when leaving the bar");
    // #6190 追加プレイの無料表示は参加票、確定結果と段の解放はその下の常設欄に出る。
    const ticket = page.locator(".axe-bar-menu .axe-participation .participation-ticket");
    assert.equal(await ticket.locator(".participation-ticket-head b").textContent(), "今夜の追加プレイ");
    assert.deepEqual(await ticket.locator("dd").allTextContents(), ["無料", "なし", "消費なし"]);
    const status = await page.locator(".axe-bar-menu .sub-lead").textContent();
    const modeName = mode === "league" ? "10投ゲーム" : "3投練習";
    assert(status.endsWith(`${modeName} 確定　${paid.records[mode].last.total}点・${rank}　チャレンジ ${challenge[1]}`), status);
    assert(!await page.locator(t("axe-bar-" + mode)).isDisabled());
    await hit(page, "axe-bar-" + mode); await phase(page, "choice");
    await hit(page, "axe-cancel"); await barMenu(page);
    assert.deepEqual(await value(page), paid, "A cancelled replay changes nothing");
    await hit(page, "axe-bar-back"); await page.locator(".vt-map").waitFor();
    const after = await value(page);
    assert.equal(after.money, before.money - 3000); assert.equal(after.stamina, before.stamina - 10 + 14, "Night play is followed by one sleep recovery");
    assert.equal(after.day, 6); assert.equal(after.slot, 0); assert.equal(after.axeVisited, 5);
    assert.deepEqual(after.stats, before.stats);
    assert(after.xp - before.xp >= 70, "first axe visit earns action and first-visit EXP");
    assert.equal(after.records[mode].plays, 1); assert.equal(after.records[mode].last.throws.length, count);
    assert.equal(after.records[mode].last.total, after.records[mode].last.throws.reduce((sum, shot) => sum + shot.score, 0));
    assert.deepEqual(after.records[mode].best, after.records[mode].last);
    if (aimed) assert(after.records[mode].best.total > 0, "Real aimed throws must produce a nonzero best");
    await capture(page, label + "-axe-return");
    assert.deepEqual(after.affinity, before.affinity); assert.deepEqual(after.met, before.met); assert.deepEqual(after.story, before.story);
    for (const key of ["hiyoriFlags", "lovers", "relationshipMemories"]) assert.deepEqual(after[key], before[key]);
    // #3779 新しい保存の10投は初級（レク）。初級のクリアは10投の B 以上だけで、3投練習・B に届かない10投（得点圏の外に当てる）は数えない
    assert.equal(after.records[mode].last.division, "rec");
    const passedB = mode === "league" && after.records.league.last.total / after.records.league.last.maximum >= .45;
    if (aimed && mode === "league") assert(passedB, `Aimed 10 throws reach B at REC (${after.records.league.last.total} points)`);
    assert.deepEqual(after.tiers?.cleared || [], passedB ? ["easy"] : [], "Only a 10-throw game at B or better clears its tier");
    assert.equal(status.includes("初級をクリア。中級が開いた。"), passedB, "The result tells when a tier opens");
    await page.evaluate(() => { oldAxeFinish.click(); oldAxeFinish.click(); });
    assert.deepEqual(await value(page), after, "A stale finish button must not charge or record twice");
    await hit(page, "vt-chip-wide"); await page.locator(".vt-map.overview").waitFor();
    await hit(page, "vt-pin-axe_bar");
    await page.locator('.vt-pin[data-spot="axe_bar"][aria-current="true"]').waitFor({ state: "attached" });
    const enter = page.locator(t("vt-a"));
    await enter.filter({ hasText: "行けない" }).waitFor();
    assert(await enter.isDisabled(), "The bar is closed next morning");
    assert.equal(await page.locator(t("map-go")).count(), 0);
    // 次の営業中の記録閲覧は無料。別日に再プレイできることも確認する。
    await page.evaluate(() => { spotCore.state.slot = 1; });
    const nextNight = await value(page);
    // 朝の地図の「行けない」は夜の営業時間に変わらない。夜の保存から改めて入る。
    await checkpoint(page); await resumeMapSave(page);
    assert.deepEqual(await value(page), nextNight);
    await go(page, "axe_bar"); assert(!await page.locator(t("axe-bar-" + mode)).isDisabled());
    assert((await page.locator(".axe-bar-records").textContent()).includes("各投"));
    await hit(page, "axe-bar-back"); await page.locator(".vt-map").waitFor(); assert.deepEqual(await value(page), nextNight);
    await checkpoint(page); await resumeMapSave(page);
    assert.deepEqual(await value(page), nextNight);
    await go(page, "axe_bar"); await assertMenuFits(page);
    await hit(page, "axe-bar-gear-open"); await assertMenuFits(page);
    await capture(page, label + "-axe-shop");
    await hit(page, "axe-bar-gear-back"); await assertMenuFits(page);
    if (!(aimed && mode === "league")) return;
    // #3779 初級をクリアした次の夜（保存・読込の後）: 中級が開いて既定になり、上級は閉じたまま。選び直して、開いた中級（アマ）の10投を始められる
    assert.deepEqual(await tierRow(page), [
      { tier: "easy", name: "初級", lock: null, disabled: false, pressed: false },
      { tier: "normal", name: "中級", lock: null, disabled: false, pressed: true },
      { tier: "hard", name: "上級", lock: null, disabled: true, pressed: false }]);
    assert.equal(await page.locator(t("axe-bar-tier-line")).textContent(), "初級✓ 中級— 上級— · 上級初クリアで経験値");
    await hit(page, "axe-bar-tier-easy");
    assert.deepEqual((await tierRow(page)).map(row => row.pressed), [true, false, false]);
    assert.equal(await page.locator(t("axe-bar-division-note")).textContent(), "どこを何度狙ってもいい");
    await hit(page, "axe-bar-tier-normal");
    assert.equal(await page.locator(t("axe-bar-division-note")).textContent(), "同じ5投の組で、当てた赤や5点の円は次から減点");
    const chosen = await value(page);
    await hit(page, "axe-bar-league"); await phase(page, "choice");
    assert.equal(await page.locator(t("axe-game")).getAttribute("data-division"), "am", "The chosen open tier starts its division");
    await hit(page, "axe-cancel"); await barMenu(page);
    await hit(page, "axe-bar-back"); await page.locator(".vt-map").waitFor();
    assert.deepEqual(await value(page), chosen, "A cancelled game records no clear");
    assert.deepEqual(chosen.tiers, { cleared: ["easy"], last: "normal" }, "Only the last chosen tier is remembered");
  }, trpgCafeOptions(baseURL, label.startsWith("touch") ? "touch" : "pc"));

  // #3779 新しい保存: 初級だけが開いていて、中級・上級は押せない（開き方は書かない）。縦画面のマウスとタッチで札が収まり、
  // 閉じた札を実際に押しても選ばれない。開いた初級の10投を始めて取り消しても、何も記録しない
  for (const label of ["touch"]) {
    await check(label + "-axe-tiers-locked-until-cleared", async page => {
      await setup(page); const before = await value(page);
      await go(page, "axe_bar"); await assertMenuFits(page);
      assert.deepEqual(await tierRow(page), [
        { tier: "easy", name: "初級", lock: null, disabled: false, pressed: true },
        { tier: "normal", name: "中級", lock: null, disabled: true, pressed: false },
        { tier: "hard", name: "上級", lock: null, disabled: true, pressed: false }]);
      assert.equal(await page.locator(".axe-bar-division-label").textContent(), "10投の難しさ");
      assert.equal(await page.locator(t("axe-bar-tier-line")).textContent(), "初級— 中級— 上級— · 上級初クリアで経験値");
      // 専門用語（WATL・部門の名前）と開き方は、メニューのどこにも出さない（2026-12-19 オーナー）
      assert.doesNotMatch(await page.locator(t("axe-bar-menu")).innerText(), /WATL|レク|アマ|プロ|クリアで開く|段の外|段の条件/);
      await capture(page, label + "-axe-tiers");
      for (const id of ["normal", "hard"]) {
        const closed = page.locator(t("axe-bar-tier-" + id));
        if (label === "touch") await closed.tap({ force: true }); else await closed.click({ force: true });
      }
      assert.deepEqual((await tierRow(page)).map(row => row.pressed), [true, false, false], "A closed tier cannot be chosen");
      assert.equal(await page.locator(t("axe-bar-division-note")).textContent(), "どこを何度狙ってもいい");
      await hit(page, "axe-bar-league"); await phase(page, "choice");
      assert.equal(await page.locator(t("axe-game")).getAttribute("data-division"), "rec");
      await hit(page, "axe-cancel"); await barMenu(page);
      await hit(page, "axe-bar-back"); await page.locator(".vt-map").waitFor();
      assert.deepEqual(await value(page), before, "Looking at the tiers and cancelling record nothing");
    }, trpgCafeOptions(baseURL, label));
  }

  await check("first-play-owner-lesson-then-paid-game", async page => {
    await setup(page, { lessonDone: false }); const before = await value(page);
    await go(page, "axe_bar"); await hit(page, "axe-bar-practice");
    // AXR08: the first paid play starts with Maki's free lesson, before anything is charged.
    const coach = page.locator('[data-test="axe-coach"][data-kind="welcome"]'); await coach.waitFor();
    assert.match(await coach.innerText(), /斧は初めて/);
    assert.equal(await page.locator('[data-test="axe-game"]').getAttribute("data-tutorial"), "true");
    assert.deepEqual(await value(page), before, "The lesson itself charges nothing");
    await capture(page, "first-play-owner-lesson");
    await hit(page, "axe-coach-skip");
    await page.locator('[data-test="axe-game"][data-tutorial="false"][data-phase="choice"]').waitFor();
    assert.equal(await page.evaluate(() => spotCore.state.flags._axe_lesson_done), true, "Skipping still counts as having been offered the lesson");
    await finishAxe(page, 3); await barMenu(page);
    await hit(page, "axe-bar-back"); await page.locator(map).waitFor();
    const after = await value(page);
    assert.equal(after.money, before.money - 3000); assert.equal(after.records.practice.plays, 1);
    // 昼の地図はバーが閉じている。家で1枠休んで夜の地図から再入店する。
    await go(page, "rest");
    await page.waitForFunction(() => spotCore.state.slot === 1 || document.querySelector('[data-test="venue-invite-go"]'));
    if (await page.locator(t("venue-invite-go")).count()) {
      if (await vertical(page)) await page.locator(".vt-shell").getByText("そのまま向かう", { exact: true }).click();
      else await hit(page, "venue-invite-go");
      await page.waitForFunction(() => spotCore.state.slot === 1);
    }
    await page.locator(map).waitFor();
    await go(page, "axe_bar"); await hit(page, "axe-bar-practice");
    await page.locator('[data-test="axe-game"][data-tutorial="false"][data-phase="choice"]').waitFor();
    assert.equal(await page.locator('[data-test="axe-coach"]').count(), 0, "The owner's lesson runs only once");
    await hit(page, "axe-cancel"); await barMenu(page);
    await hit(page, "axe-bar-back"); await page.locator(map).waitFor();
  });

  await check("cancel-poor-and-zero-stamina", async page => {
    await setup(page); const before = await value(page);
    const currentMap = page.locator(await vertical(page) ? ".vt-map" : map);
    await go(page, "axe_bar"); await hit(page, "axe-bar-back"); await currentMap.waitFor();
    assert.deepEqual(await value(page), before);
    await go(page, "axe_bar"); await hit(page, "axe-bar-practice"); await phase(page, "choice");
    await hit(page, "axe-action"); await hit(page, "axe-cancel"); await hit(page, "axe-quit-confirm"); await barMenu(page);
    assert.deepEqual(await value(page), before);
    await hit(page, "axe-bar-back"); await currentMap.waitFor();
    assert.deepEqual(await value(page), before, "Leaving without finishing a game uses no action");
    await go(page, "axe_bar"); await hit(page, "axe-bar-versus"); await phase(page, "choice");
    assert.match(await page.locator(".axe-rush .rival").textContent(), /マキ/);
    await hit(page, "axe-cancel"); await barMenu(page);
    await hit(page, "axe-bar-back"); await currentMap.waitFor();
    assert.deepEqual(await value(page), before, "A cancelled Maki match costs nothing and leaves solo progress alone");
    await page.evaluate(() => { spotCore.state.money = 2999; });
    await go(page, "axe_bar"); assert(await page.locator(t("axe-bar-practice")).isDisabled());
    assert(await page.locator(t("axe-bar-versus")).isDisabled());
    await hit(page, "axe-bar-back"); await currentMap.waitFor();
    await page.evaluate(() => { spotCore.state.money = 12000; spotCore.state.stamina = 0; });
    await go(page, "axe_bar"); assert(await page.locator(t("axe-bar-league")).isDisabled());
    assert(await page.locator(t("axe-bar-versus")).isDisabled());
    await hit(page, "axe-bar-back"); await currentMap.waitFor();
    await page.evaluate(() => { spotCore.state.stamina = 80; spotCore.state.visitedDay.axe_bar = spotCore.state.day; });
    await go(page, "axe_bar"); assert(await page.locator(t("axe-bar-practice")).isDisabled());
    assert(await page.locator(t("axe-bar-versus")).isDisabled());
  });

  for (const [label, options] of [["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) {
    await check(label + "-axe-summary-cancel-is-uncommitted", async page => {
      await setup(page); const before = await value(page);
      await go(page, "axe_bar");
      await hit(page, "axe-bar-practice");
      await finishAxe(page, 3, false);
      assert.deepEqual(await value(page), before, "Scored throws are not a committed venue result before confirmation");
      await hit(page, "axe-cancel"); await barMenu(page);
      await hit(page, "axe-bar-back"); await page.locator(map).waitFor();
      assert.deepEqual(await value(page), before);
    }, options);
  }

  await check("axe-real-navigation-keeps-unfinished-save", async page => {
    // pagehide後もcalendarは取消を自動保存する。日時だけ固定し、保存全文の比較を保つ。
    await page.clock.setFixedTime(new Date("2026-10-14T10:00:00Z"));
    await setup(page);
    const before = await page.evaluate(() => localStorage.getItem("suien_remake_save"));
    await go(page, "axe_bar");
    const introduced = JSON.parse(before); introduced.flags._intro_maki = true; introduced.met.maki = true; // 登場カットインで面識も付く（8100c4f6）
    // 初めての来店の会話を読んだ時間帯の印（VAR01・daily/venue-arrivals.js）。同じ夜に入り直した時に来店の会話を重ねない
    introduced.flags._venue_arrival_at_axe_bar = `${introduced.chapter || 1}:${introduced.day}:${introduced.slot}`;
    assert.equal(await page.evaluate(() => spotCore.state.flags._intro_maki), true, "Completed introduction is read in the live state");
    assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_save")), before, "The introduction itself does not settle the venue action");
    await hit(page, "axe-bar-practice");
    await phase(page, "choice"); await aimAxe(page);
    await page.reload(); await page.locator(t("title-new")).waitFor();
    assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem("suien_remake_save"))), introduced,
      "Cancellation saves only the completed introduction, without committing the unfinished throws");
  });

  for (const where of ["menu", "game", "load", "pagehide", "screen"]) await check("axe-abort-" + where, async page => {
    await setup(page, { run: false });
    if (where === "load") await page.evaluate(() => {
      localStorage.setItem("suien_remake_slot2", JSON.stringify({ ...spotCore.state, money: 7654 }));
    });
    await page.evaluate(async () => { window.axeResult = null; (await import("./js/daily/axe-bar.js")).visitAxeBar().then(v => { window.axeResult = v; }); });
    await page.locator(t("axe-bar-practice")).waitFor();
    assert.equal(await page.evaluate(async () => (await import("./js/daily/axe-bar.js")).visitAxeBar()), false);
    if (where !== "menu") { await hit(page, "axe-bar-practice"); await phase(page, "choice"); }
    await page.evaluate(async where => {
      window.oldOwner = spotCore.state;
      if (where === "pagehide") window.dispatchEvent(new Event("pagehide"));
      else if (where === "screen") (await import("./js/core/ui.js")).showScreen("test", document.createElement("div"));
      else if (where === "load") spotCore.loadFromSlot("suien_remake_slot2");
      else spotCore.newGame();
    }, where);
    await page.waitForFunction(() => window.axeResult === false);
    assert.equal(await page.locator(t("axe-game")).count(), 0);
    assert(await page.evaluate(() => oldOwner.money === 12000 && oldOwner.stamina === 80 && !oldOwner.flags._axe_bar_records));
    if (where === "load") assert.equal((await value(page)).money, 7654);
  });

  const travelToCafe = page => travel(page, "widehanga", { portraitLabel: "柚ヶ谷" });
  for (const label of ["touch"]) {
    await check(label + "-ch2-city-club-and-return", async page => {
      await setup(page, { chapter: 2 });
      assert.equal(await page.locator(t("vt-pin-trpg_bar")).count(), 0);
      await travelToCafe(page); const before = await value(page);
      await page.locator(t("vt-pin-trpg_bar")).waitFor();
      assert.equal(await page.locator(t("vt-pin-axe_bar")).count(), 0);
      assert.deepEqual(await value(page), before);
      await go(page, "trpg_bar");
      // The normal VN now finishes founding on entry, before the shelf opens.
      assert((await value(page)).trpg.club.founded);
      assert.match(await page.locator(".trpg-campaign-meta").textContent(), /CH\.2 · DAY 2/);
      assert((await page.locator(".trpg-kicker").first().textContent()).includes("ボドゲカフェ"));
      await hit(page, "trpg-campaign-close");
      await page.locator(t("vt-pin-trpg_bar")).waitFor();
      const after = await value(page); assert(after.trpg.club.founded);
      for (const key of ["money", "stamina", "slot", "stats", "reel"]) assert.deepEqual(after[key], before[key]);
      await go(page, "trpg_bar"); assert.equal(await page.locator(t("trpg-club-proposal")).count(), 0);
      await hit(page, "trpg-campaign-close"); await page.locator(t("vt-pin-trpg_bar")).waitFor();
    }, trpgCafeOptions(baseURL, label));
  }

  async function nextMorning(page) {
    await hit(page, "trpg-campaign-close");
    await page.locator('.vt-choice[aria-current="true"]').filter({ hasText: "橙須（以後は駅から）" }).waitFor();
    await hit(page, "vt-a");
    await page.locator(".vt-map").waitFor();
    assert.equal(await page.locator(".vt-map").getAttribute("data-region"), "home");
  }
  for (const label of ["touch"]) await check((label === "pc" ? "" : "touch-") + "ch2-table-purchase-completion-and-save", async page => {
    await setup(page, { chapter: 2, slot: 1, club: true });
    await travelToCafe(page); const before = await value(page);
    await go(page, "trpg_bar");
    await capture(page, label + "-ordinary-entry");
    await hit(page, "trpg-buy-ordinary-cup");
    assert.equal((await value(page)).money, before.money - 500); assert.equal((await value(page)).slot, 1);
    assert(await page.locator(t("trpg-play-ordinary-cup")).isEnabled(), "DAY2 is a free night after #639, not an Ageha fixed night");
    // 購入済みオートセーブを実際に読み直し、二重購入・夜の消費なしで再入店できる。
    await resumeMapSave(page);
    const restored = await value(page);
    assert.equal(restored.money, before.money - 500); assert.equal(restored.day, 16); assert.equal(restored.slot, 1);
    assert.deepEqual(restored.trpg.owned, ["ordinary-cup"]);
    for (const key of ["stats", "stamina", "affinity", "story", "lovers", "relationshipMemories"]) assert.deepEqual(restored[key], before[key]);
    await travelToCafe(page); await go(page, "trpg_bar");
    assert.equal(await page.locator(t("trpg-buy-ordinary-cup")).count(), 0);
    assert(await page.locator(t("trpg-play-ordinary-cup")).isEnabled());
    await startFirstTable(page, "ordinary-cup"); await roll(page);
    await interviewStep(page);
    for (const id of ["menu", "window", "bag"]) { await hit(page, "trpg-spot-" + id); await lines(page); }
    await hit(page, "trpg-interpret"); await hit(page, "trpg-hypothesis-quiet"); await lines(page); await twistStep(page);
    await hit(page, "trpg-plan-aroma-tea"); await hit(page, "trpg-plan-seat-window");
    await hit(page, "trpg-prepare-open"); await roll(page);
    await hit(page, "trpg-plan-approach-quiet"); await hit(page, "trpg-serve-open"); await roll(page);
    await page.locator(t("trpg-ending-title")).waitFor();
    await capture(page, label + "-ordinary-result");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")));
    assert.equal(saved.slot, 2); assert.equal(saved.day, 16); assert(saved.trpg.cleared["ordinary-cup"]);
    assert.equal(saved.money, before.money - 500); assert.equal(saved.stamina, before.stamina); assert.deepEqual(saved.stats, before.stats);
    await returnFromTable(page);
    await nextMorning(page);
    const after = await value(page); assert.equal(after.money, before.money - 500 - 200, "One return ticket after the night table"); assert.equal(after.day, 17); assert.equal(after.slot, 0, "Table must consume exactly one night");
    assert(after.trpg.cleared["ordinary-cup"]);
    await checkpoint(page);
    await resumeMapSave(page);
    assert.deepEqual(await value(page), after, "Completed table and one-night cost survive SAVE/LOAD");
    await capture(page, label + "-ordinary-return");
  }, trpgCafeOptions(baseURL, label));

  for (const label of ["touch"]) {
    await check(label + "-ch2-day8-shark-from-town-and-load", async page => {
      // 本編の日程と地図を使う。入部済み保存から再開し、夜予定の判定を迂回しない。
      await setup(page, { chapter: 2, day: 22, slot: 1, club: true, clubIds: ["hiyori", "samechan"] });
      // 卓は営業後に集まる。旧保存互換の空き枠が登録されても、参加を塞ぐ予定はない。
      assert((await value(page)).trpg.shifts.every(s => s.id !== "samechan" || !s.busy));
      await travelToCafe(page); const before = await value(page);
      await page.locator(t("vt-pin-trpg_bar")).waitFor();
      await capture(page, label + "-cafe-map"); await go(page, "trpg_bar");
      const host = page.locator(t("venue-host-sai"));
      await host.locator('img[src*="chr_sai_"]').evaluate(img => img.decode());
      await host.locator("img.trpg-salon-logo").evaluate(img => img.decode());
      assert.match(await page.locator(".trpg-campaign-meta").textContent(), /CH\.2 · DAY 8/);
      assert.equal(await page.locator(t("trpg-person-samechan")).getAttribute("data-available"), "true");
      await capture(page, label + "-cafe-entry");
      await page.evaluate(() => { window.oldBookBuy = document.querySelector('[data-test="trpg-buy-shark-last-order"]'); });
      await hit(page, "trpg-buy-shark-last-order");
      await page.evaluate(() => { oldBookBuy.click(); oldBookBuy.click(); });
      const bought = await value(page);
      assert.equal(bought.money, before.money - 800); assert.equal(bought.slot, 1); assert.equal(bought.stamina, before.stamina);
      assert.deepEqual(bought.trpg.owned, ["shark-last-order"]);
      await startFirstTable(page, "shark-last-order"); await roll(page);
      const inProgress = await value(page);
      const { bookmark, ...inProgressTrpg } = inProgress.trpg;
      assert.deepEqual({ ...inProgress, trpg: inProgressTrpg }, bought,
        "An unfinished table may save its bookmark, but must not commit its ending, rewards or night action");
      assert.equal(bookmark.id, "shark-last-order");
      assert.equal(bookmark.chapter, 2);
      assert.equal(bookmark.day, bought.day);
      assert(bookmark.actions.length > 0 && Number.isInteger(bookmark.seed));
      assert.equal(bookmark.phase, await page.locator('.trpg-root:not(.trpg-campaign)').getAttribute("data-phase"));
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")).trpg.bookmark), bookmark,
        "The in-progress bookmark must reach the actual save");
      await interviewStep(page);
      for (const id of ["radio", "leaves", "fan"]) { await hit(page, "trpg-spot-" + id); await lines(page); }
      await hit(page, "trpg-interpret"); await hit(page, "trpg-hypothesis-scent"); await lines(page); await twistStep(page);
      await hit(page, "trpg-plan-tool-citrus"); await hit(page, "trpg-plan-route-pier");
      await hit(page, "trpg-prepare-open"); await roll(page);
      await hit(page, "trpg-plan-finale-lure"); await hit(page, "trpg-serve-open"); await roll(page);
      await page.locator(t("trpg-ending-title")).waitFor(); await capture(page, label + "-cafe-result");
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")));
      assert.equal(saved.day, 22); assert.equal(saved.slot, 2); assert.equal(saved.money, before.money - 800);
      assert.equal(saved.trpg.cleared["shark-last-order"].gm, "samechan");
      assert.equal(saved.trpg.bookmark, undefined, "Completing the story removes its in-progress bookmark");
      // TRF16–18: the absent Tsumugi seat is filled by cafe regular B; all four participants are saved.
      assert.deepEqual([...saved.trpg.cleared["shark-last-order"].participants].sort(), ["hajime", "hiyori", "regularb", "samechan"]);
      assert.deepEqual(saved.trpg.club, bought.trpg.club, "Visiting regulars do not join the club");
      assert.equal(saved.stamina, before.stamina); assert.deepEqual(saved.stats, before.stats);
      assert.deepEqual(withoutHostIntros(saved.met), before.met);
      for (const key of ["affinity", "story", "lovers", "relationshipMemories"]) assert.deepEqual(saved[key], before[key]);
      await returnFromTable(page);
      await nextMorning(page);
      const after = await value(page); assert.equal(after.day, 23); assert.equal(after.slot, 0);
      assert.equal(after.money, before.money - 800 - 200); assert.equal(after.stamina, before.stamina + 14);
      assert.deepEqual(after.trpg.cleared["shark-last-order"], saved.trpg.cleared["shark-last-order"]);
      await capture(page, label + "-cafe-return");
      await checkpoint(page);
      await resumeMapSave(page);
      assert.deepEqual(await value(page), after);
      await travelToCafe(page);
      const revisit = await value(page); assert.deepEqual(revisit, { ...after, money: after.money - 200 }, "Revisit charges only one outbound ticket");
      await go(page, "trpg_bar");
      // TMX14 permits replay, but this return visit is daytime and cannot use a night action.
      const replay = page.locator(t("trpg-play-shark-last-order"));
      assert.equal(await replay.innerText(), "もう一度遊ぶ");
      assert(await replay.isDisabled(), "A completed book cannot be replayed during the day");
      assert((await page.locator(t("trpg-memory-shark-last-order")).textContent()).length > 0);
      await hit(page, "trpg-campaign-close"); await page.locator(".vt-map").waitFor();
      assert.deepEqual(await value(page), revisit);
    }, trpgCafeOptions(baseURL, label));
  }

  await check("cafe-chapter-gate-and-load-cancel", async page => {
    await setup(page, { run: false });
    assert.equal(await page.evaluate(async () => (await (await import("./js/daily/trpg.js")).openTrpgBar()).completed), false);
    await page.evaluate(async () => {
      spotCore.state.chapter = 2;
      window.cafeResult = null;
      (await import("./js/daily/trpg.js")).openTrpgBar().then(result => { window.cafeResult = result; });
    });
    await waitForTrpgShelf(page);
    assert((await value(page)).trpg.club.founded);
    await page.evaluate(() => { spotCore.newGame(); });
    await page.waitForFunction(() => window.cafeResult?.completed === false);
    assert.equal(await page.locator(t("trpg-book-spread")).count(), 0);
    assert.equal(await page.locator(t("trpg-campaign-notice")).count(), 0);
    assert.equal((await value(page)).trpg.club.founded, null);
  }, trpgCafeOptions(baseURL, "pc"));
});

