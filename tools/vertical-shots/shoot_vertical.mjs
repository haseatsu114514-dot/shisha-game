#!/usr/bin/env node
// 水煙前線 -EN:CODE- 縦画面（?look=vertical）の主要画面を撮る。
// 変更前（before）と変更後（after）を同じ手順・同じ乱数で撮って見比べるための道具。
//
// 使い方（くわしくは ./README.md）:
//   node shoot_vertical.mjs <出力フォルダ> [--base http://127.0.0.1:8123/remake/] [--only id1,id2] [--no-short] [--headed]
//   例: node shoot_vertical.mjs ../before
//       node shoot_vertical.mjs ../after
//
// しくみ:
// - 本編（remake/index.html?look=vertical）を 390×844（deviceScaleFactor 2・タッチ）で開き、
//   各場面をゲームの開発用の入口（モジュールの関数・window.__remake.dev）で直接開いて撮る。
//   開き方は remake/test/browser/look_vertical.mjs ほかの検査と同じ手順をなぞっている。
// - 場面ごとに新しいブラウザの文脈（保存も空）で開くので、場面どうしは影響しない。
// - Math.random と crypto.getRandomValues は毎回同じ値になるように固定する（--no-seed で外す）。
// - 撮れなかった場面は止まらずに次へ進み、<出力フォルダ>/results.json と results.md に理由を残す。
// - ゲームのコードは一切変えない。セーブ・設定はこの道具が開く使い捨てのブラウザの中だけ。

import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { seedChapterTwoDelivery, seedChapterThree } from "../../remake/test/browser/look_chapter_seeds.mjs";

// ---------------------------------------------------------------- 引数
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name, fallback = null) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : fallback; };
const VALUE_FLAGS = ["--base", "--only"];
const outDir = path.resolve(args.find((a, i) => !a.startsWith("--") && !(i > 0 && VALUE_FLAGS.includes(args[i - 1]))) || "before");
const BASE = opt("--base", process.env.BASE_URL || "http://127.0.0.1:8123/remake/");
const ONLY = (opt("--only", "") || "").split(",").map((s) => s.trim()).filter(Boolean);
const WITH_SHORT = !flag("--no-short");
const SEED = !flag("--no-seed");
const FIXED = flag("--fixed-time");
const timedScenes = new Set(["24-craft-holes-punch", "25-craft-heat", "27-craft-dodge", "28-craft-pull", "30-craft-result-holes", "40-floor", "50-tournament-interval", "51-tournament-vote"]);

// 動く場面だけ、操作を始める前に Playwright の時計を止め、同じ時間だけ進める。
// 読み込みの速さで比較するコマがずれるのを防ぐ。画像や判定値は変えない。
async function pauseClock(page) {
  // requestAnimationFrame の開始位置も 16ms の境界にそろえる。
  const start = await page.evaluate(() => Date.now() + 512 - performance.now() % 16);
  await page.clock.pauseAt(new Date(start));
  await page.clock.runFor(16);
}
async function runUntil(page, condition, limit = 200) {
  for (let i = 0; i < limit; ++i) {
    await page.clock.runFor(64);
    if (await page.evaluate(condition)) return;
  }
  throw new Error("撮影地点まで進みませんでした: " + condition);
}
const HEADED = flag("--headed");
const ENTRY = `${BASE}${BASE.includes("?") ? "&" : "?"}look=vertical`;

const TALL = { width: 390, height: 844 };
const SHORT = { width: 320, height: 568 };

fs.mkdirSync(outDir, { recursive: true });

// ---------------------------------------------------------------- 小道具
const t = (id) => `[data-test="${id}"]`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const scene = (page) => page.evaluate(() => window.__verticalLook?.scene?.() || "");
const waitScene = (page, name, timeout = 20000) =>
  page.waitForFunction((name) => window.__verticalLook?.scene?.() === name, name, { timeout });

/** 十字キー（扇の形）の押したい向きの所を押す。 */
async function pad(page, dir) {
  const box = await page.locator(t("vt-dpad")).boundingBox();
  const at = { up: [0.5, 0.14], down: [0.5, 0.86], left: [0.14, 0.5], right: [0.86, 0.5] }[dir];
  await page.touchscreen.tap(box.x + box.width * at[0], box.y + box.height * at[1]);
}
const pressA = (page) => page.locator(t("vt-a")).tap();

/** 会話を速送りにし、選択肢は先頭を選ぶ（場面へ早く着くため）。 */
const arm = (page) => page.evaluate(async () => {
  const vn = await import("./js/vn/engine.js");
  vn.vnTest.turbo = true; vn.vnTest.choose = () => 0;
});
/** 速送りを切って、1ページずつ自分で送る。 */
const manual = (page) => page.evaluate(async () => {
  const vn = await import("./js/vn/engine.js");
  vn.vnTest.turbo = false; vn.vnTest.choose = null;
  const core = await import("./js/core/state.js");
  Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false }); core.saveConfig();
});
/** 会話の1ページが打ち終わる（次へ印か選択肢が出る）まで待つ。 */
const typed = (page) => page.waitForFunction(() => document.querySelector(
  ':root[data-vt-only="on"] .vt-shell[data-scene="vn"] :is(.vt-next:not([hidden]), .vt-choices:not([hidden]) > .vt-choice), #vn .vn-next.show, #vn .vn-choices.show'), null, { timeout: 15000 });

/** 書体と、画面に入っている画像の読み込みを待ってから、動きが落ち着くまで少し待つ。 */
async function settle(page, ms = 800) {
  await page.evaluate(async () => {
    await document.fonts?.ready;
    // 仮想時計を止めている間はページ内の setTimeout も止まる。画面外の遅延読み込みは待たない。
    const pending = [...document.images].filter(img => !img.complete && (img.loading !== "lazy" || img.getClientRects().length));
    await Promise.all(pending.map((img) => new Promise((resolve) => {
      img.addEventListener("load", resolve, { once: true });
      img.addEventListener("error", resolve, { once: true });
      setTimeout(resolve, 5000);
    })));
  }).catch(() => {});
  await sleep(ms);
}

// 盤の縮小アニメーション中にアイコンが届くと、同じ盤でも小画面の輪郭に差が出る。
// --fixed-time の時は端末の「動きを減らす」を使い、カメラが静止した盤を撮る。
async function setupBoard(page) {
  await setupDaily(page);
  if (FIXED) await page.emulateMedia({ reducedMotion: "reduce" });
}
async function settleBoard(page) {
  await settle(page);
  await page.waitForFunction(() => !document.querySelector("#toasts > .toast, .vt-notices .vt-notice"));
}

// ---------------------------------------------------------------- 地図・日常の準備（look_vertical.mjs の setupDaily と同じ）
/** 第1章 DAY5 の昼の地図を、本物の日常ループ（runDaily）で出す。 */
async function setupDaily(page, { slot = 0, talk = false, mapTutorial = false } = {}) {
  await arm(page);
  await page.evaluate(async ({ slot, talk, mapTutorial }) => {
    const core = await import("./js/core/state.js");
    const s = core.newGame();
    Object.assign(s, { phase: "daily", chapter: 1, day: 5, slot, money: 42000, stamina: 80, weatherSeed: 1234 });
    Object.assign(s.flags, { _morning_5: true, _errand_scout_done: true, _delivery_adam_done: true, _delivery_minto_done: true,
      _lime_tut: 1, _lime_opened: true, _intro_minto: true, known_name_minto: true, _award_tutorial: 4 });
    if (!mapTutorial) s.flags._vertical_map_tutorial_done = true;
    for (const id of ["minto", "naru", "adam", "tsumugi", "rio"]) s.met[id] = true;
    s.contacts.push("minto", "naru", "tsumugi");
    Object.assign(s.affinity, { minto: 40, sumi: 22, naru: 12, tsumugi: 66 });
    if (talk) s.inbox.push(
      { id: "vt-unread", originId: "vt-unread", day: 4, chapter: 1, read: false, done: false, log: [],
        msg: { id: "vt-unread", sender: "naru", type: "chat", messages: ["おつかれさん"] } },
      { id: "vt-talk", originId: "vt-talk", day: 4, chapter: 1, read: true, done: true, log: [{ text: "こちらこそ", me: true }],
        msg: { id: "vt-talk", sender: "minto", type: "chat", messages: ["きのうはありがと！"] } },
    );
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false }); core.saveConfig();
    core.save(); core.load();
    (await import("./js/chapters/ch1.js")).setupHooks();
    (await import("./js/core/ui.js")).clearScreen();
    window.dailyRun = (await import("./js/daily/calendar.js")).runDaily({ untilDay: 14, nightEvents: {} })
      .catch((error) => { window.dailyError = String(error.stack || error); });
  }, { slot, talk, mapTutorial });
  await page.locator("#screen .map:not(.done)").waitFor({ state: "attached", timeout: 20000 });
  await page.waitForFunction(() => !document.querySelector('.map[data-revealing="true"]'));
  if (!mapTutorial) await waitScene(page, "map");
}

/** 地図のピンを選ぶ（選んでいなければ押す）。 */
async function pickMapPin(page, id) {
  const pin = page.locator(`.vt-pin[data-spot="${id}"]`);
  await pin.waitFor({ state: "attached" });
  if (await pin.getAttribute("aria-current") !== "true") await pin.locator(".vt-pin-hit").evaluate((node) => node.click());
  await page.waitForFunction((id) => document.querySelector('.vt-pin[aria-current="true"]')?.dataset.spot === id, id);
}
/** 行き先の一覧（いちばん下の店を選んで十字キーの下）。 */
async function openMapList(page) {
  await page.locator(".vt-pin").first().waitFor({ state: "attached" });
  const lowest = await page.locator(".vt-pin").evaluateAll((nodes) => nodes
    .map((node) => ({ id: node.dataset.spot, y: parseFloat(node.style.top) }))
    .sort((a, b) => b.y - a.y)[0]?.id);
  await pickMapPin(page, lowest);
  await page.locator(t("vt-dp-down")).evaluate((node) => node.click());
  await page.locator(t("vt-map-list")).waitFor();
}
async function selectRow(page, id) {
  await openMapList(page);
  await page.locator(t("vt-row-" + id)).tap();
  await page.waitForFunction((id) => document.querySelector('.vt-pin[aria-current="true"]')?.dataset.spot === id, id);
}

// ---------------------------------------------------------------- シーシャ作り（look_vertical.mjs の runCraftStep と同じ）
/** 工程を1つだけ、作業台を開いて始める。mode は tutorial（初回の説明つき）／rehearsal など。 */
const runCraftStep = (page, { module, fn, mode = "tutorial", setup = null, auto = null, care = false, owned = null }) =>
  page.evaluate(async ({ module, fn, mode, setup, auto, care, owned }) => {
    try { localStorage.removeItem("suien_step_intro"); } catch {}
    const core = await import("./js/core/state.js");
    const s = core.newGame(); Object.assign(s, { phase: "daily", chapter: 1, day: 2, slot: 0 });
    if (owned) for (const id of owned) if (!s.owned.includes(id)) s.owned.push(id);
    (await import("./js/core/ui.js")).clearScreen();
    const session = await import("./js/craft/session.js");
    session.craftTest.auto = auto;
    const cs = care ? (await import("./js/craft/practice.js")).newCarePracticeSession(mode) : session.newSession(mode);
    window.vtCraft = cs;
    if (setup) Object.assign(cs, setup);
    await session.openBench(cs, {}).ready;
    window.vtStepDone = false;
    const run = (await import(module))[fn];
    (care ? run(cs, { round: 1 }) : run(cs)).then(() => { window.vtStepDone = true; }, (error) => { window.vtCraftError = String(error.stack || error); });
  }, { module, fn, mode, setup, auto, care, owned });

/** 説明のスポットライトが出ていれば true。 */
async function spotShown(page, timeout = 8000) {
  return page.locator(t("vt-craft-tut")).waitFor({ state: "visible", timeout }).then(() => true, () => false);
}
/** スポットライトを最後の段まで送り、「やってみる」で閉じる。 */
async function finishSpots(page, fixed = false) {
  const tut = page.locator(t("vt-craft-tut"));
  if (!(await tut.isVisible())) return;
  const [now, count] = await page.evaluate(() => ["index", "count"].map((key) => Number(document.querySelector('[data-test="vt-craft-tut"]').dataset[key])));
  for (let i = now; i < count; i++) {
    await tut.tap({ position: { x: 24, y: 24 } });
    await page.waitForFunction((n) => document.querySelector('[data-test="vt-craft-tut"]').dataset.index === String(n), i + 1);
  }
  if (fixed) {
    await pauseClock(page);
    await page.locator(t("vt-craft-tut-go")).evaluate(node => node.click());
    await runUntil(page, () => !!(document.querySelector(".countdown") || document.querySelector(".bench")?.craftCountdown));
    await runUntil(page, () => !(document.querySelector(".countdown") || document.querySelector(".bench")?.craftCountdown));
    await page.clock.runFor(400);
  } else await page.locator(t("vt-craft-tut-go")).tap();
  await tut.waitFor({ state: "hidden", timeout: 10000 }).catch(() => {});
}
// 自動操作は結果を120msで閉じるため、両方の描画方式で「次へ」を同じ状態にして撮る。
async function holdCraftResult(page) {
  await page.evaluate(() => {
    const wait = setInterval(() => {
      const result = document.querySelector(".bench-panel")?.craftResult || document.querySelector(".result-card .rc-next");
      if (result) {
        result.disabled = true;
        clearInterval(wait);
      }
    }, 10);
  });
}
const craftError = (page) => page.evaluate(() => window.vtCraftError || "");

// ---------------------------------------------------------------- 店番（portrait_live_scenes.mjs と同じ）
const floorOpen = (page) => page.waitForSelector(t("vt-floor"), { timeout: 30000 });
const floorLive = (page) => page.waitForFunction(() => {
  const phone = document.querySelector('[data-test="vt-floor"]')?.shadowRoot?.querySelector(".phone");
  return phone?.dataset.flMode === "live" && phone.dataset.band !== "true";
}, null, { timeout: 20000 });
const floorAct = (page, act) => page.locator(`${t("vt-floor")} [data-act="${act}"]`).first().tap();

/** ミニゲームの前に、第2章の日常の状態だけ作る（portrait_live_scenes.mjs の start）。 */
async function blankDay(page, progress = {}) {
  await page.evaluate(async (progress) => {
    const { newGame } = await import("./js/core/state.js");
    const { clearScreen } = await import("./js/core/ui.js");
    Object.assign(newGame(), { chapter: 2, phase: "daily", day: 18, slot: 1 }, progress);
    clearScreen();
  }, progress);
}
const nativeScene = (page, name) => page.waitForFunction((name) => document.getElementById("stage").dataset.portraitScene === name, name, { timeout: 30000 });

// ---------------------------------------------------------------- 場面の一覧
// id は撮影ファイルの頭に付く番号と名前。short: true の場面は 320×568 でも撮る。
// shoot(name, 説明) を呼ぶたびに1枚。name はファイル名（番号と大きさは自動で付く）。
const SCENES = [
  // ===== タイトル =====
  { id: "01-title", title: "タイトル（セーブなし）", short: true, run: async (page, shoot) => {
    await page.locator(".vt-tt.vt-tt-ready").waitFor({ timeout: 20000 });
    await settle(page, 1500);
    await shoot("title-fresh", "起動直後のタイトル。セーブなし（つづきからは押せない）");
  } },
  { id: "02-title-save", title: "タイトル（セーブあり）・はじめからの確認", run: async (page, shoot) => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      Object.assign(core.newGame(), { chapter: 1, phase: "daily", day: 7 });
      core.save();
      (await import("./js/scenes/title.js")).showTitle();
    });
    await waitScene(page, "title");
    await page.locator(".vt-tt.vt-tt-ready").waitFor();
    await settle(page, 1500);
    await shoot("title-with-save", "第1章 DAY7 のセーブがある時のタイトル（つづきからに日付）");
    await page.locator(t("vt-title-new")).tap();
    await page.locator(t("vt-confirm-new")).waitFor();
    await settle(page);
    await shoot("title-new-confirm", "セーブがある時に「はじめから」を押した確認");
  } },
  { id: "03-title-config", title: "タイトル→設定", short: true, run: async (page, shoot) => {
    await page.locator(t("vt-title-config")).tap();
    await waitScene(page, "sheet");
    await settle(page);
    await shoot("title-config", "タイトルの「設定」");
  } },
  { id: "03-save-transfer", title: "引き継ぎとバックアップ・読み込みの確認", short: true, run: async (page, shoot) => {
    // 撮影用の保存にだけ固定の日時を入れ、確認画面の日時を揃える。
    const code = await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const save = { ...core.newGame(), day: 7, phase: "daily", savedAt: Date.UTC(2026, 11, 11) };
      localStorage.setItem(core.SAVE_KEY, JSON.stringify(save));
      return (await import("./js/scenes/save-transfer.js")).exportSaveText();
    });
    const control = id => page.locator(t("sheet-" + id));
    await page.locator(t("vt-title-save-transfer")).tap();
    await control("save-transfer-summary").waitFor();
    await settle(page);
    await shoot("hub", "引き継ぎ＆バックアップ");
    await control("save-import").tap();
    await control("import-pick").waitFor();
    await settle(page);
    await shoot("import", "ファイルの読み込み");
    await control("import-text").fill(code);
    await control("import-go").tap();
    await control("import-confirm").waitFor();
    await settle(page);
    await shoot("confirm", "読み込み前の確認");
    await control("import-abort").tap();
    await control("save-transfer-summary").waitFor();
    await settle(page);
    await shoot("cancel", "読み込みをやめて戻る");
  } },
  { id: "04-title-gallery", title: "タイトル→ギャラリー", run: async (page, shoot) => {
    await page.locator(t("vt-title-gallery")).tap();
    await settle(page, 2000);
    await shoot("title-gallery", "タイトルの「ギャラリー」を開いた所");
  } },

  // ===== 章題・登場カットイン・会話 =====
  { id: "05-chapter-title", title: "第1章の章題コール", run: async (page, shoot) => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"); const s = core.newGame(); Object.assign(s, { phase: "daily", chapter: 1, day: 1 });
      document.body.dataset.screen = "none"; (await import("./js/core/ui.js")).clearScreen();
      window.titleRun = (await import("./js/chapters/ch1-title-motion.js")).playCh1Title();
    });
    await page.locator('.vt-ct:not([hidden])[data-chapter="1"] img.vt-ct-art').waitFor({ timeout: 20000 });
    await settle(page, 1800);
    await shoot("chapter1-title-call", "第1章の章題（煙がつなぐ街）");
  } },
  { id: "05-chapter-two-title", title: "第2章の章題コール", run: async (page, shoot) => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      Object.assign(core.newGame(), { phase: "daily", chapter: 2, day: 15 });
      const ui = await import("./js/core/ui.js");
      document.body.dataset.screen = "none";
      ui.clearScreen();
      window.titleRun = ui.chapterTitle((await import("./js/core/chapter-title-art.js")).chapterTitleEntry(2));
    });
    await page.locator('.vt-ct:not([hidden])[data-chapter="2"] img.vt-ct-art').waitFor({ timeout: 20000 });
    await settle(page, 1800);
    await shoot("chapter2-title-call", "第2章の章題（才能の壁）");
  } },
  { id: "05-scene-cover", title: "地図を待つ一言と第2章の夜のつなぎ", run: async (page, shoot) => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const state = newGame();
      Object.assign(state, { phase: "daily", chapter: 2, day: 17, slot: 1 });
      state.flags._morning_17 = true;
      const ui = await import("./js/core/ui.js");
      document.body.dataset.screen = "none";
      ui.clearScreen();
      window.notice = ui.loadingNotice("マップを準備しています…", { test: "map-loading" });
      window.notice.onShow();
    });
    await page.locator(".vt-cover-line", { hasText: "マップを準備しています" }).waitFor();
    await settle(page);
    await shoot("loading", "地図を準備中の表示");
    await page.evaluate(async () => {
      const { runDaily } = await import("./js/daily/calendar.js");
      const { CH2_NIGHTS } = await import("./js/chapters/ch2-story-data.js");
      window.notice.onHide();
      const beat = CH2_NIGHTS.find(event => event.day === 3).beat;
      window.dailyRun = runDaily({ untilDay: 28, nightEvents: {}, slotEvent: () => ({ beat, run: () => new Promise(() => {}) }) });
    });
    await page.locator(".vt-cover-line", { hasText: "KEMURIYA" }).waitFor();
    await shoot("beat", "第2章の夜、なるの店へ向かう一行");
  } },
  { id: "06-talk-and-cutin", title: "会話（地の文→登場カットイン→話者1人）・LOG", short: true, run: async (page, shoot) => {
    await manual(page);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const s = core.newGame(); Object.assign(s, { phase: "daily", chapter: 1, day: 5, slot: 1 });
      (await import("./js/chapters/ch1.js")).setupHooks();
      (await import("./js/core/ui.js")).clearScreen();
      const { play } = await import("./js/vn/engine.js");
      window.sceneRun = play("ch1_naru_first", { bg: "res://assets/backgrounds/kemurikusa.png" });
    });
    await waitScene(page, "vn");
    await typed(page);
    await settle(page);
    await shoot("talk-first-page", "本編の会話 ch1_naru_first の最初のページ（KEMURIYA）");
    // なるの名乗りまで送る → 登場カットイン
    // AボタンのタップはこのPCでは反応が遅れてカットインを取り逃がすので、ページの中で直接送る（場面07と同じ手）
    await page.evaluate(async () => {
      const tick = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 300; i++) {
        if (document.querySelector(".vt-cv:not([hidden])")) break;
        if (window.__verticalLook?.scene?.() !== "vn") break;
        const ev = { bubbles: true, cancelable: true, view: window, pointerId: 1, pointerType: "touch", isPrimary: true };
        // 縦の決定ボタンで送りと返事の両方を操作する。
        const a = document.querySelector('[data-test="vt-a"]');
        a?.dispatchEvent(new PointerEvent("pointerdown", ev));
        a?.dispatchEvent(new PointerEvent("pointerup", ev));
        a?.dispatchEvent(new MouseEvent("click", ev));
        await tick(150);
      }
    });
    await page.locator(".vt-cv:not([hidden]) .vt-cv-name").waitFor({ timeout: 10000 });
    await sleep(1400);
    await shoot("cutin-naru", "なるの登場カットイン（縦のポスター）");
    await waitScene(page, "vn", 15000);
    await typed(page);
    await settle(page);
    await shoot("talk-after-cutin", "カットインの後の会話（話している人の立ち絵）");
    await page.locator(t("vt-chip-vn-log")).tap();
    await waitScene(page, "sheet");
    await settle(page);
    await shoot("talk-log", "会話の LOG（履歴）");
  } },
  { id: "07-talk-two", title: "会話（2人：相手を残したまま、はじめが話す）", short: true, run: async (page, shoot) => {
    // 縦の会話は話者だけを中央に出す。はじめ（主人公）が話す間は直前の相手が少し暗く残る。
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const { DB } = await import("./js/core/data.js");
      const { markIntroSeen } = await import("./js/vn/intro.js");
      const { play } = await import("./js/vn/engine.js");
      if (!core.state) core.newGame();
      for (const id of Object.keys(DB.characters)) markIntroSeen(id);
      core.config.textSpeed = 4; core.config.reduceShake = true;
      void play({ dialogue_id: "__shot_pair", metadata: { bg: "bg_tonari_inside" }, lines: [
        { speaker: "minto", face: "normal", text: "いらっしゃい！ 今日はなににする？" },
        { speaker: "hajime", face: "normal", text: "いつものミントで、少し軽めにお願いします。" },
      ] });
    });
    await page.waitForFunction(() => document.querySelector(".vt-text")?.textContent?.includes("いらっしゃい"), null, { timeout: 20000 });
    await typed(page);
    await settle(page, 900);
    await shoot("talk-one-speaker", "みんとが話す（1人）");
    await page.locator(t("vt-a")).evaluate(node => node.click());
    await page.waitForFunction(() => document.querySelector(".vt-text")?.textContent?.includes("ミント"), null, { timeout: 20000 });
    await typed(page);
    await settle(page, 900);
    await shoot("talk-hajime-with-partner", "はじめが話す間、みんとが残る（2人の場面）");
  } },
  { id: "08-choice", title: "選択肢（返事の札）", short: true, run: async (page, shoot) => {
    await setupDaily(page);
    await selectRow(page, "minto");
    await manual(page);
    await pressA(page);
    await waitScene(page, "vn", 30000);
    for (let i = 0; i < 40 && !(await page.locator(".vt-choice").count()); i++) {
      await typed(page);
      if (await page.locator(".vt-choice").count()) break;
      await pressA(page);
      await sleep(150);
    }
    await page.locator(".vt-choice").first().waitFor();
    await settle(page);
    await shoot("choice-first", "PEPPERMINT の会話で出る返事の札（1枚目が選ばれている）");
    await pad(page, "down");
    await settle(page, 500);
    await shoot("choice-cursor-down", "十字キーの下で2枚目へ");
  } },

  // ===== 地図 =====
  { id: "09-map", title: "地図（昼）・全体・一覧・行き先・セーブ", short: true, run: async (page, shoot) => {
    await setupDaily(page);
    await settle(page, 1200);
    await shoot("map-day", "第1章 DAY5 昼の地図（最初は tonari が選ばれている）");
    await page.locator(t("vt-chip-wide")).tap();
    await page.waitForFunction(() => document.querySelector(".vt-map.overview"));
    await settle(page, 1200);
    await shoot("map-overview", "全体表示");
    await page.locator(t("vt-chip-wide")).tap();
    await page.waitForFunction(() => !document.querySelector(".vt-map.overview"));
    await openMapList(page);
    await settle(page);
    await shoot("map-list", "行き先の一覧（いちばん下の店で十字キーの下）");
    await page.locator(t("vt-row-minto")).tap();
    await page.locator(".vt-dest-photo.ready").waitFor({ timeout: 10000 }).catch(() => {});
    await settle(page);
    await shoot("map-destination-minto", "PEPPERMINT を選んだ所（料金・写真）");
    await selectRow(page, "adam");
    await settle(page);
    await shoot("map-cannot-go", "行けない店（EDEN）を選んだ所");
    await page.locator(t("vt-chip-save")).tap();
    await waitScene(page, "menu");
    await settle(page);
    await shoot("map-save-sheet", "地図の「セーブ」");
  } },
  { id: "10-map-night", title: "地図（夜）", run: async (page, shoot) => {
    await setupDaily(page, { slot: 1 });
    await page.locator(".vt-dest-photo.ready").waitFor();
    await settle(page, 1200);
    await shoot("map-night", "第1章 DAY5 夜の地図");
  } },
  { id: "11-map-tutorial", title: "地図のはじめての案内", run: async (page, shoot) => {
    await setupDaily(page, { mapTutorial: true });
    await page.locator(t("vt-map-tutorial")).waitFor({ timeout: 20000 });
    await settle(page);
    await shoot("map-tutorial-1", "はじめて地図を開いた時の案内（1枚目）");
  } },
  { id: "12-tonari-menu", title: "tonari の行動選び", short: true, run: async (page, shoot) => {
    await setupDaily(page);
    await page.waitForFunction(() => document.querySelector('.vt-pin[aria-current="true"]')?.dataset.spot === "tonari");
    await pressA(page);
    await waitScene(page, "menu", 30000);
    await settle(page);
    await shoot("tonari-actions", "tonari に入った所の行動選び");
  } },
  { id: "13-map-ch2", title: "第2章の朝の小窓・地図・駅", short: true, run: async (page, shoot) => {
    await arm(page);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const value = core.newGame();
      Object.assign(value, { chapter: 2, phase: "daily", day: 15, slot: 2, money: 36000, stamina: 100, weatherSeed: 7, lastBaitoDay: 15 });
      value.flags = { _kuraudo_trpg_introduced: true, _ch1_cleared: true, _ch2_day1: { startDay: 15, stage: "complete", titleSeen: true },
        _ch2_city_visit_c_station: true, _lime_tut: 1, _lime_opened: true, _vertical_map_tutorial_done: true, _award_tutorial: 4,
        _hiyori_meeting_done: true, _hiyori_message_delivered: true };
      value.stats = { technique: 31, sense: 31, guts: 31, charm: 31, insight: 31 };
      value.met = { hajime: true, sumi: true, naru: true, adam: true, minto: true, tsumugi: true, ageha: true, kumicho: true, kuraudo: true, volk: true };
      value.contacts = ["sumi", "naru"];
      for (const id of ["ageha", "kumicho", "kuraudo"]) value.flags[`_intro_${id}`] = true;
      Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false }); core.saveConfig();
      core.save();
      (await import("./js/chapters/ch1.js")).setupHooks();
      void (await import("./js/chapters/ch2.js")).resumeChapterTwo();
    });
    await waitScene(page, "menu", 40000);
    await page.locator(".vt-autosave:not(:empty)").waitFor({ state: "hidden" });
    await settle(page);
    await shoot("ch2-morning-dialog", "第2章 DAY2 朝の行き先の小窓");
    await pressA(page);
    await waitScene(page, "map", 30000);
    await page.locator(".vt-dest-photo.ready").waitFor();
    await page.locator(".lime-push").first().waitFor({ state: "hidden" });
    await settle(page, 1200);
    await shoot("ch2-map", "第2章の地元の地図");
    await selectRow(page, "station");
    const choices = page.locator(".vt-map-actions:not([hidden]) .vt-choice");
    await choices.filter({ hasText: "柚ヶ谷" }).waitFor();
    await settle(page);
    await shoot("station", "駅の行き先を選ぶ");
    await pressA(page);
    await choices.filter({ hasText: "移動する" }).waitFor();
    await settle(page);
    await shoot("fare", "運賃を確認する");
    await choices.filter({ hasText: "キャンセル" }).tap();
    await choices.first().waitFor({ state: "hidden" });
  } },
  { id: "13-map-delivery", title: "第2章初日の配達の地図", short: true, run: async (page, shoot) => {
    await seedChapterTwoDelivery(page);
    await waitScene(page, "map", 40000);
    await page.locator(".vt-dest-photo.ready").waitFor();
    await settle(page, 1200);
    await shoot("delivery", "配達先を選ぶ");
    await selectRow(page, "station");
    await settle(page);
    await shoot("return", "配達が残っている間の駅");
  } },

  { id: "13-map-stop", title: "第2章・配達済みの店頭", short: true, run: async (page, shoot) => {
    await seedChapterTwoDelivery(page, "kumicho");
    await waitScene(page, "map", 40000);
    await selectRow(page, "ch2_kumicho");
    await pressA(page);
    await page.locator(t("vt-ch2-main-back-map")).waitFor();
    await settle(page);
    await shoot("stop", "店内をのぞく・地図へ戻る");
    await page.locator(t("vt-ch2-main-back-map")).tap();
    await waitScene(page, "map");
  } },
  { id: "13-chapter-card", title: "第3章・東京の行程", short: true, run: async (page, shoot) => {
    await seedChapterThree(page, { cards: true });
    await page.reload();
    await page.locator(t("vt-ch3-map-open")).waitFor({ timeout: 40000 });
    await settle(page);
    await shoot("card", "東京の地図と行動を選ぶ");
    await pressA(page);
    await page.locator("dialog[open]").waitFor();
    await page.keyboard.press("Escape");
    await waitScene(page, "menu");
  } },

  // ===== LIME・MENU =====
  { id: "14-lime", title: "LIME（一覧・トーク）", short: true, run: async (page, shoot) => {
    await setupDaily(page, { talk: true });
    await page.locator(t("vt-chip-lime")).tap();
    await waitScene(page, "sheet");
    await settle(page);
    await shoot("lime-list", "LIME のトーク一覧（未読1件）");
    await page.locator(".vt-sheet-host .s-lime-chat-row").first().tap();
    await page.waitForFunction(() => document.querySelector(".vt-sheet-host .s-lime-bubble"));
    await settle(page);
    await shoot("lime-talk", "LIME のトーク画面");
  } },
  { id: "15-menu", title: "MENU（各タブ・常連図鑑）", short: true, run: async (page, shoot) => {
    await setupDaily(page);
    await page.locator(t("vt-chip-menu")).tap();
    await waitScene(page, "sheet");
    await settle(page);
    await shoot("menu-open", "MENU を開いた所（最初のタブ）");
    for (const tab of ["status", "people", "items", "system", "awards"]) {
      const chip = page.locator(t(`vt-chip-tab-${tab}`));
      if (!(await chip.count())) continue;
      await chip.tap();
      await page.waitForFunction((tab) => document.querySelector(`[data-test="vt-chip-tab-${tab}"]`)?.getAttribute("aria-pressed") === "true", tab, { timeout: 5000 }).catch(() => {});
      await settle(page);
      await shoot(`menu-${tab}`, `MENU の ${tab} タブ`);
      if (tab === "awards") { // アワードは別の画面で開くことがあるので、MENU に戻す
        await page.keyboard.press("Escape").catch(() => {});
        await sleep(600);
        if (await scene(page) !== "sheet") { await page.locator(t("vt-chip-menu")).tap().catch(() => {}); await waitScene(page, "sheet").catch(() => {}); }
      }
    }
    const book = page.locator(t("vt-chip-tab-floor-guest-book"));
    if (await book.count()) {
      await book.tap();
      await page.waitForFunction(() => document.querySelector('#modal.show > .gal-overlay[data-test="floor-guest-book"]'), null, { timeout: 10000 });
      await settle(page);
      await shoot("menu-guest-book", "MENU → 常連図鑑");
    }
  } },

  { id: "15-portrait-overlays", title: "MENU から開く縦の画面", short: true, run: async (page, shoot) => {
    await setupDaily(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      Object.assign(state.reel, { installed: true, introDone: true, settingGuideDone: true });
    });
    const tap = id => page.locator(t(id)).tap();
    await tap("vt-chip-menu");
    await waitScene(page, "sheet");
    for (const [open, close, scene, label] of [
      ["vt-chip-tab-awards", "awards-close", "gallery", "アワード"],
      ["vt-chip-tab-reel", "reel-note-close", "reel", "スロノート"],
      ["sheet-menu-floor-guest-book", "floor-guest-close", "gallery", "常連図鑑"],
    ]) {
      if (close === "floor-guest-close") await tap("vt-chip-tab-people");
      await tap(open);
      await page.locator(`#stage[data-portrait-scene="${scene}"] ${t(close)}`).waitFor();
      await settle(page);
      await shoot(open, label);
      await tap(close);
      await waitScene(page, "sheet");
    }
    await pressA(page);
    await waitScene(page, "map");
  } },

  // ===== 心得の盤 =====
  { id: "16-growth-board", title: "心得の盤（能力の盤を灯す）", short: true, run: async (page, shoot) => {
    await setupBoard(page);
    await page.evaluate(async () => {
      const growth = await import("./js/core/growth.js");
      const { state } = await import("./js/core/state.js");
      growth.ensureGrowth(state);
      state.growth.hidane.any = 3;
      state.flags._kannon_growth_intro_done = true;
      window.boardRun = growth.openGrowthBoard({ place: "kannon" });
    });
    await waitScene(page, "board");
    await page.locator(".vb .vb-node").first().waitFor({ state: "attached" });
    await settleBoard(page);
    await shoot("board-open", "観音堂で開いた心得の盤（白い火種3つ）");
    await page.locator(t("vt-board-primary")).tap();
    await settleBoard(page);
    await shoot("board-lit", "盤の操作ボタンで1マス灯した所（今の仕様はその場で灯って保存される。仮置き・決定は無い）");
    for (const tab of ["sense", "body"]) {
      await page.locator(t(`vt-board-tab-${tab}`)).tap();
      await settleBoard(page);
      // 切り替え先の絵が読み込まれてから一度寄り、同じ全体表示に戻ったところを撮る。
      await page.locator(".eb-map.overview").waitFor();
      await page.locator(t("vt-chip-zoom")).tap();
      await page.locator(".eb-map:not(.overview)").waitFor();
      await settle(page, 450);
      await page.locator(t("vt-chip-zoom")).tap();
      await page.locator(".eb-map.overview").waitFor();
      await settleBoard(page);
      await shoot(`board-tab-${tab}`, `盤の札「${tab}」`);
    }
  } },
  { id: "16-board-help", title: "心得の盤（初回の案内と育成の見方）", short: true, run: async (page, shoot) => {
    await setupBoard(page);
    await page.evaluate(async () => {
      localStorage.removeItem("suien_board_tutorial");
      const growth = await import("./js/core/growth.js");
      window.boardRun = growth.openGrowthBoard({ place: "kannon" });
    });
    await waitScene(page, "board");
    await page.locator(".vb-tut").waitFor();
    await settleBoard(page);
    await shoot("tutorial", "初回の案内");
    await page.locator(t("vt-chip-tutorial-skip")).tap();
    await page.locator(t("vt-chip-help")).tap();
    const help = page.locator(".vt-board-modal");
    for (const [index, title] of ["ながれ", "火種", "マスの種類", "人のマス", "能力", "マスの状態", "操作", "決まり"].entries()) {
      if (index) await help.locator(t("sheet-board-help-next")).tap();
      await help.locator(".s-gh-title").filter({ hasText: title }).waitFor();
      await settleBoard(page);
      await shoot(`help-${index + 1}`, `育成の見方「${title}」`);
    }
    await help.locator(t("sheet-board-help-close")).tap();
    await help.waitFor({ state: "hidden" });
    await page.locator(t("vt-board-close")).tap();
    await waitScene(page, "map");
  } },

  // ===== Dr.fookah 本店（第5章は限定台くじに替わる） =====
  ...[1, 5].map(chapter => ({
    id: `17-kuji-help-ch${chapter}`, title: `第${chapter}章のくじの案内`, short: true,
    run: async (page, shoot) => {
      await arm(page);
      await page.evaluate(async chapter => {
        const { newGame } = await import("./js/core/state.js");
        const { openShop } = await import("./js/daily/shop.js");
        const state = newGame();
        Object.assign(state, { phase: "daily", chapter, day: 5, slot: 0 });
        state.flags._kuji_seen = true;
        void openShop({ direct: true });
      }, chapter);
      await page.locator(t("sheet-shop-tab-kuji")).tap();
      const help = page.locator(t("sheet-kuji-help"));
      const grade = chapter === 5 ? "g20000" : "g1000";
      // 台が上下する途中や商品絵を読み込んでいる途中を撮らない。
      await page.locator(".vt-sheet-pane .s-kuji-row").evaluate(async row => {
        await Promise.all([...row.querySelectorAll("img")].map(img => img.decode()));
        for (const anim of row.getAnimations({ subtree: true })) {
          anim.pause();
          anim.currentTime = 0;
        }
      });
      await settle(page);
      await shoot("counter", "くじ売り場");
      await page.locator(t(`sheet-kuji-${grade}-lineup-A`)).tap();
      const back = page.locator(t("sheet-kuji-lineup-close"));
      await back.waitFor();
      await settle(page);
      await shoot("a-prizes", "A賞の明細");
      await page.locator(t("sheet-kuji-catalog-B")).tap();
      await settle(page);
      await shoot("b-prizes", "B賞に切り替えた明細");
      await back.tap();
      await help.tap();
      const close = page.locator(t("sheet-kuji-help-close"));
      await close.waitFor();
      await settle(page);
      await shoot("guide", "くじの案内を開いた所");
      if (chapter === 5) {
        await page.locator(".vt-sheet-pane .rs-body").evaluate(node => { node.scrollTop = node.scrollHeight; });
        await settle(page);
        await shoot("tickets", "限定台くじの案内の末尾のくじ券の決まり");
      }
      await close.tap();
      await help.waitFor();
    },
  })),

  { id: "18-shop", title: "Dr.fookah の入口・売り場・商品説明・かご", short: true, run: async (page, shoot) => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { openShop, addFlavorStock } = await import("./js/daily/shop.js");
      const s = newGame();
      Object.assign(s, { phase: "daily", chapter: 5, day: 5, slot: 0, money: 30000 });
      s.owned.push("hagal_80beat");
      addFlavorStock("mint", 50);
      void openShop();
    });
    const tap = (id) => page.locator(t("sheet-" + id)).tap();
    const capture = async (name, note) => { await settle(page); await shoot(name, note); };
    await page.locator(t("sheet-shop-enter")).waitFor();
    await capture("entry", "入口で階を選ぶ");
    await tap("shop-enter");
    await page.locator(t("sheet-buy-mint")).waitFor();
    await capture("flavors", "フレーバーの売り場");
    await page.locator(".s-shop-filter").filter({ hasText: "刺激" }).tap();
    await tap("buy-mint");
    await capture("cart", "種類を絞ってミントを1箱選ぶ");
    await tap("detail-mint");
    await page.locator(".s-flavor-guide-more button").tap();
    await capture("flavor", "フレーバーの特徴を開く");
    await tap("shop-detail-close");
    await tap("shop-summary");
    await page.locator(t("vt-shop-clear")).waitFor();
    await capture("order", "選択した商品と合計");
    await page.locator(t("vt-shop-clear")).tap();
    await tap("shop-tab-equip");
    await tap("detail-hagal_80beat");
    await page.locator(".s-flavor-guide-more button").tap();
    await capture("equipment", "装備中の機材と比べる");
    await tap("shop-detail-close");
    await tap("shop-tab-sell");
    await capture("sell", "機材の売却");
    await tap("shop-leave");
    await page.locator(t("sheet-shop-leave")).waitFor({ state: "detached" });
  } },

  { id: "19-home", title: "寝る前の家シーシャ", short: true, run: async (page, shoot) => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const s = newGame();
      Object.assign(s, { phase: "daily", chapter: 2, day: 20, slot: 2, stamina: 100, weatherSeed: 1234,
        flavorStock: { double_apple: 30, mint: 20, lemon: 18, lime: 12 },
        coalStock: { flat_charcoal: 6 }, recipes: { sumi_basic: { day: 2 }, lime_second_puff: { day: 3 } } });
      s.owned.push("home_rig_set");
      (await import("./js/core/ui.js")).clearScreen();
      void (await import("./js/daily/home-shisha.js")).runHomeShisha();
    });
    await waitScene(page, "home");
    await settle(page);
    await shoot("home-setup", "家シーシャの誘いと台");
    await page.locator(t("vt-home-shisha-recipe")).tap();
    await page.locator(t("vt-home-recipes")).waitFor();
    await settle(page);
    await shoot("home-recipes", "作れるレシピの一覧");
    await page.locator(t("vt-home-recipe-sumi_basic")).tap();
    await page.locator(t("vt-home-recipe-confirm-back")).waitFor();
    await settle(page);
    await shoot("home-confirm", "使う葉・残量と体調の確認");
    await page.locator(t("vt-home-recipe-confirm-back")).tap();
    await page.locator(t("vt-home-shisha-mix")).tap();
    for (const id of ["double_apple", "double_apple", "mint"]) await page.locator(t("vt-home-leaf-" + id)).tap();
    await page.locator(".vth-scale-digits", { hasText: "3.0g" }).waitFor();
    await settle(page);
    await shoot("home-mix", "2種類の葉と分量・割合");
    await page.locator(t("vt-home-mix-cancel")).tap();
    await page.locator(t("vt-home-shisha-skip")).tap();
  } },


  // ===== シーシャ作り（各工程：初回の説明→操作画面） =====
  // 機材選びは持ち物の装備欄へ移動した。制作開始時の stepSetup は装備の検証だけを行う。
  { id: "20-craft-setup", title: "シーシャ作り：装備の選択と比較", run: async (page, shoot) => {
    await setupDaily(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      for (const id of ["hagal_80beat", "kumogama_phunnel", "amaburst_hms", "winkwink_hagal"]) {
        if (!state.owned.includes(id)) state.owned.push(id);
      }
    });
    await page.locator(t("vt-chip-menu")).tap();
    await waitScene(page, "sheet");
    await page.locator(t("vt-chip-tab-items")).tap();
    const bowl = page.locator(t("sheet-menu-slot-bowl"));
    await bowl.scrollIntoViewIfNeeded();
    await settle(page);
    await shoot("setup-slots", "持ち物の装備欄");
    await bowl.tap();
    await page.locator(t("sheet-menu-gear-back")).waitFor();
    await page.locator('.vt-sheet-host [data-test^="sheet-opt-"]').first().waitFor();
    await settle(page);
    await shoot("setup-play", "ハガル選び");
  } },
  ...[
    { id: "21-craft-water", step: "water", label: "水入れ", module: "./js/craft/water-view.js", fn: "stepWater" },
    { id: "22-craft-mix", step: "mix", label: "配合", module: "./js/craft/steps.js", fn: "stepMix", short: true },
    { id: "23-craft-pack", step: "pack", label: "詰め方", module: "./js/craft/steps.js", fn: "stepPack", short: true },
    { id: "24-craft-holes", step: "holes", label: "穴あけ", module: "./js/craft/holes.js", fn: "runHoles", setup: { onboarding: true }, short: true },
    { id: "25-craft-coal", step: "coal-count", label: "炭の置き方", module: "./js/craft/steps.js", fn: "stepPlace", mode: "home", short: true },
    { id: "25-craft-heat", step: "heat", label: "炭焼き", module: "./js/craft/heat.js", fn: "runHeat", short: true },
    { id: "26-craft-timer", step: "timer", label: "蒸らし時間（タイマー）", module: "./js/craft/timer.js", fn: "runSteamTimer", short: true },
    { id: "27-craft-dodge", step: "dodge", label: "蒸らし（雑念よけ）", module: "./js/craft/steam.js", fn: "runSteamDodge", setup: { steamSeconds: 300 }, short: true },
    { id: "28-craft-pull", step: "pull", label: "吸い出し", module: "./js/craft/pull.js", fn: "runPull", setup: { mix: { mint: 3, double_apple: 9 } }, short: true },
    { id: "29-craft-care", step: "care", label: "調整（熱管理）", module: "./js/craft/pull.js", fn: "runCare", mode: "rehearsal", care: true, short: true },
  ].map((c) => ({ id: c.id, title: `シーシャ作り：${c.label}`, short: !!c.short, run: async (page, shoot) => {
    // 炭の数は導入時の拡縮を止め、説明後に3個を選び直して数字の描画をそろえる。
    if (FIXED && c.step === "coal-count") await page.emulateMedia({ reducedMotion: "reduce" });
    await runCraftStep(page, c);
    await waitScene(page, "craft", 40000);
    if (await spotShown(page)) {
      await settle(page, 900);
      await shoot(`${c.step}-guide`, `${c.label}：初回の説明（スミさんのスポットライト1段目）`);
      await finishSpots(page, FIXED && timedScenes.has(c.id));
    }
    if (FIXED && c.step === "coal-count") {
      const choice = page.locator(t("vt-coal-triangle"));
      await choice.tap();
      await page.locator(t("vt-coal-triangle") + '[aria-pressed="true"]').waitFor();
    }
    await settle(page, 1200);
    if (c.step === "heat") {
      // カウント中と開始後を混ぜない。合図が消えて操作できる所でそろえる。
      await page.locator(".countdown").waitFor({ state: "detached", timeout: 10000 });
      await page.locator(t("vt-craft-count")).waitFor({ state: "hidden" });
    }
    const err = await craftError(page);
    if (err) throw new Error(err);
    await shoot(`${c.step}-play`, `${c.label}：操作する画面（説明を閉じた直後）`);
    if (c.step === "care") {
      for (let i = 0; i < 4; i++) await page.locator(t(`vt-care-fresh-${i}`)).tap();
      await page.waitForFunction(() => document.querySelectorAll('.vtc-care-slot[data-state="fresh"]:not([data-moving])').length === 4);
      await settle(page);
      await shoot("care-preview", "4個に替える前の温度予測");
      await page.locator(t("vt-care-confirm")).tap();
      await page.locator(t("vt-care-return")).waitFor();
      await settle(page);
      await shoot("care-choice", "炭を替えた後の葉と、吸って調整するかの選択");
    }
  } })),
  { id: "24-craft-holes-punch", title: "シーシャ作り：穴あけの針と判定", short: true, run: async (page, shoot) => {
    // 通常撮影でも、画像の保存にかかった時間が長押しに加わらないようにする。
    if (!FIXED) await page.clock.install();
    await runCraftStep(page, { module: "./js/craft/holes.js", fn: "runHoles", mode: "rehearsal", setup: { foilOptIn: true } });
    const start = page.locator(t("vt-holes-start"));
    await start.waitFor();
    await pauseClock(page);
    await page.clock.runFor(await page.evaluate(() => 16 - performance.now() % 16));
    await start.evaluate(button => button.click());
    await runUntil(page, () => !!(document.querySelector(".countdown") || document.querySelector(".bench")?.craftCountdown));
    await runUntil(page, () => !(document.querySelector(".countdown") || document.querySelector(".bench")?.craftCountdown));
    // 体調や技術で速さが変わる。針先とひし形が箔の幅の0.5%以内に重なるコマを探す。
    const aimed = () => {
      const target = document.querySelector(".vtc-target")?.transform.baseVal.getItem(0).matrix;
      const needle = document.querySelector(".vtc-needle")?.transform.baseVal.getItem(0).matrix;
      return target && needle && Math.hypot(needle.e - target.e, needle.f - target.f) <= 1;
    };
    for (let frame = 0; !await page.evaluate(aimed); frame++) {
      if (frame >= 100) throw new Error("針先が最初の目印に重なりませんでした");
      await page.clock.runFor(16);
    }
    const poke = page.locator(t("vt-holes-poke"));
    await poke.dispatchEvent("pointerdown", { pointerId: 1, button: 0 });
    await page.clock.runFor(128);
    if (await poke.getAttribute("data-zone") !== "good") throw new Error("刺すボタンが金色になりませんでした");
    await shoot("press", "最初の目印で刺している間の針と押し加減");
    await poke.dispatchEvent("pointerup", { pointerId: 1, button: 0 });
    await page.clock.runFor(128);
    const [timing, depth] = await page.locator(t("vt-holes-judge") + " b").allTextContents();
    if (timing !== "EXCELLENT" || depth !== "ぴったり") throw new Error(`1穴目の判定が想定外です（${timing}・${depth}）`);
    await shoot("judge", "1穴目を開けた直後の判定と次の目印");
  } },
  { id: "24-craft-holes-reuse", title: "シーシャ作り：前回の穴を開け直す", short: true, run: async (page, shoot) => {
    const holes = Array.from({ length: 12 }, (_, k) => ({ k, a: k * Math.PI / 6, d: 0, size: k ? 1 : 1.7, kind: "perfect" }));
    const foil = { templateId: "outer12", elapsed: 10, rings: [{ phase: 0, holes }] };
    await runCraftStep(page, { module: "./js/craft/holes.js", fn: "runHoles", mode: "rehearsal",
      setup: { foilOptIn: true, preparation: { previous: { foil } } } });
    await page.locator(t("vt-hole-reuse")).tap();
    await page.locator('.vtc-redo[data-live="hole-reuse-outer-0"]').tap();
    await page.locator('.vtc-redo[aria-pressed="true"]').waitFor();
    await settle(page);
    await shoot("redo", "前回の穴を使い、外周の1穴だけ開け直す");
  } },
  { id: "30-craft-result-holes", title: "シーシャ作り：工程の結果の札（穴あけ・自動で成功）", short: true, run: async (page, shoot) => {
    await holdCraftResult(page);
    if (FIXED && SEED) await page.evaluate(seedScript, 20261211);
    await runCraftStep(page, { module: "./js/craft/holes.js", fn: "runHoles", mode: "rehearsal", auto: "good", setup: { foilOptIn: true } });
    if (FIXED) {
      await page.waitForFunction(() => document.querySelector(".countdown") || document.querySelector(".bench")?.craftCountdown);
      await pauseClock(page);
      await runUntil(page, () => !!document.querySelector('[data-test="vt-craft-result"]:not([hidden])'));
      await page.clock.runFor(1500);
    }
    await page.locator(`${t("vt-craft-result")}:not([hidden])`).waitFor({ timeout: 60000 });
    await settle(page, 1500);
    await shoot("result-holes", "穴あけを終えた結果の札");
  } },
  { id: "31-craft-result-pull", title: "シーシャ作り：吸い出しの結果とランク（自動で成功）", short: true, run: async (page, shoot) => {
    // 出来上がりの金のアーチが拡大する間の輪郭の揺れを避ける。
    if (FIXED) await page.emulateMedia({ reducedMotion: "reduce" });
    await holdCraftResult(page);
    await runCraftStep(page, { module: "./js/craft/pull.js", fn: "runPull", mode: "rehearsal", auto: "good",
      setup: { mix: { mint: 3, double_apple: 9 }, place: "triangle", heat: { heatPower: 10, just: 1 }, steamMin: 5 } });
    await page.locator(`${t("vt-craft-result")}:not([hidden])`).waitFor({ timeout: 90000 });
    await settle(page, 2500);
    await shoot("result-pull-rank", "吸い出しを終えた結果の札と右上のランク");
  } },

  // ===== 店番・ミニゲーム =====
  { id: "40-floor", title: "店番（tonari のフロア営業）", short: true, floorGame: true, run: async (page, shoot) => {
    await blankDay(page);
    await page.evaluate(async () => {
      const { runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
      void runTonariFloor({ seed: 7, chapter: 1, level: 2, dusk: true });
    });
    await floorOpen(page);
    await settle(page, 1500);
    await shoot("floor-before-open", "店番を開いた所（開店前）");
    await floorAct(page, "fl-start");
    await floorLive(page);
    if (FIXED) await pauseClock(page);
    await page.evaluate(async () => {
      const { verticalFloorTest } = await import("./js/looks/vertical/floor.js");
      const s = verticalFloorTest.scene;
      Object.values(s.s.guests).slice(0, 5).forEach((guest) => { guest.arrive = s.s.t + 1; });
      s.advance(3);
    });
    await settle(page, 1000);
    await shoot("floor-five-guests", "営業中（5卓に客）");
    const table = page.locator(`${t("vt-floor")} .fl-table[data-id="2"]`);
    if (FIXED) await table.evaluate(node => node.click());
    else await table.tap();
    await settle(page, 800);
    await shoot("floor-table-selected", "卓2を選んで下の画面がその客に替わった所");
  } },
  { id: "41-axe", title: "斧投げ", run: async (page, shoot) => {
    await blankDay(page);
    await page.evaluate(async () => { void (await import("./js/minigames/axe.js")).runAxeThrow({ autoAdvance: false }); });
    await nativeScene(page, "axe");
    await page.waitForFunction(() => document.querySelector(".axe-game")?.dataset.phase === "choice", null, { timeout: 30000 });
    await settle(page, 1200);
    await shoot("axe-choice", "斧投げの最初の画面");
  } },
  { id: "42-camel", title: "ラクダレース", run: async (page, shoot) => {
    await blankDay(page);
    await page.evaluate(async () => { void (await import("./js/minigames/camel-race.js")).runCamelRace(); });
    await nativeScene(page, "camel");
    await page.locator(t("activity-tutorial")).first().waitFor({ timeout: 30000 });
    await settle(page, 1200);
    await shoot("camel-tutorial", "ラクダレースの説明（ファーリス）");
  } },
  { id: "43-desert", title: "DESERT RIDE（砂丘）", run: async (page, shoot) => {
    await blankDay(page);
    await page.evaluate(async () => { window.ride = (await import("./js/minigames/desert-ride.js")).runDesertRide(); });
    await nativeScene(page, "desert");
    await settle(page, 1500);
    await shoot("desert-start", "DESERT RIDE の最初の画面");
  } },
  { id: "44-dj", title: "DJ", run: async (page, shoot) => {
    await blankDay(page);
    await page.evaluate(async () => { void (await import("./js/minigames/dj.js")).runDjSet({ host: document.getElementById("stage") }); });
    await nativeScene(page, "dj");
    await page.frameLocator(".dj-frame").locator('html[data-layout="portrait"]').waitFor({ timeout: 30000 });
    await settle(page, 2000);
    await shoot("dj-title", "DJ MIX のタイトル");
    await page.frameLocator(".dj-frame").locator("#title-tutorial").click();
    await page.frameLocator(".dj-frame").locator(".activity-tutorial").waitFor();
    await settle(page, 500);
    await shoot("dj-tutorial", "ヨルが教えるDJの操作");
  } },
  { id: "45-tetsuko", title: "てつこといっしょ", run: async (page, shoot) => {
    await blankDay(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      Object.assign(state, { chapter: 3, day: 33 });
      void (await import("./js/minigames/tetsuko-time.js")).openTetsukoTime({ value: state, visitKey: "visit" });
    });
    await nativeScene(page, "tetsuko");
    await settle(page, 1500);
    await shoot("tetsuko-guide", "てつこといっしょ（最初の説明）");
  } },
  { id: "46-trpg", title: "TRPGバー", run: async (page, shoot) => {
    await blankDay(page);
    await page.evaluate(async () => { (await import("./js/scenes/trpg-room.js")).openTrpgRoom(() => {}); });
    await nativeScene(page, "trpg");
    await settle(page, 1500);
    await shoot("trpg-room", "TRPGバーの部屋");
  } },

  // ===== 大会 =====
  { id: "50-tournament-interval", title: "大会：合間のアイキャッチと中継の会話", run: async (page, shoot) => {
    if (FIXED) await pauseClock(page);
    await page.evaluate(() => { void window.__remake.dev.show("interval"); });
    if (FIXED) {
      await runUntil(page, () => !!document.querySelector(".ts-eyecatch.in") && window.__verticalLook.scene() === "tournament");
      await page.clock.runFor(320);
    } else await waitScene(page, "tournament", 30000);
    await settle(page, 1200);
    await shoot("tournament-eyecatch", "合間のアイキャッチ");
    if (FIXED) await page.clock.resume();
    await page.locator(".ts-eyecatch.in").tap().catch(() => {});
    await page.locator(".vt-pic > .ts-live-front").waitFor({ timeout: 15000 });
    await typed(page);
    await settle(page, 1000);
    await shoot("tournament-live-talk", "中継の枠つきの会話");
  } },
  { id: "51-tournament-vote", title: "大会：中間投票（審査員の票）", short: true, run: async (page, shoot) => {
    if (FIXED) await pauseClock(page);
    await page.evaluate(() => { void window.__remake.dev.show("vote-1"); });
    if (FIXED) {
      await runUntil(page, () => document.querySelector("dialog.judge-ballot[open] .ballot-comment")?.getClientRects().length > 0);
      await page.clock.runFor(1200);
    }
    await page.locator("dialog.judge-ballot[open] .ballot-comment:visible").waitFor({ timeout: 30000 });
    await settle(page, 1200);
    await shoot("tournament-ballot", "審査員の投票用紙");
  } },
  { id: "52-tournament-result", title: "大会：優勝の大見出しと順位表", run: async (page, shoot) => {
    await page.evaluate(() => { window.resultRead = window.__remake.dev.show("champion"); });
    await waitScene(page, "tournamentResult", 30000);
    await page.locator(".ts-splash.win.show").waitFor({ timeout: 15000 });
    await sleep(1200);
    await shoot("tournament-champion", "優勝の大見出し");
    const vp = page.viewportSize();
    await page.touchscreen.tap(vp.width / 2, vp.height / 2);
    await page.locator(".result-table.ts-revealed").waitFor({ timeout: 20000 });
    await settle(page, 1500);
    await shoot("tournament-standings", "順位表");
  } },
];

// ---------------------------------------------------------------- 実行
function seedScript(seed) {
  // 毎回同じ乱数（mulberry32）。見比べのため、表示の揺れ（タイトルの絵・客の並び等）を固定する。
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = next;
  try {
    const orig = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (arr) => {
      if (!(arr instanceof Uint8Array || arr instanceof Uint16Array || arr instanceof Uint32Array || arr instanceof Int32Array)) return orig(arr);
      const max = 2 ** (arr.BYTES_PER_ELEMENT * 8);
      for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(next() * max);
      return arr;
    };
  } catch {}
}

async function runScene(browser, def, size, sizeTag) {
  const context = await browser.newContext({
    viewport: size, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: "ja-JP", timezoneId: "Asia/Tokyo",
  });
  // クラウドセーブを起動させない（検査と同じ）
  await context.route(/\/cloud-save-config\.json(?:\?.*)?$/, (route) => route.fulfill({ json: {} }));
  const page = await context.newPage();
  if (FIXED && timedScenes.has(def.id)) await page.clock.install({ time: new Date("2026-12-11T00:00:00Z") });
  page.setDefaultTimeout(15000);
  if (SEED) await page.addInitScript(seedScript, 20261211);
  // 検査と同じ既定: 心得の盤の初回案内・よその店の居合わせ・選ぶ工程の初回説明は出さない。店番は撮る場面だけ回す。
  await page.addInitScript((floorGame) => {
    try {
      localStorage.setItem("suien_board_tutorial", "off");
      localStorage.setItem("suien_roamers", "off");
      localStorage.setItem("suien_step_intro", "off");
      localStorage.setItem("suien_recipe_guide", "off");
      if (!floorGame) localStorage.setItem("suien_floor", "instant");
    } catch {}
  }, !!def.floorGame);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const files = [];
  let n = 0;
  const shoot = async (name, note) => {
    n++;
    const suffix = sizeTag === "tall" ? "" : `@${size.width}x${size.height}`;
    const file = `${def.id}_${String(n).padStart(2, "0")}_${name}${suffix}.png`;
    await page.screenshot({ path: path.join(outDir, file), animations: "disabled", caret: "hide" });
    files.push({ file, note });
    console.log(`  📸 ${file}`);
  };
  const started = Date.now();
  try {
    await page.goto(ENTRY, { waitUntil: "load" });
    await page.locator(t("vt-title-new")).waitFor({ state: "attached", timeout: 60000 });
    await page.locator("#boot").waitFor({ state: "detached", timeout: 60000 });
    await waitScene(page, "title", 60000);
    await def.run(page, shoot);
    return { id: def.id, title: def.title, size: `${size.width}x${size.height}`, ok: true, files, errors, seconds: Math.round((Date.now() - started) / 1000) };
  } catch (error) {
    const file = `${def.id}_FAILED${sizeTag === "tall" ? "" : `@${size.width}x${size.height}`}.png`;
    await page.screenshot({ path: path.join(outDir, file) }).catch(() => {});
    console.error(`  ✗ ${def.id}: ${error.message.split("\n")[0]}`);
    return { id: def.id, title: def.title, size: `${size.width}x${size.height}`, ok: false, error: String(error.stack || error), failShot: file, files, errors, seconds: Math.round((Date.now() - started) / 1000) };
  } finally {
    await context.close();
  }
}

const browser = await chromium.launch({ headless: !HEADED, ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}) });
const results = [];
try {
  for (const def of SCENES) {
    if (ONLY.length && !ONLY.some((key) => def.id === key || def.id.startsWith(key))) continue;
    console.log(`▶ ${def.id} ${def.title}`);
    results.push(await runScene(browser, def, TALL, "tall"));
    if (WITH_SHORT && def.short) results.push(await runScene(browser, def, SHORT, "short"));
  }
} finally {
  await browser.close();
}

const meta = { takenAt: new Date().toISOString(), entry: ENTRY, seed: SEED ? 20261211 : null, fixedTime: FIXED, results };
fs.writeFileSync(path.join(outDir, "results.json"), JSON.stringify(meta, null, 2) + "\n");
const ok = results.filter((r) => r.ok).length;
const lines = [
  "# 撮影結果",
  "",
  `- 撮った日時: ${meta.takenAt}`,
  `- 開いたURL: ${ENTRY}`,
  `- 乱数の固定: ${SEED ? "あり（20261211）" : "なし"}`,
  `- 成功 ${ok} / ${results.length} 場面`,
  "",
  "| 場面 | 大きさ | 結果 | ファイルと内容 |",
  "|---|---|---|---|",
  ...results.map((r) => `| ${r.id} ${r.title} | ${r.size} | ${r.ok ? "OK" : "失敗"} | ${r.files.map((f) => `${f.file}（${f.note}）`).join("<br>")}${r.ok ? "" : `<br>失敗: ${r.error.split("\n")[0].replace(/\|/g, "／")}（${r.failShot}）`} |`),
  "",
];
fs.writeFileSync(path.join(outDir, "results.md"), lines.join("\n"));
console.log(`\n完了: 成功 ${ok} / ${results.length}。結果は ${path.join(outDir, "results.md")}`);
process.exitCode = ok === results.length ? 0 : 1;
