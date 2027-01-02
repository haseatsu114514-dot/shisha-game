// Issue #620: メーカー8社・天井統一採点式・炭差別化・廃止パイプ返金移行・審査員最終得点式の回帰テスト
// node remake/test/craft_scoring_spec.mjs
import assert from "node:assert/strict";
import fs from "node:fs";

globalThis.document ||= { addEventListener() {} };
globalThis.window ||= {};

const { formatForChapter } = await import("../js/craft/tournament-format.js");
const { DB } = await import("../js/core/data.js");
const { state, newGame, setState } = await import("../js/core/state.js");
const { MAKER_SPECS, makerOfFlavor, makerMixProfile, flavorVarianceDelta, compareEquipment, flavorThermalGuide } = await import("../js/craft/temperature-model.js");
const { coalWarmth } = await import("../js/craft/coals.js");
const { flavorFamilyGrams, giftBowlEffect, computeShisha, bonusOf, finalize } = await import("../js/craft/score.js");
const { hasStartupShortfall } = await import("../js/craft/pull.js");
const { temperatureAfterSteam } = await import("../js/craft/conditions.js");
const { HEAT_GRADES, evaluateCoalTiming, coalJustSeconds, phaseOf } = await import("../js/craft/heat_logic.js");
const { craftRankThresholds } = await import("../js/craft/common.js");
const { skippedFoilResult } = await import("../js/craft/holes_logic.js");
const { improvementOf } = await import("../js/craft/advice.js");
const { advanceToChapterTwo } = await import("../js/chapters/ch2-progress.js");
const { advanceToChapterThree } = await import("../js/chapters/ch3-progress.js");
const { evaluateMix, isSuyakiBowl } = await import("../js/craft/steps.js");
const { judgeLiking, likingPoints } = await import("../js/craft/judge-liking.js");

const flavors = JSON.parse(fs.readFileSync(new URL("../../data/flavors.json", import.meta.url), "utf8")).flavors;
const equipment = JSON.parse(fs.readFileSync(new URL("../../data/equipment.json", import.meta.url), "utf8")).equipment;
const recipes = JSON.parse(fs.readFileSync(new URL("../../data/recipes.json", import.meta.url), "utf8")).recipes;
const characters = JSON.parse(fs.readFileSync(new URL("../../data/characters.json", import.meta.url), "utf8"));

DB.flavors = flavors;
DB.flavorById = Object.fromEntries(flavors.map((f) => [f.id, f]));
DB.equipment = equipment;
DB.equipById = Object.fromEntries(equipment.map((e) => [e.id, e]));
DB.recipes = recipes;
DB.characters = Object.fromEntries(characters.map((c) => [c.id, c]));

// 1. データ整合性: メーカー8社・表記統一・禁止語チェック
assert.equal(flavors.length, 113); // 店売り96種と支給・旧在庫・演出用など17種。
const expectedPrefixToMaker = {
  "アルファーヘブン": "af",
  "ドバジ": "dobaj",
  "アフサール": "afsahr",
  "ナイトサイド": "nightside",
  "フォースフェクタ": "forcefect",
  "フワリ": "fuwari",
  "OP": "onepan",
  "ジビィエール": "jibier",
};
for (const f of flavors) {
  assert(f.maker in MAKER_SPECS, `Invalid maker on ${f.id}: ${f.maker}`);
  assert.equal(f.leaf, ["dark_earlgrey", "siga"].includes(f.id) ? "dark" : "blond");
  assert(!f.name.includes("ドバージュ") && !f.name.includes("アブサル"), `Legacy brand name in ${f.id}: ${f.name}`);
  assert(!f.description.includes("キレ"), `Forbidden word キレ in ${f.id}: ${f.description}`);
  assert(!f.description.includes("配合"), `Ununified word 配合 in ${f.id}: ${f.description}`);

  // 全商品の表示名と所属（maker）の完全整合
  const prefix = f.name.split(" ")[0];
  const expectedMaker = expectedPrefixToMaker[prefix];
  assert(expectedMaker, `Unknown maker prefix in flavor name: ${f.name}`);
  assert.equal(f.maker, expectedMaker, `Flavor ${f.id} maker (${f.maker}) does not match display name prefix ${prefix}`);
  assert.equal(makerOfFlavor(f.id), f.maker, `makerOfFlavor(${f.id}) != ${f.maker}`);

  // ショップ案内・温度帯ガイドの整合性
  const guide = flavorThermalGuide(f);
  assert.equal(guide.makerLabel, MAKER_SPECS[f.maker].label, `guide.makerLabel for ${f.id} != ${MAKER_SPECS[f.maker].label}`);
  if (MAKER_SPECS[f.maker].widthFactor >= 1.10) {
    assert.match(guide.widthLabel, /広め/);
  } else if (MAKER_SPECS[f.maker].widthFactor <= 0.80) {
    assert.match(guide.widthLabel, /狭め/);
  } else {
    assert.match(guide.widthLabel, /標準/);
  }
}

// 修正対象12商品の所属・温度帯幅・単社加算の回帰テスト
const candidateMakers = {
  vanilla: "af",
  coconut: "af",
  mango: "af",
  rose: "af",
  peach: "af",
  melon: "dobaj",
  banana: "af",
  lychee: "afsahr",
  peppermint_shake: "forcefect",
  cinnamon: "af",
  clove: "afsahr",
  basil: "dobaj",
};
for (const [fid, expected] of Object.entries(candidateMakers)) {
  assert.equal(DB.flavorById[fid].maker, expected, `Candidate ${fid} maker != ${expected}`);
  const prof = makerMixProfile({ mix: { [fid]: 12 }, equip: { bowl: "silicone_bowl", hms: "lotos_hagal", charcoal: "flat_charcoal" } });
  const spec = MAKER_SPECS[expected];
  const width = spec.widthFactor + spec.varianceGain * flavorVarianceDelta(fid);
  assert.equal(prof.makerWidth, width, `Candidate ${fid} makerWidth != ${width}`);
}

for (const r of recipes) {
  assert(!/キレ/.test(`${r.name}${r.impression}`), `Forbidden word キレ in recipe ${r.id}`);
}
assert.equal(DB.equipById.lotos_hagal.name, "ロートスHMD");
assert.equal(DB.equipById.winkwink_hagal.name, "ビッグタヌキッシュリッド");
assert.equal(DB.equipById.harry_the_moon.name, "ハリーザムーン");
assert.equal(DB.characters.uezono.name, "上園 文太郎");
// #1947 R9 / #1984: guard only the withdrawn descriptions on retired pipes.
const withdrawnPipeDescriptions = {
  pipe_middle: "少し値が張るが 気密性が高く味と煙が安定する 大会では専門評価に少し補正が入る",
  pipe_high: "美しさと実用性を兼ね備えた名機 味の輪郭と見栄えに補正が入る",
  pipe_highest: "限られた職人しか作れない特注品 味 煙 プレゼンすべてに高い補正が入る",
};
const withdrawnPipeClaims = {
  pipe_middle: "大会では専門評価に少し補正が入る",
  pipe_high: "味の輪郭と見栄えに補正が入る",
  pipe_highest: "味 煙 プレゼンすべてに高い補正が入る",
};
function revivesWithdrawnPipeCopy({ id, description }) {
  if (!Object.hasOwn(withdrawnPipeClaims, id)) return false;
  const unquoted = String(description || "").replace(/「[^」]*」|『[^』]*』|“[^”]*”|‘[^’]*’|"[^"]*"|'[^']*'/g, "引用");
  const claim = withdrawnPipeClaims[id];
  for (let at = unquoted.indexOf(claim); at >= 0; at = unquoted.indexOf(claim, at + claim.length)) {
    if (!/^ ?(?:わけではない|ことはない|とは限らない|とは言えない|とは断定できない|という説明は誤り)/.test(unquoted.slice(at + claim.length))) return true;
  }
  return false;
}
for (const pid of ["pipe_middle", "pipe_high", "pipe_highest"]) {
  assert.equal(DB.equipById[pid].deprecated, true);
  assert.equal(DB.equipById[pid].not_for_sale, true);
  const oldCopy = withdrawnPipeDescriptions[pid];
  assert(revivesWithdrawnPipeCopy({ id: pid, description: oldCopy }));
  assert(revivesWithdrawnPipeCopy({ id: pid, description: `${DB.equipById[pid].description} ${withdrawnPipeClaims[pid]}` }));
  assert(!revivesWithdrawnPipeCopy(DB.equipById[pid]), `${pid} must not restore its old scoring claim`);
  assert(!revivesWithdrawnPipeCopy({ id: pid, description: `「${oldCopy}」は旧説明` }));
  assert(!revivesWithdrawnPipeCopy({ id: pid, description: `「${withdrawnPipeClaims[pid]}」は旧説明` }));
  assert(!revivesWithdrawnPipeCopy({ id: pid, description: `"${withdrawnPipeClaims[pid]}" は旧説明` }));
  assert(!revivesWithdrawnPipeCopy({ id: pid, description: `${withdrawnPipeClaims[pid]}わけではない` }));
  assert(!revivesWithdrawnPipeCopy({ id: pid, description: `${withdrawnPipeClaims[pid]}ことはない` }));
  assert(revivesWithdrawnPipeCopy({ id: pid, description: `${withdrawnPipeClaims[pid]}わけではない だが ${withdrawnPipeClaims[pid]}` }));
  assert(!revivesWithdrawnPipeCopy({ id: "harry_the_moon", description: oldCopy }));
}
assert(!revivesWithdrawnPipeCopy(DB.equipById.hagal_80beat));

// 2. メーカー8社・基本の加算（単社時は主要6社が +2.50、ドバジが +0.80、ONE PANが +1.50）
const sampleByMaker = {
  af: ["double_apple", 2.5],
  dobaj: ["cappuccino", 0.8],
  afsahr: ["jasmine", 2.5],
  forcefect: ["peppermint_shake", 2.5],
  nightside: ["nightside_earlgrey", 2.5],
  fuwari: ["white_gummy_bear", 2.5],
  onepan: ["blue_guava", 1.5],
  jibier: ["yogurt", 2.5],
};
for (const [maker, [fid, expectedDelta]] of Object.entries(sampleByMaker)) {
  assert.equal(DB.flavorById[fid].maker, maker, `real flavor required for ${maker}`);
  const prof = makerMixProfile({ mix: { [fid]: 12 }, equip: { bowl: "silicone_bowl", hms: "lotos_hagal", charcoal: "flat_charcoal" } });
  assert.equal(prof.makerCount, 1);
  assert.equal(prof.widthPenalty, 1.0);
  assert.equal(prof.synergyScale, 1.0);
  assert.equal(prof.qualityCeilingDelta, expectedDelta, `Maker ${maker} ceiling delta != ${expectedDelta}`);
}

// 複数メーカー混合時も幅は加重平均。シナジー減衰は得点側だけに残す。
// ケースA: AF 6g (+2.50) + ドバジ 6g (+0.80) -> 2社（synergyScale: 0.90）
// qualityCeilingDelta = (0.5 * 2.50 + 0.5 * 0.80) * 0.90 = 1.485
const afDobaj = makerMixProfile({
  mix: { double_apple: 6, cappuccino: 6 },
  equip: { bowl: "silicone_bowl", hms: "lotos_hagal", charcoal: "flat_charcoal" },
});
assert.equal(afDobaj.makerCount, 2);
assert.equal(afDobaj.widthPenalty, 1);
assert.equal(afDobaj.synergyScale, 0.90);
assert.equal(afDobaj.qualityCeilingDelta, 1.485);

// ケースB: AF 6g + Forcefect 4g + Nightside 2g -> 3社（synergyScale: 0.78）
const multi = makerMixProfile({
  mix: { double_apple: 6, peppermint_shake: 4, nightside_earlgrey: 2 },
  equip: { bowl: "silicone_bowl", hms: "lotos_hagal", charcoal: "flat_charcoal" },
});
assert.equal(multi.makerCount, 3);
assert.equal(multi.widthPenalty, 1);
assert.equal(multi.synergyScale, 0.78);
assert.equal(multi.qualityCeilingDelta, 1.95); // 2.5 * 0.78 = 1.95

// 2-B. 実際の採点処理 computeShisha による加算天井・波及排除・丸めの回帰テスト
// 波及（安定性→持続力、吸いやすさ→煙量）の二重加算を排除したことで、
// 実際の得点式でも主要6社 = +2.500、ドバジ = +0.800 が正確に成立し、
// 丸め後の craftQuality も主要6社で同点、ドバジで適正な差分となることを検証する。
const baseCraftState = {
  water: 0.5,
  equip: { bowl: "silicone_bowl", hms: "lotos_hagal", charcoal: "flat_charcoal" },
  holes: { total: 22, evenness: 0.6, outerEven: 0.6, innerExcess: 0, score: 60, minimumComplete: true },
  heat: { heatPower: 50, heatStability: 50, burnRisk: 30, aromaRetention: 55, score: 60 },
  mixInfo: { score: 60, intensity: 5, total: 12 },
  pull: { score: 60, temp: 0.432, pulls: 3 },
  steam: { min: 5, hits: 2, score: 70 },
  care: { score: 60 },
  pack: "normal",
};
// OPの虹は提供時に確定する。調整で葉が傷んでも失効せず、過去の金が虹に化けることもない。
for (const [mix, bonus] of [[{ chili_sauce: 12 }, 4], [{ midsummer: 12 }, 4], [{ blue_guava: 6, final_free: 6 }, 4],
  [{ final_free: 6, vanilla: 6 }, 1.8], [{ vanilla: 12 }, 0]]) {
  const cs = { ...baseCraftState, mix };
  const { rainbow } = makerMixProfile(cs);
  const quality = (temp, fields = {}, leaf = {}) => computeShisha({ ...cs, leaf,
    pull: { ...cs.pull, inZone: true, temp, ...fields } }).craftQualityRaw;
  const gold = quality(rainbow[1] + 1e-6);
  assert.equal(Math.round((quality(rainbow[1]) - gold) * 10) / 10, bonus);
  assert.equal(quality(rainbow[1], { inRainbow: true }, { dmg: 6 }), quality(rainbow[1]));
  assert.equal(quality(rainbow[0], { inRainbow: false }), gold);
}
// 規定量による難しさは蒸らしと試喫の時間側にある。量だけで工程点は上下させない。
const standardCup = computeShisha({ ...baseCraftState, tastingVersion: 1, mix: { lemon: 12 } });
{
  const quality = (practiceKind, dmg, roomMatch = false) => computeShisha({ ...baseCraftState, practiceKind, roomMatch, mix: { lemon: 12 },
    pull: { ...baseCraftState.pull, inRainbow: false, inZone: true }, leaf: { dmg } }).craftQualityRaw;
  assert.equal(quality("versus", 0) - quality("versus", 6.5), 30); // 葉HP半減で5工程平均が6点低下
  assert.equal(quality("practice", 0), quality("practice", 6.5));
  assert.equal(quality("versus", 0, true), quality("versus", 6.5, true));
  for (const [multiplier, tutorial, expected] of [[1.15, false, .345], [1.4375, false, .43125], [1.05, true, .4725]]) {
    const start = 6.386234176903963;
    const width = coalJustSeconds(multiplier, tutorial, [], true);
    assert(Math.abs(width - expected) < 1e-12);
    assert.equal(coalJustSeconds(multiplier, tutorial), .5 * multiplier * (tutorial ? 1.5 : 1));
    for (const [at, phase] of [[start - .001, "pre"], [start, "just"], [start + width - .001, "just"], [start + width, "hot"]]) {
      assert.equal(phaseOf(at, width, start), phase);
      assert.equal(evaluateCoalTiming(at, start, width, { versusBalance: true }).phase, phase);
    }
  }
}
for (const chapter of [1, 2, 3, 4]) {
  const tournamentFormat = formatForChapter(chapter);
  const { grams } = tournamentFormat;
  const regulated = computeShisha({ ...baseCraftState, mode: "tournament", chapter, tournamentFormat,
    tastingVersion: 1, mix: { lemon: grams }, mixInfo: { ...baseCraftState.mixInfo, total: grams } });
  for (const stat of ["taste", "duration", "craftQualityRaw"]) assert.equal(regulated[stat], standardCup[stat]);
}
const outerOnlyCup = { ...baseCraftState, holes: { ...baseCraftState.holes, outer: 12, middle: 0, total: 12 } };
const phunnelCup = computeShisha({ ...outerOnlyCup, equip: { ...outerOnlyCup.equip, bowl: "hagal_80beat" } });
const straightCup = computeShisha({ ...outerOnlyCup, equip: { ...outerOnlyCup.equip, bowl: "suyaki_hagal" } });
assert.equal(phunnelCup.heatStability, straightCup.heatStability, "outer holes contribute equally to heat stability across bowl types");
assert.equal(phunnelCup.duration, straightCup.duration, "foil placement contributes equally to duration across bowl types");
const shishaResults = {};
for (const [maker, [fid]] of Object.entries(sampleByMaker)) {
  const cs = { ...baseCraftState, mix: { [fid]: 12 } };
  shishaResults[maker] = computeShisha(cs);
}
// 主要6社（af, afsahr, forcefect, nightside, fuwari, jibier）は craftQualityRaw が完全に一致し、丸め後の craftQuality も同点
const majorMakers = ["af", "afsahr", "forcefect", "nightside", "fuwari", "jibier"];
for (const m of majorMakers) {
  assert.equal(shishaResults[m].craftQualityRaw, shishaResults.nightside.craftQualityRaw,
    `Maker ${m} craftQualityRaw (${shishaResults[m].craftQualityRaw}) != nightside (${shishaResults.nightside.craftQualityRaw})`);
  assert.equal(shishaResults[m].craftQuality, shishaResults.nightside.craftQuality,
    `Maker ${m} rounded craftQuality (${shishaResults[m].craftQuality}) != nightside (${shishaResults.nightside.craftQuality})`);
}
// ドバジと主要6社の craftQualityRaw の差は仕様どおり +2.50 - +0.80 = 1.70
const rawDiff = shishaResults.af.craftQualityRaw - shishaResults.dobaj.craftQualityRaw;
assert(Math.abs(rawDiff - 1.70) < 0.005, `Raw craftQuality difference between AF and Dobaj (${rawDiff}) != 1.70`);
assert.equal(Math.round(rawDiff * 10) / 10, 1.7);

// 混合時（AF 6g + ドバジ 6g）の computeShisha 実測値検証
// 加重平均天井 delta = 1.485 なので、主要6社単独(+2.500)との差は 2.500 - 1.485 = 1.015
const shishaAfDobaj = computeShisha({ ...baseCraftState, mix: { double_apple: 6, cappuccino: 6 } });
const mixDiff = Math.round((shishaResults.af.craftQualityRaw - shishaAfDobaj.craftQualityRaw) * 1000) / 1000;
assert.equal(mixDiff, 1.015, `Mix diff between AF and AF+Dobaj (${mixDiff}) != 1.015`);

// 2-C. ドバジ特有の強み（初心者安心設計・高耐久・適温帯1.18倍）の検証
// ① MAKER_SPECS と ガイド表示（幅1.18倍、safePullsBonus: 1）
assert.equal(MAKER_SPECS.dobaj.widthFactor, 1.18);
assert.equal(MAKER_SPECS.dobaj.safePullsBonus, 1);
const dobajGuide = flavorThermalGuide(DB.flavorById.cappuccino);
assert.match(dobajGuide.widthLabel, /^広め（×1\.18・初心者でも適温に収めやすい）$/);
assert.match(dobajGuide.traitLabel, /高耐久（吸引許容4回・焦げリスク半減）/);

// ② 初心者プレイ（4回吸引 + 過熱発生時）の焦げ耐性・吸いすぎ耐性の比較
// 主要6社（AF等）: safePulls=3 なので4回目で +5、過熱で +12 の計 +17 burnRisk加算
// ドバジ: safePulls=4 なので4回目でも +0、過熱加算も半減(12 * 0.5 = 6)の計 +6 burnRisk加算（差分 11pt）
const afBeginner = computeShisha({ ...baseCraftState, mix: { double_apple: 12 }, pull: { score: 50, pulls: 4, over: true } });
const dobajBeginner = computeShisha({ ...baseCraftState, mix: { cappuccino: 12 }, pull: { score: 50, pulls: 4, over: true } });
assert.equal(afBeginner.burnRisk - dobajBeginner.burnRisk, 11, `AF beginner burnRisk (${afBeginner.burnRisk}) - Dobaj (${dobajBeginner.burnRisk}) != 11`);

// 49/50/51% keeps the existing rounded pull allowance and proportionate overheating reduction.
const { temperatureBands, temperatureFitness } = await import("../js/craft/temperature-model.js");
const { pullResult, OVER_PULL_PENALTY } = await import("../js/craft/conditions.js");
for (const ratio of [.49, .5, .51]) {
  const cs = { ...baseCraftState, mix: { double_apple: 12 * (1 - ratio), cappuccino: 12 * ratio } };
  const bands = temperatureBands(cs), profile = makerMixProfile(cs), safe = ratio < .5 ? 3 : 4;
  assert.equal(profile.safePullsBonus, safe - 3);
  assert.equal(pullResult(bands.center, 4, 0, bands, safe).score, ratio < .5 ? 100 - OVER_PULL_PENALTY : 100);
  const risk = (temp, pulls) => computeShisha({ ...cs, pull: { temp, pulls, score: 80, over: false } }).burnRisk;
  const low = risk(bands.center, 3);
  assert.equal(risk(bands.center, 4) - low, ratio < .5 ? 5 : 0);
  assert.equal(risk(bands.ideal[1], 3), low);
  assert.equal(risk(bands.ideal[1] + 1e-9, 3) - low, Math.round(12 * (1 - .5 * ratio)));
  assert.equal(profile.qualityCeilingDelta, Math.round(((1 - ratio) * 2.5 + ratio * .8) * .9 * 1000) / 1000);
}
// Saturated attributes and final integer rounding retain their original semantics; no Dobaj 85 cap.
const strong = { ...baseCraftState, mix: { cappuccino: 12 }, mixInfo: { score: 100, intensity: 10, total: 30 },
  holes: { total: 24, outerEven: 1, innerExcess: 0, inner: 0, minimumComplete: true },
  heat: { heatPower: 100, heatStability: 100, burnRisk: 0, aromaRetention: 100 },
  steam: { seconds: 540, hits: 0, score: 100 }, care: { score: 100 }, pack: "firm",
  pull: { temp: .432, pulls: 2, score: 100 } };
const saturated = computeShisha(strong);
assert.equal(saturated.duration, 100); assert.equal(saturated.taste, 100);
assert(saturated.craftQuality > 85);
assert.equal(saturated.craftQuality, Math.round(saturated.craftQualityRaw));
assert.equal(temperatureFitness(temperatureBands(strong).center, temperatureBands(strong)), 100);
assert.notEqual(saturated.craftQualityRaw, 100, "Temperature fitness is not final quality");

// 3. フラット炭 vs キューブ炭の差別化
const flat = coalWarmth({ equip: { charcoal: "flat_charcoal" }, place: "triangle" });
const cube = coalWarmth({ equip: { charcoal: "cube_charcoal" }, place: "triangle" });
assert(flat.widthFactor > cube.widthFactor, "Flat charcoal should have wider effective temperature zone");
assert.equal(flat.burnRisk, 0);
assert.equal(cube.burnRisk, 7.5, "Cube charcoal carries 2.5 extra burnRisk per coal");
assert(flat.response < cube.response, "Flat charcoal should have gentler pull temperature jump");
assert(cube.power > flat.power && cube.smokeBonus > flat.smokeBonus);

const flatShisha = computeShisha({ equip: { charcoal: "flat_charcoal" }, mix: { peppermint_shake: 12 }, pull: { score: 92, temp: 0.351, pulls: 2 } });
const cubeShisha = computeShisha({ equip: { charcoal: "cube_charcoal" }, mix: { peppermint_shake: 12 }, pull: { score: 92, temp: 0.351, pulls: 2 } });
assert(flatShisha.burnRisk < cubeShisha.burnRisk);
assert(flatShisha.aroma >= cubeShisha.aroma);
assert(cubeShisha.smoke > flatShisha.smoke);

// 4. 80beatハガル無条件+1ボーナスの撤廃と、別メーカー同系統フレーバーの横断判定
const s = newGame();
s.equip.bowl = "hagal_80beat";
assert.equal(bonusOf({ equip: { bowl: "hagal_80beat" }, mix: { double_apple: 9, mint: 3 } }).bonus, 0);

s.owned.push("suyaki_minto", "suyaki_adam");
const mintFamilyMix = { cool_mint: 1, nightside_blast_mint: 2, double_apple: 9 };
assert.equal(flavorFamilyGrams(mintFamilyMix, "mint"), 3);
assert.equal(flavorFamilyGrams(mintFamilyMix, "double_apple"), 9);
assert.equal(giftBowlEffect({ equip: { bowl: "suyaki_minto" }, mix: mintFamilyMix })?.bonus, 1);
assert.equal(giftBowlEffect({ equip: { bowl: "suyaki_adam" }, mix: mintFamilyMix })?.bonus, 1);

// ミント課題は再開中の旧大会だけ。新規のレモン課題とは区別する。
assert.equal(evaluateMix({ mode: "tournament", mix: { double_apple: 9, cool_mint: 3 }, equip: { bowl: "silicone_bowl" } }).regOk, false);
s.flags._legacy_mint_tournament = true;
const crossMix = evaluateMix({ mode: "tournament", mix: { double_apple: 9, cool_mint: 3 }, equip: { bowl: "silicone_bowl" } });
assert.equal(crossMix.regOk, true, "cool_mint should satisfy mint regulation");
assert.equal(crossMix.recipe, null, "サンプルレシピと同じ葉の組でも、採点では扱わない（RCE08）");
delete s.flags._legacy_mint_tournament;
assert.equal(isSuyakiBowl("suyaki_hagal"), true);
assert.equal(isSuyakiBowl("silicone_bowl"), false);

// 5. 全員共通の出来に、吸い感と味の基準点を審査員ごとの重みで足す。
const cupOf = (mix, drawFeel = "普通") => ({ mix, pack: "normal", waterResult: { drawFeel } });
for (const [judge, cs, draw, taste, techWeight, drawWeight, tasteWeight, why] of [
  ["emil", cupOf({ sakura: 12 }, "重い"), 3, 2.25, 1, 1.1, 1.2, "桜はリラックスとスイートを半分ずつ"],
  ["uezono", cupOf({ watermelon: 12 }), 3, 1.5, 1, 1, 1.2, "スイカのフルーティは半分"],
  ["uezono", cupOf({ lychee: 12 }), 3, 3, 1, 1, 1.2, "ライチのフルーティは一台分"],
  ["uezono", cupOf({ lychee: 10, watermelon: 2 }), 3, 2.75, 1, 1, 1.2, "量に合わせて11g分のフルーティ"],
  ["uezono", cupOf({ peach: 12 }), 3, 3, 1, 1, 1.2, "吸い感もフルーティも好みどおり"],
  ["uezono", cupOf({ peach: 6, chocolate: 6 }), 3, 1.5, 1, 1, 1.2, "好きな味が半分なら半分"],
  ["samechan", cupOf({ mint: 12 }, "軽い"), 3, -3, 1, 1.2, 1, "軽い吸い感は好き、刺激は苦手"],
  ["emil", cupOf({ chocolate: 9, mint: 3 }, "重い"), 3, 1.5, 1, 1.1, 1.2, "スイート大好きと刺激苦手を割合で足す"],
  ["da_silva", cupOf({ peach: 12 }), 1, 3, 1, 1.2, 1, "重い派も普通なら加点"],
  ["da_silva", cupOf({ peach: 12 }, "軽い"), -1, 3, 1, 1.2, 1, "真逆の軽い吸い感は比重に応じて減点"],
  ["sensu", cupOf({ mint: 12 }), 3, 0, 1.1, 1, 1, "千翠は刺激系に加点しない"],
  ["dr_charcoal", cupOf({ peach: 12 }), 1, 0, 1.2, 1, 1, "軽い派の博士も普通なら加点、フルーティに加点しない"],
  ["dr_charcoal", cupOf({ chocolate: 12 }, "軽い"), 3, 1.5, 1.2, 1, 1, "技術重視でも好きな味と吸い感を評価"],
]) {
  assert.deepEqual(judgeLiking(judge, cs), { draw, taste }, `${judge}: ${why}`);
  assert.equal(likingPoints(judge, cs), draw * drawWeight / techWeight + taste * tasteWeight / techWeight);
}

// 6. 廃止パイプの返金・移行（非所有セーブは書き換えない）
const legacyWithPipes = JSON.parse(JSON.stringify(newGame()));
legacyWithPipes.money = 10000;
legacyWithPipes.owned.push("pipe_middle", "pipe_high");
legacyWithPipes.equip.pipe = "pipe_high";
globalThis.localStorage = {
  _store: { suien_remake_save: JSON.stringify(legacyWithPipes) },
  getItem(k) { return this._store[k] ?? null; },
  setItem(k, v) { this._store[k] = String(v); },
};
const { load } = await import("../js/core/state.js");
const migrated = load();
assert.equal(migrated.money, 140000);
assert(!migrated.owned.includes("pipe_middle") && !migrated.owned.includes("pipe_high"));
assert.equal(migrated.equip.pipe, "harry_the_moon");
setState(migrated);

// 7. ショップ・準備画面の現在装備比較＆初心者向けリアル用語ガイド検証
const cmp80 = compareEquipment("hagal_80beat", "silicone_bowl");
assert.equal(cmp80.same, false);
assert.match(cmp80.categoryGuide, /ボウル（ハガル）/);
assert.match(cmp80.rows[0].value, /\+8%.*適温に収めやすくなる/);
assert.match(cmp80.rows[1].value, /12g → 15g/);

const cmpSuyaki = compareEquipment("suyaki_hagal", "silicone_bowl");
assert.match(cmpSuyaki.rows[0].value, /-10%.*繊細な温度合わせが必要/);
assert.equal(cmpSuyaki.rows[0].tone, "technical");

const cmpCube = compareEquipment("cube_charcoal", "flat_charcoal");
assert.match(cmpCube.rows[0].value, /-10%.*繊細な温度合わせが必要/);
assert.match(cmpCube.rows[2].value, /煙量 \+6 ／ 焦げリスク \+7\.5/);

const mintGuide = flavorThermalGuide(DB.flavorById.mint);
assert.equal(mintGuide.makerLabel, "アルファーヘブン");
assert.match(mintGuide.tempBandLabel, /高温向き/);

const vanillaGuide = flavorThermalGuide(DB.flavorById.vanilla);
assert.match(vanillaGuide.tempBandLabel, /低温・繊細/);

// 通常の上げ吸いで届く台と、雨・20g・デンスの立ち上がり不足を分ける。
const coldSetup = {
  mode: "tournament", equip: { bowl: "suyaki_hagal", hms: "lotos_hagal", charcoal: "flat_charcoal" },
  pack: "firm", mix: { cool_mint: 20 }, mixInfo: { total: 20 },
  environment: { rainy: true, ambientC: 21 }, heat: { heatPower: 30 },
  holes: { total: 24, outer: 24, middle: 0 },
};
for (const plan of [{ zeroSteam: true, steamSeconds: 0 }, { steamSeconds: 480 }]) {
  const cs = { ...coldSetup, ...plan };
  assert(hasStartupShortfall(cs, temperatureAfterSteam(cs, plan.steamSeconds)));
}
const standard = { ...coldSetup, pack: "normal", steamSeconds: 480, mix: { double_apple: 12 }, mixInfo: { total: 12 },
  equip: { ...coldSetup.equip, bowl: "silicone_bowl" }, heat: { heatPower: 70 } };
assert(!hasStartupShortfall(standard, temperatureAfterSteam(standard, 480)));

const dropped = evaluateCoalTiming(9, 5, .5, { automatic: true });
assert.equal(dropped.phase, "over");
assert(dropped.score < HEAT_GRADES.raw.score);
assert.equal(evaluateCoalTiming(9, 5, .5).score, HEAT_GRADES.over.score);

// 焼き上がりの実値を使い、ボーナスなしの12g標準ボウルでも桜井版SSSに届く。
newGame();
const perfect = { ...standard, chapter: 1, mode: "rehearsal", craftVersion: "sakurai", place: "triangle", pack: "firm",
  mix: { double_apple: 9, mint: 3 },
  holes: { ...standard.holes, score: 100, minimumComplete: true, outerEven: 1 },
  heat: { score: 100, heatPower: 70, heatStability: 80, burnRisk: 30, aromaRetention: 70 },
  steam: { score: 100 }, pullDone: true, careHistory: [{ score: 100 }, { score: 100 }] };
perfect.mixInfo = evaluateMix(perfect);
perfect.pull = { score: 100, pulls: 3, temp: temperatureBands(perfect).center };
finalize(perfect);
assert.equal(perfect.bonusNotes.length, 0);
assert.equal(craftRankThresholds(perfect).at(-1), 97);
assert(perfect.total >= 97 && perfect.total < 98);

console.log("[craft scoring spec] PASS: 7 makers, base quality bonuses, flat vs cube charcoal, shop equipment comparison, canonical judge formula, and pipe refund migration verified");

// #1255: 第1章の準備記録は保持するが、後章の採点には持ち越さない。
const evenCup = chapter => ({
  mode: "tournament", ...(chapter == null ? {} : { chapter }),
  holes: { score: 70 }, heat: { score: 70 }, stats: { craftQuality: 70 },
  careHistory: [{ score: 70 }, { score: 70 }],
});
// #5939 復元した前夜・講評から採点し、同じ一台を再計算しても準備は一度だけ。
for (const [chapter, records, choice, expected] of [
  [2, { _ch2_prep_rehearsal_result: "great" }, "review", 1],
  [2, { _ch2_prep_rehearsal_result: "good" }, "talk", .5],
  [2, { _ch2_prep_rehearsal_result: "drill" }, "sleep", 0],
  [3, { _ch3_trial_ayatori: { result: "good" }, _ch3_trial_steve: { result: "rough" } }, "review", 1],
  [3, { _ch3_trial_steve: { result: "good" } }, "sleep", .5],
  [3, { _ch3_trial_ayatori: { result: "good" }, _ch3_trial_steve: { result: "good" } }, "review", 1],
  [4, { _ch4_rehearsal: { result: "great" } }, "review", 3],
  [4, { _ch4_rehearsal: { result: "good" }, _ch4_evening: { kind: "date", participants: ["rio"] } }, "review", 2],
  [4, { _ch4_rehearsal: { result: "burnt" } }, "talk", 0],
  [5, {}, "review", 0],
]) {
  const saved = newGame();
  saved.chapter = chapter;
  Object.assign(saved.flags, records, { _tournament_eve: { chapter, choice } });
  localStorage.setItem("suien_remake_save", JSON.stringify(saved));
  load();
  const craft = evenCup(chapter);
  for (let n = 0; n < 2; n++) {
    assert.equal(finalize(craft).total, 70 + expected);
    assert.equal(craft.bonusNotes.length, expected ? 1 : 0);
    assert.equal(craft.preparationNote, craft.bonusNotes[0]);
  }
  assert.equal(finalize({ ...evenCup(chapter), mode: "practice" }).total, 70);
}
const prepared = newGame();
prepared.rehearsal = "great";
prepared.flags._last_night = "practice";
assert.equal(finalize(evenCup(1)).total, 75);
prepared.phase = "cleared";
assert.equal(advanceToChapterTwo(prepared), true);
assert.equal(finalize(evenCup(2)).total, 70, "real chapter 2 transition must stop the +5 carry-over");
prepared.phase = "cleared";
Object.assign(prepared.flags, {
  _ch2_cleared: true, _ch2_read_ch2_tournament_ageha_heart: true,
  _ch2_tournament: { stage: "complete" },
});
assert.equal(advanceToChapterThree(prepared), true);
assert.equal(finalize(evenCup(3)).total, 70, "real chapter 3 transition must stop the +5 carry-over");
assert.equal(prepared.rehearsal, "great", "keep the historical preparation record");
assert.equal(prepared.flags._last_night, "practice");

// #2091: 前夜に苦手工程を反復し★1つ以上で終えたら +1。★0・記録の無い旧セーブ・第2章以降は加点しない。
for (const [chapter, eve, expected] of [
  [1, { choice: "drill", drillTier: 2 }, 1], [1, { choice: "drill", drillTier: 1 }, 1],
  [1, { choice: "drill", drillTier: 0 }, 0], [1, { choice: "drill" }, 0], [1, undefined, 0],
  [2, { choice: "drill", drillTier: 2 }, 0],
]) {
  const saved = newGame();
  saved.chapter = chapter;
  saved.flags._last_night = "drill";
  if (eve) saved.flags._ch1_eve = eve;
  assert.equal(bonusOf().bonus, expected, `drill eve chapter=${chapter} ${JSON.stringify(eve)}`);
  assert.equal(finalize(evenCup(chapter)).total, 70 + expected);
  if (expected) assert.deepEqual(bonusOf().notes, ["前夜の反復"]);
}

for (const chapter of [1, 2, 3, 4, 5]) {
  for (const rehearsal of [null, "rough", "good", "great"]) {
    for (const choice of [undefined, "sleep_early", "talk_sumi", "practice"]) {
      const saved = newGame();
      Object.assign(saved, { chapter, rehearsal });
      if (choice !== undefined) saved.flags._last_night = choice;
      // LOAD既存セーブ経由。旧セッションはchapterを持たない場合もある。
      localStorage.setItem("suien_remake_save", JSON.stringify(saved));
      const restored = load();
      const expected = chapter === 1
        ? ({ great: 3, good: 1.5 }[rehearsal] || 0) + (choice === "practice" ? 2 : 0) : 0;
      for (const cup of [evenCup(chapter), evenCup()]) {
        assert.equal(finalize(cup).total, 70 + expected, `chapter=${chapter}, ${rehearsal}, ${choice}`);
        if (chapter > 1) assert.deepEqual(cup.bonusNotes, [], "no stale preparation notes");
      }
      assert.equal(bonusOf().bonus, expected, "chapter fallback also applies without a session");
      assert.equal(restored.rehearsal, rehearsal);
      assert.equal(restored.flags._last_night, choice);
    }
  }
  // 章制限は準備加点だけ。贈り物・熟練度は後章も有効。
  const current = newGame();
  current.chapter = chapter;
  current.rehearsal = "great"; current.flags._last_night = "practice";
  current.owned.push("suyaki_minto"); current.flavorMastery = { mint: 60 };
  const cup = { ...evenCup(chapter), equip: { bowl: "suyaki_minto" }, mix: { mint: 12 } };
  assert.equal(bonusOf(cup).bonus, 9 + (chapter === 1 ? 5 : 0));
  current.chapter = chapter === 1 ? 2 : 1;
  assert.equal(bonusOf(cup).bonus, 9 + (chapter === 1 ? 5 : 0), "session chapter takes priority");
}
console.log("[craft scoring spec] PASS: chapter-scoped preparation, real transitions, legacy LOAD, and independent gift/mastery bonuses");

// #1907: ロートスで穴あけを飛ばした一台は、採点・助言・結果の工程一覧から穴を除く。
newGame();
const lotosCup = finalize({
  ...evenCup(4),
  holes: skippedFoilResult(),
  equip: { hms: "lotos_hagal" },
  heat: { score: 40 },
});
assert.equal(lotosCup.foilSkipped, true);
assert.equal(lotosCup.holes.score, null);
assert.equal(Object.hasOwn(lotosCup.parts, "holes"), false);
assert.equal(lotosCup.total, 55, "four completed parts share the score when foil is skipped (redesign weights heat .25 / shisha .15 / care .05+.05)");
assert.equal(improvementOf(lotosCup), "次の練習：炭がフラッシュする取り頃を確かめよう");


// #2190 P03: 炭焼きが一番弱い一台の「次の練習」は、炭焼き結果の助言と同じ向き（遅取り＝待たずに／早取り＝待ってから）。
for (const [picks, expected] of [
  [["over", "over", "over"], "次の練習：炭がフラッシュしたら 待たずに取り出そう"],
  [["hot", "just", "just"], "次の練習：炭がフラッシュしたら 待たずに取り出そう"],
  [["early", "pre", "just"], "次の練習：フラッシュの合図まで待ってから取り出そう"],
  [["early", "over", "just"], "次の練習：フラッシュした炭から取り出そう"],
]) {
  newGame();
  const cup = finalize({ ...evenCup(1), heat: { score: 40, picks } });
  assert.equal(improvementOf(cup), expected, `heat practice follows picks ${picks.join(",")}`);
}
console.log("[craft scoring spec] PASS: heat practice tip matches early/late pick direction");
