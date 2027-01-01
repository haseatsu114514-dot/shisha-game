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
const { DOODLE_STAMPS, normalizeDoodle } = await import("../js/core/purikura-doodle.js");
const { UI_ICONS } = await import("../js/core/ui-icons.js");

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

// ---- 一覧: 45個（ゲーム系17・ユニーク系9・人ごと19）、IDは一意、絵と等級の杯がある
{
  assert.equal(D.AWARDS.length, 45);
  assert.equal(D.AWARDS.filter(a => a.kind === "game").length, 17);
  assert.equal(D.AWARDS.filter(a => a.kind === "unique").length, 9);
  assert.equal(D.AWARDS.filter(a => a.kind === "character").length, 19);
  assert.equal(D.AWARDS.filter(a => a.id.startsWith("lover_")).length, 0, "恋人は♥5に一本化（恋人は♥5でないとなれない）");
  assert.equal(new Set(D.AWARDS.map(a => a.id)).size, 45, "ids are unique");
  const removed = ["two_timer", "lovers_3", "lovers_8", "solo_clear", "womanizer_clear", "harem_clear",
    "axe_ace", "camel_win", "dj_ace", "desert_rival", "slot_ceiling", "slot_six", "slot_freeze",
    "first_crown", "ch4_win", "ch1_clear", "ch2_clear", "ch3_clear", "ch4_clear", "ch5_clear",
    "board_all", "cinema_all", "slot_big10", "guest_book_60", "shisha_spend_200k"];
  for (const id of removed) {
    assert.equal(D.AWARD_BY_ID[id], undefined, id);
    assert.equal(A.AWARD_CHECKS[id], undefined, id);
    assert(!D.AUTO_AWARDS.some(rule => rule.requires.includes(id)), id);
  }
  assert.deepEqual(A.grantAwards(removed), [], "廃止したアワードは直接授与しても記録しない");
  assert.deepEqual(D.AWARDS.filter(a => a.tier === "platinum").map(a => a.id), ["platinum", "bonds_all", "all_awards"]);
  assert.equal(D.PLATINUM_TARGETS.length, 20);
  assert.equal(D.AWARD_BY_ID.lovers_2.name, "女の敵");
  assert.match(D.AWARD_BY_ID.lovers_2.condition, /同時に2人以上/);
  // はじめてのアワード（AWD31）: 大会のエントリー（スロットの話にはしない）。一覧の先頭のブロンズで、地図に戻った時だけ出す（保存の判定 AWARD_CHECKS では取らない）
  assert.equal(D.FIRST_AWARD, "first_entry");
  assert.equal(D.AWARDS[0].id, D.FIRST_AWARD);
  assert.equal(D.AWARD_BY_ID.first_entry.tier, "bronze");
  assert.doesNotMatch(D.AWARD_BY_ID.first_entry.name + D.AWARD_BY_ID.first_entry.condition, /スロット|ココタン/, "最初のアワードはスロットの話にしない");
  {
    const calendar = fs.readFileSync(new URL("../js/daily/calendar.js", import.meta.url), "utf8");
    assert.match(calendar, /function chooseSpot\(options\) \{[^}]*grantFirstAward\(\);/, "地図を開く時（chooseSpot）に出す");
    assert.match(calendar, /_c_station_registered[^\n]*_pakki_first_spin_pending/, "大会の登録と、ココタンの最初の一回の演出が終わってから");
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
  // 恋愛・絆のアワードは経験値のみ
  for (const id of D.ROMANCE_AWARDS) {
    const r = D.AWARD_BY_ID[id].reward;
    assert.deepEqual(r, { exp: { first_lover: 250, lovers_2: 400, bonds_all: 3650 }[id] }, `${id}: 経験値のみ`);
  }
  assert.deepEqual([...D.ROMANCE_AWARDS].sort(), ["bonds_all", "first_lover", "lovers_2"]);
  assert.deepEqual(D.AWARDS.filter(a => a.reward.kuji).map(a => a.id).sort(),
    ["holiday_short", "kuji_lastone", "platinum", "slot_first"], "くじ券は一部のアワードだけ（2026-12-03 AWD20）");
  for (const a of D.AWARDS) {
    const r = a.reward;
    assert(Object.keys(r).length > 0, `${a.id}: has a reward`);
    for (const key of Object.keys(r)) assert(["money", "exp", "flavors", "kuji", "purikuraStamps", "ramune"].includes(key), `${a.id}: reward ${key}`);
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
    assert(Object.hasOwn(A.AWARD_CHECKS, a.id) || ["craft_s", "craft_ss", "smoke_three_stars", "no_shuffle", D.FIRST_AWARD].includes(a.id) || D.AUTO_AWARDS.some(r => r.id === a.id), `${a.id}: has a trigger`);
  }
  assert.deepEqual(D.FLOOR_GUEST_AWARDS.map(a => a.count), [10, 30]);
  for (const { id, count, money } of D.FLOOR_GUEST_AWARDS) {
    const seen = n => ({ floorGuests: Object.fromEntries(Array.from({ length: n }, (_, i) => [`guest-${i}`, `お客${i}`])) });
    assert(!A.awardsMetBy(null, seen(count - 1)).includes(id));
    assert(A.awardsMetBy(null, seen(count)).includes(id));
    assert.deepEqual(D.AWARD_BY_ID[id].reward, { money });
  }
  for (const frame of Object.values(D.AWARD_FRAMES)) assert(hasFile(frame), `${frame} exists`);
  // 人ごとのアワードは「煙の殿堂」の対象外
  assert(D.PLATINUM_TARGETS.every(id => D.AWARD_BY_ID[id].kind !== "character"));
  for (const tier of Object.values(D.AWARD_TIERS)) assert(hasFile(tier.frame), `${tier.frame} exists`);
  // 等級は難しさで（2026-12-03 オーナー「ランク分け再度やって難易度に相応しいのを」）:
  // ゴールドは腕前の挑戦だけ
  const tierOf = id => D.AWARD_BY_ID[id].tier;
  assert.deepEqual(D.AWARDS.filter(a => a.tier === "gold").map(a => a.id).sort(), ["ch5_win", "smoke_three_stars"]);
  assert.deepEqual(["craft_s", "craft_ss", "smoke_three_stars"].map(tierOf), ["bronze", "silver", "gold"]);
  assert.equal(tierOf("lovers_2"), "silver");
  assert.equal(tierOf("holiday_short"), "bronze");
  // 人ごと: 締めくくりが第3章以降（東京・ドバイの短い期間）の人はシルバー、第1〜2章からの人はブロンズ
  const late = ["mashiro", "ayatori", "steve", "volk", "master_hookah", "da_silva", "sheikh", "noor"];
  for (const c of D.AWARD_CHARACTERS) assert.equal(tierOf(`bond_${c.id}`), late.includes(c.id) ? "silver" : "bronze", c.id);
  assert.deepEqual(D.AWARD_TIER_ORDER, ["bronze", "silver", "gold", "platinum"]);
  // 隠しアワードは終盤の勝負だけ
  assert.deepEqual(D.AWARDS.filter(a => a.hidden).map(a => a.id), ["ch5_win"]);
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
    assert.doesNotMatch([D.AWARD_BY_ID.ch5_win.name, D.AWARD_BY_ID.ch5_win.condition, D.AWARD_BY_ID.ch5_win.locked].join(" "), /博士|SHISHA-9000|博士戦/, "第5章の終盤を明かさない");
    const walk = node => [node, ...node.children.flatMap(walk)];
    const panel = galleryAwardsPanel(A.awardEntries(), { saves: [one] });
    const rows = walk(panel).filter(n => n.tag === "li");
    assert.equal(rows.length, D.AWARDS.length);
    const main = rows.filter(n => !n.dataset.test.startsWith("gal-award-bond_"));
    assert.deepEqual([...new Set(main.map(n => D.AWARD_BY_ID[n.dataset.test.slice(10)].tier))], [...D.AWARD_TIER_ORDER]);
    // 等級の杯と報酬は共通の印。形（data-icon）が印の表にあり、色（data-tone）が awards.css にある。
    const markCss = fs.readFileSync(new URL("css/awards.css", root), "utf8");
    const markOf = (node, icon, tone) => walk(node).some(n => n.dataset.icon === icon && n.dataset.tone === tone && n.innerHTML?.includes(UI_ICONS[icon]))
      && markCss.includes(`.award-mark[data-tone="${tone}"]`);
    for (const row of rows) assert(markOf(row, "prize", D.AWARD_BY_ID[row.dataset.test.slice(10)].tier), `${row.dataset.test}: 等級の杯`);
    const people = rows.filter(n => n.dataset.test.startsWith("gal-award-bond_")).map(n => n.dataset.test.slice(10));
    assert.deepEqual(people, D.AWARD_TIER_ORDER.flatMap(tier => D.AWARDS.filter(a => a.kind === "character" && a.tier === tier).map(a => a.id)), "人ごとは等級内で元の人の順");
    const future = rows.find(n => n.dataset.test === "gal-award-ch5_win");
    assert.equal(future.dataset.stage, "concealed");
    assert(walk(future).some(n => n.tag === "span" && n.textContent === "？"), "未来の章の絵は汎用アイコン");
    assert(!walk(future).some(n => n.attrs.src?.includes("ch5_win")), "未来の章の絵を読み込まない");
    assert(!walk(future).some(n => n.textContent?.includes("勝負")), "未来の章の条件は伏せる");
    assert(walk(future).some(n => n.textContent === "報酬：？？？"), "未来の章の報酬も伏せる");
    assert(!walk(panel).some(n => n.dataset.icon === "sticker"), "未面識のキャラの報酬アイコンも伏せる");
    const knownPanel = galleryAwardsPanel(A.awardEntries(), { known: new Set(["sumi"]) });
    const sumi = walk(knownPanel).find(n => n.dataset.test === "gal-award-bond_sumi");
    assert(markOf(sumi, "sticker", "pink") && walk(sumi).some(n => n.textContent?.includes("プリクラスタンプ2個")), "報酬の個数にプリクラマークを添える");
    const hint = walk(galleryAwardsPanel(A.awardEntries(), { saves: [fiveIntro] })).find(n => n.dataset.test === "gal-award-ch5_win");
    assert.equal(hint.dataset.stage, "hint");
    assert(walk(hint).some(n => n.textContent === D.AWARD_BY_ID.ch5_win.locked));
    assert(!walk(hint).some(n => n.attrs.src?.includes("ch5_win")), "ヒントでも絵は伏せる");
    const twoDaily = Object.assign(core.newState(), { chapter: 2, phase: "daily" });
    const available = walk(galleryAwardsPanel(A.awardEntries(), { saves: [twoDaily] })).find(n => n.dataset.test === "gal-award-minto_cheki");
    assert.equal(available.dataset.stage, "available");
    assert(walk(available).some(n => n.attrs.src?.includes("minto_cheki")), "条件段階では通常の絵を見せる");
    const hiddenAvailable = walk(galleryAwardsPanel(A.awardEntries(), { saves: [fiveContest] })).find(n => n.dataset.test === "gal-award-ch5_win");
    assert(!walk(hiddenAvailable).some(n => n.attrs.src?.includes("ch5_win")), "隠しアワードは条件段階でも絵を伏せる");
    for (const [exp, tone] of [[199, "violet"], [200, "blue"], [499, "blue"], [500, "gold"], [1999, "gold"], [2000, "platinum"]]) {
      const entry = { ...D.AWARD_BY_ID.first_entry, earned: true, reward: { exp } };
      assert(markOf(galleryAwardsPanel([entry]), "exp", tone), `経験値${exp}のアイコン`);
    }
    for (const [money, icon] of [[49999, "coin"], [50000, "coins"], [299999, "coins"], [300000, "cash"]]) {
      const entry = { ...D.AWARD_BY_ID.first_shift, earned: true, reward: { money } };
      assert(markOf(galleryAwardsPanel([entry]), icon, "gold"), `賞金${money}円のアイコン`);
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
    assert(hint.trim().length > 0 && !/[。、]/.test(hint), `${a.id}: hint exists, without 句読点`);
    assert(!hint.includes(a.name), `${a.id}: hint does not reveal its award name`);
    for (const spoiler of spoilers) assert(!hint.includes(spoiler), `${a.id}: hint does not reveal ${spoiler}`);
  }
  assert(D.AWARD_BY_ID.ch5_win.locked, "ch5_win: hidden award has a hint");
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
  assert.equal(D.AWARD_BY_ID.axe_pro, undefined); assert.equal(D.AWARD_BY_ID.camel_podium, undefined);
  for (const game of A.HOLIDAY_GAMES) assert(Object.hasOwn(T.TIER_GAMES, game), `${game} is a tiered game`);
}

// ---- 判定: 保存した state だけで読む
const met = (value, progress = null) => new Set(A.awardsMetBy(value, progress));
{
  const s = core.newState();
  assert.equal(met(s).size, 0, "a new game meets nothing");

  // 章クリアや進行に必須の優勝では、保存やコレクションの補完からも獲得しない
  s.tournament.lastRank = 1;
  s.tournament.victory = { step: 0, revealed: true };
  Object.assign(s, { chapter: 1, phase: "cleared" });
  Object.assign(s.flags, { _ch1_cleared: true, _ch2_cleared: true, _ch3_cleared: true, _ch4_cleared: true,
    _ch5_cleared: true, _ch4: { read: { ch4_final: true } } });
  assert.equal(met(s).size, 0);
  assert.equal(met(null, { clearedChapters: [1, 2, 3, 4, 5] }).size, 0);

  // 第5章: 負け・同数（won=false）では博士戦のアワードを出さない。勝ちの台本の既読か won=true で出す
  const ch5 = core.newState();
  ch5.flags._ch5 = { won: false, read: { ch5_second_cup_defeat: true } };
  assert(!met(ch5).has("ch5_win"));
  ch5.flags._ch5 = { won: null, read: { ch5_second_cup_result: true } };
  assert(met(ch5).has("ch5_win"));
  ch5.flags._ch5 = { won: true };
  assert.deepEqual([...met(ch5)], ["ch5_win"]);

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

  // 4つの遊びは初級だけで「休日が足りない」を獲得できる
  const play = core.newState();
  for (const game of ["axe", "camel", "dj"]) T.recordTierClear(play, game, "easy");
  assert(!met(play).has("holiday_short"));
  T.recordTierClear(play, "desert", "easy");
  assert.deepEqual([...met(play)], ["holiday_short"]);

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

  // 写真・味
  const misc = core.newState();
  misc.keepsakes = ["minto_first_cheki"];
  assert(!met(misc).has("minto_cheki"), "the first cheki is not a normal solo cheki");
  misc.keepsakes.push(MINTO_CHEKIS.find(c => c.kind === "solo").id);
  assert(met(misc).has("minto_cheki"));
  misc.ownRecipes = [{ id: "own_1", name: "帰り道", mix: { orange: 8, mint: 4 }, day: 3 }];
  misc.flavorMastery = { mint: 59.9 };
  assert(met(misc).has("recipe_return") && !met(misc).has("one_flavor"));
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
  old.flags._tonari_floor = { nights: 1 };
  old.ownRecipes = [{ id: "own_1", name: "帰り道", mix: { orange: 8, mint: 4 }, day: 3 }];
  storage.set(core.SAVE_KEY, JSON.stringify(old));
  core.setState(JSON.parse(JSON.stringify(old)), storage.get(core.SAVE_KEY));
  core.save();
  let ledger = A.readAwards();
  assert.deepEqual(ledger.earned.first_shift, { at: null }, "backfilled silently");
  assert.deepEqual(ledger.earned.recipe_return, { at: null });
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
  assert.deepEqual(A.scanAwards({ ...old, reel: { bonusCount: 1 } }), ["slot_first"]);
  assert.equal(A.readAwards().earned.slot_first.at, null);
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
  // 人ごと19個で「十九人の絆」。残りをそろえると最後に「煙のすべて」
  const bonds = D.AWARD_CHARACTERS.map(c => `bond_${c.id}`);
  assert.deepEqual(A.grantAwards(bonds, { notify: false }).slice(-1), ["bonds_all"]);
  assert(!A.readAwards().earned.all_awards);
  A.grantAwards(D.FLOOR_GUEST_AWARDS.map(({ id }) => id), { notify: false });
  assert.deepEqual(A.grantAward("shisha_spend_100k"), ["shisha_spend_100k", "all_awards"]);
  stats = A.awardStats();
  assert.deepEqual([stats.earned, stats.total, stats.rate], [45, 45, 100]);
}

// ---- 人ごとのアワードの名前と顔を出してよい人: 会った人だけ。シェイクは正体が明かされるまで伏せる
{
  const known = A.awardKnownCharacters([null, { met: { minto: true, sheikh: true, hajime: true }, chapter: 4, flags: {} },
    { met: { noor: true }, chapter: 4, flags: {} }]);
  assert.deepEqual([...known].sort(), ["minto", "noor"]);
  assert(A.awardKnownCharacters([{ met: { sheikh: true }, chapter: 4, flags: { _ch4_sheikh_revealed: true } }]).has("sheikh"));
}

// ---- 「女の敵」は同じセーブで恋人が同時に2人以上になった時。章クリアやデートは不要
{
  reset();
  const s = core.newState();
  assert(!met(s).has("lovers_2"));
  s.lovers = ["minto", "sumi"];
  assert(!met(s).has("lovers_2"), "攻略対象でない人は数えない");
  s.lovers = ["minto", "minto"];
  assert(!met(s).has("lovers_2"), "同じ人は二重に数えない");
  s.lovers = ["minto"];
  A.scanAwards(s);
  A.scanAwards({ ...s, lovers: ["rio"] });
  assert(!A.readAwards().earned.lovers_2, "別々のセーブの恋人を合算しない");
  assert(!met(s, { routeRecords: { rio: { becameLover: true } } }).has("lovers_2"), "過去の恋人も合算しない");
  s.lovers.push("rio");
  assert.deepEqual(A.scanAwards(s, { notify: true }), ["lovers_2"]);
  A.scanAwards(s, { notify: true });
  s.lovers.push("ageha");
  assert(met(s).has("lovers_2"));
  A.scanAwards(s, { notify: true });
  assert.deepEqual(events.filter(id => id === "lovers_2"), ["lovers_2"], "再保存や3人目で二重に知らせない");
  for (const lovers of [[], ["minto"], [...A.AWARD_HEROINES]]) {
    const before = { ...s, chapter: 5, lovers };
    const after = { ...before, phase: "cleared", flags: { _ch5_cleared: true } };
    assert.deepEqual(met(after), met(before), "クリア時の恋人の人数でアワードは増えない");
  }
}

// ---- 遊びとの連動・路地裏シネマ・心得の盤
{
  const { CINEMA_FILM_LIST } = await import("../js/core/cinema-discovery.js");
  const { BOARD_NODE_IDS } = await import("../js/core/growth-board-data.js");
  const catalog = JSON.parse(fs.readFileSync(new URL("../../data/trpg_catalog.json", import.meta.url), "utf8"));
  const scenarios = catalog.scenarios || catalog;
  assert.deepEqual((Array.isArray(scenarios) ? scenarios : Object.values(scenarios)).filter(x => x.finale).map(x => x.id), [A.TRPG_FINALE]);
  const s = core.newState();
  for (const film of CINEMA_FILM_LIST) s.flags[film.seenFlag] = true;
  s.growth = { ...s.growth, nodes: Object.values(BOARD_NODE_IDS).flat() };
  assert.equal(met(s).size, 0, "映画や心得の盤を制覇してもアワードは増えない");
  s.trpg = { ...s.trpg, cleared: { [A.TRPG_FINALE]: { ending: "trial" } } };
  assert(!met(s).has("trpg_finale"), "試遊は数えない");
  s.trpg.cleared[A.TRPG_FINALE] = { ending: "good" };
  assert(met(s).has("trpg_finale"));
  s.flags._tetsuko_time = { affection: 99 };
  assert(!met(s).has("tetsuko_heart"));
  s.flags._tetsuko_time.affection = 100;
  assert(met(s).has("tetsuko_heart"));
  s.kuji = { g3000: { order: [1, 2, 3], drawn: 3 } };
  assert(!met(s).has("kuji_lastone"), "寝る前の精算（ラストワン賞）より前は数えない");
  s.growth = { ...s.growth, rewards: { "kuji:g3000:2:14": true } };
  assert(met(s).has("kuji_lastone"), "精算の記録（限定台くじは記録されない）で読む");
}

// ---- ココタンスロット（daily/reel.js の記録）と、くじ券
{
  const s = core.newState();
  assert(!met(s).has("slot_first"));
  s.reel = { ...s.reel, bonusCount: 1 };
  assert.deepEqual([...met(s)], ["slot_first"]);
  s.reel = { ...s.reel, bonusCount: 5, note: { big: 5 } };
  assert.deepEqual([...met(s)], ["slot_first"], "BIGを重ねても初回だけ");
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

// ---- 記録の正規化・統合（同じIDは分かっている日時の早い方）
{
  const a = { version: 1, earned: { first_shift: { at: "2026-12-02T10:00:00.000Z" }, first_lover: { at: null }, bogus: { at: null } } };
  const b = { version: 1, earned: { first_shift: { at: "2026-12-01T10:00:00.000Z" }, first_lover: { at: "2026-12-03T00:00:00.000Z" }, slot_first: { at: "broken" } } };
  assert.deepEqual(A.normalizeAwards(a).earned, { first_shift: { at: "2026-12-02T10:00:00.000Z" }, first_lover: { at: null } });
  assert.deepEqual(A.mergeAwards(a, b).earned, {
    first_shift: { at: "2026-12-01T10:00:00.000Z" }, first_lover: { at: "2026-12-03T00:00:00.000Z" }, slot_first: { at: null },
  });
}

// ---- 旧版の交際アワードは「女の敵」1件にまとめ、受け取り済みの報酬は二度渡さない
{
  reset();
  const at = "2026-12-03T00:00:00.000Z", later = "2026-12-04T00:00:00.000Z";
  const old = { version: 1, earned: { lovers_2: { at }, womanizer_clear: { at: later }, lovers_8: { at: null },
    solo_clear: { at }, slot_freeze: { at }, board_all: { at }, ch1_clear: { at }, guest_book_60: { at } },
    claimed: { womanizer_clear: later, slot_freeze: at, board_all: at, guest_book_60: at } };
  const merged = A.normalizeAwards(old);
  assert.deepEqual(merged, { version: 1, earned: { lovers_2: { at } }, claimed: { lovers_2: later } });
  assert.deepEqual(A.mergeAwards(old, merged), merged);
  assert.equal(A.unclaimedAwardCount(merged), 0);
  assert.equal(A.unclaimedAwardCount(A.normalizeAwards({ earned: old.earned })), 1);
  assert.deepEqual(A.normalizeAwards({ earned: { solo_clear: { at } } }).earned, {});
  for (const id of ["lovers_2", "two_timer", "lovers_3", "lovers_8", "womanizer_clear", "harem_clear"]) {
    const ledger = A.normalizeAwards({ earned: { [id]: { at } }, claimed: { [id]: later } });
    assert.deepEqual(ledger, merged, id);
  }
  // 廃止したアワードだけ未取得だった記録は、再判定で残りのプラチナまで獲得できる。
  const auto = new Set(D.AUTO_AWARDS.map(a => a.id));
  const earned = Object.fromEntries(D.AWARDS.filter(a => !auto.has(a.id)).map(a => [a.id, { at }]));
  storage.set(A.AWARDS_KEY, JSON.stringify({ version: 1, earned }));
  assert.deepEqual(A.scanAwards(core.newState()), ["platinum", "bonds_all", "all_awards"]);
  assert.equal(A.awardStats().rate, 100);
}

// ---- セーブの引っ越し: アワードの記録も運び、移行先の記録と合わせる。知らない形式は読まない
{
  reset();
  assert(TRANSFER_PROGRESS_KEYS.includes(A.AWARDS_KEY));
  const incoming = parseTransferProgress({ [A.AWARDS_KEY]: JSON.stringify({ version: 1, earned: { first_shift: { at: "2026-12-01T00:00:00.000Z" } } }) });
  storage.set(A.AWARDS_KEY, JSON.stringify({ version: 1, earned: { first_lover: { at: null } } }));
  const [plan] = mergedTransferProgress(incoming);
  assert.equal(plan.key, A.AWARDS_KEY);
  assert.deepEqual(JSON.parse(plan.raw).earned, { first_lover: { at: null }, first_shift: { at: "2026-12-01T00:00:00.000Z" } });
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
  check(1, ["shisha_spend_100k"]);
  check(2_500, ["shisha_spend_100k"]);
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
  assert.equal(R.rewardText(D.AWARD_BY_ID.trpg_finale.reward), "経験値50");
  assert.equal(R.rewardText(D.AWARD_BY_ID.lovers_2.reward), "経験値400");
  assert.equal(R.rewardText(D.AWARD_BY_ID.all_awards.reward), "経験値250・賞金 500,000円");
  assert.equal(R.rewardText(D.AWARD_BY_ID.bonds_all.reward), "経験値3,650");
  assert.match(R.rewardText(D.AWARD_BY_ID.bond_sumi.reward), /^プリクラスタンプ2個・.*カルダモン1箱$/);
  const s = core.newState();
  Object.assign(s, { day: 3, chapter: 1, money: 1000 });
  core.setState(s, null);
  assert.deepEqual(R.claimStatus("first_shift"), { ok: false, reason: "未獲得" });
  A.grantAwards(["first_shift", "smoke_three_stars", "bond_steve", "recipe_return", "holiday_short", "slot_first", "kuji_lastone"], { notify: false });
  assert.deepEqual([...R.unlockedPurikuraStampIds()], [], "未受け取りのスタンプは解放されない");
  assert.equal(A.unclaimedAwardCount(), 7);
  assert.equal(R.rewardText(D.AWARD_BY_ID.platinum.reward), "経験値150・賞金 300,000円・くじ券30枚");
  // お金
  assert.equal(await R.claimAward("first_shift"), "賞金 5,000円");
  // くじ券（どのくじにも使える枚数・GCH25）。くじ売り場と同じ部品（kuji-tickets.js）で渡す
  assert.equal(await R.claimAward("holiday_short"), "くじ券3枚");
  assert.equal(core.state.kujiTickets, 3, "くじ券の枚数に足す");
  assert.match(fs.readFileSync(new URL("../js/core/award-rewards.js", import.meta.url), "utf8"), /grantKujiTickets\(reward\.kuji, "award"\)/, "上限はくじ売り場のくじ券と同じ");
  assert.equal(core.state.money, 6000);
  assert.equal(await R.claimAward("first_shift"), null, "二度は受け取れない");
  assert.deepEqual(R.claimStatus("first_shift"), { ok: false, reason: "受け取り済み" });
  // 以前は火種だけだった報酬も、実際の受け取りと表示は経験値に統一する。
  const craftBefore = core.state.growth?.xp || 0;
  assert.equal(await R.claimAward("smoke_three_stars"), "経験値100");
  assert.equal(core.state.growth.xp - craftBefore, 100);
  assert.equal(core.state.growth.hidane.any, 0);
  assert.equal(await R.claimAward("smoke_three_stars"), null);
  const xpBefore = core.state.growth.xp;
  assert.equal(await R.claimAward("recipe_return"), "経験値150");
  assert.equal(await R.claimAward("slot_first"), "くじ券3枚");
  assert.equal(core.state.kujiTickets, 6);
  assert.equal(await R.claimAward("kuji_lastone"), "くじ券6枚");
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
  const comboXp = core.state.growth.xp;
  assert.equal(await R.claimAward("no_shuffle"), "経験値50・すごいラムネ1個");
  assert.equal(core.state.growth.xp - comboXp, 50, "第3章でも章倍率をかけず、追加特典も渡す");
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
  const s = Object.assign(core.newState(), { day: 3, chapter: 5, money: MAX_MONEY - 500000 });
  core.setState(s, null);
  A.grantAwards(D.AWARDS.map(a => a.id), { notify: false });
  const entries = new Map(A.awardEntries().map(a => [a.id, a]));
  assert.equal(R.claimStatus("all_awards").ok, true);
  assert.deepEqual(R.claimableAwardIds([entries.get("platinum"), entries.get("all_awards"), entries.get("first_shift")]), ["platinum", "first_shift"]);
  core.state.money = MAX_MONEY - 299999;
  assert.deepEqual(R.claimStatus("platinum"), { ok: false, reason: "所持金が699,999円以下で受け取れる" });
  assert.equal(await R.claimAward("platinum"), null);
  assert.equal(core.state.money, MAX_MONEY - 299999);
  assert.equal(core.state.kujiTickets, 0);
  assert(!Object.hasOwn(A.readAwards().claimed, "platinum"));
  core.state.money = MAX_MONEY - 300000;
  assert.equal(await R.claimAward("platinum"), "経験値150・賞金 300,000円・くじ券30枚");
  assert.equal(core.state.money, MAX_MONEY);
  assert.equal(core.state.kujiTickets, 30);
  assert.equal(await R.claimAward("platinum"), null);
}

// 上限までの実際の取得量を返す。経験値だけのアワードを上限で消費せず、ほかの特典は受け取れる。
{
  reset();
  const R = await import("../js/core/award-rewards.js");
  const { ensureGrowth, MAX_LEVEL, totalExpFor } = await import("../js/core/growth.js");
  core.setState(Object.assign(core.newState(), { day: 5, chapter: 5 }), null);
  const g = ensureGrowth();
  const xp = totalExpFor(MAX_LEVEL) - 3;
  Object.assign(g, { level: MAX_LEVEL - 1, xp, settledXp: xp });
  A.grantAwards(["craft_ss", "trpg_finale", "no_shuffle"], { notify: false });
  assert.equal(await R.claimAward("craft_ss"), "経験値3");
  assert.equal(g.level, MAX_LEVEL);
  assert.equal(g.xp, totalExpFor(MAX_LEVEL));
  assert.equal(await R.claimAward("trpg_finale"), null);
  assert(!Object.hasOwn(A.readAwards().claimed, "trpg_finale"));
  assert.equal(await R.claimAward("no_shuffle"), "すごいラムネ1個");
  assert.equal(await R.claimAward("no_shuffle"), null);
  assert.equal(core.state.ramuneStock.sugoi_ramune, 1);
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
