// 左右の余白の活用（YHK）: 煙と縁・縦書きの帯・親指ボタン。
// 画面方針（#3035）のとおりステージは固定 1280×720 のまま。余白の幅で出す物が段になり、主流のスマホ（19:9〜20:9）では
// 余白のボタンがステージの中のボタンの代わりになる。余白の無い画面・狭い画面・マウスの PC・DS風では今までどおり。
// 自動操作のブラウザは既定で親指ボタンを出さない（既存の検査がステージの中のボタンを押すため）。ここでは
// localStorage の suien_side_pad を "on" にして明示する。既定そのものは 2 つ目のスイートで確かめる。
import assert from "node:assert/strict";
import { suite, baseURL } from "./support.mjs";

const t = (id) => `[data-test="${id}"]`;
const PHONE = { viewport: { width: 852, height: 393 }, isMobile: true, hasTouch: true }; // iPhone 相当（19.5:9）
const padOn = () => { try { localStorage.setItem("suien_side_pad", "on"); } catch { /* noop */ } };

const mode = (page) => page.evaluate(() => ({ side: document.documentElement.dataset.side, pad: document.documentElement.dataset.sidePad }));
const live = (page, id) => page.locator(`${t(`side-${id}`)}[data-live="true"]`);
const idle = (page, id) => page.locator(`${t(`side-${id}`)}[data-live="false"]`);

/** 余白の部品の置き場所: ステージの外・画面の中・ボタンは切り欠きの帯（縦の 3〜7 割）を避ける・押す所は実寸 44px 以上 */
async function geometry(page) {
  return page.evaluate(() => {
    const box = (n) => { const r = n.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
    const stage = box(document.getElementById("stage"));
    const k = stage.height / 720;
    const buttons = [...document.querySelectorAll('.side-btn[data-live="true"]')].map((n) => ({ id: n.dataset.pad, side: n.closest(".side").dataset.side, ...box(n) }));
    const strip = document.querySelector(".side-strip");
    const shown = !strip.hidden && getComputedStyle(strip).display !== "none";
    const part = (n) => shown && n ? { text: n.textContent, font: parseFloat(getComputedStyle(n).fontSize) * k, ...box(n) } : null;
    return { stage, k, vw: innerWidth, vh: innerHeight, buttons, strip: part(strip), chapter: part(strip.querySelector("small")), city: part(strip.querySelector("b")), when: part(strip.querySelector("span")) };
  });
}
function assertPlacement(g, label) {
  const bandTop = g.stage.top + g.stage.height * 0.3, bandBottom = g.stage.top + g.stage.height * 0.7;
  for (const b of g.buttons) {
    const where = `${label} ${b.id} ${JSON.stringify(b)}`;
    assert(b.left >= -0.5 && b.right <= g.vw + 0.5 && b.top >= -0.5 && b.bottom <= g.vh + 0.5, `画面からはみ出している: ${where}`);
    assert(b.side === "l" ? b.right <= g.stage.left + 0.5 : b.left >= g.stage.right - 0.5, `ステージに掛かっている: ${where}`);
    assert(b.width >= 44 && b.height >= 44, `押す所が実寸 44px 未満: ${where}`);
    assert(b.bottom <= bandTop + 0.5 || b.top >= bandBottom - 0.5, `切り欠きの帯（縦の 3〜7 割）に掛かっている: ${where}`);
  }
  // 帯はステージの端から 50px 以内の1列（切り欠きより内側）で、下の角のボタンより上で終わる
  if (g.strip) {
    assert(g.strip.right <= g.stage.left + 0.5 && g.strip.left >= g.stage.left - 50 * g.k - 0.5 && g.strip.left >= -0.5, `${label}: 帯の置き場所 ${JSON.stringify(g.strip)}`);
    assert(g.strip.top >= g.stage.top && g.strip.bottom <= bandBottom, `${label}: 帯が下へ伸びすぎ ${JSON.stringify(g.strip)}`);
  }
}

/** 第1章 DAY5 の昼の地図（本物の日常ループ）。 */
async function toMap(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    const s = core.newGame();
    Object.assign(s, { phase: "daily", chapter: 1, day: 5, slot: 0, money: 42000, stamina: 80, weatherSeed: 1234 });
    Object.assign(s.flags, { _morning_5: true, _errand_scout_done: true, _delivery_adam_done: true, _delivery_minto_done: true,
      _lime_tut: 1, _lime_opened: true, _intro_minto: true, known_name_minto: true });
    for (const id of ["minto", "naru", "adam", "tsumugi", "rio"]) s.met[id] = true;
    s.contacts.push("minto", "naru", "tsumugi");
    core.save(); core.load();
    (await import("./js/chapters/ch1.js")).setupHooks();
    (await import("./js/core/ui.js")).clearScreen();
    window.sideRun = (await import("./js/daily/calendar.js")).runDaily({ untilDay: 14, nightEvents: {} })
      .catch((error) => { window.sideError = String(error.stack || error); });
  });
  await page.locator("#screen .map:not(.done)").waitFor({ timeout: 20000 });
  await page.waitForFunction(() => !document.querySelector('.map[data-revealing="true"]'));
}

/** 第1章 DAY5 の夜の会話（つむぎの2本目の冒頭。地の文から始まる）。 */
async function toTalk(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    core.newGame();
    Object.assign(core.state, { phase: "daily", chapter: 1, day: 5, slot: 1 });
    core.config.textSpeed = 4;
    core.config.skipSeenOnly = false; // SKIP の点灯を見る。未読の台詞も SKIP で送る（既定は既読のみ・#4194）
    for (const id of ["sumi", "tsumugi"]) core.state.met[id] = true;
    (await import("./js/core/ui.js")).clearScreen();
    void (await import("./js/vn/engine.js")).play("ch1_tsumugi_second", { bg: "res://assets/backgrounds/bg_tonari_inside_night.png" });
  });
  await page.locator(".vn-next.show").waitFor();
  await page.waitForTimeout(400); // 会話を開いた直後の誤送り防止（0.32 秒）が明けるまで
}
const vnText = (page) => page.locator("#vn .vn-text").evaluate((n) => n.textContent);

await suite("side-area", async check => {
  await check("title-shows-smoke-only", async page => {
    assert.deepEqual(await mode(page), { side: "wide", pad: "on" });
    const state = await page.evaluate(() => ({
      layers: [...document.querySelectorAll(".side")].map((n) => { const r = n.getBoundingClientRect(); return { side: n.dataset.side, display: getComputedStyle(n).display, left: r.left, right: r.right, width: r.width }; }),
      stage: (() => { const r = document.getElementById("stage").getBoundingClientRect(); return { left: r.left, right: r.right, width: r.width, height: r.height }; })(),
      strip: document.querySelector(".side-strip").hidden,
      liveButtons: document.querySelectorAll('.side-btn[data-live="true"]').length,
      smoke: getComputedStyle(document.querySelector(".side-smoke")).animationName,
      backdrop: (() => { const bd = document.getElementById("backdrop"); return { filter: getComputedStyle(bd).filter, raster: bd.classList.contains("backdrop-raster"), canvasW: bd.querySelector("canvas")?.width || 0 }; })(),
    }));
    // ステージは固定のまま（#3035）。余白の層は左右の余白ちょうどに重なる
    assert(Math.abs(state.stage.height - 393) < 1 && Math.abs(state.stage.width - 393 * 16 / 9) < 1, JSON.stringify(state.stage));
    const [l, r] = state.layers;
    assert.equal(l.display, "block");
    assert(Math.abs(l.left) < 0.5 && Math.abs(l.right - state.stage.left) < 0.5, JSON.stringify(l));
    assert(Math.abs(r.left - state.stage.right) < 0.5 && Math.abs(r.right - 852) < 0.5, JSON.stringify(r));
    // タイトルでは帯もボタンも出さない。ぼかしと煙だけ
    assert.equal(state.strip, true);
    assert.equal(state.liveButtons, 0);
    assert.equal(state.smoke, "side-drift");
    // ぼかしは CSS の filter か、ぼかして描いた canvas の写し（backdrop-raster）のどちらかで入る
    assert(/blur\(/.test(state.backdrop.filter) || (state.backdrop.raster && state.backdrop.canvasW > 0), `余白にぼかしが無い: ${JSON.stringify(state.backdrop)}`);
  }, PHONE);

  await check("conversation-pads", async page => {
    await toTalk(page);
    await live(page, "next").waitFor();
    const g = await geometry(page);
    assert.deepEqual(g.buttons.map((b) => b.id).sort(), ["auto", "config", "log", "next", "skip"]);
    assertPlacement(g, "会話");
    // 帯: 章・街・日付と時間帯。字は実寸 11.5px 以上、日付は 12.5px 以上
    assert.equal(g.chapter.text, "第一章");
    assert.equal(g.city.text, "橙須");
    assert.equal(g.when.text, "五日目・夜");
    assert(g.chapter.font >= 11.4 && g.when.font >= 12.4 && g.city.font >= 18, JSON.stringify([g.chapter.font, g.when.font, g.city.font]));
    // ステージの中: 設定も含めて余白へ出した4つは隠れる
    const inStage = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("#vn .vn-ctl")].map((n) => [n.dataset.test, getComputedStyle(n).visibility !== "hidden" && getComputedStyle(n).display !== "none" && n.getClientRects().length > 0])));
    assert.deepEqual(inStage, { "vn-log": false, "vn-auto": false, "vn-skip": false, "vn-config": false });

    // 設定を右上から開閉でき、開いている間は送りを止める。
    await page.locator(t("side-config")).tap();
    await page.locator("#modal.show").waitFor();
    await idle(page, "next").waitFor({ state: "attached" });
    await page.keyboard.press("Escape");
    await live(page, "next").waitFor();

    // 次へ: 押すたびに会話が進む
    const first = await vnText(page);
    await page.locator(t("side-next")).tap();
    await page.waitForFunction((before) => document.querySelector("#vn .vn-text").textContent !== before, first);
    // AUTO: 元のボタンと同じ状態になる。もう一度押すと切れる
    await page.locator(t("side-auto")).tap();
    await page.waitForFunction(() => document.querySelector('[data-test="vn-auto"]').getAttribute("aria-pressed") === "true");
    await page.locator(`${t("side-auto")}[aria-pressed="true"]`).waitFor();
    await page.locator(t("side-auto")).tap();
    await page.waitForFunction(() => document.querySelector('[data-test="vn-auto"]').getAttribute("aria-pressed") === "false");
    await page.locator(`${t("side-auto")}[aria-pressed="false"]`).waitFor();
    // 置き場所（YHK16）: SKIP は右の親指（「次へ」と同じ列）、AUTO は左（LOG と同じ列）
    assert.equal(await page.locator(`.side[data-side="r"] .side-pad.bottom ${t("side-skip")} + ${t("side-next")}`).count(), 1, "SKIP は右下、「次へ」の上");
    assert.equal(await page.locator(`.side[data-side="l"] .side-pad.bottom ${t("side-auto")} + ${t("side-log")}`).count(), 1, "AUTO は左下、LOG の上");
    // SKIP も同じ（入れたら面を押して止める＝次へで止まる）
    await page.locator(t("side-skip")).tap();
    await page.waitForFunction(() => document.querySelector('[data-test="vn-skip"]').getAttribute("aria-pressed") === "true");
    await page.locator(t("side-skip")).tap();
    await page.waitForFunction(() => document.querySelector('[data-test="vn-skip"]').getAttribute("aria-pressed") === "false");

    // LOG: 開いている間は余白のボタンを下げ、押しても会話は進まない
    await page.locator(".vn-next.show").waitFor();
    await page.locator(t("side-log")).tap();
    await page.locator("#vn .vn-log.show").waitFor();
    await idle(page, "next").waitFor({ state: "attached" });
    await idle(page, "auto").waitFor({ state: "attached" });
    const held = await vnText(page);
    await page.evaluate(() => { for (const id of ["next", "auto", "skip"]) document.querySelector(`[data-test="side-${id}"]`).click(); });
    await page.waitForTimeout(250);
    assert.equal(await vnText(page), held);
    assert.equal(await page.locator(t("vn-auto")).getAttribute("aria-pressed"), "false");
    await page.keyboard.press("Escape");
    await page.locator("#vn .vn-log.show").waitFor({ state: "detached" }).catch(() => page.waitForFunction(() => !document.querySelector("#vn .vn-log.show")));
    await live(page, "next").waitFor();

    // 設定（右上の札）を開いている間も、余白のボタンは効かない
    await page.locator(t("side-config")).tap();
    await page.locator(".cfg-modal").waitFor();
    await idle(page, "next").waitFor({ state: "attached" });
    const behind = await vnText(page);
    await page.evaluate(() => document.querySelector('[data-test="side-next"]').click());
    await page.waitForTimeout(200);
    assert.equal(await vnText(page), behind);
  }, PHONE);

  await check("map-pads", async page => {
    await toMap(page);
    await live(page, "menu").waitFor();
    await live(page, "lime").waitFor();
    assert.equal(await page.evaluate(() => window.sideError || null), null);
    const g = await geometry(page);
    assert.deepEqual(g.buttons.map((b) => b.id).sort(), ["lime", "menu"]);
    assertPlacement(g, "地図");
    assert.equal(g.when.text, "五日目・昼");
    // ステージの中の LIME・MENU は見えない（場所は残す）
    const hidden = await page.evaluate(() => [".hud-lime", ".hud-menu"].map((sel) => { const n = document.querySelector(`#hud ${sel}`); return [getComputedStyle(n).visibility, n.getBoundingClientRect().width > 0]; }));
    assert.deepEqual(hidden, [["hidden", true], ["hidden", true]]);
    // 未読の数は余白の LIME に写る
    await page.evaluate(async () => (await import("./js/daily/hud.js")).setPhoneBadge(3));
    await page.waitForFunction(() => document.querySelector('[data-test="side-lime"] .side-badge').textContent === "3" && !document.querySelector('[data-test="side-lime"] .side-badge').hidden);

    // MENU: 余白から開く。開いている間は余白のボタンを下げ、押しても LIME は開かない
    await page.locator(t("side-menu")).tap();
    await page.locator("#modal .dmenu").waitFor();
    await idle(page, "menu").waitFor({ state: "attached" });
    await idle(page, "lime").waitFor({ state: "attached" });
    await page.evaluate(() => document.querySelector('[data-test="side-lime"]').click());
    await page.waitForTimeout(250);
    assert.equal(await page.locator(".phone-overlay").count(), 0);
    await page.locator(t("menu-close")).click();
    await page.locator("#modal .dmenu").waitFor({ state: "detached" });
    await live(page, "menu").waitFor();

    // LIME: 余白から開く。開いている間は MENU が開かない
    await page.locator(t("side-lime")).tap();
    await page.locator(".phone-overlay").waitFor();
    await idle(page, "lime").waitFor({ state: "attached" });
    await page.evaluate(() => document.querySelector('[data-test="side-menu"]').click());
    await page.waitForTimeout(250);
    assert.equal(await page.locator("#modal .dmenu").count(), 0);
    await page.locator(t("phone-close")).first().click();
    await page.locator(".phone-overlay").waitFor({ state: "detached" });
    await live(page, "lime").waitFor();
  }, PHONE);

  // 主流の Android（20:9）と、少し広い 21:9。置き場所の決まりが同じように守られる
  for (const [label, width, height] of [["android-20x9", 915, 412], ["wide-21x9", 960, 411]]) {
    await check(label, async page => {
      assert.deepEqual(await mode(page), { side: "wide", pad: "on" });
      await toTalk(page);
      await live(page, "next").waitFor();
      assertPlacement(await geometry(page), `${label} 会話`);
      await page.locator(t("side-next")).tap();
    }, { viewport: { width, height }, isMobile: true, hasTouch: true });
  }

  await check("narrow-gutter-keeps-stage-buttons", async page => {
    // 18:9（余白はステージ上 80px）: 煙と縁、縦書きの帯だけ。ボタンはステージの中のまま
    assert.deepEqual(await mode(page), { side: "mid", pad: "off" });
    await toMap(page);
    await page.locator(`${t("side-strip")}:not([hidden])`).waitFor({ state: "attached" });
    const g = await geometry(page);
    assert.equal(g.buttons.length, 0);
    assert.equal(g.city.text, "橙須");
    assert.equal(g.when.text, "五日目・昼");
    assertPlacement(g, "18:9");
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#hud .hud-menu")).visibility), "visible");
    await page.locator(t("hud-menu")).tap();
    await page.locator("#modal .dmenu").waitFor();
  }, { viewport: { width: 786, height: 393 }, isMobile: true, hasTouch: true });

  await check("desktop-16x9-unchanged", async page => {
    assert.deepEqual(await mode(page), { side: "off", pad: "off" });
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".side")].map((n) => getComputedStyle(n).display)), ["none", "none"]);
  });

  await check("ultrawide-mouse-has-no-pads", async page => {
    // 横長の PC: 煙と縁・帯は出すが、マウスでは余白のボタンに替えない
    assert.deepEqual(await mode(page), { side: "wide", pad: "off" });
    await toMap(page);
    await page.locator(`${t("side-strip")}:not([hidden])`).waitFor({ state: "attached" });
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#hud .hud-menu")).visibility), "visible");
    assert.equal(await page.locator('.side-btn[data-live="true"]').count(), 0);
  }, { viewport: { width: 2560, height: 1080 } });

  await check("tablet-top-bottom-margins-unchanged", async page => {
    assert.deepEqual(await mode(page), { side: "off", pad: "off" });
  }, { viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true });

  await check("setting-switches-back-to-blur-only", async page => {
    // #4696: 設定画面の「左右の余白」は外した。保存キー sideArea と読む側は残すので、保存して当て直すと切り替わる
    const setSideArea = (value) => page.evaluate(async (value) => {
      const { config, saveConfig } = await import("./js/core/state.js");
      config.sideArea = value; saveConfig();
      (await import("./js/core/side-area.js")).refreshSideArea();
    }, value);
    await page.locator(t("title-config")).click();
    await page.locator(".cfg-modal").waitFor();
    assert.equal(await page.locator(t("cfg-side-area")).count(), 0, "設定画面には出さない");
    await setSideArea("plain");
    assert.deepEqual(await mode(page), { side: "off", pad: "off" });
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_config") || "{}").sideArea), "plain");
    await setSideArea("full");
    assert.deepEqual(await mode(page), { side: "wide", pad: "on" });
  }, PHONE);

  await check("neo-look-pads", async page => {
    // プレイヤーの既定の様式（新版）でも同じ
    assert.equal(await page.evaluate(() => document.documentElement.dataset.look), "neo");
    await toTalk(page);
    await live(page, "next").waitFor();
    assertPlacement(await geometry(page), "新版 会話");
    const first = await vnText(page);
    await page.locator(t("side-next")).tap();
    await page.waitForFunction((before) => document.querySelector("#vn .vn-text").textContent !== before, first);
    await page.locator(t("side-log")).tap();
    await page.locator("#vn .vn-log.show").waitFor();
    await idle(page, "next").waitFor({ state: "attached" });
  }, { ...PHONE, pageEntry: `${baseURL}?look=neo` });

  // シーシャ作り（桜井版）の作業台（PHN19・2026-11-20 オーナー「ランクを入れる場所をもっと確保したい　？マークの位置とかサイドバーに入れてもいいかも」）:
  // 「?」は右の上、外観を選ぶは左の下、ランクは右の下へ大きく写す。作業台の中の元のボタン・ランクは見えなくし、押すと元のボタンが働く
  const lowPhone = { ...PHONE, viewport: { width: 740, height: 320 } };
  for (const [label, device] of [["craft-pads-and-rank", PHONE], ["craft-pads-and-rank-740x320", lowPhone]]) await check(label, async page => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"); core.newGame();
      core.state.flags.seenStepIntro = { setup: true, water: true, mix: true };
      const [S, water, practice] = await Promise.all(["session", "water-view", "practice"].map((name) => import(`./js/craft/${name}.js`)));
      const cs = S.newSession("rehearsal");
      const bench = S.openBench(cs, { steps: practice.CRAFT_STEPS });
      while (!bench.root.isConnected) await new Promise(requestAnimationFrame);
      await bench.ready;
      window.QA = { bench };
      water.stepWater(cs).catch(() => {});
    });
    await page.locator(t("water-confirm")).waitFor();
    assert.equal(await page.locator(".bench").getAttribute("data-craft-version"), "sakurai");
    await live(page, "help").waitFor();
    await live(page, "look").waitFor();
    const g = await geometry(page);
    assert.deepEqual(g.buttons.map((b) => `${b.side}:${b.id}`).sort(), ["l:look", "r:help"]);
    assertPlacement(g, "作業台");
    // 作業台の中の「?」・外観・ランクは見えない（場所は残す。ランクの読み上げは元のランクが持つ）
    const inStage = await page.evaluate(() => [".bench-guide > summary", ".bench-top > .bench-appearance-button"].map((sel) => getComputedStyle(document.querySelector(`.bench ${sel}`)).visibility)
      .concat(getComputedStyle(document.querySelector(".bench-top > .craft-rank")).opacity));
    assert.deepEqual(inStage, ["hidden", "hidden", "0"]);
    // 水を注ぐまでは未評価（#4559・#4567）。右の余白の下（切り欠きの帯より下）に「—」で表示し、ステージに掛からない
    const rank = async () => page.evaluate(() => {
      const n = document.querySelector('[data-test="side-rank"]'), r = n.getBoundingClientRect(), stage = document.getElementById("stage").getBoundingClientRect();
      const img = n.querySelector("img"), meter = n.querySelector(".side-rank-meter");
      return { hidden: n.hidden, grade: n.dataset.grade, src: img.hidden ? "" : img.getAttribute("src"), left: r.left - stage.right, top: (r.top - stage.top) / stage.height, bottom: r.bottom - innerHeight,
        width: r.width, inStage: document.querySelector(".bench-top > .craft-rank").dataset.grade,
        mark: n.querySelector("b").textContent, meter: meter.hidden ? null : meter.firstElementChild.style.width };
    });
    const before = await rank();
    assert.equal(before.hidden, false);
    assert.equal(before.inStage, "unavailable");
    assert.equal(before.grade, before.inStage);
    assert.equal(before.mark, "—");
    assert.equal(before.src, "");
    assert.equal(before.meter, null);
    assert(before.left >= -0.5 && before.top >= 0.7 && before.bottom <= 0.5, JSON.stringify(before));
    // 点が付いたら同じ絵を大きく（帯の中のランクより大きい）
    await page.evaluate(() => QA.bench.rankHud.update({ grade: "A", progress: .5, artwork: { wide: "img/ui/craft-rank/rank-A.webp", compact: "img/ui/craft-rank/rank-A.webp" } }));
    await page.waitForFunction(() => document.querySelector('[data-test="side-rank"]').dataset.grade === "A");
    const after = await rank();
    assert.match(after.src, /rank-A\.webp$/);
    assert.equal(after.meter, "50%");
    await page.evaluate(() => QA.bench.rankHud.update({ grade: "A", progress: .625, artwork: { wide: "img/ui/craft-rank/rank-A.webp", compact: "img/ui/craft-rank/rank-A.webp" } }));
    await page.waitForFunction(() => document.querySelector(".side-rank-meter i").style.width === "62.5%");
    const railHeight = await page.evaluate(() => document.querySelector(".bench-top").getBoundingClientRect().height);
    assert(after.width > railHeight, `余白のランク（幅 ${after.width}px）は上の帯（高さ ${railHeight}px）の中より大きい`);
    // 「?」: 余白から開いて閉じる。開いている間は押された色
    await page.locator(t("side-help")).tap();
    await page.locator(".bench-guide[open]").waitFor();
    await page.waitForFunction(() => document.querySelector('[data-test="side-help"]').getAttribute("aria-pressed") === "true");
    await page.locator(t("bench-guide-close")).tap();
    await page.locator(".bench-guide[open]").waitFor({ state: "detached" });
    await page.waitForFunction(() => document.querySelector('[data-test="side-help"]').getAttribute("aria-pressed") === "false");
    // 外観: 余白から押すと作業台の「外観を選ぶ」が働く（ここでは押されたことだけを確かめ、選ぶ画面は開かない）
    await page.evaluate(() => QA.bench.root.addEventListener("click", (e) => {
      if (e.target.closest('[data-test="bench-appearance-open"]')) { window.lookPressed = true; e.stopPropagation(); }
    }, true));
    await page.locator(t("side-look")).tap();
    await page.waitForFunction(() => window.lookPressed === true);
  }, device);

  // 選択肢の高さ: 会話欄の上 3択以上は 62px、2択は 130px（舞台上の px）。
  // 沿革: 当初 94px（オーナー「2択が上すぎる」「もう少し上」2026-11-13・YHK14）→ 2026-11-14 のオーナー指示で 2択をさらに 18px 上げて 112px（#3646）
  // → 2026-11-18 オーナー「やや位置が下なのでもう気持ち上」で さらに 18px 上げて 130px（#3813）。最新の明示指示が正。
  // 余白へ操作を出していても、出していなくても同じ高さ。2択だけを高くしすぎない（#3499 の 142px は高すぎた）。
  for (const [label, options, pads] of [["phone-with-pads", PHONE, true], ["pc", {}, false]]) {
    await check(`choices-height-${label}`, async page => {
      const gaps = {};
      for (const count of [2, 3]) {
        await page.evaluate(async (count) => {
          const core = await import("./js/core/state.js");
          core.newGame(); Object.assign(core.state, { phase: "daily", chapter: 1, day: 5, slot: 1 }); core.state.met.sumi = true; core.config.textSpeed = 4;
          (await import("./js/core/ui.js")).clearScreen();
          const choices = ["出ます", "……ちなみに、相手は？", "少し考えさせてください"].slice(0, count).map((text) => ({ text, next: "end" }));
          void (await import("./js/vn/engine.js")).play({ dialogue_id: `qa_choices_${count}`, lines: [{ speaker: "sumi", face: "normal", text: "で、どうする。" }, { type: "choice", choices }], branches: { end: [] } },
            { bg: "res://assets/backgrounds/bg_tonari_inside_night.png" });
        }, count);
        await page.locator(".vn-next.show").waitFor();
        await page.waitForTimeout(400);
        await page.evaluate(async () => (await import("./js/vn/engine.js")).tapAdvance());
        await page.locator(".vn-choices.show").waitFor();
        await page.waitForTimeout(500);
        gaps[count] = await page.evaluate(() => {
          const k = document.getElementById("stage").getBoundingClientRect().height / 720;
          const box = document.querySelector(".vn-box").getBoundingClientRect(), name = document.querySelector(".vn-name.show")?.getBoundingClientRect();
          const choices = [...document.querySelectorAll(".vn-choice")].map((n) => n.getBoundingClientRect());
          const bottom = Math.max(...choices.map((r) => r.bottom));
          return { pads: document.documentElement.dataset.sidePad, aboveBox: (box.top - bottom) / k, aboveName: name ? (name.top - bottom) / k : null };
        });
      }
      assert.equal(gaps[2].pads, pads ? "on" : "off");
      // 余白は ±8px（文字の組みの端数）まで許す
      assert(Math.abs(gaps[3].aboveBox - 62) <= 8, `3択は会話欄の上 62px: ${JSON.stringify(gaps)}`);
      assert(Math.abs(gaps[2].aboveBox - 130) <= 8, `2択は会話欄の上 130px: ${JSON.stringify(gaps)}`);
      // 2択と3択の差は 68px（130−62）。#3813 で差 50px から +18 したのに合わせ、許す幅（±12）ごと動かした
      assert(gaps[2].aboveBox - gaps[3].aboveBox >= 56 && gaps[2].aboveBox - gaps[3].aboveBox <= 80, `2択は3択より少しだけ上: ${JSON.stringify(gaps)}`);
      assert(gaps[2].aboveBox < 142, `2択は #3499 の高すぎた 142px より下: ${JSON.stringify(gaps)}`);
      assert(gaps[2].aboveName >= 16, `2択は名前札から離れている: ${JSON.stringify(gaps)}`);
    }, options);
  }
}, { initScript: padOn });

// 自動操作のブラウザの既定: 親指ボタンは出さず、ステージの中のボタンのまま（既存の検査の前提）。煙と縁・帯は出る。
await suite("side-area-default", async check => {
  await check("automation-keeps-stage-buttons", async page => {
    assert.deepEqual(await mode(page), { side: "wide", pad: "off" });
    await toMap(page);
    await page.locator(`${t("side-strip")}:not([hidden])`).waitFor({ state: "attached" });
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#hud .hud-menu")).visibility), "visible");
    assert.equal(await page.locator('.side-btn[data-live="true"]').count(), 0);
    await page.locator(t("hud-menu")).tap();
    await page.locator("#modal .dmenu").waitFor();
  }, PHONE);
});

// 試遊ページ（共通の画面当て core/stage-fit.js を使う単体ページ）: 本編と同じく、余白に煙と縁が出る。
// ゲームの状態・会話・HUD が無いので、縦書きの帯と親指ボタンは出さない。設定「左右の余白」「揺れ・閃光を減らす」は端末の保存を読む。
const TRIAL_PAGES = ["camel-race.html", "axe-throw.html", "desert-ride.html", "trpg-preview.html", "trpg-campaign-preview.html", "craft-preview.html"];
const trialEntry = (file) => ({ pageEntry: `${baseURL}${file}`, pageReadySelector: "#stage" });
async function trialState(page) {
  await page.locator(".side").first().waitFor({ state: "attached" });
  return page.evaluate(() => {
    const box = (n) => { const r = n.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
    const stage = document.getElementById("stage");
    const frame = box(stage.parentElement);
    const strip = document.querySelector(".side-strip");
    return {
      side: document.documentElement.dataset.side, pad: document.documentElement.dataset.sidePad, calm: document.documentElement.dataset.sideCalm,
      stage: box(stage), frame,
      layers: [...document.querySelectorAll(".side")].map((n) => ({ side: n.dataset.side, display: getComputedStyle(n).display, ...box(n) })),
      strip: !strip.hidden && getComputedStyle(strip).display !== "none",
      live: document.querySelectorAll('.side-btn[data-live="true"]').length,
      smoke: getComputedStyle(document.querySelector(".side-smoke")).animationName,
    };
  });
}

await suite("side-area-trial-pages", async check => {
  // 「一台勝負」の縦卓は実寸。広い画面に移るときだけ卓の外に煙を出す。
  await check("ichidai-native-portrait", async page => {
    const phone = await trialState(page);
    assert.deepEqual(phone.stage, phone.frame);
    assert.equal(phone.side, "off");
    assert.deepEqual(phone.layers.map(n => n.display), ["none", "none"]);
    await page.setViewportSize({ width: 960, height: 1080 });
    await page.waitForFunction(() => document.documentElement.dataset.side === "wide");
    const s = await trialState(page);
    assert.equal(s.stage.height, s.frame.height);
    assert(s.stage.width < s.stage.height);
    assert.equal(s.pad, "off");
    assert.equal(s.strip, false);
    assert.equal(s.live, 0);
    assert.equal(s.smoke, "side-drift");
    const [l, r] = s.layers;
    assert.deepEqual([l.display, r.display], ["block", "block"]);
    assert(Math.abs(l.left - s.frame.left) < 0.5 && Math.abs(l.right - s.stage.left) < 0.5);
    assert(Math.abs(r.left - s.stage.right) < 0.5 && Math.abs(r.right - s.frame.right) < 0.5);
    assert(l.width > 30 && Math.abs(l.width - r.width) < 0.5);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => document.documentElement.dataset.side === "off");
    assert.deepEqual((await trialState(page)).stage, phone.stage);
  }, { ...PHONE, viewport: { width: 390, height: 844 }, ...trialEntry("ichidai.html") });

  for (const file of TRIAL_PAGES) {
    await check(`${file}-phone`, async page => {
      const s = await trialState(page);
      assert.equal(s.side, "wide", file);
      assert.equal(s.pad, "off", `${file}: 試遊ページに親指ボタンは出さない`);
      const [l, r] = s.layers;
      assert.deepEqual([l.display, r.display], ["block", "block"]);
      // 層は余白ちょうど（ステージの左右の外）に重なる。ステージの寸法は変わらない
      assert(Math.abs(l.left - s.frame.left) < 0.5 && Math.abs(l.right - s.stage.left) < 0.5, `${file}: ${JSON.stringify(l)}`);
      assert(Math.abs(r.left - s.stage.right) < 0.5 && Math.abs(r.right - s.frame.right) < 0.5, `${file}: ${JSON.stringify(r)}`);
      assert(l.width > 30 && r.width > 30, `${file}: 余白が見えない幅 ${l.width}`);
      assert.equal(s.strip, false, `${file}: 帯は出さない`);
      assert.equal(s.live, 0, `${file}: ボタンは出さない`);
      assert.equal(s.smoke, "side-drift", file);
      // TRPG の試遊ページは、保存領域に一切触れない決まり（trpg.mjs）。余白の部品も設定を読まない
      if (file.startsWith("trpg-")) assert.deepEqual(await page.evaluate(() => window.__storageTouches), [], `${file}: 保存領域に触れた`);
    }, { ...PHONE, ...trialEntry(file) });

    await check(`${file}-desktop-16x9`, async page => {
      await page.locator(".side").first().waitFor({ state: "attached" });
      // 1280×720 の窓は 16:9 ちょうどで余白が無い。ただし制作の試遊ページは上のナビ（52px）のぶん舞台が縮み、左右に約46pxの余白ができる
      // TRPG はどの窓でも中央に縦長の卓を出すため、横に広い窓なら左右に余白ができる。
      const side = file.startsWith("trpg-") ? "wide" : file === "craft-preview.html" ? "narrow" : "off";
      assert.equal(await page.evaluate(() => document.documentElement.dataset.side), side);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".side")].map((n) => getComputedStyle(n).display)), side === "off" ? ["none", "none"] : ["block", "block"]);
    }, trialEntry(file));
  }

  await check("setting-plain-is-read", async page => {
    // 本編の設定「ぼかしだけ」は、試遊ページにも効く（保存して読み直す）
    await page.evaluate(() => localStorage.setItem("suien_remake_config", JSON.stringify({ sideArea: "plain" })));
    await page.reload({ waitUntil: "load" });
    const s = await trialState(page);
    assert.equal(s.side, "off");
    assert.deepEqual(s.layers.map((n) => n.display), ["none", "none"]);
  }, { ...PHONE, ...trialEntry("camel-race.html") });

  await check("reduce-shake-stops-smoke", async page => {
    // 「揺れ・閃光を減らす」では煙を流さない（止まった絵として残る）
    await page.evaluate(() => localStorage.setItem("suien_remake_config", JSON.stringify({ reduceShake: true })));
    await page.reload({ waitUntil: "load" });
    const s = await trialState(page);
    assert.equal(s.side, "wide");
    assert.equal(s.calm, "on");
    assert.equal(s.smoke, "none");
  }, { ...PHONE, ...trialEntry("camel-race.html") });
}, {
  readLoadingComics: false,
  // 試遊ページに店頭の応対は無い。応対を読む補助（shop_greeting_reader.mjs）は会話の部品一式を import し、
  // その連鎖で斧投げの開発用の調整値（minigames/axe-feel.js の axeFeel）を読むため、保存領域の検査が補助自身を数えてしまう
  readShopGreeting: false,
  // 保存領域への接触を記録する（support.mjs の準備が済んだ後に入れる）
  initScript: () => {
    window.__storageTouches = [];
    for (const key of ["getItem", "setItem", "removeItem", "clear"]) {
      const original = Storage.prototype[key];
      Storage.prototype[key] = function (...args) { window.__storageTouches.push([key, ...args]); return original.apply(this, args); };
    }
  },
});
