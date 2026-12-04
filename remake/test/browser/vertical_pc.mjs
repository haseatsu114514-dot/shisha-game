// VPC01: 横長のPCでも起動から漫画のロード画面まで縦の列に出し、タイトルをマウスで操作できる。
// 横持ちのスマホは回転案内のまま、ロード画面だけ画面いっぱいに置く。
import assert from "node:assert/strict";
import { suite, baseURL } from "./support.mjs";

const entry = `${baseURL}${baseURL.includes("?") ? "&" : "?"}look=vertical`;
const PC = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: false, isMobile: false };
const WIDE_PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const waitScene = (page, name) => page.waitForFunction((name) => window.__verticalLook?.scene?.() === name, name, { timeout: 20000 });

// The same measurement is used on the static boot screen and on the live loading gate.
const MEASURE = `(node) => {
  const r = node.getBoundingClientRect();
  let shown = r.width > 0 && r.height > 0;
  for (let current = node; current && current.nodeType === 1; current = current.parentElement) {
    const style = getComputedStyle(current);
    if (Number(style.opacity) === 0 || style.visibility === "hidden" || style.display === "none") shown = false;
  }
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { left: r.left, top: r.top, width: r.width, height: r.height, inBody: node.parentElement === document.body,
    viewport: node.classList.contains("is-viewport"), column: node.classList.contains("is-column"),
    shown: shown && !!top && node.contains(top) };
}`;

function columnProblems(box, viewport) {
  const expectedWidth = Math.min(viewport.width, viewport.height * 39 / 66);
  const problems = [];
  if (!box.inBody) problems.push("not a direct child of body");
  if (!box.viewport) problems.push("missing .is-viewport");
  if (!box.column) problems.push("missing .is-column");
  if (!box.shown) problems.push("not visible at the column center");
  if (Math.abs(box.width - expectedWidth) > 2) problems.push(`width ${box.width}, expected ${expectedWidth}`);
  if (Math.abs(box.height - viewport.height) > 2) problems.push(`height ${box.height}, expected ${viewport.height}`);
  if (Math.abs(box.left + box.width / 2 - viewport.width / 2) > 2) problems.push(`off center: left ${box.left}`);
  if (Math.abs(box.top) > 2) problems.push(`top ${box.top}`);
  return problems;
}

await suite("vertical-pc", async (check) => {
  await check("pc-cold-boot-starts-in-the-column", async (page) => {
    // 本体（main.js）が届く前の起動画面。最初から列に置き、横の舞台に漫画を出さない。
    let release;
    const paused = new Promise((resolve) => { release = resolve; });
    await page.route(/\/main\.js(?:\?|$)/, async (route) => { await paused; await route.continue(); });
    try {
      await page.reload({ waitUntil: "domcontentloaded" });
      const boot = page.locator("body > #boot.is-viewport.is-column:not(.is-preparing)");
      await boot.waitFor({ state: "visible", timeout: 30000 });
      const box = await boot.evaluate(new Function(`return (${MEASURE})`)());
      assert.deepEqual(columnProblems(box, PC.viewport), [], "起動画面は縦の列に出る");
      assert.equal(await page.locator("#stage #boot").count(), 0, "横の舞台の中に起動画面を置かない");
    } finally { release(); }
    await page.locator("#boot").waitFor({ state: "detached", timeout: 30000 });
    await waitScene(page, "title");
  }, { ...PC, pageEntry: entry });

  await check("pc-boot-comic-is-visible-and-opens-the-title", async (page) => {
    // 準備完了の瞬間に、漫画のロード画面が縦列に見えているかを記録する。
    // support.mjs の読み手が Enter で進める。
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
    assert.deepEqual(columnProblems(gate, PC.viewport), [], "準備完了の漫画が縦列に見える");
    assert(gate.shown, `準備完了のロード画面が見えている（舞台の不透明度 ${gate.viewportOpacity}）`);
    await page.locator('[data-test="vt-title-menu"]').waitFor({ state: "visible" });
    await page.locator(".vt-tt-ready").waitFor();
    await page.locator('[data-test="vt-title-config"]').click();
    await waitScene(page, "sheet");
  }, { ...PC, pageEntry: entry });

  await check("pc-in-game-loading-uses-the-column", async (page) => {
    await waitScene(page, "title");
    await page.evaluate(async () => {
      const { withLoading } = await import("./js/core/loading.js");
      window.loadingRun = withLoading(() => new Promise((resolve) => { window.finishLoad = resolve; }), { delayMs: 0, comics: [] });
    });
    await page.locator(".loading-gate:not(.is-preparing)").waitFor({ state: "visible" });
    const box = await page.locator(".loading-gate").evaluate(new Function(`return (${MEASURE})`)());
    assert.deepEqual(columnProblems(box, PC.viewport), [], "ゲーム中のロード画面も縦の列に見える");
    await page.waitForFunction(() => typeof window.finishLoad === "function");
    await page.evaluate(() => { window.finishLoad(); return window.loadingRun; });
    await waitScene(page, "title");
  }, { ...PC, pageEntry: entry });

  await check("phone-landscape-keeps-the-rotate-layout", async (page) => {
    await page.evaluate(async () => {
      const { withLoading } = await import("./js/core/loading.js");
      window.loadingRun = withLoading(() => new Promise((resolve) => { window.finishLoad = resolve; }), { delayMs: 0, comics: [] });
    });
    await page.locator(".loading-gate:not(.is-preparing)").waitFor({ state: "attached" });
    const gate = await page.locator(".loading-gate").evaluate((node) => ({
      column: node.classList.contains("is-column"), viewport: node.classList.contains("is-viewport"), width: node.getBoundingClientRect().width,
    }));
    assert.deepEqual(gate, { column: false, viewport: true, width: WIDE_PHONE.viewport.width });
    await page.waitForFunction(() => typeof window.finishLoad === "function");
    await page.evaluate(() => { window.finishLoad(); return window.loadingRun; });
    assert.equal(await page.locator("#rotate-hint").isVisible(), true, "横持ちスマホは回転案内側に戻る");
  }, { ...WIDE_PHONE, pageEntry: entry });
});
