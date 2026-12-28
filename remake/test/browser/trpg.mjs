import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { assertTrpgChoiceFits, assertTrpgRerolls, revealTrpgSpot, rollTrpgCheck, startTrpgStory } from "./trpg_start.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = new URL("trpg-preview.html?harness=1", process.env.BASE_URL || "http://127.0.0.1:8123/remake/");
const artifacts = path.resolve(process.env.ARTIFACT_DIR || ".codex/artifacts/trpg");
fs.mkdirSync(artifacts, { recursive: true });
const browser = await chromium.launch({ headless: true,
  ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}) });
const results = [];
const PORTRAIT = { width: 390, height: 844 };
const SHORT = { width: 320, height: 568 };
const PHONE = { viewport: PORTRAIT, isMobile: true, hasTouch: true };
const SMALL_PHONE = { ...PHONE, viewport: SHORT };

async function hit(page, selector) {
  const locator = selector.includes("trpg-spot-") ? await revealTrpgSpot(page, selector) : page.locator(selector);
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await locator.tap();
  else await locator.click();
}
async function nextLines(page, keyboard = false) {
  for (let n = 0; n < 60; n++) {
    const next = page.locator('[data-test="trpg-next"]');
    if (!await next.isVisible()) return;
    if (keyboard) await page.keyboard.press("Enter");
    else await hit(page, await page.locator('[data-test="trpg-skip"]').isVisible() ? '[data-test="trpg-skip"]' : '[data-test="trpg-next"]');
  }
  throw new Error("Dialogue did not terminate");
}
// The declaration stage: a real table says who acts before any die is touched.
async function declare(page) {
  const card = page.locator('[data-test^="trpg-approach-"]').first();
  if (!await card.count() || !await card.isVisible()) return;
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await card.tap(); else await card.click();
  await nextLines(page);
}

// New scenes: two questions for the story's character after the first roll, a twist after the guess.
async function interviewStep(page) {
  const snap = () => page.evaluate(() => window.__trpg?.snapshot?.() ?? null);
  if ((await snap())?.phase !== "interview" && !(await page.locator('[data-test="trpg-interview-done"], [data-test^="trpg-topic-"]').count())) return;
  for (let n = 0; n < 2; n++) {
    const topic = page.locator('[data-test^="trpg-topic-"]:not([disabled]):not(.selected)').first();
    if (!await topic.count()) break;
    if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await topic.tap(); else await topic.click();
    await nextLines(page);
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
  await nextLines(page);
  await rollTrpgCheck(page);
  const settle = page.locator('[data-test="trpg-settle"]');
  if (touch) await settle.tap(); else await settle.click();
  await nextLines(page);
}
// 助力と振り直しは、劇場を出せる時は劇場の中で、動きを減らす設定では窓で選ぶ（rollTrpgCheck）。どちらも使えたことを判定の記録で確かめる。
// 劇場の中で選ぶ札が出たら、札が画面の中で押せることも確かめる（onChoice で中身も見られる）。
async function checkRoll(page, { support = null, reroll = false, onChoice = null } = {}) {
  await declare(page);
  await rollTrpgCheck(page, { support, reroll, onChoice: async (kind, rerolls) => {
    await assertTrpgChoiceFits(page, kind === "aid" ? ["trpg-show-support", "trpg-show-nosupport"] : [...rerolls, "trpg-show-keep"]);
    await onChoice?.(kind);
  } });
  await hit(page, '[data-test="trpg-settle"]');
  await nextLines(page);
}
async function begin(page, keyboard = false) {
  await startTrpgStory(page, keyboard);
  if (keyboard) {
    const line = await page.locator(".trpg-speech p").textContent();
    await page.locator('[data-test="trpg-log"]').press("Enter");
    await page.locator('[data-test="trpg-log-close"]').waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".trpg-speech p").textContent(), line);
    await page.locator('[data-test="trpg-next"]').focus();
  }
  await nextLines(page, keyboard);
  await checkRoll(page);
  assert.equal((await page.evaluate(() => __trpg.snapshot())).phase, "interview");
  await interviewStep(page);
  assert.equal((await page.evaluate(() => __trpg.snapshot())).phase, "explore");
  await page.locator('#stage[data-exploring="true"] .trpg-spot[data-off="false"]').first().waitFor();
  await page.locator(".trpg-spot").evaluateAll(spots => Promise.all(spots.flatMap(spot =>
    spot.getAnimations().filter(a => a.transitionProperty === "left").map(a => a.finished))));
  await fits(page);
}
async function explore(page, { spots = ["menu", "window", "bag"], hypothesis = "quiet" } = {}) {
  for (const id of spots) {
    await hit(page, '[data-test="trpg-spot-' + id + '"]');
    await nextLines(page);
  }
  await hit(page, '[data-test="trpg-consult-tsumugi"]');
  await nextLines(page);
  await hit(page, '[data-test="trpg-interpret"]');
  await hit(page, '[data-test="trpg-hypothesis-' + hypothesis + '"]');
  await nextLines(page);
  await twistStep(page);
}
async function finish(page, choices) {
  const fields = Object.keys(choices);
  for (const field of fields.slice(0, 2)) await hit(page, '[data-test="trpg-plan-' + field + '-' + choices[field] + '"]');
  await hit(page, '[data-test="trpg-prepare-open"]');
  await checkRoll(page, { support: choices.tool ? "hiyori" : "adam", onChoice: aidChoice(page) });
  const last = fields[2];
  await hit(page, '[data-test="trpg-plan-' + last + '-' + choices[last] + '"]');
  await hit(page, '[data-test="trpg-serve-open"]');
  await checkRoll(page, { support: "tsumugi" });
}
// 劇場の中の「スキルを使う？」: 仲間の顔と技、「＋7 · 連携札1枚」、見込みは「成功＋ひと手間 約A% → B%」（使わない時 → 使った時）、「使わずに振る（約A%）」。
const aidChoice = page => async kind => {
  if (kind !== "aid") return;
  assert.equal((await page.locator(".trpg-rs-choose-prompt").innerText()).trim(), "スキルを使う？");
  const card = page.locator('[data-test="trpg-show-support"]');
  const odds = await card.locator(".trpg-rs-pick-odds").innerText(), [, plain, aided] = /^成功＋ひと手間 約(\d+)(?:〜\d+)?% → (\d+)/.exec(odds) || [];
  assert(plain && Number(aided) > Number(plain), "The aid raises the odds: " + odds);
  assert.match(await card.innerText(), /SKILL[\s\S]*の「[^」]+」[\s\S]*＋7 · 連携札1枚/);
  assert.equal(await card.locator(".trpg-rs-pick-face img").count(), 1, "The companion's face is on the card");
  assert.equal((await page.locator('[data-test="trpg-show-nosupport"]').innerText()).replace(/\s+/g, ""), "使わずに振る（約" + odds.split(" → ")[0].replace("成功＋ひと手間 約", "") + "）");
};
async function fits(page) {
  const clips = await page.locator("button:not([hidden]), .trpg-speech p, .trpg-spot span, .trpg-object-label, .trpg-object-detail").evaluateAll(nodes => {
    const stage = document.getElementById("stage").getBoundingClientRect();
    // A long shelf scrolls inside its own list: those books are reached by scrolling (checked in library-every-story), not clipped.
    const scrolled = n => { for (let a = n.parentElement; a && a.id !== "stage"; a = a.parentElement) {
      if (/auto|scroll/.test(getComputedStyle(a).overflowY) && a.scrollHeight > a.clientHeight + 1) return true;
    } return false; };
    return nodes.filter(n => n.offsetWidth && n.offsetHeight && n.checkVisibility({ opacityProperty: true, visibilityProperty: true })).filter(n => {
      const r = n.getBoundingClientRect();
      return !scrolled(n) && (r.left < stage.left - 1 || r.right > stage.right + 1 || r.top < stage.top - 1
        || r.bottom > stage.bottom + 1) || !n.matches(".trpg-spot, .trpg-spot span, .trpg-object-choice, .trpg-object-label, .trpg-object-detail")
          && (n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1);
    }).map(n => ({ text: n.textContent, width: n.clientWidth, scroll: n.scrollWidth, rect: n.getBoundingClientRect().toJSON() }));
  });
  assert.deepEqual(clips, [], "Clipped controls or dialogue");
  const overlaps = await page.locator(".trpg-spot").evaluateAll(nodes => {
    const visible = nodes.filter(n => n.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
    const result = [];
    for (let i = 0; i < visible.length; i++) for (let j = i + 1; j < visible.length; j++) {
      const a = visible[i].getBoundingClientRect(), b = visible[j].getBoundingClientRect();
      if (Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top))
        result.push([visible[i].textContent, visible[j].textContent]);
    }
    return result;
  });
  assert.deepEqual(overlaps, [], "Investigation labels cover each other");
}
async function run(label, params, options, body, beforeLoad = null) {
  if (process.env.CASE_FILTER && label !== process.env.CASE_FILTER) return;
  const context = await browser.newContext({ viewport: PORTRAIT, ...options });
  await context.addInitScript(() => {
    const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
    set.call(localStorage, "suien_remake_save", '{"schema":11,"day":8,"sentinel":"existing-player"}');
    set.call(localStorage, "suien_remake_slot1", "manual-save-sentinel");
    set.call(sessionStorage, "unrelated-tab", "keep-me");
    window.__storageTouches = [];
    for (const key of ["getItem", "setItem", "removeItem", "clear"]) {
      const original = Storage.prototype[key];
      Storage.prototype[key] = function(...args) { window.__storageTouches.push([key, ...args]); return original.apply(this, args); };
    }
    window.__originalStorageGet = get;
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("response", response => { if (response.status() >= 400) errors.push(response.status() + " " + response.url()); });
  const url = new URL(base);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  try {
    if (beforeLoad) await beforeLoad(page);
    await page.goto(url.href);
    if (label !== "loading-retry") await page.waitForFunction(() => window.__trpg?.ready === true);
    await body(page, errors);
    // 最後に押したボタンにマウスが乗ったままだと、そのボタンの名前の吹き出し（.trpg-tool-label。乗せた時だけ出る）が
    // ボタンの外へ出て、切れと数えてしまう（CI で「遊び方」を押した直後に 64px の札で scrollWidth 68）。
    // 吹き出しは乗せている間だけの表示なので、マウスを卓の外へ外してから、置いたままの札と台詞を見る。
    await page.mouse.move(0, 0);
    await fits(page);
    assert.deepEqual(errors, []);
    const storage = await page.evaluate(() => ({
      touches: __storageTouches,
      save: __originalStorageGet.call(localStorage, "suien_remake_save"),
      slot: __originalStorageGet.call(localStorage, "suien_remake_slot1"),
      other: __originalStorageGet.call(sessionStorage, "unrelated-tab"),
    }));
    assert.deepEqual(storage.touches, [], "The prototype accessed browser storage");
    assert.equal(storage.save, '{"schema":11,"day":8,"sentinel":"existing-player"}');
    assert.equal(storage.slot, "manual-save-sentinel");
    assert.equal(storage.other, "keep-me");
    await savePortrait(page, { path: path.join(artifacts, label + ".png") });
    results.push({ label, status: "passed" });
    console.log("PASS " + label);
  } catch (error) {
    await savePortrait(page, { path: path.join(artifacts, label + "-failed.png") }).catch(() => {});
    results.push({ label, status: "failed", error: error.stack, errors });
    console.error("FAIL " + label + "\n" + error.stack);
  } finally { await context.close(); }
}

try {
  await run("cover-pc", { seed: "9", traveler: "quiet" }, {}, async page => {
    await fits(page);
    // 遊び方は表紙の札ではなく、右上の「？」で開く（#2719）。押した後の指は、道具の名札が出ない所へ離す。
    await page.locator('[data-test="trpg-help"]').click();
    await page.mouse.move(2, 2);
    await fits(page); await page.keyboard.press("Escape");
    assert.equal(await page.locator(".trpg-overlay").count(), 0);
    // 閉じたら焦点は「？」へ戻る。名札の吹き出しが出たままにならないよう、確かめた後は卓へ焦点を戻す。
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.test), "trpg-help", "Escape returns focus to the help button");
    await page.locator(".trpg-root").focus();
  });
  await run("quiet-pc-keyboard", { seed: "9", traveler: "quiet" }, {}, async page => {
    await begin(page, true);
    await savePortrait(page, { path: path.join(artifacts, "explore-pc.png") });
    await (await revealTrpgSpot(page, '[data-test="trpg-spot-notebook"]')).press("Enter");
    await nextLines(page, true);
    await page.locator('[data-test="trpg-compare-notes"]').click();
    assert((await page.locator(".trpg-note-card").first().textContent()).includes("ノート"));
    await page.keyboard.press("Escape");
    await explore(page, { spots: ["menu", "window"] });
    await savePortrait(page, { path: path.join(artifacts, "prepare-pc.png") });
    await finish(page, { aroma: "tea", seat: "window", approach: "quiet" });
    assert.equal(await page.locator('[data-test="trpg-ending-title"]').textContent(), "雨音のある一台");
    await page.locator('[data-test="trpg-finish"]').click();
    await page.locator('[data-test="trpg-select-ordinary-cup"]').waitFor();
    await hit(page, '[data-test="trpg-select-ordinary-cup"]');
    await page.locator('[data-test="trpg-start"]').waitFor();
    assert.equal((await page.evaluate(() => __trpg.snapshot())).teamwork, 2);
  });
  await run("home-touch", { seed: "3", traveler: "home" },
    PHONE, async page => {
      await startTrpgStory(page);
      await nextLines(page); await checkRoll(page); await interviewStep(page);
      await explore(page); await finish(page, { aroma: "tea", seat: "shelf", approach: "memory" });
      assert.equal(await page.locator('[data-test="trpg-ending-title"]').textContent(), "帰り道の一台");
    });
  await run("company-pc", { seed: "15", traveler: "company" }, {}, async page => {
    await begin(page); await explore(page);
    await finish(page, { aroma: "fruit", seat: "counter", approach: "company" });
    assert.equal(await page.locator('[data-test="trpg-ending-title"]').textContent(), "話の始まる一台");
  });
  // 判定に賭けるもの（TRF01〜03）: seed 54 は最初の判定で20が出る。クリティカル → 質問が3つ → 思わぬ来客の成功で準備にGMのヒント。
  // 縦持ちのスマホで、ごほうびの札・スキルの札・ヒントの付箋が画面に収まることも一緒に見る。
  await run("stakes-critical-question-and-gm-hint", { seed: "54" },
    PHONE, async page => {
      const snap = () => page.evaluate(() => __trpg.snapshot());
      const inStage = async selector => page.locator(selector).first().evaluate(n => {
        const stage = document.getElementById("stage").getBoundingClientRect(), r = n.getBoundingClientRect();
        const actions = n.closest(".trpg-modal")?.querySelector(".trpg-modal-actions")?.getBoundingClientRect();
        return r.width > 0 && r.top >= stage.top - 1 && r.bottom <= (actions ? actions.top : stage.bottom) + 1 && r.left >= stage.left - 1 && r.right <= stage.right + 1;
      });
      await startTrpgStory(page);
      await nextLines(page);
      // 宣言の画面で、成功すると何がもらえるかを先に告げる。卓の上は短い札（TRF07）、文の説明は読み上げと「？」に。
      const stake = page.locator('.trpg-declare-stage [data-test="trpg-stake"]');
      assert.match(await stake.textContent(), /^成功で質問 ＋1$/);
      assert.match(await stake.getAttribute("aria-label"), /成功すると.*聞き込み.*1つ増える/);
      // カードは 誰が・何を・能力・見込みの帯。説明の一文はカードに出さない（押す前の読み上げとマウスの説明に残す）。
      const card = page.locator('[data-test^="trpg-approach-"]').first();
      assert.equal(await card.locator(".trpg-approach-copy span").count(), 0, "The approach card carries no sentence");
      assert.equal(await card.locator('[data-test="trpg-approach-odds"]').count(), 1);
      assert.match(await card.getAttribute("aria-label"), /成功 約\d+%、ひと手間 約\d+%/);
      await page.locator('[data-test="trpg-declare-help"]').tap();
      assert.match(await page.locator(".trpg-inline-help-body").textContent(), /帯は見込み.*ごほうび/);
      await page.locator('[data-test="trpg-declare-help"]').tap();
      await page.locator('[data-test^="trpg-approach-"]').first().tap();
      await nextLines(page);
      assert.equal(await page.locator('.trpg-roll-stage [data-test="trpg-stake"]').getAttribute("data-kind"), "listen");
      assert(await inStage('.trpg-roll-stage [data-test="trpg-stake"]'), "The stake is visible on the roll table");
      await page.locator('[data-test="trpg-roll"]').tap();
      await page.locator('[data-test="trpg-settle"]').waitFor();
      const first = (await snap()).pending;
      assert(first.dice.includes(20), "Seed 54 opens with a 20");
      assert.equal(await page.locator('[data-test="trpg-roll-special"]').getAttribute("data-special"), "critical");
      assert.equal(await page.locator('[data-test="trpg-roll-total"]').getAttribute("data-grade"), "success", "A 20 always succeeds");
      assert.equal(await page.locator('[data-test="trpg-roll-reward"]').getAttribute("data-kind"), "question");
      assert.equal(await page.locator('[data-test="trpg-roll-special"]').textContent(), "クリティカル！", "The result names the event; the rule is explained in the help");
      assert(await inStage('[data-test="trpg-roll-reward"]'), "The reward is not hidden under the buttons");
      assert.equal(await page.locator('button[data-test^="trpg-reroll-"]').count(), 0, "A critical offers no reroll");
      await page.locator('[data-test="trpg-settle"]').tap();
      await nextLines(page);
      assert.equal((await snap()).extraQuestions, 1);
      assert.match(await page.locator('[data-test="trpg-interview-left"]').textContent(), /あと 3 つ/);
      const topics = page.locator('[data-test^="trpg-topic-"]');
      for (let n = 0; n < 3; n++) { await topics.nth(n).tap(); await nextLines(page); }
      assert.equal((await snap()).asked.length, 3);
      assert(await topics.nth(3).isDisabled(), "The fourth question stays closed");
      await page.locator('[data-test="trpg-interview-done"]').tap();
      for (const id of ["menu", "window", "bag"]) { await hit(page, '[data-test="trpg-spot-' + id + '"]'); await nextLines(page); }
      await page.locator('[data-test="trpg-interpret"]').tap();
      await page.locator('[data-test="trpg-hypothesis-quiet"]').tap();
      await nextLines(page);
      const tactics = page.locator('[data-test^="trpg-plan-tactic-"]');
      assert.equal(await tactics.count(), 2);
      assert.match(await tactics.nth(0).innerText(), /成功で .*のヒント\s+失敗で 入口が混み合う/);
      assert.match(await tactics.nth(1).innerText(), /成功で .*のヒント\s+失敗で 話が長引く/);
      await twistStep(page);
      const hints = (await snap()).hints;
      assert.deepEqual(Object.keys(hints), ["seat"], "Routing the fishermen to the back earns the seat hint");
      await page.locator('[data-test="trpg-choice-tab-seat"]').tap();
      const marked = page.locator('[data-test="trpg-plan-seat-' + hints.seat + '"]');
      assert.equal(await marked.getAttribute("data-hinted"), "true");
      assert.equal(await page.locator('.trpg-choice-cards [data-hinted="true"]').count(), 1);
      assert.match(await marked.locator(".trpg-hint-mark").textContent(), /合わなそう/);
      assert.match(await marked.getAttribute("aria-label"), /GMのヒント/);
      assert(await inStage('[data-test="trpg-hint-seat"]'), "The hint tag stays on the stage");
      // 付箋は助言。印の付いた選択肢も選べる。
      await marked.tap();
      assert.equal((await snap()).plan.seat, hints.seat);
    });
  // じっくり調べる（目星・TRF14）: seed 9 は、自分の役（観察3）の出目が 14＋13＋3＝30 で成功。違う見立て2つに付箋が付き、本命だけが残る。
  // PCと縦持ちのスマホで、札・出目の帯・付箋が卓に収まることも一緒に見る。
  for (const [label, options] of [["closer-look-pc", {}], ["closer-look-touch", PHONE]]) {
    await run(label, { seed: "9" }, options, async page => {
      const snap = () => page.evaluate(() => __trpg.snapshot());
      const inStage = async selector => page.locator(selector).first().evaluate(n => {
        const stage = document.getElementById("stage").getBoundingClientRect(), r = n.getBoundingClientRect();
        return r.width > 0 && r.top >= stage.top - 1 && r.bottom <= stage.bottom + 1 && r.left >= stage.left - 1 && r.right <= stage.right + 1;
      });
      await begin(page);
      for (const id of ["menu", "window", "bag"]) { await hit(page, '[data-test="trpg-spot-' + id + '"]'); await nextLines(page); }
      const heat = (await snap()).heat;
      await hit(page, '[data-test="trpg-interpret"]');
      const host = page.locator(".trpg-declare-host");
      assert(await host.locator("img").isVisible(), "The game master stays above the illustrated hypotheses");
      const hostBounds = await host.boundingBox(), choices = await page.locator(".trpg-hypothesis-stage .trpg-choice-cards").boundingBox();
      assert(hostBounds.y + hostBounds.height <= choices.y, "The portrait leaves all three cards unobstructed");
      const look = page.locator('[data-test="trpg-search"]');
      assert.equal(await look.textContent(), "じっくり調べる観察 ＋3 · 1回 · 成功＋ひと手間 約74%", "The search card shows its own observation roll, without momentum or aid");
      assert.match(await look.getAttribute("aria-label"), /フィンの観察で判定。一度だけ。成功＋ひと手間 約\d+%。成功 約\d+%で違う見立てが2つ、ひと手間 約\d+%で1つ分かる/);
      assert(await inStage('[data-test="trpg-search"]'), "The card stays on the stage");
      await hit(page, '[data-test="trpg-search"]');
      const found = (await snap()).search;
      assert.deepEqual(found.dice, [14, 13]); assert.equal(found.total, 30); assert.equal(found.grade, "success");
      assert.deepEqual(found.ruled.slice().sort(), ["company", "home"]);
      assert.equal((await snap()).heat, heat + 1, "A successful look lifts the table by one");
      assert.equal(await look.count(), 0, "One look per table");
      const strip = page.locator('[data-test="trpg-search-result"]');
      assert.equal(await strip.getAttribute("data-grade"), "success");
      assert.equal(await strip.textContent(), "1413＋3 ＝ 30成功！× 2つ");
      assert.match(await strip.getAttribute("aria-label"), /合計 30。成功！。違いそうな見立てが2つ分かった/);
      for (const id of found.ruled) {
        const card = page.locator('[data-test="trpg-hypothesis-' + id + '"]');
        assert.equal(await card.getAttribute("data-ruled"), "true");
        assert.match(await card.getAttribute("aria-label"), /じっくり調べた結果：違いそう/);
        assert.equal(await card.locator(".trpg-hint-mark").textContent(), "× 違いそう");
      }
      assert.equal(await page.locator('[data-test="trpg-hypothesis-quiet"]').getAttribute("data-ruled"), "false", "The truth is what is left");
      // 出目が止まり、付箋が出そろってから、卓に収まっていることを見る。
      await page.waitForFunction(() => [document.querySelector('[data-test="trpg-search-result"]'), ...document.querySelectorAll(".trpg-hypothesis-stage .trpg-hint-mark")]
        .every(n => n.getAnimations({ subtree: true }).every(a => a.playState === "finished")));
      assert(await inStage('[data-test="trpg-search-result"]'), "The result strip stays on the stage");
      for (const id of found.ruled) assert(await inStage('[data-test="trpg-ruled-' + id + '"]'), "The tag stays on the stage");
      const [back, result] = await Promise.all(['[data-test="trpg-hypothesis-back"]', '[data-test="trpg-search-result"]'].map(sel =>
        page.locator(sel).evaluate(n => { const r = n.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; })));
      assert(back.bottom <= result.top + 1 && Math.abs((back.left + back.right) - (result.left + result.right)) < 4, "The two are stacked under the cards");
      await savePortrait(page, { path: path.join(artifacts, label + ".png") });
      // 開き直しても同じ結果。出目は転がし直さない。
      assert.equal(await page.locator('[data-test="trpg-hypothesis-back"]').textContent(), "調査に戻る");
      await hit(page, '[data-test="trpg-hypothesis-back"]');
      assert.equal(await page.locator(".trpg-spot:not(.checked):disabled").count(), 3, "Returning to the room keeps the investigation limit");
      await hit(page, '[data-test="trpg-interpret"]');
      assert.equal(await strip.getAttribute("data-fresh"), "false");
      assert.equal(await page.locator(".trpg-hypothesis-stage .trpg-hint-mark").count(), 2);
      // 残った見立てを選ぶと的中。決まりは「？」に書いてある。
      await hit(page, '[data-test="trpg-hypothesis-quiet"]'); await nextLines(page);
      assert.equal((await snap()).hypothesis, "quiet"); assert.equal((await snap()).profileId, "quiet");
      await hit(page, '[data-test="trpg-help"]');
      assert.match(await page.locator(".trpg-help-glossary").nth(1).textContent(), /じっくり調べる.*自分の役の観察で判定。勢いは使わず、星の評価にも含めない。成功で2つ、ひと手間で1つ/);
      // 「？」を閉じて卓に戻してから終える（押した直後のボタンは、名前の札が一瞬だけ下に出る）。
      await hit(page, '[data-test="trpg-help-close"]');
      await page.evaluate(() => document.activeElement?.blur());
    });
  }
  await run("discovery-small-touch", { seed: "12", traveler: "quiet" },
    SMALL_PHONE, async page => {
      await begin(page); await explore(page);
      await finish(page, { aroma: "spice", seat: "counter", approach: "company" });
      assert.equal(await page.locator('[data-test="trpg-ending-title"]').textContent(), "一緒に見つけた一台");
    });
  // 演出（TRF08〜10）: 転生・物語の層と卓の層・判定の帯とカットイン・場面の題の札・手がかりの札。
  // どれも見た目だけで、操作を塞がない。seed 54 は最初の判定がクリティカル。
  // 演出は数秒で自分から消えるので、出た瞬間の中身をページの中で記録して、あとから確かめる（実行の速さに左右されない）。
  await run("staging-incarnation-layers-and-cutin", { seed: "54" }, {}, async page => {
    const root = page.locator(".trpg-root"), next = page.locator('[data-test="trpg-next"]');
    await page.evaluate(() => {
      const text = (node, selector) => node.querySelector(selector)?.textContent ?? null;
      window.__staged = [];
      new MutationObserver(records => { for (const record of records) for (const node of record.addedNodes) {
        if (node.nodeType !== 1 || !node.matches(".trpg-incarnate, .trpg-cutin, .trpg-scene-card, .trpg-clue-card")) continue;
        const stage = document.querySelector(".trpg-root");
        window.__staged.push({ kind: node.className, small: text(node, "small"), strong: text(node, "strong"), tone: node.dataset.tone || "",
          special: node.dataset.special || "", calm: node.dataset.calm || "", hidden: node.getAttribute("aria-hidden"),
          place: text(node, ".trpg-incarnate-place span"), cutout: node.querySelector(".trpg-cutin-figure")?.dataset.cutout ?? null,
          figure: (figure => figure ? { art: figure.querySelector(".trpg-costume i")?.getAttribute("style") || "", border: getComputedStyle(figure).borderTopWidth,
            back: getComputedStyle(figure).backgroundColor, inner: getComputedStyle(figure.querySelector(".trpg-costume")).backgroundColor } : null)(node.querySelector(".trpg-cutin-figure")),
          pointer: getComputedStyle(node.closest(".trpg-fx-layer")).pointerEvents, clip: getComputedStyle(node.closest(".trpg-fx-layer")).overflowX,
          scroll: [stage.scrollWidth - stage.clientWidth, stage.scrollLeft],
          cards: [...node.querySelectorAll(".trpg-incarnate-card")].map(card => ({ front: text(card, ".front strong"), back: text(card, ".back strong"),
            title: text(card, ".back small"), art: card.querySelector(".back .trpg-incarnate-figure .trpg-costume img")?.src || "",
            clip: card.querySelector(".back .trpg-costume img")?.style.clipPath })) });
      } }).observe(document.querySelector(".trpg-root"), { childList: true, subtree: true });
    });
    const staged = kind => page.evaluate(k => window.__staged.filter(entry => entry.kind.includes(k)), kind);
    await startTrpgStory(page);
    // キャラ作りの時間は卓の会話: 座席の帯が出ていて、だれも役の姿ではない。
    assert.equal(await root.getAttribute("data-layer"), "table");
    assert(await page.locator(".trpg-table").evaluate(n => n.checkVisibility({ visibilityProperty: true, opacityProperty: true })));
    // GMは顔＋バッジ（#3793）。物語の人物・語りの見せ方は保つ。
    const opening = await page.evaluate(() => ({ gm: document.querySelector(".trpg-dock").dataset.gm, who: document.querySelector(".trpg-speaker-label strong").textContent,
      aside: document.querySelector(".trpg-speaker-label span").textContent, open: getComputedStyle(document.querySelector(".trpg-speaker-label span"), "::before").content,
      faces: document.querySelectorAll(".trpg-speaker-art img").length, mark: document.querySelectorAll(".trpg-speaker-art .trpg-gm-badge").length,
      seats: [...document.querySelectorAll(".trpg-table-person")].map(seat => [seat.dataset.part, seat.querySelectorAll(".trpg-seat-face img").length,
        seat.querySelector(".trpg-seat-face .trpg-gm-badge")?.textContent ?? null, seat.querySelector(".trpg-seat-name").textContent]) }));
    assert.deepEqual([opening.gm, opening.who, opening.aside, opening.open, opening.faces, opening.mark], ["true", "ゲームマスター", "ひより", '"（"', 1, 1]);
    assert.deepEqual(opening.seats, [["gm", 1, "GM", "ひより"], ["pl", 1, null, "はじめ"], ["pl", 1, null, "アダム"], ["pl", 1, null, "つむぎ"]]);
    assert(await page.locator(".trpg-speaker-art .trpg-gm-avatar, [data-test='trpg-seat-gm']").evaluateAll(nodes => { const stage = document.getElementById("stage").getBoundingClientRect();
      return nodes.length === 2 && nodes.every(n => { const r = n.getBoundingClientRect(); return r.width > 0 && r.left >= stage.left && r.right <= stage.right && r.top >= stage.top && r.bottom <= stage.bottom; }); }),
      "The game master's marks sit on the stage");
    // 転生が出るまで送る。出た瞬間の1押しは、ページの中でまとめて行う: 演出を閉じるだけで、下の最初の一行は読み飛ばさない。
    let closed = null;
    for (let presses = 0; !closed; presses++) {
      assert(presses < 40, "The story begins after the character talk");
      closed = await page.evaluate(() => {
        const button = document.querySelector('[data-test="trpg-next"]'), line = () => document.querySelector(".trpg-speech p").textContent;
        if (!document.querySelector(".trpg-incarnate")) { button.click(); return null; }
        const before = line(); button.click();
        return { before, after: line(), gone: !document.querySelector(".trpg-incarnate"), kind: document.querySelector(".trpg-root").dataset.kind,
          who: document.querySelector(".trpg-speaker-label strong").textContent, art: getComputedStyle(document.querySelector(".trpg-speaker-art")).display };
      });
    }
    assert.equal(closed.after, closed.before, "The first press only puts the cards away");
    assert(closed.gone);
    // 転生: PLとGMの札があり、表は本人、裏は役。
    const pc = (await page.evaluate(() => __trpg.snapshot())).pc, [incarnation] = await staged("trpg-incarnate");
    assert.equal(incarnation.cards.length, 4);
    const gmCard = incarnation.cards.at(-1);
    assert.deepEqual([gmCard.front, gmCard.title, gmCard.back], ["GM ひより", "GMPC", "旅人オル"]);
    assert.match(gmCard.art, /costumes\/ordinary-cup\/hiyori_oru\.webp$/);
    assert.equal(incarnation.cards[0].front, "はじめ"); assert.equal(incarnation.cards[0].back, pc.name); assert.equal(incarnation.cards[0].title, pc.title);
    assert.match(incarnation.cards[0].art, /costumes\/ordinary-cup\/hajime_/, "The role side wears the costume art");
    // ネルは透過原画なので、旧台紙の抜き跡を消すクリップは付けない。
    assert.deepEqual(incarnation.cards.map(card => card.clip?.startsWith("polygon(evenodd,")), [true, true, false, false]);
    assert.deepEqual([incarnation.cards[2].front, incarnation.cards[2].back], ["つむぎ", "ネル"]);
    assert.match(incarnation.cards[2].art, /costumes\/ordinary-cup\/tsumugi_nel\.webp$/);
    assert.equal(incarnation.hidden, "true"); assert.equal(incarnation.pointer, "none", "The staging never blocks the table");
    assert.equal(incarnation.place, "ゲームマスター ひより", "The story is told by the game master");
    // 物語の中: 語りは立ち絵も印もなく「ゲームマスター」、座席の帯は隠れる。
    assert.equal(closed.kind, "narration"); assert.equal(closed.who, "ゲームマスター"); assert.equal(closed.art, "none");
    await page.waitForFunction(() => !document.querySelector(".trpg-table").checkVisibility({ visibilityProperty: true, opacityProperty: true }));
    const seen = {};
    for (let n = 0; n < 60 && await next.isVisible(); n++) {
      const line = await page.evaluate(() => ({ kind: document.querySelector(".trpg-root").dataset.kind, who: document.querySelector(".trpg-speaker-label strong").textContent,
        aside: document.querySelector(".trpg-speaker-label span").textContent, art: document.querySelector(".trpg-speaker-art").innerHTML,
        frame: (style => [style.borderTopWidth, style.backgroundColor])(getComputedStyle(document.querySelector(".trpg-speaker-art"))) }));
      seen[line.kind] ||= line;
      await next.click();
    }
    // ひよりが旅人オルを演じる場面では、本人が役の衣装を着た立ち絵を使う。
    assert.equal(seen.npc.who, "旅人オル"); assert.equal(seen.npc.aside, "GMPC ひより");
    assert.match(seen.npc.art, /img\/ui\/trpg\/costumes\/ordinary-cup\/hiyori_oru\.webp/);
    assert(seen.npc.art.includes(gmCard.art), "The GM wears the same costume on the card and in dialogue");
    assert.doesNotMatch(seen.npc.art, /trpg-npc-gm/, "The costume is the single role portrait");
    assert.equal(seen.pc.who, pc.name, "A player in role is named by the character"); assert.equal(seen.pc.aside, "はじめ");
    assert.match(seen.pc.art, /costumes\/ordinary-cup\/hajime_/, "and wears the role costume");
    assert(seen.pc.art.includes(incarnation.cards[0].clip), "The speaker keeps the same hair outline as the role card");
    // 役の姿は札ではなく人物（TRF19）: 台紙の色も縁も無い。絵そのものも台紙を抜いてある（四隅は透明、体は不透明）。
    assert.deepEqual(seen.pc.frame, ["0px", "rgba(0, 0, 0, 0)"], "No card behind the character in role");
    assert.equal(incarnation.cards[0].art, /src="([^"]+)"/.exec(seen.pc.art)[1].replaceAll("&amp;", "&"), "The card shows the same costume as the character in role");
    const cutout = await page.evaluate(async src => {
      const image = new Image(); image.src = src; await image.decode();
      const canvas = Object.assign(document.createElement("canvas"), { width: image.naturalWidth, height: image.naturalHeight }), pen = canvas.getContext("2d");
      pen.drawImage(image, 0, 0);
      const alpha = (x, y) => pen.getImageData(x, y, 1, 1).data[3];
      return { size: [canvas.width, canvas.height], corners: [alpha(0, 0), alpha(canvas.width - 1, 0), alpha(0, canvas.height - 1), alpha(canvas.width - 1, canvas.height - 1)],
        body: alpha(Math.round(canvas.width / 2), Math.round(canvas.height * .45)) };
    }, incarnation.cards[0].art);
    assert.deepEqual(cutout, { size: [896, 1200], corners: [0, 0, 0, 0], body: 255 }, "The costume art has no backing paper");
    assert(seen.table, "Table talk returns between the story's lines");
    // 判定: 目標までの帯と、結果のカットイン。
    await page.locator('[data-test^="trpg-approach-"]').first().click();
    await nextLines(page);
    await page.locator('[data-test="trpg-roll"]').click();
    await page.locator('[data-test="trpg-settle"]').waitFor();
    assert((await page.evaluate(() => __trpg.snapshot())).pending.dice.includes(20), "Seed 54 opens with a 20");
    const gauge = page.locator(".trpg-roll-gauge");
    assert.equal(await gauge.getAttribute("data-grade"), "success"); assert.equal(await gauge.getAttribute("data-special"), "critical");
    assert.equal(await gauge.locator(".trpg-roll-gauge-goal").textContent(), "30");
    const marks = await gauge.evaluate(n => ["--mixed-at", "--success-at", "--mark-at"].map(k => parseFloat(n.style.getPropertyValue(k))));
    assert(marks[0] < marks[1] && marks[1] < marks[2] && marks[2] <= 100, "The mark stops on the success side: " + marks);
    await page.locator('[data-test="trpg-settle"]').click();
    await nextLines(page);
    const [cut] = await staged("trpg-cutin");
    assert.equal(cut.special, "critical"); assert.equal(cut.strong, "クリティカル！");
    assert.match(cut.small, new RegExp("^" + pc.name + " · ")); assert.equal(cut.pointer, "none");
    // カットインの人物は、証明写真のような札ではなく、台紙の無い人物（TRF19）。
    assert.equal(cut.cutout, "true"); assert.match(cut.figure.art, /costumes\/ordinary-cup\/hajime_/);
    assert(cut.figure.art.includes(incarnation.cards[0].clip), "The critical cut-in keeps the same hair outline as the role card");
    assert.deepEqual([cut.figure.border, cut.figure.back, cut.figure.inner], ["0px", "rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0)"]);
    // 帯や札が舞台の外へはみ出しても、舞台の横スクロール幅を増やさない（増えると、押した拍子に舞台ごと横へずれる）。
    assert.equal(cut.clip, "hidden"); assert.deepEqual(cut.scroll, [0, 0], "The staging layer clips what leaves the stage");
    assert.deepEqual(await root.evaluate(n => [n.scrollWidth - n.clientWidth, n.scrollLeft]), [0, 0]);
    // 場面の題の札と、聞いた話の札。先へ進むと、場面の札は片付く。
    const scenes = await staged("trpg-scene-card");
    assert.deepEqual(scenes.map(card => [card.small, card.strong]), [["場面 2 / 7", "旅人と話す"]]);
    const cleared = await page.evaluate(() => { document.querySelector('[data-test^="trpg-topic-"]').click();
      return { scene: document.querySelectorAll(".trpg-scene-card").length, clue: document.querySelector(".trpg-clue-card small")?.textContent ?? null }; });
    assert.deepEqual(cleared, { scene: 0, clue: "聞いた話" }, "The scene card leaves when the player moves on");
    await nextLines(page);
    assert.equal(await root.getAttribute("data-layer"), "idle");
  });
  // Every authored cast name must fit a four-seat rail, including the longest names on a short phone.
  for (const [label, options] of [["gm-faces-and-names-pc", {}],
    ["gm-faces-and-names-touch", SMALL_PHONE]]) {
    await run(label, { seed: "9" }, options, async page => {
      await page.evaluate(() => document.fonts.ready);
      const cover = await page.evaluate(() => {
        const portraits = [...document.querySelectorAll(".trpg-cover-person-art")];
        const name = portraits[0].nextElementSibling, original = name.textContent;
        const top = () => portraits.map(n => n.getBoundingClientRect().top);
        const before = top();
        name.textContent = "†黒羅雨℃†";
        const withCloud = top();
        name.textContent = original;
        return { before, withCloud };
      });
      assert.deepEqual(cover.withCloud, cover.before, "The long cover name keeps every portrait in place");
      await startTrpgStory(page);
      const report = await page.evaluate(async () => {
        const { displayName } = await import('./js/trpg/presentation.js');
        const [characters, catalog] = await Promise.all([fetch('../data/characters.json').then(r => r.json()), fetch('../data/trpg_catalog.json').then(r => r.json())]);
        const scenarios = await Promise.all(catalog.scenarios.map(s => fetch('../data/' + s.file).then(r => r.json())));
        const ids = [...new Set(scenarios.flatMap(s => s.cast.map(c => c.id)))];
        const names = ids.map(id => displayName(characters, id));
        const labels = [...document.querySelectorAll('.trpg-seat-name')], original = labels.map(n => n.textContent), failures = [];
        const portraits = [...document.querySelectorAll(".trpg-seat-face")];
        const top = () => portraits.map(n => n.getBoundingClientRect().top);
        const before = top();
        for (const name of names) {
          labels.forEach(n => { n.textContent = name; });
          for (const n of labels) {
            const text = n.getBoundingClientRect(), seat = n.closest('.trpg-table-person').getBoundingClientRect();
            if (n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1 || text.right > seat.right + 1 || text.bottom > seat.bottom + 1) failures.push(name);
          }
        }
        labels[0].textContent = "†黒羅雨℃†".repeat(10);
        const withOverflow = top();
        labels.forEach((n, i) => { n.textContent = original[i]; });
        const face = document.querySelector('[data-test="trpg-seat-gm"] img');
        await face.decode();
        const badge = document.querySelector('[data-test="trpg-seat-gm"] .trpg-gm-badge');
        return { failures, names, before, withOverflow, src: face.src, badge: badge.textContent, dockFace: document.querySelectorAll('.trpg-speaker-art .trpg-gm-avatar img').length };
      });
      await page.locator(".trpg-entrance").waitFor({ state: "detached" });
      assert.deepEqual(report.failures, [], "All cast names are fully readable");
      assert.deepEqual(report.withOverflow, report.before, "An overflowing seat name cannot move the face row");
      assert(report.names.length >= 10, "Names sampled from every catalog scenario");
      assert.match(report.src, /hiyori/); assert.equal(report.badge, "GM"); assert.equal(report.dockFace, 1);
      // 席から直接シートを開いても、話している人と読んでいた台詞は変わらない。
      const line = await page.locator(".trpg-speech p").textContent();
      await hit(page, 'button.trpg-table-person[data-speaker="adam"]');
      assert.equal(await page.locator('.trpg-sheet-tabs [aria-pressed="true"]').textContent(), "アダム");
      await hit(page, '[data-test="trpg-sheets-close"]');
      assert.equal(await page.locator(".trpg-speech p").textContent(), line);
      const count = () => page.locator(".trpg-line-count").innerText();
      assert.match(await count(), /^1 \/ /);
      await hit(page, ".trpg-speech p");
      assert.match(await count(), /^2 \/ /);
      await hit(page, ".trpg-dock .trpg-speaker-art");
      assert.match(await count(), /^3 \/ /);
      await hit(page, '[data-test="trpg-log"]');
      assert.equal(await page.locator(".trpg-log-line .trpg-log-face img").count(), 3);
      await hit(page, '[data-test="trpg-log-close"]');
      assert.match(await count(), /^3 \/ /);
    });
  }

  await run("reroll-cancel-and-low-motion", { seed: "8", traveler: "quiet" },
    { reducedMotion: "reduce" }, async page => {
      await startTrpgStory(page);
      // 普段姿と役姿は静止したまま切り替え、スキップしても最初の台詞は残る。
      const before = await page.evaluate(() => {
        const next = document.querySelector('[data-test="trpg-next"]');
        for (let i = 0; i < 40 && !document.querySelector(".trpg-incarnate"); i++) next.click();
        const node = document.querySelector(".trpg-incarnate");
        return { calm: node.dataset.calm, fronts: node.querySelectorAll('.trpg-incarnate-card:not([data-side="back"])').length,
          animations: node.getAnimations({ subtree: true }).length, line: document.querySelector(".trpg-speech p").textContent };
      });
      assert.equal(before.calm, "true");
      assert.equal(before.fronts, 4);
      assert.equal(before.animations, 0);
      await page.locator('.trpg-incarnate[data-arrived="true"]').waitFor();
      assert.equal(await page.locator('.trpg-incarnate-card[data-side="back"]').count(), before.fronts);
      await page.locator('[data-test="trpg-incarnate-skip"]').click();
      assert.equal(await page.locator(".trpg-speech p").textContent(), before.line);
      await nextLines(page);
      await checkRoll(page, { reroll: true });
      assert.equal((await page.evaluate(() => __trpg.snapshot())).teamwork, 1);
      await page.locator('[data-test="trpg-log"]').click();
      assert((await page.locator(".trpg-log-line").count()) > 5);
      await page.keyboard.press("Escape");
      await page.locator('[data-test="trpg-exit"]').click();
      await page.locator('[data-test="trpg-exit-confirm"]').click();
      await page.locator('[data-test="trpg-select-ordinary-cup"]').waitFor();
      assert.equal((await page.evaluate(() => __trpg.snapshot())).phase, "library");
    });
  await run("character-builder-pc", { seed: "9", traveler: "quiet" }, {}, async page => {
    assert.equal(await page.locator('[data-test="trpg-cover-pc-name"]').textContent(), "フィン");
    await hit(page, '[data-test="trpg-build"]');
    await page.locator('[data-test="trpg-builder"]').waitFor();
    await fits(page);
    assert.equal(await page.locator('[data-test^="trpg-look-"]').count(), 0, "no look choice (#3050)");
    await hit(page, '[data-test="trpg-archetype-sailor"]');
    assert.equal(await page.locator('[data-test="trpg-stat-nerve-down"]').count(), 0, "easy mode hides the point-buy");
    await hit(page, '[data-test="trpg-builder-advanced"]');
    await hit(page, '[data-test="trpg-stat-nerve-down"]'); await hit(page, '[data-test="trpg-stat-talk-up"]');
    assert.equal(await page.locator('[data-test="trpg-stat-points"]').getAttribute("data-left"), "0");
    assert(await page.locator('[data-test="trpg-stat-talk-up"]').isDisabled(), "spent points disable raising");
    assert.equal(await page.locator('input[data-test="trpg-pc-name"], .trpg-builder input[type="text"]').count(), 0, "the role keeps its given name; no name field");
    await hit(page, '[data-test="trpg-build-confirm"]');
    assert.equal(await page.locator('[data-test="trpg-cover-pc-name"]').textContent(), "マル");
    const pc = (await page.evaluate(() => __trpg.snapshot())).pc;
    assert.deepEqual(pc, { name: "マル", title: "船乗り帰りの手伝い", archetype: "sailor", stats: { eye: 2, hand: 3, talk: 3, nerve: 3 } });
    // "Leave it to the dice" is reproducible from the model, and cancelling keeps the confirmed character.
    await hit(page, '[data-test="trpg-build"]'); await hit(page, '[data-test="trpg-build-random"]'); await hit(page, '[data-test="trpg-build-back"]');
    assert.deepEqual((await page.evaluate(() => __trpg.snapshot())).pc, pc);
    await startTrpgStory(page); await nextLines(page);
    assert.match(await page.locator('[data-test="trpg-seat-pc-hajime"]').textContent(), /マル/);
    await hit(page, '[data-test="trpg-approach-listen_talk"]');
    assert.match(await page.locator(".trpg-speech p").textContent(), /^マルは/);
    assert.equal(await page.locator(".trpg-root").evaluate(n => n.textContent.includes("{pc}")), false);
    await nextLines(page);
    assert.equal(await page.locator('[data-test="trpg-bonus"]').textContent(), "＋3", "the built talk stat is the roll's base");
    await fits(page);
  });
  await run("shopkeeper-tutorial-and-session-zero", { seed: "6", traveler: "quiet", tutorial: "1" }, {}, async page => {
    const guide = page.locator('[data-test="activity-tutorial"][data-activity="trpg"]');
    await guide.waitFor();
    assert.equal(await guide.getAttribute("data-speaker"), "sai");
    assert(await page.locator('[data-test="trpg-start"]').evaluate(n => !!n.closest("[inert]")), "the cover waits for the shopkeeper");
    const before = await page.evaluate(() => __trpg.snapshot());
    await fits(page);
    for (let i = 0; i < 4; i++) await hit(page, '[data-test="activity-tutorial-next"]');
    await hit(page, '[data-test="activity-tutorial-go"]');
    await guide.waitFor({ state: "detached" });
    const door = page.locator('[data-test="trpg-practice"]');
    await door.waitFor();
    assert.match(await door.innerText(), /鍵のかかった扉/);
    await hit(page, '[data-test="trpg-practice-eye"]');
    await hit(page, '[data-test="trpg-practice-roll"]');
    // 直前のタップでは飛ばない。最初の出目が出たあとに劇場をタップする。
    const show = page.locator(".trpg-roll-show");
    await page.locator('.trpg-roll-show:not([data-phase="throw"])').waitFor();
    await page.mouse.click(PORTRAIT.width / 2, PORTRAIT.height / 2);
    await page.locator('[data-test="trpg-practice-result"]').waitFor();
    await show.waitFor({ state: "detached" });
    await hit(page, '[data-test="trpg-practice-close"]');
    await door.waitFor({ state: "detached" });
    assert.deepEqual(await page.evaluate(() => __trpg.snapshot()), before, "The practice roll leaves the original table untouched");
    await startTrpgStory(page);
    const first = await page.locator(".trpg-speech p").textContent();
    assert.match(first, /キャラ作り/, "the GM opens session zero");
    await nextLines(page);
    assert.equal(await page.locator('[data-test="trpg-approach-best"]').count(), 1, "one approach carries the beginner's recommendation");
    await fits(page);
    await hit(page, '[data-test="trpg-approach-listen_talk"]');
    await nextLines(page);
    assert.equal(await page.locator(".trpg-root").evaluate(n => n.textContent.includes("{pc")), false);
  });
  await run("portrait-touch-resize", { seed: "1" }, PHONE, async page => {
    for (const size of [PORTRAIT, SHORT]) {
      await page.setViewportSize(size);
      await page.waitForFunction(({ width, height }) => {
        const stage = document.getElementById("stage"), rect = stage.getBoundingClientRect();
        return stage.clientWidth === 640 && Math.abs(rect.width - width) < 1 && Math.abs(rect.height - height) < 1;
      }, size);
      assert.equal(await page.locator("#trpg-rotate").count(), 0);
      await fits(page);
      await hit(page, '[data-test="trpg-help"]');
      await hit(page, '[data-test="trpg-help-close"]');
    }
    await startTrpgStory(page);
    assert(await page.locator('[data-test="trpg-next"]').isVisible());
  });
  // ダイス劇場（TRF29）: 振ってから評価が出るまでは画面いっぱい。出目・合計・評価は判定の値そのまま。タップで結果の卓へ飛ばせる。
  for (const [label, options] of [["roll-show-pc", {}], ["roll-show-touch", PHONE]]) {
    const choiceSheets = new Set(), verdictLogos = new Set(), diceSprites = new Set();
    await run(label, { seed: "3" }, options, async page => {
      const show = page.locator(".trpg-roll-show");
      const seen = () => show.evaluate(node => {
        const r = node.getBoundingClientRect();
        return { covers: r.left <= 1 && r.top <= 1 && r.right >= innerWidth - 1 && r.bottom >= innerHeight - 1,
          dice: [...node.querySelectorAll(".trpg-rs-num")].map(n => Number(n.textContent)), chip: node.querySelector(".trpg-rs-chip b").textContent,
          label: node.querySelector(".trpg-rs-verdict strong").textContent, grade: node.dataset.grade, thrown: node.dataset.thrown ?? null,
          settle: !!document.querySelector('[data-test="trpg-settle"]:not(:disabled)') };
      });
      await startTrpgStory(page); await nextLines(page); await declare(page);
      assert.equal(choiceSheets.size, 0, "The first check opens before any illustrated choice sheet is needed");
      await hit(page, '[data-test="trpg-roll"]');
      await show.waitFor();
      const pending = (await page.evaluate(() => __trpg.snapshot())).pending;
      const first = await seen();
      assert(first.covers, "The roll takes the whole screen");
      // 立体のダイス（TRF36）: 2個とも Canvas に描かれ、何か描いてある（透明のままではない）。
      assert.equal(await show.locator('.trpg-rs-die[data-render="3d"] canvas.trpg-rs-d3').count(), 2, "Both dice are drawn in 3D");
      assert(await show.locator("canvas.trpg-rs-d3").first().evaluate(c => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true; return false; }), "The 3D die is painted");
      assert.deepEqual(first.dice, pending.dice, "The show draws the session's dice");
      assert.equal(first.chip, "＋" + pending.bonus);
      assert.deepEqual([first.grade, first.label, first.thrown, first.settle], ["mixed", "ひと手間かかる", null, false], "Seed 3 opens with 12 and 8");
      // 評価は Codex のロゴ（#4082）を叩きつけ、日本語の読みを下に添える。
      await show.locator('.trpg-rs-verdict[data-logo="true"] .trpg-rs-logo[src*="roll-logos/partial.webp"]').waitFor({ state: "visible" });
      assert.equal(await show.locator(".trpg-rs-logo").evaluate(n => n.naturalWidth > 0), true, "The PARTIAL logo is decoded");
      assert.deepEqual([...verdictLogos], ["partial.webp"], "The first roll requests its actual verdict");
      // 評価が出るまで待つと、成功しなかった出目は、劇場を閉じずに劇場の中で「振り直す？」を選ぶ（2026-11-27 オーナー決定）。
      // 結果の窓は、選ぶまで下で待つ。窓には振り直しの札を出さない。
      await show.locator('.trpg-rs-sum strong').filter({ hasText: String(pending.dice[0] + pending.dice[1] + pending.bonus) }).waitFor();
      const choose = page.locator(".trpg-roll-show.trpg-rs-choosing");
      await choose.waitFor();
      assert.equal(await show.count(), 1, "The show turns into the choice without closing");
      assert.equal(await page.locator('[data-test="trpg-settle"]').count(), 0, "The result window waits under the show");
      assert.equal(await page.locator('button[data-test^="trpg-reroll-"]').count(), 0, "The window offers no reroll card");
      assert.equal((await choose.locator(".trpg-rs-choose-prompt").innerText()).trim(), "振り直す？");
      // 合計は「出目 ＋ 出目 ＋ 補正 ＝ 合計」の式で、判定の値そのまま。札の見込みは結果の窓の札と同じ書き方
      const eq = await choose.locator('[data-test="trpg-show-equation"]').evaluate(q => ({ dice: [...q.querySelectorAll(".trpg-rs-eq-num")].map(n => Number(n.textContent)),
        bonus: Number(q.querySelector(".trpg-rs-eq-chip > b").textContent), total: Number(q.querySelector("strong").textContent) }));
      assert.deepEqual(eq, { dice: pending.dice, bonus: pending.bonus, total: pending.dice[0] + pending.dice[1] + pending.bonus });
      const rerolls = await assertTrpgRerolls(page);
      await assertTrpgChoiceFits(page, [...rerolls, "trpg-show-keep"]);
      // 振り直し: 選んだ1個だけが投げ直される。選ぶ札はその場で片付く。途中のタップで結果まで飛ぶ。
      assert.deepEqual(pending.dice, [12, 8]);
      await hit(page, '[data-test="trpg-show-reroll-1"]');
      await page.locator(".trpg-roll-show:not(.trpg-rs-choosing)").waitFor();
      const again = await seen(), rerolled = (await page.evaluate(() => __trpg.snapshot())).pending;
      assert.deepEqual([again.thrown, again.settle], ["1", false]);
      assert.deepEqual(rerolled.dice, [12, 14]);
      assert.equal(await page.locator('[data-test^="trpg-show-"], [data-test^="trpg-reroll-"]:not([data-test="trpg-reroll-receipt"])').count(), 0, "The spent reroll cards leave at once");
      assert.deepEqual(again.dice, rerolled.dice);
      assert.equal(rerolled.rerolled, true);
      await page.waitForTimeout(400);
      const { width, height } = page.viewportSize();
      if (options.hasTouch) await page.touchscreen.tap(width / 2, height / 2); else await page.mouse.click(width / 2, height / 2);
      await page.locator('[data-test="trpg-settle"]:not(:disabled)').waitFor();
      assert.equal(await show.count(), 0, "A tap skips to the result");
      // 劇場のあとの結果の卓は、同じ動き・音を繰り返さない。出目は劇場と同じ立体の絵
      assert.equal(await page.locator(".trpg-roll-stage").getAttribute("data-shown"), "true");
      assert.equal(await page.locator('.trpg-roll-stage .trpg-die[data-render="3d"]').count(), 2, "The result table shows the same 3D dice");
      assert.equal(await page.locator('[data-test="trpg-reroll-receipt"]').count(), 1);
      assert.equal(await page.locator('[data-test="trpg-roll-total"] strong').textContent(), "合計 " + (rerolled.dice[0] + rerolled.dice[1] + rerolled.bonus));
      await hit(page, '[data-test="trpg-settle"]'); await nextLines(page);
      assert.equal((await page.evaluate(() => __trpg.snapshot())).checks.length, 1);
      assert.deepEqual([...diceSprites], [], "Canvas rolls and rerolls never request the fallback dice sprites");
    }, page => page.on("request", request => {
      const path = new URL(request.url()).pathname;
      if (path.includes("/trpg/choices-")) choiceSheets.add(path);
      if (path.includes("/trpg/d20-")) diceSprites.add(path);
      if (path.includes("/trpg/roll-logos/") && !path.endsWith("/skill.webp")) verdictLogos.add(path.split("/").pop());
    }));
  }
  await run("roll-show-reduced-motion", { seed: "3" }, { reducedMotion: "reduce" }, async page => {
    await startTrpgStory(page); await nextLines(page); await declare(page);
    await page.evaluate(() => { window.__shows = 0; new MutationObserver(list => { for (const m of list) for (const n of m.addedNodes) if (n.classList?.contains("trpg-roll-show")) window.__shows++; }).observe(document.body, { childList: true, subtree: true }); });
    await hit(page, '[data-test="trpg-roll"]');
    await page.locator('[data-test="trpg-settle"]').waitFor();
    assert.equal(await page.evaluate(() => window.__shows), 0, "Reduced motion keeps the quiet table");
    assert.equal(await page.locator(".trpg-roll-stage").getAttribute("data-shown"), null);
    assert.deepEqual(await assertTrpgRerolls(page, false), ["trpg-reroll-1"]);
  });
  await run("reroll-tied-dice", { seed: "122" }, { reducedMotion: "reduce" }, async page => {
    await startTrpgStory(page); await nextLines(page); await declare(page);
    await hit(page, '[data-test="trpg-roll"]');
    await page.locator('[data-test="trpg-settle"]').waitFor();
    assert.deepEqual(await assertTrpgRerolls(page, false), ["trpg-reroll-0", "trpg-reroll-1"]);
    await hit(page, '[data-test="trpg-reroll-1"]');
    assert.deepEqual(await page.evaluate(() => __trpg.snapshot().pending.dice), [8, 16]);
    assert.equal(await page.locator(".trpg-rerolls").count(), 0);
  });
  // 成功した出目には振り直しを出さない（2026-11-27 オーナー決定）: 劇場の中にも結果の窓にも。動きを減らす設定の窓も同じ。
  // seed 2 は最初の判定が 19＋11＋4＝34 の成功（20の目なし）。成功しなかった出目に出ることは roll-show-* と reroll-cancel-and-low-motion で見る。
  for (const [label, options] of [["no-reroll-on-success-pc", {}], ["no-reroll-on-success-reduced-motion", { reducedMotion: "reduce" }]]) {
    await run(label, { seed: "2", traveler: "quiet" }, options, async page => {
      await startTrpgStory(page); await nextLines(page); await declare(page);
      await page.evaluate(() => { window.__choices = 0; new MutationObserver(list => { for (const m of list) for (const n of m.addedNodes) if (n.classList?.contains("trpg-rs-choosing")) window.__choices++; }).observe(document.body, { childList: true, subtree: true }); });
      const rolled = await rollTrpgCheck(page);
      assert.deepEqual([rolled.pending.dice, rolled.pending.dice.includes(20)], [[19, 11], false], "Seed 2 opens with a plain success");
      assert.equal(await page.locator('[data-test="trpg-roll-total"]').getAttribute("data-grade"), "success");
      assert.equal(await page.evaluate(() => window.__choices), 0, "A success offers no reroll in the show");
      assert.equal(await page.locator('[data-test^="trpg-reroll-"]:not([data-test="trpg-reroll-receipt"]), .trpg-roll-trump').count(), 0, "A success offers no reroll in the window");
      const state = await page.evaluate(() => __trpg.snapshot());
      assert.deepEqual([state.teamwork, state.used.hajime || false], [2, false], "Nothing is spent");
      await hit(page, '[data-test="trpg-settle"]'); await nextLines(page);
    });
  }
  await run("double-input-and-integration-abort", { seed: "13", traveler: "quiet" }, {}, async page => {
    await startTrpgStory(page); await nextLines(page); await declare(page);
    await page.locator('[data-test="trpg-roll"]').evaluate(node => { node.click(); node.click(); });
    await page.locator('[data-test="trpg-settle"]').waitFor();
    await page.locator('[data-test="trpg-settle"]').evaluate(node => { node.click(); node.click(); });
    await nextLines(page);
    assert.equal((await page.evaluate(() => __trpg.snapshot())).checks.length, 1);
    const cancelled = await page.evaluate(async () => {
      const { runTrpg } = await import("/remake/js/trpg/index.js");
      const fixture = document.createElement("div");
      fixture.style.cssText = "position:absolute;inset:0;z-index:200";
      document.getElementById("stage").append(fixture);
      const signal = new AbortController();
      const pending = runTrpg(fixture, { seed: 9, signal: signal.signal });
      signal.abort();
      const result = await pending;
      const children = fixture.children.length;
      fixture.remove();
      return { result, children };
    });
    assert.equal(cancelled.result.cancelled, true);
    assert.equal(cancelled.children, 0);
    assert.equal(await page.locator(".trpg-root").count(), 1);
  });
  await run("library-every-story", {}, {}, async page => {
    assert.equal((await page.evaluate(() => __trpg.snapshot())).phase, "library");
    const catalog = JSON.parse(fs.readFileSync(new URL("../../../data/trpg_catalog.json", import.meta.url), "utf8"));
    assert.equal(await page.locator(".trpg-library-book").count(), catalog.scenarios.length);
    // Every book on the long shelf scrolls fully into view, above the footer, with its open button unclipped.
    const reach = await page.locator(".trpg-library-copy button").evaluateAll(buttons => buttons.map(button => {
      button.scrollIntoView({ block: "nearest" });
      const r = button.getBoundingClientRect(), list = button.closest(".trpg-library-books").getBoundingClientRect();
      return r.top >= list.top - 1 && r.bottom <= list.bottom + 1 && button.scrollWidth <= button.clientWidth + 1 ? null : button.textContent;
    }));
    assert.deepEqual(reach.filter(Boolean), [], "Every book can be scrolled into view");
    await page.locator(".trpg-library-books").evaluate(list => { list.scrollTop = 0; });
    await savePortrait(page, { path: path.join(artifacts, "library-pc.png") });
    await hit(page, '[data-test="trpg-select-ordinary-cup"]');
    await page.locator('[data-test="trpg-start"]').waitFor();
    assert.equal((await page.evaluate(() => __trpg.snapshot())).scenarioId, "ordinary-cup");
    await hit(page, '[data-test="trpg-exit"]');
    await page.locator('[data-test="trpg-select-shark-last-order"]').waitFor();
    await hit(page, '[data-test="trpg-select-shark-last-order"]');
    await page.locator('[data-test="trpg-start"]').waitFor();
    assert.equal((await page.evaluate(() => __trpg.snapshot())).scenarioId, "shark-last-order");
    assert((await page.locator(".trpg-cover-person").first().textContent()).includes("サメちゃん"));
    await savePortrait(page, { path: path.join(artifacts, "shark-cover.png") });
  });
  await run("library-picture-book-reread", {}, {}, async page => {
    const overlay = page.locator('[data-test="trpg-picturebook"]');
    const number = page.locator('[data-test="trpg-picturebook-number"]');
    const books = [
      "regular-harbor", "regular-mail", "ordinary-cup", "shark-last-order", "thorn-princess",
      "apple-thief", "moonflower-encore", "purikura-hero", "mist-kingdom",
    ];
    const shelfUrl = page.url();
    assert.deepEqual(await page.locator(".trpg-library .trpg-picturebook-open").evaluateAll(buttons =>
      buttons.map(button => button.dataset.test)), books.map(id => "trpg-picturebook-" + id));
    assert.deepEqual(await page.evaluate(() => performance.getEntriesByType("resource")
      .filter(entry => new URL(entry.name).pathname.includes("/picturebook/")).map(entry => entry.name)), []);
    // CSS の太さが同じでも、未収録の「茨」「荊」だけ端末の細字になった。実際に描いた書体を見る。
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument", { depth: 1 });
    for (const id of books) {
      const opener = "trpg-picturebook-" + id;
      await hit(page, `[data-test="${opener}"]`);
      await overlay.locator('[data-test="trpg-picturebook-next"]:enabled').waitFor();
      assert.equal(await number.textContent(), "1/4", id);
      assert(await overlay.locator(`.trpg-picturebook-image[src*="/picturebook/${id}/"]`).isVisible(), id);
      assert.equal((await page.evaluate(() => __trpg.snapshot())).phase, "picturebook", id);
      await page.evaluate(() => document.fonts.ready);
      for (const selector of [".trpg-picturebook-title", ".trpg-picturebook-text"]) {
        const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
        const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
        assert(fonts.length && fonts.every(f => f.isCustomFont), id + " " + selector + " " + JSON.stringify(fonts));
      }
      await hit(page, '[data-test="trpg-picturebook-next"]');
      await page.locator('[data-test="trpg-picturebook"][data-page="2"]').waitFor();
      assert.equal(await number.textContent(), "2/4", id);
      await hit(page, '[data-test="trpg-picturebook-back"]');
      await page.locator('[data-test="trpg-picturebook"][data-page="1"]').waitFor();
      await hit(page, '[data-test="trpg-picturebook-skip"]');
      await page.locator('[data-test="trpg-picturebook"][data-page="4"]').waitFor();
      const last = overlay.locator('[data-test="trpg-picturebook-next"]');
      assert.equal(await last.textContent(), "本棚に戻る", id);
      await last.click();
      await overlay.waitFor({ state: "detached" });
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.test), opener, id);
      assert.equal((await page.evaluate(() => __trpg.snapshot())).phase, "library", id);
      assert.equal(page.url(), shelfUrl, id);
    }
    await cdp.detach();
  });
  const movies = [
    { label: "shark-scent-pc", profile: "scent", choices: { tool: "citrus", route: "pier", finale: "lure" }, ending: "海へ贈るラストオーダー", seed: 9, options: {} },
    { label: "shark-vibration-touch", profile: "vibration", choices: { tool: "sealed", route: "roof", finale: "silence" }, ending: "世界一静かなエンドロール", seed: 14,
      options: PHONE },
    { label: "shark-light-pc", profile: "light", choices: { tool: "beacon", route: "channel", finale: "signal" }, ending: "海上プレミア上映", seed: 4, options: {} },
    { label: "shark-sequel-small-touch", profile: "scent", choices: { tool: "beacon", route: "roof", finale: "silence" }, ending: "そして、翌朝の予告編", seed: 5,
      options: SMALL_PHONE },
  ];
  for (const movie of movies) await run(movie.label, { scenario: "shark-last-order", traveler: movie.profile, seed: movie.seed }, movie.options, async page => {
    await begin(page);
    for (const id of ["radio", "leaves", "fan"]) {
      await hit(page, '[data-test="trpg-spot-' + id + '"]'); await nextLines(page);
    }
    assert(await page.locator('[data-test="trpg-spot-lamp"]').isDisabled());
    assert(await page.locator('[data-test="trpg-spot-rope"]').isDisabled());
    const pressure = (await page.evaluate(() => __trpg.snapshot())).pressure;
    await hit(page, '[data-test="trpg-compare-notes"]');
    assert((await page.locator(".trpg-note-card").first().textContent()).includes("無線"));
    await hit(page, '[data-test="trpg-notes-close"]');
    await hit(page, '[data-test="trpg-consult-hiyori"]'); await nextLines(page);
    assert.equal((await page.evaluate(() => __trpg.snapshot())).pressure, pressure);
    if (movie.label === "shark-scent-pc") await savePortrait(page, { path: path.join(artifacts, "shark-explore-pc.png") });
    await hit(page, '[data-test="trpg-interpret"]');
    await hit(page, '[data-test="trpg-hypothesis-' + movie.profile + '"]'); await nextLines(page);
    await twistStep(page);
    await finish(page, movie.choices);
    assert.equal(await page.locator('[data-test="trpg-ending-title"]').textContent(), movie.ending);
    assert.equal((await page.evaluate(() => __trpg.snapshot())).checks.find(c => c.kind === "prepare").hypothesisBonus, 5); // d20版の見立て補正
    await fits(page);
    if (movie.label === "shark-scent-pc") {
      await hit(page, '[data-test="trpg-replay"]');
      await page.locator('[data-test="trpg-start"]').waitFor();
      const reset = await page.evaluate(() => __trpg.snapshot());
      assert.equal(reset.phase, "cover"); assert.equal(reset.teamwork, 2); assert.equal(reset.pressure, 0);
    }
  });
  await run("audio-and-check-cancellation", { scenario: "shark-last-order", traveler: "light", seed: 3 }, {}, async page => {
    // 音は既定でON（最初の操作まで AudioContext は作らない）。テーマ別BGMと録音SE（CC0・仮）を使う。
    const initial = await page.evaluate(() => __trpg.audio());
    assert.equal(initial.state, "idle"); assert.equal(initial.enabled, true); assert.equal(initial.bgm, "bgm_trpg_shark");
    await hit(page, '[data-test="trpg-audio"]');
    await page.waitForFunction(() => !__trpg.audio().enabled);
    await hit(page, '[data-test="trpg-audio"]');
    await page.waitForFunction(() => __trpg.audio().enabled && __trpg.audio().state === "running");
    await page.waitForFunction(() => __trpg.audio().samples >= 19); // 録音SEが全部読めた
    assert.equal((await page.evaluate(() => __trpg.audio())).ambience, 0); // BGMがあるテーマでは合成の環境音を重ねない
    await startTrpgStory(page); await nextLines(page);
    await hit(page, '[data-test="trpg-declare-back"]');
    assert.equal((await page.evaluate(() => __trpg.snapshot())).pending, null);
    assert.equal((await page.evaluate(() => __trpg.snapshot())).checks.length, 0);
    await hit(page, '[data-test="trpg-listen-open"]'); await checkRoll(page);
    await hit(page, '[data-test="trpg-audio"]');
    await page.waitForFunction(() => !__trpg.audio().enabled && __trpg.audio().state === "suspended");
    assert.equal((await page.evaluate(() => __trpg.audio())).ambience, 0);
    await hit(page, '[data-test="trpg-exit"]'); await hit(page, '[data-test="trpg-exit-confirm"]');
    await page.locator('[data-test="trpg-select-ordinary-cup"]').waitFor();
  });
  let rejectCatalog = true;
  await run("loading-retry", {}, {}, async (page, errors) => {
    await page.locator('[data-test="trpg-retry-load"]').waitFor();
    rejectCatalog = false;
    await hit(page, '[data-test="trpg-retry-load"]');
    await page.locator('[data-test="trpg-select-shark-last-order"]').waitFor();
    assert(errors.length > 0);
    assert(errors.every(error => /503|Resource unavailable/.test(error)), errors.join("\n"));
    errors.length = 0;
  }, page => page.route("**/data/trpg_catalog.json", route => rejectCatalog ? route.fulfill({ status: 503, body: "Temporary failure" }) : route.continue()));
  let rejectScene = true;
  await run("scene-retry-and-shark-api-abort", { scenario: "shark-last-order", seed: 4, traveler: "scent" }, {}, async (page, errors) => {
    await begin(page);
    await page.locator('[data-test="trpg-scene-retry"]').waitFor();
    rejectScene = false;
    await hit(page, '[data-test="trpg-scene-retry"]');
    await page.locator('[data-test="trpg-scene-retry"]').waitFor({ state: "hidden" });
    assert.equal((await page.evaluate(() => __trpg.snapshot())).phase, "explore");
    const aborted = await page.evaluate(async () => {
      const { runTrpg, loadTrpgResources } = await import("/remake/js/trpg/index.js");
      const resources = await loadTrpgResources({ scenarioId: "shark-last-order" });
      const host = document.createElement("div"), abort = new AbortController();
      document.getElementById("stage").append(host);
      const result = runTrpg(host, { resources, signal: abort.signal });
      const mounted = host.children.length; abort.abort();
      const cancelled = await result;
      const children = host.children.length; host.remove();
      return { mounted, cancelled, children };
    });
    assert.equal(aborted.mounted, 1); assert.equal(aborted.children, 0);
    assert.equal(aborted.cancelled.scenarioId, "shark-last-order"); assert(aborted.cancelled.cancelled);
    assert(errors.length > 0);
    assert(errors.every(error => /503/.test(error)), errors.join("\n")); errors.length = 0;
  }, page => page.route("**/trpg_shark_room.webp*", route => rejectScene ? route.fulfill({ status: 503, body: "Temporary failure" }) : route.continue()));
} finally {
  await browser.close();
  fs.writeFileSync(path.join(artifacts, "results.json"), JSON.stringify({ results }, null, 2) + "\n");
}
assert(results.length > 0, "No TRPG browser cases were selected");
assert.equal(results.filter(r => r.status === "failed").length, 0, "TRPG browser cases failed");
