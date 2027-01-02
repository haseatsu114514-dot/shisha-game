// 様式「縦画面」（煙の舞台・C案。js/looks/vertical.js・要望台帳 VPN）: 縦持ちで、本編を縦の外枠に写して遊ぶ（第1章から作り、VPN17 で全章へ）。
// 確かめること: タイトル→会話（本編の会話の箱が縦のテロップと同じ比の幅になり、2行ずつ送れる）、返事の中継、
// 地図（左右で隣の店・一覧・決定で店に入る）、tonari の行動選び、LIME・MENU のシート、心得の盤（縦の全画面の盤。マス・金色ボタンと物理キーで操作）、
// 登場カットインの縦のポスター、シーシャ作りの詰め方・蒸らし時間は縦の作る場面（外枠の札・ボタンを本編へ中継して工程が進む・VPN30。
// 本編の操作の説明はスミさんの説明のスポットライトで、段ごとに指す所を明るく抜く・VPN32）、
// 水入れ・穴あけ・炭焼きも縦の作る場面（外枠の長押しを本編のボタンへ pointerdown／pointerup で中継し、炭は押した瞬間に本編の炭を取る。
// 工程の結果の札も外枠で閉じる・VPN31。初回の説明のスポットライトは工程の部品を順に指す・VPN32）、
// 専用の縦配置がない場面も縦持ちで操作でき、横持ちは縦への回転案内、様式を替えると何も残らない、
// 第2〜5章の日常（朝の小窓・地図・駅から隣町・場面カード・東京の地図の小窓・第5章の地図）も縦の外枠のまま。
// この検査は旧舞台との受け渡しも扱うため、縦画面のケースは ?look=vertical、縦専用の描画はさらに verticalOnly=1 を指定する。
import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import { finishCountdown } from "./foil_input.mjs";
import { sourceStageSuite, baseURL, openVerticalMapList, checkMapActionLayout } from "./support.mjs";
import { onlyPart } from "./part.mjs";
import { arm, seedChapterTwoDaily, seedChapterTwoDelivery, seedChapterThree, seedChapterFive } from "./look_chapter_seeds.mjs";

const t = (id) => `[data-test="${id}"]`;
const entry = `${baseURL}${baseURL.includes("?") ? "&" : "?"}look=vertical`;
const TALL = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const SHORT = { viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const WIDE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const scene = (page) => page.evaluate(() => window.__verticalLook?.scene?.() || "");
const waitScene = (page, name, timeout = 20000) => page.waitForFunction((name) => window.__verticalLook?.scene?.() === name, name, { timeout });

/** 十字キーは扇の形のボタン。押す向きの扇の中を押す。 */
async function pad(page, dir) {
  const box = await page.locator(t("vt-dpad")).boundingBox();
  const at = { up: [0.5, 0.14], down: [0.5, 0.86], left: [0.14, 0.5], right: [0.86, 0.5] }[dir];
  await page.touchscreen.tap(box.x + box.width * at[0], box.y + box.height * at[1]);
}
const pressA = (page) => page.locator(t("vt-a")).tap();

const openMapList = openVerticalMapList;

/**
 * 作る場面のスミさんの説明のスポットライト（VPN32）の段: 画面全体を暗い幕で覆い、抜いた所が指す要素（target のセレクタに合う全部）を囲み、
 * 吹き出しが抜いた所と重ならず、一言が2行までで、段の点が段の数だけあること。live を渡すと、一言が本編の説明の文にあるかも見る。
 * 段が替わると抜く所が滑らかに動くので、指す要素を囲むまで待ってから測る。
 */
async function expectSpot(page, { index, count, target, say, live = "", last = false, review = false }) {
  const label = `spotlight ${index}/${count} (${target})`;
  await page.waitForFunction(({ index, target }) => {
    const root = document.querySelector('[data-test="vt-craft-tut"]');
    if (!root || root.hidden || root.dataset.index !== String(index)) return false;
    const shell = root.getBoundingClientRect(), holeNode = document.querySelector('[data-test="vt-craft-tut-hole"]'), hole = holeNode.getBoundingClientRect();
    const aims = [...document.querySelectorAll(target)].map((node) => node.getBoundingClientRect()).filter((r) => r.width && r.height);
    if (!aims.length) return false;
    // 抜く所が動き終わっている（置いた位置に着いている）
    const at = ["left", "top", "width", "height"].map((k) => parseFloat(holeNode.style[k]));
    if (Math.abs(hole.left - shell.left - at[0]) > 1 || Math.abs(hole.top - shell.top - at[1]) > 1 || Math.abs(hole.width - at[2]) > 1 || Math.abs(hole.height - at[3]) > 1) return false;
    // 指す要素（画面の外にはみ出す分は除く）を、抜いた所が囲む
    const aim = { left: Math.max(shell.left, Math.min(...aims.map((r) => r.left))), top: Math.max(shell.top, Math.min(...aims.map((r) => r.top))),
      right: Math.min(shell.right, Math.max(...aims.map((r) => r.right))), bottom: Math.min(shell.bottom, Math.max(...aims.map((r) => r.bottom))) };
    return hole.left <= aim.left + 1 && hole.top <= aim.top + 1 && hole.right >= aim.right - 1 && hole.bottom >= aim.bottom - 1;
  }, { index, target }, { timeout: 5000 }).catch(() => { throw new Error(`${label}: the lit hole does not reach what the line points at`); });
  const spot = await page.evaluate(() => {
    const box = (node) => { const r = node.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
    const root = document.querySelector('[data-test="vt-craft-tut"]'), hole = document.querySelector('[data-test="vt-craft-tut-hole"]');
    const text = document.querySelector(".vtc-tut-text");
    const dots = [...document.querySelectorAll('[data-test="vt-craft-tut-dots"] i')];
    return {
      shell: box(document.querySelector('[data-test="vt-craft"]')), cover: box(root), hole: box(hole), coach: box(document.querySelector('[data-test="vt-craft-tut-coach"]')),
      shade: getComputedStyle(hole).boxShadow, say: text.textContent, lines: Math.round(text.getBoundingClientRect().height / parseFloat(getComputedStyle(text).lineHeight)),
      dots: dots.length, on: dots.findIndex((dot) => dot.classList.contains("on")) + 1,
      go: !document.querySelector('[data-test="vt-craft-tut-go"]').hidden, next: !document.querySelector('[data-test="vt-craft-tut-next"]').hidden,
      face: document.querySelector('[data-test="vt-craft-tut-coach"] img').getAttribute("src"), telop: getComputedStyle(document.querySelector(".vtc-telop")).visibility,
      paused: document.querySelector("#screen .bench").craftGuide.open,
    };
  });
  assert.equal(spot.say, say, label);
  assert(spot.lines <= 2, `${label}: the line fits in two lines ${JSON.stringify(spot)}`);
  if (live) assert(live.includes(say), `${label}: the line comes from the bench's explanation ${JSON.stringify(live)}`);
  assert(["left", "top", "right", "bottom"].every((k) => Math.abs(spot.cover[k] - spot.shell[k]) <= 1), `${label}: the dark cover spans the whole scene`);
  assert(/rgba\(11, 8, 18, 0\.[6-9]/.test(spot.shade), `${label}: everything but the hole is darkened ${spot.shade}`);
  const coachGap = Math.max(spot.hole.top - spot.coach.bottom, spot.coach.top - spot.hole.bottom);
  assert(coachGap >= (spot.shell.right - spot.shell.left) / 55,
    `${label}: Sumi's bubble leaves a gap around the lit hole ${JSON.stringify({ hole: spot.hole, coach: spot.coach })}`);
  assert(spot.face.endsWith("face_sumi.webp"), spot.face);
  assert.equal(spot.telop, "hidden", `${label}: the usual line under the picture steps aside (no second face)`);
  assert.deepEqual([spot.dots, spot.on], [count, index], `${label}: one dot per step, the current one lit`);
  assert.deepEqual([spot.go, spot.next], [review || last, !last], `${label}: only a replay can always be closed`);
  if (review) assert.equal(await page.locator(t("vt-craft-tut-go")).textContent(), "閉じる");
  assert(spot.paused, `${label}: the bench's explanation stays open (its clock waits)`);
}
/** スポットライトの次の段へ（画面のどこを押しても進む。ここでは上の端の、暗い所を押す）。 */
const nextSpot = (page) => page.locator(t("vt-craft-tut")).tap({ position: { x: 24, y: 24 } });
/** スポットライトを今の段から最後の段まで送り、「やってみる」で本編の説明を閉じる（本編の説明が閉じるまで待つ）。 */
async function finishSpots(page, beforeGo) {
  await page.locator(t("vt-craft-tut")).waitFor();
  const [now, count] = await page.evaluate(() => ["index", "count"].map((key) => Number(document.querySelector('[data-test="vt-craft-tut"]').dataset[key])));
  for (let i = now; i < count; i++) {
    await nextSpot(page);
    await page.waitForFunction((n) => document.querySelector('[data-test="vt-craft-tut"]').dataset.index === String(n), i + 1);
  }
  if (beforeGo) await beforeGo();
  await page.locator(t("vt-craft-tut-go")).tap();
  await page.waitForFunction(() => !document.querySelector("#screen .bench").craftGuide.open);
}

/** 外枠が画面に収まり、横に送れないこと。 */
async function assertFits(page, label) {
  const view = await page.evaluate(() => {
    const boxes = [".vt-shell", ".vt-dpad", ".vt-a", ".vt-chips"].map((selector) => {
      const node = document.querySelector(selector);
      if (!node || node.hidden) return null;
      const r = node.getBoundingClientRect();
      return { selector, left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }).filter(Boolean);
    return { boxes, w: innerWidth, h: innerHeight, scroll: document.documentElement.scrollWidth };
  });
  for (const box of view.boxes) {
    assert(box.left >= -0.5 && box.top >= -0.5 && box.right <= view.w + 0.5 && box.bottom <= view.h + 0.5, `${label}: ${box.selector} leaves the screen ${JSON.stringify(box)}`);
  }
  assert(view.scroll <= view.w + 1, `${label}: the page scrolls sideways`);
}

/**
 * 会話・地図で共通の、下げたパッド配置。背の低い画面は同じ段階で縮む。
 * 十字キーと丸ボタンは同じ配置の場面で同じ位置（指を置いたまま遊べる）。最初に測った位置を覚え、以後の場面で同じ位置か確かめる。
 */
async function assertPadHome(page, label, home = null) {
  // 押した手応え（BPF01〜02）: 押した丸ボタン・十字キーは 0.4 秒ほど沈んで弾んで戻る。置き場所は戻りきってから測る
  await page.waitForFunction(() => [".vt-a", ".vt-dpad"].every((selector) => {
    const node = document.querySelector(selector);
    return !node.classList.contains("vt-down") && !node.dataset.press && !node.getAnimations().length;
  }));
  const box = await page.evaluate(() => {
    const r = (selector) => { const b = document.querySelector(selector).getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map((v) => Math.round(v)); };
    const shell = document.querySelector(".vt-shell").getBoundingClientRect(), ctrl = document.querySelector(".vt-ctrl").getBoundingClientRect();
    const u = shell.width / 39, tall = shell.height / u;
    const [ringBase, a] = tall > 80 ? [20.4, 14.6] : tall > 71 ? [18.2, 13.2] : [15.4, 11.2];
    const chips = document.querySelector(".vt-chips").getBoundingClientRect();
    const safe = parseFloat(getComputedStyle(document.querySelector(".vt-shell")).getPropertyValue("--safe-b"));
    const gap = Math.max(.4, safe / (2 * u));
    const padTop = chips.height / u + gap, ring = ringBase * .73;
    const size = [padTop + ring + gap, padTop, ring, a];
    return { u, size, ctrlH: ctrl.height, ctrlBottom: shell.bottom - ctrl.bottom, padTop: document.querySelector(".vt-dpad").getBoundingClientRect().top - ctrl.top,
      panel: getComputedStyle(document.querySelector(".vt-ctrl")).backgroundImage, dpad: r(".vt-dpad"), a: r(".vt-a"),
      aShown: getComputedStyle(document.querySelector(".vt-a")).display !== "none", dpadShown: getComputedStyle(document.querySelector(".vt-dpad")).display !== "none" };
  });
  const [ctrlH, padTop, ring, a] = box.size.map((n) => n * box.u);
  assert(Math.abs(box.ctrlH - ctrlH) <= 2 && Math.abs(box.ctrlBottom) <= 1, `${label}: the lower screen is as tall as the scene requires ${JSON.stringify(box)}`);
  assert(Math.abs(box.padTop - padTop) <= 2 && Math.abs(box.dpad[2] - ring) <= 2 && Math.abs(box.a[2] - a) <= 2, `${label}: the pad fits below the chips ${JSON.stringify(box)}`);
  assert.equal(box.panel, "none", `${label}: no board under the pad (the scene shows through like the prototype)`);
  assert(box.aShown && box.dpadShown, `${label}: the pad and the round button stay on screen`);
  if (home) {
    assert.deepEqual(box.dpad, home.dpad, `${label}: the pad stays where the thumb rests`);
    assert.deepEqual(box.a, home.a, `${label}: the round button stays where the thumb rests`);
  }
  return box;
}

/** 第1章の地図（既定は DAY5 の昼）を、本物の日常ループ（runDaily）で出す。 */
async function setupDaily(page, { day = 5, slot = 0, talk = false, mapTutorial = false, awardTutorial = false, registered = false, battle = false, weatherSeed = 1234, allMapSpots = false, recentVisits = false } = {}) {
  await arm(page);
  await page.evaluate(async ({ day, slot, talk, mapTutorial, awardTutorial, registered, battle, weatherSeed, allMapSpots, recentVisits }) => {
    const core = await import("./js/core/state.js");
    const s = core.newGame();
    Object.assign(s, { phase: "daily", chapter: 1, day, slot, money: 42000, stamina: 80, weatherSeed });
    Object.assign(s.flags, { [`_morning_${day}`]: true, _errand_scout_done: true, _delivery_adam_done: true, _delivery_minto_done: true,
      _lime_tut: 1, _lime_opened: true, _intro_minto: true, known_name_minto: true });
    if (allMapSpots) Object.assign(s.flags, { _cafe_introduced: true, _axe_bar_rumor_done: true,
      _spot_guide_naru: true, _spot_guide_adam: true, _spot_guide_minto: true });
    if (recentVisits) {
      const growth = (await import("./js/core/growth.js")).ensureGrowth(s);
      growth.firsts = { people: ["naru"], places: ["c_station", "cafe"] };
      growth.fresh = {
        chapter: 1, counts: { c_station: 3, cafe: 3, naru: 2 },
        recent: ["naru", "naru", "cafe", "c_station", "cafe", "c_station", "cafe", "c_station"]
          .map((key, i) => ({ key, day: [3, 4, 5, 6, 6, 7, 7, 8][i] })),
      };
    }
    if (!mapTutorial) s.flags._vertical_map_tutorial_done = true;
    // はじめてのアワードの案内は award-tutorial-first-award だけで出す
    if (!awardTutorial) s.flags._award_tutorial = 4;
    // C.STATION で大会に登録し、パッキーのアプリも入れ終えたセーブ（AWD31: 地図を開くと「エントリー完了」を取る）
    if (registered) { Object.assign(s.reel, { installed: true, introDone: true, settingGuideDone: true }); Object.assign(s.flags, { _c_station_registered: true, pakki_app_installed: true }); }
    // 出たアワードの知らせを順に記録する（つむぎの♥5は、下の保存で知らせつきで取る）
    if (awardTutorial) {
      window.noticeLog = [];
      new MutationObserver((records) => { for (const r of records) for (const n of r.addedNodes) if (n.dataset?.test === "award-notice") window.noticeLog.push(n.dataset.award); })
        .observe(document.body, { childList: true });
    }
    for (const id of ["minto", "naru", "adam", "tsumugi", "rio"]) s.met[id] = true;
    s.contacts.push("minto", "naru", "tsumugi");
    Object.assign(s.affinity, { minto: 40, sumi: 22, naru: 12, tsumugi: 66 });
    if (battle) {
      s.flags._ch1_mid = { naruMatch: true, feedbackRead: true };
      s.flags._battle_promises = { naru: true };
      s.affinity.naru = 34;
      s.story.naru = s.visits.naru = 3;
    }
    // 既読と未読の行を同じ一覧で確かめる。新しい既読の行は履歴の表示にも使う。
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
  }, { day, slot, talk, mapTutorial, awardTutorial, registered, battle, weatherSeed, allMapSpots, recentVisits });
  await page.locator("#screen .map:not(.done)").waitFor({ state: "attached", timeout: 20000 });
  await page.waitForFunction(() => !document.querySelector('.map[data-revealing="true"]'));
  await waitScene(page, "map");
}

/** 会話の速送りを切って、1行ずつ自分で送る（本文の写しを確かめるため）。 */
const manual = (page) => page.evaluate(async () => {
  const vn = await import("./js/vn/engine.js");
  vn.vnTest.turbo = false; vn.vnTest.choose = null;
  const core = await import("./js/core/state.js");
  Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false }); core.saveConfig();
});
const typed = (page) => page.waitForFunction(() => document.querySelector(
  ':root[data-vt-only="on"] .vt-shell[data-scene="vn"] :is(.vt-next:not([hidden]), .vt-choices:not([hidden]) > .vt-choice), #vn .vn-next.show, #vn .vn-choices.show'));

// CIは登録順で組に分ける（--part=1/4・part.mjs）。直接実行時は全件。組ごとに記録の名前を変える
const part = process.argv.find(arg => arg.startsWith("--part="))?.match(/\d+/)?.[0];
await sourceStageSuite(part ? `look_vertical_${part}` : "look_vertical", async (check) => {
  check = onlyPart(check);
  await check("exhibition-audience-vote-details-and-next", async page => {
    await seedChapterFive(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      Object.assign(state, { phase: "tournament", day: 52 });
      Object.assign(state.flags, { _ch5_match_started: true, _ch5_match_scheduled: true });
      const progress = state.flags._ch5;
      Object.assign(progress, { part: "match", scheduleDecision: "decide" });
      for (const id of ["ch5_schedule_contact", "ch5_match_day_arrival", "ch5_copy_first_cup", "ch5_relationship_before_second_cup"]) progress.read[id] = true;
      await (await import("./js/chapters/ch5.js")).resumeChapterFive();
    });
    await waitScene(page, "tournament");
    const first = page.locator(t("ch5-second-cup"));
    assert.match(await first.innerText(), /はじめ 19／9000 21/);
    await page.locator(t("ch5-second-cup-start")).tap({ trial: true });
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      state.flags._ch5.secondCup = { total: 90, category: "steady", votes: { hajime: 26, machine: 14 } };
      await (await import("./js/chapters/ch5.js")).resumeChapterFive();
    });
    const panel = page.locator(t("ch5-match"));
    await panel.locator("summary").tap();
    assert.match(await panel.locator("details[open]").innerText(), /合計 はじめ 45／9000 35/);
    await page.locator(t("ch5-continue")).tap();
    await waitScene(page, "vn");
  }, { ...SHORT, pageEntry: entry });

  await check("tournament-live-frame-survives-rotation", async (page) => {
    await page.evaluate(() => { void window.__remake.dev.show("interval"); });
    await waitScene(page, "tournament");
    await page.locator(".ts-eyecatch.in").tap();
    const live = page.locator(".vt-pic > .ts-live-front");
    await live.waitFor();
    assert.equal(await live.locator(".ts-live-chip").count(), 4);
    await live.evaluate(node => { window.liveBug = node; });
    await page.setViewportSize(WIDE.viewport);
    await page.locator("#rotate-hint").waitFor();
    assert(await live.evaluate(node => node === window.liveBug));
    await page.setViewportSize(TALL.viewport);
    await page.locator("#rotate-hint").waitFor({ state: "hidden" });
    assert(await live.evaluate(node => node === window.liveBug));
    // 回転では縦の外枠を外さなくなった。外枠を解除したときの後始末も別に確認する。
    await page.evaluate(async () => (await import("./js/looks/vertical.js")).setActive(false));
    await page.waitForFunction(() => document.querySelector("#vn > .ts-live-front") === window.liveBug);
    await page.evaluate(async () => (await import("./js/looks/vertical.js")).setActive(true));
    await live.waitFor();
    assert(await live.evaluate(node => node === window.liveBug));
    await pressA(page);
    assert.equal(await page.locator("#rotate-hint").isVisible(), false);
  }, { ...TALL, pageEntry: entry });

  // 接戦補正のある新規試合と、補正導入前の試合（博士の票で首位交代）の両方を確認する。
  for (const closeRace of [true, false]) await check(closeRace ? "judge-vote-close-race-and-hold" : "judge-vote-reorders-and-can-hold", async (page) => {
    if (closeRace) {
      await page.evaluate(() => { void window.__remake.dev.show("vote-1"); });
    } else {
      await page.evaluate(async () => {
        const core = await import("./js/core/state.js");
        const { clearScreen } = await import("./js/core/ui.js");
        const { withMinigameStyles } = await import("./js/minigames/minigame-styles.js");
        const { sampleCraft } = await import("./js/craft/tournament-show-dev.js");
        const { beginCh1Votes } = await import("./js/craft/ch1-votes.js");
        const { showStandings } = await import("./js/craft/result.js");
        core.newGame();
        const { state } = core;
        Object.assign(state, { phase: "tournament", day: 14 });
        clearScreen();
        await withMinigameStyles(["tournament", "craft-effects"]);
        const cs = sampleCraft(false), attempt = state.tournament;
        attempt.rulesVersion = 2;
        beginCh1Votes(attempt, { closeRace: false });
        void showStandings(1, cs.total, cs, attempt);
      });
    }
    const ballot = page.locator("dialog.judge-ballot[open]");
    const lanes = ballot.locator(".ballot-lane");
    const order = () => lanes.evaluateAll(items => items.map(item => item.dataset.contestant));
    const cells = ballot.locator(".ballot-tank .ballot-cell");
    async function checkPortrait() {
      await ballot.locator(".ballot-comment:not(.pending) .ballot-glass").waitFor();
      const { stageShare, faceShare, eyeX, nameBelowEyes, judge } = await ballot.evaluate(async dialog => {
        const { faceFrame, portraitInfo } = await import("./js/core/data.js");
        const judge = dialog.dataset.judge;
        const portrait = portraitInfo(judge, "normal");
        const { eye, unit } = faceFrame(portrait.folder, portrait.style);
        const rect = selector => dialog.querySelector(selector).getBoundingClientRect();
        const bust = rect(".ballot-bust"), image = rect(".ballot-bust img");
        const faceSize = unit * image.width / 896;
        const eyeY = image.y + image.height * eye[1] / 1200;
        return { judge, stageShare: rect(".ballot-stage").height / dialog.clientHeight,
          faceShare: faceSize / Math.min(bust.width, bust.height),
          eyeX: (image.x + image.width * eye[0] / 896 - bust.x) / bust.width,
          nameBelowEyes: (rect(".ballot-name").top - eyeY) / faceSize };
      });
      assert(stageShare >= .499 && faceShare >= .35 && faceShare <= .41, "上半分に審査員を胸元まで映す");
      assert(nameBelowEyes >= .5, "名前と一言の帯は口元より下に置き、顔にかからない");
      assert(Math.abs(eyeX - ({ uezono: .50, dr_charcoal: .53, sensu: .52 }[judge])) < .01,
        "博士と会長は姿勢に合わせて目元を少し右に置く");
    }
    await checkPortrait();
    const firstOrder = await order();
    // 持ち点のゲージ: 10目盛りのうち、投じた分だけ消える。
    assert.equal(await cells.count(), 10);
    assert.equal(await ballot.locator(".ballot-tank .available").count(), 8, "上園は2点を投じた");
    const lamp = ballot.locator(".tournament-live");
    const pulse = await lamp.evaluateHandle(node => node.getAnimations({ subtree: true })
      .find(animation => animation.animationName === "tournament-live-pulse"));
    assert.equal(await ballot.locator(".ballot-next-label").innerText(), "次の審査員へ");
    await ballot.locator(".ballot-next").tap();
    await checkPortrait();
    assert(await lamp.evaluate((node, pulse) => node.getAnimations({ subtree: true }).includes(pulse), pulse),
      "審査員が交代しても同じLIVEランプの明滅が続く");
    await pulse.dispose();
    const secondOrder = await order();
    assert.equal(firstOrder[0], closeRace ? "hajime" : "naru", "上園の投票後の先頭");
    assert.equal(secondOrder[0], "hajime", closeRace ? "はじめが首位を保つ" : "博士の票ではじめが前の選手を追い抜く");
    assert(await ballot.locator('.ballot-lane[data-contestant="hajime"] .ballot-crown').evaluate(node => getComputedStyle(node).opacity === "1"),
      "首位の顔に冠が乗る");
    await ballot.locator(".ballot-next").tap();
    await checkPortrait();
    assert.equal(await ballot.getAttribute("data-judge"), "sensu");
    await ballot.locator(".ballot-hold:visible").waitFor();
    assert.equal(await ballot.locator(".ballot-hold").innerText(), "見送り");
    assert.equal(await ballot.locator(".ballot-tank .available").count(), 10, "見送った持ち点はゲージに残る");
    assert.deepEqual(await order(), secondOrder, "見送りで順位が動かない");
    assert.equal(await ballot.locator(".ballot-next-label").innerText(), "集計へ");
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert(await lamp.evaluate(node => getComputedStyle(node, "::before").animationName === "none"
      && getComputedStyle(node, "::before").opacity === "1"), "動きを減らす設定ではLIVEランプが点灯する");
  }, { ...SHORT, pageEntry: entry });

  await check("tournament-interim-vote-on-short-screen", async (page) => {
    await page.evaluate(() => { window.voteRead = window.__remake.dev.show("vote-2"); });
    await waitScene(page, "tournament");
    const next = page.locator(t("standings-next"));
    assert(await next.isDisabled());
    const ballot = page.locator("dialog.judge-ballot[open]");
    assert.equal(await ballot.getAttribute("data-judge"), "uezono");
    const said = ballot.locator(".ballot-comment:not(.pending) .ballot-glass");
    await said.waitFor();
    assert.match(await said.locator("p").innerText(), /この味は好き/, "好みに合った一台は、好みの話を先にする");
    const lanes = ballot.locator(".ballot-lane:visible");
    const readScores = () => lanes.evaluateAll(items => Object.fromEntries(items.map(item =>
      [item.dataset.contestant, Number(item.querySelector(".ballot-score").textContent)])));
    const cells = ballot.locator(".ballot-tank .ballot-cell");
    const available = ballot.locator(".ballot-tank .ballot-cell.available");
    assert.equal(await cells.count(), 10);
    assert.equal(await available.count(), 4, "持ち点8から4点を投じ、ゲージに4目盛り残る");
    assert.equal(await ballot.locator(".ballot-tank .ballot-cell.cast").count(), 4);
    const { baseVotes, picks } = await page.evaluate(() => window.__remake.state.tournament.voteAttempt);
    const expected = { ...baseVotes };
    const add = ({ points }) => {
      for (const [id, amount] of Object.entries(points)) expected[id] += amount;
    };
    Object.values(picks[0]).forEach(add);
    add(picks[1].uezono);
    assert.equal(await lanes.count(), 4);
    assert.deepEqual(await readScores(), expected);
    const gauges = () => lanes.evaluateAll(items => items.map(item => {
      const gauge = item.querySelector(".ballot-gauge"), scale = Number(getComputedStyle(gauge).getPropertyValue("--scale"));
      const segs = [...gauge.querySelectorAll(".ballot-seg")];
      return { score: Number(item.querySelector(".ballot-score").textContent),
        points: segs.reduce((sum, seg) => sum + Number(seg.style.getPropertyValue("--n")), 0),
        filled: segs.reduce((sum, seg) => sum + seg.getBoundingClientRect().width, 0) / gauge.getBoundingClientRect().width,
        expected: Number(item.querySelector(".ballot-score").textContent) / scale };
    }));
    // ゲージの伸びが落ち着いてから測る。
    await page.waitForTimeout(400);
    assert((await gauges()).every(({ score, points, filled, expected }) => points === score && Math.abs(filled - expected) < .02),
      "ゲージの区切りの合計が得点と一致し、満点（--scale）に対する割合で伸びる");
    assert(await lanes.evaluateAll(items => {
      const at = items.map(item => item.getBoundingClientRect());
      return Math.abs(at[0].top - at[1].top) < 1 && Math.abs(at[2].top - at[3].top) < 1 && at[2].top > at[0].bottom - 1 && at[1].left > at[0].right - 1;
    }), "出場者の札は2列×2段に並ぶ");
    await ballot.locator(".ballot-next").tap();
    assert.equal(await ballot.getAttribute("data-judge"), "dr_charcoal");
    assert.deepEqual(await readScores(), expected, "all four scores carry over before the next vote");
    assert.equal(await available.count(), 7);
    await said.waitFor();
    const comment = await said.locator("p").innerText();
    assert.match(comment, /これは好きですね/, "博士も、好みに合った一台は好みの話を先にする");
    assert.doesNotMatch(comment, /レモン|ミント/);
    assert.equal(await available.count(), 5);
    add(picks[1].dr_charcoal);
    assert.deepEqual(await readScores(), expected);
    const sorted = Object.values(await readScores());
    assert.deepEqual(sorted, [...sorted].sort((a, b) => b - a));
    assert.deepEqual(await lanes.evaluateAll(items => items.map(item => item.dataset.rank)),
      sorted.map(n => String(1 + sorted.filter(s => s > n).length)));
    assert(await lanes.evaluateAll(items => items.every(item => {
      const score = item.querySelector(".ballot-score"), face = item.querySelector("img");
      const name = face.alt.trim();
      return Number.parseFloat(getComputedStyle(score).fontSize) >= 20 && name.length > 0
        && item.getAttribute("aria-label") === `${name} ${score.textContent}点 ${item.dataset.rank}位`
        && face.getBoundingClientRect().right <= score.getBoundingClientRect().left;
    })), "入れ替わった列は顔・メダル・得点で見せ、読み上げでは選手名・得点・順位が分かる");
    await ballot.locator(".ballot-skip").tap();
    await next.and(page.locator(":enabled")).waitFor();
    assert.equal(await page.locator(".sd-row").count(), 4);
    const board = page.locator(".standings");
    assert(await board.evaluate(node => node.scrollWidth <= node.clientWidth + 1));
    const rect = await board.boundingBox();
    assert(rect.x >= 0 && rect.x + rect.width <= SHORT.viewport.width + 1);
    assert(rect.y >= 0 && rect.y + rect.height <= SHORT.viewport.height + 1);
    await next.tap();
    await page.evaluate(() => window.voteRead);
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-vt-tournament"));
  }, { ...SHORT, pageEntry: entry });

  // 第2〜4章の持ち点の板（#4695）: 第1章の中間投票の板と同じゲージ・顔の縁・審査員の目盛りで見せ、凡例や名前の文字は出さない。
  // 板（画面のカード・第4章の小窓）は画面に収まり、ゲージの区切りの合計が持ち点と一致し、押す所が見えて押せる。
  const readContestBoard = (board) => board.evaluate(node => {
    const scale = Number(getComputedStyle(node.querySelector(".ch2-contest-board")).getPropertyValue("--scale"));
    const shown = el => !!el && el.getBoundingClientRect().width > 1 && getComputedStyle(el).display !== "none";
    return {
      rows: [...node.querySelectorAll(".ch2-contest-rival")].map(row => {
        const gauge = row.querySelector(".ballot-gauge"), segs = [...gauge.querySelectorAll(".ballot-seg")];
        const face = row.querySelector(".ch2-contest-avatar"), name = row.querySelector(":scope > span:not(.ch2-contest-avatar)");
        return { id: row.dataset.contestant, rank: row.dataset.rank, points: parseInt(row.querySelector("strong").textContent, 10),
          gauge: segs.reduce((sum, seg) => sum + Number(seg.style.getPropertyValue("--n")), 0),
          filled: segs.reduce((sum, seg) => sum + seg.getBoundingClientRect().width, 0) / gauge.getBoundingClientRect().width,
          face: face.getBoundingClientRect().width, crown: getComputedStyle(face, "::after").content !== "none",
          name: name.textContent.trim(), nameShown: name.getBoundingClientRect().width > 1 };
      }),
      scale,
      judges: [...node.querySelectorAll(".judge-chip")].map(chip => ({ spent: Number(chip.dataset.spent), face: shown(chip.querySelector(".judge-face img")),
        lit: chip.querySelectorAll(".judge-pips b:not(.on)").length, name: shown(chip.querySelector(".judge-name")) })),
      hidden: [...node.querySelectorAll(".judge-legend, .rank-medal, .ch2-contest-note:has(+ .ch2-contest-board)")].every(el => !shown(el)),
    };
  });
  const assertContestBoard = async (page, board, next, viewport, expected) => {
    const read = await readContestBoard(board);
    assert.deepEqual(Object.fromEntries(read.rows.map(row => [row.id, row.points])), expected, "板の点は投票の後の持ち点");
    assert(read.rows.every(row => row.gauge === row.points && Math.abs(row.filled - row.points / read.scale) < .02),
      `ゲージの区切りの合計が持ち点と一致し、満点に対する割合で伸びる: ${JSON.stringify(read.rows)}`);
    assert(read.rows.every(row => row.face >= 30 && row.crown === (row.rank === "1") && row.name && !row.nameShown),
      `顔で見せ、首位に王冠。名前は読み上げだけに残す: ${JSON.stringify(read.rows)}`);
    assert(read.judges.length >= 3 && read.judges.every(judge => judge.face && !judge.name && judge.lit === 10 - judge.spent),
      `審査員は顔と、手元に残る持ち点の目盛り: ${JSON.stringify(read.judges)}`);
    assert(read.hidden, "凡例・順位の数字・基礎票の注記は出さない");
    const box = await board.evaluate(node => (node.closest(".modal-box") || node).getBoundingClientRect().toJSON());
    assert(box.left >= -1 && box.top >= -1 && box.right <= viewport.width + 1 && box.bottom <= viewport.height + 1, `板は画面に収まる: ${JSON.stringify(box)}`);
    assert(await next.evaluate(button => {
      const r = button.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return r.height >= 44 && r.bottom <= innerHeight + 1 && (hit === button || button.contains(hit));
    }), "次へは指で押せる大きさで、見えている");
  };
  await check("chapter-contest-boards-use-gauges", async (page) => {
    // 第2章（390×844）: 二度目の投票の持ち点。投票の中継を早送りして、画面のカードの板へ。
    const expected = await page.evaluate(async () => {
      const core = await import("./js/core/state.js"); const s = core.newGame();
      Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
      Object.assign(s, { chapter: 2, day: 28, slot: 0, phase: "daily", stamina: 100, weatherSeed: 0 });
      s.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_day1: { startDay: 15, stage: "complete" }, _ch2_eve_done: true, _ch2_preview_seen: true };
      for (const who of ["ageha", "kumicho", "kuraudo", "pakki", "samechan", "dr_charcoal", "sensu", "hajime", "sumi"]) { s.flags[`_intro_${who}`] = true; s.met[who] = true; }
      const model = await import("./js/chapters/ch2-tournament-state.js");
      const p = model.startAttempt(s, { holes: { score: 88 }, heat: { score: 90 }, pack: "normal", mix: { afsahr_strawberry: 8, mint: 4 },
        careHistory: [{ score: 90 }, { score: 92 }], total: 90, parts: { holes: 88, heat: 90, shisha: 86, care1: 90, care2: 92 } });
      // 途中の板は、最終評価だけにする前（FVO01）に始めた試合の保存だけに残る。
      delete p.finalOnly; p.comparisonBallot = true;
      model.castVotes(p, 0, 90); model.castVotes(p, 1, 90);
      Object.assign(p, { step: 9, stage: "votes" });
      core.save();
      void (await import("./js/chapters/ch2-tournament.js")).runChapterTwoTournament();
      return Object.fromEntries(model.standings(p).map(row => [row.id, row.points]));
    });
    await page.locator("dialog.judge-ballot[open] .ballot-skip").tap();
    const card = page.locator(t("ch2-tournament-votes")), next = page.locator(t("ch2-tournament-continue"));
    await next.and(page.locator(":enabled")).waitFor();
    await page.waitForTimeout(400);
    await assertContestBoard(page, card, next, TALL.viewport, expected);

    // 第4章（320×568）: 小窓の板。続きを作るで閉じる。
    await page.setViewportSize({ width: 320, height: 568 });
    const four = await page.evaluate(async () => {
      const core = await import("./js/core/state.js"); core.newGame();
      const model = await import("./js/chapters/ch4-tournament-state.js");
      const view = await import("./js/chapters/ch4-standings.js");
      const p = { rulesVersion: model.CH4_RULES_VERSION, voted: 2, baseVotes: Object.fromEntries(model.CH4_CONTESTANTS.map(id => [id, 1])),
        quality: { hajime: 90, naru: 80, master_hookah: 78, sheikh: 88 } };
      const judges = model.chapterFourJudges(p);
      const empty = () => Object.fromEntries(judges.map(judge => [judge, Object.fromEntries(model.CH4_CONTESTANTS.map(id => [id, 0]))]));
      const before = empty(), votes = empty(), [a, b, c, d] = judges;
      Object.assign(before[a], { hajime: 1, sheikh: 1 }); Object.assign(before[b], { sheikh: 1, naru: 1 });
      Object.assign(before[c], { master_hookah: 1, hajime: 1 }); Object.assign(before[d], { sheikh: 1, master_hookah: 1 });
      for (const judge of judges) Object.assign(votes[judge], before[judge]);
      votes[a].hajime += 2; votes[a].naru += 1; votes[b].hajime += 2; votes[b].sheikh += 1;
      votes[c].sheikh += 2; votes[c].hajime += 1; votes[d].master_hookah += 2; votes[d].naru += 1;
      p.votes = votes;
      window.boardClosed = false;
      view.showChapterFourStandings(p, { before }).then(() => { window.boardClosed = true; });
      return Object.fromEntries(model.chapterFourStandings(p).map(row => [row.id, row.points]));
    });
    await page.locator("dialog.judge-ballot[open] .ballot-skip").tap();
    const standings = page.locator(t("ch4-standings")), close = page.locator(t("ch4-standings-continue"));
    await close.and(page.locator(":enabled")).waitFor();
    await page.waitForTimeout(400);
    await assertContestBoard(page, standings, close, { width: 320, height: 568 }, four);
    await close.tap();
    await page.waitForFunction(() => window.boardClosed === true);
  }, { ...TALL, pageEntry: entry });

  await check("tournament-result-restores-rows-and-progress-on-rotation", async (page) => {
    await page.evaluate(() => { window.resultRead = window.__remake.dev.show("champion"); });
    await waitScene(page, "tournamentResult");
    const splash = page.locator(".ts-splash.win.show");
    assert.match(await splash.locator(".ts-crest img").getAttribute("src"), /champion-seal/);
    // 自動で消える表彰演出は、アニメーション中も画面中央をタップして進める。
    await page.touchscreen.tap(SHORT.viewport.width / 2, SHORT.viewport.height / 2);
    await page.locator(".result-table.ts-revealed").waitFor();
    const advice = page.locator(".vtr-review > .rt-next-tip");
    await advice.waitFor();
    const tip = await advice.boundingBox();
    assert(tip, "the next practice tip is visible in the review section");
    assert(await page.evaluate(() => {
      const panel = document.querySelector(".vtr-panel"), tipNode = document.querySelector(".vtr-review > .rt-next-tip");
      return !!(panel.compareDocumentPosition(tipNode) & Node.DOCUMENT_POSITION_FOLLOWING);
    }), "the next practice tip follows the tabbed panel in the review section");
    await advice.evaluate(node => { window.nextTip = node; });
    await page.locator('[data-tab="standings"]').tap();
    await page.locator(".vote-breakdown").tap();
    const dialog = page.locator("dialog.review[open]");
    assert.equal(await dialog.locator(".rt-votes").count(), 4);
    await dialog.locator(".rt-votes").first().evaluate(node => { window.firstVotes = node; });
    await page.setViewportSize(WIDE.viewport);
    await page.locator("#rotate-hint").waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await dialog.locator(".rt-votes").count(), 4);
    assert(await dialog.locator(".rt-votes").first().evaluate(node => node === window.firstVotes));
    await page.setViewportSize(SHORT.viewport);
    await page.locator("#rotate-hint").waitFor({ state: "hidden" });
    assert(await dialog.locator(".rt-votes").first().evaluate(node => node === window.firstVotes));
    assert(await advice.evaluate(node => node === window.nextTip));
    // 縦へ復帰した後、外枠を解除した場合の票・助言の返却と再表示も検査する。
    await page.evaluate(async () => (await import("./js/looks/vertical.js")).setActive(false));
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-vt-result"));
    assert.equal(await page.locator(".rt-name .rt-votes").count(), 4);
    assert(await page.locator(".rt-name .rt-votes").first().evaluate(node => node === window.firstVotes));
    assert(await page.locator(".rt-detail-scroll .rt-next-tip").evaluate(node => node === window.nextTip));
    assert.equal(await page.locator("dialog.review").count(), 0);
    await page.evaluate(async () => (await import("./js/looks/vertical.js")).setActive(true));
    await waitScene(page, "tournamentResult");
    await page.locator(".review-more").tap();
    await dialog.locator(".rt-judge-comment").waitFor();
    const close = dialog.getByRole("button", { name: "閉じる" });
    const initialClose = await close.boundingBox();
    assert(initialClose.y >= 0 && initialClose.y + initialClose.height <= SHORT.viewport.height, "close fits as soon as the review opens");
    assert(await close.evaluate(button => {
      const rect = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    }), "close can be tapped before scrolling");
    const body = dialog.locator(".review-body");
    assert(await body.evaluate(node => {
      node.scrollTop = node.scrollHeight;
      return node.scrollTop > 0;
    }), "the long review scrolls");
    assert.deepEqual(await close.boundingBox(), initialClose, "the close button stays in place when the review scrolls");
    await page.touchscreen.tap(SHORT.viewport.width / 2, 10);
    await dialog.waitFor({ state: "hidden" });
    await page.locator(".review-more").tap();
    assert.equal(await body.evaluate(node => node.scrollTop), 0, "reopening shows the start of the review");
    await close.tap();
    // 縦の結果画面では大会名と総合点の間にランク画像が入る。狭い端末でも上下を切らない。
    for (const viewport of [{ width: 320, height: 568 }, TALL.viewport, SHORT.viewport]) {
      await page.setViewportSize(viewport);
      const bounds = await page.locator(".vtr-finish").evaluate(async frame => {
        await document.fonts.ready;
        const box = frame.getBoundingClientRect();
        const title = frame.querySelector(".vtr-eyebrow").getBoundingClientRect();
        const total = frame.querySelector(".vtr-total").getBoundingClientRect();
        const rank = frame.querySelector('[data-test="craft-final-rank"]');
        return { top: title.top - box.top, bottom: box.bottom - total.bottom,
          visible: title.height > 0 && rank.offsetHeight > 0 && total.height > 0 };
      });
      assert(bounds.visible && bounds.top >= 0 && bounds.bottom >= 0, JSON.stringify({ viewport, bounds }));
    }
    await page.locator(t("result-next")).tap();
    await page.evaluate(() => window.resultRead);
    assert.equal(await page.locator(".result-table:not(.done)").count(), 0);
  }, { ...SHORT, pageEntry: entry });

  await check("portrait-cold-start-hides-landscape-before-game-loads", async page => {
    let release;
    const paused = new Promise(resolve => { release = resolve; });
    await page.route(/\/(?:main\.js|flavor-night\.webp)(?:\?|$)/, async route => {
      await paused;
      await route.continue();
    });
    try {
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator("body > #boot.is-viewport.is-preparing").waitFor({ state: "attached" });
      assert(await page.locator("html[data-look-boot]").count(), "様式の決定前を検査する");
      assert.equal(await page.locator("#viewport").evaluate(node => getComputedStyle(node).opacity), "0",
        "ロード絵と本体が届く前にも、黒地に16:9の舞台が浮かばない");
    } finally { release(); }
    await waitScene(page, "title");
  }, { ...TALL, pageEntry: entry });

  for (const resource of ["js/looks/vertical.js", "css/look-vertical.css"]) {
    const url = new URL(resource, entry).href;
    await check(`portrait-boot-retries-${resource.split(".").pop()}`, async page => {
      await page.route(url, route => route.fulfill({ status: 503, body: "" }), { times: 1 });
      await page.reload();
      await page.locator("#boot.is-failed .boot-retry").waitFor();
      assert.equal(await page.locator("#viewport").evaluate(node => getComputedStyle(node).opacity), "0");
      assert.equal(await page.locator("#screen > .title").count(), 0);
      await page.locator("#boot .boot-retry").tap();
      await waitScene(page, "title");
      await page.locator(t("vt-title-config")).tap();
      await waitScene(page, "sheet");
    }, { ...TALL, pageEntry: entry, ignoreFailedResource: failure => failure.endsWith(url) });
  }

  await check("loading-keeps-landscape-covered", async page => {
    await waitScene(page, "title");
    await page.evaluate(async () => {
      const { withLoading } = await import("./js/core/loading.js");
      window.landscapeFrames = 0;
      window.loadingRun = withLoading(() => new Promise(resolve => { window.finishLoad = resolve; }),
        { delayMs: 0, comics: [] });
      const sample = () => {
        if (getComputedStyle(document.getElementById("viewport")).opacity !== "0") window.landscapeFrames++;
        window.sampleFrame = requestAnimationFrame(sample);
      };
      sample();
    });
    await page.waitForFunction(() => window.finishLoad && document.documentElement.dataset.vtLoading);
    assert(await page.locator(".loading-gate").evaluate(gate => gate.contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2))));
    await page.waitForTimeout(800); // 通常の未対応場面の猶予（600ms）より長く待つ
    await page.evaluate(() => { window.finishLoad(); return window.loadingRun; });
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-vt-loading"));
    await waitScene(page, "title");
    assert.equal(await page.evaluate(() => { cancelAnimationFrame(window.sampleFrame); return window.landscapeFrames; }), 0);
  }, { ...TALL, pageEntry: entry });

  await check("boot-fades-onto-portrait-title", async (page) => {
    // 通常の検査は #boot が消えてから始まる。開き直してフェード中も1フレームずつ調べる。
    await page.addInitScript(() => {
      window.wideTitleFrames = 0;
      window.staggeredMenuFrames = 0;
      const sample = () => {
        const boot = document.getElementById("boot");
        if (document.querySelector("#screen > .title") && (!boot || Number(getComputedStyle(boot).opacity) < 0.98)
          && Number(getComputedStyle(document.getElementById("viewport")).opacity) > 0) window.wideTitleFrames++;
        // 無効・未解放の行は元から薄い。押せる行の間にだけ濃淡があれば、別々に出現している。
        const rows = document.querySelectorAll(".vt-tt-menu > button:not(:disabled, .is-locked)");
        if (new Set(Array.from(rows, row => getComputedStyle(row).opacity)).size > 1) window.staggeredMenuFrames++;
        if (boot || !document.querySelector(".vt-tt-ready")) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    await page.reload();
    await page.locator("#boot").waitFor({ state: "detached" });
    await waitScene(page, "title");
    await page.locator(".vt-tt-ready").waitFor();
    assert.equal(await page.evaluate(() => window.wideTitleFrames), 0);
    assert.equal(await page.evaluate(() => window.staggeredMenuFrames), 0, "縦タイトルの各行は一斉に出る");

    // ロード画面の「進む」にタップが届き、閉じるとすぐにタイトルに戻る。
    await page.evaluate(async () => {
      const { withLoading } = await import("./js/core/loading.js");
      window.gateTest = withLoading(() => new Promise(resolve => { window.finishGate = resolve; }),
        { delayMs: 0, comics: [] });
    });
    await page.locator(".loading-gate:not(.is-preparing)").waitFor();
    assert(await page.evaluate(() => {
      const button = document.querySelector(".loading-gate .loading-proceed").getBoundingClientRect();
      return !!document.elementFromPoint(button.x + button.width / 2, button.y + button.height / 2)?.closest(".loading-gate");
    }));
    await page.waitForFunction(() => typeof window.finishGate === "function");
    await page.evaluate(() => { window.finishGate(); return window.gateTest; });
    await page.locator(t("vt-title-config")).tap();
    await waitScene(page, "sheet");
  }, { ...TALL, pageEntry: entry });

  await check("first-rotation-waits-for-portrait-styles", async (page) => {
    let release;
    const paused = new Promise(resolve => { release = resolve; });
    await page.route("**/css/look-vertical.css*", async route => { await paused; await route.continue(); });
    try {
      // 縦専用の起動は横向きの間にもスタイルを先に読む。最初の起動から読み込みを止める。
      await Promise.all([page.waitForRequest("**/css/look-vertical.css*"), page.reload({ waitUntil: "commit" })]);
      const viewport = page.locator("#viewport");
      const rotateHint = page.locator("#rotate-hint");
      for (const size of [WIDE.viewport, TALL.viewport, WIDE.viewport, TALL.viewport]) {
        await page.setViewportSize(size);
        if (size.width > size.height) {
          await rotateHint.locator(".portrait-required").waitFor();
          assert(await rotateHint.evaluate(node => getComputedStyle(node).opacity === "1"
            && node.contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2))),
          "the rotation prompt covers the native stage");
        } else {
          assert(await viewport.evaluate(node => {
            const style = getComputedStyle(node);
            return style.visibility === "hidden" || style.opacity === "0";
          }), "the native stage stays hidden until the portrait styles are ready");
        }
        assert.equal(await page.locator(t("vt-title-new")).count(), 0);
      }
    } finally { release(); }
    await waitScene(page, "title");
    await page.locator(t("vt-title-config")).tap();
    await waitScene(page, "sheet");
  }, { ...WIDE, pageEntry: entry });

  // #5186: 縦の外枠が表示中の場面は、共通舞台の二重描画を止める。
  async function assertStageParked(page) {
    const layout = await page.evaluate(() => {
      const stage = document.getElementById("stage");
      return [stage.getClientRects().length, stage.getAnimations({ subtree: true }).length];
    });
    assert.deepEqual(layout, [0, 0], "共通層ではレイアウトとアニメを起動しない");
  }

  await check("vertical-game-without-stage-rendering", async page => {
    await waitScene(page, "title");
    await assertStageParked(page);
    assert.equal(await page.locator("#screen .title-menu").count(), 0);
    await setupDaily(page, { registered: true });
    await assertStageParked(page);
    assert.equal(await page.locator("#screen .spot-pin, #screen .map-info, #screen .reel-widget, #hud > *").count(), 0);
    await page.locator(t("vt-chip-menu")).tap();
    await waitScene(page, "sheet");
    await assertStageParked(page);
    await page.keyboard.press("Escape");
    await waitScene(page, "map");
    await openMapList(page);
    await page.locator(t("vt-row-tonari")).tap();
    await pressA(page);
    await waitScene(page, "menu");
    await assertStageParked(page);
    assert.equal(await page.locator("#screen .big-choice").count(), 0);
    await page.locator(t("vt-chip-back")).tap();
    await waitScene(page, "map");
    await assertStageParked(page);
    assert.equal(await page.evaluate(() => window.dailyError || ""), "");
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("portrait-hud-updates-without-hidden-children", async page => {
    await setupDaily(page, { slot: 1 });
    const money = page.locator(".vt-hud .vt-money");
    assert.equal(await money.textContent(), "42,000");
    assert.match(await page.locator(".vt-hud .vt-where").textContent(), /夜/);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const { updateHud, setPhoneBadge } = await import("./js/daily/hud.js");
      state.money = 12345;
      state.stamina = 0;
      updateHud();
      setPhoneBadge(105);
    });
    await page.waitForFunction(() => document.querySelector(".vt-hud .vt-money")?.textContent === "12,345");
    assert.equal(await page.locator(".vt-bar.st").getAttribute("aria-label"), "体力 0%");
    assert.equal(await page.locator(t("vt-chip-lime")).getAttribute("aria-label"), "LIME（未読99件）");
    // 長い日付（第4章の出発前の夜）と6桁の所持金が重なっても、画面の外へ出たり重なったりしない（PFM14）。
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const { updateHud } = await import("./js/daily/hud.js");
      state.money = 200150;
      updateHud();
    });
    await page.waitForFunction(() => document.querySelector(".vt-hud .vt-money")?.textContent === "200,150");
    const row = await page.evaluate(() => {
      const small = document.querySelector(".vt-where small");
      small.textContent = "出発前 1日目・夜";
      const box = selector => document.querySelector(`.vt-hud ${selector}`).getBoundingClientRect();
      return { width: innerWidth, where: box(".vt-where").right, pill: [box(".vt-pill").left, box(".vt-pill").right], money: box(".vt-money").right, stamina: box(".vt-bar.st").width };
    });
    assert(row.where <= row.pill[0] && row.pill[1] <= row.width && row.money < row.pill[1] && row.stamina >= 14, JSON.stringify(row));
    await page.keyboard.press("m");
    await waitScene(page, "sheet");
    await page.keyboard.press("Escape");
    await waitScene(page, "map");
    await assertStageParked(page);
    assert.equal(await page.locator("#hud > *").count(), 0);
  }, { ...TALL, viewport: { width: 320, height: 568 }, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("portrait-waits-for-the-next-scene-without-shrinking-the-stage", async page => {
    await waitScene(page, "title");
    await page.evaluate(() => {
      const screen = document.getElementById("screen");
      const pending = document.createElement("main");
      pending.textContent = "準備中";
      window.restoreTitle = () => pending.replaceWith(title);
      const title = screen.firstElementChild;
      title.replaceWith(pending);
    });
    await waitScene(page, "cover");
    // 以前は未判定の状態が600ms続くと横の舞台に戻っていた。
    await page.waitForTimeout(850);
    await assertStageParked(page);
    await page.evaluate(() => window.restoreTitle());
    await waitScene(page, "title");
    await page.locator(t("vt-title-config")).tap();
    await waitScene(page, "sheet");
    await assertStageParked(page);
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("vertical-title-without-source-menu", async page => {
    const ready = () => page.locator(".vt-tt-ready").waitFor();
    const noSource = async () => {
      assert.equal(await page.locator("#screen .title, #screen .title-art, #screen .title-menu, #screen button").count(), 0);
      assert.equal(await page.evaluate(() => window.__titleArtTiming), undefined, "横の絵の登場処理も通らない");
    };
    await ready();
    await noSource();
    const resume = page.locator(t("vt-title-continue"));
    assert(await resume.isDisabled());
    await page.keyboard.press("ArrowUp");
    await page.locator(`${t("vt-title-config")}[aria-current="true"]`).waitFor();
    await page.keyboard.press("Enter");
    await waitScene(page, "sheet");
    await page.keyboard.press("Escape");
    await ready();
    assert.equal(await page.locator(t("vt-title-config")).getAttribute("aria-current"), "true");
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      Object.assign(core.newGame(), { chapter: 1, phase: "daily", day: 7 });
      core.save();
      window.dispatchEvent(new StorageEvent("storage", { key: core.SAVE_KEY }));
    });
    await resume.getByText(/DAY 7/).waitFor();
    assert(await resume.isEnabled());
    assert.equal(await resume.locator(".vt-tt-note").textContent(), "第1章 DAY 7・昼");
    const art = await page.locator(".vt-tt-art").getAttribute("src");
    assert(art);
    await page.locator(t("vt-title-new")).tap();
    const dialog = page.locator(t("vt-title-dialog-art"));
    await dialog.waitFor();
    assert(await dialog.evaluate((node, url) => node.style.backgroundImage.includes(url), art));
    await page.locator(t("vt-cancel-new")).tap();
    await ready();
    await noSource();
    assert(await resume.isEnabled());
  }, { ...TALL, pageEntry: `${entry}&verticalTitle=1`, pageReadySelector: t("vt-title-new") });

  await check("vertical-continue-selects-cleared-data", async page => {
    const ready = () => page.locator(".vt-tt-ready").waitFor();
    const tap = id => page.locator(t(id)).tap();
    const save = () => page.evaluate(() => localStorage.getItem("suien_remake_save"));
    await ready();
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const cycle = await import("./js/core/cycle-meta.js");
      const run = core.newGame();
      Object.assign(run, { chapter: 5, cycle: 1, day: 12, money: 12345 });
      core.save();
      window.dispatchEvent(new StorageEvent("storage", { key: core.SAVE_KEY }));
      cycle.recordTrueEnd(run);
      window.dispatchEvent(new StorageEvent("storage", { key: cycle.CYCLE_META_KEY }));
    });
    const before = await save();
    await page.locator(t("vt-title-continue")).getByText(/2周目へ/).waitFor();
    assert.equal(await page.locator(".vt-tt-item").count(), 5);
    await tap("vt-title-continue");
    await assertStageParked(page);
    assert.match(await page.locator(t("vt-continue-resume")).innerText(), /第5章/);
    const cleared = page.locator(t("vt-continue-cleared"));
    assert.match(await cleared.innerText(), /クリア後のデータ[\s\S]*2周目へ/);
    await cleared.tap();
    await page.locator(t("sheet-cycle-start")).waitFor();
    await assertStageParked(page);
    assert.equal(await page.locator(".s-cycle-options [role=switch]").count(), 4);
    // 縦だけの時は横の小窓の中身を作らず、中身の木から描く。手帳と同じ頭と紙の画面（data-page）で出す（#5702）
    assert.equal(await page.locator("#modal .modal-box.cfg-modal").count(), 1, "the box keeps its class");
    assert.equal(await page.locator("#modal .modal-box *").count(), 0, "no hidden landscape cycle options");
    assert.equal(await page.locator(".vt-shell").getAttribute("data-page"), "loop");
    assert(await page.locator(".vt-sheet-pane .rs-body").evaluate(n => n.scrollHeight <= n.clientHeight + 1));
    await tap("sheet-cycle-start");
    await tap("vt-cycle-overwrite-cancel");
    await ready();
    assert.equal(await save(), before, "上書きの取り消しでは進行が変わらない");
    await tap("vt-title-continue");
    await cleared.tap();
    await tap("sheet-cycle-group-money");
    await page.locator(`${t("sheet-cycle-group-money")}[aria-checked="false"]`).waitFor();
    await tap("sheet-cycle-start");
    await tap("vt-cycle-overwrite");
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("suien_remake_save"))?.cycle === 2);
    const next = JSON.parse(await save());
    assert.equal(next.carryOptions.groups.money, false);
    assert.notEqual(next.money, 12345);
    assert.equal(next.carryOptions.groups.stats, true);
  }, { ...TALL, viewport: { width: 320, height: 568 }, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("title-menu-sync-keeps-rows-and-does-not-restart-entry", async (page) => {
    await waitScene(page, "title");
    const menu = page.locator(t("vt-title-menu"));
    const resume = menu.locator(t("vt-title-continue"));
    const extra = menu.locator(t("vt-title-extra"));
    const saveSub = menu.locator(t("vt-title-load"));
    await menu.evaluate(async node => {
      const state = await import("./js/core/state.js");
      const game = state.newGame();
      window.updateTitleSave = day => {
        if (day == null) state.wipeSave();
        else {
          Object.assign(game, { chapter: 1, day, phase: "daily" });
          state.save();
        }
        window.dispatchEvent(new StorageEvent("storage"));
      };
      await Promise.all([...node.querySelectorAll(".vt-tt-item")].flatMap(row => row.getAnimations().filter(animation =>
        animation.animationName === "vt-rise").map(animation => animation.finished)));
      window.titleRiseStarts = 0;
      node.addEventListener("animationstart", event => {
        if (event.animationName === "vt-rise") window.titleRiseStarts++;
      });
    });
    const assertNoRise = async () => {
      const started = await menu.evaluate(node => window.titleRiseStarts > 0 ||
        node.getAnimations({ subtree: true }).some(animation => animation.animationName === "vt-rise"));
      assert.equal(started, false, "menu syncing does not start vt-rise");
    };
    const assertSameRows = async () => {
      assert(await menu.evaluate(node => {
        const rows = [...node.querySelectorAll(".vt-tt-item")];
        return rows.length === window.titleRows.length && rows.every((row, index) => row === window.titleRows[index]);
      }), "the same button elements are kept");
      await assertNoRise();
    };

    // 最初の保存とその後の日付更新は同じ行に反映される。
    await page.evaluate(() => window.updateTitleSave(2));
    await resume.getByText(/DAY 2/).waitFor();
    assert.equal(await saveSub.count(), 0);
    assert.equal(await resume.isEnabled(), true);
    await assertNoRise();
    await menu.evaluate(node => {
      window.titleRows = [...node.querySelectorAll(".vt-tt-item")];
    });
    for (const day of [3, 4]) {
      await page.evaluate(day => window.updateTitleSave(day), day);
      await resume.getByText(new RegExp(`DAY ${day}`)).waitFor();
      await assertSameRows();
    }

    // 解放前のあそびばは並ばない。無効になった選択行からはカーソルを移す。
    assert.equal(await extra.count(), 0);
    const config = menu.locator(t("vt-title-config"));
    await config.tap();
    await waitScene(page, "sheet");
    await page.keyboard.press("Escape");
    await waitScene(page, "title");
    assert.equal(await config.getAttribute("aria-current"), "true");
    await assertSameRows();
    await page.locator(t("title-config")).evaluate(node => { node.disabled = true; });
    await page.waitForFunction(() => document.querySelector('[data-test="vt-title-config"]').disabled);
    assert.equal(await resume.getAttribute("aria-current"), "true");
    await assertSameRows();

    await page.evaluate(() => window.updateTitleSave(null));
    // 「セーブを選ぶ」は #4767 で無くなったので、つづきからの行から日付が消える（メニューの同期が済む）のを待つ。
    await resume.getByText(/DAY \d/).waitFor({ state: "detached" });
    assert.equal(await resume.isDisabled(), true);
    assert.equal(await menu.locator(t("vt-title-new")).getAttribute("aria-current"), "true");
    await assertNoRise();
  }, { ...TALL, pageEntry: entry });

  // #4555: タイトルの「はじめから」の確かめは、場の背景（bg_title のドット風の煙とシーシャ台）を縦に拡大せず、タイトルのキービジュアルを写す
  await check("title-new-confirm-shows-title-key-visual", async (page) => {
    await waitScene(page, "title");
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      Object.assign(core.newGame(), { chapter: 1, phase: "daily", day: 7 });
      core.save();
      (await import("./js/scenes/title.js")).showTitle();
    });
    await waitScene(page, "title");
    await page.locator(".vt-tt.vt-tt-ready").waitFor();
    await page.locator("#screen > .title .title-art.ready").waitFor({ state: "attached" });
    await page.locator(t("vt-title-new")).tap();
    await waitScene(page, "menu");
    await page.locator(t("vt-confirm-new")).waitFor();
    const art = page.locator(t("vt-title-dialog-art"));
    await art.waitFor();
    const files = await page.evaluate(() => {
      const name = (value) => (/url\((['"]?)(.*?)\1\)/.exec(value || "")?.[2] || "").split("/").pop();
      return {
        shown: name(document.querySelector('[data-test="vt-title-dialog-art"]').style.backgroundImage),
        title: name(getComputedStyle(document.querySelector("#screen > .title .title-art")).backgroundImage),
      };
    });
    assert.match(files.shown, /^title_art_/, JSON.stringify(files));
    assert.equal(files.shown, files.title, "the dialog shows the same key visual as the title");
    const look = await page.evaluate(() => {
      const shell = document.querySelector('[data-test="vt-shell"]');
      const pic = document.querySelector('[data-test="vt-picture"]').getBoundingClientRect();
      const choice = document.querySelector('[data-test="vt-cancel-new"]').getBoundingClientRect();
      return { flag: shell.dataset.titleDialog, pad: getComputedStyle(document.querySelector('[data-test="vt-dpad"]')).visibility,
        picFull: Math.round(pic.height) >= innerHeight - 1, choiceLow: choice.bottom > innerHeight * 0.8 };
    });
    assert.deepEqual(look, { flag: "on", pad: "hidden", picFull: true, choiceLow: true }, "full-screen key visual, no pad, choices where the title menu was");
    await page.locator(t("vt-cancel-new")).tap();
    await waitScene(page, "title");
    assert.equal(await art.count(), 0, "the key visual leaves with the dialog");
    assert.equal(await page.locator(t("vt-shell")).evaluate(shell => shell.dataset.titleDialog), undefined, "the title-dialog look leaves with it");
  }, { ...TALL, pageEntry: entry });

  await check("title-and-conversation-in-two-line-pages", async (page) => {
    await waitScene(page, "title");
    assert.equal(await page.evaluate(() => document.documentElement.dataset.look), "vertical");
    await assertFits(page, "title");
    // タイトルは試作どおり（VPM01・VPM07）: キービジュアルとロゴ、5行のメニュー。十字キーと丸ボタンは置かない
    assert.equal(await page.evaluate(() => document.querySelector(".vt-shell").dataset.layout), "full");
    assert.equal(await page.locator(".vt-tt-item").count(), 5);
    assert.equal(await page.evaluate(() => document.querySelector(".vt-ctrl").getClientRects().length), 0, "no pad on the title");
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById("viewport")).opacity), "0", "the landscape stage is hidden behind the shell");
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById("rotate-hint")).display), "none", "no rotate hint over the title");
    await manual(page);
    // 本編の会話を縦の外枠で読む（本筋の冒頭の地の文）
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const s = core.newGame(); Object.assign(s, { phase: "daily", chapter: 1, day: 3, slot: 0 });
      (await import("./js/chapters/ch1.js")).setupHooks();
      (await import("./js/core/ui.js")).clearScreen();
      const { play } = await import("./js/vn/engine.js");
      window.sceneRun = play("ch1_naru_first", { bg: "res://assets/backgrounds/kemurikusa.png" });
    });
    await waitScene(page, "vn");
    await typed(page);
    // 本編の会話の箱は、縦のテロップと同じ比の幅（字 32px・幅 548px）になり、1ページは2行まで
    const box = await page.evaluate(() => {
      const text = document.querySelector("#vn .vn-text");
      return { width: text.clientWidth, size: getComputedStyle(text).fontSize, lines: text.innerHTML.split(/<br\s*\/?>/i).length };
    });
    assert.equal(box.width, 548);
    assert.equal(box.size, "32px");
    assert(box.lines <= 2, `the engine paginates for the telop: ${JSON.stringify(box)}`);
    await page.waitForFunction(() => document.querySelector('[data-test="vt-text"]').textContent === document.querySelector("#vn .vn-text").textContent
      && document.querySelector("#vn .vn-text").textContent.length > 0, null, { timeout: 5000 }).catch(() => assert.fail("the telop mirrors the engine's page"));
    const first = await page.locator(t("vt-text")).textContent();
    const telop = await page.evaluate(() => {
      const node = document.querySelector('[data-test="vt-text"]');
      const lineHeight = parseFloat(getComputedStyle(node).lineHeight);
      return { lines: Math.round(node.getBoundingClientRect().height / lineHeight), overflow: node.scrollWidth > node.clientWidth + 2 };
    });
    assert(telop.lines <= 2 && !telop.overflow, `the telop shows two lines at most ${JSON.stringify(telop)}`);
    assert.equal(await page.locator(".vt-where b").textContent(), "KEMURIYA", "the place name shows the shop");
    await pressA(page);
    await page.waitForFunction((first) => document.querySelector('[data-test="vt-text"]').textContent !== first, first);
    // 補助ボタンの LOG → シート、丸ボタンで閉じる
    await page.locator(t("vt-chip-vn-log")).tap();
    await waitScene(page, "sheet");
    assert.equal(await page.evaluate(() => document.querySelector(".vt-shell").dataset.sheet), "log");
    await pressA(page);
    await waitScene(page, "vn");
    await assertFits(page, "conversation");
    await assertPadHome(page, "conversation");
  }, { ...TALL, pageEntry: entry });

  // 縦だけの時の LIME の初回の案内（#5702）: 横の案内を作らず、中身から縦のシートを描く。案内の吹き出しと「LIMEを開く」で1回だけ開く
  for (const via of ["bubble", "chip"]) {
    await check(`lime-coach-sheet-without-hidden-coach-${via}`, async (page) => {
      await setupDaily(page, { talk: true });
      await page.evaluate(async () => {
        (await import("./js/core/state.js")).state.flags._lime_tut = 0;
        window.coachOpened = 0;
        (await import("./js/daily/phone.js")).limeCoach(() => { window.coachOpened++; });
      });
      await waitScene(page, "sheet");
      assert.equal(await page.evaluate(() => document.querySelector(".vt-shell").dataset.sheet), "coach");
      assert.equal(await page.locator("#fx .lime-coach").count(), 0, "no hidden landscape coach in portrait-only mode");
      assert.equal((await page.locator(t("sheet-coach-lime-bubble")).innerText()).replace(/\s+/g, ""),
        "LIMEにメッセージが届いた！この案内かLIMEボタンをタップして街の人から届いたトークを読もう");
      assert(await page.locator(`${t("vt-chip-lime")} > span`).evaluate(node => node.scrollWidth <= node.clientWidth), "「LIMEを開く」を途中で切らない");
      if (via === "bubble") await page.locator(t("sheet-coach-lime-bubble")).tap();
      else await page.locator(t("vt-chip-lime")).tap();
      await waitScene(page, "map");
      assert.equal(await page.evaluate(() => window.coachOpened), 1);
    }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });
  }

  // 縦だけの時の LOG（#5702）: 横の LOG を作らず、会話の履歴（本心・選んだ返事・絵文字を除いた文）から縦のシートを描く
  await check("log-sheet-from-history-without-hidden-log", async (page) => {
    await manual(page);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const { DB } = await import("./js/core/data.js");
      const { markIntroSeen } = await import("./js/vn/intro.js");
      const { play, clearLog } = await import("./js/vn/engine.js");
      core.newGame();
      for (const id of Object.keys(DB.characters)) markIntroSeen(id);
      clearLog();
      window.sceneRun = play({ dialogue_id: "__vt_log", metadata: { bg: "bg_tonari_inside" }, lines: [
        { text: "☕ 地の文" },
        { speaker: "hiyori", face: "normal", text: "ひよりの台詞", inner: "本心の声" },
        { type: "choice", choices: [{ text: "返事その一" }, { text: "その二" }] },
        { speaker: "hajime", face: "normal", text: "最後の行" },
        { speaker: "hajime", face: "normal", text: "もう一行" },
      ] });
    });
    await waitScene(page, "vn");
    await page.evaluate(async () => {
      const vn = await import("./js/vn/engine.js");
      for (let i = 0; i < 200 && !document.querySelector('[data-test="vt-text"]')?.textContent.includes("最後の行"); i++) {
        const replies = vn.dialogueReplies();
        if (replies?.length) replies[0].choose(); else vn.tapAdvance();
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    });
    await page.waitForFunction(() => document.querySelector('[data-test="vt-text"]')?.textContent.includes("最後の行"));
    await typed(page);
    await page.locator(t("vt-chip-vn-log")).tap();
    await waitScene(page, "sheet");
    assert.equal(await page.evaluate(() => document.querySelector(".vt-shell").dataset.sheet), "log");
    assert.equal(await page.locator("#vn .vn-log").count(), 0, "no hidden landscape LOG in portrait-only mode");
    assert.equal(await page.locator(t("vt-sheet-pane-head")).getByText("会話ログ", { exact: true }).count(), 1);
    assert.deepEqual(await page.locator(".vt-sheet-pane .s-log-speaker").allTextContents(), ["？？？", "▶", "はじめ"]);
    const rows = await page.locator(".vt-sheet-pane .s-log-row").evaluateAll((nodes) => nodes.map((node) => node.innerText.replace(/\s+/g, " ").trim()));
    assert.deepEqual(rows, ["☕ 地の文", "？？？ ひよりの台詞 （本心の声）", "▶ 返事その一", "はじめ 最後の行"]);
    // 中の「閉じる」で閉じ、もう一度開いて丸ボタンで閉じる。閉じても会話は進まない
    await page.locator('[data-test="vt-sheet-pane-head"] button').tap();
    await waitScene(page, "vn");
    assert.equal(await page.locator(t("vt-text")).textContent(), "最後の行");
    await page.locator(t("vt-chip-vn-log")).tap();
    await waitScene(page, "sheet");
    await pressA(page);
    await waitScene(page, "vn");
    assert.equal(await page.locator(t("vt-text")).textContent(), "最後の行");
    await pressA(page);
    await page.waitForFunction(() => document.querySelector('[data-test="vt-text"]')?.textContent.includes("もう一行"));
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("portrait-notice-kind-and-shift-pay", async (page) => {
    await setupDaily(page);
    await page.evaluate(async () => {
      const { toast } = await import("./js/core/ui.js");
      const { floorShiftPay, shiftPayBreakdown } = await import("./js/core/shift-pay.js");
      toast("案内");
      toast("お金が足りない", { kind: "warn" });
      toast("tonariの日当合計 +10,000円", { kind: "good", detail: shiftPayBreakdown(floorShiftPay(1, 15000, 500)) });
    });
    const rows = page.locator(".vt-notice");
    await rows.filter({ hasText: "日当合計" }).waitFor();
    assert.equal(await rows.first().innerText(), "案内");
    assert.equal(await page.locator('.vt-notice[data-kind="warn"] .vt-notice-mark').textContent(), "！");
    const pay = page.locator('.vt-notice[data-kind="good"]');
    assert.equal(await pay.locator(".vt-notice-mark").textContent(), "✓");
    assert.equal(await pay.locator("strong").textContent(), "tonariの日当合計 +10,000円");
    assert.equal(await pay.locator("small").textContent(), "基本給 8,000円・歩合 1,500円・手当 500円");
    assert(await pay.evaluate(node => node.querySelector("small").getBoundingClientRect().top >=
      node.querySelector("strong").getBoundingClientRect().bottom && node.scrollWidth <= node.clientWidth));
  }, { ...TALL, viewport: { width: 320, height: 568 }, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  // 縦だけの時の確かめの小窓（#5702 段取り3）: 改行・太字の入った文や名前つきの小窓も、横の部品を作らず縦の選択肢へ直接渡す。
  // 写す文は本文の文字だけ（改行の印は今までどおり詰める）。十字キーで移した札を決定し、答えは1回だけ返る。読み物の本文は今までどおりシート。
  await check("text-dialogs-go-straight-to-portrait-choices", async (page) => {
    await setupDaily(page);
    await waitScene(page, "map");
    await page.evaluate(async () => {
      const { modal } = await import("./js/core/ui.js");
      window.dialogPicks = [];
      void modal({ title: "家で休む", className: "rest-modal", body: "焦げたソファで横になる<br><b>体力</b>が少し戻る",
        options: [{ label: "少し休む", sub: "体力 +20", value: "short", primary: true, test: "rest-short" },
          { label: "一日休む", sub: "体力 全回復", value: "full", test: "rest-full" }, { label: "やめる", value: null, test: "rest-cancel" }] })
        .then((value) => window.dialogPicks.push(value));
    });
    await waitScene(page, "menu");
    assert.equal(await page.locator("#modal .modal-box.rest-modal").count(), 1, "the dialog box keeps its class for the game");
    assert.equal(await page.locator("#modal :is(h3, .modal-body, .modal-actions)").count(), 0, "no hidden landscape dialog parts");
    assert.equal(await page.locator(".vt-name.place b").textContent(), "家で休む");
    assert.equal(await page.locator(".vt-glass.ask .vt-text").textContent(), "焦げたソファで横になる 体力が少し戻る");
    assert.deepEqual(await page.locator(".vt-choice").evaluateAll((nodes) => nodes.map((node) => [node.dataset.test, node.innerText.replace(/\s+/g, " ").trim()])),
      [["vt-rest-short", "少し休む 体力 +20"], ["vt-rest-full", "一日休む 体力 全回復"], ["vt-rest-cancel", "やめる"]]);
    await pad(page, "down");
    await pressA(page);
    await waitScene(page, "map");
    await page.waitForTimeout(300);
    assert.deepEqual(await page.evaluate(() => window.dialogPicks), ["full"], "the highlighted choice resolves once");

    await page.evaluate(async () => {
      const { modal } = await import("./js/core/ui.js");
      void modal({ title: "規則", body: "<ul><li>一つ目</li><li>二つ目</li></ul>", options: [{ label: "閉じる", value: "ok", primary: true, test: "rule-ok" }] })
        .then((value) => window.dialogPicks.push(value));
    });
    await waitScene(page, "sheet");
    assert.equal(await page.locator("#modal .modal-body li").count(), 2, "a reading body still goes to the sheet");
    await page.locator(t("sheet-rule-ok")).tap();
    await waitScene(page, "map");
    assert.deepEqual(await page.evaluate(() => window.dialogPicks), ["full", "ok"]);
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  // 縦だけの時の設定（#5702 段取り3）: 横の設定の部品を作らず、中身から縦のシートに描く。押した操作は設定に入って保存され、
  // 押した後の状態（ON/OFF・選んだ段）も中身から出る。MENU から開いた時は「戻る」で MENU に帰る
  await check("config-sheet-without-hidden-form", async (page) => {
    await waitScene(page, "title");
    await page.locator(t("vt-title-config")).tap();
    await waitScene(page, "sheet");
    assert.equal(await page.locator("#modal .modal-box.cfg-modal").count(), 1, "the settings box keeps its class");
    assert.equal(await page.locator("#modal .modal-box *").count(), 0, "no hidden landscape settings");
    const labels = await page.locator('[data-test="vt-sheet-pane"] .s-cfg-row > .rs-blk:first-child').allTextContents();
    assert.deepEqual(labels, ["BGM", "効果音", "文字の速さ", "自動送り", "会話スキップ", "揺れ・閃光を減らす", "一度見た演出を短く"]);
    assert.equal(await page.locator(`.s-cfg-heading > ${t("sheet-cfg-mute")}`).textContent(), "ミュート OFF");
    await page.locator(t("sheet-cfg-mute")).tap();
    assert.deepEqual([await page.locator(t("sheet-cfg-mute")).textContent(), await page.locator(t("sheet-cfg-mute")).getAttribute("aria-pressed")], ["ミュート ON", "true"]);
    await page.locator('[data-test="sheet-cfg-text-speed"] button[value="3"]').tap();
    assert.equal(await page.locator('[data-test="sheet-cfg-text-speed"] [aria-checked="true"]').textContent(), "はやい");
    await page.locator(t("sheet-cfg-short-seen")).tap();
    assert.equal(await page.locator(t("sheet-cfg-short-seen")).textContent(), "ON");
    await page.locator(t("sheet-cfg-se-volume")).fill("0.25");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_config")));
    assert.deepEqual([saved.mute, saved.textSpeed, saved.shortSeen, saved.fastDaily, saved.seVolume], [true, 3, true, true, 0.25]);
    await page.locator(t("sheet-cfg-close")).tap();
    await waitScene(page, "title");
    assert.equal(await page.locator("#modal.show").count(), 0);

    await setupDaily(page);
    await waitScene(page, "map");
    await page.locator(t("vt-chip-menu")).tap();
    await waitScene(page, "sheet");
    await page.locator(t("vt-chip-tab-config")).tap();
    await page.locator(t("sheet-cfg-close")).waitFor();
    assert.equal(await page.locator(t("sheet-cfg-close")).textContent(), "戻る");
    assert.equal(await page.locator(t("sheet-cfg-mute")).textContent(), "ミュート ON", "the saved value shows when reopened");
    await page.locator(t("sheet-cfg-close")).tap();
    await page.waitForFunction(() => document.querySelector(".vt-shell")?.dataset.sheet === "menu");
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  // 縦だけの時、大会の規則は横の紙を作らず、中身の木から縦のシートに描く（#5702）。細則は見出しを押すと開き、もう一度で閉じる
  await check("rule-sheet-without-hidden-paper", async (page) => {
    await setupDaily(page);
    await waitScene(page, "map");
    await page.evaluate(async () => {
      window.ruleClosed = false;
      (await import("./js/scenes/rule-sheet.js")).openRuleSheet().then(() => { window.ruleClosed = true; });
    });
    await waitScene(page, "sheet");
    const pane = page.locator(t("vt-sheet-pane"));
    await page.locator(t("sheet-rule-sheet")).waitFor();
    assert.equal(await page.locator("#modal .modal-box.rule-sheet-modal").count(), 1, "the box keeps its class");
    assert.equal(await page.locator("#modal .modal-box *").count(), 0, "no hidden landscape rule sheet");
    assert.equal(await pane.locator(".rs-h3").first().textContent(), "大会の規則");
    assert.equal(await pane.locator(".s-rule-article").nth(2).textContent(), "第三条　調整（ゲーム内時間）提供から15分後に1回");
    const fine = pane.locator(".s-rule-fine-print");
    assert.equal(await fine.locator(".rs-h4").count(), 0, "the fine print starts folded");
    await fine.getByRole("button", { name: "投票の細則" }).tap();
    assert.equal(await pane.locator(".s-rule-article .rs-h3").last().textContent(), "第四条　審査");
    assert((await fine.locator(".rs-h4").allTextContents()).includes("投票のタイミング"));
    assert((await fine.textContent()).includes("審査員3人"));
    await fine.getByRole("button", { name: "投票の細則" }).tap();
    assert.equal(await fine.locator(".rs-h4").count(), 0, "folds again");
    await page.locator(t("sheet-rule-sheet-close")).tap();
    await waitScene(page, "map");
    assert.equal(await page.evaluate(() => window.ruleClosed), true);
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  // 縦だけの時、DAY2の案内も横の小窓を作らず、中身の木から縦のシートに描く（#5702）。規則を見て戻っても同じ
  await check("day2-guide-sheet-without-hidden-window", async (page) => {
    await setupDaily(page);
    await waitScene(page, "map");
    await page.evaluate(async () => {
      window.guideClosed = false;
      (await import("./js/scenes/day2-guide.js")).openDay2Guide().then(() => { window.guideClosed = true; });
    });
    await waitScene(page, "sheet");
    const pane = page.locator(t("vt-sheet-pane"));
    const guide = page.locator(t("sheet-day2-guide"));
    for (const round of ["first", "after rules"]) {
      await guide.waitFor();
      assert.equal(await page.locator("#modal .modal-box.guide-modal").count(), 1, `the box keeps its class (${round})`);
      assert.equal(await page.locator("#modal .modal-box *").count(), 0, `no hidden landscape guide (${round})`);
      assert.equal(await pane.locator(".rs-h3").first().textContent(), "DAY2の案内");
      assert.deepEqual(await guide.locator(".s-guide-topic > .rs-inl").allTextContents(), ["大会", "公式アプリ", "昼と夜", "配達"]);
      assert.match(await guide.locator(".s-guide-topic").first().textContent(), /SMOKE CROWN CUP.*全員10gで作り 提供から15分後に一度調整する/);
      if (round === "first") {
        await page.locator(t("sheet-day2-guide-rules")).tap();
        await page.locator(t("sheet-rule-sheet")).waitFor();
        await page.locator(t("sheet-rule-sheet-close")).tap();
      }
    }
    await page.locator(t("sheet-day2-guide-close")).tap();
    await waitScene(page, "map");
    assert.equal(await page.evaluate(() => window.guideClosed), true);
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  // 縦だけの時、フレーバーカードは横の小窓を作らず、中身の木から縦のシートに描く（#5702）。
  // 共有している間は押したボタンだけ止め、終わったら案内の文を出してまた押せる
  await check("flavor-card-sheet-without-hidden-card", async (page) => {
    await waitScene(page, "title");
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      newGame();
      window.cardIntents = [];
      window.open = url => { window.cardIntents.push(url); return null; };
      navigator.canShare = () => true;
      navigator.share = async () => { throw new Error("unexpected native share"); };
      const { flavorCardButton } = await import("./js/craft/flavor-card-share.js");
      flavorCardButton({ mix: { double_apple: 10, mint: 2 }, event: "SMOKE CROWN CUP", preview: true }).click();
    });
    await waitScene(page, "sheet");
    const pane = page.locator(t("vt-sheet-pane"));
    await page.locator('[data-test="sheet-flavor-card-preview"][src^="data:image/png"]').waitFor();
    assert.equal(await page.locator("#modal .modal-box.flavor-card-modal").count(), 1, "the box keeps its class");
    assert.equal(await page.locator("#modal .modal-box *").count(), 0, "no hidden landscape card");
    assert.equal(await pane.locator(".rs-h3").first().textContent(), "フレーバーカード");
    assert.deepEqual(await pane.locator(".s-fc-ingredient").allTextContents(), ["AH ダブルアップル10g", "AH ミント2g"]);
    assert.equal(await page.locator(t("sheet-flavor-card-template")).count(), 0, "a single template shows no chooser");
    const share = page.locator(t("sheet-flavor-card-share")), save = page.locator(t("sheet-flavor-card-save"));
    const status = page.locator(t("sheet-flavor-card-status"));
    assert.equal(await status.getAttribute("role"), "status");
    assert.deepEqual(await pane.locator(".s-fc-row button").allTextContents(), ["保存", "シェア"]);
    const [, busy] = await Promise.all([page.waitForEvent("download"), share.evaluate(button => {
      button.click();
      return { share: button.disabled, save: document.querySelector('[data-test="sheet-flavor-card-save"]').disabled };
    })]);
    assert.deepEqual(busy, { share: true, save: false }, "only the pressed button waits");
    const intents = await page.evaluate(() => window.cardIntents);
    assert.equal(intents.length, 1);
    assert.equal(new URL(intents[0]).pathname, "/intent/tweet");
    await status.filter({ hasText: "保存した画像をXの投稿画面で添付してください" }).waitFor();
    assert.equal(await save.isDisabled(), false);
    assert.equal(await share.isDisabled(), false, "share can be pressed again");
    await page.locator(t("sheet-flavor-card-close")).tap();
    await waitScene(page, "title");
    assert.equal(await page.locator("#modal .modal-box").count(), 0);
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  for (const skip of [false, true]) {
    await check(skip ? "map-tutorial-skip" : "map-tutorial-first-visit", async (page) => {
      await setupDaily(page, { mapTutorial: true });
      const tutorial = page.locator(t("vt-map-tutorial"));
      const next = tutorial.getByRole("button", { name: "つぎへ", exact: true });
      await tutorial.waitFor();
      assert.deepEqual(await tutorial.boundingBox(), await page.locator(t("vt-shell")).boundingBox());
      const selected = () => page.locator('.vt-pin[aria-current="true"]').getAttribute("data-spot");
      const initial = await selected();
      const saveFlag = () => page.evaluate(async () => {
        const { state, peekSave } = await import("./js/core/state.js");
        return [state.flags._vertical_map_tutorial_done ?? false, peekSave()?.flags._vertical_map_tutorial_done ?? false];
      });
      assert.deepEqual(await saveFlag(), [false, false]);
      await page.keyboard.press("m");
      await page.keyboard.press("ArrowRight");
      assert.equal(await page.locator("#modal.show").count(), 0);
      assert.equal(await selected(), initial);
      assert.equal(await tutorial.getAttribute("data-index"), "1");

      // 「行く」ボタンの段は、押せば分かる説明なので省いた（2026-12-19 オーナー「冗長な説明は消したい」）
      const targets = [
        [".vt-dpad"], [".vt-name.place", ".vt-dest"],
        [".vt-chip[data-id=menu]", ".vt-chip[data-id=wide]"],
      ];
      for (let index = 0; index < (skip ? 2 : targets.length); index++) {
        await page.waitForFunction(({ selectors, index }) => {
          const root = document.querySelector('[data-test="vt-map-tutorial"]');
          if (root?.dataset.index !== String(index + 1)) return false;
          const hole = root.querySelector(".vtc-tut-hole").getBoundingClientRect();
          const coach = root.querySelector(".vtc-tut-coach").getBoundingClientRect();
          return selectors.every((selector) => {
            const box = document.querySelector(selector)?.getBoundingClientRect();
            return box && hole.left <= box.left && hole.right >= box.right && hole.top <= box.top && hole.bottom >= box.bottom;
          }) && (coach.bottom < hole.top || coach.top > hole.bottom);
        }, { selectors: targets[index], index });
        const lines = await tutorial.locator(".vtc-tut-text").evaluate(node => node.offsetHeight / parseFloat(getComputedStyle(node).lineHeight));
        assert(lines < 2.1, `step ${index + 1} fits in two lines`);
        if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/map-tutorial-${skip ? "short" : "tall"}-${index + 1}.png` });
        if (index < targets.length - 1 && (!skip || index === 0)) {
          await next.tap();
        }
      }
      assert.equal(await selected(), initial);
      if (skip) {
        // キーボードで送りからスキップへ移って閉じる。
        await page.keyboard.press("Tab");
        assert.equal(await tutorial.getByRole("button", { name: "スキップ" }).evaluate(node => node === document.activeElement), true);
        await page.keyboard.press("Enter");
      } else await tutorial.getByRole("button", { name: "やってみる" }).tap();
      await tutorial.waitFor({ state: "detached" });
      assert.deepEqual(await saveFlag(), [true, true]);

      await pad(page, "right");
      await page.waitForFunction(initial => document.querySelector('.vt-pin[aria-current="true"]')?.dataset.spot !== initial, initial);
      await page.locator(t("vt-chip-menu")).tap();
      await waitScene(page, "sheet");
      await pressA(page);
      await waitScene(page, "map");
      await page.locator(".vt-dest .vt-who").waitFor();
      assert.equal(await tutorial.count(), 0, "the tutorial stays closed on revisiting the map");
    }, { ...(skip ? SHORT : TALL), pageEntry: entry });
  }

  // はじめてのアワード（AWD31）: 大会に登録してパッキーが来る前に取ったアワードの知らせは、シーシャ作りなどの途中に出さず、
  // 地図で「エントリー完了」を出した後に続けて出す。それより前に取ったものでは案内は始まらない
  await check("award-notice-waits-for-first", async (page) => {
    await setupDaily(page, { awardTutorial: true });
    const flag = () => page.evaluate(async () => (await import("./js/core/state.js")).state.flags._award_tutorial ?? 0);
    await page.evaluate(async () => (await import("./js/core/awards.js")).grantAward("smoke_three_stars"));
    await page.waitForTimeout(1500);
    const before = await page.evaluate(async () => ({ log: window.noticeLog.slice(), earned: Object.keys((await import("./js/core/awards.js")).readAwards().earned) }));
    assert.deepEqual(before.log, [], "before the first award no award notice shows");
    assert(before.earned.includes("bond_tsumugi") && before.earned.includes("smoke_three_stars"), "the awards are still recorded");
    assert.equal(await flag(), 0, "an award before the first one does not start the tutorial");
    await page.evaluate(async () => (await import("./js/core/awards.js")).grantAward("first_entry"));
    await page.waitForFunction(() => window.noticeLog.length >= 3, null, { timeout: 20000 });
    const log = await page.evaluate(() => window.noticeLog.slice());
    assert.equal(log[0], "first_entry", "the first award comes first");
    assert(log.includes("bond_tsumugi") && log.includes("smoke_three_stars"), `the held notices follow ${log}`);
    assert.equal(await flag(), 1, "the first award queues the tutorial");
  }, { ...TALL, pageEntry: entry });

  // はじめてのアワードの案内（AWD25・AWD31）: 大会に登録してパッキーのアプリが入った後、地図を開くと「エントリー完了」を取り、
  // 知らせが消えてから地図で MENU の赤い数字（AWD24）→ MENU の「アワード」（AWD23）→ 一覧の「受け取る」・集めた数を順に指す
  await check("award-tutorial-first-award", async (page) => {
    await setupDaily(page, { awardTutorial: true, registered: true });
    const menuBadge = page.locator(`${t("vt-chip-menu")} em:not(.fire)`);
    const flag = () => page.evaluate(async () => (await import("./js/core/state.js")).state.flags._award_tutorial ?? 0);
    /** 案内の抜いた所が、指す要素を囲み、吹き出しと重ならない */
    const lit = (test, selector, index) => page.waitForFunction(({ test, selector, index }) => {
      const root = document.querySelector(`[data-test="${test}"]`);
      if (!root || root.hidden || root.dataset.index !== String(index)) return false;
      const hole = root.querySelector(".vtc-tut-hole").getBoundingClientRect(), coach = root.querySelector(".vtc-tut-coach").getBoundingClientRect();
      const box = document.querySelector(selector)?.getBoundingClientRect();
      return !!box?.width && hole.left <= box.left + 1 && hole.right >= box.right - 1 && hole.top <= box.top + 1 && hole.bottom >= box.bottom - 1
        && (coach.bottom <= hole.top + 1 || coach.top >= hole.bottom - 1);
    }, { test, selector, index }, { timeout: 8000 }).catch(() => assert.fail(`${test} step ${index} lights ${selector}`));
    // 地図を開いた所（daily/calendar.js の chooseSpot）で「エントリー完了」→ その前の保存で取ったつむぎの♥5の知らせ
    await page.waitForFunction(() => window.noticeLog.length >= 2, null, { timeout: 20000 });
    assert.deepEqual(await page.evaluate(() => window.noticeLog.slice(0, 2)), ["first_entry", "bond_tsumugi"], "the first award, then the held one");
    assert.equal(await flag(), 1, "the first award queues the tutorial");
    const base = await page.evaluate(async () => (await import("./js/core/awards.js")).unclaimedAwardCount());
    const red = (n) => n > 0 ? String(n) : "";
    // 知らせが消えたら地図の段
    const coach = page.locator(`${t("vt-award-tutorial")}:not([hidden])`);
    await coach.waitFor({ timeout: 20000 });
    assert.equal(await page.evaluate(() => document.documentElement.dataset.awardNotice || ""), "", "the tutorial waits for the notices");
    assert.equal(await menuBadge.textContent(), red(base), "the red number counts the rewards not yet claimed");
    assert((await page.locator(t("vt-chip-menu")).getAttribute("aria-label")).includes(`受け取れるアワード ${base}`));
    await lit("vt-award-tutorial", '.vt-chip[data-id="menu"]', 1);
    await page.keyboard.press("m");
    assert.equal(await page.locator("#modal.show").count(), 0, "the M key does not open MENU under the tutorial");
    for (const index of [2, 3, 4]) {
      await coach.getByRole("button", { name: "つぎへ", exact: true }).tap();
      await lit("vt-award-tutorial", '.vt-chip[data-id="menu"]', index);
    }
    await coach.getByRole("button", { name: "やってみる" }).tap();

    // MENU の段: 「アワード」のチップ（赤い数字つき）
    await waitScene(page, "sheet");
    await coach.waitFor();
    await lit("vt-award-tutorial", '.vt-chip[data-id="tab-awards"]', 1);
    assert.equal(await page.locator(`${t("vt-chip-tab-awards")} em`).textContent(), red(base));
    await page.waitForTimeout(1200);
    assert.equal(await scene(page), "sheet", "MENU stays mirrored while the tutorial covers it");
    await coach.getByRole("button", { name: "やってみる" }).tap();

    // 一覧の段: 受け取る → 集めた数（札のヒントの段は省いた。2026-12-19 オーナー「冗長な説明は消したい」）
    const list = page.locator(`${t("vt-award-list-tutorial")}:not([hidden])`);
    await list.waitFor({ timeout: 10000 });
    assert.equal(await page.locator('#modal.show [data-test="awards-menu"]').count(), 1);
    await lit("vt-award-list-tutorial", '[data-test="gal-award-claim-all"]', 1);
    await list.getByRole("button", { name: "つぎへ", exact: true }).click();
    await lit("vt-award-list-tutorial", ".gal-award-summary", 2);
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/award-tutorial-list.png` });
    await list.getByRole("button", { name: "やってみる" }).click();
    await page.locator(t("vt-award-list-tutorial")).waitFor({ state: "detached" });
    assert.equal(await flag(), 4, "the tutorial is done");

    // 受け取ると赤い数字が消える。もう一度取っても案内は出ない
    await page.locator('[data-test="gal-award-claim-all"]').click();
    await page.locator('[data-test="awards-close"]').click();
    await waitScene(page, "sheet");
    assert.equal(await page.locator(`${t("vt-chip-tab-awards")} em`).count(), 0, "no red number once claimed");
    await pressA(page);
    await waitScene(page, "map");
    assert.equal(await menuBadge.count(), 0);
    await page.evaluate(async () => (await import("./js/core/awards.js")).grantAward("no_shuffle"));
    await page.waitForFunction(() => !document.documentElement.dataset.awardNotice && document.querySelector('[data-test="vt-chip-menu"] em:not(.fire)')?.textContent === "1", null, { timeout: 20000 });
    await page.waitForTimeout(600);
    assert.equal(await page.locator(t("vt-award-tutorial")).count(), 0, "the tutorial shows only once");
  }, { ...TALL, pageEntry: entry });

  await check("battle-vs-on-map", async (page) => {
    await setupDaily(page, { day: 8, battle: true });
    const badge = page.locator(t("vt-battle"));
    await page.locator('.vt-pin[data-spot="minto"] .vt-pin-hit').evaluate(node => node.click());
    assert.equal(await badge.isVisible(), false, "♥3でも店で約束する前は出ない");
    const pin = page.locator('.vt-pin[data-spot="naru"]');
    if (await pin.getAttribute("aria-current") !== "true") await pin.locator(".vt-pin-hit").evaluate(node => node.click());
    await badge.waitFor();
    assert.match(await badge.getAttribute("aria-label"), /と勝負/);
    assert.equal(await page.locator(".vt-map-place .vt-dest-type").innerText(), "シーシャ屋");
    const duelBadge = await checkMapActionLayout(page, "kemuriya", "vt-battle");
    await page.locator('.vt-pin[data-spot="tonari"] .vt-pin-hit').evaluate(node => node.click());
    await page.locator(t("vt-work")).waitFor();
    const workBadge = await checkMapActionLayout(page, "tonari-at-battle-layout", "vt-work");
    assert.deepEqual(workBadge, duelBadge, "仕事と勝負で札の寸法、文字サイズ、文字と矢印の位置が揃う");
    await pin.locator(".vt-pin-hit").evaluate(node => node.click());
    await badge.waitFor();
    assert(await badge.locator(".vt-map-cta-tag").isVisible());
    assert.equal(await page.locator(t("vt-a")).innerText(), "行く");
    const progress = () => page.evaluate(async () => {
      const { day, slot, stamina, money } = (await import("./js/core/state.js")).state;
      return { day, slot, stamina, money };
    });
    await manual(page);
    const before = await progress();
    const duel = page.locator('.battle-vs[data-count="2"]');
    await badge.tap();
    const poster = page.locator('.vt-duel[data-rival="naru"]');
    await poster.waitFor();
    assert.equal(await poster.locator("h2").innerText(), "なる");
    assert.match(await poster.innerText(), /KEMURIYA/);
    assert.match(await poster.innerText(), /常連3人　甘い香り・軽さ・熱調整/);
    assert.match(await poster.innerText(), /票が多い方の勝ち 同票は決選/);
    assert.doesNotMatch(await poster.innerText(), /勝利ライン|[0-9]点/);
    assert.match(await poster.innerText(), /勝った相手との再戦は 次の周回から/);
    await poster.locator("img").evaluate(image => image.decode());
    const motif = await poster.locator(".vt-duel-motif").evaluate(async node => {
      const image = new Image();
      image.src = getComputedStyle(node).backgroundImage.match(/url\("([^"]+)"\)/)[1];
      await image.decode();
      return new URL(image.src).pathname;
    });
    assert.match(motif, /character_intros\/graphic\/bg_naru\.webp$/);
    assert(await page.locator(".vt-shell[data-card=duel] .vt-telop").evaluate(panel =>
      panel.scrollHeight <= panel.clientHeight && panel.scrollWidth <= panel.clientWidth), "相手とルール、選択肢が一画面に収まる");
    await page.keyboard.press("ArrowLeft");
    await page.locator('[data-test="vt-battle-cancel"][aria-current="true"]').waitFor();
    await page.keyboard.press("ArrowRight");
    await page.locator('[data-test="vt-battle-go"][aria-current="true"]').waitFor();
    await page.locator(t("vt-battle-cancel")).tap();
    await waitScene(page, "map");
    assert.equal(await duel.count(), 0);
    assert.deepEqual(await progress(), before);
    assert.equal(await badge.locator(".vt-map-cta-tag").isVisible(), false);
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await badge.locator(".vt-map-cta-face").evaluate(node => getComputedStyle(node).animationName), "none");
    await page.setViewportSize(TALL.viewport);
    await checkMapActionLayout(page, "kemuriya", "vt-battle");
    // "bad" は火力の乱数次第で勝つ場合もある。焦がして敗北し、同じ相手に再挑戦する。
    for (const skill of ["burn", "good"]) {
      await manual(page);
      await page.evaluate(async () => { (await import("./js/craft/session.js")).craftTest.auto = null; });
      if (await pin.getAttribute("aria-current") !== "true") await pin.locator(".vt-pin-hit").evaluate(node => node.click());
      await badge.tap();
      await page.locator(t("vt-battle-go")).tap();
      await duel.waitFor();
      assert.deepEqual(await duel.locator(".vs-fighter").evaluateAll(nodes => nodes.map(n => n.dataset.id)), ["hajime", "naru"]);
      await page.evaluate(async skill => {
        (await import("./js/craft/session.js")).craftTest.auto = skill;
        (await import("./js/vn/engine.js")).vnTest.turbo = true;
        // 制作の自動入力はそのまま、勝者発表と投票は実際の画面を操作する。
        if (skill === "good") {
          Object.assign(window.__remake, { craftTest: {}, vnTest: {} });
          // 1対0でも勝つため、2票以上の再戦は台を作る時だけ蒸らしの条件を固定（offset +.025、transfer 1.04）。
          window.battleRandom = Math.random;
          Math.random = () => .75;
        }
      }, skill);
      await duel.tap();
      await waitScene(page, "craft");
      if (skill === "good") {
        await page.evaluate(() => { Math.random = window.battleRandom; delete window.battleRandom; });
        const wheel = page.locator('.rf[data-kind="duel"][data-reveal="winner"]');
        await wheel.waitFor({ timeout: 90000 });
        assert.equal(await wheel.getAttribute("data-winner"), "hajime");
        await wheel.tap();
        const votes = page.locator(t("rival-ballots"));
        await votes.waitFor();
        assert.equal(await votes.locator(".ballot-progress li").count(), 3);
        for (let i = 0; i < 3; i++) {
          const next = votes.locator(".ballot-next");
          await votes.locator(`.ballot-next[data-kind="${i === 2 ? "last" : "next"}"]`).waitFor();
          await votes.locator(".ballot-hero img").evaluate(img => img.decode());
          assert.equal(await votes.getAttribute("data-judge"), await votes.locator(".ballot-progress li").nth(i).getAttribute("data-judge"));
          if (i === 2) assert(Number(await votes.locator(".ballot-lane.me .ballot-score").textContent()) >= 2);
          await next.tap();
        }
        await votes.waitFor({ state: "detached" });
      }
      await waitScene(page, "map", 90000);
      assert.deepEqual(await progress(), before);
      const outcome = await page.evaluate(async () => {
        const { state, peekInterruptedSaveEntry, peekSave } = await import("./js/core/state.js");
        const saved = peekInterruptedSaveEntry()?.data ?? peekSave();
        return [state, saved].map(s => [s.flags._battle_wins?.naru, s.flags._battle_chapter_wins?.naru]);
      });
      const expected = skill === "good" ? [true, 1] : [undefined, undefined];
      assert.deepEqual(outcome, [expected, expected], "戦績と勝った章を画面とセーブの両方で確認");
      if (await pin.getAttribute("aria-current") !== "true") await pin.locator(".vt-pin-hit").evaluate(node => node.click());
      await badge.waitFor({ state: "visible" });
      assert.equal(await badge.isDisabled(), skill === "good");
      if (skill === "good") {
        // 地図の再描画中、無効なボタンに「VS」だけが見えているフレームがある。
        await page.waitForFunction(selector => document.querySelector(selector)?.innerText.includes("勝利済み"), t("vt-battle"));
        assert.match(await badge.innerText(), /勝利済み/);
        assert.match(await badge.getAttribute("aria-label"), /勝利済み/);
      }
    }
  }, { ...TALL, viewport: { width: 320, height: 568 }, pageEntry: `${entry}&battle=1&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  // #5938: DAY7はスミさんに背中を押され、地図の「VS」を自分で押してなるに挑む。料金が足りない日でも挑める。
  for (const [skill, size] of [["good", TALL.viewport], ["burn", { width: 320, height: 568 }]]) await check(`ch1-naru-duel-from-map-${skill}`, async (page) => {
    await arm(page);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const s = core.newGame();
      Object.assign(s, { phase: "daily", chapter: 1, day: 7, slot: 0, money: 1000, stamina: 80, weatherSeed: 4 });
      Object.assign(s.flags, { _morning_7: true, _errand_scout_done: true, _day1_shift_ended: true, _delivery_adam_done: true, _delivery_minto_done: true,
        _delivery_report_done: true, _c_station_registered: true, _ch1_day3_kannon_done: true, _lime_tut: 1, _lime_opened: true, _met_naru: true,
        _tutorial_done: true, _ev_first_practice: true, _ev_salaryman: true, _ev_day5: true, _hiyori_meeting_done: true,
        _tsumugi_contest_research: true, _tsumugi_contest_progress: true, _vertical_map_tutorial_done: true, _award_tutorial: 4 });
      for (const id of ["sumi", "naru", "adam", "minto", "tsumugi"]) s.met[id] = true;
      s.owned.push("home_rig_set");
      s.flavors.push("blueberry", "mint", "double_apple");
      Object.assign(s.flavorStock, { blueberry: 50, mint: 50, double_apple: 50 });
      Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false }); core.saveConfig();
      core.save(); core.load();
      const vn = await import("./js/vn/engine.js");
      vn.vnTest.turbo = true;
      const ch1 = await import("./js/chapters/ch1.js");
      window.duelScenes = [];
      ch1.setupHooks();
      const enter = vn.hooks.onEnter;
      ch1.resumeGame().catch(error => { window.dailyError = String(error.stack || error); });
      const resumed = vn.hooks.onEnter || enter;
      vn.hooks.onEnter = (id, scene) => { window.duelScenes.push(id); resumed?.(id, scene); };
    });
    const progress = () => page.evaluate(async () => {
      const { day, slot, stamina, money, flavorStock } = (await import("./js/core/state.js")).state;
      return { day, slot, stamina, money, flavorStock: { ...flavorStock } };
    });
    const before = await progress();
    const guide = page.locator(t("vt-map-tutorial"));
    const card = guide.locator(".vtc-tut-card");
    // 案内は画面に収まり、説明する札を隠さない。最後の段まで進めて閉じる。
    const readGuide = async (expected) => {
      await guide.waitFor({ timeout: 60000 });
      for (const [i, text] of expected.entries()) {
        await page.waitForFunction(index => document.querySelector('[data-test="vt-map-tutorial"]')?.dataset.index === String(index), i + 1);
        assert.match((await card.innerText()).replace(/\s+/g, ""), text);
        const box = await card.boundingBox();
        assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width && box.y + box.height <= size.height, JSON.stringify(box));
        if (i < expected.length - 1) await guide.locator(".vtc-tut-next").tap();
      }
      await guide.locator(".vtc-tut-go").tap();
      await guide.waitFor({ state: "detached" });
    };
    await readGuide([/「VS」を押すと.*勝負を挑める/, /常連3人に選んでもらう/, /お金も葉も減らない.*また挑める/, /まずはなるだ/]);
    const badge = page.locator(t("vt-battle"));
    assert.equal(await page.locator('.vt-pin[data-spot="naru"]').getAttribute("aria-current"), "true");
    assert.match(await page.locator(".vt-map-objective").innerText(), /なるに挑む/);
    assert.equal(await badge.isEnabled(), true, "一台勝負に客席の料金は要らない");
    await badge.tap();
    await page.locator('.vt-duel[data-rival="naru"]').waitFor();
    assert.doesNotMatch(await page.locator('.vt-duel[data-rival="naru"]').innerText(), /ノート/);
    await page.evaluate(async skill => { (await import("./js/craft/session.js")).craftTest.auto = skill; }, skill);
    await page.locator(t("vt-battle-go")).tap();
    const last = skill === "good" ? /勝利済み/ : /「VS」からまた挑める/;
    await readGuide([last, /ほかの店主とも.*勝負の約束/, /その店の札にも「VS」/, /教えてもらえる技/]);
    const after = await page.evaluate(async () => {
      const { state, peekInterruptedSaveEntry, peekSave } = await import("./js/core/state.js");
      const saved = peekInterruptedSaveEntry()?.data ?? peekSave();
      return { error: window.dailyError, scenes: window.duelScenes, records: [state, saved].map(s => ({ win: s.flags._battle_wins?.naru, chapter: s.flags._battle_chapter_wins?.naru,
        result: s.flags._ch1_mid.match.result, done: s.flags._ev_midcheck, queued: s.deferredNightEvents.length })) };
    });
    const win = skill === "good";
    const record = { win: win || undefined, chapter: win ? 1 : undefined, result: win ? "win" : "lose", done: true, queued: 0 };
    assert.deepEqual(after.records, [record, record]);
    assert.equal(after.error, undefined);
    for (const id of ["remake_naru_duel_open", "remake_naru_duel_review"]) assert.equal(after.scenes.filter(scene => scene === id).length, 1, id);
    assert.deepEqual(await progress(), before, "行動・体力・お金・葉は使わない");
    await page.locator('.vt-pin[data-spot="naru"] .vt-pin-hit').evaluate(node => node.click());
    await badge.waitFor();
    assert.equal(await badge.isEnabled(), !win, "勝てば「勝利済み」、負ければ約束を待たずに挑み直せる");
    assert.equal(await guide.count(), 0, "案内は一度だけ");
  }, { ...TALL, viewport: size, pageEntry: `${entry}&battle=1&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  // #5515 採用案01: 同じ進行・天気の判定を使い、地図の画像と看板位置だけを変更する。
  for (const [weather, weatherSeed, sky] of [["sun", 0, ""], ["cloud", 1, "overcast_"], ["rain", 2, "rain_"]]) {
    for (const slot of [0, 1]) {
      const time = slot ? "night" : "day";
      await check(`ch1-elevated-map-${weather}-${time}`, async (page) => {
        await setupDaily(page, { weatherSeed, slot, allMapSpots: true });
        const placeIds = ["shop", "minto", "cafe", "choizap", "axe_bar", "tonari", "naru", "adam", "c_station", "rest"];
        assert.deepEqual((await page.locator(".vt-pin").evaluateAll(nodes => nodes.map(node => node.dataset.spot))).sort(), [...placeIds].sort());
        const snapshot = () => page.evaluate(async () => {
          const { state } = await import("./js/core/state.js");
          const { weatherOf } = await import("./js/daily/weather.js");
          const { chapter, day, slot, weatherSeed, money, stamina } = state;
          return { chapter, day, slot, weatherSeed, money, stamina, weather: weatherOf() };
        });
        const before = await snapshot();
        assert.deepEqual(before, { chapter: 1, day: 5, slot, weatherSeed, money: 42000, stamina: 80, weather });
        const map = page.locator(".vt-map");
        const backdrop = map.locator(".vt-map-img");
        const picture = await backdrop.evaluate(async img => {
          await img.decode();
          return { file: new URL(img.currentSrc).pathname.split("/").at(-1), width: img.naturalWidth, height: img.naturalHeight };
        });
        assert.deepEqual(picture, { file: `bg_osu_map_tall_station_${sky}${time}.webp`, width: 2048, height: 2048 });
        for (const viewport of [{ width: 320, height: 568 }, TALL.viewport]) {
          await page.setViewportSize(viewport);
          if (weather === "sun" && !slot) {
            await page.locator(t("vt-chip-wide")).tap();
            await page.locator(".vt-map.overview").waitFor();
            await page.locator(t("vt-pin-shop")).tap();
            await pad(page, "down");
            // Dr.fookah は商店街の交差点の右（#5959）。いちばん近い下の行き先は、すぐ右下の家。
            assert.equal(await page.locator("#screen > .map:not(.done)").getAttribute("data-selected-spot"), "rest");
            await page.locator(t("vt-chip-wide")).tap();
            await page.locator(".vt-map.overview").waitFor();
            await page.locator(t("vt-pin-tonari")).tap();
            // tonari の真下は EDEN。
            await pad(page, "down");
            assert.equal(await page.locator("#screen > .map:not(.done)").getAttribute("data-selected-spot"), "adam");
          }
          for (const id of placeIds) {
            await page.locator(t("vt-chip-wide")).tap();
            await page.locator(".vt-map.overview").waitFor();
            await page.locator(t("vt-pin-" + id)).tap();
            await page.locator(`.vt-pin[data-spot="${id}"][aria-current="true"]`).waitFor({ state: "attached" });
            assert.equal(await page.locator("#screen > .map:not(.done)").getAttribute("data-selected-spot"), id);
          }
          assert.deepEqual(await snapshot(), before, "地図を選ぶだけでは行動・所持金・天気を変えない");
        }
      }, { ...TALL, reducedMotion: "reduce", pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });
    }
  }

  // #5959「マップの端にあると押しづらい」: 行き先は全章ぶん地図の内側にあり、どの2か所も指1本ぶん離れる。
  await check("map-spots-easy-to-tap", async (page) => {
    await setupDaily(page, { weatherSeed: 0, allMapSpots: true });
    const places = await page.evaluate(async () => {
      const { osuStationPinPosition } = await import("./js/looks/vertical/map-places.js");
      return ["station", "minto", "choizap", "cafe", "axe_bar", "shishark", "tonari", "shop", "naru", "adam", "ch5_to_tokyo", "rest", "c_station", "ch5_call"]
        .map(id => [id, ...osuStationPinPosition(id)]).concat([["work", ...osuStationPinPosition("", "work")]]);
    });
    // 同じ作り方で描き直した街も、端に置かず、どの2か所も全体表示で指1本ぶん離れる（横幅の11.3%で44px）
    const redrawn = await page.evaluate(async (cities) => {
      const { squarePinPosition } = await import("./js/looks/vertical/map-places.js");
      return cities.map(([region, ...ids]) => ids.map(id => [`${region}/${id}`, ...squarePinPosition(region, id)]));
    }, [
      ["widehanga", "station", "ch2_c_station", "ch2_tournament_hall", "ch2_aquarium", "ch2_shop", "ch2_ageha", "ch2_sento", "ch2_kumicho", "ch2_rei", "rojiura_cinema", "trpg_bar", "ch5_lab"],
      ["tokyo", "home", "shop", "saku", "mukai", "attic", "volk", "steve", "club", "gym", "park", "kumogama", "ch5_to_dubai"],
      ["dubai", "ch4_dubai_inn", "ch4_dubai_naru", "ch4_dubai_tour_desk", "ch4_dubai_souq", "ch4_dubai_creek", "ch4_dubai_longlong", "ch4_dubai_alley", "ch4_dubai_festa",
        "ch4_dubai_shop", "ch4_dubai_cafe", "ch4_dubai_practice", "ch4_dubai_dunes"],
      ["dubai", "ch5_dubai_sheikh", "ch5_dubai_taiyo", "ch5_dubai_guest", "ch5_dubai_souq", "ch5_dubai_creek", "ch5_dubai_alley", "ch5_dubai_shop", "ch5_dubai_cafe", "ch5_dubai_noor_desk", "ch5_dubai_home"],
    ]);
    for (const city of [places, ...redrawn]) {
      for (const [id, x, y] of city) assert(x >= 20 && x <= 80 && y >= 20 && y <= 80, `${id} は地図の端に置かない: ${x}, ${y}`);
      for (const [i, [a, ax, ay]] of city.entries()) for (const [b, bx, by] of city.slice(i + 1)) {
        assert(Math.hypot(ax - bx, ay - by) >= 11.3, `${a} と ${b} の看板が近すぎる: ${Math.hypot(ax - bx, ay - by).toFixed(1)}%`);
      }
    }
  }, { ...TALL, reducedMotion: "reduce", pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("map-shop-and-choice", async (page) => {
    await setupDaily(page);
    await assertFits(page, "map");
    const pins = await page.evaluate(async () => {
      const map = document.querySelector("#screen > .map:not(.done)");
      const direct = (await import("./js/core/portrait-mode.js")).mapDestinations(map);
      return {
        live: direct ? [...direct.values()].filter(pin => !pin.hidden).map(pin => pin.id).sort()
          : [...map.querySelectorAll(".map-pins > .spot-pin")].filter(pin => pin.style.visibility !== "hidden").map(pin => pin.dataset.spot).sort(),
        mine: [...document.querySelectorAll(".vt-pin")].map(pin => pin.dataset.spot).sort(),
      };
    });
    assert.deepEqual(pins.mine, pins.live, "one pin per destination");
    const mapHome = await assertPadHome(page, "map");
    // 看板（VPN10）: 元の地図と同じ店のロゴ・施設の絵を、地図の中に小さく出す
    const signs = await page.evaluate(async () => {
      const map = document.querySelector("#screen > .map:not(.done)");
      const direct = (await import("./js/core/portrait-mode.js")).mapDestinations(map);
      return Object.fromEntries([...document.querySelectorAll(".vt-pin")].map(pin => {
        const art = pin.querySelector(".vt-pin-art > *");
        const live = direct ? direct.get(pin.dataset.spot).artwork
          : map.querySelector(`.spot-pin[data-spot="${pin.dataset.spot}"] .ico > :is(.store-logo, .facility-icon)`);
        const box = pin.querySelector(".vt-pin-art")?.getBoundingClientRect();
        return [pin.dataset.spot, { mine: art?.dataset.storeLogo || art?.dataset.facility || "", live: live?.dataset.storeLogo || live?.dataset.facility || "", w: Math.round(box?.width || 0) }];
      }));
    });
    for (const [id, sign] of Object.entries(signs)) assert.equal(sign.mine, sign.live, `${id}: the pin shows the same logo or facility art as the map ${JSON.stringify(sign)}`);
    for (const id of ["tonari", "minto", "naru", "shop"]) assert(signs[id]?.mine && signs[id].w >= 30 && signs[id].w <= 110, `${id}: a small store logo on the map ${JSON.stringify(signs[id])}`);
    // 上の表示: 章・日付・お金
    const hud = await page.locator(t("vt-hud")).textContent();
    assert(hud.includes("第1章") && hud.includes("DAY 5") && hud.includes("42,000"), `the header shows the chapter, day and money: ${hud}`);
    // 左右キーで、地図の左から右の順に隣の店へ（本編のピンも同じ店を選ぶ）
    const order = await page.evaluate(() => [...document.querySelectorAll(".vt-pin")].map((pin) => [pin.dataset.spot, parseFloat(pin.style.left)]).sort((a, b) => a[1] - b[1]).map(([id]) => id));
    const selected = () => page.evaluate(() => ({ mine: document.querySelector('.vt-pin[aria-current="true"]')?.dataset.spot, live: document.querySelector("#screen > .map:not(.done)")?.dataset.selectedSpot || document.querySelector("#screen > .map:not(.done) .spot-pin.sel")?.dataset.spot }));
    const before = await selected();
    await pad(page, "right");
    await page.waitForFunction((was) => document.querySelector('.vt-pin[aria-current="true"]')?.dataset.spot !== was, before.mine);
    const after = await selected();
    assert.equal(after.mine, order[(order.indexOf(before.mine) + 1) % order.length]);
    assert.equal(after.live, after.mine, "the selected destination matches the game");
    await pad(page, "left");
    assert.deepEqual(await selected(), before);

    const byY = await page.locator(".vt-pin").evaluateAll(nodes => nodes.map(node => ({
      id: node.dataset.spot, y: parseFloat(node.style.top),
    })).sort((a, b) => b.y - a.y));
    const selectRow = async id => {
      await openMapList(page);
      await page.locator(t("vt-row-" + id)).tap();
      assert.equal(await page.locator(t("vt-map-list")).isVisible(), false, "choosing a row closes the list");
    };
    // 観音堂は地図に出ず、下の PEPPERMINT へ移動する。
    await selectRow("shop");
    await pad(page, "down");
    assert.deepEqual(await selected(), { mine: "minto", live: "minto" });
    await pad(page, "up");
    assert.deepEqual(await selected(), { mine: "shop", live: "shop" });
    await selectRow("adam");
    const disabled = page.locator(t("vt-a"));
    assert.equal(await disabled.textContent(), "行けない");
    assert(await disabled.isDisabled());

    // 昼の地図では家より上にある KEMURIYA を選ぶ。tonari は家より下へ移った。
    await selectRow("rest");
    assert.equal(await page.locator(t("vt-a")).textContent(), "休む");
    const samePin = await page.locator(t("vt-pin-tonari")).elementHandle();
    await pad(page, "up");
    assert.deepEqual(await selected(), { mine: "naru", live: "naru" });
    // tonari から下は EDEN を優先し、同じ経路で戻る。
    await selectRow("tonari");
    assert.equal(await page.locator(t("vt-dp-down")).getAttribute("aria-label"), "下");
    await pad(page, "down");
    assert.deepEqual(await selected(), { mine: "adam", live: "adam" });
    await pad(page, "up");
    assert.deepEqual(await selected(), { mine: "tonari", live: "tonari" });
    assert.equal(await page.locator(t("vt-map-list")).isVisible(), false);
    assert(await samePin.evaluate(node => node.isConnected), "moving the camera keeps the signs mounted");
    const top = byY.at(-1).id;
    await selectRow(top);
    assert.equal(await page.locator(t("vt-dp-up")).getAttribute("aria-hidden"), "true");
    await pad(page, "up");
    assert.equal((await selected()).mine, top);

    await selectRow(byY[0].id);
    assert.equal(await page.locator(t("vt-dp-down")).getAttribute("aria-label"), "一覧");
    await pad(page, "down");
    assert(await page.locator(t("vt-map-list")).isVisible());
    await pad(page, "down");
    assert.equal((await selected()).mine, order[(order.indexOf(byY[0].id) + 1) % order.length]);
    await pad(page, "up");
    assert.equal((await selected()).mine, byY[0].id);
    await pressA(page);
    assert.equal(await page.locator(t("vt-map-list")).isVisible(), false);

    await page.locator(t("vt-chip-wide")).tap();
    await page.waitForFunction(() => document.querySelector(".vt-map.overview"));
    await page.waitForFunction(() => {
      const image = document.querySelector(".vt-map-img");
      return image.naturalWidth && !image.parentElement.getAnimations().length;
    });
    const overview = await page.evaluate(() => {
      const image = document.querySelector(".vt-map-img");
      const box = image.getBoundingClientRect(), view = image.closest(".vt-map").getBoundingClientRect();
      const offsets = [...document.querySelectorAll(".vt-pin")].map(pin => {
        const at = pin.getBoundingClientRect();
        return Math.hypot(at.x - box.x - box.width * parseFloat(pin.style.left) / 100,
          at.y - box.y - box.height * parseFloat(pin.style.top) / 100);
      });
      return { natural: image.naturalWidth / image.naturalHeight, ratio: box.width / box.height,
        contained: box.left >= view.left - 1 && box.right <= view.right + 1 && box.top >= view.top - 1 && box.bottom <= view.bottom + 1,
        maxOffset: Math.max(...offsets) };
    });
    assert(Math.abs(overview.natural - overview.ratio) < 0.001 && overview.contained && overview.maxOffset < 0.1, JSON.stringify(overview));
    await page.locator(t("vt-chip-wide")).tap();
    await page.waitForFunction(() => !document.querySelector(".vt-map.overview"));
    // 家が選択された時も、全体表示の tonari の中央を押せば tonari に寄る。
    await selectRow("rest");
    await page.locator(t("vt-chip-wide")).tap();
    await page.waitForFunction(() => document.querySelector(".vt-map.overview"));
    await page.locator(t("vt-pin-tonari")).tap();
    await page.waitForFunction(() => !document.querySelector(".vt-map.overview"));
    assert.deepEqual(await selected(), { mine: "tonari", live: "tonari" });
    // 一覧 → PEPPERMINT を選んで決定
    await selectRow("minto");
    await page.waitForFunction(() => document.querySelector('.vt-pin[aria-current="true"]')?.dataset.spot === "minto");
    assert.match(await page.locator(t("vt-dest")).textContent(), /みんと/);
    assert.equal(await page.locator(".vt-dest .vt-perk.price").textContent(), "料金3,000円");
    assert.equal(await page.locator(".vt-dest .vt-dots").count(), 0);
    const photo = page.locator(".vt-dest-photo.ready");
    await photo.waitFor();
    assert.match(await photo.getAttribute("src"), /\/peppermint\.webp$/);
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/map-destination-price.png` });
    await page.locator(t("vt-chip-wide")).tap();
    await page.waitForFunction(() => document.querySelector(".vt-map.overview"));
    const action = page.locator(t("vt-a"));
    assert.equal(await action.textContent(), "拡大");
    assert.equal(await action.getAttribute("aria-label"), "地図を拡大");
    await pressA(page);
    await page.waitForFunction(() => !document.querySelector(".vt-map.overview"));
    assert.equal(await scene(page), "map", "the first tap stays on the map");
    assert.deepEqual(await selected(), { mine: "minto", live: "minto" }, "zooming keeps the destination");
    assert.equal(await action.textContent(), "行く");
    assert.match(await action.getAttribute("aria-label"), /PEPPERMINTへ行く/);
    await manual(page);
    await pressA(page);
    await waitScene(page, "vn", 30000);
    await page.locator(".vt-actor").first().waitFor({ state: "attached", timeout: 20000 });
    assert.match(await page.locator(".vt-where b").textContent(), /PEPPERMINT/);
    const talkHome = await assertPadHome(page, "conversation in the shop", mapHome);
    // 返事まで送る → 十字キーの下で次の札へ、決定で本編の選択肢を押す
    for (let i = 0; i < 30 && !(await page.locator(".vt-choice").count()); i++) {
      await typed(page);
      if (await page.locator(".vt-choice").count()) break;
      await pressA(page);
      await page.waitForTimeout(150);
    }
    const choices = await page.locator(".vt-choice").allTextContents();
    assert(choices.length >= 2, `the reply cards mirror the engine's choices ${JSON.stringify(choices)}`);
    // 返事の文は文節の切れ目（<wbr>）だけで折る（#4716。Safari は auto-phrase が効かず「相手ってど／んな」と語の途中で折れた）。
    // 札の文の幅を狭めて何行にも折っても、どの行の頭も文節の頭（<wbr> の位置）になること。
    const replyWraps = await page.evaluate(() => [...document.querySelectorAll(".vt-choice b")].map((b) => {
      const starts = new Set([0]);
      const chars = [];
      for (const node of b.childNodes) {
        if (node.nodeName === "WBR") { starts.add(chars.length); continue; }
        for (let i = 0; i < node.textContent.length; i++) chars.push([node, i]);
      }
      const lineStarts = () => {
        const out = [];
        let top = -Infinity;
        chars.forEach(([node, i], index) => {
          const range = document.createRange(); range.setStart(node, i); range.setEnd(node, i + 1);
          const rect = range.getBoundingClientRect();
          if (rect.height && rect.top > top + rect.height / 2) { out.push(index); top = rect.top; }
        });
        return out;
      };
      // 文節ひとつが1行に入らない幅は、溢れを防ぐ折り返し（overflow-wrap: anywhere）の出番なので調べない
      const widthOf = (index) => { const [node, i] = chars[index]; const r = document.createRange(); r.setStart(node, i); r.setEnd(node, i + 1); return r.getBoundingClientRect().width; };
      const bounds = [...starts].sort((a, b) => a - b).concat(chars.length);
      const longest = Math.max(...bounds.slice(1).map((end, k) => { let w = 0; for (let i = bounds[k]; i < end; i++) w += widthOf(i); return w; }));
      const full = b.getBoundingClientRect().width, bad = [];
      for (const ratio of [0.8, 0.6, 0.45]) {
        if (full * ratio < longest + 1) continue;
        b.style.width = `${full * ratio}px`;
        for (const at of lineStarts()) if (!starts.has(at)) bad.push(`${ratio}: ${b.textContent.slice(0, at)}／${b.textContent.slice(at)}`);
      }
      b.style.width = "";
      return { text: b.textContent, phrase: b.classList.contains("vt-ph"), wbr: starts.size - 1, breaks: getComputedStyle(b).wordBreak, bad };
    }));
    for (const reply of replyWraps) {
      assert(reply.phrase && reply.breaks === "keep-all", `the reply is broken only at phrase boundaries ${JSON.stringify(reply)}`);
      assert.deepEqual(reply.bad, [], `a reply wraps inside a word ${JSON.stringify(reply)}`);
    }
    assert(replyWraps.some((reply) => reply.wbr > 0), `the replies carry phrase breaks ${JSON.stringify(replyWraps)}`);
    // 何に対しての選択かの見出し（#4562 / #4589）: 選んでいる間は、テロップの直前の台詞と名前に替えて、「〇〇について聞かれている」の1行を出す（引用は出さない。画面を上へ押し上げない）
    const ask = await page.evaluate(() => {
      const node = document.querySelector('[data-test="vt-prompt"]');
      const lineHeight = parseFloat(getComputedStyle(node).lineHeight);
      const parts = [...node.children].map((span) => ({ text: span.textContent, lines: Math.round(span.getBoundingClientRect().height / lineHeight) }));
      const shown = (selector) => getComputedStyle(document.querySelector(selector)).display !== "none";
      return { hidden: node.hidden, parts, inGlass: !!node.closest(".vt-glass"), name: shown(".vt-name"), telop: shown('[data-test="vt-text"]'),
        source: document.querySelector("#vn .vn-choices.show")?.dataset.prompt || "", label: document.querySelector(".vt-choices").getAttribute("aria-label") };
    });
    assert(!ask.hidden && ask.inGlass && ask.parts.length === 1 && ask.parts[0].lines === 1 && ask.parts[0].text.endsWith("について聞かれている")
      && !/[。、？]/.test(ask.parts[0].text),
      `the prompt is a short heading of the form 〇〇について聞かれている ${JSON.stringify(ask)}`);
    assert.equal(ask.parts.map((part) => part.text).join("\n"), ask.source, "the prompt mirrors the engine's choice prompt");
    assert(!ask.name && !ask.telop, `the prompt replaces the previous line and the name while choosing ${JSON.stringify(ask)}`);
    assert.equal(ask.label, ask.source.replace(/\n/g, ""), "the reply cards are labelled with the prompt");
    await assertFits(page, "choice");
    await assertPadHome(page, "choice", talkHome);
    // 十字キーで札を動かすと小さなカーソル音、決定は決定の音（#4716 2026-12-04 オーナー「カーソル移動にもちょっとした効果音」）
    await page.evaluate(async () => {
      const { SE } = await import("./js/core/audio.js");
      window.__se = [];
      for (const id of ["uiCursor", "uiDecide"]) { const play = SE[id]; SE[id] = (...args) => { window.__se.push(id); return play?.(...args); }; }
    });
    await pad(page, "down");
    assert.equal(await page.locator('.vt-choice[aria-current="true"]').getAttribute("data-index"), "1");
    assert.deepEqual(await page.evaluate(() => window.__se), ["uiCursor"], "moving the reply cursor plays the cursor sound once");
    // 共通エンジンが受けた選択肢を記録し、縦のカーソルと照合する。
    await page.evaluate(async () => {
      window.__picked = -1;
      const replies = (await import("./js/vn/engine.js")).dialogueReplies();
      replies?.forEach((option, index) => {
        const choose = option.choose;
        option.choose = () => { window.__picked = index; choose(); };
      });
      document.querySelectorAll("#vn .vn-choices.show > .vn-choice").forEach((button, index) => button.addEventListener("click", () => { window.__picked = index; }, { once: true }));
    });
    await pressA(page);
    await page.waitForFunction(() => !document.querySelector("#vn .vn-choices.show"));
    assert.equal(await page.evaluate(() => window.__picked), 1, "the chosen reply is relayed to the engine");
    assert.deepEqual(await page.evaluate(() => window.__se), ["uiCursor", "uiDecide"], "deciding plays the decide sound, not another cursor sound");
    await page.waitForFunction(() => document.querySelector('[data-test="vt-prompt"]').hidden
      && getComputedStyle(document.querySelector('[data-test="vt-text"]')).display !== "none", null, { timeout: 5000 })
      .catch(() => assert.fail("the telop shows the lines again after choosing"));
    assert.equal(await page.evaluate(() => window.dailyError || ""), "");
  }, { ...TALL, pageEntry: entry });

  await check("map-destination-guest-stack", async (page) => {
    const expected = await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const map = await import("./js/daily/map.js");
      const data = await import("./js/core/data.js");
      const hud = await import("./js/daily/hud.js");
      const { spotPeople } = await import("./js/daily/spot-people.js");
      const { spotById } = await import("./js/daily/spots.js");
      await data.loadDeferredDialogues();
      window.openGuestMap = async (withHiyori) => {
        if (window.guestMap) { map.interruptMap(null); await window.guestMap; }
        const s = core.newGame();
        Object.assign(s, { phase: "daily", day: 8, slot: 0, money: 42000, weatherSeed: 3 });
        s.met.tsumugi = true;
        Object.assign(s.flags, { _vertical_map_tutorial_done: true, _award_tutorial: 4,
          _tsumugi_contest_research: true, _tsumugi_contest_progress: true,
          _kannon_growth_intro_done: true, _spot_guide_adam: true, _axe_bar_rumor_done: true });
        if (withHiyori) {
          s.met.hiyori = true;
          Object.assign(s.flags, { _hiyori_meeting_done: true, _hiyori_sumi_message_done: true,
            _hiyori_message_delivered: true, _hiyori_cracks_done: true, _hiyori_tonari_return_done: true });
        }
        const people = spotPeople(spotById("tonari"));
        hud.initHud({});
        hud.showHud(true);
        window.guestMap = map.chooseSpot();
        return people.map((person) => person.name);
      };
      return window.openGuestMap(false);
    });
    const card = page.locator(t("vt-dest"));
    const name = card.locator(".vt-person-name b");
    const heading = page.locator(t("vt-map-name"));
    const category = heading.locator(".vt-dest-type");
    const count = card.locator(".vt-guest-count");
    const pin = page.locator('.vt-pin[data-spot="tonari"]');
    const pinCount = pin.locator(".vt-guest-count");
    assert.equal(expected.length, 2);
    await waitScene(page, "map");
    await openMapList(page);
    await page.locator(t("vt-row-tonari")).click();
    assert.equal(await name.textContent(), expected[0]);
    assert.equal(await category.textContent(), "シーシャ屋");
    const title = await heading.locator("b").boundingBox();
    const type = await category.boundingBox();
    assert(type.x >= title.x + title.width && type.y < title.y + title.height, "the type is beside the shop name");
    assert.equal(await card.locator(".vt-perk").textContent(), "0円");
    assert.doesNotMatch(await card.textContent(), /客席でつむぎに会える/);
    assert.equal(await count.textContent(), "+1");
    assert.deepEqual(await card.locator(".vt-avatars img").evaluateAll(faces => faces.map(face => face.currentSrc.split("/").at(-1))),
      ["face_sumi.webp", "face_tsumugi.webp"]);
    assert.equal(await card.locator(".sr-only").textContent(), `ほか在店：${expected[1]}`);
    const bounds = await card.locator(".vt-ava").evaluateAll(faces => faces.map(face => face.getBoundingClientRect().toJSON()));
    assert(bounds[0].width > bounds[1].width && bounds[0].right > bounds[1].left, "the host is larger and overlaps the guest");
    assert.equal(await pinCount.textContent(), "+1");
    assert.deepEqual(await pin.locator(".vt-ava img").evaluateAll(faces => faces.map(face => face.src.split("/").at(-1))), ["face_sumi.webp"]);
    await pin.locator(".vt-pin-hit").hover();
    assert.doesNotMatch(await pin.innerText(), /来客|つむぎ/);
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/map-one-guest.png` });

    const more = await page.evaluate(() => window.openGuestMap(true));
    assert.equal(more.length, 3);
    await page.waitForFunction(() => document.querySelector('[data-test="pin-tonari"] .pin-people')?.children.length === 3);
    await openMapList(page);
    await page.locator(t("vt-row-tonari")).click();
    assert.equal(await name.textContent(), more[0]);
    assert.equal(await count.textContent(), "+2");
    assert.equal(await card.locator(".vt-ava").count(), 2);
    assert.equal(await card.locator(".sr-only").textContent(), `ほか在店：${more.slice(1).join("、")}`);
    assert.equal(await pinCount.textContent(), "+2");
    const assertSignLayout = async () => {
      await pin.locator(".vt-pin-hit").hover();
      // 全体表示への移動中も、看板と顔は同じフレームで測る。
      const [plate, logo, indicator] = await pin.evaluate(node =>
        [".vt-pin-sign.logo", ".vt-pin-art", ".vt-pin-faces"].map(selector =>
          node.querySelector(selector).getBoundingClientRect().toJSON()));
      assert(indicator.y + indicator.height < logo.y, "the people indicator sits clear of the logo");
      assert(logo.x > plate.x && logo.x + logo.width < plate.x + plate.width && logo.y > plate.y
        && logo.y + logo.height < plate.y + plate.height, "the plate has padding around the logo");
    };
    await assertSignLayout();
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/map-two-guests.png` });
    await page.locator(t("vt-chip-wide")).click();
    await assertSignLayout();
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/map-sign-overview.png` });
    for (const [id, label] of [["shop", "ショップ"], ["axe_bar", "ミニゲーム"], ["rest", "自宅"]]) {
      await openMapList(page);
      await page.locator(t(`vt-row-${id}`)).click();
      assert.equal(await category.textContent(), label);
      assert.equal(await category.locator("svg").count(), 1);
      await assertFits(page, "map");
      if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/map-type-${id}.png` });
    }
  }, { ...SHORT, hasTouch: false, isMobile: false, pageEntry: entry });

  // 地図の「一覧」の札はセーブに替えた（#4716 OPF01・2026-12-04 オーナー「一覧はボツにしていいのでその代わりに」）。
  // オートセーブは寝て日付が変わる時だけ。同じ日の途中は書かず、地図のセーブで今を残し、ロードで前のセーブへ戻る。
  await check("map-save-button-and-bedtime-autosave", async page => {
    await setupDaily(page);
    const chips = await page.locator(".vt-chips .vt-chip").evaluateAll(nodes => nodes.map(node => node.dataset.id));
    assert(chips.includes("save") && !chips.includes("list"), `map chips: ${chips.join(",")}`);
    assert.equal((await page.locator(t("vt-chip-save")).innerText()).trim(), "セーブ");
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/map-save-chip.png` });
    const saved = () => page.evaluate(async () => (await import("./js/core/state.js")).peekSave()?.money);
    const setMoney = money => page.evaluate(async money => {
      const core = await import("./js/core/state.js");
      core.useBedtimeSaves(true);
      core.state.money = money;
      return core.save();
    }, money);
    assert.equal(await setMoney(51234), true, "a mid-day save is not a failure");
    assert.equal(await saved(), 42000, "a mid-day save waits for bedtime");

    await page.locator(t("vt-chip-save")).tap();
    await waitScene(page, "menu");
    const lead = page.locator(".vt-shell .vt-glass.ask");
    const saveLines = ["寝ると自動でセーブします", "前のセーブ：第1章 DAY 5・昼"];
    assert.equal((await lead.innerText()).replace(/[\u3000\u00a0]/g, " "), saveLines.join("\n"));
    // 強調した日付を含め、実際の各行の文字を拾う。折り返しで DAY と番号が別の行に落ちないこと。
    const leadLines = await lead.locator(".vt-text").evaluate(node => {
      const range = document.createRange(), rows = new Map();
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        for (let i = 0; i < text.length; i++) {
          range.setStart(text, i); range.setEnd(text, i + 1);
          const rect = range.getClientRects()[0];
          if (!rect) continue;
          const top = Math.round(rect.top);
          rows.set(top, (rows.get(top) || "") + text.data[i]);
        }
      }
      return [...rows.values()].map(row => row.replace(/[\u3000\u00a0]/g, " "));
    });
    assert.deepEqual(leadLines, saveLines);
    assert.deepEqual(await page.locator(`${t("vt-menu-choices")} .vt-choice b`).allInnerTexts(), ["セーブする", "ロードする", "閉じる"]);
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/map-save-sheet.png` });
    await page.locator(t("vt-map-save-now")).tap();
    await waitScene(page, "map");
    assert.equal(await saved(), 51234, "the map save writes the current progress");
    const savedNotice = page.locator(t("autosave-notice")).filter({ hasText: "セーブしました" });
    await savedNotice.locator(".vt-save-mark").waitFor();
    assert.equal(await savedNotice.evaluate(node => getComputedStyle(node).pointerEvents), "none", "セーブ完了の印は地図の操作を妨げない");

    assert.equal(await setMoney(99999), true);
    assert.equal(await saved(), 51234);
    await page.locator(t("vt-chip-save")).tap();
    await waitScene(page, "menu");
    await page.locator(t("vt-map-save-load")).tap();
    await page.locator(t("vt-map-load-confirm")).waitFor();
    assert.equal((await lead.innerText()).replace(/[\u3000\u00a0]/g, " "), "第1章 DAY 5・昼から再開します\nセーブ後の進行は失われます");
    await page.locator(t("vt-map-load-cancel")).tap();
    await page.locator(t("vt-map-save-now")).waitFor();
    assert.equal(await saved(), 51234, "やめるで戻ってもセーブは書き換わらない");
    await pad(page, "down");
    await pressA(page);
    await page.locator(t("vt-map-load-confirm")).tap();
    // 読み直してタイトルを飛ばし、前のセーブの日から再開する（その日の流れは本編のまま）
    await page.waitForEvent("load");
    await page.locator("#boot").waitFor({ state: "detached", timeout: 30000 });
    await page.locator('.vt-shell[data-scene="vn"], #screen .map').first().waitFor({ state: "attached", timeout: 30000 });
    assert.equal(await page.locator('[data-test="title-new"]').count(), 0, "loading skips the title");
    assert.deepEqual(await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      return [state.money, state.day];
    }), [51234, 5], "loading resumes the last save");
  }, { ...TALL, pageEntry: entry });

  await check("small-save-prompts-and-long-choices", async page => {
    await setupDaily(page);
    const shell = page.locator(".vt-shell");
    const controls = () => shell.locator(".vt-dpad, .vt-a").evaluateAll(nodes => nodes.map(node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return [x, y, width, height, getComputedStyle(node, "::before").backgroundImage];
    }));
    const mapPad = await controls();
    const open = async () => {
      await page.locator(t("vt-chip-save")).tap();
      await page.locator(t("vt-map-save-now")).waitFor();
      assert.deepEqual(await controls(), mapPad, "セーブの問いでも地図と同じ操作部を同じ位置に置く");
      assert(await shell.locator(".vt-choice").evaluateAll(nodes => nodes.length === 3 &&
        nodes.every(n => n.getBoundingClientRect().height >= 44 && n.scrollWidth <= n.clientWidth)));
    };
    const saved = await page.evaluate(async () => {
      const { SAVE_KEY } = await import("./js/core/state.js");
      const previous = localStorage.getItem(SAVE_KEY);
      localStorage.removeItem(SAVE_KEY);
      return previous;
    });
    await open();
    const load = page.locator(t("vt-map-save-load"));
    assert.equal(await load.getAttribute("aria-disabled"), "true");
    const off = await load.boundingBox();
    await page.touchscreen.tap(off.x + off.width / 2, off.y + off.height / 2);
    assert.equal(await shell.getAttribute("data-prompt"), "choice");
    assert.match(await shell.locator(".vt-text").innerText(), /まだセーブはありません/);
    await page.locator(t("vt-map-save-close")).tap();
    await waitScene(page, "map");
    await page.evaluate(async saved => {
      const { SAVE_KEY } = await import("./js/core/state.js");
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ...JSON.parse(saved), cycle: 123, slot: 1 }));
    }, saved);
    await open();
    await load.tap();
    await page.locator(t("vt-map-load-cancel")).waitFor();
    assert.equal(await shell.getAttribute("data-prompt"), "confirm");
    assert.deepEqual(await controls(), mapPad);
    assert.match(await shell.locator(".vt-save-point").textContent(), /123周目・第1章\sDAY\s5・夜/);
    assert(await shell.locator(".vt-text").evaluate(n => n.scrollWidth <= n.clientWidth && n.scrollHeight <= n.clientHeight + 1));
    await page.locator(t("vt-map-load-cancel")).tap();
    await page.locator(t("vt-map-save-close")).tap();
    await waitScene(page, "map");
    assert.equal(await shell.getAttribute("data-prompt"), null);

    // 6択で最下段へ回った時、下に隠れた札を見ずに決定してしまわない。
    await page.evaluate(async () => {
      const { modal } = await import("./js/core/ui.js");
      void modal({ title: "ピザとシーシャの夜", body: "スティーブの店に 東京にいる仲間を2〜3人誘おう",
        options: ["サイ", "百合", "エミル", "つむぎ", "この仲間で開く", "戻る"].map(label => ({ label, value: label })) });
    });
    await waitScene(page, "menu");
    await pad(page, "up");
    const current = shell.locator('.vt-choice[aria-current="true"]');
    assert.equal(await current.innerText(), "戻る");
    assert(await current.evaluate(n => {
      const box = n.getBoundingClientRect(), view = n.parentElement.getBoundingClientRect();
      return box.top >= view.top - 1 && box.bottom <= view.bottom + 1;
    }), "選択した札までスクロールする");
    await pressA(page);
    await waitScene(page, "map");
  }, { ...TALL, viewport: { width: 320, height: 568 }, reducedMotion: "reduce",
    pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("map-chapter-planner", async page => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { runDaily } = await import("./js/daily/calendar.js");
      const { NIGHT_EVENTS } = await import("./js/chapters/ch1.js");
      const s = newGame();
      Object.assign(s, { chapter: 1, day: 8, slot: 0, phase: "daily", money: 28000 });
      Object.assign(s.flags, { _morning_8: true, _vertical_map_tutorial_done: true, _award_tutorial: 4,
        _lime_tut: 1, _errand_scout_done: true, _delivery_adam_done: true, _delivery_minto_done: true, _ev_first_practice: true,
        _tsumugi_contest_progress: true });
      s.met.tsumugi = true;
      s.inbox.push({ id: "planner-invite", day: 8, msg: { id: "planner-invite", sender: "tsumugi",
        type: "invitation", time_slot: "night", accept_event: "outing_tsumugi_1" } });
      void runDaily({ nightEvents: NIGHT_EVENTS });
    });
    const book = page.locator(".vt-sheet-host .s-dm-agenda");
    const open = async () => {
      await page.locator(t("vt-chip-menu")).tap();
      await book.waitFor();
      assert.equal(await page.locator(t("vt-chip-tab-agenda")).getAttribute("aria-pressed"), "true");
      assert.equal(await page.locator(t("sheet-menu-level")).count(), 0);
    };
    await open();
    assert.match(await book.innerText(), /決まっている予定はありません/);
    assert.doesNotMatch(await book.innerText(), /出場者説明会|SMOKE CROWN CUP|つむぎ/);
    await page.locator(t("vt-a")).tap();
    await waitScene(page, "map");
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const item = state.inbox.find(item => item.id === "planner-invite");
      item.done = true; item.result = "accepted";
      state.pendingInvite = { day: 8, slot: 1, sender: "tsumugi", event: item.msg.accept_event, afterClose: true };
    });
    await open();
    assert.match(await book.innerText(), /つむぎと閉店後に会う/);
    assert.match(await book.innerText(), /今日・夜/);
    assert.equal(await book.getByText("LIME・返事待ち").count(), 0);
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/chapter-planner.png` });
    await page.locator(t("vt-a")).tap();
    await book.waitFor({ state: "hidden" });
    assert.deepEqual(await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      return [state.day, state.slot, state.pendingInvite.sender];
    }), [8, 0, "tsumugi"]);
  }, { ...TALL, pageEntry: entry });

  await check("notebook-growth-and-mastery", async page => {
    await setupDaily(page);
    await page.evaluate(async () => {
      const { ensureGrowth, totalExpFor } = await import("./js/core/growth.js");
      Object.assign(ensureGrowth(), { xp: totalExpFor(4), settledXp: totalExpFor(4), level: 4 });
      const observer = new MutationObserver(records => {
        const row = records.find(r => r.target.matches(".s-dm-lv > :last-child"));
        if (!row) return;
        window.rollingStat = row.target.textContent;
        observer.disconnect();
      });
      observer.observe(document.querySelector(".vt-shell"), { subtree: true, attributeFilter: ["data-rolling"] });
    });
    const tab = id => page.locator(t("vt-chip-tab-" + id));
    await page.locator(t("vt-chip-menu")).tap();
    await page.evaluate(async () => {
      const { SE } = await import("./js/core/audio.js");
      window.inkSounds = [];
      for (const id of ["uiCursor", "uiDecide", "perfect", "jingle", "levelUp"]) {
        const play = SE[id];
        SE[id] = (...args) => { inkSounds.push(id); return play(...args); };
      }
    });
    await tab("people").tap();
    await page.locator(".vt-index-art img").first().waitFor();
    await tab("items").tap();
    await tab("status").tap();
    await page.locator(t("sheet-menu-level")).waitFor();
    const stats = page.locator(".vt-shell .s-dm-lv > :last-child");
    assert.equal(await stats.count(), 1);
    assert.equal(await page.locator(".vt-shell .s-dm-forecast").count(), 2);
    await page.locator(".vt-ember-portrait").waitFor();
    assert.equal(await page.locator(".s-dm-board-row, .s-dm-hidane").count(), 0);
    await page.waitForFunction(() => !document.querySelector(".vt-shell [data-rolling]"));
    assert.equal(await page.evaluate(() => window.rollingStat), "4");
    assert.equal(await stats.first().textContent(), await page.evaluate(() => window.rollingStat), "数値の演出で読み上げる確定値は変わらない");
    await tab("agenda").tap();
    await page.locator(t("sheet-menu-cover")).waitFor();
    assert.deepEqual(await page.evaluate(() => inkSounds), Array(4).fill("uiCursor"), "one soft cue per tab switch");
    // メニューを閉じるまで保留。上限直前のミントは2点分のうち1点だけ入る。
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const { DB } = await import("./js/core/data.js");
      const { gainFlavorExperience } = await import("./js/core/flavor-mastery.js");
      const { notifyMastery } = await import("./js/core/mastery-notice.js");
      state.flavorMastery = { lemon: 5, mint: 59 };
      const mix = { lemon: 6, mint: 6 };
      notifyMastery(gainFlavorExperience(state, mix, 4, DB.flavorById), mix);
      window.inkSounds.length = 0;
      window.rewardLog = [];
      const host = document.querySelector(".vt-affinity-layer");
      new MutationObserver(() => {
        const card = host.querySelector(".vt-reward");
        if (!card || card.dataset.logged) return;
        card.dataset.logged = "1";
        rewardLog.push([card.dataset.kind, card.getAttribute("aria-label"), card.querySelector(".vt-ink-stars")?.textContent,
          card.querySelector("[data-product-art]")?.dataset.productArt, card.classList.contains("special"),
          getComputedStyle(card).pointerEvents, host.querySelectorAll(".vt-reward").length, card.textContent]);
      }).observe(host, { childList: true });
    });
    assert.equal(await page.locator(".vt-reward").count(), 0);
    await page.locator(t("vt-a")).tap();
    await waitScene(page, "map");
    await page.evaluate(async () => {
      const { gainExp, totalExpFor } = await import("./js/core/growth.js");
      gainExp(totalExpFor(10) - totalExpFor(4), { silent: true });
    });
    await page.waitForFunction(() => rewardLog.length === 3 && !document.querySelector(".vt-reward"), null, { timeout: 15000 });
    const rows = await page.evaluate(() => rewardLog);
    assert.deepEqual(await page.evaluate(() => inkSounds.filter(s => !s.startsWith("ui"))),
      ["perfect", "jingle", "levelUp"], "one growth cue per band, including the final star");
    assert.deepEqual(rows.map(r => r[0]), ["mastery", "mastery", "level"]);
    assert.deepEqual(rows.map(r => r[4]), [false, true, true]);
    assert.deepEqual(rows[0].slice(2, 4), ["★★☆☆☆", "lemon"]);
    assert.deepEqual(rows[1].slice(2, 4), ["★★★★★", "mint"]);
    assert.match(rows[0][1], /熟練度アップ \+2/);
    assert.match(rows[1][1], /熟練度アップ \+1/);
    assert.match(rows[2][1], /Lv\.4 → Lv\.10.*習得/);
    assert.doesNotMatch(rows[2][1], /火種|心得の盤/);
    assert.doesNotMatch(JSON.stringify(rows), /葉の持ち|熱の合わせ方|適温|分かった/);
    assert(rows.every(row => row[5] === "none" && row[6] === 1));
    await assertStageParked(page);
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("affinity-heart-band", async page => {
    await setupDaily(page);
    // 実際の加算を通して、♥2の途中から♥3とその先まで、続いて♥5到達を確かめる。
    const gain = async (from, amount) => page.evaluate(async ({ from, amount }) => {
      const { state } = await import("./js/core/state.js");
      const { gainAffinity } = await import("./js/core/stats.js");
      state.affinity.minto = from;
      state.affinityCarry.minto = 0;
      state.story.minto = 4;
      state.flags._minto_name_known = true;
      gainAffinity("minto", amount);
    }, { from, amount });
    const card = page.locator(t("vt-affinity"));
    await gain(26, 13);
    const info = await card.evaluate(node => {
      const hearts = [...node.querySelectorAll(".vt-affinity-heart")];
      const band = node.querySelector(".vt-ink-band");
      return {
        title: node.querySelector(".vt-ink-title").textContent, label: node.querySelector(".vt-points").textContent,
        face: node.querySelector(".vt-affinity-face img").src, taps: getComputedStyle(node).pointerEvents,
        duration: parseFloat(getComputedStyle(band).animationDuration),
        hearts: hearts.map(h => parseFloat(h.style.getPropertyValue("--to"))),
        delays: [...node.querySelectorAll(".vt-affinity-delta")].map(d => parseFloat(getComputedStyle(d).animationDelay)),
      };
    });
    assert.match(info.face, /face_minto\.webp$/);
    assert.deepEqual([info.title, info.label, info.taps], ["AFFINITY UP!!", "好感度 ♥3", "none"]);
    assert.equal(info.hearts.length, 5);
    assert.deepEqual(info.hearts.slice(0, 3), [100, 100, 100]);
    assert(info.hearts[3] > 0 && info.hearts[3] < 100 && info.hearts[4] === 0);
    assert(info.duration >= .4 && info.delays[0] >= info.duration && info.delays[1] > info.delays[0]);
    await card.waitFor({ state: "detached" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await gain(59, 12);
    assert.deepEqual(await card.evaluate(node => {
      const band = node.querySelector(".vt-ink-band");
      const name = node.querySelector(".vt-ink-name").getBoundingClientRect();
      const hearts = node.querySelector(".vt-affinity-hearts").getBoundingClientRect();
      return [node.classList.contains("special"), node.querySelector(".vt-ink-title").textContent,
        band.getAnimations({ subtree: true }).length, name.right <= hearts.left && hearts.right <= innerWidth];
    }), [true, "AFFINITY MAX!!", 0, true]);
    await card.waitFor({ state: "detached" });
    await assertStageParked(page);
  }, { ...TALL, viewport: { width: 320, height: 568 }, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("menu-folds-and-equipment", async page => {
    const saved = await page.evaluate(async () => {
      const { newGame, save, SAVE_KEY } = await import("./js/core/state.js");
      const s = newGame();
      Object.assign(s, { phase: "daily", day: 5, stamina: 60 });
      const { ensureGrowth, totalExpFor } = await import("./js/core/growth.js");
      Object.assign(ensureGrowth(), { xp: totalExpFor(4), settledXp: totalExpFor(4), level: 4 });
      s.pendingInvite = { day: 6, slot: 0, sender: "sumi", event: "__sumi_baito__" };
      s.owned.push("suyaki_hagal", "kumogama_phunnel", "suyaki_minto");
      save({ force: true, quiet: true });
      document.body.dataset.screen = "daily";
      void (await import("./js/daily/menu.js")).openMenu({ canSave: () => false });
      return localStorage.getItem(SAVE_KEY);
    });
    assert(saved);
    const menu = id => page.locator(t(`sheet-menu-${id}`));
    const tab = id => page.locator(t(`vt-chip-tab-${id}`));
    const body = page.locator('.vt-sheet-pane[data-kind="menu"] .rs-body');
    await menu("agenda").waitFor();
    const cover = await menu("cover").boundingBox();
    const index = await tab("agenda").boundingBox();
    const vitals = await menu("vitals").boundingBox();
    assert(cover.y + cover.height <= index.y + 1 && index.y + index.height <= vitals.y + 1, "表紙・タブ・体力は重ならない");
    assert.match(await menu("cover").innerText(), /あと9日/);
    assert(await body.evaluate(el => el.scrollHeight <= el.clientHeight + 1), "小さい縦画面でも予定が1件なら手帳全体が見える");
    const meter = menu("vitals").getByRole("meter");
    assert.equal(await meter.getAttribute("aria-valuenow"), "60");
    await menu("condition-help").tap();
    assert.match(await menu("condition").innerText(), /60 \/ /);
    await menu("condition-help").tap();
    await menu("condition").waitFor({ state: "hidden" });
    assert.match(await menu("agenda").innerText(), /tonariのシフト/);
    await menu("schedule").tap();
    await menu("agenda").getByText("tonariのシフト").waitFor({ state: "hidden" });
    await tab("items").tap();
    await menu("cover").waitFor({ state: "hidden" });
    await menu("group-shisha").waitFor();
    assert.equal(await page.locator(t("menu-equipment")).count(), 0, "閉じた分類の中身はまだ作らない");
    const previewStrip = menu("group-shisha").locator(".s-dm-equip-strip");
    assert(await previewStrip.isVisible(), "持ち物の見出しに今の装備を表示");
    assert.equal(await previewStrip.locator(".rs-crop").count(), 4);
    await tab("agenda").tap();
    assert.equal(await menu("schedule").getAttribute("aria-expanded"), "false");
    await menu("schedule").tap();
    await menu("loadout").tap();
    const change = await menu("change").boundingBox(), area = await body.boundingBox();
    assert(change.y >= area.y && change.y + change.height <= area.y + area.height + 1, "開いた装備の操作が画面内に届く");
    await menu("change").tap();
    await menu("slot-bowl").waitFor();
    assert.equal(await tab("items").getAttribute("aria-pressed"), "true");
    assert(await previewStrip.isHidden(), "装備欄が開いたら見出しから重複する絵を外す");
    assert(await menu("slot-rig").isDisabled(), "自分の台がない時は支給台を表示するだけ");
    assert.match(await menu("slot-rig").innerText(), /大会支給/);
    await menu("slot-bowl").tap();
    const model = page.locator(".vt-loadout-name");
    assert.equal(await model.textContent(), "〈月白〉シリコンボウル");
    assert.match(await page.locator(".vt-loadout-note").innerText(), /大会は全ハガル共通 10g/);
    assert.match(await page.locator(".vt-loadout-spec").innerText(), /通常容量.*12g/s, "交換前は今の性能が見える");
    assert(await page.locator(".vt-loadout-current").isHidden(), "装備中と同じ品名は下段に重ねない");
    const noFinishSamples = async () => {
      assert.equal(await page.getByRole("group", { name: "仕上げ見本" }).count(), 0);
      for (const finish of ["seikan", "suiha"]) {
        assert.equal(await page.locator(t(`vt-loadout-${finish}`)).count(), 0, "仕上げ見本のボタンは対応機材でも作らない");
      }
    };
    await noFinishSamples();
    assert.match(await page.locator(".vt-loadout-art img").getAttribute("src"), /silicone_bowl_seikan\.webp$/, "既定の機材絵は残す");
    assert.equal(await page.locator(".vt-loadout-delta tbody").count(), 0, "装備中の機材は性能差を出さない");
    assert.equal(await page.locator(t("sheet-opt-silicone_bowl")).locator("b").textContent(), await model.textContent());
    await menu("gear-back").tap();
    await menu("slot-bowl").waitFor();
    assert.equal(await page.evaluate(async () => (await import("./js/core/state.js")).state.equip.bowl), "silicone_bowl", "候補を見ただけでは装備を変えない");
    await menu("slot-bowl").tap();
    await page.locator(t("sheet-opt-suyaki_minto")).tap();
    assert.equal(await page.locator(t("sheet-opt-suyaki_minto")).getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator(".vt-loadout-position").textContent(), "候補 4 / 4");
    assert.equal(await page.locator(t("sheet-opt-suyaki_minto")).locator(".vt-loadout-tag").innerText(), "みんと");
    await noFinishSamples();
    assert.match(await page.locator(".vt-loadout-current").innerText(), /シリコンボウル/);
    await page.locator(t("sheet-setup-compare")).tap();
    const resume = page.locator(t("sheet-setup-compare-close"));
    await resume.waitFor();
    const [compareKey, swapGuide, ...extraKeys] = await body.locator(".s-dm-compare-key").allInnerTexts();
    assert.match(compareKey, /葉10g/);
    assert.equal(swapGuide, "交換は「選択に戻る」→「装備」");
    assert.deepEqual(extraKeys, []);
    assert.equal(await body.locator(".s-dm-compare-stats").count(), 4);
    assert.equal(await body.locator(".s-equipment-guide").count(), 0, "最初は性能一覧だけを表示");
    await menu("compare-details").tap();
    await body.locator(".s-equipment-set-preview").waitFor();
    assert.equal(await body.locator(".s-equipment-compare-list .s-equipment-guide").count(), 4);
    assert.equal(await body.locator(".s-equipment-guide").count(), 5, "4候補に加えて一式の性能も開く");
    await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
    const resumeRect = await resume.boundingBox(), compareArea = await body.boundingBox();
    assert(resumeRect.y >= compareArea.y - 1 && resumeRect.y + resumeRect.height <= compareArea.y + compareArea.height + 1,
      "比較の末尾でも選択に戻れる");
    await resume.tap();
    assert.equal(await page.locator(t("sheet-opt-suyaki_minto")).getAttribute("aria-pressed"), "true", "比較から戻っても候補を保つ");
    const card = await page.locator(t("sheet-opt-suyaki_minto")).boundingBox();
    assert(card.x >= 0 && card.x + card.width <= 320, "比較から戻った時に選んだ札全体が見える");
    const table = page.locator(".vt-loadout-delta");
    assert.deepEqual(await table.locator("thead th").allTextContents(), ["通常容量", "適温幅"]);
    assert.deepEqual(await table.locator("tbody th").allTextContents(), ["装備中", "候補"]);
    assert.deepEqual(await table.locator("tbody td:first-of-type").allTextContents(), ["12g", "20g"]);
    const meters = await table.evaluate(async node => {
      await Promise.all(node.getAnimations({ subtree: true }).map(a => a.finished));
      return [...node.querySelectorAll(".vt-meter-fill")].map(el => el.getBoundingClientRect().width);
    });
    assert(meters[0] < meters[2] && meters[1] > meters[3], "みんとのハガルは容量が増え、適温幅は狭まる");
    assert.equal(await page.evaluate(() => window.__remake.state.equip.bowl), "silicone_bowl", "差を見ている間は装備を変えない");
    await page.locator(t("vt-loadout-ok")).tap();
    await menu("slot-bowl").waitFor();
    assert.match(await menu("slot-bowl").innerText(), /みんと/);
    assert.equal(await page.evaluate(async () => {
      const { flushPendingSave, SAVE_KEY } = await import("./js/core/state.js");
      flushPendingSave();
      return localStorage.getItem(SAVE_KEY);
    }), saved, "保存できない場面での装備変更は直前のセーブを書き換えない");
    assert.equal(await page.locator(".dmenu .dm-equip-catalog").count(), 0);
    await menu("equipment-types").tap();
    await body.locator(".s-dm-equip-catalog").first().waitFor();
    assert.equal(await body.locator(".s-dm-equip-type").count(), 6);
    await tab("status").tap();
    await menu("level").waitFor();
    assert.equal(await menu("board-wisdom").count(), 0);
    assert.equal(await body.locator(".s-dm-attribute").count(), 4);
    // 次のレベルの予告にも能力の説明が付く。開いた画面では予告の説明が全部、送ると伸びた能力の説明が、欠けずに見える。
    const statusArea = await body.boundingBox();
    const inStatusArea = async node => {
      const box = await node.boundingBox();
      return box.y >= statusArea.y && box.y + box.height <= statusArea.y + statusArea.height + 1;
    };
    const forecasts = await body.locator(".s-dm-forecast .s-dm-reward-info > :nth-child(2)").all();
    assert.equal(forecasts.length, 2);
    for (const forecast of forecasts) assert(await inStatusArea(forecast), "予告の能力の説明が見える");
    const note = body.locator(".s-dm-attribute .s-dm-reward-info").first();
    await note.scrollIntoViewIfNeeded();
    assert(await inStatusArea(note), "能力の説明が見える");
    await menu("perks").tap();
    assert.equal(await menu("perks").getAttribute("aria-expanded"), "false");
    await menu("known").tap();
    assert.match(await body.innerText(), /Lv\.3/);
    assert(await body.evaluate(el => el.scrollWidth <= el.clientWidth));
    await pressA(page);
    await page.locator(".dmenu").waitFor({ state: "detached" });
  }, { ...TALL, viewport: { width: 320, height: 568 }, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("menu-rig-equipment", async page => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const s = newGame();
      Object.assign(s, { phase: "daily", chapter: 3, day: 5 });
      s.owned.push("home_rig_set", "stand_stainless", "stand_custom");
      document.body.dataset.screen = "daily";
      void (await import("./js/daily/menu.js")).openMenu({ canSave: () => true });
    });
    const slot = page.locator(t("sheet-menu-slot-rig"));
    const steel = page.locator(t("sheet-opt-stand_stainless"));
    const saved = () => page.evaluate(async () => {
      const { flushPendingSave, peekSave } = await import("./js/core/state.js");
      flushPendingSave();
      return peekSave()?.equip.rig;
    });
    await page.locator(t("sheet-menu-loadout")).tap();
    const change = page.locator(t("sheet-menu-change"));
    const button = await change.boundingBox();
    const panel = await page.locator('.vt-sheet-pane[data-kind="menu"] .rs-body').boundingBox();
    assert(button.y + button.height <= panel.y + panel.height + 1, "台を含む4行でも装備変更ボタンまで見える");
    await change.tap();
    assert.match(await slot.innerText(), /特注台[\s\S]*自動/);
    await slot.tap();
    assert.equal(await page.locator(t("sheet-opt-home_rig_set")).count(), 0, "家専用のミャアは選べない");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await steel.tap();
    assert.match(await page.locator(".vt-loadout-note").innerText(), /吸い出し/);
    const delta = page.locator(".vt-loadout-delta");
    assert.equal(await delta.locator("thead th").textContent(), "家の熟練度経験値");
    assert.deepEqual(await delta.locator("tbody td").allTextContents(), ["9", "7"]);
    const candidate = delta.locator("tbody tr:last-child .vt-meter-fill");
    assert.equal(await candidate.evaluate(node => getComputedStyle(node).animationName), "none", "動き軽減では最終位置でゲージを表示");
    await page.locator(t("sheet-menu-gear-back")).tap();
    assert.match(await slot.innerText(), /特注台[\s\S]*自動/, "見本を開いただけでは装備を変えない");
    await slot.tap();
    await steel.tap();
    await page.locator(t("vt-loadout-ok")).tap();
    assert.match(await slot.innerText(), /ステンレス[\s\S]*装備中/);
    assert.equal(await saved(), "stand_stainless");
    await slot.tap();
    await page.locator(t("sheet-menu-rig-auto")).tap();
    assert.match(await slot.innerText(), /特注台[\s\S]*自動/);
    assert.equal(await saved(), undefined);
    await pressA(page);
    await page.locator(".dmenu").waitFor({ state: "detached" });
  }, { ...TALL, viewport: { width: 320, height: 568 }, pageEntry: entry, pageReadySelector: t("vt-title-new") });

  await check("menu-recipe-return", async page => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const s = newGame();
      Object.assign(s, { phase: "daily", day: 5, ramuneStock: { sugoi_ramune: 2 }, owned: [...s.owned, "gear_hatchet"], flavors: ["double_apple"] });
      document.body.dataset.screen = "daily";
      void (await import("./js/daily/menu.js")).openMenu();
    });
    const chip = id => page.locator(t(`vt-chip-tab-${id}`));
    const control = id => page.locator(t(`sheet-${id}`));
    await control("menu-agenda").waitFor();
    // 表示が落ち着いてから行とタブの位置を測る。
    await page.locator(".vt-sheet-host").evaluate(node => Promise.all(node.getAnimations({ subtree: true })
      .filter(animation => Number.isFinite(animation.effect?.getTiming().iterations)).map(animation => animation.finished)));
    const tabs = await Promise.all(["agenda", "people", "items", "status"].map(id => chip(id).boundingBox()));
    assert(tabs.every((r, i) => r.width >= 44 && r.height >= 44 && r.y === tabs[0].y &&
      (i === 0 || r.x >= tabs[i - 1].x + tabs[i - 1].width - 1)));
    await chip("items").tap();
    for (const group of ["shisha", "consumables", "tools", "recipes"]) {
      const row = control(`menu-group-${group}`);
      assert.equal(await row.getAttribute("aria-expanded"), "false");
      const r = await row.boundingBox();
      assert(r.height >= 44 && r.y + r.height <= (await chip("config").boundingBox()).y);
    }
    await control("menu-group-shisha").tap();
    await control("menu-equipment-types").tap();
    await control("menu-group-recipes").tap();
    await control("sample-leaf-double_apple").tap();
    const recipe = control("recipe-sumi_basic");
    await recipe.scrollIntoViewIfNeeded();
    const body = page.locator('.vt-sheet-pane[data-kind="menu"] .rs-body');
    const scroll = await body.evaluate(n => n.scrollTop);
    assert(scroll > 0);
    await recipe.tap();
    await control("recipe-detail").waitFor();
    assert.equal(await body.evaluate(n => n.scrollTop), 0);
    await chip("config").tap();
    await control("cfg-close").tap();
    await control("recipe-detail").waitFor();
    await control("recipe-back").tap();
    await recipe.waitFor();
    assert.equal(await control("menu-group-recipes").getAttribute("aria-expanded"), "true");
    assert(Math.abs((await body.evaluate(n => n.scrollTop)) - scroll) <= 2);
    await page.locator(t("vt-a")).tap();
    await page.locator(".dmenu").waitFor({ state: "detached" });
  }, { ...TALL, viewport: { width: 320, height: 568 }, pageEntry: entry });

  await check("festa-owner-and-event-on-map", async page => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { chooseSpot } = await import("./js/daily/map.js");
      const { chapterFourDubaiDefinition } = await import("./js/chapters/ch4-dubai-daily.js");
      const { CH4_PROLOGUE } = await import("./js/chapters/ch4-progress.js");
      const s = newGame();
      Object.assign(s, { chapter: 4, day: 50, slot: 1, phase: "daily", money: 42000 });
      Object.assign(s.flags, { _vertical_map_tutorial_done: true, _award_tutorial: 4, _ch2_region: "dubai",
        _ch4: { part: "free", stage: CH4_PROLOGUE.length, titleSeen: true, firstDay: 1,
          day: 5, startDay: 46, read: {}, resolution: 0, attempts: 0, routeVersion: 2 } });
      s.met.da_silva = true;
      void chooseSpot(chapterFourDubaiDefinition({}).mapOptions());
    });
    await openMapList(page);
    await page.locator(t("vt-row-ch4_dubai_festa")).tap();
    const card = page.locator(t("vt-dest"));
    const owner = card.locator(".vt-person-name b");
    assert.equal(await owner.textContent(), "ダ・シルヴァ太陽");
    assert.equal(await card.locator(".vt-perk").textContent(), "料金6,000円");
    const fragments = await owner.evaluate(async el => {
      await document.fonts.ready;
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].map(rect => rect.toJSON());
    });
    const price = await card.locator(".vt-perk").boundingBox();
    assert(fragments.length && Math.max(...fragments.map(r => r.top)) < Math.min(...fragments.map(r => r.bottom))
      && fragments.every(r => r.right < price.x), "all glyphs share one line and stay clear of the price");
    const meeting = page.locator('.vt-pin[data-spot="ch4_dubai_camel"] .vt-pin-sign.facility');
    assert.equal(await page.locator('[data-test="pin-ch4_dubai_camel"]').getAttribute("data-destination-type"), "meeting");
    const doorstep = meeting.locator('[data-facility="fookah_storefront"] img');
    await doorstep.evaluate(image => image.decode());
    assert.equal(await doorstep.evaluate(image => image.naturalWidth), 384);
    const dragon = page.locator('.vt-pin[data-spot="ch4_dubai_longlong"] .vt-pin-sign.logo img');
    await dragon.evaluate(image => image.decode());
    assert.match(await dragon.getAttribute("src"), /\/ch4-longlong\.webp$/);
    const pin = page.locator('.vt-pin[data-spot="ch4_dubai_festa"]');
    const [face, badge, logo] = await pin.evaluate(node => [".vt-pin-faces", ".vt-pin-badge.event", ".vt-pin-art"]
      .map(selector => node.querySelector(selector).getBoundingClientRect().toJSON()));
    assert(badge.x >= face.x + face.width && badge.y < face.y + face.height && badge.y + badge.height <= logo.y,
      "the event badge is beside the owner above the logo");
    const margins = await pin.locator(".vt-pin-sign.logo").evaluate(async sign => {
      const image = sign.querySelector("img");
      await image.decode();
      const plate = sign.getBoundingClientRect(), art = image.getBoundingClientRect();
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(plate.width); canvas.height = Math.round(plate.height);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, art.left - plate.left, art.top - plate.top, art.width, art.height);
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      let left = canvas.width, top = canvas.height, right = 0, bottom = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] < 32) continue;
        const p = (i - 3) / 4, x = p % canvas.width, y = Math.floor(p / canvas.width);
        left = Math.min(left, x); right = Math.max(right, x + 1);
        top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
      }
      return [left / canvas.width, 1 - right / canvas.width, top / canvas.height, 1 - bottom / canvas.height];
    });
    assert(margins.every(m => m > .02 && m < .15), `FESTA's visible artwork has a small margin on all sides: ${margins}`);
    const assertSameSignSize = async () => {
      const sizes = await page.locator(".vt-pin-sign.logo").evaluateAll(signs => signs.map(sign => {
        const { width, height } = sign.getBoundingClientRect();
        return { width, height };
      }));
      assert(sizes.length >= 3, "compare FESTA with the other Dubai shops");
      const [first] = sizes;
      assert(first.height > 0 && Math.abs(first.width / first.height - 116 / 76) < .01);
      assert(sizes.every(s => Math.abs(s.width - first.width) < .1 && Math.abs(s.height - first.height) < .1),
        "selected and unselected shop signs use identical windows");
    };
    await assertSameSignSize();
    await page.locator(t("vt-chip-wide")).tap();
    await page.locator(".vt-map.overview").waitFor();
    await assertSameSignSize();
    await openMapList(page);
    await page.locator(t("vt-row-ch4_dubai_camel")).tap();
    assert.match(await card.locator(".vt-facility-thumb > span").evaluate(el => getComputedStyle(el).backgroundImage), /map-facilities-fookah-storefront/);
    assert.match(await page.locator(t("vt-map-name")).innerText(), /待ち合わせ/);
  }, { ...TALL, pageEntry: entry });

  await check("first-shop-errand-shows-lemon-plus-without-scrolling", async page => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { openShop } = await import("./js/daily/shop.js");
      newGame();
      (await import("./js/vn/engine.js")).vnTest.turbo = true;
      void openShop({ errand: "lemon", expense: true, expenseFlag: "_errand_lemon_expensed" });
    });
    const plus = page.locator(t("sheet-buy-lemon"));
    await plus.waitFor({ timeout: 60000 });
    await page.waitForFunction(() => document.querySelector('[data-test="vt-sheet-host"]')?.getAnimations().length === 0);
    async function assertLemonFits({ wholeCard = false } = {}) {
      const layout = await plus.evaluate(button => {
        const bounds = button.getBoundingClientRect();
        const list = button.closest(".rs-body");
        const body = list.getBoundingClientRect();
        const card = button.closest(".s-shop-row").getBoundingClientRect();
        const checkout = list.nextElementSibling.getBoundingClientRect();
        const style = getComputedStyle(button);
        const outline = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
        return { top: body.top, bottom: Math.min(body.bottom, checkout.top), cardTop: card.top, cardBottom: card.bottom,
          highlightTop: bounds.top - outline, highlightBottom: bounds.bottom + outline, scroll: list.scrollTop };
      });
      assert.equal(layout.scroll, 0);
      if (wholeCard) {
        assert(layout.cardTop >= layout.top && layout.cardBottom <= layout.bottom, `the first product card is fully visible ${JSON.stringify(layout)}`);
      }
      assert(layout.highlightTop >= layout.top && layout.highlightBottom <= layout.bottom, `the gold outline fits above checkout ${JSON.stringify(layout)}`);
    }
    assert.equal(await plus.getAttribute("data-errand-target"), "true");
    await assertLemonFits({ wholeCard: true });
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/4425-lemon-plus-844.png` });
    await page.setViewportSize(SHORT.viewport);
    await assertLemonFits();
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/4425-lemon-plus-664.png` });
    const button = await plus.boundingBox();
    await page.touchscreen.tap(button.x + button.width / 2, button.y + button.height - 4);
    await page.locator(t("sheet-quantity-lemon")).filter({ hasText: /^1$/ }).waitFor();
    await page.locator(t("sheet-shop-checkout")).tap();
    const receipt = page.locator(".vt-receipt");
    await receipt.locator('[data-product-art="lemon"]').waitFor();
    assert.match(await receipt.locator("b").textContent(), /レモン ×1/);
    assert.equal(await receipt.locator(".vt-done").textContent(), "達成");
    assert.equal(await receipt.evaluate(node => getComputedStyle(node).pointerEvents), "none", "受け取りの帯はタップを奪わない");
    assert.deepEqual(await page.evaluate(() => {
      const { money, flavorStock, flags } = window.__remake.state;
      return { money, stock: flavorStock.lemon, expensed: flags._errand_lemon_expensed };
    }), { money: 30000, stock: 50, expensed: true });
  }, { ...TALL, pageEntry: entry });

  // #4801: 1階の売り場は十字キーの段を出さず画面いっぱい（data-layout="full"）。売り場の札（フレーバー・機材・くじ・売却）は写しの見出しの下に出る。
  // 商品はパッケージの絵を上に載せた札の2列（390×844 で2段＝4品が開いてすぐ全部見える）。フレーバーの種類の札は1段。
  // 所持の札は持っている葉だけ絵の隅に出す。背景の絵で描くハガルの説明も、絵つきのシート（売り場と同じ色）で開き、閉じると売り場へ戻る
  await check("shop-counter-grid-4801", async page => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { openShop, addFlavorStock } = await import("./js/daily/shop.js");
      const s = newGame();
      Object.assign(s, { phase: "daily", chapter: 1, day: 5, slot: 0, money: 30000 });
      addFlavorStock("mint", 50);
      void openShop({ direct: true });
    });
    await page.locator(t("sheet-buy-mint")).waitFor({ timeout: 60000 });
    await page.waitForFunction(() => document.querySelector('[data-test="vt-sheet-host"]')?.getAnimations().length === 0);
    const shell = () => page.evaluate(() => { const root = document.querySelector(".vt-shell"); return { layout: root.dataset.layout, sheet: root.dataset.sheet }; });
    assert.deepEqual(await shell(), { layout: "full", sheet: "shop" }, "the sales floor fills the screen");
    assert.equal(await page.locator(t("vt-dpad")).isVisible(), false, "no d-pad row under the sales floor");
    assert.deepEqual(await page.locator(".vt-sheet-pane .rs-head .s-shop-tab").allInnerTexts(), ["フレーバー", "機材", "シーシャくじ", "売却"]);
    assert.equal(await page.locator(t("sheet-shop-tab-flavor")).getAttribute("aria-pressed"), "true");
    const grid = await page.evaluate(() => {
      const body = document.querySelector(".vt-sheet-pane .rs-body"), view = body.getBoundingClientRect();
      const cards = [...body.querySelectorAll(":scope > .s-shop-row.s-product")].map(card => {
        const box = card.getBoundingClientRect(), art = card.querySelector(".s-shop-product-art > img")?.getBoundingClientRect();
        return { left: Math.round(box.left), top: box.top, bottom: box.bottom, art: art ? Math.round(Math.min(art.width, art.height)) : 0 };
      });
      return {
        columns: new Set(cards.map(card => card.left)).size,
        visible: cards.filter(card => card.top >= view.top - 1 && card.bottom <= view.bottom + 1).length,
        smallestArt: Math.min(...cards.map(card => card.art)),
        filterRows: new Set([...document.querySelectorAll(".vt-sheet-pane .s-shop-filter")].map(button => Math.round(button.getBoundingClientRect().top))).size,
        overflow: body.scrollWidth - body.clientWidth,
        badges: [...body.querySelectorAll(":scope > .s-shop-row.s-product")].filter(card => card.querySelector(":scope > .s-shop-stock")?.getClientRects().length)
          .map(card => card.querySelector(".s-shop-product")?.dataset.test),
      };
    });
    assert.equal(grid.columns, 2, `products are laid out in two columns ${JSON.stringify(grid)}`);
    assert(grid.visible >= 4, `two rows of products are fully visible on 390x844 ${JSON.stringify(grid)}`);
    assert(grid.smallestArt >= 60, `each card shows the package art large ${JSON.stringify(grid)}`);
    assert.equal(grid.filterRows, 1, "the flavor kinds stay on one row");
    assert(grid.overflow <= 1, "no sideways overflow");
    assert.deepEqual(grid.badges, ["sheet-detail-mint"], "only owned flavors show the stock badge");
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/4801-shop-grid-844.png` });
    // 「＋」でかごに入れると、札は選んだ見た目になり「− 数 ＋」の段に変わる（払うのは下の購入ボタン）
    await page.locator(t("sheet-buy-mint")).tap();
    await page.locator(t("sheet-quantity-mint")).filter({ hasText: /^1$/ }).waitFor();
    assert.equal(await page.locator(t("sheet-minus-mint")).isVisible(), true);
    assert.equal(await page.evaluate(() => window.__remake.state.money), 30000, "adding to the cart does not pay");
    const summary = page.locator(t("sheet-shop-summary"));
    assert.deepEqual(await summary.locator(":scope > *").allTextContents(), ["合計", "¥1,700"]);
    for (const viewport of [TALL.viewport, SHORT.viewport]) {
      await page.setViewportSize(viewport);
      const buttons = await page.locator(".vt-sheet-pane .rs-foot > button").evaluateAll(nodes => nodes.map(node => {
        const { left, right, top, bottom, height } = node.getBoundingClientRect();
        return { left, right, top, bottom, height };
      }));
      assert.equal(buttons.length, 3);
      assert(buttons.every((b, i) => Math.abs(b.top - buttons[0].top) <= 1 && b.height >= 44 && b.height <= 45
        && b.bottom <= viewport.height && b.right <= viewport.width && (!i || b.left >= buttons[i - 1].right)),
      `退出・合計・購入が1段に収まる ${JSON.stringify(buttons)}`);
    }
    await page.setViewportSize(TALL.viewport);
    // 機材の札 → 背景の絵で描くハガルの説明は、絵つきのシートで開く
    await page.locator(t("sheet-shop-tab-equip")).tap();
    await page.locator(t("sheet-detail-hagal_80beat")).tap();
    await page.locator(t("sheet-shop-detail-close")).waitFor();
    assert.equal(await scene(page), "sheet");
    assert.deepEqual(await shell(), { layout: "full", sheet: "modal" });
    const art = await page.locator(".vt-sheet-pane .s-shop-detail > .s-shop-product-art").boundingBox();
    assert(art && art.width >= 80 && art.height >= 80, `the detail shows the product art ${JSON.stringify(art)}`);
    assert.equal(await page.locator('.vt-sheet-host[data-tone="shop"]').count(), 1, "the detail uses the shop colors");
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/4801-shop-detail-844.png` });
    await page.locator(t("sheet-shop-detail-close")).tap();
    await page.locator(t("sheet-shop-tab-equip")).and(page.locator('[aria-pressed="true"]')).waitFor();
    assert.deepEqual(await shell(), { layout: "full", sheet: "shop" });
  }, { ...TALL, pageEntry: entry });

  await check("shop-scroll-cues-follow-both-axes", async page => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      Object.assign(newGame(), { phase: "daily", chapter: 1, day: 5, slot: 0, money: 30000 });
      const { openShop } = await import("./js/daily/shop.js");
      void openShop({ direct: true });
    });
    const goods = page.locator(".vt-sheet-pane .rs-body");
    const kinds = page.locator(".s-shop-filters");
    const cue = dir => page.locator(`.vt-scroll-cue[data-${dir}]`);
    await page.locator(t("sheet-buy-mint")).waitFor({ timeout: 60000 });
    await cue("down").waitFor();
    await cue("right").waitFor();
    assert.equal(await cue("up").count(), 0);
    assert.equal(await cue("left").count(), 0);

    const thumbTop = () => cue("down").locator(".vt-scroll-rail").evaluate(rail => parseFloat(getComputedStyle(rail, "::after").top));
    const start = await thumbTop();
    await goods.evaluate(node => { node.scrollTop = (node.scrollHeight - node.clientHeight) / 2; });
    await kinds.evaluate(node => { node.scrollLeft = (node.scrollWidth - node.clientWidth) / 2; });
    await cue("up").and(cue("down")).waitFor();
    await cue("left").and(cue("right")).waitFor();
    assert(await thumbTop() > start, "the thumb follows the product list");

    await goods.evaluate(node => { node.scrollTop = node.scrollHeight; });
    await kinds.evaluate(node => { node.scrollLeft = node.scrollWidth; });
    await cue("down").waitFor({ state: "detached" });
    await cue("right").waitFor({ state: "detached" });
    assert(await cue("up").isVisible());
    assert(await cue("left").isVisible());

    // 4属性の絞り込み（#5336）。第1章の店でいちばん少ない属性でも3品あり、664pxの高さでは収まらないので、
    // 標準の844pxで見る。「リラックス」の4品は1画面に収まり、縦のスクロール表示が消える。ラベンダーもほかの葉と同じ1箱¥1,700。
    await page.setViewportSize(TALL.viewport);
    await kinds.getByText("リラックス", { exact: true }).tap();
    await page.waitForFunction(() => {
      const list = document.querySelector(".vt-sheet-pane .rs-body");
      return list.scrollHeight <= list.clientHeight + 1;
    });
    await cue("up").or(cue("down")).waitFor({ state: "detached" });
    assert.equal(await page.locator(t("sheet-buy-mint")).count(), 0, "the filter hides the other families");
    await page.locator(t("sheet-buy-lavender")).tap();
    await page.locator(t("sheet-shop-summary")).filter({ hasText: "¥1,700" }).waitFor();
  }, { ...SHORT, pageEntry: entry });

  await check("scroll-cues-follow-the-front-dialog", async page => {
    await page.locator(t("vt-title-config")).tap();
    const settings = page.locator(".vt-sheet-pane .rs-body");
    const layer = ".vt-scroll-cues";
    await page.locator(`body > ${layer} [data-down]`).waitFor();
    await settings.evaluate(list => { list.scrollTop = list.scrollHeight; });
    await page.locator(`body > ${layer} [data-up]:not([data-down])`).waitFor();

    // 東京で既に訪ねた場所が並ぶ、ブラウザ最前面の地図を開く。
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { CH3_INTRO_SCENES } = await import("./js/chapters/ch3-scenes.js");
      const { withMinigameStyles } = await import("./js/minigames/minigame-styles.js");
      await withMinigameStyles("ch3");
      const { openChapterThreeMap } = await import("./js/chapters/ch3-map.js");
      const game = newGame();
      game.chapter = 3;
      game.flags._ch3_intro = { stage: CH3_INTRO_SCENES.length };
      void openChapterThreeMap(game, CH3_INTRO_SCENES);
    });
    const dialog = page.locator(t("ch3-map"));
    await dialog.locator(`${layer} [data-down]`).waitFor();
    assert.equal(await page.locator(`body > ${layer}`).count(), 0);
    assert.equal(await dialog.locator(layer).getAttribute("aria-hidden"), "true");
    const list = dialog.locator(".ch3-map-sidebar");
    await list.evaluate(node => { node.scrollTop = node.scrollHeight; });
    await dialog.locator(`${layer} [data-up]:not([data-down])`).waitFor();
    await dialog.locator(t("ch3-map-close")).tap();
    await settings.waitFor();
    await page.waitForFunction(() => {
      const list = document.querySelector(".vt-sheet-pane .rs-body");
      const hint = document.querySelector("body > .vt-scroll-cues .vt-scroll-cue");
      return list && hint && hint.hasAttribute("data-up") === (list.scrollTop > 1) &&
        hint.hasAttribute("data-down") === (list.scrollTop < list.scrollHeight - list.clientHeight - 1);
    });
  }, { ...SHORT, pageEntry: entry });

  await check("scroll-cues-in-the-portrait-studio", async page => {
    await page.evaluate(async () => {
      const { purikuraKey } = await import("./js/core/purikura-data.js");
      const { openPurikuraStudio } = await import("./js/daily/purikura-studio.js");
      void openPurikuraStudio({ photo: purikuraKey("cg_purikura_ageha_gyarupi") });
    });
    await page.locator(t("pks-start")).tap();
    await page.locator(t("pks-shoot")).tap();
    const tools = page.locator("#vt-motion .pks-tool-panels");
    const hints = page.locator(".vt-scroll-cues.over-motion");
    await page.locator(t("pks-tab-stamp")).tap();
    await hints.locator("[data-down]").waitFor();
    await tools.evaluate(panel => { panel.scrollTop = panel.scrollHeight; });
    await hints.locator("[data-up]:not([data-down])").waitFor();
    // 台を持っていない時、このタブの選択肢は短い画面にも収まる。
    await page.locator(t("pks-tab-rig")).tap();
    await hints.locator(".vt-scroll-cue").waitFor({ state: "detached" });
  }, { ...SHORT, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  // GCH18〜GCH24: くじタブはソシャゲのガチャ画面。バナー（PICK UP・名前・値段 → S賞＝大当たりの絵と帯 → 玉の残り）→ 当たる物（賞ごとに1行）→ 回数と引くボタン。
  // 390×844 では、スクロールしないで全部見える（2026-12-03 オーナー「スクロールしなくて一画面でわかるように」）。
  // 中身がいちばん多い第5章の限定台くじ（S賞3種・くじ券あり・券とお金のボタンが2つ）で確かめる。回数は − ＋ で選び、くじ券で3連を引く
  // （くじ券は1枚500円分なので、1回20,000円の限定台くじは1回40枚）。
  await check("kuji-tab-gacha-banner-fits-one-screen", async page => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { openShop } = await import("./js/daily/shop.js");
      const s = newGame();
      Object.assign(s, { phase: "daily", chapter: 5, day: 5, slot: 0, money: 300000, kujiTickets: 120 });
      s.flags._kuji_seen = true;
      void openShop({ direct: true });
    });
    const tab = page.locator(t("sheet-shop-tab-kuji"));
    await tab.waitFor({ timeout: 60000 });
    await page.waitForFunction(() => document.querySelector('[data-test="vt-sheet-host"]')?.getAnimations().length === 0);
    await tab.tap();
    const draw = page.locator(t("sheet-kuji-g20000"));
    const ticket = page.locator(t("sheet-kuji-g20000-ticket"));
    const count = page.locator(t("sheet-kuji-g20000-count"));
    await draw.waitFor();
    const row = page.locator(".vt-sheet-pane .s-kuji-row");
    assert.match(await row.innerText(), /限定台くじ[\s\S]*1回 ¥20,000[\s\S]*大当たり[\s\S]*S賞[\s\S]*くじ限定の台 3種[\s\S]*残り 3\/3[\s\S]*玉の残り\s*30\/30/);
    // 抽選器の絵とは別に、S賞の実物を売り場と明細で同じ順に見せる。
    const poster = row.locator(".s-kuji-poster img");
    await page.waitForFunction(() => [...document.querySelectorAll(".s-kuji-hero img")].every(img => img.complete && img.naturalWidth));
    assert.deepEqual(await poster.evaluateAll(images => images.map(img => img.src.split("/").pop())), ["lottery-logo.svg", "lottery-drum.svg"]);
    const featured = row.locator(".s-kuji-showpiece .rs-crop");
    assert.equal(await featured.count(), 3);
    const productImages = await featured.locator("img").evaluateAll(images => images.map(img => img.src));
    assert.equal(productImages.length, 3);
    for (const product of await featured.all()) {
      const bounds = await product.boundingBox();
      assert(bounds && bounds.height >= 100, "限定台3種をそれぞれ大きく展示する");
    }
    assert.equal(await row.locator(".s-kuji-orbit .s-kuji-ball").count(), 4);
    // 当たる物: A・B・C賞とラストワン賞。ラストワン賞は括弧の説明なしの短い一行
    assert.deepEqual(await row.locator(".s-kuji-prize .s-kuji-prize-rank").allInnerTexts(), ["A賞", "B賞", "C賞", "ラストワン賞"]);
    assert.equal(await row.locator(".s-kuji-prize.s-rank-LAST .s-kuji-prize-names").innerText(), "最後の1玉を引いた人にもう1つ");
    // 回数: 最初は持っているくじ券で引ける回数（120枚で3連）。券の札（枚数だけ）とボタン2つ
    assert.equal(await count.innerText(), "3連");
    assert.equal((await page.locator(t("sheet-kuji-pass-g20000")).innerText()).replace(/\s+/g, ""), "くじ券120枚");
    assert.deepEqual(await page.locator(".vt-sheet-pane .s-kuji-draws .rs-btn").allInnerTexts().then(all => all.map(s => s.replace(/\s+/g, ""))),
      ["くじ券で3連120枚使う", "3連引く¥60,000"]);
    const layout = () => page.evaluate(() => {
      const body = document.querySelector(".vt-sheet-pane .rs-body");
      const view = body.getBoundingClientRect();
      const box = sel => { const r = document.querySelector(`.vt-sheet-pane ${sel}`).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; };
      const smallest = Math.min(...[...document.querySelectorAll(".vt-sheet-pane .s-kuji-row *")]
        .filter(n => n.childElementCount === 0 && n.textContent.trim() && n.getBoundingClientRect().width > 0)
        .map(n => parseFloat(getComputedStyle(n).fontSize)));
      return { view: { top: view.top, bottom: view.bottom, left: view.left, right: view.right }, scroll: body.scrollHeight - body.clientHeight,
        overflow: body.scrollWidth - body.clientWidth, smallest,
        head: box(".s-kuji-banner-head"), hero: box(".s-kuji-hero"), ribbon: box(".s-kuji-top-prize"), last: box(".s-kuji-prize:last-child"), count: box(".s-kuji-count"), draws: box(".s-kuji-draws") };
    });
    const inside = (part, view) => part.top >= view.top - 1 && part.bottom <= view.bottom + 1 && part.left >= view.left - 1 && part.right <= view.right + 1;
    const at = await layout();
    assert(at.overflow <= 1, `くじタブが横にはみ出さない ${JSON.stringify(at)}`);
    assert(at.scroll <= 1, `スクロールしないで一画面に収まる ${JSON.stringify(at)}`);
    assert(at.smallest >= 10.5, `くじタブの一番小さい字は10.5px以上 ${at.smallest}`);
    for (const part of ["head", "hero", "ribbon", "last", "count", "draws"]) assert(inside(at[part], at.view), `${part} は開いてすぐ見える ${JSON.stringify(at)}`);
    // 抽選器の絵は帯の上に見える（帯は絵の下の余白に重ねるだけ）。当たる物の行の後ろに、回数と引くボタンが重ならない
    assert(at.hero.bottom - at.ribbon.top <= 15, `S賞の帯が絵に深く重ならない ${JSON.stringify(at)}`);
    assert(at.last.bottom <= at.count.top + 1, `ラストワン賞の行が回数の段に隠れない ${JSON.stringify(at)}`);
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/gch-kuji-844.png` });
    // 回数を − で減らして ＋ で戻す（写しのボタンが元のボタンを押す）
    await page.locator(t("sheet-kuji-g20000-less")).tap();
    await page.locator(t("sheet-kuji-g20000-count")).filter({ hasText: "2連" }).waitFor();
    await page.locator(t("sheet-kuji-g20000-more")).tap();
    await page.locator(t("sheet-kuji-g20000-count")).filter({ hasText: "3連" }).waitFor();
    // 低い画面（664px）でも、回数と引くボタンは下端に貼りついて見える
    await page.setViewportSize(SHORT.viewport);
    await page.locator(".vt-sheet-pane .rs-body").evaluate(body => { body.scrollTop = 0; });
    const low = await layout();
    for (const part of ["count", "draws"]) assert(inside(low[part], low.view), `${part} は低い画面でも開いてすぐ見える ${JSON.stringify(low)}`);
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/gch-kuji-664.png` });
    await page.setViewportSize(TALL.viewport);
    // A賞のHMD2種とB賞にはくじ券20枚、A賞の炭には30枚が付く。
    await page.locator(t("sheet-kuji-g20000-lineup-A")).tap();
    const catalog = page.locator(".vt-sheet-pane .s-kuji-catalog");
    const items = catalog.locator(".s-kuji-catalog-item");
    const bonus = "くじ券20枚付き";
    await items.filter({ hasText: "天空ファンネル" }).waitFor();
    assert.equal(await items.filter({ hasText: bonus }).count(), 2);
    assert.equal(await items.filter({ hasText: "くじ券30枚付き" }).count(), 2);
    for (const name of ["ロートスプラスHMD", "紅炎アマバースト"]) {
      assert((await items.filter({ hasText: name }).innerText()).includes(bonus), `${name}に${bonus}`);
    }
    for (const name of ["フラット炭PRO（3箱）", "キューブ炭PRO（3箱）"]) {
      assert.match(await items.filter({ hasText: name }).innerText(), /くじ券30枚付き/);
    }
    await page.locator(t("sheet-kuji-catalog-B")).tap();
    const bundle = items.filter({ hasText: "南国リゾート 5種セット（各60g）" });
    await bundle.waitFor();
    assert.equal(await items.filter({ hasText: bonus }).count(), 3);
    assert((await bundle.innerText()).includes(bonus), "B賞のセットにもくじ券20枚付き");
    for (const [rank, name] of [["C", /^バニラ/], ["S", "MELTY PUFF柄の特注台"]]) {
      await page.locator(t(`sheet-kuji-catalog-${rank}`)).tap();
      await items.locator(".s-kuji-catalog-name").filter({ hasText: name }).waitFor();
      assert.equal(await items.filter({ hasText: /くじ券\d+枚付き/ }).count(), 0, `${rank}賞にくじ券は付かない`);
    }
    assert.equal(await items.locator(".s-kuji-lineup-art img").count(), 3, "S賞の台3種を明細に並べる");
    assert.deepEqual(await items.locator(".s-kuji-lineup-art img").evaluateAll(images => images.map(img => img.src)), productImages);
    assert.deepEqual(await items.locator(".s-kuji-catalog-name").allInnerTexts(), ["MELTY PUFF柄の特注台", "橙須限定色の特注台", "名入れの特注台（逢縁）"]);
    await page.locator(t("sheet-kuji-lineup-close")).tap();
    // 先頭3玉を紅炎・B賞・C賞に揃える。3連の支払いは120枚、特典は20枚が2口。
    await page.evaluate(() => {
      const box = window.__remake.state.kuji.g20000;
      const firstB = box.prizes.find(p => p.rank === "B");
      const priority = box.prizes.map(p => p.equipId === "flare_amaburst" ? 0 : p === firstB ? 1 : p.flavorId === "vanilla" ? 2 : 3);
      box.order.sort((a, b) => priority[a] - priority[b]);
    });
    await ticket.tap();
    await page.waitForFunction(() => window.__remake.state.kuji.g20000.drawn === 3);
    assert.equal(await page.evaluate(() => window.__remake.state.kujiTickets), 40);
    assert.deepEqual(await page.evaluate(() => window.__remake.state.ramuneStock), {}, "限定台くじのバニラにラムネを付けない");
    assert.equal(await page.evaluate(() => window.__remake.state.money), 300000);
  }, { ...TALL, pageEntry: entry, reducedMotion: "reduce" });

  // くじ券（アワードの報酬・Dr.fookah の買い物のサービスなど）を持っている時は、ほかのくじでも回数の段に券の札（枚数だけ）と「くじ券で◯連」。
  // 最初の回数は券で引ける回数（本店の500円のくじは1枚で1回・GCH25）。券のボタンが増えても、第1章の本店のくじは一画面に収まる。
  await check("kuji-ticket-fits-one-screen", async page => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { openShop } = await import("./js/daily/shop.js");
      const s = newGame();
      Object.assign(s, { phase: "daily", chapter: 1, day: 5, slot: 0, money: 50000, kujiTickets: 6 });
      s.flags._kuji_seen = true;
      void openShop({ direct: true });
    });
    const tab = page.locator(t("sheet-shop-tab-kuji"));
    await tab.waitFor({ timeout: 60000 });
    await page.waitForFunction(() => document.querySelector('[data-test="vt-sheet-host"]')?.getAnimations().length === 0);
    await tab.tap();
    const ticket = page.locator(t("sheet-kuji-g1000-ticket"));
    await ticket.waitFor();
    const stand = page.locator(".vt-sheet-pane .s-kuji-showpiece .rs-crop");
    await stand.locator("img").waitFor();
    assert((await stand.boundingBox()).height >= 150, "通常くじもS賞の全体を大きく展示する");
    assert.equal((await page.locator(t("sheet-kuji-pass-g1000")).innerText()).replace(/\s+/g, ""), "くじ券6枚", "券は枚数だけ（説明は書かない）");
    assert.equal(await page.locator(t("sheet-kuji-g1000-count")).innerText(), "6連", "最初の回数は券の枚数");
    assert.match(await ticket.innerText(), /くじ券で6連\s*6枚使う/);
    const fit = await page.evaluate(() => {
      const body = document.querySelector(".vt-sheet-pane .rs-body"), view = body.getBoundingClientRect();
      const out = [".s-kuji-hero", ".s-kuji-top-prize", ".s-kuji-box", ".s-kuji-prize:last-child", ".s-kuji-count", ".s-kuji-draws"].filter(sel => {
        const r = document.querySelector(`.vt-sheet-pane ${sel}`).getBoundingClientRect();
        return !(r.top >= view.top - 1 && r.bottom <= view.bottom + 1);
      });
      return { scroll: body.scrollHeight - body.clientHeight, out };
    });
    assert.deepEqual(fit, { scroll: 0, out: [] }, "S賞・玉の残り・当たる物・回数・引くボタンがスクロールなしで見える");
    await ticket.tap();
    await page.waitForFunction(() => window.__remake.state.kujiTickets === 0);
    assert.equal(await page.evaluate(() => window.__remake.state.money), 50000, "くじ券で引くとお金は使わない");
    assert.equal(await page.evaluate(() => window.__remake.state.kuji.g1000.drawn), 6, "6枚で6連");
  }, { ...TALL, pageEntry: entry, reducedMotion: "reduce" });

  await check("chapter-one-fullscreen-interludes-return-to-map", async (page) => {
    await setupDaily(page);
    const padBox = await page.locator(t("vt-dpad")).boundingBox();
    const oldSpot = { x: padBox.x + padBox.width / 2, y: padBox.y + padBox.height / 2 };
    await page.evaluate(async () => {
      const ui = await import("./js/core/ui.js");
      const { playEntrance } = await import("./js/chapters/tournament-entrance.js");
      window.sequence = (async () => {
        await ui.dayCard("DAY 14", "大会当日", { ms: 3200 });
        await playEntrance(1, { auto: false });
        await ui.roundCut("ROUND 1", "準備");
      })();
    });
    const date = page.locator(".day-card.show");
    await date.waitFor();
    await waitScene(page, "interlude");
    assert.equal(await page.locator(t("vt-dpad")).boundingBox(), null);
    assert.equal(await page.locator(t("vt-a")).boundingBox(), null);
    assert(await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest("#fx, #vt-motion"), oldSpot));
    await page.touchscreen.tap(oldSpot.x, oldSpot.y);
    assert(await date.isVisible());
    const originalDate = await date.elementHandle();
    await page.setViewportSize(WIDE.viewport);
    // 縦専用では横持ちの案内中も日付を縦の演出層に保つ。戻す時にも同じカードを使う。
    await page.locator("#rotate-hint").waitFor();
    await page.locator("#vt-motion > .day-card").waitFor();
    assert(await originalDate.evaluate(node => node === document.querySelector("#vt-motion > .day-card")));
    await page.setViewportSize(SHORT.viewport);
    await waitScene(page, "interlude");
    assert(await originalDate.evaluate(node => node === document.querySelector(".day-card")));
    for (const [i, name] of ["なる", "アダム", "みんと", "はじめ"].entries()) {
      const card = page.locator(".ent-card.in").filter({ has: page.locator(".ent-name", { hasText: name }) });
      await card.waitFor();
      const folio = String(i + 1).padStart(2, "0");
      assert.equal(await card.locator(".ent-tag").textContent(), `エントリーナンバー${folio}`);
      await card.locator(".ent-tag.printed > img").waitFor();
      assert.equal(await card.locator(".ent-number.printed > img").getAttribute("src"), `img/ui/tournament-show/entry-number-${folio}.webp`);
      assert.equal(await card.locator(".ent-name").textContent(), name);
      const id = ["naru", "adam", "minto", "hajime"][i];
      for (const [selector, stem] of [[".ent-portrait", id], [".ent-backdrop", "bg_" + id]]) {
        const image = card.locator(selector);
        assert((await image.getAttribute("src")).includes(`/character_intros/graphic/${stem}.webp`));
        assert(await image.evaluate(img => img.complete && img.naturalWidth > 0));
      }
      assert.equal(await card.locator(".ent-speaker").textContent(), "はじめ");
      const ordered = await card.evaluate(node => {
        const box = selector => node.querySelector(selector).getBoundingClientRect();
        return box(".ent-ring").bottom <= box(".ent-name").top + 1 &&
          box(".ent-name").bottom <= box(".ent-speaker").top &&
          box(".ent-speaker").bottom <= box(".ent-note span").top + 1;
      });
      assert(ordered, `${name}: ring name, entrant and speaker occupy separate lines`);
    }
    await page.locator(".round-cut.show").waitFor();
    assert.equal(await scene(page), "interlude");
    await page.evaluate(() => window.sequence);
    await waitScene(page, "map");
    assert.deepEqual(await page.locator(t("vt-dpad")).boundingBox(), padBox);
    await openMapList(page);
    await page.locator(t("vt-row-minto")).waitFor();
  }, { ...SHORT, pageEntry: entry });

  await check("national-entrant-title-on-portrait-poster", async (page) => {
    await setupDaily(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const { ENTRANCE_CARDS, playEntrance } = await import("./js/chapters/tournament-entrance.js");
      state.chapter = 3;
      window.sequence = playEntrance([ENTRANCE_CARDS[3].at(-1)], { auto: false });
    });
    await waitScene(page, "interlude");
    const card = page.locator(".ent-card.in");
    assert.equal(await card.locator(".ent-ring").innerText(), "A県を背負う職人");
    const name = await card.locator(".ent-name").boundingBox();
    const portrait = await card.locator(".ent-portrait").boundingBox();
    assert(portrait.y < name.y && portrait.width > SHORT.viewport.width * .9, "national entrant uses the full-width portrait composition");
    await page.evaluate(() => window.sequence);
  }, { ...SHORT, pageEntry: entry });

  await check("lime-bubbles-wrap-at-phrases", async (page) => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { DB } = await import("./js/core/data.js");
      const { showScreen } = await import("./js/core/ui.js");
      const { openLime } = await import("./js/daily/phone.js");
      const s = newGame();
      Object.assign(s, { chapter: 1, day: 10, slot: 0, phase: "daily" });
      s.met.sumi = true;
      s.contacts.push("sumi");
      const msg = structuredClone(DB.lime.find(m => m.id === "L22"));
      // 前日に返事を済ませたやりとり（自分の吹き出しが1つ）
      const past = structuredClone(DB.lime.find(m => m.sender === "sumi" && m.id !== "L22"));
      s.inbox = [{ id: past.id, originId: past.id, day: s.day - 1, chapter: s.chapter, msg: past,
        read: true, done: true, replyState: "done", log: [{ me: true, text: "わかりました" }] },
      { id: msg.id, originId: msg.id, day: s.day, chapter: s.chapter, msg,
        read: false, done: false, replyState: "waiting", log: [] }];
      showScreen("map");
      void openLime({ sender: "sumi" });
    });
    const bubble = page.locator(".vt-sheet-host .s-lime-bubble").filter({ hasText: "礼は 作ったやつが顔を見て聞け" });
    await bubble.waitFor();
    // 自分の吹き出しは必ず右（本物のLINEと同じ。2026-12-12 オーナー「左寄せになるのはバグ」）
    const mine = page.locator(".vt-sheet-host .s-lime-row.s-me .s-lime-bubble").filter({ hasText: "わかりました" });
    await mine.waitFor();
    const sides = await mine.evaluate(node => {
      const row = node.closest(".s-lime-row").getBoundingClientRect(), box = node.getBoundingClientRect();
      return { left: box.left - row.left, right: row.right - box.right };
    });
    assert(sides.right < sides.left && sides.right < 24, `my bubble sits on the right: ${JSON.stringify(sides)}`);
    const result = await bubble.evaluate(async node => {
      await document.fonts.ready;
      const chunk = [...node.childNodes].find(part => part.nodeType === Node.TEXT_NODE && part.data === "やつが");
      const range = document.createRange();
      if (chunk) range.selectNodeContents(chunk);
      return {
        lines: range.getClientRects().length,
        softBreaks: node.querySelectorAll("wbr").length,
        overflows: node.scrollWidth > node.clientWidth + 1,
      };
    });
    assert(result.softBreaks > 0, "the portrait sheet preserves phrase break opportunities");
    assert.equal(result.lines, 1, "やつが stays on one line");
    assert.equal(result.overflows, false);
  }, { ...TALL, pageEntry: entry });

  await check("lime-name-emoji-only-shows-in-sheet", async (page) => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { DB } = await import("./js/core/data.js");
      const { showScreen } = await import("./js/core/ui.js");
      const { openLime } = await import("./js/daily/phone.js");
      const s = newGame();
      Object.assign(s, { chapter: 2, day: 20, slot: 0, phase: "daily", _lime_tut: 1, _lime_opened: true });
      s.flags._samechan_nickname_known = true;
      for (const sender of ["samechan", "adam"]) {
        s.met[sender] = true;
        s.contacts.push(sender);
        const msg = structuredClone(DB.lime.find(m => sender === "samechan" ? m.id === "lime_outing_samechan_1" : m.sender === sender));
        s.inbox.push({ id: msg.id, originId: msg.id, day: s.day, chapter: s.chapter, msg,
          read: false, done: false, replyState: "waiting", log: [] });
      }
      showScreen("map");
      void openLime();
    });
    // アカウント名（#5662）と、サメだけで届く映画の誘いの最後の一言を、一覧・トークの両方で保つ。
    const row = page.locator(t("sheet-lime-chat-samechan"));
    assert.equal(await row.locator(".s-lcr-name").textContent(), "🦈");
    assert.equal(await row.locator(".s-lcr-preview").textContent(), "🦈🦈🦈🦈🦈");
    assert.equal(await page.locator(t("sheet-lime-chat-adam")).locator(".s-lcr-name").textContent(), "アダム🍏🍎");
    await row.tap();
    const name = page.locator(".vt-sheet-host .s-lime-name").filter({ hasText: "🦈" }).first();
    await name.waitFor();
    assert.equal((await name.innerText()).trim(), "🦈");
    const sharks = page.locator(".vt-sheet-host .s-lime-bubble").filter({ hasText: "🦈" });
    await sharks.waitFor();
    assert.equal(await sharks.textContent(), "🦈🦈🦈🦈🦈");
  }, { ...TALL, pageEntry: entry, pageReadySelector: t("vt-title-new") });

  for (const chapter of [1, 2]) await check(`tonari-work-on-map-ch${chapter}`, async page => {
    if (chapter === 1) await setupDaily(page);
    else {
      await seedChapterTwoDaily(page);
      await waitScene(page, "menu", 40000);
      await pressA(page); // 地元で過ごす
      await waitScene(page, "map", 30000);
    }
    const selectTonari = async () => {
      await openMapList(page);
      await page.locator(t("vt-row-tonari")).tap();
      await page.locator(t("vt-work")).waitFor();
      assert.equal(await page.locator(".vt-map-action-row button").count(), 1);
    };
    await selectTonari();
    if (chapter === 1) {
      // 選択中の看板の再タップも客としての入店。
      await page.locator(t("vt-pin-tonari")).tap();
      await page.locator(t("vt-tonari-customer")).waitFor();
      assert.equal(await page.locator(t("vt-tonari-baito")).count(), 0);
      await page.locator(t("vt-chip-back")).tap();
      await waitScene(page, "map");
      await selectTonari();
    }
    await page.evaluate(async () => {
      localStorage.removeItem("suien_floor");
      const s = window.__remake.state;
      Object.assign(s.flags, { _intro_sumi: true, _tonari_floor_tutorial: true });
      const g = (await import("./js/core/growth.js")).ensureGrowth(s);
      const days = s.chapter === 1 ? [3, 2, 1] : [2, 1];
      g.fresh = { chapter: s.chapter, counts: { tonari_shift: days.length },
        recent: days.map(ago => ({ key: "tonari_shift", day: s.day - ago })) };
    });
    await page.locator(t("vt-work")).tap();
    const ticket = page.locator('.vt-work-ticket[data-venue="tonari"]');
    await ticket.waitFor();
    assert.match(await ticket.innerText(), /勤務票/);
    if (chapter === 1) assert.equal(await ticket.locator(".vt-work-exp").innerText(),
      "注意 基本EXP −20%\n直近4日で4回目の勤務です\n今回の基本経験値は通常の80%");
    else assert.equal(await ticket.locator(".vt-work-exp").count(), 0, "3回目の勤務は満額");
    assert.doesNotMatch(await ticket.innerText(), /体力/, "勤務票に体力の消費の数字を出さない（体力はゲージとMENUで見る）");
    assert.match(await ticket.innerText(), /基本給\s*[\d,]+円/);
    assert(await page.locator(".vt-shell[data-card=work] .vt-telop").evaluate(panel =>
      panel.scrollHeight <= panel.clientHeight && panel.scrollWidth <= panel.clientWidth), "勤務票の明細と選択肢が一画面に収まる");
    if (chapter === 1) {
      await page.locator(t("vt-work-cancel")).tap();
      await waitScene(page, "map");
      assert.deepEqual(await page.evaluate(() => {
        const s = window.__remake.state;
        return [s.visitedDay.tonari_baito, s.growth.fresh.counts.tonari_shift, s.slot];
      }), [undefined, 3, 0], "勤務票から戻っても勤務は始まらず、回数は増えない");
      await page.locator(t("vt-work")).tap();
      await ticket.locator(".vt-work-exp").waitFor();
    }
    await page.locator(t("vt-work-start")).tap();
    await page.locator('[data-test="vt-floor"] [data-venue="tonari"]').waitFor({ timeout: 20000 });
    const s = await page.evaluate(() => window.__remake.state);
    assert.equal(s.visitedDay.tonari_baito, s.day);
    assert.equal(s.visitedDay.tonari_customer, undefined);
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("tonari-menu-lime-and-menu-sheets", async (page) => {
    await setupDaily(page, { talk: true });
    const home = await assertPadHome(page, "map");
    // 最初の行き先は tonari（「！」の店）。決定 → 行動選び
    await page.waitForFunction(() => document.querySelector('.vt-pin[aria-current="true"]')?.dataset.spot === "tonari");
    await pressA(page);
    await waitScene(page, "menu");
    await assertPadHome(page, "tonari menu", home);
    const options = await page.locator(".vt-choice b").allTextContents();
    assert(options.some((text) => text.includes("一服")), `the tonari actions are listed ${JSON.stringify(options)}`);
    assert.match(await page.locator(".vt-where b").textContent(), /tonari/);
    await page.locator(t("vt-chip-back")).tap();
    await waitScene(page, "map");
    // LIME → 試作どおり（VPM07・VPM10）画面いっぱいのアプリ。十字キーと丸ボタンは置かず、LINE寄りの白い一覧と緑の「スマホを閉じる」
    const limeChip = page.locator(t("vt-chip-lime"));
    const badgeColor = await limeChip.locator("em").evaluate(node => getComputedStyle(node).backgroundColor);
    await limeChip.tap();
    await waitScene(page, "sheet");
    const lime = await page.evaluate(() => {
      const shell = document.querySelector(".vt-shell");
      const host = document.querySelector(".vt-sheet-host").getBoundingClientRect(), frame = shell.getBoundingClientRect();
      const row = document.querySelector(".vt-sheet-host .s-lime-chat-row"), close = document.querySelector(".vt-sheet-host .s-lime-reply.s-ghost");
      const dots = [...shell.querySelectorAll(".s-lime-chat-row .s-lcr-dot")];
      return { sheet: shell.dataset.sheet, layout: shell.dataset.layout, pad: [".vt-dpad", ".vt-a", ".vt-chips"].map((sel) => document.querySelector(sel).getClientRects().length),
        dots: dots.map(dot => ({ unread: !!dot.closest(".s-unread"), color: getComputedStyle(dot).backgroundColor })),
        fill: [host.top - frame.top, frame.bottom - host.bottom], row: row && getComputedStyle(row).backgroundColor, close: close && getComputedStyle(close).backgroundColor };
    });
    assert.equal(lime.sheet, "lime");
    assert.equal(lime.layout, "full", "LIME hides the pad");
    assert.deepEqual(lime.pad, [0, 0, 0], "no pad or chips on LIME");
    assert(lime.fill.every((gap) => Math.abs(gap) <= 1), `LIME fills the frame ${JSON.stringify(lime.fill)}`);
    assert.equal(lime.row, "rgb(255, 255, 255)", "talk list rows are white");
    assert.equal(badgeColor, "rgb(255, 90, 110)");
    assert.deepEqual(lime.dots, [{ unread: true, color: badgeColor }], "only the unread row has the map badge's red dot");
    assert.equal(lime.close, "rgb(6, 199, 85)", "close button is LIME green");
    // 一覧の行 → トーク（青みの背景）→ 戻る → スマホを閉じる で地図へ
    await page.locator(".vt-sheet-host .s-lime-chat-row").first().tap();
    await page.waitForFunction(() => document.querySelector(".vt-sheet-host .s-lime-bubble"));
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".vt-sheet-host .rs-body")).backgroundColor), "rgb(140, 171, 216)");
    await page.locator(".vt-sheet-host .s-lime-back").tap();
    await page.waitForFunction(() => document.querySelector(".vt-sheet-host .s-lime-chat-row"));
    await page.locator(".vt-sheet-host .s-lime-reply.s-ghost").tap();
    await waitScene(page, "map");
    assert.equal(await page.evaluate(() => document.querySelector(".vt-shell").dataset.layout), "", "the pad comes back on the map");
    // MENU → タブが補助ボタンの段に並び、押すと本編のタブが切り替わる
    await page.locator(t("vt-chip-menu")).tap();
    await waitScene(page, "sheet");
    await page.locator(t("vt-chip-tab-people")).tap();
    await page.waitForFunction(() => document.querySelector('#modal .dm-tab[data-tab="people"]')?.getAttribute("aria-selected") === "true");
    // 補助ボタンの段は、本編の変化を次の描画で写し直す（looks/vertical.js の MutationObserver → requestAnimationFrame）。
    // 本編のタブが切り替わった直後はまだ写し直す前のことがある（CI で2回続けて false を読んだ）ので、写し終えるのを待ってから確かめる
    await page.waitForFunction(() => document.querySelector('[data-test="vt-chip-tab-people"]')?.getAttribute("aria-pressed") === "true", null, { timeout: 5000 }).catch(() => {});
    assert.equal(await page.locator(t("vt-chip-tab-people")).getAttribute("aria-pressed"), "true", "the MENU tab chip follows the selected tab");
    await assertFits(page, "menu");
    const notebook = await page.locator(".vt-sheet-host").boundingBox();
    const indexTab = await page.locator(t("vt-chip-tab-people")).boundingBox();
    const configTab = await page.locator(t("vt-chip-tab-config")).boundingBox();
    assert(indexTab.y + indexTab.height <= notebook.y + 1 && notebook.y + notebook.height <= configTab.y,
      "メニューのタブと設定は本文に重ならない");
    assert.equal(await page.locator(t("vt-a")).getAttribute("aria-label"), "ゲームへ戻る");
    // 常連図鑑（#4982）: MENU のチップから開き、縦の舞台でも崩れず、閉じると MENU へ戻る
    // 図鑑は人間関係タブの中（#4871）。いまは人間関係タブを開いている
    await page.locator(t("sheet-menu-floor-guest-book")).tap();
    await page.waitForFunction(() => document.querySelector('#modal.show > .gal-overlay[data-test="floor-guest-book"]'));
    assert.equal(await page.evaluate(() => document.getElementById("stage").dataset.portraitScene), "gallery", "the guest book shows on the portrait stage");
    await assertFits(page, ".gal-guest-book .gal-head");
    await assertFits(page, ".gal-guest-book .gal-tabs");
    const guestGrid = await page.evaluate(() => {
      const stage = document.getElementById("stage").getBoundingClientRect(), grid = document.querySelector(".gal-guest-grid").getBoundingClientRect();
      return { cards: document.querySelectorAll(".gal-guest-card").length, count: document.querySelector('[data-test="floor-guest-count"]').textContent,
        inside: grid.left >= stage.left - 1 && grid.right <= stage.right + 1 && grid.top >= stage.top - 1 && grid.bottom <= stage.bottom + 1 };
    });
    assert(guestGrid.cards > 0 && guestGrid.inside, `the guest book grid fits the portrait stage ${JSON.stringify(guestGrid)}`);
    assert.match(guestGrid.count, /^\d+ \/ \d+$/, "the guest book shows its collected count");
    await page.locator(t("floor-guest-group-1")).tap();
    await page.waitForFunction(() => document.querySelector('[data-test="floor-guest-group-1"]').getAttribute("aria-pressed") === "true");
    await page.locator(t("floor-guest-close")).tap();
    await page.waitForFunction(() => document.querySelector("#modal .dmenu"));
    await waitScene(page, "sheet");
    await pressA(page);
    await waitScene(page, "map");
    // 前の場面転換（tonari から地図へ戻る）から6秒以上たってから別の店へ入っても、転換の間は外枠のまま（回転案内へ落ちない）。
    // 覆いを待つ時間を、覆いに入るたびに数え直していなかった時は、ここで回転案内が一瞬出ていた
    await page.waitForTimeout(6500);
    await openMapList(page);
    await page.locator(t("vt-row-minto")).tap();
    await page.waitForFunction(() => document.querySelector('.vt-pin[aria-current="true"]')?.dataset.spot === "minto");
    await page.evaluate(() => {
      window.__hintSeen = false;
      window.__hintWatch = setInterval(() => { if (getComputedStyle(document.getElementById("rotate-hint")).display !== "none") window.__hintSeen = true; }, 40);
    });
    await pressA(page);
    await waitScene(page, "vn", 30000);
    assert.equal(await page.evaluate(() => { clearInterval(window.__hintWatch); return window.__hintSeen; }), false, "no rotate hint while entering the shop");
  }, { ...TALL, pageEntry: entry });

  await check("reply-button-guard", async page => {
    await manual(page);
    await page.evaluate(async () => {
      (await import("./js/core/state.js")).newGame();
      (await import("./js/core/ui.js")).clearScreen();
      const { play } = await import("./js/vn/engine.js");
      void play({ dialogue_id: "__reply_guard", metadata: { bg: "bg_tonari_inside" },
        lines: ["一", "二", "三"].map(n => ({ type: "choice", choices: [{ text: n + "番" }, { text: "次" }] })) });
    });
    // 描画直後に同じタスクで押す。端末やCIの速さで連打の間隔が変わらないようにする。
    await page.waitForFunction(() => {
      if (document.querySelector(".vt-choice")?.textContent !== "一番") return false;
      document.querySelector(".vt-a").click();
      return true;
    });
    assert.equal(await page.locator("#vn .vn-choices.show .vn-choice").first().textContent(), "一番");
    await page.waitForTimeout(500);
    await pressA(page);
    await page.waitForFunction(() => {
      const first = document.querySelector(".vt-choice");
      if (first?.textContent !== "二番") return false;
      first.click();
      return true;
    });
    await page.waitForFunction(() => {
      if (document.querySelector(".vt-choice")?.textContent !== "三番") return false;
      document.querySelector('[data-test="vt-dp-down"]').click();
      document.querySelector(".vt-a").click();
      return true;
    });
    await page.waitForFunction(() => !document.querySelector("#vn .vn-choices.show"));
  }, { ...TALL, pageEntry: entry });

  await check("menu-board-shortcut", async page => {
    // 移行元の盤で保存した時の操作・反映も回帰検証する。
    await page.evaluate(async () => { (await import("./js/core/growth-mode.js")).growthRules.mode = "board"; });
    await setupDaily(page);
    const shortcut = page.locator(t("sheet-menu-board"));
    await page.locator(t("vt-chip-menu")).tap();
    await page.locator(t("sheet-menu-cover")).waitFor();
    assert.equal(await shortcut.count(), 0, "観音堂の初回案内を飛ばさない");
    await pressA(page);
    await waitScene(page, "map");
    const before = await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const growth = await import("./js/core/growth.js");
      state.flags._kannon_growth_intro_done = true;
      growth.giveColored(growth.ensureGrowth(state), "any", 1);
      return [state.day, state.slot, state.stamina];
    });
    await page.locator(t("vt-chip-menu")).tap();
    await shortcut.waitFor();
    assert.match(await shortcut.textContent(), /心得の盤\s*火種合計\s*1/);
    const box = await shortcut.boundingBox(), menu = await page.locator(".vt-sheet-host").boundingBox();
    assert(box.height >= 44 && box.y >= menu.y && box.y + box.height <= menu.y + menu.height, "手帳の最初の画面から盤を開ける");
    await shortcut.tap();
    const back = page.locator(t("vt-board-close"));
    await page.locator(t("vt-board-primary")).tap();
    await page.locator('.vb-node[data-id="B1"][data-status="unlocked"]').waitFor();
    const saved = await page.evaluate(async () => {
      const s = (await import("./js/core/state.js")).peekSave();
      return { time: [s.day, s.slot, s.stamina], nodes: s.growth.nodes, fire: s.growth.hidane.any };
    });
    assert.deepEqual(saved, { time: before, nodes: ["B1"], fire: 0 }, "時間と体力を使わず火種1つで灯し、すぐ保存する");
    await page.locator(t("vt-board-tab-sense")).tap();
    assert.equal(await back.getAttribute("aria-label"), "手帳へ");
    await back.tap();
    await shortcut.waitFor();
    assert.match(await shortcut.textContent(), /火種合計\s*0/, "手帳に戻ると残数が更新される");
    await shortcut.tap();
    await page.locator('.vb-node[data-id="B1"][data-status="unlocked"]').waitFor();
    // 閉じた直後（外枠が切り替わる前）に別のマスを押しても、無くなった盤を描こうとして例外にならない（PFM12）。
    await page.evaluate(async close => {
      const { boardControl } = await import("./js/daily/growth-board-session.js");
      const nodes = document.querySelector(".vb-node").parentElement;
      document.querySelector(close).click();
      const turn = () => new Promise(resolve => { const { port1, port2 } = new MessageChannel(); port1.onmessage = resolve; port2.postMessage(0); });
      while (boardControl()) await turn();
      nodes.querySelector('.vb-node:not([aria-pressed="true"])').click();
    }, t("vt-board-close"));
    await shortcut.waitFor();
    await pressA(page);
    await waitScene(page, "map");
  }, { ...TALL, viewport: { width: 320, height: 568 }, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("menu-relationship-and-board-return", async page => {
    // 移行元の盤で保存した時の操作・反映も回帰検証する。
    await page.evaluate(async () => { (await import("./js/core/growth-mode.js")).growthRules.mode = "board"; });
    await setupDaily(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      state.flags._kannon_growth_intro_done = true;
    });
    await page.locator(t("vt-chip-menu")).tap();
    await page.locator(t("vt-chip-tab-people")).tap();
    const person = page.locator(t("sheet-menu-person-tsumugi"));
    await person.waitFor();
    const lime = await person.locator(".s-lime").boundingBox();
    const status = await person.locator(".s-rel-choice").boundingBox();
    assert(lime.y + lime.height <= status.y, "LIMEと会話待ちの表示が重ならない");
    await page.locator(t("vt-chip-tab-status")).tap();
    await page.locator(t("sheet-menu-board-body")).tap();
    const back = page.locator(t("vt-board-close"));
    await page.locator(".vb-node").first().waitFor({ state: "attached" });
    assert.equal(await back.textContent(), "育成へ");
    await back.tap();
    await page.locator(t("sheet-menu-board-body")).waitFor();
    assert.equal(await page.locator(t("vt-chip-tab-status")).getAttribute("aria-pressed"), "true");
  }, { ...TALL, viewport: { width: 320, height: 568 }, pageEntry: entry });

  await check("growth-board-with-pad", async (page) => {
    // 移行元の盤で保存した時の操作・反映も回帰検証する。
    await page.evaluate(async () => { (await import("./js/core/growth-mode.js")).growthRules.mode = "board"; });
    await setupDaily(page);
    const home = await assertPadHome(page, "map");
    await page.evaluate(async () => {
      const growth = await import("./js/core/growth.js");
      const { state } = await import("./js/core/state.js");
      growth.ensureGrowth(state);
      state.growth.hidane.any = 3;
      state.flags._kannon_growth_intro_done = true;
      // waitForFunction は Promise を真として扱うので、盤の状態を同期的に読めるようにする。
      window.boardControl = (await import("./js/daily/growth-board-session.js")).boardControl;
      window.boardRun = growth.openGrowthBoard({ place: "kannon" });
    });
    await waitScene(page, "board");
    // 試作と同じ縦の盤（VPN14）。縦専用のときは盤の状態と操作だけを渡す。
    await page.locator(".vb .vb-node").first().waitFor({ state: "attached" });
    const direct = await page.locator('html[data-vt-only="on"]').count();
    assert.equal(await page.locator("#fx > .gboard").count(), direct ? 0 : 1);
    assert(await page.evaluate(() => !!window.boardControl()));
    assert.equal(await page.locator(".eb-tabs [role=tab]").count(), 3);
    for (const selector of [".vb-fire img", ".vb-node.skill .vb-ico"]) {
      const icons = page.locator(selector);
      assert(await icons.count(), selector);
      for (const icon of await icons.all()) {
        await icon.waitFor({ state: "visible" });
        assert(await icon.evaluate(img => img.naturalWidth > 0), selector);
      }
    }
    for (const selector of [".hub svg", ".vb-node[data-id=B1] .vb-motif", ".vb-art .vb-motif", ".vb-node.gate .vb-motif"]) {
      const icon = page.locator(selector).first();
      await icon.waitFor({ state: "visible" });
      assert(await icon.evaluate(svg => svg.getBBox().width > 0 && svg.getBBox().height > 0), selector);
    }
    await assertFits(page, "board");
    assert.equal(await page.locator(".vt-shell").getAttribute("data-layout"), "full");
    assert.equal(await page.locator(`${t("vt-a")}:visible`).count(), 0, "the old large pad is not shown");
    await page.locator(".eb-map.overview").waitFor(); // 全体が収まるカメラが確定してから測る。
    const [boardPage, card] = await Promise.all([page.locator(t("vt-board")).boundingBox(), page.locator(t("vt-board-card")).boundingBox()]);
    assert(card.y + card.height <= boardPage.y + boardPage.height + 1, "the card and light button fit the stage");
    const nodes = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__remake?.state?.growth?.nodes || [])));
    const litBefore = await nodes();
    const cursor = () => page.evaluate(() => document.querySelector('.vb-node[aria-pressed="true"]')?.dataset.id || "");
    // 盤の札の数と火種は本編の盤と同じ
    const wallet = await page.locator(".vb-fire b").allTextContents();
    assert.deepEqual(wallet, ["3", "0", "0", "0"], "the wallet shows three white fire");
    // 金色のアクション: カーソルのマス（紋のすぐ上・今灯せる）を灯す。その場で確定して保存される（SBD168。仮置きと「決定」は無い）
    const primary = page.locator(t("vt-board-primary"));
    await primary.waitFor();
    assert.match(await primary.textContent(), /灯す|はめる|教わる/);
    const first = await cursor();
    // 選んだマスの札（SBD165〜167）: 状態は短い札（今灯せる）と払う火、何が起きるかは1行。全文は「詳しく」で開き、盤へ戻れる
    assert.equal(await page.locator(`${t("vt-board-state")} .vb-chip`).textContent(), "今灯せる");
    assert.equal(await page.locator(`${t("vt-board-state")} .vb-price`).count(), 1, "the card shows the fire it costs");
    assert.equal(await page.locator(".vb-card .vb-effect br").count(), 0, "the effect is one line");
    await page.locator(t("vt-board-detail")).tap();
    await page.locator(t("vt-board-detail-sheet")).waitFor();
    assert.equal(await page.locator(".eb-demo").getAttribute("data-demo"), "stamina");
    for (const para of await page.locator(`${t("vt-board-detail-sheet")} .vb-para`).all()) {
      assert((await para.locator("br").count()) <= 1, "each paragraph of the detail is two lines at most");
    }
    await page.locator('.vb-sheet [data-act="sheet-close"]').tap();
    await page.locator(t("vt-board-detail-sheet")).waitFor({ state: "hidden" });
    assert(await page.locator(".vb-sheet").evaluate((node) => node.hidden), "the detail closes back to the board");
    // 違う盤の候補にも寄れる。選び直し・効果の確認で点灯や消費は起きない。
    await page.locator(t("vt-board-next")).tap();
    const choices = page.locator(".eb-choices .eb-choice");
    assert.deepEqual(await choices.evaluateAll(rows => rows.map(row => row.dataset.tab)), ["body", "sense", "wisdom"]);
    await page.locator(t("vt-board-choice-W2")).tap();
    await page.locator(".eb-map:not(.overview) .vb-node[data-id=W2][aria-pressed=true]").waitFor();
    await page.locator(t("vt-board-detail")).tap();
    assert.equal(await page.locator(".eb-demo").getAttribute("data-demo"), "gauge");
    await page.locator('.vb-sheet [data-act="sheet-close"]').tap();
    await page.locator(t("vt-board-next")).tap();
    await page.locator(t(`vt-board-choice-${first}`)).tap();
    assert.equal(await cursor(), first);
    assert.deepEqual(await nodes(), litBefore);
    assert.deepEqual(await page.locator(".vb-fire b").allTextContents(), wallet);
    // 灯した時に浮かぶ札（.vb-pop は1秒ほどで消えるので、出た時に控える）。能力のマスには数字を浮かべない（SBD170）
    await page.evaluate(() => {
      window.__vbPops = [];
      new MutationObserver((records) => { for (const r of records) for (const n of r.addedNodes) if (n.classList?.contains("vb-pop")) window.__vbPops.push(n.textContent); })
        .observe(document.querySelector(".vb-pops"), { childList: true });
    });
    await primary.tap();
    await page.waitForFunction((id) => window.boardControl()?.statusOf(id) === "unlocked", first);
    await page.locator(`.vb-node.s-unlocked[data-id="${first}"]`).waitFor({ state: "attached" });
    assert((await nodes()).includes(first), "the square is saved as soon as it is lit");
    const pops = await page.evaluate(() => window.__vbPops);
    assert.deepEqual(pops, [], "no number floats up from a lit square");
    assert.equal(await page.locator(`.vb-node[data-id="${first}"] .vb-tag`).count(), 0, "a lit square has no number under it");
    assert.equal(await page.locator(`.vb-node[data-id="${first}"].fresh`).count(), 1, "the lit square catches fire");
    assert.equal(await page.locator(".roads .eb-haze").count(), 1, "only the newly lit connection retains smoke");
    assert.equal(await page.locator(t("vt-board-decide")).count(), 0, "no decide button outside respec");
    // 十字キーで隣のマスへ（カーソルが動き、本編の盤でも同じマスを選ぶ）
    for (const dir of ["up", "left", "right", "down"]) {
      await page.keyboard.press(`Arrow${dir[0].toUpperCase()}${dir.slice(1)}`);
      await page.waitForTimeout(250);
      if ((await cursor()) !== first) break;
    }
    const moved = await cursor();
    assert.notEqual(moved, first, "the pad moves to a neighbouring square");
    assert.equal(await page.evaluate(() => window.boardControl()?.peek().selected), moved, "the game's board selects the same square");
    // 盤の札を替える（本編の盤の札も替わる）
    await page.locator(t("vt-board-tab-sense")).tap();
    assert.equal(await page.locator(".roads path").count(), 48, "all of the sense-board connections still render");
    assert.equal(await page.locator(".eb-nodes .node").count(), 46);
    assert.equal(await page.locator(".eb-nodes .node.lesson").count(), 7);
    assert(await page.locator(".eb-nodes .node.lesson.unknown .clasp").count(), "unseen portraits have silver locks");
    await page.waitForFunction(() => window.boardControl()?.peek().board === "sense");
    await page.locator(t("vt-board-tab-body")).tap();
    await page.waitForFunction(() => window.boardControl()?.peek().board === "body");
    // 盤に戻って全体を見た時も、確定した道とマスの印が残る。
    await page.locator(`.eb-map.overview .vb-node[data-id="${first}"][data-status=unlocked] em svg`).waitFor({ state: "visible" });
    const roadWidth = (selector) => page.locator(`.roads path${selector}`).first().evaluate((el) => parseFloat(getComputedStyle(el).strokeWidth));
    assert(await roadWidth(".lit") >= 2 * await roadWidth(":not(.lit)"), "lit roads stand out from unlit roads");
    // 地図へ戻る → この盤で灯した数のまとめの札を出してから、盤が閉じて地図へ。灯したマスが保存されている
    await page.locator(t("vt-board-close")).tap();
    assert.match(await page.locator(".vb-result-card").textContent(), /火を\s*1\s*つ灯した/);
    await page.waitForFunction(() => !window.boardControl(), null, { timeout: 15000 });
    assert.equal(await page.locator("#fx > .gboard").count(), 0);
    await waitScene(page, "map");
    await assertPadHome(page, "map", home);
    const litAfter = await nodes();
    assert.equal(litAfter.length, litBefore.length + 1, `one square was lit ${JSON.stringify([litBefore, litAfter])}`);
    assert(litAfter.includes(first), "the square lit with the card action is saved");
  }, { ...TALL, pageEntry: entry });

  await check("intro-cutin-poster", async (page) => {
    await waitScene(page, "title");
    const classicSprites = await page.evaluate(async () => {
      const { DB, portraitInfo } = await import("./js/core/data.js");
      const classic = [];
      for (const [id, entry] of Object.entries(DB.manifest.portraits)) {
        for (const face of entry.faces) if (portraitInfo(id, face, "classic")?.style !== "new") classic.push([id, face]);
      }
      return classic;
    });
    assert.deepEqual(classicSprites, [], "縦持ちでは旧設定の全員・全表情も新版に解決する");
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const s = core.newGame(); Object.assign(s, { phase: "daily", chapter: 1, day: 5, slot: 1 });
      Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false }); core.saveConfig();
      (await import("./js/chapters/ch1.js")).setupHooks();
      (await import("./js/core/ui.js")).clearScreen();
      const { play } = await import("./js/vn/engine.js");
      window.sceneRun = play("ch1_naru_first", { bg: "res://assets/backgrounds/kemurikusa.png" });
    });
    await waitScene(page, "vn");
    // なるの名乗りから一閃の入場・退場までを確認する。
    for (let i = 0; i < 60 && !(await page.locator(".vt-cv:not([hidden])").count()); i++) {
      // 場面を確認してからタップするまでにボタンが隠れる場合、復帰を待つと演出を見逃す。
      if (await scene(page) === "vn") await page.locator(t("vt-a")).tap({ timeout: 500 }).catch(() => {});
      await page.waitForTimeout(200);
    }
    await page.locator(".vt-cv:not([hidden]) .vt-cv-name").waitFor();
    const poster = await page.evaluate(async () => ({
      source: (await import("./js/core/data.js")).DB.characters.naru.intro_cutin.line,
      hidden: document.querySelectorAll("#fx .cutin, #fx .intro-fit-surface").length,
      name: document.querySelector(".vt-cv .vt-cv-name").textContent, tag: document.querySelector(".vt-cv .vt-cv-tag")?.textContent || "",
      quote: document.querySelector(".vt-cv .vt-cv-quote")?.textContent || "",
    }));
    assert.match(poster.name, /鳴切/);
    assert.equal(poster.hidden, 0, "the engine creates no second poster or fitting surface");
    assert.equal(poster.quote, `「${poster.source.replaceAll("／", "")}」`, "the poster uses the character's introduction");
    assert(poster.tag.length > 0);
    const entrance = await page.locator(".vt-cv:not([hidden])").evaluate(root => {
      window.introExit = null;
      const observer = new MutationObserver(() => {
        if (!root.classList.contains("out")) return;
        window.introExit = getComputedStyle(root).animationName;
        observer.disconnect();
      });
      observer.observe(root, { attributes: true, attributeFilter: ["class"] });
      return [".vt-cv-window", ".vt-cv-figure", ".vt-cv-band"].map(sel => getComputedStyle(root.querySelector(sel)).animationName);
    });
    assert.deepEqual(entrance, ["vt-cv-slit", "vt-cv-figure", "vt-cv-band"]);
    // ふりがなは漢字の真上（#4716）: ブラウザの ruby 要素を使わず、漢字の箱の中央に置く。傾き（skewX）のずれも戻すので、
    // ふりがなの中央と漢字の中央の横のずれは字の1割未満。ふりがなは帯の内側（帯の縁にかけない）
    await page.waitForTimeout(1200); // 帯と名前の入りの動き（〜0.9秒）が終わってから測る
    const rubies = await page.evaluate(() => {
      const inBand = (x, y) => document.elementsFromPoint(x, y).some((node) => node.classList?.contains("vt-cv-band"));
      return [...document.querySelectorAll(".vt-cv .vt-cv-name .vt-cv-rb")].map((rb) => {
        const baseRange = document.createRange(); baseRange.selectNodeContents(rb.firstChild);
        const rtRange = document.createRange(); rtRange.selectNodeContents(rb.querySelector(".vt-cv-rt"));
        const base = baseRange.getBoundingClientRect(), rt = rtRange.getBoundingClientRect();
        const em = base.width / [...rb.firstChild.textContent].length;
        return { base: rb.firstChild.textContent, ruby: rt.width ? rb.querySelector(".vt-cv-rt").textContent : "",
          dx: Math.round(((rt.left + rt.width / 2) - (base.left + base.width / 2)) / em * 100) / 100,
          above: rt.bottom < base.top + base.height / 2, inBand: inBand(rt.left + 1, rt.top - 1) && inBand(rt.right - 1, rt.top - 1) };
      });
    });
    assert.equal(await page.locator(".vt-cv ruby").count(), 0, "no native ruby (its placement differs between Safari and Chrome)");
    assert.deepEqual(rubies.map((r) => [r.base, r.ruby]), [["鳴切", "なるぎれ"], ["亮太", "りょうた"]]);
    for (const ruby of rubies) assert(Math.abs(ruby.dx) < 0.1 && ruby.above && ruby.inBand, `the reading sits right above its kanji inside the band ${JSON.stringify(ruby)}`);
    await waitScene(page, "vn", 15000);
    assert.equal(await page.evaluate(() => window.introExit), "vt-cv-out");
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("intro-cutin-poster-pulls-back-on-short-screens", async (page) => {
    // #4830（2026-12-05 オーナー「ブラウザだとドアップすぎる」）: アドレスバーのあるブラウザのような縦の短い画面（390×664）でも、
    // 人物は上の空きに合わせて引き（頭は上の空きの高さの4割程度）、名前帯（9.2単位）と下の一言の欄は少し低い。
    // 胴の切れ目は名前帯の裏に隠れ、名前・ふりがな・2行目の小さい名前は帯の中、一言とフレーバーは下の欄に収まる。縦長の画面に戻すと、今までの0.86倍まで。
    await waitScene(page, "title");
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const s = core.newGame(); Object.assign(s, { phase: "daily", chapter: 1, day: 5, slot: 1 });
      Object.assign(core.config, { bgmVolume: 0, seVolume: 0, voiceBlip: false });
      document.body.dataset.screen = "none"; (await import("./js/core/ui.js")).clearScreen();
    });
    const measure = () => page.evaluate(() => {
      const root = document.querySelector(".vt-cv:not([hidden])");
      const u = root.getBoundingClientRect().width / 39, px = (node, key) => parseFloat(getComputedStyle(node)[key]);
      const art = root.querySelector(".vt-cv-art"), band = root.querySelector(".vt-cv-band"), say = root.querySelector(".vt-cv-say");
      const k = px(art, "width") / Number(root.style.getPropertyValue("--fw") || 52) / u;
      return { u, k, band: px(band, "height") / u, figure: px(root.querySelector(".vt-cv-figure"), "height") / u,
        gap: (px(say, "top") - px(band, "top") - px(band, "height")) / u,
        artSize: [art.naturalWidth, art.naturalHeight],
        hidden: (art.offsetTop + art.offsetHeight - px(band, "top")) / u, sayFits: say.scrollHeight <= say.clientHeight + 1 };
    });
    for (const id of ["minto", "tsumugi", "dr_charcoal", "kuraudo"]) {
      await page.evaluate((id) => import("./js/vn/intro.js").then(({ playIntro }) => { window.introRun = playIntro(id); }), id);
      await page.locator(`.vt-cv:not([hidden])[data-char="${id}"] .vt-cv-name`).waitFor({ timeout: 20000 });
      const short = await measure();
      assert(Math.abs(short.band - 9.2) < 0.05, `${id}: the diagonal name band is 9.2 units high ${JSON.stringify(short)}`);
      assert(Math.abs(short.gap - 3) < 0.05, `${id}: leave three units between the ribbon and the quote`);
      if (id === "minto") assert.deepEqual(short.artSize, [1024, 1088], "use the portrait with the complete hair tips");
      assert(short.k * 24.4 <= short.figure * 0.42, `${id}: the head takes about 40% of the space above the band ${JSON.stringify(short)}`);
      assert(short.hidden >= 1.7, `${id}: the cut at the bottom of the figure stays behind the band ${JSON.stringify(short)}`);
      assert(short.sayFits, `${id}: the line and the favourite flavour fit under the band ${JSON.stringify(short)}`);
      await page.waitForTimeout(1000); // 帯と名前の入りの動き（〜0.9秒）が終わってから測る
      const crest = page.locator(".vt-cv:not([hidden]) .vt-cv-crest");
      assert.equal(await crest.count(), 1, `${id}: render the crest only once`);
      assert.equal(await crest.evaluate(node => node.parentElement.className), "vt-cv-band", `${id}: the crest is behind the name, not on the portrait`);
      const outside = await page.evaluate(() => {
        // 傾ける前の帯の上下に、下へ移動した名・ふりがな・別名が収まるかを見る
        const band = document.querySelector(".vt-cv .vt-cv-band");
        const title = band.querySelector(":scope > :is(.vt-cv-name, .vt-cv-name-stack)");
        const drop = parseFloat(getComputedStyle(title).translate.split(" ")[1]) || 0;
        return [...band.querySelectorAll(".vt-cv-name, .vt-cv-rt, .vt-cv-name-stack small")].filter((node) => {
          let top = drop, at = node;
          for (; at && at !== band; at = at.offsetParent) top += at.offsetTop;
          return at !== band || top < -0.5 || top + node.offsetHeight > band.clientHeight + 0.5;
        }).map((node) => node.textContent);
      });
      assert.deepEqual(outside, [], `${id}: the name, its reading and the small second name stay inside the band`);
      await page.setViewportSize(TALL.viewport);
      const tall = await measure();
      assert(tall.k <= (id === "dr_charcoal" ? 0.95 : 0.87) && tall.k < 1, `${id}: the figure is pulled back on a tall phone too ${JSON.stringify(tall)}`);
      assert(short.k < tall.k - 0.1, `${id}: the shorter the screen, the further the figure is pulled back ${JSON.stringify({ short, tall })}`);
      assert(tall.hidden >= 1.7 && tall.sayFits, `${id}: tall phone ${JSON.stringify(tall)}`);
      await page.setViewportSize(SHORT.viewport);
      await page.evaluate(() => window.introRun);
    }
  }, { ...SHORT, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("chapter-title-call-square-art", async (page) => {
    // VPN27・VPN28: 章タイトル（タイトルコール）は画面いっぱいの3段。上にゲームタイトルのロゴ、縦の真ん中に縦画面用の文字の無い正方形の絵を幅いっぱいに、
    // 下に章の情報（CHAPTER n・章名を本編の明朝で・英題。「〇〇編」は出さない・VPN23）。十字キーと丸ボタンは隠し、本編の覆いの文字は二重に出さない
    await waitScene(page, "title");
    const chapterArtRequests = new Set();
    page.on("request", req => {
      const name = new URL(req.url()).pathname.split("/").at(-1);
      if (/^ch2-title(?:-square)?\.webp$/.test(name)) chapterArtRequests.add(name);
    });
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"); const s = core.newGame(); Object.assign(s, { phase: "daily", chapter: 2, day: 15 });
      document.body.dataset.screen = "none"; (await import("./js/core/ui.js")).clearScreen();
      const { chapterTitleEntry } = await import("./js/core/chapter-title-art.js");
      const entry = chapterTitleEntry(2);
      window.titleRun = (await import("./js/core/ui.js")).chapterTitle({ no: entry.no, name: entry.name, read: entry.read, sub: entry.sub });
    });
    await page.locator('.vt-ct:not([hidden]) img.vt-ct-art').waitFor({ timeout: 20000 });
    await page.waitForTimeout(1800);
    const call = await page.evaluate(() => {
      const root = document.querySelector(".vt-ct"), shell = document.querySelector(".vt-shell").getBoundingClientRect(), box = root.getBoundingClientRect();
      const a = document.querySelector(".vt-a").getBoundingClientRect();
      const onA = document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2);
      const rect = (q) => root.querySelector(q).getBoundingClientRect();
      const logo = rect(".vt-ct-logo"), pic = rect(".vt-ct-pic"), art = rect(".vt-ct-art"), copy = rect(".vt-ct-name");
      return { scene: window.__verticalLook.scene(), cover: document.querySelector(".vt-shell").dataset.cover,
        en: root.querySelector(".vt-ct-en").textContent, name: root.querySelector(".vt-ct-name").textContent, read: root.querySelector(".vt-ct-read").textContent,
        sub: root.querySelector(".vt-ct-sub")?.textContent || "", art: root.querySelector("img.vt-ct-art").getAttribute("src"),
        logo: root.querySelector(".vt-ct-logo").getAttribute("src"), text: [...root.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join(""),
        full: Math.abs(box.top - shell.top) <= 1 && Math.abs(box.bottom - shell.bottom) <= 1, padCovered: !onA?.closest(".vt-a"),
        lines: document.querySelector(".vt-cover-lines").hidden, nameFont: getComputedStyle(root.querySelector(".vt-ct-name")).fontFamily,
        // 絵は幅いっぱいの正方形（切らない）で、縦の真ん中。ロゴは絵の上、章名は絵の下
        shape: root.dataset.shape,
        artWhole: Math.abs(art.width - shell.width) <= 1 && Math.abs(art.height - shell.width) <= 1.5 && Math.abs(pic.height - art.height) <= 1,
        centered: Math.abs((pic.top + pic.bottom) / 2 - (shell.top + shell.bottom) / 2) <= 2,
        order: logo.bottom <= pic.top && copy.top >= pic.bottom, logoGap: pic.top - logo.bottom,
        // 出し方（2026-12-01）: 絵を読み終えてから動き出し、章の名前は一字ずつ、光の線と金の縁は絵の上の枠に
        ready: root.dataset.ready, chars: root.querySelectorAll(".vt-ct-name span").length,
        frame: !!root.querySelector(".vt-ct-frame .vt-ct-slash") && root.querySelectorAll(".vt-ct-frame .vt-ct-edge").length === 2 };
    });
    assert.equal(await page.locator("#fx .chapter-title-shield, #fx .chapter-card").count(), 0);
    assert.equal(call.scene, "cover");
    assert.equal(call.cover, "title");
    assert.deepEqual([call.en, call.name, call.read, call.sub], ["CHAPTER 2", "才能の壁", "Hollow Crown", ""], "no 「〇〇編」 line (VPN23)");
    assert.match(call.art, /ch2-title-square\.webp/, "the square art made for the vertical screen (VPN28)");
    assert.equal(call.shape, "square");
    assert.deepEqual([...chapterArtRequests], ["ch2-title-square.webp"]);
    assert.match(call.logo, /ui_title_logo_rich\.webp/, "the game title is the title screen's logo");
    assert.equal(call.text, "", "no stray text (such as \"null\") in the call");
    assert(call.full, "the title call covers the whole frame");
    assert(call.padCovered, "the pad is hidden under the title call");
    assert.equal(call.lines, true, "the chapter name is not repeated as plain text lines");
    assert.match(call.nameFont, /Suien Name/, "the chapter name uses the game's Mincho");
    assert(call.artWhole, "the square art is shown whole at full width");
    assert(call.centered, "the art sits in the vertical middle");
    assert(call.order, "logo above the art, chapter info below it");
    assert(call.logoGap <= 40, `the logo sits right above the art (${call.logoGap}px)`);
    assert.deepEqual([call.ready, call.chars, call.frame], ["1", [..."才能の壁"].length, true], "the reveal ran: art decoded, one span per character, the light line and gold edges");
    await page.evaluate(() => window.titleRun);
    await page.locator(".vt-ct").waitFor({ state: "hidden" });
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("chapter-one-title-call-square-art", async (page) => {
    // VPN28: 第1章の専用の演出（ch1-title-motion）の間も同じ3段。絵は縦画面用の文字の無い正方形の絵
    // 2026-12-13 のタイトルコール選別（#5329）で第1章の絵が白地でなくなり、ほかの章と同じく後ろにぼかした絵を敷く（cover.js の TITLE_LIGHT は対象なし）
    // 2026-12-01 オーナー「ロゴの位置とか実際のプレイだと高く感じる」: 第1章もほかの章と同じく、絵を縦の真ん中に、ロゴを絵のすぐ上に付ける
    await waitScene(page, "title");
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"); const s = core.newGame(); Object.assign(s, { phase: "daily", chapter: 1, day: 1 });
      document.body.dataset.screen = "none"; (await import("./js/core/ui.js")).clearScreen();
      window.titleRun = (await import("./js/chapters/ch1-title-motion.js")).playCh1Title();
    });
    await page.locator('.vt-ct:not([hidden])[data-chapter="1"] img.vt-ct-art').waitFor({ timeout: 20000 });
    await page.waitForTimeout(1800);
    const call = await page.evaluate(() => {
      const root = document.querySelector(".vt-ct"), shell = document.querySelector(".vt-shell").getBoundingClientRect();
      const pic = root.querySelector(".vt-ct-pic").getBoundingClientRect(), art = root.querySelector(".vt-ct-art").getBoundingClientRect();
      const logoBox = root.querySelector(".vt-ct-logo").getBoundingClientRect();
      return { cover: document.querySelector(".vt-shell").dataset.cover, en: root.querySelector(".vt-ct-en").textContent, name: root.querySelector(".vt-ct-name").textContent,
        read: root.querySelector(".vt-ct-read").textContent, art: root.querySelector(".vt-ct-art").getAttribute("src"), shape: root.dataset.shape, tone: root.dataset.tone,
        amb: !!root.querySelector(".vt-ct-amb"), text: [...root.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join(""),
        square: Math.abs(pic.width - pic.height) <= 1 && Math.abs(art.height - pic.height) <= 1, wide: Math.abs(art.width - shell.width) <= 1,
        logo: root.querySelector(".vt-ct-logo").naturalWidth, logoGap: pic.top - logoBox.bottom,
        centered: Math.abs((pic.top + pic.bottom) / 2 - (shell.top + shell.bottom) / 2) <= 2 };
    });
    assert.equal(call.cover, "title");
    assert.equal(await page.locator("#fx .ch1-title-motion, #fx .ch1-title-picture").count(), 0);
    assert.deepEqual([call.en, call.name, call.read], ["CHAPTER 1", "煙がつなぐ街", "Smoke & Ties"]);
    assert.match(call.art, /ch1-title-square\.webp/, "the square art made for the vertical screen (VPN28)");
    assert.equal(call.text, "", "no stray text (such as \"null\") in the call");
    assert.deepEqual([call.shape, call.tone, call.amb], ["square", "dark", true], "the blurred copy behind, like the other chapters' art");
    assert(call.square && call.wide && call.logo > 0, `the full-width square and the logo ${JSON.stringify(call)}`);
    assert(call.centered, `the art sits in the vertical middle like the other chapters ${JSON.stringify(call)}`);
    assert(call.logoGap >= 0 && call.logoGap <= 40, `the logo sits right above the art, not high up in the empty space ${JSON.stringify(call)}`);
    await page.evaluate(() => window.titleRun);
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  for (const [chapter, grams, times, viewport] of [
    [1, 10, [15], TALL.viewport], [4, 20, [20, 40, 60], { width: 320, height: 568 }],
  ]) await check(`tournament-time-and-return-ch${chapter}`, async page => {
    await waitScene(page, "title");
    await page.evaluate(async ({ chapter, grams }) => {
      const { newGame } = await import("./js/core/state.js");
      Object.assign(newGame(), { phase: "tournament", chapter });
      (await import("./js/core/ui.js")).clearScreen();
      localStorage.setItem("suien_step_intro", "off");
      const { newSession, openBench } = await import("./js/craft/session.js");
      const cs = newSession("tournament");
      Object.assign(cs, {
        place: "triangle", pack: "normal", heat: { score: 93, heatPower: 50 },
        steamSeconds: 480, holes: { score: 93, total: 24, outer: 24, middle: 0 },
        mix: { lemon: grams }, pullDone: true, pull: { temp: .55, score: 95 },
      });
      await openBench(cs, {}).ready;
      const { runCare } = await import("./js/craft/pull.js");
      window.careRun = (async () => {
        for (let round = 1; round <= cs.tournamentFormat.rounds; round++) await runCare(cs, { round });
        return cs.careHistory.map(care => care.elapsedMinutes);
      })();
    }, { chapter, grams });
    for (const [i, minutes] of times.entries()) {
      const clock = page.locator(t("vt-care-time")).filter({ hasText: `提供から${minutes}分　調整 ${i + 1}/${times.length}` });
      await clock.waitFor();
      assert(await clock.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1));
      assert.equal(await page.locator("#stage .care-coals, #stage .pull-care").count(), 0);
      await page.locator(t("vt-care-fresh-0")).tap();
      if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/judging-${minutes}.png` });
      await page.locator(t("vt-care-confirm")).tap();
      await page.locator(t("vt-care-return")).tap();
      await page.locator(t("vt-craft-result-next")).tap();
    }
    assert.deepEqual(await page.evaluate(() => window.careRun), times);
  }, { ...TALL, viewport, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("narus-adjustments-before-the-tournament", async (page) => {
    await waitScene(page, "title");
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const state = newGame();
      Object.assign(state, { phase: "daily", chapter: 1, day: 7 });
      (await import("./js/core/ui.js")).clearScreen();
      const cs = (await import("./js/craft/practice.js")).newCarePracticeSession("rehearsal");
      cs.practiceKind = "midcheck";
      cs.holes.score = 93;
      cs.heat.score = 93;
      (await import("./js/craft/session.js")).openBench(cs, {});
      const { SE } = await import("./js/core/audio.js");
      window.careStarts = 0;
      SE.introImpact = () => window.careStarts++;
      const { runCare } = await import("./js/craft/pull.js");
      window.careRun = (async () => {
        for (const round of [1, 2]) await runCare(cs, { round });
        return cs.careHistory.map((care) => care.coalsDetail);
      })();
    });
    for (const round of [1, 2]) {
      await page.locator(t("vt-care-fresh-0")).tap();
      assert(await page.locator(t("vt-craft-intro")).isHidden());
      assert.equal(await page.locator("#stage .care-coals, #stage .pull-play, #stage .pull-care").count(), 0);
      await page.locator(t("vt-care-confirm")).tap();
      await page.locator(t("vt-care-pull")).tap();
      if (round === 1) {
        await page.evaluate(async () => (await import("./js/core/ui.js")).toast("なる「……っし 出した お前は？」", { ms: 3200 }));
        const notice = page.locator(".vt-notice").filter({ hasText: "お前は？" });
        await notice.waitFor();
        const meter = await page.locator(".vtc-rank").boundingBox();
        const card = await notice.boundingBox();
        assert(meter?.width > 0 && card.x + card.width <= meter.x, "Naru's whole notice fits beside the visible rank");
        assert(await notice.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight));
      }
      await page.locator(".vtc-pull-dial .vtc-pull-pointer").waitFor();
      const { PULL_DIAL_CELLS } = await page.evaluate(() => import("./js/craft/art.js").then(({ PULL_DIAL_CELLS }) => ({ PULL_DIAL_CELLS })));
      assert.equal(await page.locator(".vtc-pull-dial").getAttribute("data-cell-count"), String(PULL_DIAL_CELLS));
      assert.equal(await page.locator(".vtc-runaway-alert").innerText(), "");
      assert(await page.locator(t("vt-craft-intro")).isHidden());
      assert.match(await page.locator(t("vt-pull-serve")).innerText(), /整え終える/);
      await page.locator(t("vt-pull-stop")).tap();
      await page.locator(t("vt-pull-serve")).tap();
      await page.locator(t("vt-craft-result-next")).tap();
      assert.equal(await page.evaluate(() => document.documentElement.dataset.rotateGuard), undefined);
    }
    assert.equal(await page.evaluate(() => window.careStarts), 0);
    const history = await page.evaluate(() => window.careRun);
    assert.deepEqual(history.map(({ count, place }) => [count, place]), [[1, "std"], [1, "std"]]);
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("portrait-transitions-keep-the-rotate-hint-hidden", async (page) => {
    await waitScene(page, "title");
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      Object.assign(newGame(), { chapter: 1, day: 8, slot: 2, phase: "daily" });
      const { tonariMenu } = await import("./js/daily/tonari.js");
      void tonariMenu();
    });
    await waitScene(page, "menu");
    await page.evaluate(() => {
      window.rotateFlashes = [];
      document.addEventListener("rotateguardchange", () => {
        if (document.documentElement.dataset.rotateGuard) window.rotateFlashes.push(document.body.dataset.screen);
      });
    });
    await page.locator(t("vt-chip-back")).tap();
    await page.locator("#screen > .sub-menu.done").waitFor({ state: "attached" });
    await page.waitForTimeout(3500); // 次の場面の素材を待つ。旧版では3秒で回転案内が出た。
    await page.evaluate(async () => {
      const { newSession, openBench } = await import("./js/craft/session.js");
      const { stepVent } = await import("./js/craft/steps.js");
      const cs = newSession("practice");
      openBench(cs, {});
      window.chooseVent = stepVent(cs);
    });
    await page.locator(t("opt-closed")).tap();
    await page.evaluate(async () => {
      await window.chooseVent;
      (await import("./js/core/ui.js")).retireScreen();
    });
    await waitScene(page, "cover");
    await page.evaluate(async () => { void (await import("./js/daily/tonari.js")).tonariMenu(); });
    await waitScene(page, "menu");
    assert.deepEqual(await page.evaluate(() => window.rotateFlashes), []);
  }, { ...TALL, pageEntry: entry });

  await check("craft-pack-and-steam-timer-in-the-shell", async (page) => {
    // パッキングとタイマーは操作中も横の要素が無いことを確認し、縦画面と本編の値を照合する。
    await waitScene(page, "title");
    await page.evaluate(async () => {
      try { localStorage.removeItem("suien_step_intro"); } catch {}
      const core = await import("./js/core/state.js");
      const s = core.newGame(); Object.assign(s, { phase: "daily", chapter: 1, day: 2, slot: 0 });
      (await import("./js/core/ui.js")).clearScreen();
      const { newSession, openBench } = await import("./js/craft/session.js");
      const { stepPack } = await import("./js/craft/steps.js");
      const cs = newSession("tutorial"); window.vtCraft = cs; openBench(cs, {});
      window.packRun = stepPack(cs).then(() => { window.packDone = true; }, (error) => { window.vtCraftError = String(error.stack || error); });
    });
    await waitScene(page, "craft");
    const shell = await page.evaluate(() => ({
      layout: document.querySelector(".vt-shell").dataset.layout, hint: getComputedStyle(document.getElementById("rotate-hint")).display,
      guard: document.documentElement.dataset.rotateGuard || "", hud: document.querySelector(".vt-hud").childElementCount,
    }));
    assert.deepEqual(shell, { layout: "full", hint: "none", guard: "", hud: 0 }, "the craft scene fills the shell, without the rotate hint or the date and money");
    // 初回の「操作の説明」: 器の絵→吸い感→3枚の札を順に明るく抜く（本編は札を出す前なので、外枠は決める前の札を見せる）
    await page.locator(t("vt-craft-tut")).waitFor();
    const live = await page.evaluate(() => document.querySelector("#screen .bench").craftGuide.text);
    const packSpots = [
      { target: ".vtc-pack-vessel", say: "ハガルは葉を入れる器 ボウルとも呼ぶ", live },
      { target: ".vtc > .draw-feel-gauge", say: "水で決めた吸い感に 詰め方が加わる", live },
      { target: ".vtc-card", say: "ふんわりなら軽く 密にすると重くなる", live, last: true },
    ];
    for (const [i, spot] of packSpots.entries()) {
      if (i) await nextSpot(page);
      await expectSpot(page, { index: i + 1, count: packSpots.length, ...spot });
    }
    // 最後の段は「やってみる」で閉じる（ほかを押しても段のまま。本編の説明も開いたまま）
    await nextSpot(page);
    await page.waitForTimeout(150);
    assert.deepEqual(await page.evaluate(() => [document.querySelector('[data-test="vt-craft-tut"]').dataset.index, document.querySelector("#screen .bench").craftGuide.open]), ["3", true]);
    await page.locator(t("vt-craft-tut-go")).tap();
    await page.waitForFunction(() => !document.querySelector("#screen .bench").craftGuide.open);
    // 説明中の札から、操作できる札に切り替わるまで待つ。
    await page.waitForFunction(() => document.querySelector("#screen .bench-panel").craftStep?.selected.value === "normal" && document.querySelector('[data-test="vt-pack-card-normal"]')
      && window.__verticalLook?.scene?.() === "craft" && document.querySelector('[data-test="vt-pack-info"] span')?.textContent);
    await page.locator(t("vt-craft-tut")).waitFor({ state: "hidden" });
    await assertStageParked(page);
    assert.equal(await page.locator("#screen .bench-panel > *, #screen .draw-feel-gauge, #screen .draw-weight-preview").count(), 0, "no hidden packing controls or gauge");
    // 工程の並び（本編の工程。今の工程が光る）・器の絵・3枚の札
    const view = await page.evaluate(() => ({
      now: document.querySelector('[data-test="vt-craft-steps"] li.now')?.dataset.step,
      steps: document.querySelectorAll('[data-test="vt-craft-steps"] li').length, live: document.querySelector("#screen .bench").craftProgress.phases.length,
      cards: [...document.querySelectorAll(".vtc-card")].map((card) => card.dataset.value),
      bowl: new URL(document.querySelector(".vtc-pack-vessel .art").style.backgroundImage.slice(5, -2), document.baseURI).pathname,
      pack: document.querySelector(".vtc-pack-vessel .pack-vessel-art").dataset.pack,
      pressed: document.querySelector('.vtc-card[aria-pressed="true"]')?.dataset.value,
    }));
    assert.equal(view.now, "pack");
    assert.equal(view.steps, view.live, "one circle per step of the bench");
    assert.deepEqual(view.cards, ["fluffy", "normal", "firm"]);
    assert.equal(view.pressed, "normal");
    assert.equal(view.pack, "normal");
    assert(view.bowl.endsWith("/img/ui/making/bowl_packed_normal.webp"), view.bowl);
    // 初回の案内を読み終えたら一言は畳み、選んだ詰め方と効果を残す。助言は顔から読み直せる。
    const packCoach = page.locator(t("vt-craft-coach"));
    const packName = page.locator(`${t("vt-pack-info")} b`);
    assert.equal(await packCoach.getAttribute("aria-expanded"), "false");
    assert(await packName.isVisible());
    await packCoach.locator("img").tap();
    assert.equal(await packCoach.getAttribute("aria-expanded"), "true");
    assert.match(await packCoach.innerText(), /迷えばノーマル/);
    assert(await packName.isHidden());
    await packCoach.locator("img").tap();
    assert(await packName.isVisible());
    for (const viewport of [TALL.viewport, { width: 320, height: 568 }]) {
      await page.setViewportSize(viewport);
      const clearance = await page.locator(".vtc-pack .vtc-card").evaluateAll(cards => cards.map(card =>
        card.querySelector("b").getBoundingClientRect().top - card.querySelector(".pack-vessel-art").getBoundingClientRect().bottom));
      assert(clearance.every(gap => gap >= 0), `packing labels clear the bowl art at ${viewport.height}px: ${clearance}`);
    }
    await page.setViewportSize(TALL.viewport);
    // 詰め方の画面では温度計を出さず、空いた分でハガルを中央へ置く（加熱・蒸らしの温度計はそのまま）
    const packLayout = await page.evaluate(() => {
      const thermo = document.querySelector('[data-test="vt-craft-thermo"]');
      const bowl = document.querySelector(".vtc-pack-vessel");
      const pic = bowl?.closest(".vtc-pic") || bowl?.parentElement;
      const br = bowl.getBoundingClientRect(), pr = pic.getBoundingClientRect();
      return { thermoHidden: !thermo || thermo.hidden || getComputedStyle(thermo).display === "none",
        bowlWidth: br.width, bowlHeight: br.height, bowlCenterX: br.x + br.width / 2, picCenterX: pr.x + pr.width / 2 };
    });
    assert.equal(packLayout.thermoHidden, true, "thermometer stays hidden on the packing screen");
    assert(packLayout.bowlWidth > 0 && packLayout.bowlHeight > 0, "the selected bowl is visible");
    assert(Math.abs(packLayout.bowlCenterX - packLayout.picCenterX) <= 8, JSON.stringify(packLayout));
    // 札を押すと本編の選択肢が替わり、器の絵と説明も替わる
    await page.locator(t("vt-pack-card-fluffy")).tap();
    await page.waitForFunction(() => document.querySelector("#screen .bench-panel").craftStep.selected.value === "fluffy");
    await page.waitForFunction(() => document.querySelector('[data-test="vt-pack-card-fluffy"]').getAttribute("aria-pressed") === "true"
      && document.querySelector(".vtc-pack-vessel .pack-vessel-art").dataset.pack === "fluffy"
      && new URL(document.querySelector(".vtc-pack-vessel .art").style.backgroundImage.slice(5, -2), document.baseURI).pathname.endsWith("/img/ui/making/bowl_packed_airy.webp"));
    const info = await page.evaluate(() => ({ shell: document.querySelector('[data-test="vt-pack-info"] b').textContent, live: document.querySelector("#screen .bench-panel").craftStep.selected.label }));
    assert.deepEqual(info, { shell: "ふんわり", live: "ふんわり" });
    assert.match(await page.locator(t("vt-pack-info")).innerText(), /温まりやすい/);
    const draw = page.locator(".vtc > .draw-feel-gauge");
    assert.equal(await draw.getAttribute("data-current"), "0");
    assert.equal(await draw.getAttribute("data-forecast"), "-0.375");
    assert.equal(await draw.locator(".draw-gauge-value").textContent(), "普通");
    assert.match(await draw.getAttribute("aria-label"), /完成予想　普通（さらに軽く）/);
    assert(await draw.locator(".draw-gauge-value").isVisible() && await draw.locator(".draw-gauge-preview").isVisible());
    // 「？」で本編の説明を開くと、同じスポットライトで見せる。画面の大きさが変わると抜く所と吹き出しを置き直す。「閉じる」で本編の説明を閉じる
    await page.locator(t("vt-craft-help")).tap();
    await page.waitForFunction(() => document.querySelector("#screen .bench").craftGuide.open);
    await expectSpot(page, { index: 1, count: packSpots.length, ...packSpots[0], review: true });
    await page.setViewportSize(SHORT.viewport);
    await expectSpot(page, { index: 1, count: packSpots.length, ...packSpots[0], review: true });
    await page.setViewportSize(TALL.viewport);
    for (let i = 1; i < packSpots.length; i++) {
      await nextSpot(page);
      await expectSpot(page, { index: i + 1, count: packSpots.length, ...packSpots[i], review: true });
    }
    await page.locator(t("vt-craft-tut-go")).tap();
    await page.waitForFunction(() => !document.querySelector("#screen .bench").craftGuide.open);
    await page.locator(t("vt-craft-tut")).waitFor({ state: "hidden" });
    // 決定で本編の詰め方が決まり、工程が終わる
    await page.locator(t("vt-pack-ok")).tap();
    await page.waitForFunction(() => window.packDone === true || window.vtCraftError);
    assert.equal(await page.evaluate(() => window.vtCraftError || window.vtCraft.pack), "fluffy");

    // 蒸らし時間: 外枠の早見・分・秒・リセットで時間を決め、スタートで本編の工程が進む
    await page.evaluate(async () => {
      const { runSteamTimer } = await import("./js/craft/timer.js");
      window.timerRun = runSteamTimer(window.vtCraft).then(() => { window.timerDone = true; }, (error) => { window.vtCraftError = String(error.stack || error); });
    });
    // 初回の説明: タイマーの絵と液晶→早見→温度計を順に明るく抜く（分・秒とスタートの段は省いた・TRIM10）
    await page.locator(t("vt-craft-tut")).waitFor();
    const timerLive = await page.evaluate(() => document.querySelector("#screen .bench").craftGuide.text);
    const timerSpots = (thermo) => [
      { target: ".vtc-ktimer", say: "葉全体に熱をなじませる工程だ", live: timerLive },
      { target: ".vtc-presets", say: "3分・5分・8分は押せば一発だ 迷ったら5分" },
      { target: thermo ? t("vt-craft-thermo") : t("vt-timer-lcd"), say: "熱の目安を見て 3〜10分の範囲で時間を決めろ", live: timerLive, last: true },
    ];
    for (const [i, spot] of timerSpots(true).entries()) {
      if (i) await nextSpot(page);
      await expectSpot(page, { index: i + 1, count: 3, ...spot });
    }
    await page.locator(t("vt-craft-tut-go")).tap();
    await page.waitForFunction(() => !document.querySelector("#screen .bench").craftGuide.open && document.querySelector("#screen .bench-panel").craftStep?.id === "timer");
    await page.locator(t("vt-timer-start")).waitFor();
    await page.locator(t("vt-craft-tut")).waitFor({ state: "hidden" });
    await assertStageParked(page);
    assert.equal(await page.locator("#screen .bench-panel > *").count(), 0, "no hidden timer controls");
    const clock = () => page.evaluate(() => ({
      live: document.querySelector("#screen .bench-panel").craftStep.seconds,
      shell: document.querySelector('[data-test="vt-timer-lcd"]').getAttribute("aria-label"),
      start: document.querySelector('[data-test="vt-timer-start"]').disabled, liveStart: document.querySelector("#screen .bench-panel").craftStep.disabled.start,
    }));
    // 工程の並びは本編の工程の札を定期の写しで読むので、本編が「蒸らし」を今の工程にして写るまで待つ（遅い環境では説明を閉じた直後はまだ前の写し）
    await page.waitForFunction(() => document.querySelector('[data-test="vt-craft-steps"] li.now')?.dataset.step === "steam", null, { timeout: 5000 });
    assert.deepEqual(await clock(), { live: 0, shell: "蒸らし時間 0分0秒", start: true, liveStart: true }, "start waits for a time");
    await page.locator(t("vt-timer-preset-5")).tap();
    await page.waitForFunction(() => document.querySelector("#screen .bench-panel").craftStep.seconds === 300);
    await page.waitForFunction(() => document.querySelector('[data-test="vt-timer-preset-5"]').getAttribute("aria-pressed") === "true");
    await page.locator(t("vt-timer-min")).tap();
    await page.waitForFunction(() => document.querySelector("#screen .bench-panel").craftStep.seconds === 360);
    await page.locator(t("vt-timer-sec")).tap();
    await page.waitForFunction(() => document.querySelector("#screen .bench-panel").craftStep.seconds === 370);
    // 絵の物理ボタンも同じ（リセット）
    await page.locator(t("vt-timer-key-reset")).tap();
    await page.waitForFunction(() => document.querySelector("#screen .bench-panel").craftStep.seconds === 0);
    await page.locator(t("vt-timer-preset-3")).tap();
    await page.locator(t("vt-timer-key-sec")).tap();
    await page.waitForFunction(() => document.querySelector("#screen .bench-panel").craftStep.seconds === 190);
    await page.waitForFunction(() => document.querySelector('[data-test="vt-timer-lcd"]').getAttribute("aria-label") === "蒸らし時間 3分10秒");
    assert.deepEqual(await clock(), { live: 190, shell: "蒸らし時間 3分10秒", start: false, liveStart: false });
    // 温度計は本編の蒸らし後の目安（幅）を写す
    const thermo = await page.evaluate(() => ({ mode: document.querySelector('[data-test="vt-craft-thermo"]').dataset.mode,
      shown: !document.querySelector('[data-test="vt-craft-thermo"]').hidden, range: !document.querySelector(".vtc-th-range").hidden }));
    assert.deepEqual(thermo, { mode: "forecast", shown: true, range: true });
    // 「？」: 温度計が出た後は、温度計の目安の段で温度計を明るく抜く。「閉じる」で本編の説明を閉じ、決めた時間はそのまま
    await page.locator(t("vt-craft-help")).tap();
    await page.waitForFunction(() => document.querySelector("#screen .bench").craftGuide.open);
    for (const [i, spot] of timerSpots(true).entries()) {
      if (i) await nextSpot(page);
      await expectSpot(page, { index: i + 1, count: 3, ...spot, review: true });
    }
    await page.locator(t("vt-craft-tut-go")).tap();
    await page.waitForFunction(() => !document.querySelector("#screen .bench").craftGuide.open);
    await page.locator(t("vt-craft-tut")).waitFor({ state: "hidden" });
    assert.deepEqual(await clock(), { live: 190, shell: "蒸らし時間 3分10秒", start: false, liveStart: false });
    await page.locator(t("vt-timer-start")).tap();
    await page.waitForFunction(() => window.timerDone === true || window.vtCraftError);
    assert.deepEqual(await page.evaluate(() => window.vtCraftError || { seconds: window.vtCraft.steamSeconds, min: window.vtCraft.steamMin }), { seconds: 190, min: 190 / 60 });
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("craft-rainy-day-shows-the-humidity-chip", async (page) => {
    // RNY02（2026-12-11）: 雨の日の一台は、工程の並びの下に「雨 湿気で熱が入りにくい」の札を出し、蒸らし時間のスミさんは長めに蒸らせと言う。
    // 晴れの日は札を出さず、いつもの一言のまま。札は工程の並び・ランクと重ならない。
    // 2026-12-12 オーナー「ずっと出てると邪魔なのでシーシャメイクスタートの時に少し出る」: 札は導入が去ってから数秒だけ出て消え、同じ一台ではもう出ない
    const open = async (rainy) => {
      await page.reload();
      await waitScene(page, "title");
      await page.evaluate(async (rainy) => {
        localStorage.setItem("suien_step_intro", "off");
        const core = await import("./js/core/state.js");
        Object.assign(core.newGame(), { phase: "daily", chapter: 1, day: 5, slot: 0 });
        (await import("./js/core/ui.js")).clearScreen();
        const { newSession, openBench } = await import("./js/craft/session.js");
        const cs = newSession("practice");
        cs.environment = { ...cs.environment, rainy };
        openBench(cs, {});
        (await import("./js/craft/timer.js")).runSteamTimer(cs).catch((error) => { window.vtCraftError = String(error.stack || error); });
      }, rainy);
      await page.locator(`${t("vt-craft")}[data-step="timer"]`).waitFor();
      await page.waitForFunction((say) => document.querySelector(".vtc-telop")?.textContent.includes(say) || window.vtCraftError,
        rainy ? "いつもより長めに蒸らせ" : "迷ったら5分");
      if (rainy) await page.waitForFunction(() => !document.querySelector('[data-test="vt-craft-weather"]').hidden || window.vtCraftError, null, { timeout: 8000 });
      return page.evaluate(() => {
        const box = (node) => { const r = node.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
        const chip = document.querySelector('[data-test="vt-craft-weather"]');
        return { error: window.vtCraftError || null, shown: !chip.hidden, text: chip.textContent, label: chip.getAttribute("aria-label"),
          introGone: document.querySelector('[data-test="vt-craft-intro"]').hidden,
          chip: box(chip), steps: box(document.querySelector(".vtc-steps")), rank: box(document.querySelector(".vtc-rank")) };
      });
    };
    const dry = await open(false);
    assert.equal(dry.error, null);
    assert.equal(dry.shown, false, "a dry day has no rain chip");
    await page.waitForTimeout(2500);
    assert.equal(await page.locator(t("vt-craft-weather")).isHidden(), true, "a dry day never flashes the rain chip");
    const wet = await open(true);
    assert.equal(wet.error, null);
    assert.equal(wet.shown, true, "a rainy day shows the rain chip");
    assert.equal(wet.introGone, true, "the rain chip waits for the SHISHA MAKE START intro to leave");
    assert.equal(wet.text, "雨湿気で熱が入りにくい");
    assert.equal(wet.label, "雨の日。湿気で熱が入りにくい");
    assert(wet.chip.top >= wet.steps.bottom - 0.5, `the chip sits below the step row: ${JSON.stringify(wet)}`);
    assert(wet.chip.right <= wet.rank.left || wet.chip.top >= wet.rank.bottom, `the chip clears the rank: ${JSON.stringify(wet)}`);
    // 少し出たら消え、同じ一台の間はもう出ない（スミさんの一言は残る）
    await page.locator(t("vt-craft-weather")).waitFor({ state: "hidden", timeout: 8000 });
    await page.waitForTimeout(1500);
    assert.equal(await page.locator(t("vt-craft-weather")).isHidden(), true, "the rain chip does not come back for the same shisha");
    assert.match(await page.locator(".vtc-telop").textContent(), /いつもより長めに蒸らせ/);
  }, { ...TALL, pageEntry: entry });

  /** 作業台を開いて、本編の工程の関数を走らせる（自動の craftTest は使わない）。終わると window.vtStepDone、失敗は window.vtCraftError。 */
  const runCraftStep = (page, { module, fn, mode = "tutorial", setup = null, skins = {} }) => page.evaluate(async ({ module, fn, mode, setup, skins }) => {
    try { localStorage.removeItem("suien_step_intro"); } catch {}
    const core = await import("./js/core/state.js");
    const s = core.newGame(); Object.assign(s, { phase: "daily", chapter: 1, day: 2, slot: 0 });
    for (const [tool, id] of Object.entries(skins)) {
      const { claimSkin, equipSkin } = await import("./js/core/tool-skins.js");
      claimSkin(s, id);
      equipSkin(s, tool, id);
    }
    (await import("./js/core/ui.js")).clearScreen();
    const { newSession, openBench } = await import("./js/craft/session.js");
    const cs = newSession(mode); window.vtCraft = cs;
    if (setup) Object.assign(cs, setup);
    // 作業台が画面に入る前に初回説明を呼ぶと、画面を離れた扱いで終了する。
    await openBench(cs, {}).ready;
    window.vtStepDone = false;
    (await import(module))[fn](cs).then(() => { window.vtStepDone = true; }, (error) => { window.vtCraftError = String(error.stack || error); });
  }, { module, fn, mode, setup, skins });
  const assertNoWorkerScene = async page => {
    assert.equal(await page.locator("#screen .bench-worker, #screen .thermal-backdrop, #screen .panel-smoke").count(), 0);
    await assertStageParked(page);
  };
  // 縦専用では操作盤を作らない。どちらの経路も、表示用に丸める前の実水量を確かめる。
  const waitForWater = async page => {
    // 説明中にも注水ボタンは有効に見える。ガイドを閉じた後に本編が置く水入れの要素を待つ。
    await page.locator(`#screen ${t("water-step")}`).evaluate(step => {
      window.testWaterReading = () => step.verticalWater?.reading ?? {
        level: Number(step.querySelector('[data-test="water-meter"]').getAttribute("aria-valuenow")) / 100,
        flow: step.dataset.flow, zone: step.dataset.zone, tilt: Number(step.dataset.tilt) / 100,
      };
    });
    await page.locator(`${t("vt-water-pour")}:not([disabled])`).waitFor();
  };
  const waterPercent = page => page.evaluate(() => window.testWaterReading().level * 100);
  await check("vertical-water-without-worker-scene", async page => {
    await waitScene(page, "title");
    await runCraftStep(page, { module: "./js/craft/water-view.js", fn: "stepWater" });
    await waitScene(page, "craft");
    await page.locator(t("vt-craft-intro-skip")).tap();
    assert(await page.locator(t("vt-craft-intro")).isHidden(), "a tap in the middle skips the whole opening");
    await page.locator(t("vt-craft-tut")).waitFor();
    assert.equal(await page.locator(t("vt-craft-tut")).getAttribute("data-index"), "1", "skipping does not also advance the guide");
    await assertNoWorkerScene(page);
    await finishSpots(page);
    await waitForWater(page);
    await assertNoWorkerScene(page);
    assert.equal(await page.locator("#stage .craft-water, #stage [data-test=water-step] > *").count(), 0, "portrait has no hidden water controls");
    await holdShell(page, "vt-water-pour", 300);
    assert(await waterPercent(page) > 0);
    assert.equal(await page.locator("#stage [data-test=water-step] > *").count(), 0, "pouring does not add controls to the hidden stage");
    assert.equal(await page.evaluate(() => window.vtCraftError || ""), "");
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("first-steam-dodge-guide-fits-in-portrait", async (page) => {
    const desktopControls = [];
    page.on("request", request => {
      const path = new URL(request.url()).pathname;
      if (/\/steam_(?:stick_simple_base|refresh_simple|precision_simple)\.webp$/.test(path)) desktopControls.push(path);
    });
    await waitScene(page, "title");
    await runCraftStep(page, {
      module: "./js/craft/steam.js", fn: "runSteamDodge", setup: { steamSeconds: 300 },
    });
    const shell = page.locator(`${t("vt-craft")}[data-step="dodge"]`);
    const guide = shell.locator(t("vt-craft-tut"));
    const close = guide.locator(t("vt-craft-tut-go"));
    await guide.waitFor();
    await expectSpot(page, { index: 1, count: 5, target: ".dodge-core", say: "ハート中央の白丸に雑念が触れると当たる" });
    await nextSpot(page);
    await expectSpot(page, { index: 2, count: 5, target: t("dodge-pad"), say: "ハートは画面やスティックのドラッグで動かせる" });
    await nextSpot(page);
    await expectSpot(page, { index: 3, count: 5, target: t("dodge-precision"), say: "狭い隙間は『精密』でゆっくり もう一度押せば戻る" });
    await nextSpot(page);
    await expectSpot(page, { index: 4, count: 5, target: t("dodge-refresh"), say: "囲まれたらリフレッシュで周りの雑念を払え" });
    await nextSpot(page);
    await expectSpot(page, { index: 5, count: 5, target: ".dodge-core", say: "ハートが当たると心が乱れ 次の吸い出しにペナルティが出る", last: true });
    const button = await close.boundingBox(), frame = await shell.boundingBox();
    assert(button && frame && button.x >= frame.x && button.y >= frame.y
      && button.x + button.width <= frame.x + frame.width && button.y + button.height <= frame.y + frame.height,
    "The button to close the guide fits in the portrait screen");
    assert.equal(await shell.locator(t("steam-clock")).textContent(), "05:00");
    await assertStageParked(page);
    assert.equal(await page.locator("#screen .steam, .vtc-dodge-status .clock-art, .vtc-dodge-input img").count(), 0);
    await close.tap();
    await guide.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.querySelector(".bench").dataset.helpPaused === "false");
    assert.equal(await page.locator("#screen .bench-panel").evaluate(node => node.inert), false);
    assert.deepEqual(desktopControls, [], "縦の操作に表示されない横用の絵を読み込まない");
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });
  async function rotateBench(page) {
    await page.setViewportSize({ width: 844, height: 390 });
    // 縦専用の現在は外枠を維持し、横向きの間は操作を回転案内で覆う。
    await page.waitForFunction(() => document.documentElement.dataset.rotateGuard === "true");
    assert(await page.locator("#rotate-hint .portrait-required").isVisible());
    await page.setViewportSize(TALL.viewport);
    await page.waitForFunction(() => !document.documentElement.dataset.rotateGuard);
    await waitScene(page, "craft");
    await assertCraftShell(page, "rotation");
  }
  const pullSpokes = page => page.locator(".vtc-pull-bands .vtc-pull-lines");
  const assertEvenPullSpokes = async (page, divisions) => {
    const bearings = await pullSpokes(page).evaluate(path => {
      const angles = [], samples = 1800;
      let first = -1;
      for (let i = 0; i <= samples; i++) {
        const angle = Math.PI * (1 - i / samples);
        const point = new DOMPoint(100 + Math.cos(angle) * 76, 100 - Math.sin(angle) * 76);
        if (path.isPointInStroke(point)) {
          if (first < 0) first = i;
        } else if (first >= 0) {
          angles.push((first + i - 1) / (2 * samples));
          first = -1;
        }
      }
      if (first >= 0) angles.push((first + samples) / (2 * samples));
      return angles;
    });
    assert.equal(bearings.length, divisions - 1, JSON.stringify(bearings));
    assert(bearings.every((bearing, i) => Math.abs(bearing - (i + 1) / divisions) < .001), JSON.stringify(bearings));
    return pullSpokes(page).getAttribute("d");
  };
  await check("first-brew-mix-shows-all-flavors", async page => {
    await waitScene(page, "title");
    await page.clock.install();
    await page.evaluate(async () => {
      try { localStorage.removeItem("suien_step_intro"); } catch {}
      const core = await import("./js/core/state.js");
      Object.assign(core.newGame(), { phase: "daily", chapter: 1, day: 1, slot: 0 });
      (await import("./js/core/ui.js")).clearScreen();
      const { newSession, openBench } = await import("./js/craft/session.js");
      const { configureFirstBrew } = await import("./js/chapters/first-brew.js");
      const { TUTORIAL_STEPS } = await import("./js/chapters/ch1.js");
      const { stepWater } = await import("./js/craft/water-view.js");
      const { stepMix, stepPack } = await import("./js/craft/steps.js");
      const cs = configureFirstBrew(newSession("tutorial"));
      cs.onboarding = true;
      await openBench(cs, { steps: TUTORIAL_STEPS, entryStep: "water" }).ready;
      window.firstMix = stepWater(cs).then(() => stepMix(cs));
      window.firstPack = window.firstMix.then(() => stepPack(cs));
      window.firstMixSession = cs;
    });
    const rank = page.locator(t("vt-craft-rank"));
    await page.getByRole("button", { name: "注水スタート" }).tap();
    await waitForWater(page);
    assert.equal(await rank.isHidden(), true);
    // 46%付近で確実に指を離す。描画や通信が遅くても、検査中に次の帯まで注がない。
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 500));
    try {
      await holdShell(page, "vt-water-pour", 0, async () => {
        await page.clock.fastForward(4600);
        await page.clock.runFor(64);
        await rank.waitFor();
        assert(await waterPercent(page) >= 46);
        assert.equal(await page.locator(t("vt-water-ok")).isDisabled(), true, "the first order waits for the pour to stop");
      });
    } finally { await page.clock.resume(); }
    await page.locator(`${t("vt-water-ok")}:not([disabled])`).waitFor();
    const firstWater = await waterPercent(page);
    assert(firstWater >= 44 && firstWater < 48, `the first order needs light water: ${firstWater}`);
    await page.locator(t("vt-water-ok")).tap();
    await finishSpots(page);
    await page.locator(t("vt-craft-tut")).waitFor({ state: "hidden" });
    await page.locator(t("vt-mix-select-mint")).waitFor();
    assert.equal(await page.locator(".vtc-scale-digits").innerText(), "0.0g");
    assert.equal(await rank.isHidden(), true);
    assert(await page.locator(".vtc > .draw-feel-gauge").isHidden(), "the draw gauge starts at packing");
    assert.equal(await page.locator(".vtc-steps > [data-step=water].done").count(), 1);
    await page.evaluate(() => document.fonts.ready);

    const leaves = page.locator(".vtc-leaves");
    const readLayout = () => leaves.evaluate(list => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      const bowl = rect(".vtc-scale-vessel"), coach = rect(".vtc-coach");
      const digits = rect(".vtc-scale-digits"), thermometer = rect(".vtc-th-bar");
      const bench = rect(".vtc[data-step=mix]"), controls = rect(".vtc-ctrl");
      const footer = rect(".vtc-mix-footer");
      const shelf = list.getBoundingClientRect();
      const rows = [...list.querySelectorAll(".vtc-leaf")].map(row => {
        const box = row.getBoundingClientRect();
        return {
          id: row.dataset.test.replace("vt-mix-select-", ""), bottom: box.bottom, right: box.right,
          hit: row.contains(document.elementFromPoint(box.x + box.width / 2, box.bottom - 2)),
        };
      });
      return { scrollLeft: list.scrollLeft, shelfRight: shelf.right, shelfBottom: shelf.bottom, footerTop: footer.top, rows,
        bowlWidth: bowl.width / bench.width, controlHeight: controls.height / bench.height,
        gaugeClear: thermometer.height > 0 && thermometer.bottom <= digits.bottom + 1.5 * digits.height,
        bowlClear: bowl.top >= rect(".vtc-steps").bottom && bowl.bottom <= coach.top && bowl.right <= thermometer.left,
        digitsClear: digits.width > 0 && digits.bottom <= coach.top };
    });
    for (const viewport of [TALL.viewport, SHORT.viewport, { width: 320, height: 568 }]) {
      await page.setViewportSize(viewport);
      const layout = await readLayout();
      assert(layout.controlHeight < .4 && layout.bowlWidth > .3, `the bowl keeps room above the controls ${JSON.stringify(layout)}`);
      assert(layout.bowlClear && layout.digitsClear, `the bowl and grams stay between the steps, the coach and the gauge ${JSON.stringify(layout)}`);
      assert(layout.gaugeClear, `the temperature gauge ends near the scale ${JSON.stringify(layout)}`);
      assert.equal(layout.scrollLeft, 0, "the leaf list starts at the left");
      assert.deepEqual(layout.rows.map(row => row.id), ["lemon", "orange", "mint"]);
      for (const row of layout.rows) {
        assert(row.hit && row.right <= layout.shelfRight + 1 && row.bottom <= Math.min(layout.shelfBottom, layout.footerTop),
          `${viewport.height}px: ${row.id} is fully visible above the confirm button ${JSON.stringify(layout)}`);
      }
      if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/4422-first-mix-${viewport.height}.png` });
    }
    const lemonDetail = page.locator(`${t("vt-flavor-info-lemon")} strong`);
    assert.equal((await lemonDetail.textContent()).trim(), "レモン");
    assert(Number(await lemonDetail.evaluate(node => getComputedStyle(node).fontWeight)) >= 700);
    assert(!/酸味/.test(await page.locator(t("vt-flavor-info-lemon")).innerText()));
    const icon = page.locator(`${t("vt-mix-select-lemon")} .vtc-leaf-tags i`).first();
    assert((await icon.boundingBox()).width >= 15, "the attribute icons keep a larger minimum size");
    const mint = page.locator(t("vt-mix-select-mint"));
    const plus = page.locator(t("vt-mix-plus-mint"));
    await mint.tap();
    assert.equal(await page.locator(".vtc-scale .vtc-packet").count(), 0, "the package stays on the shelf");
    assert(await mint.locator(".vtc-packet img").isVisible());
    // #5956（オーナー決定 2026-12-22）: 棚のタップでも＋ボタンと同じく1g入る。旧仕様の「選ぶだけでは量は変わらない」から変更。
    assert.equal(await page.evaluate(() => window.firstMixSession.mix.mint || 0), 1, "tapping a leaf weighs 1g, like the plus button");
    await rank.waitFor();
    assert.equal(await rank.getAttribute("aria-label"), "制作ランク D");
    await page.locator(t("vt-mix-minus-mint")).tap();
    await rank.waitFor({ state: "hidden" });
    await plus.tap();
    assert.equal(await page.evaluate(() => window.firstMixSession.mix.mint), 1);
    assert.equal(await mint.getAttribute("aria-pressed"), "true");
    await mint.tap();
    assert.equal(await page.evaluate(() => window.firstMixSession.mix.mint), 2, "reselecting the current leaf adds another gram, like the plus button");
    await plus.tap();
    assert.equal(await page.evaluate(() => window.firstMixSession.mix.mint), 3);
    for (let i = 3; i < 12; i++) await plus.tap();
    await mint.tap();
    assert(await plus.isDisabled());
    assert.equal(await page.evaluate(() => window.firstMixSession.mix.mint), 12, "another tap respects bowl capacity");
    await page.locator(t("vt-mix-ok")).tap();
    await page.evaluate(() => window.firstMix);
    assert.equal(await page.evaluate(() => window.firstMixSession.mix.mint), 12);
    await finishSpots(page);
    const packConfirm = page.locator(`${t("vt-pack-ok")}:not([disabled])`);
    await packConfirm.waitFor();
    const packDraw = page.locator(".vtc > .draw-feel-gauge");
    await packDraw.waitFor({ state: "visible" });
    assert.equal(await packDraw.getAttribute("data-feel"), "軽い");
    assert.equal(await page.locator(t("vt-pack-card-normal")).getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator(".vtc-pack .vtc-card.recommended").count(), 0);
    await packConfirm.tap();
    await page.evaluate(() => window.firstPack);

    // 店の練習で候補が多いときも、横送りで最後の札まで触れる。
    await page.evaluate(async () => {
      const { addFlavorStock } = await import("./js/daily/shop.js");
      const { newSession, openBench } = await import("./js/craft/session.js");
      for (const id of ["orange", "blueberry", "strawberry", "grape", "watermelon", "pineapple", "cinnamon", "peach"]) addFlavorStock(id, 50);
      const cs = newSession("rehearsal");
      cs.preparation = { previous: { mix: { mint: 9, lemon: 3 } } };
      openBench(cs, { steps: [["mix", "配合"]] });
      window.practiceMix = (await import("./js/craft/steps.js")).stepMix(cs);
    });
    await page.locator(t("vt-mix-select-peach")).waitFor({ state: "attached" });
    await page.locator(t("vt-mix-reuse")).tap();
    await page.locator(".vtc-scale-digits").filter({ hasText: "12.0g" }).waitFor();
    const before = await readLayout();
    assert(before.rows.at(-1).right > before.shelfRight, "the practice list starts with more cards off to the right");
    const box = await leaves.boundingBox();
    const client = await page.context().newCDPSession(page);
    const sendTouch = (type, x) => client.send("Input.dispatchTouchEvent", {
      type, touchPoints: type === "touchEnd" ? [] : [{ x, y: box.y + box.height / 2 }],
    });
    const startX = box.x + box.width * .84;
    // タッチを離しても慣性とスナップが続く。末尾の検査用スクロールは止まってから行う。
    await leaves.evaluate(list => list.addEventListener("scrollend", () => { list.dataset.swipeEnded = ""; }, { once: true }));
    await sendTouch("touchStart", startX);
    for (let i = 1; i <= 8; i++) await sendTouch("touchMove", startX - box.width * .075 * i);
    await sendTouch("touchEnd");
    await page.waitForFunction(() => document.querySelector(".vtc-leaves").scrollLeft > 0);
    assert.match(await page.locator(".vtc-scale-digits").innerText(), /^12\.0g$/, "a swipe does not add 1g");
    // A swipe at full bowl could mask an accidental tap, so check selection stayed on the original item as well.
    assert.equal(await page.locator(t("vt-mix-select-" + before.rows[0].id)).getAttribute("aria-pressed"), "true");
    await client.detach();
    await page.locator(".vtc-leaves[data-swipe-ended]").waitFor();
    await leaves.evaluate(list => { list.scrollLeft = list.scrollWidth; });
    const after = await readLayout();
    const last = after.rows.at(-1);
    assert(after.scrollLeft > 0 && last.hit && last.right <= after.shelfRight + 1,
      `the last practice card is fully tappable at the end of the shelf ${JSON.stringify(after)}`);
    assert.equal(after.footerTop, before.footerTop, "scrolling the leaves keeps the footer in place");
    const lastTile = page.locator(t("vt-mix-select-" + last.id));
    await lastTile.tap();
    assert.equal(await lastTile.getAttribute("aria-pressed"), "true");
    assert(await page.locator(t("vt-mix-plus-" + last.id)).isDisabled());
    await page.locator(t("vt-mix-select-lemon")).tap();
    assert.equal(await page.locator(t("vt-mix-select-lemon")).getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator(".vtc-scale-digits").innerText(), "12.0g");
    const mixAdvice = page.locator(t("vt-craft-coach"));
    await page.locator(t("vt-mix-minus-lemon")).tap();
    await page.locator(t("vt-mix-minus-lemon")).tap();
    await mixAdvice.filter({ hasText: "レモンをあと1g" }).waitFor();
    await page.locator(t("vt-mix-select-mint")).tap();
    await page.locator(t("vt-mix-plus-mint")).tap();
    await mixAdvice.filter({ hasText: "ほかの葉を減らしてレモンをあと1g" }).waitFor();
    assert(await page.locator(t("vt-mix-ok")).isDisabled());
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  // #4841: 作りパートに入る時の導入（一台に一度・全画面・タップでスキップ）、温度計に重ならない説明の吹き出し、札の枠に収まる商品画像、
  // 太い葉の名前、葉を足す時の控えめな音（減らす時は今までどおりのクリック）。
  await check("craft-mix-intro-bubble-and-shelf", async page => {
    await waitScene(page, "title");
    await page.evaluate(async () => {
      window.craftStarts = 0;
      (await import("./js/core/audio.js")).SE.introImpact = () => window.craftStarts++;
    });
    await runCraftStep(page, { module: "./js/craft/steps.js", fn: "stepMix", mode: "practice",
      setup: { orderFlavorIds: ["lemon", "mint", "double_apple", "orange", "blueberry", "strawberry"] } });
    const intro = page.locator(t("vt-craft-intro"));
    await intro.waitFor();
    assert.equal(await intro.evaluate(node => getComputedStyle(node).pointerEvents), "none", "the artwork passes taps to the skip button");
    assert.deepEqual(await intro.evaluate(node => [
      node.querySelector(".vtc-intro-kicker").textContent,
      node.querySelector(".vtc-intro-word").textContent,
      node.querySelectorAll(".vtc-intro-word span").length,
      node.querySelector(".vtc-intro-hero").src.endsWith("/ui/vertical-craft/hajime-start.jpg"),
    ]), ["SHISHA MAKE", "START", 5, true]);
    assert.deepEqual(await intro.evaluate(node => {
      const art = node.querySelector(".vtc-intro-title"), hero = node.querySelector("img");
      return [art.offsetWidth === node.clientWidth, art.offsetHeight === node.clientHeight, hero.offsetHeight > node.clientHeight * .8];
    }), [true, true, true], "the opening fills the crafting scene and the portrait occupies most of its height");
    await page.locator(t("vt-craft-tut")).waitFor();
    const bubble = await page.evaluate(() => {
      const coach = document.querySelector('[data-test="vt-craft-tut-coach"]').getBoundingClientRect();
      const thermo = document.querySelector('[data-test="vt-craft-thermo"]').getBoundingClientRect();
      return { coachRight: coach.right, thermoLeft: thermo.left };
    });
    assert(bubble.coachRight < bubble.thermoLeft, `Sumi's bubble stops before the thermometer ${JSON.stringify(bubble)}`);
    await intro.waitFor({ state: "hidden" });
    assert.equal(await page.evaluate(() => window.craftStarts), 1);
    await finishSpots(page);
    await page.locator(t("vt-mix-select-strawberry")).waitFor();
    const shelf = await page.locator(".vtc-leaves").evaluate(list => [...list.querySelectorAll(".vtc-leaf")].map(tile => {
      const a = tile.getBoundingClientRect(), b = tile.querySelector(".vtc-packet").getBoundingClientRect();
      return { id: tile.dataset.test, inside: [b.top - a.top, a.bottom - b.bottom, b.left - a.left, a.right - b.right].map(v => Math.round(v)),
        weight: Number(getComputedStyle(tile.querySelector(".vtc-leaf-name")).fontWeight) };
    }));
    for (const tile of shelf) {
      assert(tile.inside.every(v => v >= 1), `${tile.id}: the package stays inside the card ${JSON.stringify(tile)}`);
      assert(tile.weight >= 700, `${tile.id}: the flavor name is bold ${JSON.stringify(tile)}`);
    }
    await page.evaluate(async () => {
      const { SE } = await import("./js/core/audio.js");
      const heard = [], { mixGram, click } = SE;
      SE.mixGram = (fill) => heard.push(["gram", Number(fill.toFixed(3))]);
      SE.click = () => heard.push(["click"]);
      window.restoreMixSe = () => Object.assign(SE, { mixGram, click });
      window.mixHeard = heard;
    });
    await page.locator(t("vt-mix-select-lemon")).tap();
    // #5956: 棚タップでも＋と同じ1gと「gram」の音が入る（旧仕様の「選ぶだけでは無音」から変更）。
    assert.deepEqual((await page.evaluate(() => window.mixHeard)).map(([kind]) => kind), ["gram"]);
    await page.locator(t("vt-mix-plus-lemon")).tap();
    await page.locator(t("vt-mix-plus-lemon")).tap();
    await page.locator(t("vt-mix-minus-lemon")).tap();
    const heard = await page.evaluate(() => { window.restoreMixSe(); return window.mixHeard; });
    assert.deepEqual(heard.map(([kind]) => kind), ["gram", "gram", "gram", "click"], JSON.stringify(heard));
    assert(heard[1][1] > heard[0][1], `the gram sound rises as the bowl fills ${JSON.stringify(heard)}`);
    assert.equal(await intro.isHidden(), true, "the intro plays once per bench");
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });
  await check("craft-supplied-leaf-exchange", async page => {
    await waitScene(page, "title");
    await page.evaluate(async () => {
      const s = (await import("./js/core/state.js")).newGame();
      Object.assign(s, { phase: "tournament", chapter: 1, day: 14, flavorStock: { mint: 2, honey: 4, rose: 1, lemon: 5 } });
      (await import("./js/core/ui.js")).clearScreen();
      const { newSession, openBench } = await import("./js/craft/session.js");
      const cs = newSession("tournament");
      window.vtCraft = cs;
      await openBench(cs, { steps: [["mix", "配合"]], entryStep: "mix" }).ready;
      window.vtMixDone = (await import("./js/craft/steps.js")).stepMix(cs);
    });
    const button = id => page.locator(t("vt-mix-" + id));
    const mix = () => page.evaluate(() => window.vtCraft.mix);
    const stock = () => page.evaluate(async () => (await import("./js/core/state.js")).state.flavorStock);
    await button("base").waitFor();
    assert.deepEqual(await mix(), {});
    assert.equal(await button("base").innerText(), "レモンで10g");
    assert.equal(await page.locator(`${t("vt-craft-coach")} .vtc-say`).innerText(), "レモン2g以上 合計10g");
    const shelf = () => page.locator(".vtc-leaf:visible").evaluateAll(rows => rows.map(row => row.dataset.test.slice("vt-mix-select-".length)));
    await assertStageParked(page);
    assert.equal(await page.locator("#screen .bench-panel > *").count(), 0, "no hidden shelf, controls or thermometer");
    const sourceOrder = await page.locator("#screen .bench-panel").evaluate(panel => panel.craftStep.rows.map(row => row.id));
    const genres = page.locator(".vtc-genres button[data-genre]");
    const genre = id => page.locator(`.vtc-genres button[data-genre="${id}"]`);
    assert.equal(await button("maker").count(), 0);
    assert.equal(await page.locator(".vtc-maker-picker").count(), 0);
    // アルファーヘブンとアフサールが混在する棚を味だけで絞り込む。
    assert.deepEqual([...sourceOrder].sort(), ["honey", "lemon", "mint", "rose"]);
    const tastes = { fruit: ["lemon"], sweet: ["honey"], fresh: ["lemon", "mint"], deep: ["rose"] };
    const ids = Object.keys(tastes);
    assert.deepEqual(await genres.evaluateAll(nodes => nodes.map(node => node.dataset.genre)), ids);
    for (const id of ids) assert(await genre(id).locator("svg").isVisible(), id);
    const expectGenre = async selected => assert.deepEqual(
      await genres.evaluateAll(nodes => nodes.map(node => node.getAttribute("aria-pressed"))),
      ids.map(id => String(id === selected)));
    await expectGenre(null);
    assert.deepEqual(await shelf(), sourceOrder, "the tournament shelf keeps the usual flavor order");
    await genre("deep").tap();
    await button("select-rose").tap();
    // #5956 で棚タップが1g入れるようになったため、銘柄情報の確認後に空へ戻す（土台ボタンは量があると隠れる）。
    await button("minus-rose").tap();
    const rose = page.locator(t("vt-flavor-info-rose"));
    // 選択した銘柄と在庫が読め、同じ所から特徴を開ける。
    const coach = page.locator(t("vt-craft-coach"));
    assert.match(await rose.innerText(), /ローズ/);
    assert.match(await rose.innerText(), /手持ち 1g/);
    await rose.tap();
    await page.getByRole("button", { name: "配合に戻る" }).tap();
    await genre("deep").tap();
    await button("base").tap();
    assert.deepEqual(await mix(), { lemon: 10 });
    await coach.waitFor();
    assert.equal(await coach.getAttribute("aria-expanded"), "true", "exchange hints open immediately");
    assert.equal(await page.locator(".vtc-scale-vessel").getAttribute("data-leaf-tone"), "red");
    assert.equal(await page.locator(".vtc-scale .mix-tint").count(), 0, "the lemon swatch does not tint the cut leaves");
    for (const [id, flavors] of Object.entries(tastes)) {
      await genre(id).tap();
      await expectGenre(id);
      assert.deepEqual(await shelf(), sourceOrder.filter(flavor => flavors.includes(flavor)));
      assert.deepEqual(await mix(), { lemon: 10 }, `filtering by ${id} keeps the mix`);
    }
    await genre("deep").tap();
    await expectGenre(null);
    assert.deepEqual(await shelf(), sourceOrder, "tapping the same taste restores all leaves in order");
    assert.deepEqual(await mix(), { lemon: 10 });
    // #5956: 棚タップ自体が交換の1g目になるため、＋は1回で足りる。
    await button("select-mint").tap();
    await button("plus-mint").tap();
    assert.deepEqual(await mix(), { lemon: 8, mint: 2 });
    await page.locator(".vtc-mix-selected > b").filter({ hasText: "2g20%" }).waitFor();
    assert.equal(await button("select-lemon").locator(".vtc-leaf-grams").textContent(), "8");
    assert.equal(await page.locator(".vtc-scale-digits").innerText(), "10g");
    assert.deepEqual(await shelf(), sourceOrder, "the shelf stays put during an exchange");
    await page.waitForFunction(() => document.querySelector('[data-test="vt-mix-plus-mint"]').disabled);
    await button("minus-mint").tap();
    assert.deepEqual(await mix(), { lemon: 9, mint: 1 });
    await button("base").tap();
    assert.deepEqual(await mix(), {});
    assert.equal((await stock()).mint, 2);
    await button("base").tap();
    await button("plus-mint").tap();
    await button("ok").tap();
    await page.evaluate(() => window.vtMixDone);
    assert.deepEqual(await mix(), { lemon: 9, mint: 1 });
    assert.deepEqual(await stock(), { mint: 1, honey: 4, rose: 1, lemon: 5 });
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });
  await check("craft-mix-and-pull-actions", async page => {
    await waitScene(page, "title");
    await runCraftStep(page, { module: "./js/craft/steps.js", fn: "stepMix" });
    await finishSpots(page);
    const plus = id => page.locator(t("vt-mix-plus-" + id));
    const confirm = page.locator(t("vt-mix-ok"));
    await page.locator(t("vt-mix-select-double_apple")).waitFor();
    const shelf = await page.locator(".vtc-leaves").evaluate(node => {
      const cards = [...node.querySelectorAll(".vtc-leaf")];
      const genresTop = document.querySelector(".vtc-genres").getBoundingClientRect().top;
      const coachBottom = document.querySelector(".vtc-telop").getBoundingClientRect().bottom;
      return { count: cards.length, share: cards[0].offsetWidth / node.clientWidth,
        packetHeight: cards[0].querySelector(".vtc-packet").offsetHeight, commentGap: genresTop - coachBottom };
    });
    assert.equal(shelf.count, 2);
    assert(shelf.share > .45 && shelf.packetHeight > 75, JSON.stringify(shelf));
    assert(shelf.commentGap >= 10, JSON.stringify(shelf));
    assert(await confirm.isDisabled());
    const tile = page.locator(t("vt-mix-select-double_apple"));
    await tile.tap();
    // #5956（オーナー決定 2026-12-22）: 棚タップで1g入る。以下の確認は空の状態で行うため、入れた1gを戻す。
    assert.equal(await page.evaluate(() => window.vtCraft.mix.double_apple || 0), 1, "tapping the shelf tile weighs 1g");
    await page.locator(t("vt-mix-minus-double_apple")).tap();
    assert.equal(await page.evaluate(() => window.vtCraft.mix.double_apple || 0), 0);
    const mixCoach = page.locator(t("vt-craft-coach"));
    assert.equal(await mixCoach.getAttribute("aria-expanded"), "true");
    assert.equal(await mixCoach.locator(".vtc-say").innerText(), "合計12g以上で配合を決める");
    await mixCoach.locator("img").tap();
    assert(await mixCoach.locator(".vtc-say").isHidden());
    await mixCoach.locator("img").tap();
    assert(await mixCoach.locator(".vtc-say").isVisible());
    // 入力で変わる本編の量と、次の描画で一緒に更新される縦画面の秤・ボタンを両方確認する。
    const shownWeight = text => page.waitForFunction(value => document.querySelector(".vtc-scale-digits").textContent === value, text);
    await plus("double_apple").tap();
    assert.equal(await page.evaluate(() => window.vtCraft.mix.double_apple), 1);
    const minus = page.locator(t("vt-mix-minus-double_apple"));
    await shownWeight("1.0g");
    assert(await minus.isEnabled());
    await minus.tap();
    assert.equal(await page.evaluate(() => window.vtCraft.mix.double_apple), 0);
    await shownWeight("0.0g");
    assert(await minus.isDisabled());
    assert.equal(await tile.getAttribute("aria-pressed"), "true");
    await plus("double_apple").press("Enter");
    assert.equal(await page.evaluate(() => window.vtCraft.mix.double_apple), 1);
    await plus("double_apple").tap();
    await shownWeight("2.0g");
    assert.equal(await page.getByText("配合メモ", { exact: true }).count(), 0);
    assert.equal(await tile.locator(".vtc-leaf-grams").textContent(), "2");
    const inTile = await tile.evaluate(node => {
      const tile = node.getBoundingClientRect(), badge = node.querySelector(".vtc-leaf-grams").getBoundingClientRect();
      return badge.top > tile.top && badge.right < tile.right && badge.left > tile.left && badge.bottom < tile.bottom;
    });
    assert(inTile, "the quantity is fully within the flavor card");
    await holdShell(page, "vt-mix-minus-double_apple", 0, () =>
      page.waitForFunction(() => window.vtCraft.mix.double_apple === 0));
    for (let i = 0; i < 9; i++) await plus("double_apple").tap();
    await page.getByRole("button", { name: "刺激", exact: true }).tap();
    // #5956: 棚タップでミントが1g入るため、残りは2gで「あと2g」表示になる。
    await page.locator(t("vt-mix-select-mint")).tap();
    assert.equal(await tile.getAttribute("aria-pressed"), "false");
    await mixCoach.filter({ hasText: "あと2gで決定できる" }).waitFor();
    for (let i = 0; i < 2; i++) await plus("mint").tap();
    await page.waitForFunction(() => !document.querySelector(".vtc-mix-ok").disabled);
    await page.getByRole("button", { name: "刺激", exact: true }).tap();
    await tile.tap();
    assert.equal(await tile.getAttribute("aria-pressed"), "true");
    await page.locator(t("vt-mix-select-mint")).tap();
    assert.deepEqual(await page.evaluate(() => window.vtCraft.mix), { double_apple: 9, mint: 3 });
    await rotateBench(page);
    assert.equal(await page.locator(t("vt-mix-select-mint")).getAttribute("aria-pressed"), "true");
    await confirm.tap();
    await page.waitForFunction(() => window.vtStepDone);
    assert.equal(await page.evaluate(() => window.vtCraft.mix.double_apple), 9);
    await runCraftStep(page, { module: "./js/craft/pull.js", fn: "runPull", skins: { hose: "mint", mouthpiece: "lagoon" }, setup: { mix: { mint: 3, double_apple: 9 } } });
    await page.setViewportSize(SHORT.viewport);
    const hose = page.locator('.vtc-pull-pose [data-hose-skin="mint"]:visible');
    await page.locator('.vtc-pull-pose.hold [data-hose-skin="mint"]').waitFor();
    const mouthpiece = page.locator('.vtc-pull-pose canvas[data-mouthpiece="lagoon"]:visible');
    await page.locator('.vtc-pull-pose.hold canvas[data-mouthpiece="lagoon"]').waitFor();
    assert.equal(await mouthpiece.count(), 1);
    assert.equal(await hose.count(), 1);
    const pullGuide = [
      "「吸う」で針を止め 左の下げ吸いで冷まし 右の上げ吸いで温めろ",
      "真ん中は温度をキープ 中央の少し左で下げ 少し右で上げられる",
      "星の虹で止めれば一口で最適温 金色の白金でも虹に近い温度だ",
      "今の温度から一口で届く色だけ出る 出なければ温度を寄せろ",
      "虹に入ったら2口で「提供」が一番だ 3口目から評価は少し下がる",
      "蒸らしで被弾すると暴走マスが出て 止めると温度が乱れ葉が傷む",
    ];
    for (const [i, say] of pullGuide.entries()) {
      if (i) await nextSpot(page);
      await expectSpot(page, { index: i + 1, count: pullGuide.length, target: ".vtc-pull-legend, .vtc-pull-dial", say, last: i === pullGuide.length - 1 });
    }
    await finishSpots(page);
    await page.setViewportSize(TALL.viewport);
    const stop = page.locator(t("vt-pull-stop"));
    const serve = page.locator(t("vt-pull-serve"));
    await page.locator(t("vt-pull-stop") + ":enabled").waitFor();
    const tutorialSpokes = await assertEvenPullSpokes(page, 31);
    assert.deepEqual(await page.locator(".vtc-pull-legend span").allTextContents(), ["◀ 冷ます", "キープ", "温める ▶"]);
    const regions = await page.locator(".vtc-pull-bands .meter").evaluate(svg => {
      const { downEnd, keepEnd } = document.querySelector(".vtc-pull-dial").dataset;
      const points = [.1, +downEnd - .015, +downEnd + .015, .5, +keepEnd - .015, +keepEnd + .015, .92];
      const painted = points.map(pos => {
        const angle = Math.PI * (1 - pos), x = 100 + Math.cos(angle) * 76, y = 100 - Math.sin(angle) * 76;
        return [...svg.querySelectorAll("path.z")].find(path => path.isPointInFill(new DOMPoint(x, y)))?.parentElement.dataset.zone;
      });
      return { edges: [+downEnd, +keepEnd], painted };
    });
    assert.deepEqual(regions.edges, [11 / 31, 20 / 31], "tutorial direction colors end at cell divisions");
    assert.deepEqual(regions.painted, ["down", "down", "keep", "keep", "keep", "up", "up"]);
    const clearances = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const telop = box(".vtc-telop"), legend = box(".vtc-pull-legend"), stop = box('[data-test="vt-pull-stop"]');
      const leaves = box(".vtc-pull-life"), serve = box('[data-test="vt-pull-serve"]');
      // 新レイアウト: 凡例はダイヤル下端、一言（テロップ）はその下の状態行の下に離れて置かれる。
      // 吸うボタンと提供ボタンは同じ行で間隔を空け、一言とも重ならない。葉は左上の持ち表示の中に収まる。
      return { comment: telop.top - legend.bottom, stopDrop: stop.top - telop.bottom,
        stopGap: serve.left - stop.right,
        leaves: [...document.querySelectorAll(".vtc-pull-life img")].map(img => {
          const p = img.getBoundingClientRect();
          return p.width > 0 && p.left >= leaves.left && p.right <= leaves.right && p.top >= leaves.top && p.bottom <= leaves.bottom;
        }) };
    });
    assert(clearances.comment >= 9 && clearances.stopDrop >= 0 && clearances.stopGap >= 8, JSON.stringify(clearances));
    assert.deepEqual(clearances.leaves, [true, true, true, true, true], JSON.stringify(clearances));
    assert.equal(await page.locator(t("vt-craft-rank")).textContent(), "");
    assert(await serve.isDisabled());
    await rotateBench(page);
    assert.equal(await page.locator("#screen .pull, #screen .pg-needle, #screen .leaf-icon, #screen [data-test=pull-stop]").count(), 0);
    assert.equal(await page.locator(".vtc-pull-dial").count(), 1);
    await page.waitForFunction(() => {
      const pointer = document.querySelector(".vtc-pull-pointer");
      if (!pointer) return false;
      const pos = document.querySelector("#screen .bench-panel").craftStep.pos * 100;
      // 縦の針は描画を分けても本編の採点位置（半円の-90°〜90°）と一致する。
      const rot = new DOMMatrixReadOnly(getComputedStyle(pointer).transform);
      return Math.abs(Math.atan2(rot.b, rot.a) * 180 / Math.PI - (pos * 1.8 - 90)) < .1;
    });
    assert.equal(await pullSpokes(page).getAttribute("d"), tutorialSpokes, "rotation keeps the same tutorial spokes");
    // 針は毎コマ data-pos を書く。どこかの CSS が :has() でこの属性を見ると、針が動くたびにページ全体の見た目を計算し直して重くなる。
    assert.deepEqual(await page.evaluate(() => {
      const found = [];
      const walk = rules => { for (const rule of rules) {
        if (/:has\(.*\[data-pos/.test(rule.selectorText || "")) found.push(rule.selectorText);
        if (rule.cssRules) walk(rule.cssRules);
      } };
      for (const sheet of document.styleSheets) walk(sheet.cssRules);
      return found;
    }), [], "the moving needle must not invalidate :has() rules");
    for (let i = 0; i < 2; i++) {
      await page.waitForFunction(() => {
        const pos = Number(document.querySelector(".vtc-pull-pointer")?.dataset.pos);
        return pos > 45 && pos < 55 && !document.querySelector('[data-test="vt-pull-stop"]').disabled;
      });
      if (i === 1) assert(await serve.isDisabled(), "one settled draw cannot be served");
      await stop.tap();
      await page.locator(".vtc-pull-art.exhaling canvas.pull-smoke").waitFor();
      assert.equal(await hose.count(), 1);
      assert.match(await hose.locator("image").getAttribute("href"), /craft-pull-hajime-exhale\.webp$/);
      assert.equal(await mouthpiece.count(), 1);
      assert(await mouthpiece.evaluate(tip => tip.parentNode.classList.contains("rest") && tip.width > tip.clientWidth));
    }
    await page.waitForFunction(() => document.querySelector(".vtc-coach .vtc-say")?.textContent.includes("「提供する」"));
    assert.match(await serve.innerText(), /提供/);
    const presentation = page.locator(t("vt-craft-serve"));
    assert.equal(await presentation.count(), 0);
    await serve.tap();
    await presentation.waitFor();
    assert.match(await presentation.innerText(), /シーシャ完成/);
    assert.match(await presentation.innerText(), /ダブルアップルとミント/);
    assert.equal(await page.locator(".vtc-pull-art").isVisible(), false);
    const gear = presentation.locator(t("vt-serve-gear"));
    assert.equal(await gear.locator("img").count(), 3);
    await gear.locator("img").evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())));
    await gear.tap();
    assert.equal(await gear.getAttribute("aria-pressed"), "true");
    assert.equal(await gear.locator(".vtc-serve-equipment").isVisible(), true);
    const detail = gear.locator(".vtc-serve-detail");
    await detail.waitFor();
    const closeUp = await detail.locator("img").evaluateAll(images => images.map(i => [i.src.split("/").pop(), i.naturalWidth]));
    assert.deepEqual(closeUp.map(([src]) => src), ["tray_c_station.webp", "detail_silicone_bowl.webp", "detail_lotos_hagal.webp"]);
    assert(closeUp.every(([, width]) => width >= 800), "tray, bowl, and lid have high-resolution overhead views");
    await gear.tap();
    assert.equal(await gear.getAttribute("aria-pressed"), "false");
    await page.locator(t("vt-craft-result-next")).tap();
    await page.waitForFunction(() => window.vtStepDone);
    await presentation.waitFor({ state: "hidden" });
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  // 最適温の表示は虹色でも、煙自体は白く見えること。薄い縁の丸め誤差を除き、塗られた画素で確かめる。
  const assertNaturalPlume = async page => {
    const sample = await page.waitForFunction(() => {
      const canvas = document.querySelector(".vtc-pull-art.exhaling canvas.pull-smoke");
      if (!canvas) return false;
      const pixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0, spread = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] < 80) continue;
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
        spread = Math.max(spread, Math.max(r, g, b) - Math.min(r, g, b));
        count++;
      }
      return count >= 100 && { spread, glow: getComputedStyle(canvas.parentElement, "::before").backgroundImage };
    });
    const { spread, glow } = await sample.jsonValue();
    await sample.dispose();
    assert(spread < 70, `最適温の煙に鮮やかな色が混じった（RGBの最大差 ${spread}）`);
    assert.equal(glow, "none", "煙の下に虹色の光を重ねない");
  };

  await check("dragon-smoke-on-first-service", async page => {
    await waitScene(page, "title");
    await runCraftStep(page, { module: "./js/craft/pull.js", fn: "runPull", mode: "tournament",
      setup: { mix: { mint: 3, double_apple: 9 }, steam: { hits: 0, score: 95, temp: .63 } } });
    await page.evaluate(async () => { (await import("./js/core/growth.js")).ensureGrowth().nodes = ["M-S7"]; });
    const stop = page.locator(t("vt-pull-stop")), serve = page.locator(t("vt-pull-serve"));
    const dragon = page.locator(t("pull-dragon-smoke"));
    await stop.tap();
    await page.locator(".vtc-pull-art.exhaling canvas.pull-smoke").waitFor();
    assert(await serve.isDisabled());
    assert.equal(await dragon.count(), 0, "1口目は普通の煙");
    await stop.tap();
    await page.locator(".vtc-pull-art.exhaling canvas" + t("pull-dragon-smoke")).waitFor();
    assert.equal(await page.locator(".vtc-pull-smoke canvas").count(), 1, "同じ口元の煙を龍にする");
    assert.equal(await page.locator(t("vt-craft-serve")).count(), 0);
    assert.equal(await page.evaluate(() => !!window.vtCraft.pull?.dragonSmoke), false, "まだ加点しない");
    assert.equal(await dragon.evaluate(canvas => getComputedStyle(canvas).pointerEvents), "none");
    const first = await dragon.evaluate(canvas => canvas.toDataURL());
    await page.waitForFunction(first => {
      const canvas = document.querySelector('[data-test="pull-dragon-smoke"]');
      return canvas && canvas.toDataURL() !== first;
    }, first);
    // 龍を見終わるのを待たず、そのまま提供できる。提供の札には煙を残さない。
    await serve.tap();
    await page.locator(t("vt-craft-serve")).waitFor();
    assert.equal(await page.locator(".vtc-serve-dragon, .vtc-pull-smoke canvas").count(), 0);
    assert.match(await page.locator(".vtc-result-lines").innerText(), /龍の煙で総合評価が少し上昇/);
    assert.equal(await page.evaluate(() => window.vtCraft.pull.pulls), 2);
    await assertStageParked(page);
    await page.locator(t("vt-craft-result-next")).tap();
    await page.waitForFunction(() => window.vtStepDone);
    await dragon.waitFor({ state: "detached" });
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("serve-shows-selected-rig-gear-and-flavor-card", async page => {
    await waitScene(page, "title");
    const summary = await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { newSession } = await import("./js/craft/session.js");
      const { prepareServing, servingScene } = await import("./js/looks/vertical/craft/serve.js");
      const { craftContext } = await import("./js/craft/context.js");
      const { claimSkin, equipSkin } = await import("./js/core/tool-skins.js");
      const s = newGame();
      claimSkin(s, "ruby");
      equipSkin(s, "hose", "ruby");
      s.owned.push("stand_custom_melty", "stand_stainless", "moon_phunnel", "crown_lid");
      Object.assign(s.equip, { rig: "stand_stainless", bowl: "moon_phunnel", hms: "crown_lid" });
      const cs = newSession("tournament");
      cs.mix = { mint: 2, double_apple: 10 };
      s.equip.rig = "stand_custom_melty";
      const gear = prepareServing(cs);
      await Promise.all([...gear.querySelectorAll("img")].map(i => i.decode()));
      const shop = prepareServing({ ...cs, mode: "tutorial" });
      equipSkin(s, "rig", "stand_custom_melty");
      const limited = prepareServing({ ...cs, equip: { ...cs.equip, rig: "stand_custom_melty" } });
      equipSkin(s, "rig", null);
      const four = prepareServing({ ...cs, place: "four", coalTypes: Array(4).fill("dense_cube_charcoal") });
      const fourLid = four.querySelector(".vtc-serve-hms");
      await fourLid.decode();
      document.body.append(four);
      four.click();
      function result(overrides) {
        const order = { ...cs, ...overrides };
        const serving = craftContext(order).title === "提供";
        const card = servingScene(order, gear, serving).querySelector('[data-test="vt-serve-flavors"]');
        const original = card?.querySelector("canvas");
        return { serving, mix: card && {
          label: card.getAttribute("aria-label"), size: [original.width, original.height],
        } };
      }
      return {
        equipped: cs.equip.rig, rig: gear.dataset.rig, fourLid: fourLid.src.split("/").pop(),
        stockHose: !!shop.querySelector("[data-hose-skin]"),
        limitedHose: limited.querySelector('[data-hose-skin="ruby"] image')?.href.baseVal.split("/").pop(),
        parts: [...gear.querySelectorAll("[data-equipment]")].map(i => [i.dataset.equipment, i.src.split("/").pop(), i.style.filter]),
        cup: result({}), duel: result({ mode: "rehearsal", previewDuel: true }),
        naru: result({ mode: "rehearsal", practiceOrder: "naru_match" }),
        blind: result({ blindService: true }), home: result({ mode: "home" }),
      };
    });
    assert.equal(summary.equipped, "stand_stainless", "the session keeps its chosen stand");
    assert.equal(summary.rig, "stand_stainless", "標準の見た目は装備した台にかかわらずステンレス台");
    assert.equal(summary.stockHose, false, "店の見本台には選んだ色を重ねない");
    assert.equal(summary.limitedHose, "hose_served_stand_custom.webp", "限定台も特注台のホースと同じ形");
    await checkHose(page.locator(".vtc-serve-model"), "ruby", "served_stand_stainless");
    assert.equal(summary.fourLid, "crown_lid-cube4.webp", "the open sleeve shows the actual four-cube arrangement");
    assert.deepEqual(summary.parts, [["moon_phunnel", "moon_phunnel-deep.webp", ""], ["crown_lid", "crown_lid.webp", ""]]);
    const detail = page.locator(".vtc-serve-detail");
    await detail.waitFor({ state: "attached" });
    assert.deepEqual(await detail.locator("img").evaluateAll(images => images.map(i => i.src.split("/").pop())),
      ["tray_stand_stainless.webp", "detail_moon_phunnel-deep.webp", "detail_crown_lid-cube4.webp"]);
    assert.equal(summary.cup.serving, true);
    assert.match(summary.cup.mix.label, /ダブルアップル 10g.*ミント 2g/);
    assert.deepEqual(summary.cup.mix.size, [1200, 760], "serving uses the original export canvas with its full paper frame");
    assert.deepEqual(summary.duel, summary.cup);
    assert.deepEqual(summary.naru, summary.cup);
    // 白紙の味カード（伏せて提供）は煙幕に替えた（AYS01）。旧保存に残る印でも配合のカードを隠さない。
    assert.deepEqual(summary.blind, summary.cup);
    assert.deepEqual(summary.home, { serving: false, mix: null });
  }, { ...TALL, pageEntry: entry, pageReadySelector: t("vt-title-new") });

  await check("pull-rainbow-guide-indicates-the-next-real-pull", async page => {
    await waitScene(page, "title");
    const start = async (temp, rainy = false, mix = { vanilla: 12 }, setup = {}) => {
      await runCraftStep(page, {
        module: "./js/craft/pull.js", fn: "runPull", mode: "rehearsal",
        // 既存の目盛りの境界は、元の帯幅を使う★5で検査する。
        setup: { mix, steam: { temp, score: 100 }, environment: { rainy }, masteryAtStart: { vanilla: 60, mint: 60 }, ...setup },
      });
      await page.locator(t("vt-pull-stop") + ":enabled").waitFor();
      assert.equal(await page.locator("#screen .pull, #screen .thermo, #screen .pg-needle, #screen .leaf-icon").count(), 0);
    };
    const stop = page.locator(t("vt-pull-stop"));
    const ready = page.locator(t("vt-pull-stop") + ":enabled");
    const aim = page.locator(".vtc-pull-rainbow");
    const target = page.locator(".vtc-pull-bands .pull-target-marker");
    const thermo = page.locator(t("vt-craft-thermo"));
    const platinum = page.locator(".vtc-pull-bands .pull-platinum-sector");
    const targetsAt = () => target.evaluateAll(marks => marks.map(mark => {
      const { e: x, f: y } = mark.transform.baseVal.getItem(0).matrix;
      return 1 - Math.atan2(100 - y, x - 100) / Math.PI;
    }));
    const barHeight = async () => {
      const heights = await thermo.evaluate(node => {
        const box = selector => node.querySelector(selector).getBoundingClientRect();
        const green = box(".vtc-th-zone");
        const low = box('.thermo-platinum[data-side="low"]'), high = box('.thermo-platinum[data-side="high"]');
        return { rainbow: box(".vtc-th-best").height, low: low.height, high: high.height,
          greenLow: green.bottom - low.bottom, greenHigh: high.top - green.top };
      });
      const ratio = await thermo.evaluate(() => {
        const { platinumFactor, rainbowFactor } = document.querySelector("#screen .bench-panel").craftStep.thermometer.bands;
        return (3 * platinumFactor / rainbowFactor - 1) / 2;
      });
      assert(heights.rainbow > 0 && Math.abs(heights.low - ratio * heights.rainbow) < .1 && Math.abs(heights.high - ratio * heights.rainbow) < .1,
        `each platinum flank should match the maker ratio: ${JSON.stringify(heights)}`);
      assert(heights.greenLow > 0 && Math.abs(heights.greenLow - heights.greenHigh) < .1,
        `green should be equally tall above and below platinum: ${JSON.stringify(heights)}`);
      return heights.rainbow;
    };
    const windowOf = async (units = 1) => {
      await aim.first().waitFor();
      assert.equal(await aim.count(), 1, "only the marked segment is rainbow-colored");
      assert.equal(await target.count(), units, "each rainbow cell has its own marker");
      const stars = target.locator(".pull-target-star");
      assert.deepEqual(await stars.evaluateAll(paths => paths.map(path => getComputedStyle(path).fill)),
        Array(units).fill("rgb(255, 255, 255)"), "every marker has a solid white star");

      const stops = await page.locator(".vtc-pull-dial").evaluate(dial => JSON.parse(dial.dataset.rainbowStops));
      assert.deepEqual(stops, await page.locator("#screen .bench-panel").evaluate(panel => panel.craftStep.rainbowStops),
        "the marked cells are the ones used for scoring");
      assert.equal(stops.length, 1);
      const [[from, to]] = stops;
      const cell = Math.round(from * 31);
      assert(cell >= 0 && cell + units <= 31, JSON.stringify(stops));
      assert.deepEqual([from, to], [cell / 31, (cell + units) / 31], "the timing window is exactly the expected number of cells");
      const positions = await targetsAt();
      assert(positions.every((at, i) => Math.abs(at - (cell + i + .5) / 31) < .001),
        "each star sits at the center of its own cell");
      return [from, to];
    };
    const pressBetween = async ([from, to]) => {
      const result = await page.waitForFunction(({ from, to }) => {
        const button = document.querySelector('[data-test="vt-pull-stop"]');
        const needle = document.querySelector(".vtc-pull-pointer");
        const before = Number(needle?.dataset.pos) / 100;
        if (button?.disabled !== false || before < from || before > to) return false;
        // The reported position is rounded, so a sample exactly at a division may straddle the true boundary.
        if (before > 0 && before < 1 && Math.abs(before * 31 - Math.round(before * 31)) < .001) return false;
        // 押す前の虹の目盛り（押すと狙いが次の一口へ替わる）
        const stops = JSON.parse(document.querySelector(".vtc-pull-dial")?.dataset.rainbowStops || "[]");
        const play = document.querySelector(".vtc-pull-controls");
        let hit;
        play.addEventListener("pull-inhale", event => { hit = event.detail; }, { once: true });
        button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "touch" }));
        const light = document.querySelector(".vtc > .vtc-hit-light");
        return play.dataset.draw && { before, stops, hit, transparent: light && getComputedStyle(light).pointerEvents === "none" };
      }, { from, to });
      const { before, stops, hit, transparent } = await result.jsonValue();
      await result.dispose();
      const cell = Math.min(30, Math.floor(before * 31));
      // #4560/#4578: 虹の目盛りで止めると、針は 220ms かけて虹全体の中心へ寄る。ほかは押した目盛りの中央に止まる
      const rainbow = stops.find(([low, high]) => before >= low && before < high);
      const landing = rainbow ? (rainbow[0] + rainbow[1]) / 2 : (cell + .5) / 31;
      const settledAt = await page.waitForFunction(landing => {
        const at = Number(document.querySelector(".vtc-pull-pointer")?.dataset.pos) / 100;
        return Math.abs(at - landing) < .0001 && { at };
      }, landing, { timeout: 2000 }).then(handle => handle.jsonValue()).catch(() => null);
      const after = settledAt?.at ?? Number(await page.locator(".vtc-pull-pointer").getAttribute("data-pos")) / 100;
      assert(Math.abs(after - landing) < .0001, JSON.stringify({ before, after, cell, rainbow }));
      assert(Math.abs(hit.at - landing) < .0001, "光の中心は吸着後の針先");
      if (hit.tone) assert(transparent, "盤の光はタップを遮らない");
      return { before, after, cell, tone: hit.tone };
    };
    const settled = () => page.waitForFunction(() => !document.querySelector(".vtc-pull-controls")?.dataset.draw);
    const isActuallyRainbow = () => thermo.evaluate(meter => {
      const temp = Number(meter.dataset.temp);
      return temp >= Number(meter.dataset.rainbowLow) && temp <= Number(meter.dataset.rainbowHigh);
    });
    await start(.12);
    await ready.waitFor();
    const regularSpokes = await assertEvenPullSpokes(page, 31);
    const paint = await thermo.evaluate(node => {
      const { ideal, rainbow } = document.querySelector("#screen .bench-panel").craftStep.thermometer.bands;
      const scale = node.querySelector(".vtc-th-bar").style.backgroundImage;
      const stops = [...scale.matchAll(/rgb\([^)]+\) ([\d.]+)%/g)].map(match => Number(match[1]) / 100);
      const markings = [...node.querySelectorAll(".thermo-platinum")].map(strip => [
        parseFloat(strip.style.bottom) / 100, parseFloat(strip.style.height) / 100,
      ]);
      return { edges: ideal.map(edge => stops.filter(stop => Math.abs(stop - Number(edge)) < .000003).length),
        joins: [Math.abs(markings[0][0] + markings[0][1] - rainbow[0]), Math.abs(markings[1][0] - rainbow[1])] };
    });
    assert.deepEqual(paint.edges, [2, 2], "green ends at the actual ideal boundaries on the portrait scale");
    assert(paint.joins.every(gap => gap < .000003), "platinum touches both ends of the rainbow");
    assert.equal(await aim.count(), 0, "a cold mix outside one pull's reach has no rainbow guide");
    assert.equal(await platinum.count(), 0, "an unreachable platinum band has no guide");
    assert.equal(await target.count(), 0, "the target is only shown when reachable");
    assert.doesNotMatch(await page.locator(".vtc-say-text").textContent(), /虹を狙え|虹をキープ/);
    for (const [end, cell] of [[0, 0], [1, 30]]) {
      await ready.waitFor();
      const locked = await pressBetween([end, end]);
      assert.equal(locked.cell, cell, "a press at the end belongs to the end cell");
      assert(Math.abs(locked.after - locked.before) > .015, "an off-center hit snaps to its cell center");
      await page.waitForFunction(at => {
        const pointer = document.querySelector(".vtc-pull-pointer");
        const rot = new DOMMatrixReadOnly(getComputedStyle(pointer).transform);
        return Math.abs(Math.atan2(rot.b, rot.a) * 180 / Math.PI - (at * 180 - 90)) < .1;
      }, locked.after);
      await settled();
    }

    for (const [temp, side, rainy] of [[.387, "up", true], [.575, "down", false]]) {
      await start(temp, rainy);
      await ready.waitFor();
      const [from, to] = await windowOf();
      assert.equal(await page.locator(".vtc-say-text").textContent(), "虹の星に針が来たら「吸う」を押そう");
      const dial = page.locator(".vtc-pull-dial");
      const [downEnd, keepEnd] = await dial.evaluate(dial => [+dial.dataset.downEnd, +dial.dataset.keepEnd]);
      assert.deepEqual([downEnd, keepEnd], [8 / 31, 23 / 31], "regular direction colors end at cell divisions");
      assert(side === "up" ? from >= keepEnd : to <= downEnd, JSON.stringify({ from, to, side }));
      const colorsStayInDial = await aim.evaluate((path, [from, to]) => {
        const hasColor = (at, radius) => {
          const angle = Math.PI * (1 - at);
          return path.isPointInFill(new DOMPoint(100 + radius * Math.cos(angle), 100 - radius * Math.sin(angle)));
        };
        const at = (from + to) / 2;
        return !hasColor(at, 58) && hasColor(at, 63) && hasColor(at, 90) && !hasColor(at, 94)
          && hasColor(from + .001, 76) && hasColor(to - .001, 76)
          && !hasColor(from - .001, 76) && !hasColor(to + .001, 76);
      }, [from, to]);
      assert(colorsStayInDial, "the rainbow fills the selected cell without spilling into either neighbor");
      assert.equal(await pullSpokes(page).getAttribute("d"), regularSpokes, "the colored timing window keeps the regular spokes");

      await page.locator("#screen .bench").evaluate(bench => { bench.craftGuide.open = true; });
      await aim.waitFor({ state: "detached" });
      assert.equal(await target.count(), 0, "the target hides during instructions");
      assert.equal(await platinum.count(), 0, "the platinum guide hides during instructions");
      await page.locator("#screen .bench").evaluate(bench => { bench.craftGuide.open = false; });
      assert.deepEqual(await windowOf(), [from, to]);
      const expectedSide = side === "up" ? "low" : "high";
      await platinum.first().waitFor();
      const platinumStops = await dial.evaluate(node => JSON.parse(node.dataset.platinumStops));
      assert.deepEqual(platinumStops.map(([start, end, side]) => [side, side === "low" ? end : start]), [["low", from], ["high", to]],
        "the gold cells flank the reachable rainbow");
      const platinumCell = platinumStops.find(([, , side]) => side === expectedSide);
      assert(platinumCell && Math.abs(platinumCell[1] - platinumCell[0] - 1 / 31) < 1e-9, JSON.stringify(platinumStops));
      assert.equal((await pressBetween([platinumCell[0] + .002, platinumCell[1] - .002])).tone, "platinum");
      await aim.waitFor({ state: "detached" });
      await ready.waitFor();
      assert.equal(await thermo.getAttribute("data-state"), "platinum", "the marked platinum cell matches the settled temperature");
      assert.equal(await thermo.getAttribute("data-platinum"), expectedSide);
      assert.equal(await isActuallyRainbow(), false, "the unmarked shoulder cannot settle in rainbow");

      // 1口目の金でも褒める。最低口数に届くまでは提供を光らせない。
      assert.match(await page.locator(".vtc-say-text").textContent(), /^うまい！/);
      assert(await page.locator(t("vt-pull-serve")).isDisabled());
      assert.equal(await page.locator(".gold-finish").count(), 0);
      assert.equal(await page.locator(".vtc-pull-target.ready").count(), 0);

      const [retryFrom, retryTo] = await windowOf();
      assert.equal((await pressBetween([retryFrom + .002, retryTo - .002])).tone, "optimal");
      await settled();
      await ready.waitFor();
      assert(await isActuallyRainbow(), "the marked shot puts the actual temperature in rainbow");
      await assertNaturalPlume(page);
      await windowOf();
      assert.equal(await thermo.getAttribute("data-state"), "best");
      assert.equal(await page.locator(".vtc-say-text").textContent(), "虹に届いた！「提供する」で仕上げよう");
      assert.equal(await page.locator(".vtc-pull-target.ready").textContent(), "提供できます");
      const finishCue = await page.locator(".vtc-say-text").evaluate(node => {
        const box = node.getBoundingClientRect();
        const shell = document.querySelector(".vt-shell").getBoundingClientRect();
        const button = document.querySelector('[data-test="vt-pull-serve"]');
        const buttonBox = button.getBoundingClientRect();
        return {
          lines: Math.round(box.height / parseFloat(getComputedStyle(node).lineHeight)),
          inside: box.left >= shell.left - 1 && box.right <= shell.right + 1,
          ready: button.classList.contains("rainbow-finish") && !button.disabled,
          buttonInside: buttonBox.left >= shell.left - 1 && buttonBox.right <= shell.right + 1,
        };
      });
      assert.deepEqual(finishCue, { lines: 1, inside: true, ready: true, buttonInside: true }, JSON.stringify(finishCue));
      assert(Math.abs((await targetsAt())[0] - .5) < .001, "the target centers on keep once the temperature is in the rainbow");
    }

    await start(.493);
    const [bestFrom, bestTo] = await windowOf();
    const both = await page.locator(".vtc-pull-dial").evaluate(node => JSON.parse(node.dataset.platinumStops));
    assert.deepEqual(both, [[14 / 31, bestFrom, "low"], [bestTo, 17 / 31, "high"]]);
    assert.equal(await platinum.count(), 2, "both platinum cells can meet the rainbow at the spokes");

    // 低めの金を2口目でキープ。そのまま提供でき、虹を追う案内は出ない。
    await pressBetween([both[0][0] + .002, both[0][1] - .002]);
    await settled();
    await ready.waitFor();
    await pressBetween([15 / 31 + .002, 16 / 31 - .002]);
    await settled();
    await ready.waitFor();
    assert.equal(await thermo.getAttribute("data-state"), "platinum");
    assert.equal(await page.locator(".vtc-say-text").textContent(), "いい煙だ！ これでいこう");
    assert.equal(await page.locator(t("vt-pull-serve") + ".gold-finish:enabled:not(.rainbow-finish)").count(), 1);
    assert.equal(await page.locator(".vtc-pull-target.ready").textContent(), "提供できます");

    const vanillaHeight = await barHeight();
    await start(.706, false, { mint: 12 }, { masteryAtStart: {} });
    await windowOf();
    const firstMintHeight = await barHeight();
    await start(.706, false, { mint: 12 });
    const [doubleFrom, doubleTo] = await windowOf(2);
    const mintHeight = await barHeight();
    assert(Math.abs(firstMintHeight - .84 * mintHeight) < .1, "at first use the visible rainbow is 84% of the mastered width");
    // 同じAHでも葉ごとに偏差がある。ミントは表情で2倍になり、白金が収まる幅で止まる。
    const ratio = await page.evaluate(async () => {
      const { flavorVarianceDelta } = await import("./js/craft/temperature-model.js");
      return 2 * (1 + .02 * flavorVarianceDelta("mint")) / (1.32 - .02 * flavorVarianceDelta("vanilla"));
    });
    assert(Math.abs(mintHeight - ratio * vanillaHeight) < .1, "the drawn bar accounts for both leaf variances");
    assert(Math.abs((doubleTo - doubleFrom) / (bestTo - bestFrom) - 2) < 1e-9, "two equal dial cells double the colored area");
    await start(.644, false, { mint: 8, vanilla: 4 });
    await windowOf(2); // 通常葉の虹も広がり、この配合は2目盛りになる。
    await start(.545, false, { mint: 12 });
    // #5747 のミントでは .545 からシリコンの一口で虹に届かない。届く温度でも最強の一目盛りだけ。
    assert.equal(await page.locator(".vtc-pull-dial").getAttribute("data-rainbow-stops"), "");
    assert.equal(await aim.count(), 0);
    await start(.557, false, { mint: 12 });
    assert.deepEqual(await windowOf(), [30 / 31, 1]);
    // 反応の大きい80beatでは同じ温度から二目盛りが届く。
    await start(.557, false, { mint: 12 }, { equip: { bowl: "hagal_80beat", hms: "lotos_hagal", charcoal: "flat_charcoal" } });
    await windowOf(2);

    await page.setViewportSize({ width: 320, height: 568 });
    await start(.706, false, { mint: 12 });
    const keepCell = await windowOf(2);
    const [keepStart, keepEdge] = keepCell;
    assert((await targetsAt()).some(at => Math.abs(at - .5) < .001), "the two-cell mint range includes the center keep cell");
    const visibleLines = await aim.evaluate((rainbow, bounds) => {
      const spokes = rainbow.ownerSVGElement.querySelector(".vtc-pull-lines");
      return !!(rainbow.compareDocumentPosition(spokes) & Node.DOCUMENT_POSITION_FOLLOWING)
        && bounds.every(at => {
          const angle = Math.PI * (1 - at);
          const point = new DOMPoint(100 + Math.cos(angle) * 76, 100 - Math.sin(angle) * 76);
          return spokes.isPointInStroke(point);
        });
    }, [keepStart, keepStart + 1 / 31, keepEdge]);
    assert(visibleLines, "the rainbow keeps the outer spokes and the one between its cells");
    const header = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const rank = box(".vtc-rank");
      return { right: box(".vt-shell").right - rank.right,
        gap: rank.left - box(".vtc-steps").right, step: box(".vtc-steps li.now").width };
    });
    assert(header.right >= 4 && header.right <= 6 && header.gap >= 20 && header.step >= 33, JSON.stringify(header));

    for (let i = 0; i < 2; i++) {
      const from = keepStart + i / 31;
      await pressBetween([from + .004, from + 1 / 31 - .004]);
      await settled();
      assert(await isActuallyRainbow(), "each colored cell settles inside the actual rainbow band");
      await start(.706, false, { mint: 12 });
      assert.deepEqual(await windowOf(2), keepCell);
    }
    const doubleFlanks = () => page.locator(".vtc-pull-dial").evaluate(dial => JSON.parse(dial.dataset.platinumStops));
    const flanks = await doubleFlanks();
    assert.equal(flanks.length, 2, "platinum flanks both sides of the rainbow");
    for (const [from, to] of flanks) assert(Math.abs((to - from) * 31 - 2) < 1e-9, "each flank fills two whole cells");
    const [[lowFrom, lowTo, lowSide], [highFrom, highTo, highSide]] = flanks;
    assert.deepEqual([lowTo, lowSide, highFrom, highSide], [keepStart, "low", keepEdge, "high"]);
    const lowOuter = await pressBetween([lowFrom + .004, lowTo - 1 / 31 - .004]);
    assert.equal(lowOuter.cell, Math.round(lowFrom * 31));
    await settled();
    assert.equal(await thermo.getAttribute("data-platinum"), "low",
      "the outer cold cell settles on the lower platinum band");
    await start(.706, false, { mint: 12 });
    await windowOf(2);
    const highOuter = await pressBetween([highFrom + 1 / 31 + .004, highTo - .004]);
    assert.equal(highOuter.cell, Math.round(highTo * 31) - 1);
    await settled();
    await ready.waitFor();
    assert.equal(await thermo.getAttribute("data-state"), "platinum");
    assert.equal(await thermo.getAttribute("data-platinum"), "high",
      "the outer warm cell settles on the upper platinum band");
    assert.equal(await isActuallyRainbow(), false, "an off-target keep leaves rainbow even if it started there");
    for (let i = 0; i < 3; i++) {
      await pressBetween([.48, .52]);
      await settled();
      await ready.waitFor();
    }
    const fifthTarget = await page.locator(".vtc-pull-dial").evaluate(dial => JSON.parse(dial.dataset.rainbowStops)[0]);
    await pressBetween([fifthTarget[0] + .002, fifthTarget[1] - .002]);
    await settled();
    assert(await isActuallyRainbow(), "the fifth draw can still reach rainbow");
    assert(await stop.isDisabled(), "no sixth draw is offered");
    const serve = page.locator(t("vt-pull-serve"));
    await serve.tap();
    await page.waitForFunction(() => window.vtCraft.pull?.pulls === 5);

    // 白金の外側では、最大のキープでも届かず、最小の上げ吸いでは通り過ぎる。
    await start(.645, false, { mint: 12 }, { equip: { charcoal: "flat_charcoal" }, rankSteps: ["pull"] });
    assert.equal(await thermo.getAttribute("data-platinum"), "low");
    const [from, to] = await windowOf();
    const rankWidth = () => page.locator(".vtc-rank-box").evaluate(node => Number(node.dataset.fill));
    const empty = await rankWidth();
    await pressBetween([from + .002, to - .002]);
    await settled();
    assert(await isActuallyRainbow(), "the guide takes a platinum temperature across the gap");
    const firstDraw = await rankWidth();
    assert(firstDraw > empty);
    await ready.waitFor();
    await pressBetween([.48, .52]);
    await settled();
    const secondDraw = await rankWidth();
    assert(secondDraw > firstDraw, "the next good draw fills more of the rank meter before serving");
    await serve.tap();
    await page.waitForFunction(() => window.vtCraft.pullDone);
    assert.equal(await rankWidth(), secondDraw, "serving at the required two draws keeps the displayed rank");
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("drill-hole-help", async page => {
    await waitScene(page, "title");
    await runCraftStep(page, { module: "./js/craft/holes.js", fn: "runHoles", mode: "drill" });
    await page.locator(t("vt-holes-start")).tap();
    await page.waitForFunction(() => document.querySelector("#screen .bench-panel").craftStep?.phase === "punch");
    await page.locator(t("vt-holes-poke") + ":not([disabled])").waitFor();
    await page.locator(t("vt-craft-count")).waitFor({ state: "hidden" });
    await page.locator(t("vt-craft-help")).tap();
    const guide = page.locator(t("vt-craft-tut"));
    await guide.waitFor();
    const count = Number(await guide.getAttribute("data-count"));
    assert(count >= 4 && count <= 5, String(count));
    await rotateBench(page);
    await finishSpots(page);
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  /** 外枠のボタンを長押しする（pointerdown → 待つ → pointerup）。during は押している間に確かめる関数。 */
  async function holdShell(page, id, ms, during = null) {
    // 座標で長押しする場合も、画面にボタンが見えてから押す。
    await page.locator(t("vt-craft-intro")).waitFor({ state: "hidden" });
    const box = await page.locator(t(id)).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    try {
      if (during) await during();
      if (ms > 0) await page.waitForTimeout(ms);
    } finally { await page.mouse.up(); }
  }
  /** 作る場面のまま（外枠の全画面・回転案内なし）。 */
  async function assertCraftShell(page, label) {
    const shell = await page.evaluate(() => ({
      scene: window.__verticalLook?.scene?.(), layout: document.querySelector(".vt-shell").dataset.layout,
      hint: getComputedStyle(document.getElementById("rotate-hint")).display, guard: document.documentElement.dataset.rotateGuard || "",
    }));
    assert.deepEqual(shell, { scene: "craft", layout: "full", hint: "none", guard: "" }, `${label}: the craft scene fills the shell, without the rotate hint`);
  }

  await check("first-water-coaching-while-pouring", async page => {
    await waitScene(page, "title");
    await runCraftStep(page, { module: "./js/craft/water-view.js", fn: "stepWater", setup: { onboarding: true, orderDraw: "軽い" } });
    const briefing = page.locator(t("vt-craft-tut"));
    await briefing.waitFor();
    assert.equal(await briefing.getAttribute("data-target"), "waterStart");
    assert.equal(await briefing.locator(".vtc-keyword").first().textContent(), "「軽い」");
    assert(await page.locator(".vtc-suction-goal").isVisible());
    for (const viewport of [{ width: 320, height: 568 }, TALL.viewport]) {
      await page.setViewportSize(viewport);
      const arrow = await page.locator(".vtc-suction-goal").boundingBox();
      assert(arrow && arrow.x + arrow.width <= viewport.width, "the target frame stays on screen");
    }
    assert(await page.locator(t("vt-craft-intro")).isHidden());
    assert.equal(await page.locator(t("water-pour")).count(), 0);
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/water-light-briefing.png` });
    await briefing.getByRole("button", { name: "注水スタート" }).tap();
    await page.locator(t("vt-craft-intro")).waitFor();
    await waitForWater(page);
    const coach = page.locator(".vtc-say-text");
    const confirm = page.locator(t("vt-water-ok"));
    const level = () => waterPercent(page);
    assert.equal(await coach.textContent(), "「注ぐ」を長押しだ 水面が下の点線に届いたら離せ");
    assert.equal(await confirm.isDisabled(), true);
    // 注文の黄枠は軽い帯の上下に一致し、白線だけが水量に従って動く。
    const targetBand = await page.evaluate(() => {
      const goal = document.querySelector('[data-test="vt-water-suction"] .vtc-suction-goal').getBoundingClientRect();
      const light = document.querySelector('[data-test="vt-water-suction"] .vtc-suction-seg[data-band="low"]').getBoundingClientRect();
      return { top: goal.top - light.top, bottom: goal.bottom - light.bottom };
    });
    assert(Math.abs(targetBand.top) < 1 && Math.abs(targetBand.bottom) < 1, JSON.stringify(targetBand));
    for (const viewport of [SHORT.viewport, TALL.viewport]) {
      await page.setViewportSize(viewport);
      // 再発した台詞を同じ吹き出しへ流す。折り返した後も「矢印」が同じ行に載る。
      const original = await coach.textContent();
      const setLine = line => page.locator(t("water-step")).evaluate((step, text) => {
        if (step.verticalWater) {
          const previous = { ...step.verticalWater.reading };
          step.verticalWater.reading.coach = text;
          step.verticalWater.onChange(previous);
        } else step.querySelector(".water-coach").textContent = text;
      }, line);
      const former = "お姉さんは軽めだ。矢印まで長押しで注げ";
      await setLine(former);
      await page.waitForFunction(line => document.querySelector(".vtc-say-text")?.textContent === line, former);
      const wordFits = await coach.evaluate(node => [...node.childNodes].some(part => {
        const at = part.textContent.indexOf("矢印");
        if (at < 0) return false;
        const range = document.createRange();
        range.setStart(part, at); range.setEnd(part, at + 2);
        return range.getClientRects().length === 1 && node.scrollWidth <= node.clientWidth + 1;
      }));
      assert(wordFits, `矢印 should fit on one line at ${viewport.height}px`);
      await setLine(original);
      await page.waitForFunction(line => document.querySelector(".vtc-say-text")?.textContent === line, original);
    }
    if (process.env.SHOTS) {
      await page.locator(t("vt-craft-intro")).waitFor({ state: "hidden" });
      await savePortrait(page, { path: `${process.env.SHOTS}/water-empty-lines.png` });
    }
    await holdShell(page, "vt-water-pour", 400);
    const shallow = await level();
    assert(await page.locator(".vtc-suction").evaluate(node => Number(node.style.getPropertyValue("--suction-pos")) === 0 && node.dataset.zone === "short"));
    assert(shallow > 0 && shallow < 44, `the first short pour stays below the light band: ${shallow}`);
    assert.equal(await coach.textContent(), "「注ぐ」を長押しだ 水面が下の点線に届いたら離せ");
    assert.equal(await confirm.isDisabled(), true);
    await holdShell(page, "vt-water-pour", 0, async () => {
      await page.waitForFunction(() => window.testWaterReading().level * 100 > 64);
    });
    await page.waitForFunction(() => document.querySelector(".vtc-say-text")?.textContent === "少しこぼせ 「軽い」で離すと決定だ");
    assert.equal(await confirm.isDisabled(), true);
    assert(await page.locator(".vtc-suction").evaluate(node => Number(node.style.getPropertyValue("--suction-pos")) === 1 && node.dataset.out === "high"));
    await page.locator(t("vt-water-drain")).evaluate(button => {
      button.addEventListener("pointerdown", event => {
        button.__testHeldPointer = { pointerId: event.pointerId, pointerType: event.pointerType, isPrimary: event.isPrimary };
      }, { once: true });
    });
    let draining;
    await holdShell(page, "vt-water-drain", 0, async () => {
      const stopped = await page.waitForFunction(() => {
        const level = window.testWaterReading().level * 100;
        if (level > 46) return false;
        const button = document.querySelector('[data-test="vt-water-drain"]');
        const heldPointer = button.__testHeldPointer;
        if (!heldPointer || !Number.isInteger(heldPointer.pointerId)) throw new Error("The drain press must retain its pointer identity");
        const snapshot = {
          level, coach: document.querySelector(".vtc-say-text").textContent,
          disabled: document.querySelector('[data-test="vt-water-ok"]').disabled,
          flow: window.testWaterReading().flow,
        };
        // 帯に入った同じフレームで実際の停止操作を送る。検査用の通信を待つ間も排水が続くため、assert は離したあとで行う。
        button.dispatchEvent(new PointerEvent("pointerup", { ...heldPointer, bubbles: true, button: 0, buttons: 0 }));
        delete button.__testHeldPointer;
        return snapshot;
      });
      try { draining = await stopped.jsonValue(); }
      finally { await stopped.dispose(); }
    });
    assert.equal(draining.flow, "drain", "the snapshot is taken before releasing the drain button");
    assert(draining.level >= 44 && draining.level < 48, `the stop input is sent inside the light band: ${draining.level}`);
    assert.equal(draining.coach, "そこだ 指を離せ");
    assert.equal(draining.disabled, true, "even the correct level cannot be confirmed while draining");
    const ready = await level();
    assert(ready >= 44 && ready < 48, `draining returns to the light band: ${ready}`);
    await page.waitForFunction(() => document.querySelector(".vtc-say-text")?.textContent === "軽めに入った 「決定」を押してくれ");
    assert.equal(await confirm.isDisabled(), false);
    assert.equal(await page.locator(".vtc-suction").getAttribute("data-zone"), "low");
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/water-light-lines.png` });
    await confirm.tap();
    await page.waitForFunction(() => window.vtStepDone);
    const water = await page.evaluate(() => window.vtCraft.water);
    assert(Math.abs(water * 100 - ready) < .01, "the confirmed light water is saved in the session");
  }, { ...TALL, pageEntry: entry });

  await check("equipped-glass-in-the-water-step", async page => {
    await waitScene(page, "title");
    for (const [mode, rig, model, rim] of [
      ["rehearsal", "stand_walnut", "stand_stainless", 87],
      ["home", "home_rig_set", "tabletop", 370],
    ]) {
      await page.evaluate(async ({ rig, mode }) => {
        const s = (await import("./js/core/state.js")).newGame();
        Object.assign(s, { phase: "daily", chapter: 1, day: 2, slot: 0 });
        s.owned.push(rig);
        s.equip.rig = rig;
        (await import("./js/core/ui.js")).clearScreen();
        const { newSession, openBench } = await import("./js/craft/session.js");
        const { stepWater } = await import("./js/craft/water-view.js");
        const cs = newSession(mode);
        cs.water = .5;
        if (mode === "rehearsal") {
          cs.practiceOrder = "naru_match";
          s.owned.push("stand_custom_tosu");
          s.equip.rig = "stand_custom_tosu"; // 進行中の一台は開始時の装備で固定。
        }
        await openBench(cs, {}).ready;
        window.vtWaterDone = stepWater(cs);
      }, { rig, mode });
      await page.locator(`${t("vt-water-pour")}:not([disabled])`).waitFor();
      await page.waitForFunction(() => document.querySelector(".vtc-w-surf")?.getAttribute("d"));
      const glass = await page.locator(".vtc-glass").evaluate(async img => {
        await img.decode();
        const bounds = document.querySelector(".vtc-w-clip").getBBox();
        const marks = document.querySelector(".vtc-w-line2").getBBox();
        const surface = document.querySelector(".vtc-w-surf").getBBox();
        return { src: img.src, size: [img.naturalWidth, img.naturalHeight], interiorTop: bounds.y,
          radius: bounds.width / 2, base: bounds.y + bounds.height,
          surface: surface.y, target: marks.y + marks.height / 2 };
      });
      assert(glass.src.endsWith(`/water_${model}.webp`), glass.src);
      assert.deepEqual(glass.size, [540, 800]);
      assert.equal(glass.interiorTop, rim, "water follows the selected bottle's opening");
      if (model === "tabletop") {
        assert.equal(glass.radius, 168, "しずく形の溝より内側に水が収まる");
        assert.equal(glass.base, 655, "水は高台の上で止まる");
      }
      assert(Math.abs(glass.surface - glass.target) < .1, "50% water sits between the two guide marks");
      await page.locator(t("vt-water-ok")).tap();
      assert.equal(await page.evaluate(() => window.vtWaterDone), .5);
    }
  }, { ...TALL, pageEntry: entry, pageReadySelector: t("vt-title-new") });

  // #4873: 注ぐ・こぼすを離してボトルがまっすぐに戻ったら、水面も水平（左右の高さが同じ）になり、軸の位置の高さが水量どおり
  // で止まる。以前は水面の傾き・波が 6〜7 秒ゆれ続け、まっすぐなのに目安の線とずれて見えた。
  await check("water-surface-flat-when-bottle-straight", async page => {
    await waitScene(page, "title");
    await runCraftStep(page, { module: "./js/craft/water-view.js", fn: "stepWater", setup: { onboarding: true, water: 0.3 } });
    await waitForWater(page);
    await holdShell(page, "vt-water-pour", 350);
    await page.waitForFunction(() => window.testWaterReading().flow === "stopped");
    const surface = () => page.evaluate(() => {
      const ys = [...document.querySelector(".vtc-w-surf").getAttribute("d").matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => Number(m[2]));
      const q = window.testWaterReading().level;
      const level = 630 - q * 393;
      return { spread: Math.max(...ys) - Math.min(...ys), offset: Math.abs(ys.reduce((a, b) => a + b, 0) / ys.length - level),
        angle: parseFloat(document.querySelector(".vtc-glass").style.transform.slice(7)) };
    });
    // 離した直後は注いだ水の揺れが残る。数秒のうちに、まっすぐ（0°）・水平・水量どおりの高さに落ち着く。
    // 揺れの残りは、見た目が 1 秒近く変わらないまま、止まる時に最後の 0.1 だけ動くことがある。
    // 短い静けさで「止まった」と決めず、続けて 1.5 秒変わらなくなるまで見て、最後に形が変わった時刻を測る。
    // 水面の計算は 1 コマで最大 0.05 秒しか進まないので、時間も同じ数え方をする（コマ落ちの間を、落ち着くのが遅いと数えない）。
    const settled = await page.evaluate(async () => {
      const wave = document.querySelector(".vtc-w-surf");
      const glass = document.querySelector(".vtc-glass");
      const deadline = performance.now() + 15000;
      let previous, last = performance.now(), time = 0, changed = 0;
      while (time - changed < 1500 && last < deadline) {
        await new Promise(requestAnimationFrame);
        const now = performance.now();
        time += Math.min(50, now - last);
        last = now;
        const path = wave.getAttribute("d");
        const ys = [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => Number(m[2]));
        const angle = parseFloat(glass.style.transform.slice(7));
        if (path !== previous || Math.max(...ys) - Math.min(...ys) >= 0.05 || angle !== 0) changed = time;
        previous = path;
      }
      return { ms: Math.round(changed), still: Math.round(time - changed) };
    });
    assert(settled.still >= 1500 && settled.ms < 4500, `the straight bottle and its level surface settle within 4.5 seconds: ${JSON.stringify(settled)}`);
    const rest = await surface();
    assert(rest.spread < 0.05 && rest.offset < 0.1 && rest.angle === 0, `straight bottle, level surface: ${JSON.stringify(rest)}`);
    await page.waitForTimeout(600);
    const later = await surface();
    assert(later.spread === rest.spread && later.angle === rest.angle && Math.abs(later.offset - rest.offset) < 1e-6, `and it stays put: ${JSON.stringify(later)}`);
  }, { ...TALL, pageEntry: entry });

  // 詰め方から刺し終えるまで、工程の札の下に少し余白を空けて、同じ小さな吸い感の札を残す（AIU40・オーナー 2026-12-23「さらに小さく」）。
  async function checkDrawScale(scale) {
    const size = await scale.evaluate(node => {
      const box = node.getBoundingClientRect(), steps = document.querySelector(".vtc-steps").getBoundingClientRect();
      const rank = document.querySelector(".vtc-rank").getBoundingClientRect();
      const value = node.querySelector(".draw-gauge-value"), track = node.querySelector(".draw-gauge-track").getBoundingClientRect();
      return { left: box.left, top: box.top, width: box.width, height: box.height, gap: box.top - steps.bottom,
        underSteps: Math.abs(box.left - steps.left) < 1 && box.width < steps.width, clearOfRank: !rank.width || box.right < rank.left,
        length: track.width / box.width, fits: value.scrollWidth <= value.clientWidth + 1 };
    });
    assert(size.underSteps && size.clearOfRank && size.fits && size.gap >= 6 && size.gap <= 14 && size.length >= .8 && size.height <= 38, JSON.stringify(size));
    return size;
  }

  await check("craft-tournament-water-draw-scale", async page => {
    await waitScene(page, "title");
    await runCraftStep(page, { module: "./js/craft/water-view.js", fn: "stepWater", mode: "tournament",
      setup: { chapter: 1, water: .5 } });
    await waitForWater(page);
    await page.locator(t("vt-craft-intro")).waitFor({ state: "hidden" });
    assert.equal(await page.locator(".water-judges, .vtc-judge-guide").count(), 0);
    assert.equal(await page.getByText(/審査員データ/).count(), 0);
    for (const viewport of [{ width: 320, height: 568 }, TALL.viewport]) {
      await page.setViewportSize(viewport);
      // 水入れの目盛りはボトルの右。画面からはみ出さず、下の一言とボタンにも重ならない。
      const scale = await page.locator(t("vt-water-suction")).evaluate(node => {
        const box = node.getBoundingClientRect(), shell = document.querySelector(".vtc").getBoundingClientRect();
        return { inside: box.left > shell.width / 2 && box.right <= shell.right, above: box.bottom <= document.querySelector(".vtc-coach").getBoundingClientRect().top,
          names: [...node.querySelectorAll(".vtc-suction-name")].map(name => name.textContent) };
      });
      assert.deepEqual(scale, { inside: true, above: true, names: ["重い", "普通", "軽い"] });
    }
    await page.locator(t("vt-water-ok")).tap();
    await page.waitForFunction(() => window.vtStepDone === true);
    assert.equal(await page.evaluate(() => window.vtCraft.water), .5);
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("craft-water-in-the-shell", async (page) => {
    // 水入れ（VPN31）: 縦の流し台とボトル。「注ぐ」「こぼす」の長押しで実水量と水面が動き、
    // 「決定」で本編の水入れが終わり、水量が cs.water に入る。
    await waitScene(page, "title");
    await page.clock.install();
    await runCraftStep(page, { module: "./js/craft/water-view.js", fn: "stepWater" });
    await waitScene(page, "craft");
    await assertCraftShell(page, "water intro");
    // チュートリアルの初回の説明（部品の前）も、水入れの画面のまま、スミさんの説明のスポットライトで見せる（VPN32）:
    // 本編の説明の文を段に分け、ボトル→目安の線→注ぐ・こぼす→吸い感を順に明るく抜く（本編は部品を出す前なので、外枠はボタンを押せる形で見せる）
    await page.locator(t("vt-craft-tut")).waitFor();
    assert.equal(await page.evaluate(() => document.querySelector(".vtc").dataset.step), "water");
    const waterLive = await page.evaluate(() => document.querySelector("#screen .bench").craftGuide.text);
    const waterSpots = [
      { target: ".vtc-bottle", say: "煙は水をくぐって冷える", live: waterLive },
      { target: ".vtc-bottle, .vtc-suction", say: "黄色い点線の間が右のゲージだ 下から軽い・普通・重いの順だ", live: waterLive },
      { target: `${t("vt-water-drain")}, ${t("vt-water-pour")}`, say: "「注ぐ」は長押し 離すと止まる 大会では手際も見られるぞ", live: waterLive },
      { target: `${t("vt-water-drain")}, ${t("vt-water-pour")}`, say: "満タンで注ぎ続けるとあふれるぞ こぼした分もあふれた分も減点だ", live: waterLive },
      { target: ".vtc-suction", say: "吸い感の好みは人それぞれだ 少しずれても大丈夫だぞ", live: waterLive },
      { target: ".vtc-suction", say: "「軽い」が好きな審査員も 「普通」なら加点してくれるぞ", live: waterLive },
      { target: ".vtc-suction", say: "水で決めた吸い感は 詰め方と穴あけでも動くぞ", live: waterLive, last: true },
    ];
    const waterButtons = () => page.evaluate(() => ["drain", "pour", "ok"].map((key) => document.querySelector(`[data-test="vt-water-${key}"]`).disabled));
    for (const [i, spot] of waterSpots.entries()) {
      if (i) await nextSpot(page);
      await expectSpot(page, { index: i + 1, count: waterSpots.length, ...spot });
    }
    assert.deepEqual(await waterButtons(), [false, false, false], "the buttons the lines point at look pressable during the explanation");
    await page.locator(t("vt-craft-tut-go")).tap();
    await page.waitForFunction(() => !document.querySelector("#screen .bench").craftGuide.open);
    // 説明を閉じると本編が水入れの部品を出し、外枠のボタンが押せるようになる
    if (await page.locator("html[data-vt-only]").count()) {
      await page.locator(`#screen ${t("water-step")}`).waitFor({ state: "attached" });
      await assertNoWorkerScene(page);
      assert.equal(await page.locator("#stage").isVisible(), false);
    } else await page.locator(`#screen ${t("water-pour")}`).waitFor();
    await waitForWater(page);
    await page.locator(t("vt-craft-tut")).waitFor({ state: "hidden" });
    // 「？」も同じ段（本編は作業台を止めている。外枠のボタンは押せる形のまま）。「閉じる」で本編のボタンが生きる
    await page.locator(t("vt-craft-help")).tap();
    await page.waitForFunction(() => document.querySelector("#screen .bench").craftGuide.open);
    await expectSpot(page, { index: 1, count: waterSpots.length, ...waterSpots[0], review: true });
    assert.deepEqual(await waterButtons(), [false, false, false]);
    await finishSpots(page);
    await page.locator(t("vt-craft-tut")).waitFor({ state: "hidden" });
    await page.waitForFunction(() => !document.querySelector('#screen [data-test="water-step"]').closest("[inert]"));
    const level = () => waterPercent(page);
    const first = await page.evaluate(() => ({
      now: document.querySelector('[data-test="vt-craft-steps"] li.now')?.dataset.step, zone: document.querySelector('[data-test="vt-water-pic"]').dataset.zone,
      sink: document.querySelector(".vtc-sink").getAttribute("src"), glass: document.querySelector(".vtc-glass").getAttribute("src"),
      buttons: ["drain", "pour", "ok"].map((key) => !!document.querySelector(`[data-test="vt-water-${key}"]`)),
    }));
    assert.equal(first.now, "water", "water lights its own progress icon");
    assert.equal(await page.locator('.vtc-steps [data-step="water"]').getAttribute("aria-current"), "step");
    assert.equal(first.zone, "low", "the empty bottle starts on the light side");
    assert(first.sink.endsWith("img/ui/vertical-craft/ui-sink-faucet.webp") && first.glass.endsWith("img/ui/served/water_pro.webp"), JSON.stringify(first));
    assert.deepEqual(first.buttons, [true, true, true]);
    assert.equal(await level(), 0);
    // #4916: ボトルの右の吸い感の目盛り。今の水量を白線と帯の色で下から上へ示す（数値は出さない）。
    const suction = () => page.evaluate(() => {
      const scale = document.querySelector('[data-test="vt-water-suction"]'), box = (node) => node.getBoundingClientRect();
      const now = box(scale.querySelector(".vtc-suction-now")), out = scale.querySelector(".vtc-suction-out");
      const segments = [...scale.querySelectorAll(".vtc-suction-seg")];
      const segs = Object.fromEntries(segments.map(seg => [seg.dataset.band, box(seg)]));
      const fill = Object.fromEntries(segments.map(seg => [seg.dataset.band, new DOMMatrix(getComputedStyle(seg, "::after").transform).d]));
      const nowY = now.top + now.height / 2;
      return { fill, idealHeight: segs.ideal.height, idealDepth: segs.ideal.bottom - nowY, zone: scale.dataset.zone, out: out.hidden ? "" : out.textContent, pos: Number(scale.style.getPropertyValue("--suction-pos")),
        // 48%と52%ちょうどは普通。丸めで境界に乗ったときは中央を先に調べる。
        at: ["ideal", "low", "high"].find(band => nowY >= segs[band].top - 1.5 && nowY <= segs[band].bottom + 1.5) || "",
        names: [...scale.querySelectorAll(".vtc-suction-name")].map((name) => [name.textContent, Number(getComputedStyle(name).fontWeight)]),
        digits: /\d/.test(scale.textContent), right: box(scale).right, shell: box(document.querySelector('[data-test="vt-craft"]')).right };
    });
    const empty = await suction();
    const guide = page.locator(".vtc-w-line2");
    const guideMarks = () => guide.evaluate(node => [node.getBBox().y, node.getBBox().height, getComputedStyle(node).stroke]);
    const fixed = await guideMarks();
    assert(Math.abs(fixed[0] - (630 - .56 * 393)) < .01 && Math.abs(fixed[1] - .12 * 393) < .01, "yellow lines mark the two draw limits");
    assert.equal(fixed[2], "rgb(255, 220, 114)");
    assert.deepEqual([empty.zone, empty.out, empty.pos, empty.at], ["short", "少ない", 0, "low"], `the empty bottle sits at the light end: ${JSON.stringify(empty)}`);
    assert.deepEqual(empty.names.map(([name]) => name), ["重い", "普通", "軽い"]);
    assert.deepEqual(empty.fill, { high: 0, ideal: 0, low: 0 });
    assert(empty.names.every(([, weight]) => weight >= 700) && !empty.digits && empty.right <= empty.shell, JSON.stringify(empty));
    const iconReach = await page.locator(".vtc-water-ctrl .vtc-tool").evaluateAll(icons => icons.map(icon => {
      const button = icon.closest("button").getBoundingClientRect(), art = icon.getBoundingClientRect();
      const x = button.x + button.width / 2, y = button.y + button.height / 2;
      return Math.max(...[art.left, art.right].flatMap(px =>
        [art.top, art.bottom].map(py => Math.hypot(px - x, py - y)))) / button.width;
    }));
    assert.equal(iconReach.length, 2);
    assert(iconReach.every(reach => reach < .48), JSON.stringify(iconReach));
    // 「注ぐ」の長押し: 押している間だけ本編が注ぎ、離すと止まる
    await holdShell(page, "vt-water-pour", 0, async () => {
      await page.waitForFunction(() => window.testWaterReading().flow === "pour"
        && document.querySelector('[data-test="vt-water-pour"]').classList.contains("pressing"));
      await page.waitForFunction(() => !!document.querySelector(".fx .vtc-w-stream")?.getAttribute("d"));
      const geometry = await page.evaluate(() => {
        const sink = document.querySelector(".vtc-sink").getBoundingClientRect();
        const svg = document.querySelector(".vtc-bottle-svg.fx");
        const stream = svg.querySelector(".vtc-w-stream").getBBox();
        const origin = new DOMPoint(stream.x + stream.width / 2, stream.y).matrixTransform(svg.getScreenCTM());
        return { dx: origin.x - (sink.left + sink.width * 573 / 1152), dy: origin.y - (sink.top + sink.height * 168 / 1010),
          rotation: parseFloat(document.querySelector(".vtc-glass").style.transform.slice(7)) };
      });
      if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/water-under-faucet.png` });
      assert(Math.abs(geometry.dx) < 2 && Math.abs(geometry.dy) < 2 && geometry.rotation === 0, JSON.stringify(geometry));
      await page.waitForFunction(() => document.querySelector('[data-test="vt-water-pic"]').dataset.zone === "ideal");
    });
    await page.waitForFunction(() => window.testWaterReading().flow === "stopped");
    const poured = await level();
    assert(poured >= 48 && poured <= 52, `poured into the ordinary draw band: ${poured}`);
    await page.waitForTimeout(300);
    assert.equal(await level(), poured, "the water stops when the button is let go");
    await page.waitForFunction(() => document.querySelector('[data-test="vt-water-pic"]').dataset.zone
      === window.testWaterReading().zone);
    assert(await page.locator('.vtc > .draw-feel-gauge').isHidden());
    assert.match(await page.locator(t("vt-water-pic")).getAttribute("aria-label"), /吸い感　普通/);
    assert.deepEqual(await guideMarks(), fixed, "the bottle markings stay put as the water rises");
    await page.waitForFunction(() => document.querySelector('[data-test="vt-water-suction"]').dataset.zone === "ideal");
    const ordinary = await suction();
    assert.deepEqual([ordinary.out, ordinary.at], ["", "ideal"], `the line rides in the ordinary band: ${JSON.stringify(ordinary)}`);
    assert.equal(ordinary.fill.low, 1);
    assert.equal(ordinary.fill.high, 0);
    assert(Math.abs(ordinary.fill.ideal * ordinary.idealHeight - ordinary.idealDepth) < 1, "color ends at the waterline");
    assert(Math.abs(ordinary.pos - ((poured / 100 - .44) / .12)) < .01, `the line follows the water: ${ordinary.pos} / ${poured}`);
    // 短押しは描画待ちの往復で長押しにならないよう、実際の入力間でゲームの時計を進める。
    // 離してからも演出の傾きが続くため、直立へ戻ったことを確かめてから次を押す。
    const angle = () => page.locator(".vtc-glass").evaluate(glass => parseFloat(glass.style.transform.slice(7)));
    const liveTilt = () => page.evaluate(() => window.testWaterReading().tilt * 100);
    let shortAngle, longAngle, short;
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 500));
    try {
      await holdShell(page, "vt-water-drain", 0, async () => {
        await page.clock.runFor(176);
        const tilt = await liveTilt();
        assert(tilt >= 18 && tilt < 62, `the short hold reaches only the first drain range: ${tilt}`);
        shortAngle = await angle();
      });
      short = await level();
      await page.clock.runFor(640);
      assert.equal(await angle(), 0, "the bottle returns upright before the next hold");
      assert.equal(await level(), short, "water stops draining while the bottle returns upright");
      await holdShell(page, "vt-water-drain", 0, async () => {
        await page.clock.runFor(560);
        assert(await liveTilt() >= 62, "the long hold reaches the stronger drain range");
        longAngle = await angle();
        const spill = await page.locator(".vtc-w-spill").evaluate(path => {
          const matrix = path.transform.baseVal.consolidate()?.matrix;
          const width = path.getBBox().width;
          const gauge = path.closest(".vtc-water-pic").querySelector(".vtc-suction-bands");
          return { mouth: matrix?.e, right: matrix?.a * width, upright: path.ownerSVGElement.viewBox.baseVal.width / 2,
            gap: gauge.getBoundingClientRect().left - path.getBoundingClientRect().right };
        });
        assert(spill.mouth > spill.upright && spill.right > 0, `water falls to the right of the tilted mouth: ${JSON.stringify(spill)}`);
        assert(spill.gap > 0, `the gauge leaves the spill visible: ${JSON.stringify(spill)}`);
        if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/water-spills-right.png` });
      });
    } finally { await page.clock.resume(); }
    assert(shortAngle > 0 && longAngle > shortAngle + 3, `the bottle tilts farther right: ${shortAngle}° → ${longAngle}°`);
    await page.waitForFunction(() => window.testWaterReading().flow === "stopped");
    const drained = await level();
    assert(short < poured && short - drained > (poured - short) * 2, `drain ramps up: ${poured} → ${short} → ${drained}`);
    assert.match(await page.locator(".vtc-water-loss").textContent(), /こぼした量 [1-9]\d*%/);
    await assertCraftShell(page, "water");
    // 採点の下限ではこぼした分の減点が見えない。水面を目安まで戻してから失点を比べる。
    await holdShell(page, "vt-water-pour", 0, async () => {
      await page.waitForFunction(() => window.testWaterReading().zone === "ideal");
    });
    await page.waitForFunction(() => window.testWaterReading().flow === "stopped");
    const refilled = await level();
    // 「決定」で本編の水入れが終わり、確定した水量が cs.water に入る
    await page.locator(t("vt-water-ok")).tap();
    await page.waitForFunction(() => window.vtStepDone === true || window.vtCraftError);
    const water = await page.evaluate(() => window.vtCraftError || window.vtCraft.water);
    assert.equal(typeof water, "number", String(water));
    assert(Math.abs(water * 100 - refilled) < 0.01, `cs.water is the game's level: ${water} / ${refilled}`);
    const evaluation = await page.evaluate(async () => {
      const { evaluateWater } = await import("./js/craft/water.js");
      const { water, waterResult } = window.vtCraft;
      return { actual: waterResult, expected: evaluateWater(water, waterResult.seconds, waterResult.spilled), clean: evaluateWater(water, waterResult.seconds) };
    });
    assert(evaluation.actual.seconds >= 3, "time includes pouring and draining");
    assert.deepEqual(evaluation.actual, evaluation.expected);
    assert(Math.abs(evaluation.actual.spilled - (poured - drained) / 100) < .001, "only the water removed counts");
    assert(evaluation.actual.score < evaluation.clean.score, "spillage lowers the score at the same level and time");
    assert.equal(await page.locator(".toast.water-level").count(), 0, "there is no water commentary after confirmation");
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("craft-holes-reuse-in-the-shell", async page => {
    await waitScene(page, "title");
    const holes = Array.from({ length: 12 }, (_, k) => ({ k, a: k * Math.PI / 6, d: 0, size: k ? 1 : 1.7, kind: "perfect" }));
    const foil = { templateId: "outer12", elapsed: 10, rings: [{ phase: 0, holes }] };
    await runCraftStep(page, { module: "./js/craft/holes.js", fn: "runHoles", mode: "rehearsal",
      setup: { foilOptIn: true, preparation: { previous: { foil } } } });
    await waitScene(page, "craft");
    const reuse = page.locator(t("vt-hole-reuse")), start = page.locator(t("vt-holes-start"));
    const first = page.locator('.vtc-redo[data-live="hole-reuse-outer-0"]');
    await reuse.tap();
    assert.equal(await reuse.getAttribute("aria-pressed"), "true");
    assert.equal(await start.getAttribute("aria-label"), "この配置で進む");
    assert.equal(await page.locator(".vtc-redo").count(), 12);
    assert.equal(await first.getAttribute("data-depth"), "large");
    const gauge = page.locator(".vtc > .draw-feel-gauge");
    const reusedForecast = await gauge.getAttribute("data-forecast");
    await first.tap();
    assert.equal(await first.getAttribute("aria-pressed"), "true");
    assert.equal(await start.getAttribute("aria-label"), "選んだ穴を開け直す");
    assert.equal(await gauge.getAttribute("data-forecast"), String(5 / 6), "redo forecasts a standard hole");
    await first.tap();
    assert.equal(await start.getAttribute("aria-label"), "この配置で進む");
    assert.equal(await gauge.getAttribute("data-forecast"), reusedForecast);
    assert.notEqual(reusedForecast, String(5 / 6));
    await first.tap();
    await page.locator(t("vt-hole-template-outer12-middle12")).tap();
    assert.equal(await page.locator(".vtc-redo").count(), 0);
    assert.equal(await page.locator(".vtc-todo").count(), 24);
    await reuse.tap();
    assert.equal(await first.getAttribute("aria-pressed"), "false", "choosing another template clears redo");
    await first.tap();
    await assertStageParked(page);
    assert.equal(await page.locator("#screen .bench-panel > *, #screen .draw-feel-gauge, #screen .draw-weight-preview").count(), 0);
    await start.tap();
    await page.waitForFunction(() => document.querySelectorAll(".vtc-foil-marks .vtc-hole").length === 11);
    assert.equal(await page.locator(".vtc-redo").count(), 0);
    assert.equal(await page.evaluate(() => window.vtCraft.holeTemplateId), "outer12");
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("craft-holes-in-the-shell", async (page) => {
    // 穴あけ（VPN31）: 縦の作る場面のアルミと「刺す」。配置の札と決定、「刺す」の長押し（本編へ押し始めと離すを渡す。
    // 押す長さの判定・穴の位置・テンプレート・制限時間は本編のまま）、桜井版の「次のリングへ」「結果へ」、結果の札まで外枠で進める
    await waitScene(page, "title");
    // ガイドを閉じた直後の toggle と縦画面の更新の間で時計を差し替えない。
    await page.clock.install();
    await runCraftStep(page, { module: "./js/craft/holes.js", fn: "runHoles", setup: { onboarding: true } });
    await waitScene(page, "craft");
    await assertCraftShell(page, "holes intro");
    // チュートリアルの初回の説明（配置の札の前）も、穴あけの画面のまま、スミさんの説明のスポットライトで見せる（VPN32）:
    // 穴数・配置・押す位置・押す長さ・吸い感の5段。配置の札がまだ無い初回と穴あけ中は、配置の説明もアルミを指す。
    await page.locator(t("vt-craft-tut")).waitFor();
    assert.equal(await page.evaluate(() => document.querySelector(".vtc").dataset.step), "holes");
    const holesLive = await page.evaluate(() => document.querySelector("#screen .bench").craftGuide.text);
    const holesSpots = [
      { target: t("vt-holes-foil"), say: "穴が多いほど吸いは軽く 少ないほど重くなる", live: holesLive },
      { target: t("vt-holes-foil"), say: "狙う吸い感に合わせて 配置を選べ", live: holesLive },
      { target: t("vt-holes-foil"), say: "針先の輪がひし形に重なったら押せ 見送ってもまた狙えるぞ", live: holesLive },
      { target: t("vt-holes-poke"), say: "金色で離せ 押す長さを揃えるんだ", live: holesLive },
      { target: ".vtc > .draw-feel-gauge", say: "白い点が今の吸い感 点線の輪が完成予想だ", live: holesLive, last: true },
    ];
    for (const [i, spot] of holesSpots.entries()) {
      if (i) await nextSpot(page);
      await expectSpot(page, { index: i + 1, count: holesSpots.length, ...spot });
    }
    assert.equal(await page.locator(".vtc-tut-say").evaluate(node => getComputedStyle(node).fontWeight), "700");
    // CRN21: 「刺す」のまわりの点の輪は無い（普通のボタン）。開けた数は左下
    const preview = await page.evaluate(() => ({ ring: document.querySelectorAll(".vtc-pips, .vtc-pip").length,
      count: document.querySelector(".vtc-hole-count").textContent, label: document.querySelector('[data-test="vt-holes-count"]').getAttribute("aria-label"),
      poke: document.querySelector('[data-test="vt-holes-poke"]').disabled }));
    assert.deepEqual(preview, { ring: 0, count: "0/24", label: "開けた穴 0/24", poke: false }, "before the game's foil, the count of the default layout and a pressable 刺す are shown");
    await page.locator(t("vt-craft-tut-go")).tap();
    await page.waitForFunction(() => !document.querySelector("#screen .bench").craftGuide.open);
    await page.locator(t("vt-craft-tut")).waitFor({ state: "hidden" });
    // 配置選びは本編の選択状態から直接描き、決定後も同じ針と配置で遊ぶ。
    await page.locator(`${t("vt-holes-start")}:not([disabled])`).waitFor();
    await assertStageParked(page);
    assert.equal(await page.locator("#screen .bench-panel > *, #screen .draw-feel-gauge, #screen .draw-weight-preview").count(), 0, "no hidden hole chooser or gauge");
    const choose = await page.evaluate(() => {
      const step = document.querySelector("#screen .bench-panel").craftStep;
      return {
        shell: [...document.querySelectorAll(".vtc-ht-card")].map((card) => [card.dataset.live, card.getAttribute("aria-pressed")]),
        live: step.options.map(item => [item.test, String(step.selected === item)]),
        planned: document.querySelectorAll(".vtc-foil-marks .vtc-todo").length,
        liveDots: Object.values(step.selected.template.counts).reduce((sum, n) => sum + n, 0),
        coach: document.querySelector(".vtc-say-text").textContent, now: document.querySelector('[data-test="vt-craft-steps"] li.now')?.dataset.step,
      };
    });
    assert(choose.shell.length > 0, JSON.stringify(choose));
    assert.deepEqual(choose.shell, choose.live, "the template cards are the game's");
    assert(choose.planned > 0 && choose.planned === choose.liveDots, `the planned marks are drawn on the foil ${JSON.stringify(choose)}`);
    assert.equal(choose.now, "pack");
    assert.equal(choose.coach, "穴が多い・大きいと軽く 少ないと重くなるぞ");
    const draw = page.locator(".vtc > .draw-feel-gauge");
    // 完成予想の輪が選択した位置へ移動し終わってから、現在の点と見比べる。
    const waitForRing = () => draw.locator(".draw-gauge-preview").evaluate(async ring => {
      await Promise.all(ring.getAnimations().map(animation => animation.finished));
    });
    for (const [pattern, expected, label] of [
      ["outer12", String(5 / 6), "普通→重い"], ["outer12-middle16-inner8", String(-5 / 6), "普通→軽い"],
    ]) {
      await page.locator(`.vtc-ht-card[data-live="hole-template-${pattern}"]`).tap();
      await page.locator(`.vtc > .draw-feel-gauge[data-forecast="${expected}"]`).waitFor();
      assert.equal(await draw.getAttribute("data-current"), "0");
      assert.equal(await draw.locator(".draw-gauge-value").textContent(), label);
      await waitForRing();
      const markers = await draw.locator(".draw-gauge-track > i").evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().left + node.offsetWidth / 2));
      assert(Math.sign(markers[1] - markers[0]) === Math.sign(Number(expected)), `the forecast is on the correct side of current: ${markers}`);
    }
    await page.locator('.vtc-ht-card[data-live="hole-template-outer12-middle12"]').tap();
    await page.locator('.vtc > .draw-feel-gauge[data-forecast="0"]').waitFor();
    await waitForRing();
    // 同じ値でも、現在の白い点を完成予想の破線が囲む。刺す間も工程～アルミの空きに収める。
    const gaugeClearOfFoil = () => draw.evaluate(gauge => {
      const box = gauge.getBoundingClientRect();
      return box.height > 0 && box.top >= document.querySelector(".vtc-steps").getBoundingClientRect().bottom
        && box.bottom <= document.querySelector(".vtc-foil").getBoundingClientRect().top;
    });
    const same = await draw.evaluate(gauge => {
      const dot = gauge.querySelector(".draw-gauge-now").getBoundingClientRect();
      const ring = gauge.querySelector(".draw-gauge-preview");
      const edge = ring.getBoundingClientRect();
      return dot.width > 0 && edge.left < dot.left && edge.right > dot.right && edge.top < dot.top && edge.bottom > dot.bottom
        && getComputedStyle(ring).borderStyle === "dashed";
    });
    assert(same, "the forecast ring surrounds the current dot when the two values match");
    const drawSizes = new Map();
    for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 720 }, TALL.viewport]) {
      await page.setViewportSize(viewport);
      assert(await gaugeClearOfFoil(), `gauge clears the foil and steps at ${viewport.height}px`);
      drawSizes.set(viewport, await checkDrawScale(draw));
    }
    // 配置の札が見える間の同じ説明は、アルミへのフォールバックではなく札そのものを照らす。
    await page.locator(t("vt-craft-help")).tap();
    await page.waitForFunction(() => document.querySelector("#screen .bench").craftGuide.open);
    await expectSpot(page, { index: 1, count: holesSpots.length, ...holesSpots[0], review: true });
    await nextSpot(page);
    await expectSpot(page, { index: 2, count: holesSpots.length, ...holesSpots[1], target: ".vtc-ht-cards", review: true });
    await finishSpots(page);
    await page.locator(t("vt-craft-tut")).waitFor({ state: "hidden" });
    // 説明中も外枠の決定ボタンは押せる見た目なので、本編側の操作再開も確認する。
    await page.locator('#screen .bench[data-help-paused="false"] .bench-panel:not([inert])').waitFor({ state: "attached" });
    await page.waitForFunction(() => document.querySelector("#screen .bench-panel").craftStep?.disabled === false);
    await page.locator(`${t("vt-holes-start")}:not([disabled])`).waitFor();
    const pause = async () => page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 500));
    await page.locator(t("vt-holes-start")).tap();
    // 始まりの 3・2・1 も外枠の絵の上に出る。数え終わるまで「刺す」は本編が受けない
    await page.waitForFunction(() => document.querySelector("#screen .bench-panel").craftStep?.phase === "punch");
    assert.equal(await page.locator("#screen .bench-panel > *, #screen .draw-feel-gauge, #screen .draw-weight-preview").count(), 0, "no hidden punch board or gauge");
    await page.locator(`${t("vt-craft-count")}:not([hidden])`).waitFor();
    assert.equal(await page.locator(t("hole-warmup-start")).count(), 0);
    // 縦のSVG（幅200）上で、ひし形から針先までの角度と距離を読む。時計回りが正。
    const aim = () => page.evaluate(() => {
      const marker = document.querySelector(".vtc-target").transform.baseVal.getItem(0).matrix;
      const tip = document.querySelector(".vtc-needle");
      const needle = tip.transform.baseVal.getItem(0).matrix;
      const angle = Math.atan2(marker.e * needle.f - marker.f * needle.e, marker.e * needle.e + marker.f * needle.f);
      return { target: [marker.e, marker.f], tip: [needle.e, needle.f], degrees: angle * 180 / Math.PI,
        distance: Math.hypot(needle.e - marker.e, needle.f - marker.f), resting: tip.classList.contains("resting") };
    });
    const slow = await page.evaluate(async () => (await import("./js/craft/common.js")).skill.slow(window.vtCraft));
    const halfSweep = Math.round(400 * 1.3 * slow); // チュートリアルは1.3倍
    await pause();
    await finishCountdown(page);
    const start = await aim();
    assert(Math.abs(start.degrees + 15) < 1, `12穴の目印の手前15度から始まる: ${start.degrees}`);
    await page.clock.runFor(32);
    await page.locator(t("vt-craft-count")).waitFor({ state: "hidden" });
    await page.locator(`${t("vt-holes-poke")}:not([disabled])`).waitFor();
    await assertCraftShell(page, "holes");
    for (const [viewport, size] of drawSizes) {
      await page.setViewportSize(viewport);
      assert.deepEqual(await checkDrawScale(draw), size, "the gauge stays in place when punching starts");
      assert(await gaugeClearOfFoil());
      assert(await draw.locator(".draw-gauge-now").isVisible());
      assert(await draw.locator(".draw-gauge-preview").isVisible());
      assert(await draw.evaluate(gauge => {
        const box = gauge.getBoundingClientRect(), value = gauge.querySelector(".draw-gauge-value");
        return box.bottom <= document.querySelector(".vtc-hole-count").getBoundingClientRect().top
          && box.bottom <= document.querySelector(".vtc-poke").getBoundingClientRect().top
          && value.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(value).fontSize) >= 12;
      }), "the labels stay legible and clear of the count and punch");
    }
    // 一度見送る。中心を過ぎても穴を消費せず、奥の端で0.2秒休んで同じひし形に戻る。
    await page.clock.runFor(halfSweep - 32);
    const center = await aim();
    assert.deepEqual(center.target, start.target);
    assert(center.distance <= 1 && !center.resting, JSON.stringify(center));
    await page.clock.runFor(halfSweep + 48);
    const edge = await aim();
    assert(edge.resting && Math.abs(edge.degrees - 15) < .2, JSON.stringify(edge));
    await page.clock.runFor(Math.round(halfSweep / 2) - 96);
    assert.deepEqual(await aim(), edge, "ひし形の先で休む間は針も目印も動かない");
    await page.clock.runFor(96);
    const retry = await aim();
    assert.deepEqual(retry.target, start.target);
    assert(!retry.resting && retry.degrees < -12, JSON.stringify(retry));
    assert.equal(await page.locator(".vtc-todo").count(), 23);
    assert.equal(await page.locator(t("vt-holes-count")).getAttribute("aria-label"), "開けた穴 0/24");
    assert.equal(await draw.getAttribute("data-forecast"), "0");
    // 穴あけの間の「？」も同じ段（本編は作業台を止めている。指す「刺す」は押せる形のまま）。「閉じる」で穴あけに戻る
    await page.locator(t("vt-craft-help")).tap();
    await page.waitForFunction(() => document.querySelector("#screen .bench").craftGuide.open);
    await page.clock.resume();
    await expectSpot(page, { index: 1, count: holesSpots.length, ...holesSpots[0], review: true });
    await nextSpot(page);
    await expectSpot(page, { index: 2, count: holesSpots.length, ...holesSpots[1], review: true });
    assert.equal(await page.evaluate(() => document.querySelector('[data-test="vt-holes-poke"]').disabled), false);
    const pokeBox = await page.locator(t("vt-holes-poke")).boundingBox();
    await finishSpots(page, pause);
    // open が外れても、toggle が届くまでは本編の操作が止まっている。
    // 停止中の「刺す」を外枠に写したまま仮想時計を止めないよう、再開後に描画を進める。
    await page.locator('#screen .bench[data-help-paused="false"] .bench-panel:not([inert])').waitFor({ state: "attached" });
    await page.clock.runFor(32);
    await page.locator(t("vt-craft-tut")).waitFor({ state: "hidden" });
    await page.locator(`${t("vt-holes-poke")}:not([disabled])`).waitFor();
    // 数フレーム分の動きを追い、縦画面の針先が本編の判定座標に揃うことを確かめる。
    const positions = new Set();
    for (let frame = 0; frame < 60 && positions.size < 6; frame++) {
      await page.clock.runFor(16);
      const alignment = await page.locator("#screen .bench-panel").evaluate(panel => {
        const needle = document.querySelector(".vtc-needle");
        if (!needle?.querySelector(".vtc-needle-tool") || getComputedStyle(needle).display === "none") return null;
        const { x, y } = panel.craftStep.cursor;
        return { actual: needle.getAttribute("transform"), expected: `translate(${x.toFixed(1)} ${y.toFixed(1)})` };
      });
      assert(alignment && alignment.actual === alignment.expected, "the visible needle follows the scoring cursor on every moving frame");
      positions.add(alignment.actual);
    }
    assert.equal(positions.size, 6);
    await page.locator(t("vt-craft-intro")).waitFor({ state: "hidden" });
    let pressed = null, ring = null, streak = 0;
    const combo = page.locator(`${t("vt-holes-combo")} b`);
    for (let i = 0; i < 60; i++) {
      const view = await page.evaluate(() => {
        const pill = document.querySelector('[data-test="vt-holes-next"]');
        return { result: !document.querySelector('[data-test="vt-craft-result"]').hidden, pill: pill.hidden ? "" : pill.textContent,
          live: document.querySelector("#screen .bench-panel").craftStep.holes.length };
      });
      if (view.result) break;
      if (view.pill) {
        // 桜井版: リングが埋まると「次のリングへ」、全部開けると「結果へ」（本編で押せる時だけ右上に出る）
        await page.locator(t("vt-holes-next")).tap();
        if (view.pill === "結果へ") break;
        await page.clock.runFor(48);
        await page.waitForFunction(() => document.querySelector('[data-test="vt-holes-next"]').hidden);
        streak = 0;
        assert.equal(await combo.textContent(), "0");
        continue;
      }
      // 1穴目は説明再開後、実際の針を追う。以降は離した時刻から3連続ごとに4%加速、次のリングで初速。
      await page.mouse.move(pokeBox.x + pokeBox.width / 2, pokeBox.y + pokeBox.height / 2);
      if (view.live === 21) {
        // 加速中に早すぎる位置で押す。空打ちは同じ目印の手前へ戻り、穴数と完成予想は変わらない。
        const before = await aim();
        await page.mouse.down();
        await page.clock.runFor(120);
        await page.mouse.up();
        await page.clock.runFor(64);
        streak = 0;
        assert.deepEqual((await aim()).target, before.target);
        assert.equal(await combo.textContent(), "0");
        assert.equal(await page.locator(t("vt-holes-count")).getAttribute("aria-label"), "開けた穴 21/24");
        assert.equal(await draw.getAttribute("data-forecast"), "0");
      }
      if (!view.live) {
        for (let frame = 0; frame < 100 && (await aim()).distance > 1; frame++) await page.clock.runFor(16);
      } else {
        const speed = 1 + Math.floor(streak / 3) * .04;
        // 針は16msごとに描かれるので、中心時刻に一番近いフレームを読む。
        await page.clock.runFor(Math.round(halfSweep / speed) + 8 - (view.live === 12 ? 48 : 64));
        if (view.live === 18) {
          // 6連続で8%加速した針を見送る。端で休んだ後、初速で同じ目印の中心へ戻る。
          const skipped = await aim();
          assert(skipped.distance <= 1);
          await page.clock.runFor(Math.round(halfSweep / speed + halfSweep / 2 + halfSweep));
          streak = 0;
          assert.equal(await combo.textContent(), "0");
          assert.deepEqual((await aim()).target, skipped.target);
        }
      }
      const aligned = await aim();
      if (!view.live) assert.deepEqual(aligned.target, start.target, "見送った最初のひし形を狙い直せる");
      assert(aligned.distance <= 1, `穴${view.live + 1}の中心で針先がひし形に重なる: ${JSON.stringify(aligned)}`);
      await page.mouse.down();
      try {
        const held = await aim();
        if (!pressed || !ring) {
          pressed ??= await page.evaluate(() => {
            const cursor = document.querySelector("#screen .bench-panel").craftStep.cursor;
            return { live: cursor.pressing, shell: document.querySelector('[data-test="vt-holes-poke"]').classList.contains("pressing") };
          });
          // #4874: 押している長さに比例して、針先のまわりの環が満ちていく（連続）。押した直後は空で、押し進むほど満ちる
          await page.clock.runFor(64);
          await page.waitForFunction(() => document.querySelector("#screen .bench-panel").craftStep.cursor.pressed > 0.1);
          ring ??= await page.evaluate(() => {
            const arc = document.querySelector(".vtc-press-arc");
            return { opacity: arc.getAttribute("opacity"), filled: 1 - parseFloat(arc.getAttribute("stroke-dashoffset")) / (2 * Math.PI * 12) };
          });
        }
        await page.clock.runFor(120);
        assert.deepEqual(await aim(), held, "押している間は針と目印が止まる");
        assert.equal(await page.locator(".vtc-foil-marks .vtc-hole").count(), view.live, "離すまでは穴を開けない");
      } finally { await page.mouse.up(); }
      if ((view.live + 1) % 12) {
        const next = await aim();
        assert.notDeepEqual(next.target, aligned.target);
        assert(Math.abs(next.degrees + 15) < .2, `離すと次の目印の手前から始まる: ${next.degrees}`);
      }
      await page.clock.runFor(64);
      // 穴が増えた時に左下の表示と一致することを確認する。
      await page.waitForFunction((before) => {
        const made = document.querySelector("#screen .bench-panel").craftStep.holes.length;
        return made > before && document.querySelector('[data-test="vt-holes-count"]').getAttribute("aria-label")?.startsWith(`開けた穴 ${made}/`);
      }, view.live);
      streak++;
      assert.equal(await combo.textContent(), String(streak));
      assert.equal(await page.locator(".vtc-foil-marks .vtc-hole").count(), view.live + 1);
      if (view.live < 23) assert.equal(await draw.getAttribute("data-forecast"), "0", "標準の穴では完成予想を維持する");
      if (!view.live) {
        const first = await page.evaluate(() => {
          const judges = document.querySelector('[data-test="vt-holes-judge"]');
          const feedback = document.querySelector("#screen .bench-panel").craftStep.feedback;
          return {
            values: [...judges.querySelectorAll("b")].map(node => node.textContent),
            combo: document.querySelector('[data-test="vt-holes-combo"] b').textContent, timing: feedback.timing,
            below: judges.getBoundingClientRect().top > document.querySelector(".vtc-foil").getBoundingClientRect().bottom,
          };
        });
        assert.deepEqual(first.values, [first.timing, "ぴったり"]);
        assert.equal(first.combo, "1");
        assert(first.below, "the timing and length feedback leaves the foil clear");
      }
    }
    await page.clock.resume();
    assert.deepEqual(pressed, { live: true, shell: true }, "holding the shell's button holds the game's punch");
    assert(ring && ring.opacity === "1" && ring.filled > 0.05 && ring.filled < 1, `the press ring fills with the press length: ${JSON.stringify(ring)}`);
    // 結果の札: 本編の結果の札を写し、「確認して次の工程へ」で本編の工程が終わる。開けた穴は絵に残る
    await page.locator(`${t("vt-craft-result")}:not([hidden])`).waitFor();
    const result = await page.evaluate(() => ({
      title: document.querySelector(".vtc-result-title").textContent, live: document.querySelector("#screen .bench-panel").craftResult.title,
      next: document.querySelector('[data-test="vt-craft-result-next"]').textContent, drawn: document.querySelectorAll(".vtc-foil-marks .vtc-hole").length,
      count: document.querySelector('[data-test="vt-holes-count"]').getAttribute("aria-label"),
    }));
    assert.equal(result.title, result.live);
    assert.equal(result.next, "確認して次の工程へ");
    assert.equal(result.drawn, 24, "the holes stay on the foil during the result");
    assert.equal(result.count, "開けた穴 24/24", "the count shows every hole");
    assert.equal(await draw.getAttribute("data-forecast"), "", "only the actual draw remains in the result");
    assert(await gaugeClearOfFoil(), "the final draw returns beneath the steps");
    assert(await draw.locator(".draw-gauge-preview").isHidden());
    await assertCraftShell(page, "holes result");
    await page.locator(t("vt-craft-result-next")).tap();
    await page.waitForFunction(() => window.vtStepDone === true || window.vtCraftError);
    const res = await page.evaluate(() => window.vtCraftError || { total: window.vtCraft.holes.total, score: typeof window.vtCraft.holes.score, template: window.vtCraft.holes.templateId });
    assert.deepEqual(res, { total: 24, score: "number", template: "outer12-middle12" });
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("craft-heat-loading-keeps-the-rotate-hint-hidden", async (page) => {
    await waitScene(page, "title");
    // 縦画面の炭焼きは裏の横用コンロ（heat_stove.webp）を読まず、実際に描く縦用コンロ（ui-stove-zoom.webp）を待つ（craft/readiness.js）
    const asset = /\/ui-stove-zoom\.webp(?:\?|$)/;
    let release;
    const paused = new Promise(resolve => { release = resolve; });
    await page.route(asset, async route => { await paused; await route.continue(); });
    try {
      await Promise.all([
        page.waitForRequest(asset, { timeout: 60000 }),
        page.evaluate(async () => {
          const { newGame } = await import("./js/core/state.js");
          const { newSession, openBench, craftTest } = await import("./js/craft/session.js");
          const { runHoles } = await import("./js/craft/holes.js");
          const { runHeat } = await import("./js/craft/heat.js");
          Object.assign(newGame(), { phase: "daily", chapter: 1, day: 1, slot: 0 });
          const cs = newSession("tutorial");
          craftTest.auto = "good";
          await openBench(cs, {}).ready;
          await runHoles(cs);
          window.rotateDuringHeatLoad = [];
          document.addEventListener("rotateguardchange", () => {
            if (!document.documentElement.dataset.rotateGuard) return;
            const bench = document.querySelector("#screen .bench");
            window.rotateDuringHeatLoad.push({
              busy: bench?.getAttribute("aria-busy"), step: bench?.querySelector(".bench-panel")?.dataset.step,
              cover: document.querySelector("#fx")?.lastElementChild?.className, scene: window.__verticalLook?.scene(),
            });
          });
          craftTest.auto = null;
          void runHeat(cs);
        }),
      ]);
      const waitText = page.locator(t("vt-cover-text")).filter({ hasText: "作業台を準備しています…" });
      await waitText.waitFor();
      await page.waitForTimeout(1000); // 未対応場面を待つ猶予（600ms）を越えても回転案内を出さない
      assert.equal(await page.locator("#rotate-hint").isVisible(), false);
      assert(await waitText.isVisible(), "the loading notice stays until the stove asset is ready");
    } finally { release(); }
    await waitScene(page, "craft");
    await page.locator("#screen .bench-panel[data-step=heat]").waitFor({ state: "attached" });
    assert.deepEqual(await page.evaluate(() => window.rotateDuringHeatLoad), []);
  }, { ...TALL, pageEntry: entry, pageReadySelector: t("vt-title-new"), serviceWorkers: "block" });

  await check("craft-heat-in-the-shell", async (page) => {
    // 炭焼き（VPN31）: 縦の作る場面の寄りのコンロと炭、上に大きくはじめ。炭の焼け具合（本編の炭の --red）と取り頃の光（.pikan）を写し、
    // 外枠の炭を押すと本編のその炭を取る（焼ける速さ・取り頃・採点は本編のまま）。取った炭はコンロから消え、結果の札まで外枠で進める
    await waitScene(page, "title");
    await runCraftStep(page, { module: "./js/craft/heat.js", fn: "runHeat", skins: { tongs: "azure" } });
    await waitScene(page, "craft");
    await assertCraftShell(page, "heat intro");
    // チュートリアルの初回の説明（炭の前）も、炭焼きの画面のまま、スミさんの説明のスポットライトで見せる（VPN32）:
    // はじめの絵に続き、初回の説明用の炭をひとつだけ光らせる。
    await page.locator(t("vt-craft-tut")).waitFor();
    assert.equal(await page.evaluate(() => document.querySelector(".vtc").dataset.step), "heat");
    assert.equal(await page.locator("#stage .bench-mode, #stage .bench-heading, #stage .bench-audience").count(), 0, "no hidden heading or audience");
    assert.equal(await page.locator("#stage .bench-guide, #stage .bench-progress, #stage .craft-rank, #stage .leaf-icon").count(), 0, "no hidden guide, progress, rank or leaves");
    const heatLive = await page.evaluate(() => document.querySelector("#screen .bench").craftGuide.text);
    const heatSpots = [
      { target: ".vtc-coal-hero", say: "炭の全面に火を入れる工程だ", live: heatLive },
      { target: t("vt-heat-coal-0"), say: "白く光った瞬間に その炭を取るぞ", live: heatLive, last: true },
    ];
    for (const [i, spot] of heatSpots.entries()) {
      if (i) await nextSpot(page);
      await expectSpot(page, { index: i + 1, count: heatSpots.length, ...spot });
      assert.equal(await page.locator(".vtc-tut-example img").count(), 0, "no separate photo in the speech bubble");
      if (i === 1) {
        await page.waitForFunction(() => {
          const coals = [...document.querySelectorAll(".vtc-coal .vtc-c-hot")];
          return coals.length === 3 && coals.every((img, index) => {
            const style = getComputedStyle(img);
            return index === 0 ? Number(style.opacity) >= .99 && style.filter.includes("brightness") : Number(style.opacity) < .5;
          });
        });
        assert(await page.locator(`${spot.target} .vtc-c-hot`).evaluate(async (img) => {
          await img.decode();
          const { left, right, top, bottom } = img.getBoundingClientRect();
          const shell = img.closest(".vtc").getBoundingClientRect();
          return img.currentSrc.endsWith("/coal_flat_glowing.webp") &&
            left >= shell.left && right <= shell.right && top >= shell.top && bottom <= shell.bottom;
        }), "the glowing charcoal loads and fits on the stove during the demonstration");
      } else assert.equal(await page.locator(".vtc-coal .vtc-c-hot").evaluateAll(images =>
        images.some(img => Number(getComputedStyle(img).opacity) >= .5)), false, "the demo waits for the coal step");
    }
    assert.equal(await page.evaluate(() => document.querySelectorAll(".vtc-coal").length), 3, "coals sit on the stove during the introduction");
    // 入力にかかる実時間と、取り頃の判定に使う時間を分ける。
    await page.evaluate(() => {
      window.heatNow = 1000;
      window.heatRandom = Math.random;
      Math.random = () => .5;
      Object.defineProperty(performance, "now", { configurable: true, value: () => window.heatNow });
    });
    await page.locator(t("vt-craft-tut-go")).tap();
    await page.waitForFunction(() => !document.querySelector("#screen .bench").craftGuide.open);
    await page.locator(t("vt-craft-tut")).waitFor({ state: "hidden" });
    const countdown = page.locator(t("vt-craft-count"));
    await countdown.waitFor();
    const rect = await countdown.boundingBox(), viewport = page.viewportSize();
    assert(Math.abs(rect.x + rect.width / 2 - viewport.width / 2) < 1);
    assert(Math.abs(rect.y + rect.height / 2 - viewport.height * 0.7) < 1);
    // 説明中の仮の炭が消え、本編の炭を写したコンロに火が入るまで待つ。
    await page.locator(".vtc-stove.on .vtc-coal").first().waitFor({ timeout: 15000 });
    await assertStageParked(page);
    assert.equal(await page.locator("#screen .heat, #screen .coal, #screen .coal-carrier-view").count(), 0);
    const first = await page.evaluate(() => ({
      shell: document.querySelectorAll(".vtc-coal").length, live: document.querySelector("#screen .bench-panel").craftStep.coals.length,
      stove: document.querySelector(".vtc-stove > img").getAttribute("src"),
      now: document.querySelector('[data-test="vt-craft-steps"] li.now')?.dataset.step, coach: document.querySelector(".vtc-say-text").textContent,
    }));
    assert(first.shell > 0 && first.shell === first.live, `one coal per coal of the game ${JSON.stringify(first)}`);
    assert(first.stove.endsWith("img/ui/vertical-craft/ui-stove-zoom.webp"), JSON.stringify(first));
    const hero = await page.locator(".vtc-coal-hero > img:visible").evaluateAll(async images => {
      await Promise.all(images.map(img => img.decode()));
      return images.map(img => img.currentSrc);
    });
    assert.deepEqual(hero, [
      "craft-coal-hajime-base.webp", "craft-coal-tongs-azure.webp", "craft-coal-hajime-fingers.webp",
    ].map(file => new URL(`img/ui/vertical-craft/${file}`, page.url()).href), "equipped tongs sit between Hajime and his fingers");
    assert.equal(first.now, "heat");
    assert.equal(first.coach, "炭がフラッシュしたらタッチしろ");
    assert.equal(await page.locator(".vtc-coal-up.on .vtc-rising-sparks i").first().evaluate(n => getComputedStyle(n).animationName), "vtc-float-ember");
    // 炭が焼けていく（外枠の炭の焼け具合は本編の炭と同じ）
    await page.waitForFunction(() => document.querySelector("#screen .bench-panel").craftStep.burning, null, { timeout: 15000 });
    const { ready, gap } = await page.evaluate(async () => {
      Math.random = window.heatRandom;
      const { HEAT_TUNING } = await import("./js/craft/heat_logic.js");
      const [low, high] = HEAT_TUNING.readyRange;
      const ready = (low + high) / 2 * 1.25;
      return { ready, gap: HEAT_TUNING.readyGap };
    });
    const stages = [
      [0, ".vtc-c-lit", "heat_flat_lit.webp", .5, .9],
      [.62, ".vtc-c-lit", "heat_flat_lit.webp", .99, 1],
      [.85, ".vtc-c-hot", "coal_flat_glowing.webp", .5, .9],
    ];
    for (const [progress, layer, sprite, minOp, maxOp] of stages) {
      await page.evaluate(time => { window.heatNow = time; }, 1000 + ready * progress * 1000);
      await page.waitForFunction(({ layer, sprite, minOp, maxOp }) => {
        const coal = document.querySelector('[data-test="vt-heat-coal-0"]');
        const img = coal?.querySelector(layer);
        const op = img ? Number(getComputedStyle(img).opacity) : -1;
        const ashQuiet = [".vtc-c-dust", ".vtc-c-ash", ".vtc-c-white"].every(
          cls => Number(getComputedStyle(coal.querySelector(cls)).opacity) <= .01);
        return img?.src.endsWith(sprite) && img.naturalWidth > 0 && op >= minOp && op <= maxOp && ashQuiet;
      }, { layer, sprite, minOp, maxOp });
    }
    await page.evaluate(time => { window.heatNow = time; }, 1000 + (ready - .05) * 1000);
    await page.waitForFunction(() => {
      const coal = document.querySelector('[data-test="vt-heat-coal-0"]');
      return coal?.dataset.phase === "pre" && Number(coal.querySelector(".vtc-c-lit").style.getPropertyValue("--red")) > 0;
    });
    const burn = await page.evaluate(() => document.querySelector("#screen .bench-panel").craftStep.coals.map((live, i) => [
      Number(live.colors["--red"]), Number(document.querySelector(`[data-test="vt-heat-coal-${i}"] .vtc-c-lit`).style.getPropertyValue("--red"))]));
    for (const [live, shell] of burn) assert(live > 0 && Math.abs(live - shell) < 0.08, `the shell's coal burns like the game's ${JSON.stringify(burn)}`);
    assert.equal(await page.locator(".vtc-coal.pikan").count(), 0);
    assert.equal(await page.locator(".vtc-coal .vtc-cue:visible").count(), 0);
    await assertCraftShell(page, "heat");
    // 本編の取り頃の光が出た炭を、外枠の炭で取る（ジャスト時はオレンジ発光がピークで、白い灰はまだ覆っていない）
    for (let i = 0; i < first.live; i++) {
      await page.evaluate(time => { window.heatNow = time; }, 1000 + (ready + gap * i + .02) * 1000);
      const coal = page.locator(t(`vt-heat-coal-${i}`));
      await coal.and(page.locator(".vtc-coal.pikan")).waitFor();
      assert(await coal.evaluate(n => {
        const hot = n.querySelector(".vtc-c-hot");
        const dust = n.querySelector(".vtc-c-dust");
        const ash = n.querySelector(".vtc-c-ash");
        const white = n.querySelector(".vtc-c-white");
        return hot?.src.endsWith("coal_flat_glowing.webp") && hot.naturalWidth > 0
          && Number(getComputedStyle(hot).opacity) >= .99
          && dust?.src.endsWith("coal_flat_dust.webp") && dust.naturalWidth > 0
          && Number(getComputedStyle(dust).opacity) <= .25
          && ash?.naturalWidth > 0
          && Number(getComputedStyle(ash).opacity) <= .01
          && Number(getComputedStyle(white).opacity) <= .01;
      }));
      assert.equal(await coal.evaluate(n => getComputedStyle(n, "::after").animationName), "none");
      assert.equal(await coal.evaluate(n => getComputedStyle(n.querySelector(".vtc-c-hot")).animationName), "vtc-coal-flash");
      assert(await coal.locator(".vtc-cue").isVisible(), "the hot coal casts light throughout the just window");
      assert(await coal.evaluate(n => {
        const light = document.querySelector(".vtc-heat-reflection");
        return light.style.getPropertyValue("--source") === n.style.left
          && getComputedStyle(n.querySelector(".vtc-cue"), "::after").clipPath === "none";
      }), "the reflection follows the flashing coal without a star overlay");
      if (!i) assert.equal(await page.locator(".vtc-stove > .vtc-hit-light").count(), 0, "取り頃の予告では火の粉を出さない");
      await coal.tap();
      await page.waitForFunction((i) => !!document.querySelector("#screen .bench-panel").craftStep.coals[i].picked, i);
      await page.waitForFunction(i => document.querySelector(`[data-test="vt-heat-coal-${i}"]`).classList.contains("taken"), i);
      assert.equal(await coal.locator(".vtc-coal-tong").count(), 1);
      assert.equal(await coal.locator(".vtc-coal-tong").getAttribute("data-skin"), "azure");
      assert.equal(await page.locator(".vtc-stove > .vtc-hit-light").evaluate(el => getComputedStyle(el).pointerEvents), "none");
      assert.equal(await coal.locator(".vtc-tong-jaw").count(), 2);
      assert.equal(await page.locator(".vtc-coal.taken:not([hidden]) .vtc-tong-grip").count(), 1);
      assert(await coal.evaluate(n => {
        const rect = n.getBoundingClientRect(), center = rect.x + rect.width / 2;
        const [near, far] = [...n.querySelectorAll(".vtc-tong-jaw path:first-child")].map(path => {
          const matrix = path.getScreenCTM();
          return { matrix, tip: path.getPointAtLength(0).matrixTransform(matrix) };
        });
        const gap = (far.tip.x - near.tip.x) / rect.width;
        const depth = (near.tip.y - far.tip.y) / rect.width;
        return Math.hypot(near.matrix.e - far.matrix.e, near.matrix.f - far.matrix.f) < 1
          && Math.abs(near.matrix.e - center) < 1 && Math.abs((near.tip.x + far.tip.x) / 2 - center) < 1
          && gap > .31 && gap < .39 && depth > .40 && depth < .49
          && near.tip.y <= rect.top + rect.height * .62;
      }), "one centered grip, narrow tips on the near-left and far-right edges of the top face");
      assert.equal(await coal.locator(".vtc-cue:visible").count(), 0);
      assert.equal(await page.locator(".vtc-full-burn, .vtc-fissures").count(), 0);
      const latest = page.locator(".vtc-coal-judges .vtc-jtag:last-child");
      assert.equal(await latest.locator(".vtc-coal-offset").textContent(), "0.02秒後");
      assert.equal(await latest.locator(".vtc-coal-grade").textContent(), "EXCELLENT");
      assert.equal(await page.locator(".vtc-coal-judges .vtc-coal-gold:visible").count(), 1, "only the latest grade has gold lettering");
    }
    await page.evaluate(() => { delete performance.now; });
    // 取った炭はコンロから消え、判定と秒差は人物の左へ。結果の札を写し、外枠で閉じると本編の工程が終わる
    await page.locator(`${t("vt-craft-result")}:not([hidden])`).waitFor();
    assert.equal(await page.locator("#stage .result-card").count(), 0, "no hidden result controls");
    const result = await page.evaluate(() => ({
      judges: document.querySelectorAll(".vtc-coal-judges .vtc-jtag").length,
      title: document.querySelector(".vtc-result-title").textContent, live: document.querySelector("#screen .bench-panel").craftResult.title,
      lines: document.querySelectorAll(".vtc-result-lines p").length,
    }));
    assert.equal(result.judges, first.live, JSON.stringify(result));
    assert.deepEqual(await page.locator('.vtc-result[data-report="heat"] .vtc-result-stats dd').allTextContents(), Array(first.live).fill("0.02秒後"));
    assert.match(await page.locator(".vtc-result-lines").textContent(), /フラッシュとの差 平均0\.02秒/);
    assert.equal(await page.locator(".vtc-coal-judges .vtc-jtag:last-child small").textContent(), ` ×${first.live}`);
    assert.equal(result.title, result.live);
    assert(result.lines >= 1, "the result's summary is shown");
    // コンロは結果の間も残り、一つずつの成績は炭があった所に出て、「次へ」や互いに重ならない。
    const over = await page.evaluate(() => {
      const box = node => node.getBoundingClientRect(), hits = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      const stove = document.querySelector(".vtc-stove"), next = box(document.querySelector('[data-test="vt-craft-result-next"]'));
      const marks = [...document.querySelectorAll(".vtc-result-stats > div")].map(box), s = box(stove);
      return { stove: stove.checkVisibility({ visibilityProperty: true }), inside: marks.every(m => m.top >= s.top && m.bottom <= s.bottom && m.left >= 0 && m.right <= innerWidth),
        next: marks.some(m => hits(m, next)), each: marks.some((m, i) => marks.some((n, j) => i < j && hits(m, n))) };
    });
    assert.deepEqual(over, { stove: true, inside: true, next: false, each: false });
    await page.locator(t("vt-craft-result-next")).tap();
    await page.waitForFunction(() => window.vtStepDone === true || window.vtCraftError);
    const heat = await page.evaluate(() => window.vtCraftError || { picks: window.vtCraft.heat.picks, score: typeof window.vtCraft.heat.score });
    assert.equal(heat.picks?.length, first.live, JSON.stringify(heat));
    assert(heat.picks.every((pick) => pick === "just"), `taken in the ready window ${JSON.stringify(heat)}`);
    assert.equal(heat.score, "number");
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("short-screen-fits", async (page) => {
    await setupDaily(page);
    await assertFits(page, "short map");
    await assertPadHome(page, "short map");
  }, { ...SHORT, pageEntry: entry });

  await check("landscape-blocks-title-input", async (page) => {
    await page.locator('html[data-rotate-guard="true"] #rotate-hint .portrait-required').waitFor();
    assert.equal(await page.locator("#rotate-hint").innerText(), "縦向きにしてください");
    await page.locator(t("vt-title-config")).focus();
    await page.keyboard.press("Enter");
    const box = await page.locator(t("vt-title-config")).boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    assert.equal(await page.locator("#modal.show").count(), 0);
    assert.equal(await page.locator(".vt-shell").getAttribute("data-scene"), "title");
    await page.setViewportSize(TALL.viewport);
    await page.locator("#rotate-hint").waitFor({ state: "hidden" });
    await page.locator(t("vt-title-config")).tap();
    await waitScene(page, "sheet");
  }, { ...WIDE, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("switching-looks-leaves-no-trace", async (page) => {
    await waitScene(page, "title");
    // 設定で旧版へ替えると、縦の外枠・回転案内の文・本編の会話の箱の幅の上書きが残らない
    await page.evaluate(async () => {
      document.body.dataset.screen = "none";
      (await import("./js/core/look.js")).setLook("classic");
    });
    await page.waitForFunction(() => document.documentElement.dataset.look === "classic");
    await page.waitForFunction(() => !document.querySelector(".vt-shell") && !document.documentElement.dataset.vt);
    const residue = await page.evaluate(() => ({
      shells: document.querySelectorAll(".vt-shell, .vt-sheet-host, .vt-scroll-cues").length, hints: document.querySelectorAll(".vt-hint").length,
      attrs: ["vt", "vtShell", "vtHint"].filter((name) => name in document.documentElement.dataset),
      textWidth: document.querySelector("#vn .vn-text") ? document.querySelector("#vn .vn-text").style.width : "",
    }));
    assert.deepEqual(residue, { shells: 0, hints: 0, attrs: [], textWidth: "" });
    assert((await page.evaluate(() => document.getElementById("rotate-hint").innerText)).includes("回転ガードの検査中"));
  }, { ...TALL, pageEntry: entry });

  /** 縦の外枠が回転案内へ落ちなかったか（場面転換の間も）を見張る。 */
  const watchHint = (page) => page.evaluate(() => {
    window.__hintSeen = false;
    clearInterval(window.__hintWatch);
    window.__hintWatch = setInterval(() => { if (getComputedStyle(document.getElementById("rotate-hint")).display !== "none") window.__hintSeen = true; }, 40);
  });
  const hintSeen = (page) => page.evaluate(() => { clearInterval(window.__hintWatch); return window.__hintSeen; });

  await check("chapter-two-morning-map-and-station-in-the-shell", async (page) => {
    // VPN17: 第2章以降の日常パートも縦の外枠のまま（旧版の画面にも回転案内にもならない）
    await waitScene(page, "title");
    await watchHint(page);
    await seedChapterTwoDaily(page);
    // 朝の行き先の小窓（文と選択肢だけ）は、その場の背景の上の問いと返事の札
    await waitScene(page, "menu", 40000);
    const dialog = await page.evaluate(() => ({
      source: document.querySelector("#modal.show .modal-box")?.verticalActions?.choices.map(item => item.label)
        ?? [...document.querySelectorAll("#modal.show .modal-actions > button")].map(n => n.textContent.trim()),
      vertical: [...document.querySelectorAll(".vt-choice b")].map((n) => n.textContent.trim()),
    }));
    assert(dialog.source.length >= 2, JSON.stringify(dialog));
    assert.deepEqual(dialog.vertical.map((text) => text.replace(/\s+/g, "")), dialog.source.map((text) => text.replace(/\s+/g, "")));
    await assertPadHome(page, "chapter 2 morning");
    await pressA(page); // 地元・橙須で過ごす
    await waitScene(page, "map", 30000);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.look), "vertical");
    assert.match(await page.locator(".vt-hud").textContent(), /第2章/);
    await assertPadHome(page, "chapter 2 map");
    // 駅: 一覧から選び、行き先（案内の箱のボタン）を十字キーと決定で選ぶ → 乗車の確認 → 隣町の地図
    await openMapList(page);
    await page.locator(t("vt-row-station")).tap();
    await page.locator('.vt-map-actions:not([hidden]) .vt-choice[aria-current="true"]').waitFor();
    assert.equal(await page.locator(".vt-dest-photo").count(), 0, "no visit photo for the station");
    const first = await page.locator(".vt-map-actions .vt-choice").first().textContent();
    assert.match(first, /柚ヶ谷/, "the first destination is picked for the round button");
    await pressA(page);
    await page.waitForFunction(() => /移動する/.test(document.querySelector('.vt-map-actions:not([hidden]) .vt-choice[aria-current="true"]')?.textContent || ""));
    await pad(page, "down");
    assert.doesNotMatch(await page.locator('.vt-map-actions .vt-choice[aria-current="true"]').textContent(), /移動する/);
    await pad(page, "up");
    await pressA(page);
    await page.waitForFunction(() => document.querySelector('#screen > :not(.done).map[data-station-arrived="widehanga"]'), null, { timeout: 30000 });
    await waitScene(page, "map", 30000);
    await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => window.__remake.state.money), 35800);
    assert.equal(await page.locator(".vt-map-actions:not([hidden]) .vt-choice").count(), 0, "the ride's confirm buttons do not stay on the next map");
    const pins = await page.evaluate(async () => {
      const map = document.querySelector("#screen > :not(.done).map");
      const source = (await import("./js/core/portrait-mode.js")).mapDestinations(map);
      const destinations = source ? [...source.values()] : [...map.querySelectorAll(".map-pins > .spot-pin")];
      return { vertical: document.querySelectorAll(".vt-pin").length, live: destinations.filter(n => !n.hidden).length };
    });
    assert(pins.vertical > 0 && pins.vertical === pins.live, `the town's pins are shown ${JSON.stringify(pins)}`);
    assert.equal(await hintSeen(page), false, "no rotate hint through the morning, the map and the ride");
    assert.equal(await page.evaluate(() => window.dailyError || ""), "");
  }, { ...TALL, pageEntry: entry });

  await check("ch2-elevated-map-round-trip", async (page) => {
    await seedChapterTwoDaily(page); // DAY2・雨の昼
    await waitScene(page, "menu", 40000);
    await pressA(page);
    await waitScene(page, "map", 30000);
    const checkMap = file => page.locator(`.vt-map-img[src*="/${file}"]`).evaluate(img => img.decode());
    const checkHome = async () => {
      await checkMap("bg_osu_map_tall_station_rain_day.webp");
      const position = id => page.locator(`.vt-pin[data-spot="${id}"]`).evaluate(pin => [pin.style.left, pin.style.top]);
      assert.deepEqual(await position("station"), ["22.5%", "20.6%"], "駅舎の屋根");
      assert.deepEqual(await position("shishark"), ["50%", "41.7%"], "アーケードの角の店");
    };
    const ride = async (to, label) => {
      await openMapList(page);
      await page.locator(t("vt-row-station")).tap();
      const choice = page.locator('.vt-map-actions:not([hidden]) .vt-choice[aria-current="true"]');
      await choice.filter({ hasText: label }).waitFor();
      await pressA(page);
      await choice.filter({ hasText: "移動する" }).waitFor();
      await pressA(page);
      await page.locator(`#screen > .map:not(.done)[data-station-arrived="${to}"]`).waitFor({ state: "attached", timeout: 30000 });
      await waitScene(page, "map", 30000);
    };
    await checkHome();
    await ride("widehanga", "柚ヶ谷");
    await checkMap("bg_widehanga_map_tall_day.webp");
    await ride("home", "橙須");
    await checkHome();
    await page.locator(t("vt-chip-wide")).tap();
    await page.locator(".vt-map.overview").waitFor();
    await page.locator(t("vt-pin-shishark")).tap();
    assert.equal(await page.locator("#screen > .map:not(.done)").getAttribute("data-selected-spot"), "shishark");
    assert.equal(await page.evaluate(() => window.__remake.state.money), 35600);
  }, { ...TALL, viewport: { width: 320, height: 568 }, reducedMotion: "reduce", pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  const homeScreens = [TALL.viewport, { width: 320, height: 568 }];
  async function checkHose(rig, skin, stem) {
    const layer = rig.locator("[data-hose-skin]");
    assert.equal(await layer.count(), skin ? 1 : 0);
    if (!skin) return;
    assert.equal(await layer.getAttribute("data-hose-skin"), skin);
    const image = layer.locator("image");
    const [file, height] = await image.evaluate(async node => {
      const art = new Image();
      art.src = node.href.baseVal;
      await art.decode();
      return [art.src.split("/").pop(), art.naturalHeight];
    });
    assert.deepEqual([file, height], [`hose_${stem}.webp`, 1000], "本体と同じ原寸のホースを読み込める");
  }
  const homeShot = async (page, name, width) => {
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/home-${name}-${width}.png`, scale: "css" });
  };
  async function inspectHomeRig(page, model, skin) {
    const rig = page.locator(`${t("vt-home-room")} [data-home-rig]`);
    const inspect = page.locator(t("vt-home-inspect"));
    await checkHose(rig, skin, `served_${model}`);
    assert.equal(await rig.locator("image").count(), skin ? 4 : 3);
    const art = () => rig.locator(":scope > image").evaluateAll(nodes => nodes.map(n => n.getAttribute("href").split("/").pop()));
    const parts = await art();
    assert.equal(parts[0], `served_${model}.webp`);
    assert.equal(parts.length, 3);
    for (const viewport of homeScreens) {
      await page.setViewportSize(viewport);
      await page.waitForTimeout(400); // 端末の比率で絵とノートの境目が動く
      const before = await rig.boundingBox();
      await homeShot(page, model, viewport.width);
      await inspect.tap();
      const zoom = await rig.boundingBox();
      const frame = await page.locator(t("vt-home-room")).boundingBox();
      assert(zoom.height > before.height * 1.4 && zoom.y >= frame.y && zoom.y + zoom.height < frame.y + frame.height);
      assert(zoom.x >= frame.x && zoom.x + zoom.width <= frame.x + frame.width);
      const notes = await page.locator(t("vt-home-page")).boundingBox();
      assert(zoom.y + zoom.height < notes.y, "ノートの上にホース全体が収まる");
      assert.deepEqual(await art(), parts, "拡大後も台・ハガル・ヒーマネが同じ組み合わせ");
      const detail = inspect.locator(".vtc-serve-detail");
      await detail.waitFor();
      const closeUp = await detail.locator("img").evaluateAll(images => images.map(img => img.naturalWidth && img.src.split("/").pop()));
      assert.deepEqual(closeUp, [`tray_${model}.webp`, ...parts.slice(1).map(file => "detail_" + file)], "提供と同じ俯瞰の皿と装備を表示");
      await homeShot(page, model + "-zoom", viewport.width);
      await inspect.tap();
      assert.equal(await detail.isVisible(), false);
      assert.deepEqual(await rig.boundingBox(), before);
    }
    return parts;
  }
  async function checkHeldRig(page, model, parts, skin) {
    const view = page.locator(t("vt-home-breath"));
    await view.waitFor();
    const foreground = await view.locator("img").evaluateAll(async images => {
      await Promise.all(images.map(img => img.decode()));
      return images.map(img => new URL(img.src).pathname.split("/").pop());
    });
    assert.deepEqual(foreground, ["home_mouthpiece.webp"], "一人称の手前には吸い口だけが見える");
    assert.equal(await page.locator(".vt-pic .vt-actors img").count(), 0, "家シーシャの一服に立ち絵を出さない");
    const held = `held_${model}.webp`;
    const rig = page.locator(".vt-pic [data-home-rig]");
    await rig.locator(`image[href$="/${held}"]`).waitFor({ state: "attached" });
    await checkHose(rig, skin, `held_${model}`);
    const actual = await rig.locator("image").evaluateAll(nodes => nodes.map(n => n.getAttribute("href").split("/").pop()));
    assert.deepEqual(actual, [held, ...(skin ? [`hose_${held}`] : []), ...parts.slice(1)], "手持ちでは吸い口を卓に残さず、装備を保つ");
    if (await view.evaluate(node => !node.classList.contains("still"))) {
      await page.waitForFunction(() => {
        const bubbles = document.querySelector(".vt-pic .vth-bubbles");
        return document.querySelector(".vth-pov[data-drawing]") && bubbles && getComputedStyle(bubbles).opacity === "1";
      });
      const pull = await view.locator(".vth-mouthpiece").evaluate(tip => tip.getAnimations()[0]?.effect.getTiming().duration);
      assert.equal(pull, 3000, "吸い口を運ぶ時間を除き、口元で水を引くのは3秒間");
      // 手前の口元から正面まで煙がつながる。連番が読めず空の canvas だけ出る場合も検出する。
      await page.waitForFunction(() => {
        const canvas = document.querySelector(".vth-pov canvas.vth-breath");
        if (!canvas) return false;
        const ctx = canvas.getContext("2d");
        const alpha = y => ctx.getImageData(canvas.width / 2, canvas.height * y, 1, 1).data[3];
        return alpha(.86) > 64 && alpha(.48) > 64;
      });
      assert.equal(await view.getAttribute("data-drawing"), null, "煙を吐くときには泡が止まる");
    }
    for (const viewport of homeScreens) {
      await page.setViewportSize(viewport);
      await page.waitForFunction(() => {
        const frame = document.querySelector(".vt-pic").getBoundingClientRect();
        const box = document.querySelector(".vt-pic [data-home-rig]")?.getBoundingClientRect();
        return box && box.left + box.width / 2 > frame.left + frame.width * .62
          && box.right <= frame.right + 1 && box.top > frame.top && box.bottom < frame.top + frame.height * .8;
      });
      await homeShot(page, model + "-held", viewport.width);
    }
    await page.locator(`${t("vt-home-breath")}[data-phase="exhale"]`).waitFor();
  }

  await check("home-shisha-bedtime-in-the-shell", async (page) => {
    // HSN01: 寝る前の家シーシャは縦の専用の場面（上＝窓辺の卓の絵、下＝今の段の操作）。葉の箱を押すと1g詰まり、
    // 12gの目盛りと割合が埋まり、吸うと会話の背景が窓辺の卓の寄りになり、その夜の台が天板に置かれる。
    await waitScene(page, "title");
    await watchHint(page);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const s = core.newGame();
      Object.assign(s, { phase: "daily", chapter: 2, day: 20, weatherSeed: 0, slot: 2, money: 30000, stamina: 100 });
      s.owned.push("home_rig_set");
      s.flavorStock = { double_apple: 30, mint: 20, lemon: 18, lime: 12 };
      s.coalStock = { flat_charcoal: 6, cube_charcoal: 4 };
      s.equip.charcoal = "cube_charcoal";
      s.flags._coal_cube_learned = true;
      s.ownRecipes = [{ id: "own_1", name: "週末の夜", mix: { double_apple: 7, mint: 5 }, day: 12 }];
      core.save();
      (await import("./js/core/ui.js")).clearScreen();
      window.homeDone = null;
      void (await import("./js/daily/home-shisha.js")).runHomeShisha().then((value) => { window.homeDone = value; });
    });
    await waitScene(page, "home");
    await page.locator(t("vt-home-shisha-mix")).waitFor();
    const checkHome = async mode => {
      assert.equal(await page.locator(t("vt-home")).getAttribute("data-mode"), mode);
      assert.equal(await page.locator("#modal.show > .home-shisha-dialog:empty").count(), 1, `${mode}: no hidden dialog contents`);
    };
    await checkHome("setup");
    assert.equal(await page.locator(".vth-coal select").count(), 0);
    assert.equal(await page.locator(t("vt-shell")).getAttribute("data-layout"), "full");
    assert.match(await page.locator(t("vt-home-rig")).textContent(), /卓上台/);
    assert.equal(await page.locator(t("vt-home-room")).getAttribute("data-scene-bg"), "bg_home_shisha_night.png", "the room is the window-side table");
    assert.equal(await page.locator(`${t("vt-home-room")} [data-home-rig="home_rig_set"]`).count(), 1, "tonight's rig sits on the table");
    // 雨の卓上台。窓の粒は背景と台の間に置き、拡大や会話の寄りでも原画と同じ viewBox を使う。
    const windowRain = "svg.scene-art > image + foreignObject .vth-window-rain";
    const tableRain = page.locator(`${t("vt-home-room")} ${windowRain}`);
    assert.equal(await tableRain.locator(".weather-sheet.window").count(), 4);
    const parts = await inspectHomeRig(page, "tabletop");
    assert.equal(await tableRain.locator(".weather-drop").count(), 20);
    await page.setViewportSize(TALL.viewport);
    // 研究ノートは廃止（RCE08）。台の名前だけを出す
    assert.equal(await page.locator(".vth-caption > *").count(), 1);
    assert.match(await page.locator(t("vt-home")).evaluate((node) => getComputedStyle(node).backgroundImage), /linear-gradient/);
    assert.equal(await page.locator(t("vt-home-shisha-craft")).count(), 1, "the visual refresh retains the craft route");
    assert.match(await page.locator(t("vt-home-page")).textContent(), /キューブ炭3個/);

    // レシピ帳 → レシピの確認 → 戻る
    await page.locator(t("vt-home-shisha-recipe")).tap();
    await page.locator(t("vt-home-recipes")).waitFor();
    await checkHome("recipes");
    // 手元の4種の葉だけで作れるサンプルが並ぶ
    for (const id of ["sumi_basic", "lime_second_puff"]) assert.equal(await page.locator(t(`vt-home-recipe-${id}`)).count(), 1, id);
    assert.equal(await page.locator(t("vt-home-recipe-peach_sorbet")).count(), 0);
    await page.locator(t("vt-home-recipe-sumi_basic")).tap();
    await page.locator(t("vt-home-recipe-confirm-back")).waitFor();
    await checkHome("confirm");
    assert.equal(await page.locator(".vth-uses li").count(), 2);
    assert.match(await page.locator(".vth-note").textContent(), /体調：.+ → .+/);
    assert.equal(await page.locator(`${t("vt-home-dial")}[data-full="true"]`).count(), 1, "the recipe fills all 12 cells");
    await page.locator(t("vt-home-recipe-confirm-back")).tap();
    await page.locator(t("vt-home-shisha-mix")).waitFor();

    assert.equal(await page.evaluate(() => window.__remake.state.equip.charcoal), "cube_charcoal");

    // 葉を詰める: 箱を押すたびに1g。12gで吸うボタンが灯る
    await page.locator(t("vt-home-shisha-mix")).tap();
    await page.locator(t("vt-home-shelf")).waitFor();
    await checkHome("mix");
    const ok = page.locator(t("vt-home-mix-ok"));
    assert.equal(await page.locator(".vth-ring .vth-tick").count(), 12, "the scale has a tick for each gram");
    await page.locator('.vth-scale > img[src$="/ui-scale.webp"]').evaluate(img => img.decode());
    assert.equal(await page.locator(".vth-leaf .shop-product-art").count(), 4, "every card has its current leaf box art");
    assert.equal(await ok.isDisabled(), true, "cannot smoke an empty bowl");
    for (const [id, grams] of [["mint", 6], ["double_apple", 4], ["lemon", 2]]) {
      for (let i = 0; i < grams; i++) await page.locator(t(`vt-home-leaf-${id}`)).tap();
      assert.equal(await page.locator(`${t(`vt-home-leaf-${id}`)} .vth-leaf-g`).textContent(), `${grams}g`, `${id}: each tap adds one gram`);
      // 名前をつけた一杯と同じ葉になった時だけ一言。レモンを足すと消える。サンプルレシピとの一致は知らせない（RCE08）
      assert.equal(await page.locator(t("vt-home-memo")).textContent(), id === "double_apple" ? "オリジナル「週末の夜」と同じ葉" : "");
    }
    await page.locator(`${t("vt-home-dial")}[data-full="true"]`).waitFor();
    assert.match((await page.locator(t("vt-home-total")).textContent()).replace(/\s+/g, ""), /^12／12g$/);
    assert.equal(await page.locator(".vth-scale-digits").textContent(), "12.0g");
    assert.match((await page.locator(t("vt-home-legend")).textContent()).replace(/\s+/g, ""), /ミント50%/);
    await page.locator(t("vt-home-minus")).tap();
    await page.locator(`${t("vt-home-dial")}[data-full="false"]`).waitFor(); // −で選んだ葉（レモン）を1g戻す
    assert.equal(await page.locator(`${t("vt-home-leaf-lemon")} .vth-leaf-g`).textContent(), "1g");
    await page.locator(t("vt-home-plus")).tap();
    await page.locator(`${t("vt-home-dial")}[data-full="true"]`).waitFor();
    // 背の低い画面でも、選んだ葉の段と吸うボタンが画面に収まり、目盛りと割合が重ならない
    for (const viewport of [TALL.viewport, SHORT.viewport, { width: 320, height: 568 }]) {
      await page.setViewportSize(viewport);
      await page.waitForTimeout(450);
      const fit = await page.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect();
        const ok = box('[data-test="vt-home-mix-ok"]'), face = box(".vth-dial-face"), info = box(".vth-dial-info");
        const overlap = !(face.right <= info.left || info.right <= face.left || face.bottom <= info.top || info.bottom <= face.top);
        return { okBottom: ok.bottom, height: innerHeight, overlap };
      });
      assert(fit.okBottom <= fit.height && !fit.overlap, `${viewport.height}px: ${JSON.stringify(fit)}`);
    }
    await ok.tap();
    await page.waitForFunction(() => document.querySelector("#bg > :last-child")?.dataset.sceneBg === "bg_home_shisha_night.png", null, { timeout: 20000 });
    await page.locator('#bg > :last-child [data-home-rig="home_rig_set"]').waitFor({ state: "attached" });
    await checkHeldRig(page, "tabletop", parts);
    assert.equal(await page.locator(`.vt-shell[data-scene="vn"] .vt-bg ${windowRain} .weather-drop`).count(), 20);
    const stock = await page.evaluate(() => window.__remake.state.flavorStock);
    assert.deepEqual([stock.mint, stock.double_apple, stock.lemon], [14, 26, 16]);
    assert.deepEqual(await page.evaluate(() => window.__remake.state.coalStock), { flat_charcoal: 6, cube_charcoal: 1 });
    assert.equal(await hintSeen(page), false, "no rotate hint through the bedtime shisha");
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("home-shisha-equipped-rig-on-floor", async (page) => {
    await waitScene(page, "title");
    const name = await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { DB, bgUrl } = await import("./js/core/data.js");
      const { clearScreen, setBg } = await import("./js/core/ui.js");
      const { runHomeShisha } = await import("./js/daily/home-shisha.js");
      const s = newGame();
      Object.assign(s, { phase: "daily", chapter: 2, day: 20, slot: 2, stamina: 100,
        flavorStock: { mint: 20 }, coalStock: { flat_charcoal: 6 } });
      // 装備した台を、直近で手に入れた台や熟練度が一番伸びる台より優先。
      s.owned.push("stand_stainless", "stand_custom_tosu");
      s.equip.rig = "stand_stainless";
      clearScreen();
      await setBg(bgUrl("bg_home", "night"), { instant: true });
      window.homeNight = runHomeShisha();
      return DB.equipById[s.equip.rig].name;
    });
    const rig = '[data-home-rig="stand_stainless"]';
    await page.locator(`#bg > :last-child ${rig}`).waitFor({ state: "attached" });
    await page.locator(t("vt-home-shisha-mix")).waitFor();
    assert.equal(await page.locator(t("vt-home-rig")).textContent(), name);
    const room = page.locator(t("vt-home-room"));
    assert.match(await room.locator("image").first().getAttribute("href"), /bg_home_night\.webp/, "floor rather than tabletop backdrop");
    assert.equal(await room.locator("[data-hose-skin]").count(), 0);
    for (const viewport of [TALL.viewport, { width: 320, height: 568 }]) {
      await page.setViewportSize(viewport);
      const visible = await room.locator(rig).evaluate(el => {
        const box = el.getBoundingClientRect(), frame = el.closest(".vth-room").getBoundingClientRect();
        return box.left >= frame.left && box.right <= frame.right && box.top >= frame.top
          && box.height > frame.height * .35 && box.bottom < frame.top + frame.height * .85;
      });
      assert(visible, `the whole stand must be visible above the notes at ${viewport.width}px`);
    }
    await page.locator(t("vt-home-shisha-skip")).tap();
    assert.equal(await page.evaluate(() => window.homeNight), false);

    // 床置き台は卓上とは別の部屋。会話でも選んだ色を手元までつなぐ。
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const { claimSkin, equipSkin } = await import("./js/core/tool-skins.js");
      claimSkin(state, "mint");
      equipSkin(state, "hose", "mint");
      state.owned.push("hagal_80beat", "tanukish_lid");
      Object.assign(state.equip, { bowl: "hagal_80beat", hms: "tanukish_lid" });
      window.homeNight = (await import("./js/daily/home-shisha.js")).runHomeShisha();
    });
    await room.locator(`${rig} [data-equipment="hagal_80beat"]`).waitFor({ state: "attached" });
    const [bowl, lid] = await room.locator(`${rig} [data-slot]`).evaluateAll(parts => parts.map(part => ({
      x: part.x.baseVal.value, y: part.y.baseVal.value, side: part.width.baseVal.value,
    })));
    assert(Math.abs(lid.side / bowl.side - .84) < .001, "80beatの細い口にリッドを合わせる");
    assert(Math.abs(lid.x + lid.side / 2 - bowl.x - bowl.side / 2) < .01, "リッドは台の軸上");
    const projected = (part, z) => part.y + part.side * (.5 - (z - 7) * Math.cos(Math.PI / 18) / 20);
    assert(Math.abs(projected(bowl, 10.445) - projected(lid, 9.145)) < .01, "高い口縁とリッドが同じ位置に重なる");
    const parts = await inspectHomeRig(page, "stand_stainless", "mint");
    assert.deepEqual(parts.slice(1), ["hagal_80beat-deep.webp", "tanukish_lid.webp"]);
    await page.locator(t("vt-home-shisha-mix")).tap();
    for (let i = 0; i < 12; i++) await page.locator(t("vt-home-leaf-mint")).tap();
    await page.locator(t("vt-home-mix-ok")).tap();
    await checkHeldRig(page, "stand_stainless", parts, "mint");
    const colors = await page.locator(".vt-pic #vth-hose stop").evaluateAll(stops => stops.map(s => s.getAttribute("stop-color")));
    assert.deepEqual([colors[0], colors.at(-1)], ["#2ed7a3", "#056652"], "画面手前までホースを柚葉の色で延ばす");
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("chapter-two-delivery-stop", async page => {
    await seedChapterTwoDelivery(page, "kumicho");
    await waitScene(page, "map", 40000);
    await openMapList(page);
    await page.locator(t("vt-row-ch2_kumicho")).tap();
    await pressA(page);
    await page.locator(t("vt-ch2-main-inside")).waitFor();
    await assertStageParked(page);
    assert.equal(await page.locator("#screen .ch2-stop-card, #screen button").count(), 0);
    assert.deepEqual(await page.locator(".vt-choice b").allTextContents(), ["店内をのぞく", "地図へ戻る"]);
    await page.locator(t("vt-ch2-main-back-map")).tap();
    await waitScene(page, "map");
    assert.equal(await page.locator("#screen .spot-pin, #screen .map-info").count(), 0);
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("chapter-three-card-and-tokyo-dialog", async (page) => {
    await waitScene(page, "title");
    await seedChapterThree(page, { cards: true });
    await page.reload();
    // 場面カード（ボタンだけの画面）は、背景の上の問いと返事の札
    await waitScene(page, "menu", 40000);
    const labels = await page.locator(".vt-choice b").allTextContents();
    assert.deepEqual(labels, ["東京の地図", "続きを読む", "東京の店で葉を買う", "LIME・地元との連絡"]);
    if (await page.locator("html[data-vt-only]").count()) {
      await assertStageParked(page);
      assert.equal(await page.locator("#screen .ch3-wayfinding, #screen .ch2-contest, #screen button").count(), 0);
      assert.deepEqual(labels, await page.evaluate(() =>
        document.querySelector('#screen > [data-vertical-actions="card"]').verticalActions.choices.map(item => item.label)));
    } else {
      assert.deepEqual(labels, await page.locator("#screen .ch3-wayfinding-map, #screen main.ch2-contest > .ch2-contest-actions button").allTextContents());
    }
    await assertPadHome(page, "chapter 3 card");
    // 東京の地図（最前面の <dialog>）は自分の作りで縦に並ぶ。外枠を引っ込め、回転案内は出さない
    await watchHint(page);
    await pressA(page);
    await page.waitForFunction(() => document.querySelector("dialog[open]") && document.querySelector(".vt-shell").hidden);
    await page.waitForTimeout(900);
    assert.equal(await hintSeen(page), false, "no rotate hint under the Tokyo dialog");
    await page.keyboard.press("Escape");
    await waitScene(page, "menu");
  }, { ...TALL, pageEntry: entry });

  await check("chapter-five-home-map", async (page) => {
    await waitScene(page, "title");
    await seedChapterFive(page);
    await page.reload();
    await waitScene(page, "title", 30000);
    await page.locator("#boot").waitFor({ state: "detached" });
    await arm(page);
    const load = page.locator(t("vt-title-continue"));
    const hit = await load.boundingBox();
    assert(hit.width >= 120 && hit.height >= 44);
    await load.tap({ position: { x: hit.width / 2, y: hit.height - 4 } });
    await waitScene(page, "map", 40000);
    await page.waitForTimeout(800);
    assert.match(await page.locator(".vt-hud").textContent(), /第5章/);
    const spots = await page.evaluate(() => [...document.querySelectorAll(".vt-pin")].map((n) => n.dataset.spot));
    assert(spots.includes("ch5_to_tokyo"), `the trip to Tokyo is a pin: ${spots}`);
    const truck = page.locator('.vt-pin[data-spot="ch5_to_tokyo"] .vt-pin-sign.facility [data-facility="delivery_truck"] img');
    await truck.evaluate(image => image.decode());
    assert.match(await truck.getAttribute("src"), /\/map-facilities-delivery-truck-teal\.webp$/);
    await assertPadHome(page, "chapter 5 map");
  }, { ...TALL, pageEntry: entry });

  // 本編の縦専用描画で再訪する。第5章の行き先に座標が欠けるとドバイ全体が横長の絵に戻ってしまう。
  for (const [region, file, spots] of [
    ["home", /\/bg_osu_map_tall_station_(?:overcast_|rain_)?day\.webp/, ["ch5_to_tokyo"]],
    ["dubai", /\/bg_dubai_map_tall_day\.webp/, ["ch5_dubai_sheikh", "ch5_dubai_guest", "ch5_dubai_home"]],
  ]) {
    await check(`chapter-five-${region}-square-map`, async (page) => {
      await seedChapterFive(page);
      await arm(page);
      await page.evaluate(async region => {
        const { state } = await import("./js/core/state.js");
        if (region === "dubai") Object.assign(state.flags, { _ch2_region: region, _ch5_dubai_flights: 1, _ch5_dubai_guest: true });
        (await import("./js/chapters/ch1.js")).setupHooks();
        void (await import("./js/chapters/ch5-daily.js")).runChapterFiveDaily({});
      }, region);
      await waitScene(page, "map");
      const map = page.locator(`.vt-map[data-region="${region}"]`);
      const image = map.locator(".vt-map-img");
      await image.evaluate(img => img.decode());
      assert.match(await image.getAttribute("src"), file);
      for (const spot of spots) await map.locator(`.vt-pin[data-spot="${spot}"]`).waitFor({ state: "attached" });
    }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });
  }

  await check("standing-portrait-is-speaker-only-and-centered", async (page) => {
    // 縦の会話では、今話している人の立ち絵だけを中央に出す（2026-11-29 オーナー「話者だけ出して」「センタリングを」）。
    // 大きさは 1.18 倍基準＋spriteScale のずれの約6割。はじめ・地の文では本編と同じく直前の相手を残す。
    const { play, waitCast, advance, measure } = (() => {
      const play = (lines, tag) => page.evaluate(async ({ lines, tag }) => {
        const core = await import("./js/core/state.js");
        const { DB } = await import("./js/core/data.js");
        const { markIntroSeen } = await import("./js/vn/intro.js");
        const { play } = await import("./js/vn/engine.js");
        window.__vtScaleAbort?.abort();
        if (!core.state) core.newGame();
        for (const id of Object.keys(DB.characters)) markIntroSeen(id);
        core.config.textSpeed = 4; core.config.portraitStyle = "new"; core.config.reduceShake = true;
        window.__vtScaleAbort = new AbortController();
        void play({
          dialogue_id: `__vt_scale_${tag}`,
          metadata: { bg: "bg_tonari_inside" },
          lines,
        }, { signal: window.__vtScaleAbort.signal });
      }, { lines, tag });
      const waitCast = async (tag, n, id) => {
        await page.waitForFunction((t) => document.querySelector(".vt-text")?.textContent === t, tag, { timeout: 20000 });
        await page.waitForFunction(({ n, id }) => {
          const actors = [...document.querySelectorAll(".vt-actors img.vt-actor:not(.leave)")];
          if (actors.length !== n) return false;
          if (id && actors[0]?.dataset.id !== id) return false;
          return actors.every((im) => im.complete && im.naturalWidth && !im.classList.contains("enter")
            && Number(getComputedStyle(im).opacity) > 0.98);
        }, { n, id }, { timeout: 20000 });
        await page.waitForTimeout(550);
      };
      const advance = () => page.evaluate(() => {
        const box = document.querySelector("#vn.active .vn-box");
        if (!box) return;
        const init = { bubbles: true, cancelable: true, view: window };
        box.dispatchEvent(new PointerEvent("pointerup", { ...init, pointerId: 1, pointerType: "touch", isPrimary: true }));
      });
      const measure = (id) => page.evaluate(async (id) => {
        const img = document.querySelector(`.vt-actors img.vt-actor[data-id="${id}"]:not(.leave)`);
        const host = document.querySelector(".vt-actors");
        const ids = [...document.querySelectorAll(".vt-actors img.vt-actor:not(.leave)")].map((n) => n.dataset.id);
        if (!img || !host) return { ids };
        const { portraitInfo } = await import("./js/core/data.js");
        // 390×844の実画面で照合した通常表情の原画座標。配布されるフレーム表とは独立に確認する。
        const isHanddrawn = img.src.includes("/handdrawn/");
        const reference = {
          sheikh: isHanddrawn ? [388, -6] : [395, 2],
          mashiro: [444, 4],
          minto: isHanddrawn ? [420, 5] : [418, 7],
        }[id];
        const info = portraitInfo(id, "normal") || {};
        const c = { h: info.h || 0.9, b: info.b ?? 0.05, scale: info.scale || 1, ax: info.ax ?? 0.5 };
        const h = host.clientWidth ? host.clientHeight : 0;
        const body = h * 1.18, feet = h * 1.38;
        const compressed = 1 + (c.scale - 1) * 0.6;
        const expectedH = body * compressed / c.h;
        const expectedTop = feet - (1 - c.b) * expectedH + reference[1] / 1200 * expectedH;
        const ax = reference[0] / 896;
        const imgW = parseFloat(img.style.height) * (img.naturalWidth / img.naturalHeight || 896 / 1200);
        const faceX = parseFloat(img.style.left) + imgW * ax;
        return {
          ids,
          height: parseFloat(img.style.height), top: parseFloat(img.style.top), left: parseFloat(img.style.left),
          expectedH, expectedTop, ax, faceX, hostW: host.clientWidth, offCenter: faceX - host.clientWidth / 2,
          active: img.classList.contains("active"), hush: img.classList.contains("hush"),
        };
      }, id);
      return { play, waitCast, advance, measure };
    })();

    await play([
      { speaker: "sheikh", face: "normal", text: "sheikh-turn", portrait: "mashiro", portrait_face: "normal" },
      { speaker: "mashiro", face: "normal", text: "mashiro-turn" },
    ], "pair-turns");
    await waitCast("sheikh-turn", 1, "sheikh");
    const sheikh = await measure("sheikh");
    assert.deepEqual(sheikh.ids, ["sheikh"], `sheikh's turn should show only sheikh ${JSON.stringify(sheikh)}`);
    assert.ok(sheikh.active && !sheikh.hush, `sheikh should be the live speaker ${JSON.stringify(sheikh)}`);
    assert.ok(Math.abs(sheikh.height - sheikh.expectedH) <= 0.5, `sheikh: height is not 60% compression ${JSON.stringify(sheikh)}`);
    assert.ok(Math.abs(sheikh.top - sheikh.expectedTop) <= 0.5, `sheikh: eye-line offset or height compression changed ${JSON.stringify(sheikh)}`);
    assert.ok(Math.abs(sheikh.offCenter) <= 8, `sheikh: face center is off center by ${sheikh.offCenter}px ${JSON.stringify(sheikh)}`);

    await advance();
    await waitCast("mashiro-turn", 1, "mashiro");
    const mashiro = await measure("mashiro");
    assert.deepEqual(mashiro.ids, ["mashiro"], `mashiro's turn should show only mashiro ${JSON.stringify(mashiro)}`);
    assert.ok(mashiro.active && !mashiro.hush, `mashiro should be the live speaker ${JSON.stringify(mashiro)}`);
    assert.ok(Math.abs(mashiro.height - mashiro.expectedH) <= 0.5, `mashiro: height is not 60% compression ${JSON.stringify(mashiro)}`);
    assert.ok(Math.abs(mashiro.offCenter) <= 8, `mashiro: face center is off center by ${mashiro.offCenter}px ${JSON.stringify(mashiro)}`);

    await play([
      { speaker: "minto", face: "normal", text: "minto-line" },
      { speaker: "hajime", face: "normal", text: "hajime-line" },
    ], "hajime-keeps");
    await waitCast("minto-line", 1, "minto");
    const minto = await measure("minto");
    assert.deepEqual(minto.ids, ["minto"], `minto's turn should show only minto ${JSON.stringify(minto)}`);
    assert.ok(minto.active && !minto.hush, `minto should be the live speaker ${JSON.stringify(minto)}`);
    assert.ok(Math.abs(minto.height - minto.expectedH) <= 0.5, `minto: height is not 60% compression ${JSON.stringify(minto)}`);
    assert.ok(Math.abs(minto.offCenter) <= 8, `minto: face center is off center by ${minto.offCenter}px ${JSON.stringify(minto)}`);

    await advance();
    await waitCast("hajime-line", 1, "minto");
    const kept = await measure("minto");
    assert.deepEqual(kept.ids, ["minto"], `hajime's line should keep the last non-hajime speaker ${JSON.stringify(kept)}`);
    assert.ok(kept.hush && !kept.active, `kept minto should be hushed while hajime speaks ${JSON.stringify(kept)}`);
    assert.ok(Math.abs(kept.height - minto.height) <= 0.5 && Math.abs(kept.top - minto.top) <= 0.5, `kept minto should not change size ${JSON.stringify({ minto, kept })}`);
    assert.ok(Math.abs(kept.offCenter) <= 8, `kept minto: face center is off center by ${kept.offCenter}px ${JSON.stringify(kept)}`);

    // 角炭のココタンは全身を大きく見せ、靴先だけを本文枠の上端に重ねる。
    await play([{ speaker: "pakki", face: "normal", text: "cocotan-turn" }], "cocotan");
    await waitCast("cocotan-turn", 1, "pakki");
    const mascot = await page.evaluate(async () => {
      const { portraitInfo } = await import("./js/core/data.js");
      const { b, h } = portraitInfo("pakki", "normal");
      const rect = document.querySelector('.vt-actor[data-id="pakki"]:not(.leave)').getBoundingClientRect();
      const feet = rect.bottom - rect.height * b;
      const glass = document.querySelector(".vt-glass").getBoundingClientRect();
      return { height: rect.height * h, width: glass.width, head: feet - rect.height * h,
        feet, rim: glass.top, text: document.querySelector(".vt-text").getBoundingClientRect().top };
    });
    assert.ok(mascot.height >= mascot.width * .9 && mascot.head >= 0, JSON.stringify(mascot));
    assert.ok(mascot.rim < mascot.feet && mascot.feet < mascot.text, JSON.stringify(mascot));
  }, { ...TALL, pageEntry: entry });

  await check("duel-poster-backgrounds", async page => {
    const posters = await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      newGame();
      const { RIVAL_BATTLE_BASE } = await import("./js/daily/rival-battle.js");
      const { duelCard } = await import("./js/looks/vertical/duel-card.js");
      return Promise.all(Object.keys(RIVAL_BATTLE_BASE).map(async charId => {
        const { verticalCard } = duelCard({ charId }, 5);
        const motif = verticalCard.querySelector(".vt-duel-motif");
        const image = new Image();
        image.src = motif.style.backgroundImage.match(/url\("([^"]+)"\)/)[1];
        await image.decode();
        return { charId, latin: verticalCard.querySelector(".vt-duel-type").textContent, rematch: verticalCard.querySelector("strong").textContent,
          path: new URL(image.src).pathname, square: image.naturalWidth === image.naturalHeight };
      }));
    });
    assert.equal(new Set(posters.map(p => p.path)).size, posters.length, "全員が固有の背景を持つ");
    assert.equal(posters.find(p => p.charId === "ayatori").latin, "HORABUKI", "洞吹の英字表記");
    for (const { charId, path, square, rematch } of posters) {
      assert.match(rematch, /勝った相手との再戦は 次の周回から/, charId);
      if (["naru", "kuraudo"].includes(charId)) assert.match(path, /character_intros\/graphic\/bg_/);
      else assert(square && path.endsWith(`/duel-cards/${charId}.webp`), charId);
    }
  }, { ...TALL, pageEntry: `${entry}&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("map-visit-exp-shop-choice", async page => {
    await setupDaily(page, { day: 8, slot: 1, allMapSpots: true, registered: true });
    const select = async id => {
      const pin = page.locator(`.vt-pin[data-spot="${id}"]`);
      if (await pin.getAttribute("aria-current") !== "true") await pin.locator(".vt-pin-hit").evaluate(node => node.click());
      await page.waitForFunction(id => document.querySelector('.vt-pin[aria-current="true"]')?.dataset.spot === id, id);
    };
    await select("c_station");
    assert.equal(await page.locator(t("vt-visit-first")).innerText(), "初来店で成長↑");
    await page.evaluate(async () => {
      const s = window.__remake.state;
      const growth = (await import("./js/core/growth.js")).ensureGrowth(s);
      growth.firsts = { people: ["rio"], places: ["tonari_seat"] };
      growth.fresh = { chapter: 1, counts: { tonari_seat: 3, rio: 3 },
        recent: [5, 6, 7].flatMap(day => ["tonari_seat", "rio"].map(key => ({ key, day }))) };
    });
    for (const [spot, choice] of [["tonari", "vt-tonari-customer"], ["shop", "sheet-shop-upstairs"]]) {
      await select(spot);
      await pressA(page);
      const option = page.locator(t(choice));
      await option.waitFor();
      const cancel = page.locator(t("vt-visit-exp-cancel"));
      assert.equal(await cancel.count(), 0);
      await option.tap();
      await cancel.waitFor();
      assert.equal(await page.locator(".vt-visit-warning").innerText(), "直近4日で4回目の訪問です\n今回の基本経験値は通常の80%");
      await cancel.tap();
      await waitScene(page, "map");
      assert.deepEqual(await page.evaluate(() => {
        const s = window.__remake.state;
        return [s.day, s.slot, s.stamina, s.money, s.growth.fresh.counts];
      }), [8, 1, 80, 42000, { tonari_seat: 3, rio: 3 }]);
    }
    // 同じ客席でも、最初の1回が4日前なら今回は3回目。警告を挟まず一服が始まる。
    await page.evaluate(() => { window.__remake.state.growth.fresh.recent.find(v => v.key === "tonari_seat").day = 4; });
    await select("tonari");
    await pressA(page);
    await page.locator(t("vt-tonari-customer")).tap();
    await page.waitForFunction(() => window.__remake.state.visitedDay.tonari_customer === 8);
    assert.equal(await page.locator(t("vt-visit-exp-cancel")).count(), 0);
  }, { ...TALL, pageEntry: entry, pageReadySelector: t("vt-title-new") });

  await check("map-visit-exp-third-at-full-rate", async page => {
    // 5・6・7日目に寄った喫茶店。9日目には5日目が対象外になる。
    await setupDaily(page, { day: 9, allMapSpots: true, registered: true, recentVisits: true });
    await page.locator('.vt-pin[data-spot="cafe"] .vt-pin-hit').evaluate(node => node.click());
    await pressA(page);
    await page.waitForFunction(() => window.__remake.state.slot === 1, null, { timeout: 30000 });
    assert.equal(await page.locator(t("vt-visit-exp-cancel")).count(), 0);
    assert.deepEqual(await page.evaluate(() => {
      const s = window.__remake.state;
      return [s.day, s.stamina, s.money, s.growth.fresh.counts.cafe, s.growth.fresh.recent.filter(v => v.key === "cafe").map(v => v.day)];
    }), [9, 100, 41200, 4, [6, 7, 9]], "3回目は警告なしで行動を精算し、期間外の訪問は章累計にだけ残す");
    assert.equal(await page.evaluate(() => window.__remake.state.growth.today.learned.cafe), 30 + 10, "基本EXP満額と通いの発見");
  }, { ...TALL, pageEntry: entry, pageReadySelector: t("vt-title-new") });

  await check("map-visit-exp-and-card-height", async (page) => {
    await setupDaily(page, { day: 8, allMapSpots: true, registered: true, recentVisits: true });
    const card = page.locator(t("vt-dest"));
    const heights = [];
    for (const [id, text] of [["choizap", "体力を使って上限を伸ばす"], ["cafe", "繁華街"], ["naru", "なる"], ["rest", "自宅"], ["c_station", "審査員情報"]]) {
      const pin = page.locator(`.vt-pin[data-spot="${id}"]`);
      if (await pin.getAttribute("aria-current") !== "true") await pin.locator(".vt-pin-hit").evaluate(node => node.click());
      await page.waitForFunction(id => document.querySelector('.vt-pin[aria-current="true"]')?.dataset.spot === id, id);
      assert((await card.innerText()).includes(text), id);
      assert.doesNotMatch(await card.innerText(), /体力\s*[+＋−-]\s*\d|EXP|経験値|\d+%/, `${id}: 体力と経験値の数字は出さない（STN03・STN04）`);
      if (id === "choizap") assert.equal(await card.locator(t("vt-visit-first")).innerText(), "初訪問で成長↑");
      else assert.equal(await card.locator(t("vt-visit-first")).count(), 0, id);
      const { height, y } = await card.boundingBox();
      heights.push([height, y]);
      assert(await card.locator(".vt-person-name").evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1), id);
    }
    assert(heights.every(([h, y]) => h === heights[0][0] && y === heights[0][1]), "行き先を替えても札の高さと位置が変わらない");
    const progress = () => page.evaluate(() => {
      const s = window.__remake.state;
      return [s.day, s.slot, s.stamina, s.money, s.growth.xp, s.growth.fresh.counts];
    });
    const before = await progress();
    assert.deepEqual(before.slice(0, 4), [8, 0, 80, 42000]);
    await pressA(page);
    const cancel = page.locator(t("vt-visit-exp-cancel"));
    await cancel.waitFor();
    const title = page.locator('.vt-shell[data-prompt="confirm"] .vt-name b');
    const warning = page.locator(".vt-glass.ask .vt-text");
    assert.equal(await title.innerText(), "注意 基本EXP −20%");
    assert(await title.evaluate(el => el.offsetHeight === Math.round(parseFloat(getComputedStyle(el).lineHeight))
      && el.scrollWidth <= el.clientWidth), "減額の警告は見出し1行");
    const message = "直近4日で4回目の訪問です\n今回の基本経験値は通常の80%";
    assert.equal(await warning.innerText(), message);
    assert(await warning.evaluate(el => el.scrollHeight <= 2 * parseFloat(getComputedStyle(el).lineHeight) + 1), "訪問前の説明は回数と倍率の2行");
    await cancel.tap();
    await waitScene(page, "map");
    assert.deepEqual(await progress(), before, "確認で戻ると、コマ・所持金・体力・経験値・履歴は変わらない");
    assert.equal(await page.locator('.vt-pin[aria-current="true"]').getAttribute("data-spot"), "c_station");
    // 満額に戻る日が異なる場所でも、知らせるのは今回の減額だけ。
    await page.locator('.vt-pin[data-spot="cafe"] .vt-pin-hit').evaluate(node => node.click());
    await pressA(page);
    const go = page.locator(t("vt-visit-exp-go"));
    await go.waitFor();
    assert.equal(await title.innerText(), "注意 基本EXP −20%");
    assert.equal(await warning.innerText(), message);
    await go.tap();
    await page.waitForFunction(() => window.__remake.state.slot === 1, null, { timeout: 30000 });
    const after = await progress();
    assert.deepEqual(after.slice(0, 4), [8, 1, 100, 41200]);
    assert.deepEqual(after[5], { c_station: 3, cafe: 4, naru: 2 }, "実行を選んだ1回だけ記録");
    assert.equal(await page.evaluate(() => window.__remake.state.growth.today.learned.cafe), 24 + 10, "4回目は基本EXPのみ8割");
  }, { ...TALL, viewport: { width: 320, height: 568 }, pageEntry: entry, pageReadySelector: t("vt-title-new") });

  // 問いの見出しは1行固定で、14字以上だと画面の右で切れていた（PFM08）。タイトルの小窓・帯のない小窓・斜めの帯の3つで見る。
  for (const viewport of [TALL.viewport, { width: 320, height: 568 }]) {
    await check(`dialog-title-fits-${viewport.width}`, async (page) => {
      const fits = async (title, body) => {
        await page.evaluate(async ([title, body]) => {
          const { modal } = await import("./js/core/ui.js");
          void modal({ title, body, options: [{ label: "もう一度試す", value: true, primary: true }, { label: "戻る", value: null, test: "long-title-back" }] });
        }, [title, body]);
        const back = page.locator(t("vt-long-title-back"));
        await back.waitFor();
        const rows = await page.locator(".vt-shell .vt-name b").evaluate((el, title) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return { text: el.textContent === title, rows: [...range.getClientRects()].map(r => [r.left, r.right]), width: innerWidth };
        }, title);
        assert(rows.text, title);
        assert(rows.rows.length <= 2, `${title}: 見出しは2行まで`);
        assert(rows.rows.every(([left, right]) => left >= 0 && right <= rows.width - 8), `${title}: 画面の中に収まる ${JSON.stringify(rows)}`);
        await back.tap();
        await back.waitFor({ state: "detached" });
      };
      await fits("中断したところから続けますか？", "第1章 DAY 5・夜");
      await fits("打ち上げの会話を読み込めませんでした", "通信を確認して もう一度お試しください");
      await setupDaily(page, { day: 5 });
      await fits("オートセーブできませんでした", "");
      await fits("打ち上げの会話を読み込めませんでした", "通信を確認して もう一度お試しください");
    }, { ...TALL, viewport, pageEntry: entry, pageReadySelector: t("vt-title-new") });
  }
  // 水煙VSのタイトル主導線（#6289）。「対戦モード」はスタート直下に同幅・同格で置き、サイズ選択から外す。招待兼用も維持する。
  await check("versus-title-battle-mode", async page => {
    const measure = () => page.evaluate(() => {
      const rect = s => {
        const node = document.querySelector(s);
        return node && !node.hidden ? node.getBoundingClientRect().toJSON() : null;
      };
      const free = document.querySelector(".sv-free");
      return {
        inSize: Boolean(free?.closest(".sv-size")),
        label: free?.querySelector("span")?.textContent ?? "",
        hash: location.hash,
        start: rect(".sv-start"),
        free: rect(".sv-free"),
        full: rect(".sv-full"),
        notes: rect(".sv-title-notes"),
      };
    });
    const assertAligned = (m, context) => {
      assert.equal(m.inSize, false, `${context}: .sv-free must not be inside .sv-size`);
      assert(Math.abs(m.free.left - m.start.left) <= 1 && Math.abs(m.free.right - m.start.right) <= 1,
        `${context}: same width as .sv-start ${JSON.stringify({ start: m.start, free: m.free })}`);
      assert(Math.abs(m.free.height - m.start.height) <= 1,
        `${context}: same height as .sv-start ${JSON.stringify({ start: m.start, free: m.free })}`);
      assert(m.free.top >= m.start.bottom + 4 && m.free.top <= m.start.bottom + 24,
        `${context}: directly below .sv-start ${JSON.stringify({ start: m.start, free: m.free })}`);
      if (m.full) assert(m.free.bottom <= m.full.top + 1, `${context}: above .sv-full`);
      assert(m.free.bottom <= m.notes.top + 1, `${context}: above .sv-title-notes`);
    };
    await page.emulateMedia({ reducedMotion: "reduce" });
    // 縦長の端末も自動で画面を使い切るため、固定のX用は明示して確認する。
    await page.locator(".sv-settings").tap();
    await page.locator('.sv-sizing [data-size="x"]').tap();
    const initial = await measure();
    assert.equal(initial.label, "対戦モード");
    assertAligned(initial, "x-size");

    // 対戦モードへ入って戻っても、ボタンがタイトルに残る。
    await page.locator(".sv-free").tap();
    await page.locator(".vd-menu").waitFor({ timeout: 30000 });
    await page.locator(".vd-menu .sv-back").tap();
    await page.locator(".sv-free").waitFor();
    const returned = await measure();
    assert.equal(returned.label, "対戦モード");
    assertAligned(returned, "after-return");

    // フル画面設定・全画面ボタン非表示でも同幅・同格のまま重ならない。
    await page.locator(".sv-settings").tap();
    await page.locator('.sv-sizing [data-size="normal"]').tap();
    const normal = await measure();
    assertAligned(normal, "normal-size");
    await page.evaluate(() => { document.querySelector(".sv-full").hidden = true; });
    const standalone = await measure();
    assertAligned(standalone, "standalone");

    // 招待リンクで新しく開くと「招待を開く」に変わり、消費後は「対戦モード」へ戻る。
    await page.goto(new URL("versus.html?from=invite#room=ABC123", baseURL).href, { waitUntil: "load", timeout: 30000 });
    await page.locator(".sv-free").waitFor({ timeout: 30000 });
    const invited = await measure();
    assert.equal(invited.label, "招待を開く");
    assertAligned(invited, "invited");
    await page.locator(".sv-free").tap();
    await page.locator(".vd-menu").waitFor({ timeout: 30000 });
    await page.locator(".vd-menu .vd-settings").tap();
    await page.locator(".vd-options .vd-clear").tap();
    await page.locator(".vd-options .vd-options-close").tap();
    await page.locator(".vd-menu .sv-back").tap();
    await page.locator(".sv-free").waitFor();
    const consumed = await measure();
    assert.equal(consumed.label, "対戦モード");
    assert.equal(consumed.hash, "");
    assertAligned(consumed, "after-consume");
  }, { ...TALL, pageEntry: new URL("versus.html", baseURL).href, pageReadySelector: ".sv-free" });

  // 水煙VSの6種上限。絞り込み外の葉を0gにすると、指の下で別の葉の「−」に切り替わる。
  await check("versus-mix-hold-keeps-next-leaf", async page => {
    for (const selector of [".sv-free", ".vd-menu .sv-go", ".sv-gear .sv-go", t("vt-water-ok")]) {
      await page.locator(selector).tap();
    }
    const mix = id => page.locator(t("vt-mix-" + id));
    await mix("select-blueberry").tap();
    await mix("page").tap();
    await mix("select-mint").tap();
    await mix("page").tap();
    for (const id of ["chocolate", "cola", "peach", "rose", "rose"]) {
      await mix("select-" + id).tap();
    }
    await page.locator('.vtc-genres [data-genre="fruit"]').tap();
    await mix("entry-rose").tap();
    const box = await mix("minus-rose").boundingBox();
    const client = await page.context().newCDPSession(page);
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
    try {
      await mix("minus-blueberry").waitFor();
    } finally {
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
    assert.equal(await mix("entry-rose").isHidden(), true);
    assert.equal(await mix("entry-blueberry").isVisible(), true, "離した指でブルーベリーまで減らさない");
    await mix("minus-blueberry").tap();
    await mix("entry-blueberry").waitFor({ state: "hidden" });
  }, { ...TALL, pageEntry: new URL("versus.html", baseURL).href, pageReadySelector: ".sv-free" });

  // #6325 壊れたURLを同じタブで開き直せる。攻略の進行や保存済みの部屋には触れない。
  await check("versus-ghost-link-keeps-progress", async page => {
    const requests = [];
    page.on("request", req => { if (req.url().includes("/api/versus/")) requests.push(req.url()); });
    const saved = JSON.stringify({ code: "ABCD23", token: "a".repeat(32) });
    const { hash, nextHash, progress, player } = await page.evaluate(async room => {
      const { RIVALS, freshProgress } = await import("./js/versus/rules.js");
      const { makeCpuEntry } = await import("./js/versus/duel-rules.js");
      const { ghostUrl } = await import("./js/versus/ghost-link.js");
      const progress = JSON.stringify({ ...freshProgress(), xp: 20 });
      const player = JSON.stringify({ name: "テスト", character: "minto" });
      localStorage.setItem("suien_versus_v1", progress);
      localStorage.setItem("suien_versus_player_v1", player);
      sessionStorage.setItem("suien_versus_room_v2", room);
      const entry = makeCpuEntry("naru", "normal", RIVALS[0], () => .5);
      const link = name => new URL(ghostUrl({ name, character: "naru", icon: "adam", line: 0, reveal: false, shop: RIVALS[0].id, entry })).hash;
      return { hash: link("挑戦者"), nextHash: link("次の挑戦者"), progress, player };
    }, saved);
    await page.goto(new URL("versus.html?friends=1#ghost=broken", baseURL).href);
    await page.locator(".vg-invalid").waitFor({ timeout: 30000 });
    await page.goto(new URL(hash, page.url()).href);
    await page.locator(".vg-invite .sv-go").tap({ timeout: 30000 });
    const pick = page.locator('.vg-faces button[aria-label="あげは"]');
    await pick.tap();
    await page.goto(new URL(nextHash, page.url()).href);
    await page.locator(".vg-notice").waitFor();
    assert.equal(new URL(page.url()).hash, hash);
    assert.equal(await pick.getAttribute("aria-pressed"), "true");
    await page.locator(".vg-round .sv-back").tap();
    const sender = page.locator(".vg-speech bdi");
    assert.equal(await sender.textContent(), "次の挑戦者");
    assert.equal(new URL(page.url()).hash, nextHash);
    await page.reload();
    assert.equal(await sender.textContent(), "次の挑戦者");
    // 無効な貼り直しと退出が重なっても、先に受け取った有効な挑戦状を開く。
    await page.locator(".vg-invite .sv-go").tap();
    await page.goto(new URL(hash, page.url()).href);
    await page.locator(".vg-notice").waitFor();
    await page.locator(".vg-round .sv-back").evaluate(back => {
      location.hash = "#ghost=broken";
      back.click();
    });
    assert.equal(await sender.textContent(), "挑戦者");
    assert.equal(new URL(page.url()).hash, hash);
    await page.locator(".vg-invite .vg-back").tap();
    await page.locator(".sv-free").waitFor();
    assert.equal(new URL(page.url()).hash, "");
    assert.equal(new URL(page.url()).search, "?friends=1");
    assert.deepEqual(requests, []);
    assert.deepEqual(await page.evaluate(() => [localStorage.getItem("suien_versus_v1"),
      localStorage.getItem("suien_versus_player_v1"), sessionStorage.getItem("suien_versus_room_v2")]), [progress, player, saved]);
  }, { ...TALL, pageEntry: new URL("versus.html", baseURL).href, pageReadySelector: ".sv-free" });
}, { acknowledgeGrowth: false }); // 盤を自分で操作する（成長のお知らせを自動で閉じる仕組みは、開いた盤をすぐ閉じてしまう）
