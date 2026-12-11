import { startNaruFinish, recordNaruFinish } from "../core/naru-finish.js";
import { craftContext } from "./context.js";
import { state } from "../core/state.js";
import { growthPerks, growthFeature, useGrowthInsurance, growthSkill, growthLesson, growthCritical, settleGrowthPhase, LESSON_TUNING, SKILL_TUNING } from "../core/growth-effects.js";
// 吸い出し（CLAUDE.md: 最低2回・3回までは無傷・それ以上は葉が痩せる。やめ時は自分で選ぶ）
// 左右に振れる針を止めた位置で、上げ吸い／キープ／下げ吸い。中央の細い帯が「ジャスト」。
// 熱管理（大会のR3・調整）も同じ針のゲーム。「炭を何個替える？」で個数を選び、交換した炭で温度が戻ってから、
// 大会と最初の接客では、交換後に吸わず戻すこともできる。吸う場合は3回目からフレーバーが傷む（#4884・TH21・TH22・TH39）。
// 温度計の一番上で焦げ、熱管理で冷え切り、赤い葉が0枚になると、その一台はダメになる（TH82）。一度に吸えるのは5回まで（TH94）。
// 吸いすぎ・過熱での吸い出しは、はじめの体力も削って疲れ（針が速く、成功帯が狭い）が付く（TH29）。
// 人によって狙いが違うので、EXCELLENT・GOOD の判定は出さない。吸うと温度計の横に上下の印だけが出る（TH36）。
// 左の作業風景に温度計、右に半円ダイヤル。色は温度で統一し、左の青が低温（下げ吸い）、右の赤が高温（上げ吸い）。
// TH61: 真円の半円と中央から振れる細い針。止めたら一口を吸い終えるまで固定する。
// 縦画面の凡例も温度変化の向き（左＝青で下げる、右＝赤で上げる）と強さに揃える。
// 熱管理では、立ち上げから吸われて消耗した炭を交換する。交換する炭は最初の炭焼きのときに一緒に焼いておいたものをトングで持ってくる。
// 炭焼きは挟まず、焼け具合は最初の炭焼きと同じで、それで戻る熱と持ちが変わる（TH39・#2213）。
import { el, sleep, clamp, rand } from "../core/util.js";
import { setText, setAttr, setData, setFlag } from "../core/dom-write.js";
import { countdown, shake } from "../core/ui.js";
import { SE, startBubbling } from "../core/audio.js";
import { stepPanel, refreshBench, setBenchRankProgress, tickerSay, reactAudience, setBenchTemperature, setBenchDraw, failBench, setBenchLeaf, dockBenchLeaf, strainBench, scoreStep, waitBenchReady, explainTutorialStep, craftTest } from "./session.js";
import { gradeOf, autoSkill, skill, resultCard, keys } from "./common.js";
import { HEAT_GRADES } from "./heat.js";
import { replacementCoals } from "./heat_logic.js";

import { craftConditions, heatDelta, careCoolingRate, pullResult, isIdealTemperature, isRainbowTemperature, temperatureBands, visualTemperature, temperatureAfterSteam, pullFocusFromSteam, steamFocusNote, isBurnt, isColdOut, DANGER_TEMP, BURST_TEMP, COLD_OUT } from "./conditions.js";
import { buildThermometer } from "./thermometer.js";
import { attackGuide, attackRange, inAttackRange, attackScore, ATTACK_BAND } from "./attack-band.js";
import { renewalCraft } from "../core/craft-version.js";
import { assistEffect } from "./retry-assist-level.js";
import { DRAW_MS, animateDraw } from "./pull-draw.js";
import { impact, exhale, smokeRing } from "./fx.js";
import { mixColor, PULL_DIAL_CELLS, CARE_PULL_DIAL_CELLS, pullHeatGradient, pullRainbowGradient, pullRainbowStars, pullPlatinumSectors } from "./art.js";
import { ensureFlavorLife, applyLeafDamage, leafDamagePerPull, leafDamageRatio, leafStopDrift } from "./flavor-life.js";
import { coalCount } from "./coals.js";
import { isCoal, useTournamentCoals, SUPPLIED_COAL } from "../core/coal-stock.js";
import { makerMixProfile, nearRainbowSide, handlingFactor } from "./temperature-model.js";
import { actualExpressionCard } from "./flavor-guide.js";
import { createCraftClock } from "./clock.js";
import { effectVisible, effectBadge, effectLine, effectTier } from "./effect-visual.js";
import { waterComfort } from "./water.js";
import { craftStageEnabled } from "./stage-layout.js";
import { chooseRunawayCells, runawayDesign, runawayHeat, runawaySectors, RUNAWAY_TUNING, RUNAWAY_ALERT_MS } from "./runaway-cells.js";

export { IDEAL } from "./conditions.js";
const HOSE_PATH = "M25.5 21.5C18 25 9 26 7.5 33s8 9.5 15 7 9-1 9.5 2.5";
const HOSE_ICON = `<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <path d="${HOSE_PATH}" stroke="currentColor" stroke-width="6.4"/>
  <path class="hose-core" d="${HOSE_PATH}" stroke-width="3.2"/>
  <path d="${HOSE_PATH}" stroke="currentColor" stroke-width="6.4" stroke-dasharray=".9 2.2" stroke-linecap="butt"/>
  <path d="M27.4 20.2 38.6 8.2" stroke="currentColor" stroke-width="5.6"/>
  <path class="hose-core" d="M29.4 18 37 9.9" stroke-width="1.6"/>
  <path d="m24.8 23 4.6-4.9" stroke="currentColor" stroke-width="8.6" stroke-linecap="butt"/>
  <path d="m31.6 15.8 1.8-1.9" stroke="currentColor" stroke-width="7.4" stroke-linecap="butt"/>
  <path d="m38.8 7.8 3.4-3.6" stroke="currentColor" stroke-width="3.2"/>
</svg>`;
// 針の位置の帯（0〜1）。下げ吸い=左、キープ=中、上げ吸い=右。下げ吸いは左ほど、上げ吸いは右ほど強い。
// PST02（2026-11-20 オーナー「上げ吸い下げ吸いも狭くしたり」）: 本番の上げ吸い・下げ吸いは区間も芯も約2割狭い。キープは広くなる。
export const ZONES = [
  { id: "down", from: 0, to: 0.27, just: [0.111, 0.163], label: "下げ吸い", mark: "▼", delta: -0.1, justDelta: -0.16 },
  { id: "keep", from: 0.27, to: 0.73, just: [0.468, 0.532], label: "キープ", mark: "＝", delta: 0, justDelta: 0 },
  { id: "up", from: 0.73, to: 1, just: [0.837, 0.889], label: "上げ吸い", mark: "▲", delta: 0.1, justDelta: 0.16 },
];
/** レッスン（チュートリアル）は今までの区間のまま（PST04）。 */
export const LESSON_ZONES = [
  { id: "down", from: 0, to: 0.34, just: [0.14, 0.205], label: "下げ吸い", mark: "▼", delta: -0.1, justDelta: -0.16 },
  { id: "keep", from: 0.34, to: 0.66, just: [0.468, 0.532], label: "キープ", mark: "＝", delta: 0, justDelta: 0 },
  { id: "up", from: 0.66, to: 1, just: [0.795, 0.86], label: "上げ吸い", mark: "▲", delta: 0.1, justDelta: 0.16 },
];
// 交換する炭の個数ごとの、戻ってくる熱と、その後の燃え進む速さ（0個は消耗した炭のままで早く冷える）。
const COAL_HEAT = [0, 0.06, 0.11, 0.16, .21];
const COAL_COOL = [1.6, 0.75, 0.5, 0.35, .28];
// E06 案A（#2213）: 熱管理の温度は炭の個数と置き方で決める。吸いは味の確かめで、温度は少ししか動かない。
const CARE_PULL_SCALE = .25;
// 補正後の上げ幅も一回の調整全体で微量に留める。下げ吸いで予算は戻さない。
// 開始時の低下 .075 は炭で戻すため、吸いだけでは取り戻せない。
const CARE_PULL_HEAT_LIMIT = .05;
// 炭の置き方。外寄りは穏やかに、内寄りは強く熱が入る。持ち（冷え方）は置き方で変えない。
export const COAL_PLACES = [
  { id: "outer", label: "外寄り", desc: "穏やか", heat: .6 },
  { id: "std", label: "標準", desc: "まっすぐ", heat: 1 },
  { id: "inner", label: "内寄り", desc: "強め", heat: 1.35 },
];
const coalPlace = (id) => COAL_PLACES.find((p) => p.id === id) || COAL_PLACES[1];
// 交換用に焼いておいた炭の焼け具合。熱の戻り（火力）と持ち（安定）を、最初の炭焼きの結果から決める。
const coalHeatFactor = (picks) => picks.reduce((s, g) => s + 1 + HEAT_GRADES[g].hp / 100, 0) / picks.length;
const coalLifeFactor = (picks) => picks.reduce((s, g) => s + 1 - HEAT_GRADES[g].hs / 100, 0) / picks.length;
// 半円ダイヤルの形（SVG座標）。p=0が左端、p=1が右端。
const DIAL = { cx: 240, cy: 232, r0: 140, r1: 202 };
const dialCoords = (p, r) => {
  const a = Math.PI * (1 - p);
  return [(DIAL.cx + r * Math.cos(a)).toFixed(2), (DIAL.cy - r * Math.sin(a)).toFixed(2)];
};
const dialPoint = (p, r) => dialCoords(p, r).join(" ");
const dialSector = (p0, p1, r0 = DIAL.r0, r1 = DIAL.r1) =>
  `M${dialPoint(p0, r1)}A${r1} ${r1} 0 0 1 ${dialPoint(p1, r1)}L${dialPoint(p1, r0)}A${r0} ${r0} 0 0 0 ${dialPoint(p0, r0)}Z`;
const RAINBOW_MISS_MARGIN = .003;
// 温度計の全長の3%を、吸い出しの虹1目盛りの基準にする。
const RAINBOW_TEMPERATURE_PER_CELL = .03;
let dials = 0;
export { LEAF_MAX } from "./flavor-life.js";
/**
 * 吸い出しの手触りの調整値（CRN・P8）。試遊ページの ?tune=pull.period:1.2 で差し替えて試せる。
 * period: 針が端から端まで動く秒（腕前・集中で伸び縮みする前。PST03: 2026-11-20 に 1.5→1.1 秒）／lessonPeriod: レッスンの秒（今までの 1.5×1.3 のまま）／keepSlope: キープ帯の左右の傾き
 * sideBias: 上げ・下げの吸いに一律で足す熱（少し温まりやすく）／harshAt: これより熱い一口で疲れる（緑上端〜危険帯の相対位置）
 */
export const PULL_TUNING = { period: 1.1, lessonPeriod: 1.95, keepSlope: .18, sideBias: .015, harshAt: .76 };
/** 虹に入っていて提供できるとき、スミさんの一言（縦画面の吹き出し）。ボタン名は縦の「提供」。#5010 */
export const RAINBOW_FINISH_SAY = "「提供」で終えろ。一番だ";
/** TH94・TH95: 吸い出し・熱管理とも一度に吸えるのは5回まで。左の赤い葉の持ちの右に、回数を5つの点で並べる。 */
export const MAX_PULLS = 5;

const FAIL_TEXT = {
  burnt: { title: "シーシャが焦げてしまった", line: "熱が上がりきって葉が焦げた", ticker: "パッキー「…爆発ーッ！？ シーシャが焦げてしまったーッ！」" },
  cold: { title: "シーシャが冷え切ってしまった", line: "炭の熱が尽きて、煙が立たなくなった", ticker: "パッキー「…あれ〜？ 煙が……止まってしまったーッ！」" },
  leaf: { title: "フレーバーがダメになってしまった", line: "吸いすぎて、葉の香りが抜け切った", ticker: "パッキー「吸いすぎだーッ！ フレーバーが限界を迎えたーッ！」" },
};

/** 炭・熱・蒸らし・穴・詰めから、吸い出し開始時の温度を決める */
export function startTemp(cs) {
  return Number.isFinite(cs.steam?.temp) ? cs.steam.temp : temperatureAfterSteam(cs, undefined, rand(-0.03, 0.03));
}

/** 旧セッションに前工程の温度が無いときも、その一台の中心から調整を始める。 */
export function careStartTemp(cs) {
  const center = temperatureBands(cs).center;
  const previous = Number.isFinite(cs.care?.temp) ? cs.care.temp : Number.isFinite(cs.pull?.temp) ? cs.pull.temp
    : Number.isFinite(cs.practiceSource?.temperature) ? cs.practiceSource.temperature : center;
  return cs.careRound ? Math.max(.14, previous - .075 * careCoolingRate(cs)) : Number.isFinite(cs.pull?.temp) ? cs.pull.temp : center;
}

// 熱管理の説明。交換後の吸いが必須か選べるか（大会と最初の接客・#4884）だけを差し替える。
const careHint = (afterSwap) => `立ち上げから吸われ続けた炭は消耗して、温度が下がっていく。温度を戻すのは炭だ。交換する炭の数と置き方を決める。外寄りは穏やかに、内寄りは強く熱が入る。替える炭は最初の炭焼きのときに一緒に焼いておいたもので、トングで持ってきて入れ替える。最初の炭焼きの焼け具合が良いほど温度がしっかり戻り、長く持つ。${afterSwap}炎の印まで上がって焦げても、雪の印まで冷え切っても、その一台はダメになる`;

const MODES = {
  pull: {
    store: "pull", title: "吸い出し", min: 2, safe: 3, drift: false, serveLabel: "提供する",
    hint: "右の上げ吸いで温度を上げ、左の下げ吸いで下げる。中央のキープは左寄りで微減、右寄りで微増。雨の日は熱が入りにくいので、温度が下がったら上げ吸いを増やそう。吸い終えてから次の針を止めよう。緑は適温、白金は虹に近い適温だ。最適温を狙うなら、虹色の目盛りに針を止めろ。虹に入ったら「提供」で終えろ。一番だ。蒸らしで被弾すると暴走マスが生まれる。止めると温度が乱れ、葉が傷む。吸えるのは5回までだ。低めと高めで表情が変わる葉もある。蒸らしで集中できたほど針はゆっくり動く",
    start: startTemp, focus: pullFocusFromSteam,
  },
  care: {
    store: "care", title: "熱管理", min: 1, safe: 2, drift: true, serveLabel: "整え終える",
    hint: careHint("そのあとの吸いは味の確かめで、温度は少ししか動かない。1〜2口で整え終えよう。"),
    optionalHint: careHint("交換したあとは、そのまま戻してもいい。吸うなら味の確かめで、温度は少ししか動かない。1〜2口が目安だ。"),
    start: careStartTemp, focus: () => ({ slow: 1, window: 1 }),
  },
};

/** 最も強い上げ吸いを葉に負担がかからない回数まで行っても、まだ適温に届かないか。 */
export function hasStartupShortfall(cs, startTemp) {
  const up = ZONES.find(zone => zone.id === "up");
  const rise = heatDelta(cs, up.justDelta + PULL_TUNING.sideBias);
  const safe = MODES.pull.safe + makerMixProfile(cs).safePullsBonus;
  return startTemp + rise * safe < temperatureBands(cs).ideal[0];
}

export function runPull(cs, options) { return pullGame(cs, MODES.pull, options); }
export async function runCare(cs, { round = 0, holdFailedResult = false, review = null, optionalPull = cs.mode === "tournament",
  title = round ? `調整 ${round}回目` : "熱管理" } = {}) {
  cs.careRound = round;
  const completed = await pullGame(cs, { ...MODES.care, min: optionalPull ? 0 : MODES.care.min, optionalPull, title },
    { holdFailedResult, review });
  if (completed === false) throw new Error("Care interrupted before finishing");
  if (round && cs.care) {
    cs.careHistory ??= [];
    cs.careHistory[round - 1] = { ...cs.care, coalsDetail: cs.careCoals ? { ...cs.careCoals } : null };
    setBenchRankProgress(cs, null);
    refreshBench();
  }
}

async function pullGame(cs, mode, { holdFailedResult = false, review = null } = {}) {
  const owner=state;
  await waitBenchReady(cs, mode.store);
  if(state!==owner)return false;
  const tutorial = cs.mode === "tutorial";
  const pullLesson = tutorial && mode.store === "pull";
  // 熱管理の表示は従来の目盛り数を使う。
  const cellCount = mode.drift ? CARE_PULL_DIAL_CELLS : PULL_DIAL_CELLS;
  const steamHits = mode.drift ? 0 : Math.max(0, Math.floor(Number(cs.steam?.hits) || 0));
  const pullCells = Array.from({ length: cellCount }, (_, i) => ({
    from: i / cellCount, to: (i + 1) / cellCount, center: (i + .5) / cellCount,
  }));
  const cellAt = at => pullCells[clamp(Math.floor(at * cellCount), 0, cellCount - 1)];
  const cellBoundary = at => Math.round(at * cellCount) / cellCount;
  // 本番は上げ吸い・下げ吸いの区間が狭い（PST02）。レッスンは今までの区間（PST04）
  const originalZones = tutorial ? LESSON_ZONES : ZONES;
  const zones = mode.drift ? originalZones : originalZones.map(zone =>
    ({ ...zone, from: cellBoundary(zone.from), to: cellBoundary(zone.to) }));
  const stopPosition = at => mode.drift ? at : cellAt(at).center;
  const side = zones[0].to, grad = (f) => (side * f).toFixed(3), gradR = (f) => (1 - side * f).toFixed(3);
  if (mode.store === "pull" && !cs.pullDone) startNaruFinish(cs, growthLesson(state, "M-W3"));
  const context=craftContext(cs);
  // 吸い出しを終える操作は、練習・チュートリアルでも「提供する」（2026-11-12 オーナー）。
  // 吸い切りの案内文も必ずこの実ラベルを指すよう、ボタンと同じ値から文言を作る。
  const serveBtnLabel = mode.serveLabel;
  // 葉が傷むと適温帯が細くなるので、ダメージのたびに bands/ideal を取り直す。中心は動かないので一度だけ。
  let bands = temperatureBands(cs), ideal = bands.ideal;
  const center = bands.center;
  const maker = makerMixProfile(cs);
  const safeLimit = mode.safe + (maker.safePullsBonus || 0);
  // 熱すぎる吸引のペナルティも、緑上端〜危険帯の中の同じ相対位置で始める。
  const harshTemp = visualTemperature(PULL_TUNING.harshAt, bands);
  // リニューアル（CRN03・04・06・10）: 止めた瞬間の光りと音・行き先・吸っている間の弧・良くなった一口の手応え・集中の札・結果の一語。
  // 桜井版（CRN16）はリニューアル前のとおり（芯に入った一口だけ手応え）。
  const renewal = renewalCraft(cs);
  // 第1章の桜井式大会では、攻めの帯に審査の上積みがある。
  const attacking = attackGuide(cs);
  // テスト用（craftTest.aim = "attack"）: 安全な口数の範囲で、攻めの帯の内側（上下2割を除く）に入る最短の吸い方を探し、
  // その1口目の針の位置を返す。内側が無ければ帯の全体、それも無ければ口数の上限まで探す。それでも無ければ null。
  const planAttackPull = () => {
    const range = attackRange(bands);
    if (!range) return null;
    const w = range.high - range.low, lo = range.low + w * .2, hi = range.high - w * .2, mid = (lo + hi) / 2;
    const moves = mode.drift
      ? [...new Map(Array.from({ length: 99 }, (_, k) => (k + 1) / 100)
        .map(at => [Math.round(pullHeat(actionAt(at).delta) * 1e4), at]))]
        .map(([d, at]) => ({ heat: d / 1e4, cell: { center: at } }))
      : cellMoves();
    const need = Math.max(1, mode.min - pulls);
    // 吸いすぎの減点（1口ごとに8）を避けるため、安全な口数の範囲で帯に入る吸い方を先に探す。
    // 内側（上下2割を除く）を優先し、見つからなければ帯の全体。それでも無ければ従来どおり口数の上限まで探す。
    const safeLeft = Math.max(need, safeLimit - pulls);
    const search = (maxDepth, innerOnly) => {
      let frontier = new Map([[Math.round(T * 1000), { t: T, first: null }]]);
      for (let depth = 1; depth <= maxDepth; depth++) {
        const predictionBands = depth === 1 ? guidanceBands ?? bands : bands;
        const next = new Map();
        let best = null;
        for (const node of frontier.values()) {
          const target = mode.drift ? null : depth === 1 ? rainbowStop : rainbowTargetAt(node.t, bands, moves);
          for (const { heat, cell } of moves) {
            const at = cell.center;
            const t = mode.drift ? node.t + heat : predictPullTemperature(at, heat, false, node.t, target, predictionBands);
            const first = node.first ?? at;
            if (t >= DANGER_TEMP - .02 || t <= .02) continue;
            const inBand = innerOnly ? (t >= lo && t <= hi) : (t >= range.low && t <= range.high);
            if (depth >= need && inBand && (!best || Math.abs(t - mid) < best.gap)) best = { gap: Math.abs(t - mid), first };
            const key = Math.round(t * 1000);
            if (!next.has(key)) next.set(key, { t, first });
          }
        }
        if (best) return best.first;
        frontier = next;
      }
      return null;
    };
    return search(safeLeft, true) ?? search(safeLeft, false) ?? search(MAX_PULLS - pulls, true);
  };
  // テスト用（craftTest.aim = "attack"）: 上手な自動操作が中心ではなく攻めの帯のまん中を狙う。
  const autoGoal = () => { const r = attacking && craftTest.aim === "attack" ? attackRange(bands) : null; return r ? (r.low + r.high) / 2 : center; };
  const attackNote = attacking ? `桃色の「攻めの帯」で${mode.drift ? "整え終えれば" : "提供すれば"}、この回の審査が伸びる（帯の上を越えると味が崩れる）。` : "";
  const panel = stepPanel(mode.store, mode.title, tutorial
    ? mode.drift ? `温度を戻すのは炭。交換する数と置き方で決まる。${mode.optionalPull ? "交換したあとは、そのまま戻してもいい。吸うなら1〜2口で確かめよう" : "そのあとの吸いは味の確かめで、温度は少ししか動かない。1〜2口で整え終えよう"}`
    : "中央のキープは左寄りで微減、右寄りで微増。右の上げ吸いは温度を上げ、左の下げ吸いは温度を下げる。雨の日は上げ吸いを増やそう。吸い終わってから次の針を止める"
    : attackNote + (mode.optionalPull ? mode.optionalHint : mode.hint));
  // スマホは「技」の札だけを出す。文はここで読む（PHN18・css/craft-phone.css。PC は今までどおり画面に出る）
  if (effectVisible("technique")) panel.closest?.(".bench")?.querySelector?.(".bench-guide-tip > p")?.after?.(el("div.bench-guide-extra.bench-guide-phone", [
    el("ul", [el("li", [el("b", { text: "技" }), el("span", { text: "技術でゲージがゆっくり" })])]),
  ]));
  const concentration = mode.focus(cs);
  // 疲れが付くと途中から針が速く、成功帯が狭くなるので、毎回計算し直す。
  const slowNow = () => skill.slow(cs) * concentration.slow;
  const basePeriod = tutorial ? PULL_TUNING.lessonPeriod : PULL_TUNING.period; // レッスンは今までの速さ（1.5秒×1.3）
  const widenNow = () => skill.window(cs, "pull") * (tutorial ? 1.4 : 1) * concentration.window;
  let widen = widenNow();
  let coreTemp = mode.start(cs);
  const initialTemp = coreTemp;
  let carePullHeat = 0;
  const upResponse = heatDelta(cs, 1, { tasting: mode.drift }), downResponse = -heatDelta(cs, -1, { tasting: mode.drift });
  const pullHeat = delta => {
    const heat = delta * (delta > 0 ? upResponse : downResponse);
    return mode.drift && heat > 0 ? Math.min(heat, Math.max(0, CARE_PULL_HEAT_LIMIT - carePullHeat)) : heat;
  };
  let T = coreTemp;
  const conditions = craftConditions(cs);
  ensureFlavorLife(cs);
  setBenchLeaf(cs);
  let pulls = 0, justs = 0, criticals = 0, smokeRings = 0, failed = null, coals = null;
  // 熱管理だけ: 炭が燃え進んで熱が落ちる速さと、洞察で小さくなる揺らぎ
  const clarity = mode.drift ? skill.clarity(cs) : 1;
  const baseCool = mode.drift ? rand(0.008, 0.011) * assistEffect(cs).cool * careCoolingRate(cs) : 0;
  let coolRate = 0, elapsed = 0;
  const wobblePhase = rand(0, 6.28);
  const wobbleSize = mode.drift ? .014 * (1 - .7 * clarity) * handlingFactor(cs, "wobbleRate") : 0;
  const wobble = () => wobbleSize * Math.sin(elapsed * 1.7 + wobblePhase);

  // ---- 画面
  const thermometer = buildThermometer({ cs, finishGuide: mode.store === "pull", attackGuide: attacking, coldLimit: mode.drift ? COLD_OUT : null, height: 360, width: 64 });
  // SVGの縦横比を保ち、針・リングを同じ中心で回す。
  const id = ++dials;
  const rainbowId = `pull-rainbow-${id}`;
  const dial = el("div.pull-dial", { role: "img", "aria-label": "吸い出しのメーター", dataset: { downEnd: zones[0].to, keepEnd: zones[1].to, cellCount },
    html: `<svg viewBox="0 0 480 240" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <defs>${mode.drift ? `<linearGradient id="dial-grad-${id}" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#1a56cc"/><stop offset="${grad(.59)}" stop-color="#3c8fe8"/><stop offset="${grad(1.12)}" stop-color="#647bb0"/>
      <stop offset=".5" stop-color="#887c70"/><stop offset="${gradR(1.12)}" stop-color="#9e5a46"/><stop offset="${gradR(.59)}" stop-color="#ff7525"/><stop offset="1" stop-color="#ff431b"/>
    </linearGradient>` : pullHeatGradient(`dial-grad-${id}`, DIAL.cx - DIAL.r1, DIAL.cx + DIAL.r1)}
    <radialGradient id="dial-shade-${id}" cx=".5" cy="1" r=".72">
      <stop offset=".35" stop-color="#000" stop-opacity=".34"/><stop offset=".72" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".26"/>
    </radialGradient></defs>
    <path class="dial-recess" d="${dialSector(0, 1, 118, 212)}"/>
    <path class="dial-ring" d="${dialSector(0, 1)}" fill="url(#dial-grad-${id})"/>
    <path class="dial-shade" d="${dialSector(0, 1)}" fill="url(#dial-shade-${id})"/>
    <path class="dial-gloss" d="${dialSector(0, 1, DIAL.r1 - 18, DIAL.r1)}"/>
    ${mode.drift ? [zones[0].to, zones[1].to].map((p) =>
      `<path class="pg-divider" d="M${dialPoint(p, DIAL.r0 - 4)}L${dialPoint(p, DIAL.r1 + 2)}"/>`).join("") : ""}
    ${zones.map((z) => `<g class="pg-zone z-${z.id}"><path class="pg-sense-extra"/><path class="pg-just"/></g>`).join("")}
    ${mode.drift ? "" : '<g class="pg-special-cells"/>'}
    <path class="dial-rim" d="${dialSector(0, 1)}"/>
    ${mode.drift ? "" : `<path fill="none" stroke="#110c18" stroke-width="2"
      d="${pullCells.slice(1).map(({ from }) => `M${dialPoint(from, DIAL.r0)}L${dialPoint(from, DIAL.r1)}`).join("")}"/>`}
    ${renewal ? `<path class="pg-draw-arc" fill="none" pathLength="1" d="M${dialPoint(0, DIAL.r1 + 12)}A${DIAL.r1 + 12} ${DIAL.r1 + 12} 0 0 1 ${dialPoint(1, DIAL.r1 + 12)}"/>` : ""}
    <g class="pg-needle" data-test="pull-needle">
      <path class="needle-trail" d="M${DIAL.cx} ${DIAL.cy - 9}V${DIAL.cy - DIAL.r1 + 7}"/>
      <path class="needle-body" d="M${DIAL.cx - 3} ${DIAL.cy}L${DIAL.cx - 1.5} ${DIAL.cy - DIAL.r1 + 5}L${DIAL.cx + 1.5} ${DIAL.cy - DIAL.r1 + 5}L${DIAL.cx + 3} ${DIAL.cy}Z"/>
      <path class="needle-light" d="M${DIAL.cx} ${DIAL.cy - 9}V${DIAL.cy - DIAL.r1 + 7}"/>
      <path class="needle-cap" d="M${DIAL.cx} ${DIAL.cy - DIAL.r1 - 8}l-5 11h10Z"/>
    </g>
    <circle class="dial-pivot-rim" cx="${DIAL.cx}" cy="${DIAL.cy}" r="9"/>
    <circle class="dial-pivot" cx="${DIAL.cx}" cy="${DIAL.cy}" r="5"/>
  </svg>` });
  const labels = el("div.pull-dial-labels", zones.filter(z => z.id !== "keep").map(z => el(`div.pull-zone-label.l-${z.id}`, [
    el("b", { text: z.id === "keep" ? z.label : `${z.mark} ${z.label}` }),
    el("span", { text: z.id === "keep" ? "この温度を維持" : z.id === "down" ? "温度を下げる" : "温度を上げる" }),
  ].filter(Boolean))));
  if (effectVisible("sense")) dial.append(effectBadge("sense", "感"));
  if (effectVisible("technique")) dial.append(effectBadge("technique", "技"));
  const currentZoneLabel = el("b", { text: "下げ吸い" });
  // CRN06: 止めたらどこへ行くかを、針のそばでも読めるように（温度計の点線と同じ予告）
  const destination = el("span.pull-destination", { dataset: { test: "pull-destination" } });
  const currentZone = el("div.pull-current-zone", { dataset: { test: "pull-current-zone" } }, [
    el("small", { text: "針の現在位置" }), currentZoneLabel, renewal ? destination : null,
  ]);
  const dialRow = el("div.pull-dial-row", [dial, labels, currentZone]);
  const needle = dial.querySelector(".pg-needle");
  const rainbowAim = mode.drift ? null : dial.querySelector(".pg-special-cells");
  const design = runawayDesign();
  const justs$ = [...dial.querySelectorAll(".pg-just")];
  const senseExtras = [...dial.querySelectorAll(".pg-sense-extra")];
  const justBounds = (zone, scale = widen) => {
    const midpoint = (zone.just[0] + zone.just[1]) / 2;
    const half = (zone.just[1] - zone.just[0]) * scale / 2;
    return [Math.max(zone.from, midpoint - half), Math.min(zone.to, midpoint + half)];
  };
  const placeJusts = () => zones.forEach((z, i) => {
    const [from, to] = justBounds(z);
    const [baseFrom, baseTo] = effectVisible("sense") ? justBounds(z, widen / (1 + 0.45 * effectTier("sense"))) : [from, to];
    const extra = (baseFrom - from) + (to - baseTo);
    justs$[i].setAttribute("d", dialSector(baseFrom, baseTo));
    senseExtras[i].setAttribute("d", [
      from < baseFrom ? dialSector(from, baseFrom) : "",
      baseTo < to ? dialSector(baseTo, to) : "",
    ].join(" "));
    senseExtras[i].dataset.span = extra.toFixed(4);
    justs$[i].dataset.from = from;
    justs$[i].dataset.to = to;
    justs$[i].dataset.span = (to - from).toFixed(4); // 芯（成功帯）の実際の幅（ダイヤル一周＝1）
  });
  placeJusts();
  const moveNeedle = (at) => {
    setAttr(needle, "transform", `rotate(${((at - 0.5) * 180).toFixed(2)} ${DIAL.cx} ${DIAL.cy})`);
    setData(needle, "pos", (at * 100).toFixed(2));
    needle._onMove?.(at);
    const landing = stopPosition(at);
    const zone = zones.find(z => landing >= z.from && landing <= z.to) || zones[1];
    if (currentZone.dataset.zone !== zone.id) currentZone.dataset.zone = zone.id;
    const label = zone.id === "keep" ? !mode.drift && landing === .5 ? "キープ・維持" : landing < .5 ? "キープ左・微減" : "キープ右・微増" : zone.label;
    if (currentZoneLabel.textContent !== label) currentZoneLabel.textContent = label;
  };
  moveNeedle(0);
  // 回数の点は表示しない（TH80）。炭・雨だけ短い札に残す。
  const tags = el("span.pull-tags");
  const readout = el("div.pull-read");
  const drawStatus = el("span.pull-draw-status", { role: "status", dataset: { test: "pull-draw-status" } });
  // TH89: 蛇腹のホースと硬い持ち手・吸い口。ペンに見えないよう、筒の太さと曲がりで描く。
  const inhale = el("span.pull-btn-icon", { "aria-hidden": "true", html: HOSE_ICON });
  // 「（針を止める）」は分けておく（スマホは絵と「吸う」だけを大きく出す・css/craft-phone.css）。文は今までと同じ
  const pullIdle = () => ["吸う", el("span.pull-btn-note", { text: "（針を止める）" })];
  const pullLabel = el("span.btn-label", pullIdle());
  const pullBtn = el("button.btn.primary", { dataset: { test: "pull-stop" }, disabled: true }, [inhale, pullLabel]);
  const deepBtn = mode.store === "pull" && !tutorial && growthLesson(state,"M-S4") ? el("button.btn", { text:"ズボー", title:"一気に深く吸って熱を大きく上げる", "aria-label":"ズボー（一気に深く）", disabled:true, dataset:{test:"pull-deep"} }) : null;
  const blindBtn = mode.store==="pull"&&cs.mode==="tournament"&&growthLesson(state,"M-B3")?el("button.btn.ghost.small",{
    text:"味の名前を伏せる",title:"白紙の味カード。審査員の受け止めの振れ幅が大きくなる",dataset:{test:"pull-blind"},"aria-pressed":String(!!cs.blindService),
    onclick:()=>{if(state!==owner||drawing||finished)return;cs.blindService=!cs.blindService;blindBtn.setAttribute("aria-pressed",String(cs.blindService));},
  }):null;
  const serveStatus = el("span.pull-serve-status", { role: "status", dataset: { test: "pull-serve-status" } });
  const serveIcon = el("span.pull-serve-icon", { "aria-hidden": "true", html: '<svg viewBox="0 0 48 40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="23" width="8" height="14" rx="1.5"/><path d="m11 26 7-6c1-1 3-1 4-1h6c2 0 3 1 3 3s-1 3-3 3h-7M11 34h16c2 0 4-1 6-2l10-7c2-1 3-4 1-6s-3-1-5 0l-8 6"/></svg>' });
  const serveBtn = el("button.btn", { dataset: { test: "pull-serve", minPulls: mode.min }, disabled: true }, [
    serveIcon, el("span.btn-label", { text: serveBtnLabel }), serveStatus,
  ]);
  // 吸った回数の点。無傷で吸える回数を超える点は橙の枠で、吸いすぎの範囲だと分かるようにする。
  const pips = Array.from({ length: MAX_PULLS }, (_, i) => el(`i.pull-pip${i >= safeLimit ? ".over" : ""}`, { "aria-hidden": "true" }));
  const pullCount = el("b.pull-count-num");
  const counter = el("span.pull-count", { role: "img", dataset: { test: "pull-count" } }, [el("span.pull-pips", pips), pullCount]);
  const lifeLeaves = el("span.pull-life-leaves");
  const omen = growthFeature(state,"omen") ? el("span.pull-omen", {role:"status",dataset:{test:"pull-omen"}}) : null;
  const summary = el("div.pull-summary", [
    el("div.pull-life", [el("span.pull-life-label", { text: "フレーバーの持ち" }), lifeLeaves, tags, drawStatus]),
    el("div.pull-life.pull-count-box", [el("span.pull-life-label", { text: mode.drift ? "吸った回数" : "吸い出し回数" }), counter]),
  ]);
  if (craftStageEnabled()) dialRow.append(tags);
  if(omen)dialRow.append(omen);
  const actionButtons=[pullBtn,deepBtn,blindBtn,serveBtn].filter(Boolean);
  const controls=el(`div.pull-btns${actionButtons.length>2?".with-options":""}`,{style:actionButtons.length>2?{gridTemplateColumns:`minmax(0,1.75fr) repeat(${actionButtons.length-1},minmax(0,1fr))`}:{}},actionButtons);
  // 暴走マスの知らせは、マスが決まった時（狙いの帯を出す時）に数秒だけ出す（ずっとは出さない。2026-12-09 オーナー指示）
  const runawayAlert = steamHits ? el("div.pull-runaway-alert", { role: "status", hidden: true, dataset: { test: "pull-runaway-alert" } }) : null;
  const play = el("div.pull-play", [runawayAlert, dialRow, effectLine("technique", "技", "技術でゲージがゆっくり"), summary, controls]);
  if (steamHits) { play.dataset.runawayDesign = design; play.dataset.runawayHits = steamHits; }
  play.setAttribute("aria-label", "左の下げ吸いで温度を下げ、中央でキープ、右の上げ吸いで温度を上げる");
  const main = el("div.pull-main", [play]);
  panel.append(el(`div.pull${mode.drift ? ".pull-care" : ""}`, [thermometer.root, main]));
  thermometer.root.append(readout);
  thermometer.update(T);
  if (tutorial && !mode.drift && !await explainTutorialStep(cs, mode.store)) return false;
  const gameClock = createCraftClock(panel);
  dockBenchLeaf(cs, lifeLeaves);

  // 温度を短い一語と色にする（温度計の札・行き先の予告で共通）
  const temperatureWord = (temp, targetBands = bands) => {
    if (attacking && inAttackRange(temp, attackRange(targetBands))) return ["攻めの帯", "attack"];
    const [low, high] = targetBands.ideal;
    const inZone = isIdealTemperature(temp, targetBands), expressive = targetBands.expressionWeight >= .999;
    const optimal = isRainbowTemperature(temp, targetBands);
    const position = (temp - low) / (high - low);
    const goodLabel = expressive ? position < .35 ? "適温・低" : position > .65 ? "適温・高" : "適温" : "適温";
    const near = nearRainbowSide(temp, targetBands);
    if (near) return [expressive ? goodLabel : `虹に近い（${near === "low" ? "低め" : "高め"}）`, "platinum"];
    return optimal ? [`最${goodLabel}`, "optimal"] : inZone ? [goodLabel, "ok"] : temp >= DANGER_TEMP ? ["焦げる寸前！", "danger"]
      : temp > high ? ["熱い", "hot"] : mode.drift && temp <= COLD_OUT + 0.08 ? ["冷え切りそう！", "cold"] : ["ぬるい", "cool"];
  };
  const focusNote = renewal && mode.store === "pull" ? steamFocusNote(cs) : null;
  // 針が動く間は毎フレーム呼ばれる。状態の一語・札・行き先予告は、値が変わった時だけ更新する（#3500 F-1）。
  let readoutKey = "", tagsKey = "", destKey = "", shownCompleted = -1;
  let deepHovered = false, deepFocused = false;
  const renderDestination = () => {
    // 狙う帯はカウントダウン中から見せる。針の予告と入力は開始後だけ。
    const showAim = !drawing && !finished && !failed && pulls < MAX_PULLS && !choosing && !gameClock.paused;
    const showDestination = running && showAim;
    updateRainbowAim(showAim);
    if (showDestination) {
      const deep = deepHovered || deepFocused;
      const landing = deep ? stopPosition(pos) : landingAt(pos);
      const key = `1|${landing.toFixed(4)}|${deep}|${T.toFixed(4)}|${pulls}|${cs.leaf.hp}`;
      if (key === destKey) return;
      destKey = key;
      const delta = deep ? LESSON_TUNING.deepHeat : actionAt(landing).delta;
      const predicted = predictPullTemperature(landing, pullHeat(delta), deep);
      const runawayAhead = !mode.drift && runawayCells?.includes(Math.floor(landing * cellCount));
      thermometer.preview(predicted);
      const [destWord, destTone] = temperatureWord(predicted, guidanceBands ?? bands);
      setText(destination, `止めると → ${destWord}`);
      setData(destination, "tone", destTone);
      if (omen) setText(omen, runawayAhead ? "暴走マス！ 止めると温度が乱れ、葉が傷む"
        : isBurnt(predicted) ? "次の一口で焦げそうだ"
        : mode.drift && predicted <= COLD_OUT + .04 ? "冷え切る前に熱を戻したい"
        : predicted >= harshTemp ? "次の一口は熱が強すぎそうだ"
        : pulls + 1 > safeLimit && cs.leaf.hp <= 1 ? "これ以上吸うと、最後の葉が抜けそうだ"
        : pulls + 1 > safeLimit ? "次の一口から葉を傷めそうだ" : "");
    } else {
      if (destKey === "0") return;
      destKey = "0";
      thermometer.preview(null);
      setText(destination, "");
      setData(destination, "tone", "");
      if (omen) setText(omen, "");
    }
  };
  const render = () => {
    const canPull = running && !drawing && !finished && !failed && pulls < MAX_PULLS;
    thermometer.update(T);
    setBenchTemperature(cs, T);
    renderDestination();
    if (choosing) return;
    // 虹の成功演出は温度計と同じ帯を使う。
    // 今の温度を短い一語で。温度計の印と同じ色にする。
    const [state, tone] = temperatureWord(T);
    setData(readout, "tone", tone);
    const drift = mode.drift && running && !drawing;
    const nextReadout = `${state}|${drift}`;
    if (nextReadout !== readoutKey) {
      readoutKey = nextReadout;
      readout.replaceChildren(el("b.pull-state", { text: state }), drift ? el("span.pull-drift", { text: "↓", title: "炭が燃え進んで、熱が落ちていく" }) : "");
    }
    const nextTags = `${coals}|${cs.vent}|${conditions.rainy}|${focusNote?.tag?.text || ""}`;
    if (nextTags !== tagsKey) tagsKey = nextTags, tags.replaceChildren(...[
      coals != null && el("span.pull-tag", { text: coals ? `炭×${coals}` : "炭そのまま", title: coals ? `消耗した炭を${coals}個交換した` : "炭は交換していない" }),
      cs.vent === "closed" && el("span.pull-tag", { text: "蓋：閉" }),
      conditions.rainy && el("span.pull-tag", { text: "雨", title: "熱が入りづらい" }),
      // CRN10: 蒸らしの集中が、この吸い出しの針と芯に効いていることを見せる
      focusNote?.tag && el("span.pull-tag.focus", { text: focusNote.tag.text, title: focusNote.line, dataset: { tone: focusNote.tag.tone, test: "pull-focus" } }),
    ].filter(Boolean));
    const completed = pulls - Number(drawing);
    const remaining = Math.max(0, mode.min - completed);
    if (shownCompleted !== completed) {
      shownCompleted = completed;
      pips.forEach((pip, i) => pip.classList.toggle("on", i < completed));
    }
    setText(pullCount, `${completed}/${MAX_PULLS}`);
    setData(counter, "pulls", pulls);
    setAttr(counter, "aria-label", `吸い終えた回数 ${completed}回、上限${MAX_PULLS}回`);
    setText(serveStatus, drawing ? "吸引中" : remaining ? `あと${remaining}口` : "");
    setFlag(serveStatus, "hidden", !drawing && remaining === 0);
    setFlag(serveBtn, "disabled", !running || drawing || finished || pulls < mode.min || !!failed);
    serveBtn.classList.toggle("lesson-serve-cue", pullLesson && !serveBtn.disabled && pulls === mode.min && isIdealTemperature(T, bands));
    // 虹の中で提供できる間だけ、ボタンを軽く光らせる（もう一度虹を狙わなくていい、と分かるように）。
    serveBtn.classList.toggle("rainbow-finish", mode.store === "pull" && !serveBtn.disabled && isRainbowTemperature(T, bands));
    setFlag(pullBtn, "disabled", !canPull);
    if (deepBtn) setFlag(deepBtn, "disabled", pullBtn.disabled);
  };

  // その一台がダメになったら、すぐに止めて結果へ進む。
  const fail = (kind) => {
    if (failed) return true;
    if (useGrowthInsurance(state,cs,kind)) {
      if (kind === "leaf") { Object.assign(cs.leaf,{hp:1,burn:0,dmg:10,steps:10}); bands=temperatureBands(cs);ideal=bands.ideal;setBenchLeaf(cs); }
      else { coreTemp = T = kind === "burnt" ? DANGER_TEMP-.02 : COLD_OUT+.06;setBenchTemperature(cs,T); }
      drawStatus.textContent = "一度だけ、取り返しのつくところで手を止めた";
      reactAudience(cs,"good",{force:true});render();return false;
    }
    failed = kind; running = false; render(); serve();
    return true;
  };
  const checkTemperature = () => (isBurnt(T) ? fail("burnt") : mode.drift && isColdOut(T) ? fail("cold") : false);

  // 針（左→右→左の往復）。熱管理では同じ時間で炭の熱も動く。
  let pos = 0, dir = 1, raf = 0, last = 0, running = false, choosing = false, drawing = false, finished = false, abandoned = false;
  let stopBubbles = () => {};
  let period = basePeriod * slowNow();
  // 細かい目盛りをコマ落ちで飛ばさないよう、1フレームの移動量を抑える。
  const maxNeedleStep = mode.drift ? Infinity : .9 / cellCount;
  const loop = (now) => {
    raf = 0;
    if (!running || drawing || finished) return;
    if (state!==owner || !play.isConnected) { abandoned = true; running = false; serve(); return; }
    const current = gameClock.now();
    const dt = Math.min(0.05, (current - last) / 1000);
    last = current;
    if (gameClock.paused) {
      if (!gameClock.onPauseChange) raf = requestAnimationFrame(loop);
      return;
    }
    const next = pos + dir * Math.min(dt * 2 / period, maxNeedleStep);
    // コマ落ちで虹の目盛りを飛び越えた時も、針が星のところを通るようにする。
    if (rainbowStop && Math.min(pos, next) < rainbowStop.from && Math.max(pos, next) > rainbowStop.to) {
      pos = rainbowStop.center;
    } else pos = next;
    if (pos >= 1) { pos = 1; dir = -1; }
    if (pos <= 0) { pos = 0; dir = 1; }
    moveNeedle(pos);
    if (mode.drift) {
      elapsed += dt;
      coreTemp = clamp(coreTemp - coolRate * dt, 0, 1);
      T = clamp(coreTemp + wobble(), 0, 1);
      if (checkTemperature()) return;
      followDriftRank(current);
      render();
    } else {
      renderDestination();
    }
    raf = requestAnimationFrame(loop);
  };
  gameClock.onPauseChange?.((paused) => {
    if (paused) updateRainbowAim(false);
    if (!paused && running && !drawing && !finished && !abandoned && !raf && play.isConnected) {
      last = gameClock.now();
      raf = requestAnimationFrame(loop);
    }
  });

  const pullDelta = (zone, at) => {
    // キープ中央は維持。半円の色に合わせ、左寄りは微減、右寄りは微増。
    // 芯は手応えの判定に残し、火力は上げ吸いで右ほど、下げ吸いで左ほど強くする。
    const strength = zone.id === "down" ? (zone.to - at) / (zone.to - zone.from)
      : (at - zone.from) / (zone.to - zone.from);
    const raw = zone.id === "keep" ? (at - .5) * PULL_TUNING.keepSlope
      : zone.delta + (zone.justDelta - zone.delta) * clamp(strength, 0, 1) + PULL_TUNING.sideBias;
    // 熱管理の吸いは確かめの一口。上げ吸いで冷えた一台を戻すことはできない（E06 案A）。
    return mode.drift ? raw * CARE_PULL_SCALE : raw;
  };
  const actionAt = (at) => {
    // 温度の判定は押した目盛りの中央で行う。虹の中心（目盛りの境目）に吸着した時も、判定は目盛り単位にそろえる。
    at = stopPosition(at);
    const z = zones.find(zone => at >= zone.from && at <= zone.to) || zones[1];
    const [from, to] = justBounds(z);
    const isJust = at >= from && at <= to;
    return { z, isJust, delta: pullDelta(z, at) };
  };
  const landingAt = at => {
    const stopped = stopPosition(at);
    return !mode.drift && rainbowStop && stopped >= rainbowStop.from && stopped < rainbowStop.to
      ? rainbowStop.center : stopped;
  };
  function rainbowTargetAt(start, targetBands, moves, displayedBands = targetBands) {
    const [low, high] = targetBands.rainbow, target = (low + high) / 2;
    // 幅は今の温度計に揃える。届くかどうかは一口後の葉の傷みも含めて判定する。
    const [shownLow, shownHigh] = displayedBands.rainbow;
    const wantsPair = Math.round((shownHigh - shownLow) / RAINBOW_TEMPERATURE_PER_CELL) >= 2;
    const gapAt = ({ cell, heat }) => {
      if (runawayCells?.includes(Math.round(cell.from * cellCount))) return Infinity;
      const temp = clamp(start + heat, 0, 1);
      if (isBurnt(temp) || !isRainbowTemperature(temp, targetBands)) return Infinity;
      if (cell.center === .5) return -1;
      // 同じように虹へ届くなら、白金を両隣に置ける内側の目盛りを選ぶ。
      return Math.abs(temp - target) + (cell.from === 0 || cell.to === 1 ? 1 : 0);
    };
    let best = -1, bestGap = Infinity;
    let pairStart = -1, bestPairGap = Infinity, previousGap = Infinity;
    for (let i = 0; i < moves.length; i++) {
      const gap = gapAt(moves[i]);
      if (gap < bestGap) { best = i; bestGap = gap; }
      if (!wantsPair && gap === -1) return moves[i].cell;
      // 2目盛りとも実際に虹へ届く組のうち、キープか理想の温度に近い組を選ぶ。
      const pairGap = previousGap + gap;
      // 細かい目盛りでは、同じ強さの吸いが並んでも虹を広げない。
      const distinctPulls = tutorial || moves[i - 1]?.heat !== moves[i].heat;
      if (wantsPair && distinctPulls && pairGap < bestPairGap) { pairStart = i - 1; bestPairGap = pairGap; }
      previousGap = gap;
    }
    if (pairStart >= 0) {
      const left = moves[pairStart], right = moves[pairStart + 1];
      return { from: left.cell.from, to: right.cell.to, center: (left.cell.from + right.cell.to) / 2 };
    }
    if (best >= 0) return moves[best].cell;
    // 白金から、キープと上げ／下げ吸いの刻みの間に虹が落ちることがある。
    // 一番近い一目盛りに限り、吸った後の温度を虹の端に合わせる。
    if (!nearRainbowSide(start, displayedBands) && !isRainbowTemperature(start, displayedBands)) return null;
    const warming = start < low;
    let correction = null, nearest = Infinity;
    for (const { cell, heat } of moves) {
      if (runawayCells?.includes(Math.round(cell.from * cellCount)) || (warming ? heat <= 0 : heat >= 0)) continue;
      const temp = clamp(start + heat, 0, 1);
      if (isBurnt(temp)) continue;
      const temperature = clamp(temp, low, high);
      if (isBurnt(temperature)) continue;
      const distance = Math.abs(temp - temperature);
      if (distance < nearest) {
        correction = { ...cell, temperature };
        nearest = distance;
      }
    }
    return correction;
  }
  const cellMoves = () => pullCells.map(cell => ({ cell, heat: pullHeat(actionAt(cell.center).delta) }));
  function nextPullBands() {
    if (pulls + 1 <= safeLimit) return bands;
    const leaf = { ...cs.leaf };
    applyLeafDamage(leaf, leafDamagePerPull(cs));
    return leaf.hp > 0 ? temperatureBands({ ...cs, leaf }) : null;
  }
  function platinumSideAt(cell, target) {
    if (!target) return "";
    const width = target.to - target.from;
    if (cell.center >= target.from - width && cell.center < target.from) return "low";
    if (cell.center > target.to && cell.center <= target.to + width) return "high";
    return "";
  }
  function platinumCellsAt(nextBands, moves) {
    const destination = ({ cell, heat }) => predictPullTemperature(cell.center, heat, false, coreTemp);
    if (rainbowStop) {
      const from = Math.round(rainbowStop.from * cellCount);
      const to = Math.round(rainbowStop.to * cellCount);
      const size = to - from;
      const stops = [];
      // 虹と同じ目盛り数を左右に取る。白金へ届かない目盛りがあれば、そこで途切れる。
      for (const [side, boundary, step] of [["low", from, -1], ["high", to, 1]]) {
        let edge = boundary;
        for (let i = 0; i < size; i++) {
          const move = moves[edge + Math.min(step, 0)];
          if (!move || nearRainbowSide(destination(move), nextBands) !== side) break;
          edge += step;
        }
        if (edge !== boundary) {
          stops.push([Math.min(edge, boundary) / cellCount, Math.max(edge, boundary) / cellCount, side]);
        }
      }
      return stops;
    }
    const closest = {};
    for (const move of moves) {
      const { cell } = move;
      const temp = destination(move);
      const side = nearRainbowSide(temp, nextBands);
      if (!side) continue;
      const edge = nextBands.rainbow[side === "low" ? 0 : 1];
      const gap = Math.abs(temp - edge);
      if (!closest[side] || gap < closest[side].gap) closest[side] = { stop: [cell.from, cell.to, side], gap };
    }
    return Object.values(closest).map(({ stop }) => stop);
  }
  // 緑マス = 白金のすぐ外側の目盛り（2026-12-07 オーナー確認「緑は金のあたりになる」）。
  // 温度帯や到達温度で割り出すと盤面の離れた場所へ飛ぶので、白金の範囲を虹幅ぶん外へ広げて位置で決める。
  function greenRangesAt(stops) {
    const width = rainbowStop ? rainbowStop.to - rainbowStop.from
      : Math.max(0, ...stops.map(([from, to]) => to - from));
    if (!width) return [];
    return stops.map(([from, to, side]) => side === "low" ? [from - width, from] : [to, to + width]);
  }
  // 吸い出しの温度は針を待つ間は一定。案内は帯の表示状態が切り替わった時だけ更新する。
  let aiming = false, rainbowStop = null, guidanceBands = null, runawayCells = null;
  function updateRainbowAim(ready) {
    if (!rainbowAim || ready === aiming) return;
    aiming = ready;
    destKey = "";
    const nextBands = ready ? nextPullBands() : null;
    guidanceBands = nextBands;
    const moves = nextBands ? cellMoves() : [];
    rainbowStop = nextBands ? rainbowTargetAt(coreTemp, nextBands, moves, bands) : null;
    const platinumStops = nextBands ? platinumCellsAt(nextBands, moves) : [];
    const rainbow = rainbowStop ? [rainbowStop.from, rainbowStop.to] : null;
    if (steamHits && nextBands && !runawayCells) {
      // 虹がまだ盤に無い時は、虹の温度へ向かう側（温めるなら右端、冷ますなら左端）に寄せる（2026-12-09 オーナー指摘）
      const toward = coreTemp < (nextBands.rainbow[0] + nextBands.rainbow[1]) / 2 ? 1 : 0;
      runawayCells = chooseRunawayCells(steamHits, cellCount, rainbow, platinumStops, greenRangesAt(platinumStops), toward);
      cs.runawayCells = [...runawayCells];
      runawayAlert.textContent = `蒸らしで${steamHits}回被弾 → 暴走マス${runawayCells.length}個発生！`;
      runawayAlert.hidden = !runawayCells.length;
      setTimeout(() => { runawayAlert.hidden = true; }, RUNAWAY_ALERT_MS);
    }
    const middle = (DIAL.r0 + DIAL.r1) / 2;
    const point = at => dialCoords(at, middle);
    let guide = pullPlatinumSectors(platinumStops, rainbow, rainbowId, point, dialSector);
    if (rainbow) {
      const [from, to] = rainbow;
      guide += `<defs>${pullRainbowGradient(rainbowId, [point(from), point(to)])}</defs>
        <path fill="url(#${rainbowId})" d="${dialSector(from, to)}"/>
        ${pullRainbowStars(rainbow, at => point(at).join(" "), cellCount, middle)}`;
    }
    if (runawayCells?.length) guide += runawaySectors(runawayCells, cellCount, dialSector, dialCoords, (DIAL.r0 + DIAL.r1) / 2, design);
    rainbowAim.innerHTML = guide;
    setData(dial, "rainbowStops", rainbow ? JSON.stringify([rainbow]) : "");
    setData(dial, "platinumStops", platinumStops.length ? JSON.stringify(platinumStops) : "");
    setData(dial, "runawayCells", runawayCells?.length ? JSON.stringify(runawayCells) : "");
    if (runawayCells?.length) setData(dial, "runawayDesign", design);
    const inRainbow = !!(rainbow && isRainbowTemperature(T, bands));
    setData(dial, "rainbowTip", inRainbow && pulls >= mode.min ? RAINBOW_FINISH_SAY : inRainbow ? "虹をキープ" : rainbow ? "虹を狙え" : platinumStops.length ? "虹まであと少し" : "");
    setAttr(dial, "aria-label", "吸い出しのメーター" + (rainbow ? "。虹色の目盛りで針を止めると虹に届く" : "")
      + (platinumStops.length ? "。白金の目盛りは虹に近い適温" : ""));
  }
  function predictPullTemperature(at, heat, deep, from = T, target = rainbowStop, targetBands = guidanceBands ?? bands) {
    const temp = clamp(from + heat, 0, 1);
    if (mode.drift || temp >= DANGER_TEMP) return temp;
    const cell = cellAt(at);
    if (!deep && target && cell.from >= target.from && cell.to <= target.to) return target.temperature ?? temp;
    const [low, high] = targetBands.rainbow;
    const side = !deep && platinumSideAt(cell, target);
    if (side) {
      // 虹の左右の目盛りは白金へ。吸い方で決まる温度変化の向きは保つ。
      const [outerLow, outerHigh] = targetBands.nearRainbow;
      const insideLow = low - Math.min(RAINBOW_MISS_MARGIN, (low - outerLow) / 2);
      const insideHigh = high + Math.min(RAINBOW_MISS_MARGIN, (outerHigh - high) / 2);
      const min = Math.max(side === "low" ? outerLow : insideHigh, heat >= 0 ? from : 0);
      const max = Math.min(side === "low" ? insideLow : outerHigh, heat <= 0 ? from : 1);
      if (min <= max) return clamp(temp, min, max);
    }
    if (!isRainbowTemperature(temp, targetBands)) return temp;
    // 虹色の目盛りを外した一口が虹に届きそうなら、近い側の適温へ戻す。
    const cooler = from < low || (from <= high && temp < (low + high) / 2);
    return cooler ? Math.max(targetBands.ideal[0], low - RAINBOW_MISS_MARGIN)
      : Math.min(targetBands.ideal[1], high + RAINBOW_MISS_MARGIN);
  }
  // 吸いすぎでフレーバーが傷む。文字は出さず、ダメージの音と揺れ、葉の傷みで伝える（TH27・TH28）。
  const damageLeaf = () => {
    applyLeafDamage(cs.leaf, leafDamagePerPull(cs));
    // 傷んだ分だけ適温帯を取り直す。温度計側も同じダメージ量から細くなる。
    bands = temperatureBands(cs); ideal = bands.ideal;
    setBenchLeaf(cs, true);
    // 適温を合わせたときは成功の絵を保ち、消耗した葉だけで吸いすぎを示す。
    if (!isIdealTemperature(T, bands)) { SE.hit(); shake(undefined, 380); }
    if (cs.leaf.hp <= 0) fail("leaf");
  };
  // 吸いすぎ・過熱の吸い出しで、はじめが疲れる。針と成功帯にすぐ反映する（TH29）。
  const strain = () => {
    if (!strainBench(cs)) return;
    period = basePeriod * slowNow(); widen = widenNow(); placeJusts();
    if (T >= harshTemp) SE.miss();
  };
  const evaluatePull = () => {
    const result = pullResult(T, pulls, justs, bands, safeLimit);
    // 攻めの帯: 帯の中は温度を満点として扱い、第1章の審査の上積みだけ票の計算（ch1-votes.js）が足す。
    const attackBand = attacking ? attackRange(bands) : null;
    const attack = !!attackBand && inAttackRange(T, attackBand);
    const baseScore = attack ? Math.max(result.score, attackScore(pulls, safeLimit)) : result.score;
    const score = Math.min(100, baseScore + (criticals ? Math.min(SKILL_TUNING.criticalCap, criticals * SKILL_TUNING.critical) : 0));
    return { ...result, attackBand, attack, score };
  };
  let rankBonus = 0, rankProgress = null, rankScore = null, rankAt = 0;
  const publishDrawRank = (progress, { pulse = true, miss = false } = {}) => {
    if (mode.drift && !cs.careRound) return;
    const { score } = evaluatePull();
    rankProgress = progress; rankScore = score; rankAt = gameClock.now();
    const live = mode.drift ? { step: `care${cs.careRound}`, score, progress }
      : { step: "shisha", pull: { score, temp: T, pulls, rankBonus }, progress };
    setBenchRankProgress(cs, live, { pulse: pulse && !miss, miss });
  };
  // 熱管理は吸っていない間も温度が動く。最後の一口の評価のまま止めると、整え終えた瞬間に
  // ランクが跳ねるので、温度の評価が変わったら追いかける（#4567）。
  const followDriftRank = (now) => {
    if (!mode.drift || rankProgress === null || now - rankAt < 250) return;
    if (evaluatePull().score === rankScore) { rankAt = now; return; }
    publishDrawRank(rankProgress, { pulse: false });
  };
  let needleFlash, zoneFlash;
  // 暴走マスで止めた一口は、吸っている間じゅう針が変な位置へ跳ね回る（#4993 オーナー指示 2026-12-07）。
  // 約90msごとに行き先が切り替わる階段状の乱れにして、滑らかな揺れではなく「暴走」に見せる。
  const runawayJitter = (elapsedMs) => {
    const x = Math.sin(Math.floor(elapsedMs / 90) * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const doPull = async (at = pos, deep = false) => {
    if (state!==owner || failed || !running || drawing || finished || pulls >= MAX_PULLS || gameClock.paused) return;
    updateRainbowAim(true);
    const before = T;
    // 通常の吸い出しでは針をセル中心に止め、虹の範囲内なら虹全体の中心に吸着させる。
    // 吸い出しの温度変化と芯の判定は actionAt で改めてセル中心にそろえる。熱管理では葉の傷みに応じて針がずれる。
    const stopped = stopPosition(at);
    const runawayLanding = !mode.drift && runawayCells?.includes(Math.floor(stopped * cellCount));
    const rainbowLanding = !mode.drift && !deep && rainbowStop && stopped >= rainbowStop.from && stopped < rainbowStop.to;
    const landed = mode.drift ? clamp(at + leafStopDrift(leafDamageRatio(cs.leaf), rand(-1, 1)), 0, 1)
      : deep ? stopPosition(at) : landingAt(at);
    const action = deep
      ? { z:{...zones[2],label:"ズボー",mark:"▲▲"}, isJust:false, delta:LESSON_TUNING.deepHeat } : actionAt(landed);
    const { z, delta } = action;
    const isJust = !runawayLanding && action.isJust;
    const [justFrom, justTo] = justBounds(z);
    const timing = mode.drift || rainbowLanding ? landed : at;
    const critical = isJust && growthCritical(state, timing - (justFrom + justTo) / 2, justTo - justFrom, { tutorial });
    drawing = true;
    delete play.dataset.lessonAdvice;
    const calmMotion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    cancelAnimationFrame(raf);
    raf = 0;
    if (!mode.drift) pos = landed;
    const snapNeedle = rainbowLanding && at !== landed;
    moveNeedle(snapNeedle ? at : landed);
    // CRN06: 押した瞬間に返す。針先と止めた帯が光り、芯ならその帯の芯が強く光る（判定の文字は出さない・TH36）
    if (renewal) {
      play.dataset.stopped = isJust ? "just" : "plain";
      play.dataset.stopZone = z.id;
      needleFlash?.cancel?.();
      zoneFlash?.cancel?.();
      if (!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
        const zone = justs$[zones.findIndex(zone => zone.id === z.id)];
        needleFlash = needle.animate?.([{ filter: "drop-shadow(0 0 0 #fff) brightness(2.2)" }, { filter: "none" }],
          { duration: 320, easing: "ease-out" });
        zoneFlash = zone?.animate?.([{ filter: isJust ? "brightness(2.1) drop-shadow(0 0 10px #ffffff)" : "brightness(1.35)" }, { filter: "none" }],
          { duration: isJust ? 700 : 450, easing: "ease-out" });
      }
      SE.click?.();
    }
    pulls++;
    if (pulls > safeLimit || (!mode.drift && pulls > 2)) {
      cs.pullRankLive = { step: mode.drift ? `care${cs.careRound}` : "pull", extra: Math.max(0, pulls - safeLimit), pulls };
      refreshBench();
    }
    const duration = autoSkill() ? 120 : DRAW_MS[z.id] * (deep ? 1.5 : 1);
    const heat = pullHeat(delta);
    if (runawayLanding) {
      applyLeafDamage(cs.leaf, RUNAWAY_TUNING.leafDamage);
      bands = temperatureBands(cs); ideal = bands.ideal;
      setBenchLeaf(cs, true);
    }
    if (mode.drift && heat > 0) carePullHeat += heat;
    const from = coreTemp, sway = T - coreTemp;
    const to = runawayLanding ? clamp(from + runawayHeat(landed), 0, 1)
      : predictPullTemperature(landed, heat, deep, from);
    const insuranceAtStart = !!cs.growthInsuranceUsed;
    play.dataset.draw = z.id;
    play.dispatchEvent(new CustomEvent("pull-inhale"));
    play.style.setProperty("--draw-duration", `${duration}ms`);
    pullLabel.textContent = "吸っている…";
    drawStatus.textContent = runawayLanding ? `暴走！ 温度が${landed >= .5 ? "急上昇" : "急降下"}、葉が傷んだ`
      : `${z.label}で吸っている…`;
    if (runawayLanding) { SE.runaway(); shake(undefined, 380); play.dataset.runawayStop = "1"; }
    setBenchDraw(cs, z.id, duration);
    const strength = (z.id === "keep" ? .65 : 1) * waterComfort(cs.water).bubble;
    // startBubbling は strength=0 を1に置き換えるため、水に届かない台では開始しない。
    stopBubbles = strength > 0 ? startBubbling({ strength }) : () => {};
    render();
    try {
      if (snapNeedle) {
        const snapped = await animateDraw({ duration: 220,
          paused: () => gameClock.paused,
          active: () => state===owner && running && !finished && !failed && play.isConnected,
          update: progress => moveNeedle(at + (landed - at) * progress),
        });
        if (!snapped || state!==owner || failed || finished) {
          if (!failed && !finished) { abandoned = true; running = false; serve(); }
          return;
        }
      }
      const complete = await animateDraw({ duration,
        paused: () => gameClock.paused,
        active: () => state===owner && running && !finished && !failed && play.isConnected,
        update: (progress, linear) => {
          if (!insuranceAtStart && cs.growthInsuranceUsed) return;
          coreTemp = progress === 1 ? to : from + (to - from) * progress;
          T = clamp(coreTemp + sway * (1 - progress), 0, 1);
          if (runawayLanding && !calmMotion) moveNeedle(progress >= 1 ? landed : runawayJitter(progress * duration));
          play.style.setProperty("--draw-progress", Math.min(1, linear).toFixed(4));
          render();
          checkTemperature();
        },
      });
      if (state!==owner || !complete || failed || finished) {
        if (!failed && !finished) { abandoned = true; running = false; serve(); }
        return;
      }
      play.dispatchEvent(new CustomEvent("pull-exhale", { detail: {
        temp: T, zone: bands.ideal, best: bands.optimal, danger: DANGER_TEMP, color: mixColor(cs.mix), last: pulls === MAX_PULLS,
      } }));
      if (isJust) justs++;
      // 授業 M-S7「龍の煙」: 吸い出しのジャスト3連続で龍の煙を見せる。
      if (mode.store === "pull" && !tutorial && growthLesson(state, "M-S7") && growthSkill(state, "K21") && (cs.dragonStreak || 0) < LESSON_TUNING.dragonStreak) {
        cs.dragonStreak = isJust ? (cs.dragonStreak || 0) + 1 : 0;
        if (cs.dragonStreak >= LESSON_TUNING.dragonStreak) {
          drawStatus.textContent = "龍が昇る。場が静まった";
          reactAudience(cs, "good", { text: "煙の輪が龍になって昇る。見ている人が静まった", force: true });
          // 画面を覆う motions の dragonSmoke は操作を止めるので使わず、吸い出し欄の上で金縁の大きな輪を昇らせる。
          const dragon = el("i", { "aria-hidden": "true", dataset: { test: "pull-dragon-smoke" }, style: {
            position: "absolute", left: "40%", top: "35%", width: "120px", height: "120px", border: "4px solid #f6dcaf", borderRadius: "50%", pointerEvents: "none", filter: "blur(1px)",
          } });
          play.append(dragon);
          // 金色がかった大きな煙の輪を、はじめの口元から吹く。煙で描けたら、線の輪は見せない（検査の目印として残す）
          if (smokeRing(dragon, { color: "#f6dcaf", big: true })) dragon.style.visibility = "hidden";
          const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
          dragon.animate(calm ? [{opacity:.9},{opacity:0}] : [{opacity:.9,transform:"scale(.5)"},{opacity:0,transform:"translateY(-120px) scale(1.8)"}], {duration:calm?400:1600}).finished.then(()=>dragon.remove(),()=>dragon.remove());
        }
      }
      if (critical) { criticals++; drawStatus.textContent = "会心の一服"; }
      if (runawayLanding) {
        if (cs.leaf.hp <= 0) { fail("leaf"); return; }
      }
      // CRN06: 吸い終わりの手応えは「温度が良くなった」一口に付ける。最適温（虹）へ入った・会心は大きく、
      // 適温へ入った一口は中くらい、中心へ近づいた一口は火の粉だけ。離れた一口には何も出さない。
      // 桜井版は、リニューアル前のとおり狙いどおりの一吸い（芯）に手応え。会心は大きく
      if (!renewal) { if (isJust) impact(play, critical ? "big" : "perfect", { at: dial, color: "#b48cff" }); }
      else {
        const pointer = thermometer.root.querySelector(".thermo-pointer") || dial;
        const host = panel.querySelector(":scope > .pull") || play;
        const rainbowNow = isRainbowTemperature(T, bands), idealNow = isIdealTemperature(T, bands);
        const closer = Math.abs(T - center) < Math.abs(before - center) - .004;
        const kind = critical || (rainbowNow && !isRainbowTemperature(before, bands)) ? "big"
          : idealNow && !isIdealTemperature(before, bands) ? "perfect" : closer ? "good" : null;
        if (kind) impact(host, kind, { at: pointer, zoomNode: thermometer.root, color: rainbowNow ? "#f6dcaf" : "#b48cff" });
      }
      if (isJust && mode.store === "pull" && !tutorial && growthSkill(state,"K21")) {
        smokeRings++;
        const ring = el("i", { "aria-hidden": "true", dataset: { test: "pull-smoke-ring" }, style: {
          position: "absolute", left: "55%", top: "30%", width: "60px", height: "60px", border: "6px solid #e4dff0", borderRadius: "50%", pointerEvents: "none", filter: "blur(1px)",
        } });
        play.append(ring);
        // 煙の輪を、はじめの口元から吹く。煙で描けたら、線の輪は見せない（検査の目印として残す）
        if (smokeRing(ring)) ring.style.visibility = "hidden";
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        const animation = ring.animate(reduced ? [{opacity:.8},{opacity:0}] : [{opacity:.8,transform:"scale(.4)"},{opacity:0,transform:"translateY(-60px) scale(1.7)"}], {duration:reduced?300:1000});
        animation.finished.then(()=>ring.remove(),()=>ring.remove());
      }
      const overdone = pulls > safeLimit;
      const atIdeal = isIdealTemperature(T, bands);
      let advice = "";
      if (tutorial && pulls >= MAX_PULLS) advice = `吸うのはここまでだ。「${serveBtnLabel}」で次へ進もう`;
      else if (pullLesson && isRainbowTemperature(T, bands) && pulls >= mode.min) advice = RAINBOW_FINISH_SAY;
      else if (pullLesson && pulls === mode.min) {
        advice = atIdeal ? `いい温度だ。「${serveBtnLabel}」を押せ` : `${mode.min}口吸ったぞ。温度を見て「${serveBtnLabel}」か、もう一口だ`;
        play.dataset.lessonAdvice = advice;
      }
      reactAudience(cs, runawayLanding ? "bad" : atIdeal ? "good" : Math.abs(T - center) > Math.abs(before - center) ? "bad" : "good",
        { text: runawayLanding ? "暴走マスで温度が乱れ、葉が傷んだ" : advice, force: runawayLanding || !!advice });
      thermometer.pop(runawayLanding ? "!" : z.id === "keep" ? z.mark : isJust ? z.mark.repeat(2) : z.mark, z.id);
      if (overdone || T >= harshTemp) strain();
      if (overdone) { damageLeaf(); if (failed) return; }
      if (!mode.drift && !deep && !runawayLanding) {
        rankBonus = Math.min(1.1, rankBonus + (isRainbowTemperature(T, bands) ? .45 : nearRainbowSide(T, bands) ? .2 : 0));
      }
      // 提供できる口数で温度の評価を出し切る。以降の一口は温度と葉の傷みで評価が変わる。
      publishDrawRank(Math.min(1, pulls / Math.max(1, mode.min)), { miss: overdone });
    } finally {
      stopBubbles();
      setBenchDraw(cs, null);
      drawing = false;
      delete play.dataset.draw;
      pullLabel.replaceChildren(...pullIdle());
      drawStatus.textContent = "";
      if (!failed && !finished && !abandoned && play.isConnected) {
        render();
        last = gameClock.now();
        if (!raf && (!gameClock.onPauseChange || !gameClock.paused)) raf = requestAnimationFrame(loop);
      }
    }
  };

  /**
   * 熱管理の準備（TH21・TH39）: 立ち上げから吸われて消耗した炭を、何個交換するか、どこに置くかを選ぶ。
   * 交換する炭は焼いておいたものをトングで持ってくる（炭焼きは挟まない）。最初の炭焼きの焼け具合で戻る熱と持ちが決まる。
   * 個数×置き方×焼け具合で戻る温度がほぼ決まる（E06 案A）。
   */
  const prepareCoals = async () => {
    choosing = true;
    play.hidden = true;
    // 「時間が止まる」の一文は、スマホでは画面に出さず「?」で読む（craft-landscape.css・#2729）。PCは画面にも残す。
    const calm = "炭を選ぶ間は時間が止まるので、急がなくていい";
    const lead = el("p.care-coals-lead", [(cs.careRound > 1
      ? `${context.waiting}、再び炭が消耗して温度が下がってきた。もう一度整えよう`
      : `${cs.mode==="tournament" || cs.serviceRecipient ?"提供して":"試し吸いから"}約20分。${context.waiting}炭が消耗し、温度が下がってきた。調整しよう`)
      + "。", el("span.care-coals-calm", { text: calm })]);
    // 会話つきの調整（#4884）: 煙が軽くなったと声がかかり、炭を見に行く。問いは下の「炭を何個替える？」に任せる。
    // 「時間が止まる」の一文は、下の説明（?）に残す。
    const talk = cs.mode === "tournament" ? cs.careRound > 1
      ? `${context.recipient}「また煙が軽くなってきました」はじめ「もう一度、炭を見ます」`
      : `${context.recipient}「少し煙が軽くなってきました」はじめ「炭を見ます。少しお待ちください」`
      : tutorial && mode.optionalPull && cs.serviceRecipient ? "スミ「温度計を見て、替える数と置き方を決めろ」" : "";
    if (talk) lead.textContent = talk;
    const guideNote = panel.closest?.(".bench")?.querySelector?.(".bench-guide-tip > p");
    if (guideNote && !guideNote.parentElement.querySelector(".care-guide-calm")) guideNote.after(el("div.bench-guide-extra.care-guide-calm", [el("p", { text: calm })]));
    const options = Array.from({ length: coalCount(cs) + 1 }, (_, i) => i);
    // 置き方は先に選んでおき、個数のボタンで決める。既定は標準なので、個数を押すだけでも進める。
    let place = "std";
    const placementRate = handlingFactor(cs, "placementRate");
    const swapHeat = (n, id = place) => COAL_HEAT[n] * (1 + (coalPlace(id).heat - 1) * placementRate);
    // 焼いた記録がない台は標準の焼き炭。火の番はチュートリアル以外で焼け具合を1段よくする。
    const fireKeeper = !!cs.heat?.picks?.length && !tutorial && growthSkill(state, "K11");
    const replacements = options.map(n => replacementCoals(cs.heat?.picks, n, { fireKeeper }));
    const addedHeat = (n) => {
      const { batch } = replacements[n];
      return heatDelta(cs, swapHeat(n) * (batch ? coalHeatFactor(batch) : 1));
    };
    // 交換アニメーションと同じ加熱を、最後まで進めた位置で予告する。
    const exchangeTemperature = (from, add, progress = 1) => clamp(from + add * progress, 0, 1);
    const swapDestination = (n) => n ? exchangeTemperature(coreTemp, addedHeat(n)) : coreTemp;
    const percent = (temp) => `${temp * 100}%`;
    const forecasts = options.map(() => el("span.care-coal-forecast", { "aria-hidden": "true", style: {
      "--care-now": percent(coreTemp), "--care-ideal-low": percent(ideal[0]),
      "--care-ideal-high": percent(ideal[1]), "--care-danger": percent(DANGER_TEMP),
    } }));
    const updateForecasts = () => {
      for (const n of options) {
        const temp = swapDestination(n);
        const burns = n > 0 && isBurnt(temp);
        forecasts[n].style.setProperty("--care-end", percent(temp));
        setData(forecasts[n], "burns", burns);
        const label = n ? `${n}個。${burns ? "焦げる温度に達する" : `交換直後は${temperatureWord(temp)[0]}`}`
          : "交換しない。直後は今の温度のまま。その後冷える";
        setAttr(swapButtons[n], "aria-label", label);
        setAttr(swapButtons[n], "title", label);
      }
    };
    let lastPreviewCount = 1, hoveredCount = null, focusedCount = null;
    const previewSwap = (n) => {
      if (n) {
        lastPreviewCount = n;
        const temp = swapDestination(n);
        thermometer.preview(temp, isBurnt(temp) ? "点線：焦げる温度に達する" : `点線：${n}個交換するとここ`);
      } else {
        thermometer.preview(null);
      }
    };
    const placeButtons = COAL_PLACES.map((p) => el("button.btn.small.care-place", {
      dataset: { test: `care-place-${p.id}` }, "aria-pressed": String(p.id === place),
      title: { outer: "ボウルの外周寄りに置く。熱は穏やかに入る", std: "いつもの位置に置く", inner: "ボウルの中心寄りに置く。熱が強く入る" }[p.id],
      onclick: () => {
        place = p.id;
        placeButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(COAL_PLACES[i].id === place)));
        updateForecasts();
        previewSwap(hoveredCount ?? focusedCount ?? lastPreviewCount);
      },
    }, [el("span.btn-label", { text: p.label }), el("small.btn-desc", { text: p.desc })]));
    const swapButtons = options.map((n) => el("button.btn.care-coal", {
      dataset: { test: `care-coal-${n}` }, onclick: () => pick(n),
      onpointerenter: () => { hoveredCount = n; previewSwap(n); },
      onpointerleave: () => { hoveredCount = null; previewSwap(focusedCount); },
      onfocus: () => { focusedCount = n; previewSwap(n); },
      onblur: () => { focusedCount = null; previewSwap(hoveredCount); },
    }, [
      el("span.btn-label", [n ? `${n}個` : "交換しない",
        n === 0 && el("span.care-coal-cools", { text: "↓", "aria-hidden": "true" }),
      ]), forecasts[n],
    ]));
    updateForecasts();
    const legend = el("span.care-coal-legend", [
      el("span.care-key-now", { text: "現在" }), el("span.care-key-end", { text: "交換直後" }),
      el("span.care-key-ideal", { text: "適温" }), el("span.care-key-danger", { text: "焦げ注意" }),
    ]);
    const choice = el("div.care-coals", { dataset: { test: "care-coals" } }, [lead,
      el("div.care-places", { role: "group", "aria-label": "炭の置き方" }, [el("span.care-places-label", { text: "置き方" }), ...placeButtons]),
      el("p.care-coals-ask", [el("span.care-coals-question", { text: "炭を何個替える？" }), legend]),
      el("div.care-coal-btns", swapButtons)]);
    main.append(choice);
    render();
    let pick;
    const picked = new Promise((r) => { pick = r; });
    // 説明のスポットライトに実際の置き方・交換数を写してから、操作を始める。
    if (tutorial && !await explainTutorialStep(cs, mode.store)) {
      abandoned = true;
      choice.remove();
      choosing = false;
      return;
    }
    const auto = autoSkill();
    if (auto) {
      const plans = options.flatMap((n) => n ? COAL_PLACES.map((p) => [n, p.id]) : [[0, "std"]]);
      const gap = ([n, id]) => Math.abs(T + heatDelta(cs, swapHeat(n, id)) - autoGoal() - 0.02);
      const [n, id] = auto === "good" ? plans.sort((a, b) => gap(a) - gap(b))[0] : auto === "burn" ? [3, "inner"] : [0, "std"];
      place = id;
      setTimeout(() => pick(n), 60);
    }
    coals = await picked;
    if(state!==owner||!play.isConnected){abandoned=true;choice.remove();choosing=false;return;}
    choice.querySelectorAll("button").forEach((b) => { b.disabled = true; });
    thermometer.preview(null);
    SE.select();
    coolRate = baseCool * COAL_COOL[coals] / (1 + (growthPerks(state)?.coal || 0) / 100);
    if (!coals) {
      cs.careCoals = { count: 0, picks: [], place: null };
      lead.textContent = "消耗した炭のまま整える。熱は落ちていく";
      await sleep(autoSkill() ? 60 : 700);
      choice.remove();
      choosing = false;
      play.hidden = false;
      return;
    }
    // 交換する炭は、最初の炭焼きのときに一緒に焼いておいたもの。炭焼きは挟まず、トングで持ってきて入れ替える（#2213）。
    const { batch, picks } = replacements[coals];
    // 大会では交換した炭も手持ちから使う。足りない分は大会支給のフラット炭（COAL01）。練習は店や会場の炭で減らさない
    const supplied = cs.mode === "tournament"
      ? useTournamentCoals(Array(coals).fill(isCoal(cs.equip?.charcoal) ? cs.equip.charcoal : SUPPLIED_COAL)).supplied : 0;
    if (cs.mode === "tournament") cs.careCoalsUsed = (cs.careCoalsUsed || 0) + coals;
    choice.replaceChildren(el("p.care-coals-lead", { dataset: { test: "care-tong", fireKeeper: fireKeeper ? "1" : "", supplied: String(supplied) },
      text: `焼いておいた炭を${coals}個、トングで持ってくる${supplied ? `（手持ちが足りない${supplied}個は大会支給のフラット炭）` : ""}${fireKeeper ? "。火の番の目で、焼けのいいのを選んだ" : ""}` }));
    const placed = coalPlace(place);
    SE.coalSnip();
    await sleep(autoSkill() ? 40 : 700);
    if(state!==owner||!play.isConnected){abandoned=true;choice.remove();choosing=false;return;}
    coolRate *= batch ? coalLifeFactor(batch) : 1;
    cs.careCoals = { count: coals, picks, place: placed.id };
    choice.replaceChildren(el("p.care-coals-lead", { text: `消耗した炭と入れ替えて、${{ outer: "外寄りに置いた。熱がじんわり戻ってくる", std: "いつもの位置に置いた。温度が戻ってくる", inner: "内寄りに寄せた。熱がぐっと戻ってくる" }[placed.id]}` }));
    SE.coalPlace();
    const from = coreTemp, add = addedHeat(coals), started = gameClock.now();
    const exchangeTime = handlingFactor(cs, "exchangeTime");
    const dur = (autoSkill() ? 200 : 1400) * exchangeTime;
    for (;;) {
      if(state!==owner||!play.isConnected){abandoned=true;break;}
      const k = Math.min(1, (gameClock.now() - started) / dur);
      const progress = exchangeTime > 1 ? k * k : 1 - (1 - k) ** 2;
      coreTemp = exchangeTemperature(from, add, progress); T = coreTemp;
      render();
      if (isBurnt(T)) { fail("burnt"); break; }
      if (k >= 1) break;
      await new Promise(requestAnimationFrame);
    }
    choice.remove();
    choosing = false;
    play.hidden = false;
  };

  // 交換後の温度を見てから決める。選ぶ間は冷却・針・口数を進めない。
  // 既存の炭交換パネルとボタンを使い、別画面へは移らない。
  const chooseCarePull = async () => {
    if (autoSkill()) return true;
    choosing = true;
    play.hidden = true;
    let choose;
    const chosen = new Promise(resolve => { choose = resolve; });
    const choice = el("div.care-coals", { dataset: { test: "care-pull-choice" } }, [
      el("p.care-coals-lead", { text: tutorial && cs.serviceRecipient
        ? "スミ「温度計を見ろ。このままでいいなら戻せ。迷うなら一口吸って確かめろ」"
        : "温度計で戻り具合を確かめよう。このまま戻してもいい。選ぶ間は時間が止まる" }),
      el("p.care-coals-ask", { text: "吸って調整する？" }),
      el("div.care-coal-btns", [
        el("button.btn", { text: "このまま戻す", dataset: { test: "care-return" }, onclick: () => choose(false) }),
        el("button.btn.primary", { text: "吸って調整する", dataset: { test: "care-pull" }, onclick: () => choose(true) }),
      ]),
    ]);
    main.append(choice);
    render();
    let watch;
    const watchOwner = () => {
      if (state !== owner || !play.isConnected) choose(false);
      else watch = requestAnimationFrame(watchOwner);
    };
    watch = requestAnimationFrame(watchOwner);
    const pull = await chosen;
    cancelAnimationFrame(watch);
    choice.remove();
    choosing = false;
    play.hidden = false;
    return pull;
  };

  deepBtn?.addEventListener("click", () => doPull(.83,true));
  deepBtn?.addEventListener("pointerenter", () => { deepHovered = true; render(); });
  deepBtn?.addEventListener("pointerleave", () => { deepHovered = false; render(); });
  deepBtn?.addEventListener("focus", () => { deepFocused = true; render(); });
  deepBtn?.addEventListener("blur", () => { deepFocused = false; render(); });
  pullBtn.addEventListener("pointerdown", (e) => { e.preventDefault(); doPull(); });
  // キーボード・支援技術が送るclickにも対応。吸引中の連打・長押しは同じ一口にする。
  pullBtn.addEventListener("click", (e) => { if (e.detail === 0) doPull(); });
  let serve;
  const served = new Promise((r) => { serve = r; });
  const finish = () => { if (state===owner && !serveBtn.disabled && !gameClock.paused) {
    if(blindBtn&&cs.blindService&&!Number.isFinite(cs.blindVariance))cs.blindVariance=rand(-LESSON_TUNING.blindSwing,LESSON_TUNING.blindSwing);
    finished = true; serve();
  } };
  serveBtn.addEventListener("click", finish);
  const unkey = keys({ " ": (e) => !e.repeat && doPull(), Space: (e) => !e.repeat && doPull(), Enter: (e) => !e.repeat && finish() });

  render();
  if (mode.drift) await prepareCoals();
  const skipPull = !failed && !abandoned && state === owner && play.isConnected && mode.optionalPull && !await chooseCarePull();
  if(state!==owner||abandoned||!play.isConnected){abandoned=true;serve();}
  else if (skipPull) { finished = true; serve(); }
  else if (!failed) {
    if (mode.drift) publishDrawRank(.35); // 炭で戻した温度は試し吸いの前から一部反映する。
    render();
    await countdown();
    if(state!==owner||!play.isConnected){abandoned=true;serve();}
    else {
    running = true;
    last = gameClock.now();
    if (!raf && (!gameClock.onPauseChange || !gameClock.paused)) raf = requestAnimationFrame(loop);
    render();
    }
  } else serve();

  const auto = autoSkill();
  if (auto && !failed && !abandoned) {
    (async () => {
      await sleep(60);
      // テスト用（craftTest.aim = "attack"）: 攻めの帯で終えるまで、残りの口数で帯に入る吸い方を先読みして吸う。
      const attackAim = auto === "good" && attacking && craftTest.aim === "attack";
      const [downZone, keepZone, upZone] = zones;
      const justCenter = (zone) => {
        const [from, to] = justBounds(zone);
        return (from + to) / 2;
      };
      const beforeJust = zone => (zone.from + justBounds(zone)[0]) / 2;
      const times = attackAim ? MAX_PULLS : auto === "good" ? (mode.drift ? 2 : 3) : auto === "burn" ? 5 : mode.drift ? 1 : 5;
      for (let i = 0; i < times && running; i++) {
        let at;
        if (attackAim && pulls >= mode.min && inAttackRange(T, attackRange(bands))) break;
        if (attackAim && (at = planAttackPull()) != null) {
          // 先読みで見つけた吸い方の1口目
        } else if (auto === "good" && !attackAim && rainbowStop) {
          at = rainbowStop.center;
        } else if (auto === "good" && !mode.drift) {
          const goal = autoGoal();
          const distance = ({ cell, heat }) => Math.abs(predictPullTemperature(cell.center, heat, false) - goal);
          at = cellMoves().reduce((best, move) => distance(move) < distance(best) ? move : best).cell.center;
        } else if (auto === "good") {
          const goal = autoGoal(), diff = goal - T, response = Math.abs(heatDelta(cs, .18));
          const keep = clamp(.5 + diff / response, keepZone.from + .001, keepZone.to - .001);
          const candidates = [justCenter(downZone), beforeJust(downZone), keep, beforeJust(upZone), justCenter(upZone)];
          at = candidates.sort((a, b) => Math.abs(T + pullHeat(actionAt(a).delta) - goal) - Math.abs(T + pullHeat(actionAt(b).delta) - goal))[0];
        } else if (auto === "burn") {
          // テスト用: 暴走マスの追加ダメージで葉が先に尽きないよう、通常マスから
          // 一口後の温度が最も高い停止位置を選ぶ。調整では従来どおり上げ吸いの端。
          const safeMoves = mode.drift || !runawayCells?.length ? [] : cellMoves().filter(({ cell }) =>
            !runawayCells.includes(Math.floor(stopPosition(cell.center) * cellCount)));
          const heatAt = ({ cell }) => {
            const landed = landingAt(cell.center);
            return predictPullTemperature(landed, pullHeat(actionAt(landed).delta), false);
          };
          at = safeMoves.reduce((best, move) => !best || heatAt(move) > heatAt(best) ? move : best, null)?.cell.center ?? upZone.to;
        } else {
          at = rand(0, 1) < 0.5 ? 0.7 : 0.75;
          // 雑な吸い方の自動操作でも、焦がす一手は打たない（大会の敗北テストを安定させる）。
          const landing = stopPosition(at);
          if (isBurnt(predictPullTemperature(landing, pullHeat(actionAt(landing).delta), false) + .03)) at = .25;
        }
        await doPull(at);
        // 帯に入ったら、口と口のあいだの待ち（冷却が進む）を挟まずすぐ終える。
        // 待ちのあいだに帯の下へ落ちると、安全な口数を超えて吸い直し、攻めの帯の点でも最後の1点が取れなくなる。
        if (attackAim && pulls >= mode.min && inAttackRange(T, attackRange(bands))) break;
        await sleep(40);
      }
      serve();
    })();
  }
  await served;
  gameClock.dispose();
  running = false; finished = true;
  cancelAnimationFrame(raf);
  stopBubbles();
  setBenchDraw(cs, null);
  render();
  // 針が止まった後の札は、結果カード（下端に重なる）の裏に半分隠れるだけなので畳む。
  currentZone.hidden = true;
  unkey();
  if (abandoned) { delete cs.pullRankLive; setBenchRankProgress(cs, null); return false; }
  if (failed) {
    const text = FAIL_TEXT[failed];
    readout.textContent = `${text.title}……！`; readoutKey = "";
    await failBench(cs, failed);
    cs[mode.store] = { score: 0, grade: gradeOf(0), temp: T, startTemp: initialTemp, pulls, extraPulls: Math.max(0, pulls - safeLimit), justs, coals, inZone: false, optimal: false, over: failed === "burnt", under: failed === "cold", failed };
    delete cs.pullRankLive;
    cs.failed = failed;
    scoreStep(cs, mode.drift && cs.careRound ? `care${cs.careRound}` : mode.store, 0);
    if (failed === "burnt") cs.burnt = true;
    if (mode.store === "pull") { cs.pullDone = true; recordNaruFinish(cs, bands, { automatic: !!autoSkill() }); refreshBench(); }
    tickerSay(text.ticker);
    const summary = [review?.()].filter(Boolean);
    await resultCard(panel, { title: text.title, summary, lines: [text.line, `${pulls}回吸った`, ...(cs.mixInfo?.ngReasons || [])], holdUntilExit: holdFailedResult });
    return true;
  }

  let { inZone, optimal, attackBand, attack, score } = evaluatePull();
  const tasteCard = blindBtn&&cs.blindService?"白紙の味カードで提供した。味の名前は伏せ、尋ねられたら答える":actualExpressionCard(cs, T);
  cs[mode.store] = { score, grade: gradeOf(score), temp: T, startTemp: initialTemp, pulls, extraPulls: Math.max(0, pulls - safeLimit), justs, criticals, smokeRings, coals, inZone, optimal, over: T > ideal[1], under: T < ideal[0], ...(attackBand ? { attack } : {}) };
  if (!mode.drift) {
    cs.pull.rankBonus = rankBonus;
    cs.pull.optimalWidth = bands.optimal[1] - bands.optimal[0];
  }
  delete cs.pullRankLive;
  const attackLine = attack
    ? cs.mode === "home" ? "攻めの帯で止めた！ 今夜の煙が力強くまとまった"
      : `攻めの帯で${mode.store === "pull" ? "出した" : "整え終えた"}！ 審査員が身を乗り出した（この回の審査 +${ATTACK_BAND.bonus}）` : null;
  if (attack) {
    impact(panel, "big", { color: "#ff3fa4" });
    SE.fanfare();
  }
  score = settleGrowthPhase(state, cs, mode.drift && cs.careRound ? `care${cs.careRound}` : mode.store, cs[mode.store], justs > 0);
  scoreStep(cs, mode.drift && cs.careRound ? `care${cs.careRound}` : mode.store, score, mode.title);
  if (mode.store === "pull") {
    cs.pullDone = true;
    const naruFinished = recordNaruFinish(cs, bands, { automatic: !!autoSkill() });
    refreshBench();
    tickerSay(attack ? "パッキー「攻めたーッ！ 帯のギリギリで出してきたーッ！」" : inZone ? "パッキー「きた〜！ 煙の立ち方が変わりましたよ〜♪」" : "パッキー「おっと、ちょっと温度が怪しいか〜！？」");
    // 山場（CFX03・KMR11）: 作業風景のはじめが、口元から煙を吐く。煙の姿が出来を語る:
    // 適温はまとまった煙、最適温・会心はたっぷり長く残って煙の輪もひとつ。ぬるいと薄く小さく、熱すぎるとむせてちぎれる。
    // 煙は作業風景の窓の中だけで、計器や結果の札には掛けない。待たない（結果の確認を遅らせない）
    const inRainbow = isRainbowTemperature(T, bands);
    exhale(panel.closest?.(".bench") || panel, { color: mixColor(cs.mix), grand: inZone && (inRainbow || criticals > 0), quality: inZone ? "good" : T > ideal[1] ? "harsh" : "thin" });
    // CRN08・CRN03: ボタンを押す前に、出来（温度の一語）と、この温度がこの後どう効くかを読めるようにする
    const [servedWord] = temperatureWord(T);
    const careFollows = !!panel.closest?.(".bench")?.querySelector?.('.bench-phase[data-step^="care"]');
    await resultCard(panel, {
      title: context.title,
      // 攻めの帯の上積み（桜井式）は、畳まれた「詳しく見る」ではなくカードの表に出す（#095 ほめてやれ）。
      summary: [context.summary, ...(renewal ? [`${servedWord}（${pulls}回吸った）${careFollows ? "。この温度から調整が始まる" : ""}`] : []), attackLine, review?.()].filter(Boolean),
      lines: [
        ...(naruFinished ? ["焼き際を見極めた。仕上げの評価に小さな手応え"] : []),
        inRainbow ? "最適温に合わせられた" : inZone && bands.expressionWeight >= .999 ? "適温で、味の表情を整えられた" : inZone ? "適温に整えられた" : T > ideal[1] ? "少し熱いままだった" : "まだぬるかった",
        tasteCard,
        ...(cs.mixInfo?.ngReasons || []),
        `${pulls}回吸った`,
      ],
    });
    return true;
  }
  tickerSay(attack ? "パッキー「攻めの帯で止めたーッ！ 審査員が身を乗り出すーッ！」" : inZone ? "パッキー「最後の一口まで崩れない！ 守り切ったーッ！」" : "パッキー「おっと、熱がぶれているか〜！？」");
  const [keptWord] = temperatureWord(T);
  const outcome = inZone ? `適温に整えて、${context.returned}`
    : T > ideal[1] ? cs.mode==="tournament" ? `熱いまま${context.recipient}に任せてしまった` : "まだ熱い。次は炭を減らすか、外寄りに置こう"
    : cs.mode==="tournament" ? `冷めたまま${context.recipient}に任せてしまった` : "まだぬるい。次は炭を多めに替えるか、内寄りに寄せよう";
  // 大会は戻すときの一言を添える（#4884）。縦画面の札はまとめだけを読むので、出来の一文もまとめに上げる。
  const handback = cs.mode === "tournament" ? ["はじめ「お待たせしました。もう一口、いかがですか」", outcome] : [];
  await resultCard(panel, {
    title: `${mode.title} 結果`,
    summary: [...handback,
      ...(renewal ? [`${keptWord}で整え終えた（${coals ? `炭×${coals}` : "炭そのまま"}・${pulls ? `${pulls}回吸った` : "吸わずに戻した"}）`] : []), attackLine, review?.()].filter(Boolean),
    lines: [
      ...(handback.length ? [] : [outcome]),
      tasteCard,
      coals ? `消耗した炭を${coals}個${{ outer: "、外寄りに置いて", inner: "、内寄りに寄せて" }[cs.careCoals?.place] || ""}交換した` : "炭は交換せずに整えた",
      pulls ? `${pulls}回吸った` : "吸わずに戻した",
    ],
  });
  return true;
}
