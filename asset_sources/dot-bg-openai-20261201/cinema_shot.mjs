// #4484 映画館の紙芝居を縦画面で通して撮る。上映の台本を本編のエンジンで再生し、台詞を1つずつ送りながら撮る。
// 使い方: node cinema_shot.mjs <上映の台本ID> <出力の接頭辞> [送る回数]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const [id, prefix, steps = "14"] = process.argv.slice(2);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.goto("http://127.0.0.1:8123/remake/?look=vertical", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title", null, { timeout: 60000 });
await page.evaluate(async (id) => {
  const core = await import("./js/core/state.js");
  const { play } = await import("./js/vn/engine.js");
  const { loadCinemaDialogue, DB } = await import("./js/core/data.js");
  const { CINEMA_FILMS } = await import("./js/core/cinema-discovery.js");
  core.newGame();
  Object.assign(core.state, { phase: "daily", chapter: 2, day: 4, slot: 0 });
  document.getElementById("screen").replaceChildren();
  await loadCinemaDialogue();
  const film = CINEMA_FILMS[DB.dialogues[id].metadata.cinema_film];
  void play(id, { bg: film.bg });
}, id);
await page.waitForTimeout(2500);
const log = [];
for (let i = 0; i < Number(steps); i++) {
  const info = await page.evaluate(() => ({
    scene: document.querySelector(".vt-bgimg g.cinema-screen")?.dataset.scene || "-",
    live: document.querySelector("#bg g.cinema-screen")?.dataset.scene || "-",
    text: (document.querySelector('[data-test="vt-text"]')?.textContent || "").slice(0, 30),
  }));
  log.push(`${i}: vt=${info.scene} live=${info.live} ${info.text}`);
  await page.screenshot({ path: `${prefix}_${String(i).padStart(2, "0")}.png` });
  await page.evaluate(async () => { const { advanceVn } = await import("./js/looks/vertical/talk.js"); advanceVn(); });
  await page.waitForTimeout(700);
  await page.evaluate(async () => { const { advanceVn } = await import("./js/looks/vertical/talk.js"); advanceVn(); }); // 文字送りの途中なら全文表示→次へ
  await page.waitForTimeout(1100);
}
console.log(log.join("\n"));
await browser.close();
