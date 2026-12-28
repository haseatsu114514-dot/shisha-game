// #2717 てつこといっしょの専用テーマ「茶トラと段ボール」。実UIで次を確かめる:
// - 入った瞬間に箱が開く演出が出て、その間もタイトルの4ボタンを押せる（演出・外枠・題の札が触れたタップを奪わない）
// - 演出は終わると外れる。日常の HUD（紙×ラベンダー）は画面の間だけ隠れ、帰ると戻る
// - 部品にラベンダー・旧い紙の色が残っていない
// - 動きを減らす設定では演出を省いてタイトルを表示。開始すると題の札が消える
// - ミニゲーム共通の方針（オーナー・2026-11-06）: 基本画面に常に見える文字は道具の名前だけ（反応の一行は少しで消える）。
//   今日の様子は「？」の中。操作と遊び方は「？」を開いた時だけ見え、画面の道具がすべて載っている
// - 手応えの作り直し（§10・2026-11-11）: 手帳で選んだしぐさが、おねだりの吹き出しになる。撮影は下のボタンとPキー
//   （§12・2026-11-27: 撮らせてくれるのは、ハートが3つある時。先にごきげんを上げてから撮る）。
//   おねだり・なでる場所・飛びつき・ごきげん・なかよし・見守りの手応えは tetsuko_feel.mjs（画面を直接開く短い検査）
// この検査のセーブは、東京の通算 33 日目（のんびりの日）・来訪5回（気を許した段階）・なかよし 0（ハートの枠3つ・付き合ってくれる回数8）。
// - 縦持ちスマホ（#2842）: 320×568 で、基本画面・「？」・手帳・もようがえの文字が実寸 11px 以上、押せる所が実寸 38px 以上、
//   隣り合う道具の間が 12px（ステージ上）以上
// 遊び・確定（回復12・来訪1回）は ch3_tokyo_daily.mjs と tetsuko_time.mjs が見る。
import assert from "node:assert/strict";
import { baseURL, pickMapPin, sourceStageSuite } from "./support.mjs";

const dt = name => `[data-test="${name}"]`;
// CIの旧画面用サーバーでも、本編と同じ「仕事」ボタンと客席のある縦マップを使う。
const portraitEntry = `${baseURL}${baseURL.includes("?") ? "&" : "?"}debug=1&look=vertical&verticalOnly=1`;
const portraitPhone = { pageEntry: portraitEntry, pageReadySelector: dt("vt-title-menu"), viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const LAVENDER = ["rgb(105, 73, 126)", "rgb(247, 243, 237)", "rgb(185, 163, 201)"];

async function seed(page, { visitorRecord = null, visits = 5 } = {}) {
  page.setDefaultTimeout(30000);
  await page.evaluate(async ({ visitorRecord, visits }) => {
    const core = await import("./js/core/state.js");
    const progress = await import("./js/chapters/ch3-progress.js");
    const value = core.newGame();
    Object.assign(value, { chapter: 2, day: 28, slot: 0, phase: "cleared", money: 30000, stamina: 100, weatherSeed: 5, contacts: ["sumi"] });
    value.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _ch2_read_ch2_tournament_ageha_heart: true,
      _ch2_preparation_started: true, _lime_opened: true, _lime_tut: 1,
      _ch2_tournament: { stage: "complete", attempts: 1, history: [{ rank: 1, total: 88 }] } };
    for (const who of ["hajime", "sumi", "pakki", "uezono", "dr_charcoal", "sensu"]) value.flags[`_intro_${who}`] = true;
    if (!progress.advanceToChapterThree(value)) throw new Error("Chapter boundary failed");
    value.day += 3;
    if (!progress.departChapterThree(value)) throw new Error("Departure failed");
    value.flags._ch3_intro.titleSeen = true;
    // 通常は懐いた後。新しい小物のお知らせは段階会話がある4回目で見る。
    value.flags._ch3_outings = { tetsuko: visits };
    if (visitorRecord) value.flags._tetsuko_time = visitorRecord;
    // 縦画面で既に東京まで遊んだセーブ。地図とアワードの初回案内は読み終わっている。
    Object.assign(value.flags, { _vertical_map_tutorial_done: true, _award_tutorial: 4 });
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
    localStorage.setItem("suien_activity_tutorial_tetsuko_time_portrait", "1");
    core.saveConfig();
    Object.assign(core.state, value);
    core.save();
  }, { visitorRecord, visits });
  await page.reload();
  await page.locator("#boot").waitFor({ state: "detached" });
  await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title");
  await page.locator(dt("vt-title-continue")).click();
  await page.evaluate(async () => {
    const vn = await import("./js/vn/engine.js");
    vn.vnTest.turbo = true; vn.vnTest.choose = () => 0;
  });

  await page.locator(dt("sheet-rule-sheet-close")).click({ timeout: 60000 });
  await waitForMap(page);
}

async function waitForMap(page) {
  await page.waitForFunction(() => window.__verticalLook?.scene?.() === "map" &&
    document.querySelector('.vt-pin[data-spot="ch3_tokyo_mukai"]') && !document.querySelector("#modal.show"), null, { timeout: 60000 });
}

// mukai の手伝いの帰りに裏口へ。画面が付いたら、演出の間にタイトルのボタンの真ん中を押すと何に当たるかを記録しておく。
// 画面の外の物（閉じかけの選択肢・日当の札など）は数えない。画面がまだ見えない間は次のコマで測り直す。
async function openTetsuko(page) {
  await page.evaluate(() => {
    window.__tetsukoTheme = null;
    const names = ["tetsuko-start", "tetsuko-title-guide", "tetsuko-title-catalog", "tetsuko-title-back"];
    const measure = (host, first, frames = 0) => {
      // 縦ステージへの切替が完了した描画フレームから当たり判定を調べる。
      if (document.getElementById("stage").dataset.portraitScene !== "tetsuko" && frames < 60) {
        requestAnimationFrame(() => measure(host, first, frames + 1));
        return;
      }
      const top = names.map(name => {
        const node = host.querySelector(`[data-test="${name}"]`);
        const r = node.getBoundingClientRect();
        const inScreen = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).filter(hit => host.contains(hit));
        return [name, inScreen.length ? node.contains(inScreen[0]) : null];
      });
      const ready = top.every(([, hit]) => hit !== null);
      if (!ready && host.dataset.intro === "1" && frames < 60) { requestAnimationFrame(() => measure(host, first, frames + 1)); return; }
      window.__tetsukoTheme = { ...first, introWhileMeasured: host.dataset.intro || "",
        hits: Object.fromEntries(top) };
    };
    const probe = new MutationObserver(() => {
      const host = document.querySelector('[data-test="tetsuko-time-screen"]');
      if (!host) return;
      probe.disconnect();
      measure(host, { intro: host.dataset.intro || "", hasIntro: !!host.querySelector('[data-test="tetsuko-intro"]') });
    });
    probe.observe(document.body, { childList: true, subtree: true });
  });
  await pickMapPin(page, "ch3_tokyo_mukai");
  await page.locator(dt("vt-work")).click();
  await page.locator(dt("vt-work-start")).click();
  // suite の既定では店番が早じまいになり、そのまま裏口の選択へ進む。
  await page.locator(dt("vt-tokyo-tetsuko-game")).click({ timeout: 60000 });
  const screen = page.locator(dt("tetsuko-time-screen"));
  await screen.waitFor({ timeout: 60000 });
  await page.waitForFunction(() => window.__tetsukoTheme && document.getElementById("stage").dataset.portraitScene === "tetsuko");
  return screen;
}

async function startTetsuko(page) {
  const screen = page.locator(dt("tetsuko-time-screen"));
  await screen.waitFor();
  assert.equal(await screen.getAttribute("data-title"), "1");
  for (const id of ["tetsuko-start", "tetsuko-title-guide", "tetsuko-title-catalog", "tetsuko-title-back"]) {
    assert(await page.locator(dt(id)).isVisible(), id + " is on the title screen");
  }
  const logo = page.locator(".tetsuko-time > .tt-logo");
  assert(await logo.isVisible(), "The title plate is on the title screen");
  const title = page.locator(dt("tetsuko-title"));
  const backdrop = await title.evaluate(node => getComputedStyle(node).backgroundImage);
  assert(backdrop.includes("title_alley_" + await screen.getAttribute("data-tod") + ".webp"), "裏口の昼夜と同じ時間帯のタイトルを出す");
  assert.match(await logo.evaluate(node => getComputedStyle(node).backgroundImage), /ui_tk_wordmark\.svg/, "ロゴは題字と毛糸玉のみ");
  const mascot = title.locator(dt("tetsuko-title-cat"));
  assert.equal(await mascot.count(), 1, "独立したてつこが一匹");
  const sitting = await mascot.boundingBox();
  const menu = await title.locator(".tt-title-menu").boundingBox();
  assert(sitting && sitting.y + sitting.height < menu.y, "てつこの足元は開始ボタンより上");
  const plate = await logo.boundingBox(), back = await page.locator(dt("tetsuko-title-back")).boundingBox();
  assert(plate.y >= back.y + back.height, "ロゴと戻るボタンを重ねない");
  assert(plate.y + plate.height < sitting.y, "猫の耳とロゴを重ねない");
  const start = page.locator(dt("tetsuko-start"));
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await start.tap();
  else await start.click();
  assert.equal(await screen.getAttribute("data-title"), "");
  assert.equal(await logo.evaluate(node => getComputedStyle(node).display), "none", "The title leaves when play begins");
  assert(!await start.isVisible());
  await expectTools(page, false);
}

const hudVisibility = async page => await page.locator(dt("vt-hud")).isVisible() ? "visible" : "hidden";
// 基本画面の道具の名前（「？」は記号だけ）。撮影などは「ほか」で開閉。
const CONTROLS = ["？", "置きごはん", "ほか", "帰る", "なでる", "じゃらし", "ブラシ", "おやつ"];
const MORE_TOOLS = { photo: "撮影", decor: "もようがえ", book: "てつこ手帳", catalog: "猫図鑑", "watch-view": "眺める" };
async function expectTools(page, open) {
  assert.equal(await page.locator(dt("tetsuko-more")).getAttribute("aria-expanded"), String(open));
  for (const [id, label] of Object.entries(MORE_TOOLS)) {
    const button = page.locator(dt("tetsuko-" + id));
    assert.equal(await button.isVisible(), open, label);
  }
}

// 画面の中で見えている文字（題の札・反応の帯・演出・擬音と粒は除く）。読み上げ専用の文字・透明の文字は数えない。
function visibleTexts() {
  const host = document.querySelector('[data-test="tetsuko-time-screen"]');
  const skip = node => node.closest(".tt-logo, .tt-caption, .tt-intro, .tt-pops");
  const seen = node => {
    for (let at = node; at && at !== host.parentElement; at = at.parentElement) {
      const css = getComputedStyle(at);
      if (css.display === "none" || css.visibility === "hidden" || Number(css.opacity) === 0) return false;
    }
    const r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
  const out = [];
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    const value = text.textContent.trim();
    if (value && !skip(text.parentElement) && seen(text.parentElement)) out.push(value);
  }
  return out;
}

// 画面（と開いているパネル）の見えている文字の実寸と、押せる部品の実寸。読み上げ専用（1px に切り抜いた物）と演出・題の札は数えない。
function phoneSizes() {
  const host = document.querySelector('[data-test="tetsuko-time-screen"]');
  const k = Number(getComputedStyle(document.getElementById("stage")).getPropertyValue("--k")) || 1;
  const seen = node => {
    for (let at = node; at && at !== host.parentElement; at = at.parentElement) {
      const css = getComputedStyle(at);
      if (css.display === "none" || css.visibility === "hidden" || Number(css.opacity) === 0) return false;
    }
    const r = node.getBoundingClientRect();
    return r.width > 2 && r.height > 2;
  };
  const texts = [];
  const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    const node = text.parentElement;
    if (!text.textContent.trim() || node.closest(".tt-logo, .tt-intro, [aria-hidden='true']") || !seen(node)) continue;
    // showModal はブラウザの最前面に開くため、ステージの縮尺がかからない。
    const scale = node.closest("dialog:modal") ? 1 : k;
    texts.push({ text: text.textContent.trim().slice(0, 12), px: parseFloat(getComputedStyle(node).fontSize) * scale });
  }
  const taps = [...host.querySelectorAll("button, .tt-pantry-menu label")].filter(node => seen(node) && !node.matches(".tt-cat, .tt-slot-hit"))
    .map(node => { const r = node.getBoundingClientRect(); return { name: node.dataset.test || node.textContent.trim(), w: r.width, h: r.height }; });
  // CSSのgap値ではなく、当たり判定の端同士の距離を測る。
  const gapOf = ids => {
    const boxes = ids.map(id => host.querySelector(`[data-test="tetsuko-${id}"]`).getBoundingClientRect());
    return Math.min(...boxes.slice(1).map((box, i) => (box.left - boxes[i].right) / k));
  };
  const gaps = {};
  if (taps.some(t => t.name === "tetsuko-more")) gaps.dock = gapOf(["pet", "play", "brush", "treat", "more"]);
  if (taps.some(t => t.name === "tetsuko-photo")) gaps.tools = gapOf(["photo", "decor", "book", "catalog", "watch-view"]);
  return { k, texts, taps, gaps };
}

// 縦手帳の絵の上隅にあるテープと肉球は、左右それぞれ約2割の範囲を使う。
async function expectCatalogHeader(page) {
  const book = page.locator(".tt-book .tt-visitor-book");
  const spread = await book.boundingBox();
  const head = book.locator(".tt-book-head");
  assert.equal(await head.locator("h3").innerText(), "猫図鑑");
  let right = spread.x + spread.width * .2;
  for (const item of await head.locator("h3, button").all()) {
    const box = await item.boundingBox();
    assert(box.x >= right && box.x + box.width <= spread.x + spread.width * .8,
      "猫図鑑の題・ページ送り・しぐさへのボタンを、左右の飾りの間に重ねず並べる");
    right = box.x + box.width;
  }
}

// CI keeps the two complete photo stories on their own budget. A direct run
// still exercises every case, and both CI groups use the same real interactions.
const group = process.argv.find(argument => argument.startsWith("--group="))?.slice(8);
if (group !== undefined && !["theme", "photo"].includes(group)) throw new Error("Use --group=theme or --group=photo");
const caseName = group === "photo" ? "tetsuko-photo-flow" : "tetsuko-theme";
await sourceStageSuite(caseName, async runCheck => {
  const check = (label, ...options) => {
    const photo = label.startsWith("tetsuko-discover-choose-place-photograph-");
    if (!group || photo === (group === "photo")) return runCheck(label, ...options);
  };
  await check("tetsuko-cat-book-menu-reads-old-save-without-consuming-a-visit", async page => {
    // 旧い記録は v / playedDay がなくても、ふれあいに入らずに読む。
    const visitors = { visits: { calico: 2, tuxedo: 1 }, photo: { day: 32, cats: ["calico", "tuxedo"] } };
    await seed(page, { visitorRecord: { visitors } });
    const snapshot = () => page.evaluate(() => {
      const state = window.__remake.state;
      return structuredClone({ day: state.day, slot: state.slot, money: state.money, stamina: state.stamina,
        flags: state.flags, storage: Object.fromEntries(Object.keys(localStorage).filter(key => key.startsWith("suien_remake_save")).map(key => [key, localStorage[key]])) });
    });
    const before = await snapshot();
    await page.locator(dt("vt-chip-menu")).tap();
    // 図鑑は人間関係タブの中（#4871）
    await page.locator(dt("vt-chip-tab-people")).tap();
    await page.locator(dt("sheet-menu-cat-visitor-book")).tap();
    const book = page.locator(dt("cat-visitor-book"));
    await book.waitFor();
    await page.waitForFunction(() => document.getElementById("stage").dataset.portraitScene === "gallery");
    assert.match(await book.locator(".tt-visitor-detail").textContent(), /トントン.*2日/);
    assert.equal(await book.locator(dt("tetsuko-card-double_apple")).count(), 0, "unseen special cats are not revealed");
    await book.locator(dt("tetsuko-card-black")).tap();
    assert.match(await book.locator(".tt-visitor-detail").textContent(), /まだ会っていない猫.*爪とぎ/);
    await book.locator(dt("tetsuko-card-gathering")).tap();
    const photo = book.locator(".tt-group-photo");
    assert.equal(await photo.locator("img").count(), 2, "old gathering photos render");
    await photo.scrollIntoViewIfNeeded();
    const frame = await book.boundingBox();
    const close = await book.locator(dt("cat-visitor-book-close")).boundingBox();
    const photoBox = await photo.boundingBox();
    assert(frame && close && close.x >= frame.x && close.x + close.width <= frame.x + frame.width, "close control fits");
    assert(photoBox && photoBox.y >= frame.y - 1 && photoBox.y + photoBox.height <= frame.y + frame.height + 1, "the photo can scroll fully into view");
    await book.locator(dt("cat-visitor-book-close")).tap();
    await page.locator(dt("sheet-menu-cat-visitor-book")).waitFor();
    assert.deepEqual(await snapshot(), before, "looking up cats doesn't consume a visit or save anything");
    assert.equal(await page.locator(dt("tetsuko-time-screen")).count(), 0, "no mini-game session is entered");
  }, portraitPhone);

  await check("tetsuko-cat-book-menu-shows-stock-before-first-visitor", async page => {
    const visitors = { meal: "bonito", servings: 4, foodDay: 34 };
    await seed(page, { visitorRecord: { visitors } });
    await page.locator(dt("vt-chip-menu")).tap();
    await page.locator(dt("vt-chip-tab-people")).tap();
    await page.locator(dt("sheet-menu-cat-visitor-book")).tap();
    const book = page.locator(dt("cat-visitor-book"));
    const stock = book.locator(dt("cat-visitor-book-meal"));
    assert.match(await stock.innerText(), /焼きかつおのおやつ.*あと4食/);
    assert.equal(await book.locator(dt("tetsuko-card-mint")).count(), 0, "訪問前はどの猫かを伏せる");
    await book.locator(dt("cat-visitor-book-close")).tap();
    await page.locator(dt("sheet-menu-cat-visitor-book")).waitFor();
    assert.deepEqual(await page.evaluate(() => window.__remake.state.flags._tetsuko_time.visitors), visitors);
  }, { ...portraitPhone, viewport: { width: 320, height: 568 } });

  await check("tetsuko-cat-book-menu-is-hidden-before-first-visitor", async page => {
    await seed(page);
    await page.locator(dt("vt-chip-menu")).tap();
    await page.locator(dt("vt-chip-tab-people")).tap();
    await page.locator(dt("sheet-menu-floor-guest-book")).waitFor();
    assert.equal(await page.locator(dt("menu-cat-visitor-book")).count(), 0);
  }, portraitPhone);

  await check("tetsuko-mukai-shortcut-serves-one-meal-without-using-a-slot", async page => {
    const visitors = { visits: { calico: 1 }, foodDay: 32, meal: "bonito", servings: 4 };
    await seed(page, { visitorRecord: { visitors } });
    const daily = () => page.evaluate(() => {
      const { day, slot, money, stamina, flags } = window.__remake.state;
      return { day, slot, money, stamina, shifts: flags._ch3_outings.mukai_help || 0 };
    });
    const before = await daily();
    // 裏口へは、店に入らず地図の札から行く。来客がある日は札の文字で分かる。
    const openMukai = () => pickMapPin(page, "ch3_tokyo_mukai");
    await openMukai();
    const shortcut = page.locator(dt("vt-shop-side"));
    assert.equal(await shortcut.innerText(), "てつことお客さん");
    assert.match(await shortcut.getAttribute("aria-label"), /てつことお客さんに会う.*時間は進まない/);
    const savedVisit = () => page.evaluate(() => {
      const { _tetsuko_time, _ch3_outings } = window.__remake.state.flags;
      return { record: _tetsuko_time, visits: _ch3_outings.tetsuko };
    });
    const previous = await savedVisit();
    await shortcut.tap();
    const notice = page.locator(dt("tetsuko-title-visitor"));
    await notice.waitFor();
    assert.match(await notice.innerText(), /レア猫が来ています/);
    assert.deepEqual(await savedVisit(), previous, "予告では図鑑も置きごはんの食数も変わらない");
    const mascot = page.locator(dt("tetsuko-title-cat"));
    await mascot.tap();
    assert.equal(await mascot.getAttribute("data-side"), "right");
    assert.deepEqual(await savedVisit(), previous, "てつこを呼んでも訪問や食事の回数は変わらない");
    const book = page.locator(dt("tetsuko-book-panel"));
    await page.locator(dt("tetsuko-title-catalog")).tap();
    await book.waitFor();
    assert(await notice.isHidden());
    assert(await mascot.isHidden(), "図鑑を開いた間はタイトルの猫も隠れる");
    assert.match(await book.locator(".tt-visitor-detail").innerText(), /トントン.*1日/s);
    assert.equal(await book.locator('[data-rare="true"]').count(), 0, "訪問前のレア猫はまだ図鑑に出ない");
    await book.locator(dt("tetsuko-panel-close")).tap();
    await page.locator(dt("tetsuko-title-back")).tap();
    await waitForMap(page);
    assert.deepEqual(await savedVisit(), previous, "タイトルから図鑑だけを見ても、訪問や食事の回数は変わらない");
    assert.deepEqual(await daily(), before);
    await openMukai();
    await shortcut.tap();
    await notice.waitFor();
    await startTetsuko(page);
    assert(await notice.isHidden(), "来客の予告はタイトルの間だけ");
    const guest = page.locator('.tt-visitor[data-meal="true"]');
    await guest.waitFor();
    const id = await guest.getAttribute("data-guest");
    const profile = await page.evaluate(async id => (await import("./js/minigames/tetsuko-visitors.js")).visitorById(id), id);
    assert(profile.friend, "買い置きのごはんで地元の知り合いに似た猫が来る");
    assert.equal(await guest.getAttribute("data-rare"), "true");
    assert.equal(await guest.locator(".tt-guest-name").innerText(), profile.name);
    const arrival = page.locator(dt("tetsuko-rare-arrival"));
    await arrival.waitFor();
    assert((await arrival.innerText()).includes(profile.name), "お知らせに遊びに来たレア猫の名前が出る");
    await arrival.tap();
    await book.waitFor();
    await expectCatalogHeader(page);
    const card = book.locator(dt("tetsuko-card-" + id));
    assert(await card.isVisible(), "お知らせを押すと、来た猫のページまで開く");
    assert.equal(await card.getAttribute("data-rare"), "true");
    assert.equal(await card.getAttribute("aria-pressed"), "true");
    assert((await book.locator(".tt-visitor-detail").innerText()).includes(profile.name));
    await book.locator(dt("tetsuko-panel-close")).tap();
    await page.locator(dt("tetsuko-pantry-open")).tap();
    assert.match(await page.locator(dt("tetsuko-pantry-stock")).innerText(), /焼きかつおのおやつ.*あと3回分/);
    await page.locator(dt("tetsuko-pantry-close")).tap();
    await page.locator(dt("tetsuko-time-back")).tap();
    await page.locator(dt("tetsuko-quit-confirm")).tap();
    await waitForMap(page);
    assert.deepEqual(await daily(), before, "店番も時間の消費もなく、のぞくだけで地図に戻れる");
    const record = await page.evaluate(() => window.__remake.state.flags._tetsuko_time);
    assert.equal(record.playedDay, before.day);
    assert.equal(record.visitors.visits[id], 1, "会った猫が手帳に残る");
    assert.equal(record.visitors.meal, "bonito");
    assert.equal(record.visitors.servings, 3, "何日空いても一度の訪問で減るのは一食だけ");
    assert.equal(record.visitors.foodDay, before.day + 1);
    await openMukai();
    assert(await shortcut.isHidden(), "同じ日はもう裏口の札が出ない");
  }, { ...portraitPhone, reducedMotion: "reduce" });

  await check("tetsuko-portrait-wraps-visitor-talk-at-phrases", async page => {
    await page.waitForFunction(() => window.__verticalLook?.scene() === "title");
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { clearScreen } = await import("./js/core/ui.js");
      const { openTetsukoTime, tetsukoVisitKey } = await import("./js/minigames/tetsuko-time.js");
      const value = Object.assign(newGame(), { chapter: 3, phase: "daily", day: 36, slot: 0, met: { mashiro: true, minto: true } });
      value.flags._ch3_outings = { tetsuko: 1 };
      value.flags._tetsuko_time = { visitors: { visits: {}, foodDay: 34, meal: "bonito", servings: 4 } };
      localStorage.setItem("suien_activity_tutorial_tetsuko_time_portrait", "1");
      clearScreen();
      void openTetsukoTime({ value, visitKey: tetsukoVisitKey(value) });
    });
    await startTetsuko(page);
    // 置きごはんで初めての来客。ましろの「て／つこちゃん」が起きた両方の幅で、実際に描いた行を読む。
    for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      await page.waitForFunction(width => Math.abs(document.querySelector(".tt-yard").getBoundingClientRect().width - width) < 1, viewport.width);
      const { talk, narration, fits } = await page.locator(".tt-caption").evaluate(caption => {
        function rows(selector) {
          const walker = document.createTreeWalker(caption.querySelector(selector), NodeFilter.SHOW_TEXT);
          const lines = new Map(), range = document.createRange();
          while (walker.nextNode()) {
            const node = walker.currentNode;
            for (let i = 0; i < node.length; i++) {
              if (!node.data[i].trim()) continue; // 行の終わりで折れた空白は幅が無く、位置も読めない
              range.setStart(node, i);
              range.setEnd(node, i + 1);
              const y = Math.round(range.getBoundingClientRect().top);
              lines.set(y, (lines.get(y) || "") + node.data[i]);
            }
          }
          return [...lines.values()];
        }
        const box = caption.getBoundingClientRect();
        const guests = [...document.querySelectorAll(".tt-visitor")];
        return { talk: rows(".tt-line-text"), narration: rows(".tt-text"),
          fits: caption.scrollWidth <= caption.clientWidth && box.bottom <= document.querySelector(".tt-dock").getBoundingClientRect().top &&
            guests.every(guest => guest.getBoundingClientRect().bottom <= box.top) };
      });
      assert.equal(talk.join(""), "「ほら ボスの風格に引かれて来たよぉ てつこちゃんに気に入られると もっと増えるの」".replaceAll(" ", ""));
      assert(talk.some(row => row.includes("てつこちゃん")), talk.join("/"));
      for (const rows of [talk, narration]) {
        assert.equal(rows.length, 2, rows.join("/"));
        assert(!rows.some(row => /^[、。！？）」っゃゅょぁぃぅぇぉー]/.test(row) || /[「（]$/.test(row)), rows.join("/"));
      }
      assert(fits, `来客・文章・操作帯が重ならず、文章が枠内に収まる（${viewport.width}px）`);
    }
  }, { ...portraitPhone, viewport: { width: 320, height: 568 }, reducedMotion: "reduce" });

  await check("tetsuko-theme-opens-like-a-new-game-and-never-blocks-taps", async page => {
    await seed(page);
    assert.equal(await hudVisibility(page), "visible", "The daily HUD is on the map");
    const screen = await openTetsuko(page);
    const probe = await page.evaluate(() => window.__tetsukoTheme);
    assert.equal(probe.hasIntro, true, "The box-opening intro starts with the screen");
    assert.equal(probe.intro, "1");
    assert.equal(probe.introWhileMeasured, "1", "The taps were measured while the intro was still on screen");
    assert.deepEqual(probe.hits, { "tetsuko-start": true, "tetsuko-title-guide": true, "tetsuko-title-catalog": true, "tetsuko-title-back": true },
      "The intro, the frame and the title plate never take a tap");
    assert.equal(await hudVisibility(page), "hidden", "The daily HUD is hidden while playing with her");
    // 演出は終わると外れる。
    await page.locator(dt("tetsuko-intro")).waitFor({ state: "detached", timeout: 5000 });
    assert.equal(await screen.getAttribute("data-intro"), "");
    const look = await page.evaluate(() => {
      const css = selector => getComputedStyle(document.querySelector(selector));
      const parts = [".tt-logo", ".tt-tool", ".tt-act-token", ".tt-caption-paper", ".tt-joy", ".tt-shot", ".tt-wish", ".tt-act-label"];
      return {
        logo: document.querySelector(".tetsuko-time > .tt-logo")?.textContent || "",
        logoOpacity: css(".tetsuko-time > .tt-logo").opacity,
        frame: !!document.querySelector(".tetsuko-time .tt-frame svg"),
        colors: parts.flatMap(part => [css(part).backgroundColor, css(part).borderTopColor, css(part).color]),
      };
    });
    assert.match(look.logo, /てつこといっしょ/);
    assert.match(look.logo, /TETSUKO TIME/);
    assert.equal(look.logoOpacity, "1", "The title stays after the opening box");
    assert.equal(look.frame, true, "The cardboard frame surrounds the screen");
    const mascot = page.locator(dt("tetsuko-title-cat"));
    await mascot.locator("img").evaluateAll(images => Promise.all(images.map(img => img.decode())));
    const origin = await mascot.boundingBox();
    await mascot.click();
    await page.waitForFunction(() => {
      const cat = document.querySelector('.tt-title-cat[data-walking="step"]');
      const canvas = cat?.querySelector("canvas.tt-walk:not([hidden])");
      return canvas && canvas.getContext("2d").getImageData(240, 185, 1, 1).data[3] > 0;
    });
    await page.waitForFunction(() => !document.querySelector(".tt-title-cat[data-walking]"));
    const moved = await mascot.boundingBox();
    assert(moved.x > origin.x && Math.abs(moved.y - origin.y) < 1, "歩いたあとも同じ石畳に座る");
    // 以前の散歩の周期（3.6秒）を過ぎても、しばらく同じ場所に座る。
    await page.waitForTimeout(5000);
    assert.equal((await mascot.boundingBox()).x, moved.x);
    assert.equal(await mascot.getAttribute("data-walking"), null);
    // 休憩は最長19秒。自分で動き出した後は、移動中にまた呼べる。
    await page.waitForFunction(() => document.querySelector(".tt-title-cat[data-walking]"), null, { timeout: 16000 });
    await page.waitForFunction(x => document.querySelector(".tt-title-cat").getBoundingClientRect().left < x - 8, moved.x);
    const title = await page.locator(dt("tetsuko-title")).boundingBox();
    await page.mouse.click(title.x + title.width - 12, title.y + title.height * .6);
    await page.waitForFunction(x => {
      const cat = document.querySelector(".tt-title-cat");
      return !cat.hasAttribute("data-walking") && Math.abs(cat.getBoundingClientRect().left - x) < 1;
    }, moved.x, { timeout: 3000 });
    assert.equal(await mascot.getAttribute("data-side"), "right", "左への散歩中に右側を押すと、振り返って戻ってくる");
    await mascot.press("ArrowLeft");
    await page.waitForFunction(() => {
      const cat = document.querySelector('.tt-title-cat[data-walking="hop"]');
      return cat && +cat.style.getPropertyValue("--tt-shadow") < .6;
    });
    await page.waitForFunction(() => !document.querySelector(".tt-title-cat[data-walking]"));
    assert((await mascot.boundingBox()).x < origin.x, "離れた場所へは跳んで、呼ばれた側に座る");
    assert.equal(await screen.getAttribute("data-title"), "1");
    for (const color of LAVENDER) assert(!look.colors.includes(color), `No daily lavender paper left (${color})`);
    // 反応の字幕が消えても、道具名と今日の遊び、残り回数が読める。
    await startTetsuko(page);
    assert(await page.locator(dt("tetsuko-joy")).isVisible());
    assert(await page.locator(dt("tetsuko-turns")).isVisible());
    assert.equal(await screen.locator(".tt-status .tt-bond").isVisible(), false, "Bond level belongs in the book");
    assert.equal(await screen.getAttribute("data-mood"), "calm", "The seeded day is a calm day");
    assert.equal(await page.locator(".tt-status .tt-heart").count(), 5, "Five hearts show how happy she is");
    assert.equal(await page.locator(`${dt("tetsuko-turns")} i`).count(), 8, "Dots show how many turns she will stay");
    assert.match(await page.locator(dt("tetsuko-mood")).getAttribute("aria-label"), /今日は/, "Today's mood is still read aloud");
    await page.waitForFunction(() => document.querySelector(".tt-caption")?.dataset.stale === "true"
      && getComputedStyle(document.querySelector(".tt-caption")).opacity === "0", null, { timeout: 20000 });
    const counter = async () => ["ふれあい", `あと${await page.locator(dt("tetsuko-turns")).getAttribute("data-left")}回`];
    assert.deepEqual((await page.evaluate(visibleTexts)).sort(), [...CONTROLS, "今日の遊び", ...await counter()].sort(), "道具と今日の遊び、ふれあいの残り回数が見える");
    await page.locator(dt("tetsuko-more")).tap();
    await expectTools(page, true);
    // しぐさが移るので、撮影の札の「♥3」と札の状態は同じ瞬間に読む。
    const { shown, shy } = await page.evaluate(`({ shown: (${visibleTexts})(), shy: document.querySelector(".tetsuko-time .tt-shot")?.dataset.shy === "true" })`);
    assert.deepEqual(shown.filter(text => !/^\d+$/.test(text)).sort(), [...CONTROLS, ...await counter(), ...Object.values(MORE_TOOLS)].sort());
    assert.deepEqual(shown.filter(text => /^\d+$/.test(text)), shy ? ["3"] : [], "Only the camera may show the required hearts");
    await page.locator(dt("tetsuko-more")).tap();
    await expectTools(page, false);
    // 「？」: 開くと遊び方が出て、画面の道具がすべて載っている。開いている間は下の帯と道具が隠れる。Esc で閉じる。
    await page.locator(dt("tetsuko-help")).click();
    const panel = page.locator(dt("tetsuko-help-panel"));
    await panel.waitFor();
    const help = await page.evaluate(() => ({
      names: [...document.querySelectorAll(".tt-help-name")].map(node => node.textContent),
      texts: [...document.querySelectorAll(".tt-help-text")].map(node => node.textContent),
      mood: document.querySelector('[data-test="tetsuko-help-mood"]')?.textContent || "",
      dock: getComputedStyle(document.querySelector(".tt-dock")).visibility,
    }));
    for (const name of [...CONTROLS, ...Object.values(MORE_TOOLS)].filter(name => name !== "？")) assert(help.names.includes(name), `The help explains ${name}`);
    for (const text of help.texts) {
      assert.match(text, /^[^。、]+$/, `Help lines have no 句読点 (${text})`);
      assert(!text.includes("\n") && text.length <= 30, `Help lines stay short (${text})`);
    }
    assert.match(help.mood, /今日は/, "Today's mood can be read again in the help");
    assert.equal(help.dock, "hidden", "The tools step aside while reading");
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    // 遊べることは変わらない。帰ると HUD が戻る。
    await page.locator(dt("tetsuko-pet")).click();
    await page.locator(dt("tetsuko-time-back")).click();
    await page.locator(dt("tetsuko-quit-confirm")).click();
    await page.waitForFunction(() => window.__remake.state.flags._ch3_outings?.tetsuko === 6, null, { timeout: 30000 });
    await waitForMap(page);
    assert.equal(await page.locator(dt("tetsuko-time-screen")).count(), 0);
    assert.equal(await hudVisibility(page), "visible", "The daily HUD comes back after returning");
  }, portraitPhone);

  await check("tetsuko-theme-phone-portrait-keeps-readable-text-and-tappable-parts", async page => {
    await seed(page);
    await openTetsuko(page);
    const expectSizes = async where => {
      const got = await page.evaluate(phoneSizes);
      assert.equal(got.k, page.viewportSize().width / 640, "The portrait stage matches the phone width");
      assert(got.texts.length > 0, `${where}: some text is visible`);
      for (const text of got.texts) assert(text.px >= 11, `${where}: "${text.text}" is at least 11px on the phone (${text.px.toFixed(1)})`);
      assert(got.taps.length > 0, `${where}: some buttons are visible`);
      for (const tap of got.taps) assert(tap.w >= 38 && tap.h >= 38, `${where}: ${tap.name} is at least 38px on the phone (${tap.w.toFixed(1)}×${tap.h.toFixed(1)})`);
      if (where === "base" || where === "expanded") {
        // 基本画面の操作ボタンは #4131 の「？」と同じ実寸 54px 基準（小数丸め許容 52px 以上）に拡大する。
        assert(got.gaps.dock >= 12, "The five main controls keep a 12px gap");
        const main = new Set(["tetsuko-pantry-open", "tetsuko-more", "tetsuko-time-back", "tetsuko-help", "tetsuko-pet", "tetsuko-play", "tetsuko-brush", "tetsuko-treat"]);
        if (where === "expanded") {
          for (const id of Object.keys(MORE_TOOLS)) main.add("tetsuko-" + id);
          assert(got.gaps.tools >= 12, "The expanded toolbar keeps a 12px gap");
        }
        for (const name of main) assert(got.taps.some(t => t.name === name), `${where}: ${name} is visible`);
        for (const tap of got.taps.filter(t => main.has(t.name))) {
          assert(tap.w >= 52 && tap.h >= 52, `${where}: ${tap.name} reaches the enlarged phone target (${tap.w.toFixed(1)}×${tap.h.toFixed(1)})`);
        }
      }
      assert(Object.values(got.gaps).every(gap => gap >= 12), `${where}: neighbouring tools keep 12px apart ${JSON.stringify(got.gaps)}`);
    };
    await expectSizes("title");
    await page.locator(dt("tetsuko-title-catalog")).tap();
    const catalog = page.locator(dt("tetsuko-book-panel")).locator(".tt-visitor-cards");
    await catalog.waitFor();
    assert.equal(await catalog.locator('[data-found="true"]').count(), 0, "初めての来客を待つ間も図鑑を見られる");
    await expectCatalogHeader(page);
    await expectSizes("title-catalog");
    await page.locator(dt("tetsuko-panel-close")).tap();
    await startTetsuko(page);
    await expectSizes("base");
    await page.locator(dt("tetsuko-pantry-open")).tap();
    await page.locator(dt("tetsuko-pantry")).waitFor();
    await expectSizes("pantry");
    await page.locator(dt("tetsuko-pantry-close")).tap();
    await page.locator(dt("tetsuko-pantry")).waitFor({ state: "hidden" });
    await page.locator(dt("tetsuko-more")).tap();
    await expectSizes("expanded");
    await page.locator(dt("tetsuko-watch-view")).tap();
    assert.equal(await page.locator(dt("tetsuko-more")).isVisible(), false, "The controls step aside in viewing mode");
    await page.locator(dt("tetsuko-resume-view")).tap();
    await expectTools(page, true);
    for (const [button, panel] of [["tetsuko-help", "tetsuko-help-panel"], ["tetsuko-book", "tetsuko-book-panel"], ["tetsuko-catalog", "tetsuko-book-panel"], ["tetsuko-decor", "tetsuko-decor-panel"]]) {
      await page.locator(dt(button)).click();
      await page.locator(dt(panel)).waitFor();
      await expectSizes(panel);
      if (button === "tetsuko-book") {
        const level = page.locator(dt("tetsuko-book-bond"));
        assert(await level.isVisible(), "The book shows her bond level");
        assert.match(await level.getAttribute("aria-label"), /なかよし 0 \/ /);
        const tab = page.locator(dt("tetsuko-book-switch"));
        assert.equal(await tab.innerText(), "猫図鑑");
        await tab.tap();
        await expectCatalogHeader(page);
        assert(await catalog.isVisible(), "てつこ手帳のタブからも猫図鑑に切り替わる");
      }
      if (button === "tetsuko-catalog") assert(await catalog.isVisible(), "ほかから猫図鑑を直接開ける");
      await page.locator(`${dt(panel)} ${dt("tetsuko-panel-close")}`).click();
      await page.locator(dt(panel)).waitFor({ state: "hidden" });
      await expectTools(page, true);
    }
    await page.locator(dt("tetsuko-time-back")).click();
    await page.locator(dt("tetsuko-quit-confirm")).click();
    await page.waitForFunction(() => !document.querySelector('[data-test="tetsuko-time-screen"]'), null, { timeout: 30000 });
  }, { ...portraitPhone, viewport: { width: 320, height: 568 }, reducedMotion: "reduce" });

  await check("tetsuko-theme-reduced-motion-skips-the-intro", async page => {
    await seed(page, { visits: 3 });
    const screen = await openTetsuko(page);
    const probe = await page.evaluate(() => window.__tetsukoTheme);
    assert.equal(probe.hasIntro, false, "No box-opening motion when motion is reduced");
    const mascot = page.locator(dt("tetsuko-title-cat"));
    const center = await mascot.boundingBox();
    await mascot.press("ArrowLeft");
    assert((await mascot.boundingBox()).x < center.x, "動きを減らす設定でも左右キーで移動できる");
    assert.equal(await mascot.getAttribute("data-walking"), null);
    assert.equal(await screen.getAttribute("data-intro"), "");
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".tetsuko-time > .tt-logo")).opacity), "1", "The title plate is there at once");
    assert.equal(await hudVisibility(page), "hidden");
    await startTetsuko(page);
    await page.locator(dt("tetsuko-more")).tap();
    const decor = page.locator(dt("tetsuko-decor"));
    const badge = decor.locator(".tt-new");
    assert.equal(await badge.innerText(), "新");
    const box = await decor.boundingBox(), mark = await badge.boundingBox();
    assert(box && mark && mark.x >= box.x && mark.y >= box.y &&
      mark.x + mark.width <= box.x + box.width && mark.y + mark.height <= box.y + box.height, "新 stays inside the decor button");
    await page.locator(dt("tetsuko-time-back")).click();
    await page.locator(dt("tetsuko-quit-confirm")).click();
    await page.waitForFunction(() => !document.querySelector('[data-test="tetsuko-time-screen"]'), null, { timeout: 30000 });
  }, { ...portraitPhone, reducedMotion: "reduce" });
  for (const phone of [false, true]) await check(`tetsuko-discover-choose-place-photograph-${phone ? "phone" : "desktop"}`, async page => {
    await seed(page);
    const screen = await openTetsuko(page);
    const get = id => page.locator(dt(`tetsuko-${id}`));
    await startTetsuko(page);
    await get("more").click();
    await expectTools(page, true);
    // 一つの短い遊び: ごきげんを上げる（おやつ・ブラシ・なでる）→ 振る→狙う→前足→写真。撮影の札はしぐさにかかわらず下の道具の列にある。
    const shot = get("photo");
    assert(await shot.isVisible(), "The shutter is visible before playing");
    const initialShot = await shot.boundingBox();
    // 撮らせてくれるのは、ハートが3つある時。来た時は、しぐさ（待っていた）が見えていても、まだ撮れない。
    assert.equal(await shot.getAttribute("data-shy"), "true", "She is camera-shy at first");
    assert(!await shot.evaluate(node => node.classList.contains("ready")));
    const hearts = () => page.evaluate(() => Number(document.querySelector('[data-test="tetsuko-joy"]').dataset.hearts));
    await get("treat").click();
    await get("treat-kibble").click();
    await page.waitForFunction(() => /顔を洗い/.test(document.querySelector('[data-test="tetsuko-caption"]')?.textContent), null, { timeout: 15000 });
    for (const id of ["brush", "brush", "pet", "pet", "pet"]) {
      if (await hearts() >= 3) break;
      await get(id).click();
      await page.waitForTimeout(700);
    }
    assert.equal(await hearts(), 3, "Treat, brush and petting fill her three heart slots");
    // 枠がいっぱいで「とっておき」（すりすり）。落ち着くのを待ってから、じゃらしへ。
    await page.waitForFunction(() => /頭をこすりつけて/.test(document.querySelector('[data-test="tetsuko-caption"]')?.textContent), null, { timeout: 15000 });
    await page.waitForFunction(() => document.querySelector('[data-test="tetsuko-time-screen"]').dataset.peak !== "1", null, { timeout: 15000 });
    await get("play").click();
    await get("play").click();
    await get("play").click();
    await get("note").filter({ hasText: "はじめて前足が出た" }).waitFor();
    await page.waitForFunction(() => document.querySelector('[data-test="tetsuko-photo"]')?.classList.contains("ready"));
    assert.deepEqual(await shot.boundingBox(), initialShot, "The shutter stays in place as the cat moves");
    if (phone) await shot.tap();
    else await page.keyboard.press("p");
    await get("camera").waitFor();
    if (phone) await get("shutter").tap();
    else await page.keyboard.press("p");
    await get("camera-done").click();
    assert(!await shot.evaluate(node => node.classList.contains("ready")), "The same moment does not ask for a photo twice");
    assert.equal(await page.locator(".tt-toast").getAttribute("data-kind"), "photo", "Photo toast confirms the shot");
    // 手帳から次の遊びを選ぶと、てつこのおねだり（吹き出し）がその手がかりになり、もようがえが呼ばれる。
    await get("book").click();
    await get("book-box_peek").click();
    await get("seek").click();
    await page.waitForFunction(() => document.querySelector('[data-test="tetsuko-time-screen"]')?.dataset.wish === "decor", null, { timeout: 25000 });
    assert.equal(await get("wish").isVisible(), true, "Her wish bubble is shown above her head");
    if (phone) {
      const overlapsTools = await get("wish").evaluate(wish => {
        const bubble = wish.getBoundingClientRect();
        return [...wish.closest(".tetsuko-time").querySelectorAll(".tt-tools button")].some(button => {
          const tap = button.getBoundingClientRect();
          return bubble.left < tap.right && tap.left < bubble.right && bubble.top < tap.bottom && tap.top < bubble.bottom;
        });
      });
      assert.equal(overlapsTools, false, "The enlarged buttons do not cover the wish bubble");
    }
    assert(await get("decor").evaluate(node => node.classList.contains("asked")), "The tool that answers her wish is marked");
    await get("decor").click();
    await get("item-box").click();
    await get("slot-floor").click();
    const before = await get("cat").getAttribute("data-inside");
    await page.waitForTimeout(4500);
    assert.equal(await get("cat").getAttribute("data-inside"), before, "猫は配置中に勝手に箱へ入らない");
    await get("panel-close").click();
    await page.waitForFunction(() => document.querySelector('[data-test="tetsuko-cat"]')?.dataset.inside === "box", null, { timeout: 14000 });
    assert.match(await get("caption").textContent(), /顔だけ/);
    assert.equal(await screen.getAttribute("data-wish"), "", "Putting the box out answered her wish");
    await get("photo").click();
    await get("shutter").click();
    await get("camera-done").click();
    // 説明中・手帳中の遅延した捕獲や自律行動が、写真や状態をすり替えない。
    await get("help").click();
    const caption = await get("caption").textContent();
    await page.waitForTimeout(4200);
    assert.equal(await get("caption").textContent(), caption);
    await page.keyboard.press("Escape");
    // ごきげんのハートが画面内。縦画面の表示下限は既存の phoneSizes でも確認する。
    const bounds = await get("joy").boundingBox();
    const viewport = page.viewportSize();
    assert(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= viewport.width + 1 && bounds.y + bounds.height <= viewport.height + 1);
    if (phone) {
      const sizes = await page.evaluate(phoneSizes);
      for (const text of sizes.texts) assert(text.px >= 11, `${text.text}: ${text.px}px`);
      for (const tap of sizes.taps) assert(tap.w >= 38 && tap.h >= 38, `${tap.name} is at least 38px on the phone (${tap.w.toFixed(1)}×${tap.h.toFixed(1)})`);
    }
    await get("time-back").click();
    await get("quit-confirm").click();
    await page.waitForFunction(() => !document.querySelector('[data-test="tetsuko-time-screen"]'), null, { timeout: 30000 });
    const record = await page.evaluate(() => window.__remake.state.flags._tetsuko_time);
    assert(record.found.includes("first_paw") && record.found.includes("box_peek"));
    assert(record.album.some(entry => entry.moment === "first_paw"));
    assert(record.album.some(entry => entry.moment === "box_peek"));
    assert.equal(record.props.floor, "box");
  }, phone ? { ...portraitPhone, viewport: { width: 320, height: 568 }, reducedMotion: "reduce" }
    : { ...portraitPhone, viewport: { width: 640, height: 1080 }, isMobile: false, hasTouch: false });

});
