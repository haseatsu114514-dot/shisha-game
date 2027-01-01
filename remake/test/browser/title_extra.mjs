// タイトルの EXTRA（あそびば・要望台帳 EXT01〜EXT07）。
// 斧投げを初めて遊ぶとタイトルに「あそびば」が出る。遊びの一覧は次のオーナー指示による。
// 「ミニゲームがいくつかあるのがわかるようにまだやってないのはロックしといたり」
// 「店番とてつこと一台勝負はミニゲーム扱いにしない　あとエクストラのミニゲームを選ぶ画面はビジュアルも凝りたい　生成してもいいかも
//  あとミニゲームにも進行度が関係するのはセーブデータから」。
//   1. 斧投げを遊ぶまではタイトルに並ばない。
//   2. 選ぶ画面は全画面で、ミニゲームを1つずつ横にスライドして選ぶ（2026-11-28「実際のミニゲームのスクショ使いたい　枠でイメージ画像
//      何個か見せて　ミニゲームタイトルと　横スライド式でミニゲーム選択」）。各スライドは枠に実際の画面の写真3枚（小さな絵で選べる）と題。
//      遊んでいない遊びは「？？？」と鍵で、説明だけ（あそぶは押せない）。斧投げを開いて「やめる」で画面へ戻り、とじるとタイトルのまま。
//   3. 段（初級・中級・上級）は、セーブ枠のうちいちばん進んだものから開く。DJ のセットも同じ。
//   4. ボドゲカフェは、セーブの本棚のまま開き、「EXTRAへ戻る」で画面へ戻る。
//   5. この機能より前のセーブ（斧投げの体験済み）からも拾って開く。
//   6. 縦持ち（縦画面）でも同じ画面が縦の並べ方で出る。
//   7. DJ はフライヤーで選び、最初の2曲は EXTRA を閉じるまでパーティごとに覚える。
import assert from "node:assert/strict";
import { suite, baseURL, storageSnapshot } from "./support.mjs";

const t = (id) => `[data-test="${id}"]`;
const KEY = "suien_remake_extra_played";
const GAMES = ["axe", "trpg", "dj", "camel", "desert"]; // 店番・てつこ・一台勝負はミニゲームとして扱わない
const portrait = { viewport: { width: 390, height: 844 } };
const ready = async (page) => {
  await page.locator("#boot").waitFor({ state: "detached", timeout: 30000 });
  await page.locator(".vt-tt-ready").waitFor();
};
const openExtra = async (page) => {
  await page.locator(t("vt-title-extra")).click();
  await page.locator(`${t("extra-screen")}:not([hidden])`).waitFor();
};
const chips = (page, id) => page.locator(`${t(`extra-chips-${id}`)} .xs-chip`).evaluateAll((ns) => ns.map((n) =>
  [n.querySelector("b").textContent, n.classList.contains("is-locked") ? "lock" : n.classList.contains("is-on") ? "on" : n.classList.contains("is-pick") ? "pick" : "info"]));
const waitForSlide = (page, game) => page.waitForFunction(id => {
  const slide = document.querySelector(".xs-slide.is-current");
  return slide?.dataset.game === id && Math.abs(slide.getBoundingClientRect().left - slide.parentElement.getBoundingClientRect().left) < 1;
}, game);
/** セーブ枠に state の形を書く（key は "auto" か手動の枠）。fill は value に中身を足す文。 */
const seedSave = (page, key, fill) => page.evaluate(async ({ key, fill }) => {
  const core = await import("./js/core/state.js");
  const value = core.newState();
  Object.assign(value, { chapter: 2, phase: "daily", day: 5, slot: 1 });
  value.growth ||= {};
  new Function("value", fill)(value);
  localStorage.setItem(key === "auto" ? core.SAVE_KEY : key, JSON.stringify(value));
}, { key, fill });

await suite("title_extra", async (check) => {
  await check("camel-shadow-style-recovery", async (page) => {
    await ready(page);
    await page.evaluate(key => localStorage.setItem(key, JSON.stringify(["axe", "camel"])), KEY);
    await page.reload(); await ready(page);
    await openExtra(page);
    await page.locator(t("extra-camel")).tap();
    await waitForSlide(page, "camel");
    await page.clock.install();
    const stalled = Promise.withResolvers();
    const hold = async route => { await stalled.promise; await route.continue(); };
    await page.route("**/camel-astra/style.css*", hold, { times: 1 });
    await page.route("**/camel-astra/result.css*", hold);
    const enter = page.locator(t("extra-play-camel"));
    try {
      const request = page.waitForRequest("**/camel-astra/style.css*");
      await enter.tap();
      await request;
      await page.locator(t("camel-game")).waitFor({ state: "attached" });
      assert(!await page.locator(t("camel-start")).isVisible());
      await page.clock.fastForward(16000);
      await enter.waitFor();
      assert.equal(await page.locator(t("camel-game")).count(), 0, "操作できない画面を閉じてあそびばに戻る");
      // 再入場では結果用のCSSだけ保留したまま。スタート画面と閉じる操作には不要。
      await enter.tap();
      await page.locator(t("camel-start")).waitFor();
      await page.clock.fastForward(16000);
      await page.locator(t("camel-close")).tap();
      await enter.waitFor();
    } finally { stalled.resolve(); }
  }, { ...portrait, hasTouch: true, isMobile: true });

  await check("hidden-until-the-axe", async (page) => {
    await ready(page);
    // 旧舞台の fixture では裏にある横タイトルの登場が遅く、準備中は最初のキーを演出スキップに使う。
    await page.locator("#screen > .title.enter:not(.is-ready)").waitFor({ state: "detached" });
    assert.equal(await page.locator(t("vt-title-extra")).count(), 0);
    // ↑↓は押せない「つづきから」を飛ばす。
    assert(await page.locator(t("vt-title-continue")).isDisabled());
    assert(await page.locator(t("vt-title-gallery")).isEnabled());
    await page.locator(t("vt-title-new")).hover(); await page.mouse.move(10, 40);
    assert.equal(await page.locator(t("vt-title-new")).getAttribute("aria-current"), "true");
    await page.keyboard.press("ArrowDown");
    // 縦のキー操作は、場面がキーを使ったか確かめてから次のタスクで動く。
    await page.locator(`${t("vt-title-gallery")}[aria-current="true"]`).waitFor();
    assert.deepEqual(await page.locator('.vt-tt-item[aria-current="true"]').evaluateAll(ns => ns.map(n => n.dataset.test)), ["vt-title-gallery"]);
    assert.equal(await page.locator(t("extra-screen")).count(), 0);
    assert.equal(await page.evaluate((key) => localStorage.getItem(key), KEY), null);
  }, portrait);

  await check("screen-locks-and-axe-round-trip", async (page) => {
    const legacyArt = [];
    page.on("request", request => {
      const path = new URL(request.url()).pathname;
      if (/\/ui\/axe_throw\/(?:target_board_watl_c_800|throwing_axe)\.webp$/.test(path)) legacyArt.push(path);
    });
    await ready(page);
    await page.evaluate((key) => localStorage.setItem(key, JSON.stringify(["axe", "dj"])), KEY);
    await page.reload(); await ready(page);
    const before = await storageSnapshot(page);
    assert.deepEqual(await page.locator(t("vt-title-extra")).evaluate((n) => [n.querySelector(".vt-tt-en").textContent, n.querySelector(".vt-tt-ja").textContent]),
      ["EXTRA", "あそびば"]);
    await openExtra(page);
    assert.equal(await page.locator(`${t("extra-count")} b`).textContent(), "2");
    // スライドは5枚。遊んでいない遊びは「？？？」と鍵。下の並びも同じ数
    const slides = await page.locator(".xs-slide").evaluateAll((ns) => ns.map((n) => [n.dataset.game, n.querySelector(".xs-name").textContent, n.classList.contains("is-locked"),
      n.querySelectorAll(".xs-shot").length, n.querySelectorAll(".xs-thumb").length]));
    assert.deepEqual(slides, GAMES.map((id) => ["axe", "dj"].includes(id) ? [id, { axe: "斧投げ", dj: "DJ" }[id], false, 3, 3] : [id, "？？？", true, 3, 0]));
    assert.deepEqual(await page.locator(`${t("extra-pager")} .xs-dot`).evaluateAll((ns) => ns.map((n) => n.textContent)), ["斧投げ", "？？？", "DJ", "？？？", "？？？"]);
    // 遊んだ遊びには題字のロゴ（EXT06）。題字・枠の絵などの部品（EXT07）とロゴの絵が読めている
    assert.deepEqual(await page.locator(".xs-slide:not(.is-locked) .xs-logo").evaluateAll((ns) => ns.map((n) => n.getAttribute("src"))),
      ["axe-rush/logo.svg", "img/ui/dj/logo.webp"]);
    await page.waitForFunction(() => [...document.querySelectorAll(".xs-slide:not(.is-locked) .xs-logo, .xs-frame-art, .xs-wordmark")]
      .every((n) => n.complete && n.naturalWidth > 0));
    // 最初は遊んだ中の先頭（斧投げ）。枠の写真が読めていて、小さな絵で切り替わる
    assert.equal(await page.locator(".xs-slide.is-current").getAttribute("data-game"), "axe");
    await page.waitForFunction(() => [...document.querySelectorAll(".xs-slide.is-current .xs-shot")].every((n) => n.complete && n.naturalWidth >= 768));
    await page.locator(t("extra-thumb-axe-2")).click();
    assert.deepEqual(await page.locator(`${t("extra-frame-axe")} .xs-shot`).evaluateAll((ns) => ns.map((n) => n.classList.contains("on"))), [false, true, false]);
    // セーブが無いので段は初級だけが開き、いちばん上の開いた段を選んでおく
    assert.deepEqual(await chips(page, "axe"), [["練習", "pick"], ["初級", "on"], ["中級", "lock"], ["上級", "lock"]]);
    // 次の矢印で、まだ遊んでいない遊び（ボドゲカフェ）のスライドへ。説明だけで、あそぶは押せない
    await page.locator(t("extra-next")).click();
    await waitForSlide(page, "trpg");
    assert.equal(await page.locator(t("extra-name-trpg")).textContent(), "？？？");
    assert(await page.locator(t("extra-play-trpg")).isDisabled());
    // 練習を開いて中断し、AXE RUSH のタイトルから「戻る」で元のスライドへ。
    await page.locator(t("extra-axe")).click();
    await waitForSlide(page, "axe");
    await page.locator(t("extra-chip-axe-practice")).click();
    await page.locator(t("extra-play-axe")).click();
    await page.locator(t("extra-host-axe")).waitFor();
    assert(await page.locator(t("extra-screen")).isHidden());
    const lobby = page.locator(".axe-rush .home");
    await lobby.waitFor({ timeout: 20000 });
    assert.match(await lobby.locator(".hero").getAttribute("alt"), /はじめ/);
    await lobby.locator('[data-mode="practice"]').click();
    await page.locator('[data-test="axe-game"][data-mode="practice"][data-phase="choice"]').waitFor();
    assert.equal(await page.locator(".axe-rush .dialogue.solo").count(), 1);
    assert.deepEqual(legacyArt, [], "タイトルとEXTRAのAXE RUSHで旧単体版の的や斧を読まない");
    await page.locator(t("axe-cancel")).click();
    await lobby.waitFor();
    assert.equal((await lobby.locator(t("axe-cancel")).innerText()).trim(), "戻る");
    await lobby.locator(t("axe-cancel")).click();
    await page.locator(t("extra-host-axe")).waitFor({ state: "detached" });
    await page.locator(`${t("extra-screen")}:not([hidden])`).waitFor();
    assert.equal(await page.locator(".xs-slide.is-current").getAttribute("data-game"), "axe");
    await page.locator(t("extra-close")).click();
    await page.locator(t("extra-screen")).waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => document.body.dataset.screen), "title");
    // 本編のセーブ・設定は変わらない
    assert.deepEqual(await storageSnapshot(page), before);
  }, portrait);

  await check("progress-comes-from-the-furthest-save", async (page) => {
    await ready(page);
    await page.evaluate((key) => localStorage.setItem(key, JSON.stringify(["axe", "dj"])), KEY);
    // オートセーブは斧投げの初級クリアまで。手動の枠1は中級クリアまで（こちらがいちばん進んでいる）。DJ は初級クリア
    await seedSave(page, "auto", 'value.flags._axe_lesson_done = true; value.growth.playTiers = { axe: { cleared: ["easy"] }, dj: { cleared: ["easy"] } };');
    await seedSave(page, "suien_remake_slot1", 'value.growth.playTiers = { axe: { cleared: ["easy", "normal"] } };');
    await page.reload(); await ready(page);
    await openExtra(page);
    assert.deepEqual(await chips(page, "axe"), [["練習", "pick"], ["初級", "pick"], ["中級", "pick"], ["上級", "on"]]);
    // クリアした段には印
    assert.equal(await page.locator(`${t("extra-chips-axe")} .xs-chip.is-cleared`).count(), 2);
    await page.locator(t("extra-dj")).click();
    await waitForSlide(page, "dj");
    assert.deepEqual(await chips(page, "dj"), [["SET 1", "pick"], ["SET 1", "pick"], ["SET 2", "on"], ["SET 3", "lock"]]);
    // キーでも選べる: ← で斧投げへ、↑ で段をひとつ下へ、Esc でとじる
    await page.keyboard.press("ArrowLeft"); await waitForSlide(page, "trpg");
    await page.keyboard.press("ArrowLeft"); await waitForSlide(page, "axe");
    await page.keyboard.press("ArrowUp");
    assert.deepEqual((await chips(page, "axe")).find(([, state]) => state === "on"), ["中級", "on"]);
    await page.keyboard.press("Escape");
    await page.locator(t("extra-screen")).waitFor({ state: "detached" });
  }, portrait);

  await check("camel-does-not-wait-for-race-art", async (page) => {
    await ready(page);
    await page.evaluate(key => localStorage.setItem(key, JSON.stringify(["axe", "camel"])), KEY);
    await page.reload(); await ready(page);
    await openExtra(page);
    await page.locator(t("extra-camel")).tap();
    await waitForSlide(page, "camel");
    // 表紙よりも後で使う背景の応答が戻らない通信を再現。タイトルを閉じる操作まで通す。
    let resume;
    const stalled = new Promise(resolve => { resume = resolve; });
    const late = [];
    await page.route(/\/camel-astra\/(sunset|suv|hajime|dusk)\.webp$/, async route => {
      late.push(new URL(route.request().url()).pathname.split("/").pop());
      await stalled;
      await route.continue();
    });
    try {
      await page.locator(t("extra-play-camel")).tap();
      await page.locator(t("camel-start")).waitFor();
      await page.locator(t("camel-logo")).evaluate(image => image.decode());
      assert(late.includes("sunset.webp"), "走路の読み込みが終わらないうちにタイトルを操作できる");
      assert(!late.includes("dusk.webp"), "結果の絵は最初のメニューに不要");
      await page.locator(t("camel-close")).tap();
      await page.locator(t("extra-play-camel")).waitFor();
    } finally { resume(); }
  }, { ...portrait, hasTouch: true, isMobile: true });

  await check("camel-countdown-reuses-course", async (page) => {
    await ready(page);
    await page.evaluate(key => localStorage.setItem(key, JSON.stringify(["axe", "camel"])), KEY);
    await page.reload(); await ready(page);
    await openExtra(page);
    await page.locator(t("extra-camel")).tap();
    await waitForSlide(page, "camel");
    await page.locator(t("extra-play-camel")).tap();
    await page.locator(t("camel-start")).tap();
    const cup = page.locator("[data-cup=rookie]");
    await cup.waitFor();
    const canvas = page.locator(".race canvas");
    await canvas.evaluate(async node => {
      await Promise.all(["sunset.webp", "suv.webp"].map(name => {
        const image = new Image();
        image.src = "./camel-astra/" + name;
        return image.decode();
      }));
      const ctx = node.getContext("2d"), draw = ctx.drawImage;
      node.skies = 0;
      ctx.drawImage = function(image, ...args) {
        if (image.src?.endsWith("/sunset.webp")) node.skies++;
        return draw.call(this, image, ...args);
      };
    });
    const start = new Date("2026-12-01T00:00:00Z");
    await page.clock.install({ time: start });
    await page.clock.pauseAt(new Date(+start + 60000));
    await cup.evaluate(button => button.click());
    const redraws = () => canvas.evaluate(node => node.skies);
    await page.clock.runFor(250);
    const first = await redraws();
    assert(first >= 1, "出走前の空を描く");
    await page.clock.runFor(1000);
    assert.equal(await page.locator(".race .banner span").textContent(), "2");
    assert.equal(await redraws(), first, "カウントの数字だけ進み、静止した走路は描き直さない");
    await canvas.evaluate(node => node.dispatchEvent(new Event("contextrestored")));
    await page.clock.runFor(100);
    assert(await redraws() > first, "描画面の復帰時はカウント中でも描き直す");
    const restored = await redraws();
    await page.clock.runFor(1800);
    assert(await redraws() > restored, "カットインの後は走路も動く");
    assert(await page.locator(t("camel-voice")).isVisible());
  }, { ...portrait, hasTouch: true, isMobile: true });

  await check("dj-party-flyers", async (page) => {
    await page.evaluate((key) => localStorage.setItem(key, JSON.stringify(["axe", "dj"])), KEY);
    await seedSave(page, "auto", 'value.dj = { sets: { 1: { plays: 1, best: { rank: "B", total: 68 } } }, openings: { mirror: ["housecopter", "boogie"] } };');
    await page.reload(); await ready(page);
    const before = await storageSnapshot(page);
    await openExtra(page);
    await page.locator(t("extra-dj")).tap();
    await waitForSlide(page, "dj");
    const slide = page.locator(t("extra-slide-dj"));
    await page.waitForFunction(() => [...document.querySelectorAll(".xs-flyer")].every(n => n.complete && n.naturalWidth > 0));
    assert.deepEqual(await slide.locator(".xs-flyer").evaluateAll(ns => ns.map(n => n.alt)),
      ["MIRROR BALL House / Disco", "HEAT WAVE EDM / House", "RUSH Techno / Trance", "AFTERGLOW Synthwave / Breaks"]);
    assert.deepEqual(await slide.locator(".xs-tier").allTextContents(), ["初級", "初級", "中級", "上級"]);
    assert.match(await slide.locator(".xs-line").textContent(), /RUSH/);
    assert(await slide.evaluate(n => n.querySelector(".xs-play").getBoundingClientRect().bottom <= document.querySelector(".xs-pager").getBoundingClientRect().top));
    const dj = page.frameLocator(t("dj-frame"));
    const launch = async (id, name, pair) => {
      await page.locator(t(`extra-chip-dj-${id}`)).tap();
      assert((await slide.locator(".xs-line").textContent()).includes(name));
      await page.locator(t("extra-play-dj")).tap();
      await dj.locator("#title-start").waitFor();
      await dj.locator(".opening-slot b").first().waitFor();
      assert.equal(await dj.locator("#party-name").textContent(), name);
      assert.deepEqual(await dj.locator(".opening-slot b").allTextContents(), pair);
    };
    const exit = async () => {
      await dj.locator("#title-exit").tap();
      await page.locator(t("extra-play-dj")).waitFor();
    };
    await launch(1, "MIRROR BALL", ["Housecopter", "Disco Boogie"]);
    await dj.locator("#title-library").tap();
    await dj.locator('[data-track="electroSwing"]').tap();
    await dj.locator('[data-track="keepMovin"]').tap();
    await dj.locator("#library-apply").tap();
    await exit();
    await launch("festival", "HEAT WAVE", ["Coast Light", "High Wire"]);
    await exit();
    await launch(2, "RUSH", ["Magpie", "Trance City"]);
    await exit();
    await launch(1, "MIRROR BALL", ["Electro Swing", "Keep On Movin'"]);
    await exit();
    await page.locator(t("extra-close")).tap();
    await page.locator(t("extra-screen")).waitFor({ state: "detached" });
    assert.deepEqual(await storageSnapshot(page), before);
  }, { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });

  await check("board-game-cafe-opens-the-saved-shelf", async (page) => {
    await ready(page);
    await page.evaluate((key) => localStorage.setItem(key, JSON.stringify(["axe", "trpg"])), KEY);
    const owned = await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const { loadTrpgClubResources } = await import("./js/trpg/index.js");
      const { trpgTrialState } = await import("./js/trpg/trial-state.js");
      const { catalog } = await loadTrpgClubResources();
      const value = trpgTrialState(core.newState(), catalog, "ready");
      value.trpg.owned = value.trpg.owned.slice(0, 2);
      localStorage.setItem(core.SAVE_KEY, JSON.stringify(value));
      return value.trpg.owned.length;
    });
    await page.reload(); await ready(page);
    await openExtra(page);
    await page.locator(t("extra-trpg")).click();
    await waitForSlide(page, "trpg");
    assert.deepEqual(await chips(page, "trpg"), [[`本 ${owned}冊`, "info"], ["物語 0", "info"]]);
    const before = await storageSnapshot(page);
    // 棚の一覧を受け取れなかった時は、閉じるボタンの出ない卓を残さず EXTRA に戻す。
    await page.route("**/data/trpg_catalog.json", route => route.fulfill({ contentType: "application/json", body: "{" }), { times: 1 });
    const failed = page.waitForResponse("**/data/trpg_catalog.json");
    await page.locator(t("extra-play-trpg")).click();
    await failed;
    await page.locator(`${t("extra-screen")}:not([hidden])`).waitFor();
    assert.equal(await page.locator(t("extra-host-trpg")).count(), 0);
    assert.deepEqual(await storageSnapshot(page), before);
    await page.locator(t("extra-play-trpg")).click();
    await page.locator(t("extra-host-trpg")).waitFor();
    const close = page.locator(t("trpg-campaign-close")).first();
    await close.waitFor({ timeout: 30000 });
    assert.equal((await close.textContent()).trim(), "EXTRAへ戻る");
    await close.click();
    await page.locator(`${t("extra-screen")}:not([hidden])`).waitFor();
    assert.deepEqual(await storageSnapshot(page), before);
  }, portrait);

  await check("older-save-opens-extra", async (page) => {
    await ready(page);
    await seedSave(page, "auto", "value.chapter = 1; value.day = 6; value.flags._axe_lesson_done = true;");
    await page.reload(); await ready(page);
    assert.equal(await page.locator(`${t("vt-title-extra")} .vt-tt-en`).textContent(), "EXTRA");
    // 拾った分は端末の記録にも残す（後でセーブを消しても開いたまま）
    assert.deepEqual(JSON.parse(await page.evaluate((key) => localStorage.getItem(key), KEY)), ["axe"]);
    assert(await page.locator(t("vt-title-continue")).isEnabled());
    assert.equal(await page.locator(t("vt-title-load")).count(), 0);
  }, portrait);

  await check("short-screen-fits-each-game", async page => {
    await page.evaluate(([key, games]) => localStorage.setItem(key, JSON.stringify(games)), [KEY, GAMES]);
    await page.reload(); await ready(page);
    await openExtra(page);
    await page.evaluate(() => document.fonts.ready);
    for (const game of GAMES) {
      await page.locator(t(`extra-${game}`)).tap();
      await waitForSlide(page, game);
      const layout = await page.locator(t(`extra-slide-${game}`)).evaluate(slide => {
        const play = slide.querySelector(".xs-play").getBoundingClientRect();
        const pager = document.querySelector(".xs-pager").getBoundingClientRect();
        const text = [...slide.querySelectorAll(".xs-chip b, .xs-note, .xs-line, .xs-tier")];
        return {
          visible: play.bottom <= pager.top && play.height >= 44,
          fits: [...slide.querySelectorAll(".xs-chip")].every(n => n.scrollWidth <= n.clientWidth + 1),
          readable: text.every(n => parseFloat(getComputedStyle(n).fontSize) >= 12),
        };
      });
      assert.deepEqual(layout, { visible: true, fits: true, readable: true }, game);
    }
    // 安全領域に加え、ブラウザの操作バーで高さが減っても写真と「あそぶ」を一緒に表示する。
    const device = await page.context().newCDPSession(page);
    for (const [width, height, top] of [[393, 852, 59], [390, 740, 47]]) {
      await page.setViewportSize({ width, height });
      await device.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, bottom: 34 } });
      await page.locator(t("extra-dj")).tap();
      await waitForSlide(page, "dj");
      const slide = await page.locator(t("extra-slide-dj")).boundingBox();
      const frame = await page.locator(t("extra-frame-dj")).boundingBox();
      const play = await page.locator(t("extra-play-dj")).boundingBox();
      const pager = await page.locator(t("extra-pager")).boundingBox();
      assert(frame.y >= slide.y && frame.height >= 56);
      assert(play.y + play.height <= Math.min(slide.y + slide.height, pager.y), `${width}×${height}`);
    }
    await page.locator(t("extra-close")).tap();
    await page.locator(t("extra-screen")).waitFor({ state: "detached" });
  }, { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });

  await check("portrait-vertical-look", async (page) => {
    const extra = page.locator(t("vt-title-extra"));
    assert.equal(await extra.count(), 0);
    const subtitles = async (id) => page.locator(`${t(id)} .vt-tt-ja`).evaluate(n => {
      const { fontSize, fontWeight } = getComputedStyle(n);
      return { text: n.textContent, fontSize, fontWeight };
    });
    const backup = await subtitles("vt-title-save-transfer");
    assert.equal(await page.locator(`${t("vt-title-save-transfer")} .vt-tt-en`).textContent(), "DATA");
    assert.deepEqual(backup, { ...await subtitles("vt-title-config"), text: "引き継ぎ&バックアップ" });
    await page.evaluate((key) => localStorage.setItem(key, JSON.stringify(["axe"])), KEY);
    await page.reload(); await ready(page);
    await extra.waitFor({ timeout: 30000 });
    await extra.tap();
    await page.locator(`${t("extra-screen")}:not([hidden])`).waitFor();
    await page.waitForTimeout(500);
    const m = await page.evaluate(() => {
      const box = (sel) => document.querySelector(sel).getBoundingClientRect();
      return { frame: box(".xs-slide.is-current .xs-frame"), info: box(".xs-slide.is-current .xs-info"), play: box(".xs-slide.is-current .xs-play"),
        pager: box(".xs-pager"), w: innerWidth, h: innerHeight };
    });
    // 縦の並べ方: 枠を上、題と札を下に。「あそぶ」は横いっぱいに近く、下の並びより上
    assert(m.frame.left >= 0 && m.frame.right <= m.w && m.info.top >= m.frame.bottom - 1, JSON.stringify(m));
    assert(m.play.width >= m.w * 0.7 && m.play.bottom <= m.pager.top + 1 && m.pager.bottom <= m.h, JSON.stringify(m));
    // 指で横に流すと、止まった所のスライドが今のスライドになる
    await page.locator(t("extra-track")).evaluate((n) => n.scrollTo({ left: n.clientWidth * 4, behavior: "auto" }));
    await waitForSlide(page, "desert");
    assert.equal(await page.locator(t("extra-name-desert")).textContent(), "？？？");
    assert.equal(await page.locator(".xs-dot.is-current").getAttribute("data-test"), "extra-desert");
    await page.locator(t("extra-close")).tap();
    await page.locator(t("extra-screen")).waitFor({ state: "detached" });
  }, { ...portrait, isMobile: true, hasTouch: true });
}, { isMobile: false, hasTouch: false, entry: new URL("?look=vertical", baseURL).href, readySelector: t("vt-title-new") });
