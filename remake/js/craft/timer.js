import { usesVersusBalance } from "./versus-balance.js";
// 生成した小物の液晶・物理ボタンに、実際の表示と操作を重ねる。
import { el } from "../core/util.js";
import { SE } from "../core/audio.js";
import { stepPanel, explainStepOnce } from "./session.js";
import { autoSkill } from "./common.js";
import { artImg } from "./art.js";
import { buildDigitalClock } from "./digital-clock.js";
import { MAX_STEAM_SECONDS, STEAM_MINUTE_STEP, STEAM_SECOND_STEP, normalizeSteamSeconds, steamDodgeSeconds, steamPresets } from "./steam-time.js";
import { buildSteamTemperature, buildSteamForecast } from "./steam-forecast.js";
import { state } from "../core/state.js";
import { growthLesson } from "../core/growth-effects.js";
import { basicsExperienced } from "./practice-history.js";

export async function runSteamTimer(cs) {
  const presetsOnly = cs.practiceKind === "versus";
  const presets = steamPresets(cs);
  const hint = presetsOnly ? "下の3分・5分・8分から選んで スタートで開始する" : "分・秒ボタンか下の時間で蒸らし時間を設定し スタートで開始する";
  const panel = stepPanel("steam", "蒸らし", hint, { brief: "", lessonStep: "timer" });
  // スマホで画面から外した補足の2文は「?」で読む（PHN）
  const canShorten = !presetsOnly && cs.mode !== "tutorial" && basicsExperienced();
  const note = (canShorten ? "雑念回避だけ短くしても 蒸らし時間・温度・採点は変わりません\n" : "蒸らし時間はゲーム内の時間\n待つ間は雑念の弾を避けます\n")
    + "蒸らし後の温度は 気温や炭の状態で目安から前後します";
  if (panel.directCraft) panel.addGuideExtra([note]);
  else panel.closest?.(".bench")?.querySelector?.(".bench-guide-tip > p")?.after?.(el("div.bench-guide-extra.bench-guide-phone", [el("p", { text: note })]));
  let seconds = presetsOnly ? 0 : normalizeSteamSeconds(cs.steamSeconds ?? 0);
  const canZero = !presetsOnly && cs.mode !== "tutorial" && state.growth?.legacyZeroSteam === true;
  const steveTimer = cs.mode !== "tutorial" && growthLesson(state, "M-S5");
  const minimumSeconds = presetsOnly || cs.mode === "tutorial" ? 180 : canZero ? 0 : 10;
  const thermometer = panel.directCraft ? null : buildSteamTemperature(cs);
  const forecast = buildSteamForecast(cs, thermometer, { canZero });
  let run, render;
  const started = new Promise(resolve => { run = resolve; });
  const step = panel.craftStep = {
    id: "timer", presets, presetsOnly, canShorten,
    press(key) {
      if (step.disabled[key] || step.started) return;
      if (key === "start") {
        step.started = true;
        SE.select();
        if (canZero && seconds === 0) cs.zeroSteam = true;
        else delete cs.zeroSteam;
        if (presetsOnly) delete cs.steamShorten;
        cs.steamSeconds = seconds;
        cs.steamMin = seconds / 60;
        // start は一度だけ。タイマーの予告で使った葉をそのまま雑念回避・吸い出しへ渡す。
        if (usesVersusBalance(cs)) cs.leaf = step.forecast.selected.leaf;
        run();
        return;
      }
      if (key === "min") seconds = normalizeSteamSeconds(seconds + STEAM_MINUTE_STEP);
      else if (key === "sec") seconds = normalizeSteamSeconds(seconds + STEAM_SECOND_STEP);
      else if (key === "reset") seconds = 0;
      else if (key === "shorten" && canShorten) cs.steamShorten = !cs.steamShorten;
      else if (key.startsWith("p") && presets.includes(Number(key.slice(1)))) seconds = Number(key.slice(1)) * 60;
      else return;
      SE.click();
      update();
    },
  };
  function update() {
    const shortened = canShorten && cs.steamShorten;
    const effective = steamDodgeSeconds({ ...cs, steamShorten: shortened }, seconds, steveTimer);
    const steveHint = steveTimer && seconds > 0
      ? `スティーブのタイマーで雑念回避は約${Math.round(effective * 10) / 10}秒` : "";
    // 要点（約○秒）と補足を分けておく。スマホは要点だけを画面に出し、補足は「?」で読む（PHN・css/craft-phone.css）。文は今までと同じ。
    const [main, more] = seconds < minimumSeconds
      ? ["時間を設定すると 雑念回避の長さが分かります", ""]
      : steveHint || shortened
        ? [steveHint || `雑念回避は約${Math.ceil(effective)}秒に短縮`, "蒸らし時間・温度・採点はそのままです"]
        : [`雑念回避は約${Math.ceil(effective)}秒`, "選んだ蒸らし時間をこの長さに縮めて遊びます"];
    const full = presetsOnly || seconds >= MAX_STEAM_SECONDS;
    Object.assign(step, { seconds, shortened, dodgeSeconds: Math.ceil(effective), steveHint, main, more, forecast: forecast.update(seconds),
      disabled: { min: full, sec: full, start: seconds < minimumSeconds, reset: presetsOnly } });
    render?.();
  }
  if (!panel.directCraft) render = mountTimer(panel, step, thermometer, forecast);
  update();
  if (!await explainStepOnce(cs, "timer", "steam")) return;
  const auto = autoSkill();
  if (auto) {
    // 焦がすテストは、炭の出来にばらつきがあっても温度が上がるよう最長まで蒸らす。
    seconds = auto === "burn" ? (presetsOnly ? presets.at(-1) * 60 : MAX_STEAM_SECONDS) : 300;
    update();
    setTimeout(() => step.press("start"), 40);
  }
  return started;
}

function mountTimer(panel, step, thermometer, forecast) {
  const clock = buildDigitalClock("timer-display", { live: true, test: "timer-display" });
  const durationHint = el("p", { role: "status", "aria-live": "polite", dataset: { test: "steam-duration-hint" } });
  const shorten = step.canShorten ? el("button.btn.steam-shorten", {
    type: "button", dataset: { test: "steam-shorten" },
    style: { marginTop: "0.4em" },
    onclick: () => step.press("shorten"),
  }) : null;
  const button = (label, test, column, key) => el("button.timer-button", {
    text: label, dataset: { test }, style: { left: `${[15, 34, 60, 85][column - 1]}%` }, onclick: () => step.press(key),
  });
  const start = button("", "timer-start", 3, "start");
  start.classList.add("timer-start");
  start.setAttribute("aria-label", "スタート＆ストップ");
  start.append(el("span", { text: "スタート" }), el("span", { text: "＆ストップ" }));
  panel.append(el("div.steam-timer", [
    el("div.steam-clock", { dataset: { test: "kitchen-timer" } }, [
      artImg("kitchen_timer.png", 520, "steam-clock-skin", { h: 348 }), clock.root,
      !step.presetsOnly && button("分", "timer-minute-up", 1, "min"),
      !step.presetsOnly && button("秒", "timer-second-up", 2, "sec"), start,
      !step.presetsOnly && button("リセット", "timer-reset", 4, "reset"),
    ]),
    el("div.steam-timer-actions", [
      el("div.steam-presets", step.presets.map(minutes => el("button.btn.small", {
        type: "button", text: `${minutes}分`, dataset: { test: `timer-preset-${minutes}` },
        onclick: () => step.press("p" + minutes),
      }))),
      durationHint, shorten,
    ]),
    forecast.root, thermometer.root,
  ]));
  return () => {
    const { seconds, main, more, disabled, shortened } = step;
    clock.update(seconds);
    durationHint.dataset.steve = step.steveHint;
    durationHint.textContent = `${main}${more}`;
    durationHint.dataset.empty = String(disabled.start);
    durationHint.replaceChildren?.(el("span.steam-duration-main", { text: main }), ...(more ? [el("span.steam-duration-more", { text: more })] : []));
    if (shorten) {
      shorten.setAttribute("aria-pressed", String(!!shortened));
      shorten.textContent = shortened ? "雑念回避：短め（押すと元に戻す）" : "慣れたので雑念回避を短めにする";
    }
    start.disabled = disabled.start;
    panel.querySelectorAll("[data-test='timer-minute-up'], [data-test='timer-second-up']").forEach((b) => { b.disabled = disabled.min; });
  };
}
