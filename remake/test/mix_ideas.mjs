// 配合の話（ひらめき・人づて・他の店で訊く・好きな一台の話。RCE01）と、家シーシャの途中の思いつき（RCE06）。
// レシピを渡さない約束（RCE08）・出る条件・頻度・周回の扱い。
// node remake/test/mix_ideas.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { HOME_IDEAS, HOME_IDEA_DAY_FLAG, HOME_IDEA_GAP_DAYS, IDEA_CALM_LINES, IDEA_DAY_FLAG, IDEA_FIRST_DAY, IDEA_GAP_DAYS, MIX_IDEAS,
  calmVisit, homeIdeasFor, ideaReadFlag, ideaSceneId, ideaScenes, mixIdeaAt, settleIdea, visitSnapshot } from "../js/daily/mix-ideas-model.js";
import { classifyFlag, flagVerdict, buildCarryPackage } from "../js/core/carry.js";

const root = new URL("../../", import.meta.url);
const text = rel => fs.readFileSync(new URL(rel, root), "utf8");
const read = rel => JSON.parse(text(rel));
const recipes = read("data/recipes.json").recipes;
const flavors = read("data/flavors.json").flavors;
const characters = (() => { const raw = read("data/characters.json"); return Array.isArray(raw) ? raw : raw.characters || Object.values(raw); })();
const characterIds = new Set(characters.map(c => c?.id).filter(Boolean));
const scenes = Object.fromEntries(read("data/dialogue/mix_ideas.json").dialogues.map(d => [d.dialogue_id, d]));
const width = t => [...t].reduce((n, c) => n + (c.charCodeAt(0) < 128 ? .5 : 1), 0);

// ---------------------------------------------------------------- A. データの約束
assert.deepEqual(ideaScenes().sort(), Object.keys(scenes).sort(), "台本と定義が一対一");
assert.equal(new Set(ideaScenes()).size, ideaScenes().length);
assert.ok(MIX_IDEAS.filter(i => i.kind === "idea").length >= 18 && HOME_IDEAS.length >= 10, "きっかけをいろいろ用意する（RCE05・RCE06）");
for (const kind of ["idea", "told", "ask", "favorite"]) assert.ok(MIX_IDEAS.filter(i => i.kind === kind).length >= 4, `${kind} が4件以上`);
for (const chapter of [1, 2, 3, 4, 5]) assert.ok(MIX_IDEAS.filter(i => i.chapters.includes(chapter)).length >= 4, `第${chapter}章で読める話が4件以上`);

const sources = [...fs.readdirSync(new URL("remake/js/chapters/", root)).map(f => `remake/js/chapters/${f}`), "remake/js/daily/spots.js", "data/dialogue/samechan.json",
  "remake/js/core/city-locations.js", "remake/js/core/cinema-discovery.js"].map(text).join("\n");
const CITY_SHOPS = { ch2_ageha: "ageha", ch2_kumicho: "kumicho", ch2_rei: "kuraudo" }; // PREPARATION_SPOTS の id（`ch2_${stop.id}`。クラウドの店は shopId）
const spotKnown = id => id === "tonari_seat" || sources.includes(`id: "${id}"`) || sources.includes(`"id": "${id}"`)
  || !!CITY_SHOPS[id] && sources.includes(`"${CITY_SHOPS[id]}"`);

const names = recipes.map(r => r.name).filter(name => name.length >= 4);
/** レシピを渡さない（RCE08）: 割合・レシピ名・記帳・報酬が無い。大会の前後どちらでも読める短い会話。 */
function keepsTheRecipe(id, scene, longest) {
  const all = [...scene.lines, ...Object.values(scene.branches || {}).flat()];
  assert.ok(!all.some(l => ["apply", "note"].includes(l.type) || l.stats || l.affinity || l.money), `${id}: 記帳も報酬も無い`);
  const spoken = all.filter(l => typeof l.text === "string");
  for (const line of spoken) {
    const shown = line.text.replace("{leaf}", longest);
    assert.ok(width(shown) <= 48 && !shown.includes("\n"), `${id}: ${shown}`);
    if (line.speaker) assert.ok(!/。[）]?$/.test(shown), `${id}: ${shown}`);
    assert.ok(!/大会|審査|本番|決勝|優勝/.test(shown), `${id}: 大会の前後どちらでも読む: ${shown}`);
    assert.ok(!/半分ずつ|同じだけ|割合|対[一二三四五六七八九十\d]|[一二三四五六七八九十\d]+(割|グラム|g)|レシピ帳/.test(shown), `${id}: 割合を教えない: ${shown}`);
    const named = names.find(name => shown.includes(name));
    assert.equal(named, undefined, `${id}: レシピの名前を言わない: ${shown}`);
  }
  return spoken;
}
for (const idea of MIX_IDEAS) {
  const { id } = idea;
  assert.ok(idea.chapters.length && idea.chapters.every(c => [1, 2, 3, 4, 5].includes(c)), `${id}: 章`);
  assert.ok(idea.at.length && idea.at.every(spotKnown), `${id}: 行き先 ${idea.at.filter(at => !spotKnown(at))}`);
  assert.ok(!idea.person || characterIds.has(idea.person), `${id}: 人物 ${idea.person}`);
  assert.equal(idea.kind === "favorite", !!idea.heart, `${id}: 好きな一台の話だけ、仲の良さを条件にする`);
  const scene = scenes[ideaSceneId(id)];
  const speakers = new Set([...scene.lines, ...Object.values(scene.branches || {}).flat()].map(l => l.speaker).filter(s => characterIds.has(s) && !["hajime", "customer", "shop_clerk", "old_man"].includes(s)));
  // 店員・客・路地裏のカフェの常連の老人は、二度目以降の来店（calmVisit）だけで足りる
  for (const who of speakers) assert.ok(who === idea.person || !["ask", "favorite"].includes(idea.kind), `${id}: 話す人 ${who} の面識を条件にする`);
  const spoken = keepsTheRecipe(id, scene, "");
  assert.ok(spoken.length >= 4 && spoken.length <= 14, `${id}: 短い会話`);
  if (idea.numb) for (const line of spoken) if (["", "hajime"].includes(line.speaker) && !line.text.startsWith("「")) {
    assert.ok(!/匂い|香り|味|甘|酸っぱ|苦/.test(line.text), `${id}: 味の不調の間も読む: ${line.text}`);
  }
}
// 家シーシャの途中: 今夜の台本に差し込むので短く。今夜の配合の良し悪しも、直し方も言わない（RCP02・RCP03）
for (const { id } of HOME_IDEAS) {
  const scene = scenes[ideaSceneId(id)];
  const spoken = keepsTheRecipe(id, scene, "スプリングウォーター");
  assert.equal(spoken.length, scene.lines.length, `${id}: 台詞だけ`);
  assert.ok(spoken.length >= 3 && spoken.length <= 5, `${id}: 今夜の独り言に収まる長さ`);
  assert.ok(spoken.some(l => l.text.includes("{leaf}")), `${id}: 今夜の葉から始まる`);
  for (const line of spoken) {
    assert.ok(["", "hajime"].includes(line.speaker) && (!line.speaker || /^（.*[^。]）$/.test(line.text)), `${id}: 夜の独り言: ${line.text}`);
    assert.ok(!/足りない|惜しい|正解|もう少し|直す/.test(line.text), `${id}: 今夜の一台を評しない: ${line.text}`);
  }
}
assert.ok(flavors.every(f => width(String(f.short_name || f.name).split(" ").pop()) <= width("スプリングウォーター")), "いちばん長い葉の名前で測っている");

// ---------------------------------------------------------------- B. 出る条件と頻度
const fresh = (chapter, day, extra = {}) => ({ chapter, day, slot: 0, phase: "daily", flags: {}, met: {}, ...extra });
const at = (s, place, options) => mixIdeaAt(s, place, options)?.id || null;
const readIt = (...ids) => Object.fromEntries(ids.map(id => [ideaReadFlag(id), true]));
{
  const s = fresh(1, IDEA_FIRST_DAY);
  assert.equal(at({ ...s, day: IDEA_FIRST_DAY - 1 }, "rest"), null, "地図に慣れるまでは出ない");
  assert.equal(at(s, "rest"), "rest_banana");
  assert.equal(at({ ...s, flags: readIt("rest_banana") }, "rest"), "rest_salt", "同じ場所でも、まだ読んでいない話へ進む");
  // 雨の日の話は雨の日だけ。その日は先に読む
  assert.equal(at(fresh(2, 20), "rest", { rain: true }), "rest_rain");
  assert.notEqual(at(fresh(2, 20), "rest"), "rest_rain");
  assert.equal(at(s, "c_station"), null, "客席の噂の店には重ねない");
  assert.equal(at(s, "tonari"), null, "店番の後には出ない");
  assert.equal(at(s, "naru"), null, "会っていない人には訊かない");
  s.met.naru = true;
  assert.equal(at(s, "naru"), "naru_guess");
  assert.equal(at({ ...s, phase: "tournament" }, "naru"), null);
  assert.equal(at({ ...s, flags: readIt("naru_guess") }, "naru"), null, "同じ話は繰り返さない");
  assert.equal(at({ ...s, chapter: 3 }, "naru"), null, "その章の行き先だけ");
  // 味の不調の間: 匂い・味を言う話は出ず、訊くだけの話は出る
  const two = fresh(2, 24, { met: { naru: true, ageha: true } });
  assert.equal(at(two, "naru", { numb: true }), null);
  assert.equal(at(two, "ch2_ageha", { numb: true }), "ageha_seeds");
  // 昼だけの話
  assert.equal(at(fresh(3, 44), "ch3_tokyo_park"), "park_fruit_tea");
  assert.equal(at(fresh(3, 44, { slot: 1 }), "ch3_tokyo_park"), "park_night_can", "夜の公園は、夜の話");
  // 好きな一台の話は、仲良くなってから
  const three = fresh(3, 50, { met: { steve: true }, flags: readIt("steve_bottle") });
  assert.equal(at(three, "ch3_tokyo_steve", { heartOf: () => 1 }), null);
  assert.equal(at(three, "ch3_tokyo_steve", { heartOf: who => who === "steve" ? 2 : 0 }), "steve_escape");
}
{
  // 間隔: 読んだ日から3日は、どの場所でも出ない
  const s = fresh(1, 6, { met: { naru: true, adam: true, minto: true } });
  s.flags[IDEA_DAY_FLAG] = 6;
  for (let d = 6; d < 6 + IDEA_GAP_DAYS; d++) assert.equal(at({ ...s, day: d }, "adam"), null, `DAY${d}`);
  assert.equal(at({ ...s, day: 6 + IDEA_GAP_DAYS }, "adam"), "adam_lychee");
  assert.equal(at({ ...s, flags: { [IDEA_DAY_FLAG]: "x" } }, "adam"), "adam_lychee", "壊れた値で止まらない");
  assert.equal(at({ ...s, flags: { [IDEA_DAY_FLAG]: 90 } }, "adam"), "adam_lychee", "日付が戻っていても止まらない");
}
{
  // 毎日いちばん出やすく通っても、第1章（DAY4〜13）で4件まで
  const s = fresh(1, 1, { met: Object.fromEntries(["naru", "adam", "minto", "sumi"].map(id => [id, true])) });
  let count = 0;
  for (s.day = 1; s.day <= 13; s.day++) for (const place of ["rest", "choizap", "cafe", "naru", "adam", "minto", "tonari_seat"]) {
    const found = mixIdeaAt(s, place);
    if (!found) continue;
    settleIdea(s, found);
    count++;
  }
  assert.equal(count, 4, "3日に一度");
}
{
  // 続けて読む来店: 二度目以降の場所・短い会話だけ
  const before = visitSnapshot(100, true);
  assert.equal(calmVisit(before, 100 + IDEA_CALM_LINES), true);
  assert.equal(calmVisit(before, 101 + IDEA_CALM_LINES), false, "長い話の後には重ねない");
  assert.equal(calmVisit(visitSnapshot(100, false), 101), false, "初めての場所では重ねない");
  assert.equal(calmVisit(null, 1), false);
}
{
  // 家シーシャの途中の思いつき（RCE06）
  const ideas = (s, options) => homeIdeasFor(s, options).map(i => i.id);
  const s = fresh(1, IDEA_FIRST_DAY);
  assert.equal(ideas(s).length, HOME_IDEAS.length);
  assert.deepEqual(ideas({ ...s, day: IDEA_FIRST_DAY - 1 }), [], "第1章のはじめは出さない");
  assert.ok(!ideas({ ...s, flags: readIt("home_ash") }).includes("home_ash"), "同じ思いつきは繰り返さない");
  assert.ok(ideas(s).includes("home_star") && !ideas(s, { rain: true }).includes("home_star"), "雨の夜に星は見えない");
  // 間隔は日常の話と別に数える。同じ日には重ねない
  const later = (gap, flags = {}) => ideas({ ...s, day: 6 + gap, flags: { [HOME_IDEA_DAY_FLAG]: 6, ...flags } }).length > 0;
  for (let gap = 0; gap < HOME_IDEA_GAP_DAYS; gap++) assert.equal(later(gap), false, `${gap}日後`);
  assert.equal(later(HOME_IDEA_GAP_DAYS), true);
  assert.equal(later(HOME_IDEA_GAP_DAYS, { [IDEA_DAY_FLAG]: 6 + HOME_IDEA_GAP_DAYS }), false, "昼夜の話を読んだ日は出さない");
  assert.equal(at({ ...s, flags: { [HOME_IDEA_DAY_FLAG]: IDEA_FIRST_DAY } }, "rest"), "rest_banana", "日常の話の出番は減らさない");
  assert.deepEqual(ideas(null), []);
}
// 壊れた保存・知らない値
assert.equal(mixIdeaAt(null, "rest"), null);
assert.equal(mixIdeaAt({ chapter: 1, phase: "daily", day: 9 }, "rest"), null);
assert.equal(mixIdeaAt(fresh(1, 9), null), null);

// ---------------------------------------------------------------- C. 残すのは読んだ印と日だけ。周回ではまた読める
{
  const s = fresh(1, 9);
  settleIdea(s, { id: "rest_banana" });
  settleIdea(s, { id: "home_ash" }, HOME_IDEA_DAY_FLAG);
  assert.deepEqual(s, fresh(1, 9, { flags: { ...readIt("rest_banana", "home_ash"), [IDEA_DAY_FLAG]: 9, [HOME_IDEA_DAY_FLAG]: 9 } }));
  for (const flag of Object.keys(s.flags)) {
    assert.equal(classifyFlag(flag), "progression", flag);
    assert.equal(flagVerdict(flag), "reset", flag);
    assert.ok(!(flag in buildCarryPackage({ flags: s.flags }).flags), flag);
  }
}

console.log(`[mix ideas] PASS: ${MIX_IDEAS.length} scenes + ${HOME_IDEAS.length} home ideas (no recipe is handed over, places, pacing, NG+)`);
