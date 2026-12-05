// 交際後の後半の章の場面（BLC08）:
// - 第4章ドバイで、同じ便で来た恋人（同行者）と宿で過ごす時間（chapters/companion-time.js）
// - 第5章の Dr.fookah の2階（凛想・夜だけの通いの小会話。chapters/ch5-shops.js の chapterFiveShowroom）
// - 第5章の地元で、ひよりがよその店に居合わせる（daily/roamers.js）
// node remake/test/companion_time.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { newState, setState } from "../js/core/state.js";
import { DB } from "../js/core/data.js";
import { AFFINITY_RANK_PTS } from "../js/core/stats.js";
import { OVERSEAS_HEROINES } from "../js/core/overseas-companion.js";
import { COMPANION_TIME_FILE, COMPANION_TIME_FLAG, COMPANION_TIME_IDS, COMPANION_TIME_SCENES, COMPANION_TIME_BOND,
  companionLover, companionTimeOpen, companionTimeScene, spendCompanionTime } from "../js/chapters/companion-time.js";
import { classifyFlag } from "../js/core/carry.js";

const json = rel => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));
const text = rel => readFileSync(new URL(rel, import.meta.url), "utf8");
const byId = name => Object.fromEntries(json(`../../data/dialogue/${name}.json`).dialogues.map(d => [d.dialogue_id, d]));
const body = scene => [...scene.lines, ...Object.values(scene.branches || {}).flat()];

// ---- 同行者の場面: 7人×4本（#3097 で2本→4本）。私的な場面で、報酬・分岐を持たず、大会の結果に触れない ----------------
const companion = byId(COMPANION_TIME_FILE);
assert.deepEqual(Object.keys(COMPANION_TIME_SCENES), [...OVERSEAS_HEROINES]);
assert.equal(COMPANION_TIME_IDS.length, OVERSEAS_HEROINES.length * 4);
for (const [who, ids] of Object.entries(COMPANION_TIME_SCENES)) assert.deepEqual([...ids], [1, 2, 3, 4].map(n => `ch4_companion_${who}_${n}`));
for (const [who, ids] of Object.entries(COMPANION_TIME_SCENES)) for (const id of ids) {
  const scene = companion[id];
  const dialogue = scene?.lines?.filter(line => line.type !== "sfx");
  assert(dialogue?.length >= 8, `${id}: 台本がある`);
  assert.equal(scene.metadata?.private_scene, true, `${id}: 私的な場面`);
  assert(dialogue.every(line => !line.type), `${id}: 報酬・分岐・旗を持たない`);
  assert(dialogue.some(line => line.speaker === who), `${id}: 同行者が話す`);
  assert(dialogue.every(line => ["", "hajime", who].includes(line.speaker)), `${id}: 二人だけ`);
  assert.doesNotMatch(dialogue.map(line => line.text).join(""), /優勝|準優勝|前夜祭|到着|別便|迎えに/, `${id}: 大会前・同じ便の場面`);
}
assert.equal(classifyFlag(COMPANION_TIME_FLAG), "person");
{
  const daily = text("../js/chapters/ch4-dubai-daily.js");
  assert.match(daily, /readDialogues\(COMPANION_TIME_FILE, COMPANION_TIME_IDS\)/, "ドバイの日常で台本を読み込む");
  assert.match(daily, /test: "ch4-inn-companion"/, "宿の選択肢に出る");
  assert.match(daily, /addStamina\(innTrial \|\| withCompanion \? 0/, "同行者と過ごした回は体力が戻らない");
  assert.match(daily, /\|\| companionTimeOpen\(state\)/, "過ごせる日は宿に新着の印");
}

Object.assign(DB.dialogues, companion);
function dubai(lovers = ["minto"], pick = "minto", extra = {}) {
  const value = newState();
  Object.assign(value, { chapter: 4, day: 60, slot: 1, lovers, contacts: [...lovers], loverEventsSeen: [] }, extra);
  for (const id of lovers) { value.loveLevel[id] = 1; value.lovePts[id] = AFFINITY_RANK_PTS[1]; }
  value.flags._overseas_companion = { decided: true, companion: pick, supports: lovers.filter(id => id !== pick) };
  setState(value);
  return value;
}
{
  const value = dubai(), start = value.lovePts.minto;
  const read = async () => true;
  let requests = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    assert.equal(url, "../data/dialogue/lover_events.json");
    return ++requests === 1 ? new Response(null, { status: 503 })
      : Response.json(json("../../data/dialogue/lover_events.json"));
  };
  try {
    assert.equal(await spendCompanionTime({ read }), true, "通信失敗中も同行者との場面は確定する");
    assert.equal(value.lovePts.minto, start, "上限不明の間は絆の段を上げない");
    assert.equal(value.flags._minto_love_waiting_pts, COMPANION_TIME_BOND / 2);
    assert.equal(await spendCompanionTime({ read }), false, "同じ場面の加算は一度だけ");
    value.day++;
    assert.equal(await spendCompanionTime({ read }), true, "次に使う時に再取得する");
    assert.equal(requests, 2);
    assert.equal(value.lovePts.minto, start + COMPANION_TIME_BOND, "保留と今回の絆を一度ずつ解放する");
    assert.equal(value.flags._minto_love_waiting_pts, 0);
  } finally { globalThis.fetch = originalFetch; }
}
{
  const value = dubai(), log = [];
  const read = async scene => { log.push(scene); return true; };
  assert.equal(companionLover(value), "minto");
  assert(companionTimeOpen(value));
  assert.equal(await spendCompanionTime({ read }), true);
  assert.deepEqual(log, ["ch4_companion_minto_1"]);
  assert.equal(value.lovePts.minto, AFFINITY_RANK_PTS[1] + COMPANION_TIME_BOND / 2, "デート1回と同じ絆（恋人は半分）");
  assert.deepEqual(value.flags[COMPANION_TIME_FLAG], { read: ["ch4_companion_minto_1"], day: 60 });
  assert(!companionTimeOpen(value), "同じ日は一度だけ");
  assert.equal(await spendCompanionTime({ read }), false);
  value.day++;
  assert.equal(companionTimeScene(value), "ch4_companion_minto_2");
  assert.equal(await spendCompanionTime({ read }), true);
  for (const n of [3, 4]) {
    value.day++;
    assert.equal(companionTimeScene(value), `ch4_companion_minto_${n}`, `#3097: ${n}本目`);
    assert.equal(await spendCompanionTime({ read }), true);
  }
  value.day++;
  assert.equal(companionTimeScene(value), null, "四本で終わり");
  assert(!companionTimeOpen(value));
  assert.deepEqual(log, [1, 2, 3, 4].map(n => `ch4_companion_minto_${n}`));
  assert.deepEqual(value.loverEventsSeen, [], "ドバイでは節目を読まない（IR17）");
}
// 途中でやめた回は何も残さない。同行なし・恋人でない・別の章・話し合い前は出さない。壊れた保存値は空として読む。
{
  const value = dubai(), before = value.lovePts.minto;
  assert.equal(await spendCompanionTime({ read: async () => false }), false);
  assert.equal(value.flags[COMPANION_TIME_FLAG], undefined);
  assert.equal(value.lovePts.minto, before);
  assert(!companionTimeOpen(dubai(["minto"], null)), "同行なし");
  const broke = dubai(); broke.lovers = []; assert(!companionTimeOpen(broke), "恋人でなくなった相手");
  assert(!companionTimeOpen(dubai(["minto"], "minto", { chapter: 5 })), "第4章だけ");
  const hurt = dubai(); hurt.flags._story_shuraba_unresolved = true; assert(!companionTimeOpen(hurt));
  for (const bad of [null, 3, "x", [], { read: "a", day: "b" }, { read: [null, "ch4_companion_rio_1"] }]) {
    const value = dubai(); value.flags[COMPANION_TIME_FLAG] = bad;
    assert.equal(companionTimeScene(value), "ch4_companion_minto_1");
  }
  for (const who of OVERSEAS_HEROINES) assert.equal(companionTimeScene(dubai([who], who)), `ch4_companion_${who}_1`, who);
}

// ---- 第5章の Dr.fookah の2階: 凛想の通いの小会話（夜・会ったことがある時だけ）----------------------
{
  const shops = byId("ch5_shops"), daily = text("../js/chapters/ch5-daily.js"), source = text("../js/chapters/ch5-shops.js");
  for (const id of ["ch5_rio_shop", "ch5_rio_shop_b", "ch5_rio_shop_c"]) {
    const scene = shops[id];
    assert(scene?.lines?.length >= 6, id);
    assert(body(scene).every(line => line.type === undefined || line.type === "condition"), `${id}: 報酬を持たない`);
    assert(body(scene).some(line => line.speaker === "rio"), id);
  }
  // 呼び方は恋人で分ける（恋人ははじめくん・それ以外はモルモットくん）
  const gate = shops.ch5_rio_shop.lines.find(line => line.type === "condition");
  assert.deepEqual([gate.condition_type, gate.char_id], ["lover", "rio"]);
  assert.match(shops.ch5_rio_shop.branches.lover.map(line => line.text).join(""), /はじめくん/);
  assert.match(shops.ch5_rio_shop.branches.friend.map(line => line.text).join(""), /モルモットくん/);
  assert.match(source, /talks: talksOf\("rio_shop"\)/);
  assert.match(source, /\(value\.slot \|\| 0\) >= 1 && known\(value, entry\)/, "夜だけ・会ったことがある時だけ");
  assert.match(daily, /test: "ch5-fookah-showroom"/, "問屋の来店で階を選ぶ");
  assert.doesNotMatch(daily, /2階の相談＝凛想の場面は出さない/);
}

// ---- 第5章の地元: ひよりがよその店に居合わせる（tonari で再会した後）-------------------------------
{
  const roam = byId("roaming_guests");
  for (const id of ["roam_hiyori_first", "roam_hiyori_a", "roam_hiyori_b", "roam_hiyori_c"]) {
    const scene = roam[id];
    assert(scene?.lines?.length >= 6, id);
    // 報酬は持たない。分岐は roam_hiyori_b の「斧投げを知っているか」だけ（#4440 §B #8 案A。axe_reveal を選ばなかった保存）
    const axeBranch = line => id === "roam_hiyori_b" && line.type === "condition" && line.condition_type === "flag"
      && line.flag === "_hiyori_real_self_known" && line.next_true === "axe_known" && line.next_false === "axe_unknown";
    assert(scene.lines.every(line => !line.type || axeBranch(line)), `${id}: 報酬・分岐を持たない`);
    assert(Object.values(scene.branches || {}).flat().every(line => !line.type), `${id}: 分岐の中にも報酬・条件を持たない`);
    assert(scene.lines.some(line => line.speaker === "hiyori" && line.inner), `${id}: ひよりの本心がある`);
    assert.doesNotMatch(scene.lines.map(line => line.text).join(""), /店員|店主|マスター/, `${id}: どの店でも合うよう店の人に触れない`);
  }
  // 斧投げを知らない保存では、はじめが斧を知っている前提で話さない（合流後の2行は両方で共通）
  const axe = roam.roam_hiyori_b;
  assert.equal(axe.lines.filter(line => line.type === "condition").length, 1);
  assert.match(axe.branches.axe_known.map(line => line.text).join(""), /斧投げ、続けてるんですね/);
  assert(axe.branches.axe_unknown.length >= 2);
  assert.doesNotMatch(axe.branches.axe_unknown.filter(line => line.speaker === "hajime").map(line => line.text).join(""), /斧/);
  globalThis.document ??= { addEventListener() {}, querySelector() { return null; } };
  globalThis.window ??= {};
  const { ROAMERS } = await import("../js/daily/roamers.js");
  const hiyori = ROAMERS.find(entry => entry.id === "hiyori");
  assert.deepEqual(hiyori.chapters, [5]);
  assert.equal(hiyori.bond, true);
  assert(hiyori.at({ id: "adam", kind: "rival" }));
  assert(!hiyori.at({ id: "home", kind: "home" }));
  const value = newState();
  value.chapter = 5;
  assert(!hiyori.ready(value));
  value.flags._hiyori_tonari_return_done = true;
  assert(!hiyori.ready(value), "Needs a record of meeting Hiyori");
  value.met.hiyori = true;
  assert(!hiyori.ready(value), "Hiyori roams only at night");
  value.slot = 1;
  assert(hiyori.ready(value), "Can roam after the tonari reunion");
  delete value.flags._hiyori_tonari_return_done;
  assert(!hiyori.ready(value), "Meeting Hiyori before Chapter 5 is insufficient");
  value.flags._hiyori_tonari_return_done = true;
  value.flags._ch2_region = "dubai";
  assert(!hiyori.ready(value), "Hiyori stays in the hometown");
}
console.log("PASS companion time: Dubai companion scenes once a day (4 each, date-sized bond, no milestones), ch5 Rio showroom talks, ch5 Hiyori roaming");
