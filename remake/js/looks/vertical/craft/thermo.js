// 縦画面の作る場面: 右の温度計（試作 app.mjs の thermoHtml と同じ見た目・VPL61・VPL103）。
// 本編の帯・色・温度・蒸らし後の目安の幅をそのまま描く。配合とタイマーは工程の値、実測中は本編の温度計から読む。
// 色の意味は本編と同じ: 管の色＝本編の目盛りの色、白い刻みの帯＝適温の目安、虹＝理想の温度、上の炎＝焦げる。
// 見せ方（view.thermo の mode）: "bands"＝加熱前の帯だけ（配合）、"forecast"＝蒸らし後の目安の幅と針（蒸らし時間）、"live"＝今の温度の線と針。
// 調整の炭替え（spec.projection）では、替えた後の行き先を「金の針」と、今の針から上へ流れる点線でつなぎ、
// 上がる分の管を明るくして「替えたらここ」と行き先の温度の言葉を出す（2026-12-11 オーナー「漢字だけだと、そこまで行く予想と分かりづらい」VCA11）。
import { el } from "../../../core/util.js";
import { setFlag } from "../../../core/dom-write.js";
import { THERMO_RAINBOW_FILL, thermoPlatinumMark, thermoGradient } from "../../../craft/thermometer.js";
import { IDEAL, DANGER_TEMP } from "../../../craft/temperature-model.js";

// 管の長さを変えず、基準の低温域の6割を詰める。適温より上は葉が変わっても同じ縮尺。
const COLD_CUT = IDEAL[0] * .6;

const FLAME = '<path d="M12 3.5c1 3.5 5 5.2 5 9.7a5 5 0 0 1-10 0c0-2 1-3.3 2-4.6.3 1.6 1 2.5 2 2.9-.3-2.9.2-5.4 1-8z"/>';

/** icon: 絵記号の SVG を返す関数（craft.js の craftIcon）。 */
export function createThermo(icon) {
  const zone = el("i.vtc-th-zone"), best = el("i.vtc-th-best", { style: { background: THERMO_RAINBOW_FILL } });
  const danger = el("i.vtc-th-danger", { html: icon(FLAME) });
  const platinum = ["low", "high"].map(thermoPlatinumMark);
  const dim = el("i.vtc-th-dim"), now = el("i.vtc-th-now"), range = el("i.vtc-th-range", { hidden: true });
  const scale = el("span.vtc-th-scale", [zone, ...platinum, best, danger, dim, now, range]);
  const bar = el("span.vtc-th-bar", [scale]);
  const pointer = el("i.vtc-th-pointer");
  const note = el("small.vtc-th-note");
  const word = el("span.vtc-th-word");
  const projected = el("span.vtc-th-projected", { hidden: true, dataset: { test: "vt-thermo-projected" } }, [el("small", [el("b", { text: "替えたらここ" }), word])]);
  const rise = el("i.vtc-th-rise", { hidden: true }), stem = el("i.vtc-th-stem", { hidden: true }), ghost = el("i.vtc-th-ghost", { hidden: true });
  scale.insertBefore(rise, danger);
  const indicators = el("span.vtc-th-scale", [stem, pointer, ghost, projected]);
  const root = el("div.vtc-thermo", { hidden: true, role: "img", dataset: { test: "vt-craft-thermo" } }, [
    el("span.vtc-th-tube", [bar, indicators]), note,
  ]);
  let sig = "", glazeSource = null, glaze = null;

  // 同じタイマーで時間を変えた時だけ、更新前の表示範囲を管の右に短く残す。
  const trace = el("i.vtc-previous-range", { "aria-hidden": "true" });
  let forecastSource = null, forecastSeconds = 0, traceEnd;
  function rememberForecast(node, seconds = 0) {
    if (node === forecastSource && seconds === forecastSeconds) return;
    clearTimeout(traceEnd);
    trace.remove();
    if (node && node === forecastSource && forecastSeconds && seconds) {
      trace.style.bottom = range.style.bottom;
      trace.style.height = range.style.height;
      indicators.append(trace);
      traceEnd = setTimeout(() => trace.remove(), 1600);
    }
    forecastSource = node;
    forecastSeconds = seconds;
  }

  /** タイマーは予測の幅と帯を直接受け取る。実測中は本編の温度計を参照する。 */
  function sync(spec) {
    const live = spec?.node, bands = spec?.bands;
    if (!live && !bands) { rememberForecast(null); setFlag(root, "hidden", true); sig = ""; return; }
    const part = (selector) => live?.querySelector(selector);
    const source = spec.mode === "live" ? part(".rokuro-glaze") : null;
    if (source !== glazeSource) {
      glaze?.remove();
      glazeSource = source;
      glaze = source?.cloneNode(true) || null;
      if (glaze) root.append(glaze);
    }
    const box = node => node && !node.hidden ? [node.style.bottom, node.style.height] : null;
    const unselected = spec.mode === "bands" && bands && !bands.selected;
    const interval = ([low, high]) => unselected ? null : [low * 100 + "%", (high - low) * 100 + "%"];
    const zoneBox = bands ? interval(bands.ideal) : box(part(".thermo-zone"));
    const bestBox = bands ? interval(bands.rainbow) : box(part(".thermo-optimal"));
    const platinumBoxes = bands ? [
      interval([bands.nearRainbow[0], bands.rainbow[0]]), interval([bands.rainbow[1], bands.nearRainbow[1]]),
    ] : [...live.querySelectorAll(".thermo-platinum")].map(box);
    const gradient = bands ? thermoGradient(bands) : live.style.getPropertyValue("--thermo-gradient");
    const dangerBottom = unselected ? null : bands ? DANGER_TEMP * 100 + "%" : box(part(".thermo-danger"))?.[0];
    const rangeLive = part(".thermo-range");
    const bounds = bands ? spec.bounds : rangeLive && !rangeLive.hidden ? rangeLive.dataset : null;
    const mark = spec.projection && part(".thermo-projected");
    // 行き先の言葉が無い（0個＝今のまま）ときは、行き先を出さない
    const goal = mark && !mark.hidden ? part(".thermo-projected-label")?.dataset.word || "" : "";
    const target = goal ? mark.style.bottom : "";
    const selected = bands ? bands.selected : live.dataset.selected !== "false";
    const showRange = (spec.mode === "forecast" || spec.showRange) && !!bounds;
    const forecast = spec.mode === "forecast" && showRange;
    if (forecast || forecastSource) rememberForecast(forecast ? spec.timer : null, spec.seconds);
    const temp = forecast ? (Number(bounds.low) + Number(bounds.high)) / 2
      : spec.mode === "live" ? Number(live.getAttribute("aria-valuenow")) : NaN;
    const shown = Number.isFinite(temp);
    const d = live?.dataset, dangerAt = parseFloat(dangerBottom) / 100;
    const within = ([low, high]) => temp >= Number(low) && temp <= Number(high);
    const bestState = within(bands?.rainbow || [d.rainbowLow, d.rainbowHigh]);
    const near = !bestState && within(bands?.nearRainbow || [d.platinumLow, d.platinumHigh]);
    const ideal = bands?.ideal || [d.idealLow, d.idealHigh];
    const modeState = !shown ? "" : temp >= dangerAt ? "burn" : bestState ? "best"
      : near ? "platinum" : within(ideal) ? "ok" : "";
    const label = spec.label || live?.getAttribute("aria-label") || "温度計";
    const value = spec.mode === "live" ? live.getAttribute("aria-valuetext") : "";
    const next = JSON.stringify([spec.mode, selected, target, goal, gradient, zoneBox, bestBox, dangerBottom,
      platinumBoxes, modeState, showRange ? [bounds.low, bounds.high] : null, shown ? temp.toFixed(4) : "", label, value, spec.note || ""]);
    setFlag(root, "hidden", false);
    if (next === sig) return;
    sig = next;
    if (glaze) glaze.style.setProperty("--glaze-heat", source.style.getPropertyValue("--glaze-heat"));
    root.dataset.mode = spec.mode;
    root.dataset.selected = String(spec.mode === "forecast" ? forecast : selected);
    // 低温向きの葉で適温が下がっても詰める量を揃える。極端に広い帯でも冷えた針の移動域を残す。
    const cold = Math.min(IDEAL[0], Number(ideal[0]));
    const cut = Math.min(COLD_CUT, cold * .8);
    const coldScale = cold > 0 ? 1 - cut / cold : 1;
    const position = t => t < cold ? cut + t * coldScale : t;
    root.style.setProperty("--th-span", 1 - cut);
    bar.style.setProperty("--th-cold", cold);
    bar.style.setProperty("--th-cold-scale", coldScale);
    bar.style.backgroundImage = gradient || "";
    const place = (node, from) => {
      node.hidden = !from;
      if (from) [node.style.bottom, node.style.height] = from;
    };
    place(zone, zoneBox);
    place(best, bestBox);
    platinum.forEach((node, i) => place(node, platinumBoxes[i]));
    danger.hidden = !dangerBottom;
    if (dangerBottom) danger.style.bottom = dangerBottom;
    range.hidden = !showRange;
    if (showRange) {
      const low = position(Number(bounds.low)), high = position(Number(bounds.high));
      range.style.bottom = low * 100 + "%";
      range.style.height = (high - low) * 100 + "%";
    }
    const current = position(shown ? temp : 0);
    root.style.setProperty("--t", current.toFixed(4));
    projected.hidden = rise.hidden = stem.hidden = ghost.hidden = !target;
    if (target) {
      const destination = position(parseFloat(target) / 100);
      projected.style.bottom = destination * 100 + "%";
      root.style.setProperty("--p", destination.toFixed(4));
      word.textContent = goal;
      // 上がる幅が針2つ分に満たないときは、矢印を出さない（金の針と白い針が並ぶだけで足りる）
      const tall = (destination - current) * scale.clientHeight;
      if (tall < 2.4 * ghost.offsetHeight) stem.dataset.short = "";
      else delete stem.dataset.short;
    }
    root.dataset.goal = !target ? "" : parseFloat(target) / 100 >= dangerAt ? "burn" : "rise";
    pointer.hidden = !shown;
    now.hidden = dim.hidden = spec.mode !== "live" || !shown;
    root.dataset.state = modeState;
    root.setAttribute("aria-label", value ? `${label}。${value}` : label);
    note.textContent = spec.note || (spec.mode === "live" && modeState === "platinum" ? "虹に近い" : "");
  }

  return { root, sync };
}
