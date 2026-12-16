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
const { kujiTicketsPerDraw, MAX_MONEY } = await import("../js/core/rules.js");
const { SLOT_BIG_NEEDED } = await import("../js/core/reel-progress.js");
const { DOODLE_STAMPS, normalizeDoodle } = await import("../js/core/purikura-doodle.js");

const root = new URL("../", import.meta.url);
// CI の quick は画像を取り出さない sparse checkout なので、Git に登録済みの絵も「ある」と数える
let tracked = new Set();
try { tracked = new Set(execFileSync("git", ["ls-files", "--", "img/ui/awards"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean)); }
catch (error) { // sandbox が spawnSync を EPERM としても、終了済み git の stdout は返る
  tracked = new Set((typeof error.stdout === "string" ? error.stdout : "").split("\n").filter(Boolean));
}
const hasFile = rel => fs.existsSync(new URL(rel, root)) || tracked.has(rel);
const events = [];
on("award-earned", e => events.push(e.id));
const reset = () => { storage.clear(); A.resetAwardsMemory(); events.length = 0; };

// ---- 一覧: 72個（ゲーム系35・ユニーク系18・人ごと19）、IDは一意、絵と等級の杯がある
{
  assert.equal(D.AWARDS.length, 72);
  assert.equal(D.AWARDS.filter(a => a.kind === "game").length, 35);
  assert.equal(D.AWARDS.filter(a => a.kind === "unique").length, 18);
  assert.equal(D.AWARDS.filter(a => a.kind === "character").length, 19);
  assert.equal(D.AWARDS.filter(a => a.id.startsWith("lover_")).length, 0, "恋人は♥5に一本化（恋人は♥5でないとなれない）");
  assert.equal(new Set(D.AWARDS.map(a => a.id)).size, 72, "ids are unique");
  // プラチナは4つ（2026-12-03 オーナー「プラチナも何種か欲しい　8股とか大変なやつで」）
  assert.deepEqual(D.AWARDS.filter(a => a.tier === "platinum").map(a => a.id), ["platinum", "board_all", "bonds_all", "all_awards", "lovers_8", "harem_clear"]);
  assert.equal(D.PLATINUM_TARGETS.length, 40);
  assert.equal(D.AWARD_BY_ID.harem_clear.name, "ヤマタノオロチ");
  // はじめてのアワード（AWD31）: 大会のエントリー（スロットの話にはしない）。一覧の先頭のブロンズで、地図に戻った時だけ出す（保存の判定 AWARD_CHECKS では取らない）
  assert.equal(D.FIRST_AWARD, "first_entry");
  assert.equal(D.AWARDS[0].id, D.FIRST_AWARD);
  assert.equal(D.AWARD_BY_ID.first_entry.tier, "bronze");
  assert.doesNotMatch(D.AWARD_BY_ID.first_entry.name + D.AWARD_BY_ID.first_entry.condition, /スロット|パッキー/, "最初のアワードはスロットの話にしない");
  {
    const calendar = fs.readFileSync(new URL("../js/daily/calendar.js", import.meta.url), "utf8");
    assert.match(calendar, /function chooseSpot\(options\) \{[^}]*grantFirstAward\(\);/, "地図を開く時（chooseSpot）に出す");
    assert.match(calendar, /_c_station_registered[^\n]*_pakki_first_spin_pending/, "大会の登録と、パッキーの最初の一回の演出が終わってから");
    const notice = fs.readFileSync(new URL("../js/core/award-notice.js", import.meta.url), "utf8");
    assert.match(notice, /held\.push\(payload\)/, "はじめてのアワードより前の知らせは後に回す");
  }
  assert(D.AWARD_BY_ID.platinum.condition.includes(`${D.PLATINUM_TARGETS.length}個`), "煙の殿堂の条件の数は対象の数と同じ");
  assert.deepEqual(D.AUTO_AWARDS.map(r => r.id), ["platinum", "bonds_all", "all_awards"], "煙のすべては最後");
  assert.equal(D.AUTO_AWARDS.at(-1).requires.length, D.AWARDS.length - 1);
  // 報酬: どのアワードにもある。絆はその人の推しフレーバー（data/characters.json の favorite_flavor・data/flavors.json に実在）
  const flavorData = JSON.parse(fs.readFileSync(new URL("../../data/flavors.json", import.meta.url), "utf8"));
  const flavorList = flavorData.flavors || flavorData;
  const flavorIds = new Set(flavorList.map(f => f.id));
  const people = Object.fromEntries(JSON.parse(fs.readFileSync(new URL("../../data/characters.json", import.meta.url), "utf8")).map(c => [c.id, c]));
  const kujiGrades = JSON.parse(fs.readFileSync(new URL("../../data/kuji.json", import.meta.url), "utf8")).grades;
  assert.equal(D.KUJI_TICKET_SET, 3);
  // 恋愛・人との絆のアワードは、お金やくじではなく経験値と火種のセット（2026-12-03 AWD21）
  for (const id of D.ROMANCE_AWARDS) {
    const r = D.AWARD_BY_ID[id].reward;
    assert(r.exp > 0 && r.any > 0 && !r.money && !r.kuji && !r.flavors, `${id}: 経験値と火種のセット`);
  }
  for (const id of ["first_lover", "two_timer", "lovers_2", "lovers_3", "lovers_8", "bonds_all", "solo_clear", "womanizer_clear", "harem_clear"]) assert(D.ROMANCE_AWARDS.includes(id), id);
  assert.deepEqual(D.AWARDS.filter(a => a.reward.kuji).map(a => a.id).sort(),
    ["holiday_short", "kuji_lastone", "platinum", "slot_ceiling", "slot_first", "slot_six"], "くじ券は一部のアワードだけ（2026-12-03 AWD20）");
  for (const a of D.AWARDS) {
    const r = a.reward;
    assert(Object.keys(r).length > 0, `${a.id}: has a reward`);
    for (const key of Object.keys(r)) assert(["money", "exp", "any", "body", "sense", "wisdom", "flavors", "kuji", "purikuraStamps", "ramune"].includes(key), `${a.id}: reward ${key}`);
    if (a.kind !== "character") assert.equal(r.purikuraStamps, undefined, `${a.id}: プリクラスタンプは絆の報酬`);
    // くじ券: 報酬の一つとして一部だけ。枚数は、どこかの（限定台くじ以外の）くじを3回引ける分（1枚500円分・GCH25）
    if ("kuji" in r) {
      assert(Number.isInteger(r.kuji) && r.kuji > 0, `${a.id}: kuji tickets are a count`);
      assert(Object.values(kujiGrades).some(g => !g.limited && kujiTicketsPerDraw(g.price) * D.KUJI_TICKET_SET === r.kuji), `${a.id}: ${r.kuji}枚は、あるくじの3回分`);
    }
    for (const id of Object.keys(r.flavors || {})) assert(flavorIds.has(id), `${a.id}: flavor ${id} exists`);
  }
  const rewardStampIds = [];
  for (const c of D.AWARD_CHARACTERS) {
    const fav = D.FAVORITE_FLAVORS[c.id];
    const reward = D.AWARD_BY_ID[`bond_${c.id}`].reward;
    assert.deepEqual(reward.flavors, { [fav]: 1 }, `${c.id}: favorite flavor 1 box`);
    assert.equal(reward.purikuraStamps.length, 2, `${c.id}: プリクラスタンプ2個`);
    rewardStampIds.push(...reward.purikuraStamps);
    const base = flavorList.find(f => f.id === fav).name.replace(/^(アルファーヘブン|アフサール|ドバジ|フォースフェクタ|ナイトサイド|フワリ)\s*/, "").replace(/\s/g, "");
    assert(people[c.id].favorite_flavor.replace(/\s/g, "").includes(base) || (c.id === "hiyori" && base === "ピーチ"), `${c.id}: ${base} は推しフレーバー`);
  }
  assert.equal(new Set(DOODLE_STAMPS.map(stamp => stamp.id)).size, DOODLE_STAMPS.length, "汎用・キャラスタンプのIDは重複しない");
  assert.deepEqual(rewardStampIds.sort(), DOODLE_STAMPS.filter(stamp => stamp.cat === "character").map(stamp => stamp.id).sort());
  assert.deepEqual(D.AWARD_BY_ID.bond_hiyori.reward.purikuraStamps, ["hiyori-axe", "hiyori-workbag"]);
  assert.equal(DOODLE_STAMPS.find(stamp => stamp.id === "hiyori-parasol").cat, "cute", "パラソルは最初から使える");
  for (const a of D.AWARDS) {
    assert(Object.hasOwn(D.AWARD_TIERS, a.tier), `${a.id}: tier`);
    assert(a.name && a.condition, `${a.id}: name and condition`);
    assert(hasFile(D.awardIcon(a.id)), `${a.id}: icon file`);
    // 獲得前の判定は state から読むか、確定した所から授与する（SSS・手札のままで）。プラチナは自動
    assert(Object.hasOwn(A.AWARD_CHECKS, a.id) || ["craft_s", "craft_ss", "smoke_three_stars", "no_shuffle", "axe_ace", D.FIRST_AWARD].includes(a.id) || D.AUTO_AWARDS.some(r => r.id === a.id), `${a.id}: has a trigger`);
  }
  for (const { id, count, money } of D.FLOOR_GUEST_AWARDS) {
    const seen = n => ({ floorGuests: Object.fromEntries(Array.from({ length: n }, (_, i) => [`guest-${i}`, `お客${i}`])) });
    assert(!A.awardsMetBy(null, seen(count - 1)).includes(id));
    assert(A.awardsMetBy(null, seen(count)).includes(id));
    assert.deepEqual(D.AWARD_BY_ID[id].reward, { money });
  }
  for (const frame of Object.values(D.AWARD_FRAMES)) assert(hasFile(frame), `${frame} exists`);
  // プラチナの対象は人ごとのアワードを除く22個
  assert(D.PLATINUM_TARGETS.every(id => D.AWARD_BY_ID[id].kind !== "character"));
  for (const tier of Object.values(D.AWARD_TIERS)) assert(hasFile(tier.cup) && hasFile(tier.frame), `${tier.cup} / ${tier.frame} exist`);
  // 等級は難しさで（2026-12-03 オーナー「ランク分け再度やって難易度に相応しいのを」）:
  // ゴールドは腕前の挑戦だけ。勝つまでやり直せる大会の1位と第1〜4章のクリアはブロンズ。第5章クリア（全クリア）はシルバー
  const tierOf = id => D.AWARD_BY_ID[id].tier;
  assert.deepEqual(D.AWARDS.filter(a => a.tier === "gold").map(a => a.id).sort(), ["axe_ace", "camel_win", "ch5_win", "desert_rival", "dj_ace", "lovers_3", "rival_all", "smoke_three_stars", "womanizer_clear"]);
  assert.deepEqual(["craft_s", "craft_ss", "smoke_three_stars"].map(tierOf), ["bronze", "silver", "gold"]);
  assert.deepEqual(["lovers_2", "lovers_3", "lovers_8"].map(tierOf), ["silver", "gold", "platinum"]);
  assert.deepEqual(["solo_clear", "womanizer_clear", "harem_clear"].map(tierOf), ["silver", "gold", "platinum"]);
  for (const id of ["first_crown", "ch1_clear", "ch2_clear", "ch3_clear", "ch4_win", "ch4_clear", "holiday_short"]) assert.equal(tierOf(id), "bronze", id);
  assert.equal(tierOf("ch5_clear"), "silver");
  // 人ごと: 締めくくりが第3章以降（東京・ドバイの短い期間）の人はシルバー、第1〜2章からの人はブロンズ
  const late = ["mashiro", "ayatori", "steve", "volk", "master_hookah", "da_silva", "sheikh", "noor"];
  for (const c of D.AWARD_CHARACTERS) assert.equal(tierOf(`bond_${c.id}`), late.includes(c.id) ? "silver" : "bronze", c.id);
  assert.deepEqual(D.AWARD_TIER_ORDER, ["bronze", "silver", "gold", "platinum"]);
  // 隠しアワードは終盤の勝負と恋愛の2つ
  assert.deepEqual(D.AWARDS.filter(a => a.hidden).map(a => a.id).sort(), ["ch5_win", "two_timer"]);
}

{
  const { BATTLE_ROSTER } = await import("../js/core/battle-roster.js");
  const wins = { naru: true };
  const value = { flags: { _battle_wins: wins } };
  assert(A.awardsMetBy(value).includes("rival_first"));
  assert(!A.awardsMetBy(value).includes("rival_all"));
  for (const id of BATTLE_ROSTER) wins[id] = true;
  assert(A.awardsMetBy(value).includes("rival_all"));
}

// ---- 一覧の章段階と等級順。先の章の文面・絵・報酬は章到達まで見せない。
{
  class FakeNode {
    constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.dataset = {}; this.classList = { add() {} }; this.style = { setProperty() {} }; }
    append(...children) { this.children.push(...children); }
    setAttribute(key, value) { this.attrs[key] = value; }
    addEventListener() {}
  }
  const previousNode = globalThis.Node, previousDocument = globalThis.document;
  globalThis.Node = FakeNode;
  globalThis.document = { createElement: tag => new FakeNode(tag), createTextNode: text => Object.assign(new FakeNode("#text"), { textContent: text }) };
  try {
    const { galleryAwardsPanel, awardRevealStage, awardReachedChapter } = await import("../js/scenes/gallery.js");
    const one = Object.assign(core.newState(), { chapter: 1, phase: "daily" });
    const fiveIntro = Object.assign(core.newState(), { chapter: 5, phase: "opening" });
    const fiveContest = Object.assign(core.newState(), { chapter: 5, phase: "tournament" });
    assert.equal(awardReachedChapter([one], [4]), 4, "クリア記録から次章の到達を推測しない");
    assert.equal(awardRevealStage(D.AWARD_BY_ID.ch5_win, { saves: [one] }), "concealed");
    assert.equal(awardRevealStage(D.AWARD_BY_ID.ch5_win, { saves: [fiveIntro] }), "hint");
    assert.equal(awardRevealStage(D.AWARD_BY_ID.ch5_win, { saves: [fiveContest] }), "available");
    assert.equal(awardRevealStage(D.AWARD_BY_ID.bond_sumi, { saves: [fiveContest] }), "concealed", "まだ出会っていない人");
    assert.equal(awardRevealStage({ ...D.AWARD_BY_ID.ch5_win, earned: true }, { saves: [one] }), "earned", "獲得済みは章に関係なく表示する");
    for (const award of D.AWARDS.filter(a => a.chapter)) {
      assert(award.chapter >= 1 && award.chapter <= 5 && award.revealPhase && award.locked, `${award.id}: 章・条件の表示段階とヒント`);
    }
    assert.doesNotMatch([D.AWARD_BY_ID.ch5_win.name, D.AWARD_BY_ID.ch5_win.condition, D.AWARD_BY_ID.ch5_win.locked,
      D.AWARD_BY_ID.ch5_clear.condition].join(" "), /博士|SHISHA-9000|博士戦/, "第5章の終盤を明かさない");
    const walk = node => [node, ...node.children.flatMap(walk)];
    const panel = galleryAwardsPanel(A.awardEntries(), { saves: [one] });
    const rows = walk(panel).filter(n => n.tag === "li");
    assert.equal(rows.length, D.AWARDS.length);
    const main = rows.filter(n => !n.dataset.test.startsWith("gal-award-bond_"));
    assert.deepEqual([...new Set(main.map(n => D.AWARD_BY_ID[n.dataset.test.slice(10)].tier))], [...D.AWARD_TIER_ORDER]);
    const people = rows.filter(n => n.dataset.test.startsWith("gal-award-bond_")).map(n => n.dataset.test.slice(10));
    assert.deepEqual(people, D.AWARD_TIER_ORDER.flatMap(tier => D.AWARDS.filter(a => a.kind === "character" && a.tier === tier).map(a => a.id)), "人ごとは等級内で元の人の順");
    const future = rows.find(n => n.dataset.test === "gal-award-ch5_win");
    assert.equal(future.dataset.stage, "concealed");
    assert(walk(future).some(n => n.tag === "span" && n.textContent === "？"), "未来の章の絵は汎用アイコン");
    assert(!walk(future).some(n => n.attrs.src?.includes("ch5_win")), "未来の章の絵を読み込まない");
    assert(!walk(future).some(n => n.textContent?.includes("勝負")), "未来の章の条件は伏せる");
    assert(walk(future).some(n => n.textContent === "報酬：？？？"), "未来の章の報酬も伏せる");
    const purikuraIcon = n => n.attrs.src === "img/ui/awards/reward-purikura.svg";
    assert(!walk(panel).some(purikuraIcon), "未面識のキャラの報酬アイコンも伏せる");
    const knownPanel = galleryAwardsPanel(A.awardEntries(), { known: new Set(["sumi"]) });
    const sumi = walk(knownPanel).find(n => n.dataset.test === "gal-award-bond_sumi");
    assert(walk(sumi).some(purikuraIcon) && walk(sumi).some(n => n.textContent?.includes("プリクラスタンプ2個")), "報酬の個数にプリクラマークを添える");
    const hint = walk(galleryAwardsPanel(A.awardEntries(), { saves: [fiveIntro] })).find(n => n.dataset.test === "gal-award-ch5_win");
    assert.equal(hint.dataset.stage, "hint");
    assert(walk(hint).some(n => n.textContent === D.AWARD_BY_ID.ch5_win.locked));
    assert(!walk(hint).some(n => n.attrs.src?.includes("ch5_win")), "ヒントでも絵は伏せる");
    const twoAftermath = Object.assign(core.newState(), { chapter: 2, phase: "aftermath" });
    const available = walk(galleryAwardsPanel(A.awardEntries(), { saves: [twoAftermath] })).find(n => n.dataset.test === "gal-award-ch2_clear");
    assert.equal(available.dataset.stage, "available");
    assert(walk(available).some(n => n.attrs.src?.includes("ch2_clear")), "条件段階では通常の絵を見せる");
    const hiddenAvailable = walk(galleryAwardsPanel(A.awardEntries(), { saves: [fiveContest] })).find(n => n.dataset.test === "gal-award-ch5_win");
    assert(!walk(hiddenAvailable).some(n => n.attrs.src?.includes("ch5_win")), "隠しアワードは条件段階でも絵を伏せる");
    for (const [exp, art] of [[199, "exp"], [200, "exp-blue"], [499, "exp-blue"], [500, "exp-gold"], [1999, "exp-gold"], [2000, "exp-platinum"]]) {
      const entry = { ...D.AWARD_BY_ID.first_entry, earned: true, reward: { exp } };
      const nodes = walk(galleryAwardsPanel([entry]));
      assert(nodes.some(node => node.attrs.src?.endsWith(`/reward-${art}.webp`)), `経験値${exp}のアイコン`);
    }
    for (const [money, art] of [[49999, "money"], [50000, "money-stack"], [299999, "money-stack"], [300000, "money-bundle"]]) {
      const entry = { ...D.AWARD_BY_ID.first_shift, earned: true, reward: { money } };
      const nodes = walk(galleryAwardsPanel([entry]));
      assert(nodes.some(node => node.attrs.src?.endsWith(`/reward-${art}.webp`)), `賞金${money}円のアイコン`);
    }
  } finally { globalThis.Node = previousNode; globalThis.document = previousDocument; }
}

// ---- ギャラリーの未獲得ヒント: 名前や先の固有名を漏らさない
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

// ---- プラチナ: 対象がそろった時に、最後のアワードの後で。煙のすべては他のプラチナの後
{
  reset();
  const rest = D.PLATINUM_TARGETS.filter(id => id !== "one_flavor");
  A.grantAwards(rest, { notify: false });
  assert(!A.readAwards().earned.platinum);
  assert.deepEqual(A.grantAward("one_flavor"), ["one_flavor", "platinum"]);
  assert.deepEqual(events, ["one_flavor", "platinum"], "platinum is announced last");
  let stats = A.awardStats();
  assert.deepEqual([stats.earned, stats.total], [D.PLATINUM_TARGETS.length + 1, D.AWARDS.length], "character awards are not needed for 煙の殿堂");
  assert.deepEqual(stats.byKind.character, { earned: 0, total: 19 });
  // 人ごと19個で十九人の絆。八方美人（state から読む）がそろうと、最後に煙のすべて
  const bonds = D.AWARD_CHARACTERS.map(c => `bond_${c.id}`);
  assert.deepEqual(A.grantAwards(bonds, { notify: false }).slice(-1), ["bonds_all"]);
  assert(!A.readAwards().earned.all_awards);
  assert.deepEqual(A.grantAward("lovers_8"), ["lovers_8"]);
  assert.deepEqual(A.grantAward("harem_clear"), ["harem_clear"]);
  A.grantAwards([...D.FLOOR_GUEST_AWARDS.map(({ id }) => id), "shisha_spend_100k", "shisha_spend_200k", "rival_first", "rival_all"], { notify: false });
  assert.deepEqual(A.grantAward("board_all"), ["board_all", "all_awards"]);
  stats = A.awardStats();
  assert.deepEqual([stats.earned, stats.total, stats.rate], [72, 72, 100]);
}

// ---- 人ごとのアワードの名前と顔を出してよい人: 会った人だけ。シェイクは正体が明かされるまで伏せる
{
  const known = A.awardKnownCharacters([null, { met: { minto: true, sheikh: true, hajime: true }, chapter: 4, flags: {} },
    { met: { noor: true }, chapter: 4, flags: {} }]);
  assert.deepEqual([...known].sort(), ["minto", "noor"]);
  assert(A.awardKnownCharacters([{ met: { sheikh: true }, chapter: 4, flags: { _ch4_sheikh_revealed: true } }]).has("sheikh"));
}

// ---- 同時に何人と恋人か（攻略対象の8人のうち）
{
  const s = core.newState();
  s.lovers = ["minto", "sumi"];
  assert(!met(s).has("lovers_2"), "攻略対象でない人は数えない");
  s.lovers = ["minto", "rio"];
  assert(met(s).has("lovers_2") && !met(s).has("lovers_3"));
  s.lovers.push("ageha");
  assert(met(s).has("lovers_3") && !met(s).has("lovers_8"));
  s.lovers = [...A.AWARD_HEROINES];
  assert(met(s).has("lovers_8"));
  assert(!met(s).has("harem_clear"), "クリアまではヤマタノオロチにならない");
}

// ---- 遊びとの連動・路地裏シネマ・心得の盤
{
  const { CINEMA_FILM_LIST } = await import("../js/core/cinema-discovery.js");
  const { BOARD_NODE_IDS } = await import("../js/core/growth-board-data.js");
  const catalog = JSON.parse(fs.readFileSync(new URL("../../data/trpg_catalog.json", import.meta.url), "utf8"));
  const scenarios = catalog.scenarios || catalog;
  assert.deepEqual((Array.isArray(scenarios) ? scenarios : Object.values(scenarios)).filter(x => x.finale).map(x => x.id), [A.TRPG_FINALE]);
  const s = core.newState();
  assert(!["dj_ace", "desert_rival", "trpg_finale", "tetsuko_heart", "slot_freeze", "kuji_lastone", "cinema_all", "board_all"].some(id => met(s).has(id)));
  s.dj = { sets: { 3: { plays: 2, best: { rank: "A", total: 80 } } } };
  assert(!met(s).has("dj_ace"));
  s.dj.sets[3].best.rank = "S";
  assert(met(s).has("dj_ace"));
  s.dj = { sets: { 1: { best: { rank: "S" } } } };
  assert(!met(s).has("dj_ace"), "初級の S では取れない");
  s.desert = { naruWins: 1 };
  assert(met(s).has("desert_rival"));
  s.trpg = { ...s.trpg, cleared: { [A.TRPG_FINALE]: { ending: "trial" } } };
  assert(!met(s).has("trpg_finale"), "試遊は数えない");
  s.trpg.cleared[A.TRPG_FINALE] = { ending: "good" };
  assert(met(s).has("trpg_finale"));
  s.flags._tetsuko_time = { affection: 99 };
  assert(!met(s).has("tetsuko_heart"));
  s.flags._tetsuko_time.affection = 100;
  assert(met(s).has("tetsuko_heart"));
  s.reel = { ...s.reel, freezeCount: 1 };
  assert(met(s).has("slot_freeze"));
  s.kuji = { g3000: { order: [1, 2, 3], drawn: 3 } };
  assert(!met(s).has("kuji_lastone"), "寝る前の精算（ラストワン賞）より前は数えない");
  s.growth = { ...s.growth, rewards: { "kuji:g3000:2:14": true } };
  assert(met(s).has("kuji_lastone"), "精算の記録（限定台くじは記録されない）で読む");
  for (const film of CINEMA_FILM_LIST.slice(1)) s.flags[film.seenFlag] = true;
  assert(!met(s).has("cinema_all"));
  s.flags[CINEMA_FILM_LIST[0].seenFlag] = true;
  assert.equal(CINEMA_FILM_LIST.length, 12);
  assert(met(s).has("cinema_all"));
  const all = Object.values(BOARD_NODE_IDS).flat();
  s.growth = { ...s.growth, nodes: all.slice(1) };
  assert(!met(s).has("board_all"));
  s.growth.nodes = [...all, "L-extra"];
  assert(met(s).has("board_all"));
}

// ---- パッキースロット（daily/reel.js の記録）と、くじ券
{
  const reel = fs.readFileSync(new URL("../js/daily/reel.js", import.meta.url), "utf8");
  assert.match(reel, new RegExp(`const CEILING = \\{[^}]*mainRun: ${A.SLOT_CEILING}\\b`), "天井の回転数は reel.js と同じ");
  // パッキーの話し相手（slot_six・AWD29）: 設定の一言の台詞は reel.js の SETTING_HINTS。数える数は台詞の数より少なく、reel.js が聞いた種類を残す
  const hintBlock = reel.slice(reel.indexOf("export const SETTING_HINTS"), reel.indexOf("export function settingHint"));
  const slotLines = [...new Set([...hintBlock.matchAll(/lines: \[([^\]]*)\]/g)].flatMap(m => [...m[1].matchAll(/"([^"]+)"/g)].map(t => t[1])))];
  assert(slotLines.length === 17 && A.SLOT_LINES_NEEDED === 7 && A.SLOT_LINES_NEEDED < slotLines.length, `設定の一言 ${slotLines.length}種のうち ${A.SLOT_LINES_NEEDED}種`);
  assert.equal(SLOT_BIG_NEEDED, 5);
  assert(D.AWARD_BY_ID.slot_big10.condition.includes(`通算${SLOT_BIG_NEEDED}回`));
  assert(D.AWARD_BY_ID.slot_six.condition.includes(`${A.SLOT_LINES_NEEDED}種類`));
  assert(/note\.heard\.push\(hint\)/.test(reel), "reel.js の rememberHint が聞いた一言の種類を残す");
  const s = core.newState();
  assert(!["slot_first", "slot_ceiling", "slot_big10", "slot_six"].some(id => met(s).has(id)));
  // 設定6確定の一言を含めても、6種では届かない。同じ台詞を何度聞いても1種
  s.reel = { ...s.reel, bonusCount: 1, note: { maxGap: A.SLOT_CEILING - 1, big: 2, rare: 1, overlapBig: 1, heard: slotLines.slice(0, 5),
    hints: [{ text: slotLines[0] }, { text: slotLines[0] }, { text: "……今日は、ボクにまかせて。" }] } };
  assert(slotLines.includes("……今日は、ボクにまかせて。"));
  assert(met(s).has("slot_first") && !met(s).has("slot_ceiling") && !met(s).has("slot_big10") && !met(s).has("slot_six"));
  // 前からのセーブ（heard が無い）は、示唆の記録と最後の一言から数える
  s.reel.note = { maxGap: A.SLOT_CEILING, big: 2, rare: 1, overlapBig: 2, hints: slotLines.slice(0, 6).map(text => ({ text })), lastHint: slotLines[6] };
  assert(met(s).has("slot_ceiling") && met(s).has("slot_big10") && met(s).has("slot_six"));
  // くじ券（GCH25）: 無料券とくじ券は同じ物。枚数だけ持ち、1回の値段の500円ごとに1枚使う（限定台くじは20枚）
  const K = await import("../js/daily/kuji-tickets.js");
  const k = core.newState();
  assert.equal(k.kujiTickets, 0);
  assert(!("kujiFree" in k), "無料券を別に持たない");
  assert.equal(K.grantKujiTickets(3, "award", k), 3);
  assert.equal(K.kujiTickets(k), 3);
  assert.deepEqual([500, 1000, 3000, 5000, 10000].map(kujiTicketsPerDraw), [1, 2, 6, 10, 20], "1枚500円分: 1,000円のくじは2枚で1回");
  assert(!K.spendKujiTickets(kujiTicketsPerDraw(3000), k), "足りなければ使わない");
  assert.equal(k.kujiTickets, 3);
  assert(K.spendKujiTickets(2, k) && K.spendKujiTickets(1, k));
  assert(!K.spendKujiTickets(1, k), "0枚より下にしない");
  assert.equal(k.kujiTickets, 0);
  assert.equal(K.grantKujiTickets(2000, "award", k), 999, "上限は999枚");
  // 周回へ持ち越す（アワードの受け取りは全セーブで1回だけなので）
  const { buildCarryPackage } = await import("../js/core/carry.js");
  k.kujiTickets = 4;
  assert.equal(buildCarryPackage(k).kujiTickets, 4);
}

// ---- 恋人の人数で迎えるエンディング（第5章のフィナーレを読み終えた保存）
{
  const ending = (lovers, extra = {}) => Object.assign(core.newState(), { chapter: 5, phase: "cleared", lovers, ...extra,
    flags: { _ch5_cleared: true, ...(extra.flags || {}) } });
  const solo = met(ending([]));
  assert(solo.has("solo_clear") && !solo.has("womanizer_clear") && !solo.has("harem_clear"));
  // 一度恋人になって別れた（loverSince・loveLevel は残る）なら「孤高」ではない
  assert(!met(ending([], { loverSince: { minto: 12 }, loveLevel: { minto: 1 } })).has("solo_clear"));
  assert(!met(ending(["minto"])).has("solo_clear"));
  assert(!met(ending(["minto", "rio"])).has("womanizer_clear"));
  assert(met(ending(["minto", "rio", "ageha"])).has("womanizer_clear"));
  const all = met(ending([...A.AWARD_HEROINES]));
  assert(all.has("harem_clear") && all.has("womanizer_clear") && all.has("lovers_8"));
  // 次の周回（第1章から）に持ち越した旗では立たない。第5章のクリア前も立たない
  assert(!met(Object.assign(core.newState(), { chapter: 1, lovers: [], flags: { _ch5_cleared: true } })).has("solo_clear"));
  assert(!met(Object.assign(core.newState(), { chapter: 5, lovers: [], flags: {} })).has("solo_clear"));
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

// ---- 支出が節目を超えた会計だけで獲得する。別の支出・収入・同じ保存の再スキャンを除く
{
  reset();
  const { addMoney } = await import("../js/core/stats.js");
  const s = core.newState();
  s.money = 400_000;
  core.setState(s, null);
  addMoney(-80_000);
  addMoney(5_000);
  assert.equal(s.shishaShopSpend, 0);
  const check = (yen, expected) => {
    addMoney(-yen, { shishaShop: true });
    core.save();
    assert.deepEqual(events.filter(id => id.startsWith("shisha_spend_")), expected);
  };
  check(100_000, []);
  check(1, ["shisha_spend_100k"]);
  check(99_999, ["shisha_spend_100k"]);
  check(1, ["shisha_spend_100k", "shisha_spend_200k"]);
  check(2_500, ["shisha_spend_100k", "shisha_spend_200k"]);
  assert.equal(core.load().shishaShopSpend, 202_501);
  const { shishaInvitation } = await import("../js/daily/invitations.js");
  for (const id of ["outing_tsumugi_1", "outing_ageha_1", "interaction_minto_noon_01", "__hiyori_shop__", "friend_minto", "date_samechan"]) {
    assert(shishaInvitation(id), id);
  }
  for (const id of ["__sumi_baito__", "ch1_minto_fifth", "outing_samechan_1", "friend_rio"]) {
    assert(!shishaInvitation(id), id);
  }
}

// ---- 報酬の受け取り: 全セーブで1回だけ・いま遊んでいるセーブに入る・その章で売っていないフレーバーは待つ
{
  reset();
  const { DB } = await import("../js/core/data.js");
  const flavorData = JSON.parse(fs.readFileSync(new URL("../../data/flavors.json", import.meta.url), "utf8"));
  DB.flavorById = Object.fromEntries((flavorData.flavors || flavorData).map(f => [f.id, f]));
  DB.kuji = JSON.parse(fs.readFileSync(new URL("../../data/kuji.json", import.meta.url), "utf8"));
  const R = await import("../js/core/award-rewards.js");
  assert.match(fs.readFileSync(new URL("../js/daily/shop.js", import.meta.url), "utf8"), new RegExp(`FLAVOR_BOX_GRAMS = ${R.REWARD_BOX_GRAMS};`), "1箱のグラムは店と同じ");
  assert.equal(R.rewardText(D.AWARD_BY_ID.axe_ace.reward), "火種1・紅火1");
  assert.equal(R.rewardText(D.AWARD_BY_ID.ch5_clear.reward), "火種1・賞金 75,000円");
  assert.equal(R.rewardText(D.AWARD_BY_ID.bonds_all.reward), "火種3・経験値3,500");
  assert.match(R.rewardText(D.AWARD_BY_ID.bond_sumi.reward), /^プリクラスタンプ2個・.*カルダモン1箱$/);
  const s = core.newState();
  Object.assign(s, { day: 3, chapter: 1, money: 1000 });
  core.setState(s, null);
  assert.deepEqual(R.claimStatus("first_shift"), { ok: false, reason: "未獲得" });
  A.grantAwards(["first_shift", "smoke_three_stars", "bond_steve", "ch1_clear", "holiday_short", "slot_first", "slot_six"], { notify: false });
  assert.deepEqual([...R.unlockedPurikuraStampIds()], [], "未受け取りのスタンプは解放されない");
  assert.equal(A.unclaimedAwardCount(), 7);
  assert.equal(R.rewardText(D.AWARD_BY_ID.platinum.reward), "火種3・賞金 300,000円・くじ券30枚");
  // お金
  assert.equal(await R.claimAward("first_shift"), "賞金 5,000円");
  // くじ券（どのくじにも使える枚数・GCH25）。くじ売り場と同じ部品（kuji-tickets.js）で渡す
  assert.equal(await R.claimAward("holiday_short"), "くじ券3枚");
  assert.equal(core.state.kujiTickets, 3, "くじ券の枚数に足す");
  assert.match(fs.readFileSync(new URL("../js/core/award-rewards.js", import.meta.url), "utf8"), /grantKujiTickets\(reward\.kuji, "award"\)/, "上限はくじ売り場のくじ券と同じ");
  assert.equal(core.state.money, 6000);
  assert.equal(await R.claimAward("first_shift"), null, "二度は受け取れない");
  assert.deepEqual(R.claimStatus("first_shift"), { ok: false, reason: "受け取り済み" });
  // 火種2と経験値
  const fireBefore = core.state.growth?.hidane?.any || 0;
  assert.equal(await R.claimAward("smoke_three_stars"), "火種2");
  assert.equal(core.state.growth.hidane.any - fireBefore, 2);
  const xpBefore = core.state.growth.xp;
  assert.equal(await R.claimAward("ch1_clear"), "経験値150");
  assert.equal(await R.claimAward("slot_first"), "くじ券3枚");
  assert.equal(core.state.kujiTickets, 6);
  assert.equal(await R.claimAward("slot_six"), "くじ券6枚");
  assert.equal(core.state.kujiTickets, 12);
  assert.equal(core.state.growth.xp - xpBefore, 150, "章の倍率は掛けない");
  A.grantAward("minto_cheki", { notify: false });
  const chekiXpBefore = core.state.growth.xp;
  const mintBefore = core.state.flavorStock.mint ?? 0;
  assert.equal(await R.claimAward("minto_cheki"), "経験値100");
  assert.equal(core.state.growth.xp - chekiXpBefore, 100);
  assert.equal(core.state.flavorStock.mint ?? 0, mintBefore);
  assert.equal(await R.claimAward("minto_cheki"), null, "余白にサインは一度だけ受け取れる");
  // スティーブの推しフレーバー（マウンテンミスト）は第3章から売る。第1章では待つ。章が来れば1箱（50g）
  assert.equal(DB.flavorById.mountain_mist.chapter_min, 3);
  assert.deepEqual(R.claimStatus("bond_steve"), { ok: false, reason: "第3章から受け取れる" });
  core.state.chapter = 3;
  assert.match(await R.claimAward("bond_steve"), /1箱$/);
  assert.deepEqual([...R.unlockedPurikuraStampIds()], D.AWARD_BY_ID.bond_steve.reward.purikuraStamps, "受け取ったキャラの2個を解放");
  assert.equal(await R.claimAward("bond_steve"), null, "スタンプも二重に受け取らない");
  assert.equal(core.state.flavorStock.mountain_mist, 50);
  assert(core.state.flavors.includes("mountain_mist"));
  assert.equal(A.unclaimedAwardCount(), 0);
  A.grantAwards(["no_shuffle", "three_shops"], { notify: false });
  const shopRewardMoneyBefore = core.state.money;
  assert.equal(await R.claimAward("no_shuffle"), "翠火1・すごいラムネ1個");
  // main の賞金表記と、ラムネ追加の報酬を両方保つ。
  assert.equal(await R.claimAward("three_shops"), "賞金 30,000円・とてもすごいラムネ1個");
  assert.equal(core.state.money, shopRewardMoneyBefore + 30000);
  assert.equal(await R.claimAward("three_shops"), null);
  assert.equal(core.state.money, shopRewardMoneyBefore + 30000, "賞金も二重に受け取らない");
  assert.deepEqual(core.load().ramuneStock, { sugoi_ramune: 1, totemo_sugoi_ramune: 1 });
  // 受け取りは記録の引っ越しでも二重にならない（どちらかで受け取っていれば受け取り済み）
  const merged = A.mergeAwards({ version: 1, earned: { first_shift: { at: null } }, claimed: {} }, A.readAwards());
  assert(merged.claimed.first_shift && merged.claimed.bond_steve);
  assert.deepEqual(A.normalizeAwards({ version: 1, earned: {}, claimed: { first_shift: "2026-12-03T00:00:00.000Z" } }).claimed, {}, "獲得していない受け取りは落とす");
}

// ---- 高額の賞金は満額を受け取れるまで残す。まとめて受け取る時も所持金の空きを使い切る範囲で選ぶ。
{
  reset();
  const R = await import("../js/core/award-rewards.js");
  const s = Object.assign(core.newState(), { day: 3, chapter: 5, money: 500000 });
  core.setState(s, null);
  A.grantAwards([...new Set([...D.PLATINUM_TARGETS, "board_all", "first_shift"])], { notify: false });
  const entries = new Map(A.awardEntries().map(a => [a.id, a]));
  assert.equal(R.claimStatus("board_all").ok, true);
  assert.deepEqual(R.claimableAwardIds([entries.get("platinum"), entries.get("board_all"), entries.get("first_shift")]), ["platinum", "first_shift"]);
  core.state.money = MAX_MONEY - 299999;
  assert.deepEqual(R.claimStatus("platinum"), { ok: false, reason: "所持金が699,999円以下で受け取れる" });
  assert.equal(await R.claimAward("platinum"), null);
  assert.equal(core.state.money, MAX_MONEY - 299999);
  assert.equal(core.state.kujiTickets, 0);
  assert(!Object.hasOwn(A.readAwards().claimed, "platinum"));
  core.state.money = MAX_MONEY - 300000;
  assert.equal(await R.claimAward("platinum"), "火種3・賞金 300,000円・くじ券30枚");
  assert.equal(core.state.money, MAX_MONEY);
  assert.equal(core.state.kujiTickets, 30);
  assert.equal(await R.claimAward("platinum"), null);
}

// 受け取り済みの旧記録も、引っ越しや周回の後にそのままスタンプを解放する。
{
  reset();
  const { unlockedPurikuraStampIds } = await import("../js/core/award-rewards.js");
  storage.set(A.AWARDS_KEY, JSON.stringify({ version: 1, earned: { bond_sumi: { at: null }, bond_naru: { at: null } },
    claimed: { bond_sumi: "2026-12-04T00:00:00.000Z" } }));
  assert.deepEqual([...unlockedPurikuraStampIds()], D.AWARD_BY_ID.bond_sumi.reward.purikuraStamps);
  // 受け取り記録がない端末へ写真を運んでも、保存済みのスタンプは描画対象になる。
  reset();
  const ids = ["heart", ...D.AWARD_BY_ID.bond_sumi.reward.purikuraStamps];
  const doodle = normalizeDoodle({ v: 1, items: ids.map(id => ({ t: "stamp", id, r: 90 })) });
  assert.deepEqual(doodle.items.map(item => [item.id, item.r]), ids.map(id => [id, 90]));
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
