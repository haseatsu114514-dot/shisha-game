// クラブSEAM（DJS10・DJS12）: 東京の夜の自由時間に地下の店をのぞくと、初回だけ店主の針間ヨルとの出会いの場面が流れ、
// メニューから DJ を同じ画面に重ねて回し、結果を state.dj に記録して保存する。初めてAランク以上を出した夜だけヨルと話す。
// 時間・お金・体力・好感度は変えない。
// 縦画面で、visitDjClub からの操作と、東京の地図からの入口をそれぞれ確かめる。
import assert from "node:assert/strict";
import { suite, baseURL } from "./support.mjs";

const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" };
const t = name => `[data-test="${name}"]`;
const get = page => page.evaluate(() => structuredClone(window.__remake.state));

async function seedNight(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    const p = await import("./js/chapters/ch3-progress.js");
    const value = core.newGame();
    Object.assign(value, { chapter: 2, day: 25, /* 準備3日の後の東京DAY1が従来どおり通算29日 */ phase: "cleared", money: 20000, stamina: 80 });
    value.flags = { _elapsed_calendar: true, _ch2_cleared: true, _ch2_read_ch2_tournament_ageha_heart: true, _ch2_tournament: { stage: "complete" } };
    if (!p.advanceToChapterThree(value)) throw new Error("Chapter boundary failed");
    // 出発前の準備3日（VOL02）を過ごした出発の朝から始める（準備の3日は ch3_departure_prep で遊ぶ）。
    value.day += 3;
    if (!p.departChapterThree(value)) throw new Error("Departure failed");
    value.flags._ch3_intro.routeVersion = 2; // 場面カードの東京（作業中の旧セーブの行程）を確かめる
    Object.assign(value.flags._ch3_intro, { titleSeen: true, prologueStep: 4 });
    for (let guard = 0; guard < 60; guard++) {
      const window = p.chapterThreeFreeTime(value);
      if (window?.slot === 1) break;
      if (window) { if (!p.completeChapterThreeFreeTime(value, window.id)) throw new Error("window"); continue; }
      const scene = p.chapterThreeScenes(value)[value.flags._ch3_intro.stage];
      if (!scene || !p.completeChapterThreeScene(value, scene.id)) throw new Error("Blocked before a night free time");
    }
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
    core.saveConfig(); core.save(); core.requestResumeOnBoot();
  });
  await page.reload();
  await page.locator(t("vt-ch3-intro-map")).waitFor();
}

const djFrame = async page => {
  await page.locator(t("dj-frame")).waitFor();
  for (let i = 0; i < 100; i++) {
    const frame = page.frames().find(f => /previews\/dj\/index\.html/.test(f.url()));
    if (frame && await frame.locator("#title-exit").isVisible().catch(() => false)) return frame; // app.mjs が埋め込みと判定して出すまで待つ
    await page.waitForTimeout(50);
  }
  throw new Error("DJ frame did not load");
};
const snap = frame => frame.evaluate(async () => (await import("./app.mjs")).snapshot());
async function returnToFlyers(page, frame) {
  await frame.locator("#title-exit").tap();
  await page.locator(t("dj-frame")).waitFor({ state: "detached" });
  await page.locator(t("dj-club-menu")).waitFor();
}
async function chooseOpening(frame, pair) {
  await frame.locator("#title-library").tap();
  for (const track of pair) await frame.locator(`#library-grid [data-track="${track}"]`).tap();
  await frame.locator("#library-apply").tap();
  assert.deepEqual((await snap(frame)).tracks, pair);
}
// 会話を読み進めて、目的の画面が出るまで送る。途中の名前欄を集める。
async function readUntil(page, selector, names = []) {
  for (let i = 0; i < 400; i++) {
    if (await page.locator(selector).first().isVisible().catch(() => false) && !(await page.locator("#vn.active").count())) return names;
    if (await page.locator("#vn.active").count()) {
      const name = (await page.locator("#vn.active .vn-name").textContent().catch(() => "") || "").trim();
      if (name && names.at(-1) !== name) names.push(name);
      await page.keyboard.press("Enter");
    }
    await page.waitForTimeout(60);
  }
  throw new Error(`Did not reach ${selector}`);
}

await suite("dj-club", async check => {
  await check("dj-night-records-a-set-and-returns", async page => {
    await seedNight(page);
    const before = await get(page);
    const choice = await page.evaluate(async () => {
      const dj = await import("./js/minigames/dj.js"), p = await import("./js/chapters/ch3-progress.js");
      const value = window.__remake.state;
      return dj.djNightChoices(value, p.chapterThreeFreeTime(value));
    });
    assert.equal(choice.length, 1); assert.equal(choice[0].place, "club_unknown"); assert.equal(choice[0].consumes, false); assert.match(choice[0].label, /地下から低い音/);
    await page.evaluate(async () => {
      const club = await import("./js/daily/dj-club.js");
      (await import("./js/vn/engine.js")).clearLog();
      window.__djVisit = club.visitDjClub().then(value => { window.__djVisitDone = value; });
    });
    // 初回: 階段の上で針間ヨルに会う。名乗るまでは「？？？」、名乗った直後に登場カットイン、その後は名前で話す。
    await page.evaluate(() => {
      window.__cutins = [];
      new MutationObserver(records => { for (const r of records) for (const n of r.addedNodes) if (n.classList?.contains("cutin") || n.dataset?.char) window.__cutins.push(n.dataset?.char || "cutin"); })
        .observe(document.body, { childList: true, subtree: true });
    });
    const names = await readUntil(page, t("dj-club-menu"));
    assert.ok((await page.evaluate(() => window.__cutins)).includes("yoru"), "her intro cut-in was shown");
    assert.ok(names.includes("？？？") && names.includes("針間ヨル") && names.indexOf("？？？") < names.indexOf("針間ヨル"), JSON.stringify(names));
    const said = await page.evaluate(async () => (await import("./js/vn/engine.js")).backlog().map(row => row.text).join("|"));
    assert.match(said, /mukaiの新しい子だ/, "Chapter 3 still plays the chapter 3 first meeting");
    assert.doesNotMatch(said, /屋根裏の子/, "…not the chapter 5 one (ch5_club_first)");
    let value = await get(page);
    assert.equal(value.flags._club_yoru_first_done, true); assert.equal(value.met.yoru, true);
    assert.equal(value.flags._intro_yoru, true);
    assert.match(await page.locator(t("dj-club-menu")).innerText(), /クラブSEAM/);
    // 1回の来店で1行動、その夜は何度でも（2026-12-19 オーナー・MGX04）
    assert.match(await page.locator(t("dj-club-menu")).innerText(), /1行動で、今夜は何度でも回せる/);
    assert.match(await page.locator(t("venue-host-yoru")).innerText(), /最初はSET 1から/);
    assert(!(await page.locator(t("dj-set-1")).isDisabled())); assert(await page.locator(t("dj-set-2")).isDisabled()); assert(await page.locator(t("dj-set-3")).isDisabled());
    // 閉じたセットに開き方は書かない（2026-12-19 オーナー「初級からやっていけばあくって分かる」）
    for (const id of ["dj-set-2", "dj-set-3"]) assert.doesNotMatch(await page.locator(t(id)).innerText(), /解放|B以上/);
    assert.doesNotMatch(await page.locator(t("dj-club-menu")).innerText(), /ひとつ下の段|クリアすると開く/);
    // 三段階（#3779）。初級は別々の選曲を持つ2パーティで、どちらもSET 1。
    const flyers = page.locator(`${t("dj-club-menu")} button.seam-bill`);
    assert.deepEqual(await flyers.locator(".seam-level").allTextContents(),
      ["初級SET 1　3曲", "初級SET 1　3曲", "中級SET 2　4曲", "上級SET 3　5曲"]);
    const posters = await flyers.locator("img").evaluateAll(async images => {
      await Promise.all(images.map(img => img.decode()));
      return images.map(img => ({ name: img.alt, src: img.src, width: img.clientWidth }));
    });
    assert.deepEqual(posters.map(p => p.name), ["MIRROR BALL　House / Disco", "HEAT WAVE　EDM / House", "RUSH　Techno / Trance", "AFTERGLOW　Synthwave / Breaks"]);
    assert.equal(new Set(posters.map(p => p.src)).size, 4);
    assert(posters.every(p => p.width >= 100), "each flyer is visible at a readable size");
    assert.equal(await page.locator(t("dj-tiers")).innerText(), "初級— 中級— 上級— · 上級初クリアで経験値");
    const after = await page.evaluate(async () => {
      const dj = await import("./js/minigames/dj.js"), p = await import("./js/chapters/ch3-progress.js");
      return dj.djNightChoices(window.__remake.state, p.chapterThreeFreeTime(window.__remake.state))[0].label;
    });
    assert.match(after, /クラブSEAM/, "the map names the club after the first visit");

    await page.locator(t("dj-set-1")).tap();
    await page.locator('#stage[data-portrait-scene="dj"]').waitFor();
    const frame = await djFrame(page);
    assert.equal(await frame.locator("#title-flyer").getAttribute("src"), posters[0].src);
    assert.equal(await frame.locator("#title-label").textContent(), "初級・判定は広め");
    assert.equal(await frame.locator("#title-best").textContent(), "");
    assert(await frame.locator("#title-sound").isHidden(), "host volume is zero");
    await frame.locator("#title-start").tap();
    assert(await frame.locator("#dj-title").isHidden());
    assert(await frame.locator(t("activity-tutorial")).isHidden());
    assert(await frame.locator("#exit").isVisible(), "← 戻る is shown when opened from the game");
    let s = await snap(frame);
    assert.equal(s.embedded, true); assert.equal(s.set, 0); assert.equal(s.volume, 0, "follows the game's BGM volume (0 in this test)"); assert.equal(s.muted, false);
    const box = await page.locator(t("dj-frame")).boundingBox(), stage = await page.locator("#stage").boundingBox();
    assert(Math.abs(box.width - stage.width) < 2 && Math.abs(box.height - stage.height) < 2, "DJ covers the game stage");
    assert(Math.abs(box.x - stage.x) < 2 && Math.abs(box.y - stage.y) < 2, "DJ stays aligned after the club menu scrolls");
    assert.deepEqual(await frame.evaluate(() => ({ width: innerWidth, height: innerHeight })), phone.viewport, "DJ receives the phone's actual viewport");
    assert.equal(new URL(frame.url()).searchParams.get("layout"), null, "the host does not select a DJ layout");
    // The DJ really runs inside the game: ▶ A starts the set.
    await frame.locator("#play-a").tap();
    for (let i = 0; i < 100 && !(s = await snap(frame)).running; i++) await page.waitForTimeout(50);
    assert(s.running); assert.deepEqual(s.playing, [true, false]);

    // A finished set posts its result. Only results from this frame for this set are recorded.
    await page.evaluate(() => window.postMessage({ type: "dj-result", set: 1, rank: "S", total: 99, floor: 99 }, location.origin));
    await frame.evaluate(() => window.parent.postMessage({ type: "dj-result", set: 2, rank: "S", total: 99, floor: 99 }, location.origin));
    await frame.evaluate(() => window.parent.postMessage({ type: "dj-result", set: 1, rank: "A", total: 84, floor: 90 }, location.origin));
    await page.locator(".toast", { hasText: "SET 1 自己ベスト A・84点" }).waitFor();
    value = await get(page);
    assert.deepEqual(value.dj.sets[1].best, { rank: "A", total: 84, floor: 90, chapter: 3, day: before.day }); assert.equal(value.dj.sets[1].plays, 1); assert.equal(value.dj.bestRank, "A");
    assert.equal(value.dj.sets[2].plays, 0, "a result for another set is ignored");
    assert.equal(value.growth.rewards["dj-a"], true);
    assert.equal(value.growth.today.learned.minigame, 60, "the first A grants 60 EXP in chapter 3");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save") || "null")?.dj?.bestRank);
    assert.equal(saved, "A", "recorded to the autosave");

    await frame.locator("#exit").tap();
    await frame.locator("#confirm-stop").tap();
    await page.locator(t("dj-frame")).waitFor({ state: "detached" });
    // 初めてのAランク: ヨルと短く話してからメニューへ戻る（一度だけ）。
    await page.locator(".toast", { hasText: "針間ヨル「いいつなぎ" }).waitFor();
    await page.locator(t("vt-text")).waitFor(); // 隠れた古いメニューを「戻った」と取り違えない
    const talk = await readUntil(page, t("dj-club-menu"));
    assert.ok(talk.includes("針間ヨル"), JSON.stringify(talk));
    assert.equal((await get(page)).flags._club_yoru_a_talk, true);
    assert.match(await page.locator(t("venue-host-yoru")).innerText(), /おかえり/);
    assert.match(await page.locator(t("dj-club-menu")).innerText(), /今夜は何度でも回せる/, "One set played: the rest of the night is free");
    assert(!(await page.locator(t("dj-set-2")).isDisabled()), "SET 2 opens after SET 1");
    assert.match(await page.locator(t("dj-set-1")).innerText(), /自己ベスト A・84点 · 1回/);

    // 再訪時はタイトルにも自己ベストが載る。演奏せずにクラブへ戻れば挑戦回数は増えない。
    await page.locator(t("dj-set-1")).tap();
    const replay = await djFrame(page);
    assert.match(await replay.locator("#title-best").innerText(), /^BEST\s+84$/);
    await returnToFlyers(page, replay);
    assert.equal((await get(page)).dj.sets[1].plays, 1);

    // 一度でもセットを回し終えて帰ると、来店は1行動を使ったと返す（MGX04。時間を進めるのは呼び出し側の地図）
    await page.locator(t("dj-club-back")).click();
    await page.waitForFunction(() => window.__djVisitDone === true);
    value = await get(page);
    for (const key of ["day", "slot", "money", "stamina", "chapter", "phase"]) assert.deepEqual(value[key], before[key], key);
    // ヨルは店主で好感度の対象外（DJS13・#2750 の名簿）。初めて会っても♥は付かず、クラブの来店・SETも好感度を足さない。
    assert.deepEqual(value.affinity, before.affinity); assert.deepEqual(value.flags._ch3_intro, before.flags._ch3_intro, "no free time used");
    // 二回目以降は出会いの場面を繰り返さず、すぐメニュー。
    await page.evaluate(async () => { window.__djVisitDone = undefined; const club = await import("./js/daily/dj-club.js"); club.visitDjClub().then(v => { window.__djVisitDone = v; }); });
    await page.locator(t("dj-club-menu")).waitFor();
    assert.equal(await page.locator("#vn.active").count(), 0, "no replay of the first meeting");
    await page.locator(t("dj-club-back")).click();
    await page.waitForFunction(() => window.__djVisitDone === false);
  }, phone);

  await check("summer-festival-shares-set-1", async page => {
    await seedNight(page);
    await page.evaluate(async () => {
      const club = await import("./js/daily/dj-club.js");
      window.__remake.state.flags._club_yoru_first_done = true;
      window.__djVisit = club.visitDjClub();
    });
    await readUntil(page, t("dj-club-menu"));
    const guest = page.locator(t("dj-festival"));
    assert.equal(await guest.locator("img").getAttribute("alt"), "HEAT WAVE　EDM / House");
    assert.equal(await guest.locator(".seam-level").textContent(), "初級SET 1　3曲");
    assert.equal(await guest.locator("small").textContent(), "記録・クリアはSET 1と共通");
    assert(await page.locator(t("dj-set-2")).isDisabled());
    await guest.tap();
    const frame = await djFrame(page);
    assert.equal(new URL(frame.url()).searchParams.get("party"), "festival");
    const s = await snap(frame);
    assert.equal(s.set, 0);
    assert.equal(s.party, "HEAT WAVE");
    assert.deepEqual(s.tracks, ["coastLight", "highWire"]);
    assert(await frame.locator("#change-course").isHidden(), "only the club can change the course");
    await frame.locator("#title-library").tap();
    assert.deepEqual(await frame.locator("#library-grid [data-track]").evaluateAll(nodes => nodes.map(n => n.dataset.track).sort()),
      ["coastLight", "funkyHouse", "glassCanal", "highWire", "housecopter", "prismRush", "sewerNightclub"]);
    await frame.locator("#library-back").tap();
    const heatPair = ["glassCanal", "prismRush"], mirrorPair = ["boogie", "keepMovin"];
    await chooseOpening(frame, heatPair);
    await page.waitForFunction(() => window.__remake.state.dj?.openings?.festival);
    assert.equal((await get(page)).dj.sets[1].plays, 0, "setting up the decks does not count as playing");
    // A parent message or a foreign-genre pair from the active frame cannot replace the saved opener.
    await page.evaluate(() => window.postMessage({ type: "dj-opening", pair: ["highWire", "coastLight"] }, location.origin));
    await frame.evaluate(pair => window.parent.postMessage({ type: "dj-opening", pair }, location.origin), mirrorPair);
    await frame.evaluate(() => window.parent.postMessage({ type: "dj-result", set: 1, rank: "B", total: 67, floor: 76 }, location.origin));
    await page.waitForFunction(() => window.__remake.state.dj?.sets[1].plays === 1);
    await returnToFlyers(page, frame);
    assert.match(await page.locator(t("dj-set-1")).innerText(), /自己ベスト B・67点 · 1回/);
    assert(await page.locator(t("dj-set-2")).isEnabled());
    assert(await page.locator(t("dj-set-3")).isDisabled());
    assert.deepEqual(Object.keys((await get(page)).dj.sets), ["1", "2", "3"]);
    await page.locator(t("dj-set-1")).tap();
    const mirror = await djFrame(page);
    assert.deepEqual((await snap(mirror)).tracks, ["funkyHouse", "sewerNightclub"]);
    await chooseOpening(mirror, mirrorPair);
    await returnToFlyers(page, mirror);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")).dj);
    assert.deepEqual(saved.openings, { festival: heatPair, mirror: mirrorPair });
    assert.equal(saved.sets[1].plays, 1);
    for (const [test, pair, titles] of [["dj-festival", heatPair, ["Glass Canal", "Prism Rush"]], ["dj-set-1", mirrorPair, ["Disco Boogie", "Keep On Movin'"]]]) {
      await page.locator(t(test)).tap();
      const again = await djFrame(page);
      assert.deepEqual((await snap(again)).tracks, pair);
      assert.deepEqual(await again.locator(".opening-slot b").allTextContents(), titles);
      assert.match(await again.locator("#title-best").innerText(), /^BEST\s+67$/);
      await returnToFlyers(page, again);
    }
    await page.locator(t("dj-club-back")).tap();
    assert.equal(await page.evaluate(() => window.__djVisit), true, "Sets played tonight use one action (MGX04)");
  }, { ...phone, viewport: { width: 320, height: 568 } });

  // 本編の入口（DJS11）: 夜の自由時間のカード → 東京の地図 → 地下の店 → 出会い → メニュー → 戻ると同じ自由時間のカード。
  await check("cold-dj-module-retry", async page => {
    await page.addInitScript(() => Object.defineProperty(navigator.connection, "saveData", { value: true }));
    await seedNight(page);
    await page.locator(t("vt-ch3-intro-map")).tap();
    await page.locator(t("ch3-map-place-club_unknown")).click();
    await page.locator(t("ch3-map-action-dj")).click();
    await readUntil(page, t("dj-club-menu"));
    const before = await get(page);
    await page.route("**/previews/dj/app.mjs", route => route.fulfill({ status: 503 }), { times: 1 });
    await page.locator(t("dj-set-1")).tap();
    await page.locator(".toast", { hasText: "DJを読み込めませんでした" }).waitFor();
    await page.locator(t("dj-club-menu")).waitFor();
    assert.equal(await page.locator(t("dj-frame")).count(), 0);
    const after = await get(page);
    for (const key of ["day", "slot", "stamina", "money", "dj"]) assert.deepEqual(after[key], before[key], key);
    await page.locator(t("dj-set-1")).tap();
    await returnToFlyers(page, await djFrame(page));
  }, { ...phone, ignoreFailedResource: failure => /^503 .*\/previews\/dj\/app\.mjs$/.test(failure) });

  await check("from-the-tokyo-map-at-night", async page => {
    await seedNight(page);
    const before = await get(page);
    assert.match(await page.locator(t("vt-ch3-intro-map")).innerText(), /行き先を選ぶ/);
    await page.locator(t("vt-ch3-intro-map")).tap();
    await page.locator(t("ch3-map")).waitFor();
    const pin = page.locator(t("ch3-map-place-club_unknown"));
    assert.match(await pin.innerText(), /地下の店/, "the club is unnamed before the first visit");
    assert.equal(await page.locator(t("ch3-map-place-club")).count(), 0);
    await pin.click();
    assert.equal(await page.locator('[data-store-logo="ch3_club"]').count(), 0, "no logo before the first visit (it would give the name away)");
    await page.locator(t("ch3-map-action-dj")).click();
    const names = await readUntil(page, t("dj-club-menu"));
    assert.ok(names.includes("？？？") && names.includes("針間ヨル"), JSON.stringify(names));
    await page.locator(t("dj-club-back")).click();
    await page.locator(t("vt-ch3-intro-map")).waitFor();
    const after = await get(page);
    for (const key of ["day", "slot", "money", "stamina", "chapter"]) assert.deepEqual(after[key], before[key], key);
    assert.deepEqual(after.flags._ch3_intro, before.flags._ch3_intro, "the free time is still open");
    assert.deepEqual(after.tokyoVisits?.closedSlots, before.tokyoVisits?.closedSlots, "no free-time slot closed");
    assert.equal(after.flags._club_yoru_first_done, true);
    // 二回目の地図ではクラブの名前で出る。
    await page.locator(t("vt-ch3-intro-map")).tap();
    await page.locator(t("ch3-map")).waitFor();
    await page.locator(t("ch3-map-place-club")).click();
    assert.match(await page.locator(t("ch3-map-place-club")).innerText(), /クラブSEAM/);
    assert.equal(await page.locator('[data-store-logo="ch3_club"]').count(), 1, "the SEAM logo shows once the club is known");
    await page.keyboard.press("Escape");
  }, phone);
}, { isMobile: false, hasTouch: false, entry: new URL("?look=vertical", baseURL).href, readySelector: t("vt-title-new") });
