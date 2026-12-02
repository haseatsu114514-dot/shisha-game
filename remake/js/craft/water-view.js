import { el } from "../core/util.js";
import { buildVersioned } from "../core/asset-version.js";
import { modal } from "../core/ui.js";
import { state } from "../core/state.js";
import { SE } from "../core/audio.js";
import { stepPanel, benchRoot, craftTest, setBenchWater, explainTutorialStep, refreshBench } from "./session.js";
import { STEP_BRIEFS } from "./bench-ui.js";
import { waterQuantity, changeWater, waterComfort, waterDrainStrength, waterZone, evaluateWater, STEM_TIP, WATER } from "./water.js";

function ensureStyle() {
  if (document.querySelector('link[data-craft-water]')) return;
  const link = el("link", { rel: "stylesheet", href: buildVersioned(new URL("../../css/craft-water.css", import.meta.url).href), "data-craft-water": "" });
  document.head.append(link);
}

// 操作の説明。スマホでは画面に出さず「?」で読む（craft-landscape.css・#2729 の基本画面はスッキリ）。PCは画面にも残す。
const WATER_HELP = "注ぐ・こぼすは長押し。長くこぼすほどボトルが傾きます。こぼした量は減点です。";

// 入力と波はこの画面だけの寿命。確定時に返すのは実qだけ。
// 開始時は空（0）。途中再開はcs.waterの実量をそのまま渡すので保たれる。
export function mountWater(panel, { quantity = 0, isCurrent = () => true, signal, onLevel, coached = false } = {}) {
  let q = waterQuantity(quantity), direction = null, input = null, last = null;
  let held = 0, spilled = 0;
  let elapsed = 0, clockStart = null;
  let raf = 0, done = false, wave = 0, velocity = 0, nextWaterSound = 0;
  let resolve, reject;
  const result = new Promise((yes, no) => { resolve = yes; reject = no; });
  const listeners = [];
  const listen = (target, type, fn, options) => {
    const settings = typeof options === "boolean" ? { capture: options } : options;
    target.addEventListener(type, fn, settings);
    listeners.push(() => target.removeEventListener(type, fn, settings));
  };
  const fill = el("div.craft-water-fill");
  const level = el("div.craft-water-level", { "aria-hidden": "true" });
  const target = el("div.craft-water-target", { "aria-hidden": "true" });
  target.style.bottom = `${WATER.neutral * 100}%`;
  const tip = el("div.craft-water-tip", { text: "ステムの先", dataset: { test: "water-tip" } });
  tip.style.bottom = `${STEM_TIP * 100}%`;
  const bandMark = (low, high, precise = false) => {
    const mark = el(precise ? "div.craft-water-band.precise" : "div.craft-water-band", { "aria-hidden": "true" });
    mark.style.bottom = `${Math.round(low * 100)}%`;
    mark.style.height = `${Math.round((high - low) * 100)}%`;
    return mark;
  };
  const meter = el("div.craft-water-meter", { role: "meter", "aria-label": "水量", "aria-valuemin": 0, "aria-valuemax": 100, dataset: { test: "water-meter" } }, [
    fill, bandMark(WATER.low, WATER.high), bandMark(WATER.preciseLow, WATER.preciseHigh, true), target, level, tip,
  ]);
  const status = el("span.craft-water-status", { dataset: { test: "water-status" } });
  const spill = el("small.craft-water-loss", { hidden: true, dataset: { test: "water-loss" } });
  const pour = el("button.btn", { type: "button", text: "注ぐ（長押し）", dataset: { test: "water-pour" } });
  const drain = el("button.btn", { type: "button", text: "こぼす（長押し）", dataset: { test: "water-drain" } });
  const confirm = el("button.btn.primary", { type: "button", text: "この水量で進む", dataset: { test: "water-confirm" } });
  const coach = coached ? el("div.water-coach", { role: "status", dataset: { test: "water-coach" },
    text: "「注ぐ」を長押しだ。線のあたりで離してみろ" }) : null;
  const root = el("section.craft-water", { dataset: { test: "water-step" } }, [
    el("div.craft-water-display", [meter, el("div.craft-water-reading", [status, spill, coach || el("p", { text: "外の帯が目安。内側の細い帯が理想" })])]),
    el("p.craft-water-help", { text: WATER_HELP }),
    el("div.craft-water-actions", [pour, drain, confirm]),
  ]);
  panel.append(root);
  const available = () => !done && root.isConnected && isCurrent() && !document.hidden
    && !panel.closest('[inert], .done') && !document.querySelector('#modal.show, .bench-guide[open], .bench-condition[open]');
  function syncClock() {
    const now = performance.now();
    if (available()) {
      clockStart ??= now;
    } else if (clockStart !== null) {
      elapsed += now - clockStart;
      clockStart = null;
    }
  }
  let drawnQuantity = null, drawnWave = null, drawnZone = null, drawnFlow = null, drawnTilt = null, drawnSpilled = null;
  function render() {
    if (drawnQuantity !== q) {
      fill.style.height = `${q * 100}%`;
      level.style.bottom = `${q * 100}%`;
      level.hidden = q === 0;
      meter.setAttribute("aria-valuenow", String(q * 100));
      drawnQuantity = q;
      onLevel?.(q, spilled);
    }
    const percent = Math.ceil(spilled * 100 - 1e-8);
    if (drawnSpilled !== percent) {
      root.dataset.spilled = String(percent);
      spill.hidden = !percent;
      spill.textContent = percent ? `こぼした量 ${percent}%` : "";
      drawnSpilled = percent;
    }
    const visibleWave = Math.round(wave * 100) / 100;
    if (drawnWave !== visibleWave) {
      fill.style.setProperty("--water-wave", `${visibleWave}px`);
      drawnWave = visibleWave;
    }
    const zone = waterZone(q);
    const band = waterComfort(q).band;
    if (drawnZone !== zone || status.dataset.band !== band) {
      status.dataset.band = band;
      status.textContent = band === "none" ? "ステムに届いていない"
        : { low: "水が少ない", ideal: "目安の範囲", precise: "理想の水位", high: "水が多い" }[zone];
      root.dataset.zone = zone;
      meter.setAttribute("aria-valuetext", status.textContent);
      if (coach && direction && drawnZone !== zone) coach.textContent = {
        low: "もう少しだ。細い線を見てみろ", ideal: "線が近いぞ。そろそろだ",
        precise: "そこだ。今、離してみろ", high: "行き過ぎたな。「こぼす」で戻せるぞ",
      }[zone];
      drawnZone = zone;
    }
    const flow = direction || "stopped";
    if (drawnFlow !== flow) { root.dataset.flow = flow; drawnFlow = flow; }
    const tilt = direction === "drain" && q > 0 ? Math.round(waterDrainStrength(held) * 100) : 0;
    if (drawnTilt !== tilt) {
      root.dataset.tilt = String(tilt);
      meter.style.setProperty("--water-tilt", `${tilt * .10}deg`);
      drawnTilt = tilt;
    }
  }
  function advance(now) {
    if (direction && last !== null) {
      const dt = Math.max(0, now - last) / 1000;
      const next = changeWater(q, direction, dt, held);
      if (direction === "drain") spilled += q - next;
      q = next;
      held += dt;
    }
    last = now;
  }
  function stop() {
    if (direction) {
      advance(performance.now());
      velocity += direction === "pour" ? 12 : -9;
      if (coach) coach.textContent = {
        low: "もう少し注いでみろ。細い線までだ",
        ideal: "目安に入ったぞ。細い帯に寄せてもいい",
        precise: "そこだ。いい水位だな。「決定」で進もう",
        high: "少し多いな。「こぼす」を短く押してみろ",
      }[waterZone(q)];
    }
    direction = null; input = null; last = null; held = 0;
    render();
    if (Math.abs(wave) >= 0.01 || Math.abs(velocity) >= 0.01) wake();
  }
  function start(flow, token) {
    if (!available() || input) return;
    direction = flow; input = token; last = performance.now();
    if (q !== (flow === "pour" ? 1 : 0)) { SE.pour(); nextWaterSound = last + 260; }
    velocity += flow === "pour" ? 15 : -12;
    render();
    wake();
  }
  for (const [button, flow] of [[pour, "pour"], [drain, "drain"]]) {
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
  for (const type of ["pointerup", "pointercancel"]) listen(window, type, event => {
    if (input === `pointer:${event.pointerId}`) stop();
  }, true);
  listen(window, "keyup", event => { if (input === `key:${event.key}`) stop(); }, true);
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
    stop(); done = true; syncClock(); cleanup(); confirm.disabled = true;
    resolve(q);
  }
  function cancel() {
    if (done) return;
    stop(); done = true; cleanup();
    reject(new DOMException("Water step interrupted", "AbortError"));
  }
  listen(confirm, "click", async () => {
    if (!available()) return;
    stop();
    if (q === 0) {
      const accepted = await modal({
        title: "水が入っていません",
        options: [
          { label: "水なしで進む", value: true, test: "water-empty-accept" },
          { label: "水入れに戻る", value: false, primary: true, test: "water-empty-back" },
        ],
      });
      if (!accepted) return;
    }
    finish();
  });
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
    if (direction && q !== (direction === "pour" ? 1 : 0) && now >= nextWaterSound) {
      SE.pour(); nextWaterSound = now + 260;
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
  ensureStyle();
  const ownerState = state;
  // 水はSETUP内の準備。既存の番号付き工程と進捗表示を保つ。
  // 説明文は water 専用（常設 brief と初回レッスン）を使い、setup の文は流用しない。
  const panel = stepPanel("setup", "水入れ", cs.mode === "tutorial"
    ? "スミ「細い線に合わせて、一度で止めろ。水位だけじゃなく、手際も見られてるぞ」"
    : "長押しで注ぐ・こぼす。水量を決めてから配合へ進む", { brief: STEP_BRIEFS.water, lessonStep: "water" });
  const coached = cs.mode === "tutorial" && cs.onboarding === true;
  if (cs.mode === "tutorial" && !coached && !await explainTutorialStep(cs, "water", "setup")) return;
  // DBG「自動で成功」は目安の真ん中で確定する（#3938。空のまま確定して「水なし」になっていた）。
  // 「自動で失敗」・手動は今の水量のまま（開始時は空）。
  const quantity = craftTest.auto === "good" ? WATER.neutral : cs.water;
  // ランクの見積もりは確定時と同じ式（手際の秒も含む）。注ぐ・こぼすまでは未採点のまま（#4559・#4567）。
  let view = null, level = null;
  const preview = () => {
    if (level === null) return;
    const reading = evaluateWater(level, view?.seconds ?? 0, view?.spilled ?? 0);
    if (cs.waterRankPreview?.score === reading.score && cs.waterRankPreview.zone === reading.zone) return;
    cs.waterRankPreview = reading;
    refreshBench();
  };
  view = mountWater(panel, { quantity, coached, isCurrent: () => state === ownerState && !!benchRoot(cs), onLevel(q, spilled) {
    if (level === null && q === waterQuantity(quantity ?? 0) && !spilled) return; // mountWater と同じく未設定は空から
    level = q;
    preview();
  } });
  // 置いたまま考えている間も手際の減点が進むので、確定の瞬間に下がって見えないよう追いかける。
  const clock = setInterval(() => preview(), 500);
  benchRoot(cs)?.querySelector(".bench-guide-tip > p")?.after(el("div.bench-guide-extra", [el("p", { text: WATER_HELP })]));
  if (craftTest.auto) queueMicrotask(view.confirm);
  try {
    cs.water = await view.result;
  } finally {
    clearInterval(clock);
    delete cs.waterRankPreview;
  }
  cs.waterResult = evaluateWater(cs.water, view.seconds, view.spilled);
  refreshBench();
  // 確定した水位を左の作業風景のボトル内部へ描く（本編・練習共通）。
  setBenchWater(cs);
  return cs.water;
}
