// 縦画面の作る場面: 温度の見せ方（2026-12-13 オーナー決定で管の温度計を廃止し、ランクの字へ移した）。
// 本編の温度計（craft/thermometer.js の .thermo）が持つ帯・色・温度・蒸らし後の目安の幅を読んで描くだけ（温度の計算はしない）。
// 設計は DESIGN（アストラ6.3 マックス）: 縦に満ちる色＝温度、横に進む金＝ランク進捗（横メーター側）、字の外側＝予測・補足情報。
// - 温度: ランクの字の内側が下から「今の温度の正本色」で染まる。高さは適温帯を拡大する非線形写像（0.42→30%・0.66→70%・0.90→90%）。
//   色は本編の --thermo-gradient の stop を補間して取る（管に重ねてあった色地図そのものは本編側の温度計に残る）。
// - 帯の場所: 字の左脇の固定の目印で読む（適温＝白い短線2本、虹＝菱形、焦げ＝小さい炎。接近・到達で光る）。
// - 見せ方（view.thermo の mode）: "bands"＝加熱前（染めず目印だけ）、"forecast"＝蒸らし後の目安の幅を字の中の白い帯で、
//   "live"＝今の温度まで染める。調整の炭替え（spec.projection）では、行き先を字の左の金の針と点線・「替えたらここ」の札で出す（VCA11）。
import { el } from "../../../core/util.js";
import { setFlag } from "../../../core/dom-write.js";
import { THERMO_RAINBOW_FILL } from "../../../craft/thermometer.js";

const FLAME = '<path d="M12 3.5c1 3.5 5 5.2 5 9.7a5 5 0 0 1-10 0c0-2 1-3.3 2-4.6.3 1.6 1 2.5 2 2.9-.3-2.9.2-5.4 1-8z"/>';

// 染まりの高さの写像（適温帯を拡大する。基準は本編の基準帯 0.42/0.66/0.90）。
const MAP = [[0, 0], [0.42, 0.30], [0.66, 0.70], [0.90, 0.90], [1, 1]];
export function thermoMapY(t) {
  if (!Number.isFinite(t)) return 0;
  const x = Math.min(1, Math.max(0, t));
  for (let i = 1; i < MAP.length; i++) {
    if (x <= MAP[i][0]) {
      const [x0, y0] = MAP[i - 1], [x1, y1] = MAP[i];
      return y0 + (y1 - y0) * ((x - x0) / (x1 - x0));
    }
  }
  return 1;
}

// 本編の管の既定グラデーション（--thermo-gradient が無い時の色の取り方。thermometer.js の SCALE_COLORS の基準帯での並び）。
const FALLBACK_STOPS = [[0, [255, 244, 210]], [0.37, [255, 226, 112]], [0.44, [79, 207, 152]], [0.54, [116, 224, 176]],
  [0.71, [255, 178, 71]], [0.83, [255, 63, 23]], [1, [101, 6, 9]]];
let stopCache = { key: "", stops: null };
function gradientStops(gradient) {
  if (!gradient) return FALLBACK_STOPS;
  if (stopCache.key === gradient) return stopCache.stops;
  const stops = [];
  const re = /(#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})|rgba?\([^)]*\))\s+(-?[\d.]+)%/g;
  let m;
  while ((m = re.exec(gradient))) {
    let rgb;
    if (m[1][0] === "#") {
      const hex = m[1].slice(1);
      const full = hex.length === 3 ? hex.replace(/./g, (c) => c + c) : hex;
      rgb = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
    } else {
      rgb = m[1].match(/[\d.]+/g).slice(0, 3).map(Number);
    }
    stops.push([Number(m[2]) / 100, rgb]);
  }
  stops.sort((a, b) => a[0] - b[0]);
  const parsed = stops.length >= 2 ? stops : FALLBACK_STOPS;
  stopCache = { key: gradient, stops: parsed };
  return parsed;
}
/** 温度 t の正本色（管のグラデーションを t の位置で補間した色）。 */
export function thermoColor(gradient, t) {
  const stops = gradientStops(gradient);
  const x = Math.min(1, Math.max(0, t));
  let i = 1;
  while (i < stops.length - 1 && stops[i][0] < x) i++;
  const [x1, c1] = stops[i], [x0, c0] = stops[i - 1];
  if (x <= x0) return `rgb(${c0.join(",")})`;
  if (x >= x1 || x1 === x0) return `rgb(${c1.join(",")})`;
  const f = (x - x0) / (x1 - x0);
  return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * f)).join(",")})`;
}

/** icon: 絵記号の SVG を返す関数（craft.js の craftIcon）。art/mark: ランクの字の絵と文字フォールバック（craft.js の syncRank が持つ）。 */
export function createThermo(icon, { art, mark } = {}) {
  const heatFill = el("i.vtc-rank-heat-fill");
  const cast = el("i.vtc-rank-cast", { hidden: true });
  const heat = el("span.vtc-rank-heat", [heatFill, cast]);
  const dimFill = el("i.vtc-rank-dim-fill");
  const dim = el("span.vtc-rank-dim", [dimFill]);
  const zoneLow = el("i.vtc-rank-mk-zone"), zoneHigh = el("i.vtc-rank-mk-zone");
  const diamond = el("i.vtc-rank-mk-diamond");
  const flame = el("i.vtc-rank-mk-flame", { html: icon(FLAME) });
  const marks = el("span.vtc-rank-marks", [zoneLow, zoneHigh, diamond, flame]);
  const frame = el("span.vtc-rank-frame", [heat, dim, marks]);
  const word = el("span", { text: "" });
  const tag = el("small.vtc-rank-proj-tag", [el("b", { text: "替えたらここ" }), word]);
  const needle = el("i.vtc-rank-proj-needle");
  const line = el("i.vtc-rank-proj-line");
  const proj = el("span.vtc-rank-proj", { hidden: true, dataset: { test: "vt-thermo-projected" } }, [line, needle, tag]);
  frame.append(proj);
  const note = el("small.vtc-rank-note");
  const root = el("span.vtc-rank-face", { role: "img", dataset: { test: "vt-craft-thermo" } }, [
    art, mark, frame,
  ]);
  let sig = "", glazeSource = null, glaze = null;

  /** spec: { node: 本編の .thermo, mode, label, note, projection, showRange }。null なら温度の表示を消す（字だけ残る）。 */
  function sync(spec) {
    const live = spec?.node;
    if (!live) {
      if (sig) {
        sig = "";
        delete root.dataset.mode; delete root.dataset.state; delete root.dataset.selected; delete root.dataset.hot;
        heatFill.style.height = "0%"; dimFill.style.height = "0%";
        root.style.setProperty("--heat-y", "0");
        cast.hidden = proj.hidden = true; note.textContent = ""; note.dataset.state = "";
        for (const node of [zoneLow, zoneHigh, diamond, flame]) node.hidden = true;
        glaze?.remove(); glaze = null; glazeSource = null;
      }
      return;
    }
    const part = (selector) => live.querySelector(selector);
    const source = spec.mode === "live" ? part(".rokuro-glaze") : null;
    if (source !== glazeSource) {
      glaze?.remove();
      glazeSource = source;
      glaze = source?.cloneNode(true) || null;
      if (glaze) root.append(glaze);
    }
    const zoneLive = part(".thermo-zone"), bestLive = part(".thermo-optimal"), dangerLive = part(".thermo-danger"), rangeLive = part(".thermo-range");
    const markLive = spec.projection && part(".thermo-projected");
    // 行き先の言葉が無い（0個＝今のまま）ときは、行き先を出さない
    const goal = markLive && !markLive.hidden ? part(".thermo-projected-label")?.dataset.word || "" : "";
    const target = goal ? parseFloat(markLive.style.bottom) / 100 : NaN;
    const selected = live.dataset.selected !== "false";
    const showRange = (spec.mode === "forecast" || spec.showRange) && !!rangeLive && !rangeLive.hidden;
    const forecast = spec.mode === "forecast" && showRange;
    const rangeLow = showRange ? Number(rangeLive.dataset.low) : NaN;
    const rangeHigh = showRange ? Number(rangeLive.dataset.high) : NaN;
    const temp = forecast ? (rangeLow + rangeHigh) / 2
      : spec.mode === "live" ? Number(live.getAttribute("aria-valuenow")) : NaN;
    const shown = Number.isFinite(temp);
    const d = live.dataset, dangerAt = parseFloat(dangerLive?.style.bottom) / 100;
    const within = (low, high) => temp >= Number(low) && temp <= Number(high);
    const bestState = within(d.rainbowLow, d.rainbowHigh);
    const near = !bestState && within(d.platinumLow, d.platinumHigh);
    const modeState = !shown ? "" : temp >= dangerAt ? "burn" : bestState ? "best"
      : near ? "platinum" : within(d.idealLow, d.idealHigh) ? "ok" : "";
    const label = spec.label || live.getAttribute("aria-label") || "温度計";
    const value = spec.mode === "live" ? live.getAttribute("aria-valuetext") : "";
    const band = (node, lowKey, highKey) => node && !node.hidden && Number.isFinite(Number(d[lowKey]))
      ? [Number(d[lowKey]), Number(d[highKey])] : null;
    const zoneBand = band(zoneLive, "idealLow", "idealHigh");
    const rainbowBand = band(bestLive, "rainbowLow", "rainbowHigh");
    const heatY = spec.mode === "live" && shown ? thermoMapY(temp) : 0;
    const heatColor = spec.mode === "live" && shown ? thermoColor(live.style.getPropertyValue("--thermo-gradient"), temp) : "";
    const castY = showRange && Number.isFinite(rangeLow) ? [thermoMapY(rangeLow), thermoMapY(rangeHigh)] : null;
    const projY = Number.isFinite(target) ? thermoMapY(target) : NaN;
    const next = JSON.stringify([spec.mode, selected, modeState, shown ? temp.toFixed(4) : "", heatColor,
      zoneBand, rainbowBand, Number.isFinite(dangerAt) ? dangerAt : "", castY, Number.isFinite(target) ? target : "", goal,
      label, value, spec.note || "", temp >= 0.83]);
    root.dataset.mode = spec.mode;
    root.dataset.selected = String(spec.mode === "forecast" ? forecast : selected);
    if (next === sig) return;
    sig = next;
    if (glaze) glaze.style.setProperty("--glaze-heat", source.style.getPropertyValue("--glaze-heat"));
    root.dataset.state = modeState;
    if (temp >= 0.83) root.dataset.hot = "true"; else delete root.dataset.hot;
    // 染まり（live のみ）と、染まっていない上の方の dim
    heatFill.style.height = `${heatY * 100}%`;
    if (heatColor) heatFill.style.backgroundColor = heatColor;
    // 絵が無い（未計測）時は文字フォールバック側の塗り分けに使う
    root.style.setProperty("--heat-y", String(heatY));
    root.style.setProperty("--heat-color", heatColor || "transparent");
    dimFill.style.height = spec.mode === "live" && shown ? `${(1 - heatY) * 100}%` : spec.mode === "bands" ? "100%" : "0%";
    dim.dataset.thin = spec.mode === "bands" ? "true" : "";
    // 目印（字の左脇）。位置は染まりと同じ写像で、帯の値そのものに適用する
    const framePx = frame.clientHeight || 33;
    const litOf = (markY) => !shown ? "" : Math.abs(heatY - markY) * framePx <= 2.5 ? "near" : "";
    const place = (node, bandValue, lit) => {
      node.hidden = !bandValue;
      if (bandValue) { node.style.bottom = `${bandValue * 100}%`; node.dataset.lit = lit || ""; }
    };
    place(zoneLow, zoneBand && thermoMapY(zoneBand[0]), litOf(zoneBand && thermoMapY(zoneBand[0])));
    place(zoneHigh, zoneBand && thermoMapY(zoneBand[1]), modeState ? "on" : litOf(zoneBand && thermoMapY(zoneBand[1])));
    const diamondY = rainbowBand && thermoMapY((rainbowBand[0] + rainbowBand[1]) / 2);
    place(diamond, diamondY, modeState === "best" || modeState === "platinum" ? modeState : litOf(diamondY));
    diamond.style.background = modeState === "best" ? THERMO_RAINBOW_FILL : "";
    place(flame, Number.isFinite(dangerAt) ? thermoMapY(dangerAt) : null, modeState === "burn" ? "on" : litOf(thermoMapY(dangerAt)));
    // 蒸らし後の目安の幅（字の中の白い帯。幅が 2px 未満なら白線1本に集約）
    cast.hidden = !castY;
    if (castY) {
      const mid = (castY[0] + castY[1]) / 2;
      cast.dataset.line = (castY[1] - castY[0]) * framePx < 2 ? "true" : "";
      cast.style.bottom = `${(cast.dataset.line ? mid : castY[0]) * 100}%`;
      cast.style.height = cast.dataset.line ? "0%" : `${(castY[1] - castY[0]) * 100}%`;
    }
    // 炭替えの行き先（金の針・点線・札）
    proj.hidden = !Number.isFinite(target);
    if (Number.isFinite(target)) {
      proj.dataset.p = String(target);
      proj.dataset.dual = target >= dangerAt ? "burn" : "rise";
      needle.style.bottom = `${projY * 100}%`;
      line.style.height = `${projY * 100}%`;
      word.textContent = goal;
    }
    root.setAttribute("aria-label", value ? `${label}。${value}` : label);
    note.dataset.state = modeState;
    note.textContent = spec.note || (spec.mode === "live" && modeState === "platinum" ? "虹に近い" : "");
  }

  return { root, note, sync };
}
