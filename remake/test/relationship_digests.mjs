// #5332: 好感度イベントのダイジェスト。原稿（data/relationship_digests.json）の決まりと、記録・選び方・保存の正し方を
// データと純粋な関数だけで確かめる（ブラウザ不要）。実際の会話エンジンでの記録とMENUの画面は browser/relationship_digests.mjs。
import assert from "node:assert/strict";
import fs from "node:fs";
import { AFFINITY_CHARACTERS, sanitizeRelationshipDigests } from "../js/core/state.js";
import { indexRelationshipDigests, pickRelationshipDigest, recordRelationshipDigests, relationshipDigestLog } from "../js/core/relationship-digests.js";
import { STATE_KEY_RULES } from "../js/core/carry.js";

const root = new URL("../../", import.meta.url);
const readJson = path => JSON.parse(fs.readFileSync(new URL(path, root), "utf8"));
const raw = readJson("data/relationship_digests.json");
const scenes = new Map(fs.readdirSync(new URL("data/dialogue/", root)).filter(f => f.endsWith(".json"))
  .flatMap(f => readJson(`data/dialogue/${f}`).dialogues || []).map(s => [s.dialogue_id, s]));
const characters = new Set(readJson("data/characters.json").map(c => c.id));
// 友人の一服は台本ファイルではなく remake/data/friends.json の hangouts を合成再生する（daily/bonds.js）。
// 台本IDは remake_friend_<相手>_<回番号>。実在（相手と回番号の範囲）は friends.json で確かめる。
const friendHangouts = new Map();
for (const [char, f] of Object.entries(readJson("remake/data/friends.json").friends || {})) {
  (f.hangouts || []).forEach((_, i) => friendHangouts.set(`remake_friend_${char}_${i + 1}`, char));
}

// 場面内のすべての行（分岐・入れ子を含む）。
const rows = node => {
  if (Array.isArray(node)) return node.flatMap(rows);
  if (!node || typeof node !== "object") return [];
  return [node, ...Object.values(node).flatMap(rows)];
};
const width = s => [...s].reduce((n, ch) => n + (ch.codePointAt(0) <= 0xff ? 0.5 : 1), 0);
// 縦画面の詳細で2行に収まる長さ（390×844・320×568 の実画面で確かめた幅）。
const TEXT_MAX = 34, TITLE_MAX = 12;

// 1) 原稿の決まり
assert(Array.isArray(raw.digests) && raw.digests.length > 0, "原稿がある");
const ids = new Set();
const byDialogue = new Map();
for (const d of raw.digests) {
  assert(typeof d.id === "string" && /^[a-z0-9_]+$/.test(d.id), `id: ${d.id}`);
  assert(!ids.has(d.id), `duplicate digest id: ${d.id}`);
  ids.add(d.id);
  assert(characters.has(d.char_id), `${d.id}: unknown char ${d.char_id}`);
  assert(AFFINITY_CHARACTERS.includes(d.char_id) || d.char_id === "sumi", `${d.id}: ${d.char_id} は好感度の相手ではない`);
  const scene = scenes.get(d.dialogue_id);
  if (friendHangouts.has(d.dialogue_id)) {
    assert.equal(friendHangouts.get(d.dialogue_id), d.char_id, `${d.id}: 一服の相手が台本IDと違う`);
  } else {
    assert(scene, `${d.id}: missing scene ${d.dialogue_id}`);
    assert(!scene.metadata?.preview_only, `${d.id}: ${d.dialogue_id} は未接続のプレビュー`);
  }
  assert(typeof d.title === "string" && d.title && width(d.title) <= TITLE_MAX, `${d.id}: title は全角${TITLE_MAX}字まで`);
  for (const key of ["talk", "parting", "impression"]) {
    const text = d[key];
    assert(typeof text === "string" && text.trim(), `${d.id}: ${key} が空`);
    assert(width(text) <= TEXT_MAX, `${d.id}: ${key} は全角${TEXT_MAX}字まで（${width(text)}字）: ${text}`);
    assert(!/\n|<br/i.test(text), `${d.id}: ${key} に手動の改行を入れない`);
  }
  assert(/^（[^（）]+）$/.test(d.impression), `${d.id}: はじめの感想は心の声（（）で閉じる）`);
  assert(!/。）$/.test(d.impression), `${d.id}: 心の声の末尾に「。」を付けない`);
  for (const field of ["branches", "covers"]) {
    if (d[field] === undefined) continue;
    assert(Array.isArray(d[field]) && d[field].length, `${d.id}: ${field} は空でない配列`);
    for (const key of d[field]) {
      assert(scene && (Object.hasOwn(scene.branches || {}, key) || scenes.has(key)), `${d.id}: ${d.dialogue_id} に枝 ${key} が無い`);
    }
  }
  if (!byDialogue.has(d.dialogue_id)) byDialogue.set(d.dialogue_id, []);
  byDialogue.get(d.dialogue_id).push(d);
}
for (const [dialogueId, list] of byDialogue) {
  const scene = scenes.get(dialogueId);
  if (!scene) continue; // 一服（friends.json の合成再生）は枝も大会前後も無い。実在は上の検査で確かめた。
  // 枝の無い既定の件は1つまで。同じ枝を2件で取り合わない。
  assert(list.filter(d => !d.branches).length <= 1, `${dialogueId}: 既定の件が2つ以上`);
  const claimed = list.flatMap(d => d.branches || []);
  assert.equal(new Set(claimed).size, claimed.length, `${dialogueId}: 同じ枝を2件が受け持っている`);
  // 交流の時系列ルール: 大会の前後で分かれる台本は、両方の枝をどれかの件に書く（読んでいない枝の中身を出さない）。
  // どちらの枝でも同じ文でよい件は covers に書いて、確かめた印にする（covers は選ぶ時には使わない）。
  const checked = new Set([...claimed, ...list.flatMap(d => d.covers || [])]);
  for (const cond of rows(scene.lines).concat(rows(scene.branches || {})).filter(r => r.type === "condition" && r.condition_type === "tournament_finished")) {
    for (const key of [cond.next_true, cond.next_false].filter(Boolean)) {
      assert(checked.has(key), `${dialogueId}: 大会の${key === cond.next_true ? "後" : "前"}の枝 ${key} を受け持つダイジェストが無い`);
    }
  }
  // 選択や分岐で終わり方が分かれる台本は、どの枝を読んでも1件が選ばれる（branches の件だけなら、どれかに当たる）。
  for (const d of list) for (const key of d.covers || []) {
    assert(!claimed.includes(key), `${d.id}: ${key} は branches と covers の両方にある`);
  }
}

// 2) 読んだ枝に合う1件を選ぶ
const catalog = indexRelationshipDigests(raw);
assert.equal(pickRelationshipDigest("ch1_sumi_secret", new Set(["ask_before_tournament"]), catalog).id, "ch1_sumi_secret_before");
assert.equal(pickRelationshipDigest("ch1_sumi_secret", new Set(["ask_after_tournament"]), catalog).id, "ch1_sumi_secret_after");
assert.equal(pickRelationshipDigest("ch1_sumi_secret", new Set(), catalog), null, "どの枝も読んでいなければ選ばない");
assert.equal(pickRelationshipDigest("ch1_tsumugi_first", new Set(["serve_quiet", "seat_after", "cat_after"]), catalog).id, "ch1_tsumugi_first_after");
assert.equal(pickRelationshipDigest("ch1_rio_first", new Set(["shop_new_open"]), catalog).id, "ch1_rio_first", "枝の無い件は、どの枝でも選ぶ");
assert.equal(pickRelationshipDigest("ch1_tutorial_unknown", new Set(), catalog), null);

// 3) 記録: 読んだ順に残し、読み直しは最後へ移す。章とその日の見出しを残す。
const save = { chapter: 1, day: 3, flags: {}, relationshipDigests: [] };
const taken = new Map([["ch1_sumi_secret", new Set(["ask_before_tournament"])]]);
assert.deepEqual(recordRelationshipDigests(save, ["ch1_rio_first"], new Map(), catalog), ["ch1_rio_first"]);
save.day = 4;
assert.deepEqual(recordRelationshipDigests(save, ["ch1_sumi_secret", "ch1_sumi_secret"], taken, catalog), ["ch1_sumi_secret_before"], "同じ台本の jump 戻りで二重に残さない");
assert.deepEqual(recordRelationshipDigests(save, ["ch1_tutorial_unknown"], new Map(), catalog), [], "原稿の無い会話は残さない");
assert.deepEqual(save.relationshipDigests, [
  { id: "ch1_rio_first", chapter: 1, when: "DAY 3" },
  { id: "ch1_sumi_secret_before", chapter: 1, when: "DAY 4" },
]);
save.day = 6;
recordRelationshipDigests(save, ["ch1_rio_first"], new Map(), catalog);
assert.deepEqual(save.relationshipDigests.map(e => e.id), ["ch1_sumi_secret_before", "ch1_rio_first"], "読み直しは最後へ移す");
assert.equal(save.relationshipDigests.at(-1).when, "DAY 6");
const log = relationshipDigestLog({ relationshipDigests: [...save.relationshipDigests, { id: "removed_digest" }] }, catalog);
assert.deepEqual(log.map(e => e.id), ["ch1_rio_first", "ch1_sumi_secret_before"], "新しい順・原稿の消えた件は出さない");
assert.equal(log[0].digest.title, "モルモットの契約");
assert.deepEqual(relationshipDigestLog({}, catalog), [], "記録の無い旧保存は空");

// 4) 保存の正し方と周回
assert.deepEqual(sanitizeRelationshipDigests(undefined), []);
assert.deepEqual(sanitizeRelationshipDigests({ ch1_rio_first: true }), []);
assert.deepEqual(sanitizeRelationshipDigests([null, 3, { id: "" }, { id: "a", chapter: 0, when: 5 }, { id: "b", chapter: 2, when: "DAY 1" }, { id: "a", chapter: 3, when: "DAY 2" }]),
  [{ id: "b", chapter: 2, when: "DAY 1" }, { id: "a", chapter: 3, when: "DAY 2" }]);
assert.equal(STATE_KEY_RULES.relationshipDigests?.verdict, "reset", "周回では交流の思い出と同じく消す");

console.log(`[relationship digests] ${raw.digests.length} digests / ${byDialogue.size} events: PASS`);
