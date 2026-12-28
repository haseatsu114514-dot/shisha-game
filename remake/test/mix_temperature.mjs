// #401: pure model/score/effect boundaries, using the existing production flavor data.
// node remake/test/mix_temperature.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { DB } from "../js/core/data.js";
import { temperatureBands, IDEAL, OPTIMAL, visualTemperature, isIdealTemperature, isOptimalTemperature,
  temperatureAfterSteam, pullResult, OVER_PULL_PENALTY, DANGER_TEMP, BURST_TEMP, COLD_OUT, isBurnt, isColdOut } from "../js/craft/conditions.js";
import { thermalBand, envAt } from "../js/craft/thermal.js";
import { temperatureFitness, makerMixProfile, isRainbowTemperature, nearRainbowSide, BAND_TIGHTNESS,
  MAKER_SPECS, flavorVarianceDelta } from "../js/craft/temperature-model.js";

const flavors = JSON.parse(fs.readFileSync(new URL("../../data/flavors.json", import.meta.url))).flavors;
DB.flavorById = Object.fromEntries(flavors.map(f => [f.id, f]));
const near = (actual, expected, label = "") => assert(Math.abs(actual - expected) < 1e-12, `${label}: ${actual} != ${expected}`);
// shift はメーカーの帯中心の寄り（単品ならそのメーカーの centerShift）。
const checkModel = (cs, expected, catalog, width = 1.04, shift = 0) => {
  const bands = temperatureBands(cs, catalog);
  near(bands.t, expected, "t");
  // 幅はモードと熟練度で変わる。ここでは開始時の熟練度で比べる。
  const tight = cs?.mode === "tutorial" ? 1 : BAND_TIGHTNESS;
  const scale = tight * width * .84;
  const center = Math.min(.769, Math.max(.37, .54 * expected + .055 + shift));
  bands.ideal.forEach((value, i) => near(value, center + (i ? 1 : -1) * .1416 * scale, "ideal"));
  const pureOP = Object.keys(cs?.mix || {}).every(id => DB.flavorById[id]?.maker === "onepan") && bands.selected;
  bands.optimal.forEach((value, i) => near(value, pureOP ? bands.rainbow[i] : center + (i ? 1 : -1) * .05 * scale, "optimal"));
  near(bands.center, center, "center");
  for (const band of [bands.ideal, bands.optimal]) assert(band.every(Number.isFinite) && band[1] > band[0] && band[0] > 0);
  return bands;
};

// 単品の実効幅はメーカー幅＋個別偏差ぶん（W + Vδ）。寄りはメーカーの centerShift。
for (const flavor of flavors) {
  const spec = MAKER_SPECS[flavor.maker];
  const effWidth = spec.widthFactor + spec.varianceGain * flavorVarianceDelta(flavor.id, DB.flavorById);
  checkModel({ mix: { [flavor.id]: 12 } }, flavor.heat_tolerance, undefined, 1.04 * effWidth, spec.centerShift);
}
const vanilla = checkModel({ mix: { vanilla: 12 } }, .8, undefined, 1.04 * (1 + .02 * flavorVarianceDelta("vanilla", DB.flavorById)), .010);
const apple = checkModel({ mix: { double_apple: 12 } }, 1.3, undefined, 1.04 * (1 + .02 * flavorVarianceDelta("double_apple", DB.flavorById)), .010);
const mint = checkModel({ mix: { mint: 12 } }, 1.2, undefined, 1.04 * (1 + .02 * flavorVarianceDelta("mint", DB.flavorById)), .010);
assert.equal(BAND_TIGHTNESS, .7, "本番の適温帯の基準幅は0.7倍");
// バニラ（t=0.8・AF）: 中心は .54×.8+.055+.010（AF の高温寄り）。幅は δ 込みの totalWidthScale から導く。
near(vanilla.center, .497);
near(vanilla.optimal[0], vanilla.center - .05 * .7 * vanilla.totalWidthScale * .84);
near(vanilla.optimal[1], vanilla.center + .05 * .7 * vanilla.totalWidthScale * .84);
near(mint.center, .713);
near(apple.center, .767);
assert(apple.center > mint.center && apple.ideal[1] > .85 && apple.ideal[1] < DANGER_TEMP);
assert(temperatureBands({ mix: { cardamom: 12 } }).center > temperatureBands({ mix: { rose: 12 } }).center);
assert(temperatureBands({ mix: { peach: 12 } }).center < mint.center);
assert(temperatureBands({ mix: { death_by_ice: 12 } }).ideal[1] < mint.ideal[0]);
for (const [id, t] of [["mango", .95], ["guava", .85], ["rose", 1], ["lychee", 1], ["afsahr_strawberry", .85]]) {
  near(temperatureBands({ mix: { [id]: 12 } }).t, t, id);
}
near(mint.optimal[0], mint.center - .05 * .7 * mint.totalWidthScale * .84);
near(mint.optimal[1], mint.center + .05 * .7 * mint.totalWidthScale * .84);
// レッスンは本番の幅補正を外し、道具と熟練度の補正を掛ける。
const lessonVanilla = checkModel({ mode: "tutorial", mix: { vanilla: 12 } }, .8, undefined, 1.04 * (1 + .02 * flavorVarianceDelta("vanilla", DB.flavorById)), .010);
near(lessonVanilla.center, .497);
near(lessonVanilla.optimal[0], lessonVanilla.center - .05 * lessonVanilla.totalWidthScale * .84);
near(lessonVanilla.optimal[1], lessonVanilla.center + .05 * lessonVanilla.totalWidthScale * .84);
console.log("[mix temperature] PASS: every real flavor, including vanilla / AF apple / AF mint examples");

checkModel({ mix: { vanilla: 9, mint: 3 } }, .9, undefined, 1.04 * (1 + .02 * (.75 * flavorVarianceDelta("vanilla", DB.flavorById) + .25 * flavorVarianceDelta("mint", DB.flavorById))), .010);
checkModel({ mix: { vanilla: 3, mint: 9 } }, 1.1, undefined, 1.04 * (1 + .02 * (.25 * flavorVarianceDelta("vanilla", DB.flavorById) + .75 * flavorVarianceDelta("mint", DB.flavorById))), .010);
checkModel({ mix: { double_apple: 10, mint: 2 } }, (10 * 1.3 + 2 * 1.2) / 12, undefined, 1.04 * (1 + .02 * ((10 * flavorVarianceDelta("double_apple", DB.flavorById) + 2 * flavorVarianceDelta("mint", DB.flavorById)) / 12)), .010); // supplied mint regulation
// 同じ総量・炭・時間でフワリの割合だけを変える。白と赤を混ぜても同じメーカーの係数。
const steamCup = mix => ({ mix, steamSeconds: 480, pack: "normal" });
const plain = steamCup({ death_by_ice: 12 });
const half = steamCup({ white_gummy_bear: 6, death_by_ice: 6 });
const syrup = steamCup({ white_gummy_bear: 6, red_gummy_bear: 6 });
near(temperatureBands(plain).steamRate, 1);
near(temperatureBands(half).steamRate, .97);
near(temperatureBands(syrup).steamRate, .94);
for (const seconds of [180, 300, 480]) {
  assert(temperatureAfterSteam(plain, seconds) > temperatureAfterSteam(half, seconds));
  assert(temperatureAfterSteam(half, seconds) > temperatureAfterSteam(syrup, seconds));
}
const small = { mix: { vanilla: 9, mint: 3 }, steamSeconds: 480, pack: "normal" };
const large = { ...small, mix: { vanilla: 18, mint: 6 } };
assert.deepEqual(temperatureBands(small), temperatureBands(large));
assert(temperatureAfterSteam(large) < temperatureAfterSteam(small), "Total g stopped affecting physical warm-up");
assert.deepEqual(temperatureBands({ ...small, mixInfo: { total: 999, profile: { heat_resistance: 999 } } }), temperatureBands(small));
console.log("[mix temperature] PASS: mixtures, ratio changes, supplied mint; same ratio keeps bands while total g changes warm-up");

// 空配合は寄りなし。未知の葉はメーカー不明→AF 扱いで AF の寄り（+.010）が付く。
for (const [cs, shift] of [[undefined, 0], [null, 0], [{}, 0], [{ mix: {} }, 0], [{ mix: null }, 0], [{ mixInfo: { total: 12 } }, 0],
  [{ mix: { unknown_legacy_flavor: 12 } }, .010], [{ mix: { vanilla: 0, mint: -3, double_apple: NaN, missing: Infinity, string: "12" } }, 0]]) checkModel(cs, 1, undefined, 1.04, shift);
const legacy = JSON.parse('{"mix":{"removed_flavor":10,"mint":2},"steamMin":5}');
checkModel(legacy, 1 + .2 / 6, undefined, 1.04 * (1 + .02 * ((10 * 0 + 2 * flavorVarianceDelta("mint", DB.flavorById)) / 12)), .010);
for (const invalid of [undefined, null, 0, -1, NaN, Infinity, "1.2", Number.MIN_VALUE]) {
  checkModel({ mix: { legacy: 12 } }, 1, { legacy: { heat_tolerance: invalid, stats: { heat_resistance: 99 } } }, 1.04, .010);
}
checkModel({ mix: { vanilla: 6, legacy: 6 } }, .9, undefined, 1.04 * (1 + .02 * (flavorVarianceDelta("vanilla", DB.flavorById) / 2)), .010);
checkModel({ mix: { vanilla: Number.MAX_VALUE, mint: Number.MAX_VALUE } }, 1, undefined, 1.04 * (1 + .02 * (flavorVarianceDelta("vanilla", DB.flavorById) + flavorVarianceDelta("mint", DB.flavorById)) / 2), .010);
checkModel({ mix: { vanilla: Number.MIN_VALUE, mint: Number.MIN_VALUE } }, 1, undefined, 1.04 * (1 + .02 * (flavorVarianceDelta("vanilla", DB.flavorById) + flavorVarianceDelta("mint", DB.flavorById)) / 2), .010);
console.log("[mix temperature] PASS: empty/legacy saves, unknown or invalid heat_tolerance, ignored invalid g, extreme finite weights");

let boundaryCases = 0;
const assertCenteredBands = bands => {
  const [low, high] = bands.nearRainbow, [rainbowLow, rainbowHigh] = bands.rainbow;
  assert(bands.ideal[0] < low && low < rainbowLow && rainbowHigh < high && high < bands.ideal[1],
    "green remains on both sides of platinum");
  // 白金と虹の比はメーカー係数の比（3P/R）で決まる。安全弁で縮んだ場合も比は保たれる（#5747 差し替え）。
  const tuning = bands.bandTuning;
  near((high - low) / (rainbowHigh - rainbowLow), 3 * tuning.platinumFactor / tuning.rainbowFactor, "platinum/rainbow ratio follows maker factors");
  assert((rainbowHigh - rainbowLow) / 2 <= bands.baseHalfRainbow * tuning.rainbowFactor + 1e-12, "rainbow never exceeds base x factor");
  assert((high - low) / 2 <= 3 * bands.baseHalfRainbow * tuning.platinumFactor + 1e-12, "platinum never exceeds 3x base x factor");
  near(low - bands.ideal[0], bands.ideal[1] - high, "green is equally wide above and below");
  near((rainbowLow + rainbowHigh) / 2, bands.center, "rainbow is in the middle of the ideal band");
};
for (const flavor of flavors) {
  const bands = temperatureBands({ mix: { [flavor.id]: 12 } });
  const [low, high] = bands.nearRainbow;
  const [rainbowLow, rainbowHigh] = bands.rainbow;
  assertCenteredBands(bands);
  for (const [temp, side] of [[low - 1e-7, ""], [low, "low"], [rainbowLow - 1e-7, "low"], [rainbowLow, ""],
    [rainbowHigh, ""], [rainbowHigh + 1e-7, "high"], [high, "high"], [high + 1e-7, ""]]) {
    assert.equal(nearRainbowSide(temp, bands), side, `${flavor.id} ${temp}`);
  }
  for (const [name, band, check] of [["ideal", bands.ideal, isIdealTemperature], ["optimal", bands.optimal, isOptimalTemperature]]) {
    for (const [temp, expected] of [[band[0] - 1e-7, false], [band[0], true], [band[0] + 1e-7, true],
      [band[1] - 1e-7, true], [band[1], true], [band[1] + 1e-7, false]]) {
      assert.equal(check(temp, bands), expected, `${flavor.id} ${name} ${temp}`);
      assert.equal(pullResult(temp, 2, 0, bands)[name === "ideal" ? "inZone" : "optimal"], expected);
      const effect = thermalBand(temp, bands);
      if (name === "optimal") assert.equal(effect.id === "optimal", isRainbowTemperature(temp, bands), `${flavor.id} rainbow effect ${temp}`);
      else assert.equal(effect.id === "ready" || effect.id === "optimal", expected);
      if (isIdealTemperature(temp, bands)) {
        assert.equal(envAt(temp, bands).fire, 0); assert.equal(envAt(temp, bands).dark, 0); assert.equal(effect.haze, 0);
      }
      boundaryCases++;
    }
  }
  near(pullResult(bands.center, 2, 0, bands).score, 100);
  for (const edge of bands.optimal) assert.equal(pullResult(edge, 2, 0, bands).score, Math.round(90 + 10 * bands.expressionWeight));
  for (const edge of bands.ideal) assert.equal(pullResult(edge, 2, 0, bands).score, Math.round(65 + 35 * bands.expressionWeight));
  assert.equal(pullResult(bands.center, 5, 5, bands).score, 100 - 2 * OVER_PULL_PENALTY);
  assert.equal(pullResult(bands.center, 3, 0, bands, 2).score, 100 - OVER_PULL_PENALTY);
  assert.equal(pullResult(bands.center, 2, 0, bands).score, pullResult(bands.center, 2, 5, bands).score);
  for (let i = 0; i <= 200; i++) {
    const temp = i / 200, effect = envAt(temp, bands);
    for (const value of Object.values(effect).filter(v => typeof v === "number")) assert(Number.isFinite(value));
    assert.equal(effect.rainbow > 0, isRainbowTemperature(temp, bands), `${flavor.id} rainbow at ${temp}`);
    if (isIdealTemperature(temp, bands)) assert.equal(effect.fire + effect.dark + effect.sparks, 0);
  }
}
// ミントは作り分ける葉なので、虹の外側の緑でも最高の適合度で提供できる。
const mintHigh = mint.rainbow[1] - .002;
assert(mintHigh > mint.center, "虹の上半分にも成功判定がある");
assert.equal(thermalBand(mintHigh, mint).id, "optimal");
assert.equal(envAt(mintHigh, mint).fire, 0);
assert.equal(thermalBand(mint.ideal[1] - .002, mint).id, "ready", "緑の上端近くは虹の外");
near(temperatureFitness(mint.ideal[1] - .002, mint), 100, "高めの緑でも適合度は最大");
assert.notEqual(thermalBand(mint.ideal[1] + .004, mint).id, "optimal", "緑の上に出たら虹も終わる");
assert(visualTemperature(.76, mint) > mint.ideal[1] && visualTemperature(.76, mint) < DANGER_TEMP);
// 配合で適温の中心と虹の幅が変わる。金と緑はそれぞれ上下で同じ幅になる。
let rainbowCases = 0, sawFull = false, sawFocused = false;
for (const mix of [...flavors.map(f => ({ [f.id]: 12 })), { lemon: 6, mint: 6 }, { lemon: 6, peach: 6 }, { mint: 9, vanilla: 3 }, { mint: 3, vanilla: 9 }]) {
  const bands = temperatureBands({ mix });
  assert(bands.rainbow[0] >= bands.ideal[0] - 1e-12 && bands.rainbow[1] <= bands.ideal[1] + 1e-12, `rainbow inside ideal ${JSON.stringify(mix)}`);
  assert(bands.rainbow[1] > bands.rainbow[0], `rainbow exists ${JSON.stringify(mix)}`);
  for (const edge of bands.rainbow) assert(temperatureFitness(edge, bands) >= 90 - 1e-9, `rainbow edge scores ${JSON.stringify(mix)}`);
  assertCenteredBands(bands);
  sawFull ||= bands.expressionWeight === 1;
  sawFocused ||= bands.expressionWeight === 0;
  rainbowCases++;
}
assert(sawFull && sawFocused);
const halfWidth = mix => { const b = temperatureBands({ mix }); return b.rainbow[1] - b.rainbow[0]; };
assert(halfWidth({ mint: 12 }) > halfWidth({ mint: 6, vanilla: 6 }) && halfWidth({ mint: 6, vanilla: 6 }) > halfWidth({ vanilla: 12 }) - 1e-12);
// 虹の実幅 = メーカー無しの基準虹 × メーカー係数 × 安全弁（緑の最低幅を守る共通の縮み）。
// 安全弁: avail = 適温半幅 − 基準半幅×熟練幅×緑リザーブ(.36)。基準半幅は extraIdeal 込みの半幅 / 1.18。
for (const mix of [{ mint: 12 }, { vanilla: 12 }, { death_by_ice: 12 }, { chocolate: 12 }, { mint: 6, vanilla: 6 }]) {
  const b = temperatureBands({ mix });
  const halfIdeal = (b.ideal[1] - b.ideal[0]) / 2;
  const avail = halfIdeal - (halfIdeal / 1.18 / .84) * .84 * .36;
  const rainbowDesired = b.baseHalfRainbow * b.bandTuning.rainbowFactor;
  const platinumDesired = 3 * b.baseHalfRainbow * b.bandTuning.platinumFactor;
  const cap = Math.min(1, avail / platinumDesired, avail / (2 * rainbowDesired));
  near((b.rainbow[1] - b.rainbow[0]) / 2, rainbowDesired * cap, `rainbow = base x factor x cap ${JSON.stringify(mix)}`);
  near((b.nearRainbow[1] - b.nearRainbow[0]) / 2, platinumDesired * cap, `platinum = 3x base x factor x cap ${JSON.stringify(mix)}`);
}
// メーカー個性の内訳（オーナー仕様 2026-12-20）。単品では MAKER_SPECS の値がそのまま合成値になる。
const tuningOf = mix => temperatureBands({ mix }).bandTuning;
near(tuningOf({ mint: 12 }).centerShift, .010, "AH shifts the center slightly high");
near(tuningOf({ jasmine: 12 }).centerShift, .006, "Afsahr shifts a little");
near(tuningOf({ death_by_ice: 12 }).centerShift, 0, "technical makers do not shift");
near(tuningOf({ cappuccino: 12 }).rainbowFactor, .72, "Dobaj rainbow is narrow");
near(tuningOf({ cappuccino: 12 }).platinumFactor, 1.14, "Dobaj has broad gold shoulders");
near(tuningOf({ death_by_ice: 12 }).rainbowFactor, 1.72, "technical rainbow is wide");
near(tuningOf({ death_by_ice: 12 }).platinumFactor, 1.22, "technical platinum is wide");
near(tuningOf({ nightside_earlgrey: 12 }).rainbowFactor, 1.44, "nightside rainbow");
// 表情による拡大のない単品同士で、上下を合算した実際の色幅を比べる。
{
  const colors = id => {
    const { ideal, nearRainbow, rainbow } = temperatureBands({ mix: { [id]: 12 } });
    const width = band => band[1] - band[0];
    return { green: width(ideal) - width(nearRainbow), gold: width(nearRainbow) - width(rainbow), rainbow: width(rainbow) };
  };
  const dobaj = colors("caramel");
  const fuwari = colors("white_gummy_bear");
  for (const id of ["midsummer", "blue_guava", "final_free"]) {
    const op = colors(id);
    assert(op.rainbow > fuwari.rainbow && op.gold < fuwari.gold && op.green < fuwari.green, id);
  }
  for (const id of ["white_gummy_bear", "mountain_mist"]) {
    const us = colors(id);
    const fraction = us.rainbow / (us.green + us.gold + us.rainbow);
    assert(fraction > .27 && fraction < .29, id);
    assert(us.gold < colors("vanilla").gold && us.green < colors("vanilla").green, id);
  }
  for (const id of ["vanilla", "jasmine", "nightside_blast_mint"]) {
    const band = colors(id);
    assert(band.green < dobaj.green && band.gold < dobaj.gold && band.rainbow > dobaj.rainbow, id);
    assert(band.gold / 2 < band.rainbow && band.rainbow < band.gold, id);
  }
}
// ミックスは配合比の加重合成（AF の葉の δ は flavorVarianceDelta で織り込む）。
near(tuningOf({ mint: 6, cappuccino: 6 }).rainbowFactor,
  .5 * 1.03 + .5 * .72, "mix rainbow factor is the gram-weighted composite");
near(tuningOf({ mint: 6, cappuccino: 6 }).centerShift, .005, "mix center shift is the gram-weighted composite");
near(tuningOf({ mint: 3, cappuccino: 9 }).centerShift, .0025, "center shift follows the ratio");
// アフサールの個別偏差: 同じメーカーでも葉によって実効幅・虹係数が散らばる（δ の両端で差が出る）。
{
  const afsahr = flavors.filter(f => f.maker === "afsahr");
  const widths = afsahr.map(f => tuningOf({ [f.id]: 12 }).makerWidth);
  const rainbows = afsahr.map(f => tuningOf({ [f.id]: 12 }).rainbowFactor);
  assert(Math.max(...widths) - Math.min(...widths) > .1, "Afsahr per-flavor width spread is visible");
  assert(Math.max(...rainbows) - Math.min(...rainbows) > .1, "Afsahr per-flavor rainbow spread is visible");
  const af = flavors.filter(f => f.maker === "af");
  const afWidths = af.map(f => tuningOf({ [f.id]: 12 }).makerWidth);
  assert(Math.max(...afWidths) - Math.min(...afWidths) < .05, "AH per-flavor spread stays small");
}
assertCenteredBands(temperatureBands({ mix: { mint: 10, vanilla: 2 }, leaf: { dmg: 7 },
  equip: { bowl: "nightside_premier_hagal", hms: "tanukish_lid", charcoal: "dense_flat_charcoal" } }));
console.log(`[mix temperature] PASS: ${boundaryCases} inclusive green/rainbow edges; ${rainbowCases} mixes all show a rainbow that widens with expressive leaves`);

assert.deepEqual([DANGER_TEMP, BURST_TEMP, COLD_OUT], [.90, 1, .06]);
const hotLesson = { mode: "tutorial", mix: { cool_mint: 12 },
  equip: { bowl: "nightside_premier_hagal", hms: "tanukish_lid", charcoal: "dense_flat_charcoal" } };
const hottestLesson = temperatureBands({ ...hotLesson, masteryAtStart: { mint: 60 } });
near(hottestLesson.ideal[1], .899999);
assertCenteredBands(hottestLesson);
assert.equal(isIdealTemperature(DANGER_TEMP, hottestLesson), false);

const widthsOf = ({ rainbow, nearRainbow, ideal, optimal }) => [
  rainbow[1] - rainbow[0], rainbow[0] - nearRainbow[0], nearRainbow[0] - ideal[0], optimal[1] - optimal[0],
];
const assertWidthScale = (bands, baseline, scale) => {
  near(bands.center, baseline.center, "mastery leaves the target temperature unchanged");
  widthsOf(bands).forEach((width, i) => near(width, widthsOf(baseline)[i] * scale, "mastery scales every band"));
  assertCenteredBands(bands);
};
for (const [session, family] of [[{ mode: "tournament", mix: { chocolate: 12 } }, "chocolate"], [hotLesson, "mint"]]) {
  const mastered = temperatureBands({ ...session, masteryAtStart: { [family]: 60 } });
  for (const [experience, scale] of [[0, .84], [6, .88], [18, .92], [36, .96], [60, 1]]) {
    assertWidthScale(temperatureBands({ ...session, masteryAtStart: { [family]: experience } }), mastered, scale);
  }
}
const mixedSession = { mode: "rehearsal", mix: { mint: 3, vanilla: 9 } };
const masteredMix = temperatureBands({ ...mixedSession, masteryAtStart: { mint: 60, vanilla: 60 } });
assertWidthScale(temperatureBands({ ...mixedSession, masteryAtStart: { mint: 60 } }), masteredMix, .88);
const sameAmount = temperatureBands({ ...mixedSession, masteryAtStart: { mint: 60, vanilla: 60 },
  mix: { mint: 60, vanilla: 180 } });
assert.deepEqual(sameAmount, masteredMix);
console.log("[mix temperature] PASS: all bands widen by mastery, including shared families, mixed grams and capped lesson heat");

for (const bands of [vanilla, apple, mint, ...flavors.map(f => temperatureBands({ mix: { [f.id]: 12 } }))]) {
  assert.equal(thermalBand(.90, bands).id, "inferno");
  assert.equal(thermalBand(.8999, bands).id, "fire");
  assert.equal(visualTemperature(.90, bands), .90); assert.equal(visualTemperature(1, bands), 1);
  assert.deepEqual([.98, .999, 1].map(isBurnt), [false, false, true]);
  assert.deepEqual([.0599, .06, .0601].map(isColdOut), [true, true, false]);
  assert.deepEqual(envAt(.90, bands), envAt(.90));
  assert.deepEqual(envAt(1, bands), envAt(1));
}
assert.deepEqual(temperatureBands({ mix: { double_apple: 12 } }), apple);
// 既定（無配合）はメーカー無しの標準帯（寄りなし・幅1）。AF 単品とは中心も幅も違う。
assert.deepEqual(temperatureBands().ideal, checkModel(undefined, 1, undefined, 1.04, 0).ideal);
assert.notDeepEqual(temperatureBands().ideal, apple.ideal);
assert.equal(temperatureBands().selected, false);
assert.throws(() => { mint.ideal[0] = 0; }, TypeError);
assert.throws(() => { IDEAL[0] = 0; }, TypeError);
assert.deepEqual(temperatureBands({ mix: { vanilla: 12 } }), vanilla);
console.log("[mix temperature] PASS: immutable per-shisha models, no cross-session leak; danger/burst/cold absolute thresholds unchanged");

// #636 / #637: fixed mass and equipment, preserving the proportions of the non-Dobaj leaves.
// Includes the two-/three-company -> pure Dobaj endpoint, not just whole-gram samples.
const recipes = [
  { double_apple: 1 }, { nightside_earlgrey: 1 }, { peppermint_shake: 1 },
  { double_apple: .5, nightside_earlgrey: .5 },
  { double_apple: .25, nightside_earlgrey: .25, peppermint_shake: .5 },
];
const equipment = [{}, { bowl: "suyaki_hagal", hms: "amaburst_hms", charcoal: "cube_charcoal" },
  { bowl: "nightside_premier_hagal", hms: "tanukish_lid", charcoal: "flat_charcoal" }];
const fractions = [...new Set([0, 1e-14, 1e-10, .1 / 12, 1 / 12, .25, .5, .75, 1 - 1e-10, 1,
  ...Array.from({ length: 1001 }, (_, i) => i / 1000)])].sort((a, b) => a - b);
let widthCases = 0;
for (const recipe of recipes) for (const equip of equipment) {
  let previous = 0;
  const base = temperatureBands({ mix: recipe, equip });
  const end = temperatureBands({ mix: { melon: 12 }, equip });
  for (const fraction of fractions) {
    const mix = Object.fromEntries(Object.entries(recipe).map(([id, w]) => [id, 12 * (1 - fraction) * w]));
    mix.melon = 12 * fraction;
    const cs = { mix, equip }, bands = temperatureBands(cs), profile = makerMixProfile(cs);
    const width = bands.ideal[1] - bands.ideal[0];
    assert(width >= previous - 1e-12, `Dobaj width shrank at ${fraction}`);
    near(width, (base.ideal[1] - base.ideal[0]) * (1 - fraction) + (end.ideal[1] - end.ideal[0]) * fraction);
    near(bands.optimal[1] - bands.optimal[0], width * .05 / .1416);
    assert.deepEqual(profile.ideal, bands.ideal); assert.deepEqual(profile.optimal, bands.optimal);
    // A changed center does not promise a high score at the original absolute temperature.
    previous = width; widthCases++;
  }
}
const original = temperatureBands({ mix: { nightside_earlgrey: 12 } });
assert(temperatureFitness(original.center, vanilla) < 90);
console.log(`[mix temperature] PASS: ${widthCases} Dobaj width samples, infinitesimal/0.1g/1g/25-50-75-100%, multiple makers and pure endpoint`);

const catalog = { a: { maker: "af", heat_tolerance: 1 }, b: { maker: "dobaj", heat_tolerance: 1 },
  c: { maker: "af", heat_tolerance: 1.2 } };
const mutableCatalog = { a: { ...catalog.a }, b: { ...catalog.b } };
const mutableSession = { mix: { a: 12 }, equip: { ...equipment[0] }, leaf: { dmg: 0 }, mode: "drill", masteryAtStart: {} };
const beforeMemo = JSON.stringify(mutableSession);
let memo = temperatureBands(mutableSession, mutableCatalog);
assert.equal(temperatureBands(mutableSession, mutableCatalog), memo);
assert.equal(JSON.stringify(mutableSession), beforeMemo);
for (const change of [
  () => { mutableSession.mix.b = 3; },
  () => { mutableSession.mix.a = 9; },
  () => { delete mutableSession.mix.b; },
  () => { mutableSession.leaf.dmg = 2; },
  () => { mutableSession.equip.hms = "dr_kemuri_proto_hmd"; },
  () => { mutableSession.mode = "tutorial"; },
  () => { mutableCatalog.a.heat_tolerance = 1.2; },
  () => { mutableCatalog.a.maker = "dobaj"; },
  () => { mutableCatalog.a.thermal_expression = { quality: "range" }; },
  () => { mutableSession.masteryAtStart.a = 36; },
  () => { mutableCatalog.a.family = "other"; },
]) {
  change();
  const updated = temperatureBands(mutableSession, mutableCatalog);
  assert.notEqual(updated, memo);
  assert.deepEqual(updated, temperatureBands({ ...mutableSession }, mutableCatalog));
  assert.equal(temperatureBands(mutableSession, mutableCatalog), updated);
  memo = updated;
}
console.log("[mix temperature] PASS: shared bands and invalidation for in-place session and catalog changes");

const reference = temperatureBands({ mix: { a: 12 } }, catalog);
for (const [cs, centerDelta] of [[{ mix: { b: 12 } }, -.010], [{ mix: { a: 12 }, equip: equipment[1] }, 0], [{ mix: { a: 12 }, equip: equipment[2] }, 0]]) {
  const changed = temperatureBands(cs, catalog);
  near(changed.center, reference.center + centerDelta, "center moves only by the maker shift");
  assert.notEqual(changed.totalWidthScale, reference.totalWidthScale);
}
const hotter = temperatureBands({ mix: { c: 12 } }, catalog);
assert.notEqual(hotter.center, reference.center);
near(hotter.totalWidthScale, reference.totalWidthScale);
near(hotter.ideal[1] - hotter.ideal[0], reference.ideal[1] - reference.ideal[0]);
for (const flavor of flavors) {
  const bands = temperatureBands({ mix: { [flavor.id]: 12 } });
  for (const [temp, expected] of [[bands.center, 100], ...bands.optimal.map(t => [t, 90 + 10 * bands.expressionWeight]),
    ...bands.ideal.map(t => [t, 65 + 35 * bands.expressionWeight])]) {
    near(temperatureFitness(temp, bands), expected);
    assert.equal(pullResult(temp, 2, 0, bands).score, Math.round(expected));
    for (const delta of [-1e-9, 1e-9]) {
      assert(Math.abs(temperatureFitness(temp + delta, bands) - expected) < 1e-5);
      assert.equal(pullResult(temp + delta, 2, 0, bands).score, Math.round(expected));
    }
  }
  for (const sign of [-1, 1]) {
    const edge = sign < 0 ? bands.ideal[0] : bands.ideal[1];
    near(temperatureFitness(edge + sign * .01, bands), 65 + 35 * bands.expressionWeight - .01 * 360);
    assert.equal(temperatureFitness(edge + sign, bands), 0);
  }
  for (const [at, expected] of [[.42, bands.ideal[0]], [.49, bands.optimal[0]], [.54, bands.center], [.59, bands.optimal[1]], [.66, bands.ideal[1]]]) near(visualTemperature(at, bands), expected);
}
assert.equal(mint.expressionWeight, 1, "AF mint must support low/high expression");
for (const temp of [mint.ideal[0], mint.center, mint.ideal[1]]) {
  assert.equal(temperatureFitness(temp, mint), 100);
  const rainbow = temp >= mint.rainbow[0] && temp <= mint.rainbow[1];
  assert.equal(thermalBand(temp, mint).id, rainbow ? "optimal" : "ready");
  assert.equal(envAt(temp, mint).rainbow > 0, rainbow);
}
assert.equal(vanilla.expressionWeight, 0, "Unconfigured leaves retain their focused heat curve");
assert.equal(thermalBand(vanilla.center, vanilla).id, "optimal");
const mixedExpression = temperatureBands({ mix: { mint: 3, vanilla: 9 } });
near(mixedExpression.expressionWeight, .25);
near(temperatureFitness(mixedExpression.ideal[0], mixedExpression), 73.75);
assert.equal(thermalBand(mixedExpression.center, mixedExpression).id, "optimal");

// #5774 フレーバー選別。市販品の同用途で、全項目が同等以上かつ一項目で勝る相手を検出する。
{
  const { audit, applyDecisions, exportDecisions, readDecisions, market } =
    await import("../../tools/browser/flavor-heat/model.mjs");
  const { pairs, rows } = audit(flavors);
  assert.deepEqual(pairs.map(p => [p.weaker.id, p.better.id, p.advantages]), [], "同じ用途の下位候補");
  assert.equal(rows.length, 109);
  assert(rows.find(r => r.f.id === "cool_mint").leaves > rows.find(r => r.f.id === "mint").leaves);
  const sources = JSON.parse(fs.readFileSync(new URL("../../tools/browser/flavor-heat/sources.json", import.meta.url)));
  for (const [id, article] of Object.entries(sources)) {
    assert(market(DB.flavorById[id]), id);
    assert.equal(new URL(article.url).protocol, "https:");
    assert(article.observation && article.reason && article.source);
    assert(["低め", "中間", "高め", "保留"].includes(article.proposal));
  }
  const decisions = {
    double_apple: { choice: "高め", note: "焦げ際を残す" },
    grapefruit: { choice: "中間", note: "" },
    mint: { choice: "保留", note: "" },
    vanilla: { choice: "現状維持", note: "" },
    honey: { choice: "低め", note: "" },
  };
  const saved = exportDecisions(flavors, decisions);
  assert.deepEqual(readDecisions(saved, flavors), decisions);
  const adjusted = applyDecisions(flavors, decisions);
  assert.deepEqual(adjusted, flavors.map(f => f.id === "grapefruit" ? { ...f, heat_tolerance: 1.05 } : f));
  assert(audit(adjusted).pairs.some(p => p.weaker.id === "grapefruit" && p.better.id === "lemon"));
  assert.throws(() => readDecisions(saved, adjusted), /合わない/);
  for (const invalid of [{ id: "absal_mint" }, { choice: "任意" }, { note: 123 }]) {
    assert.throws(() => readDecisions({ version: 1, decisions: [{ ...saved.decisions[0], ...invalid }] }, flavors));
  }
}
console.log("[mix temperature] PASS: position/width independence, continuous classic/expressive curves, fixed outside slope 360 and shared visual anchors");
