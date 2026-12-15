// 太陽・シェイクの好感度ルート（2026-11-11 オーナー「ルートを新設」RVE03）: 段階の選び方・記録・締めくくりの前提・手紙・台本・配線。
// node remake/test/dubai_bonds.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DUBAI_BOND_FLAG, DUBAI_BOND_STORIES, pendingAffinityStage } from "../js/core/affinity-stages.js";
import { DUBAI_BOND_FINALES, FESTA_BOND_IDS, SHEIKH_BOND_IDS, SHEIKH_BOND_LETTERS, TAIYO_BOND_IDS, dubaiBondRead, dubaiBondRecord,
  dubaiBondStoriesDone, nextDubaiBondStory, recordDubaiBondRead, recordSheikhBondLetter, sheikhBondLetterDue, sheikhReplyDue } from "../js/chapters/dubai-bonds.js";
import { classifyFlag } from "../js/core/carry.js";
import { dubaiTripStatus, receiveDubaiLetter, useDubaiTicket } from "../js/chapters/ch5-travel.js";

const read = rel => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));
const text = rel => readFileSync(new URL(rel, import.meta.url), "utf8");
const byId = name => Object.fromEntries(read(`../../data/dialogue/${name}.json`).dialogues.map(d => [d.dialogue_id, d]));
const save = (extra = {}) => ({ chapter: 5, flags: {}, finales: {}, lovers: [], ...extra });

// ---- 段階: 必要ハートに届いた最古の未読を、その場所だけで選ぶ --------------------------------
{
  const s = save({ chapter: 4 });
  assert.equal(nextDubaiBondStory(s, "da_silva", "festa", 0), null, "♥0 ではまだ段階はない");
  assert.equal(nextDubaiBondStory(s, "da_silva", "festa", 1), "ch4_festa_bond_1");
  assert.equal(nextDubaiBondStory(s, "da_silva", "festa", 5), "ch4_festa_bond_1", "高い♥でも最古の未読から");
  assert.equal(nextDubaiBondStory(s, "da_silva", "courtyard", 5), "ch5_taiyo_bond_4", "中庭では第5章の段階だけ");
  assert.equal(nextDubaiBondStory(s, "sheikh", "festa", 5), null, "シェイクの段階はFESTAに無い");
  assert(recordDubaiBondRead(s, "ch4_festa_bond_1"));
  assert(!recordDubaiBondRead(s, "ch4_festa"), "知らない場面は記録しない");
  assert.equal(nextDubaiBondStory(s, "da_silva", "festa", 1), null, "♥2の段階は♥2から");
  assert.equal(nextDubaiBondStory(s, "da_silva", "festa", 2), "ch4_festa_bond_2");
  assert(dubaiBondRead(s, "ch4_festa_bond_1"));
  // 壊れた保存値は空として読み、例外にしない
  for (const bad of [null, 1, "x", [], { read: [] }, { read: null, letters: 3 }]) {
    const broken = save({ flags: { [DUBAI_BOND_FLAG]: bad } });
    assert.deepEqual(dubaiBondRecord(broken), { read: {}, letters: {} });
    assert.equal(nextDubaiBondStory(broken, "sheikh", "residence", 1), "ch5_sheikh_bond_1");
  }
}

// ---- 締めくくりの前提: 太陽は第5章の段階だけ（FESTAは第4章だけの前日譚）、シェイクは5本すべて -------
{
  const s = save();
  assert(!dubaiBondStoriesDone(s, "da_silva"));
  for (const scene of ["ch5_taiyo_bond_4", "ch5_taiyo_bond_5"]) recordDubaiBondRead(s, scene);
  assert(!dubaiBondStoriesDone(s, "da_silva"), "♥4の段階（#4010）を読むまでは締めくくりへ進まない");
  recordDubaiBondRead(s, "ch5_taiyo_bond_6");
  assert(dubaiBondStoriesDone(s, "da_silva"), "FESTAの段階を読んでいなくても、第5章の段階で締めくくりへ");
  const sheikh = save();
  for (const entry of DUBAI_BOND_STORIES.sheikh.slice(0, 4)) recordDubaiBondRead(sheikh, entry.scene);
  assert(!dubaiBondStoriesDone(sheikh, "sheikh"));
  recordDubaiBondRead(sheikh, DUBAI_BOND_STORIES.sheikh[4].scene);
  assert(dubaiBondStoriesDone(sheikh, "sheikh"));
  assert.deepEqual(DUBAI_BOND_STORIES.sheikh.map(entry => entry.heart), [1, 1, 2, 3, 4]);
  assert(DUBAI_BOND_STORIES.da_silva.filter(entry => entry.where === "festa").every(entry => entry.prelude));
}

// ---- ♥4の段階（#4010）: ♥2・♥3の段階の後、♥4に届いてから。後から足したので、締めくくり済みの保存には出さない ----
{
  assert.deepEqual(DUBAI_BOND_STORIES.da_silva.filter(entry => entry.where === "courtyard").map(entry => [entry.scene, entry.heart]),
    [["ch5_taiyo_bond_4", 2], ["ch5_taiyo_bond_5", 3], ["ch5_taiyo_bond_6", 4]]);
  assert.deepEqual(DUBAI_BOND_STORIES.da_silva.filter(entry => entry.late).map(entry => entry.scene), ["ch5_taiyo_bond_6"]);
  const s = save();
  for (const scene of ["ch5_taiyo_bond_4", "ch5_taiyo_bond_5"]) recordDubaiBondRead(s, scene);
  assert.equal(nextDubaiBondStory(s, "da_silva", "courtyard", 3), null, "♥3ではまだ読めない");
  assert.equal(nextDubaiBondStory(s, "da_silva", "courtyard", 4), "ch5_taiyo_bond_6");
  assert.equal(nextDubaiBondStory(s, "da_silva", "courtyard", 5), "ch5_taiyo_bond_6", "♥5に届いていても、締めくくりの前に読む");
  assert.equal(pendingAffinityStage(s, "da_silva")?.scene, "ch5_taiyo_bond_6");
  // 追加の前に締めくくりまで読んだ保存: 段階は出さず、前提は満たしたままにする
  const old = save({ finales: { da_silva: { route: "friend", chapter: 5 } } });
  for (const scene of ["ch5_taiyo_bond_4", "ch5_taiyo_bond_5"]) recordDubaiBondRead(old, scene);
  assert.equal(nextDubaiBondStory(old, "da_silva", "courtyard", 5), null, "締めくくりの後に、前の段階へ戻らない");
  assert(dubaiBondStoriesDone(old, "da_silva"));
  assert.equal(pendingAffinityStage(old, "da_silva"), null);
  // 台本: 締めくくりの持ち物と、ほかの場面で一度だけ使う言葉を先に使わない
  const body = JSON.stringify(byId("taiyo_bond").ch5_taiyo_bond_6.lines);
  assert.doesNotMatch(body, /カカッテコイ|休憩所|眠れ|祭りのあと|帰りそびれ|もフェスタ|フェスタだ/);
  assert.match(body, /今の、なし！/);
  assert.match(body, /……今の、なしで/);
}

// ---- MENU の残件: FESTAの段階は第4章だけ、屋敷の段階は第5章だけ。着地後は残さない -----------------
{
  assert.equal(pendingAffinityStage(save({ chapter: 4 }), "da_silva")?.scene, "ch4_festa_bond_1");
  assert.equal(pendingAffinityStage(save({ chapter: 5 }), "da_silva")?.scene, "ch5_taiyo_bond_4", "第5章ではFESTAの段階を約束しない");
  assert.equal(pendingAffinityStage(save({ chapter: 4 }), "sheikh"), null, "第4章では屋敷の段階を約束しない");
  assert.equal(pendingAffinityStage(save({ chapter: 5 }), "sheikh")?.scene, "ch5_sheikh_bond_1");
  assert.equal(pendingAffinityStage(save({ chapter: 5, finales: { sheikh: { route: "friend" } } }), "sheikh"), null);
}

// ---- シェイクの手紙: 段階の後・締めくくりの後に一度ずつ。読んだ手紙は二度届かない -------------------
{
  const s = save();
  assert.equal(sheikhBondLetterDue(s), null);
  recordDubaiBondRead(s, "ch5_sheikh_bond_1");
  assert.equal(sheikhBondLetterDue(s), null);
  recordDubaiBondRead(s, "ch5_sheikh_bond_2");
  assert.equal(sheikhBondLetterDue(s), "ch5_dubai_letter_bond_1");
  assert(recordSheikhBondLetter(s, "ch5_dubai_letter_bond_1"));
  assert(!recordSheikhBondLetter(s, "ch5_dubai_letter_again"), "いつもの手紙は記録しない");
  assert.equal(sheikhBondLetterDue(s), null);
  for (const scene of ["ch5_sheikh_bond_3", "ch5_sheikh_bond_4"]) recordDubaiBondRead(s, scene);
  assert.equal(sheikhBondLetterDue(s), "ch5_dubai_letter_bond_2");
  recordSheikhBondLetter(s, "ch5_dubai_letter_bond_2");
  assert.equal(sheikhBondLetterDue(s), null);
  s.finales.sheikh = { route: "friend", chapter: 5 };
  assert.equal(sheikhBondLetterDue(s), "ch5_dubai_letter_bond_3");
  recordSheikhBondLetter(s, "ch5_dubai_letter_bond_3");
  assert.equal(sheikhBondLetterDue(s), null);
  assert(dubaiBondRead(s, "ch5_sheikh_bond_4"), "手紙の記録で段階の既読を消さない");
}

// 署名は手紙の読了後にのみ有効。出発を取りやめて保存しても、次の到着で選んだ絵を一度だけ見る。
{
  const scripts = byId("sheikh_bond");
  const letter = scripts.ch5_dubai_letter_bond_3;
  const options = letter.lines.find(line => line.id === "ch5_sheikh_signature").choices;
  assert.deepEqual(options.map(option => option.next), ["grape", "water", "bag"]);
  const old = save();
  recordSheikhBondLetter(old, letter.dialogue_id);
  assert.equal(sheikhReplyDue(old), null, "過去の手紙で署名を選んでいない");
  for (const option of options) {
    const s = save();
    const { flag } = letter.branches[option.next].find(line => line.type === "set_flag");
    assert.equal(classifyFlag(flag), "progression");
    s.flags[flag] = true;
    assert.equal(sheikhReplyDue(s), null, "手紙の中断");
    recordSheikhBondLetter(s, letter.dialogue_id);
    receiveDubaiLetter(s);
    const loaded = JSON.parse(JSON.stringify(s));
    assert.deepEqual(dubaiTripStatus(loaded), { ok: true, letter: null });
    useDubaiTicket(loaded);
    const id = sheikhReplyDue(loaded);
    assert.equal(id, "ch5_sheikh_framed_reply");
    const scene = scripts[id];
    let lines = scene.lines;
    for (let i = 0; i < 2; i++) {
      const gate = lines.find(line => line.type === "condition");
      if (!gate) break;
      lines = scene.branches[loaded.flags[gate.flag] ? gate.next_true : gate.next_false];
    }
    assert.equal(lines, scene.branches[option.next]);
    assert(recordDubaiBondRead(loaded, id));
    assert.equal(sheikhReplyDue(loaded), null);
  }
}

// ---- 台本: すべての段階・締めくくり・手紙があり、話者と連絡先の交換がそろっている ----------------------
{
  const taiyo = byId("taiyo_bond"), sheikh = byId("sheikh_bond");
  for (const id of TAIYO_BOND_IDS) assert(taiyo[id]?.lines?.length, `taiyo_bond.json: ${id}`);
  for (const id of SHEIKH_BOND_IDS) assert(sheikh[id]?.lines?.length, `sheikh_bond.json: ${id}`);
  const all = d => [...d.lines, ...Object.values(d.branches || {}).flat()];
  for (const id of TAIYO_BOND_IDS) assert(all(taiyo[id]).some(line => line.speaker === "da_silva"), `${id}: 太陽が話す`);
  for (const id of DUBAI_BOND_STORIES.sheikh.map(entry => entry.scene).concat(DUBAI_BOND_FINALES.sheikh)) {
    assert(all(sheikh[id]).some(line => line.speaker === "sheikh"), `${id}: シェイクが話す`);
  }
  assert.deepEqual(taiyo[DUBAI_BOND_FINALES.da_silva].metadata?.bond_finale, "da_silva");
  assert.deepEqual(sheikh[DUBAI_BOND_FINALES.sheikh].metadata?.bond_finale, "sheikh");
  // 太陽の連絡先はFESTAの♥2の段階で、分岐の外（必ず通る位置）で交換する
  assert(taiyo.ch4_festa_bond_2.lines.some(line => line.type === "set_flag" && line.flag === "_lime_contact_da_silva"));
  // 第4章でFESTAに通わなかった人は、第5章の最初の段階で交換する（BLC05）。交換済みの人には交換し直さない。
  {
    const scene = taiyo.ch5_taiyo_bond_4, gate = scene.lines.at(-1);
    assert.deepEqual([gate.type, gate.condition_type, gate.flag], ["condition", "flag", "_lime_contact_da_silva"]);
    assert(scene.branches[gate.next_false].some(line => line.type === "set_flag" && line.flag === "_lime_contact_da_silva"));
    assert.deepEqual(scene.branches[gate.next_true], [], "交換済みなら何も足さない");
    assert(!scene.lines.some(line => line.type === "set_flag"), "分岐の外では交換しない");
  }
  // 既存の場面との食い違いを残さない（BLC05）
  {
    const body = dialogue => all(dialogue).map(line => line.text || "").join("\n");
    const ch5 = byId("ch5_dubai");
    // 屋敷のコーヒーは第4章の結末（ch4_ending）で一度出されている。初めての味として書かない
    assert.doesNotMatch(body(sheikh.ch5_sheikh_bond_2), /思ったより苦くて/);
    assert.match(body(sheikh.ch5_sheikh_bond_2), /大会のあとに頂いた時も/);
    // 「友人」は締めくくりで初めて口にする。巡回の手紙で先に使わない
    assert.match(body(sheikh.ch5_sheikh_bond_finale), /君は、私の友人だ/);
    for (const id of ["ch5_dubai_letter", "ch5_dubai_letter_again", "ch5_dubai_letter_again_b"]) assert.doesNotMatch(body(ch5[id]), /友人/, id);
    // 太陽の出身は、はじめが訊く前に本人が言う
    const festa2 = taiyo.ch4_festa_bond_2.lines.map(line => line.text || "");
    assert(festa2.findIndex(t => /ブラジルの生まれ/.test(t)) < festa2.findIndex(t => /ブラジルでも/.test(t)));
  }
  // FESTA（大会前）の段階で、審査員だと明かさない（2026-11-07 オーナー指示）
  for (const id of FESTA_BOND_IDS) assert(!/審査/.test(JSON.stringify(all(taiyo[id]))), `${id}: 大会前に審査員だと言わない`);
  assert.deepEqual(SHEIKH_BOND_LETTERS.map(letter => letter.scene), ["ch5_dubai_letter_bond_1", "ch5_dubai_letter_bond_2", "ch5_dubai_letter_bond_3"]);
}

// ---- 配線: 締めくくり・贈り物・前提・保存の分類 ------------------------------------------------------
{
  const bonds = text("../js/daily/bonds.js");
  assert.match(bonds, /da_silva: \{ dialogue: DUBAI_BOND_FINALES\.da_silva, gift: "suyaki_da_silva" \}/);
  assert.match(bonds, /sheikh: \{ dialogue: DUBAI_BOND_FINALES\.sheikh, gift: "suyaki_sheikh" \}/);
  assert.match(bonds, /id === "da_silva" \|\| id === "sheikh" \? dubaiBondStoriesDone\(state, id\)/);
  const gear = read("../../data/equipment.json").equipment;
  const flavors = new Set((read("../../data/flavors.json").flavors || read("../../data/flavors.json")).map(f => f.id));
  for (const [id, who, flavor] of [["suyaki_da_silva", "da_silva", "passion_fruit"], ["suyaki_sheikh", "sheikh", "grape"]]) {
    const gift = gear.find(e => e.id === id);
    assert.equal(gift?.gift?.from, who, id);
    assert.equal(gift.gift.flavor, flavor, id);
    assert(flavors.has(flavor), `${id}: ${flavor} is a real flavor`);
    assert(gift.unsellable && gift.not_for_sale && gift.art === "suyaki_hagal", id);
  }
  assert.equal(classifyFlag(DUBAI_BOND_FLAG), "progression");
  assert.equal(classifyFlag("_lime_contact_da_silva"), "person");
  const ch4 = text("../js/chapters/ch4-dubai-daily.js"), ch5 = text("../js/chapters/ch5-dubai.js");
  assert.match(ch4, /readDialogues\("taiyo_bond", FESTA_BOND_IDS\)/);
  assert.match(ch4, /visitAffinity\(festaBond \? "story" : "talk"\)/);
  assert.match(ch5, /readDialogues\("sheikh_bond", SHEIKH_BOND_IDS\), readDialogues\("taiyo_bond", TAIYO_BOND_IDS\)/);
  assert.match(ch5, /sheikhBondLetterDue\(state\)/);
}

console.log("PASS dubai bonds: stage order per place, records, finale prerequisites, MENU stages, Sheikh letters, scripts, wiring");
