import { equipmentFamilyName, matchingEquipmentStyle } from "./equipment-style.js";
import { updateDrawGauge } from "./draw-gauge.js";
import { drawResistance, lightDrawLesson } from "./draw-feel.js";
import { staffFlavors, staffStock, spendPracticeMix, masteryLabel, mixMasteryProfile } from "../core/flavor-mastery.js";
// 選ぶ工程: 機材・配合・詰め・炭の配置・蒸らし時間。
import { el, sleep, clamp } from "../core/util.js";
import { DB } from "../core/data.js";
import { toast, modal } from "../core/ui.js";
import { STARTER_EQUIPMENT, state } from "../core/state.js";
import { step, earnRecipeDiscovery } from "../core/stats.js";
import { growthFeature, growthLesson, growthSkill, settleGrowthPhase, LESSON_TUNING } from "../core/growth-effects.js";
import { rememberGrowthMix, growthRecallOptions } from "../core/growth-memory.js";
import { effectVisible, effectBadge } from "./effect-visual.js";
import { canSeeMixHint, canSeeGoldenShort } from "../core/stat-step-tables.js";
import { craftStageEnabled } from "./stage-layout.js";
import { packingMark, coalStoveMark } from "./choice-marks.js";
import { SE } from "../core/audio.js";
import { stepPanel, refreshBench, reactAudience, waitBenchReady, dockBenchLeaf, setBenchLeafVisible, benchRoot, explainStepOnce, preparationGauge } from "./session.js";
import { flavorMixLife, LEAF_DAMAGE } from "./flavor-life.js";
import { autoSkill } from "./common.js";
import { mixBowlPreview, packingBowlPreview } from "./art.js";
import { mixTaste } from "./mix-taste.js";
import { flavorStock, addFlavorStock, ownedFlavorIds, flavorPackageArt, equipmentProductArt, SHOP_FLAVORS } from "../daily/shop.js";
import { runSteamTimer } from "./timer.js";
import { cafeNoted, triedNotedMix, markNotedMixTried } from "../daily/cafe-ideas.js";
import { discoverRecipe } from "../daily/home-research.js";
import { tasteDistant } from "../daily/taste-distant.js";
import { availableCoalLayouts, coalCount, coalTypes, COAL_UNLOCK, applyCoalTraining } from "./coals.js";
import { coalStock, coalsInStock, useTournamentCoals, SUPPLIED_COAL } from "../core/coal-stock.js";
import { flavorFamilyGrams, configEffectLabel } from "./score.js";
import { renewalCraft } from "../core/craft-version.js";
import { usesFoil } from "./holes_logic.js";
import { mixPercents } from "./mix-ratio.js";
import { makerMixProfile } from "./temperature-model.js";
import { flavorFeatureCard, flavorTags, mixForecastCard, equipmentUse, equipmentGuide } from "./flavor-guide.js";
import { equipmentPreview } from "./equipment-preview.js";
import { waterComfort } from "./water.js";

// 章ごとの課題。第1章レモン・第2章の新作苺・第3章ドバジ チョコレート。
// オーナー決定（2026-10-28 13:29）：課題フレーバーは大会が当日 supply で用意し、本番中は無制限に使える。
// 私物在庫は減らさず持ち越しもしない。熟練度は事前の練習でのみ上がるので、買って練習した方が有利。
export const REGULATION = {
  1: { flavor: "lemon", supply: "lemon", min: 2, label: "課題フレーバー「レモン」を2g以上（大会支給）" },
  // 判定は同系統（同じ苺系統の持ち込みも可）。支給する葉は第2章DAY9の試煙会で試したアフサールの新作。
  2: { flavor: "strawberry", supply: "afsahr_strawberry", min: 4, label: "課題フレーバー「ストロベリー」を4g以上" },
  // オーナー決定 10/28：ドバジ・4g以上・大会支給。チョコは通常（chocolate）。
  3: { flavor: "chocolate", supply: "chocolate", min: 4, label: "課題フレーバー「ドバジ チョコレート」を4g以上（大会支給）" },
  // 第5章 SHISHA-9000 戦（brand/story_and_structure.md「同じ葉で二本」）。runner の候補制限に加え、単体12gを判定する。
  5: { flavor: "double_apple", supply: "double_apple", min: 12, exact: 12, label: "課題「ダブルアップル単体12g」（主催支給）" },
};
// 第4章 GRAND SMOKE は自由課題（最高の一台）。課題の葉は無く、出発前にスミさんと決めた方針（ch4_strategy）の葉を
// 「持ち込み申請した葉」として大会側が預かり、本番中は無制限に使える（他章の支給と同じ扱い・私物は減らさない）。
// 方針の葉を何g使うかは自由（min 0）。実採点は ch4-tournament.js、実g・調整の講評は ch4-verdict.js。
export const CH4_PLAN_LEAVES = Object.freeze({ sakura: "sakura", peach: "peach", tea: "black_tea" });
function chapterFourRegulation() {
  const id = CH4_PLAN_LEAVES[state.flags?._ch4_strategy];
  const name = DB.flavorById?.[id]?.short_name || DB.flavorById?.[id]?.name || id;
  return id ? { flavor: id, supply: id, min: 0, free: true, label: `自由課題（最高の一台）。持ち込み申請した「${name}」は使い放題` }
    : { flavor: null, supply: null, min: 0, free: true, label: "自由課題（最高の一台）" };
}
// DAY7の固定練習は仕入れた葉を試す。大会・前日リハーサルの課題は維持する。
export const regulationFor = (cs) => cs.staffPractice || (cs.mode === "rehearsal" && cs.practiceKind === "midcheck") ? null : state.chapter === 1 && cs.mode === "tournament" && state.flags._legacy_mint_tournament
  ? { flavor: "mint", supply: "mint", min: 2, label: "再開中の旧大会：ミント2g以上" }
  : state.chapter === 4 && (cs.mode === "tournament" || cs.mode === "rehearsal") ? chapterFourRegulation()
  : (cs.mode === "tournament" || cs.mode === "rehearsal" ? REGULATION[state.chapter] : null);

// スミさんの手本（チュートリアル中だけ、工程の頭に出す）
const LESSON = {
  setup: "スミ「道具は相棒だ。今日のは店の基本セットでいい」",
  mix: "スミ「まずは基本形。ダブルアップルにミントを少し。迷ったら、ここへ帰ってこい」",
  pack: "スミ「詰めは空気の通り道を作ることだ。ふんわりか、ならすか、固めるか」",
  place: "スミ「炭は三角。基本の配置だ。四つは火が強すぎる」",
  steam: "スミ「分と秒で時間を決めてスタートだ。秒は10秒ずつ動くぞ」",
};

/**
 * 押し続けると繰り返す（配合の ＋／−・CRN・P9）。0.4秒押したら0.12秒ごとに繰り返す。
 * 1回押しは従来どおり click で1回。繰り返した後の click は数えない。
 */
function holdRepeat(button, step) {
  let wait = 0, every = 0, repeated = false;
  const stop = () => { clearTimeout(wait); clearInterval(every); wait = every = 0; };
  button.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || button.disabled) return;
    stop(); repeated = false;
    wait = setTimeout(() => { every = setInterval(() => { if (button.disabled || !button.isConnected) return stop(); repeated = true; step(); }, 120); }, 400);
  });
  for (const type of ["pointerup", "pointerleave", "pointercancel", "lostpointercapture"]) button.addEventListener(type, stop);
  button.addEventListener("click", (event) => {
    if (repeated && event.detail > 0) { repeated = false; event.stopImmediatePropagation(); event.preventDefault(); }
  }, { capture: true });
  return button;
}

function choose(panel, options, { cols = 2, onPreview } = {}) {
  return new Promise((resolve) => {
    const grid = el(`div.opt-grid.cols-${cols}`, options.map((o) =>
      el(`button.opt${o.disabled ? ".off" : ""}`, {
        disabled: o.disabled || null,
        dataset: { test: `opt-${o.value}` },
        onfocus: () => { if (!o.disabled) onPreview?.(o.value); },
        onpointerenter: () => { if (!o.disabled) onPreview?.(o.value); },
        onclick: () => { SE.select(); resolve(o.value); },
      }, [
        o.mark || null,
        o.badge ? el("span.opt-badge", { text: o.badge }) : null,
        el("b", { text: o.label }),
        o.family ? el("span.equipment-family", { text: o.family, dataset: { family: o.familyId } }) : null,
        // note（注意書き）は分けておく。スマホは札に出さず、見比べのダイアログで読む（PHN）。文は今までと同じ
        el("small", o.note ? [o.desc || "", el("span.opt-note", { text: ` ／ 注意：${o.note}` })] : { text: o.desc || "" }),
      ])));
    panel.append(grid);
    if (autoSkill()) {
      const pickV = options.find((o) => o.auto && !o.disabled) || options.find((o) => !o.disabled);
      setTimeout(() => resolve(pickV.value), 40);
    }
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

/** 大会では、配置を決めた炭を手持ちから使う。足りない分は大会支給のフラット炭に替える（COAL01）。練習・チュートリアルは減らさない */
function useCoalsForTournament(cs) {
  if (cs.mode !== "tournament" || cs.coalsUsed != null) return;
  const { types, supplied } = useTournamentCoals(coalTypes(cs));
  cs.coalTypes = types;
  cs.coalsUsed = types.length;
  cs.coalsSupplied = supplied;
  if (supplied) toast(`手持ちの炭が${supplied}個足りないので、大会支給のフラット炭を使う`, { kind: "warn" });
}

export const isSuyakiBowl = (bowlId) => {
  const b = DB.equipById?.[bowlId];
  return (b?.capacity || 0) >= 20 || String(bowlId || "").startsWith("suyaki");
};

export async function stepSetup(cs) {
  cs.foilOptIn = true; // 通し制作はチュートリアル・大会と同じアルミ張りと穴あけを行う。
  const trained = applyCoalTraining(cs, state.flags);
  if (cs.mode === "home" && cs.homeCoalTypes?.length) {
    cs.coalTypes = [...cs.homeCoalTypes];
    cs.equip.charcoal = cs.homeCoalTypes[0];
  }
  await waitBenchReady(cs, "setup");
  const keepEquipped = trained && cs.mode !== "home" ? [] : ["charcoal"];
  const types = [["bowl", "ボウル（ハガル）"], ["hms", "HMD（ヒートマネジメント）"], ["charcoal", "炭（チャコール）"]];
  for (const [type, label] of types) {
    if (type === "charcoal" && (!trained || cs.mode === "home")) continue;
    // 炭は消耗品（COAL01）。残りのある炭から選ぶ。フラット炭は手持ちが無くても選べる（大会は支給、練習は店や会場の炭）
    const owned = type === "charcoal" ? [...new Set([SUPPLIED_COAL, ...coalsInStock()])].map((id) => DB.equipById[id]).filter(Boolean)
      : state.owned.map((id) => DB.equipById[id]).filter((e) => e && e.type === type);
    const suyaki = type === "hms" && isSuyakiBowl(cs.equip.bowl);
    const compatible = (e) => type === "bowl"
      ? state.owned.some((id) => DB.equipById[id]?.type === "hms" && !(isSuyakiBowl(e.id) && id === "tanukish_lid"))
      : !(suyaki && e.id === "tanukish_lid");
    const selectable = owned.filter(compatible);
    if (!selectable.length) {
      const starter = STARTER_EQUIPMENT.map(id => DB.equipById[id]).find(e => e?.type === type);
      cs.equip[type] = starter.id;
      keepEquipped.push(type);
      toast(`${label}に対応する所持機材がないため、今回は基本セットの「${starter.name}」を使います`, { kind: "warn" });
    } else if (owned.length <= 1) {
      cs.equip[type] = selectable[0].id;
    } else {
      const currentId = state.equip[type];
      const categoryHint = { bowl: "ハガルは葉を詰める器。使う量と狙う味で選ぼう", hms: "HMDは炭を載せる道具。温度の合わせやすさを見比べよう", charcoal: "同じ3個でも熱の入り方が変わる。狙う温度で選ぼう" };
      const panel = stepPanel("setup", `機材 ${label}`, lessonHint(cs, "setup", categoryHint[type]));
      if (!await explainStepOnce(cs, "setup")) return;
      const preview = el("div", [equipmentPreview(cs)]);
      panel.append(preview);
      panel.append(el("button.btn.small.equipment-compare", { type: "button", text: "性能を見比べる", dataset: { test: "setup-compare" },
        onclick: () => {
          const list = el("div.equipment-compare-list", owned.map(item => el("section", [el("b", { text: item.name }), equipmentGuide(item, currentId, cs.rokuroPieces)])));
          modal({ title: `${label}を見比べる`, className: "flavor-guide-dialog", body: list,
            options: [{ label: "選択に戻る", primary: true, test: "setup-compare-close" }] });
          // 一式の性能の表（スマホでは画面に出さない）も、この中で読める（PHN）。一覧の子は機材の数のまま、表は一覧の後ろに添える
          list.after?.(el("div.equipment-compare-set", [equipmentPreview(cs)]));
        },
      }));
      cs.equip[type] = await choose(panel, owned.map((e) => {
        const disabled = !compatible(e);
        const guide = equipmentUse(e);
        const art = equipmentProductArt(e.id, 96);
        const family = equipmentFamilyName(e);
        const pair = type === "hms" && !disabled && matchingEquipmentStyle(DB.equipById[cs.equip.bowl], e);
        return {
          value: e.id, label: e.name, family: pair ? `${family} · ${pair.name}` : family, familyId: e.family, mark: art && el("i.opt-art", { "aria-hidden": "true" }, [art]),
          desc: type === "charcoal" && cs.mode === "tournament" ? `${coalLeft(e.id)}・${guide.use}` : guide.use, note: guide.caution || "",
          disabled, badge: disabled ? (type === "bowl" ? "対応するHMDを持っていません" : "選択中のハガルに非対応") : e.id === currentId ? "装備中" : null,
          auto: !disabled && e.id === currentId,
        };
      }), { onPreview: id => preview.replaceChildren(equipmentPreview({ ...cs, equip: { ...cs.equip, [type]: id } }, { candidate: true })) });
    }
  }
  // 互換機材がなかった枠の代替は、この制作の中だけで使う。
  state.equip = { ...cs.equip, ...Object.fromEntries(keepEquipped.map(type => [type, state.equip[type]])) };
  refreshBench();
}

// ---------------------------------------------------------------- ミックス

function capacity(cs) {
  return DB.equipById[cs.equip.bowl]?.capacity || 12;
}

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

const leafName = (id) => String(DB.flavorById?.[id]?.short_name || DB.flavorById?.[id]?.name || id).split(" ").pop();
/** 「レモン7：ミント3」 */
export const goldenLabel = (recipe) => Object.entries(recipe?.golden || {}).map(([id, w]) => `${leafName(id)}${w}`).join("：");

/** ミックスの評価（相性・レシピ・NG・レギュレーション） */
export function evaluateMix(cs) {
  const mix = Object.fromEntries(Object.entries(cs.mix).filter(([, g]) => g > 0));
  const ids = Object.keys(mix);
  const total = ids.reduce((s, id) => s + mix[id], 0);
  const notes = [];
  const ngReasons = [];
  // 単体でも香りの完成した一台になる。種類数だけで二種より低くしない。
  let score = [0, 84, 84, 80, 70][Math.min(4, ids.length)] - (ids.length > 4 ? 8 : 0);
  const key = [...new Set(ids.map(familyKeyOf))].sort().join("+");
  const recipe = DB.recipes.find((r) => r.flavors.slice().sort().join("+") === key) || null;
  if (recipe) { score += 14; notes.push("香りの相性がいい"); }
  const cardamom = flavorFamilyGrams(mix, "cardamom");
  const bridge = growthLesson(state, "M-W6") && cardamom > 0 && cardamom / total <= .2;
  for (const ng of DB.ngMixes) {
    const [a, b] = ng.flavors;
    const aGrams = flavorFamilyGrams(mix, a), bGrams = flavorFamilyGrams(mix, b);
    if (aGrams <= 0 || bGrams <= 0) continue;
    if (ng.only_listed_flavors && ids.some(id => !ng.flavors.includes(familyKeyOf(id)))) continue;
    const hit =
      (ng.condition === "both_over_5g" && aGrams > 5 && bGrams > 5) ||
      (ng.condition === "both_over_4g" && aGrams > 4 && bGrams > 4) ||
      (ng.condition === "combined_over_10g" && aGrams + bGrams > (ng.combined_ratio == null ? 10 : total * ng.combined_ratio)) ||
      (ng.condition === "ratio_close" && Math.abs(aGrams - bGrams) <= 1);
    if (hit) {
      score += ng.penalty * 3 * (bridge ? LESSON_TUNING.cardamomPenalty : 1);
      notes.push(ng.text); ngReasons.push(ng.text);
      if (bridge && !notes.includes("カルダモンの一つまみで、ぶつかりがやわらいだ")) notes.push("カルダモンの一つまみで、ぶつかりがやわらいだ");
    }
  }
  const main = Math.max(...ids.map((id) => mix[id]), 0) / (total || 1);
  if (ids.length >= 2 && main >= 0.45 && main <= 0.8) { score += 4; notes.push("主役と脇役の比率がいい"); }
  if (total > 0 && growthLesson(state, "M-S6") && flavorFamilyGrams(mix, "blueberry") / total >= .2) {
    score += LESSON_TUNING.mix; notes.push("ブルーベリーに帰る。香りがまとまった");
  }
  const tea = flavorFamilyGrams(mix, "black_tea") / total;
  if (total > 0 && growthLesson(state, "M-B5") && tea >= .1 && tea <= .2) {
    score += LESSON_TUNING.mix; notes.push("ブラックティーを一割。香りに奥行きが出た");
  }
  if (ids.length === 1 && cs.singleStyle === true && growthLesson(state,"M-S2")) {
    const mastery = mixMasteryProfile(cs.masteryAtStart ? {flavorMastery:cs.masteryAtStart} : state,mix,DB.flavorById);
    score += mastery.progress * LESSON_TUNING.single;
    notes.push("単体の美学。使い慣れた葉の深みで勝負する");
  }
  const reg = regulationFor(cs);
  const competitionLegal = cs.mode !== "tournament" || ids.every(id => isTournamentFlavorLegal(id));
  const regOk = competitionLegal && (!reg || (reg.exact != null
    ? ids.length === 1 && total === reg.exact && flavorFamilyGrams(mix, reg.flavor) === reg.exact
    : flavorFamilyGrams(mix, reg.flavor) >= reg.min));
  if (reg && ids.length > 1 && flavorFamilyGrams(mix, "mint") > 6) { score -= 6; notes.push("ミントが強すぎて、他の香りが隠れている"); }
  // 味の傾向（重さ平均）
  const prof = {};
  for (const id of ids) {
    const st = DB.flavorById[id]?.stats || {};
    for (const [k, v] of Object.entries(st)) prof[k] = (prof[k] || 0) + (v * mix[id]) / total;
  }
  const maker = makerMixProfile(cs);
  // 黄金比は減点・課題フレーバーとは別の判定（黄金比でも減点は残る）。点は動かさない
  const golden = recipe && cs.mode !== "tutorial" ? goldenRatioOf(recipe, mix) : null;
  if (golden?.level === "hit") notes.push(`黄金比（${goldenLabel(recipe)}）`);
  return {
    golden: golden?.level || null, goldenShort: golden?.short || null,
    score: clamp(Math.round(score), 25, 100), total, recipe, notes, ngReasons, regOk, profile: prof,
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

export async function stepMix(cs) {
  const owner = state;
  await waitBenchReady(cs, "mix");
  if (state !== owner) throw new DOMException("Mix owner changed", "AbortError");
  const reg = regulationFor(cs);
  const cap = capacity(cs);
  const panel = stepPanel("mix", "フレーバーのミックス", lessonHint(cs, "mix", `${cap}gまで詰められるボウル。${reg ? reg.label + (reg.free ? "。" : "が今日の課題。") : ""}${reg?.exact != null ? `合計${reg.exact}gちょうどで決める` : "合計12g以上で決める"}`));
  const consumes = cs.mode === "tournament";
  const supplyId = reg?.supply || null;
  const supplied = (id) => !!reg && id === supplyId;
  const ids = mixFlavorIds(cs);
  const limit = (id) => cs.staffPractice ? staffStock(state, id) + flavorStock(id) : (consumes && !supplied(id) ? flavorStock(id) : Infinity);
  const practiceFlavor = cs.mode === "rehearsal" && !cs.staffPractice ? state.flags._prep_flavor : null;
  // DAY7は買い出しで案内したミントを合わせる。前日リハーサルでは課題の葉を確保する。
  const sideFlavor = cs.practiceKind === "midcheck" || practiceFlavor === "lemon" ? "mint" : "lemon";
  cs.mix = practiceFlavor && ids.includes(practiceFlavor) ? { [practiceFlavor]: 10, [sideFlavor]: 2 } : {};
  const lcd = el("div.lcd");
  const vessel = el("div.mix-vessel", { dataset: { test: "mix-vessel" } });
  const taste = el("div.mix-taste", { "aria-live": "polite", dataset: { test: "mix-taste" } });
  const regLine = el("div.reg-line");
  const recipeLine = el("div.recipe-line");
  const thermometer = preparationGauge(cs);
  const idealLine = el("span.mix-ideal"), optimalLine = el("span.mix-optimal");
  const temperatureHint = el("small", { text: "上が高温" });
  // #1081 E02: 蒸らし・吸い出しで初めて出る「フレーバーの持ち」を、葉を決めるこの工程でも左の窓で先に見せる。
  // 既存の共有ゲージ（bench.leaf）と flavorMixLife をそのまま表示するだけで、新しい計算はしない。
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
  const singleStyle = cs.mode !== "tutorial" && growthLesson(state,"M-S2") ? el("button.btn.ghost.small", {
    text:"単体で勝負", dataset:{test:"mix-single-style"}, "aria-pressed":String(!!cs.singleStyle),
    onclick:()=>{cs.singleStyle=!cs.singleStyle;SE.select();redraw();},
  }) : null;
  const okBtn = el("button.btn.primary", { disabled: true, dataset: { test: "mix-ok" } }, [el("span.btn-label", { text: "このフレーバーで詰める" })]);
  const totalOf = () => Object.values(cs.mix).reduce((s, g) => s + g, 0);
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

  const redraw = () => {
    const total = totalOf();
    lcd.textContent = `${total.toFixed(1)} g / ${cap} g`;
    lcd.classList.toggle("ok", total >= 12 && total <= cap && (reg?.exact == null || total === reg.exact));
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
    const info = evaluateMix(cs);
    const bands = thermometer.updateBands();
    const expressive = bands.expressionWeight >= .999;
    idealLine.textContent = bands.selected ? expressive ? "おいしい範囲" : "適温の目安" : "未選択";
    optimalLine.textContent = bands.selected ? expressive ? "低め／高め" : "合わせやすい" : "葉を加えると表示";
    temperatureHint.textContent = expressive ? "上が高温／味が変わる" : "上が高温／線は中心";
    const m = info.maker;
    const synergyText = m.makerCount <= 1 ? "単一メーカー" : `${m.makerCount}社ミックス`;
    temperaturePreview.title = `${expressive ? "緑はおいしく作れる範囲。低めと高めで香りが変わる。" : "緑は適温の目安。中央はこの配合で合わせやすい温度。"} 装備×メーカー適温幅 ×${m.totalWidthScale.toFixed(2)}（${synergyText}）`;
    regLine.textContent = reg ? `${info.regOk ? "✓" : "✗"} ${reg.label}` : "";
    regLine.classList.toggle("ok", info.regOk);
    if (reg === REGULATION[2]) {
      const berry = flavorFamilyGrams(cs.mix, reg.flavor);
      regLine.dataset.progress = `合計 ${Number(total.toFixed(1))}/12g　苺 ${Number(berry.toFixed(1))}/${reg.min}g`;
    }
    recipeLine.textContent = info.recipe && state.recipes?.[info.recipe.id] ? `📖 ${info.recipe.name}` : "";
    okBtn.disabled = !(total >= 12 && total <= cap && info.regOk && (!singleStyle || !cs.singleStyle || Object.values(cs.mix).filter(g=>g>0).length===1));
    if(singleStyle)singleStyle.setAttribute("aria-pressed",String(!!cs.singleStyle));
    // フレーバーの持ち（#1081 E02）: 配合で決まる傷みにくさ（flavorMixLife）を一言で。基準1.0との比較だけで、新しい閾値は作らない。
    if (lifePreview) {
      const life = flavorMixLife(cs);
      lifeNote.textContent = total <= 0 ? "葉を選ぶと表示"
        : life > LEAF_DAMAGE.mixLifeDefault ? "この配合は少し長持ち"
        : life < LEAF_DAMAGE.mixLifeDefault ? "この配合は少し早く傷みやすい"
        : "持ちは標準";
    }
    // 比率（#638）: グラムだけでなく、今の割合も見せる（表示のみ・判定には使わない）
    const pct = mixPercents(cs.mix);
    rows.forEach((r) => {
      r.g.textContent = `${cs.mix[r.id] || 0}g`;
      // 「比率」の2字は分けておく（スマホはグラムの下に％だけを出す・css/craft-phone.css）。読み上げ・textContent は今までどおり「比率 25%」
      r.ratio.replaceChildren(...(cs.mix[r.id] ? [el("span.fr-ratio-label", { text: "比率 " }), `${pct[r.id]}%`] : []));
    });
    refreshBench();
  };

  const rows = ids.map((id) => {
    const f = DB.flavorById[id];
    const tags = flavorTags(f), shortTag = tags.split("・")[0];
    const stockTag = shortTag ? ` · ${shortTag}` : "";
    const g = el("span.fr-g", { text: "0g" });
    const ratio = el("small.fr-ratio", { dataset: { test: `mix-ratio-${id}` } });
    const change = (d) => {
      const cur = cs.mix[id] || 0;
      const next = clamp(cur + d, 0, cap);
      if (d > 0 && totalOf() + d > cap) { SE.error(); return; }
      if (d > 0 && cur + d > limit(id)) { SE.error(); toast(`${f?.short_name || f?.name || id}の${consumes ? "持ち込み" : "手持ち"}は残り${limit(id)}gまで`, { kind: "warn" }); return; }
      cs.mix[id] = next;
      // 足す時はボウルが満ちるほど少し高くなる控えめな音（#4841）、減らす時は短いクリック。
      if (d > 0) SE.mixGram(totalOf() / cap);
      else if (d < 0) SE.click();
      redraw();
    };
    const row = el("div.flavor-row", { dataset: { flavor: id } }, [
      el("span.fr-package", [flavorPackageArt(id, 54)]),
      el("div.fr-name", [
        el("button.fr-feature", { type: "button", dataset: { test: `flavor-info-${id}` }, "aria-label": `${f?.short_name || f?.name || id}の特徴を見る`,
          onclick: () => modal({ title: f?.short_name || f?.name || id, className: "flavor-guide-dialog",
            body: el("div.flavor-info-body", [flavorFeatureCard(f, { description: f?.description }),
              el("p.flavor-info-mastery", { text: masteryLabel(state, id, DB.flavorById), dataset: { test: "flavor-info-mastery" } })]),
            options: [{ label: "配合に戻る", primary: true, test: "flavor-info-close" }] }),
        }, [el("b", { text: f?.short_name || f?.name || id })]),
        // 「（支給）」「申請」は分けておく（スマホの1行の補助文では省く・css/craft-phone.css）。文は今までと同じ
        supplied(id) ? el("small.fr-reg", [reg.free ? "持ち込み" : "課題", el("span.fr-reg-supply", { text: reg.free ? "申請" : "（支給）" }), stockTag])
          : consumes ? el("small.fr-stock", { text: `残り${flavorStock(id)}g${stockTag}` })
          : el("small", { text: tags }),
        el("small.fr-mastery", { text: masteryLabel(state, id, DB.flavorById) }),
        cs.staffPractice ? el("small.fr-stock.fr-stock-staff", [`まかない ${staffStock(state, id)}g ／ 私物 ${flavorStock(id)}g`, el("span.fr-reg-supply", { text: "（まかない優先）" })]) : null,
        ratio,
      ]),
      holdRepeat(el("button.fr-btn", { text: "−", "aria-label": `${f?.short_name || f?.name || id}を1g減らす`, dataset: { test: `mix-minus-${id}` }, onclick: () => change(-1) }), () => change(-1)),
      g,
      holdRepeat(el("button.fr-btn", { text: "＋", "aria-label": `${f?.short_name || f?.name || id}を1g足す`, dataset: { test: `mix-plus-${id}` }, onclick: () => change(1) }), () => change(1)),
    ]);
    return { id, g, ratio, row };
  });

  // 洞察の段: 相性のいい組み合わせのヒント（レシピ帳・聞いた話から）。喫茶こはくで思いついた配合は洞察に関係なく出す
  const insightful = canSeeMixHint(step("insight")) || growthFeature(state, "pairing");
  const availableFamilies = new Set(ids.map(familyKeyOf));
  const canMake = (r) => r.flavors.every(f => availableFamilies.has(f));
  const hint = cs.mode !== "tutorial"
    ? DB.recipes.find((r) => canMake(r) && !triedNotedMix(state, r) && cafeNoted(state, r))
      || (insightful ? DB.recipes.find((r) => canMake(r) && (state.flags[`_note_${r.hint_note}`] || r.id === "sumi_basic")) : null)
    : null;
  const recall = cs.mode !== "tutorial" ? growthRecallOptions(state, DB.recipes, DB.flavorById, ids) : [];
  const previous = cs.preparation?.previous;
  const previousGrams = Object.entries(previous?.mix || {});
  const validAmounts = previousGrams.every(([id, grams]) => ids.includes(id) && Number.isInteger(grams) && grams > 0 && grams <= limit(id));
  const previousTotal = validAmounts ? previousGrams.reduce((sum, [, grams]) => sum + grams, 0) : 0;
  const canReuseMix = previousTotal >= 12 && previousTotal <= cap && evaluateMix({ ...cs, mix: previous.mix }).regOk;
  const reuseFoil = usesFoil(cs) && cs.availableHoleTemplateIds?.includes(previous?.foil?.templateId);
  const reuse = canReuseMix ? el("button.btn.ghost.small.mix-reuse", {
    type: "button", text: reuseFoil ? "前回の配合と穴を呼び出す" : "前回の配合を呼び出す",
    dataset: { test: "mix-reuse" }, onclick: () => {
      cs.mix = { ...previous.mix };
      if (previousGrams.length > 1 && cs.singleStyle) cs.singleStyle = false;
      cs.preparation.reuseFoil = reuseFoil;
      SE.select();
      redraw();
    },
  }) : null;
  const waterBand = !cs.waterResult?.drawFeel && Number.isFinite(cs.water) ? waterComfort(cs.water).band : null;
  const waterNote = waterBand ? el("p.mix-water-level", {
    text: "水位 " + { none: "先端に届かず", shallow: "浅め", ideal: "目安内", deep: "深め" }[waterBand],
    role: "status", dataset: { band: waterBand, test: "mix-water-level" },
  }) : null;

  panel.append(el("div.mix", [
    el("div.mix-side", [vessel, taste, lifePreview, recipeLine, waterNote]),
    // ひらめきは葉の組み合わせの助言なので葉の一覧の頭に置き、決定欄に隠れないようにする（#907）。
    // 見出しとまとめて1要素にし、一覧の子の数（行数に応じた配置の切り替え）を変えない。
    el(cs.orderFlavorIds ? "div.mix-list.mix-list-supplied" : "div.mix-list", [el("div.mix-list-head", [reuse, singleStyle,
      recall.length ? el("details.mix-recall", [el("summary", { text: "香りの記憶" }),
        el("div.chips", recall.map(option => el("button.btn.ghost.small", {
          text: option.name, dataset: { test: `mix-recall-${option.id}` }, onclick: () => {
            cs.mix = fitMixToStock(option.mix, ids, limit, cap);
            redraw();
          },
        }))),
      ]) : null,
      el("p.mix-list-caption", { text: cs.orderFlavorIds ? "店の支給葉。サッパリ系から、1gずつ器へ。" : "葉を1gずつ、器へ。" }),
      hint ? el("div.mix-hint", { dataset: { test: "mix-hint" } }, [
        insightful && effectVisible("insight") ? effectBadge("insight", "察") : null,
        el("span", { text: `ひらめき: ${hint.hint_text || hint.idea_hint || hint.memo}` }),
      ]) : null,
    ]), ...rows.map((r) => r.row)]),
    temperaturePreview,
    el("div.mix-footer", [el("div.mix-amount", [lcd, regLine]), okBtn]),
  ]));
  redraw();
  // 共有の葉ゲージを左の窓へ移し、配合中だけ見えるようにする（蒸らし以降は既存どおり元の位置へ戻る）。
  if (lifePreview) { dockBenchLeaf(cs, lifeHost); setBenchLeafVisible(cs, true); }
  if (!await explainStepOnce(cs, "mix", "mix", { hasRegulation: !!reg })) return;
  const confirmedMix = await new Promise((resolve) => {
    okBtn.addEventListener("click", async function confirm() {
      const mix = Object.fromEntries(Object.entries(cs.mix).filter(([, g]) => g > 0));
      if (state === owner && cs.staffPractice) {
        cs.practiceSpent = spendPracticeMix(state, mix);
        if (!cs.practiceSpent) {
          const availableGrams = id => Math.floor(limit(id));
          if (ids.reduce((grams, id) => grams + availableGrams(id), 0) < 12) {
            okBtn.disabled = true;
            await modal({ title: "練習用の葉が足りません", body: "一台分の葉がなくなったため、練習を中止します。",
              options: [{ label: "練習を終える", primary: true }] });
            okBtn.removeEventListener("click", confirm);
            resolve(null);
            return;
          }
          toast("練習用の葉が足りません。残りの葉に合わせて配合を選び直してください", { kind: "warn" });
          cs.mix = fitMixToStock(mix, ids, availableGrams, cap);
          redraw();
          return;
        }
      }
      okBtn.removeEventListener("click", confirm);
      SE.select();
      resolve(mix);
    });
    if (autoSkill()) {
      // 上手=スミさんの基本形（ダブルアップル＋ミント）／下手=規定ぎりぎりの雑な配合
      if (autoSkill() === "good" || cs.mode === "tutorial") {
        const sideFlavor = regulationFor(cs)?.flavor || "mint";
        const mainFlavor = practiceFlavor && ids.includes(practiceFlavor) ? practiceFlavor : "double_apple";
        cs.mix = mainFlavor === sideFlavor ? { [mainFlavor]: 12 } : { [mainFlavor]: 9, [sideFlavor]: 3 };
      }
      else { cs.mix = { double_apple: 5, mint: 7 }; }
      if (reg?.flavor === "strawberry") {
        const doubleAppleGrams = autoSkill() === "good" ? Math.min(12 - reg.min, flavorStock("double_apple")) : 0;
        cs.mix = { [supplyId]: 12 - doubleAppleGrams, ...(doubleAppleGrams ? { double_apple: doubleAppleGrams } : {}) };
      }
      if (reg?.flavor === "lemon") cs.mix = { lemon: 3, double_apple: 9 };
      if (reg?.flavor === "chocolate") cs.mix = { chocolate: 4, double_apple: 8 };
      if (reg?.free && reg.flavor) cs.mix = { [reg.flavor]: 12 }; // 第4章: 方針の葉だけの一台（持ち込み申請分で足りる）
      if (cs.staffPractice || consumes) cs.mix = fitMixToStock(cs.mix, ids, limit, cap, 12);
      if (cs.orderFlavorIds) cs.mix = fitMixToStock({ lemon: 9, mint: 3 }, ids, limit, cap, 12);
      redraw();
      setTimeout(() => okBtn.click(), 60);
    }
  });
  if (state !== owner) throw new DOMException("Mix owner changed", "AbortError");
  if (!confirmedMix) return false;
  cs.mix = confirmedMix;
  if (consumes) for (const [id, g] of Object.entries(cs.mix)) if (!supplied(id)) addFlavorStock(id, -g);
  cs.mixInfo = evaluateMix(cs);
  settleGrowthPhase(state, cs, "mix", cs.mixInfo, cs.mixInfo.golden === "hit");
  refreshBench();
  if (cs.mode !== "tutorial") rememberGrowthMix(state, cs.mix);
  reactAudience(cs, cs.mixInfo.score >= 65 ? "good" : "bad", { force: true });
  const r = cs.mixInfo.recipe;
  markNotedMixTried(state, r);
  // 大会で割合の目安に近い配合を作ったら、その一台をレシピ帳に載せる（HSN10・2026-12-04 オーナー「大会でも近い比率で作ったら開放入れたい」）。
  // 練習・まかない等の店の制作は UXC04 のまま載せない。能力は付けない（大会の制作は能力報酬の対象外）。味覚不調の間は見つけない。
  const tournamentFind = cs.mode === "tournament" && !tasteDistant(state) ? discoverRecipe(state, cs.mix, { via: "tournament" }) : null;
  if (tournamentFind) toast(`📖 レシピ帳に書き加えた「${tournamentFind.name}」`, { kind: "good", se: "page" });
  if (cs.mixInfo.golden === "hit" && !["tutorial", "tournament", "home"].includes(cs.mode)) {
    earnRecipeDiscovery(r.id, { golden: true });
  }
  // 黄金比（#627）: 配合中は出さず、確定したあとだけ知らせる（＋−を押すだけで答えが探せないように）
  if (cs.mixInfo.golden === "hit") toast(`✨ 黄金比！ ${goldenLabel(r)}`, { kind: "good", se: "twinkle" });
  else if (cs.mixInfo.golden === "near") {
    const short = (canSeeGoldenShort(step("insight")) || growthFeature(state, "golden")) && cs.mixInfo.goldenShort;
    toast(short ? `黄金比まで、あと少し。もう少し${leafName(short)}を` : "黄金比まで、あと少し",
      { kind: short && effectVisible("insight") ? "insight-hint" : "" });
  }
  // 配合中の予告には出さず、確定したNG理由をすべて知らせる。
  for (const reason of cs.mixInfo.ngReasons) toast(reason);
  await sleep(200);
}

// ---------------------------------------------------------------- 詰め・配置・蒸らし時間

export async function stepPack(cs) {
  const owner = state;
  await waitBenchReady(cs, "pack");
  if (state !== owner) throw new DOMException("Packing owner changed", "AbortError");
  const lightLesson = lightDrawLesson(cs);
  const panel = stepPanel("pack", "パッキング", lessonHint(cs, "pack", "空気の通り道を作る。詰め方で抜けと熱の入り方が変わる"));
  if (!await explainStepOnce(cs, "pack")) return;
  const illustrated = craftStageEnabled() && !renewalCraft(cs);
  const options = [
    { value: "fluffy", label: "ふんわり", surface: "空気を残す・軽い吸い心地", desc: "温まりやすい・葉が傷みやすい" },
    { value: "normal", label: "ノーマル", surface: "均等にならす・基本", desc: "温まり方・葉の耐久は標準" },
    { value: "firm", label: "デンスパック", surface: "密に詰める・重い吸い心地",
      desc: "温まりにくい・葉が長持ち" },
  ];
  let selected = lightLesson && autoSkill() ? options[0] : options.find(o => o.value === cs.pack) || options[1];
  // 選択肢の副文と下の注記は、スマホでは画面に出さず「?」で読む（#2862・ミニゲーム共通のUI方針）。PCは画面にも残す。
  benchRoot(cs)?.querySelector(".bench-guide-tip > p")?.after(el("div.bench-guide-extra", [
    el("ul", options.map(o => el("li", [el("b", { text: o.label }), el("span", { text: o.surface })]))),
    el("p", { text: "葉の量はそのまま。詰め方を見比べよう" }),
    growthSkill(state, "K18") ? el("p", { text: "デンスパックは中まで熱が届くのに時間がかかる。蒸らしを少し長く取ろう" }) : null,
  ]));
  const vessel = el("div.pack-vessel", { role: "img", dataset: { test: "pack-vessel" } });
  const drawGauge = benchRoot(cs)?.querySelector(".draw-feel-gauge");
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
    type: "button", dataset: { test: `opt-${option.value}`, recommended: String(lightLesson && option.value === "fluffy") },
    onclick: () => { selected = option; SE.select(); draw(); },
  }, [illustrated ? packingMark(option.value) : null, el("b", { text: option.label }), el("small", { text: option.surface })]));
  function draw() {
    if (lesson) {
      confirm.disabled = selected.value !== "fluffy";
      lesson.textContent = confirm.disabled ? "軽めの注文だ。葉に隙間を残す「ふんわり」を選べ"
        : "それだ。ふんわりなら空気が通りやすい";
    }
    vessel.dataset.pack = selected.value;
    vessel.setAttribute("aria-label", `${DB.equipById[cs.equip.bowl]?.name || "ハガル"}：${selected.label}。${selected.surface}`);
    vessel.replaceChildren(packingBowlPreview(cs, selected.value));
    const effect = renewalCraft(cs) ? configEffectLabel("pack", selected.value) : ""; // 完成品への効果の札はリニューアルだけ（CRN16）
    updateDrawGauge(drawGauge, drawResistance(cs), drawResistance({ ...cs, pack: selected.value }));
    caption.replaceChildren(...[el("b", { text: selected.label }), el("p", { text: selected.desc }),
      effect && el("small.pack-effect", { text: `完成品：${effect}`, dataset: { test: "pack-effect" } })].filter(Boolean));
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
  ]));
  draw();
  cs.pack = await new Promise(resolve => {
    confirm.addEventListener("click", () => {
      confirm.disabled = true;
      choices.forEach(button => { button.disabled = true; });
      updateDrawGauge(drawGauge, drawResistance({ ...cs, pack: selected.value }));
      resolve(selected.value);
    }, { once: true });
    if (autoSkill()) setTimeout(() => confirm.click(), 40);
  });
  SE.stamp();
  refreshBench();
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
  const display = el("div.coal-plan-view", { "aria-hidden": "true" });
  const show = value => {
    if (display.dataset.value === value) return;
    display.dataset.value = value;
    display.replaceChildren(coalStoveMark(options.find(option => option.value === value).types));
  };
  show(options[0].value);
  panel.append(display);
  return choose(panel, options.map(option => ({ ...option, mark: coalStoveMark(option.types) })), { onPreview: show });
}

export async function stepPlace(cs) {
  if (!applyCoalTraining(cs, state.flags) && cs.mode !== "home") { useCoalsForTournament(cs); refreshBench(); return; }
  if (cs.mode === "home" && cs.homeCoalTypes?.length) cs.coalTypes = [...cs.homeCoalTypes];
  await waitBenchReady(cs, "place");
  const panel = stepPanel("place", "焼く炭の数", lessonHint(cs, "place", "コンロに載せて焼く炭を選ぶ"));
  if (!await explainStepOnce(cs, "place")) return;
  // 家では開始時に3個を確定消費済み。大会は選んだ数をここで一度だけ確定する。
  const layouts = availableCoalLayouts(["tutorial", "home"].includes(cs.mode) ? {} : state.flags);
  const typesFor = count => cs.mode === "home" && cs.homeCoalTypes?.length
    ? [...cs.homeCoalTypes] : coalTypes({ ...cs, coalTypes: null }, count);
  cs.place = await chooseStove(panel, layouts.map(value => {
    const count = value === "four" ? 4 : 3;
    return { value, types: typesFor(count), label: `${count}個焼く`,
      desc: count === 3 ? "三角に並べる" : "四角に並べる", auto: count === 3,
      badge: count === 4 && renewalCraft(cs) ? configEffectLabel("place", "four") : undefined };
  }));
  cs.coalTypes = typesFor(coalCount(cs));
  // 混ぜ置きはキューブ炭が残っている時（フラット炭は大会なら支給がある）
  if (!["tutorial", "home"].includes(cs.mode) && state.flags[COAL_UNLOCK.mixed] && coalStock("cube_charcoal") > 0) {
    const n = coalCount(cs);
    const mixed = ["cube_charcoal", ...Array(n - 1).fill("flat_charcoal")];
    const combination = await chooseStove(stepPanel("place", "炭の組み合わせ", "フラットとキューブの火力を組み合わせる"), [
      { value: "same", types: cs.coalTypes, label: "同じ炭で揃える", desc: `${n}個とも選んだ炭を使う`, auto: true },
      { value: "mixed", types: mixed, label: "フラット＋キューブ", desc: `キューブ1個とフラット${n - 1}個` },
    ]);
    if (combination === "mixed") cs.coalTypes = mixed;
  }
  useCoalsForTournament(cs);
  refreshBench();
}

export async function stepSteamTime(cs) {
  await waitBenchReady(cs, "timer");
  await runSteamTimer(cs);
}
