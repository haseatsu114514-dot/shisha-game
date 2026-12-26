// 縦画面の作る場面: 右の温度計（試作 app.mjs の thermoHtml と同じ見た目・VPL61・VPL103）。
// 本編の帯・色・温度・蒸らし後の目安の幅をそのまま描く。配合・タイマー・吸い出し・熱管理が工程の値を渡す。
// 色の意味は本編と同じ: 管の色＝本編の目盛りの色、白い刻みの帯＝適温の目安、虹＝理想の温度、上の炎＝焦げる。
// 見せ方（view.thermo の mode）: "bands"＝加熱前の帯だけ（配合）、"forecast"＝蒸らし後の目安の幅と針（蒸らし時間）、"live"＝今の温度の線と針。
// 調整の炭替え（spec.target）では、替えた後の行き先を「金の針」と、今の針から上へ流れる点線でつなぎ、
// 調整の結果（spec.trip）も同じ針と点線で、調整前から今までどこを動いたかを見せる（2026-12-23 オーナー「調整でどこにもっていけるか」）。
// 上がる分の管を明るくして「替えたらここ」と行き先の温度の言葉を出す（2026-12-11 オーナー「漢字だけだと、そこまで行く予想と分かりづらい」VCA11）。
import { el } from "../../../core/util.js";
import { setFlag } from "../../../core/dom-write.js";
import { THERMO_RAINBOW_FILL, thermoPlatinumMark, thermoGradient, buildGlaze, thermometerWord } from "../../../craft/thermometer.js";
import { IDEAL, DANGER_TEMP, nearRainbowSide } from "../../../craft/temperature-model.js";

// 低温側だけ目盛りを伸ばし、店頭のAH単品の平均中心（約0.595）を管の下から約65%に置く。
// 適温以上の表示位置は (温度 + 0.16) / 1.16。判定と加熱量は変えない。
const COLD_EXTENSION = .16;

const FLAME = '<path d="M12 3.5c1 3.5 5 5.2 5 9.7a5 5 0 0 1-10 0c0-2 1-3.3 2-4.6.3 1.6 1 2.5 2 2.9-.3-2.9.2-5.4 1-8z"/>';

/** icon: 絵記号の SVG を返す関数（craft.js の craftIcon）。 */
/** 近い行き先の数字が重ならないように、選んだ数字（大きい）から上下へ離す量（px）。目盛りの線は動かさない。 */
function spreadMarks(goals, height, u) {
  const y = goals.map(goal => goal.at * height), to = [...y], from = Math.max(0, goals.findIndex(goal => goal.on));
  const gap = i => u * (goals[from]?.on && Math.abs(i - from) === 1 ? 1.4 : 1.1);
  for (let i = from + 1; i < to.length; i++) to[i] = Math.max(y[i], to[i - 1] + gap(i));
  for (let i = from - 1; i >= 0; i--) to[i] = Math.min(y[i], to[i + 1] - gap(i));
  return to.map((value, i) => Math.round((value - y[i]) * 10) / 10);
}

export function createThermo(icon) {
  const zone = el("i.vtc-th-zone"), best = el("i.vtc-th-best", { style: { background: THERMO_RAINBOW_FILL } });
  const danger = el("i.vtc-th-danger", { html: icon(FLAME) });
  const platinum = ["low", "high"].map(thermoPlatinumMark);
  const dim = el("i.vtc-th-dim"), now = el("i.vtc-th-now"), range = el("i.vtc-th-range", { hidden: true });
  const scale = el("span.vtc-th-scale", [zone, ...platinum, best, danger, dim, now, range]);
  const bar = el("span.vtc-th-bar", [scale]);
  const pointer = el("i.vtc-th-pointer");
  const note = el("small.vtc-th-note");
  const word = el("span.vtc-th-word"), lead = el("b", { text: "替えたらここ" });
  // 調整の結果: 始めた所（白い針）の札
  const start = el("span.vtc-th-start", { hidden: true, text: "調整前" });
  const projected = el("span.vtc-th-projected", { hidden: true, dataset: { test: "vt-thermo-projected" } }, [el("small", [lead, word])]);
  const rise = el("i.vtc-th-rise", { hidden: true }), stem = el("i.vtc-th-stem", { hidden: true }), ghost = el("i.vtc-th-ghost", { hidden: true });
  scale.insertBefore(rise, danger);
  // 調整の炭替え: 1〜4個それぞれの行き先を管の右に数字で並べる
  const marks = el("span.vtc-th-marks", { hidden: true, "aria-hidden": "true" });
  const indicators = el("span.vtc-th-scale", [stem, pointer, ghost, start, projected, marks]);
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

  function sync(spec) {
    const bands = spec?.bands;
    if (!bands) { rememberForecast(null); setFlag(root, "hidden", true); sig = ""; return; }
    const live = spec.mode === "live";
    const bowl = live ? spec.bowl : null;
    if (bowl !== glazeSource) {
      glaze?.remove();
      glazeSource = bowl;
      glaze = bowl && buildGlaze(bowl);
      if (glaze) root.append(glaze);
      sig = "";
    }
    const unselected = spec.mode === "bands" && !bands.selected;
    const interval = ([low, high]) => unselected ? null : [low * 100 + "%", (high - low) * 100 + "%"];
    const zoneBox = interval(bands.ideal);
    const bestBox = interval(bands.rainbow);
    const platinumBoxes = [
      interval([bands.nearRainbow[0], bands.rainbow[0]]), interval([bands.rainbow[1], bands.nearRainbow[1]]),
    ];
    const gradient = thermoGradient(bands);
    const dangerBottom = unselected ? null : DANGER_TEMP * 100 + "%";
    const { bounds } = spec;
    // 交換なしなら行き先を出さない。金の針の位置は本編と同じ 0.5% 刻み。
    // 調整の結果では、白い針を始めた所へ戻し、金の針で今いる所を指す。
    const { trip } = spec;
    const goal = trip ? trip.word : spec.goal || "";
    const target = trip ? spec.temp : goal ? Math.round(spec.target * 200) / 200 : null;
    const selected = live || bands.selected;
    const showRange = (spec.mode === "forecast" || spec.showRange) && !!bounds;
    const forecast = spec.mode === "forecast" && showRange;
    if (forecast || forecastSource) rememberForecast(forecast ? spec.timer : null, spec.seconds);
    const temp = forecast ? (Number(bounds.low) + Number(bounds.high)) / 2
      : live ? spec.temp : NaN;
    const shown = Number.isFinite(temp);
    const within = ([low, high]) => temp >= Number(low) && temp <= Number(high);
    const bestState = within(bands.rainbow);
    const near = !bestState && within(bands.nearRainbow);
    const ideal = bands.ideal;
    const modeState = !shown ? "" : temp >= DANGER_TEMP ? "burn" : bestState ? "best"
      : near ? "platinum" : within(ideal) ? "ok" : "";
    const label = spec.label || (live ? "煙の温度" : "温度計");
    const value = live ? thermometerWord(temp, bands) : "";
    const next = JSON.stringify([spec.mode, selected, target, goal, gradient, zoneBox, bestBox, dangerBottom,
      platinumBoxes, modeState, trip?.from, showRange ? [bounds.low, bounds.high] : null, spec.marks, spec.lead, shown ? temp.toFixed(4) : "", label, value, spec.note || ""]);
    setFlag(root, "hidden", false);
    if (next === sig) return;
    sig = next;
    if (glaze) glaze.style.setProperty("--glaze-heat", Math.max(0, Math.min(1, (temp - .25) / .55)).toFixed(2));
    if (live) Object.assign(root.dataset, {
      temp, platinum: nearRainbowSide(temp, bands), idealLow: ideal[0], idealHigh: ideal[1],
      rainbowLow: bands.rainbow[0], rainbowHigh: bands.rainbow[1],
    });
    root.dataset.mode = spec.mode;
    root.dataset.selected = String(spec.mode === "forecast" ? forecast : selected);
    // 上端を固定した内側の目盛りから下にはみ出す分まで、冷えた針と予測帯を動かす。
    const cold = Math.min(IDEAL[0], Number(ideal[0]));
    const coldScale = 1 + COLD_EXTENSION / cold;
    const position = t => t < cold ? t * coldScale - COLD_EXTENSION : t;
    root.style.setProperty("--th-span", 1 + COLD_EXTENSION);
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
    const current = position(trip ? trip.from : shown ? temp : 0);
    root.style.setProperty("--t", current.toFixed(4));
    projected.hidden = rise.hidden = stem.hidden = ghost.hidden = target === null;
    if (target !== null) {
      const destination = position(target);
      projected.style.bottom = destination * 100 + "%";
      root.style.setProperty("--p", destination.toFixed(4));
      word.textContent = goal;
      // 上がる幅が針2つ分に満たないときは、矢印を出さない（金の針と白い針が並ぶだけで足りる）
      lead.textContent = trip ? goal : spec.lead || "替えたらここ";
      word.hidden = !!trip;
      const tall = Math.abs(destination - current) * scale.clientHeight;
      if (tall < 2.4 * ghost.offsetHeight) stem.dataset.short = "";
      else delete stem.dataset.short;
    }
    // 近すぎる時は、札が重ならないように「調整前」を出さない。
    start.hidden = !trip || "short" in stem.dataset;
    root.toggleAttribute("data-trip", !!trip);
    // 下がる時は、金の針へ向かう矢印と明るい帯を下向きにする
    root.toggleAttribute("data-down", target !== null && position(target) < current);
    marks.hidden = !spec.marks;
    const goals = (spec.marks || []).map(({ count, temp: to, hurts }) => ({
      count, hurts, at: position(Math.min(1, to)), on: target !== null && Math.abs(to - target) < .0026,
    }));
    // 配合など目盛りの数字がない工程では、配置のための実寸計測を省く。
    const shift = goals.length ? spreadMarks(goals, scale.clientHeight, root.clientWidth / 5.8) : [];
    marks.replaceChildren(...goals.map(({ count, hurts, at, on }, i) => el("i", {
      style: { bottom: at * 100 + "%" }, dataset: { count, on: String(on), ...(hurts ? { risk: "" } : {}) },
    }, [el("b", { text: String(count), style: { transform: shift[i] ? `translateY(${-shift[i]}px)` : "" } })])));
    root.dataset.goal = target === null ? "" : target >= DANGER_TEMP ? "burn" : "rise";
    pointer.hidden = !shown;
    now.hidden = dim.hidden = spec.mode !== "live" || !shown;
    root.dataset.state = modeState;
    root.setAttribute("aria-label", value ? `${label}。${value}` : label);
    note.textContent = spec.note || (spec.mode === "live" && modeState === "platinum" ? "虹に近い" : "");
  }

  return { root, sync };
}
