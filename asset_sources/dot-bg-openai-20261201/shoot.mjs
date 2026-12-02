// #4484 試作の背景を、本編の縦画面（?look=vertical）の会話に当てて撮る。採用済みのファイルは書き換えず、通信だけ差し替える。
// 使い方: node shoot.mjs <背景名 bg_xxx> <差し替えの webp（空なら現行のまま）> <出力png> [話者ID[:表情]（none で地の文だけ）] [2人目の話者ID]
// LANDSCAPE=1 で PC の横画面。SLOT=1 で夜（時間帯の枠）、WAIT_MS で撮るまでの待ち、SECOND=<ms> でその後にもう1枚（_later.png）。
// BEFORE_DIR=<dir> を付けると、縦画面の talk.js と look-vertical.css をその dir の版（直す前）に差し替えて撮る（前後の比較用）。
// 事前に python3 remake/tools/serve_preview.py --port 8123
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import fs from "node:fs";

const [bgName, swap, out, whoArg = "sumi", who2 = ""] = process.argv.slice(2);
const [who, face = "normal"] = whoArg.split(":");
const browser = await chromium.launch();
const wide = process.env.LANDSCAPE === "1"; // PC の横画面（1280×720）で撮る
const ctx = await browser.newContext(wide ? { viewport: { width: 1280, height: 720 } } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const broken = new Set();
page.on("requestfinished", async (req) => {
  if (req.resourceType() !== "image") return;
  const res = await req.response();
  const type = res?.headers()["content-type"] || "";
  if (type.startsWith("text") || (await res?.body().catch(() => Buffer.alloc(0)))?.slice(0, 7).toString() === "version") broken.add(req.url());
});
if (process.env.BEFORE_DIR) {
  for (const [pattern, file, type] of [["**/js/looks/vertical/talk.js*", "talk.js", "text/javascript"], ["**/css/look-vertical.css*", "look-vertical.css", "text/css"]]) {
    const body = fs.readFileSync(`${process.env.BEFORE_DIR}/${file}`);
    await page.route(pattern, (route) => route.fulfill({ body, contentType: type }));
  }
}
if (swap) {
  const body = fs.readFileSync(swap);
  await page.route(`**/backgrounds/dot/${bgName}.webp*`, (route) => route.fulfill({ body, contentType: "image/webp" }));
}
await page.goto(`http://127.0.0.1:8123/remake/?${wide ? "" : "look=vertical"}${process.env.SLOT ? `&slot=${process.env.SLOT}` : ""}`, { waitUntil: "domcontentloaded" });
await page.waitForFunction((wide) => window.__remake?.DB?.dialogues && (wide || window.__verticalLook), wide, { timeout: 60000 });
await page.waitForTimeout(1500);
await page.evaluate(async ({ bgName, who, who2, face }) => {
  const core = await import("./js/core/state.js");
  const { play } = await import("./js/vn/engine.js");
  core.newGame();
  Object.assign(core.state, { phase: "daily", day: 12, slot: Number(new URLSearchParams(location.search).get("slot") || 0) });
  for (const id of ["sumi", "tsumugi", "naru", "minto", "adam", "rio", "ageha", "samechan"]) core.state.met[id] = true;
  document.getElementById("screen").replaceChildren();
  const lines = [];
  if (who === "none") {
    // 地の文だけ（立ち絵なし）で、背景がそのまま見える状態
    lines.push({ speaker: "", face: "", text: "背景の見え方の確認（地の文・立ち絵なし）。" });
    lines.push({ speaker: "", face: "", text: "二行目。" });
  } else {
    if (who2) lines.push({ speaker: who2, face: "normal", text: "（背景の見え方の確認）" });
    lines.push({ speaker: who, face, text: "背景の見え方の確認です。立ち絵と会話の帯を重ねています。" });
    lines.push({ speaker: who, face, text: "二行目。" });
  }
  void play({ dialogue_id: "dev_bg_check", metadata: {}, lines }, { bg: `res://assets/backgrounds/${bgName}.png` });
}, { bgName, who, who2, face });
await page.waitForTimeout(who2 ? 1200 : 0);
if (who2) { await page.mouse.click(195, 300); }
await page.waitForTimeout(Number(process.env.WAIT_MS || 3500));
await page.screenshot({ path: out });
if (process.env.SECOND) { await page.waitForTimeout(Number(process.env.SECOND)); await page.screenshot({ path: out.replace(/\.png$/, "_later.png") }); }
const bgUrl = await page.evaluate(() => getComputedStyle(document.querySelector(".vt-bgimg") || document.body).backgroundImage);
console.log("bg:", bgUrl.slice(0, 160));
if (broken.size) console.log("LFS pointer images:", [...broken].map((u) => u.replace(/^.*\/remake\//, "")).join("\n"));
await browser.close();
