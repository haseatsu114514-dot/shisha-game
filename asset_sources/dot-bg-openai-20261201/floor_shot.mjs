// #4484 店番（バイト接客）を縦画面で開き、5卓すべてに客が座った所を撮る。背景の差し替え（通信だけ）にも対応。
// 使い方: node floor_shot.mjs <出力png> [差し替えの webp（bg_tonari_inside_day の代わり）]
// 事前に python3 remake/tools/serve_preview.py --port 8123
import { createRequire } from "node:module";
import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const [out, swap = ""] = process.argv.slice(2);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
const page = await ctx.newPage();
// LFS の実体が無い（ポインタのまま配信された）画像を記録する。撮影結果に絵の抜けがあるかの確認用
const pointerImages = new Set();
page.on("response", async (res) => {
  if (res.request().resourceType() !== "image") return;
  const body = await res.body().catch(() => null);
  if (body && body.length < 300 && body.slice(0, 7).toString() === "version") pointerImages.add(res.url().replace(/^.*\/remake\//, ""));
});
if (swap) {
  const body = fs.readFileSync(swap);
  await page.route("**/backgrounds/dot/bg_tonari_inside_day.webp*", (route) => route.fulfill({ body, contentType: "image/webp" }));
}
if (process.env.STAGE_JS) {
  const body = fs.readFileSync(process.env.STAGE_JS);
  await page.route("**/js/daily/tonari-floor-stage.js*", (route) => route.fulfill({ body, contentType: "text/javascript" }));
}
await page.goto("http://127.0.0.1:8123/remake/?look=vertical", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title", null, { timeout: 60000 });
await page.evaluate(async () => {
  const core = await import("./js/core/state.js");
  core.newGame();
  const state = core.state;
  const { bgUrl } = await import("./js/core/data.js");
  const { floorTest, runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
  Object.assign(state, { chapter: 2, day: 4 });
  floorTest.manual = true;
  void runTonariFloor({ seed: 7, chapter: 2, art: bgUrl("res://assets/backgrounds/bg_tonari_inside.png", "day") });
});
await page.waitForFunction(() => document.getElementById("stage").dataset.portraitScene === "floor"
  && getComputedStyle(document.getElementById("rotate-hint")).display === "none", null, { timeout: 30000 });
await page.locator('[data-test="tonari-floor-option-start"]').tap();
// 最初の5人の到着を今にそろえ、5卓すべてに座らせる（撮影用。進行の規則は変えない）
const seated = await page.evaluate(async () => {
  const { floorTest } = await import("./js/daily/tonari-floor-view.js");
  const s = floorTest.api.state();
  Object.values(s.guests).slice(0, 5).forEach((guest) => { guest.arrive = s.t + 1; });
  floorTest.api.tick(3);
  return [...document.querySelectorAll(".tf-spot")].filter((spot) => spot.dataset.phase && spot.dataset.phase !== "empty").length;
});
// 開店の帯と札の出る動きが終わるまで待つ
await page.waitForFunction(() => document.querySelector(".tonari-floor")?.dataset.band === "false" && !document.querySelector(".tf-pop"), null, { timeout: 30000 })
  .catch(async () => { await page.evaluate(async () => { const { floorTest } = await import("./js/daily/tonari-floor-view.js"); floorTest.api.tick(2); }); });
await page.waitForTimeout(800);
console.log("seated:", seated, await page.evaluate(() => [...document.querySelectorAll(".tf-spot")].map((s) => `${s.dataset.id}:${s.dataset.phase}`).join(" ")));
if (process.env.DUMP) console.log(JSON.stringify(await page.evaluate(() => {
  const r = (n) => { if (!n) return null; const b = n.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height), getComputedStyle(n).visibility, getComputedStyle(n).display]; };
  return { stage: r(document.querySelector(".tf-stage")), band: document.querySelector(".tonari-floor")?.dataset.band, pop: !!document.querySelector(".tf-pop"),
    spots: [...document.querySelectorAll(".tf-spot")].map((s) => ({ id: s.dataset.id, spot: r(s), bubble: r(s.querySelector(".tf-bubble")), seat: r(s.querySelector(".tf-seat")), plate: r(s.querySelector(".tf-plate")) })) };
})));
await page.screenshot({ path: out });
if (pointerImages.size) console.log("LFS pointer images:\n" + [...pointerImages].join("\n"));
await browser.close();
