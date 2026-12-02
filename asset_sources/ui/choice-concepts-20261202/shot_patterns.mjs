// #4604: 選択パートの見た目案を、本編の縦画面の実画面（第1章 ch1_reviewer_cameo の2択）で撮る（撮り直し用）。
// 先に `python3 remake/tools/serve_preview.py --port 8123` を起動し、リポジトリのルートで:
//   node asset_sources/ui/choice-concepts-20261202/shot_patterns.mjs asset_sources/ui/choice-concepts-20261202 <出力先> current a-washi b-gold c-band d-lavender
// <name>.css を本編の画面に足して撮る（current は足さない）。390×844・2倍で、全体と選択パートの寄り（<name>-close.png）を書き出す。
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const [cssDir, outDir, ...names] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
page.on("pageerror", (e) => console.error("pageerror", e.message));
await page.goto("http://127.0.0.1:8123/remake/?look=vertical");
await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title", null, { timeout: 60000 });
await page.evaluate(async () => {
  const vn = await import("./js/vn/engine.js"); vn.vnTest.turbo = false; vn.vnTest.choose = null;
  const core = await import("./js/core/state.js");
  Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
  const s = core.newGame(); Object.assign(s, { phase: "daily", chapter: 1, day: 4, slot: 0 });
  (await import("./js/chapters/ch1.js")).setupHooks();
  const ui = await import("./js/core/ui.js");
  ui.clearScreen();
  const { assetUrl } = await import("./js/core/data.js");
  await ui.setBg(assetUrl("res://assets/backgrounds/bg_tonari_inside.png"));
  window.sceneRun = vn.play("ch1_reviewer_cameo", { bg: "res://assets/backgrounds/bg_tonari_inside.png" });
});
await page.waitForFunction(() => window.__verticalLook?.scene?.() === "vn", null, { timeout: 20000 });
for (let i = 0; i < 30 && !(await page.locator(".vt-choice").count()); i++) {
  await page.waitForFunction(() => document.querySelector("#vn .vn-next")?.classList.contains("show") || document.querySelector("#vn .vn-choices.show"), null, { timeout: 15000 });
  if (await page.locator(".vt-choice").count()) break;
  await page.locator('[data-test="vt-a"]').tap();
  await page.waitForTimeout(150);
}
await page.waitForTimeout(900);
for (const name of names) {
  const css = name === "current" ? "" : fs.readFileSync(path.join(cssDir, `${name}.css`), "utf8");
  await page.evaluate((css) => {
    let tag = document.getElementById("pattern-css");
    if (!tag) { tag = document.createElement("style"); tag.id = "pattern-css"; document.head.append(tag); }
    tag.textContent = css;
    // 出てくる動きを止めて、落ち着いた姿で撮る
    for (const node of document.querySelectorAll(".vt-choice, .vt-prompt")) node.style.animation = "none";
  }, css);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  const box = await page.locator(".vt-telop").boundingBox();
  // 選択パートの寄り（テロップの上から操作の段まで）
  await page.screenshot({ path: path.join(outDir, `${name}-close.png`), clip: { x: 0, y: Math.max(0, box.y - 24), width: 390, height: Math.min(844 - Math.max(0, box.y - 24), box.height + 48) } });
  console.log(name, JSON.stringify(box));
}
await browser.close();
