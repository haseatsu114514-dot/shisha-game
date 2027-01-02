import { usesVersusBalance } from "./versus-balance.js";
// タイマー設定・蒸らしで共通の温度計。予測は現在地の矢印と別の、幅のある点線で示す。
import { el } from "../core/util.js";
import { temperatureBands, isIdealTemperature, isRainbowTemperature, DANGER_TEMP, temperatureAfterSteam, steamTemperatureRange } from "./conditions.js";
import { steamClimate } from "./steam-climate.js";
import { versusSteamedLeaf } from "./flavor-life.js";
import { buildThermometer } from "./thermometer.js";
import { hasStartupShortfall } from "./pull.js";
import { effectBadge } from "./effect-visual.js";

const weatherIcon = (rainy) => rainy
  ? '<svg viewBox="0 0 24 24"><path d="M6 15a4 4 0 0 1 0-8 6 6 0 0 1 11-1 4.5 4.5 0 0 1 1 9H6M7 18l-1 3m7-3-1 3m7-3-1 3"/></svg>'
  : '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/></svg>';

export function buildSteamWeather(cs) {
  const { rainy, ambientC } = steamClimate(cs.environment);
  return el("div.steam-weather", { dataset: { test: "steam-weather" } }, [
    el("i", { html: weatherIcon(rainy), "aria-hidden": "true" }),
    el("span", { text: rainy ? "雨" : "晴れ" }),
    el("span", { text: `気温 ${ambientC}℃` }),
  ]);
}

export function buildSteamTemperature(cs, duration = 0) {
  const thermometer = buildThermometer({ cs, compact: true, width: 64, height: 360 });
  if (duration) thermometer.range(steamTemperatureRange(cs, duration));
  const state = el("span.pull-state");
  const read = el("div.pull-read.steam-temperature-read", [state]);
  thermometer.root.append(read);
  let lastTemp = NaN, lastBands = null, shownText = null, shownTone = null;
  return { ...thermometer, update(temp) {
    thermometer.update(temp);
    const bands = temperatureBands(cs);
    if (temp === lastTemp && bands === lastBands) return;
    lastTemp = temp; lastBands = bands;
    // 毎フレーム呼ばれるので、変わった時だけ書く（同じ文字でも書くとページ全体の再計算が走って重い・CRN）
    const text = thermometer.root.getAttribute("aria-valuetext");
    if (shownText !== text) { shownText = text; state.textContent = text; }
    const tone = temp >= DANGER_TEMP ? "danger" : isRainbowTemperature(temp, bands) ? "optimal" : isIdealTemperature(temp, bands) ? "ok" : temp > bands.ideal[1] ? "hot" : "cool";
    if (shownTone !== tone) { shownTone = tone; read.dataset.tone = tone; }
  } };
}

const temperatureName = (temp, bands) => isIdealTemperature(temp, bands)
  ? isRainbowTemperature(temp, bands) ? "最適温" : "適温"
  : temp > bands.ideal[1] ? "熱い" : temp < .2 * bands.t ? "低温" : "ぬるい";

export function buildSteamForecast(cs, thermometer, { canZero = false } = {}) {
  // 縦のタイマーは予測の幅と文だけを受け取る。目盛り・時計は縦画面側で組む。
  const read = seconds => {
    const selected = { ...cs, steamSeconds: seconds, zeroSteam: canZero && seconds === 0 };
    const versusBalance = usesVersusBalance(cs);
    if (versusBalance) selected.leaf = versusSteamedLeaf(cs);
    const bounds = steamTemperatureRange(selected, seconds);
    const bands = temperatureBands(versusBalance ? selected : cs);
    const low = bounds && temperatureName(bounds.low, bands), high = bounds && temperatureName(bounds.high, bands);
    // 水煙VSは時計に「蒸らし後の目安」と出すので、予想が一帯に収まったら温度名だけを示す。
    const text = !bounds ? "—" : low !== high ? `${low}〜${high}` : cs.practiceKind === "versus" ? low : `${low}のあたり`;
    return { selected, bounds, bands, text };
  };
  if (!thermometer) return { update: read };
  const rangeText = el("b.steam-forecast-value", { dataset: { test: "steam-forecast-text" } });
  const note = el("span.steam-forecast-note");
  const warning = el("span.steam-startup-warning", { role: "status", dataset: { test: "steam-startup-warning" } });
  const root = el("div.steam-forecast", { dataset: { test: "steam-forecast" } }, [
    el("div.steam-forecast-heading", [effectBadge("insight", "察"), el("span", { text: "蒸らし後の温度の目安" }), rangeText]),
    buildSteamWeather(cs), note, warning,
  ]);
  return { root, update(seconds) {
    const reading = read(seconds);
    const { selected, bounds } = reading;
    rangeText.textContent = reading.text;
    thermometer.update(temperatureAfterSteam(selected, 0, cs.steamVariation ?? 0));
    const checkStartup = !!bounds || selected.zeroSteam;
    const start = checkStartup ? temperatureAfterSteam(selected, seconds, cs.steamPrediction ?? 0) : null;
    warning.textContent = checkStartup && hasStartupShortfall(selected, start)
      ? "立ち上げ不足の目安：安全な回数の上げ吸いでは適温に届きにくい"
      : "";
    thermometer.range(bounds);
    if (!bounds) {
      delete root.dataset.low; delete root.dataset.high;
      note.textContent = "";
      return reading;
    }
    root.dataset.low = String(bounds.low); root.dataset.high = String(bounds.high);
    note.textContent = steamClimate(cs.environment).rainy
      ? "雨で熱が入りにくい日 目安から前後する"
      : "気温や炭の状態で 目安から前後する";
    return reading;
  } };
}
