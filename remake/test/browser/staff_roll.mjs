// スタッフロールの検証（#517）。第5章の完了カード（章末レーダー）→スタッフロール→タイトル、
// 初回は飛ばせない・一度見た端末では2回目から飛ばせる、動きを減らす設定でも最後まで進む、
// PC・スマホ縦横で文字が画面の外へはみ出さない、を実UIと実saveで確かめる。
// 初回を流し終えたら「つづきから」に「クリア後のデータ」が増える（#1228）。勝敗は問わず、流す前は開かない。
// 恋人が2人以上なら、スタッフロールの後に修羅場→一人ずつの話し直しを読んでからタイトルへ（IR32）。途中のLOAD・旧保存も確かめる。
// 締め（初回のスタッフロールの直後か、話し直しを全部読んだ後）と見直しの後にはリザルト（#2902）を一度出す。
import assert from "node:assert/strict";
import { sourceStageSuite, baseURL } from "./support.mjs";
import { readTenYears } from "./ten_years.mjs";

const dt = name => `[data-test="${name}"]`;
const get = page => page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save") || "null"));
const cycleMeta = page => page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_cycle") || "null"));
const arm = (page, turbo = true) => page.evaluate(async turbo => {
  const vn = await import("./js/vn/engine.js");
  vn.vnTest.turbo = turbo; vn.vnTest.choose = () => 0;
}, turbo);

/**
 * フィナーレを読み終えた（cleared）第5章の保存を作る。seen は端末で一度最後まで見たか。won は9000との勝敗。
 * lovers は恋人（会っていて連絡先もある）、flags は足す保存フラグ、post はスタッフロールの後の並び（postEnding）。
 */
async function seed(page, { seen = false, done = false, won = true, lovers = [], flags = {}, post, playMs = PLAY_MS } = {}) {
  await page.evaluate(async ({ seen, done, won, lovers, flags, post, playMs }) => {
    const core = await import("./js/core/state.js");
    const value = core.newGame();
    const match = won ? ["ch5_second_cup_result", "ch5_second_cup_result_afterglow"] : ["ch5_second_cup_defeat"];
    const read = Object.fromEntries(["ch5_bridge_after_return", "ch5_opening", "ch5_unrecorded_day", "ch5_schedule_contact",
      "ch5_match_day_arrival", "ch5_copy_first_cup", "ch5_relationship_before_second_cup", ...match,
      "ch5_doctor_after_match", "ch5_return_to_tonari",
      "ending_start", "ending_normal", "ending_daily_smoke"].map(id => [id, true]));
    Object.assign(value, { chapter: 5, day: 60, slot: 1, phase: "cleared", money: 50000, stamina: 100,
      weatherSeed: 5, lovers: [...lovers], contacts: ["sumi", ...lovers], playMs });
    for (const id of lovers) value.met[id] = true;
    value.stats = { technique: 72, sense: 66, guts: 61, charm: 70, insight: 64 };
    value.statsAtChapterStart = { technique: 60, sense: 60, guts: 60, charm: 60, insight: 60 };
    value.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _ch3_cleared: true,
      _ch4_preview_seen: true, _ch4_cleared: true, _ch5_match_scheduled: true, _ch5_match_started: true, _ch5_cleared: true,
      ...(done ? { _ch5_staff_roll_done: true } : {}),
      _ch5: { startDay: 52, stage: 2, part: "cleared", titleSeen: true, read, scheduleDecision: "decide",
        aftermath: 2, finale: 3, finaleScenes: ["ending_start", "ending_normal", "ending_daily_smoke"], won,
        secondCup: null, ...(post ? { postEnding: post } : {}) }, ...flags };
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false, staffRollSeen: seen });
    core.saveConfig(); core.save();
  }, { seen, done, won, lovers, flags, post, playMs });
}
const PLAY_MS = (3 * 60 + 25) * 60000; // 3時間25分

/** リザルト（#2902）の各項目を読む */
const readResult = page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-test="result"] [data-test^="result-"]')]
  .filter(node => node.dataset.test !== "result-next")
  .map(node => [node.dataset.test.slice(7), node.querySelector(".result-value, .result-hero-value")?.textContent])));

async function openSlot(page, turbo = true) {
  await page.reload();
  await page.locator(dt("title-continue")).click();
  await arm(page, turbo);
}
async function loadSlot(page, turbo = true) {
  await openSlot(page, turbo);
  await page.locator(dt("ch5-complete")).waitFor({ timeout: 60000 });
}
// 初回のスタッフロール後は、同じ保存の再開と次の周回を「つづきから」で選べる。
async function openContinueChoices(page) {
  await page.locator(dt("title-continue")).click({ timeout: 30000 });
  assert.equal(await page.locator(dt("title-next-cycle")).count(), 0);
  await page.locator(dt("continue-resume")).waitFor();
  assert.match(await page.locator(dt("continue-cleared")).innerText(), /クリア後のデータ/);
}
async function resumeAfterRoll(page, turbo = true) {
  await openContinueChoices(page);
  await page.locator(dt("continue-resume")).click();
  await arm(page, turbo);
}
const nextCycleNote = "タイトルの「つづきから」で「クリア後のデータ」を選ぶと 2周目をはじめられます";
const scene = id => `${dt("ch5-scene")}[data-scene="${id}"]`;
const talk = id => `shuraba_talk_${id}`;
// 会話を開いたところ（自動送りを止めて）でロードし、読みかけの場面を確定しないことを確かめる。
async function loadMidRead(page) {
  await page.evaluate(async () => { (await import("./js/vn/engine.js")).vnTest.turbo = false; });
  await page.locator(dt("ch5-continue")).click();
  await page.locator("#vn.active").waitFor();
  await page.reload();
  await resumeAfterRoll(page);
}

// 役職は全て残し、同じ名前の間には別のクレジットを挟む。静止画でも同じまとまりで出す。
async function checkStaffGroups(page) {
  const staff = page.locator(".staff-roll-credit");
  assert.deepEqual(await staff.evaluateAll(groups => groups.map(group =>
    [...group.querySelectorAll(".staff-roll-role")].map(role => role.textContent))), [
    ["企画・監督", "シナリオ", "キャラクター原案"],
    ["グラフィック", "演出", "選曲・サウンド"],
    ["プログラム", "制作"],
  ]);
  assert.deepEqual(await staff.locator(".staff-roll-name").allTextContents(), ["あつき", "あつき", "あつき"]);
  assert.equal(await page.locator(".staff-roll-credit + .staff-roll-credit").count(), 0);
}

await sourceStageSuite("staff-roll", async check => {
  await check("first-roll-follows-the-chapter-end-radar-and-returns-to-title", async page => {
    await seed(page);
    await loadSlot(page);
    // 第五章・完: 章の伸びのレーダー。初回はスタッフロールへ進む前にタイトルへ抜けられない。
    await page.locator(`${dt("ch5-growth")} svg.radar`).waitFor();
    assert.equal(await page.locator(dt("ch5-complete-title")).count(), 0, "No way to skip the first roll via the title");
    assert.equal(await cycleMeta(page), null, "The next cycle stays locked until the first roll ends");
    await page.locator(dt("ch5-complete-credits")).click();
    await page.locator(dt("staff-roll")).waitFor();
    const shown = await page.evaluate(() => ({
      skippable: document.querySelector('[data-test="staff-roll"]')?.dataset.skippable,
      skip: document.querySelectorAll('[data-test="staff-roll-skip"]').length,
    }));
    assert.deepEqual(shown, { skippable: "no", skip: 0 });
    await readTenYears(page);
    // 流し終えたらリザルト。プレイ時間（保存の playMs に、開いてからの分が足される）と保存済みの記録だけを出す。
    await page.locator(dt("result")).waitFor({ timeout: 30000 });
    const result = await readResult(page);
    assert.match(result.playtime, /^3時間 2[5-9]分$/, result.playtime);
    assert.deepEqual({ ...result, playtime: undefined }, { playtime: undefined, match: "勝利", maxed: "0人", lovers: "なし", money: "50,000円" });
    assert.equal(await page.locator(`${dt("result")} .result-sub`).count(), 0, "A run counted from the start has no footnote");
    assert.equal(await page.locator(dt("result-next")).textContent(), "タイトルへ");
    assert.equal((await get(page)).flags._ch5_staff_roll_done, true, "The roll is recorded before the result");
    // リザルトからタイトルへ戻る。保存と端末の両方に「見た」が残り、真エンドとして次の周回が開く。
    await page.locator(dt("result-next")).click();
    await page.locator(dt("title-new")).waitFor({ timeout: 30000 });
    const saved = await get(page);
    assert.equal(saved.flags._ch5_staff_roll_done, true);
    assert.equal(saved.flags._ch5.part, "cleared");
    const config = await page.evaluate(async () => (await import("./js/core/state.js")).config);
    assert.equal(config.staffRollSeen, true);
    const cycle = await cycleMeta(page);
    assert.equal(cycle.unlocked, true);
    assert.deepEqual(cycle.trueEnds.map(end => end.cycleId), [saved.cycleId]);
    assert.equal(cycle.carryPackage.fromCycleId, saved.cycleId);
    assert.equal(cycle.carryPackage.fromCycle, 1);
    assert(saved.playMs >= PLAY_MS && saved.playMs < PLAY_MS + 10 * 60000, `Play time keeps counting: ${saved.playMs}`);
    // 見終えた保存を開くと、完了カードから見直せる（いつでも飛ばせて、カードへ戻る）。
    await resumeAfterRoll(page, false);
    await page.locator(dt("ch5-complete")).waitFor({ timeout: 60000 });
    await page.locator(dt("ch5-complete-title")).waitFor();
    const note = await page.locator(`${dt("ch5-complete")} .ch2-contest-note`).textContent();
    assert(note.includes(nextCycleNote), note);
    assert.equal((await cycleMeta(page)).trueEnds.length, 1, "Reopening the same run does not add a true end");
    await page.locator(dt("ch5-complete-credits")).click();
    await page.locator(dt("staff-roll-skip")).click();
    // 見直しの後もリザルトを出し、「もどる」で完了カードへ。
    await page.locator(dt("result")).waitFor({ timeout: 10000 });
    assert.equal(await page.locator(dt("result-next")).textContent(), "もどる");
    await page.locator(dt("result-next")).click();
    await page.locator(dt("ch5-complete")).waitFor({ timeout: 10000 });
  });

  await check("a-lost-match-also-opens-the-next-cycle-after-the-first-roll", async page => {
    await seed(page, { won: false });
    await loadSlot(page);
    const note = await page.locator(`${dt("ch5-complete")} .ch2-contest-note`).textContent();
    assert.doesNotMatch(note, /NEXT CYCLE|クリア後のデータ/);
    assert.equal(await cycleMeta(page), null);
    await page.locator(dt("ch5-complete-credits")).click();
    await page.locator(dt("result")).waitFor({ timeout: 30000 });
    assert.equal((await readResult(page)).match, "敗北");
    assert.equal(await page.locator(dt("ending-cycle")).count(), 0);
    await page.locator(dt("result-next")).click();
    await openContinueChoices(page);
    const saved = await get(page);
    assert.equal(saved.flags._ch5.won, false);
    assert.deepEqual((await cycleMeta(page)).trueEnds.map(end => end.cycleId), [saved.cycleId]);
    await page.locator(dt("continue-cancel")).click();
    await page.locator(dt("continue-cleared")).waitFor({ state: "detached" });
    assert.deepEqual(await get(page), saved, "Cancelling leaves the finished run intact");
  });

  await check("a-save-that-finished-the-roll-earlier-opens-the-next-cycle-from-the-end-card", async page => {
    // スタッフロールまで見終えた後に、この接続より前の版で止まっていた保存（メタ層が無い）。
    await seed(page, { done: true, seen: true });
    assert.equal(await cycleMeta(page), null);
    await loadSlot(page, false);
    const note = await page.locator(`${dt("ch5-complete")} .ch2-contest-note`).textContent();
    assert(note.includes(nextCycleNote), note);
    const saved = await get(page);
    const cycle = await cycleMeta(page);
    assert.equal(cycle.unlocked, true);
    assert.deepEqual(cycle.trueEnds.map(end => end.cycleId), [saved.cycleId]);
    // タイトルから2周目を始めると、オートセーブが新しい周回の第1章になる（恋人は引き継がない）。
    await page.locator(dt("ch5-complete-title")).click();
    await openContinueChoices(page);
    await page.locator(dt("continue-cleared")).click();
    await page.locator(dt("cycle-start")).click();
    await page.locator(dt("cycle-overwrite")).click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("suien_remake_save") || "null")?.cycle === 2);
    const next = await get(page);
    assert.equal(next.chapter, 1);
    assert.deepEqual(next.lovers, []);
    assert.notEqual(next.cycleId, saved.cycleId);
    assert.equal((await cycleMeta(page)).highestCycleStarted, 2);
  });

  // IR32: 恋人が2人。初回のスタッフロールの後はタイトルでなく修羅場（開始→二人の反応→謝罪→話し直しの決意）を続けて読み、
  // 話し直しは一人ずつカードから。読みかけでLOADしても同じ場面から。全員と話し直したらタイトルへ。以後は完了カード。
  await check("two-lovers-read-the-shuraba-and-talks-after-the-first-roll-then-title", async page => {
    const lovers = ["minto", "tsumugi"];
    await seed(page, { lovers });
    await loadSlot(page);
    const start = await get(page);
    await page.locator(dt("ch5-complete-credits")).click();
    await page.locator(dt("staff-roll")).waitFor();
    await page.locator(scene("shuraba_open")).waitFor({ timeout: 30000 });
    let saved = await get(page);
    assert.equal(saved.flags._ch5_staff_roll_done, true);
    assert.deepEqual(saved.flags._ch5.postEnding, { step: 0, unresolved: lovers, scenes: ["shuraba_open", "shuraba_minto",
      "shuraba_tsumugi", "shuraba_accountability", "ending_relationship_pending", talk("minto"), talk("tsumugi"),
      "shuraba_sumi_cover"] });
    assert.equal((await cycleMeta(page)).unlocked, true, "The true end is the roll; the talks come after it");
    assert.match(await page.locator(dt("ch5-scene")).innerText(), /後日のtonari/);
    await loadMidRead(page);
    await page.locator(scene("shuraba_open")).waitFor({ timeout: 60000 });
    assert.equal((await get(page)).flags._ch5.postEnding.step, 0, "A read cut off by LOAD commits nothing");
    // 修羅場は続けて読み、1人目の話し直しのカードで止まる。
    await page.locator(dt("ch5-continue")).click();
    await page.locator(scene(talk("minto"))).waitFor({ timeout: 60000 });
    saved = await get(page);
    assert.equal(saved.flags._ch5.postEnding.step, 5);
    assert.equal(saved.flags._story_shuraba_unresolved, true, "The apology leaves it unresolved");
    assert.deepEqual(saved.flags._ch5.postEnding.unresolved, lovers);
    const card = await page.locator(dt("ch5-scene")).innerText();
    assert(card.includes("話し直し") && card.includes("1人目／2人"), card);
    // 話し直しの途中でLOAD → 同じ人から。
    await loadMidRead(page);
    await page.locator(scene(talk("minto"))).waitFor({ timeout: 60000 });
    assert.deepEqual((await get(page)).flags._ch5.postEnding.unresolved, lovers, "A cut-off talk resolves nobody");
    await page.locator(dt("ch5-continue")).click();
    await page.locator(scene(talk("tsumugi"))).waitFor({ timeout: 60000 });
    assert.match(await page.locator(dt("ch5-scene")).innerText(), /2人目／2人/);
    assert.deepEqual((await get(page)).flags._ch5.postEnding.unresolved, ["tsumugi"]);
    await page.locator(dt("ch5-continue")).click();
    // 最後の話し直しの後は、閉店後のtonariでスミさんの締め（STK12）を自分のカードから読む。
    await page.locator(scene("shuraba_sumi_cover")).waitFor({ timeout: 60000 });
    assert.match(await page.locator(dt("ch5-scene")).innerText(), /閉店後のtonari/);
    assert.deepEqual((await get(page)).flags._ch5.postEnding.unresolved, [], "Everyone talked before the closing");
    await page.locator(dt("ch5-continue")).click();
    await readTenYears(page);
    // 締めまで読み終えたらリザルト。恋人は二人とも残る。
    await page.locator(dt("result")).waitFor({ timeout: 30000 });
    const result = await readResult(page);
    assert.equal(result.maxed, "2人");
    assert.equal(result.lovers.split("・").length, 2, result.lovers);
    await page.locator(dt("result-next")).click();
    await page.locator(dt("title-new")).waitFor({ timeout: 30000 });
    saved = await get(page);
    assert.equal(saved.flags._ch5.postEnding.step, 8);
    assert.deepEqual(saved.flags._ch5.postEnding.unresolved, []);
    assert.equal(saved.flags._story_shuraba_unresolved, undefined, "Released after both talks");
    assert.deepEqual(saved.lovers, lovers, "Nobody is dumped or forgiven by the talk");
    for (const key of ["money", "stats", "day", "slot", "stamina", "phase"]) assert.deepEqual(saved[key], start[key], key);
    assert.deepEqual(saved.flags._ch5.finaleScenes, start.flags._ch5.finaleScenes, "The finale is not rewritten");
    // 読み終えた保存は完了カードから。修羅場は繰り返さない。
    await resumeAfterRoll(page);
    await page.locator(dt("ch5-complete")).waitFor({ timeout: 60000 });
    await page.locator(dt("ch5-complete-title")).waitFor();
  });

  // この接続より前にスタッフロールまで見終えた3人の恋人の保存は、開くと修羅場から。修羅場の途中の保存は続きから。
  // 打ち上げで修羅場が済んでいれば、二度起こさず話し直しの決意から。
  await check("old-and-mid-conflict-saves-resume-the-post-ending-at-the-right-scene", async page => {
    const lovers = ["rio", "ageha", "hiyori"];
    await seed(page, { done: true, seen: true, lovers });
    await openSlot(page);
    await page.locator(scene("shuraba_open")).waitFor({ timeout: 60000 });
    assert.equal((await get(page)).flags._ch5.postEnding.scenes.length, 10);
    const scenes = ["shuraba_open", "shuraba_rio", "shuraba_ageha", "shuraba_hiyori", "shuraba_accountability",
      "ending_relationship_pending", ...lovers.map(talk)];
    await seed(page, { done: true, seen: true, lovers, post: { scenes, step: 2, unresolved: lovers } });
    await openSlot(page);
    await page.locator(scene("shuraba_ageha")).waitFor({ timeout: 60000 });
    await page.locator(dt("ch5-continue")).click();
    await page.locator(scene(talk("rio"))).waitFor({ timeout: 60000 });
    assert.match(await page.locator(dt("ch5-scene")).innerText(), /1人目／3人/);
    const read = (await get(page)).flags._ch5.read;
    for (const id of scenes.slice(2, 6)) assert.equal(read[id], true, id);
    assert.equal(read.shuraba_rio, undefined, "Scenes read before the save are not replayed");
    await seed(page, { done: true, seen: true, lovers: ["tsumugi", "mashiro"],
      flags: { _ch5_after_party: true, _story_shuraba_unresolved: true } });
    await openSlot(page);
    await page.locator(scene("ending_relationship_pending")).waitFor({ timeout: 60000 });
    await page.locator(dt("ch5-continue")).click();
    await page.locator(scene(talk("tsumugi"))).waitFor({ timeout: 60000 });
    assert.equal((await get(page)).flags._ch5.read.shuraba_open, undefined, "The party already had the conflict");
  });

  // #2815: ヌール（ドバイ・テレビ電話）が加わるスタッフロールの後の修羅場は、開始より前に着信をつなぐ。
  // 打ち上げで反応まで読んだ恋人の記録があれば、その後に恋人になった相手（凛想）は話し直しへ送らない。
  await check("post-roll-shuraba-connects-noor-first-and-skips-a-lover-who-did-not-react", async page => {
    await seed(page, { done: true, seen: true, lovers: ["noor", "tsumugi"], flags: { _ch5_after_party: true } });
    await openSlot(page);
    await page.locator(scene("shuraba_noor_call")).waitFor({ timeout: 60000 });
    assert.deepEqual((await get(page)).flags._ch5.postEnding.scenes.slice(0, 2), ["shuraba_noor_call", "shuraba_open"]);
    await page.locator(dt("ch5-continue")).click();
    await page.locator(scene(talk("noor"))).waitFor({ timeout: 60000 });
    const read = (await get(page)).flags._ch5.read;
    for (const id of ["shuraba_noor_call", "shuraba_open", "shuraba_noor", "shuraba_tsumugi"]) assert.equal(read[id], true, id);
    await seed(page, { done: true, seen: true, lovers: ["tsumugi", "minto", "rio"],
      flags: { _ch5_after_party: true, _story_shuraba_unresolved: true, _ch5_party_conflict: ["tsumugi", "minto"] } });
    await openSlot(page);
    await page.locator(scene("ending_relationship_pending")).waitFor({ timeout: 60000 });
    const post = (await get(page)).flags._ch5.postEnding;
    assert.deepEqual(post.unresolved, ["tsumugi", "minto"]);
    assert(!post.scenes.includes(talk("rio")), "Rio did not react at the party, so her talk is not read");
    await page.locator(dt("ch5-continue")).click();
    await page.locator(scene(talk("tsumugi"))).waitFor({ timeout: 60000 });
    const lines = await page.evaluate(async () => (await import("./js/vn/engine.js")).backlog().map(row => row.text));
    assert(lines.some(text => text.includes("他にも恋人がいました")), "Hajime tells the one later partner directly");
    assert(lines.some(text => text.includes("考える時間をちょうだい")), "Rio gives her own answer on the call");
    assert(!lines.some(text => text.includes("「説明して」って言ったよね")), "There was no earlier request to explain");
  });

  // 2026-12-05（Issue #4690）: 打ち上げの修羅場のお開きの後にスミさんの締めを読んでいれば、スタッフロールの後には読まない（二度読まない）。
  // 最後の話し直しの後は、そのまま締めのリザルトへ。
  await check("post-roll-skips-sumi-cover-already-read-at-the-party", async page => {
    const lovers = ["minto", "tsumugi"];
    await seed(page, { done: true, seen: true, lovers,
      flags: { _ch5_after_party: true, _story_shuraba_unresolved: true, _ch5_party_conflict: lovers, _ch5_party_sumi_cover: true } });
    await openSlot(page);
    await page.locator(scene("ending_relationship_pending")).waitFor({ timeout: 60000 });
    assert.deepEqual((await get(page)).flags._ch5.postEnding.scenes, ["ending_relationship_pending", talk("minto"), talk("tsumugi")],
      "No Sumi talk in the post-credits plan");
    await page.locator(dt("ch5-continue")).click();
    await page.locator(scene(talk("minto"))).waitFor({ timeout: 60000 });
    await page.locator(dt("ch5-continue")).click();
    await page.locator(scene(talk("tsumugi"))).waitFor({ timeout: 60000 });
    await page.locator(dt("ch5-continue")).click();
    await page.locator(dt("result")).waitFor({ timeout: 30000 });
    assert.equal((await get(page)).flags._ch5.read.shuraba_sumi_cover, undefined, "Not read twice");
  });

  await check("vertical-ten-years-resume-and-next-cycle", async page => {
    await seed(page, { seen: true, done: true });
    const tap = id => page.locator(dt(id)).tap();
    // 一度開いた保存はクリア後のデータを持つので、「つづきから」は再開とクリア後のデータを選ぶ（openContinueChoices と同じ）。
    const resume = async ({ choose = true } = {}) => {
      await page.reload();
      await page.locator(".vt-tt-ready").waitFor();
      await tap("vt-title-continue");
      if (choose) await tap("vt-continue-resume");
    };
    // 接続前に勝っていた保存。完了カードから読める。
    await resume({ choose: false });
    await tap("ch5-ten-years");
    await page.locator(dt("ten-years")).waitFor();
    const lines = await page.evaluate(async () => (await import("./js/core/data.js")).DB.dialogues.ending_ten_years.lines);
    const gallery = lines.findIndex(line => line.cue === "gallery");
    for (let i = 0; i < gallery; i++) await tap("ten-years-next");
    await page.locator('.ten-years[data-picture="gallery"]').waitFor();
    await resume();
    await page.locator('.ten-years[data-picture="gallery"]').waitFor();
    for (let i = gallery; i < lines.length; i++) await tap("ten-years-next");
    await tap("ending-cycle");
    await tap("sheet-cycle-cancel");
    await tap("ending-cycle");
    await tap("sheet-cycle-start");
    await tap("vt-cycle-overwrite-cancel");
    const previous = await get(page);
    assert.equal(previous.chapter, 5);
    assert.equal(previous.flags._ch5.tenYears, lines.length);
    await resume();
    await tap("ending-cycle");
    await tap("sheet-cycle-start");
    await tap("vt-cycle-overwrite");
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("suien_remake_save"))?.flags?._ch1_opening);
    const next = await get(page);
    assert.equal(next.cycle, 2);
    assert.equal(next.chapter, 1);
    assert.equal(next.money, previous.money);
    assert.notEqual(next.cycleId, previous.cycleId);
    assert.equal(next.flags._ch5, undefined);
    assert.equal((await cycleMeta(page)).highestCycleStarted, 2);
  }, { pageEntry: `${baseURL}?look=vertical&verticalOnly=1`, pageReadySelector: dt("vt-title-new"),
    viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });

  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 780, height: 781 }]) {
    await check(`portrait-credit-pages-fit-${viewport.width}`, async page => {
      await seed(page, { seen: true });
      await page.evaluate(async () => {
        const { playStaffRoll } = await import("./js/scenes/staff-roll.js");
        void playStaffRoll();
      });
      const pages = page.locator('#stage[data-portrait-scene="ending"] .staff-roll[data-mode="pages"]');
      await checkStaffGroups(page);
      const result = await pages.evaluate(async host => {
        await new Promise(requestAnimationFrame);
        await document.fonts.ready;
        const frame = host.getBoundingClientRect();
        const skip = host.querySelector(".staff-roll-skip").getBoundingClientRect();
        return {
          pages: host.querySelectorAll(".staff-roll-music").length,
          outside: [...host.querySelectorAll("section, p, h1")].filter(node => {
            const r = node.getBoundingClientRect();
            return r.left < frame.left - 1 || r.right > frame.right + 1 || r.top < frame.top - 1
              || r.bottom > skip.top + 1 || node.scrollWidth > node.clientWidth + 1;
          }).map(node => node.textContent.slice(0, 48)),
        };
      });
      assert(result.pages > 1, "Long credits use multiple pages when motion is reduced");
      assert.deepEqual(result.outside, []);
    }, { pageEntry: `${baseURL}?look=vertical&verticalOnly=1`, pageReadySelector: dt("vt-title-new"),
      viewport, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  }

  await check("first-roll-ignores-keys-and-clicks-until-it-ends", async page => {
    await seed(page);
    const started = await page.evaluate(async () => {
      const { playStaffRoll } = await import("./js/scenes/staff-roll.js");
      window.rollDone = playStaffRoll({ durationMs: 5000 });
      return true;
    });
    assert(started);
    await page.locator(dt("staff-roll")).waitFor();
    // 名前はすべて「あつき」。あつきの役職に「作曲」は無く、他の作者の曲は「使用楽曲」の欄に作者と配布元つきで並ぶ。
    const text = await page.locator(dt("staff-roll")).textContent();
    assert(text.includes("水煙前線 -EN:CODE-") && text.includes("Thank you for playing"), text);
    await checkStaffGroups(page);
    assert.equal(await page.locator(".staff-roll-music .staff-roll-role").textContent(), "使用楽曲");
    assert.deepEqual(await page.locator(".staff-roll-source").allTextContents(), ["音楽：魔王魂", "音楽：甘茶の音楽工房", "音楽：OpenGameArt.org（CC0）", "音楽：Kevin MacLeod（incompetech.com）– Licensed under Creative Commons: By Attribution 4.0 License http://creativecommons.org/licenses/by/4.0/"]);
    assert.deepEqual(await page.locator(".staff-roll-song-credit").allTextContents(),
      ["作曲 秋山裕和（H/MIX GALLERY）", "作曲 shimtone（OpenTracks）", "作曲 オオヒラセイジ（OpenTracks）", "作曲 Napi（M-ART）",
        "作曲 魔王魂", "作曲 甘茶（甘茶の音楽工房）",
        "作曲 Kevin MacLeod（incompetech.com・CC BY 4.0）", "音楽：BGMer – https://bgmer.net/",
        ...["Eldritch Grim", "Aureolus_Omicron", "congusbongus", "TAD", "controllerhead", "yd", "Kistol", "northivanastan", "Bobjt",
            "omfgdude", "Umplix", "MintoDog", "Spring Spring", "Centurion_of_war", "tebruno99", "Pro Sensory"]
          .map(name => `作曲 ${name}（OpenGameArt・CC0）`)]);
    // 同じ作者の曲をまとめても、すべての曲名が正しい名義と同じ組に残る。
    const songs = await page.locator(".staff-roll-song").evaluateAll(groups => groups.map(group => [
      group.querySelector(".staff-roll-song-credit").textContent,
      ...[...group.querySelectorAll(".staff-roll-song-title")].map(title => title.textContent),
    ]));
    assert.equal(await page.locator(".staff-roll-song-title").count(), 29);
    assert.deepEqual(songs.filter(group => group.length > 2), [
      ["作曲 魔王魂", "「民族12 アラブの商人」", "「民族08 ピラミッド アレンジ版」", "「民族05」"],
      ["作曲 Aureolus_Omicron（OpenGameArt・CC0）", "「musicbox2_cute_tune」", "「musicbox1_spooky_waltz」"],
      ["作曲 yd（OpenGameArt・CC0）", "「Space Music: Out There」", "「Desert theme」"],
      ["作曲 Kistol（OpenGameArt・CC0）", "「Hot Springs Town」", "「Daisy」"],
    ]);
    assert.equal(await page.locator(".staff-roll-sound").textContent(), "効果音：ポケットサウンド – https://pocket-se.info/");
    assert.deepEqual(await page.locator(".staff-roll-sound-main p").allTextContents(),
      ["効果音（本編UI・場面転換）：Kenney – Interface Sounds / Music Jingles（CC0） – https://kenney.nl/",
        "効果音（本編）：OpenGameArt – eXpl0it3r「Applause in a large hall or church」/ Spring Spring「Purchasing Sound Effect」「Pleasing Bell Sound Effect」/ syncopika「coin sounds」/ Till Behrend「Glass Break」/ themightyglider「Camera」/ Kerzoven「Cat Purr & Meow」/ IgnasD「Meow」/ AntumDeluge「Fire Crackling」（CC0） – https://opengameart.org/",
        "効果音（本編）：OpenGameArt – Iwan Gabovitch「Door open, door close」/ Brandon Morris「Completion sound.」/ isaiah658「Ambient Bird Sounds」（CC0） – https://opengameart.org/",
        "効果音（福引）：Soundza – SoundKit ／ flush – 16bit Success sound ／ Aidan_Walker – Boardgame piece wobbles（CC0）"]);
    assert.deepEqual((await page.locator(".staff-roll-sound-axe p").allTextContents()).map(t => t.split("：")[1].split(" – ")[0]),
      ["Kenney", "Freesound"]);
    for (const name of ["Jofae", "craigsmith", "qubodup", "plasterbrain", "IndyArts"]) assert(text.includes(name), name + " is credited");
    assert.deepEqual((await page.locator(".staff-roll-sound-camel p").allTextContents()).map(t => t.split("：")[1].split(" – ")[0]),
      ["Mixkit Sound Effects（Free License）", "Kenney", "Joseph Sardin（BigSoundBank / La Sonothèque）（CC0）", "AntumDeluge（原音 craigsmith / Freesound 437937）（CC0）"]);
    assert.deepEqual((await page.locator(".staff-roll-sound-desert p").allTextContents()).map(t => t.split("：")[1].split(" – ")[0]),
      ["Mixkit Sound Effects（Free License）", "Kenney", "Joseph Sardin（BigSoundBank / La Sonothèque）（CC0）"]);
    assert(text.includes("間接照明とブラックコーヒー"), "Daily BGM is credited now that the OpenTracks source is recorded");
    assert(!text.includes("Shared Discovery") && !text.includes("Aiming groove"), "Owner-made Suno tracks stay off the third-party list until the owner decides");
    assert.deepEqual(await page.locator(".staff-roll-sound-trpg p").allTextContents(),
      ["効果音（TRPG）：Kenney – Casino Audio / RPG Audio / Music Jingles（CC0） – https://kenney.nl/"]);
    const firebrand = page.locator(".staff-roll-song").filter({ hasText: "Firebrand" });
    assert.match(await firebrand.textContent(), /Kevin MacLeod.*creativecommons\.org\/licenses\/by\/4\.0\/.*抜粋.*ループ.*音量.*USUAN1100830/);
    assert(text.includes("EMGコール"));
    for (const name of ["oresamp", "Mullnet", "DJ_SoMaR", "RutgerMuller", "AmberdeMeillon", "3bagbrew",
      "Joseph SARDIN", "Kenney – UI Audio", "Fupi「Win Jingle」", "VSCO 2 Community Edition", "Virtuosity Drums",
      "Kokoro-82M", "thewh1teagle", "Alice と Emma",
      "Kyutai", "KevinAHM", "Cosette：Expresso", "Jean：EARS", "Javert", "CC BY-NC 4.0", "Created with Grok"])
      assert(text.includes(name), name + " is credited");
    const dj = (await page.locator(".staff-roll-dj").allTextContents()).join("");
    for (const title of ["Funky House", "Sewer Nightclub", "Magpie", "Trance City", "Chronos", "Goodnightmare",
      "Shenzhen Nightlife", "Espelhar", "Synthwave House", "Housecopter", "Straight & Ruff", "Technomania 101",
      "Disco Boogie", "Electro Swing", "Dawn of Hope", "Sky Trance", "Keep On Movin'"]) assert(dj.includes(`「${title}」`), title);
    // #3726 B-9: 同梱しているアイコン・書体・BudouX・QRコードのライセンス。
    assert.deepEqual(await page.locator(".staff-roll-licenses p").allTextContents(),
      ["操作のアイコン：Phosphor Icons – MIT License",
        "水煙VSのアイコン：Pixel Icon Library（HackerNoon） – CC BY 4.0（creativecommons.org/licenses/by/4.0）・色と一部の形を変更",
        "水煙VSの演出：Free VFX asset pack（CodeManu） – CC0 1.0",
        "フォント：Noto Sans JP（Adobe・Google）／Zen Old Mincho（The Zen Old Mincho Project Authors）／DotGothic16（The DotGothic16 Project Authors） – SIL Open Font License 1.1",
        "フォント：Zen Kaku Gothic New（The Zen Kaku Gothic Project Authors）／Yomogi（The Yomogi Project Authors） – SIL Open Font License 1.1",
        "フォント：Mochiy Pop One（The MochiyPop Project Authors）／Barlow Condensed（The Barlow Project Authors）／Jersey（The Soft Type Project Authors） – SIL Open Font License 1.1",
        "フォント：PixelMplus12（itouhiro・M+ FONTS PROJECT） – M+ FONTS License",
        "日本語の改行：BudouX（Google LLC） – Apache License 2.0",
        "復旧カードのQRコード生成：uqr（Project Nayuki・Anthony Fu） – MIT License",
        "復旧カードのQRコード読取：jsQR – Apache License 2.0"]);
    for (const key of ["Escape", "Enter", " "]) await page.keyboard.press(key);
    await page.locator(dt("staff-roll")).click({ position: { x: 640, y: 360 } });
    await page.waitForTimeout(1500);
    assert.equal(await page.locator(`${dt("staff-roll")}.ending`).count(), 0, "Still rolling after keys and clicks");
    assert.deepEqual(await page.evaluate(() => window.rollDone), { skipped: false });
  });

  await check("a-device-that-saw-the-roll-can-skip-it-on-a-new-playthrough", async page => {
    await seed(page, { seen: true });
    await loadSlot(page, false);
    await page.locator(dt("ch5-complete-credits")).click();
    assert.equal(await page.locator(dt("staff-roll")).getAttribute("data-skippable"), "yes");
    await page.keyboard.press("Escape");
    await readTenYears(page);
    await page.locator(dt("result-next")).click({ timeout: 30000 });
    await page.locator(dt("title-new")).waitFor({ timeout: 30000 });
    assert.equal((await get(page)).flags._ch5_staff_roll_done, true, "A skipped roll still counts as watched");
  });

  await check("reduced-motion-shows-pages-and-reaches-the-end", async page => {
    await seed(page);
    const result = await page.evaluate(async () => {
      const { playStaffRoll } = await import("./js/scenes/staff-roll.js");
      const done = playStaffRoll({ durationMs: 1200 });
      await new Promise(requestAnimationFrame);
      const mode = document.querySelector('[data-test="staff-roll"]').dataset.mode;
      return { mode, ...(await done) };
    });
    assert.deepEqual(result, { mode: "pages", skipped: false });
    assert.equal(await page.locator(".staff-roll-closing.on").count(), 1, "The last page stays on the closing line");
  }, { reducedMotion: "reduce" });

  for (const [label, viewport] of [["pc", { width: 1280, height: 720 }], ["phone-landscape", { width: 844, height: 390 }]]) {
    await check(`credits-fit-the-stage-${label}`, async page => {
      await seed(page);
      const layout = await page.evaluate(async () => {
        const { playStaffRoll } = await import("./js/scenes/staff-roll.js");
        void playStaffRoll({ durationMs: 60000 });
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        const host = document.querySelector('[data-test="staff-roll"]');
        const rect = host.getBoundingClientRect();
        const items = [...host.querySelectorAll("h1, p")];
        return {
          overflow: host.scrollWidth > host.clientWidth + 1,
          outside: items.filter(node => {
            const r = node.getBoundingClientRect();
            return r.left < rect.left - 1 || r.right > rect.right + 1;
          }).map(node => node.textContent),
          smallest: Math.min(...items.map(node => parseFloat(getComputedStyle(node).fontSize))),
          width: host.offsetWidth, height: host.offsetHeight,
        };
      });
      assert.equal(layout.overflow, false);
      assert.deepEqual(layout.outside, []);
      assert(layout.smallest >= 24, `Credits stay large on the 1280x720 stage: ${layout.smallest}px`);
      assert.deepEqual([layout.width, layout.height], [1280, 720]);
    }, { viewport, ...(label === "pc" ? {} : { hasTouch: true, isMobile: true }) });

    // リザルト（#2902）も一番項目が多い形（2周目・恋人3人・数え始める前の保存）で、ステージの中に収まる。
    await check(`result-fits-the-stage-${label}`, async page => {
      await seed(page, { lovers: ["minto", "tsumugi", "hiyori"] });
      const layout = await page.evaluate(async () => {
        const core = await import("./js/core/state.js");
        Object.assign(core.state, { cycle: 2, playMsFull: false, playMs: 123 * 3600000 + 4 * 60000, money: 1234567 });
        const { playResult } = await import("./js/scenes/result.js");
        void playResult(core.state, { match: { won: false, tally: { hajime: 14, machine: 16 } } });
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        const host = document.querySelector('[data-test="result"]');
        const rect = host.getBoundingClientRect();
        const items = [...host.querySelectorAll("h1, p, button")];
        return {
          outside: items.filter(node => {
            const r = node.getBoundingClientRect();
            return r.left < rect.left - 1 || r.right > rect.right + 1 || r.top < rect.top - 1 || r.bottom > rect.bottom + 1;
          }).map(node => node.textContent),
          smallest: Math.min(...items.map(node => parseFloat(getComputedStyle(node).fontSize))),
          text: host.innerText,
          width: host.offsetWidth, height: host.offsetHeight,
        };
      });
      assert.deepEqual(layout.outside, []);
      assert(layout.smallest >= 16, `Result text stays readable: ${layout.smallest}px`);
      for (const part of ["2周目", "123時間 04分", "記録を始める前の分は含みません", "敗北", "挙手 14 対 16", "3人", "1,234,567円"]) {
        assert(layout.text.includes(part), `${part} in ${layout.text}`);
      }
      assert.deepEqual([layout.width, layout.height], [1280, 720]);
    }, { viewport, ...(label === "pc" ? {} : { hasTouch: true, isMobile: true }) });
  }
});


