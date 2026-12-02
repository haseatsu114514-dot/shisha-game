// #4639 縦画面の店番の見栄えの点検: 場面ごと・画面の大きさごとに撮り、文字のはみ出しを洗い出す。
// 使い方: node floor_audit.mjs <出力フォルダ> [幅x高さ,...]   例: node floor_audit.mjs /tmp/out 390x844,375x667
// 事前に python3 remake/tools/serve_preview.py --port 8123
import { createRequire } from "node:module";
import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const [outDir, sizesArg = "390x844,375x667,360x740,430x932"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const SHOTS = ["intro", "live", "order", "care", "fever", "pause", "result", "result2", "coach"];
const venues = (process.env.VENUES || "tonari").split(",");

// はみ出しの検出（Shadow DOM の中）: 文字を持つ要素が、①自分の箱からあふれる（scroll > client）②切り抜く親の外へ出る ③画面の外へ出る
const AUDIT = () => {
  const root = document.querySelector('[data-test="vt-floor"]').shadowRoot;
  const phone = root.querySelector(".phone").getBoundingClientRect();
  const out = [];
  const label = (n) => `${n.tagName.toLowerCase()}${n.className && typeof n.className === "string" ? "." + n.className.trim().split(/\s+/).join(".") : ""}`;
  const path = (n) => { const parts = []; for (let x = n; x && x !== root && parts.length < 3; x = x.parentElement) parts.unshift(label(x)); return parts.join(" > "); };
  for (const n of root.querySelectorAll("*")) {
    const cs = getComputedStyle(n);
    if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0 || cs.clipPath === "inset(50%)") continue;
    const text = [...n.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent.trim()).join("");
    if (!text) continue;
    const r = n.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    // ① 文字が自分の箱からあふれる（はみ出しを隠していても、文字が切れている）
    if (n.scrollWidth > n.clientWidth + 1 && n.clientWidth > 0) out.push({ kind: "overflow-x", path: path(n), text, by: n.scrollWidth - n.clientWidth });
    if (n.scrollHeight > n.clientHeight + 4 && n.clientHeight > 0 && cs.overflowY !== "auto" && cs.overflowY !== "scroll") out.push({ kind: "overflow-y", path: path(n), text, by: n.scrollHeight - n.clientHeight });
    // ② 文字を囲む札・ボタン（祖先で枠を持つもの）の外へ出る
    for (let p = n.parentElement; p && p !== root; p = p.parentElement) {
      const ps = getComputedStyle(p);
      const framed = ps.borderTopWidth !== "0px" || ps.backgroundImage !== "none" || (ps.backgroundColor !== "rgba(0, 0, 0, 0)" && ps.backgroundColor !== "transparent");
      if (!framed || p.matches(".phone, .fl-body, .fl-deck, .fl-main, .fl-rows")) continue;
      const b = p.getBoundingClientRect();
      const over = Math.max(b.left - r.left, r.right - b.right, b.top - r.top, r.bottom - b.bottom);
      if (over > 1.5) out.push({ kind: "outside-frame", path: path(n), frame: label(p), text, by: Math.round(over) });
      break;
    }
    // ③ 画面の外
    if (r.left < phone.left - 1 || r.right > phone.right + 1 || r.bottom > phone.bottom + 1) out.push({ kind: "off-screen", path: path(n), text });
  }
  return out;
};

const browser = await chromium.launch();
const report = {};
for (const size of sizesArg.split(",")) {
  const [w, h] = size.split("x").map(Number);
  for (const venue of venues) for (const shot of SHOTS) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: "reduce" })).newPage();
    await page.goto("http://127.0.0.1:8123/remake/?look=vertical", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title", null, { timeout: 60000 });
    await page.evaluate(async ({ venue, shot }) => {
      const core = await import("./js/core/state.js");
      core.newGame();
      Object.assign(core.state, { phase: "daily", chapter: venue === "tonari" ? 2 : venue === "mukai" ? 3 : 4, day: 6, slot: 0 });
      const { runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
      void runTonariFloor({ venue, seed: 20261127, level: 6, chapter: core.state.chapter, dusk: venue !== "mukai", night: venue === "mukai", tutorial: shot === "coach", offerTutorial: venue === "tonari" });
    }, { venue, shot });
    await page.waitForSelector('[data-test="vt-floor"]', { timeout: 20000 });
    await page.waitForTimeout(400);
    await page.evaluate(async (shot) => {
      const { verticalFloorTest } = await import("./js/looks/vertical/floor.js");
      const scene = verticalFloorTest.scene;
      if (shot === "intro") return;
      if (shot === "pause") { scene.mode = "live"; scene.setModePause("pause"); scene.renderActs(); scene.renderLayer(); return; }
      scene.pose(shot === "live" ? "live" : shot);
      if (shot !== "coach") scene.setMode?.(scene.mode);
      scene.renderActs(); scene.renderLayer(); scene.sync();
    }, shot);
    await page.waitForTimeout(700);
    const name = `${venue}_${shot}_${w}x${h}`;
    await page.screenshot({ path: `${outDir}/${name}.png` });
    report[name] = await page.evaluate(AUDIT);
    await page.close();
  }
}
fs.writeFileSync(`${outDir}/report.json`, JSON.stringify(report, null, 1));
for (const [name, items] of Object.entries(report)) if (items.length) console.log(name, items.length, items.slice(0, 6).map((i) => `${i.kind}:${i.path.split(" > ").pop()}「${i.text.slice(0, 14)}」${i.by ? `+${i.by}` : ""}`).join(" | "));
await browser.close();
