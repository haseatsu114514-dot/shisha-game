// 香りの系統と、加熱後に感じる強さを分けるゲーム用モデル。
// 数値は調整値。実物の温度・糖度や、メーカー共通の性質を表すものではない。
import { DB } from "../core/data.js";
import { heatPreference, temperatureBands } from "./temperature-model.js";

const KEYS = ["sweetness", "cooling", "body", "naturalAroma", "confection", "sourness", "spiciness", "floral", "assertiveness"];
const AXES = [
  { key: "sweetness", label: "甘い印象" },
  { key: "cooling", label: "清涼感" },
  { key: "body", label: "煙の量" },
];
const clamp = (n, min = 0, max = 10) => Math.max(min, Math.min(max, Number.isFinite(n) ? n : min));
const stat = (f, key) => clamp(f?.stats?.[key]);
// 味が変わることと、適温の端まで満点になることは別。後者は temperatureBands の range だけ。
const expressionOf = f => ["range", "focused"].includes(f?.thermal_expression?.quality) ? f.thermal_expression : null;

// temperatureBands と同じく最大gで割り、極端な旧データでも有限値を保つ。
function entriesOf(cs, catalog) {
  const entries = Object.entries(cs?.mix ?? {}).filter(([, g]) => Number.isFinite(g) && g > 0);
  const largest = entries.reduce((max, [, g]) => Math.max(max, g), 0);
  const total = entries.reduce((sum, [, g]) => sum + g / largest, 0);
  return entries.map(([id, g]) => ({ id, weight: g / largest / total, flavor: catalog?.[id] }));
}

function baseValues(flavor) {
  const naturalAroma = stat(flavor, "sweet_natural"), confection = stat(flavor, "sweet_confection");
  return {
    // 甘い香りと菓子香を手がかりにする初期推定。品質点には足さない。
    sweetness: Number.isFinite(flavor?.perceived_sweetness)
      ? clamp(flavor.perceived_sweetness) : clamp(naturalAroma * .65 + confection * .45),
    naturalAroma, confection,
    cooling: stat(flavor, "cooling"), body: stat(flavor, "smoke_body"),
    sourness: stat(flavor, "sourness"), spiciness: stat(flavor, "spiciness"),
    floral: stat(flavor, "floral"), assertiveness: stat(flavor, "assertiveness"),
  };
}

function atPosition(flavor, position) {
  const base = baseValues(flavor), expression = expressionOf(flavor);
  if (!expression) return base;
  // 上半分で甘みの山を越えてから刺激が出る葉は、予測でも採る 3/4 点を通す。
  const { low, middle, warm, high } = expression;
  const [from, to, fraction] = position <= .5 ? [low, middle, position * 2]
    : !warm ? [middle, high, (position - .5) * 2]
    : position <= .75 ? [middle, warm, (position - .5) * 4]
    : [warm, high, (position - .75) * 4];
  return Object.fromEntries(KEYS.map(key => {
    const a = Number.isFinite(from?.[key]) ? clamp(from[key]) : base[key];
    const b = Number.isFinite(to?.[key]) ? clamp(to[key]) : base[key];
    return [key, a + (b - a) * fraction];
  }));
}

function strengthLabel(values) {
  const candidates = [
    [values.cooling, "清涼感が主役"], [values.sweetness, "甘い印象が主役"],
    [values.sourness, "酸味くっきり"], [values.spiciness, "スパイスの香り"],
    [values.floral, "花の香り"],
  ].sort((a, b) => b[0] - a[0]);
  return candidates[0][0] >= 4 ? candidates[0][1] : "穏やかな香り";
}

// 半々のときは先に入れた銘柄で決めず、配合全体の印象を返す。
function dominantExpression(entries) {
  return expressionOf(entries.find(entry => entry.weight > .5)?.flavor);
}

function profileLabel(entries, position, values) {
  const expression = dominantExpression(entries);
  if (expression) {
    const label = position < .35 ? expression.low_label
      : position <= .65 ? expression.middle_label
      : expression.warm && position < .875 ? expression.warm_label : expression.high_label;
    if (typeof label === "string" && label.trim()) return label;
  }
  return strengthLabel(values);
}

/** 商品の素材特性。強さは品質の高さではなく、熱による仕上がり予想とも別。 */
export function flavorFeatures(flavor) {
  const tags = [
    [stat(flavor, "sweet_natural") >= 6, "甘い香り"],
    [stat(flavor, "sweet_confection") >= 6, "お菓子感"],
    [stat(flavor, "cooling") >= 6, "清涼"],
    [stat(flavor, "spiciness") >= 5, "スパイス"],
    [stat(flavor, "sourness") >= 6, "酸味"],
    [stat(flavor, "floral") >= 5, "花の香り"],
  ].filter(([show]) => show).map(([, label]) => label).slice(0, 2);
  const heat = heatPreference(flavor?.heat_tolerance);
  const expression = expressionOf(flavor);
  const low = expression?.low_label, high = expression?.high_label;
  const thermalNote = expression?.warm_label
    ? `低め：${low}／やや高め：${expression.warm_label}／上端：${high}`
    : typeof low === "string" && typeof high === "string" ? `帯の低め：${low}／高め：${high}` : "";
  return {
    tags,
    axes: [
      { key: "assertiveness", label: "香りの主張", value: stat(flavor, "assertiveness") },
      { key: "cooling", label: "清涼感", value: stat(flavor, "cooling") },
      { key: "sourness", label: "酸味", value: stat(flavor, "sourness") },
    ],
    heatNote: heat === "高温" ? "熱はしっかりめが目安" : heat === "低温" ? "控えめな熱から合わせる" : "標準の熱から合わせる",
    thermalNote,
  };
}

/**
 * 現在の配合と温度から感じる仕上がりを返す。葉ごとの表情データに熟練度の補正は加えない。
 * 表情データは配合の良好帯内を低め→中央→（やや高め）→上端に補間。未定義の葉は素材推定を維持する。
 * 熱が帯外へ外れたときは表情を外挿せず、香りの出不足・損失として扱う。
 */
export function mixExpression(cs, temp, { catalog = DB.flavorById } = {}) {
  const entries = entriesOf(cs, catalog), bands = temperatureBands(cs, catalog);
  const at = Number.isFinite(temp) ? temp : bands.center;
  const width = bands.ideal[1] - bands.ideal[0];
  const position = clamp((at - bands.ideal[0]) / width, 0, 1);
  const outside = Math.max(0, bands.ideal[0] - at, at - bands.ideal[1]);
  const aromaScale = clamp(1 - outside * 3, 0, 1);
  const values = Object.fromEntries(KEYS.map(key => [key, 0]));
  for (const entry of entries) {
    const leaf = atPosition(entry.flavor, position);
    for (const key of KEYS) values[key] += leaf[key] * entry.weight;
  }
  cs?.leafProperties?.accent(cs.mix, catalog, values, flavor => atPosition(flavor, position));
  // 清涼・酸味・スパイスで甘い印象の目立ち方が変わる。甘い香りの系統値は変えない。
  values.sweetness = clamp(values.sweetness - .08 * values.cooling - .10 * values.sourness - .05 * values.spiciness);
  for (const key of KEYS) values[key] = clamp(values[key] * aromaScale);
  const zone = at < bands.ideal[0] ? "cold" : at > bands.ideal[1] ? "hot"
    : position < .35 ? "low" : position > .65 ? "high" : "middle";
  return {
    values, zone, aromaScale,
    label: !entries.length ? "未選択" : zone === "cold" ? "熱が足りず、香りが弱い"
      : zone === "hot" ? "熱が強く、香りが崩れ気味" : profileLabel(entries, position, values),
    expressive: entries.some(entry => expressionOf(entry.flavor)),
  };
}

/** 予測精度は見積もりの誤差を狭める。適温帯の低め〜高めで生まれる味の幅は残す。 */
export function forecastExpression(cs, { precision = 0, catalog = DB.flavorById } = {}) {
  const entries = entriesOf(cs, catalog);
  const selected = entries.length > 0;
  const bands = temperatureBands(cs, catalog);
  const samples = [0, .25, .5, .75, 1].map(position => mixExpression(cs,
    position === 1 ? bands.ideal[1] : bands.ideal[0] + (bands.ideal[1] - bands.ideal[0]) * position, { catalog }));
  // 「高め」の予告には、上端までに味が切り替わる葉の両方の表情を載せる。
  const highLabel = dominantExpression(entries)?.warm
    ? `${samples.at(-2).label}→${samples.at(-1).label}` : samples.at(-1).label;
  const margin = .25 + 1.25 * (1 - clamp(precision, 0, 1));
  return {
    selected,
    axes: AXES.map(axis => ({
      ...axis,
      low: selected ? Math.floor(clamp(Math.min(...samples.map(s => s.values[axis.key])) - margin) * 10) / 10 : 0,
      high: selected ? Math.ceil(clamp(Math.max(...samples.map(s => s.values[axis.key])) + margin) * 10) / 10 : 0,
    })),
    lowLabel: selected ? samples[0].label : "",
    highLabel: selected ? highLabel : "",
    note: selected ? "適温に仕上げた場合の目安" : "葉を選ぶと仕上がりの目安を表示",
    expressive: samples[0].expressive,
  };
}
