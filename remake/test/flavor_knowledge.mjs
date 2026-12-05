// 熟練度で分かっていく葉の情報（2026-12-04 FMI01〜03）。
// 買ったばかり（★1）はざっくり、★が上がるごとに分かることが増え、減らない。効き目の数字は採点と同じ。
import assert from "node:assert/strict";
import fs from "node:fs";
import { flavorFeatures } from "../js/craft/flavor-profile.js";
import { flavorThermalGuide } from "../js/craft/temperature-model.js";
import { flavorKnowledge, roughRange, KNOWLEDGE_UNLOCKS, KNOWLEDGE_MAX } from "../js/craft/flavor-knowledge.js";
import { MASTERY_THRESHOLDS, MASTERY_EFFECT_MAX, masteryLevel, mixMasteryProfile } from "../js/core/flavor-mastery.js";

const flavors = JSON.parse(fs.readFileSync(new URL("../../data/flavors.json", import.meta.url))).flavors;
const byId = Object.fromEntries(flavors.map(f => [f.id, f]));
const near = (a, b) => Math.abs(a - b) < 1e-9;

// ★1の幅は「控えめ・中ほど・強め」、★2は2きざみ。どちらも本当の値を含む。
assert.deepEqual(roughRange(0, 1), [0, 3]);
assert.deepEqual(roughRange(2.9, 1), [0, 3]);
assert.deepEqual(roughRange(3, 1), [3, 6]);
assert.deepEqual(roughRange(6, 1), [6, 10]);
assert.deepEqual(roughRange(10, 1), [6, 10]);
assert.deepEqual(roughRange(10, 2), [8, 10]);
assert.deepEqual(roughRange(5, 2), [4, 6]);
assert.deepEqual(roughRange(5, 3), [5, 5]);

const known = k => [k.heatNote, k.width, k.tempBand, k.life].filter(Boolean).length + k.tags.length + (k.rough ? 0 : 1);

for (const flavor of flavors) {
  const feature = flavorFeatures(flavor), thermal = flavorThermalGuide(flavor);
  const at = Object.fromEntries([1, 2, 3, 4, 5].map(level => [level, flavorKnowledge(flavor, level)]));

  // ★1: 買ったばかり。特徴は1つまで、強さは3つの幅、熱の合わせ方・適温幅・温度帯・持ちは分からない
  assert(at[1].tags.length <= 1 && at[1].tags.every(t => feature.tags.includes(t)), `${flavor.id}: ★1 shows at most one tag`);
  assert.equal(at[1].rough, true);
  at[1].axes.forEach((axis, i) => {
    assert.equal(axis.value, undefined, `${flavor.id}: ★1 hides the exact strength`);
    assert(axis.low < axis.high && axis.low <= feature.axes[i].value && feature.axes[i].value <= axis.high, `${flavor.id}: ★1 range contains the real value`);
    assert(axis.high - axis.low >= 3, `${flavor.id}: ★1 range is rough`);
  });
  assert.equal(at[1].heatNote, null);
  assert.equal(at[1].width, null);
  assert.equal(at[1].tempBand, null);
  assert.equal(at[1].life, null);
  assert.deepEqual(at[1].next, { level: 2, text: KNOWLEDGE_UNLOCKS[2] });
  assert.deepEqual(at[1].effect, { aroma: 0, tournament: 0 });

  // ★2: 熱の合わせ方。強さは2きざみ
  assert.deepEqual(at[2].tags, feature.tags.slice(0, 2));
  assert.equal(at[2].heatNote, feature.heatNote);
  at[2].axes.forEach((axis, i) => assert(axis.high - axis.low === 2 && axis.low <= feature.axes[i].value && feature.axes[i].value <= axis.high));
  assert.equal(at[2].width, null);

  // ★3: 正確な強さと適温幅
  assert.equal(at[3].rough, false);
  assert.deepEqual(at[3].axes.map(a => a.value), feature.axes.map(a => a.value));
  assert.equal(at[3].width, thermal.widthLabel);
  assert.equal(at[3].tempBand, null);

  // ★4: 得意な温度帯（どの葉にもある）。温度で表情が変わる葉はその表情も
  assert.equal(at[4].tempBand, thermal.tempBandLabel);
  assert.equal(!!at[4].thermalNote, !!feature.thermalNote);
  assert.equal(at[4].trait, thermal.traitLabel || null);
  assert.equal(at[3].thermalNote, null);
  assert.equal(at[4].life, null);

  // ★5: 葉の持ち。もう次は無い
  assert.match(at[5].life, /^(ふつう|傷みにくい|傷みやすい)/);
  assert.equal(at[5].next, null);

  // 分かることは★とともに増え、減らない
  for (let level = 2; level <= KNOWLEDGE_MAX; level++) {
    assert(known(at[level]) > known(at[level - 1]) || at[level].thermalNote || at[level].trait, `${flavor.id}: ★${level} reveals something new`);
    assert(known(at[level]) >= known(at[level - 1]), `${flavor.id}: ★${level} never hides what ★${level - 1} showed`);
  }

  // 札に書く熟練の効き目は、その葉だけで作った時の採点と同じ
  for (let level = 1; level <= KNOWLEDGE_MAX; level++) {
    const save = { flavorMastery: { [flavor.family || flavor.id]: MASTERY_THRESHOLDS[level - 1] } };
    assert.equal(masteryLevel(save, flavor.id, byId), level);
    const profile = mixMasteryProfile(save, { [flavor.id]: 12 }, byId);
    assert(near(profile.aromaBonus, at[level].effect.aroma) && near(profile.bonus, at[level].effect.tournament), `${flavor.id}: card effect matches scoring at ★${level}`);
  }
}
assert.deepEqual(flavorKnowledge(byId.mint, 5).effect, { aroma: MASTERY_EFFECT_MAX.aroma, tournament: MASTERY_EFFECT_MAX.tournament });
// 範囲外の熟練度は★1〜5に収める
assert.equal(flavorKnowledge(byId.mint, 0).level, 1);
assert.equal(flavorKnowledge(byId.mint, 9).level, 5);

// 熟練度は系統ごと。同じ味のメーカー違いを使い込んでいれば、新しい缶でもよく分かる
const family = flavors.find(f => f.family && flavors.some(g => g.id !== f.id && g.family === f.family));
if (family) {
  const sibling = flavors.find(g => g.id !== family.id && g.family === family.family);
  const save = { flavorMastery: { [family.family]: MASTERY_THRESHOLDS[3] } };
  assert.equal(masteryLevel(save, sibling.id, byId), 4, "A sibling can of a used family is already known");
}

console.log(`PASS: flavor knowledge by mastery (${flavors.length} leaves × ★1〜5): rough when new, more with each star, effect matches scoring`);
