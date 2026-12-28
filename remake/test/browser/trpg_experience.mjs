import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { settledPreview } from "./trpg_layout.mjs";
import { assertTrpgRerolls, revealTrpgSpot, rollTrpgCheck, startTrpgStory } from "./trpg_start.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const base = new URL("trpg-preview.html?harness=1", process.env.BASE_URL || "http://127.0.0.1:8123/remake/");
const artifacts = path.resolve(process.env.ARTIFACT_DIR || ".codex/artifacts/trpg-experience");
const group = process.env.TRPG_EXPERIENCE_GROUP || "";
assert(["", "ordinary", "shark"].includes(group), "Choose the ordinary or shark experience group");
fs.mkdirSync(artifacts, { recursive: true });
const browser = await chromium.launch({ headless: true,
  ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}) });
const results = [];
let sharkForecast = null;

const control = (page, test) => page.locator(`[data-test="${test}"]`);
const state = page => page.evaluate(() => window.__trpg.snapshot());
async function hit(page, test) {
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await control(page, test).tap();
  else await control(page, test).click();
}
async function dialogue(page) {
  for (let n = 0; n < 60; n++) {
    if (!await control(page, "trpg-next").isVisible()) return;
    await hit(page, await control(page, "trpg-skip").isVisible() ? "trpg-skip" : "trpg-next");
  }
  throw new Error("Dialogue did not terminate");
}
// A real table declares who acts before the dice: take the first approach and read the declaration.
async function declare(page) {
  const card = page.locator('[data-test^="trpg-approach-"]').first();
  if (!await card.count() || !await card.isVisible()) return;
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await card.tap(); else await card.click();
  await dialogue(page);
}
// The declared character's stat, read from the canonical scenario file rather than the screen.
async function declaredBase(page) {
  const snap = await state(page);
  return page.evaluate(async ({ id, kind }) => {
    const catalog = await (await fetch("../data/trpg_catalog.json")).json();
    const scenario = await (await fetch("../data/" + catalog.scenarios.find(s => s.id === id).file)).json();
    const lead = scenario.checks[kind].approaches[0];
    return scenario.cast.find(c => c.id === (lead.sheet || lead.actor)).sheet.stats[lead.stat];
  }, { id: snap.scenarioId, kind: snap.phase });
}
async function fits(page) {
  const clipped = await page.locator("button:not([hidden]), summary[data-test], .trpg-speech p, .trpg-spot span, .trpg-object-label, .trpg-object-detail").evaluateAll(nodes => {
    const stage = document.getElementById("stage").getBoundingClientRect();
    return nodes.filter(n => n.offsetWidth && n.offsetHeight
      && n.checkVisibility({ opacityProperty: true, visibilityProperty: true })).filter(n => {
      const r = n.getBoundingClientRect();
      return r.left < stage.left - 1 || r.right > stage.right + 1 || r.top < stage.top - 1
        || r.bottom > stage.bottom + 1 || !n.matches(".trpg-spot, .trpg-spot span, .trpg-object-choice, .trpg-object-label, .trpg-object-detail")
          && (n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1);
    }).map(n => ({ text: n.textContent, width: n.clientWidth, scroll: n.scrollWidth }));
  });
  assert.deepEqual(clipped, [], "Controls and dialogue fit the stage");
  const blocked = await page.locator("button[data-test]:not(:disabled), summary[data-test]").evaluateAll(nodes => {
    const dialog = document.querySelector('[role="dialog"]');
    return nodes.filter(n => (!dialog || dialog.contains(n)) && n.offsetWidth && n.offsetHeight
      && n.checkVisibility({ opacityProperty: true, visibilityProperty: true })).filter(n => {
      // Notebook contents may scroll. Only test controls whose center is inside their scroll viewport.
      const r = n.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      for (let parent = n.parentElement; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent), box = parent.getBoundingClientRect();
        if (/(auto|scroll|hidden|clip)/.test(style.overflowX + style.overflowY)
          && (r.x + r.width / 2 < box.left || r.x + r.width / 2 > box.right
            || r.y + r.height / 2 < box.top || r.y + r.height / 2 > box.bottom)) return false;
      }
      return !top || !n.contains(top);
    }).map(n => n.textContent);
  });
  assert.deepEqual(blocked, [], "Scenery, portraits and labels cannot cover the current controls");
}
async function currentStep(page) {
  assert.equal(await page.locator('nav.trpg-journey[aria-label="物語の進行"] [aria-current="step"]').count(), 1);
  assert(await page.locator("nav.trpg-journey").evaluate(n => {
    const style = getComputedStyle(n), r = n.getBoundingClientRect();
    return style.display !== "none" && style.visibility !== "hidden"
      && (r.width <= 2 && r.height <= 2 || style.clipPath !== "none" || style.clip !== "auto");
  }), "Progress remains available to screen readers without a visible navigation bar");
}
async function cinematicScene(page) {
  assert.equal(await page.locator(".trpg-root.trpg-cinematic").count(), 1);
  assert.equal(await page.locator(".trpg-side").count(), 0, "A permanent sidebar does not cover the scene");
  const room = await page.locator(".trpg-room").boundingBox(), root = await page.locator(".trpg-root").boundingBox();
  for (const edge of ["x", "y", "width", "height"]) assert(Math.abs(room[edge] - root[edge]) < 2,
    "The illustrated room fills the stage");
  assert(!await page.locator(".trpg-dock").evaluate(n => n.checkVisibility({ opacityProperty: true, visibilityProperty: true })),
    "Idle exploration and choices do not retain a dialogue window");
  await fits(page);
}
async function closedDetails(page) {
  assert.equal(await page.locator('[role="dialog"].trpg-roll-stage').count(), 1);
  const details = control(page, "trpg-roll-details");
  assert(await details.evaluate(n => n.tagName === "DETAILS" && !n.open), "Roll details start folded");
  assert(!await control(page, "trpg-forecast").isVisible(), "Probabilities do not crowd the initial roll view");
  assert(await control(page, "trpg-details-toggle").isVisible(), "Players can open the roll information when needed");
}
async function forecast(page, supported = false, conditional = false) {
  if (!await control(page, "trpg-roll-details").evaluate(n => n.open)) await hit(page, "trpg-details-toggle");
  assert(await control(page, "trpg-forecast").isVisible(), "Opening the details reveals the probability forecast");
  const momentum = (await state(page)).momentum;
  const bonus = await declaredBase(page) + (supported ? 7 : 0) + momentum * 4;
  const oddsFor = extra => {
    const counts = { success: 0, mixed: 0, trouble: 0 };
    for (let a = 1; a <= 20; a++) for (let b = 1; b <= 20; b++) {
      const total = a + b + bonus + extra;
      // A 20 on either die is a critical and always a success (TRF01).
      counts[a === 20 || b === 20 || total >= 30 ? "success" : total >= 19 ? "mixed" : "trouble"]++;
    }
    return Object.fromEntries(Object.entries(counts).map(([grade, count]) => [grade, Math.round(count / 4)]));
  };
  const ordinary = oddsFor(0), withInsight = oddsFor(conditional ? 5 : 0);
  for (const grade of ["success", "mixed", "trouble"]) {
    const lo = Math.min(ordinary[grade], withInsight[grade]);
    const hi = Math.max(ordinary[grade], withInsight[grade]);
    assert.equal(await control(page, "trpg-odds-" + grade).textContent(),
      `約${lo}${conditional ? `〜${hi}` : ""}%`, `${grade} odds reflect support and conditional insight`);
  }
  assert.equal(await control(page, "trpg-bonus").textContent(), "＋" + bonus);
  assert.match(await control(page, "trpg-forecast").textContent(), /30/);
  await fits(page);
}
// 振って結果の窓まで。スキルは劇場を出せる時は劇場の中で、動きを減らす設定では窓で選ぶ（rollTrpgCheck）。
// support: 助力を借りる仲間。aidOdds: 劇場の中の「スキルを使う？」に出るはずの見込み（{ plain, aided }）。keyboard: 劇場の中の札をキーで押す。
// 劇場の中の「スキルを使う？」に出る見込み: 窓の見通しと同じ計算で、使わない時と使った時（＋7）の成功。見立ての正誤は振るまで分からないので「〜」の幅。
async function aidOddsOf(page, conditional = false) {
  const base = await declaredBase(page) + (await state(page)).momentum * 4;
  // 大きく出す見込みは、帯の金（成功）と緑（ひと手間）の合計（TRF45）。
  const chance = extra => {
    let success = 0, mixed = 0;
    for (let a = 1; a <= 20; a++) for (let b = 1; b <= 20; b++) {
      if (a === 20 || b === 20 || a + b + base + extra >= 30) success++; else if (a + b + base + extra >= 19) mixed++;
    }
    return Math.min(100, Math.round(success / 4) + Math.round(mixed / 4));
  };
  const pct = aid => { const lo = chance(aid), hi = chance(aid + (conditional ? 5 : 0)); return Math.min(lo, hi) + (conditional ? "〜" + Math.max(lo, hi) : "") + "%"; };
  return { plain: pct(0), aided: pct(7) };
}
async function roll(page, { trap = false, support = null, aidOdds = null, keyboard = false } = {}) {
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  const press = async selector => {
    if (keyboard && selector.includes("trpg-show-")) {
      // 劇場の中の札はキーでも押せる（最初の札に焦点がある。Tab で移り、Space で押す）
      const test = /data-test="([^"]+)"/.exec(selector)[1];
      for (let n = 0; n < 4 && await page.evaluate(() => document.activeElement?.dataset.test) !== test; n++) await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.test), test, "The show's choice takes the keyboard focus");
      await page.keyboard.press("Space");
      return;
    }
    if (touch) await page.locator(selector).tap(); else await page.locator(selector).click();
    if (trap && selector === '[data-test="trpg-roll"]') {
      await page.keyboard.press("Tab");
      assert(await page.evaluate(() => !!document.activeElement.closest('[role="dialog"]')),
        "Tab stays inside the modal while all rolling controls are disabled");
      await page.keyboard.press("Escape");
      assert.equal(await page.locator('[role="dialog"]').count(), 1, "A committed roll cannot be dismissed");
    }
  };
  await rollTrpgCheck(page, { support, press, onChoice: async kind => {
    if (kind !== "aid" || !aidOdds) return;
    assert.equal((await page.locator(".trpg-rs-choose-prompt").innerText()).trim(), "スキルを使う？");
    const card = control(page, "trpg-show-support");
    assert.match(await card.innerText(), /[+＋]\s*7[\s\S]*札\s*1/);
    assert.equal(await card.locator(".trpg-rs-pick-odds").innerText(), "成功＋ひと手間 約" + aidOdds.plain + " → " + aidOdds.aided, "The show's aid odds match the forecast");
    assert.equal((await control(page, "trpg-show-nosupport").innerText()).replace(/\s+/g, ""), "使わずに振る（約" + aidOdds.plain + "）");
  } });
  const announcement = page.locator('.trpg-dice-total[role="status"]');
  assert.equal(await announcement.count(), 1, "The settled total and grade are announced");
  assert.match(await announcement.textContent(), /合計/);
  const pending = (await state(page)).pending;
  assert.equal(await page.locator(".trpg-roll-equation").textContent(), `${pending.dice[0]} ＋ ${pending.dice[1]} ＋ 補正${pending.bonus} ＝`);
  assert.equal(await announcement.locator("strong").textContent(), "合計 " + (pending.dice[0] + pending.dice[1] + pending.bonus));
  assert.match(await page.locator(".trpg-roll-context").textContent(), new RegExp("連携札 " + (await state(page)).teamwork + "/2"));
  const reduced = await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  assert.equal(await page.locator(".trpg-roll-fx").count(), reduced ? 0 : 1);
  await fits(page);
}

// New scenes: two questions for the story's character after the first roll, a twist after the guess.
async function interviewStep(page) {
  const snap = () => page.evaluate(() => window.__trpg?.snapshot?.() ?? null);
  if ((await snap())?.phase !== "interview" && !(await page.locator('[data-test="trpg-interview-done"], [data-test^="trpg-topic-"]').count())) return;
  for (let n = 0; n < 2; n++) {
    const topic = page.locator('[data-test^="trpg-topic-"]:not([disabled]):not(.selected)').first();
    if (!await topic.count()) break;
    if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await topic.tap(); else await topic.click();
    await dialogue(page);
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
  await dialogue(page);
  await rollTrpgCheck(page); // 振り直せる出目は、劇場の中の「振り直す？」で「このまま続ける」
  const settle = page.locator('[data-test="trpg-settle"]');
  if (touch) await settle.tap(); else await settle.click();
  await dialogue(page);
}
async function settle(page) {
  await hit(page, "trpg-settle");
  await dialogue(page);
}
async function begin(page, { keyboard = false } = {}) {
  await startTrpgStory(page, keyboard);
  if (keyboard) {
    const before = await page.locator(".trpg-speech p").textContent();
    await page.keyboard.down("Enter");
    const once = await page.locator(".trpg-speech p").textContent();
    await page.keyboard.down("Enter");
    const repeated = await page.locator(".trpg-speech p").textContent();
    await page.keyboard.up("Enter");
    assert.notEqual(once, before, "One Enter press advances the dialogue");
    assert.equal(repeated, once, "Holding Enter does not skip another dialogue line");
  }
  assert(await page.locator(".trpg-dock").evaluate(n => n.checkVisibility({ opacityProperty: true, visibilityProperty: true })),
    "Conversation appears as subtitles while a character speaks");
  if (keyboard) await savePortrait(page, { path: path.join(artifacts, "ordinary-conversation-pc.png") });
  await currentStep(page);
  await dialogue(page);
  await declare(page);
  await closedDetails(page);
  await forecast(page);
  if (keyboard) {
    await hit(page, "trpg-details-toggle");
    assert(!await control(page, "trpg-forecast").isVisible(), "The forecast can be folded away again");
    await hit(page, "trpg-details-toggle");
  }
  await roll(page, { trap: keyboard });
  await settle(page);
  assert.equal((await state(page)).phase, "interview");
  await fits(page);
  await interviewStep(page);
  assert.equal((await state(page)).phase, "explore");
  await currentStep(page);
  await page.waitForSelector('#stage[data-exploring="true"]');
  await cinematicScene(page);
}
async function inspect(page, id, { focus = false } = {}) {
  await revealTrpgSpot(page, `[data-test="trpg-spot-${id}"]`);
  await hit(page, "trpg-spot-" + id);
  await dialogue(page);
  if (focus) assert.equal(await page.evaluate(() => document.activeElement.dataset.test), "trpg-spot-" + id,
    "Reading an investigation restores focus to its spot");
  assert(!await page.locator(".trpg-dock").evaluate(n => n.checkVisibility({ opacityProperty: true, visibilityProperty: true })),
    "The scene is clear again after the clue conversation");
}
async function hotspots(page, keyboard) {
  if (keyboard) {
    await page.mouse.move(2, 2);
    await page.locator(".trpg-root").focus();
    // Portrait labels are readable even without hover or keyboard focus.
    const spot = await revealTrpgSpot(page, '[data-test="trpg-spot-menu"]');
    await page.waitForFunction(() => {
      const label = document.querySelector('[data-test="trpg-spot-menu"] span');
      return label.checkVisibility({ opacityProperty: true, visibilityProperty: true })
        && Number(getComputedStyle(label).opacity) > .95;
    });
    await page.keyboard.press("Tab");
    await spot.focus();
    assert(await spot.evaluate(n => document.activeElement === n));
    assert.match(await control(page, "trpg-spot-menu").getAttribute("aria-label"), /メニュー/);
  }
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) {
    const tooSmall = await page.locator(".trpg-spot").evaluateAll(nodes => nodes.filter(n => {
      const r = n.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5;
    }).map(n => n.getAttribute("aria-label")));
    assert.deepEqual(tooSmall, [], "Hotspots retain a 44 px touch target after stage scaling");
  }
}
async function textFitsCells(cells) {
  const clipped = await cells.evaluateAll(nodes => nodes.filter(node => {
    const box = node.getBoundingClientRect(), range = document.createRange();
    range.selectNodeContents(node);
    const text = range.getBoundingClientRect();
    return !text.width || text.left < box.left - 1 || text.right > box.right + 1
      || text.top < box.top - 1 || text.bottom > box.bottom + 1;
  }).map(node => node.textContent));
  assert.deepEqual(clipped, [], "Text stays within its memo slip or recap column");
}
async function recapFits(page) {
  assert.equal(await page.locator(".trpg-recap-check").count(), 4);
  const cells = page.locator(".trpg-modal-body .trpg-plan-summary > div > :is(small, span)");
  assert(await cells.count() > 0);
  await textFitsCells(cells);
}
async function compare(page, count, screenshot = null) {
  assert(await page.locator('.trpg-stage-pockets [data-test="trpg-compare-notes"]').isEnabled());
  const slips = page.locator(".trpg-stage-pockets .trpg-table-clue");
  assert.equal(await slips.count(), count);
  await textFitsCells(slips);
  await hit(page, "trpg-compare-notes");
  // The room's clues plus what the story's character said in the interview.
  assert.equal(await page.locator(".trpg-note-card").count(), count + (await state(page)).asked.length, "Every discovered clue can be compared");
  assert(await page.evaluate(() => !!document.activeElement.closest('[role="dialog"]')));
  const modalButtons = page.locator('[role="dialog"] button:not(:disabled)');
  await modalButtons.first().focus();
  await page.keyboard.press("Shift+Tab");
  assert(await page.evaluate(() => !!document.activeElement.closest('[role="dialog"]')), "Reverse Tab stays in the modal");
  await modalButtons.last().focus();
  await page.keyboard.press("Tab");
  assert(await page.evaluate(() => !!document.activeElement.closest('[role="dialog"]')), "Tab wraps inside the modal");
  await modalButtons.last().focus();
  for (let repeat = 0; repeat < 10; repeat++) {
    await page.keyboard.down("Tab");
    assert(await page.evaluate(() => !!document.activeElement.closest('[role="dialog"]')),
      "Holding Tab never escapes the modal");
  }
  await page.keyboard.up("Tab");
  if (screenshot) await savePortrait(page, { path: path.join(artifacts, screenshot + ".png") });
  await page.keyboard.press("Escape");
  assert.equal(await page.locator('[role="dialog"]').count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.test), "trpg-compare-notes",
    "Escape restores focus to the comparison button");
}
async function choiceGroup(page, field) {
  const cards = page.locator(".trpg-choice-cards button.trpg-object-choice:visible");
  assert.equal(await cards.count(), 3, "Only the current group of three illustrated choices is shown");
  const tests = await cards.evaluateAll(nodes => nodes.map(n => n.dataset.test));
  assert(tests.every(test => test.startsWith("trpg-plan-" + field + "-")), "The choice group follows the active preparation step");
  await page.waitForFunction(() => [...document.querySelectorAll(".trpg-choice-cards button.trpg-object-choice")]
    .filter(n => n.checkVisibility({ opacityProperty: true, visibilityProperty: true })).every(card =>
      [card, ...card.querySelectorAll("*")].some(n => n.tagName === "IMG" ? n.complete && n.naturalWidth > 0
        : getComputedStyle(n).backgroundImage.includes("url("))));
  await choiceArtwork(page);
  await cinematicScene(page);
}
async function choiceArtwork(page) {
  await page.evaluate(async () => {
    const urls = new Set([...document.querySelectorAll(".trpg-object-choice, .trpg-object-choice *")]
      .flatMap(n => [...getComputedStyle(n).backgroundImage.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(match => match[1])));
    await Promise.all([...urls].map(src => { const image = new Image(); image.src = src; return image.decode(); }));
  });
}
async function choiceDetails(page) {
  await page.mouse.move(2, 2);
  await page.locator(".trpg-root").focus();
  const details = page.locator(".trpg-choice-cards .trpg-object-detail");
  const visible = () => details.evaluateAll(nodes => nodes.filter(n =>
    n.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && Number(getComputedStyle(n).opacity) > .95).length);
  assert.equal(await visible(), 3, "All illustrated choices are readable before focus");
  await page.keyboard.press("Tab");
  const card = page.locator(".trpg-object-choice:visible").first();
  await card.focus();
  assert.equal(await visible(), 3, "Focusing a choice does not hide the other descriptions");
  assert(await card.evaluate(n => n === document.activeElement && getComputedStyle(n).outlineStyle !== "none"),
    "Keyboard focus outlines the entire choice");
  assert((await card.getAttribute("aria-label")).includes(await card.locator(".trpg-object-detail").textContent()),
    "The focused illustrated choice exposes its description visually and accessibly");
  await fits(page);
}
async function choosePlan(page, fields) {
  for (const [field, value] of Object.entries(fields)) {
    await choiceGroup(page, field);
    await hit(page, `trpg-plan-${field}-${value}`);
  }
  await fits(page);
}
async function ordinary(page, keyboard) {
  await begin(page, { keyboard });
  const budget = await control(page, "trpg-investigation").textContent();
  assert.match(budget, /手がかり\s*0\s*\/\s*3/);
  await hotspots(page, keyboard);
  await compare(page, 0);
  assert.equal(await control(page, "trpg-interpret").count(), 0, "The next action appears when three clues have been discovered");
  await savePortrait(page, { path: path.join(artifacts, keyboard ? "ordinary-exploration-pc.png" : "ordinary-exploration-touch.png") });
  for (const id of ["menu", "window", "counter"]) await inspect(page, id, { focus: keyboard });
  assert(await control(page, "trpg-interpret").isEnabled());
  assert.match(await control(page, "trpg-investigation").textContent(), /手がかり 3\/3.*見立て/);
  assert.equal(await page.locator(".trpg-spot:not(.checked):disabled").count(), 3);
  assert.equal(await page.locator(".trpg-spot.checked:enabled").count(), 3);
  await page.keyboard.press("Tab");
  const counter = await revealTrpgSpot(page, '[data-test="trpg-spot-counter"]');
  await counter.focus();
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('[data-test="trpg-spot-counter"] span')).opacity) > .95);
  assert(await page.evaluate(() => {
    const action = document.querySelector('[data-test="trpg-interpret"]').getBoundingClientRect();
    return [...document.querySelectorAll(".trpg-spot, [data-test='trpg-spot-counter'] span")].every(n => {
      const r = n.getBoundingClientRect();
      return Math.min(action.right, r.right) <= Math.max(action.left, r.left)
        || Math.min(action.bottom, r.bottom) <= Math.max(action.top, r.top);
    });
  }), "The unlocked action cannot cover a hotspot or its focused label");
  await compare(page, 3, keyboard ? "ordinary-memo-comparison" : null);
  await hit(page, "trpg-interpret");
  await choiceArtwork(page);
  await fits(page);
  if (keyboard) await savePortrait(page, { path: path.join(artifacts, "ordinary-hypothesis-pc.png") });
  await hit(page, "trpg-hypothesis-quiet");
  await dialogue(page);
  assert.equal((await state(page)).phase, "twist");
  await fits(page);
  await twistStep(page);
  await currentStep(page);
  await compare(page, 3);
  await choiceGroup(page, "aroma");
  if (keyboard) await choiceDetails(page);
  if (keyboard) await savePortrait(page, { path: path.join(artifacts, "ordinary-aroma-choice-pc.png") });
  if (keyboard) {
    await control(page, "trpg-plan-aroma-tea").focus();
    await page.keyboard.down("Enter");
    assert.equal((await state(page)).plan.aroma, "tea");
    await page.keyboard.down("Enter");
    assert.equal((await state(page)).plan.seat, null, "Holding Enter cannot choose the next group automatically");
    await page.keyboard.up("Enter");
    await choosePlan(page, { seat: "window" });
  } else await choosePlan(page, { aroma: "tea", seat: "window" });
  await hit(page, "trpg-choice-tab-aroma");
  await choiceGroup(page, "aroma");
  assert.equal(await control(page, "trpg-plan-aroma-tea").getAttribute("aria-pressed"), "true",
    "Returning to an earlier choice retains its selection");
  assert.equal((await state(page)).plan.seat, "window", "Returning to the aroma keeps the seat selection");
  await hit(page, "trpg-choice-tab-seat");
  await choiceGroup(page, "seat");
  assert.equal(await control(page, "trpg-plan-seat-window").getAttribute("aria-pressed"), "true");
  const summary = await control(page, "trpg-plan-summary").textContent();
  assert.match(summary, /穏やかな紅茶/);
  assert.match(summary, /雨を眺める窓辺/);
  await savePortrait(page, { path: path.join(artifacts, keyboard ? "ordinary-plan-pc.png" : "ordinary-plan-touch.png") });
  await hit(page, "trpg-prepare-open");
  await declare(page);
  await closedDetails(page);
  if (await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    // 劇場を出せない時（動きを減らす設定）は、今までどおり窓の助力のチェックで選ぶ
    const aid = await control(page, "trpg-support-adam").evaluate(n => n.closest("label")?.textContent || n.getAttribute("aria-label"));
    assert.match(aid, /[+＋]\s*7/);
    assert.match(aid, /札\s*1/);
    assert(await control(page, "trpg-support-adam").isEnabled(), "Support remains usable without opening the probability details");
    await forecast(page);
    await control(page, "trpg-support-adam").focus();
    await page.keyboard.press("Space");
    assert(await control(page, "trpg-support-adam").isChecked(), "Space still operates the support checkbox");
    await forecast(page, true);
    await roll(page);
  } else {
    // スキルは劇場の中で選ぶ（2026-11-27 オーナー決定）: 窓に助力の札は無く、振ると劇場の幕の上で「スキルを使う？」。
    // 札には ＋7・連携札1枚と、窓の見通しと同じ計算の見込み（使わない時 → 使った時）。札はキーでも押せる（Space）。
    assert.equal(await control(page, "trpg-support-adam").count(), 0, "The aid is chosen in the show, not in the window");
    if (keyboard) await savePortrait(page, { path: path.join(artifacts, "ordinary-roll-stage-pc.png") });
    await forecast(page);
    const aidOdds = await aidOddsOf(page);
    await roll(page, { support: "adam", aidOdds, keyboard });
  }
  assert.equal((await state(page)).pending.bonus, await declaredBase(page) + 7 + (await state(page)).pending.momentum * 4, "The aid adds +7 to the roll");
  await settle(page);
  await currentStep(page);
  await compare(page, 3);
  await choosePlan(page, { approach: "quiet" });
  assert.match(await control(page, "trpg-plan-summary").textContent(), /声を添えて/);
  await hit(page, "trpg-serve-open");
  await declare(page);
  await closedDetails(page);
  await roll(page);
  await settle(page);
  assert.equal((await state(page)).phase, "ending");
  assert.equal(await control(page, "trpg-ending-title").textContent(), "雨音のある一台");
  await hit(page, "trpg-recap");
  await recapFits(page);
  const recap = await page.locator(".trpg-modal-body").textContent();
  assert.match(recap, /穏やかな紅茶/);
  assert.match(recap, /目を止めた紅茶/);
  await savePortrait(page, { path: path.join(artifacts, keyboard ? "ordinary-recap-pc.png" : "ordinary-recap-touch.png") });
  const readable = page.locator('.trpg-modal-body[role="region"][tabindex="0"]');
  assert.equal(await readable.count(), 1, "The recap offers a focusable reading region");
  assert.match(await readable.getAttribute("aria-label"), /内容/);
  if (await readable.evaluate(n => n.scrollHeight > n.clientHeight + 1)) {
    await readable.focus();
    await page.keyboard.press("End");
    await page.waitForFunction(() => document.querySelector(".trpg-modal-body").scrollTop > 0);
    assert(await readable.evaluate(n => n.scrollTop > 0), "Keyboard readers can scroll to the rest of the recap");
  }
  await page.keyboard.press("Escape");
  assert.equal((await state(page)).checks.length, 4, "listen, twist, preparation and serving");
  await fits(page);
}
async function shark(page, correct) {
  await begin(page);
  const budget = await control(page, "trpg-investigation").textContent();
  assert.match(budget, /0\s*\/\s*3/);
  assert.match(budget, /調査.*3.*箇所/);
  assert.match(budget, /危機[+＋]\s*1/);
  for (const id of ["radio", "leaves", "fan"]) await inspect(page, id);
  const collected = await state(page);
  assert.equal(collected.clues.length, 3);
  assert(await control(page, "trpg-spot-rope").isDisabled(), "The third investigation spends the remaining budget");
  await inspect(page, "radio");
  assert.equal((await state(page)).pressure, collected.pressure, "Rereading a clue spends no pressure");
  await compare(page, 3);
  await savePortrait(page, { path: path.join(artifacts, correct ? "shark-exploration-pc.png" : "shark-exploration-alternate.png") });
  await hit(page, "trpg-interpret");
  await hit(page, "trpg-hypothesis-scent");
  await dialogue(page);
  await twistStep(page);
  await choosePlan(page, { tool: "citrus", route: "pier" });
  await hit(page, "trpg-prepare-open");
  const card = page.locator("button.trpg-approach").first();
  const plain = card.locator('[data-test="trpg-choice-success"]');
  const insight = card.locator('[data-test="trpg-choice-insight"]');
  assert(await plain.isVisible() && await insight.isVisible(), "Both chances are visible before declaring");
  const shown = [await plain.innerText(), await insight.innerText()];
  await declare(page);
  await closedDetails(page);
  await forecast(page, false, true);
  const preview = (await control(page, "trpg-forecast").textContent()).replace(/\s+/g, " ").trim();
  if (correct) sharkForecast = preview;
  else assert.equal(preview, sharkForecast, "The forecast cannot reveal whether the chosen hypothesis matches the hidden profile");
  // スキルは劇場の中で選ぶ（2026-11-27 オーナー決定）。見込みは窓の見通しと同じ計算で、見立ての正誤が分からない分の幅（〜）も同じ
  assert.equal(await control(page, "trpg-support-hiyori").count(), 0, "The aid is chosen in the show, not in the window");
  await roll(page, { support: "hiyori", aidOdds: await aidOddsOf(page, true) });
  const result = (await state(page)).pending;
  // The aid card was selected after declaring. Compare the declaration as it was offered.
  const unaided = result.bonus - 7;
  let successes = 0, mixes = 0;
  for (let a = 1; a <= 20; a++) for (let b = 1; b <= 20; b++) {
    if (a === 20 || b === 20 || a + b + unaided >= 30) successes++; else if (a + b + unaided >= 19) mixes++;
  }
  const percent = Math.min(100, Math.round(successes / 4) + Math.round(mixes / 4)) + "%";
  assert.equal(correct ? shown[1] : shown[0], (correct ? "的中時 約" : "成功＋ひと手間 約") + percent);
  assert.equal((await state(page)).pending.bonus, (correct ? 15 : 10) + (await state(page)).pending.momentum * 4,
    "The actual insight bonus is applied only when its hypothesis matches");
  await settle(page);
  if (correct) {
    await choosePlan(page, { finale: "lure" });
    await hit(page, "trpg-serve-open");
    await declare(page);
    await closedDetails(page);
    await roll(page);
    await settle(page);
    assert.equal((await state(page)).phase, "ending");
    await hit(page, "trpg-recap");
    // Listen, the twist, preparation and the escape: four rolls in the recap.
    await recapFits(page);
    await page.keyboard.press("Escape");
  }
  await fits(page);
}
async function run(label, params, options, body) {
  if (group && !label.startsWith(group)) return;
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, ...options });
  await context.addInitScript(() => {
    const get = Storage.prototype.getItem;
    localStorage.setItem("suien_remake_save", '{"sentinel":"existing-save"}');
    localStorage.setItem("suien_remake_slot1", "existing-manual-save");
    sessionStorage.setItem("trpg-experience-sentinel", "existing-session");
    window.__storageTouches = [];
    window.__originalStorageGet = get;
    for (const key of ["getItem", "setItem", "removeItem", "clear"]) {
      const original = Storage.prototype[key];
      Storage.prototype[key] = function(...args) { window.__storageTouches.push([key, ...args]); return original.apply(this, args); };
    }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  const url = new URL(base);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  try {
    await page.goto(url.href);
    await page.waitForFunction(() => window.__trpg?.ready === true);
    await settledPreview(page);
    await body(page);
    assert.deepEqual(errors, []);
    const storage = await page.evaluate(() => ({ touches: window.__storageTouches,
      save: window.__originalStorageGet.call(localStorage, "suien_remake_save"),
      manual: window.__originalStorageGet.call(localStorage, "suien_remake_slot1"),
      session: window.__originalStorageGet.call(sessionStorage, "trpg-experience-sentinel") }));
    assert.deepEqual(storage, { touches: [], save: '{"sentinel":"existing-save"}', manual: "existing-manual-save", session: "existing-session" });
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
  await run("ordinary-keyboard-pc", { seed: "9", traveler: "quiet" }, {}, page => ordinary(page, true));
  await run("ordinary-touch-reduced-motion", { seed: "9", traveler: "quiet" }, {
    viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, reducedMotion: "reduce",
  }, page => ordinary(page, false));
  await run("shark-insight-correct", { scenario: "shark-last-order", seed: "9", traveler: "scent" }, {}, page => shark(page, true));
  await run("shark-insight-hidden", { scenario: "shark-last-order", seed: "9", traveler: "vibration" }, {}, page => shark(page, false));
  for (const [label, scenario] of [["ordinary", "ordinary-cup"], ["shark", "shark-last-order"]])
    await run(label + "-portrait-roll-resources-and-paused-effects", { scenario, seed: "9" }, { hasTouch: true }, async page => {
      await startTrpgStory(page); await dialogue(page); await declare(page);
      await page.setViewportSize({ width: 320, height: 568 });
      await settledPreview(page);
      const reachable = test => control(page, test).evaluate(n => { const r = n.getBoundingClientRect(), h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.x >= 0 && r.right <= innerWidth + 1 && r.y >= 0 && r.bottom <= innerHeight + 1 && !!h && n.contains(h); });
      await hit(page, "trpg-roll");
      // 振り直せる出目は、劇場を閉じずに劇場の中で「振り直す？」（2026-11-27 オーナー決定）。縦持ちの画面でも札は見えて押せる
      await control(page, "trpg-show-keep").waitFor({ timeout: 20000 });
      const rerolls = await assertTrpgRerolls(page);
      assert.match(await page.locator(".trpg-roll-context").textContent(), /判定 0\/4 · 連携札 2\/2/);
      for (const test of [...rerolls, "trpg-show-keep"]) assert(await reachable(test), "Portrait roll control must remain visible and clickable: " + test);
      await hit(page, rerolls[0]);
      await page.waitForFunction(() => document.querySelector('[data-test="trpg-settle"]') && !document.querySelector(".trpg-roll-show"), null, { timeout: 20000 });
      const model = await state(page);
      assert.equal(model.pending.rerolled, true);
      assert.match(await page.locator(".trpg-roll-context").textContent(), /連携札 1\/2/);
      assert.equal(await page.locator(".trpg-dice-total > strong").textContent(), "合計 " + (model.pending.dice[0] + model.pending.dice[1] + model.pending.bonus));
      await page.evaluate(() => {
        Object.defineProperty(document, "hidden", { configurable: true, value: true });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      // CSSの一時停止が反映される次フレームを待ってから停止時刻を比較する。
      // Web Animationsのready待ちだけを追加し、100msの凍結・状態不変assertは維持。
      await page.locator(".trpg-roll-fx").evaluate(n => Promise.all(n.getAnimations({ subtree: true }).map(a => a.ready)));
      const times = await page.locator(".trpg-roll-fx").evaluate(n => n.getAnimations({ subtree: true }).map(a => a.currentTime));
      await page.waitForTimeout(100);
      assert.deepEqual(await page.locator(".trpg-roll-fx").evaluate(n => n.getAnimations({ subtree: true }).map(a => a.currentTime)), times);
      assert.deepEqual(await state(page), model, "Pausing presentation cannot change the roll or resources");
      await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event("visibilitychange")); });
      await control(page, "trpg-settle").scrollIntoViewIfNeeded();
      assert(await reachable("trpg-settle"), "Portrait roll control must remain visible and clickable: trpg-settle");
      assert.equal(await page.locator('[data-test^="trpg-show-"], button[data-test^="trpg-reroll-"]').count(), 0, "The spent reroll is not offered again");
    });
} finally {
  await browser.close();
  fs.writeFileSync(path.join(artifacts, "results.json"), JSON.stringify(results, null, 2) + "\n");
}
assert.equal(results.filter(r => r.status === "failed").length, 0, "TRPG experience browser cases failed");

