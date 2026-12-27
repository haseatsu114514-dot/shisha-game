import { tournamentFormat } from "./tournament-format.js";
import { rigPerformance } from "./rig-performance.js";
import { equipmentFamilyName } from "./equipment-style.js";
// 葉の情報は熟練度で分かっていく（買ったばかりはざっくり。craft/flavor-knowledge.js・2026-12-04 FMI01〜03）。強さと品質、素材と仕上がりを分ける。
import { drawFeel } from "./draw-feel.js";
import { state } from "../core/state.js";
import { rokuroShape } from "../core/rokuro.js";
import { DB } from "../core/data.js";
import { el, clamp } from "../core/util.js";
import { forecastExpression, mixExpression } from "./flavor-profile.js";
import { flavorKnowledge } from "./flavor-knowledge.js";
import { masteryLevel } from "../core/flavor-mastery.js";
import { compareEquipment, equipSpecOf, flavorThermalGuide } from "./temperature-model.js";
import { coalWarmth } from "./coals.js";

// 店と持ち物の縦シートからは、表示先の部品を作る関数を渡せる。
const defaultElement = el;
const strength = value => value < 3 ? "控えめ" : value < 6 ? "中ほど" : "強め";
const format = value => String(Math.round(clamp(value, 0, 10) * 10) / 10);
/** 葉を、いまの熟練度で分かる分だけ読む。level を渡さなければ今のセーブの熟練度。 */
const knowledgeOf = (flavor, level) => flavorKnowledge(flavor, level ?? masteryLevel(state, flavor?.id, DB.flavorById));

/** 葉の特徴は一本、予想は区間。まだ使い慣れていない葉の特徴は「だいたい」の区間（rough）。数値と文字でも読めるため色に依存しない。 */
export function flavorAxes(axes, { forecast = false, rough = false, el = defaultElement } = {}) {
  const ranged = forecast || rough;
  return el(`div.flavor-axes${ranged ? ".is-forecast" : ""}${rough ? ".is-rough" : ""}`, axes.map(axis => {
    const low = clamp(ranged ? axis.low : axis.value, 0, 10);
    const high = clamp(ranged ? axis.high : axis.value, low, 10);
    const range = ranged ? `${format(low)}〜${format(high)}` : format(high);
    const description = `${axis.label}：${range} / 10${forecast ? "（予想）" : rough ? "（だいたい）" : `・${strength(high)}`}`;
    return el("div.flavor-axis", { dataset: { axis: axis.key } }, [
      el("span.flavor-axis-label", { text: axis.label }),
      el("span.flavor-axis-track", {
        role: "meter", "aria-label": axis.label, "aria-valuemin": 0, "aria-valuemax": 10,
        "aria-valuenow": (low + high) / 2, "aria-valuetext": description,
        style: { "--axis-low": `${low * 10}%`, "--axis-high": `${high * 10}%` },
      }, [el("i", { "aria-hidden": "true" })]),
      el("span.flavor-axis-value", { text: range, "aria-hidden": "true" }),
    ]);
  }));
}

/** 一覧の札に出す特徴（買ったばかりは1つだけ）。 */
export function flavorTags(flavor, level) {
  return knowledgeOf(flavor, level).tags.join("・");
}

/** 予想の区間と区別し、実際に提供した温度から読む一本の棒。品質点にはしない。 */
export function actualExpressionCard(cs, temp) {
  const expression = mixExpression(cs, temp);
  return el("section.flavor-actual", { dataset: { test: "actual-flavor", zone: expression.zone } }, [
    el("b", { text: `今回の仕上がり · ${expression.label}` }),
    cs.waterResult?.drawFeel ? el("span.flavor-guide-caption", { text: `吸い感　${drawFeel(cs)}` }) : null,
    flavorAxes([["sweetness", "甘い印象"], ["cooling", "清涼感"], ["body", "煙の量"]].map(([key, label]) =>
      ({ key, label, value: expression.values[key] }))),
    el("small.flavor-guide-caption", { text: "配合と提供時の温度で感じる強さ（0〜10）。強さと品質は別です。" }),
  ]);
}

/**
 * 葉の特徴の札。熟練度（level・★1〜5）で分かっている分だけ見せる（flavor-knowledge.js）。
 * ★1はざっくり（特徴1つ・強さは3つの幅・熱の合わせ方は分からない）。★が上がるごとに、熱の合わせ方→正確な強さと適温幅→得意な温度帯（耐熱・温度で変わる表情）→葉の持ち。
 */
export function flavorFeatureCard(flavor, { description = "", makerLabel = "", level, el = defaultElement } = {}) {
  const know = knowledgeOf(flavor, level), thermal = flavorThermalGuide(flavor);
  const effect = know.level > 1
    ? `この葉だけで作ると、香りと大会での評価が${know.level >= 4 ? "大きく" : "少し"}上がる`
    : "使い慣れると、香りと大会での評価が上がる";
  return el("section.flavor-feature-card", { dataset: { test: "flavor-feature-card", level: String(know.level) } }, [
    el("p.flavor-guide-stage", { dataset: { test: "flavor-stage" }, text: know.stage }),
    know.tags.length ? el("div.flavor-guide-tags", know.tags.map(text => el("span", { text }))) : null,
    flavorAxes(know.axes, { rough: know.rough, el }),
    el("p.flavor-guide-note", { dataset: { test: "flavor-heat-note" }, text: know.heatNote || "熱の合わせ方は、まだ分からない。使って確かめよう" }),
    know.tempBand ? el("p.flavor-guide-note", { dataset: { test: "flavor-temp-band" }, text: know.tempBand }) : null,
    know.thermalNote ? el("p.flavor-guide-note", { dataset: { test: "flavor-thermal-note" }, text: know.thermalNote }) : null,
    know.bandHint ? el("p.flavor-guide-note", { dataset: { test: "flavor-band-hint" }, text: know.bandHint }) : null,
    el("small.flavor-guide-caption", { text: know.rough
      ? "葉の特徴。使い慣れていないので強さはだいたい。品質点ではありません。"
      : "葉の特徴。棒は強さの目安で、品質点ではありません。" }),
    el("p.flavor-guide-next", { dataset: { test: "flavor-next" }, text: know.next
      ? `熟練度★${know.next.level}で：${know.next.text}が分かる`
      : "この葉のことは、ひととおり分かった" }),
    el("details.flavor-guide-more", [
      el("summary", { text: "香り・メーカーの特徴" }),
      description ? el("p", { text: description }) : null,
      el("p", { text: "甘い香り・お菓子感は香りの系統。感じる甘さは配合と加熱で変わります。" }),
      thermal ? el("p", { dataset: { test: "shop-flavor-guide" }, text: `${makerLabel || thermal.makerLabel} ／ 適温幅：${know.width || "熟練度★3で分かる"}` }) : null,
      know.trait ? el("p", { text: know.trait }) : null,
      know.life ? el("p", { dataset: { test: "flavor-life" }, text: `葉の持ち：${know.life}` }) : null,
      el("p", { dataset: { test: "flavor-effect" }, text: effect }),
    ]),
  ]);
}

export function mixForecastCard(cs, { precision = 0, mastery, aroma } = {}) {
  const forecast = forecastExpression(cs, { precision });
  // 配合の加重平均は表示時だけ切り捨て、次の段階やMAXを先取りしない。
  // 全葉MAXの平均が5未満になるような、整数境界の浮動小数誤差だけを補う。
  const level = mastery ? Math.floor(clamp(mastery.level + Number.EPSILON * 5, 1, 5)) : 1;
  const stars = `${"★".repeat(level)}${"☆".repeat(5 - level)}${level === 5 ? " MAX" : ""}`;
  const contest = !mastery?.bonus ? "大会の評価はそのまま"
    : level >= 4 ? "大会の評価が大きく上昇" : "大会の評価が少し上昇";
  const title = el("b", { text: aroma?.headline || "仕上がりの目安" });
  if (!forecast.selected) return el("div.flavor-forecast", [title,
    el("p.flavor-guide-note", { text: "葉を足すと、仕上がりの予想を表示します。" })]);
  const rangeLabel = precision < .35 ? "広い" : precision < .7 ? "ほどほど" : "絞れる";
  const content = [
    // 文は「仕上がりの目安 · 予想幅：○○」のまま。見出しと予想幅を分けておく（スマホの小さな札では見出しを頭に、予想幅を棒の下へ置く・css/craft-phone.css）
    el("small.flavor-guide-caption", [el("span.forecast-caption-title", { text: "仕上がりの目安" }), el("span.forecast-caption-sep", { text: " · " }), el("span.forecast-caption-range", { text: `予想幅：${rangeLabel}` })]),
    flavorAxes(forecast.axes, { forecast: true }),
    forecast.expressive ? el("div.flavor-heat-choices", [
      el("span", [el("b", { text: "低め" }), ` ${forecast.lowLabel}`]),
      el("span", [el("b", { text: "高め" }), ` ${forecast.highLabel}`]),
    ]) : null,
    el("details.flavor-guide-more", [
      el("summary", { dataset: { test: "mix-mastery-summary" }, text: mastery
        ? `熟練 ${stars} · ${cs.mode === "tournament" ? contest : "香りと予想に効く"}`
        : "予想の読み方" }),
      aroma?.detail ? el("p", { text: aroma.detail }) : null,
      el("p", { text: `${forecast.note}。実際の仕上がりは加熱で変わります。` }),
      el("p", { text: "棒が長いほど強い傾向（品質ではありません）。使い慣れた葉ほど予想幅が絞れます。" }),
      mastery ? el("p", { text: "熟練は使った量の比率で、香りの再現・予測・大会での評価に効きます。使い込んだ葉ほど、特徴も詳しく分かります。" }) : null,
    ]),
  ];
  return el("div.flavor-forecast", { dataset: { test: "mix-forecast", precision: format(precision), expressive: String(forecast.expressive) } },
    [title, ...content]);
}

// 文言は現行の計算に効く性能に限る。HMDの未接続の温まり方・蓄熱は説明しない。
const ROKURO_USE = {
  tsutsu: ["深い筒に熱がこもり、適温の幅は狭め", "蒸らしで早く温まり、冷めにくい"],
  wan: ["適温の幅はやや狭め", "示温釉の色がいちばん読みやすい"],
  hira: ["浅く口が開き、適温の幅はふつう", "ひと口で熱が大きく動き、すぐ冷める"],
};
const EQUIPMENT_USE = {
  silicone_bowl: ["熱が穏やかに入る基本の器", "高温向きの葉は長めに蒸らそう"],
  hagal_80beat: ["適温の幅が広く、熱が入りやすい", "多く詰めるほど蒸らしは長め"],
  nightside_premier_hagal: ["温度を合わせやすい器", "多く詰めるほど蒸らしは長め"],
  suyaki_hagal: ["じっくり温めると熱が長持ち", "適温幅は狭め。温度合わせが要る"],
  lotos_hagal: ["全サイズ対応の基本HMD", "熱の合わせ方を覚える基準に"],
  tanukish_lid: ["適温幅が広く、温度を合わせやすい", "通常容量20gのストレートハガルには装着できない"],
  winkwink_hagal: ["大きい器にも対応。適温幅が広め", "容量はハガル側で決まる"],
  amaburst_hms: ["全サイズ対応。繊細な温度合わせに", "適温幅が狭いので温度を見よう"],
  flat_charcoal: ["低めの熱へ細かく合わせやすい", "大容量・デンスは立ち上げ長め"],
  cube_charcoal: ["大容量・デンスにも熱を入れやすい", "温度の上がりすぎに注意"],
  kumogama_phunnel: ["適温幅がやや広い器", "多く詰めるほど蒸らしは長め"],
  lotos_plus: ["アルミ不要の全サイズ対応。熱が安定しやすい", "適温幅はタヌキッシュリッドより狭い"],
  frost_silicone: ["調整中の温度のぶれを30%抑える", "フォースフェクタとフワリの低温向きの葉は適温の低めを狙おう"],
  amber_amaburst: ["高火力で適温幅は標準。熱安定+2", "一口で熱が入りやすいので吸いすぎに注意"],
  flare_amaburst: ["高火力で炭交換が25%短い。熱安定+3", "一口の温度上昇が大きいので過熱に注意"],
  moon_phunnel: ["適温幅が15%広く冷めにくい", "最初の調整で提供時の適温に寄せると香りが残る"],
  celestial_phunnel: ["適温幅が18%広く月白より冷めにくい", "最初の調整で提供時の適温に寄せると香りが残る"],
  crown_lid: ["全サイズ対応。適温幅+12%・熱安定+6", "熱が長持ちするので炭の足しすぎに注意"],
  obsidian_straight: ["冷めにくく調整中のぶれを25%抑える", "小型のタヌキッシュリッドは使えない"],
  aurora_lotos: ["一口が穏やかでぶれが少ない。熱安定+8", "温度を大きく上げる時は早めに動こう"],
  dr_kemuri_proto_hmd: ["全サイズ対応。適温幅がやや広く、葉が傷んでも帯が狭まりにくい", "店では売っていない博士の試作品"],
  dense_flat_charcoal: ["フラット炭より熱が長持ちし、短い蒸らしでも温まる", "炭を選べるのはキューブ炭を覚えてから"],
  dense_cube_charcoal: ["キューブ炭より熱が長持ちし、短い蒸らしでも温まる", "温度の上がりすぎに注意"],
};

export function equipmentUse(item, cs) {
  if (item?.type === "homeware" && Number.isFinite(item.home_xp)) {
    return { use: `家シーシャ1回で熟練度の経験値${item.home_xp}`, caution: rigPerformance(item.id).hint };
  }
  const [use, caution] = ROKURO_USE[rokuroShape(item?.id)] || EQUIPMENT_USE[item?.base || item?.id] || (String(item?.id || "").startsWith("suyaki_")
    ? ["使い込んだ香りを活かす", "葉の系統を合わせ、温度は丁寧に"]
    : [item?.description || "", ""]);
  if (item?.type === "bowl") {
    const format = tournamentFormat(cs);
    const grams = format ? `大会規定${format.grams}g` : `通常最大${item.capacity}g`;
    return { use: `${grams}。${use}`, caution };
  }
  return { use, caution };
}

export function equipmentGuide(item, currentId, pieces, el = defaultElement, cs) {
  const guide = equipmentUse(item, cs), comparison = compareEquipment(item.id, currentId, pieces);
  const target = equipSpecOf(item.id, pieces), current = equipSpecOf(currentId, pieces) || target;
  const rows = comparison ? [comparison.rows[0]] : [];
  const family = equipmentFamilyName(item);
  if (target?.type === "bowl") {
    const format = tournamentFormat(cs);
    if (format) {
      rows.push({ label: "大会規定", value: `どの器でも${format.grams}g。審査は${format.minutes}分` });
    } else {
      rows.push({ label: "通常容量", value: `${current.capacity}g → ${target.capacity}g。葉を増やす時は蒸らしも長めに` });
      if (!rokuroShape(item.id) && target.capacity > 12) rows.push({ label: "満量時の補正", value: `${target.hold}（12g比）` });
    }
  }
  if (target?.type === "hms") rows.push(
    { label: "熱の安定", value: `仕上がり補正 +${current.stabilityBonus} → +${target.stabilityBonus}` },
    { label: "対応する器", value: target.fitNote });
  if (target?.type === "bowl" || target?.type === "hms") {
    // 組み合わせの相性や葉量が乗る前の、機材単体の差。
    for (const [key, label] of [
      ["steamRate", "蒸らしの火力"], ["pullRate", "上げ吸いの反応"], ["coolingRate", "提供後の冷え方"],
      ["wobbleRate", "調整中のぶれ"], ["exchangeTime", "炭の交換時間"],
    ]) {
      const before = current[key] ?? 1, after = target[key] ?? 1;
      if (before !== after) rows.push({ label, value: `×${before.toFixed(2)} → ×${after.toFixed(2)}` });
    }
  }
  if (target?.type === "charcoal") {
    const heat = id => coalWarmth({ equip: { charcoal: id }, place: "triangle" });
    const before = heat(current.id), after = heat(target.id);
    rows.push({ label: "3個の加熱", value: `×${before.power.toFixed(2)} → ×${after.power.toFixed(2)}` },
      { label: "上げ吸いの反応", value: `×${before.pullResponse.toFixed(2)} → ×${after.pullResponse.toFixed(2)}。大きいほど1口で熱が入る` });
    // PRO（COAL02）: 蒸らしの温まりやすさと、提供後の冷え方（小さいほど熱が長持ち）
    if (before.steamFactor !== after.steamFactor || before.coolFactor !== after.coolFactor) rows.push(
      { label: "蒸らしの温まり", value: `×${before.steamFactor.toFixed(2)} → ×${after.steamFactor.toFixed(2)}。大きいほど短い蒸らしで温まる` },
      { label: "提供後の冷え方", value: `×${before.coolFactor.toFixed(2)} → ×${after.coolFactor.toFixed(2)}。小さいほど熱が長持ち` });
  }
  return el("div.equipment-guide", [
    family ? el("span.equipment-family", { text: family === "ファンネル" ? "ファンネル（中央に穴が1つ）" : family, dataset: { family: item.family } }) : null,
    el("p", [el("b", { text: item.type === "homeware" ? "家での効果 " : "得意 " }), guide.use]),
    guide.caution ? el("p", [el("b", { text: item.type === "homeware" ? "制作中の効果 " : "注意 " }), guide.caution]) : null,
    comparison ? el("details.flavor-guide-more", [
      el("summary", { text: "装備との詳しい比較" }),
      el("dl.equipment-guide-rows", { dataset: { test: "shop-equip-compare" } }, rows.flatMap(row => [
        el("dt", { text: row.label }), el("dd", { text: row.value }),
      ])),
    ]) : null,
  ]);
}
