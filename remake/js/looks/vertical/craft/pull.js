// 半円の帯と針は、本編の成功帯・虹に届く範囲・針位置を表示する。
import { clamp, el } from "../../../core/util.js";
import { SE } from "../../../core/audio.js";
import { DB } from "../../../core/data.js";
import { state } from "../../../core/state.js";
import { equippedSkin, equippedHandleSkin } from "../../../core/tool-skins.js";
import { icon } from "../stage-kit.js";
import { portraitHose } from "./hose.js";
import { mountMouthpiece } from "./mouthpiece.js";
import { renderPullLeaves } from "./pull-leaves.js";
import { dragonBreath, portraitBreath } from "../../../craft/portrait-breath.js";
import { smokeAllowed, smokeLayer } from "../../../core/smoke.js";
import { legacyRoom, usesVersusBalance } from "../../../craft/versus-balance.js";
import { flavorLeafDescription, leafHpPercent, versusLeafPenalty } from "../../../craft/flavor-life.js";
import { setAttr, setData, setFlag, setText } from "../../../core/dom-write.js";
import { RUNAWAY_ALERT_MS, runawayDesign } from "../../../craft/runaway-cells.js";
import { PULL_DIAL_CELLS, pullRainbowGradient } from "../../../craft/art.js";

import { meterHtml, portraitTools } from "./art.js";
import { dragonLight } from "./dragon-light.js";
import { lightLayer, dialLight, meterLight } from "./hit-lights.js";

// 暴走マスの知らせは、マスが決まった時に数秒（RUNAWAY_ALERT_MS）だけ出して消す（ずっとは出さない。2026-12-09 オーナー指示）。
// 説明の間はまだマスが決まっていないので出さない（「暴走マス 0個」と出ていた）
const RUNAWAY_ALERT_FADE_MS = 500;
const FINISH_CUES = {
  platinum: { rank: 1, sound: () => SE.perfect() },
  optimal: { rank: 2, sound: () => SE.just() },
};

// art.js の meterHtml と中心 (100,100)、半径 60〜92 を共有。
const DIAL_BOX = "-1 -2 202 114";
const dialXY = (at, r) => [(100 - r * Math.cos(Math.PI * at)).toFixed(2), (100 - r * Math.sin(Math.PI * at)).toFixed(2)];
const dialArc = r => `M${dialXY(0, r)}A${r} ${r} 0 0 1 ${dialXY(1, r)}`;
const dialTicks = (n, start, end) => Array.from({ length: n + 1 }, (_, i) =>
  `M${dialXY(i / n, start)}L${dialXY(i / n, end)}`).join("");

function dialFaceHtml() {
  return `<svg viewBox="${DIAL_BOX}" class="vtc-pull-face" aria-hidden="true">
    <defs>
      <radialGradient id="vtc-pull-night" cx=".5" cy="1" r=".98"><stop stop-color="#484460"/><stop offset=".62" stop-color="#16182a"/><stop offset="1" stop-color="#111020"/></radialGradient>
      <linearGradient id="vtc-pull-gilt"><stop stop-color="#8a6347"/><stop offset=".23" stop-color="#fff9ca"/><stop offset=".57" stop-color="#bf874a"/><stop offset=".82" stop-color="#ffe7ad"/><stop offset="1" stop-color="#865237"/></linearGradient>
      ${pullRainbowGradient("vtc-pull-prism")}
    </defs>
    <path fill="url(#vtc-pull-night)" stroke="url(#vtc-pull-gilt)" d="${dialArc(99)}v11h-198Z"/>
    <g fill="none" stroke="url(#vtc-pull-gilt)" stroke-width=".5">
      <path d="${[97, 60, 57, 43, 41].map(dialArc).join("")}" opacity=".8"/>
      <path d="${dialTicks(PULL_DIAL_CELLS, 92, 96)}${dialTicks(PULL_DIAL_CELLS * 2, 94, 96)}"/>
      <path d="${dialTicks(PULL_DIAL_CELLS, 45, 47)}" opacity=".7"/>
      <path d="${dialTicks(4, 16, 38)}" opacity=".35"/>
    </g>
    <path class="vtc-pull-just" fill="none" stroke-width="2" stroke="#fff3cf"/>
    <path class="vtc-pull-critical" fill="none" stroke-width="4" stroke="#ffb435"/>
    <path class="vtc-pull-draw" fill="none" stroke-width="1.5" stroke-linecap="round" stroke="#ffd18a" pathLength="1" d="${dialArc(51)}"/>
    <text x="100" y="78" text-anchor="middle" font-size="8.4" fill="#f1ddbd" stroke="#212035" stroke-width="2" paint-order="stroke">キープ</text>
  </svg>`;
}

const DIAL_HAND = `<svg viewBox="${DIAL_BOX}">
  <path d="M100 3L96 66L100 100L104 66Z" stroke="#211627" fill="#ffcf77" stroke-width=".8"/>
  <path d="M100 5L98 67L100 86Z" fill="#fff5e0"/>
  <path d="M100 38L96.5 44L100 50L103.5 44Z" fill="#ff846e" stroke="#352330" stroke-width=".6"/>
</svg>`;

const DIAL_GLASS = `<svg viewBox="${DIAL_BOX}" class="vtc-pull-glass" aria-hidden="true">
  <circle cx="100" cy="100" r="10.5" stroke="#2b1a1f" fill="url(#vtc-pull-gilt)"/>
  <circle cx="100" cy="100" r="7.4" fill="#171626"/>
  <circle cx="100" cy="100" r="2.6" fill="#ffce84"/>
  <g class="vtc-pull-aim"></g>
</svg>`;

// 本編が目盛りを差し替えた時だけ、虹の中心に印を追加。位置や幅の再判定は行わない。
function decorateMeter(meter, step, gauge) {
  meter.setAttribute("viewBox", DIAL_BOX);
  // 暴走の「！」や針を隠さないよう、過熱するマスの外周だけに赤い縁と刻みを付ける。
  if (step.hotCells?.length) {
    const arc = step.hotCells.map(i => {
      const a = i / step.cellCount, b = (i + 1) / step.cellCount;
      return `M${dialXY(a, 95)}A95 95 0 0 1 ${dialXY(b, 95)}`;
    }).join("");
    const ticks = step.hotCells.map(i => {
      const at = (i + .5) / step.cellCount;
      return `M${dialXY(at - .009, 98)}L${dialXY(at, 92)}L${dialXY(at + .009, 98)}Z`;
    }).join("");
    meter.insertAdjacentHTML("beforeend", `<g class="vs-heat-risk">
      <path d="${arc}" stroke="#ff2447" stroke-width="7" fill="none"/>
      <path d="${ticks}" fill="#fff2ba" stroke="#780415" stroke-width=".7"/></g>`);
  }
  const arcs = ratio => step.bounds.flatMap((from, i, bounds) => {
    if (i % 2) return [];
    const to = bounds[i + 1];
    const inset = (to - from) * (1 - ratio) / 2;
    return `M${dialXY(from + inset, 58.5)}A58.5 58.5 0 0 1 ${dialXY(to - inset, 58.5)}`;
  });
  gauge.querySelector(".vtc-pull-just")?.setAttribute("d", arcs(1).join(""));
  gauge.querySelector(".vtc-pull-critical")?.setAttribute("d", step.criticalRatio ? arcs(step.criticalRatio).join("") : "");
  const aim = gauge.querySelector(".vtc-pull-aim");
  if (!aim) return;
  const [stop] = step.rainbowStops;
  if (!stop) { aim.replaceChildren(); return; }
  const at = (stop[0] + stop[1]) / 2;
  // 細い一マスでも全色が見えるよう、外周から内周へ虹を渡す。
  const gradient = meter.querySelector("#vtc-pull-rainbow");
  const [x1, y1] = dialXY(at, 92), [x2, y2] = dialXY(at, 60);
  for (const [name, value] of Object.entries({ x1, y1, x2, y2 })) gradient?.setAttribute(name, value);
  const [x, y] = dialXY(clamp(at, .075, .925), 49);
  aim.innerHTML = `<path d="M${dialXY(at - .025, 55)}L${dialXY(at, 61)}L${dialXY(at + .025, 55)}Z" fill="white" stroke="#211627" stroke-width=".6"/>
    <circle cx="${x}" cy="${y}" r="9.5" fill="url(#vtc-pull-prism)" stroke="#191523"/>
    <circle cx="${x}" cy="${y}" r="7.2" fill="#191523"/>
    <text x="${x}" y="${y}" dy=".35em" font-size="9" fill="#fff" text-anchor="middle">虹</text>`;
}

// VSは温度と提供の可否を別々に読む。虹に届く前も最低口数を満たせば提供できる。
function serveSignal(step, wear) {
  if (step.draw) return ["drawing", "吸い出し中"];
  if (step.completed < step.min) return ["locked", `提供まで あと${step.min - step.completed}口`];
  if (!step.canServe) return ["", ""];
  if (step.canPull && step.leafWillFail) return ["wear", "次の一口で葉HPが0に！"];
  if (step.tone === "optimal") return ["best", "今が出しどき！"];
  if (!step.canPull) return ["last", "吸い出し完了"];
  if (wear) return ["wear", "次の一口で葉が傷む"];
  return ["open", "提供できます"];
}
export const pullView = {
  id: "pull", step: "pull", intro: true,
  match: panel => panel.craftStep?.id === "pull",
  tutorial: ({ lines, extras }) => [
    ...lines.map(say => ({
      target: "gauge", say,
      label: say.includes("暴走マス") && runawayDesign() === "a" ? "赤でも「！」のマスは避けろ" : "",
    })),
    ...extras.map(line => ({ target: "gauge", ...line })),
  ],
  create({ cs } = {}) {
    const versus = cs?.practiceKind === "versus";
    const showDamage = versus && usesVersusBalance(cs);
    const art = new URL("previews/portrait-stage/img/", document.baseURI);
    const skin = equippedSkin(state, "hose");
    function portrait(pose, file) {
      const src = cs?.makerPoses?.hose?.[pose] ?? new URL(`${file}.webp`, art).href;
      const image = el("img", { src, alt: "" });
      return el("div.vtc-pull-pose." + pose, [image, portraitHose(image, pose, skin)]);
    }
    const pic = el("div.vtc-pull-art", [el("div.vtc-pull-sky", { "aria-hidden": "true" })]);
    // VSでは背後の目盛りを固定し、人物とホースと煙をひとまとめに呼吸させる。
    const actor = versus ? el("div.vs-pull-actor") : pic;
    if (versus) pic.append(actor);
    let unmountMouthpiece;
    if (cs?.craftPortrait) {
      actor.append(cs.makerPoses?.pull() ?? el("div.vd-pull-player", [cs.craftPortrait.cloneNode(false)]));
    } else {
      actor.append(portrait("hold", "craft-pull-hajime"), portrait("rest", "craft-pull-hajime-exhale"));
      unmountMouthpiece = mountMouthpiece(pic, equippedSkin(state, "mouthpiece"), equippedHandleSkin(state));
    }
    const smoke = el("div.vtc-pull-smoke");
    actor.append(smoke);
    if (cs?.makerPoses?.mouth) Object.assign(smoke.style, cs.makerPoses.mouth);
    const bands = el("div.vtc-pull-bands", { html: meterHtml(undefined, false) });
    bands.firstElementChild?.setAttribute("viewBox", DIAL_BOX);
    const pointer = el("div.vtc-pull-pointer", { "aria-hidden": "true", html: DIAL_HAND });
    const gauge = el("div.vtc-pull-dial", [bands, pointer]);
    gauge.insertAdjacentHTML("afterbegin", dialFaceHtml());
    gauge.insertAdjacentHTML("beforeend", DIAL_GLASS);
    const runawayAlert = el("div.vtc-runaway-alert", { role: "status", dataset: { test: "vt-pull-runaway-alert" } });
    const legend = el("div.vtc-pull-legend", [
      el("span", { text: "◀ 冷ます" }),
      el("span", { text: "キープ" }),
      el("span", { text: "温める ▶" }),
    ]);
    const life = el("span.vtc-pull-life", { role: "img" });
    if (versus) life.title = legacyRoom(cs) ? "葉HPが0%になると失敗します。"
      : "赤い縁は過熱。葉HPが減ると適温が狭まり、完成品質が下がります。冷ましても葉HPは戻りません。0%で失敗します。";
    const statusWord = el("strong"), statusTarget = el("span.vtc-pull-target");
    const omen = el("strong", { dataset: { tone: "danger", test: "vt-pull-omen" } });
    const showOmen = word => setText(omen, word ? "→ " + word : "");
    const tempLabel = el("span", "温度");
    const status = el("div.vtc-pull-status", [tempLabel, statusWord, omen, statusTarget]);
    if (versus) {
      statusTarget.setAttribute("role", "status");
      statusTarget.setAttribute("aria-atomic", "true");
      tempLabel.className = "vs-temp-label";
      tempLabel.insertAdjacentHTML("afterbegin", `<svg viewBox="0 0 16 24" aria-hidden="true">
        <path d="M4.7 13V5a3.3 3.3 0 0 1 6.6 0v8a5.3 5.3 0 1 1-6.6 0Z" fill="none" stroke="currentColor" stroke-width="1.8"/>
        <path d="M8 7v10" stroke="currentColor" stroke-width="2.5"/><circle cx="8" cy="17" r="2.8" fill="currentColor"/>
      </svg>`);
    }
    const countNum = el("b");
    const countLabel = el("span", { role: "status", text: "吸った回数" });
    const countBox = el("div.vtc-pull-count", [countLabel, countNum]);
    let shownBounds, shownStops, shownCount;
    let alertKey = "", alertFrame = 0, alertTimers = [], advice = "";
    const setClass = (node, name, on) => {
      if (node.classList.contains(name) !== on) node.classList.toggle(name, on);
    };
    const clearAlertTimers = () => {
      if (alertFrame) cancelAnimationFrame(alertFrame);
      alertTimers.forEach(clearTimeout);
      alertTimers = [];
    };
    /** 被弾の数と決まった暴走マスの数が替わった時だけ出し直し、RUNAWAY_ALERT_MS 後に薄れて消える。 */
    function showRunawayAlert(hits, cells) {
      const key = hits && cells ? `${hits}|${cells}` : "";
      if (key === alertKey) return;
      alertKey = key;
      clearAlertTimers();
      // 短いカウントやスキップ時も、止められる最初の瞬間には全ての危険が見えるようにする。
      setClass(gauge, "runaway-ready", !!key);
      runawayAlert.classList.remove("leaving");
      const warning = !versus && runawayDesign() === "a"
        ? `被弾${hits}回 → 暴走${cells}個　！を避けろ`
        : `蒸らし被弾 ${hits}回 → 暴走マス ${cells}個`;
      setText(runawayAlert, key ? warning : "");
      if (!key) return;
      // カウント明けの重い描画に表示時間を取られないよう、次のフレームから計る。
      alertFrame = requestAnimationFrame(() => {
        alertFrame = 0;
        alertTimers.push(setTimeout(() => runawayAlert.classList.add("leaving"), RUNAWAY_ALERT_MS));
        alertTimers.push(setTimeout(() => { runawayAlert.classList.remove("leaving"); setText(runawayAlert, ""); },
          RUNAWAY_ALERT_MS + RUNAWAY_ALERT_FADE_MS));
      });
    }
    const actions = el("div.vtc-pull-actions");
    const rig = el("span.vtc-pull-rig", { hidden: true });
    const ctrl = el("div.vtc-pull-controls", [rig, legend, runawayAlert, gauge, life, status, countBox, actions]);
    const leafHit = showDamage && el("div.vs-leaf-hit", { role: "status", "aria-atomic": "true" });
    if (leafHit) ctrl.append(leafHit);
    let hitTimer;
    function flashDamage({ cause, hpLoss }) {
      clearTimeout(hitTimer);
      const leaf = life.querySelector("img");
      const burst = el("div.vs-leaf-burst", [
        leaf?.cloneNode(),
        el("div", [el("strong", "香りが飛んだ！"), el("span", `${cause}で葉HP −${hpLoss}％`)]),
      ]);
      leafHit.replaceChildren(burst);
      hitTimer = setTimeout(() => leafHit.replaceChildren(), 2100);
    }
    let panel, step, buttons = [], layer, poseTimer;
    let lastDeg = "", bestCue = 0;
    const rotatePointer = (at) => {
      const deg = (at * 180 - 90).toFixed(2);
      if (deg === lastDeg) return;
      lastDeg = deg;
      setData(pointer, "pos", (at * 100).toFixed(2));
      pointer.style.transform = `rotate(${deg}deg) translateZ(0)`;
    };
    function endPose() {
      clearTimeout(poseTimer);
      pic.classList.remove("exhaling");
    }
    function clearPlume() {
      endPose();
      layer?.destroy();
      layer = null;
      delete smoke.dataset.fullPlume;
      smoke.style.removeProperty("--plume-strength");
    }
    let lights;
    function showHit(anchor, width, duration, paint, originY) {
      lights ??= lightLayer(ctrl.closest(".vtc"), panel);
      lights.show(anchor, width, duration, paint, originY);
    }
    function inhale(detail) {
      setText(countLabel, "吸った回数");
      if (detail?.tone) {
        const rainbow = detail.tone === "optimal";
        // DIAL_BOX の回転中心 (100,100) は左上から (101,102)。
        showHit(gauge, 202, rainbow ? 940 : 700, dialLight(detail.at, rainbow), 102);
      }
      if (layer?.canvas.classList.contains("dragon")) clearPlume();
      else endPose();
    }
    function leaveHiddenPull() {
      if (document.hidden && panel?.dataset.step === "pull") clearPlume();
    }
    function exhale(detail) {
      clearPlume();
      if (leafHit && detail.leafHit) flashDamage(detail.leafHit);
      const fullPlume = panel?.dataset.step === "pull";
      // 演出軽減時にも、次の一口まで今回の手応えを残す。残りの口数・提供の案内はそのまま。
      const ring = detail.rings === 2 ? "双煙" : detail.rings ? "煙の輪" : "";
      setText(countLabel, [detail.critical && "会心", ring].filter(Boolean).join("・") || "吸った回数");
      if (document.hidden) return;
      // 一つの工程の中で同じ帯の音を繰り返さず、より良い帯に入ると鳴らす。
      const cue = FINISH_CUES[detail.tone];
      if (cue) {
        const now = ctrl.closest(".vtc")?.querySelector(".vtc-thermo:not([hidden]) .vtc-th-now:not([hidden])");
        showHit(now, 34, 680, meterLight(detail.tone === "optimal"));
      }
      if (cue && cue.rank > bestCue) {
        bestCue = cue.rank;
        cue.sound();
      }
      pic.classList.add("exhaling");
      const dragon = fullPlume && detail.dragonSmoke;
      const { breaths, strength } = dragon
        ? { breaths: dragonBreath(detail.color) }
        : portraitBreath(detail.temp, detail, { ...detail, x: .34, y: .62, fullPlume });
      const duration = Math.max(...breaths.map(b => (b.delay || 0) + (b.dur || 0)));
      const animate = smokeAllowed() && !document.body.classList.contains("reduce-shake");
      // 龍の目が光る前にホースをくわえ直さないよう、低速端末でも煙の時計に合わせる。
      if (!dragon || !animate) poseTimer = setTimeout(endPose, duration * 1000 + 1100);
      if (animate) {
        if (strength) {
          smoke.dataset.fullPlume = "";
          smoke.style.setProperty("--plume-strength", strength);
        }
        layer = smokeLayer(smoke, {
          zIndex: 1, className: dragon ? "pull-smoke dragon" : "pull-smoke", gridScale: .5,
          afterPaint: dragon ? dragonLight(breaths, { chime: SE.boardCommit, endPose }) : undefined,
        });
        if (dragon) layer.canvas.dataset.test = "pull-dragon-smoke";
        const active = layer;
        active.breathe(breaths).then(ok => {
          if (!ok && layer === active) clearPlume();
        });
      }
    }
    function emit(name, detail) {
      if (name === "pull-inhale") {
        setData(ctrl, "draw", step.draw);
        ctrl.style.setProperty("--draw-duration", `${step.duration}ms`);
        inhale(detail);
      } else exhale(detail);
      ctrl.dispatchEvent(new CustomEvent(name, { detail }));
    }
    function action(kind, run, slots, tool) {
      const timed = kind !== "serve";
      const activate = () => {
        if (button.isConnected && !button.disabled && !button.closest("[inert]") && panel.craftStep === step) run();
      };
      const button = el(`button.vtc-bench-button${kind === "stop" ? ".vtc-cta" : ""}`, { type: "button", dataset: { test: "vt-pull-" + kind },
        onclick: event => { if (!timed || event.detail === 0) activate(); } });
      // 判定はタップを離す前、指を置いた瞬間。キーボードと支援技術は click で同じ操作を行う。
      if (timed) button.addEventListener("pointerdown", event => {
        if (event.button === 0) { event.preventDefault(); activate(); }
      });
      if (tool) button.append(el("span.vtc-pull-icon", { html: portraitTools[tool] }));
      if (versus && !timed) button.append(el("span.vs-serve-lock", { html: icon("lock") }));
      const label = el("span.vtc-pull-label"), dots = el("span.vtc-pull-pips", { "aria-hidden": "true" });
      for (let i = 0; i < slots; i++) dots.append(el("i"));
      button.append(label, dots);
      return { button, kind, label, dots };
    }
    function bind(next) {
      if (alertKey) showRunawayAlert(0, 0);
      step = next;
      setText(countLabel, "吸った回数");
      setData(ctrl, "care", String(step.care));
      if (!step.care) document.addEventListener("visibilitychange", leaveHiddenPull);
      rig.hidden = !step.rigBonus;
      if (step.rigBonus) rig.replaceChildren(
        el("span", { text: DB.equipById?.[cs?.equip?.rig]?.name || "台の効果" }),
        el("b", { text: `針の往復時間＋${step.rigBonus}%` }),
      );
      buttons = [action("stop", step.pull, step.limit, "mouthpiece")];
      // VSは口数の目盛りを上に置き、下段を2つの操作だけに使う。吸うボタンと同じ目盛りを移す。
      if (versus) {
        countBox.replaceChildren("口数", countNum, buttons[0].dots);
        shownCount = undefined;
      }
      if (step.deep) buttons.push(action("deep", step.deep, 0));
      buttons.push(action("serve", step.serve, step.min, "serve"));
      actions.replaceChildren(...buttons.map(item => item.button));
      Object.assign(gauge.dataset, { downEnd: step.edges[0], keepEnd: step.edges[1], cellCount: step.cellCount });
      // 針と、その位置で止めたときの予兆は本編の時計で直接動かす。
      step.move = rotatePointer;
      step.onOmen = showOmen;
      showOmen(step.omen);
      step.emit = emit;
      rotatePointer(step.pos);
    }
    function showDial() {
      const { bounds, edges, rainbowStops, platinumStops, runawayCells, design, cellCount } = step;
      if (shownBounds === bounds && shownStops === rainbowStops) return;
      shownBounds = bounds;
      shownStops = rainbowStops;
      if (runawayCells.length) setData(gauge, "runawayDesign", design);
      setData(gauge, "rainbowStops", rainbowStops.length ? JSON.stringify(rainbowStops) : "");
      setData(gauge, "platinumStops", platinumStops.length ? JSON.stringify(platinumStops) : "");
      bands.innerHTML = meterHtml(bounds, false, edges, {
        cellCount, rainbowStops, platinumStops, runawayCells, runawayDesign: design,
      });
      decorateMeter(bands.firstElementChild, step, gauge);
    }
    return {
      pic, ctrl, spots: { gauge: [legend, gauge], actions, life },
      leave() {
        lights?.dispose();
        unmountMouthpiece?.();
        clearTimeout(hitTimer);
        clearAlertTimers();
        clearPlume();
        document.removeEventListener("visibilitychange", leaveHiddenPull);
        if (step?.move === rotatePointer) step.move = null;
        if (step?.onOmen === showOmen) step.onOmen = null;
        if (step?.emit === emit) step.emit = null;
      },
      coach(bench) {
        return (!versus && step?.lessonAdvice) || advice || step?.rainbowTip || bench.craftHint || "";
      },
      thermo: () => step?.thermometer,
      // 提供の結果を出すのと同時に煙を消す。次の確認まで待つと、提供画面に1コマ重なる。
      showResult() {
        if (layer && !step?.care && panel?.craftResult) clearPlume();
      },
      sync(next) {
        panel = next;
        if (!panel.craftStep) return;
        if (step !== panel.craftStep) bind(panel.craftStep);
        const { care, completed, limit, min, canServe, canPull, serveLabel, tone, draw } = step;
        const remaining = min - completed;
        showDial();
        // 盤はカウントダウン中に決まる。個数の通知は「吸う」が使えるようになってから4秒。
        if (canPull && step.steamHits && !alertKey) showRunawayAlert(step.steamHits, step.runawayCells.length);
        if (step.showLeaves) {
          renderPullLeaves(life, cs.leaf);
          if (versus && cs.leaf) {
            const hp = leafHpPercent(cs.leaf);
            const loss = showDamage && versusLeafPenalty(cs.leaf);
            setData(life, "hp", `葉HP ${hp}%`);
            if (showDamage) setData(life, "loss", loss ? `品質 −${loss}` : "");
            setAttr(life, "aria-label", `葉のHPは残り${hp}%。${loss ? `完成品質マイナス${loss}点。` : ""}${flavorLeafDescription(cs.leaf)}`);
          }
        }
        setText(countNum, `${completed} / ${limit}`);
        const wearNext = canPull && step.nextWear() > 0;
        if (versus) {
          const [signal, message] = serveSignal(step, wearNext);
          const word = tone === "platinum" ? "虹に近い" : tone === "optimal" ? "最適温" : tone === "ok" ? "適温" : step.word;
          setText(statusWord, word);
          setText(statusTarget, message);
          setData(ctrl, "signal", signal);
          setClass(statusTarget, "ready", signal === "best" || signal === "last");
          setClass(countBox, "leaf-risk", wearNext);
        } else {
          const ready = !care && canServe && (tone === "optimal" || tone === "platinum");
          setText(statusWord, step.word);
          setClass(statusTarget, "ready", ready);
          const finish = care ? "終了可" : cs.mode === "home" ? "完成" : "提供";
          setText(statusTarget, ready ? `${finish}できます` : remaining > 0 ? `あと${remaining}口で${finish}` : `残り ${Math.max(0, limit - completed)} 口`);
        }
        setData(statusWord, "tone", tone);
        setData(ctrl, "draw", draw);
        if (!versus && step.lessonAdvice) advice = "";
        else if (step.drawStatus) advice = step.drawStatus;
        else if (completed && tone === "optimal") advice = remaining > 0 ? "虹だ！ その調子だ" : `虹に届いた！「${serveLabel}」で仕上げよう`;
        else if (!versus && completed && tone === "platinum") advice = remaining > 0 ? "うまい！ いい煙だ" : "いい煙だ！ これでいこう";
        else if (completed === limit) advice = `「${serveLabel}」で完了しよう`;
        else if (tone === "attack") advice = "";
        else if (step.rainbowStops.length) advice = "虹の星に針が来たら「吸う」を押そう";
        else if (versus && tone === "platinum") advice = "あと少し！ 虹を狙おう";
        else if (tone === "cool" || tone === "cold") advice = "右の赤で吸って 虹に近づけよう";
        else if (tone === "hot" || tone === "danger") advice = "左の青で吸って 虹に近づけよう";
        else advice = "";
        for (const { button, kind, label, dots } of buttons) {
          const serve = kind === "serve";
          const cool = versus && serve && canServe && (tone === "cool" || tone === "cold");
          const text = serve ? (cool ? "ぬるいまま提供" : serveLabel) : kind === "deep" ? "ズボー" : draw ? "吸っている…" : "吸う";
          setText(label, kind === "stop" ? "吸う" : text);
          if (serve) {
            setData(button, "coolWarning", cool);
            setClass(button, "lesson-serve-cue", !versus && step.cue);
            setClass(button, "gold-finish", !versus && canServe && tone === "platinum");
            setClass(button, "rainbow-finish", canServe && tone === "optimal");
          }
          // 次の一口で葉を消耗するときだけ、吸う操作のそばに印を出す。提供の合図は残す。
          // 調整は一口ごとに減り、安全な口数を超えると倍（−2）になる。
          const wear = !serve && wearNext, over = completed + 1 > step.safeLimit, risk = wear && over;
          setClass(button, "leaf-risk", wear);
          setClass(button, "double", risk && care);
          const progress = versus && serve && remaining > 0 ? "あと" + remaining + "口" : dots.children.length ? " " + completed + "口" : "";
          setAttr(button, "aria-label", text + progress + (risk ? "、次の一口で葉が傷みます" : wear ? "、次の一口で葉が減ります" : ""));
          if (shownCount !== completed) {
            for (let i = 0; i < dots.children.length; i++) setClass(dots.children[i], "on", i < completed);
          }
          setFlag(button, "disabled", serve ? !canServe : !canPull);
        }
        shownCount = completed;
      },
    };
  },
};
