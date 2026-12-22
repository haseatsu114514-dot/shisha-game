// node remake/test/battle_promises.mjs
// 実際の地図の行動処理・好感度・セーブで確認。店の会話とVNは中断位置を制御する。
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import * as core from "../js/core/state.js";
import { affinityLevel } from "../js/core/stats.js";
import { buildCarryPackage } from "../js/core/carry.js";
import { BATTLE_SHOPS, battlePromiseAtVisit, battleEntry } from "../js/daily/battle-trial.js";

const memory = new Map();
globalThis.localStorage = {
  getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value), removeItem: key => memory.delete(key),
};
const read = path => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const dialogues = Object.fromEntries(JSON.parse(read("../../data/dialogue/ch1_bonds.json")).dialogues.map(d => [d.dialogue_id, d]));
const calendar = read("../js/daily/calendar.js");
const action = calendar.slice(calendar.indexOf("async function takeAction()"), calendar.indexOf("async function performSpotAction("));
const entry = (s, id) => battleEntry(s, { id }, { on: true, storage: null });

async function visit(id, { used = true, storyVisit = false, onRead, onVisit } = {}) {
  const s = core.state;
  const charId = BATTLE_SHOPS[id];
  const city = id.startsWith("ch2_");
  const spot = { id, kind: "rival", ...(s.chapter === 5 ? { talkWith: charId } : { charId }),
    ...(city ? { previewUrl: "room" } : {}) };
  const events = [];
  const noop = () => {};
  const ctx = {
    get state() { return core.state; }, DB: { dialogues }, chapterDef: { nightEvents: {} },
    syncNightQueue: noop, expireInvitations: noop, fixedNight: noop, deliverFirstLimeTonight: noop, nightPlan: () => [],
    syncSamechanKnowledge: noop, fixedNightVisitBlock: noop, respecMapNotice: noop, tournamentEve: noop,
    chooseSpot: async () => id, spotById: () => spot, facilityGrowth: noop,
    affinityLevel, battlePromiseAtVisit, VISIT_BG: { [charId]: "room" }, bgRef: name => name,
    paidAction: async run => ({ value: await run(), xp: 0, spent: 0 }),
    performSpotAction: async () => {
      events.push("visit");
      if (used) onVisit?.(s);
      return { used, storyVisit };
    },
    play: async (scene, opts) => {
      assert.equal(opts.bg, "room");
      assert.equal(opts.growthScene, undefined);
      assert.equal(s.flags._battle_promises?.[charId], undefined, "完読前は未解放");
      events.push(scene.dialogue_id);
      return onRead ? onRead(scene) : { id: scene.dialogue_id };
    },
    afterAction: async () => { events.push("end"); core.save(); },
  };
  await vm.runInNewContext(action + "\ntakeAction()", ctx);
  return events;
}

const motifs = { naru: /新作/, adam: /ダブルアップル/, minto: /ご指名/, ageha: /ハジメっち/, kumicho: /あんちゃん/, kuraudo: /聴き比べ/ };
assert.deepEqual(Object.values(BATTLE_SHOPS).sort(), Object.keys(motifs).sort());
for (const [shop, id] of Object.entries(BATTLE_SHOPS)) {
  const s = core.newGame();
  const city = shop.startsWith("ch2_");
  Object.assign(s, { chapter: city ? 2 : 1, phase: "daily", day: city ? 17 : 8 });
  s.affinity[id] = 33;
  s.met[id] = true;
  s.visits[id] = 1; // 顔合わせや本編の訪問だけで接客の既読を作らない
  assert.deepEqual(await visit(shop), ["visit", "end"], "♥3でも初回接客の前は誘わない");
  if (city) s.flags._ch2_talks = { [id]: 1 };
  else s.story[id] = 1;
  s.day++;
  s.slot = 0;
  s.affinity[id] = 19;
  assert.deepEqual(await visit(shop, { onVisit: () => { s.affinity[id]++; } }), ["visit", "end"], "来店中に♥2なら次回");
  assert.deepEqual(await visit(shop, { used: false }), ["visit"], "入店中止");
  assert.equal(entry(s, shop), null);

  const text = (value, hearts) => battlePromiseAtVisit(value, shop, hearts, dialogues).dialogue.lines.map(l => l.text).join("");
  const won = { ...s, flags: { ...s.flags, _battle_wins: { [id]: true } } };
  assert.equal(battlePromiseAtVisit(won, shop, 2, dialogues), null, "約束だけ欠けた旧セーブでも勝利済みなら誘わない");
  const normal = text(s, 2);
  assert.match(normal, motifs[id]);
  assert.equal(text(s, 5), normal);
  const recovering = text({ ...s, chapter: 2, flags: { ...s.flags, _ch2_taste_distant: true } }, 3);
  assert.match(recovering, /味が戻ったら|分かるようになったら/);
  if (id === "naru") {
    assert.doesNotMatch(normal, /再戦/);
    const fought = { _ch1_mid: { naruMatch: true, feedbackRead: true } };
    assert.match(text({ ...s, flags: fought }, 2), /再戦/);
    // DAY7で勝った後も、ノートの話は普段の会話として一度だけ読める。再戦の約束はしない（#5938）。
    const beaten = { ...fought, _battle_wins: { naru: true } };
    const calm = text({ ...s, flags: beaten }, 2);
    assert.match(calm, /ノートの真ん中/);
    assert.doesNotMatch(calm, /再戦|練習しよう/);
    assert.equal(battlePromiseAtVisit({ ...s, flags: { ...beaten, _battle_promises: { naru: true } } }, shop, 2, dialogues), null);
    assert.equal(battlePromiseAtVisit({ ...s, chapter: 2, flags: { ...beaten, _ch2_taste_distant: true } }, shop, 2, dialogues), null, "味が戻るまで待つ");
  }
  if (id === "minto") assert.doesNotMatch(normal + recovering, /栞|しおり|お姉さん/);

  const invitation = "battle_promise_" + id;
  s.day++;
  s.slot = 0;
  assert.deepEqual(await visit(shop, { onRead: () => ({ cancelled: true }) }), ["visit", invitation, "end"]);
  assert.equal(s.flags._battle_promises, undefined);
  const before = JSON.stringify([s.affinity, s.visits, s.money, s.stamina, s.tournament]);
  s.day++;
  s.slot = 0;
  assert.deepEqual(await visit(shop), ["visit", invitation, "end"]);
  assert.equal(s.slot, 1);
  assert.equal(JSON.stringify([s.affinity, s.visits, s.money, s.stamina, s.tournament]), before);
  const loaded = core.load();
  assert.deepEqual(loaded.flags._battle_promises, { [id]: true });
  assert.equal(buildCarryPackage(loaded).flags._battle_promises, undefined);
  if (!city) {
    assert.equal(entry(loaded, shop), null, "延期した中間準備を待つ");
    loaded.flags._ch1_mid = { naruMatch: true, feedbackRead: true };
  }
  assert.equal(entry(loaded, shop).enabled, true);
  assert.deepEqual(await visit(shop), ["visit", "end"], "再ロード後も一度だけ");
}

// LIME等で先に♥3まで上がった場合も、不調中の再訪で約束を交わして回復後まで保持する。
{
  const s = core.newGame();
  Object.assign(s, { chapter: 2, day: 21, phase: "daily" });
  s.story.minto = 1;
  s.affinity.minto = 33;
  s.flags._ch2_taste_distant = true;
  assert.equal(entry(s, "minto"), null);
  await visit("minto", { onRead: scene => {
    assert.match(scene.lines.at(-1).text, /甘さがちゃんと分かるようになったら/);
    return { id: scene.dialogue_id };
  } });
  const loaded = core.load();
  assert.equal(entry(loaded, "minto").enabled, false);
  loaded.chapter = 4;
  assert.equal(entry(loaded, "minto").enabled, true);
  assert.deepEqual(await visit("minto"), ["visit", "end"]);
}

// 本編の来店（#5655）: 帰り道まで読む来店には約束を重ねず、未読のまま次の通常来店へ繰り延べる。
{
  const s = core.newGame();
  Object.assign(s, { chapter: 2, day: 26, phase: "daily", slot: 1 });
  s.story.minto = 1;
  s.affinity.minto = 24;
  s.met.minto = true;
  assert.deepEqual(await visit("minto", { storyVisit: true }), ["visit", "end"], "本編の来店では約束を出さない");
  assert.equal(s.flags._battle_promises, undefined, "約束は未読のまま残る");
  s.day++;
  s.slot = 0;
  assert.deepEqual(await visit("minto"), ["visit", "battle_promise_minto", "end"], "次の通常来店で改めて誘う");
  assert.equal(JSON.stringify(s.flags._battle_promises), JSON.stringify({ minto: true }));
}

// 帰国後の通い店と、約束の途中のLOAD。どちらの進行にも印を残さない。
const original = core.newGame();
original.chapter = 5;
original.flags._ch5_shop_talks = { ch2_ageha: 1 };
original.affinity.ageha = 66;
assert.deepEqual(await visit("ch2_ageha", { onRead: () => { core.newGame(); return {}; } }), ["visit", "battle_promise_ageha"]);
assert.equal(original.flags._battle_promises, undefined);
assert.equal(core.state.flags._battle_promises, undefined);
console.log("battle_promises: ok");
