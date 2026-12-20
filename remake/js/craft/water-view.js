import { el } from "../core/util.js";
import { buildVersioned } from "../core/asset-version.js";
import { lightDrawLesson } from "./draw-feel.js";
import { portraitOnly } from "../core/portrait-mode.js";
import { waterJudgeGuide } from "./judge-guide.js";
import { state } from "../core/state.js";
import { SE, startFaucet } from "../core/audio.js";
import { stepPanel, benchRoot, craftTest, setBenchWater, explainTutorialStep, refreshBench } from "./session.js";
import { STEP_BRIEFS } from "./bench-ui.js";
import { waterQuantity, changeWater, waterDrawFeel, waterDrainStrength, waterBand, evaluateWater, STEM_TIP, WATER, WATER_DRAW_BANDS, LIGHT_WATER_BAND, lightWaterReady } from "./water.js";

function ensureStyle() {
  if (document.querySelector('link[data-craft-water]')) return;
  const link = el("link", { rel: "stylesheet", href: buildVersioned(new URL("../../css/craft-water.css", import.meta.url).href), "data-craft-water": "" });
  document.head.append(link);
}

// 操作の説明。スマホでは画面に出さず「?」で読む（craft-landscape.css・#2729 の基本画面はスッキリ）。PCは画面にも残す。
const WATER_HELP = "注ぐ・こぼすは長押し。満タンで注ぎ続けるとあふれます。こぼした水とあふれた水が減点になります。";

// 初回の注水は黄色い点線の間だけさらにゆっくり進む。境界をまたぐフレームでも
// 範囲内にいた時間だけを減速し、白線・ボトルの水位・決定判定を同じ実水量に保つ。
function lessonPourTime(quantity, seconds) {
  const bandSpeed = 1 / 3;
  const before = Math.max(0, WATER.low - quantity) / WATER.pour;
  const bandWater = Math.max(0, WATER.high - Math.max(WATER.low, quantity));
  const inBand = Math.min(Math.max(0, seconds - before), bandWater / (WATER.pour * bandSpeed));
  return seconds - inBand * (1 - bandSpeed);
}

const FIRST_COACH = "「注ぐ」を長押しだ。好みの吸い感で離してみろ";

// 旧経路・横画面の操作盤。
function waterPanel(coached, lightLesson, guide) {
  const fill = el("div.craft-water-fill");
  const level = el("div.craft-water-level", { "aria-hidden": "true" });
  const tip = el("div.craft-water-tip", { text: "ステムの先", dataset: { test: "water-tip" } });
  tip.style.bottom = `${STEM_TIP * 100}%`;
  const boundary = q => {
    const mark = el("div.craft-water-target", { "aria-hidden": "true" });
    mark.style.bottom = `${q * 100}%`;
    return mark;
  };
  const arrow = lightLesson ? el("i.craft-water-lesson-arrow", { "aria-hidden": "true" }) : null;
  if (arrow) arrow.style.bottom = `${(LIGHT_WATER_BAND.from + LIGHT_WATER_BAND.to) * 50}%`;
  const meter = el("div.craft-water-meter", { role: "meter", "aria-label": "水量", "aria-valuemin": 0, "aria-valuemax": 100, dataset: { test: "water-meter" } }, [
    fill, ...WATER_DRAW_BANDS.map(({ id, from, to }) => {
      const band = el("i.water-draw-band", { "aria-hidden": "true", dataset: { band: id } });
      band.style.bottom = `${from * 100}%`;
      band.style.height = `${(to - from) * 100}%`;
      return band;
    }), boundary(WATER.low), boundary(WATER.high), level, tip, arrow,
  ]);
  const status = el("span.craft-water-status", { dataset: { test: "water-status" } });
  const spill = el("small.craft-water-loss", { hidden: true, dataset: { test: "water-loss" } });
  const pour = el("button.btn", { type: "button", text: "注ぐ（長押し）", dataset: { test: "water-pour" } });
  const drain = el("button.btn", { type: "button", text: "こぼす（長押し）", dataset: { test: "water-drain" } });
  const confirm = el("button.btn.primary", { type: "button", text: "この水量で進む", dataset: { test: "water-confirm" } });
  const coach = coached ? el("div.water-coach", { role: "status", dataset: { test: "water-coach" },
    text: FIRST_COACH }) : null;
  const root = el("section.craft-water", { dataset: { test: "water-step", lightLesson: lightLesson ? "true" : null } }, [
    el("div.craft-water-display", [meter, el("div.craft-water-reading", [status, spill, coach || el("p", { text: "黄色い点線の間で、下から軽い・普通・重い" })])]),
    guide && el("button.btn.water-judges", { type: "button", dataset: { test: "water-judges" }, text: guide.text, onclick: guide.open }),
    el("p.craft-water-help", { text: WATER_HELP }),
    el("div.craft-water-actions", [pour, drain, confirm]),
  ]);
  return { root, fill, level, meter, status, spill, pour, drain, confirm, coach };
}

// 入力と波はこの画面だけの寿命。確定時に返すのは実qだけ。
// 開始時は空（0）。途中再開はcs.waterの実量をそのまま渡すので保たれる。
export function mountWater(panel, { quantity = 0, isCurrent = () => true, signal, onLevel, coached = false, lightLesson = false, guide = null, direct = portraitOnly() } = {}) {
  let q = waterQuantity(quantity), direction = null, input = null, last = null;
  let held = 0, spilled = 0;
  let elapsed = 0, clockStart = null;
  let raf = 0, done = false, wave = 0, velocity = 0, nextWaterSound = 0;
  let closeFaucet = null;
  let resolve, reject;
  const result = new Promise((yes, no) => { resolve = yes; reject = no; });
  const listeners = [];
  const listen = (target, type, fn, options) => {
    const settings = typeof options === "boolean" ? { capture: options } : options;
    target.addEventListener(type, fn, settings);
    listeners.push(() => target.removeEventListener(type, fn, settings));
  };
  // 空の目印で工程の交代・中断を検出する。縦画面は水量と操作を直接受け取る（#5702）。
  const controls = direct ? null : waterPanel(coached, lightLesson, guide);
  const root = controls?.root ?? el("section", { dataset: { test: "water-step" } });
  let coachLine = coached ? FIRST_COACH : "";
  let reading = null;
  if (direct) {
    root.verticalWater = {
      guide, confirm: finish,
      get reading() { return reading; },
      hold(flow) {
        const token = {};
        start(flow, token);
        return input === token ? () => { if (input === token) stop(); } : null;
      },
    };
  }
  panel.append(root);
  const available = () => !done && root.isConnected && isCurrent() && !document.hidden
    && !panel.closest('[inert], .done') && !document.querySelector('#modal.show, .bench-guide[open], .bench-condition[open], .water-judge-guide[open]');
  function syncClock() {
    const now = performance.now();
    if (available()) {
      clockStart ??= now;
    } else if (clockStart !== null) {
      elapsed += now - clockStart;
      clockStart = null;
    }
  }
  let drawnWave = null;
  function render() {
    const previous = reading;
    const percent = Math.max(0, Math.ceil(spilled * 100 - 1e-8));
    const flow = direction || "stopped";
    const tilt = direction === "drain" && q > 0 ? Math.round(waterDrainStrength(held) * 100) : 0;
    const zone = waterBand(q);
    const ready = lightWaterReady(q);
    const disabled = done || (lightLesson && (!ready || !!direction));
    if (lightLesson && coached) {
      coachLine = ready ? (direction ? "そこだ。指を離せ" : "軽めに入った。「決定」を押してくれ")
        : q < LIGHT_WATER_BAND.from ? "「注ぐ」を長押しだ。水面が下の点線に届いたら離せ"
        : "少しこぼせ。「軽い」で離すと決定だ";
    }
    reading = { level: q, flow, tilt: tilt / 100, zone, spilled: percent, coach: coachLine, disabled };
    const quantityChanged = previous?.level !== q;
    const amountChanged = quantityChanged || previous?.spilled !== percent;
    if (previous && amountChanged) onLevel?.(q, spilled);
    if (direct) {
      // 本編の流量計算を先に予約し、同じフレームの水位を縦の水面へ渡す。
      if (previous && (amountChanged || previous.flow !== flow || previous.tilt !== reading.tilt ||
          previous.coach !== coachLine || previous.disabled !== disabled)) {
        queueMicrotask(() => root.verticalWater.onChange?.(previous));
      }
      return;
    }
    const { fill, level, meter, spill, status, confirm, coach } = controls;
    if (quantityChanged) {
      fill.style.height = `${q * 100}%`;
      level.style.bottom = `${q * 100}%`;
      level.hidden = q === 0;
      meter.setAttribute("aria-valuenow", String(q * 100));
    }
    const overflowing = direction === "pour" && q >= 1;
    if (previous?.spilled !== percent || root.dataset.overflow !== String(overflowing)) {
      root.dataset.overflow = String(overflowing);
      root.dataset.spilled = String(percent);
      spill.hidden = !percent && !overflowing;
      spill.textContent = overflowing ? `あふれています　${percent}%` : percent ? `こぼした量 ${percent}%` : "";
    }
    const visibleWave = Math.round(wave * 100) / 100;
    if (drawnWave !== visibleWave) {
      fill.style.setProperty("--water-wave", `${visibleWave}px`);
      drawnWave = visibleWave;
    }
    if (previous?.zone !== zone) {
      status.dataset.band = zone;
      status.textContent = `吸い感　${waterDrawFeel(q)}`;
      root.dataset.zone = zone;
      meter.setAttribute("aria-valuetext", status.textContent);
    }
    if (confirm.disabled !== disabled) confirm.disabled = disabled;
    if (coach && previous?.coach !== coachLine && coach.textContent !== coachLine) coach.textContent = coachLine;
    if (previous?.flow !== flow) root.dataset.flow = flow;
    if (previous?.tilt !== reading.tilt) {
      root.dataset.tilt = String(tilt);
      meter.style.setProperty("--water-tilt", `${-.48 * tilt}deg`);
    }
  }
  function advance(now) {
    if (direction && last !== null) {
      // 初回は狙った帯で指を離せるよう、流量をゆるめる。
      const dt = Math.max(0, now - last) / 1000 * (lightLesson ? .6 : 1);
      const flowTime = lightLesson && direction === "pour" ? lessonPourTime(q, dt) : dt;
      const next = changeWater(q, direction, flowTime, held);
      if (direction === "drain") spilled += q - next;
      else spilled += Math.max(0, WATER.pour * flowTime - (1 - q));
      q = next;
      held += dt;
    }
    last = now;
  }
  function stop() {
    if (direction) {
      advance(performance.now());
      if (!direct) velocity += direction === "pour" ? 12 : -9;
      if (coached && !lightLesson) coachLine = `吸い感は「${waterDrawFeel(q)}」だ。この水量で決めるか？`;
    }
    closeFaucet?.(); closeFaucet = null;
    direction = null; input = null; last = null; held = 0;
    render();
    if (direct) { cancelAnimationFrame(raf); raf = 0; }
    else if (Math.abs(wave) >= 0.01 || Math.abs(velocity) >= 0.01) wake();
  }
  function start(flow, token) {
    if (!available() || input) return;
    direction = flow; input = token; last = performance.now();
    if (flow === "pour") closeFaucet = startFaucet();
    else if (q > 0) { SE.pour(); nextWaterSound = last + 260; }
    if (!direct) velocity += flow === "pour" ? 15 : -12;
    render();
    wake();
  }
  for (const [button, flow] of controls ? [[controls.pour, "pour"], [controls.drain, "drain"]] : []) {
    listen(button, "pointerdown", event => {
      if (event.button !== 0 || event.isPrimary === false) return;
      event.preventDefault();
      start(flow, `pointer:${event.pointerId}`);
      if (input === `pointer:${event.pointerId}`) button.setPointerCapture?.(event.pointerId);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture", "pointerleave"]) {
      listen(button, type, event => { if (input === `pointer:${event.pointerId}`) stop(); });
    }
    listen(button, "pointerout", event => {
      if (input === `pointer:${event.pointerId}` && !button.contains(event.relatedTarget)) stop();
    });
    // capture中もボタン外へ出た時点で止める。戻っても自動再開しない。
    listen(button, "pointermove", event => {
      if (input !== `pointer:${event.pointerId}`) return;
      const box = button.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) stop();
    });
    listen(button, "keydown", event => {
      if (![" ", "Enter"].includes(event.key)) return;
      event.preventDefault();
      if (!event.repeat) start(flow, `key:${event.key}`);
    });
    listen(button, "keyup", event => {
      if (![" ", "Enter"].includes(event.key)) return;
      event.preventDefault();
      if (input === `key:${event.key}`) stop();
    });
    listen(button, "blur", stop);
    listen(button, "contextmenu", event => { event.preventDefault(); stop(); });
  }
  if (controls) {
    for (const type of ["pointerup", "pointercancel"]) listen(window, type, event => {
      if (input === `pointer:${event.pointerId}`) stop();
    }, true);
    listen(window, "keyup", event => { if (input === `key:${event.key}`) stop(); }, true);
    listen(controls.confirm, "click", finish);
  }
  listen(window, "blur", stop);
  listen(window, "pagehide", () => cancel());
  listen(document, "visibilitychange", () => { syncClock(); if (document.hidden) stop(); });
  // MENU/LOAD/説明を開く入力の時点で止める。閉じても再押下が必要。
  for (const type of ["pointerdown", "click", "keydown"]) listen(document, type, event => {
    if (!root.contains(event.target)) stop();
  }, true);
  function cleanup() {
    cancelAnimationFrame(raf);
    observer.disconnect();
    for (const remove of listeners) remove();
  }
  function finish() {
    if (!available()) return;
    if (lightLesson && (!lightWaterReady(q) || direction)) return;
    stop(); done = true; syncClock(); cleanup(); render();
    resolve(q);
  }
  function cancel() {
    if (done) return;
    stop(); done = true; cleanup();
    reject(new DOMException("Water step interrupted", "AbortError"));
  }
  if (signal) listen(signal, "abort", cancel);
  const observer = new MutationObserver(() => {
    syncClock();
    if (!root.isConnected || !isCurrent() || panel.closest('.done')) cancel();
    else if (!available()) stop();
  });
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "inert", "open"] });
  let previous = performance.now();
  function wake() {
    if (done || raf || !root.isConnected || !isCurrent() || panel.closest('.done') || signal?.aborted) return;
    previous = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    raf = 0;
    if (!root.isConnected || !isCurrent() || panel.closest('.done')) { cancel(); return; }
    if (!available()) stop();
    advance(now);
    if (direction === "drain" && q > 0 && now >= nextWaterSound) {
      SE.pour(); nextWaterSound = now + 260;
    }
    // 縦の水面の揺れは looks/vertical/craft/water.js が描く。ここでは操作中の流量だけを進める。
    if (direct) {
      render();
      if (direction) raf = requestAnimationFrame(frame);
      return;
    }
    const dt = Math.min(.05, Math.max(0, now - previous) / 1000); previous = now;
    // 波だけ安定化用にdtを制限する。実qには制限せず実経過秒を使う。
    velocity += (-wave * 24 - velocity * 7 + (direction === "pour" ? Math.sin(now / 90) * 12 : 0)) * dt;
    wave = Math.max(-7, Math.min(7, wave + velocity * dt));
    const settled = !direction && Math.abs(wave) < 0.01 && Math.abs(velocity) < 0.01;
    if (settled) { wave = 0; velocity = 0; }
    render();
    // 説明・MENU を開いている間は上の stop() が wake() で次のコマを予約済み。ここで重ねて予約すると、波が収まるまで
    // 1コマごとに予約が倍々に増えて画面が固まる（注いだ直後に「?」を開くと再現した・PHN）。予約は常に1つだけ。
    if (!settled && !raf) raf = requestAnimationFrame(frame);
  }
  render();
  if (signal?.aborted) cancel();
  syncClock();
  // 操作中も今の経過秒を返す（ランクの見積もりに手際の減点を入れる・#4567）。確定後は止まった時計の値。
  const seconds = () => (elapsed + (clockStart === null ? 0 : performance.now() - clockStart)) / 1000;
  return { root, result, stop, cancel, confirm: finish, get seconds() { return seconds(); }, get spilled() { return spilled; } };
}

export async function stepWater(cs) {
  const direct = portraitOnly();
  if (!direct) ensureStyle();
  const ownerState = state;
  // 水はSETUP内の準備。既存の番号付き工程と進捗表示を保つ。
  // 説明文は water 専用（常設 brief と初回レッスン）を使い、setup の文は流用しない。
  const panel = stepPanel("setup", "水入れ", cs.mode === "tutorial"
    ? "スミ「水を注ぐと吸い感が重くなる。狙ったところで離せ」"
    : "長押しで注ぐ・こぼす。水量を決めてから配合へ進む", { brief: STEP_BRIEFS.water, lessonStep: "water" });
  const coached = cs.mode === "tutorial" && cs.onboarding === true;
  const lightLesson = lightDrawLesson(cs);
  if (lightLesson) {
    panel.dataset.lightBriefing = "true";
    try {
      if (!await explainTutorialStep(cs, "lightWater", "setup")) return;
    } finally {
      delete panel.dataset.lightBriefing;
    }
  } else if (cs.mode === "tutorial" && !coached && !await explainTutorialStep(cs, "water", "setup")) return;
  // DBG「自動で成功」は目安の真ん中で確定する（#3938。空のまま確定して「水なし」になっていた）。
  // 「自動で失敗」・手動は今の水量のまま（開始時は空）。
  const quantity = craftTest.auto && lightLesson ? (LIGHT_WATER_BAND.from + LIGHT_WATER_BAND.to) / 2
    : craftTest.auto === "good" ? WATER.neutral : cs.water;
  // ランクの見積もりは確定時と同じ式（手際の秒も含む）。注ぐ・こぼすまでは未採点のまま（#4559・#4567）。
  let view = null, level = null;
  const preview = () => {
    if (level === null) return;
    const reading = evaluateWater(level, view?.seconds ?? 0, view?.spilled ?? 0, cs.equip?.rig);
    // 最初の一滴で満タンにならないよう、下の黄色い線まで注いだ分を反映。吸い感そのものは採点しない。
    const progress = Math.min(1, Math.floor(100 * level / WATER.low) / 100);
    const last = cs.waterRankPreview;
    if (last?.score === reading.score && last.zone === reading.zone && last.progress === progress) return;
    cs.waterRankPreview = { ...reading, progress };
    refreshBench();
  };
  view = mountWater(panel, { quantity, coached, lightLesson, direct, guide: waterJudgeGuide(cs, state), isCurrent: () => state === ownerState && !!benchRoot(cs), onLevel(q) {
    level = q;
    preview();
  } });
  // 置いたまま考えている間も手際の減点が進むので、確定の瞬間に下がって見えないよう追いかける。
  const clock = setInterval(() => preview(), 500);
  if (panel.directCraft) panel.addGuideExtra([WATER_HELP]);
  else benchRoot(cs)?.querySelector(".bench-guide-tip > p")?.after(el("div.bench-guide-extra", [el("p", { text: WATER_HELP })]));
  if (craftTest.auto) queueMicrotask(view.confirm);
  try {
    cs.water = await view.result;
  } finally {
    clearInterval(clock);
    delete cs.waterRankPreview;
  }
  cs.waterResult = evaluateWater(cs.water, view.seconds, view.spilled, cs.equip?.rig);
  refreshBench();
  // 確定した水位を左の作業風景のボトル内部へ描く（本編・練習共通）。
  setBenchWater(cs);
  return cs.water;
}
