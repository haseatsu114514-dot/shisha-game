import "./legacy-board.mjs";
// 経験値・レベル・火種の芯（SPEC 1.2〜1.5・1.9・6.1a、REPORT R1・R4・R7）。GROWTH_BOARD の裏で動く。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// #1690: 精算と前夜の内省は、就寝・夜明けの演出より前に済ませる。
const calendarSource = readFileSync(new URL("../js/daily/calendar.js", import.meta.url), "utf8");
const nightFlow = calendarSource.match(/^async function endDay\b[^\n]*\{[\s\S]*?^\}/m)?.[0];
const advanceDayBody = calendarSource.match(/^async function advanceDay\b[^\n]*\{[\s\S]*?^\}/m)?.[0];
assert.ok(nightFlow && advanceDayBody, "#1690: 夜の進行と翌日への遷移を検査できる");
const settlementAt = nightFlow.search(/\bawait\s+presentNight\s*\(/);
const advanceAt = nightFlow.search(/\bawait\s+advanceDay\s*\(/);
assert.ok(settlementAt >= 0 && advanceAt > settlementAt, "#1690: 夜の精算を待ってから翌日へ進む");
// 前夜の判定は finalEve() に一本化した（#2033: 第5章は日程が決まるまで最終日が無い）。
// 遠出の出発の前夜（第3・4章の準備期間の最後の夜。VOL02）は大会前夜ではないので、内省の場所を渡さない。
assert.match(nightFlow.slice(0, settlementAt), /\bconst\s+eve\s*=\s*tournamentEve\s*\(\s*\)\s*;/, "#1690: 夜の精算より前に、章の最終日から前夜を判定する");
assert.match(calendarSource, /\bconst\s+tournamentEve\s*=\s*\(\s*\)\s*=>\s*finalEve\s*\(\s*\)\s*&&\s*!chapterDef\?\.departure\s*;/, "VOL02: 大会・勝負の前夜だけ（出発の前夜を除く）");
assert.match(calendarSource, /\bconst\s+finalDayAbs\s*=\s*\(\s*\)\s*=>\s*chapterDef\?\.untilDay\s*\?\?\s*TOURNAMENT_DAY\s*;/, "#1690: 章の大会日（未指定ならTOURNAMENT_DAY）を最終日にする");
assert.match(calendarSource, /\bconst\s+finalEve\s*=\s*\(\s*\)\s*=>\s*state\.day\s*\+\s*1\s*>=\s*finalDayAbs\s*\(\s*\)\s*;/, "#1690: 寝ると最終日の朝になる夜を前夜とする");
assert.match(nightFlow.slice(settlementAt, advanceAt), /\bawait\s+presentNight\s*\(\s*\{\s*evePlace\s*:\s*eve\s*\?[^;]*:\s*null\s*\}\s*\)/, "#1690: 大会前夜だけ内省場所evePlaceを精算へ渡す");
assert.doesNotMatch(advanceDayBody, /\bpresentNight(?:Growth)?\s*\(/, "#1690: advanceDay内で精算せず、夜明けより前に済ませる");
assert.match(advanceDayBody, /\bawait\s+dayTurn\s*\(/, "#1690: 精算後のadvanceDayで通常日の夜明けを演出する");
assert.match(advanceDayBody, /\bawait\s+fadeBlack\s*\(/, "#1690: 精算後のadvanceDayで大会当日の暗転を行う");

globalThis.document ||= { addEventListener() {} };
globalThis.window ||= {};
const storage = new Map();
globalThis.localStorage = { setItem: (k, v) => storage.set(k, String(v)), getItem: (k) => storage.get(k) ?? null, removeItem: (k) => storage.delete(k) };
const core = await import("../js/core/state.js");
const growth = await import("../js/core/growth.js");
const stats = await import("../js/core/stats.js");
const { on } = await import("../js/core/bus.js");
// その場のレベルアップ・ご褒美の知らせ（SBD122）。画面（daily/levelup.js）はこの2つを受けて短い演出を出す
const levelEvents = [], giftEvents = [];
on("level-up", (e) => levelEvents.push(e));
on("hidane-gift", (e) => giftEvents.push(e));
const tick = (ms) => new Promise((r) => setTimeout(r, ms));

// 曲線（1.5 の表）
assert.equal(growth.growthEnabled(), true, "旧保存の再現中も経験値を記録する");
assert.equal(growth.growthEnabled(), true, "印が無ければ既定どおり有効");
for (const [lv, total] of [[1, 0], [2, 205], [5, 850], [10, 2025], [20, 4750], [40, 11700], [80, 31600]]) assert.equal(growth.totalExpFor(lv), total, `Lv.${lv}`);
assert.equal(growth.expToNext(79), 595);
assert.equal(growth.levelForExp(204), 1);
assert.equal(growth.levelForExp(205), 2);
assert.equal(growth.levelForExp(1e9), 99);
assert.deepEqual([1, 2, 3, 4, 5, 6, 9].map(growth.freshness), [1, 1, 1, 0.8, 0.6, 0.4, 0.4]);
assert.deepEqual(growth.FRESHNESS_HELP.steps, [
  { label: "1〜3回", percent: 100 }, { label: "4回", percent: 80 },
  { label: "5回", percent: 60 }, { label: "6回〜", percent: 40 },
]);

// ?growth=0 で旧しくみに戻した端末は、状態も通知も増やさない（開発・検査用の切り替え）
growth.setGrowthPreview(false);
assert.equal(globalThis.localStorage.getItem("suien_growth_preview"), "0", "既定と違う時だけ印を残す");
core.newGame();
core.state.phase = "daily";
const chips = [];
on("exp-gain", (c) => chips.push(c));
assert.equal(growth.growthEnabled(), false);
assert.equal(growth.firstVisitExp({ place: "cafe" }), 0, "旧成長モードでは初回EXPを予告しない");
assert.equal(growth.gainExp(100), 0);
const off = await stats.paidAction(async () => { stats.addStamina(-10); return true; }, { exp: { key: "naru", person: "naru" } });
assert.equal(off.spent > 0, true);
assert.equal(core.state.growth, undefined, "無効なら growth を作らない");
assert.equal(growth.settleGrowth(), null);
const legacyRaw = core.state.stats.sense;
await stats.paidAction(async () => { stats.earnStat("sense", 2); stats.addStamina(-4); });
assert.equal(core.state.stats.sense, legacyRaw + 1, "無効時の行動による旧成長は維持");

// 有効: 自由行動 X1〜X3、新鮮さ、1行動1枚のチップ
growth.setGrowthPreview(true);
assert.equal(growth.growthEnabled(), true);
assert.equal(globalThis.localStorage.getItem("suien_growth_preview"), null, "既定に戻したら印を消す");
core.newGame();
core.state.phase = "daily";
const statsBefore = { ...core.state.stats };
const visit = (target, run = async () => { stats.addStamina(-4); return true; }) => stats.paidAction(run, { exp: target });
assert.equal(stats.gainStat("sense", 20), 0, "盤モードでは確定加算口からも旧能力を増やさない");
stats.earnStat("sense", 20);
await visit({ key: "naru", person: "naru" });
const g = core.state.growth;
assert.equal(g.xp, 70, "初めての相手: 30＋40");
assert.deepEqual(g.firsts.people, ["naru"]);
await tick(10);
assert.equal(chips.length, 1, "1行動につきチップ1枚");
assert.deepEqual(chips[0], { total: 70, tags: ["はじめて"] });
assert.deepEqual(Object.keys(core.state.stats).map((k) => core.state.stats[k] >= statsBefore[k]), [true, true, true, true, true], "旧しくみの能力は下がらない");
assert.deepEqual(core.state.stats, statsBefore, "経験値と旧能力の二重成長をしない");
await visit({ key: "naru", person: "naru" });
assert.equal(g.xp, 100, "2回目は満額・はじめて無し");
await visit({ key: "naru", person: "naru" });
assert.equal(g.xp, 130, "3回目まで満額");
await tick(10);
assert.deepEqual(chips.at(-1), { total: 30, tags: [] });
await visit({ key: "naru", person: "naru" });
assert.equal(g.xp, 154, "4回目 ×0.8");
await tick(10);
assert.deepEqual(chips.at(-1), { total: 24, tags: ["なじみ"] });
await visit({ key: "naru", person: "naru" });
await visit({ key: "naru", person: "naru" });
assert.equal(g.xp, 154 + 18 + 12, "5回目 ×0.6、6回目 ×0.4");
// 体力を使わない行動・中断は数えない
await visit({ key: "kannon", place: "kannon" }, async () => false);
assert.equal(g.xp, 184);
assert.equal(g.fresh.counts.kannon, undefined);
// 関数で結果から鍵を決める（tonari のサブメニュー）
await stats.paidAction(async () => { stats.addStamina(-24); return { sub: "baito" }; }, { exp: (r) => ({ key: `tonari_${r.sub}`, place: `tonari_${r.sub}` }) });
assert.equal(g.xp, 254);
assert.equal(g.today.learned.tonari_baito, 70);

// 好感度の段（X4）は自由行動の中だけ。行動中の分は行動のチップへ合算する
const before = g.xp;
stats.gainAffinity("tsumugi", 12); // 行動の外（LIMEや強制イベント相当）
await tick(800);
assert.equal(g.xp, before, "行動の外の好感度では入らない");
const chipCount = chips.length;
await visit({ key: "minto", person: "minto" }, async () => { stats.addStamina(-16); stats.gainAffinity("minto", 12); return true; });
assert.equal(g.xp, before + 30 + 40 + 30, "段1つで +30");
await tick(800);
assert.equal(chips.length, chipCount + 1, "好感度の段も同じ1枚に");
assert.deepEqual(chips.at(-1).tags.sort(), ["はじめて", "仲が深まった"].sort());

// 章が変わると新鮮さは数え直し、章倍率が掛かる
core.state.chapter = 2;
const xp2 = g.xp;
await visit({ key: "naru", person: "naru" });
assert.equal(g.xp - xp2, 38, "第2章 30×1.25 を四捨五入、新鮮さはリセット");
core.state.chapter = 1;

// その場のレベルアップ（SBD108・SBD122）: 経験値が入ったその場でレベルが上がり、火種が手持ちに入る。まとめて見せる画面は無い
assert.equal(g.level, growth.levelForExp(g.xp), "経験値が入ったその場でレベルが上がる");
assert.ok(g.level > 1);
assert.equal(growth.pendingLevels(), 0, "レベルにしていない分は残らない");
assert.equal(g.hidane.any, 2 * (g.level - 1), "レベル1つで火種2つ（SBD60）。その場で手持ちに入る");
assert.equal(g.earned, 2 * (g.level - 1));
assert.equal(g.settledXp, g.xp);
assert.equal(levelEvents[0].from, 1, "上がるたびに知らせる（最初は Lv.1 から）");
assert.equal(levelEvents.at(-1).to, g.level);
assert.equal(levelEvents.reduce((sum, e) => sum + e.to - e.from, 0), g.level - 1, "知らせを足すと、上がったレベルの数");
assert.equal(levelEvents.reduce((sum, e) => sum + e.parts.reduce((n, part) => n + part.n, 0), 0), g.hidane.any, "知らせの火種を足すと、もらった数");
assert(levelEvents.every((e) => e.parts.every((part) => part.kind === "any") && e.milestone === false && e.capped === false));
assert.deepEqual(Object.keys(g.today).sort(), ["gifts", "learned", "xp"], "ためておく報告は持たない（今日の覚えだけ）");
assert.ok(g.today.learned.naru > 0);
const first = growth.settleGrowth();
assert.deepEqual([first.from, first.to, first.parts, first.milestone], [g.level, g.level, [], false], "精算し直しても増えない（もう済んでいる）");
assert.deepEqual([growth.hidaneForLevel(2), growth.hidaneForLevel(50), growth.hidaneForLevel(99)], [2, 2, 2]);
// 1周目（中央 Lv.57）で盤の7〜8割、Lv.99 までのレベルの火種＋節目＋大会2周で全部に近い（SPEC 1.6a）
const levelHidane = (to) => Array.from({ length: to - 1 }, (_, i) => growth.hidaneForLevel(i + 2)).reduce((a, b) => a + b, 0);
const firstRun = levelHidane(57) + 5 * 2 + 5 * 2 + 8 + 5 * growth.WIN_HIDANE; // 節目5・大会5・♥5 数人・全部の大会で優勝（SBD110）
// 人のマス（SBD163。火種1）は♥5のお礼（色の火1＋火種1）でまかなえるので、7割は人のマスを除いた盤（能力・色のマス・スキル）で測る
const boardData = await import("../js/core/growth-board-data.js");
const lessonCost = boardData.LESSONS.length * boardData.LESSON_COST, squares = growth.BOARD_TOTAL - lessonCost;
assert(firstRun / squares >= 0.7 && firstRun / squares <= 0.8, `1周目 ${firstRun}/${squares}（3盤とも7割。優勝を重ねても8割まで）`);
const full = levelHidane(99) + 9 * 2 + 10 * 2;
assert(full >= growth.BOARD_TOTAL, "2周目の途中で全部開く（1周目の7割を優先）");
assert.equal(g.earned, 2 * (g.level - 1));

// 続けて入った経験値も、そのたびに上がる
const stockStart = g.level;
levelEvents.length = 0;
growth.gainExp(growth.totalExpFor(g.level + 1) - g.xp, { key: "sumi" });
assert.equal(g.level, stockStart + 1);
growth.gainExp(growth.totalExpFor(g.level + 2) - g.xp, { key: "kannon" });
assert.equal(g.level, stockStart + 3);
assert.deepEqual(levelEvents.map((e) => [e.from, e.to, e.parts]), [
  [stockStart, stockStart + 1, [{ kind: "any", n: 2 }]],
  [stockStart + 1, stockStart + 3, [{ kind: "any", n: 4 }]],
], "1回の経験値で2つ上がれば、一つの知らせに Lv と火種をまとめる");

// 節目 Lv.10: 色の火1つと火種1つ（SBD109）。色は前の節目から一番灯した盤（同数なら段の低い盤）
growth.noteLit(g, "wisdom", 3);
growth.noteLit(g, "sense", 5);
const earnedBefore = g.earned, levelBefore = g.level, whiteBefore = g.hidane.any;
growth.gainExp(growth.totalExpFor(10) - g.xp);
assert.equal(g.level, 10);
assert.equal(g.hidane.sense, 1, "節目の色の火は1つ");
assert.equal(g.hidane.any - whiteBefore, 2 * (10 - levelBefore) + 1, "レベルの火種に、節目の火種1つ");
assert.equal(g.earned - earnedBefore, 2 * (10 - levelBefore) + 2, "節目でもらう数は今までと同じ2つ");
const ms = levelEvents.at(-1);
assert.deepEqual([ms.from, ms.to, ms.milestone], [levelBefore, 10, true]);
assert.deepEqual(ms.parts, [{ kind: "any", n: 2 * (10 - levelBefore) + 1 }, { kind: "sense", n: 1 }], "感覚盤に一番灯した。知らせは種類ごとの合計");
assert.deepEqual(g.milestones, [10]);
assert.deepEqual(g.litSince, { body: 0, sense: 0, wisdom: 0 }, "節目で数え直す");
assert.equal(growth.milestoneSystem(g), "body", "同数（0）なら段の低い盤、それも同じなら才能");

// ♥5の人から、その人のタイプの色の火1つと火種1つ（周回ごとに1回。SBD109）
core.state.affinity.minto = 999;
giftEvents.length = 0;
const gift = growth.giftAtMaxHeart("minto");
assert.deepEqual(gift, [{ kind: "body", n: 1 }, { kind: "any", n: 1 }]);
assert.equal(g.hidane.body, 1);
assert.equal(growth.giftAtMaxHeart("minto"), null, "二度はもらえない");
assert.equal(growth.giftAtMaxHeart("sumi"), null, "タイプの無い人はくれない");
core.state.affinity.minto = 0;
assert.deepEqual(giftEvents, [{ who: "minto", label: "", parts: [{ kind: "body", n: 1 }, { kind: "any", n: 1 }] }], "その場で一度だけ知らせる");
assert.deepEqual(g.today.gifts, [], "ためておかない");

// 遊びのご褒美（SBD39）: 斧投げ・TRPG の水準。一度だけ。次に経験値が入った時・夜の区切りに拾って、その場で知らせる
core.state.flags._axe_bar_records = { classic: { plays: 3, best: { total: 70, maximum: 100 } } }; // 70% → A
core.state.trpg.cleared = { "ordinary-cup": { ending: "x", stars: 3 } };
const axe = await import("../js/minigames/axe-challenges.js");
for (const [rank, min] of growth.AXE_RANKS) assert.equal(axe.rankOf(min * 100, 100), rank, "斧投げのランクの境目が本体と同じ");
// くじのラストワン賞（SBD40）: 箱を引き切ったら火種のセット
core.state.kuji = { g500: { order: [0, 0], drawn: 2, emptyDay: 5 } };
const held = { ...g.hidane };
/** 精算して、その時に届いたご褒美の知らせを返す */
const claim = () => { giftEvents.length = 0; growth.settleGrowth(); return giftEvents.map((x) => ({ ...x })); };
const night = claim();
assert.deepEqual(night.map((x) => x.label), ["斧投げで Aランク", "TRPGで★3の卓", "くじのラストワン賞"]);
assert.deepEqual(night[0].parts, [{ kind: "body", n: 1 }], "斧投げAで才1（小さめ。SBD39）");
assert.deepEqual(night[1].parts, [{ kind: "wisdom", n: 1 }], "TRPG★3で理1");
assert.deepEqual(night[2].parts, [{ kind: "sense", n: 1 }], "ラストワン賞は1つ。配布の少ない色に回す");
assert.equal(g.hidane.sense - held.sense + g.hidane.body - held.body + g.hidane.wisdom - held.wisdom, 3, "ラストワン賞は1つだけ（配布の少ない色）");
assert.deepEqual(claim(), [], "同じ水準・同じ箱では二度もらえない");
core.state.kuji.g500.emptyDay = 9;
assert.deepEqual(claim(), [], "補充された箱を引き切ってもラストワン賞の火種は一度だけ");
// 行かなくなった街の店の箱は空のまま残る（くじは店ごとに1種類・KJ11）。章が変わっても同じ箱では二度もらえない
core.state.chapter += 1;
assert.equal(claim().some((x) => x.label === "くじのラストワン賞"), false, "章が変わっても、同じ箱では二度もらえない");
core.state.chapter -= 1;
core.state.cycle = 2;
assert.deepEqual(claim(), [], "持ち越した空箱は次の周回でも二重に受け取れない");
core.state.kuji.g500 = { order: [0, 0], drawn: 2, emptyDay: 9, emptyCycle: 2 };
assert.deepEqual(claim(), [], "新しい周回で引き切っても、ラストワン賞は成長台帳につき一度だけ（D-19。PR #4192 の周回ごとの付与より判断分を優先）");
assert.deepEqual(claim(), [], "受け取り済みの台帳では二度目は出ない");
g.rewards["kuji:g500:2:12"] = true;
core.state.kuji.g500 = { order: [0, 0], drawn: 2, emptyDay: 12 };
assert.deepEqual(claim(), [], "周回未記録の旧空箱も二重に受け取れない");
core.state.cycle = 1;
core.state.flags._axe_bar_records = { classic: { plays: 9, best: { total: 85, maximum: 100 } } };
assert.deepEqual(claim(), [], "斧投げのご褒美は Aランクの1回だけ");
delete core.state.flags._axe_bar_records; core.state.trpg.cleared = {}; core.state.kuji = {};

// 旧セーブの配布量に支払い済みも含める。色を支払っても枠は復活せず、あふれた贈り物は火種になる。
{
  const owner = core.state;
  const v = core.newGame();
  const stock = growth.ensureGrowth();
  delete stock.colorIssued;
  stock.hidane.body = 4;
  stock.paid.B1 = { body: 1 };
  growth.ensureGrowth();
  assert.equal(stock.colorIssued.body, growth.COLOR_LIMIT);
  stock.hidane.body -= 1;
  v.affinity.minto = 66;
  assert.deepEqual(growth.giftAtMaxHeart("minto"), [{ kind: "any", n: 2 }]);
  assert.equal(stock.colorIssued.body, growth.COLOR_LIMIT);
  const carry = await import("../js/core/carry.js");
  assert.equal(carry.buildCarryPackage(v).growth.colorIssued.body, growth.COLOR_LIMIT);
  core.setState(owner);
}

// ゲージ（6.1a）
const gauge = growth.gaugeAt(12, growth.totalExpFor(12) + 130, growth.totalExpFor(12) + 200);
assert.equal(gauge.settled, 0.5);
assert.equal(Math.round(gauge.now * 1000), 769);
assert.equal(gauge.left, 60);
assert.equal(gauge.pending, 0);
const over = growth.gaugeAt(12, growth.totalExpFor(12), growth.totalExpFor(13) + 80);
assert.deepEqual([over.now, over.pending, over.overflow, over.left], [1, 1, 80, 0]);
assert.equal(growth.gaugeAt(9, 0, 0).nextMilestone, true);
assert.equal(growth.gaugeAt(99, 0, 0).max, true);
assert.equal(growth.gaugeAt(80, 0, 0).max, false);

// 保存・読込・壊れた値
core.save(); core.load();
assert.equal(core.state.growth.level, 10);
assert.equal(core.state.growth.hidane.sense, 2, "節目とラストワン賞の蒼火を保持");
assert.equal(core.state.growth.gifted.minto, true);
core.state.growth = { level: 99, xp: -5, hidane: "x", milestones: [3, 10], firsts: null };
const fixed = growth.ensureGrowth();
assert.equal(fixed.level, 1);
assert.equal(fixed.xp, 0);
assert.equal(growth.hidaneTotal(fixed), 0);
assert.deepEqual(fixed.milestones, [10]);
// 第1版の試作の色は万能に寄せる
core.state.growth = { ...growth.newGrowth(), hidane: { any: 1, technique: 2, guts: 1, sense: 1 }, nodes: ["T1", "B1", "K03"] };
const old = growth.ensureGrowth();
assert.deepEqual(old.hidane, { any: 4, body: 0, sense: 1, wisdom: 0 });
assert.deepEqual(old.nodes, ["B1", "K03"], "知らないマスIDは落とす");
// 旧セーブの習得済みフラグ → 授業のマスが灯る。灯した授業はフラグを戻す（4.5・2.6）
core.state.flags._coal_cube_learned = true;
core.state.growth.nodes.push("M-S1");
growth.ensureGrowth();
assert.equal(core.state.flags._coal_cube_learned, true);
assert(!core.state.growth.nodes.includes("M-W1") && !core.state.growth.learned.includes("M-W1"), "旧フラグから盤のマスを復活させない");
// 人のマスは灯したその場で身につく（SBD163。相談の手順は無い）: 前の版で灯して相談を待っていたものも身につき、フラグが立つ
assert.ok(core.state.growth.learned.includes("M-S1"), "灯した人のマスは身についている（SBD163）");
assert.equal(core.state.flags._sumi_attack_learned, true, "灯した人のマスのフラグを立てる");
delete core.state.flags._sumi_attack_learned;
growth.ensureGrowth();
assert.equal(core.state.flags._sumi_attack_learned, true, "身についたスキルのフラグは周回で消えても戻す");
delete core.state.flags._coal_cube_learned; delete core.state.flags._sumi_attack_learned;
// 上限: 盤の全部を超えて渡さない（3盤とも68の盤で204。SBD162 で極み3つを外し、SBD163 で人のマス21を火種1にして222）
assert.equal(growth.BOARD_TOTAL, 222);
core.state.growth = { ...growth.newGrowth(), earned: growth.BOARD_TOTAL - 1 };
levelEvents.length = 0;
growth.gainExp(growth.totalExpFor(12));
const capped = levelEvents.at(-1);
assert.deepEqual([capped.from, capped.to, capped.parts, capped.capped], [1, 12, [{ kind: "any", n: 1 }], false], "上限に届くまでの分だけもらう");
assert.equal(core.state.growth.earned, growth.BOARD_TOTAL);
assert.equal(capped.boardFull, false, "受け取りが上限でも、灯していなければ「盤は埋まった」と出さない");
growth.gainExp(growth.totalExpFor(13) - core.state.growth.xp);
assert.deepEqual([levelEvents.at(-1).to, levelEvents.at(-1).parts, levelEvents.at(-1).capped], [13, [], true], "上限の後はレベルだけ上がり、火種が増えないことを知らせに持たせる（SBD105）");

// 無効へ戻すと新しいゲームには growth が無い
// X6/X7: 行動の確定時にだけ配合の発見を精算し、再読・LOAD・無料練習では増やさない。
core.newGame(); core.state.phase = "daily";
const discoveryStats = { ...core.state.stats };
stats.earnRecipeDiscovery("lemon_mint", { discovered: true, golden: true });
assert.equal(core.state.growth, undefined, "自由行動の外では報酬を作らない");
await stats.paidAction(async () => {
  stats.addStamina(-4); stats.earnStat("sense", 4);
  stats.earnRecipeDiscovery("lemon_mint", { discovered: true });
  stats.earnRecipeDiscovery("lemon_mint", { golden: true });
}, { exp: { key: "tonari_practice", place: "tonari_practice" } });
assert.equal(core.state.growth.xp, 120, "X1+X3+新レシピ30+黄金比20");
assert.deepEqual(core.state.stats, discoveryStats);
core.save(); core.load();
await stats.paidAction(async () => {
  stats.addStamina(-4); stats.earnRecipeDiscovery("lemon_mint", { discovered: true, golden: true });
});
assert.equal(core.state.growth.xp, 120, "同じ配合を再び確定しても発見は重複しない");
await stats.paidAction(async () => { stats.earnRecipeDiscovery("no_cost", { discovered: true }); });
assert.equal(core.state.growth.xp, 120);
assert(!core.state.growth.discoveries.recipes.includes("no_cost"));
await assert.rejects(stats.paidAction(async () => {
  stats.addStamina(-4); stats.earnRecipeDiscovery("cancelled", { discovered: true }); throw new Error("cancel");
}), /cancel/);
assert.equal(core.state.growth.xp, 120);
await stats.paidAction(async () => {
  stats.addStamina(-4); stats.earnRecipeDiscovery("old_owner", { discovered: true }); core.newGame();
});
assert.equal(core.state.growth, undefined, "LOAD相当で所有者が変わった行動の報酬を持ち越さない");
core.state.chapter = 2;
await stats.paidAction(async () => { stats.addStamina(-4); stats.earnRecipeDiscovery("chapter2", { discovered: true, golden: true }); });
assert.equal(core.state.growth.xp, 63, "第2章の新レシピ38＋黄金比25");
const { buildCarryPackage } = await import("../js/core/carry.js");
assert.deepEqual(buildCarryPackage(core.state).growth.discoveries, { recipes: [], golden: [] });
assert.deepEqual(core.state.growth.discoveries, { recipes: ["chapter2"], golden: ["chapter2"] }, "周回パッケージ作成で現セーブを変更しない");
core.newGame(); core.state.phase="daily";
growth.ensureGrowth().nodes=["K04","K04"];
growth.awardActionExp({key:"new_person",person:"new_person"});
assert.equal(core.state.growth.xp,78,"K04はX2の40だけを20%増やす。X1の30はそのまま");
growth.awardActionExp({key:"new_place",place:"new_place"});
assert.equal(core.state.growth.xp,156);
growth.awardActionExp({key:"new_person",person:"new_person"});
assert.equal(core.state.growth.xp,186,"再訪の行動経験値にK04を付けない");
growth.awardRecipeExp("recipe",{discovered:true,golden:true});
assert.equal(core.state.growth.xp,236,"新レシピと黄金比はK04の対象外");
// X5/X5s は完読候補を行動終了で精算。部品の再通知・無料会話・旧ownerを除外する。
stats.earnSceneCompletion("outside"); assert.deepEqual(core.state.growth.read,[]);
await stats.paidAction(async () => {
  stats.addStamina(-4); stats.earnSceneCompletion("cafe_idea"); stats.earnSceneCompletion("cafe_idea");
});
assert.equal(core.state.growth.xp,260,"初場面20にK04の20%を適用、重複候補は一度だけ");
core.save(); core.load();
await stats.paidAction(async () => { stats.addStamina(-4); stats.earnSceneCompletion("cafe_idea"); });
assert.equal(core.state.growth.xp,260,"LOAD後の同じ場面に再付与しない");
await stats.paidAction(async () => { stats.earnSceneCompletion("no_cost"); });
assert.deepEqual(core.state.growth.read,["cafe_idea"]);
assert.equal(growth.awardSceneExp("lover_minto_lv2"),0,"恋人専用の先行報酬と重ねない");
assert.equal(growth.awardSceneExp("hiyori_feelings_spoken"),0);
assert.deepEqual(buildCarryPackage(core.state).growth.read,[]);
// 2コマ勤務は基本行動2枠ぶん。新鮮さは勤務1回で数え、初回の場所や場面は1回だけ。
core.newGame(); Object.assign(core.state, { chapter: 5, phase: "daily", day: 80, slot: 0 });
core.state.flags._ch5 = { part: "free" };
const fullShift = { key: "tonari_shift", place: "tonari_shift", shiftSlots: 2 };
assert.equal(growth.firstVisitExp(fullShift), 80, "2コマ勤務の初回分は1回、5章の日々の学びは基本分だけ");
assert.equal(core.state.growth, undefined, "予告だけで台帳を作らない");
const work = await stats.paidAction(async () => {
  stats.addStamina(-40); core.state.slot = 1; stats.earnSceneCompletion("shift_intro");
}, { exp: fullShift });
assert.equal(work.xp, 270, "基本150＋初めての場所80＋初読40");
assert.deepEqual(core.state.growth.practiceDay.slots, [0, 1]);
assert.equal(growth.nextFreshness(fullShift.key).count, 1);

core.newGame(); core.state.phase = "daily";
const regular = { key: "minto", person: "minto" };
async function readAtShop(ids, cancelled = false) {
  const action = await stats.paidAction(async () => {
    stats.addStamina(-1);
    for (const id of ids) stats.earnSceneCompletion(id);
  }, { exp: regular, cancelled: () => cancelled });
  return action.xp;
}
assert.equal(await readAtShop(["first"]), 90, "初来店は基本30＋初対面40＋初読20");
assert.equal(await readAtShop(["second", "third"], true), 0);
assert.equal(await readAtShop(["second", "third"]), 80, "再訪で初読2本でも、通いの発見は10を1回");
core.save(); core.load();
assert.equal(await readAtShop(["second", "lover_minto_lv2", "ch5_noor_lover_night"]), 30, "再読と恋人専用場面には上乗せしない");
assert.equal(await readAtShop(["fourth"]), 54, "4回目は基本24＋初読20＋通い10");
core.state.chapter = 2;
assert.equal(growth.daysUntilFullExp("minto"), 0, "章替わりで新鮮さは満額");
assert.equal(growth.firstVisitExp(regular), 0, "章替わりでも初対面には戻らない");
assert.equal(await readAtShop(["fifth"]), 63, "章が変われば通いの回数はリセット");

// 新鮮さは当日を含む4日間。章累計は「通いの発見」だけに使い、期間外の再訪でも初対面には戻さない。
core.newGame(); core.state.phase = "daily";
for (const [day, xp] of [[1, 70], [2, 30], [3, 30], [4, 24], [5, 24]]) {
  core.state.day = day;
  const preview = growth.nextFreshness("minto");
  assert.equal(preview.rate, day < 4 ? 1 : .8, `DAY${day} の予告`);
  assert.equal(preview.base * preview.rate + growth.firstVisitExp(regular), xp);
  assert.equal(await readAtShop([]), xp, `DAY${day} の訪問`);
  if (day === 3) {
    assert.equal(growth.awardActionExp({ key: "cafe", place: "cafe" }), 70);
    assert.equal(growth.nextFreshness("minto").rate, .8, "別の場所に寄っても同じ相手への訪問は残る");
    core.save(); core.load();
  }
  if (day === 5) {
    assert.deepEqual(core.state.growth.fresh.recent.filter(v => v.key === "minto").map(v => v.day), [2, 3, 4, 5],
      "4日前の訪問のみ集計から外し、3日前の訪問は残す");
  }
}
core.save(); core.load();
const recentBefore = structuredClone(core.state.growth.fresh);
assert.equal(growth.daysUntilFullExp("minto"), 2, "1日1回の訪問が続いたときは、1日空けた翌日に満額");
assert.equal(growth.daysUntilFullExp("naru"), 0, "別の相手は満額");
for (const [day, count, rate] of [[5, 4, .6], [6, 3, .8], [7, 2, 1], [8, 1, 1], [9, 0, 1]]) {
  core.state.day = day;
  assert.deepEqual(growth.nextFreshness("minto"), { count, rate, chapterCount: 5, base: 30 });
  assert.equal(growth.daysUntilFullExp("minto"), Math.max(0, 7 - day));
  assert.equal(growth.firstVisitExp(regular), 0, "時間を空けても初対面には戻らない");
}
assert.deepEqual(core.state.growth.fresh, recentBefore, "地図の予告では履歴を変更しない");
assert.equal(await readAtShop(["new_after_break"]), 60, "久々の再訪は基本30＋初読20＋通い10");
assert.deepEqual(core.state.growth.fresh.recent, [{ key: "minto", day: 9 }], "確定時に古い訪問を捨てる");
assert.deepEqual(buildCarryPackage(core.state).growth.fresh, { chapter: 1, counts: {} }, "周回では日付付きの訪問も引き継がない");
assert.equal(growth.awardActionExp({ ...regular, bond: true }, null, ["invited"]), 45, "絆の誘いは通いの回数にも報酬にも影響しない");
assert.deepEqual(growth.nextFreshness("minto"), { count: 1, rate: 1, chapterCount: 6, base: 30 });
await stats.paidAction(async () => { stats.addStamina(-1); core.state.day++; }, { exp: regular });
core.state.day = 13;
assert.equal(growth.nextFreshness("minto").count, 0, "日をまたぐ行動は開始日で数える");

// 以前の5日分の履歴を持つセーブでも、今日から3日前までの分だけを数える。
core.state.day = 15;
core.state.growth.fresh.recent = [11, 12, 13, 14, 15].map(day => ({ key: "minto", day }));
core.save(); core.load();
assert.equal(growth.nextFreshness("minto").count, 4);
assert.equal(growth.daysUntilFullExp("minto"), 2);

// 日付のなかった版を読み込む。古い累計で全期間の減衰を続けず、初対面・通いの記録は維持する。
core.state.growth.fresh = { chapter: 1, counts: { minto: 7 } };
core.save(); core.load();
assert.equal(growth.daysUntilFullExp("minto"), 0);
assert.equal(growth.firstVisitExp(regular), 0);
assert.equal(await readAtShop(["from_old_save"]), 60);
assert.deepEqual(growth.nextFreshness("minto"), { count: 1, rate: 1, chapterCount: 8, base: 30 });
core.state.growth.fresh.recent.push(null, { key: "minto", day: 16 }, { key: "minto", day: "15" });
assert.equal(growth.daysUntilFullExp("minto"), 0, "壊れた日付と未来の日付は予告に含めない");
assert.equal(await readAtShop([]), 30, "壊れた日付・未来の訪問は数えない");
assert.equal(core.state.growth.fresh.recent.length, 2);
assert.equal(growth.daysUntilFullExp("minto"), 0, "2回訪問後も次は満額");
assert.equal(await readAtShop([]), 30);
assert.equal(growth.daysUntilFullExp("minto"), 4, "当日に3回なら、当日の分が抜けるまで4日");
assert.equal(growth.nextFreshness("minto", core.state, 3).rate, .8);
assert.equal(growth.nextFreshness("minto", core.state, 4).rate, 1);

// 映画館と水族館だけ基本35。章倍率と新鮮さを基本分に掛け、初回ボーナスは従来の40のまま。
core.newGame(); Object.assign(core.state, { chapter: 2, phase: "daily", day: 17 });
for (const key of ["rojiura_cinema", "ch2_aquarium"]) {
  assert.equal(growth.nextFreshness(key).base, 35);
  assert.equal(growth.firstVisitExp({ place: key }), 50, "第2章の初訪問分は基本35と別に40×1.25");
  for (const xp of [94, 44, 44, 35, 26, 18]) {
    assert.equal(growth.awardActionExp({ key, place: key }), xp);
    assert.equal(growth.firstVisitExp({ place: key }), 0);
  }
}
assert.equal(growth.awardActionExp({ key: "cafe", place: "cafe" }), 88);

// 初回分の予告と精算は、同じ周回の履歴と盤の補正を使う。人と場所は別々に一度だけ。
{
  const { boardNodes } = await import("../js/core/growth-board-layout.js");
  const learning = boardNodes("wisdom").find(n => n.kind === "stat" && n.perk === "exp" && n.band === 1);
  const party = { key: "gathering", person: "minto", people: ["minto", "naru", "naru"], place: "cafe" };
  core.state.growth.nodes = ["K04", learning.id];
  const before = structuredClone(core.state);
  assert.equal(growth.firstVisitExp({ key: "no_reward" }), 0);
  assert.equal(growth.firstVisitExp(regular), 65, "40×1.25×1.2×1.08を四捨五入");
  assert.equal(growth.firstVisitExp(party), 130, "初対面が2人、喫茶店は訪問済み");
  assert.deepEqual(core.state, before, "繰り返し予告してもゲーム状態は不変");
  assert.equal(growth.awardActionExp(party), 41 + 130, "基本分＋初対面2人分");
  core.save(); core.load();
  assert.equal(growth.firstVisitExp(party), 0, "読込後の再訪にも初回分は付かない");
  assert.equal(growth.awardActionExp(party), 41);
  const next = { ...core.newState(), ...buildCarryPackage(core.state), cycle: 2 };
  assert.equal(growth.firstVisitExp(regular, next), 52, "次周は初対面が戻り、盤を引き継ぐ");
  assert.equal(growth.daysUntilFullExp(party.key, next), 0);
  assert.equal(growth.firstVisitExp(regular), 0, "別の周回の予告で今の記録は変わらない");
}
{
  core.newGame(); Object.assign(core.state, { chapter: 5, phase: "daily", day: 80, slot: 0 });
  core.state.flags._ch5 = { part: "free" };
  const g = growth.ensureGrowth();
  g.xp = growth.totalExpFor(growth.MAX_LEVEL) - 157;
  g.level = growth.levelForExp(g.xp);
  g.practiceDay = { day: "1:80", slots: [] };
  assert.equal(growth.firstVisitExp(fullShift), 7, "Lv上限近くでは基本150の後に受け取れる額だけを予告");
  assert.deepEqual(g.practiceDay.slots, [], "第5章の練習補正は予告では使わない");
  assert.equal(growth.awardActionExp(fullShift), 157);
  assert.equal(growth.firstVisitExp(regular), 0, "上限では未訪問でも予告しない");
}
// X8〜X11: 再挑戦では最高順位との差分、章の終了・広さは一度だけ。大会の資源を変更しない。
core.newGame(); core.state.phase="tournament"; giftEvents.length=0;
const resourceBefore={day:core.state.day,slot:core.state.slot,stamina:core.state.stamina,money:core.state.money,stats:{...core.state.stats}};
assert.equal(growth.awardTournamentExp(0),0);
assert.equal(growth.awardTournamentExp(4,{failed:"burnt"}),140);
assert.equal(growth.hidaneTotal(),0,"制作途中の敗北では工程の色を推測しない");
const finishedCraft={pullDone:true,careHistory:[{score:60},{score:70}],heat:{score:95},steam:{score:80},holes:{score:90},stats:{craftQuality:85}};
assert.equal(growth.awardTournamentExp(3,finishedCraft),40);
assert.equal(core.state.growth.hidane.sense,2);
assert.equal(growth.awardTournamentExp(2,finishedCraft),40);
assert.equal(growth.hidaneTotal(),4,"2位まででは優勝の火種は出ない（大会の学びの色の火2つ＋Lv.2の火種2つ）");
assert.equal(growth.awardTournamentExp(1,finishedCraft),80);
assert.equal(core.state.growth.hidane.any,2+growth.WIN_HIDANE,"優勝で火種3つ（SBD110）");
assert.equal(growth.awardTournamentExp(4,finishedCraft),0);
core.save();core.load();
assert.equal(growth.awardTournamentExp(1,finishedCraft),0);
assert.equal(core.state.growth.xp,300);assert.equal(core.state.growth.earned,2+2+growth.WIN_HIDANE,"再挑戦・LOADの後の優勝で二度渡さない");
assert.deepEqual(giftEvents.map(x=>x.label),["大会の学び","大会で優勝"],"再挑戦・LOADの後も、知らせは一度ずつ");
assert.deepEqual(giftEvents[1].parts,[{kind:"any",n:growth.WIN_HIDANE}]);
assert.deepEqual({day:core.state.day,slot:core.state.slot,stamina:core.state.stamina,money:core.state.money,stats:core.state.stats},resourceBefore);
growth.awardActionExp({key:"naru",person:"naru"});
growth.awardActionExp({key:"naru",person:"naru"});
growth.awardActionExp({key:"cafe",place:"cafe"});
assert.equal(growth.awardChapterClearExp(),640,"章クリア600＋1人25＋1種類15");
core.save();core.load();assert.equal(growth.awardChapterClearExp(),0);
core.state.chapter=2;
assert.equal(growth.awardTournamentExp(1,finishedCraft),375,"別の章は再集計し章倍率1.25を適用");
assert.equal(growth.awardChapterClearExp(),750,"前章の広さを次章へ数えない");
const carry=buildCarryPackage(core.state).growth;
assert.deepEqual(carry.chapterLog,{});assert.deepEqual(carry.tournamentXp,{});assert.deepEqual(carry.cleared,[]);
// 欠けた新台帳・壊れた章別レコードで旧セーブを落とさない。
core.newGame();core.state.growth={...growth.newGrowth(),chapterLog:{1:42},tournamentXp:{1:"invalid"}};
growth.awardActionExp({key:"cafe",place:"cafe"});
assert.equal(growth.awardTournamentExp(4),140);
assert.equal(growth.awardChapterClearExp(),615);
// B賞初回の育成特典は通常くじの店ごとに1回。ラストワンの色の火とは独立している。
{
  const { grades } = JSON.parse(readFileSync(new URL("../../data/kuji.json", import.meta.url), "utf8"));
  const [home, second, tokyo, dubai, limited] = Object.entries(grades).map(([id, grade]) => ({ id, ...grade }));
  const s = core.newGame();
  Object.assign(s, { phase: "daily", chapter: 4 });
  const bonus = growth.claimFirstB;
  assert.equal(growth.firstBOffer(limited), null);
  assert.equal(bonus(limited), null);
  assert.equal(growth.firstBOffer(home).received, false);
  assert.equal(s.growth, undefined, "明細を見るだけでは育成データを作らない");
  assert.deepEqual(bonus(home), { xp: 20, fire: 1 });
  const g = s.growth;
  assert.deepEqual([g.hidane.any, g.earned, g.xp], [1, 1, 20]);
  assert.equal(bonus(home), null);
  s.kuji[home.id] = { order: [0], drawn: 1, emptyDay: s.day };
  const last = growth.settleGrowth().claimed;
  assert.equal(last.length, 1);
  assert.equal(last[0].grade, home.id);
  assert.deepEqual(last[0].parts, [{ kind: "body", n: 1 }]);
  assert.equal(bonus(home), null);
  assert.deepEqual(bonus(second), { xp: 20, fire: 1 });
  core.save(); core.load();
  assert.equal(growth.firstBOffer(home).received, true);
  assert.equal(bonus(second), null);
  assert.deepEqual(bonus(tokyo), { xp: 20, fire: 1 });
  const next = buildCarryPackage(core.state);
  core.newGame().growth = next.growth;
  for (const grade of [home, second, tokyo]) assert.equal(bonus(grade), null);
  assert.deepEqual(bonus(dubai), { xp: 20, fire: 1 });
  assert.equal(bonus(limited), null);
  assert.deepEqual([core.state.growth.xp, core.state.growth.hidane.any, core.state.growth.earned], [80, 4, 5]);
  core.newGame();
  const stock = growth.ensureGrowth();
  stock.xp = growth.totalExpFor(2) - 10;
  assert.deepEqual(bonus(home), { xp: 20, fire: 1 });
  assert.deepEqual([stock.level, stock.hidane.any], [2, 3], "レベルアップ2つと初回特典1つ");
  stock.level = growth.MAX_LEVEL - 1;
  stock.xp = growth.totalExpFor(growth.MAX_LEVEL) - 3;
  stock.earned = growth.BOARD_TOTAL;
  assert.deepEqual(bonus(second), { xp: 3, fire: 0 }, "上限までに入った量だけを返す");
  assert.equal(bonus(tokyo), null);
  assert.equal(growth.firstBOffer(tokyo).received, false, "両方上限なら受け取り済みと表示しない");
  assert.equal(stock.earned, growth.BOARD_TOTAL);
  growth.setGrowthPreview(false);
  core.newGame();
  assert.equal(growth.firstBOffer(home), null);
  assert.equal(bonus(home), null);
}
growth.setGrowthPreview(false);
core.newGame();
assert.equal(core.state.growth, undefined);
console.log("[growth levelup] PASS: curve, flag off, X1-X4 + freshness, one chip per action, chapter mult, level-up on the spot with one notice each, milestone/♥5 key gift, tournament win bonus, play rewards, kuji first B and last one, gauge, save/load, legacy lessons, cap");
