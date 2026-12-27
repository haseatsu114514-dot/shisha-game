import { equipmentFamilyName, matchingEquipmentStyle } from "./equipment-style.js";
import { updateDrawGauge } from "./draw-gauge.js";
import { drawLabel, drawResistance, lightDrawLesson } from "./draw-feel.js";
import { staffFlavors, staffStock, spendPracticeMix, masteryLabel, mixMasteryProfile } from "../core/flavor-mastery.js";
// 選ぶ工程: 機材・配合・詰め・炭の配置・蒸らし時間。
import { el, sleep, clamp } from "../core/util.js";
import { DB } from "../core/data.js";
import { toast, modal } from "../core/ui.js";
import { STARTER_EQUIPMENT, state } from "../core/state.js";
import { step, earnRecipeDiscovery } from "../core/stats.js";
import { growthFeature, growthLesson, growthSkill, settleGrowthPhase, LESSON_TUNING } from "../core/growth-effects.js";
import { sameMix, soulRecipe } from "../core/own-recipes.js";
import { levelGrowth } from "../core/growth-mode.js";
import { rememberGrowthMix, growthRecallOptions, previousMixLeaves } from "../core/growth-memory.js";
import { effectVisible, effectBadge } from "./effect-visual.js";
import { canSeeGoldenShort } from "../core/stat-step-tables.js";
import { craftStageEnabled } from "./stage-layout.js";
import { packingMark, coalStoveMark } from "./choice-marks.js";
import { SE } from "../core/audio.js";
import { stepPanel, refreshBench, reactAudience, waitBenchReady, dockBenchLeaf, setBenchLeafVisible, benchRoot, explainStepOnce, preparationGauge } from "./session.js";
import { mixLeafCount } from "./flavor-life.js";
import { autoSkill } from "./common.js";
import { artImg, mixBowlPreview, packingBowlPreview } from "./art.js";
import { mixTaste } from "./mix-taste.js";
import { flavorStock, addFlavorStock, ownedFlavorIds, flavorPackageArt, equipmentProductArt, SHOP_FLAVORS } from "../daily/shop.js";
import { runSteamTimer } from "./timer.js";
import { coalCapacity } from "./coal-capacity.js";
import { availableCoalLayouts, coalCount, coalTypes, hasCoalTraining, applyCoalTraining } from "./coals.js";
import { coalStock, coalChoices, isCoal, useTournamentCoals } from "../core/coal-stock.js";
import { flavorFamilyGrams, configEffectLabel } from "./score.js";
import { renewalCraft } from "../core/craft-version.js";
import { usesFoil } from "./holes_logic.js";
import { mixPercents } from "./mix-ratio.js";
import { mixBase, repeatGrams, resizeMix } from "./mix-base.js";
import { bowlCapacity, tournamentFormat } from "./tournament-format.js";
import { makerMixProfile, temperatureBands } from "./temperature-model.js";
import { flavorFeatureCard, flavorTags, mixForecastCard, equipmentUse, equipmentGuide } from "./flavor-guide.js";
import { equipmentPreview } from "./equipment-preview.js";
import { waterComfort } from "./water.js";

// 章ごとの課題。第1章レモン・第2章の新作苺・第3章AH チョコレート。
// オーナー決定（2026-10-28 13:29）：課題フレーバーは大会が当日 supply で用意し、本番中は無制限に使える。
// 私物在庫は減らさず持ち越しもしない。熟練度は事前の練習でのみ上がるので、買って練習した方が有利。
export const REGULATION = {
  1: { flavor: "lemon", supply: "lemon", min: 2, label: "課題フレーバー「レモン」を2g以上（大会支給）" },
  // 課題の判定は系統キー。苺の表示と支給には試煙会のアフサールの新作を使う。
  2: { flavor: "strawberry", supply: "afsahr_strawberry", min: 4, label: "課題フレーバー「ストロベリー」を4g以上。支給品も手持ちの苺も数える" },
  // オーナー決定 10/28：4g以上・大会支給。チョコは通常（chocolate）。メーカーは箱に合わせてAH（AIU41）。
  3: { flavor: "chocolate", supply: "chocolate", min: 4, label: "課題フレーバー「AH チョコレート」を4g以上（大会支給）" },
  // 第5章 SHISHA-9000 戦（brand/story_and_structure.md「同じ葉で二本」）。runner の候補制限に加え、単体12gを判定する。
  5: { flavor: "double_apple", supply: "double_apple", min: 12, exact: 12, label: "課題「ダブルアップル単体12g」（主催支給）" },
};
// 第4章 GRAND SMOKE は自由課題（最高の一台）。課題の葉は無く、出発前にスミさんと決めた方針（ch4_strategy）の葉を
// 「持ち込み申請した葉」として大会側が預かり、本番中は無制限に使える（他章の支給と同じ扱い・私物は減らさない）。
// 方針の葉を何g使うかは自由（min 0）。実採点は ch4-tournament.js、実g・調整の講評は ch4-verdict.js。
export const CH4_PLAN_LEAVES = Object.freeze({ sakura: "sakura", peach: "peach", tea: "black_tea" });
function chapterFourRegulation(cs) {
  // 方針の記録が欠けている場合も、他の章と同じく支給だけで規定量を満たせるようにする。
  const id = CH4_PLAN_LEAVES[state.flags?._ch4_strategy] || (tournamentFormat(cs) ? CH4_PLAN_LEAVES.tea : null);
  const name = DB.flavorById?.[id]?.short_name || DB.flavorById?.[id]?.name || id;
  return id ? { flavor: id, supply: id, min: 0, free: true, label: `自由課題（最高の一台）。持ち込み申請した「${name}」は使い放題` }
    : { flavor: null, supply: null, min: 0, free: true, label: "自由課題（最高の一台）" };
}
// DAY7の固定練習は仕入れた葉を試す。大会・前日リハーサルの課題は維持する。
export const regulationFor = (cs) => cs.staffPractice || (cs.mode === "rehearsal" && cs.practiceKind === "midcheck") ? null : state.chapter === 1 && cs.mode === "tournament" && state.flags._legacy_mint_tournament
  ? { flavor: "mint", supply: "mint", min: 2, label: "再開中の旧大会：ミント2g以上" }
  : state.chapter === 4 && (cs.mode === "tournament" || cs.mode === "rehearsal") ? chapterFourRegulation(cs)
  : (cs.mode === "tournament" || cs.mode === "rehearsal" ? REGULATION[state.chapter] : null);

// スミさんの手本（チュートリアル中だけ、工程の頭に出す）
const LESSON = {
  setup: "スミ「道具は相棒だ。今日のは店の基本セットでいい」",
  mix: "スミ「まずは基本形。ダブルアップルにミントを少し。迷ったら、ここへ帰ってこい」",
  pack: "スミ「詰めは空気の通り道を作ることだ。ふんわりか、ならすか、固めるか」",
  place: "スミ「まずは炭を三つ焼くぞ」",
  steam: "スミ「分と秒で時間を決めてスタートだ。秒は10秒ずつ動くぞ」",
};

function holdRepeat(button, step) {
  const repeat = repeatGrams(button, step);
  button.addEventListener("pointerdown", event => {
    if (event.button === 0 && !button.disabled) repeat.begin();
  });
  for (const type of ["pointerup", "pointerleave", "pointercancel", "lostpointercapture"]) button.addEventListener(type, repeat.stop);
  return button;
}

function choose(panel, options, { cols = 2, onPreview, automatic = true, stove = false } = {}) {
  return new Promise((resolve) => {
    const select = value => { SE.select(); resolve(value); };
    if (stove) panel.craftStep = { id: "coal-count", options, select };
    if (automatic && autoSkill()) {
      const pickV = options.find((o) => o.auto && !o.disabled) || options.find((o) => !o.disabled);
      setTimeout(() => resolve(pickV.value), 40);
    }
    if (stove && panel.directCraft) return;
    const grid = el(`div.opt-grid.cols-${cols}`, options.map((o) =>
      el(`button.opt${o.disabled ? ".off" : ""}`, {
        disabled: o.disabled || null,
        dataset: { test: `opt-${o.value}` },
        onfocus: () => { if (!o.disabled) onPreview?.(o.value); },
        onpointerenter: () => { if (!o.disabled) onPreview?.(o.value); },
        onclick: () => select(o.value),
      }, [
        o.mark || null,
        o.badge ? el("span.opt-badge", { text: o.badge }) : null,
        el("b", { text: o.label }),
        o.family ? el("span.equipment-family", { text: o.family, dataset: { family: o.familyId } }) : null,
        // note（注意書き）は分けておく。スマホは札に出さず、見比べのダイアログで読む（PHN）。文は今までと同じ
        el("small", o.note ? [o.desc || "", el("span.opt-note", { text: ` ／ 注意：${o.note}` })] : { text: o.desc || "" }),
      ])));
    panel.append(grid);
  });
}

const lessonHint = (cs, id, fallback) => id === "mix" && cs.orderHint ? cs.orderHint : (cs.mode === "tutorial" && LESSON[id]) || fallback;
const chapterTwoTasteNote = {
  headline: "苺の輪郭が、つかめない",
  detail: "ミックスは見えている。でも、舌では確かめられない。手元と温度を頼りに組み立てよう。",
};
const tasteDisrupted = (cs) => cs.mode === "tournament" && cs.chapter === 2;

// ---------------------------------------------------------------- 機材

/** 大会の炭選びに添える残りの個数（COAL01）。手持ちの無いフラット炭は大会の支給 */
const coalLeft = (id) => coalStock(id) ? `残り${coalStock(id)}個` : "手持ちなし（大会の支給）";

/** 大会では、配置を決めた炭を手持ちから使う。足りない分は同じ形の通常炭を支給する（COAL01）。練習・チュートリアルは減らさない */
function useCoalsForTournament(cs) {
  if (cs.mode !== "tournament" || cs.coalsUsed != null) return;
  const { types, supplied } = useTournamentCoals(coalTypes(cs));
  cs.coalTypes = types;
  cs.equip.charcoal = types[0];
  cs.coalsUsed = types.length;
  cs.coalsSupplied = supplied;
  if (supplied) toast(`手持ちの炭が${supplied}個足りないので、同じ形の支給炭を使う`, { kind: "warn" });
}

export const isSuyakiBowl = (bowlId) => {
  const b = DB.equipById?.[bowlId];
  return (b?.capacity || 0) >= 20 || String(bowlId || "").startsWith("suyaki");
};

const equipmentSlots = { bowl: "ハガル", hms: "HMD", charcoal: "炭" };

function compatiblePair(bowl, hms) {
  return !(isSuyakiBowl(bowl) && hms === "tanukish_lid");
}

/** 装備の選択肢と比較の内容。縦の持ち物と横の機材選びは同じ所持品と対応判定を使う。 */
export function equipmentChoices(cs, type) {
  cs = { ...cs, foilOptIn: true };
  const label = equipmentSlots[type], currentId = cs.equip[type];
  const owned = type === "charcoal" ? (hasCoalTraining(state.flags) ? coalChoices() : ["flat_charcoal"]).map(id => DB.equipById[id]).filter(Boolean)
    : state.owned.map(id => DB.equipById[id]).filter(e => e?.type === type);
  const compatible = e => type === "bowl" ? compatiblePair(e.id, cs.equip.hms)
    : type !== "hms" || compatiblePair(cs.equip.bowl, e.id);
  const options = owned.map((e) => {
    const disabled = !compatible(e);
    const guide = equipmentUse(e, cs);
    const family = equipmentFamilyName(e);
    const pair = type === "hms" && !disabled && matchingEquipmentStyle(DB.equipById[cs.equip.bowl], e);
    return {
      value: e.id, label: e.name, family: pair ? `${family} · ${pair.name}` : family, familyId: e.family,
      desc: type === "charcoal" ? `${coalLeft(e.id)}・${guide.use}` : guide.use, note: guide.caution || "",
      disabled, badge: disabled ? (type === "bowl" ? "装備中のHMDに非対応" : "選択中のハガルに非対応") : e.id === currentId ? "装備中" : null,
      auto: !disabled && e.id === currentId,
    };
  });
  const details = ({ create = el, guide = el, showArt = true } = {}) => {
    const list = create("div.equipment-compare-list", owned.map(item => create("section", [
      create("b", { text: item.name }), equipmentGuide(item, currentId, cs.rokuroPieces, guide, cs),
    ])));
    return create("div", [list, create("div.equipment-compare-set", [equipmentPreview(cs, { create, showArt })])]);
  };
  return { owned, options, title: `${label}を見比べる`, details };
}

/** アイテムの装備欄で開いた枠だけを変更する。制作中の一台には書き込まない。 */
export function pickEquipment(panel, cs, type, showComparison = modal) {
  cs = { ...cs, foilOptIn: true };
  const { options, title, details } = equipmentChoices(cs, type);
  const preview = el("div", [equipmentPreview(cs)]);
  panel.append(preview);
  panel.append(el("button.btn.small.equipment-compare", { type: "button", text: "性能を見比べる", dataset: { test: "setup-compare" },
    onclick: () => {
      showComparison({ title, className: "flavor-guide-dialog", body: details(),
        options: [{ label: "選択に戻る", primary: true, test: "setup-compare-close" }] });
    },
  }));
  return choose(panel, options.map(option => {
    const art = equipmentProductArt(option.value, 96);
    return { ...option, mark: art && el("i.opt-art", [art]) };
  }), { automatic: false, onPreview: id => preview.replaceChildren(equipmentPreview({ ...cs, equip: { ...cs.equip, [type]: id } }, { candidate: true })) });
}

/** 立ち上げはその一台の装備を使う。欠けた旧セーブの機材だけ所持品または基本セットで補う。 */
export async function stepSetup(cs) {
  cs.foilOptIn = true;
  if (!isCoal(cs.equip.charcoal)) cs.equip.charcoal = "flat_charcoal";
  applyCoalTraining(cs, state.flags);
  if (cs.mode === "home" && cs.homeCoalTypes?.length) {
    cs.coalTypes = [...cs.homeCoalTypes];
    cs.equip.charcoal = cs.homeCoalTypes[0];
  }
  for (const type of ["bowl", "hms"]) {
    const usable = id => DB.equipById[id]?.type === type && (type !== "hms" || compatiblePair(cs.equip.bowl, id));
    if (state.owned.includes(cs.equip[type]) && usable(cs.equip[type])) continue;
    const owned = state.owned.find(usable);
    cs.equip[type] = owned || STARTER_EQUIPMENT.find(usable);
    if (!owned) toast(`今回は基本セットの「${DB.equipById[cs.equip[type]].name}」を使います`, { kind: "warn" });
  }
  await waitBenchReady(cs, "setup");
  refreshBench();
}

// ---------------------------------------------------------------- ミックス

const familyKeyOf = (id) => DB.flavorById?.[id]?.family || id;

// 黄金比（#627）: レシピの golden（系統ID→整数の比）と実際の割合の差（パーセントポイント・境界を含む）。
// 小数の誤差で境界がずれないよう整数で比べる。配合点には足さない（加点の置き場所は未決定）。
export const GOLDEN_TOLERANCE = 5;
export const GOLDEN_NEAR = 12;

/** 黄金比の判定。{ level: "hit"|"near"|null, short: 一番足りない系統ID（惜しいときだけ） }。golden の無いレシピは null */
export function goldenRatioOf(recipe, mix, flavorById = DB.flavorById) {
  const golden = recipe?.golden;
  if (!golden) return null;
  const keys = Object.keys(golden);
  const grams = keys.map((k) => Math.round(flavorFamilyGrams(mix, k, flavorById) * 10)); // 0.1g単位の整数
  const total = grams.reduce((a, b) => a + b, 0);
  const weight = keys.reduce((s, k) => s + golden[k], 0);
  if (!total || !weight) return null;
  let worst = 0, short = null, shortGap = 0;
  keys.forEach((k, i) => {
    const diff = grams[i] * weight - golden[k] * total; // 負＝その葉が足りない
    worst = Math.max(worst, Math.abs(diff));
    if (diff < shortGap) { shortGap = diff; short = k; }
  });
  const within = (tol) => 100 * worst <= tol * weight * total;
  const level = within(GOLDEN_TOLERANCE) ? "hit" : within(GOLDEN_NEAR) ? "near" : null;
  return { level, short: level === "near" ? short : null };
}

/** 今の配合と系統の組が同じ、golden のあるレシピ。サンプルレシピとの一致は、点にも講評にも使わない（RCE08）。 */
function goldenRecipeFor(ids) {
  const families = new Set(ids.map(familyKeyOf));
  return (DB.recipes || []).find(r => r.golden && r.flavors.length === families.size && r.flavors.every(id => families.has(id))) || null;
}

const leafName = (id) => String(DB.flavorById?.[id]?.short_name || DB.flavorById?.[id]?.name || id).split(" ").pop();
/** 「レモン7：ミント3」 */
export const goldenLabel = (recipe) => Object.entries(recipe?.golden || {}).map(([id, w]) => `${leafName(id)}${w}`).join("：");

export const MIX_BASE_SCORE = 90;
const CARDAMOM_LESSON_NOTE = "カルダモンの一つまみ。全体の2割以内に収めた";

/** 配合の基礎点は一律。大会の課題と黄金比は、品質とは別に判定する。recipe は黄金比に届いた一台だけ。 */
export function evaluateMix(cs, owner = state) {
  const mix = Object.fromEntries(Object.entries(cs.mix).filter(([, g]) => Number.isFinite(g) && g > 0));
  const ids = Object.keys(mix);
  const total = ids.reduce((s, id) => s + mix[id], 0);
  const notes = [];
  let score = total > 0 ? MIX_BASE_SCORE : 0;
  const cardamom = flavorFamilyGrams(mix, "cardamom");
  if (state.flags?._sumi_cardamom_learned === true && cardamom > 0 && cardamom / total <= .2) {
    score += LESSON_TUNING.mix; notes.push(CARDAMOM_LESSON_NOTE);
  }
  if (total > 0 && growthLesson(state, "M-S6") && flavorFamilyGrams(mix, "blueberry") / total >= .2) {
    score += LESSON_TUNING.mix; notes.push("ブルーベリーに帰る。全体の2割以上を使った");
  }
  const levels = levelGrowth();
  const automatic = levels && cs.mode !== "tutorial" && cs.practiceScope !== "care";
  if (automatic && ids.length >= 2 && growthSkill(owner, "K02")) {
    // 一台の途中で「前回の配合」が更新されても、自分自身と比較しない。
    const previous = cs.previousLeaves ?? previousMixLeaves(owner);
    if (ids.length === previous.length && previous.every(id => mix[id] > 0)) {
      score += 2;
      notes.push("香りの記憶。前回と同じ葉で配合の評価が少し上がった");
    }
  }
  const singleStyle = ids.length === 1 && (levels ? automatic : cs.singleStyle === true) && growthLesson(owner, "M-S2");
  if (singleStyle) {
    const mastery = mixMasteryProfile(cs.masteryAtStart ? {flavorMastery:cs.masteryAtStart} : owner,mix,DB.flavorById);
    score += mastery.progress * LESSON_TUNING.single;
    notes.push("単体の美学。使い慣れた葉の深みで勝負する");
  }
  const reg = regulationFor(cs);
  const competitionLegal = cs.mode !== "tournament" || ids.every(id => isTournamentFlavorLegal(id));
  const format = tournamentFormat(cs);
  const weightOk = !format || (total === format.grams && Object.values(cs.mix).every(g => Number.isInteger(g) && g >= 0));
  const regOk = competitionLegal && weightOk && (!reg || (reg.exact != null
    ? ids.length === 1 && total === reg.exact && flavorFamilyGrams(mix, reg.flavor) === reg.exact
    : flavorFamilyGrams(mix, reg.flavor) >= reg.min));
  // 呼び出しても手で量っても同じ判定。大会の端数処理は呼び出しとそろえ、配合決定時の銘を残す。
  const soul = regOk && total > 0 && cs.mode !== "tutorial" && soulRecipe(owner, DB.flavorById);
  const target = soul && (format ? resizeMix(soul.mix, format.grams) : soul.mix);
  const signature = target && sameMix(target, mix) ? { soulId: soul.id, soulName: soul.name } : null;
  // 味の傾向（重さ平均）
  const prof = {};
  for (const id of ids) {
    const st = DB.flavorById[id]?.stats || {};
    for (const [k, v] of Object.entries(st)) prof[k] = (prof[k] || 0) + (v * mix[id]) / total;
  }
  cs.leafProperties?.accent(mix, DB.flavorById, prof);
  const maker = makerMixProfile(cs);
  const candidate = cs.mode !== "tutorial" && cs.practiceKind !== "versus" ? goldenRecipeFor(ids) : null;
  const golden = candidate ? goldenRatioOf(candidate, mix) : null;
  const recipe = golden?.level === "hit" ? candidate : null;
  if (golden?.level === "hit") notes.push(`黄金比（${goldenLabel(recipe)}）`);
  return {
    ...signature,
    ...(automatic && singleStyle ? { singleStyle: true } : {}),
    golden: golden?.level || null, goldenShort: golden?.short || null,
    score: clamp(Math.round(score), 25, 100), total, recipe, notes, regOk, profile: prof,
    count: ids.length, intensity: prof.assertiveness || 5, cooling: prof.cooling || 0, maker,
  };
}

/**
 * 配合を使用可能な葉に収める。並んでいない葉は外し、各葉は残量まで・合計は器の量まで。
 * minTotal を渡すと、足りない分を残量の多い葉から1gずつ足す（自動操作で決定できる配合にする）。
 */
export function fitMixToStock(mix, ids, limit, cap, minTotal = 0) {
  const out = {};
  let total = 0;
  for (const [id, g] of Object.entries(mix || {})) {
    if (!ids.includes(id)) continue;
    const take = Math.max(0, Math.min(g, limit(id), cap - total));
    if (take > 0) { out[id] = take; total += take; }
  }
  const room = (id) => limit(id) - (out[id] || 0);
  while (total < Math.min(minTotal, cap)) {
    const id = ids.filter((x) => room(x) > 0).sort((a, b) => room(b) - room(a))[0];
    if (!id) break;
    out[id] = (out[id] || 0) + 1;
    total++;
  }
  return out;
}

/** 大会で使える葉か（#1279 明示ゲート）: 未発売の試作葉（competition_legal: false）は章によらず不可。
 *  発売章 chapter_min が現在の章（その周回の進行）に達していない葉は、持ち越し在庫でも大会では使えない。 */
export function isTournamentFlavorLegal(id, chapter = state.chapter) {
  const f = DB.flavorById[id];
  if (!f || f.competition_legal === false) return false;
  return (f.chapter_min || 1) <= chapter;
}

export function mixFlavorIds(cs) {
  const reg = regulationFor(cs);
  // 大会は課題フレーバーを無制限に支給（私物在庫は減らさない・持ち越さない）。課題以外の葉だけ在庫から持ち込む。
  // 店の練習は店頭の葉も使え、私物を減らさない（#783）。
  const consumes = cs.mode === "tournament";
  const supplyId = reg?.supply || null;
  let ids = ownedFlavorIds(); // 店の品＋限定サンプル＋もらった葉（贈られたハガルに添えられたカルダモン等）
  if (!consumes) ids = [...new Set(["lemon", "mint", "double_apple", state.flags._prep_flavor,
    ...(cs.mode === "rehearsal" ? ids : [])])].filter(id => DB.flavorById[id]);
  if (supplyId && !ids.includes(supplyId)) ids.unshift(supplyId);
  if (cs.staffPractice) ids = [...new Set([...staffFlavors(state), ...ownedFlavorIds()])].filter(id => DB.flavorById[id]);
  if (cs.mode === "tutorial") ids = ["double_apple", "mint"];
  if (cs.orderFlavorIds) ids = cs.orderFlavorIds.filter(id => DB.flavorById[id]);
  // 支給・注文指定・まかないの経路でも、大会使用不可の葉を再混入させない。
  if (consumes) ids = ids.filter(id => isTournamentFlavorLegal(id));
  return ids;
}

// 合言葉対戦の部屋が終了したら、未確定の選択を破棄して工程を抜ける。
async function waitForChoice(signal, setup) {
  if (!signal) return new Promise(setup);
  if (signal.aborted) return null;
  let cancel;
  try {
    return await new Promise(resolve => {
      cancel = () => resolve(null);
      signal.addEventListener("abort", cancel, { once: true });
      setup(resolve);
    });
  } finally {
    signal.removeEventListener("abort", cancel);
  }
}

export async function stepMix(cs, signal) {
  const owner = state;
  await waitBenchReady(cs, "mix");
  if (state !== owner) throw new DOMException("Mix owner changed", "AbortError");
  const reg = regulationFor(cs);
  const format = tournamentFormat(cs);
  const cap = bowlCapacity(cs, DB.equipById[cs.equip.bowl]?.capacity || 12);
  const minimum = format?.grams ?? reg?.exact ?? 12;
  const taskLabel = cs.practiceKind === "rival_battle" ? reg?.label.replace("大会支給", "勝負用に支給") : reg?.label;
  const hint = format ? `合計${cap}gちょうど。1gずつ量ろう。${reg?.label || ""}`
    : `${cap}gまで詰められるボウル。${taskLabel ? taskLabel + (reg.free ? "。" : "が今日の課題。") : ""}${reg?.exact != null ? `合計${reg.exact}gちょうどで決める` : "合計12g以上で決める"}`;
  const panel = stepPanel("mix", "フレーバーのミックス", lessonHint(cs, "mix", hint));
  const consumes = cs.mode === "tournament";
  const supplyId = reg?.supply || null;
  const supplied = (id) => !!reg && id === supplyId;
  const ids = mixFlavorIds(cs);
  const limit = (id) => cs.staffPractice ? staffStock(state, id) + flavorStock(id) : (consumes && !supplied(id) ? Math.floor(flavorStock(id)) : Infinity);
  // 第1章で買った葉を、次章以降の規定量まで自動で詰めない。
  const practiceFlavor = cs.mode === "rehearsal" && !cs.staffPractice && (!format || cs.chapter === 1)
    ? state.flags._prep_flavor : null;
  // DAY7は買い出しで案内したミントを合わせる。前日リハーサルでは課題の葉を確保する。
  const sideFlavor = cs.practiceKind === "midcheck" || practiceFlavor === "lemon" ? "mint" : "lemon";
  cs.mix = practiceFlavor && ids.includes(practiceFlavor) ? { [practiceFlavor]: minimum - 2, [sideFlavor]: 2 } : {};
  const base = !cs.orderFlavorIds && mixBase(reg, ids, cap, minimum, limit, familyKeyOf);
  let swapping = false;
  const totalOf = () => Object.values(cs.mix).reduce((s, g) => s + g, 0);
  const kindsOf = () => Object.values(cs.mix).filter(g => g > 0).length;
  const maxKinds = cs.mixLimit ?? Infinity;
  const rule = { cap, minimum, fixed: !!format };
  if (reg?.min) Object.assign(rule, { flavor: leafName(supplyId || reg.flavor), required: reg.min, exact: reg.exact ?? "" });
  const control = (test, label, run, aria) => ({ test, label, run, aria });
  const baseButton = base ? control("mix-base", "", () => {
    if (!swapping && totalOf() !== 0) return;
    swapping = !swapping;
    cs.mix = swapping ? { [base.id]: base.grams } : {};
    SE.select();
    redraw();
  }) : null;
  if (baseButton) baseButton.id = base.id;
  // 旧保存に「単体で勝負」の選択が残っていても、2種目を足す操作を妨げない。
  const levels = levelGrowth();
  if (levels) {
    delete cs.singleStyle;
    if (growthSkill(owner, "K02")) cs.previousLeaves ??= previousMixLeaves(owner);
  }
  const single = !levels && cs.mode !== "tutorial" && growthLesson(state, "M-S2") ? control("mix-single-style", "単体で勝負", () => {
    cs.singleStyle = !cs.singleStyle;
    SE.select();
    redraw();
  }) : null;
  const rows = ids.map(id => {
    const f = DB.flavorById[id];
    const name = f?.short_name || f?.name || id;
    const change = (d) => {
      if (swapping && id !== base.id) {
        const mix = base.exchange(cs.mix, id, d);
        if (!mix || (cs.singleStyle && d > 0)) return;
        cs.mix = mix;
        if (d > 0) SE.mixGram(mix[id] / base.grams);
        else SE.click();
        redraw();
        return;
      }
      const cur = cs.mix[id] || 0;
      const next = clamp(cur + d, 0, cap);
      if (d > 0 && (totalOf() + d > cap || (!cur && rule.atLimit))) { SE.error(); return; }
      if (d > 0 && cur + d > limit(id)) { SE.error(); toast(`${f?.short_name || f?.name || id}の${consumes ? "持ち込み" : "手持ち"}は残り${limit(id)}gまで`, { kind: "warn" }); return; }
      if (next !== cur) swapping = false; // ベース自体を量り直したら、その量から自由配合。
      cs.mix[id] = next;
      // 足す時はボウルが満ちるほど少し高くなる控えめな音（#4841）、減らす時は短いクリック。
      if (d > 0) SE.mixGram(totalOf() / cap);
      else if (d < 0) SE.click();
      redraw();
    };
    const info = control(`flavor-info-${id}`, name, () => modal({
      title: name, className: "flavor-guide-dialog",
      body: el("div.flavor-info-body", [flavorFeatureCard(f, { description: f?.description }),
        el("p.flavor-info-mastery", { text: masteryLabel(state, id, DB.flavorById), dataset: { test: "flavor-info-mastery" } })]),
      options: [{ label: "配合に戻る", primary: true, test: "flavor-info-close" }],
    }), `${name}の特徴を見る`);
    const stock = cs.staffPractice ? `まかない ${staffStock(state, id)}g ／ 私物 ${flavorStock(id)}g（まかない優先）`
      : supplied(id) ? (reg.free ? "持ち込み申請" : "課題（支給）") : consumes ? `残り${flavorStock(id)}g` : "";
    return { id, info, stock, limit: limit(id),
      minus: control(`mix-minus-${id}`, "−", () => change(-1), `${name}を1g減らす`),
      plus: control(`mix-plus-${id}`, "＋", () => change(1), `${name}を1g足す`) };
  });
  const recall = cs.mode !== "tutorial" ? growthRecallOptions(state, DB.flavorById, ids) : [];
  const previous = cs.preparation?.previous;
  const reusableMix = format ? resizeMix(previous?.mix, cap) : previous?.mix;
  const previousGrams = Object.entries(reusableMix || {});
  const validAmounts = previousGrams.every(([id, grams]) => ids.includes(id) && Number.isInteger(grams) && grams > 0 && grams <= limit(id));
  const previousTotal = validAmounts ? previousGrams.reduce((sum, [, grams]) => sum + grams, 0) : 0;
  const canReuseMix = previousTotal >= minimum && previousTotal <= cap && evaluateMix({ ...cs, mix: reusableMix }).regOk;
  const reuseFoil = usesFoil(cs) && cs.availableHoleTemplateIds?.includes(previous?.foil?.templateId);
  const reuse = canReuseMix ? control("mix-reuse", reuseFoil ? "前回の配合と穴を呼び出す" : "前回の配合を呼び出す", () => {
    swapping = false;
    cs.mix = { ...reusableMix };
    if (previousGrams.length > 1 && cs.singleStyle) cs.singleStyle = false;
    cs.preparation.reuseFoil = reuseFoil;
    SE.select();
    redraw();
  }) : null;
  const model = panel.craftStep = { id: "mix", rows, rule, base: baseButton, reuse, single, disabled: true,
    confirmLabel: "このフレーバーで詰める",
    recall: recall.map(option => control(`mix-recall-${option.id}`, option.name, () => {
      const mix = format ? resizeMix(option.mix, cap) : option.mix;
      if (!mix) {
        toast("この配合は葉の種類が多く、規定量に収まりません", { kind: "warn" });
        return;
      }
      swapping = false;
      cs.mix = fitMixToStock(mix, ids, limit, cap);
      redraw();
      const loaded = Object.entries(cs.mix).filter(([, g]) => g > 0)
        .map(([id, g]) => `${DB.flavorById[id]?.short_name || DB.flavorById[id]?.name || id} ${g}g`);
      toast(loaded.join("・") || "手持ちの葉で再現できる分がありません", { ms: 3200 });
    })),
  };
  const display = panel.directCraft ? null : mountMix(cs, panel, model, { reg, supplied, consumes, ids });
  function redraw() {
    const total = totalOf();
    const info = evaluateMix(cs);
    const weightOk = total >= minimum && total <= cap && (reg?.exact == null || total === reg.exact);
    const kinds = kindsOf();
    rule.atLimit = kinds >= maxKinds;
    const singleOk = !single || !cs.singleStyle || kinds === 1;
    model.disabled = !(weightOk && info.regOk && singleOk && kinds <= maxKinds);
    model.soul = !model.disabled && !!info.soulName;
    if (single) single.pressed = !!cs.singleStyle;
    rule.total = total;
    rule.singleConflict = !singleOk && total > 0;
    if (reg?.min) rule.grams = flavorFamilyGrams(cs.mix, reg.flavor);
    if (baseButton) {
      baseButton.pressed = swapping;
      baseButton.hidden = !swapping && total > 0;
      baseButton.label = swapping ? "空に戻す" : `${leafName(base.id)}で${base.grams}g`;
    }
    for (const row of rows) {
      row.grams = cs.mix[row.id] || 0;
      row.plus.disabled = (rule.atLimit && !row.grams)
        || (swapping && row.id !== base.id && (cs.singleStyle || !base.canExchange(cs.mix, row.id, 1)));
    }
    model.bands = temperatureBands(cs);
    display?.draw(total, info, weightOk);
    refreshBench();
  }
  redraw();
  display?.dock();
  if (!await explainStepOnce(cs, "mix", "mix", { hasRegulation: !!reg })) return;
  const confirmedMix = await waitForChoice(signal, resolve => {
    model.confirm = async () => {
      if (model.disabled || model.done) return;
      const mix = Object.fromEntries(Object.entries(cs.mix).filter(([, g]) => g > 0));
      if (state === owner && cs.staffPractice) {
        cs.practiceSpent = spendPracticeMix(state, mix);
        if (!cs.practiceSpent) {
          const availableGrams = id => Math.floor(limit(id));
          if (ids.reduce((grams, id) => grams + availableGrams(id), 0) < minimum) {
            model.disabled = true;
            if (display) display.okBtn.disabled = true;
            await modal({ title: "練習用の葉が足りません", body: "一台分の葉がなくなったため、練習を中止します。",
              options: [{ label: "練習を終える", primary: true }] });
            model.done = true;
            resolve(null);
            return;
          }
          toast("練習用の葉が足りません。残りの葉に合わせて配合を選び直してください", { kind: "warn" });
          cs.mix = fitMixToStock(mix, ids, availableGrams, cap);
          redraw();
          return;
        }
      }
      model.done = true;
      SE.select();
      resolve(mix);
    };
    if (autoSkill()) {
      // 上手=スミさんの基本形（ダブルアップル＋ミント）／下手=規定ぎりぎりの雑な配合
      if (autoSkill() === "good" || cs.mode === "tutorial") {
        const sideFlavor = regulationFor(cs)?.flavor || "mint";
        const mainFlavor = practiceFlavor && ids.includes(practiceFlavor) ? practiceFlavor : "double_apple";
        cs.mix = mainFlavor === sideFlavor ? { [mainFlavor]: minimum } : { [mainFlavor]: minimum - 3, [sideFlavor]: 3 };
      }
      else { cs.mix = { double_apple: 5, mint: minimum - 5 }; }
      if (reg?.flavor === "strawberry") {
        const doubleAppleGrams = autoSkill() === "good" ? Math.min(minimum - reg.min, Math.floor(flavorStock("double_apple"))) : 0;
        cs.mix = { [supplyId]: minimum - doubleAppleGrams, ...(doubleAppleGrams ? { double_apple: doubleAppleGrams } : {}) };
      }
      if (reg?.flavor === "lemon") cs.mix = { lemon: 3, double_apple: minimum - 3 };
      if (reg?.flavor === "chocolate") cs.mix = { chocolate: 4, double_apple: minimum - 4 };
      if (reg?.free && reg.flavor) cs.mix = { [reg.flavor]: minimum }; // 第4章: 方針の葉だけの一台（持ち込み申請分で足りる）
      if (cs.staffPractice || consumes || format) cs.mix = fitMixToStock(cs.mix, ids, limit, cap, minimum);
      if (cs.orderFlavorIds) cs.mix = fitMixToStock({ lemon: minimum - 3, mint: 3 }, ids, limit, cap, minimum);
      redraw();
      setTimeout(model.confirm, 60);
    }
  });
  if (state !== owner) throw new DOMException("Mix owner changed", "AbortError");
  if (!confirmedMix) return false;
  cs.mix = confirmedMix;
  if (consumes) for (const [id, g] of Object.entries(cs.mix)) if (!supplied(id)) addFlavorStock(id, -g);
  cs.mixInfo = evaluateMix(cs);
  if (cs.mixInfo.singleStyle) cs.singleStyle = true;
  settleGrowthPhase(state, cs, "mix", cs.mixInfo, cs.mixInfo.golden === "hit");
  refreshBench();
  if (cs.mode !== "tutorial") rememberGrowthMix(state, cs.mix);
  reactAudience(cs, cs.mixInfo.score >= 65 ? "good" : "bad", { force: true });
  const r = cs.mixInfo.recipe;
  if (cs.mixInfo.golden === "hit" && !["tutorial", "tournament", "home"].includes(cs.mode)) {
    earnRecipeDiscovery(r.id, { golden: true });
  }
  if (cs.practiceKind !== "versus" && cs.mixInfo.notes.includes(CARDAMOM_LESSON_NOTE)) {
    toast("カルダモンが全体の2割以内。配合に加点", { kind: "good" });
  }
  // 黄金比（#627）: 配合中は出さず、確定したあとだけ知らせる（＋−を押すだけで答えが探せないように）
  if (cs.mixInfo.golden === "hit") toast(`✨ 黄金比！ ${goldenLabel(r)}`, { kind: "good", se: "twinkle" });
  else if (cs.mixInfo.golden === "near") {
    const short = (canSeeGoldenShort(step("insight")) || growthFeature(state, "golden")) && cs.mixInfo.goldenShort;
    toast(short ? `黄金比まで、あと少し。もう少し${leafName(short)}を` : "黄金比まで、あと少し",
      { kind: short && effectVisible("insight") ? "insight-hint" : "" });
  }
  await sleep(200);
}

// 従来の舞台用の部品。縦画面は同じ選択肢と確定条件を受け取り、棚と秤を直接描く。
function mountMix(cs, panel, model, { reg, supplied, consumes, ids }) {
  const { cap } = model.rule;
  const { recall, base } = model;
  const baseButton = base ? el("button.mix-base", {
    type: "button", dataset: { test: base.test, base: base.id }, onclick: base.run,
  }) : null;
  const singleStyle = model.single ? el("button.btn.ghost.small", {
    text: model.single.label, dataset: { test: model.single.test }, onclick: model.single.run,
  }) : null;
  const reuse = model.reuse ? el("button.btn.ghost.small.mix-reuse", {
    type: "button", text: model.reuse.label, dataset: { test: model.reuse.test }, onclick: model.reuse.run,
  }) : null;
  const lcd = el("div.lcd");
  const vessel = el("div.mix-vessel", { dataset: { test: "mix-vessel" } });
  const taste = el("div.mix-taste", { "aria-live": "polite", dataset: { test: "mix-taste" } });
  const regLine = el("div.reg-line");
  const thermometer = preparationGauge(cs);
  const idealLine = el("span.mix-ideal"), optimalLine = el("span.mix-optimal");
  const temperatureHint = el("small", { text: "上が高温" });
  // #1081 E02: 蒸らし・吸い出しで初めて出る「フレーバーの持ち」を、葉を決めるこの工程でも左の窓で先に見せる。
  // 既存の共有ゲージ（bench.leaf）の表示に、配合で決まる開始枚数（mixLeafCount）の一言を添える。
  const lifeHost = el("span.mix-life-leaves");
  const lifeNote = el("small.mix-life-note", { "aria-live": "polite" });
  const lifePreview = cs.mode === "tutorial" ? null : el("div.mix-life-preview", { dataset: { test: "mix-life-preview" } }, [
    el("b", { text: "フレーバーの持ち" }), lifeHost, lifeNote,
  ]);
  const temperaturePreview = el("div.mix-temperature-preview", { dataset: { test: "mix-temperature-preview" } }, [
    el("b", { text: "温度帯" }),
    thermometer.root,
    el("div.mix-temperature-legend", { "aria-live": "polite" }, [idealLine, optimalLine]),
    temperatureHint,
  ]);
  const okBtn = el("button.btn.primary", { disabled: true, dataset: { test: "mix-ok" } }, [el("span.btn-label", { text: model.confirmLabel })]);
  // スマホ横持ち（PHN）: 予想の札は見出しと3本の棒が見える高さ。続き（予想幅・低め／高め・熟練）は札の中を送るか、札を押して大きく開く。
  // 中身は同じ mixForecastCard。札の中の「熟練 ★…」はその場で開閉する（押しても大きくは開かない）。PC は今までどおり。
  let forecastDetail = null;
  taste.addEventListener("click", (event) => {
    if (event.target?.closest?.("details")) return;
    if (document.documentElement.dataset.density !== "phone" || !forecastDetail || !taste.querySelector("[data-test='mix-forecast']")) return;
    const card = forecastDetail();
    card.querySelectorAll("details").forEach((d) => { d.open = true; });
    const bands = thermometer.updateBands();
    card.append(el("p.flavor-guide-note", { text: bands.expressionWeight >= .999
      ? "熱の柱：緑はおいしく作れる範囲。低めと高めで香りが変わる。"
      : "熱の柱：緑は適温の目安。中央はこの配合で合わせやすい温度。" }));
    SE.click();
    modal({ title: "仕上がりの目安", className: "flavor-guide-dialog", body: card, options: [{ label: "配合に戻る", primary: true, test: "mix-forecast-close" }] });
  });

  okBtn.addEventListener("click", () => model.confirm?.());
  function draw(total, info, weightOk) {
    if (baseButton) {
      baseButton.hidden = model.base.hidden;
      baseButton.textContent = model.base.label;
      baseButton.setAttribute("aria-pressed", String(model.base.pressed));
    }
    lcd.textContent = `${model.rule.fixed ? total : total.toFixed(1)} g / ${cap} g`;
    lcd.classList.toggle("ok", weightOk);
    lcd.style.setProperty("--mix-fill", String(clamp(total / cap, 0, 1))); // スマホの量のゲージ（css/craft-phone.css）。表示だけ
    vessel.replaceChildren(mixBowlPreview(cs, total));
    vessel.dataset.filled = String(total > 0);
    if (tasteDisrupted(cs)) {
      taste.replaceChildren(el("b", { text: chapterTwoTasteNote.headline }), el("p", { text: chapterTwoTasteNote.detail }));
    } else {
      const aroma = mixTaste(cs.mix);
      const masteryState = cs.masteryAtStart ? { flavorMastery: cs.masteryAtStart } : state;
      const mastery = mixMasteryProfile(masteryState, cs.mix, DB.flavorById);
      const precision = mastery.progress;
      taste.replaceChildren(mixForecastCard(cs, { precision, mastery, aroma }));
      forecastDetail = () => mixForecastCard(cs, { precision, mastery, aroma });
    }
    const bands = thermometer.updateBands();
    const expressive = bands.expressionWeight >= .999;
    idealLine.textContent = bands.selected ? expressive ? "おいしい範囲" : "適温の目安" : "未選択";
    optimalLine.textContent = bands.selected ? expressive ? "低め／高め" : "合わせやすい" : "葉を加えると表示";
    temperatureHint.textContent = expressive ? "上が高温／味が変わる" : "上が高温／線は中心";
    const m = info.maker;
    const synergyText = m.makerCount <= 1 ? "単一メーカー" : `${m.makerCount}社ミックス`;
    // 帯の補正は温度モデルで計算した値をそのまま案内する（メーカーの寄りと虹・白金の広さ）。
    const tuning = m.bandTuning;
    const tuningText = tuning ? [
      Math.abs(tuning.centerShift) >= .0005 ? `適温の中心：${tuning.centerShift > 0 ? "高温" : "低温"}寄り ${Math.abs(tuning.centerShift * 100).toFixed(1)}%` : "",
      Math.abs(tuning.rainbowFactor - 1) > 1e-9 ? `虹の広さ ×${tuning.rainbowFactor.toFixed(2)}` : "",
      Math.abs(tuning.platinumFactor - 1) > 1e-9 ? `白金の広さ ×${tuning.platinumFactor.toFixed(2)}` : "",
    ].filter(Boolean).join("。") : "";
    temperaturePreview.title = `${expressive ? "緑はおいしく作れる範囲。低めと高めで香りが変わる。" : "緑は適温の目安。中央はこの配合で合わせやすい温度。"} 装備×メーカー適温幅 ×${m.totalWidthScale.toFixed(2)}（${synergyText}）${tuningText ? ` ${tuningText}。` : ""}`;
    regLine.textContent = reg ? `${info.regOk ? "✓" : "✗"} ${reg.label}` : "";
    regLine.classList.toggle("ok", info.regOk);
    Object.assign(regLine.dataset, model.rule);
    okBtn.disabled = model.disabled;
    if(singleStyle)singleStyle.setAttribute("aria-pressed",String(!!cs.singleStyle));
    // フレーバーの持ち（#1081 E02）: 配合で決まる開始時の葉の枚数を一言で（詰める画面の葉プレビューと同じ物差し）。
    if (lifePreview) {
      const count = mixLeafCount(cs);
      lifeNote.textContent = total <= 0 ? "葉を選ぶと表示"
        : count <= 3 ? "この配合は傷みやすい"
        : count <= 3.5 ? "この配合は少し傷みやすい"
        : count >= 5 ? "この配合はかなり長持ち"
        : count >= 4.5 ? "この配合は少し長持ち"
        : "この配合は標準的な持ち";
    }
    // 比率（#638）: グラムだけでなく、今の割合も見せる（表示のみ・判定には使わない）
    const pct = mixPercents(cs.mix);
    rows.forEach((r) => {
      r.plus.disabled = r.source.plus.disabled;
      r.packageBtn.disabled = r.source.plus.disabled;
      r.g.textContent = `${cs.mix[r.id] || 0}g`;
      // 「比率」の2字は分けておく（スマホはグラムの下に％だけを出す・css/craft-phone.css）。読み上げ・textContent は今までどおり「比率 25%」
      r.ratio.replaceChildren(...(cs.mix[r.id] ? [el("span.fr-ratio-label", { text: "比率 " }), `${pct[r.id]}%`] : []));
    });
  }
  const rows = model.rows.map(source => {
    const { id } = source;
    const f = DB.flavorById[id];
    const tags = flavorTags(f), shortTag = tags.split("・")[0];
    const stockTag = shortTag ? ` · ${shortTag}` : "";
    const g = el("span.fr-g", { text: "0g" });
    const ratio = el("small.fr-ratio", { dataset: { test: `mix-ratio-${id}` } });
    // パッケージのタップでも＋ボタンと同じく1g入れる（#5956）。処理は source.plus.run をそのまま共有し、
    // 容量・在庫・課題・交換の制限も＋と完全に同じにする。click のみで受け、長押しリピートは付けない（二重加算防止）。
    // スマホ横持ちの旧配置は、行の左側（パッケージの上まで）が特徴を開くボタンなので、絵のまま置く（css/craft-phone.css）。
    const packageArt = flavorPackageArt(id, 54);
    const packageBtn = document.documentElement?.dataset?.density === "phone" ? el("span.fr-package", [packageArt])
      : el("button.fr-package", { type: "button", dataset: { test: `mix-package-${id}` },
        "aria-label": `${f?.short_name || f?.name || id}を1g足す（パッケージ）`, onclick: source.plus.run,
      }, [packageArt]);
    const row = el("div.flavor-row", { dataset: { flavor: id, limit: source.limit } }, [
      packageBtn,
      el("div.fr-name", [
        el("button.fr-feature", { type: "button", dataset: { test: `flavor-info-${id}` }, "aria-label": `${f?.short_name || f?.name || id}の特徴を見る`,
          onclick: source.info.run,
        }, [el("b", { text: f?.short_name || f?.name || id })]),
        // 「（支給）」「申請」は分けておく（スマホの1行の補助文では省く・css/craft-phone.css）。文は今までと同じ
        supplied(id) ? el("small.fr-reg", [reg.free ? "持ち込み" : "課題", el("span.fr-reg-supply", { text: reg.free ? "申請" : "（支給）" }), stockTag])
          : consumes ? el("small.fr-stock", { text: `残り${flavorStock(id)}g${stockTag}` })
          : el("small", { text: tags }),
        el("small.fr-mastery", { text: masteryLabel(state, id, DB.flavorById) }),
        cs.staffPractice ? el("small.fr-stock.fr-stock-staff", [`まかない ${staffStock(state, id)}g ／ 私物 ${flavorStock(id)}g`, el("span.fr-reg-supply", { text: "（まかない優先）" })]) : null,
        ratio,
      ]),
      holdRepeat(el("button.fr-btn", { text: "−", "aria-label": `${f?.short_name || f?.name || id}を1g減らす`, dataset: { test: `mix-minus-${id}` }, onclick: source.minus.run }), source.minus.run),
      g,
      holdRepeat(el("button.fr-btn", { text: "＋", "aria-label": `${f?.short_name || f?.name || id}を1g足す`, dataset: { test: `mix-plus-${id}` }, onclick: source.plus.run }), source.plus.run),
    ]);
    return { id, g, ratio, row, source, packageBtn, plus: row.lastElementChild };
  });

  const waterBand = !cs.waterResult?.drawFeel && Number.isFinite(cs.water) ? waterComfort(cs.water).band : null;
  const waterNote = waterBand ? el("p.mix-water-level", {
    text: "水位 " + { none: "先端に届かず", shallow: "浅め", ideal: "目安内", deep: "深め" }[waterBand],
    role: "status", dataset: { band: waterBand, test: "mix-water-level" },
  }) : null;

  panel.append(el("div.mix", [
    el("div.mix-side", [vessel, taste, lifePreview, waterNote]),
    // 見出しをまとめて1要素にし、一覧の子の数（行数に応じた配置の切り替え）を変えない。
    el(cs.orderFlavorIds ? "div.mix-list.mix-list-supplied" : "div.mix-list", [el("div.mix-list-head", [reuse, singleStyle,
      recall.length ? el("details.mix-recall", [el("summary", { text: "レシピ帳" }),
        el("div.chips", recall.map(option => el("button.btn.ghost.small", {
          text: option.label, dataset: { test: option.test }, onclick: option.run,
        }))),
      ]) : null,
      el("p.mix-list-caption", { text: cs.orderFlavorIds ? "店の支給葉。サッパリ系から、1gずつ器へ。" : "葉を1gずつ、器へ。" }),
    ]), ...rows.map((r) => r.row)]),
    temperaturePreview,
    el("div.mix-footer", [el("div.mix-amount", [lcd, regLine, baseButton]), okBtn]),
  ]));
  return { okBtn, draw, dock() {
    if (lifePreview) { dockBenchLeaf(cs, lifeHost); setBenchLeafVisible(cs, true); }
  } };
}

// ---------------------------------------------------------------- 詰め・配置・蒸らし時間

// 葉の持ちのプレビュー（パッキング画面・#5747）。開始枚数は配合の耐久度だけで決まる純計算で、
// 葉の状態は触らない。表示を外すときはこの部品と stepPack での呼び出しを消すだけ。
function packingLeafPreview(cs) {
  const count = mixLeafCount(cs);
  const slots = Array.from({ length: 5 }, (_, i) => {
    const rest = count - i;
    const stage = rest >= 1 ? "red" : rest >= .5 ? "half-red" : "gone";
    return el("span.flavor-leaf", { "aria-hidden": "true", dataset: { stage } }, [
      artImg("ui_mockup_flavor_leaf.png", 34, "leaf-skin", { h: 34 }),
    ]);
  });
  const label = count <= 3 ? "傷みやすい" : count <= 3.5 ? "少し傷みやすい"
    : count >= 5 ? "かなり長持ち" : count >= 4.5 ? "少し長持ち" : "ふつう";
  return el("div.pack-life-preview", { dataset: { test: "pack-life-preview" } }, [
    el("b", { text: "葉の持ち" }),
    el("span.pack-life-leaves", slots),
    el("small", { text: `${count.toFixed(1)} / 5 ${label}` }),
  ]);
}

export async function stepPack(cs, signal) {
  const owner = state;
  await waitBenchReady(cs, "pack");
  if (state !== owner) throw new DOMException("Packing owner changed", "AbortError");
  const lightLesson = lightDrawLesson(cs);
  const currentDraw = drawResistance(cs);
  const lighten = lightLesson && drawLabel(currentDraw) !== "軽い";
  const panel = stepPanel("pack", "パッキング", lessonHint(cs, "pack", "空気の通り道を作る。詰め方で抜けと熱の入り方が変わる"), { directDraw: true });
  // VSの初回ガイドでは「ノーマル」の札が選ばれている。確定前の見本にも予想の輪を出す。
  if (panel.drawGauge && cs.practiceKind === "versus" && cs.mode === "tutorial") {
    panel.drawGauge.forecast = drawResistance({ ...cs, pack: "normal" });
  }
  if (!await explainStepOnce(cs, "pack")) return;
  const options = [
    { value: "fluffy", label: "ふんわり", surface: "空気を残す・軽い吸い心地", desc: "温まりやすい・葉が傷みやすい" },
    { value: "normal", label: "ノーマル", surface: "均等にならす・基本", desc: "温まり方・葉の耐久は標準" },
    { value: "firm", label: "デンスパック", surface: "密に詰める・重い吸い心地",
      desc: "温まりにくい・葉が長持ち" },
  ];
  const selected = lighten && autoSkill() ? options[0] : options.find(o => o.value === cs.pack) || options[1];
  // 選択肢の副文と下の注記は、スマホでは画面に出さず「?」で読む（#2862・ミニゲーム共通のUI方針）。PCは画面にも残す。
  const notes = ["葉の量はそのまま。詰め方を見比べよう"];
  if (!levelGrowth() && growthSkill(state, "K18")) notes.push("デンスパックは中まで熱が届くのに時間がかかる。蒸らしを少し長く取ろう");
  if (panel.directCraft) panel.addGuideExtra([...options.map(o => ({ label: o.label, text: o.surface })), ...notes]);
  else benchRoot(cs)?.querySelector(".bench-guide-tip > p")?.after(el("div.bench-guide-extra", [
    el("ul", options.map(o => el("li", [el("b", { text: o.label }), el("span", { text: o.surface })]))),
    ...notes.map(text => el("p", { text })),
  ]));
  const gauge = panel.drawGauge ? null : benchRoot(cs)?.querySelector(".draw-feel-gauge");
  const showDraw = (current, forecast = null) => {
    if (panel.drawGauge) Object.assign(panel.drawGauge, { current, forecast });
    else updateDrawGauge(gauge, current, forecast);
  };
  // 選択・初回の制約・確定は共通。縦では器の絵と札を縦の作業台にだけ作る。
  const packing = await waitForChoice(signal, resolve => {
    let render;
    const step = {
      id: "pack", options, lighten, selected, done: false,
      select(option) {
        if (step.done) return;
        step.selected = option;
        SE.select();
        draw();
      },
      confirm() {
        if (step.disabled || step.done) return;
        step.done = true;
        render?.();
        showDraw(drawResistance({ ...cs, pack: step.selected.value }));
        resolve(step.selected.value);
      },
    };
    function draw() {
      const { selected } = step;
      step.disabled = lighten && selected.value !== "fluffy";
      step.coach = !lightLesson ? "" : !lighten ? "今は軽い。完成予想を見て選べ"
        : step.disabled ? "軽めの注文だ。葉に隙間を残す「ふんわり」を選べ"
        : "それだ。ふんわりなら空気が通りやすい";
      const effect = renewalCraft(cs) ? configEffectLabel("pack", selected.value) : "";
      step.effect = effect ? `完成品：${effect}` : "";
      showDraw(currentDraw, drawResistance({ ...cs, pack: selected.value }));
      render?.();
    }
    panel.craftStep = step;
    if (!panel.directCraft) render = mountPacking(cs, panel, step, lightLesson);
    draw();
    if (autoSkill()) setTimeout(step.confirm, 40);
  });
  if (!packing) return;
  cs.pack = packing;
  SE.stamp();
  refreshBench();
}

function mountPacking(cs, panel, step, lightLesson) {
  const { options, lighten } = step;
  const illustrated = craftStageEnabled() && !renewalCraft(cs);
  const vessel = el("div.pack-vessel", { role: "img", dataset: { test: "pack-vessel" } });
  const caption = el("div.pack-caption", { "aria-live": "polite" });
  const lesson = lightLesson ? el("p.pack-lesson-coach", { role: "status" }) : null;
  const confirm = el("button.btn.primary.pack-confirm", { dataset: { test: "pack-confirm" } }, [
    el("span.btn-label", { text: "この詰め方で決める" }),
  ]);
  // 詰め込み時も配合で決まった適温帯を見せる（実温度は炭・蒸らし前なので帯のみ。採点は変えない）。
  // 詰め方は温まり速度だけを変えるので、帯の位置は動かさず、注記で熱の入り方を伝える。
  const PACK_HEAT = {
    fluffy: { rate: "熱が早い", note: "過熱に注意" },
    normal: { rate: "熱は標準", note: "帯は配合どおり" },
    firm: { rate: "熱が遅い", note: "蒸らし長め" },
  };
  const thermometer = preparationGauge(cs);
  const idealLine = el("span.mix-ideal");
  const optimalLine = el("span.mix-optimal");
  const temperatureHint = el("small", { dataset: { test: "pack-heat-hint" } });
  const temperaturePreview = el("div.mix-temperature-preview", {
    dataset: { test: "pack-temperature-preview" },
  }, [
    el("b", { text: "温度帯" }),
    thermometer.root,
    el("div.mix-temperature-legend", { "aria-live": "polite" }, [idealLine, optimalLine]),
    temperatureHint,
  ]);
  const choices = options.map(option => el("button.pack-choice", {
    type: "button", dataset: { test: `opt-${option.value}`, recommended: String(lighten && option.value === "fluffy") },
    onclick: () => step.select(option),
  }, [illustrated ? packingMark(option.value) : null, el("b", { text: option.label }), el("small", { text: option.surface })]));
  function draw() {
    confirm.disabled = step.done || step.disabled;
    if (step.done) {
      choices.forEach(button => { button.disabled = true; });
      return;
    }
    if (lesson) lesson.textContent = step.coach;
    const { selected, effect } = step;
    vessel.dataset.pack = selected.value;
    vessel.setAttribute("aria-label", `${DB.equipById[cs.equip.bowl]?.name || "ハガル"}：${selected.label}。${selected.surface}`);
    vessel.replaceChildren(packingBowlPreview(cs, selected.value));
    caption.replaceChildren(...[el("b", { text: selected.label }), el("p", { text: selected.desc }),
      effect && el("small.pack-effect", { text: effect, dataset: { test: "pack-effect" } })].filter(Boolean));
    choices.forEach((button, i) => button.setAttribute("aria-pressed", String(options[i] === selected)));
    const bands = thermometer.updateBands();
    const expressive = bands.expressionWeight >= .999;
    idealLine.textContent = bands.selected ? expressive ? "おいしい範囲" : "適温の目安" : "未選択";
    optimalLine.textContent = bands.selected ? expressive ? "低め／高め" : "合わせやすい" : "葉を加えると表示";
    const heat = PACK_HEAT[selected.value] || PACK_HEAT.normal;
    temperatureHint.textContent = bands.selected ? `${heat.rate}／${heat.note}` : "上が高温";
    temperaturePreview.title = bands.selected
      ? `配合の適温帯。詰め方は温まりの速さだけを変える（${heat.rate}）。炭・蒸らしのあとで実温度を見る`
      : "配合の適温帯";
    temperaturePreview.dataset.pack = selected.value;
  }
  panel.append(el("div.packing", [
    el("p.pack-aroma", { dataset: { test: "mix-confirmed-taste" }, text: tasteDisrupted(cs) ? chapterTwoTasteNote.detail : mixTaste(cs.mix).detail }),
    vessel, caption,
    el("div.pack-choices", { role: "group", "aria-label": "詰め方を見比べる" }, choices),
    el("div.pack-footer", [lesson || el("small", { text: "葉の量はそのまま。詰め方を見比べよう" }), confirm]),
    temperaturePreview,
    cs.mode === "tutorial" ? null : packingLeafPreview(cs),
  ]));
  confirm.addEventListener("click", step.confirm, { once: true });
  return draw;
}

const VENT_HOLES = [0, 60, 120, 180, 240, 300].map(a => [120 + 52 * Math.cos(a * Math.PI / 180), 96 + 22 * Math.sin(a * Math.PI / 180)]);
const ventLidSvg = (open) => `<svg viewBox="0 0 240 190" aria-hidden="true">
  <ellipse cx="120" cy="104" rx="104" ry="44" fill="#2a1a22"/><ellipse cx="120" cy="96" rx="104" ry="44" fill="#8a5a3a" stroke="#d6a56a" stroke-width="3"/>
  <ellipse cx="120" cy="96" rx="30" ry="12" fill="#5a3a28" stroke="#d6a56a" stroke-width="2"/>
  ${VENT_HOLES.map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="4" fill="${open ? "#0d0817" : "#6a4630"}" stroke="#d6a56a" stroke-width="${open ? 1.5 : 3}"/>`).join("")}
  ${open ? VENT_HOLES.filter((_, i) => i % 2 === 0).map(([x, y]) => `<path d="M${x} ${y - 6}c-8-14 8-22 0-36" fill="none" stroke="#f0e6ff" stroke-width="4" stroke-linecap="round" opacity=".7"/>`).join("")
    : `<path d="M62 88c20-16 96-16 116 0M70 104c26 14 74 14 100 0" fill="none" stroke="#ff8a2a" stroke-width="5" stroke-linecap="round" opacity=".85"/>`}
</svg>`;

export async function stepVent(cs) {
  await waitBenchReady(cs, "holes");
  const first = ["rehearsal", "practice", "tournament"].includes(cs.mode) && !state.flags._lotos_vent_hint;
  const hint = first ? "スミ「迷ったら通気は開けとけ。閉じれば熱がこもって、待ちも一口も強くなる」" : "";
  const panel = stepPanel("holes", "蓋の通気", hint, { brief: "蓋の通気を選ぶ", presentationStep: "vent" });
  if (first) state.flags._lotos_vent_hint = true;
  // 作業面には蓋そのものを出す。ボタンへ触れる・フォーカスするたびに、通気の開け閉めの絵を切り替える。
  const preview = el("div.vent-preview", { role: "img", dataset: { test: "vent-preview" } });
  const drawVent = (value) => {
    const open = value !== "closed";
    const vent = open ? "open" : "closed";
    if (preview.dataset.vent === vent) return;
    preview.dataset.vent = vent;
    preview.setAttribute("aria-label", open ? "蓋の通気：開けた状態。熱が外へ逃げる" : "蓋の通気：閉じた状態。熱がこもる");
    preview.innerHTML = ventLidSvg(open) + `<p><b>${open ? "通気を開ける" : "通気を閉じる"}</b><span>${open ? "熱が外へ逃げる（標準）" : "熱がこもる"}</span></p>`;
  };
  drawVent(cs.vent);
  const picked = choose(panel, [
    { value: "open", label: "通気を開ける（標準）", auto: true },
    { value: "closed", label: "通気を閉じる（熱がこもる）" },
  ], { onPreview: drawVent });
  panel.append(preview); // 選択ボタンの下の作業面
  cs.vent = await picked;
}

function chooseStove(panel, options) {
  if (panel.directCraft) return choose(panel, options, { stove: true });
  const display = el("div.coal-plan-view", { "aria-hidden": "true" });
  const show = value => {
    if (display.dataset.value === value) return;
    display.dataset.value = value;
    display.replaceChildren(coalStoveMark(options.find(option => option.value === value).types));
  };
  show(options[0].value);
  panel.append(display);
  return choose(panel, options.map(option => ({ ...option, mark: coalStoveMark(option.types) })), { onPreview: show, stove: true });
}

export async function stepPlace(cs) {
  if (!applyCoalTraining(cs, state.flags) && cs.mode !== "home") { useCoalsForTournament(cs); refreshBench(); return; }
  if (cs.mode === "home" && cs.homeCoalTypes?.length) cs.equip.charcoal = cs.homeCoalTypes[0];
  await waitBenchReady(cs, "place");
  // 家では開始時に3個を確定消費済み。大会は選んだ数をここで一度だけ確定する。
  const layouts = availableCoalLayouts(["tutorial", "home"].includes(cs.mode) ? {} : state.flags);
  const panel = stepPanel("place", "焼く炭の数", cs.mode === "home" ? "家では配合を決めた時に使った3個を焼く"
    : layouts.length === 1 ? "今回は3個で固定。「焼く」を押そう" : lessonHint(cs, "place", "コンロに載せる個数を選ぶ"));
  if (!await explainStepOnce(cs, "place")) return;
  const typesFor = count => Array(count).fill(cs.equip.charcoal);
  cs.place = await chooseStove(panel, layouts.map(value => {
    const count = value === "four" ? 4 : 3;
    return { value, types: typesFor(count), label: `${count}個焼く`,
      auto: count === 3, disabled: count > coalCapacity({ equip: cs.equip }),
      badge: count === 4 && renewalCraft(cs) ? configEffectLabel("place", "four") : undefined };
  }));
  cs.coalTypes = typesFor(coalCount(cs));
  useCoalsForTournament(cs);
  refreshBench();
}

export async function stepSteamTime(cs) {
  await waitBenchReady(cs, "timer");
  await runSteamTimer(cs);
}
