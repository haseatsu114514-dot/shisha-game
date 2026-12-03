// アワード（PS風のトロフィー・#4619）: 一覧と絵、保存した state からの判定、初回の静かな補完、獲得の知らせ（一度だけ）、
// プラチナ、記録の正規化と引っ越しの統合、試遊ページで記録しないこと。
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) };
const core = await import("../js/core/state.js");
const { on } = await import("../js/core/bus.js");
const A = await import("../js/core/awards.js");
const D = await import("../js/core/awards-data.js");
const { AFFINITY_RANK_PTS } = await import("../js/core/stats.js");
const T = await import("../js/core/play-tiers.js");
const { TRANSFER_PROGRESS_KEYS, parseTransferProgress, mergedTransferProgress } = await import("../js/core/transfer-progress.js");
const { MINTO_CHEKIS } = await import("../js/core/minto-cheki-data.js");

const root = new URL("../", import.meta.url);
// CI の quick は画像を取り出さない sparse checkout なので、Git に登録済みの絵も「ある」と数える
let tracked = new Set();
try { tracked = new Set(execFileSync("git", ["ls-files", "--", "img/ui/awards"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean)); } catch { /* git なし */ }
const hasFile = rel => fs.existsSync(new URL(rel, root)) || tracked.has(rel);
const events = [];
on("award-earned", e => events.push(e.id));
const reset = () => { storage.clear(); A.resetAwardsMemory(); events.length = 0; };

// ---- 一覧: 42個（ゲーム系15・ユニーク系8・人ごと19）、IDは一意、絵と等級の杯がある
{
  assert.equal(D.AWARDS.length, 42);
  assert.equal(D.AWARDS.filter(a => a.kind === "game").length, 15);
  assert.equal(D.AWARDS.filter(a => a.kind === "unique").length, 8);
  assert.equal(D.AWARDS.filter(a => a.kind === "character").length, 19);
  assert.equal(D.AWARDS.filter(a => a.id.startsWith("lover_")).length, 0, "恋人は♥5に一本化（恋人は♥5でないとなれない）");
  assert.equal(new Set(D.AWARDS.map(a => a.id)).size, 42, "ids are unique");
  assert.equal(D.AWARDS.filter(a => a.tier === "platinum").length, 1);
  assert.equal(D.PLATINUM_TARGETS.length, 22);
  for (const a of D.AWARDS) {
    assert(Object.hasOwn(D.AWARD_TIERS, a.tier), `${a.id}: tier`);
    assert(a.name && a.condition, `${a.id}: name and condition`);
    assert(hasFile(D.awardIcon(a.id)), `${a.id}: icon file`);
    // 獲得前の判定は state から読むか、確定した所から授与する（SSS・手札のままで）。プラチナは自動
    assert(Object.hasOwn(A.AWARD_CHECKS, a.id) || ["smoke_three_stars", "no_shuffle", "axe_ace", "platinum"].includes(a.id), `${a.id}: has a trigger`);
  }
  for (const frame of Object.values(D.AWARD_FRAMES)) assert(hasFile(frame), `${frame} exists`);
  // プラチナの対象は人ごとのアワードを除く22個
  assert(D.PLATINUM_TARGETS.every(id => D.AWARD_BY_ID[id].kind !== "character"));
  for (const tier of Object.values(D.AWARD_TIERS)) assert(hasFile(tier.cup) && hasFile(tier.frame), `${tier.cup} / ${tier.frame} exist`);
  // 等級は難しさで（2026-12-03 オーナー「ランク分け再度やって難易度に相応しいのを」）:
  // ゴールドは腕前の挑戦だけ。勝つまでやり直せる大会の1位と第1〜4章のクリアはブロンズ。第5章クリア（全クリア）はシルバー
  const tierOf = id => D.AWARD_BY_ID[id].tier;
  assert.deepEqual(D.AWARDS.filter(a => a.tier === "gold").map(a => a.id).sort(), ["axe_ace", "camel_win", "ch5_win", "smoke_three_stars"]);
  for (const id of ["first_crown", "ch1_clear", "ch2_clear", "ch3_clear", "ch4_win", "ch4_clear", "holiday_short"]) assert.equal(tierOf(id), "bronze", id);
  assert.equal(tierOf("ch5_clear"), "silver");
  // 人ごと: 締めくくりが第3章以降（東京・ドバイの短い期間）の人はシルバー、第1〜2章からの人はブロンズ
  const late = ["mashiro", "ayatori", "steve", "volk", "master_hookah", "da_silva", "sheikh", "noor"];
  for (const c of D.AWARD_CHARACTERS) assert.equal(tierOf(`bond_${c.id}`), late.includes(c.id) ? "silver" : "bronze", c.id);
  assert.deepEqual(D.AWARD_TIER_ORDER, ["platinum", "gold", "silver", "bronze"]);
  // 隠しアワードは博士戦と恋愛の2つ
  assert.deepEqual(D.AWARDS.filter(a => a.hidden).map(a => a.id).sort(), ["ch5_win", "two_timer"]);
}

// ---- ギャラリーの未獲得ヒント: 23個すべてに手がかりを出し、名前や先の固有名を漏らさない
{
  const spoilers = [
    "SMOKE CROWN CUP", "HAZE: OPEN CLOUD", "NATIONAL TOKYO", "HAZE: GRAND SMOKE",
    "SHISHA-9000", "PEPPERMINT", "MELTY PUFF", "東京", "ドバイ", "世界大会", "博士戦", "プチ修羅場",
  ];
  for (const a of D.AWARDS) {
    const hint = a.locked || a.condition;
    assert.equal(typeof hint, "string", `${a.id}: hint is text`);
    assert(hint.trim().length > 0 && hint.endsWith("。"), `${a.id}: hint exists and ends as a sentence`);
    assert(!hint.includes(a.name), `${a.id}: hint does not reveal its award name`);
    for (const spoiler of spoilers) assert(!hint.includes(spoiler), `${a.id}: hint does not reveal ${spoiler}`);
  }
  for (const id of ["ch5_win", "two_timer"]) assert(D.AWARD_BY_ID[id].locked, `${id}: hidden award has a hint`);
}

// ---- 写した定数が正本と一致する
{
  const routes = JSON.parse(fs.readFileSync(new URL("../../data/story_routes.json", import.meta.url), "utf8"));
  assert.deepEqual([...A.AWARD_HEROINES], routes.heroine_ids, "heroines = story_routes.json heroine_ids");
  assert.equal(A.HEART3_POINTS, AFFINITY_RANK_PTS[3], "♥3 points = core/stats.js");
  assert.equal(A.HEART5_POINTS, AFFINITY_RANK_PTS[5], "♥5 points = core/stats.js");
  // 人ごと: ♥5 は好感度のある全員（AFFINITY_CHARACTERS の順）、恋人は攻略対象の全員
  assert.deepEqual(D.AWARD_CHARACTERS.map(c => c.id), [...core.AFFINITY_CHARACTERS]);
  assert.deepEqual(D.AWARD_CHARACTERS.filter(c => c.lover).map(c => c.id).sort(), [...routes.heroine_ids].sort());
  // 呼び名は data/characters.json（core/data.js の realName と同じ取り出し方）
  const people = Object.fromEntries(JSON.parse(fs.readFileSync(new URL("../../data/characters.json", import.meta.url), "utf8")).map(c => [c.id, c]));
  const realName = id => {
    const c = people[id];
    if (c.display_name) return c.display_name;
    const outer = c.name.replace(/（[^）]*）/g, "");
    if (outer.includes(" / ")) return outer.split(" / ")[0].trim();
    const inParen = /（[^）]*\/\s*([^）]+)）/.exec(c.name);
    return inParen ? inParen[1].trim() : outer.replace(/\s+/g, "").trim();
  };
  for (const c of D.AWARD_CHARACTERS) assert.equal(c.label, realName(c.id), `${c.id} label`);
  assert.equal(D.AWARD_BY_ID.bond_sumi.name, "スミさんとの絆");
  assert.equal(D.AWARD_BY_ID.bond_minto.name, "みんととの絆");
  // 斧とラクダは段のクリア（上級A・3位以内）ではなく、いちばん上の成績（上級S・上級大会の1位）
  assert.deepEqual([D.AWARD_BY_ID.axe_ace.tier, D.AWARD_BY_ID.camel_win.tier], ["gold", "gold"]);
  assert.equal(D.AWARD_BY_ID.axe_pro, undefined); assert.equal(D.AWARD_BY_ID.camel_podium, undefined);
  for (const game of A.HOLIDAY_GAMES) assert(Object.hasOwn(T.TIER_GAMES, game), `${game} is a tiered game`);
}

// ---- 判定: 保存した state だけで読む
const met = (value, progress = null) => new Set(A.awardsMetBy(value, progress));
{
  const s = core.newState();
  assert.equal(met(s).size, 0, "a new game meets nothing");

  // 第1章: 1位が発表されるまで（lastRank=1 の保存）は「最初の王冠」を出さない
  Object.assign(s, { chapter: 1, phase: "tournament" });
  s.tournament.lastRank = 1;
  s.tournament.victory = { step: 0, revealed: false };
  assert(!met(s).has("first_crown"), "not before the reveal");
  s.tournament.victory.revealed = true;
  assert(met(s).has("first_crown"), "after the reveal");
  assert(!met(s).has("ch1_clear"));
  s.phase = "cleared";
  assert(met(s).has("ch1_clear") && met(s).has("first_crown"));

  // 章クリアの旗
  const later = core.newState();
  Object.assign(later.flags, { _ch1_cleared: true, _ch2_cleared: true, _ch3_cleared: true, _ch4_cleared: true });
  for (const id of ["first_crown", "ch1_clear", "ch2_clear", "ch3_clear", "ch4_win", "ch4_clear"]) assert(met(later).has(id), id);
  assert(!met(later).has("ch5_clear") && !met(later).has("ch5_win"));
  // 第4章の勝ちの台本を読んだ保存（章クリア前）
  const ch4 = core.newState();
  ch4.flags._ch4 = { read: { ch4_final: true } };
  assert(met(ch4).has("ch4_win"));

  // 第5章: 負け・同数（won=false）では博士戦のアワードを出さない。勝ちの台本の既読か won=true で出す
  const ch5 = core.newState();
  ch5.flags._ch5 = { won: false, read: { ch5_second_cup_defeat: true } };
  assert(!met(ch5).has("ch5_win"));
  ch5.flags._ch5 = { won: null, read: { ch5_second_cup_result: true } };
  assert(met(ch5).has("ch5_win"));
  ch5.flags._ch5_cleared = true;
  assert(met(ch5).has("ch5_clear"));

  // 恋人・好感度（♥3が3人同時。恋人は♥5扱い）
  const love = core.newState();
  love.lovers = ["minto"];
  love.affinity = { tsumugi: 33, ageha: 32, sumi: 99, naru: 99 };
  assert(met(love).has("first_lover"));
  assert(!met(love).has("wide_circle"), "two heroines (sumi/naru are not heroines)");
  love.affinity.ageha = 33;
  assert(met(love).has("wide_circle"));

  // 店番
  const floor = core.newState();
  floor.flags._tonari_floor = { nights: 1, best: "ok", fans: 1, top: 0 };
  assert(met(floor).has("first_shift") && !met(floor).has("three_shops"));
  floor.flags._mukai_floor = { nights: 2 }; floor.flags._dubai_floor = { nights: 1 };
  assert(met(floor).has("three_shops"));

  // ミニゲームの段
  const play = core.newState();
  T.recordTierClear(play, "axe", "hard");
  assert(!met(play).has("axe_ace"), "上級クリア（A）だけでは取れない。S は daily/axe-bar.js が授与する");
  T.recordTierClear(play, "camel", "hard");
  assert(!met(play).has("camel_win"), "上級大会の3位以内（段のクリア）だけでは取れない");
  play.flags._camel_cups = { expert: { qualified: true, best: { total: 90, rank: 2 } } };
  assert(!met(play).has("camel_win"));
  play.flags._camel_cups.expert.best.rank = 1;
  assert(met(play).has("camel_win"), "上級大会の最高記録が1位の保存から補う");
  play.flags._camel_cups = { standard: { best: { total: 99, rank: 1 } } };
  assert(!met(play).has("camel_win"), "標準大会の1位では取れない");
  assert(!met(play).has("holiday_short"));
  T.recordTierClear(play, "dj", "easy"); T.recordTierClear(play, "desert", "easy");
  assert(met(play).has("holiday_short"));

  // 人ごと: ♥5（好感度66）。恋人は♥5扱い
  const people = core.newState();
  people.affinity = { naru: 65, adam: 66 };
  people.lovers = ["noor"];
  const got = met(people);
  assert(!got.has("bond_naru") && got.has("bond_adam"));
  assert(got.has("bond_noor"));
  assert(!got.has("bond_minto"));
  // 消えたセーブ枠で恋人になった記録（コレクションのルート記録）からも
  const fromRoutes = met(core.newState(), { routeRecords: { mashiro: { becameLover: true, eventsSeen: [], trueEndAsLover: false } } });
  assert(fromRoutes.has("bond_mashiro"));

  // 写真・プチ修羅場・味
  const misc = core.newState();
  misc.keepsakes = ["minto_first_cheki"];
  assert(!met(misc).has("minto_cheki"), "the first cheki is not a normal solo cheki");
  misc.keepsakes.push(MINTO_CHEKIS.find(c => c.kind === "solo").id);
  assert(met(misc).has("minto_cheki"));
  misc.flags._petit_seen_date_call = true;
  misc.flags._recipe_return_lemon_tea = true;
  misc.flavorMastery = { mint: 59.9 };
  assert(met(misc).has("two_timer") && met(misc).has("recipe_return") && !met(misc).has("one_flavor"));
  misc.flavorMastery.mint = 60;
  assert(met(misc).has("one_flavor"));
  // プリクラは別のセーブで撮った分（コレクションの記録）と合わせて3通り
  const photo = mode => ({ chapter: 2, day: 20, slot: 1, mode, people: mode === "solo" ? ["hajime"] : ["hajime", mode === "pair" ? "ageha" : "naru"] });
  misc.flags._ageha_purikura_history = [photo("solo")];
  assert(!met(misc).has("purikura_book"));
  assert(met(misc, { purikura: [photo("pair"), photo("guest")] }).has("purikura_book"));
}

// ---- 初めての保存: すでに満たしていた条件は知らせずに「過去の記録」で補う。その後に満たした分だけ一度知らせる
{
  reset();
  const old = core.newState();
  Object.assign(old, { day: 30, chapter: 2, phase: "daily" });
  old.flags._ch1_cleared = true;
  storage.set(core.SAVE_KEY, JSON.stringify(old));
  core.setState(JSON.parse(JSON.stringify(old)), storage.get(core.SAVE_KEY));
  core.save();
  let ledger = A.readAwards();
  assert.deepEqual(ledger.earned.ch1_clear, { at: null }, "backfilled silently");
  assert.deepEqual(ledger.earned.first_crown, { at: null });
  assert.deepEqual(events, [], "no notice for old achievements");

  core.state.lovers = ["tsumugi"];
  core.save();
  const firstLove = ["first_lover", "bond_tsumugi"]; // 恋人は♥5扱いなので、その人の絆も同時に
  assert.deepEqual(events, firstLove, "new achievements are announced");
  ledger = A.readAwards();
  assert(Number.isFinite(Date.parse(ledger.earned.first_lover.at)), "with the date");
  core.save();
  assert.deepEqual(events, firstLove, "only once");

  // 手動の枠を読むだけ（ほかの枠の記録）は知らせない
  assert.deepEqual(A.scanAwards({ ...old, flags: { _ch2_cleared: true } }), ["ch2_clear"]);
  assert.equal(A.readAwards().earned.ch2_clear.at, null);
  assert.deepEqual(events, firstLove);

  // その場で確定するアワード（SSS など）は一度だけ
  assert.deepEqual(A.grantAward("smoke_three_stars"), ["smoke_three_stars"]);
  assert.deepEqual(A.grantAward("smoke_three_stars"), []);
  assert.deepEqual(events, [...firstLove, "smoke_three_stars"]);
  assert.deepEqual(A.grantAward("unknown_award"), [], "unknown ids are ignored");
}

// ---- プラチナ: ほかの22個がそろった時に、最後のアワードの後で
{
  reset();
  const rest = D.PLATINUM_TARGETS.filter(id => id !== "one_flavor");
  A.grantAwards(rest, { notify: false });
  assert(!A.readAwards().earned.platinum);
  assert.deepEqual(A.grantAward("one_flavor"), ["one_flavor", "platinum"]);
  assert.deepEqual(events, ["one_flavor", "platinum"], "platinum is announced last");
  const stats = A.awardStats();
  assert.deepEqual([stats.earned, stats.total, stats.rate], [23, 42, 54], "character awards are not needed for platinum");
  assert.deepEqual(stats.byTier.platinum, { earned: 1, total: 1 });
  assert.deepEqual(stats.byKind.character, { earned: 0, total: 19 });
}

// ---- 人ごとのアワードの名前と顔を出してよい人: 会った人だけ。シェイクは正体が明かされるまで伏せる
{
  const known = A.awardKnownCharacters([null, { met: { minto: true, sheikh: true, hajime: true }, chapter: 4, flags: {} },
    { met: { noor: true }, chapter: 4, flags: {} }]);
  assert.deepEqual([...known].sort(), ["minto", "noor"]);
  assert(A.awardKnownCharacters([{ met: { sheikh: true }, chapter: 4, flags: { _ch4_sheikh_revealed: true } }]).has("sheikh"));
}

// ---- 記録の正規化・統合（同じIDは分かっている日時の早い方）
{
  const a = { version: 1, earned: { ch1_clear: { at: "2026-12-02T10:00:00.000Z" }, first_lover: { at: null }, bogus: { at: null } } };
  const b = { version: 1, earned: { ch1_clear: { at: "2026-12-01T10:00:00.000Z" }, first_lover: { at: "2026-12-03T00:00:00.000Z" }, ch2_clear: { at: "broken" } } };
  assert.deepEqual(A.normalizeAwards(a).earned, { ch1_clear: { at: "2026-12-02T10:00:00.000Z" }, first_lover: { at: null } });
  assert.deepEqual(A.mergeAwards(a, b).earned, {
    ch1_clear: { at: "2026-12-01T10:00:00.000Z" }, first_lover: { at: "2026-12-03T00:00:00.000Z" }, ch2_clear: { at: null },
  });
}

// ---- セーブの引っ越し: アワードの記録も運び、移行先の記録と合わせる。知らない形式は読まない
{
  reset();
  assert(TRANSFER_PROGRESS_KEYS.includes(A.AWARDS_KEY));
  const incoming = parseTransferProgress({ [A.AWARDS_KEY]: JSON.stringify({ version: 1, earned: { ch1_clear: { at: "2026-12-01T00:00:00.000Z" } } }) });
  storage.set(A.AWARDS_KEY, JSON.stringify({ version: 1, earned: { first_lover: { at: null } } }));
  const [plan] = mergedTransferProgress(incoming);
  assert.equal(plan.key, A.AWARDS_KEY);
  assert.deepEqual(JSON.parse(plan.raw).earned, { first_lover: { at: null }, ch1_clear: { at: "2026-12-01T00:00:00.000Z" } });
  assert.throws(() => parseTransferProgress({ [A.AWARDS_KEY]: JSON.stringify({ version: 9, earned: {} }) }));
}

// ---- 試遊・確認用のページでは記録しない（本編の index.html だけ）
{
  reset();
  for (const [path, active] of [["/remake/", true], ["/remake/index.html", true], ["/shisha-game/remake/", true],
    ["/remake/craft-preview.html", false], ["/remake/axe-throw.html", false]]) {
    globalThis.location = { pathname: path };
    assert.equal(A.awardsActive(), active, path);
  }
  globalThis.location = { pathname: "/remake/craft-preview.html" };
  assert.deepEqual(A.grantAward("smoke_three_stars"), []);
  assert.equal(storage.get(A.AWARDS_KEY), undefined);
  delete globalThis.location;
}

console.log("awards: ok");
