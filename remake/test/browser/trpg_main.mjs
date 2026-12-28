import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { suite, storageSnapshot, assertFits, baseURL, pickMapPin } from "./support.mjs";
import { rollTrpgCheck, startTrpgStory, turnToTrpgBook, revealTrpgSpot } from "./trpg_start.mjs";

const book = name => JSON.parse(fs.readFileSync(new URL("../../../data/dialogue/" + name + ".json", import.meta.url), "utf8"));
const ordinary = book("trpg_ordinary"), shark = book("trpg_shark");
const club = book("trpg_club").branches;
const tsumugiRecruitment = [...club.tsumugi, ...club.exchange_tsumugi];

// 本をめくって選ぶ（TRP11）: 開いた本の見開きに1冊だけ出す。画面そのものは下へ送らず、開いている本の絵・題・押す所が、本の中に全部見えている。
// 絵と顔を読み込むのは、開いた見開きのぶんだけ（以前は9冊ぶんを一度に描いていた）。
// 部員の予定と試遊の勧誘は、上の「仲間」を開いて確かめる。
async function assertBookSpread(page) {
  await page.locator('[data-test="trpg-book-spread"]:not([data-turn])').waitFor();
  const shelf = await page.evaluate(() => {
    const root = document.querySelector(".trpg-campaign"), side = root.querySelector(".trpg-campaign-side"), book = root.querySelector('[data-test="trpg-book-spread"]');
    const stage = (document.querySelector("#stage") || document.documentElement).getBoundingClientRect(), frame = book.getBoundingClientRect();
    const inside = n => { const r = n.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.top >= frame.top - 1 && r.bottom <= frame.bottom + 1 && r.left >= frame.left - 1 && r.right <= frame.right + 1 && r.bottom <= stage.bottom + 1; };
    const cards = [...book.querySelectorAll(".trpg-campaign-book")], open = cards.filter(card => !card.hidden);
    const copy = open[0]?.querySelector(".trpg-campaign-book-copy"), art = open[0]?.querySelector(".trpg-campaign-book-art"), title = copy?.querySelector("h2");
    const k = stage.width / (document.querySelector("#stage")?.offsetWidth || stage.width);
    return { view: root.dataset.view, root: [root.clientHeight, root.scrollHeight], side: [side.clientHeight, side.scrollHeight],
      cards: cards.length, open: open.map(card => card.dataset.test), page: book.dataset.page,
      // 本は舞台の中。絵・題・説明とボタンは上から順番に出る
      book: frame.top >= stage.top - 1 && frame.bottom <= stage.bottom + 1 && frame.right <= stage.right + 1,
      art: art && inside(art) && art.getBoundingClientRect().bottom <= title.getBoundingClientRect().top + 1,
      copy: title && inside(title) && title.scrollHeight <= title.clientHeight + 1 && frame.height > frame.width,
      cut: copy ? [...copy.children].filter(node => getComputedStyle(node).display !== "none" && !inside(node)).map(node => node.className || node.tagName) : ["no open book"],
      buttons: open.flatMap(card => [...card.querySelectorAll("button")]).filter(node => !inside(node)).map(node => node.dataset.test),
      smallTargets: [...root.querySelectorAll(".trpg-campaign-meta > button, .trpg-members > summary, .trpg-campaign-side button, .trpg-page-turn:enabled, .trpg-campaign-book:not([hidden]) button")]
        .filter(node => { const r = node.getBoundingClientRect(); return Math.min(r.width, r.height) < 43.9; }).map(node => node.dataset.test),
      // 読む字は実寸 12px 以上（題は 16px 以上）
      title: copy ? parseFloat(getComputedStyle(copy.querySelector("h2")).fontSize) * k : 0,
      small: copy ? Math.min(...[...copy.querySelectorAll("p, small, strong, button")].filter(node => node.getClientRects().length && node.clientWidth > 2).map(node => parseFloat(getComputedStyle(node).fontSize) * k)) : 0,
      // 絵を作るのは、開いた見開きだけ（まだ開いていない本の絵は読み込まない）。未解放の本は錠の絵で、場面の絵を持たない
      artLoaded: cards.filter(card => card.querySelector(".trpg-campaign-book-art :is(img, .trpg-scene-fallback)")).map(card => card.dataset.test),
      openArt: !!open[0] && (open[0].dataset.locked === "true") !== !!open[0].querySelector(".trpg-campaign-book-art :is(img, .trpg-scene-fallback)"),
      tabs: book.querySelectorAll(".trpg-book-tab").length, current: book.querySelectorAll('.trpg-book-tab[aria-current="true"]').length };
  });
  assert.equal(shelf.view, "shelf");
  assert(shelf.root[1] <= shelf.root[0] + 1, "The shelf screen does not scroll " + JSON.stringify(shelf));
  assert.equal(shelf.open.length, 1, "One book is open at a time " + JSON.stringify(shelf));
  assert.deepEqual([shelf.tabs, shelf.current], [shelf.cards, 1], "Every book has a tab and one tab is the open book " + JSON.stringify(shelf));
  assert(shelf.book && shelf.art && shelf.copy, "The open book, its picture and its text are in view " + JSON.stringify(shelf));
  assert.deepEqual([shelf.cut, shelf.buttons], [[], []], "The open page and its buttons are whole " + JSON.stringify(shelf));
  assert.deepEqual(shelf.smallTargets, [], "Cafe actions need 44px touch targets");
  assert(shelf.title >= 16 && shelf.small >= 12, "The open page is readable " + JSON.stringify(shelf));
  assert(shelf.openArt && (shelf.cards < 3 || shelf.artLoaded.length < shelf.cards), "The open page has its picture and unopened pages have not loaded theirs " + JSON.stringify(shelf));
  assert(shelf.side[1] <= shelf.side[0] + 1, "The members, the rank and the gear are in view without scrolling " + JSON.stringify(shelf));
  return shelf;
}
// 本の中の操作は、その本の頁を開いてから押す・確かめる。
const bookTabs = page => page.locator(".trpg-book-tab").evaluateAll(nodes => nodes.map(node => node.dataset.test.slice("trpg-tab-".length)));
// 仲間を開いたら、名簿の中を送れる。本は1冊ずつめくって、各操作へ実際に到達できることを調べる。
async function assertShelfControls(page) {
  const fits = async control => {
    await control.scrollIntoViewIfNeeded();
    const id = await control.getAttribute("data-test");
    await assertFits(page, `[data-test="${id}"]`);
  };
  const members = page.locator(".trpg-members");
  if (await members.count()) {
    if (!await members.evaluate(node => node.open)) await hit(page, "trpg-members");
    for (const control of await members.locator("button").all()) await fits(control);
    await hit(page, "trpg-members");
  }
  assert.equal(await page.locator(".trpg-book-tab:visible").count(), 0, "The page arrows replace the numbered tabs");
  for (const control of await page.locator(".trpg-campaign button:not(.trpg-book-tab)").all()) {
    if (!await control.evaluate(node => !!node.closest(".trpg-campaign-book, .trpg-members"))) await fits(control);
  }
  if (!await page.locator(".trpg-book-tab").count()) return; // 本を出さない場面（部の提案・昼の試遊の途中・卓を終えた後）
  const opened = await page.locator(".trpg-book-tab[aria-current]").getAttribute("data-test");
  for (const id of await bookTabs(page)) {
    await turnToTrpgBook(page, "trpg-book-" + id);
    for (const control of await page.locator(`[data-test="trpg-book-${id}"] button`).all()) await fits(control);
  }
  await turnToTrpgBook(page, "trpg-book-" + opened.slice("trpg-tab-".length));
}
const button = (page, id) => page.locator('[data-test="' + id + '"]');
async function hit(page, id) {
  await turnToTrpgBook(page, id);
  if (id.startsWith("trpg-spot-")) await revealTrpgSpot(page, `[data-test="${id}"]`);
  if (id.startsWith("trpg-demo-meet-") && !await page.locator(".trpg-members").evaluate(node => node.open)) {
    await hit(page, "trpg-members");
  }
  const target = button(page, id);
  if (await page.evaluate(() => matchMedia("(pointer:coarse)").matches)) await target.tap(); else await target.click();
}
// 本の中の操作が画面に出るまで待つ（本棚へ戻った直後など）。違う頁なら、その本までめくる。
async function shown(page, id) {
  await button(page, id).waitFor({ state: "attached" });
  await turnToTrpgBook(page, id);
  await button(page, id).waitFor();
}
// 卓の会話は「≫」でもすべてリプレイに記録される。各場面の選択と判定は順に操作する。
async function lines(page) {
  for (let i = 0; i < 35 && await button(page, "trpg-next").isVisible(); i++) {
    await hit(page, await button(page, "trpg-skip").isVisible() ? "trpg-skip" : "trpg-next");
  }
}

// New scenes: two questions for the story's character after the first roll, a twist after the guess.
async function interviewStep(page) {
  const snap = () => page.evaluate(() => window.__trpg?.snapshot?.() ?? null);
  if ((await snap())?.phase !== "interview" && !(await page.locator('[data-test="trpg-interview-done"], [data-test^="trpg-topic-"]').count())) return;
  for (let n = 0; n < 2; n++) {
    const topic = page.locator('[data-test^="trpg-topic-"]:not([disabled]):not(.selected)').first();
    if (!await topic.count()) break;
    if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await topic.tap(); else await topic.click();
    await lines(page);
  }
  const done = page.locator('[data-test="trpg-interview-done"]');
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await done.tap(); else await done.click();
}
async function twistStep(page) {
  const option = page.locator('[data-test^="trpg-plan-tactic-"]').first();
  if (!await option.count()) return;
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  if (touch) await option.tap(); else await option.click();
  const open = page.locator('[data-test="trpg-twist-open"]');
  if (touch) await open.tap(); else await open.click();
  const card = page.locator('[data-test^="trpg-approach-"]').first();
  if (touch) await card.tap(); else await card.click();
  await lines(page);
  await rollTrpgCheck(page); // 振り直せる出目は、劇場の中の「振り直す？」で「このまま続ける」
  const settle = page.locator('[data-test="trpg-settle"]');
  if (touch) await settle.tap(); else await settle.click();
  await lines(page);
}
async function declare(page) {
  const card = page.locator('[data-test^="trpg-approach-"]').first();
  if (await card.count() && await card.isVisible()) { await card.click(); await lines(page); }
}
// 振って結果の窓へ。スキル（助力・振り直し）は劇場の中で選ぶので、ここでは「使わずに振る」「このまま続ける」で進む（rollTrpgCheck）
async function roll(page) { await declare(page); await rollTrpgCheck(page); await hit(page, "trpg-settle"); await lines(page); }
async function prepare(page, options = {}) {
  await page.evaluate(async options => {
    const core = await import("./js/core/state.js"), s = core.newGame();
    const { club = true, ...settings } = options;
    Object.assign(s, { chapter: 2, phase: "daily", day: 3, slot: 1, money: 3000, stamina: 52 }, settings);
    for (const id of ["hiyori", "samechan", "tsumugi", "adam"]) {
      s.met[id] = true; s.affinity[id] = 66; s.flags[`_trpg_topic_${id}`] = true;
    }
    if (club) s.trpg.club = { founded: { chapter: 2, day: 1 }, members: Object.fromEntries(
      ["hiyori", "samechan", "tsumugi", "adam"].map(id => [id, { chapter: 2, day: 2 }])) };
    s.flags._kuraudo_trpg_introduced = true; s.flags._shishark_opened = true; s.flags._qa_preserved = true; s.flavorStock.double_apple = 37; s.reel.count = 3;
    core.config.textSpeed = 4; core.config.bgmVolume = 0; core.saveConfig(); core.saveToSlot("suien_remake_slot1");
    localStorage.setItem("qa_unrelated", "keep"); sessionStorage.setItem("qa_unrelated", "keep");
  }, options);
}
// 初めての来店（VAR02）: 店に入ってサイが名乗るまで → 登場カットイン → 店の案内。部活の提案の一行目か、本棚の手前まで読み進める。
// 実際の入店経路を検査するため、既読フラグを立てて省略しない。
async function advanceSaiIntro(page) {
  if (await page.evaluate(() => __remake.state.flags._intro_sai)) return;
  await page.evaluate(async () => {
    const { hooks } = await import("./js/vn/engine.js");
    const visit = window.__saiVisit = { ids: [], speakers: [], previous: hooks.onLine };
    hooks.onLine = (id, line) => { visit.ids.push(id); visit.speakers.push(line.speaker || ""); visit.previous?.(id, line); };
  });
  const deadline = Date.now() + 45000;
  let cutin = false;
  for (;;) {
    assert(Date.now() < deadline, "サイの初めての来店の場面を読み終えられない");
    const now = await page.evaluate(async () => ({
      playing: (await import("./js/vn/engine.js")).isPlaying(), last: __saiVisit.ids.at(-1),
      cutin: !!document.querySelector('[data-test="vt-cutin"][data-char="sai"]:not([hidden])')?.checkVisibility(),
      shelf: !!document.querySelector('[data-test="trpg-campaign-notice"], [data-test="trpg-campaign-retry"]'),
    }));
    cutin ||= now.cutin;
    if (now.last === "trpg_club_founding" || now.shelf) break;
    // VN 開始から 320ms は入力が無視される。カットインの間は押さない。
    if (now.playing && !now.cutin) await button(page, "vt-a").click({ timeout: 1000 }).catch(() => {});
    await page.waitForTimeout(200);
  }
  const visit = await page.evaluate(async () => {
    const { hooks } = await import("./js/vn/engine.js");
    hooks.onLine = __saiVisit.previous;
    return { ids: [...new Set(__saiVisit.ids)], speakers: [...new Set(__saiVisit.speakers)], introduced: !!__remake.state.flags._intro_sai };
  });
  assert(cutin && visit.introduced, "サイの登場カットインが出て、既読になる");
  assert.match(visit.ids[0], /^trpg_cafe_first_visit_(day|night)$/);
  assert(visit.ids.includes("trpg_cafe_first_visit_after") && visit.speakers.includes("sai"), "名乗った後に店の案内を読む");
}
// 本編の設立は本棚の操作ではなく、入店時の通常会話で最後まで読む。
async function finishClubFounding(page, choice = 0) {
  await page.evaluate(async choice => {
    const { vnTest } = await import("./js/vn/engine.js");
    vnTest.choose = () => choice; vnTest.turbo = true;
    const auto = document.querySelector('[data-test="vt-chip-vn-auto"]');
    if (auto?.getAttribute("aria-pressed") !== "true") auto?.click();
  }, choice);
  await button(page, "trpg-book-spread").waitFor();
  await page.evaluate(async () => { const { vnTest } = await import("./js/vn/engine.js"); vnTest.turbo = false; vnTest.choose = null;
    const auto = document.querySelector('[data-test="vt-chip-vn-auto"]');
    if (auto?.getAttribute("aria-pressed") === "true") auto.click();
  });
}
async function open(page, { nightBusy = false } = {}) {
  await page.evaluate(async nightBusy => {
    const { openTrpgBar } = await import("./js/daily/trpg.js");
    window.__trpgBarResult = null;
    openTrpgBar({ nightBusy: () => nightBusy }).then(result => { window.__trpgBarResult = result; });
  }, nightBusy);
  await advanceSaiIntro(page);
  await button(page, "trpg-book-spread").waitFor();
}
async function snapshot(page) { return page.evaluate(() => structuredClone(__remake.state)); }
async function readTutorial(page, practice = "skip") {
  const guide = button(page, "activity-tutorial");
  await guide.waitFor();
  assert.match(await guide.getAttribute("aria-label"), /六角サイ/);
  assert(await button(page, "trpg-start").evaluate(n => !!n.closest("[inert]")), "The cover waits for the shopkeeper");
  const door = button(page, "trpg-practice");
  if (practice === "skip") {
    await hit(page, "activity-tutorial-skip");
    await guide.waitFor({ state: "detached" });
    assert.equal(await door.count(), 0, "Skipping the guide returns directly to the cover");
  } else {
    while (await button(page, "activity-tutorial-next").isVisible()) await hit(page, "activity-tutorial-next");
    await hit(page, "activity-tutorial-go");
    await guide.waitFor({ state: "detached" });
    await door.waitFor();
    assert.match(await door.innerText(), /鍵のかかった扉/);
    if (practice === "exit") {
      await hit(page, "trpg-practice-exit");
    } else {
      await hit(page, "trpg-practice-" + practice);
      await hit(page, "trpg-practice-roll");
      await button(page, "trpg-practice-result").waitFor();
      await hit(page, "trpg-practice-close");
    }
    await door.waitFor({ state: "detached" });
  }
  await button(page, "trpg-start").waitFor();
  assert.equal(await page.locator(".trpg-root").getAttribute("data-phase"), "cover");
}
async function openTable(page, id) {
  const firstTime = !(await snapshot(page)).flags._trpg_tutorial_seen;
  await hit(page, "trpg-play-" + id);
  await page.locator('#stage[data-portrait-scene="trpg"] .trpg-root.trpg-cinematic').waitFor();
  if (firstTime) await readTutorial(page);
}
async function play(page, id, { expectTutorial = false } = {}) {
  if (expectTutorial) assert(!(await snapshot(page)).flags._trpg_tutorial_seen);
  await openTable(page, id);
  await lines(page); await startTrpgStory(page); await lines(page); await roll(page);
  const shark = id === "shark-last-order";
  await interviewStep(page);
  for (const spot of shark ? ["radio", "leaves", "fan"] : ["menu", "window", "bag"]) { await hit(page, "trpg-spot-" + spot); await lines(page); }
  await hit(page, "trpg-interpret"); await hit(page, "trpg-hypothesis-" + (shark ? "scent" : "quiet")); await lines(page);
  await twistStep(page);
  for (const [field, value] of shark ? [["tool", "citrus"], ["route", "pier"]] : [["aroma", "tea"], ["seat", "window"]]) await hit(page, "trpg-plan-" + field + "-" + value);
  await hit(page, "trpg-prepare-open"); await roll(page);
  await hit(page, "trpg-plan-" + (shark ? "finale-lure" : "approach-quiet")); await hit(page, "trpg-serve-open"); await roll(page);
  await button(page, "trpg-ending-title").waitFor();
}
const desktop = { viewport: { width: 390, height: 844 }, reducedMotion: "reduce" };
const phone = { ...desktop, isMobile: true, hasTouch: true };
const compact = { ...phone, viewport: { width: 320, height: 568 } };
await suite("trpg-main", async run => {
  const check = (label, body, options = phone) => run(label, body, options);
  await check("low-affinity-topic-before-invite", async page => {
    await prepare(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      delete state.flags._trpg_topic_hiyori; state.affinity.hiyori = 0;
      delete state.trpg.club.members.hiyori;
      const { maybeRecruitTrpgMember } = await import("./js/daily/trpg.js");
      window.__topicRecruit = null;
      maybeRecruitTrpgMember("hiyori").then(result => { window.__topicRecruit = result; });
    });
    await button(page, "trpg-topic-hear").waitFor();
    assert.equal(await button(page, "trpg-recruit-invite").count(), 0);
    await hit(page, "trpg-topic-hear");
    assert((await snapshot(page)).flags._trpg_topic_hiyori);
    await hit(page, "trpg-recruit-invite");
    await hit(page, "trpg-recruit-next"); await hit(page, "trpg-recruit-next");
    await page.waitForFunction(() => window.__topicRecruit === true);
    assert((await snapshot(page)).trpg.club.members.hiyori);
  });
  await check("zero-members-regular-table", async page => {
    await prepare(page);
    await page.evaluate(() => { __remake.state.trpg.club.members = {}; });
    const books = new Set(await page.evaluate(async () => (await (await fetch("../data/trpg_catalog.json")).json()).scenarios.map(b => b.file)));
    const scripts = new Set(), costumes = new Set();
    page.on("request", req => {
      const path = new URL(req.url()).pathname;
      const file = path.split("/data/")[1];
      if (books.has(file)) scripts.add(file);
      if (path.includes("/trpg/costumes/") && path.endsWith(".webp")) costumes.add(path);
    });
    await open(page);
    assert.deepEqual((await snapshot(page)).trpg.club.members, {});
    assert.equal(await button(page, "trpg-book-regular-harbor").getAttribute("data-locked"), "false");
    await hit(page, "trpg-buy-regular-harbor");
    assert(await button(page, "trpg-play-regular-harbor").isEnabled());
    assert.equal(scripts.size, 0, "Browsing and buying need only the shelf index");
    assert.equal(costumes.size, 0, "The shelf does not download costumes for owned books");
    await play(page, "regular-harbor", { expectTutorial: true });
    assert.deepEqual([...scripts], ["dialogue/trpg_regular_harbor.json"]);
    const done = await snapshot(page);
    assert(done.trpg.cleared["regular-harbor"]);
    assert.deepEqual(new Set(done.trpg.cleared["regular-harbor"].participants), new Set(["sai", "hajime", "regulara", "regularb"]));
    assert.deepEqual(done.trpg.club.members, {});
  });
  // サイの練習は本編の卓とは独立。やり直しても、途中でやめても夜の枠やしおりを使わない。
  await check("practice-auto-and-manual-replay", async page => {
    await prepare(page);
    await open(page);
    await hit(page, "trpg-buy-ordinary-cup");
    await hit(page, "trpg-play-ordinary-cup");
    await button(page, "activity-tutorial").waitFor();
    const before = await snapshot(page), saved = await storageSnapshot(page);
    assert(!before.flags._trpg_tutorial_seen);
    for (const [i, choice] of ["eye", "exit", "talk", "skip"].entries()) {
      if (i > 0) await hit(page, "trpg-tutorial");
      await readTutorial(page, choice);
      assert.deepEqual(await snapshot(page), before, choice + ": the practice leaves campaign progress intact");
      assert.deepEqual(await storageSnapshot(page), saved, choice + ": the practice does not write a save or bookmark");
    }
    await startTrpgStory(page);
    await button(page, "trpg-next").waitFor();
  }, compact);
  await check("purchased-picture-book-reread", async page => {
    await prepare(page, { slot: 0 });
    await page.evaluate(() => { __remake.state.flags._intro_sai = true; });
    await open(page);
    await shown(page, "trpg-buy-ordinary-cup");
    const reread = button(page, "trpg-picturebook-ordinary-cup");
    assert.equal(await reread.count(), 0, "a stocked book must be purchased before rereading");
    await hit(page, "trpg-buy-ordinary-cup");
    assert(await button(page, "trpg-play-ordinary-cup").isDisabled(), "the group cannot play a table during the day");
    assert(await reread.isEnabled(), "the owned book can be read without a table");
    await assertBookSpread(page);
    const before = await snapshot(page), beforeStorage = await storageSnapshot(page);
    await hit(page, "trpg-picturebook-ordinary-cup");
    const overlay = button(page, "trpg-picturebook");
    await overlay.locator('[data-test="trpg-picturebook-next"]:enabled').waitFor();
    assert.equal(await button(page, "trpg-picturebook-number").textContent(), "1/4");
    await hit(page, "trpg-picturebook-close");
    await overlay.waitFor({ state: "detached" });
    assert.deepEqual(await snapshot(page), before);
    assert.deepEqual(await storageSnapshot(page), beforeStorage);
    assert.equal(await button(page, "trpg-start").count(), 0);
  }, compact);
  await check("nine-books-and-sai-finale", async page => {
    await prepare(page);
    const catalog = JSON.parse(fs.readFileSync(new URL("../../../data/trpg_catalog.json", import.meta.url), "utf8"));
    const finale = catalog.scenarios.find(b => b.finale);
    const memories = Object.fromEntries(catalog.scenarios.filter(b => b.member).map(b => {
      const story = book(b.file.split("/").at(-1).replace(/\.json$/, ""));
      const ending = Object.keys(story.endings)[0];
      return [b.id, { chapter: 2, day: 2, participants: ["hajime", b.member], gm: story.cast[0].id,
        ending, endingTitle: story.endings[ending].title }];
    }));
    const last = finale.clearRequires.at(-1);
    await page.evaluate(({ memories, last }) => {
      __remake.state.trpg.cleared = structuredClone(memories);
      delete __remake.state.trpg.cleared[last];
    }, { memories, last });
    await open(page);
    assert.equal(await page.locator(".trpg-campaign-book").count(), 9);
    await assertBookSpread(page); // 遊び終えた本・未解放の本を含む9冊を、1冊ずつ見開きで
    assert.match(await button(page, "trpg-book-" + finale.id).innerText(), /5／6/);
    assert.equal(await button(page, "trpg-buy-" + finale.id).count(), 0);
    await hit(page, "trpg-campaign-close");
    await page.evaluate(({ memories, last }) => { __remake.state.trpg.cleared[last] = memories[last]; }, { memories, last });
    await open(page);
    await hit(page, "trpg-buy-" + finale.id);
    assert(await button(page, "trpg-play-" + finale.id).isEnabled());
    await openTable(page, finale.id);
    await lines(page);
    assert.match(await page.locator(".trpg-table-person").first().textContent(), /六角サイ/);
  }, phone);
  for (const [label, options, choice, reply] of [
    ["club-recruit-pc", desktop,
      "time", "ええ お仕事が片づいた夜なら こちらの準備も手伝ってくださるんですね"],
    ["club-recruit-touch", compact,
      "people", "ああ まずはお一人 そこから手伝ってくださるんですね"],
  ]) await check(label, async page => {
    await prepare(page, { club: false }); const before = await storageSnapshot(page);
    await page.goto(new URL("trpg-campaign-preview.html", baseURL).href);
    await button(page, "trpg-club-choice-time").waitFor();
    assert.equal(await button(page, "trpg-club-choice-people").count(), 1);
    assert.equal(await button(page, "trpg-buy-shark-last-order").count(), 0);
    await assertShelfControls(page);
    await savePortrait(page, { path: (process.env.ARTIFACT_DIR || ".codex/artifacts/trpg") + "/trpg-club-proposal-" + label + ".png" });
    await hit(page, "trpg-club-choice-" + choice);
    const founded = await button(page, "trpg-club-founded").textContent();
    assert(founded.includes("「" + reply + "」"), founded);
    assert.equal(await button(page, "trpg-buy-shark-last-order").count(), 0, "MAX alone must not stock a book");
    const locked = button(page, "trpg-book-shark-last-order");
    assert.equal(await locked.getAttribute("data-locked"), "true");
    assert.equal(await locked.locator("h2").textContent(), "？？？？？");
    assert.equal(await button(page, "trpg-play-shark-last-order").count(), 0);
    await savePortrait(page, { path: (process.env.ARTIFACT_DIR || ".codex/artifacts/trpg") + "/trpg-locked-" + label + ".png" });
    await hit(page, "trpg-demo-meet-samechan"); await assertFits(page, ".trpg-club-dialog button");
    await hit(page, "trpg-recruit-later");
    assert.deepEqual(await page.evaluate(() => __trpgCampaignPreview.snapshot().trpg.club.members), {});
    await hit(page, "trpg-demo-meet-samechan"); await hit(page, "trpg-recruit-invite");
    await savePortrait(page, { path: (process.env.ARTIFACT_DIR || ".codex/artifacts/trpg") + "/trpg-club-invite-" + label + ".png" });
    await hit(page, "trpg-recruit-next");
    assert.deepEqual(await page.evaluate(() => __trpgCampaignPreview.snapshot().trpg.club.members), {}, "Read the whole acceptance first");
    await hit(page, "trpg-recruit-next"); await shown(page, "trpg-buy-shark-last-order");
    assert.equal(await locked.getAttribute("data-locked"), "false");
    assert.notEqual(await locked.locator("h2").textContent(), "？？？？？");
    assert.equal(await button(page, "trpg-demo-meet-samechan").count(), 0);
    for (const id of ["hiyori", "adam", "tsumugi"]) {
      await hit(page, "trpg-demo-meet-" + id); await hit(page, "trpg-recruit-invite");
      for (const line of id === "tsumugi" ? tsumugiRecruitment : club[id]) {
        assert.equal(await button(page, "trpg-recruit-line").textContent(), line.text);
        if (id === "tsumugi") {
          assert.equal(await page.locator(".trpg-club-conversation small").textContent(), line.speaker === "hajime" ? "はじめ" : "つむぎ");
          if (line.face) {
            const portrait = page.locator(".trpg-club-portrait img");
            await portrait.evaluate(img => img.decode());
            assert((await portrait.getAttribute("src")).endsWith("/chr_tsumugi_" + line.face + ".webp"));
          }
          assert(!await page.evaluate(() => __trpgCampaignPreview.snapshot().trpg.club.members.tsumugi));
          await assertFits(page, ".trpg-club-dialog button");
        }
        await hit(page, "trpg-recruit-next");
      }
    }
    const joined = await page.evaluate(() => __trpgCampaignPreview.snapshot());
    assert.equal(Object.keys(joined.trpg.club.members).length, 4); assert.equal(joined.slot, 1); assert.equal(joined.money, 3000);
    await hit(page, "trpg-buy-shark-last-order"); assert(await button(page, "trpg-play-shark-last-order").isEnabled());
    assert.equal(await button(page, "trpg-person-adam").getAttribute("data-available"), "true");
    await assertShelfControls(page); assert.deepEqual(await storageSnapshot(page), before);
  }, options);
  for (const [label, options, slot, choice] of [
    ["entry-founding-pc-day", desktop, 0, 0],
    ["entry-founding-touch-night", phone, 1, 1],
  ]) await check(label, async page => {
    await prepare(page, { club: false, slot });
    const requests = [];
    page.on("request", req => {
      const path = new URL(req.url()).pathname;
      if (/\/data\/(characters|manifest|dialogue\/samechan|trpg_catalog|dialogue\/trpg_club)\.json$/.test(path)) requests.push(path.split("/data/")[1]);
    });
    const before = await snapshot(page);
    await page.evaluate(async () => { const { openTrpgBar } = await import("./js/daily/trpg.js"); openTrpgBar(); });
    await advanceSaiIntro(page);
    await button(page, "vt-a").waitFor();
    assert.equal(await page.locator(".trpg-campaign").count(), 0, "The shelf waits for the ordinary conversation");
    assert.equal((await snapshot(page)).trpg.club.founded, null);
    // Read the proposal using the same tap/click box as every other daily conversation.
    for (let i = 0; i < 12; i++) {
      // 待ってから見る。先に見ると、待つ間に出た返事の札を、続きを読むつもりの A で決めてしまう（本編が止めるのは出た直後の 0.45 秒だけ）
      await page.waitForTimeout(360);
      if (await button(page, "vt-choice-0").isVisible()) break;
      const box = button(page, "vt-a");
      if (options.hasTouch) await box.tap(); else await box.click();
    }
    await button(page, "vt-choice-0").waitFor();
    assert.match(await button(page, "vt-choice-0").textContent(), /店の仕事/);
    assert.match(await button(page, "vt-choice-1").textContent(), /知り合い/);
    assert.equal((await snapshot(page)).trpg.club.founded, null, "Merely reaching the choice does not found");
    await hit(page, "vt-choice-" + choice);
    assert.equal((await snapshot(page)).trpg.club.founded, null, "The chosen branch must also finish first");
    await finishClubFounding(page, choice);
    const after = await snapshot(page);
    assert.deepEqual(after.trpg.club.founded, { chapter: 2, day: before.day });
    assert.deepEqual(after.trpg.club.members, {});
    assert.equal(after.slot, before.slot); assert.equal(after.money, before.money); assert.equal(after.stamina, before.stamina);
    assert.equal(await button(page, "trpg-club-choice-time").count(), 0, "No founding card remains in the real shelf");
    assert.deepEqual(requests.sort(), ["dialogue/trpg_club.json", "trpg_catalog.json"], "Founding and shelf reuse boot data and the same catalog");
    await hit(page, "trpg-campaign-close");
    await page.evaluate(async () => { const core = await import("./js/core/state.js"); core.load(); });
    assert.deepEqual((await snapshot(page)).trpg.club.founded, after.trpg.club.founded);
    await open(page);
    assert.equal(await page.locator("#vn.active").count(), 0, "Founded saves do not repeat the visit event");
    await hit(page, "trpg-campaign-close");
  }, options);
  await check("entry-founding-cancel-and-retry", async page => {
    await prepare(page, { club: false });
    await page.evaluate(async () => {
      __remake.state.flags._intro_sai = true;
      const { openTrpgBar } = await import("./js/daily/trpg.js");
      window.__trpgBarResult = null;
      openTrpgBar().then(result => { window.__trpgBarResult = result; });
    });
    await button(page, "vt-a").waitFor();
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await page.waitForFunction(() => window.__trpgBarResult !== null);
    assert.equal((await snapshot(page)).trpg.club.founded, null);
    assert.equal(await page.locator(".trpg-campaign").count(), 0);
    await page.evaluate(async () => { const { openTrpgBar } = await import("./js/daily/trpg.js"); openTrpgBar(); });
    await finishClubFounding(page);
    assert((await snapshot(page)).trpg.club.founded);
    await hit(page, "trpg-campaign-close");
  });
  await check("actual-visits-recruit-and-save-members", async page => {
    await prepare(page, { club: false, money: 30000 });
    await page.evaluate(async () => {
      const { openTrpgBar } = await import("./js/daily/trpg.js"); openTrpgBar();
    });
    await advanceSaiIntro(page);
    await finishClubFounding(page, 1); await hit(page, "trpg-campaign-close");
    assert.equal(await button(page, "trpg-demo-meet-samechan").count(), 0, "Real bar has no remote recruitment");
    await page.evaluate(async () => {
      const { vnTest } = await import("./js/vn/engine.js"); vnTest.turbo = true;
      const { visitChar } = await import("./js/daily/spots.js");
      window.__visit = null; visitChar("adam").then(() => { window.__visit = true; });
    });
    await button(page, "trpg-recruit-invite").waitFor(); await hit(page, "trpg-recruit-invite");
    assert((await button(page, "trpg-recruit-line").textContent()).includes("俺"));
    await hit(page, "trpg-recruit-next"); await hit(page, "trpg-recruit-next");
    await page.waitForFunction(() => __visit); assert((await snapshot(page)).trpg.club.members.adam);
    await page.evaluate(async () => {
      const { visitSamechan } = await import("./js/daily/samechan.js");
      window.__visit = null; visitSamechan({ id: "shishark", cost: 3000 }).then(result => { window.__visit = result; });
    });
    await hit(page, "trpg-recruit-invite"); await hit(page, "trpg-recruit-next"); await hit(page, "trpg-recruit-next");
    await page.waitForFunction(() => __visit);
    for (const id of ["tsumugi", "hiyori"]) {
      await page.evaluate(async id => {
        window.__visit = null;
        if (id === "hiyori") {
          await (await import("./js/core/data.js")).loadDeferredDialogues();
          const { playHiyoriHangout } = await import("./js/daily/hiyori.js");
          playHiyoriHangout().then(result => { window.__visit = result; });
        } else {
          const { visitChar } = await import("./js/daily/spots.js");
          visitChar(id).then(() => { window.__visit = true; });
        }
      }, id);
      if (id === "tsumugi") {
        await button(page, "trpg-recruit-invite").waitFor();
        await page.evaluate(async () => { (await import("./js/vn/engine.js")).vnTest.turbo = false; });
        await hit(page, "trpg-recruit-invite");
        for (const [index, line] of tsumugiRecruitment.entries()) {
          await page.waitForFunction(text => document.querySelector('[data-test="vt-text"]')?.textContent.replace(/\s/g, "") === text,
            line.text.replace(/\s/g, ""));
          assert.equal(await page.locator(".vt-name b").textContent(), line.speaker === "hajime" ? "はじめ" : "つむぎ");
          assert(!await page.evaluate(() => __remake.state.trpg.club.members.tsumugi), "入部するのは最後の返事を読んでから");
          if (index === 0) await page.waitForTimeout(360); // VN開始直後の連打防止
          await hit(page, "vt-a");
        }
        await page.evaluate(async () => { (await import("./js/vn/engine.js")).vnTest.turbo = true; });
      } else {
        await hit(page, "trpg-recruit-invite"); await hit(page, "trpg-recruit-next"); await hit(page, "trpg-recruit-next");
      }
      await page.waitForFunction(() => __visit);
    }
    await page.evaluate(async () => { const core = await import("./js/core/state.js"); core.save(); core.load(); });
    const loaded = await snapshot(page); assert(loaded.trpg.club.members.samechan); assert(loaded.trpg.club.members.adam);
    assert(loaded.trpg.club.members.hiyori); assert(loaded.trpg.club.members.tsumugi);
    await open(page); await hit(page, "trpg-buy-shark-last-order");
    assert(await button(page, "trpg-play-shark-last-order").isEnabled());
  });
  await check("cancelled-recruitment-and-replaced-save-do-not-join", async page => {
    await prepare(page, { club: false });
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"); core.state.trpg.club.founded = { chapter: 2, day: 3 };
      const { maybeRecruitTrpgMember } = await import("./js/daily/trpg.js");
      window.__recruit = null; maybeRecruitTrpgMember("hiyori").then(result => { window.__recruit = result; });
    });
    await hit(page, "trpg-recruit-invite"); await page.keyboard.press("Escape");
    await page.waitForFunction(() => __recruit === false); assert.deepEqual((await snapshot(page)).trpg.club.members, {});
    // A later visit may offer again. Replacing the active save aborts the pending conversation.
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"); core.state.slot = 0;
      const { maybeRecruitTrpgMember } = await import("./js/daily/trpg.js");
      window.__recruit = null; maybeRecruitTrpgMember("hiyori").then(result => { window.__recruit = result; });
    });
    await hit(page, "trpg-recruit-invite");
    await page.evaluate(async () => { const core = await import("./js/core/state.js"); core.newGame(); });
    await page.waitForFunction(() => __recruit === false);
    assert.equal(await page.locator(".trpg-club-dialog").count(), 0); assert.deepEqual((await snapshot(page)).trpg.club.members, {});
  });
  await check("tsumugi-recruitment-interrupted-during-vn", async page => {
    await prepare(page);
    await page.evaluate(async () => {
      const { maybeRecruitTrpgMember } = await import("./js/daily/trpg.js");
      delete __remake.state.trpg.club.members.tsumugi;
      __remake.state.flags._intro_tsumugi = true;
      window.__recruit = null; maybeRecruitTrpgMember("tsumugi").then(result => { window.__recruit = result; });
    });
    await hit(page, "trpg-recruit-invite");
    await button(page, "vt-text").filter({ hasText: tsumugiRecruitment[0].text }).waitFor();
    assert.equal(await page.locator(".trpg-club-dialog").count(), 0);
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await page.waitForFunction(() => __recruit === false);
    assert(!(await snapshot(page)).trpg.club.members.tsumugi);
  }, compact);
  for (const [label, id, options] of [
    ["ordinary-pc", "ordinary-cup", desktop],
    ["shark-touch", "shark-last-order", phone],
  ]) await check(label, async page => {
    // With the choices in play(), these seeds reach the true and bad branches through settled checks.
    const desktop = label === "ordinary-pc";
    const story = desktop ? ordinary : shark, tier = desktop ? "true" : "bad";
    const tierLabel = desktop ? "トゥルーエンド" : "バッドエンド";
    await prepare(page, { seed: desktop ? 11 : 1 }); const baseline = await storageSnapshot(page);
    await open(page); await assertShelfControls(page);
    // TRF13: a new club starts at rank 1 with no growth point yet.
    assert.equal(await button(page, "trpg-club-rank").getAttribute("data-rank"), "1");
    assert.equal(await button(page, "trpg-club-growth").count(), 0);
    await hit(page, "trpg-buy-ordinary-cup"); await hit(page, "trpg-buy-shark-last-order");
    const bought = await snapshot(page); assert.equal(bought.money, 1700); assert.equal(bought.slot, 1);
    assert.equal(bought.stamina, 52); assert.equal(bought.reel.count, 3); assert.equal(bought.flavorStock.double_apple, 37);
    assert(!bought.flags._trpg_tutorial_seen);
    await play(page, id, { expectTutorial: true });
    const ending = await snapshot(page);
    assert.equal(ending.slot, 2); assert(ending.trpg.cleared[id]);
    assert.equal(ending.flags._trpg_tutorial_seen, true, "finishing the first story retires the automatic tutorial");
    assert.equal(ending.trpg.cleared[id].pc.name, id === "ordinary-cup" ? "フィン" : "レン", "the default character is kept in the memory");
    assert(!ending.trpg.cleared[id].participants.some(id => ["naru", "sumi"].includes(id)));
    assert.equal(await button(page, "trpg-replay").count(), 0);
    const storage = await storageSnapshot(page);
    assert.equal(storage.local.suien_remake_slot1, baseline.local.suien_remake_slot1);
    assert.equal(storage.local.qa_unrelated, "keep"); assert.equal(storage.session.qa_unrelated, "keep");
    const savedEnding = JSON.parse(storage.local.suien_remake_save);
    assert.equal(ending.trpg.cleared[id].plays, 1);
    assert.deepEqual(ending.trpg.cleared[id].firstEndingPlays, { [tier]: 1 });
    assert.deepEqual(savedEnding.trpg.cleared[id], ending.trpg.cleared[id], "Progress must save before the replay decision");
    assert.equal(savedEnding.trpg.cleared[id].records, undefined, "No replay is saved before consent");
    await button(page, "trpg-replay-save-question").waitFor();
    assert.match(await button(page, "trpg-replay-save-question").textContent(), /リプレイを保存しますか？.*本編の進行は残ります/s);
    await assertFits(page, '[data-test="trpg-replay-save-yes"], [data-test="trpg-replay-save-no"]');
    for (const choice of ["yes", "no"]) {
      const rect = await button(page, "trpg-replay-save-" + choice).boundingBox();
      assert(rect && rect.height >= 43.9, "Both replay decisions keep a 44px tap target");
    }
    await savePortrait(page, { path: (process.env.ARTIFACT_DIR || ".codex/artifacts/trpg") + "/trpg-replay-choice-" + label + ".png" });
    await hit(page, "trpg-replay-save-yes");
    await button(page, "trpg-replay-save-question").waitFor({ state: "detached" });
    assert.equal(await button(page, "trpg-replay-saved-status").textContent(), "本棚にリプレイを保存しました。");
    assert.equal(await button(page, "trpg-ending-kicker").textContent(), tierLabel);
    assert.equal(await button(page, "trpg-ending-line").textContent(), story.campaign.aftermath[tier]);
    await assertFits(page, '[data-test="trpg-ending-kicker"], [data-test="trpg-ending-line"]');
    await savePortrait(page, { path: (process.env.ARTIFACT_DIR || ".codex/artifacts/trpg") + "/trpg-ending-" + label + ".png" });
    const optedIn = JSON.parse((await storageSnapshot(page)).local.suien_remake_save);
    assert.equal(optedIn.trpg.cleared[id].records.length, 1);
    assert.equal(optedIn.trpg.cleared[id].plays, savedEnding.trpg.cleared[id].plays);
    assert.deepEqual(optedIn.growth, savedEnding.growth, "Replay consent is not a second completion");
    assert.equal(await button(page, "trpg-finish").textContent(), "カフェへ戻る");
    await button(page, "trpg-finish").scrollIntoViewIfNeeded();
    await assertFits(page, '[data-test="trpg-finish"]');
    // TRF13: the ending tells what the night added to the club (a first clear is 2 + 1 ending + 0-3 stars), and the shelf shows it.
    assert.match(await button(page, "trpg-ending-club").textContent(), /部の実績 ＋[3-6]/);
    await hit(page, "trpg-finish");
    await page.getByRole("heading", { name: "今夜の卓を終えました" }).waitFor();
    assert.equal(await page.locator(".trpg-campaign-notice").textContent(), "本棚にリプレイを保存しました。");
    const returned = await snapshot(page);
    const savedReturn = JSON.parse((await storageSnapshot(page)).local.suien_remake_save);
    assert.equal(returned.slot, ending.slot, "Returning to the cafe does not spend another action");
    assert.deepEqual(returned.trpg.cleared[id], optedIn.trpg.cleared[id]);
    assert.deepEqual(savedReturn.trpg.cleared[id], optedIn.trpg.cleared[id]);
    assert(savedEnding.growth.playMastery.trpg, "The completed table records mastery before returning to the cafe");
    assert.deepEqual(savedReturn.growth.playMastery.trpg, savedEnding.growth.playMastery.trpg);
    assert.deepEqual(savedReturn.growth?.rewards, savedEnding.growth?.rewards);
    const [first] = optedIn.trpg.cleared[id].records;
    assert.equal(first.play, 1);
    assert.equal(first.ending, tierLabel + " · " + ending.trpg.cleared[id].endingTitle);
    assert.equal(first.endingLine, story.campaign.aftermath[tier]);
    assert(first.lines.length > 0, "the ending and epilogue are in the save before closing the table");
    assert(first.rolls.length > 0 && first.choices.length > 0);
    const storageBeforeReading = await storageSnapshot(page);
    await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      let writes = 0;
      Storage.prototype.setItem = function (...args) { writes++; return original.apply(this, args); };
      window.__finishShelfWriteCheck = () => { Storage.prototype.setItem = original; return writes; };
    });
    assert.equal(await button(page, "trpg-bookshelf-open").getAttribute("aria-label"), "本棚（過去プレイを再生）");
    await hit(page, "trpg-bookshelf-open");
    const bookshelf = button(page, "trpg-bookshelf"), firstEntry = button(page, "trpg-shelf-run-" + id + "-1");
    assert.equal(await bookshelf.getAttribute("role"), "dialog");
    assert.match(await firstEntry.textContent(), /第1回.*再生/);
    const tierList = button(page, "trpg-shelf-endings-" + id);
    assert.equal(await tierList.locator("li", { hasText: tierLabel }).textContent(), tierLabel + " · 第1回で到達");
    assert.equal(await tierList.locator("li", { hasText: "未記録" }).count(), 2);
    await savePortrait(page, { path: (process.env.ARTIFACT_DIR || ".codex/artifacts/trpg") + "/trpg-ending-records-" + label + ".png" });
    await hit(page, "trpg-shelf-run-" + id + "-1");
    const scene = button(page, "trpg-replay-scene"), progress = button(page, "trpg-replay-progress");
    const pageCount = first.stages.length + 1;
    assert.equal(await progress.textContent(), "場面 1 / " + pageCount);
    assert(await button(page, "trpg-replay-back").isDisabled());
    assert.equal(await scene.locator("li").textContent(), first.rolls[0]);
    await hit(page, "trpg-replay-next");
    assert.equal(await progress.textContent(), "場面 2 / " + pageCount);
    await hit(page, "trpg-replay-back");
    assert.equal(await scene.locator("li").textContent(), first.rolls[0]);
    for (let i = 1; i < pageCount; i++) await hit(page, "trpg-replay-next");
    assert.equal(await progress.textContent(), "場面 " + pageCount + " / " + pageCount);
    assert(await button(page, "trpg-replay-next").isDisabled());
    assert.deepEqual(await scene.locator(".trpg-log-line").allTextContents(), first.lines.map(line => line.join("")));
    assert(await scene.getByRole("heading", { name: first.ending, exact: true }).isVisible());
    await hit(page, "trpg-replay-list");
    assert.equal(await firstEntry.count(), 1);
    assert.equal(await page.locator(".trpg-cinematic").count(), 0);
    await hit(page, "trpg-bookshelf-close");
    assert.equal(await page.evaluate(() => window.__finishShelfWriteCheck()), 0, "replay does not call Storage.setItem");
    assert.deepEqual(await snapshot(page), returned, "replay does not change the active save or rewards");
    assert.deepEqual(await storageSnapshot(page), storageBeforeReading, "replay does not write storage");
    assert.match(await button(page, "trpg-club-rank").getAttribute("aria-label"), /実績 [3-6]。/);
    await assertFits(page, '[data-test="trpg-club-rank"]');
    const growth = button(page, "trpg-team-growth");
    assert.match(await growth.textContent(), /TRPG経験値 ＋1.*全員の判定に＋1.*累計 1.*あと2卓/);
    assert.equal(await growth.locator(".trpg-cast-face").count(), ending.trpg.cleared[id].participants.length);
    assert.equal(await page.locator('.trpg-campaign .venue-host, [data-test^="trpg-reflect-"]').count(), 0);
    await assertFits(page, '[data-test="trpg-team-growth"], [data-test="trpg-team-growth"] > *');
    await savePortrait(page, { path: (process.env.ARTIFACT_DIR || ".codex/artifacts/trpg") + "/trpg-team-growth-" + label + ".png" });
    await hit(page, "trpg-campaign-close");
    await page.waitForFunction(() => window.__trpgBarResult?.completed);
    await page.evaluate(async () => { const core = await import("./js/core/state.js"); core.load(); core.state.day = 5; core.state.slot = 1; });
    // TMX14 (owner 2026-11-11): a finished book can be played again on a later night.
    await open(page); assert.equal(await button(page, "trpg-play-" + id).textContent(), "もう一度遊ぶ");
    assert.equal(await button(page, "trpg-book-" + id).locator(".trpg-campaign-book-badge").textContent(), "遊んだ記録");
    assert.match(await button(page, "trpg-memory-" + id).textContent(), /見た結末 1 \/ 4/);
    assert.deepEqual((await snapshot(page)).trpg.cleared[id], optedIn.trpg.cleared[id]);
    assert.match(await button(page, "trpg-memory-pc").textContent(), /演じた役/);
    await assertShelfControls(page);
    await savePortrait(page, { path: (process.env.ARTIFACT_DIR || ".codex/artifacts/trpg") + "/trpg-campaign-memory-" + label + ".png" });
    await hit(page, "trpg-bookshelf-open");
    assert.equal(await firstEntry.count(), 1, "the record can be opened after loading");
    await hit(page, "trpg-shelf-run-" + id + "-1");
    assert.equal(await scene.locator("li").textContent(), first.rolls[0]);
    await page.keyboard.press("Escape");
    assert.equal(await bookshelf.count(), 0);
    if (label === "ordinary-pc") {
      await play(page, id);
      await button(page, "trpg-replay-save-question").waitFor();
      const beforeDecline = await storageSnapshot(page);
      await hit(page, "trpg-replay-save-no");
      assert.equal(await button(page, "trpg-replay-saved-status").textContent(), "リプレイは保存しませんでした。");
      assert.deepEqual(await storageSnapshot(page), beforeDecline, "Declining does not write a replay or save again");
      await hit(page, "trpg-finish");
      assert.match(await growth.textContent(), /TRPG経験値 ＋1.*全員の判定に＋1.*累計 2.*あと1卓/);
      await hit(page, "trpg-bookshelf-open");
      assert.equal(await firstEntry.count(), 1);
      assert.equal(await button(page, "trpg-shelf-run-" + id + "-2").count(), 0);
      const replayed = await snapshot(page);
      assert.equal(replayed.trpg.cleared[id].plays, 2);
      assert.deepEqual(replayed.trpg.cleared[id].records, [first], "The chosen first replay remains intact");
      await hit(page, "trpg-bookshelf-close");
      assert.deepEqual(await snapshot(page), replayed);
    }
    await hit(page, "trpg-campaign-close");
  }, options);
  // TRF13: the rank is counted from the shelf (no new save field), and its growth point reaches the player's first role.
  await check("club-rank-growth-on-the-sheet", async page => {
    await prepare(page);
    await page.evaluate(({ version, endings }) => {
      const s = __remake.state; s.flags._trpg_tutorial_seen = true;
      s.trpg.stock = ["ordinary-cup", "shark-last-order"]; s.trpg.owned = ["ordinary-cup", "shark-last-order"];
      // 2 (cleared) + 2 (endings seen) + 2 (stars) = 6 points: rank 2, growth +1.
      s.trpg.cleared["shark-last-order"] = { chapter: 2, day: 2, gm: "samechan", participants: ["hajime", "hiyori", "samechan"],
        ending: endings[0], endingTitle: "", variant: "smooth", plan: {}, version, stars: 2, heat: 6, night: "盛り上がった夜", endingsSeen: endings, plays: 2 };
    }, { version: shark.version, endings: Object.keys(shark.endings).slice(0, 2) });
    await open(page);
    await hit(page, "trpg-bookshelf-open");
    const legacy = button(page, "trpg-shelf-story-shark-last-order");
    assert.match(await legacy.textContent(), /詳しい記録のない回は、結末の概要だけ残っています/);
    assert.equal(await legacy.locator("button").count(), 0, "an old summary has no replay button");
    assert.equal(await legacy.locator("li", { hasText: "未記録" }).count(), 3, "an old summary does not earn tiers retroactively");
    await hit(page, "trpg-bookshelf-close");
    await hit(page, "trpg-campaign-help");
    assert.match(await button(page, "trpg-campaign-help-panel").textContent(), /TRPG経験値 2 · 全員の判定＋1/);
    await hit(page, "trpg-campaign-help-close");
    const banner = button(page, "trpg-club-rank");
    assert.equal(await banner.getAttribute("data-rank"), "2");
    assert.equal(await banner.getAttribute("aria-label"), "部のランク 2、なじみの部。実績 6。次のランクまで あと10。はじめの役の成長点 ＋1");
    assert.match(await button(page, "trpg-club-growth").textContent(), /能力＋1/);
    await banner.scrollIntoViewIfNeeded(); await assertFits(page, '[data-test="trpg-club-rank"]');
    await openTable(page, "ordinary-cup"); await lines(page);
    assert.match(await page.locator('[data-test="trpg-cover-pc"] [data-test="trpg-growth"]').textContent(), /成長点 ＋1/);
    await hit(page, "trpg-build"); await hit(page, "trpg-builder-advanced");
    assert.match(await button(page, "trpg-stat-points").textContent(), new RegExp("残り 0 点 · 合計 " + (ordinary.builder.points + 1) + " 点"),
      "the recommended sheet already spends the growth point");
    await hit(page, "trpg-build-back"); await startTrpgStory(page); await lines(page); await declare(page);
    assert.match(await button(page, "trpg-roll-chance").textContent(), /経験＋1/);
    await rollTrpgCheck(page); await hit(page, "trpg-settle"); await lines(page);
    // A bookmark keeps the growth the table started with, so "continue" replays to the same numbers.
    assert.equal((await snapshot(page)).trpg.bookmark.growth, 1);
    assert.equal((await snapshot(page)).trpg.bookmark.experience, 2);
  }, phone);
  await check("purchase-cancel-and-regular-fill", async page => {
    await prepare(page); await open(page); await hit(page, "trpg-buy-ordinary-cup");
    await page.evaluate(() => {
      delete __remake.state.trpg.club.members.tsumugi;
      delete __remake.state.trpg.club.members.adam;
    });
    await hit(page, "trpg-campaign-close"); await open(page);
    const before = await snapshot(page);
    await openTable(page, "ordinary-cup");
    assert.equal(await page.locator(".trpg-table-person").count(), 4);
    // 相談は旅人への2つの質問（interview）の後に出る。ほかの卓の検査と同じく質問を終えてから数える。
    await lines(page); await startTrpgStory(page); await lines(page); await roll(page); await interviewStep(page);
    assert.equal(await page.locator('[data-test^="trpg-consult-"]').count(), 2);
    assert.equal(await button(page, "trpg-consult-regulara").count(), 1);
    assert.equal(await button(page, "trpg-consult-regularb").count(), 1);
    await hit(page, "trpg-exit"); await hit(page, "trpg-exit-confirm"); await shown(page, "trpg-play-ordinary-cup");
    // Leaving keeps a bookmark (TMX13) and nothing else: no night, money or clear is spent.
    const left = await snapshot(page);
    assert.equal(left.trpg.bookmark?.id, "ordinary-cup"); delete left.trpg.bookmark;
    // Saving the bookmark refreshes only the save's own clock.
    for (const key of ["savedAt", "playMs"]) { delete left[key]; delete before[key]; }
    assert.deepEqual(left, before);
    await play(page, "ordinary-cup"); assert((await snapshot(page)).trpg.cleared["ordinary-cup"]);
  });
  await check("bookmark-resume-and-replay", async page => {
    await prepare(page); await page.evaluate(() => { __remake.state.flags._trpg_tutorial_seen = true; }); await open(page); await hit(page, "trpg-buy-ordinary-cup");
    await openTable(page, "ordinary-cup");
    await lines(page); await startTrpgStory(page); await lines(page); await roll(page); await interviewStep(page);
    await hit(page, "trpg-spot-menu"); await lines(page);
    const table = await page.evaluate(() => structuredClone(__remake.state.trpg.bookmark));
    assert.equal(table.phase, "explore"); assert(table.actions.some(([key, id]) => key === "inspect" && id === "menu"));
    await hit(page, "trpg-exit"); await hit(page, "trpg-exit-confirm");
    const left = await snapshot(page);
    assert.equal(left.slot, 1, "a bookmark does not spend the night"); assert.deepEqual(left.trpg.cleared, {});
    assert.match(await button(page, "trpg-bookmark-ordinary-cup").textContent(), /しおり/);
    // 同じ店内では4つの資料を取り直さず、通信が途切れても同じ場面へ復帰できる。
    const reads = [];
    page.on("request", req => {
      const path = new URL(req.url()).pathname;
      if (/\/(trpg_ordinary|trpg_tutorial|trpg_table_talk|costumes\/frames)\.json$/.test(path)) reads.push(path);
    });
    await hit(page, "trpg-resume-ordinary-cup");
    await revealTrpgSpot(page, '[data-test="trpg-spot-window"]');
    assert.deepEqual(reads, []);
    assert.deepEqual((await snapshot(page)).trpg.bookmark, table);
    await hit(page, "trpg-exit"); await hit(page, "trpg-exit-confirm");
    await hit(page, "trpg-campaign-close");
    await page.waitForFunction(() => window.__trpgBarResult !== null);
    await page.evaluate(async () => { const core = await import("./js/core/state.js"); core.load(); });
    assert.deepEqual((await snapshot(page)).trpg.bookmark, table, "Loading preserves the saved bookmark");
    await open(page);
    // Continue: the same room with the same clue already found, then finish the story as usual.
    await hit(page, "trpg-resume-ordinary-cup");
    await revealTrpgSpot(page, '[data-test="trpg-spot-window"]');
    assert.equal(reads.length, 4, "Leaving and loading starts a fresh session, not a cached playthrough");
    assert.equal(await button(page, "trpg-picturebook").count(), 0, "resuming a bookmark skips the picture book");
    assert(await button(page, "trpg-spot-menu").evaluate(n => n.classList.contains("checked")), "the bookmarked clue is still found");
    for (const spot of ["window", "bag"]) { await hit(page, "trpg-spot-" + spot); await lines(page); }
    await hit(page, "trpg-interpret"); await hit(page, "trpg-hypothesis-quiet"); await lines(page);
    await twistStep(page);
    for (const [field, value] of [["aroma", "tea"], ["seat", "window"]]) await hit(page, "trpg-plan-" + field + "-" + value);
    await hit(page, "trpg-prepare-open"); await roll(page);
    await hit(page, "trpg-plan-approach-quiet"); await hit(page, "trpg-serve-open"); await roll(page);
    await button(page, "trpg-ending-title").waitFor();
    const done = await snapshot(page);
    assert.equal(done.slot, 2); assert(done.trpg.cleared["ordinary-cup"]); assert.equal(done.trpg.bookmark, undefined);
    assert.equal(done.trpg.cleared["ordinary-cup"].plays, 1);
    await button(page, "trpg-replay-save-question").waitFor();
    await page.evaluate(async () => { const core = await import("./js/core/state.js"); core.load(); });
    await button(page, "trpg-replay-save-question").waitFor({ state: "detached" });
    const loadedDone = await snapshot(page);
    assert.equal(loadedDone.slot, 2);
    assert.equal(loadedDone.trpg.bookmark, undefined);
    assert.deepEqual(loadedDone.trpg.cleared["ordinary-cup"], done.trpg.cleared["ordinary-cup"]);
    assert.equal(loadedDone.trpg.cleared["ordinary-cup"].records, undefined);
    // TMX14: a finished book shows the endings seen and can be played again on another night.
    await page.evaluate(() => { Object.assign(__remake.state, { day: 4, slot: 1 }); });
    await open(page);
    assert.match(await button(page, "trpg-memory-endings").textContent(), /見た結末 1 \/ 4/);
    assert.equal(await button(page, "trpg-play-ordinary-cup").textContent(), "もう一度遊ぶ");
    assert(await button(page, "trpg-play-ordinary-cup").isEnabled());
    assert.equal(await button(page, "trpg-preparation-notice").count(), 0, "a shelf with just a playable cleared book is ready");
  });
  await check("authored-replacement-on-a-free-shift", async page => {
    await prepare(page, { day: 5 });
    await page.evaluate(() => { __remake.state.trpg.shifts = [{ id: "hiyori", chapter: 2, day: 5, slot: 1, busy: true, reason: "残業中" }]; });
    await open(page); await hit(page, "trpg-buy-shark-last-order");
    assert((await button(page, "trpg-person-hiyori").textContent()).includes("残業中"));
    await openTable(page, "shark-last-order");
    assert(await page.locator('.trpg-table-person[data-speaker="adam"]').count());
    assert.equal(await page.locator('.trpg-table-person[data-speaker="hiyori"]').count(), 0);
    await lines(page); await startTrpgStory(page); await lines(page); await roll(page); await interviewStep(page);
    await hit(page, "trpg-consult-adam"); assert((await page.locator(".trpg-speech p").textContent()).includes("狙いを定めよう"));
    await lines(page); await hit(page, "trpg-exit"); await hit(page, "trpg-exit-confirm");
    assert.deepEqual((await snapshot(page)).trpg.cleared, {});
  });
  await check("required-gm-and-prior-appointment", async page => {
    await prepare(page, { day: 4 }); await open(page); await hit(page, "trpg-buy-shark-last-order");
    assert(await button(page, "trpg-play-shark-last-order").isEnabled());
    await page.evaluate(() => { __remake.state.trpg.shifts.push({ id: "samechan", chapter: 2, day: 4, slot: 1, busy: true, reason: "別の約束" }); });
    await hit(page, "trpg-campaign-close"); await open(page);
    assert(await button(page, "trpg-play-shark-last-order").isDisabled());
    await hit(page, "trpg-campaign-close"); await open(page, { nightBusy: true });
    assert.match(await button(page, "trpg-campaign-notice").textContent(), /今夜は本編のため、卓は別の夜に/);
    await hit(page, "trpg-buy-ordinary-cup"); assert(await button(page, "trpg-play-ordinary-cup").isDisabled());
  });
  await check("retained-shelf-module-is-read-only-without-title-entry", async page => {
    await prepare(page);
    await page.evaluate(async () => { const core = await import("./js/core/state.js"); core.state.trpg.stock = ["ordinary-cup"]; core.save(); const { showTitle } = await import("./js/scenes/title.js"); showTitle(); });
    const before = await storageSnapshot(page), stateBefore = await snapshot(page);
    assert.equal(await button(page, "vt-title-trpg").count(), 0);
    // Exercise the retained module directly; it is no longer a player-facing title route.
    await page.evaluate(async () => {
      const { openTrpgRoom } = await import("./js/scenes/trpg-room.js");
      const { showTitle } = await import("./js/scenes/title.js");
      openTrpgRoom(() => showTitle());
    });
    await shown(page, "trpg-buy-ordinary-cup");
    assert(await button(page, "trpg-buy-ordinary-cup").isDisabled());
    assert.equal(await page.locator('[data-test^="trpg-play-"]:enabled').count(), 0);
    await hit(page, "trpg-campaign-close"); await button(page, "vt-title-new").waitFor();
    assert.equal(await button(page, "vt-title-trpg").count(), 0);
    assert.deepEqual(await storageSnapshot(page), before); assert.deepEqual(await snapshot(page), stateBefore);
  });
  await check("load-retry-cancel-and-owner-cleanup", async page => {
    await prepare(page); let broken = true;
    await page.route("**/data/trpg_catalog.json", route => broken ? route.fulfill({ status: 200, contentType: "application/json", body: "{broken" }) : route.continue());
    await page.evaluate(async () => { const { openTrpgBar } = await import("./js/daily/trpg.js"); openTrpgBar(); });
    await advanceSaiIntro(page);
    await button(page, "trpg-campaign-retry").waitFor(); const before = await storageSnapshot(page);
    broken = false; await hit(page, "trpg-campaign-retry"); await shown(page, "trpg-buy-ordinary-cup");
    await hit(page, "trpg-campaign-close");
    await open(page); await hit(page, "trpg-buy-ordinary-cup"); await hit(page, "trpg-play-ordinary-cup");
    const bought = await storageSnapshot(page);
    await page.evaluate(async () => { const { showTitle } = await import("./js/scenes/title.js"); showTitle(); });
    await page.waitForFunction(() => window.__trpgBarResult != null);
    assert.equal(await page.locator(".trpg-root").count(), 0); assert.deepEqual(await storageSnapshot(page), bought);
    assert.equal(before.local.suien_remake_slot1, bought.local.suien_remake_slot1);
  });
  await check("daily-map-facility-and-free-shopping", async page => {
    await prepare(page);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"); core.state.flags._morning_3 = true; core.state.flags._vertical_map_tutorial_done = true;
      const { runDaily } = await import("./js/daily/calendar.js");
      runDaily({ nightEvents: {}, onQuit: () => {} });
    });
    // 初回だけスタイルの取得に失敗しても、入店前の地図からやり直せる（夜・お金・初対面を消費しない）。
    const css = /\/css\/bundle-trpg\.css(?:\?.*)?$/;
    let requests = 0;
    await page.route(css, route => ++requests === 1 ? route.fulfill({ status: 503, body: "" }) : route.continue());
    await pickMapPin(page, "trpg_bar");
    const firstPin = await button(page, "vt-pin-trpg_bar").elementHandle();
    await hit(page, "vt-a");
    await page.waitForFunction(pin => !pin.isConnected, firstPin);
    await button(page, "vt-pin-trpg_bar").waitFor({ state: "attached" });
    assert.equal(requests, 1);
    const back = await snapshot(page);
    assert.deepEqual([back.day, back.slot, back.money, back.stamina, !!back.flags._intro_sai], [3, 1, 3000, 52, false]);
    assert.equal(await page.locator(".trpg-screen, link[href*='bundle-trpg.css']").count(), 0);
    await pickMapPin(page, "trpg_bar"); await hit(page, "vt-a");
    await advanceSaiIntro(page);
    await shown(page, "trpg-buy-ordinary-cup");
    await hit(page, "trpg-buy-ordinary-cup"); await hit(page, "trpg-campaign-close");
    await page.locator('.vt-pin[data-spot="trpg_bar"]').waitFor({ state: "attached" });
    assert.equal((await snapshot(page)).slot, 1); assert.equal((await snapshot(page)).money, 2500);
    await pickMapPin(page, "trpg_bar"); await hit(page, "vt-a");
    await shown(page, "trpg-play-ordinary-cup");
    await assertShelfControls(page);
    assert.equal(requests, 2);
  }, { ...phone, ignoreFailedResource: failure => failure.startsWith("503 ") && /\/css\/bundle-trpg\.css(?:\?.*)?$/.test(failure) });
  await check("isolated-demo-and-chapter-gate", async page => {
    await prepare(page); const before = await storageSnapshot(page);
    await page.goto(new URL("trpg-campaign-preview.html", baseURL).href);
    await hit(page, "trpg-club-choice-time"); await hit(page, "trpg-demo-meet-samechan");
    await hit(page, "trpg-recruit-invite"); await hit(page, "trpg-recruit-next"); await hit(page, "trpg-recruit-next");
    await hit(page, "trpg-buy-shark-last-order"); await hit(page, "trpg-campaign-close");
    await hit(page, "trpg-demo-ch1");
    assert((await button(page, "trpg-campaign-notice").textContent()).includes("第2章"));
    assert(await button(page, "trpg-play-shark-last-order").isDisabled());
    assert.deepEqual(await storageSnapshot(page), before);
  });
  // 試遊は本編から起動する（TRF21）: ?trial=trpg で、本編と同じ店の画面・同じ本棚を、使い捨ての状態で開く。
  // 本編のセーブは読み書きしない。始め方を選び直せて、「タイトルへ戻る」でふだんのタイトルへ。スマホ縦で収まることも見る。
  await check("trial-opens-from-the-main-game", async page => {
    await prepare(page); const before = await storageSnapshot(page);
    await page.goto(new URL("index.html?look=vertical&trial=trpg", baseURL).href);
    await button(page, "trpg-book-spread").waitFor({ timeout: 30000 });
    await page.locator("#boot").waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => document.body.dataset.screen), "trpg", "The real cafe screen, not a separate page");
    assert.equal(await button(page, "trpg-tryout").count(), 1);
    const trial = () => page.evaluate(() => __trpgTrial.snapshot());
    // 既定は「夜・部員がそろっている」: 部員の本は買ってあり、すぐ遊べる。最後の一冊は、部員の物語を遊んでから。
    const ready = await trial();
    assert.deepEqual([ready.chapter, ready.phase, ready.slot], [2, "daily", 1]);
    assert.deepEqual(Object.keys(ready.trpg.club.members).sort(), ["adam", "ageha", "hiyori", "kuraudo", "samechan", "tsumugi"]);
    assert.deepEqual(ready.trpg.owned, ready.trpg.stock); assert(!ready.trpg.stock.includes("mist-kingdom"));
    assert(await button(page, "trpg-play-ordinary-cup").isEnabled());
    assert.equal(await button(page, "trpg-campaign-close").textContent(), "試遊の設定へ");
    assert.equal(await page.locator('[data-test^="trpg-demo-meet-"]').count(), 0, "Everyone has joined: nobody left to invite");
    // 6人の部員は、縦画面の名簿を開くと切れずに並ぶ。
    await hit(page, "trpg-members");
    await assertFits(page, ".trpg-campaign-person");
    await hit(page, "trpg-members");
    // ランクと本の見開きが、小さい縦画面にも収まる。
    const firstLook = await assertBookSpread(page);
    assert.equal(firstLook.cards, 9);
    assert.deepEqual(firstLook.artLoaded, firstLook.open, "On entry only the open page's picture is loaded");
    await page.setViewportSize(compact.viewport); await assertBookSpread(page);
    const welcome = await button(page, "venue-host-line").textContent();
    await hit(page, "trpg-sai-talk");
    assert.notEqual(await button(page, "venue-host-line").textContent(), welcome);
    assert.deepEqual(await trial(), ready, "Talking to Sai does not buy a book or advance time");
    await page.setViewportSize(phone.viewport);
    await assertShelfControls(page);
    // 卓は本編と同じもの: 始めて、しおりを挟んで本棚へ戻れる。
    await hit(page, "trpg-play-ordinary-cup");
    await readTutorial(page);
    await startTrpgStory(page); await lines(page); await roll(page);
    await hit(page, "trpg-exit"); await hit(page, "trpg-exit-confirm"); await shown(page, "trpg-play-ordinary-cup");
    assert.equal((await trial()).trpg.bookmark?.id, "ordinary-cup");
    // 始め方を選び直す。
    await hit(page, "trpg-campaign-close"); await button(page, "trpg-tryout-setup").waitFor();
    assert.deepEqual(await page.locator(".trpg-tryout-preset strong").allTextContents(),
      ["夜 · 部員がそろっている", "夜 · 部を作ったばかり", "夜 · 部員の物語を遊び終えた", "昼 · 本選びと店長の試遊"]);
    await assertFits(page, ".trpg-tryout-preset, .trpg-tryout-actions .trpg-button");
    await hit(page, "trpg-tryout-fresh"); await button(page, "trpg-book-spread").waitFor();
    const fresh = await trial();
    assert.deepEqual(fresh.trpg.club.members, {}); assert.deepEqual(fresh.trpg.stock.slice().sort(), ["regular-harbor", "regular-mail"]);
    assert.equal(fresh.trpg.bookmark, undefined, "A new start is a new state");
    await hit(page, "trpg-demo-meet-hiyori");
    await assertFits(page, ".trpg-club-dialog button");
    await page.locator(".trpg-club-portrait img").evaluate(image => image.decode());
    const portrait = await page.locator(".trpg-club-portrait").boundingBox();
    assert(portrait && portrait.height > 180 && portrait.y >= 0 && portrait.y + portrait.height <= phone.viewport.height);
    await hit(page, "trpg-recruit-later");
    await hit(page, "trpg-campaign-close"); await hit(page, "trpg-tryout-finale"); await button(page, "trpg-book-spread").waitFor();
    assert((await trial()).trpg.owned.includes("mist-kingdom"), "The last book is on the shelf");
    await page.setViewportSize(compact.viewport);
    await turnToTrpgBook(page, "trpg-book-moonflower-encore");
    await assertBookSpread(page);
    await assertFits(page, '[data-test="trpg-club-rank"], [data-test="trpg-club-growth"]');
    await page.setViewportSize(phone.viewport);
    await hit(page, "trpg-campaign-close"); await hit(page, "trpg-tryout-noon"); await button(page, "trpg-book-spread").waitFor();
    assert.equal((await trial()).slot, 0); assert(await button(page, "trpg-trial-open").count(), "The daytime dice game is there");
    await hit(page, "trpg-trial-open"); await hit(page, "trpg-trial-roll");
    assert.match(await button(page, "trpg-trial-total").textContent(), /^[1-6] \/ 7$/);
    await hit(page, "trpg-trial-back");
    // 出口: ふだんのタイトルへ。本編のセーブ・設定は、試遊の前と1文字も変わらない。
    await hit(page, "trpg-campaign-close"); await hit(page, "trpg-tryout-exit");
    await page.waitForFunction(() => document.body.dataset.screen === "title");
    await button(page, "vt-title-continue").waitFor();
    assert.deepEqual(await storageSnapshot(page), before);
  }, phone);
  // 古い試遊ページ（物語だけ・本棚だけ）は、人が開くと本編の試遊へ送られる。自動検査と ?harness=1 は、そのページのまま。
  await check("old-trial-pages-lead-to-the-main-game", async page => {
    for (const file of ["trpg-preview.html", "trpg-campaign-preview.html"]) {
      await page.goto(new URL(file, baseURL).href);
      await page.locator("#trpg-app [data-test]").first().waitFor();
      assert(new URL(page.url()).pathname.endsWith("/" + file), "The checks keep using the page itself");
    }
    // プレイヤーの縦画面で起動漫画を読み、転送先のボドゲカフェの卓を開く。
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
    for (const file of ["trpg-preview.html?scenario=ordinary-cup", "trpg-campaign-preview.html"]) {
      await page.goto(new URL(file, baseURL).href);
      await page.waitForURL(url => url.pathname.endsWith("/index.html") && url.searchParams.get("trial") === "trpg");
      await page.locator('#stage[data-portrait-scene="trpg"]').waitFor({ timeout: 30000 });
      await button(page, "trpg-bookshelf-open").click();
      await button(page, "trpg-bookshelf").waitFor();
      assert.equal(await page.evaluate(() => document.body.dataset.screen), "trpg");
    }
    await page.goto(new URL("trpg-campaign-preview.html?harness=1", baseURL).href);
    await page.locator("#trpg-app [data-test]").first().waitFor();
    assert(new URL(page.url()).pathname.endsWith("/trpg-campaign-preview.html"), "?harness=1 opens the page directly");
  });
}, { isMobile: false, hasTouch: false, entry: new URL("?look=vertical", baseURL).href, readySelector: '[data-test="vt-title-new"]' });
