import { growthEnabled } from "../core/growth-mode.js";
import { naruFinishGuide, naruFinishRange, inNaruFinishRange } from "../core/naru-finish.js";
import { attackRange, inAttackRange } from "./attack-band.js";
// 蒸らし・吸い出し・熱管理で同じ温度の目盛り・適温帯を使う。
// 管は一本のグラデーション（クリーム→黄→適温のミント→橙→赤→深紅）。薄い横目盛りを重ね、現在地より上だけ少し暗くする。
// 文字の目盛りは置かず、管の中の印で示す。低め・高めを作り分ける配合では、中央だけを虹で強調しない。
// 一番上の焦げる帯に炎、熱管理の冷え切り帯に雪の結晶（TH32〜TH35）。
import { rokuroArt, rokuroFamily, rokuroShape } from "../core/rokuro.js";
import { el } from "../core/util.js";
import { setAttr, setData, setFlag } from "../core/dom-write.js";
import { DANGER_TEMP, IDEAL, temperatureBands, isIdealTemperature, isRainbowTemperature, nearRainbowSide, visualTemperature } from "./temperature-model.js";
import { DB, makingUrl } from "../core/data.js";
import { artImg } from "./art.js";
import { glazeImage } from "../core/making-art.js";

const FLAME = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8.2 1c.6 2.6 3.8 4.1 3.8 7.6A4 4 0 0 1 4 8.9c0-1.7.8-2.9 1.9-3.8-.1 1.6.6 2.6 1.6 2.8C7 6 7.3 3.3 8.2 1Z"/></svg>`;
const SNOW = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5v13M2.4 4.75l11.2 6.5M2.4 11.25l11.2-6.5M6.3 2.6 8 4.2l1.7-1.6M6.3 13.4 8 11.8l1.7 1.6" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const POINTER = `<svg viewBox="0 0 30 30"><path d="M2.5 15 27 3.5 21.5 15 27 26.5Z" stroke="#120a10" stroke-width="3" stroke-linejoin="round"/></svg>`;
const pct = (f) => `${f * 100}%`;
const fullExpression = bands => (bands.expressionWeight || 0) >= .999;
const bandDescription = (bands, platinum = true) => "配合の温度帯。緑は適温、"
  + (platinum ? "白金は虹に近い適温、" : "") + "虹は最適温"
  + (fullExpression(bands) ? "。低めと高めで香りが変わる" : "");
// 同じ位置に2色置いて、緑が適温の境界を越えてにじまないようにする。
const SCALE_COLORS = [[0, "#fff4d2"], [.13, "#ffedb0"], [.26, "#ffe270"], [.37, "#ffd12a"], [.40, "#f6d559"],
  [IDEAL[0], "#ecc461"], [IDEAL[0], "#67d2a3"], [.44, "#4fcf98"], [.54, "#74e0b0"], [.64, "#4fcf98"],
  [IDEAL[1], "#79d9a9"], [IDEAL[1], "#efa15d"], [.71, "#ffb247"], [.76, "#ff8a2a"],
  [.83, "#ff3f17"], [.89, "#eb210d"], [.94, "#b0140a"], [1, "#650609"]];

export const THERMO_RAINBOW_FILL = "linear-gradient(90deg, #ff6c85, #ffb554, #ffef72, #71ffc6, #69dfff, #a59bff, #e89bf4)";
export function thermoPlatinumMark(side) {
  const direction = side === "low" ? "to top" : "to bottom";
  const spectrum = el("i", { style: { position: "absolute", inset: "0", background: THERMO_RAINBOW_FILL,
    maskImage: `linear-gradient(${direction}, transparent 60%, #0005 85%, black)`, filter: "brightness(1.07)" } });
  return el("i.thermo-platinum", { hidden: true, "aria-hidden": "true", dataset: { side },
    style: { position: "absolute", left: "0", right: "0", zIndex: 5, pointerEvents: "none",
      background: `linear-gradient(${direction}, transparent, #c9aa72d9 32%, #f4e0b7 70%, #f4e0b7)` } }, [spectrum]);
}

export function buildThermometer({ cs, compact = false, bandPreview = false, unsteady = false, finishGuide = false, attackGuide = false, coldLimit = null, height = 440, width = 76 } = {}) {
  let bands;
  const mark = el("i.thermo-mark"), dim = el("i.thermo-dim");
  const platinumLow = thermoPlatinumMark("low"), platinumHigh = thermoPlatinumMark("high");
  // 管の外から今の温度を指す、目立つ矢印（TH30）。黒い縁取りで金枠・背景に埋もれさせない（TH85）。
  const pointer = el("i.thermo-pointer", { "aria-hidden": "true", dataset: { test: "thermo-pointer" }, html: POINTER });
  const projected = el("i.thermo-projected", { hidden: true, "aria-hidden": "true" });
  const range = el("i.thermo-range", { hidden: true, "aria-hidden": "true", dataset: { test: "steam-forecast-range" } });
  const rangeNote = el("span.thermo-range-note", { hidden: true, text: "目安", "aria-hidden": "true" });
  const finishMark = el("i.thermo-naru-finish", { hidden: true, "aria-hidden": "true", title: "焼き際の目安",
    dataset: { test: "naru-finish-range" }, style: { position: "absolute", left: "0", right: "0", boxSizing: "border-box",
      boxShadow: "inset 0 1px #8a4500, inset 0 -1px #8a4500", background: "#ffd16699", pointerEvents: "none", zIndex: "3" } });
  // 第1章桜井式の「攻めの帯」。
  const attackMark = attackGuide ? el("i.thermo-attack", { title: "攻めの帯：ここで終えると審査が伸びる。上を越えると味が崩れる",
    "aria-hidden": "true", dataset: { test: "attack-band" }, style: { position: "absolute", left: "0", right: "0", boxSizing: "border-box",
      // 虹（.thermo-optimal・z-index 5）が適温帯いっぱいに広がる配合でも隠れないよう、虹より上に重ねる。
      background: "repeating-linear-gradient(135deg, #ff2d9bdd 0 5px, #ff2d9b55 5px 10px)",
      boxShadow: "inset 0 3px #b0105c, inset 0 -2px #b0105c, 0 0 8px #ff2d9b99", pointerEvents: "none", zIndex: "6" } }) : null;
  const attackNote = attackGuide ? el("span.thermo-range-note.thermo-attack-note", { text: "攻め", "aria-hidden": "true",
    dataset: { test: "attack-band-note" }, style: { color: "#c2186b", fontWeight: "800" } }) : null;
  const projectedLabel = el("span.thermo-projected-label", { hidden: true, text: "点線：止めたらここ", dataset: { test: "pull-projection" } });
  const tube = el("div.thermo-tube", [
    el("div.thermo-scale"),
    el("div.thermo-heat"),
    dim,
    el("div.thermo-danger", { style: { bottom: pct(DANGER_TEMP) }, title: "焦げる", dataset: { test: "thermo-danger" } }, [el("i.thermo-icon.flame", { html: FLAME })]),
    coldLimit ? el("div.thermo-cold", { style: { height: pct(coldLimit) }, title: "冷え切り", dataset: { test: "thermo-cold" } }, [el("i.thermo-icon.snow", { html: SNOW })]) : null,
    el("div.thermo-zone", { title: "適温" }),
    platinumLow, platinumHigh,
    el("div.thermo-optimal", { title: "最適温", style: { background: THERMO_RAINBOW_FILL, maskImage: "none" },
      dataset: { test: bandPreview ? "mix-optimal" : compact ? "steam-optimal" : "pull-optimal" } }),
    projected, range, finishMark, attackMark, mark,
  ]);
  const framed = !!makingUrl("ui_temperature_frame.png");
  const frameWidth = width;
  const skin = framed ? artImg("ui_temperature_frame.png", frameWidth, "thermo-skin", { h: height }) : null;
  const frameBox = DB.manifest.makingBox?.["ui_temperature_frame.png"];
  if (skin && frameBox) {
    // 同じbboxの切り取りを比率で指定し、管の長さが変わっても枠を追従させる。
    const [l, t, r, b] = frameBox, w = r - l, h = b - t;
    Object.assign(skin.style, { height: "100%", backgroundSize: `${100 / w}% ${100 / h}%`,
      backgroundPosition: `${w < 1 ? l / (1 - w) * 100 : 0}% ${h < 1 ? t / (1 - h) * 100 : 0}%` });
  }
  const housing = framed ? el("div.thermo-housing", { style: { "--thermo-width": `${frameWidth}px` } }, [
    tube, skin,
  ]) : tube;
  const root = el(`div.thermo${compact ? ".steam-temperature" : ""}${bandPreview ? ".mix-temperature" : ""}${unsteady ? ".unsteady" : ""}`, {
    role: bandPreview ? "img" : "meter", "aria-label": bandPreview ? "配合の温度帯" : "煙の温度",
    "aria-valuemin": bandPreview ? null : "0", "aria-valuemax": bandPreview ? null : "1", dataset: { test: bandPreview ? "mix-temperature" : compact ? "steam-temperature" : "pull-temperature" },
    style: { "--thermo-inset": framed ? "10%" : "0%", "--thermo-span": framed ? `${frameWidth}px` : "44px" },
  }, [
    housing,
    pointer,
    projectedLabel,
    rangeNote,
    attackNote,
  ]);
  const bowl = cs?.equip?.bowl;
  const shape = rokuroShape(bowl), family = rokuroFamily(bowl);
  const art = !bandPreview && rokuroArt(shape, family);
  const glaze = art ? el("span.rokuro-glaze", { title: "示温釉", dataset: { shape, family }, style: { display: "block", overflow: "hidden" } }, [
    el("img", { ...glazeImage(art.cool), alt: "示温釉の器" }),
    el("img", { ...glazeImage(art.hot), alt: "" }),
  ]) : null;
  if (glaze) root.append(glaze);
  const zone = tube.querySelector(".thermo-zone"), optimal = tube.querySelector(".thermo-optimal"), heat = tube.querySelector(".thermo-heat");
  // 加熱前は針を管の下端に駐める。計測・予測を開始したことにはしない。
  if (bandPreview) {
    pointer.style.animation = "none"; // 加熱前はライブ表示の脈動も止め、針を枠内の下端に置く。
    pointer.style.bottom = "calc(var(--thermo-inset) - 15px)";
    mark.style.bottom = "0%";
    dim.hidden = true;
  }
  // 焼き際の目安は、目安が変わった時だけ書き直す（毎フレーム呼ばれるため）。
  let finishKey = "";
  const updateBands = () => {
    const next = temperatureBands(cs);
    const target = growthEnabled() && finishGuide && !compact && !bandPreview && naruFinishGuide(cs) ? naruFinishRange(next) : null;
    const nextFinishKey = target ? JSON.stringify(target) : "";
    if (nextFinishKey !== finishKey) {
      finishKey = nextFinishKey;
      finishMark.hidden = !target;
      if (target) {
        finishMark.style.bottom = pct(target.low); finishMark.style.height = pct(target.high - target.low);
        Object.assign(finishMark.dataset, target);
        root.setAttribute("aria-description", "琥珀色の細い帯は焼き際の目安。合わせて提供すると総合評価が少し上がる");
      } else {
        delete finishMark.dataset.low; delete finishMark.dataset.high; root.removeAttribute("aria-description");
      }
    }
    if (bands === next) return bands;
    bands = next;
    const attack = attackMark ? attackRange(bands) : null;
    if (attackMark) {
      attackMark.hidden = attackNote.hidden = !attack;
      if (attack) {
        attackMark.style.bottom = pct(attack.low); attackMark.style.height = pct(attack.high - attack.low);
        Object.assign(attackMark.dataset, { low: attack.low, high: attack.high });
        attackNote.style.bottom = `calc(var(--thermo-inset) + ${(attack.low + attack.high) / 2} * (100% - 2 * var(--thermo-inset)) - 9px)`;
      }
    }
    const expressive = fullExpression(bands);
    zone.style.bottom = pct(bands.ideal[0]); zone.style.height = pct(bands.ideal[1] - bands.ideal[0]);
    zone.title = expressive ? "おいしく作れる範囲" : "適温の目安";
    // 虹はどの配合でも出す（作り分ける葉が多いほど広い）。
    optimal.style.bottom = pct(bands.rainbow[0]); optimal.style.height = pct(bands.rainbow[1] - bands.rainbow[0]);
    for (const [node, low, high] of [[platinumLow, bands.nearRainbow[0], bands.rainbow[0]], [platinumHigh, bands.rainbow[1], bands.nearRainbow[1]]]) {
      node.hidden = bandPreview && !bands.selected;
      node.style.bottom = pct(low); node.style.height = pct(high - low);
    }
    heat.style.bottom = pct(bands.ideal[1]);
    root.style.setProperty("--thermo-gradient", `linear-gradient(0deg, ${SCALE_COLORS.map(([at, color]) => `${color} ${pct(visualTemperature(at, bands))}`).join(", ")})`);
    Object.assign(root.dataset, { tolerance: bands.t, idealLow: bands.ideal[0], idealHigh: bands.ideal[1], optimalLow: bands.optimal[0], optimalHigh: bands.optimal[1], rainbowLow: bands.rainbow[0], rainbowHigh: bands.rainbow[1], expressionMode: expressive ? "broad" : "focused" });
    Object.assign(root.dataset, { platinumLow: bands.nearRainbow[0], platinumHigh: bands.nearRainbow[1] });
    if (bandPreview) root.setAttribute("aria-label", bandDescription(bands));
    return bands;
  };
  updateBands();
  let last = 0, shown = null, previewPosition;
  return { root, updateBands, update(temp) {
    updateBands();
    last = temp;
    // 温度・帯・焼き際の目安が前回の表示と同じなら、書き直す物が無い（吸い出しの針が動く間など）。
    if (shown && shown.temp === temp && shown.bands === bands && shown.finishKey === finishKey) return;
    shown = { temp, bands, finishKey };
    if (glaze) glaze.style.setProperty("--glaze-heat", Math.max(0, Math.min(1, (temp - .25) / .55)).toFixed(2));
    mark.style.bottom = pct(temp);
    dim.style.bottom = pct(temp);
    pointer.style.bottom = `calc(var(--thermo-inset) + ${temp} * (100% - 2 * var(--thermo-inset)) - 15px)`;
    root.classList.toggle("ok", isIdealTemperature(temp, bands));
    if (attackMark) root.classList.toggle("attack", inAttackRange(temp, attackRange(bands)));
    root.classList.toggle("optimal", isRainbowTemperature(temp, bands));
    root.classList.toggle("danger", temp >= DANGER_TEMP);
    root.classList.toggle("hot", temp > bands.ideal[1] && temp < DANGER_TEMP);
    root.classList.toggle("cool", temp < bands.ideal[0]);
    root.classList.toggle("freezing", !!coldLimit && temp <= coldLimit + 0.06);
    const finishTarget = !finishMark.hidden ? { low: Number(finishMark.dataset.low), high: Number(finishMark.dataset.high) } : null;
    setData(root, "naruFinish", inNaruFinishRange(temp, finishTarget));
    const near = nearRainbowSide(temp, bands);
    setData(root, "platinum", near);
    setAttr(root, "aria-valuenow", String(temp));
    setAttr(root, "aria-valuetext", temp >= DANGER_TEMP ? "焦げる寸前" : temp > bands.ideal[1] ? "熱い"
      : isRainbowTemperature(temp, bands) ? "最適温" : near ? `虹に近い（${near === "low" ? "低め" : "高め"}）`
        : isIdealTemperature(temp, bands) ? "適温" : "ぬるい");
  },
  /** 吸った直後、今の温度の横に ▲／＝／▼ の印を浮かべる（判定の文字の代わり TH36）。 */
  pop(text, dir = "keep") {
    const p = el(`i.thermo-pop.${dir}`, { text, "aria-hidden": "true", style: { bottom: `calc(var(--thermo-inset) + ${last} * (100% - 2 * var(--thermo-inset)))` } });
    root.append(p);
    setTimeout(() => p.remove(), 900);
  }, range(bounds) {
    range.hidden = rangeNote.hidden = !bounds;
    if (!bounds) { delete root.dataset.forecast; return; }
    root.dataset.forecast = "true";
    range.dataset.low = String(bounds.low); range.dataset.high = String(bounds.high);
    range.style.bottom = pct(bounds.low);
    range.style.height = pct(bounds.high - bounds.low);
    rangeNote.style.bottom = `calc(var(--thermo-inset) + ${(bounds.low + bounds.high) / 2} * (100% - 2 * var(--thermo-inset)) - 9px)`;
  }, preview(temp, label = "点線：止めたらここ", word = "") {
    const hidden = compact || temp == null;
    setFlag(projected, "hidden", hidden); setFlag(projectedLabel, "hidden", hidden);
    if (temp == null) return;
    if (projectedLabel.textContent !== label) projectedLabel.textContent = label;
    // 行き先の温度の言葉（調整の炭替えで「適温・高」など。今の温度のままなら空）。縦画面の温度計が札に出す
    setData(projectedLabel, "word", word);
    // 点線の位置は 0.5% 刻み。行き先の判定には呼び出し側で元の温度を使う。
    const position = Math.round(temp * 200);
    if (previewPosition === position) return;
    previewPosition = position;
    projected.style.bottom = `${position / 2}%`;
    setData(projectedLabel, "temperature", (position / 200).toFixed(4));
  } };
}


/** 配合中は現在温度を持たない。左プレビューは共通の縦管、既存の横ゲージも維持する。 */
export function buildMixTemperatureGauge(cs, { vertical = false } = {}) {
  if (vertical) {
    const meter = buildThermometer({ cs, bandPreview: true, height: 360, width: 64 });
    return { root: meter.root, updateBands() {
      meter.updateBands();
      const bands = temperatureBands(cs);
      meter.root.dataset.selected = String(bands.selected);
      for (const node of meter.root.querySelectorAll(".thermo-zone, .thermo-danger, .thermo-heat")) node.hidden = !bands.selected;
      meter.root.querySelector(".thermo-optimal").hidden = !bands.selected;
      meter.root.setAttribute("aria-label", bands.selected
        ? bandDescription(bands) + "。加熱前"
        : "加熱前。フレーバー未選択。葉を加えると合成温度帯を表示");
      return bands;
    } };
  }
  const ideal = el("i.mix-thermal-ideal", { title: "適温" });
  const optimal = el("i.mix-thermal-optimal", { title: "最適温" });
  const center = el("i.mix-thermal-center", { title: "適温中心" });
  const scale = el("div.mix-thermal-scale", { "aria-hidden": "true" }, [ideal, optimal, center]);
  const root = el("div.mix-temperature", { role: "img", dataset: { test: "mix-temperature" } }, [scale]);
  return { root, updateBands() {
    const bands = temperatureBands(cs);
    root.dataset.selected = String(bands.selected);
    Object.assign(root.dataset, { tolerance: bands.t, idealLow: bands.ideal[0], idealHigh: bands.ideal[1],
      optimalLow: bands.optimal[0], optimalHigh: bands.optimal[1], center: bands.center,
      expressionMode: fullExpression(bands) ? "broad" : "focused" });
    for (const [node, range] of [[ideal, bands.ideal], [optimal, bands.rainbow]]) {
      node.hidden = !bands.selected;
      node.style.left = pct(range[0]); node.style.width = pct(range[1] - range[0]);
    }
    ideal.title = fullExpression(bands) ? "おいしく作れる範囲" : "適温の目安";
    optimal.hidden = !bands.selected;
    center.hidden = !bands.selected || fullExpression(bands);
    center.style.left = pct(bands.center);
    scale.style.background = bands.selected
      ? `linear-gradient(90deg, ${SCALE_COLORS.map(([at, color]) => `${color} ${pct(visualTemperature(at, bands))}`).join(", ")})` : "";
    root.setAttribute("aria-label", bands.selected
      ? bandDescription(bands, false)
      : "フレーバー未選択。葉を加えると合成温度帯を表示");
    return bands;
  } };
}
