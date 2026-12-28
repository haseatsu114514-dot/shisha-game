// VPC01: 横長のPCでも起動からフレーバーのロード画面まで縦の列に出し、タイトルをマウスで操作できる。
// 横持ちのスマホは回転案内のまま、ロード画面だけ画面いっぱいに置く。
import assert from "node:assert/strict";
import { sourceStageSuite, baseURL } from "./support.mjs";
import { installLoadingComicReader } from "./loading_reader.mjs";
import { installGrowthAcknowledger } from "./growth_ack.mjs";
import { installShopGreetingReader } from "./shop_greeting_reader.mjs";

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

// PC の縦列と同じ CSS ピクセル数の縦持ち端末で、同じ場面を実際に開く。
// 幅・高さに加え、列の中心からの位置も比べる。左右の余白に引っ張られた部品を検出する。
async function gameplayLayout(page) {
  const boxes = {};
  async function measure(...selectors) {
    const rects = await page.evaluate(selectors => Object.fromEntries(selectors.map(selector => {
      const node = document.querySelector(selector);
      const r = node.getBoundingClientRect();
      return [selector, { x: r.left - innerWidth / 2, y: r.top, width: r.width, height: r.height }];
    })), selectors);
    for (const [selector, box] of Object.entries(rects)) {
      assert(box.width > 0 && box.height > 0, `${selector} has a visible layout box`);
      boxes[selector] = box;
    }
  }

  await page.locator(".vt-tt-ready").waitFor();
  await measure(".vt-shell", ".vt-tt-pic", ".vt-tt-menu");

  await page.evaluate(() => { window.limeExchange = window.__remake.dev.motion("lime"); });
  await page.locator("#vt-motion > .mo-lime.mo-portrait .mo-lime-phone").waitFor();
  await measure("#vt-motion", ".mo-lime-phone");
  await page.evaluate(() => window.limeExchange);

  await page.evaluate(async () => {
    const { playChapterPoem } = await import("./js/scenes/chapter-poem.js");
    void playChapterPoem(1);
  });
  const poem = page.locator(".chapter-poem");
  await poem.locator(".cp-line.on").first().waitFor();
  await measure(".chapter-poem", ".cp-panel", ".cp-body");
  assert.equal(await poem.locator(".cp-body").evaluate(node => getComputedStyle(node).writingMode), "vertical-rl");
  await page.keyboard.press("Control");
  await poem.waitFor({ state: "detached" });

  // 大会敗北の実際の台詞を呼び、同じ行に出るはじめのカットインも一緒に測る。
  await page.evaluate(async () => {
    const { newGame, config } = await import("./js/core/state.js");
    const { DB } = await import("./js/core/data.js");
    const { clearScreen } = await import("./js/core/ui.js");
    const { conversationCutinCue } = await import("./js/vn/conversation-cutin.js");
    const { play } = await import("./js/vn/engine.js");
    const state = newGame();
    Object.assign(state, { phase: "daily", day: 5, slot: 1 });
    state.flags._vertical_map_tutorial_done = true;
    config.textSpeed = 4;
    clearScreen();
    const id = "ch1_tournament_defeat";
    const fromLine = DB.dialogues[id].lines.findIndex(line => conversationCutinCue(id, line));
    window.dialogueController = new AbortController();
    void play(id, { fromLine, signal: window.dialogueController.signal });
  });
  await waitScene(page, "vn");
  await page.locator(".vt-cutin-band").waitFor({ timeout: 30000 });
  await page.locator("#vn .vn-next.show").waitFor({ state: "attached" });
  await measure(".vt-pic", ".vt-cutin-band", ".vt-telop", ".vt-dpad");

  await page.evaluate(async () => {
    window.dialogueController.abort();
    const { chooseSpot } = await import("./js/daily/map.js");
    void chooseSpot();
  });
  await waitScene(page, "map");
  await page.locator(".vt-pin").first().waitFor({ state: "attached" });
  await measure(".vt-map", ".vt-ctrl");

  await page.evaluate(async () => {
    const { interruptMap } = await import("./js/daily/map.js");
    const { clearScreen } = await import("./js/core/ui.js");
    const { runAxeThrow } = await import("./js/minigames/axe.js");
    interruptMap(null);
    clearScreen();
    void runAxeThrow({ autoAdvance: false });
  });
  await page.locator('#stage[data-portrait-scene="axe"] .axe-rush [data-test="axe-game"][data-phase="choice"]').waitFor();
  await measure(".axe-rush", ".axe-rush .board", '[data-test="axe-action"]');
  return boxes;
}

await sourceStageSuite("vertical-pc", async (check) => {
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

  await check("pc-boot-flavor-is-visible-and-opens-the-title", async (page) => {
    // 準備完了の瞬間に、フレーバーのロード画面が縦列に見えているかを記録する。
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
          window.__pcGates.push({ ...measureNode(gate), flavor: gate.querySelector("img.loading-package")?.naturalWidth > 0,
            viewportOpacity: getComputedStyle(document.getElementById("viewport")).opacity });
        }
      }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    }, MEASURE);
    await page.reload();
    await page.locator("#boot").waitFor({ state: "detached", timeout: 30000 });
    await waitScene(page, "title");
    const gates = await page.evaluate(() => window.__pcGates);
    assert.equal(gates.length, 1, "起動のフレーバーのロード画面が一度出る");
    const [gate] = gates;
    assert(gate.flavor, "フレーバーのパッケージが読み込まれている");
    assert.deepEqual(columnProblems(gate, PC.viewport), [], "準備完了のフレーバー解説が縦列に見える");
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

  await check("pc-main-scenes-match-the-portrait-layout", async pc => {
    // 高さ726pxなら39:66の列は端数のない429px。両者の寸法をぴったり揃えて比較する。
    const phone = await pc.context().browser().newPage({ viewport: { width: 429, height: 726 },
      hasTouch: true, isMobile: true, deviceScaleFactor: 2, reducedMotion: "reduce",
      storageState: await pc.context().storageState() });
    try {
      await installLoadingComicReader(phone);
      await installGrowthAcknowledger(phone);
      await phone.goto(entry);
      await phone.locator(".vt-tt-ready").waitFor();
      await installShopGreetingReader(phone);
      const [desktop, portrait] = await Promise.all([gameplayLayout(pc), gameplayLayout(phone)]);
      for (const [selector, box] of Object.entries(portrait)) {
        for (const [key, value] of Object.entries(box)) {
          assert(Math.abs(desktop[selector][key] - value) <= 2,
            `${selector} ${key}: PC ${desktop[selector][key]} / portrait ${value}`);
        }
      }
    } finally { await phone.close(); }
  }, { ...PC, viewport: { width: 1280, height: 726 }, reducedMotion: "reduce", pageEntry: entry });

  // #4867 PCモード: 縦の外枠の十字キー・丸ボタンをキーボードで押せる（←↑→↓・Enter）。タイトルは↑↓で行を選ぶ。
  await check("pc-keyboard-drives-the-vertical-pad", async (page) => {
    assert.equal(await page.evaluate(() => document.documentElement.dataset.pc), "on", "PC の細かいポインタを PCモードと判定する");
    await waitScene(page, "title");
    await page.locator(".vt-tt-ready").waitFor();
    const picked = '.vt-tt-menu [aria-current="true"]';
    const first = await page.locator(picked).textContent();
    // 最初の1回は本編のタイトルの入場の演出を飛ばすのに使われることがある（マウスのクリックと同じ）
    for (let i = 0; i < 3 && (await page.locator(picked).textContent()) === first; i++) {
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(150);
    }
    assert.notEqual(await page.locator(picked).textContent(), first, "↓ moves the title cursor");
    assert.equal(await page.evaluate(() => document.documentElement.dataset.input), "keyboard");

    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const s = core.newGame();
      Object.assign(s, { phase: "daily", chapter: 1, day: 5, slot: 0, money: 42000, stamina: 80, weatherSeed: 1234 });
      Object.assign(s.flags, { _morning_5: true, _errand_scout_done: true, _delivery_adam_done: true, _delivery_minto_done: true,
        _lime_tut: 1, _lime_opened: true, _intro_minto: true, known_name_minto: true, _vertical_map_tutorial_done: true, _award_tutorial: 4 });
      for (const id of ["minto", "naru", "adam", "tsumugi", "rio"]) s.met[id] = true;
      Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false }); core.saveConfig();
      core.save(); core.load();
      (await import("./js/chapters/ch1.js")).setupHooks();
      (await import("./js/core/ui.js")).clearScreen();
      window.dailyRun = (await import("./js/daily/calendar.js")).runDaily({ untilDay: 14, nightEvents: {} })
        .catch((error) => { window.dailyError = String(error.stack || error); });
    });
    await waitScene(page, "map");
    await page.waitForFunction(() => !document.querySelector('.map[data-revealing="true"]'));
    const pin = () => page.evaluate(() => document.querySelector('.vt-pin[aria-current="true"]')?.dataset.spot || "");
    const start = await pin();
    assert(start, "a pin is selected");
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction((start) => document.querySelector('.vt-pin[aria-current="true"]')?.dataset.spot !== start, start);
    await page.keyboard.press("ArrowLeft");
    await page.waitForFunction((start) => document.querySelector('.vt-pin[aria-current="true"]')?.dataset.spot === start, start);
    // M で MENU を開き、Esc で閉じる（本編の MENU のキー処理のまま。外枠は二重に押さない）
    await page.keyboard.press("m");
    await waitScene(page, "sheet");
    await page.keyboard.press("Escape");
    await waitScene(page, "map");
    // Enter は丸ボタン（「〜へ行く」）と同じ
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => window.__verticalLook?.scene?.() !== "map", null, { timeout: 10000 });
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
