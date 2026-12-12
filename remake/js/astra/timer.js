// 本編の縦長タイマーの液晶とキーの位置は looks/vertical/craft/timer.js の KTIMER と同じ。
import { el } from "../core/util.js";
import { SE } from "../core/audio.js";
import { buildDigitalClock } from "../craft/digital-clock.js";
import { buildSteamWeather } from "../craft/steam-forecast.js";
import { MAX_STEAM_SECONDS, normalizeSteamSeconds, steamDodgeSeconds } from "../craft/steam-time.js";
import { temperatureAfterSteam, temperatureBands } from "../craft/conditions.js";
import { hasStartupShortfall } from "../craft/pull.js";
import { steamGauge } from "./steam.js";

export function timer(cs, { root, done }) {
  let seconds;
  const clock = buildDigitalClock("at-lcd", { live: true });
  const gauge = steamGauge(cs);
  gauge.mark.style.bottom = temperatureAfterSteam(cs, 0, cs.steamVariation ?? 0) * 100 + "%";
  const forecast = el("b"), duration = el("b"), hint = el("p");
  const { ideal } = temperatureBands(cs);
  const zone = n => n < ideal[0] ? "低め" : n > ideal[1] ? "高め" : "適温";
  const key = (text, label, onclick) => el("button", { text, "aria-label": label, onclick });
  const min = key("分", "1分足す", () => change(seconds + 60));
  const sec = key("秒", "10秒足す", () => change(seconds + 10));
  const reset = key("リセット", "リセット", () => change(0));
  const start = key("スタート", "蒸らしへ進む", submit);
  const confirm = el("button.primary", { text: "蒸らしへ", onclick: submit });
  const machine = el("div.at-machine", [
    el("img", { src: "img/ui/vertical-craft/ui-ktimer-tall.webp", alt: "キッチンタイマー" }),
    clock.root, min, sec, reset, start,
  ]);

  // 手元のリモコンと本体のボタンは同じ操作。下段から動かしても本体のボタンが沈む。
  const minutes = [3, 5, 8];
  const presets = minutes.map(m => el("button", { text: m + "分", onclick: () => change(m * 60) }));
  const deltas = [-60, -10, 10, 60];
  const bumps = deltas.map(d => el("button.secondary", {
    text: (d > 0 ? "＋" : "−") + (Math.abs(d) === 60 ? "1分" : "10秒"),
    onclick() {
      change(seconds + d);
      const button = Math.abs(d) === 60 ? min : sec;
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        button.animate([{ backgroundColor: "#24190840" }, { backgroundColor: "transparent" }], 180);
      }
    },
  }));
  function submit() {
    if (!seconds) return;
    cs.steamSeconds = seconds;
    cs.steamMin = seconds / 60;
    done();
  }
  function change(value) {
    SE.click();
    set(value);
  }
  function set(value) {
    seconds = normalizeSteamSeconds(value);
    clock.update(seconds);
    start.disabled = confirm.disabled = reset.disabled = !seconds;
    min.disabled = sec.disabled = seconds >= MAX_STEAM_SECONDS;
    presets.forEach((button, i) => button.setAttribute("aria-pressed", String(seconds === minutes[i] * 60)));
    bumps.forEach((button, i) => { button.disabled = deltas[i] < 0 ? !seconds : min.disabled; });
    const range = gauge.update(seconds);
    if (!range) {
      forecast.textContent = duration.textContent = "―";
      hint.textContent = "10秒から10分までの時間を選ぼう";
      return;
    }
    const { low, high } = range;
    forecast.textContent = zone(low) === zone(high) ? zone(low) : zone(low) + "〜" + zone(high);
    duration.textContent = "約" + Math.ceil(steamDodgeSeconds(cs, seconds)) + "秒";
    const selected = { ...cs, steamSeconds: seconds };
    const temp = temperatureAfterSteam(selected, seconds, cs.steamPrediction);
    hint.textContent = hasStartupShortfall(selected, temp) ? "短すぎて適温に届きにくい" :
      seconds > 480 ? "長く蒸らすと焦げやすい" : "点線の枠が蒸らし後の温度の目安";
  }
  root.append(el("section.at-station", [
    el("div.at-scene", [
      el("img.at-hajime", { src: "img/ui/making/hajime_craft_mix.webp", alt: "はじめ" }),
      buildSteamWeather(cs), machine, gauge.root,
    ]),
    el("div.at-report", { role: "status" }, [
      el("div", ["温度予測", forecast]), el("div", ["雑念回避", duration]), hint,
    ]),
    el("div.at-presets", presets), el("div.increments", bumps), confirm,
  ]));
  set(cs.steamSeconds ?? 300);
}
