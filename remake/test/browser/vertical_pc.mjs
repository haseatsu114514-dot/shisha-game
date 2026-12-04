// PC（横長の窓）で縦画面の様式を遊ぶ（2026-12-04 オーナー「ゲームのリンクをPCで開くとなぜか横画面の漫画が一瞬でてその後真っ暗で遊べない
// 縦画面のやつをPCでもやりづらいけどできるようにしたい」・要望台帳 VPC01）。
// 縦画面の様式は PC では本編の舞台（#stage）を見えなくして、窓の真ん中の縦長の列（.vt-shell）で遊ぶ。
// 以前は起動画面と共通ロード画面がその見えない舞台の中に置かれ、漫画が一瞬出た後は真っ暗なまま「タップで進む」も見えなかった。
// 確かめること: 起動画面は最初から列に出る（横の舞台に置かない）／漫画の載ったロード画面が列に見えていて、押すと縦のタイトルが開く／
// ゲーム中のロード画面も列に出る／横持ちのスマホ（回転案内を出す側）は今までどおり列にしない。
// 自動操作のブラウザの既定は旧版なので ?look=vertical を付けて選ぶ。
import assert from "node:assert/strict";
import { suite, baseURL } from "./support.mjs";

const entry = `${baseURL}${baseURL.includes("?") ? "&" : "?"}look=vertical`;
const PC = { viewport: { width: 1280, height: 720 } };
const WIDE_PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const waitScene = (page, name, timeout = 20000) => page.waitForFunction((name) => window.__verticalLook?.scene?.() === name, name, { timeout });

/** 縦の外枠（css/look-vertical.css の --vt-width）と同じ幅で、窓の真ん中・上から下まで。body 直下に置かれている。 */
function columnProblems(box, { width: vw, height: vh }) {
  const width = Math.min(vw, vh * 39 / 66);
  const problems = [];
  if (!box.inBody) problems.push("body 直下にない");
  if (Math.abs(box.width - width) > 1.5) problems.push(`幅 ${box.width}（列は ${width}）`);
  if (Math.abs(box.left - (vw - width) / 2) > 1.5) problems.push(`左 ${box.left}（真ん中なら ${(vw - width) / 2}）`);
  if (Math.abs(box.top) > 0.5 || Math.abs(box.height - vh) > 1.5) problems.push(`上 ${box.top}・高さ ${box.height}`);
  return problems;
}

// ページ内で使う: 要素の位置と、人に見えているか（自分と先祖の不透明度が 0 でなく、列の真ん中の点で一番上にある）
const MEASURE = `(node) => {
  const r = node.getBoundingClientRect();
  let shown = true;
  for (let n = node; n; n = n.parentElement) {
    const style = getComputedStyle(n);
    if (Number(style.opacity) === 0 || style.visibility === "hidden" || style.display === "none") shown = false;
  }
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { left: r.left, top: r.top, width: r.width, height: r.height, inBody: node.parentElement === document.body,
    column: node.classList.contains("is-column"), shown: shown && !!top && node.contains(top) };
}`;

await suite("vertical-pc", async (check) => {
  await check("pc-cold-boot-starts-in-the-column", async (page) => {
    // 本体（main.js）が届く前の起動画面。最初から列に置き、横の舞台に漫画を出さない
    let release;
    const paused = new Promise((resolve) => { release = resolve; });
    await page.route(/\/main\.js(?:\?|$)/, async (route) => { await paused; await route.continue(); });
    try {
      await page.reload({ waitUntil: "domcontentloaded" });
      const boot = page.locator("body > #boot.is-viewport.is-column");
      await boot.waitFor({ state: "attached" });
      const box = await boot.evaluate(new Function(`return (${MEASURE})`)());
      assert.deepEqual(columnProblems(box, PC.viewport), [], "起動画面は縦の列に出る");
      assert.equal(await page.locator("#stage #boot").count(), 0, "横の舞台の中に起動画面を置かない");
    } finally { release(); }
    await page.locator("#boot").waitFor({ state: "detached", timeout: 30000 });
    await waitScene(page, "title");
  }, { ...PC, pageEntry: entry });

  await check("pc-boot-comic-is-visible-and-opens-the-title", async (page) => {
    // プレイヤーと同じく毎回漫画を出す。準備完了（「タップで進む」が灯る）の瞬間に、ロード画面が列に見えているかを記録する。
    // 押すのは support.mjs の読み手（準備完了で Enter）。
    await page.addInitScript((measure) => {
      try { localStorage.setItem("suien_loading_comics", "always"); } catch {}
      const measureNode = new Function(`return (${measure})`)();
      window.__pcGates = [];
      const seen = new WeakSet();
      new MutationObserver(() => {
        for (const gate of document.querySelectorAll(".loading-gate.is-ready")) {
          if (seen.has(gate)) continue;
          seen.add(gate);
          window.__pcGates.push({ ...measureNode(gate), comic: !!gate.querySelector(".loading-panels img"),
            viewportOpacity: getComputedStyle(document.getElementById("viewport")).opacity });
        }
      }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    }, MEASURE);
    await page.reload();
    await page.locator("#boot").waitFor({ state: "detached", timeout: 30000 });
    await waitScene(page, "title");
    const gates = await page.evaluate(() => window.__pcGates);
    assert.equal(gates.length, 1, "起動の漫画のロード画面が一度出る");
    const [gate] = gates;
    assert(gate.comic, "漫画が載っている");
    assert(gate.column, "縦の列の形（.is-column）");
    assert.deepEqual(columnProblems(gate, PC.viewport), [], "縦の外枠と同じ列に出る");
    assert(gate.shown, `準備完了のロード画面が見えている（舞台の不透明度 ${gate.viewportOpacity}）`);
    await page.locator('[data-test="vt-title-menu"]').waitFor();
  }, { ...PC, pageEntry: entry });

  await check("pc-in-game-loading-uses-the-column", async (page) => {
    await waitScene(page, "title");
    await page.evaluate(async () => {
      const { withLoading } = await import("./js/core/loading.js");
      window.loadingRun = withLoading(() => new Promise((resolve) => { window.finishLoad = resolve; }), { delayMs: 0, comics: [] });
    });
    await page.locator(".loading-gate:not(.is-preparing)").waitFor();
    const box = await page.locator(".loading-gate").evaluate(new Function(`return (${MEASURE})`)());
    assert(box.column, "縦の列の形（.is-column）");
    assert.deepEqual(columnProblems(box, PC.viewport), [], "ゲーム中のロード画面も縦の列に出る");
    assert(box.shown, "ゲーム中のロード画面が見えている");
    await page.evaluate(() => { window.finishLoad(); return window.loadingRun; });
    await waitScene(page, "title");
  }, { ...PC, pageEntry: entry });

  await check("phone-landscape-keeps-the-rotate-layout", async (page) => {
    // 横持ちのスマホは縦の外枠を止めて回転案内を出す側。ロード画面は今までどおり画面いっぱい（列にしない）
    await page.evaluate(async () => {
      const { withLoading } = await import("./js/core/loading.js");
      window.loadingRun = withLoading(() => new Promise((resolve) => { window.finishLoad = resolve; }), { delayMs: 0, comics: [] });
    });
    await page.locator(".loading-gate:not(.is-preparing)").waitFor({ state: "attached" });
    const gate = await page.locator(".loading-gate").evaluate((node) => ({
      column: node.classList.contains("is-column"), viewport: node.classList.contains("is-viewport"), width: node.getBoundingClientRect().width,
    }));
    assert.deepEqual(gate, { column: false, viewport: true, width: WIDE_PHONE.viewport.width });
    await page.evaluate(() => { window.finishLoad(); return window.loadingRun; });
  }, { ...WIDE_PHONE, pageEntry: entry });
});
