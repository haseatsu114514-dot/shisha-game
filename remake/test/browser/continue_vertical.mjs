// 本編の縦画面で、同じ CONTINUE の文字・時計・ボタンが回転、一時停止、各分岐をまたいで残ること。
import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { ENCORE_CUE_SECONDS } from "../../js/chapters/continue-context.js";

const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.env.BASE_URL || "http://127.0.0.1:8123/remake/";
const browser = await chromium.launch({ headless: true,
  ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}) });
const tall = { width: 390, height: 844 };
const page = await browser.newPage({ viewport: tall, hasTouch: true, isMobile: true });
const errors = [];
page.on("pageerror", e => errors.push(e.message));
const shot = async name => {
  if (!process.env.ARTIFACT_DIR) return;
  await mkdir(process.env.ARTIFACT_DIR, { recursive: true });
  await savePortrait(page, { path: path.join(process.env.ARTIFACT_DIR, `after-vertical-${name}.png`) });
};
const go = page.locator(".gameover");
const count = () => go.locator(".go-count").textContent();

async function mount(options) {
  await page.evaluate(async options => {
    const { buildGameOver } = await import("./js/chapters/gameover.js");
    const { showScreen } = await import("./js/core/ui.js");
    document.querySelector(".gameover")?.cleanupContinue();
    window.continueCalls = [];
    showScreen("end", buildGameOver({ variant: 0, soundEffects: false, ...options,
      onRetry: level => window.continueCalls.push(["retry", level]),
      onTitle: () => window.continueCalls.push(["title"]) }));
  }, options);
  await page.clock.runFor(450);
  assert.equal(await page.evaluate(() => window.__verticalLook?.scene()), "continue");
  assert.equal(await go.getAttribute("data-paused"), "false");
  assert.equal(await go.getAttribute("data-encore"), "light");
}

// 絵の余白・ポーズが表情ごとに異なるため、画像の中心ではなく顔の中心を実寸で測る。
async function checkComposition(index, seconds) {
  const m = await go.evaluate(async root => {
    const { portraitInfo } = await import("./js/core/data.js");
    const { continueFraming } = await import("./js/chapters/continue-view.js");
    const { speaker, emotion, portraitStyle } = root.dataset;
    const image = root.querySelector(".go-sumi-img");
    await image.decode();
    const face = continueFraming(portraitInfo(speaker, emotion, portraitStyle));
    const art = image.getBoundingClientRect();
    const bounds = selector => root.querySelector(selector).getBoundingClientRect().toJSON();
    const caption = root.querySelector(".go-speech-text");
    return { speaker, emotion, count: root.querySelector(".go-count").textContent,
      cue: root.dataset.cue, last: root.dataset.lastCue, accent: root.dataset.accent,
      text: caption.textContent, lines: caption.offsetHeight / parseFloat(getComputedStyle(caption).lineHeight),
      speech: bounds(".go-speech-text"),
      x: art.x + face.cx * art.width, y: art.y + (face.top + face.size / 2) * art.height,
      title: bounds(".encore-logo"), dialogue: bounds(".go-dialogue"),
      retry: bounds(".go-retry"), quit: bounds(".go-quit") };
  });
  const { width, height } = page.viewportSize();
  assert.equal(m.cue, String(index));
  assert.equal(m.last, String(index === 13));
  assert.equal(m.count, String(20 - Math.floor(seconds)));
  assert.equal(m.accent, String([5, 10, 15].includes(seconds)));
  assert(m.text && m.lines <= 2.05 && m.speech.top >= m.dialogue.top && m.speech.bottom <= m.dialogue.bottom
    && m.speech.left >= m.dialogue.left && m.speech.right <= m.dialogue.right, JSON.stringify(m));
  assert(Math.abs(m.x - width / 2) <= 1, JSON.stringify(m));
  assert(m.title.height > 0 && m.title.bottom < m.y && m.y < m.dialogue.top, JSON.stringify(m));
  assert(m.dialogue.bottom <= m.retry.top && m.retry.bottom <= m.quit.top, JSON.stringify(m));
  for (const box of [m.retry, m.quit]) {
    assert(box.height >= 44 && box.width >= 44 && box.left >= -1 && box.right <= width + 1
      && box.bottom <= height + 1, JSON.stringify(m));
  }
}

async function tap(selector) {
  const target = go.locator(selector);
  const { x, y, width, height } = await target.boundingBox();
  assert(width >= 44 && height >= 44 && y >= 0 && y + height <= page.viewportSize().height + 1,
    JSON.stringify({ selector, x, y, width, height }));
  assert(await target.evaluate(el => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }), selector);
  await page.touchscreen.tap(x + width / 2, y + height / 2);
}

try {
  await page.goto(new URL("?look=vertical", base).href);
  await page.locator('[data-test="vt-title-menu"]').waitFor({ timeout: 30000 });
  // タイトルの実ボタンから、保存位置・ロード漫画・縦の煙を一緒に通す。
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    Object.assign(core.newGame(), { chapter: 1, phase: "cleared", day: 7 });
    core.save();
    localStorage.setItem("suien_loading_comics", "always");
    (await import("./js/scenes/title.js")).showTitle();
  });
  await page.locator('[data-test="vt-title-continue"]:enabled .vt-tt-en').tap();
  await page.locator(".vt-resume-smoke .wipe-smoke").waitFor();
  await page.locator('.loading-gate.is-viewport.is-ready .loading-proceed[aria-hidden="false"]').tap();
  await page.waitForFunction(() => window.__verticalLook?.scene() === "chapterClear");
  await page.locator('[data-test="end-chapter2"]:enabled').tap({ trial: true });
  assert.equal(await page.evaluate(() => window.__remake.state.day), 7);
  await page.locator(".vt-resume-smoke:empty").waitFor({ state: "attached" });

  await page.clock.install({ time: new Date("2026-11-28T01:00:00Z") });
  await page.clock.pauseAt(new Date("2026-11-28T01:00:01Z"));

  // 以前の比較用保存値があっても縦画面には灯火を使う。
  await page.evaluate(() => localStorage.setItem("suien_continue_look", "ember"));
  await mount({ context: { lossOrdinal: 1 } });
  await page.evaluate(() => localStorage.removeItem("suien_continue_look"));
  await page.clock.runFor(4800);
  assert.equal(await go.locator("mark.go-on").allTextContents().then(a => a.join("")), "ちょっと待て");
  await shot("loss-emphasis");
  const cue = await go.getAttribute("data-cue");
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.clock.runFor(150);
  assert.equal(await page.locator("html[data-vt-continue]").count(), 1);
  assert(await page.locator('html[data-rotate-guard="true"] #rotate-hint').isVisible());
  assert.equal(await go.getAttribute("data-paused"), "true");
  assert.equal(await go.getAttribute("data-cue"), cue);
  await page.setViewportSize(tall);
  await page.clock.runFor(550); // 縦の外枠が回転案内を閉じて、時計が再開してから進める。
  assert.equal(await go.getAttribute("data-paused"), "false");
  await page.clock.fastForward(16000);
  await page.clock.runFor(150);
  assert.equal(await count(), "0");
  assert.equal(await go.getAttribute("data-phase"), "gameover");
  await page.clock.runFor(2500);
  assert.deepEqual(await page.evaluate(() => window.continueCalls), [["title"]]);

  await mount({ context: { lossOrdinal: 1 } });
  assert.equal(await go.getAttribute("data-time-limit"), "20");
  assert.equal(await go.locator(".go-limit-note").count(), 0);
  await tap(".go-quit");
  await page.clock.runFor(720);
  await shot("loss-quit");
  await page.clock.runFor(3600);
  assert.deepEqual(await page.evaluate(() => window.continueCalls), [["title"]]);

  await mount({ opponent: "なる", context: { lossOrdinal: 1 } });
  assert.match(await go.locator(".go-time-announcement").textContent(), /20秒以内に選択。時間切れで相手選択/);
  await page.clock.fastForward(19000);
  assert.equal(await count(), "1");
  await page.clock.runFor(600);
  assert.equal(await count(), "0");
  assert.equal(await go.getAttribute("data-phase"), "gameover");
  await page.clock.runFor(2500);
  assert.deepEqual(await page.evaluate(() => window.continueCalls), [["title"]]);

  await mount({ context: { lossOrdinal: 2 } });
  await page.clock.fastForward(15600);
  await page.clock.runFor(100);
  assert(await go.evaluate(el => el.classList.contains("go-urgent")));
  await shot("loss-last-five");
  await page.clock.fastForward(4200);
  assert.equal(await go.getAttribute("data-phase"), "gameover");
  assert.equal(await count(), "0");
  assert.equal(await go.locator(".go-clock").isVisible(), false);
  await shot("loss-timeout");
  await page.clock.runFor(2500);
  assert.deepEqual(await page.evaluate(() => window.continueCalls), [["title"]]);

  await page.setViewportSize({ width: 320, height: 568 });
  await mount({ variant: "lover:tsumugi", difficulty: 2, context: { lossOrdinal: 3 }, reducedMotion: true });
  await tap(".go-retry");
  assert.equal(await go.getAttribute("data-phase"), "difficulty");
  const held = await count();
  await page.clock.fastForward(23000);
  assert.equal(await count(), held);
  await tap('[data-test="retry-assist-no"]');
  await page.clock.runFor(7200);
  assert.deepEqual(await page.evaluate(() => window.continueCalls), [["retry", 0]]);

  await page.setViewportSize(tall);
  await mount({ variant: 2, difficulty: 2, context: { lossOrdinal: 3 } });
  await tap(".go-retry");
  await shot("loss-difficulty");
  await tap('[data-test="retry-assist-yes"]');
  await page.clock.runFor(700);
  assert.equal(await go.getAttribute("data-effect"), "vote");
  assert(await go.locator(".go-approval").isVisible());
  await shot("loss-vote");
  await tap(".go-proceed");
  await page.clock.runFor(2600);
  assert.deepEqual(await page.evaluate(() => window.continueCalls), [["retry", 2]]);

  // 灯火の全14行と最後の寄り。動きを減らす設定で位置と改行を検査する。
  assert.deepEqual(ENCORE_CUE_SECONDS, [0, 1.3, 2.55, 3.8, 5, 6.8, 8.35, 10, 11.65, 13.35, 15, 16.3, 17.3, 18.3]);
  const lovers = await page.evaluate(async () => Object.keys((await import("./js/chapters/continue-lovers.js")).LOVER_CONTINUE_SCRIPTS));
  for (const viewport of [tall, { width: 320, height: 568 }]) {
    await page.setViewportSize(viewport);
    for (const variant of [0, 1, 2, ...lovers.map(id => `lover:${id}`)]) {
      await mount({ variant, reducedMotion: true, context: { chapter: 1, lossOrdinal: 2 } });
      let elapsed = 450; // mount で進めた分
      for (const [index, seconds] of ENCORE_CUE_SECONDS.entries()) {
        const target = Math.round(seconds * 1000) + 150;
        if (index) {
          await page.clock.fastForward(target - elapsed);
          elapsed = target;
        }
        await checkComposition(index, seconds);
      }
    }
  }
  assert.deepEqual(errors, []);
  console.log("PASS portrait CONTINUE: centered faces, save resume, emphasis, rotation, first-loss deadlines for main and VS, quit, timeout, difficulty, retry and 44px touch targets");
} finally {
  await browser.close();
}
