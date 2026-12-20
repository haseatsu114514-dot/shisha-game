// 通いの続きの小さな出来事（#2020 D・chapters/visit-chains.js）: 開く条件・後日・夜・一度だけの記録・壊れた保存・
// 台本の選択と条件（全部の選び方を辿る）・交流の記憶・周回の扱いを、ブラウザなしで確かめる。
// node remake/test/visit_chains.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VISIT_CHAINS, VISIT_CHAINS_FLAG, VISIT_CHAINS_FILE, VISIT_CHAIN_DIALOGUE_IDS, chainRecord, chainFinished, nextChainStage,
  chainStageAt, recordChainStage, chainCondition, recordChapterFiveTalk } from "../js/chapters/visit-chains.js";
import { classifyFlag, flagVerdict } from "../js/core/carry.js";
import { stationRumorLabel, takeStationRumor } from "../js/daily/station-rumors.js";

const readJson = rel => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));
const scenes = Object.fromEntries(readJson(`../../data/dialogue/${VISIT_CHAINS_FILE}.json`).dialogues.map(d => [d.dialogue_id, d]));
const memories = readJson("../../data/relationship_memories.json").memories;
const save = (extra = {}) => ({ chapter: 3, day: 40, slot: 0, phase: "daily", flags: {}, ...extra });

// C.STATIONの店頭タブレットに出る審査員だけを話題にする。客席の噂の既読は両支店共通。
{
  const s = save({ chapter: 2, met: { samechan: true, naru: true } });
  const before = structuredClone(s);
  assert.equal(stationRumorLabel(s, "c_station"), "審査員情報");
  assert.equal(stationRumorLabel(s, "ch2_c_station"), "審査員情報");
  assert.equal(stationRumorLabel(s, "naru"), "");
  assert.equal(takeStationRumor(s, "naru"), "");
  assert.deepEqual(s, before, "地図を見るだけでは既読にならない");
  assert.match(takeStationRumor(s, "c_station"), /千翠.*普通.*二十四穴/);
  assert.deepEqual(s.flags._c_station_rumors, { ch2_sensu: true });
  const loaded = structuredClone(s);
  assert.match(takeStationRumor(loaded, "ch2_c_station"), /チャコール博士/);
  assert.match(takeStationRumor(loaded, "c_station"), /手当/, "公開済みの二人の次は、攻略の噂");
  const heard = new Set();
  for (let i = 0; i < 25; i++) {
    const text = takeStationRumor(loaded, "c_station");
    if (!text) break;
    assert.doesNotMatch(text, /千翠|チャコール博士|サメちゃん|なるさん|手当|シネマ/);
    assert(!heard.has(text));
    heard.add(text);
  }
  assert.equal(stationRumorLabel(loaded, "ch2_c_station"), "審査員情報", "客席の新着が尽きても店頭タブレットは残る");
  assert.equal(takeStationRumor(loaded, "ch2_c_station"), "");
  loaded.flags._samechan_cinema_introduced = true;
  assert.match(takeStationRumor(loaded, "c_station"), /シネマ/);
  assert.equal(flagVerdict("_c_station_rumors"), "reset");

  for (const [chapter, judge] of [[1, /上園.*ふんわり.*普通/], [3, /エミル.*重い/], [4, /ダ・シルヴァ.*重い/]]) {
    loaded.chapter = chapter;
    assert.match(takeStationRumor(loaded, "c_station"), judge, "次の大会にはその大会の審査員情報がある");
    for (const phase of ["aftermath", "cleared"]) {
      assert.equal(takeStationRumor({ ...loaded, phase }, "c_station"), "", "終わった大会の噂を出さない");
    }
  }
  loaded.chapter = 5;
  assert.equal(stationRumorLabel(loaded, "c_station"), "新着なし");
  assert.equal(takeStationRumor(loaded, "c_station"), "");
  const late = save({ chapter: 5 });
  assert.equal(stationRumorLabel(late, "c_station"), "攻略の噂");
  assert.match(takeStationRumor(late, "c_station"), /手当/);
  assert.deepEqual(late.flags._c_station_rumors, { shift: true });
}

// ---- 開く条件: その章の日常で、行き先の巡回を一通り読んだ（mukai は2回働いた）後だけ ---------------------------
{
  const s = save();
  assert.equal(chainStageAt(s, "mukai"), null, "mukai で働く前は開かない");
  s.flags._ch3_outings = { mukai_help: 1 };
  assert.equal(chainStageAt(s, "mukai"), null, "1回では開かない");
  s.flags._ch3_outings = { mukai_help: 1, mukai_steve: 1 };
  assert.deepEqual(chainStageAt(s, "mukai"), { id: "ch3_tofu", stage: VISIT_CHAINS.ch3_tofu.stages[0] }, "手伝いと店番で2回");
  assert.equal(chainStageAt({ ...s, chapter: 4 }, "mukai"), null, "第3章の東京の外では開かない");
  for (const broken of [null, 3, "x", [], { mukai_help: "a" }, { mukai_help: -5 }]) {
    assert.equal(chainStageAt(save({ flags: { _ch3_outings: broken } }), "mukai"), null, `壊れた回数 ${JSON.stringify(broken)}`);
  }
  const cafe = save({ chapter: 4, flags: { _ch4_dubai_talks: { center_cafe: 2 } } });
  assert.equal(chainStageAt(cafe, "center_cafe"), null, "再訪の会話2本では開かない");
  cafe.flags._ch4_dubai_talks.center_cafe = 3;
  assert.equal(chainStageAt(cafe, "center_cafe")?.stage.id, "ch4_chain_bowl_1");
  assert.equal(chainStageAt(cafe, "inn"), null, "宿の段は、カフェの段の後");
  const steve = save({ chapter: 5, flags: { _ch5_tokyo_talks: { ch5_tokyo_steve: 2 } } });
  assert.equal(chainStageAt(steve, "ch5_tokyo_steve"), null);
  steve.flags._ch5_tokyo_talks.ch5_tokyo_steve = 3;
  assert.equal(chainStageAt(steve, "ch5_tokyo_steve")?.stage.id, "ch5_chain_guest_1");
  assert.equal(chainStageAt(steve, "ch5_tokyo_volk"), null, "ヴォルクの店には無い");
  const alley = save({ chapter: 5, flags: { _ch5_dubai_talks: { ch5_dubai_alley: 3 } } });
  assert.equal(chainStageAt(alley, "ch5_dubai_alley")?.stage.id, "ch5_chain_gift_1");
  // 第5章の中庭の太陽（#4010）: 小会話3本の後。屋敷のシェイクには無い。路地裏のカフェの連なりとは別に数える
  const taiyo = save({ chapter: 5, flags: { _ch5_dubai_talks: { ch5_dubai_taiyo: 2, ch5_dubai_alley: 3 } } });
  assert.equal(chainStageAt(taiyo, "ch5_dubai_taiyo"), null, "小会話2本では開かない");
  taiyo.flags._ch5_dubai_talks.ch5_dubai_taiyo = 3;
  assert.equal(chainStageAt(taiyo, "ch5_dubai_taiyo")?.stage.id, "ch5_chain_flag_1");
  assert.equal(chainStageAt(taiyo, "ch5_dubai_sheikh"), null, "屋敷のシェイクには無い");
  assert.equal(chainStageAt({ ...taiyo, chapter: 4 }, "ch5_dubai_taiyo"), null, "第5章の外では開かない");
  // 第4章の龍々水煙館（#4010）: 小会話3本の後。第4章のドバイの間だけ。壊れた記録は0本として読む
  const wang = save({ chapter: 4, flags: { _ch4_longlong: { read: {}, talks: 2 } } });
  assert.equal(chainStageAt(wang, "longlong"), null, "小会話2本では開かない");
  const maxWang = { ...wang, flags: { _ch4_longlong: { talks: 0 } }, finales: { master_hookah: { route: "friend" } } };
  assert.equal(chainStageAt(maxWang, "longlong")?.stage.id, "ch4_chain_tea_1", "小会話を挟まず♥5になっても茶を選べる");
  wang.flags._ch4_longlong.talks = 3;
  assert.equal(chainStageAt(wang, "longlong")?.stage.id, "ch4_chain_tea_1");
  assert.equal(chainStageAt({ ...wang, chapter: 5 }, "longlong"), null, "第4章の外では開かない");
  for (const broken of [null, 3, [], { talks: "x" }]) assert.equal(chainStageAt(save({ chapter: 4, flags: { _ch4_longlong: broken } }), "longlong"), null);
  // 第5章のシェイクの屋敷（#4016）: 小会話3本の後。中庭の太陽には出ない
  const sheikh = save({ chapter: 5, flags: { _ch5_dubai_talks: { ch5_dubai_sheikh: 2, ch5_dubai_taiyo: 3 } } });
  assert.equal(chainStageAt(sheikh, "ch5_dubai_sheikh"), null, "小会話2本では開かない");
  sheikh.flags._ch5_dubai_talks.ch5_dubai_sheikh = 3;
  assert.equal(chainStageAt(sheikh, "ch5_dubai_sheikh")?.stage.id, "ch5_chain_pair_1");
  assert.notEqual(chainStageAt(sheikh, "ch5_dubai_taiyo")?.stage.id, "ch5_chain_pair_1", "中庭の太陽には出ない");
  // 第2章の銭湯（#3097）: 初回＋再訪2回で開く。ほかの遊び場・ほかの章では開かない
  const sento = save({ chapter: 2, flags: { _ch2_outing_visits_ch2_sento: 2 } });
  assert.equal(chainStageAt(sento, "ch2_sento"), null, "銭湯2回では開かない");
  sento.flags._ch2_outing_visits_ch2_sento = 3;
  assert.equal(chainStageAt(sento, "ch2_sento")?.stage.id, "ch2_chain_bandai_1");
  assert.equal(chainStageAt(sento, "ch2_aquarium"), null, "水族館には無い");
  assert.equal(chainStageAt({ ...sento, chapter: 3 }, "ch2_sento"), null, "第2章の外では開かない");
  for (const broken of [null, "x", -5, []]) {
    assert.equal(chainStageAt(save({ chapter: 2, flags: { _ch2_outing_visits_ch2_sento: broken } }), "ch2_sento"), null, `壊れた回数 ${JSON.stringify(broken)}`);
  }
  // C.STATION 柚ヶ谷店とスーク（#3097）: それぞれの場所の回数だけで開く
  const chain = save({ chapter: 2, flags: { _ch2_outing_visits_ch2_sento: 3, _ch2_outing_visits_ch2_c_station: 2 } });
  assert.equal(chainStageAt(chain, "ch2_c_station"), null, "C.STATION 2回では開かない（銭湯の回数では開かない）");
  chain.flags._ch2_outing_visits_ch2_c_station = 3;
  assert.equal(chainStageAt(chain, "ch2_c_station")?.stage.id, "ch2_chain_newcomer_1");
  assert.equal(chainStageAt(chain, "ch2_aquarium"), null, "水族館の回数が無ければ開かない");
  chain.flags._ch2_outing_visits_ch2_aquarium = 3;
  assert.equal(chainStageAt(chain, "ch2_aquarium")?.stage.id, "ch2_chain_question_1");
  const souq = save({ chapter: 4, flags: { _ch4_dubai_talks: { souq: 2, center_cafe: 3 } } });
  assert.equal(chainStageAt(souq, "souq"), null, "スークの再訪の会話2本では開かない");
  souq.flags._ch4_dubai_talks.souq = 3;
  assert.equal(chainStageAt(souq, "souq")?.stage.id, "ch4_chain_spice_1");
  assert.equal(chainStageAt(souq, "center_cafe")?.stage.id, "ch4_chain_bowl_1", "カフェの連なりとは別に進む");
}

// ---- 後日・夜・一度だけ。読み取りは保存を変えない ----------------------------------------------------------
{
  const s = save({ flags: { _ch3_outings: { mukai_help: 2 } } });
  const before = structuredClone(s);
  for (let i = 0; i < 3; i++) chainStageAt(s, "mukai");
  nextChainStage(s, "ch3_tofu"); chainRecord(s, "ch3_tofu"); chainFinished(s, "ch3_tofu");
  assert.deepEqual(s, before, "読み取りで保存が変わった");
  assert.equal(recordChainStage(s, "ch3_tofu", "ch3_chain_tofu_2", "own"), false, "順番を飛ばして記録しない");
  assert.deepEqual(s, before);
  assert.equal(recordChainStage(s, "nobody", "ch3_chain_tofu_1", "coal"), false);
  assert(recordChainStage(s, "ch3_tofu", "ch3_chain_tofu_1", "leaf"));
  assert.deepEqual(s.flags[VISIT_CHAINS_FLAG], { ch3_tofu: { done: 1, day: 40, picks: { ch3_chain_tofu_1: "leaf" } } });
  assert.equal(recordChainStage(s, "ch3_tofu", "ch3_chain_tofu_1", "coal"), false, "同じ段を二度記録しない");
  assert.equal(chainRecord(s, "ch3_tofu").picks.ch3_chain_tofu_1, "leaf", "最初の答えのまま");
  assert.equal(chainStageAt(s, "mukai"), null, "同じ日には次の段を出さない（後日）");
  s.slot = 1;
  assert.equal(chainStageAt(s, "mukai"), null, "同じ日の夜でも出さない");
  s.day = 41; s.slot = 0;
  assert.equal(chainStageAt(s, "mukai")?.stage.id, "ch3_chain_tofu_2", "翌日に次の段");
  assert(recordChainStage(s, "ch3_tofu", "ch3_chain_tofu_2", "bogus"), "知らない答えでも段は進む");
  assert.equal(chainRecord(s, "ch3_tofu").picks.ch3_chain_tofu_2, undefined, "知らない答えは残さない");
  s.day = 42;
  assert(recordChainStage(s, "ch3_tofu", "ch3_chain_tofu_3"));
  assert(chainFinished(s, "ch3_tofu"));
  s.day = 50;
  assert.equal(chainStageAt(s, "mukai"), null, "終わった後は出さない");

  const night = save({ chapter: 5, day: 70, flags: { _ch5_dubai_talks: { ch5_dubai_alley: 3 } } });
  assert(recordChainStage(night, "ch5_alley_gift", "ch5_chain_gift_1", "house"));
  night.day = 71;
  assert.equal(chainStageAt(night, "ch5_dubai_alley"), null, "閉店後の段は昼に出さない");
  night.slot = 1;
  assert.equal(chainStageAt(night, "ch5_dubai_alley")?.stage.id, "ch5_chain_gift_2");
  assert(VISIT_CHAINS.ch5_alley_gift.stages[1].free, "閉店後の段は代金を取らない");
}

// ---- 壊れた保存値は未着手（または範囲内）として読み、例外にしない -------------------------------------------
for (const bad of [null, 1, "x", [], { ch3_tofu: null }, { ch3_tofu: { done: "a", day: "b", picks: [] } },
  { ch3_tofu: { done: 99, day: 1.5, picks: { ch3_chain_tofu_1: "nope", other: "coal" } } }]) {
  const s = save({ flags: { [VISIT_CHAINS_FLAG]: bad, _ch3_outings: { mukai_help: 2 } } });
  const record = chainRecord(s, "ch3_tofu");
  assert(record.done >= 0 && record.done <= 3, JSON.stringify(bad));
  assert.equal(record.day, null);
  assert.deepEqual(record.picks, {});
}
assert.deepEqual(chainRecord(save(), "unknown"), { done: 0, day: null, picks: {} });

// ---- 台本の条件 ---------------------------------------------------------------------------------------
{
  const s = save({ flags: { [VISIT_CHAINS_FLAG]: { ch3_tofu: { done: 2, day: 40, picks: { ch3_chain_tofu_1: "wait", ch3_chain_tofu_2: "own" } } } } });
  const pick = (scene, value) => ({ condition_type: "chain_pick", scene, pick: value });
  assert.equal(chainCondition(s, pick("ch3_chain_tofu_1", "wait")), true);
  assert.equal(chainCondition(s, pick("ch3_chain_tofu_1", "coal")), false);
  assert.equal(chainCondition(s, pick("ch3_chain_tofu_2", "own"), { pending: { ch3_chain_tofu_2: "watch" } }), false, "読んでいる段の答えが先");
  assert.equal(chainCondition(s, pick("nowhere", "x")), false);
  assert.equal(chainCondition(s, { condition_type: "chain_pick", scene: 1 }), false);
  assert.equal(chainCondition(s, { condition_type: "chain_fact", fact: "inn_trial", value: "good" }, { facts: { inn_trial: "good" } }), true);
  assert.equal(chainCondition(s, { condition_type: "chain_fact", fact: "inn_trial", value: "good" }, { facts: {} }), false);
  assert.equal(chainCondition(s, { condition_type: "flag", flag: "_x" }), undefined, "ほかの条件は本編の判定へ");
}

// ---- 台本: 段・選択肢・条件・分岐のつながり ---------------------------------------------------------------
const rows = node => Array.isArray(node) ? node.flatMap(rows) : node && typeof node === "object" ? [node, ...Object.values(node).flatMap(rows)] : [];
assert.deepEqual(Object.keys(scenes).sort(), [...VISIT_CHAIN_DIALOGUE_IDS].sort(), "台本と段の一覧が一致しない");
for (const [chainId, chain] of Object.entries(VISIT_CHAINS)) {
  assert(chain.stages.length >= 2 && chain.stages.length <= 3, `${chainId}: 2〜3段で区切る`);
  chain.stages.forEach((stage, index) => {
    const scene = scenes[stage.id];
    const all = rows([scene.lines, scene.branches || {}]);
    const choices = all.filter(row => row.type === "choice");
    if (stage.choice) {
      const own = choices.filter(row => row.id === stage.choice);
      assert.ok(own.length >= 1, `${stage.id}: 選択肢 ${stage.choice}`);
      // 2段階化した段は元の id の選択行が中間分岐に分かれて置かれる。記録される答えの集合は従来どおり
      assert.deepEqual(own.flatMap(row => row.choices.map(c => c.next)).sort(), [...stage.picks].sort(), `${stage.id}: 分岐名と記録する答え`);
    } else assert.equal(stage.picks.length, 0, stage.id);
    for (const row of all.filter(row => row.type === "condition")) {
      for (const key of [row.next_true, row.next_false]) assert(!key || scene.branches?.[key], `${stage.id}: 分岐 ${key} が無い`);
      if (row.condition_type === "chain_pick") {
        const at = chain.stages.findIndex(entry => entry.id === row.scene);
        assert(at >= 0 && at <= index, `${stage.id}: ${row.scene} は同じ連なりの前の段（か読んでいる段）`);
        assert(chain.stages[at].picks.includes(row.pick), `${stage.id}: ${row.scene} に答え ${row.pick} は無い`);
      } else if (chainId === "ch5_kumicho_stone" && row.condition_type === "finale_seen") {
        assert.equal(row.char_id, "kumicho");
        assert(scene.branches?.[row.next_true]?.length && scene.branches?.[row.next_false]?.length, stage.id);
      } else assert.equal(row.condition_type, "chain_fact", `${stage.id}: 連なりの選択や事実は chain_pick / chain_fact で分ける`);
    }
    if (stage.label) assert(stage.label.length <= 26, `${stage.id}: 選択肢の字数`);
  });
}
// 第4章の宿の試作の結果だけが chain_fact（作っていなければ触れない）
const facts = Object.values(scenes).flatMap(scene => rows([scene.lines, scene.branches || {}]).filter(row => row.condition_type === "chain_fact")
  .map(row => `${scene.dialogue_id}:${row.fact}:${row.value}`));
assert.deepEqual([...new Set(facts)].sort(), ["ch4_chain_bowl_3:inn_trial:failed", "ch4_chain_bowl_3:inn_trial:good", "ch4_chain_bowl_3:inn_trial:rough"]);

// ---- 全部の選び方を、本編の読み方（選択→分岐を差し込む・条件→分岐を差し込む）で辿る ---------------------------------
// 段ごとに、読み終えた時の記録（visit-chain-play.js と同じ: 選んだ答えは読み終えた時だけ残す）と本文を確かめる。
function readStage(value, chainId, stage, choose, factsNow = {}) {
  const scene = scenes[stage.id];
  const pending = {};
  const queue = [...scene.lines];
  const texts = [];
  const remembered = [];
  const motions = [];
  let visibleStill = null;
  while (queue.length) {
    const line = queue.shift();
    if (line.type === "choice") {
      const choice = line.choices[choose(line)];
      assert(choice, `${stage.id}: 選べない`);
      if (line.id === stage.choice) pending[stage.id] = choice.next;
      queue.unshift(...scene.branches[choice.next]);
    } else if (line.type === "condition") {
      const ok = chainCondition(value, line, { pending, facts: factsNow })
        ?? (line.condition_type === "finale_seen" ? !!value.finales?.[line.char_id] : undefined);
      assert.equal(typeof ok, "boolean", `${stage.id}: 条件 ${line.condition_type}`);
      const key = ok ? line.next_true : line.next_false;
      if (key) queue.unshift(...scene.branches[key]);
    } else if (line.type === "remember") remembered.push(line.memory_id);
    else if (line.type === "sfx") assert(line.id, `${stage.id}: SE ID`);
    else if (line.type === "motion") motions.push(line.id);
    else if (line.type === "show_cg") {
      assert.equal(visibleStill, null);
      assert.equal(line.cg_id, "cg_hiyori_after_work");
      visibleStill = line.cg_id;
    } else if (line.type === "hide_cg") {
      assert(visibleStill, stage.id);
      visibleStill = null;
    } else if (!line.type) texts.push(line.text);
    else assert.fail(`${stage.id}: 想定外の行 ${line.type}`);
  }
  assert.equal(visibleStill, null, stage.id);
  assert.deepEqual(motions, stage.place === "ch2_c_station" ? ["c_station_judges"] : [], `${stage.id}: 店頭タブレット`);
  assert(recordChainStage(value, chainId, stage.id, pending[stage.id] ?? null), `${stage.id}: 記録できない`);
  return { texts, remembered };
}
const combos = lists => lists.reduce((all, list) => all.flatMap(prefix => list.map(item => [...prefix, item])), [[]]);
const opened = {
  ch2_bandai: { chapter: 2, flags: { _ch2_outing_visits_ch2_sento: 3 } },
  ch2_newcomer: { chapter: 2, flags: { _ch2_outing_visits_ch2_c_station: 3 } },
  ch2_question: { chapter: 2, flags: { _ch2_outing_visits_ch2_aquarium: 3 } },
  ch3_tofu: { chapter: 3, flags: { _ch3_outings: { mukai_help: 2 } } },
  ch4_second_bowl: { chapter: 4, flags: { _ch4_dubai_talks: { center_cafe: 3 } } },
  ch4_spice_blend: { chapter: 4, flags: { _ch4_dubai_talks: { souq: 3 } } },
  ch5_steve_guest: { chapter: 5, flags: { _ch5_tokyo_talks: { ch5_tokyo_steve: 3 } } },
  ch5_alley_gift: { chapter: 5, slot: 1, flags: { _ch5_dubai_talks: { ch5_dubai_alley: 3 } } },
  ch5_taiyo_flag: { chapter: 5, flags: { _ch5_dubai_talks: { ch5_dubai_taiyo: 3 } } },
  ch5_sheikh_pair: { chapter: 5, flags: { _ch5_dubai_talks: { ch5_dubai_sheikh: 3 } } },
  ch4_longlong_tea: { chapter: 4, flags: { _ch4_longlong: { read: {}, talks: 3 } } },
  // RDP03・RDP04（2026-12-19）: 龍々水煙館の段階の4本目の後／lime_wang_09 が届き、王煙楼に一度電話した後
  ch4_longlong_master: { chapter: 4, flags: { _ch4_longlong: { read: { ch4_longlong_fourth: true }, talks: 0 } } },
  ch5_wang_pupil: { chapter: 5, flags: { _ch5: { part: "free", read: {} }, _ch5_shop_talks: { ch5_tonari_master_hookah: 1 } },
    inbox: [{ originId: "lime_wang_09" }] },
};
const endings = {};
for (const [chainId, chain] of Object.entries(VISIT_CHAINS)) {
  const pickLists = chain.stages.map(stage => stage.picks.length ? stage.picks.map((_, i) => i) : [null]);
  const factList = chainId === "ch4_second_bowl" ? ["good", "rough", "failed", "none"] : [undefined];
  for (const fact of factList) for (const indexes of combos(pickLists)) {
    const value = save(chain.afterTalk ? { chapter: 5, day: 60, flags: { _ch5: { part: "free", read: {} } } }
      : { ...structuredClone(opened[chainId]), day: 60 });
    if (chain.afterTalk) {
      assert.equal(nextChainStage(value, chainId), null, `${chainId}: G3 の会話を読む前`);
      recordChapterFiveTalk(value, chain.afterTalk);
      assert.deepEqual(value.flags._ch5.read, { [chain.afterTalk]: true });
      const scheduled = structuredClone(value);
      scheduled.flags._ch5.part = "scheduled";
      assert.equal(nextChainStage(scheduled, chainId), null, `${chainId}: 日程決定後に初段は出ない`);
    }
    const read = [];
    chain.stages.forEach((stage, i) => {
      const due = chainStageAt(value, stage.place);
      assert.equal(due?.stage.id, stage.id, `${chainId} ${indexes}: ${stage.id} が出ない`);
      // 2段階化した段でも狙いの答えへ辿り着く: 第1段では、その答えを持つ第2段（元の id）へ進む中間分岐を選ぶ
      const target = stage.picks.length ? stage.picks[indexes[i]] : null;
      const scene = scenes[stage.id];
      const choose = line => {
        if (!target) return 0;
        const direct = line.choices.findIndex(c => c.next === target);
        if (direct >= 0) return direct;
        const via = line.choices.findIndex(c => (scene.branches[c.next] || []).some(row => row.type === "choice" && row.id === stage.choice && row.choices.some(o => o.next === target)));
        return via >= 0 ? via : 0;
      };
      read.push(readStage(value, chainId, stage, choose, fact ? { inn_trial: fact } : {}));
      value.day += 1;
      if (chain.chapter === 5 && i === 0) {
        const scheduled = structuredClone(value);
        scheduled.flags._ch5_match_scheduled = true;
        assert.equal(nextChainStage(scheduled, chainId), null, `${chainId}: 日程決定後に次の段は出ない`);
      }
    });
    assert(chainFinished(value, chainId));
    const record = chainRecord(value, chainId);
    chain.stages.forEach((stage, i) => {
      if (stage.picks.length) assert.equal(record.picks[stage.id], stage.picks[indexes[i]], `${chainId}: 答えの記録`);
    });
    for (const { texts } of read) {
      assert(texts.length >= 6, `${chainId}: 段が短すぎる`);
      for (const text of texts) assert(typeof text === "string" && text.length > 0);
    }
    const last = read.at(-1).texts.join("\n");
    (endings[chainId] ||= new Map()).set(`${indexes}|${fact}`, last);
    // 交流の記憶は最後の段で一度だけ（第3・4章の連なり）
    const remembered = read.flatMap(r => r.remembered);
    assert.deepEqual(remembered, { ch3_tofu: ["tofu_regular_throat"], ch4_second_bowl: ["dubai_cafe_second_bowl"] }[chainId] || []);
  }
}
// 戸口の石の2段は、盃の前後どちらも同じ来店条件で開き、呼称だけが変わる。
for (const afterCup of [false, true]) {
  const chapterFive = save({ chapter: 5, day: 60, flags: { _ch5: { part: "free", read: { ch5_kumicho_repeat_h: true } } },
    finales: afterCup ? { kumicho: { route: "friend" } } : {} });
  for (const stage of VISIT_CHAINS.ch5_kumicho_stone.stages) {
    assert.equal(chainStageAt(chapterFive, stage.place)?.stage.id, stage.id);
    const { texts } = readStage(chapterFive, "ch5_kumicho_stone", stage);
    assert.match(texts[1], afterCup ? /^兄弟、/ : /^あんちゃん、/);
    chapterFive.day += 1;
  }
}
// 先の答えで、最後の段の言葉が変わる（全部の組み合わせが別の文になる）
for (const [chainId, map] of Object.entries(endings)) {
  assert.equal(new Set(map.values()).size, map.size, `${chainId}: 答えの違いが最後の段に返っていない`);
}

// RDP03・RDP04（2026-12-19）: 王煙楼の二つの連なりの開く条件と、大会前に師弟を明かさないこと（lime_wang_09）
{
  const shop = save({ chapter: 4, day: 60, flags: { _ch4_longlong: { read: { ch4_longlong_third: true }, talks: 5 } } });
  assert.equal(nextChainStage(shop, "ch4_longlong_master"), null, "段階の4本目の前は、台並べの連なりは開かない");
  shop.flags._ch4_longlong.read.ch4_longlong_fourth = true;
  assert.equal(nextChainStage(shop, "ch4_longlong_master")?.id, "ch4_chain_master_1");
  for (const stage of VISIT_CHAINS.ch4_longlong_master.stages) {
    assert(!JSON.stringify([scenes[stage.id].lines, scenes[stage.id].branches]).match(/シェイク|先生|弟子|大会|前夜祭|ライチ/), `${stage.id}: 大会前の店では師弟を明かさない`);
  }
  const phone = save({ chapter: 5, day: 60, flags: { _ch5: { part: "free", read: {} }, _ch5_shop_talks: { ch5_tonari_master_hookah: 3 } },
    inbox: [{ originId: "lime_wang_08" }] });
  assert.equal(nextChainStage(phone, "ch5_wang_pupil"), null, "lime_wang_09（店で言わなかった理由）が届く前は開かない");
  phone.inbox.push({ originId: "lime_wang_09" });
  assert.equal(nextChainStage(phone, "ch5_wang_pupil")?.id, "ch5_chain_wang_pupil_1");
  phone.flags._ch5_shop_talks.ch5_tonari_master_hookah = 0;
  assert.equal(nextChainStage(phone, "ch5_wang_pupil"), null, "電話を一度してから");
}

// ---- 交流の記憶: 最後の段の remember と対応し、前夜の振り返りに出る内心の形 ----------------------------------------
for (const id of ["tofu_regular_throat", "dubai_cafe_second_bowl"]) {
  const memory = memories.find(m => m.id === id);
  assert(memory, id);
  assert(/^（.+）$/.test(memory.echo), id);
  assert(rows(scenes[memory.dialogue_id].lines).some(row => row.type === "remember" && row.memory_id === id), id);
}

// ---- 周回: 進行として持ち越さない ---------------------------------------------------------------------------
assert.equal(classifyFlag(VISIT_CHAINS_FLAG), "progression");
assert.equal(flagVerdict(VISIT_CHAINS_FLAG), "reset");

console.log(`OK: ${Object.keys(VISIT_CHAINS).length} visit chains (${VISIT_CHAIN_DIALOGUE_IDS.length} scenes): opening, later-day/night gating, once-only records, broken saves, every pick path, memories, NG+`);
