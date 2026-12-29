import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { installLoadingComicReader } from "./loading_reader.mjs";
import { installGrowthAcknowledger } from "./growth_ack.mjs";
import { installShopGreetingReader } from "./shop_greeting_reader.mjs";
import { installStaminaGuideReader } from "./stamina_guide_reader.mjs";
import { baseURL, portraitOptions, savePortrait } from "./portrait.mjs";

export { baseURL, portraitOptions };

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../../", import.meta.url));
export const artifacts = path.resolve(root, process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser");

// まだ旧舞台の DOM に依存する回帰検査だけが明示して使う。新しい検査は suite で本編を開く。
export function sourceStageSuite(name, run, options) {
  return suite(name, run, {
    entry: baseURL, readySelector: process.env.READY_SELECTOR || '[data-test="title-new"]',
    viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false,
    ...options,
  });
}

// Each case uses a new browser context: no existing player's storage is opened.
export async function suite(name, run, {
  entry = portraitOptions.entry,
  readySelector = portraitOptions.readySelector,
  viewport = portraitOptions.viewport,
  isMobile = portraitOptions.isMobile,
  hasTouch = portraitOptions.hasTouch,
  initScript = null,
  readLoadingComics = true,
  acknowledgeGrowth = true,
  readShopGreeting = true,
  readStaminaGuide = true,
  // 心得の盤のはじめての案内と最初の火種（growth-board-tutorial.js）。他の検査の火種の数を変えないよう既定は出さない
  boardTutorial = false,
  roamers = false,
  // 店番（tonari のフロア営業・TFL62）。シフトを通り過ぎるだけの検査では回さない（すぐ早じまい・チュートリアルは飛ばした扱い）。店番の検査だけ true
  floorGame = false,
  // 初めての買い物で出る、サンプルレシピへの案内（daily/shop.js・#5265）。案内そのものの検査だけ true
  recipeGuide = false,
  // 選ぶ工程の初回説明（#3028 説明→ボタンの段階表示）。専用スイートだけ出す
  stepIntro = false,
  freshBrowserPerCase = false,
} = {}) {
  fs.mkdirSync(artifacts, { recursive: true });
  const timeoutMs = Number(process.env.BROWSER_TIMEOUT_MS || 10000);
  const results = [];
  const launch = () => chromium.launch({
    headless: true,
    ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}),
  });
  const browser = freshBrowserPerCase ? null : await launch();
  async function check(label, body, options = {}) {
    if (process.env.CASE_FILTER && label !== process.env.CASE_FILTER) return;
    const { pageEntry = entry, pageReadySelector = readySelector, ignoreFailedResource = () => false, ...contextOptions } = options;
    const caseBrowser = browser || await launch();
    const context = await caseBrowser.newContext({ viewport, isMobile, hasTouch, ...contextOptions });
    // 普通のブラウザ回帰で本番のゲスト保存を起動させない。
    await context.route(/\/cloud-save-config\.json(?:\?.*)?$/, route =>
      route.fulfill({ json: {} }));
    const page = await context.newPage();
    if (readLoadingComics) await installLoadingComicReader(page);
    if (acknowledgeGrowth) await installGrowthAcknowledger(page);
    if (readStaminaGuide) await installStaminaGuideReader(page);
    if (!boardTutorial) await page.addInitScript(() => { try { localStorage.setItem("suien_board_tutorial", "off"); } catch {} });
    // よその店に居合わせる人（daily/roamers.js）。店を訪ねる検査の流れを変えないよう、既定で切る（roamers.mjs だけ外す）
    if (!roamers) await page.addInitScript(() => { try { localStorage.setItem("suien_roamers", "off"); } catch {} });
    if (!recipeGuide) await page.addInitScript(() => { try { localStorage.setItem("suien_recipe_guide", "off"); } catch {} });
    if (!floorGame) await page.addInitScript(() => { try { localStorage.setItem("suien_floor", "instant"); } catch {} });
    if (!stepIntro) await page.addInitScript(() => { try { localStorage.setItem("suien_step_intro", "off"); } catch {} });
    if (initScript) await page.addInitScript(initScript);
    const errors = [];
    const failedResources = [];
    page.setDefaultTimeout(timeoutMs);
    page.on("pageerror", error => errors.push(error.message));
    page.on("response", response => {
      if (response.status() >= 400) failedResources.push(`${response.status()} ${response.url()}`);
    });
    page.on("requestfailed", request => {
      // Navigating/reloading can cancel the title's background warm-up requests.
      if (!/ERR_ABORTED/.test(request.failure()?.errorText || "")) {
        failedResources.push(`${request.failure()?.errorText} ${request.url()}`);
      }
    });
    const prefix = path.join(artifacts, `${name}-${label}`);
    try {
      await page.goto(pageEntry, { waitUntil: "load" });
      // 起動時は書体と選んだタイトル画像を待つ。工程中の操作とは別の上限。
      await page.locator(pageReadySelector).waitFor({ timeout: 30000 });
      await page.locator("#boot").waitFor({ state: "detached" });
      if (readShopGreeting) await installShopGreetingReader(page);
      await body(page);
      assert.deepEqual(errors, [], "Unexpected browser errors");
      assert.deepEqual(failedResources.filter(failure => !ignoreFailedResource(failure)), [], "Failed resource requests");
      await savePortrait(page, { path: `${prefix}.png` });
      results.push({ label, status: "passed" });
      console.log(`[${name}] PASS: ${label}`);
    } catch (error) {
      results.push({ label, status: "failed", error: error.stack || String(error), errors, failedResources });
      await savePortrait(page, { path: `${prefix}-failed.png` }).catch(() => {});
      console.error(`[${name}] FAIL: ${label}\n${error.stack || error}`);
    } finally {
      await context.close();
      if (freshBrowserPerCase) await caseBrowser.close();
    }
  }
  try {
    await run(check);
  } finally {
    if (browser) await browser.close();
    fs.writeFileSync(path.join(artifacts, `${name}.json`), JSON.stringify({
      name, baseURL: entry, timeoutMs, ref: process.env.TEST_REF || null, results,
    }, null, 2) + "\n");
  }
  assert(results.length > 0, "No browser cases were selected");
  assert.equal(results.filter(result => result.status === "failed").length, 0, `${name}: failed browser cases`);
}

export async function storageSnapshot(page) {
  return page.evaluate(() => {
    const copy = storage => Object.fromEntries(Object.keys(storage).sort().map(key => [key, storage.getItem(key)]));
    return { local: copy(localStorage), session: copy(sessionStorage) };
  });
}

// チュートリアルの工程（穴あけ・炭・吸い出し・熱管理など）は、操作の前に説明を読んで閉じる（#4191 explainTutorialStep）。
// 説明が出る場合だけ閉じ、操作の目印が出るまで待つ。説明が出ない工程・2回目以降はそのまま進む。
export async function passTutorialLesson(page, target, { touch = false, timeout = 30000 } = {}) {
  const goal = typeof target === "string" ? page.locator(target) : target;
  const close = page.locator('.bench-guide[open] [data-test="bench-guide-close"]');
  await goal.or(close).first().waitFor({ timeout });
  if (await close.isVisible()) {
    if (touch) await close.tap(); else await close.click();
  }
  await goal.first().waitFor({ timeout });
}

export async function assertFits(page, selector) {
  const results = await page.locator(selector).evaluateAll(nodes => {
    const stage = document.getElementById("stage").getBoundingClientRect();
    return nodes.map(node => {
      const r = node.getBoundingClientRect();
      return { text: node.textContent.trim(),
        visible: r.width > 0 && r.height > 0,
        contained: r.left >= stage.left - 1 && r.top >= stage.top - 1
          && r.right <= stage.right + 1 && r.bottom <= stage.bottom + 1
          && r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1,
        textFits: node.matches(".vn-box")
          ? [...node.querySelectorAll(".vn-text, .vn-inner:not([hidden])")].every(part => {
            const b = part.getBoundingClientRect();
            return b.left >= r.left - 1 && b.right <= r.right + 1 && b.top >= r.top - 1 && b.bottom <= r.bottom + 1
              && part.scrollWidth <= part.clientWidth + 1 && part.scrollHeight <= part.clientHeight + 1;
          }) && [...node.querySelectorAll(".vn-name:not([hidden])")].every(part => {
            if (!part.textContent || !part.getBoundingClientRect().width) return true;
            const text = document.createRange(); text.selectNodeContents(part);
            const b = text.getBoundingClientRect();
            return b.left >= -1 && b.top >= -1 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1;
          })
          : node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1 };
    });
  });
  assert(results.length > 0, `Missing layout target: ${selector}`);
  for (const result of results) {
    assert(result.visible && result.contained && result.textFits, `Clipped control: ${JSON.stringify(result)}`);
  }
}

// 縦画面の地図: ピンを選ぶ（選んでいるピンをもう一度押すと「行く」になるので、選んでいなければ押す）。
// 画面の外のピンも押せるよう、要素の click を直接呼ぶ。
export async function pickMapPin(page, id) {
  const pin = page.locator(`.vt-pin[data-spot="${id}"]`);
  await pin.waitFor({ state: "attached" });
  if (await pin.getAttribute("aria-current") !== "true") await pin.locator(".vt-pin-hit").evaluate(node => node.click());
  await page.waitForFunction(id => document.querySelector('.vt-pin[aria-current="true"]')?.dataset.spot === id, id);
}

// 縦マップの店名の行を実端末サイズで測る。VS・店番・出張の入口はいずれも人物カードの上。
export async function checkMapActionLayout(page, spot, actionId) {
  const sizes = [];
  const original = page.viewportSize();
  const reducedMotion = await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  // 店頭のボタンは弾むので、配置は静止時に測る。
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    // 親の外枠が先にリサイズされ、子の container query の寸法は前の画面幅のままのことがある。
    // 札の実寸が新しい幅・文字サイズに追いついてから、勝負と仕事の同寸・位置を厳密に比べる。
    // 書体が届く前は代わりの書体で幅が変わり、320px では店名が「…」で省かれる。届いてから測る。
    await page.waitForFunction(({ width, height, actionId }) => {
      if (document.fonts.status !== "loaded") return false;
      const shell = document.querySelector(".vt-shell")?.getBoundingClientRect();
      if (visualViewport.width !== width || visualViewport.height !== height || shell?.width !== width || shell.height !== height) return false;
      const action = document.querySelector(`[data-test="${actionId}"] .vt-map-cta-action`);
      if (!action) return false;
      const face = action.closest(".vt-map-cta-face").getBoundingClientRect();
      const expectedWidth = Math.max(120, Math.min(160, 14 * width / 39));
      const expectedFont = Math.max(13, Math.min(19, expectedWidth * .13));
      // 下で測るのは見出しの札の文字（.vt-map-cta-label）。描き直しで札が差し替わると、
      // 新しい札の文字が前の幅の大きさのまま一瞬残ることがあるので、測る札の文字まで待つ。
      const label = document.querySelector(".vt-map-place .vt-map-cta > .vt-map-cta-face .vt-map-cta-label");
      return Math.abs(face.width - expectedWidth) < .05
        && Math.abs(parseFloat(getComputedStyle(action).fontSize) - expectedFont) < .05
        && !!label && Math.abs(parseFloat(getComputedStyle(label).fontSize) - expectedFont) < .05;
    }, { ...viewport, actionId });
    const layout = await page.locator(".vt-map-place").evaluate(heading => {
      const box = node => node.getBoundingClientRect().toJSON();
      const name = heading.querySelector("b");
      const nameRange = document.createRange();
      nameRange.selectNodeContents(name);
      const face = heading.querySelector(".vt-map-cta > .vt-map-cta-face");
      const mark = face.querySelector(".vt-map-cta-mark");
      const action = face.querySelector(".vt-map-cta-action");
      const arrow = action.querySelector(".vt-map-cta-arrow");
      const label = action.querySelector(".vt-map-cta-label");
      const text = document.createRange();
      text.selectNodeContents(label);
      return {
        heading: box(heading), artwork: box(face), mark: box(mark), arrow: box(arrow), action: box(action),
        words: [mark.textContent, label.textContent],
        fontSize: getComputedStyle(label).fontSize,
        buttonDoesNotShrink: getComputedStyle(face.parentElement).flexShrink === "0",
        label: text.getBoundingClientRect().toJSON(),
        name: box(name), nameLines: [...nameRange.getClientRects()].map(r => r.toJSON()),
        type: box(heading.querySelector(".vt-dest-type")),
        card: box(document.querySelector('[data-test="vt-dest"]')),
        buttons: [...heading.querySelectorAll("button")].filter(node => node.getClientRects().length)
          .map(node => ({ id: node.dataset.test, name: node.getAttribute("aria-label"), ...box(node) })),
      };
    });
    const { name, nameLines, type, card, buttons } = layout;
    const context = `${spot} at ${viewport.width}px`;
    assert.deepEqual(buttons.map(button => button.id), [actionId], context);
    const [button] = buttons;
    if (actionId === "vt-work") assert.match(button.name, /^仕事・/, context);
    assert.equal(nameLines.length, 1, `${context}: the full shop name fits on one line`);
    assert(nameLines[0].left >= 0 && nameLines[0].right <= type.left && name.right <= type.left,
      `${context}: the shop name is visible to the left of the shop type`);
    const middle = box => box.y + box.height / 2;
    assert(Math.abs(middle(name) - middle(type)) <= 1 && Math.abs(middle(type) - middle(button)) <= 1,
      `${context}: name, type and action share one row`);
    const nameGap = type.left - name.right;
    assert(Math.abs(name.left - layout.heading.left) <= 1 && nameGap > 0 && nameGap < 12,
      `${context}: the shop name and type stay together at the left edge`);
    assert(button.left > type.right && Math.abs(button.right - layout.heading.right) <= 1,
      `${context}: the action stays at the right edge of the heading`);
    assert(layout.artwork.left >= button.left - 1 && Math.abs(layout.artwork.right - button.right) <= 1,
      `${context}: the visible action fits its hit area and is right aligned`);
    assert(layout.buttonDoesNotShrink, `${context}: shop names must not squeeze the action`);
    assert(button.height >= 48 && button.width >= 120
      && button.right <= viewport.width && button.bottom <= card.top + 1, `${context}: clipped or undersized action ${JSON.stringify(button)}`);
    const { artwork, mark, action, label, arrow } = layout;
    assert.deepEqual(layout.words, actionId === "vt-work" ? ["￥", "仕事"] : ["VS", "勝負"], context);
    assert(label.left >= artwork.left && label.right <= artwork.right
      && label.top >= artwork.top && label.bottom <= artwork.bottom,
      `${context}: the whole action label fits inside its background`);
    assert(mark.right <= label.left && label.right <= arrow.left && arrow.right <= artwork.right
      && arrow.top >= artwork.top && arrow.bottom <= artwork.bottom,
      `${context}: mark ends at ${mark.right}, text spans ${label.left}–${label.right}, arrow spans ${arrow.left}–${arrow.right}, face ends at ${artwork.right}`);
    assert(label.left >= action.left - 1 && arrow.right <= action.right + 1
      && Math.abs(middle(label) - middle(arrow)) <= 3, `${context}: label and arrow align inside their panel`);
    const relative = rect => [rect.x - artwork.x, rect.y - artwork.y, rect.width, rect.height];
    sizes.push({ width: artwork.width, height: artwork.height, font: layout.fontSize, label: relative(label), arrow: relative(arrow) });
    let signClip;
    if (viewport.width === 390 && (spot === "mukai" || spot === "cafe-lantern")) {
      // 画面幅とボタンが先に更新され、地図が後から新しい縮尺でピンを作り直す。
      // 古い看板を掴んで scrollIntoView せず、新しい縮尺の看板を画面内の座標から切り抜く。
      signClip = await page.evaluate(async () => {
        await document.fonts.ready;
        const selectedSign = '.vt-shell[data-scene="map"] .vt-pin[aria-current="true"] .vt-pin-sign';
        const start = performance.now();
        while (performance.now() - start < 3000) {
          await new Promise(requestAnimationFrame);
          const sign = document.querySelector(selectedSign);
          const map = sign?.closest(".vt-map:not(.overview)");
          const pan = sign?.closest(".vt-map-pan");
          const image = sign?.querySelector(".store-logo img");
          if (!map || !pan || !image?.complete || !image.naturalWidth) continue;
          // 16:9 の絵を地図の高さの68%に収めた時の幅（寄った表示の予定寸法）。
          const width = Math.max(map.clientWidth, map.clientHeight * .68 * 16 / 9);
          if (!(Math.abs(parseFloat(pan.style.width) - width) <= .05)
            || pan.getAnimations().some(a => a.playState === "running")) continue;
          await image.decode();
          if (sign !== document.querySelector(selectedSign)) continue;
          const r = sign.getBoundingClientRect();
          if (r.width <= 0 || r.height <= 0 || r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) continue;
          const x = Math.floor(r.left + scrollX), y = Math.floor(r.top + scrollY);
          return { x, y, width: Math.ceil(r.right + scrollX) - x, height: Math.ceil(r.bottom + scrollY) - y };
        }
        return null;
      });
      assert(signClip, `${context}: the selected shop's decoded sign settles inside the viewport`);
    }
    await savePortrait(page, { path: path.join(artifacts, `shop-${spot}-${viewport.width}.png`) });
    if (signClip) await savePortrait(page, { path: path.join(artifacts, `shop-${spot}-map-sign.png`), clip: signClip });
  }
  await page.setViewportSize(original);
  await page.emulateMedia({ reducedMotion: reducedMotion ? "reduce" : "no-preference" });
  return sizes;
}

// 縦画面の地図の行き先の一覧は、いちばん下の店を選んで十字キーの下で開く（「一覧」の札はセーブに替えた・#4716 OPF01）。
export async function openVerticalMapList(page) {
  await page.locator(".vt-pin").first().waitFor({ state: "attached" });
  const lowest = await page.locator(".vt-pin").evaluateAll(nodes => nodes
    .map(node => ({ id: node.dataset.spot, y: parseFloat(node.style.top) }))
    .sort((a, b) => b.y - a.y)[0]?.id);
  assert(lowest, "the vertical map has pins");
  await pickMapPin(page, lowest);
  await page.locator('[data-test="vt-dp-down"]').evaluate(node => node.click());
  await page.locator('[data-test="vt-map-list"]').waitFor();
}
