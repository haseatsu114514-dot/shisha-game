// node remake/tools/balance/level-progression.mjs --n 20 --seed 1
// 行動モデルの比較。実プレイの分布や大会の勝率ではない。各行で変えるのはスロットの種だけ。
// 昼夜枠に行動を置き、体力・訪問・既読・黄金比・達成・大会の報酬を本編で精算する。
// 定休日・所持金・病気・移動・分岐条件は解かない。会話・配合のIDは初回と再訪を区別するための仮名。
// 無料交流、恋人、任意の対戦・くじ・アワードは除く。2周目は成長とリールを引き継ぐ。
import assert from "node:assert/strict";
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: {
  n: { type: "string", default: "20" }, seed: { type: "string", default: "1" },
} });
const n = Number(values.n), seed = Number(values.seed);
assert(Number.isSafeInteger(n) && n > 0 && Number.isSafeInteger(seed) && seed > 0);
Object.assign(globalThis, {
  document: { addEventListener() {} }, window: {},
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
});
const game = await import("../../js/core/state.js");
const growth = await import("../../js/core/growth.js");
const stats = await import("../../js/core/stats.js");
const reel = await import("../../js/daily/reel.js");
const { buildCarryPackage } = await import("../../js/core/carry.js");
const { recordTierClear } = await import("../../js/core/play-tiers.js");
const { TOURNAMENT_DAY, MAX_LEVEL } = await import("../../js/core/rules.js");
const { DEPARTURE_PREP_DAYS, CHAPTER_FIVE_DEADLINE_DAY } = await import("../../js/core/chapter-clock.js");
const { TOKYO_FREE_TIMES_V3 } = await import("../../js/core/tokyo-clock.js");
const { SPOTS } = await import("../../js/daily/spots.js");
const { SHIFT_SLOTS, SHIFT_STAMINA } = await import("../../js/daily/tonari.js");
const { CITY_OUTINGS } = await import("../../js/chapters/ch2-outings.js");
const { MUKAI_SHIFT_STAMINA } = await import("../../js/chapters/tokyo-mukai.js");
const { CH4_DAILY_EVE_DAY } = await import("../../js/chapters/ch4-progress.js");
const { CH4_DUBAI_SPOTS } = await import("../../js/chapters/ch4-dubai-daily.js");
const { CH5_PREP_TRIAL_STAMINA } = await import("../../js/chapters/ch5-progress.js");
const places = new Map([...SPOTS, ...CITY_OUTINGS, ...CH4_DUBAI_SPOTS].map(spot => [spot.id, spot]));

// daily/calendar.js: 昼夜各1枠。1章の偵察・2章の配達で初日を使う。
// chapters/ch3-prep.js, ch4-prep.js: 出発前の診察・特訓で昼を1枠ずつ使う。
// ch4-tour.js: 到着日の昼は街回り。ch5-progress.js: 決戦は電話の翌日、最長90日目。
function windows(chapter, matchDay) {
  const prep = chapter === 3 || chapter === 4 ? DEPARTURE_PREP_DAYS : 0;
  const until = chapter === 4 ? CH4_DAILY_EVE_DAY : chapter === 5 ? matchDay : TOURNAMENT_DAY;
  const slots = [];
  for (let day = 1 - prep; day < until; day++) {
    for (const slot of [0, 1]) {
      if (chapter <= 2 && day === 1) continue;
      if (day <= 0 && slot === 0 && day === (chapter === 3 ? 0 : 1 - prep)) continue;
      if (chapter === 3 && day > 0 && !TOKYO_FREE_TIMES_V3.some(t => t.day === day && t.slot === slot)) continue;
      if (chapter === 4 && day === 1 && slot === 0) continue;
      slots.push({ day: day + prep, slot, route: day <= 0 ? 1 : chapter });
    }
  }
  return { slots, days: prep + (chapter === 5 ? matchDay : TOURNAMENT_DAY) };
}

// 章ごとに行き先を順に回る。通常は固有の会話を4回中3回、同じ場所では4本まで読む。
// 長期滞在でも固有会話・黄金比は無限に湧かない。夜限定の訪問、ドバイの昼限定の遊びも区別する。
const routes = [
  [],
  ["naru", "minto", "adam", "tonari_seat", "rio", "c_station", "naru", "axe_bar", "minto", "choizap"],
  ["ageha", "kumicho", "kuraudo", "tonari_seat", "trpg_bar", "ch2_aquarium", "ageha", "samechan", "adam", "naru"],
  ["mashiro", "tokyo:mukai_help", "dj", "mashiro", "rokuro", "tokyo:gym", "ayatori", "steve", "mashiro", "tokyo:mukai_help", "volk"],
  ["ch4_dubai_festa", "ch4_dubai_souq", "camel", "ch4_dubai_practice", "ch4_dubai_naru", "ch4_dubai_alley", "desert", "ch4_dubai_cafe", "ch4_dubai_longlong"],
  ["tonari_seat", "c_station", "naru", "adam", "minto", "rio", "samechan", "tsumugi", "choizap", "naru"],
];
const slotOnly = { trpg_bar: 1, axe_bar: 1, rio: 1, dj: 1, camel: 0, desert: 0 };
const ordinary = { name: "普通", match: 14, rest: 7, read: 3, width: 9, shifts: 2, games: 1 };
const profiles = [
  { name: "マイペース", match: 6, rest: 4, read: 2, width: 5, shifts: 1, games: 0 },
  ordinary,
  { ...ordinary, name: "普通・早期決戦", match: 6 },
  { ...ordinary, name: "効率重視", read: 4, width: 12, rest: 0, games: 2 },
  { ...ordinary, name: "期限まで", match: CHAPTER_FIVE_DEADLINE_DAY },
];

// growth.js の初回条件。DJ・ろくろ・TRPG・砂丘・ラクダは枠を使うが体力は使わない。
// ch4-desert-progress.js と ch4-camel-race.js は初完走に限り行動EXPも付く。
function play(s, key, visit, effort) {
  if (key === "camel") {
    s.flags._ch4_camel = { plays: visit };
    if (visit === 1) growth.awardActionExp({ key: "camel_race", place: "camel_track", person: "faris" });
  } else if (key === "desert") {
    if (visit === 1) growth.awardActionExp({ key: "desert_ride", place: "dubai_dunes", person: "noor" });
    if (effort) s.desert = { bestRank: "A" };
  } else if (key === "dj" && effort) s.dj = { bestRank: "A" };
  else if (key === "axe_bar" && effort) s.flags._axe_bar_records = { league: { best: { total: effort === 2 ? 80 : 65, maximum: 100 } } };
  else if (key === "trpg_bar" && effort) s.trpg.cleared.sample = { stars: 3 };
  else if (key !== "rokuro") return;
  if (effort === 2 && visit >= 3 && ["camel", "dj", "desert", "rokuro"].includes(key)) recordTierClear(s, key, "hard");
  growth.settleGrowth();
}

// daily/reel.js の実抽選（再遊技・設定変更込み）。画面や保存を動かさず applyReward と同じ当選役を精算。
function spin(s, action) {
  reel.onAction(action);
  for (const r of s.reel.pending.splice(0)) {
    if (!r.quiet) growth.awardSlotExp(r.overlap || r.role, { committed: true, actionXp: r.actionXp });
  }
}

async function run(profile, draw, carry) {
  const s = game.newGame();
  if (carry) Object.assign(s, { cycle: 2, growth: carry.growth, reel: carry.reel });
  else Object.assign(s.reel, { installed: true, introDone: true, seed: draw });
  const rows = [];
  let start = 1;
  for (let chapter = 1; chapter <= 5; chapter++) {
    const { slots, days } = windows(chapter, profile.match);
    Object.assign(s, { chapter, phase: "daily", day: start, stamina: stats.maxStamina() });
    if (chapter === 5) s.flags._ch5 = { startDay: start };
    const g = growth.ensureGrowth(), before = g.xp, seen = new Map(), indices = new Map();
    g.today = { xp: 0, learned: {}, gifts: [] };
    if (chapter === 1) {
      // 偵察1回・配達2回（daily/calendar.js, daily/spots.js）。登録時の初回体験は行動EXPなし。
      for (let i = 0; i < 3; i++) growth.gainExp(growth.EXP.tutorial, { key: "tutorial", silent: true });
      if (!carry) { s.day++; spin(s, { spent: 1 }); }
    }
    let actions = 0, shifts = 0;
    for (let i = 0; i < slots.length; i++) {
      const { day, slot, route } = slots[i];
      while (s.day < start + day - 1) {
        stats.addStamina(14, { sleep: true }); // daily/calendar.js SLEEP_RECOVERY
        s.day++;
      }
      s.slot = slot;
      // ch5-daily.js のつむぎ導入後。初日にましろ来店と閉店後の試作、最終前夜に電話。
      // いずれも行動EXP・回転はなし。90日目は電話なしで自動的に決戦。
      if (chapter === 5 && day === 1) {
        if (slot === 1) s.stamina -= CH5_PREP_TRIAL_STAMINA;
        continue;
      }
      if (chapter === 5 && profile.match < CHAPTER_FIVE_DEADLINE_DAY && i === slots.length - 1) break;
      if (s.stamina <= 16 || (profile.rest && (i + 1) % profile.rest === 0)) {
        stats.addStamina(places.get("rest").stamina);
        continue;
      }
      const shift = chapter <= 2 && !slot && shifts < profile.shifts && s.stamina > SHIFT_STAMINA && slots[i + 1]?.day === day;
      const cafe = !slot && s.stamina < 36 && route <= 2;
      let key = shift ? "tonari_shift" : "cafe";
      if (shift) { i += SHIFT_SLOTS - 1; shifts++; }
      else if (!cafe) {
        const choices = routes[route].slice(0, profile.width);
        let index = indices.get(route) || 0;
        do { key = choices[index++ % choices.length]; } while (key in slotOnly && slotOnly[key] !== slot);
        indices.set(route, index);
      }
      const visit = (seen.get(key) || 0) + 1;
      seen.set(key, visit);
      const person = game.hasAffinity(key);
      const target = person ? { key, person: key } : { key, place: key, shiftSlots: shift ? SHIFT_SLOTS : 1 };
      const noCost = ["trpg_bar", "dj", "rokuro", "camel", "desert"].includes(key);
      const cost = shift ? -SHIFT_STAMINA : key === "tokyo:mukai_help" ? MUKAI_SHIFT_STAMINA
        : places.get(key)?.stamina ?? (route === 3 ? -10 : -16);
      const story = visit <= 4 && actions % 4 < profile.read;
      const action = await stats.paidAction(() => {
        play(s, key, visit, profile.games);
        if (noCost) return;
        stats.addStamina(cost);
        if (person) {
          s.met[key] = true;
          stats.gainAffinity(key, stats.visitAffinity(story ? "story" : "talk"));
        }
        if (story) stats.earnSceneCompletion(`sample:${chapter}:${key}:${visit}`);
        // まかないは2枠のシフト内。追加の行動・消耗・抽選はなし（daily/tonari.js）。
        // craft/steps.js の配合報酬は黄金比だけ。効率重視では毎シフト別の黄金比を当てる。
        if (shift && profile.games === 2) stats.earnRecipeDiscovery(`recipe:${chapter}:${shifts}`, { golden: true });
      }, { exp: target, consumed: () => cafe });
      spin(s, action);
      actions++;
    }
    const daily = g.xp - before;
    Object.assign(s, { phase: "tournament", day: start + days - 1 });
    if (chapter === 5) {
      s.flags._ch5.part = "match";
      growth.awardFinalPreparationExp();
    }
    const pre = g.level; // 第5章だけ会場入りの決戦準備を含む。日常EXPには含めない。
    growth.awardTournamentExp(1); // 勝ち抜き前提。順位差分の精算なので同じ大会の再戦で二重に増やさない。
    growth.awardChapterClearExp();
    const gained = g.xp - before;
    assert.equal(g.level, growth.levelForExp(g.xp));
    assert(g.xp <= growth.totalExpFor(MAX_LEVEL));
    rows.push({ chapter, slots: slots.length, actions, pre, end: g.level, xp: g.xp, gained, daily,
      slotXp: g.today.learned.pakki_slot || 0, playXp: g.today.learned.minigame || 0 });
    start += days;
  }
  return { rows, s };
}

const output = [], finals = [];
for (const profile of profiles) {
  const runs = [], second = [];
  for (let i = 0; i < n; i++) {
    const { rows, s } = await run(profile, (seed + i) * 7919);
    runs.push(rows);
    if (profile === ordinary) second.push((await run(profile, 0, buildCarryPackage(s))).rows);
  }
  for (const sample of [runs, second].filter(list => list.length)) {
    const model = sample === second ? "普通・2周目" : profile.name;
    const reached = level => sample.filter(rows => rows.at(-1).pre >= level).length;
    finals.push({ model, day: profile.match, lv50: reached(50), lv99: reached(MAX_LEVEL) });
    sample[0].forEach(({ chapter, slots }, index) => {
      const value = (key, percentile = .5) => sample.map(r => r[index][key]).sort((a, b) => a - b)[Math.floor((n - 1) * percentile)];
      output.push({ model, chapter, slots, actions: value("actions"),
        pre: value("pre"), end: value("end"), p10: value("end", .1), p90: value("end", .9), xp: value("xp"),
        gained: value("gained"), daily: value("daily"), slotXp: value("slotXp"), playXp: value("playXp") });
    });
  }
}
console.log(`行動モデル試算 n=${n} seed=${seed}／大会前・章末Lv、章末Lvの10–90%点、累計・章内・日常・スロット・ミニゲームEXP（各列の中央値）`);
console.table(output);
console.log(`第5章の決戦前に各レベル以上に到達した件数（各 ${n} 件）`);
console.table(finals);
