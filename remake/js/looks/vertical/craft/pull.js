// 半円の帯と針は、本編の成功帯・虹に届く範囲・針位置を表示する。
import { clamp, el } from "../../../core/util.js";
import { SE } from "../../../core/audio.js";
import { DB } from "../../../core/data.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { dragonBreath, portraitBreath } from "../../../craft/portrait-breath.js";
import { smokeAllowed, smokeLayer } from "../../../core/smoke.js";
import { setAttr, setData, setFlag, setText } from "../../../core/dom-write.js";
import { RUNAWAY_ALERT_MS } from "../../../craft/runaway-cells.js";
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
  <path fill="#ffce84" d="M100 93L102 98L106 100L102 102L100 107L98 102L94 100L98 98Z"/>
  <g class="vtc-pull-aim"></g>
</svg>`;

// 本編が目盛りを差し替えた時だけ、虹の中心に印を追加。位置や幅の再判定は行わない。
function decorateMeter(meter, dialWrap, gauge) {
  if (!meter || !dialWrap) return;
  meter.setAttribute("viewBox", DIAL_BOX);
  const just = Array.from(dialWrap.querySelectorAll(".pg-just"), node => {
    const { from, to } = node.dataset;
    return `M${dialXY(from, 58.5)}A58.5 58.5 0 0 1 ${dialXY(to, 58.5)}`;
  });
  gauge.querySelector(".vtc-pull-just")?.setAttribute("d", just.join(""));
  const aim = gauge.querySelector(".vtc-pull-aim");
  if (!aim) return;
  const [stop] = JSON.parse(dialWrap.dataset.rainbowStops || "[]");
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

export const pullView = {
  id: "pull", step: "pull", intro: true,
  match: panel => !!panel.querySelector(".pull, :scope > .result-card"),
  tutorial: ({ lines, extras }) => [
    ...lines.map(say => ({ target: "gauge", say })),
    ...extras.map(line => ({ target: "gauge", ...line })),
  ],
  create({ cs } = {}) {
    const art = new URL("previews/portrait-stage/img/", document.baseURI);
    // 調整を吸わずに戻した結果では、ホースをくわえた絵ではなく、炭焼きと同じトングを持つ立ち姿（stand）にする
    const pic = el("div.vtc-pull-art", [
      el("div.vtc-pull-sky", { "aria-hidden": "true" }),
      ...[["hold", "craft-pull-hajime"], ["rest", "craft-pull-hajime-exhale"], ["stand", "craft-coal-hajime"]].map(([pose, file]) =>
        el("img." + pose, { src: new URL(`${file}.webp`, art).href, alt: "" })),
    ]);
    const smoke = el("div.vtc-pull-smoke");
    pic.append(smoke);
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
    const statusWord = el("strong"), statusTarget = el("span.vtc-pull-target");
    const status = el("div.vtc-pull-status", [el("span", "温度"), statusWord, statusTarget]);
    const countNum = el("b");
    const countBox = el("div.vtc-pull-count", ["吸った回数", countNum]);
    let leafSignature = "", bandSignature = "", decoratedMeter = null, sourceNeedle = null, shownCount;
    let alertKey = "", alertTimers = [], advice = "";
    let lastRunawayRaw = "", lastRunawayCount = 0;
    let sourceThermo = null, justNodes = [], pullCountWrap = null, countEl = null, pips = [];
    let serveSource = null, serveLabelNode = null, readoutEl = null, drawStatusEl = null, leafIcon = null;
    const setClass = (node, name, on) => {
      if (node.classList.contains(name) !== on) node.classList.toggle(name, on);
    };
    const clearAlertTimers = () => { alertTimers.forEach(clearTimeout); alertTimers = []; };
    /** 被弾の数と決まった暴走マスの数が替わった時だけ出し直し、RUNAWAY_ALERT_MS 後に薄れて消える。 */
    function showRunawayAlert(hits, cells) {
      const key = hits && cells ? `${hits}|${cells}` : "";
      if (key === alertKey) return;
      alertKey = key;
      clearAlertTimers();
      runawayAlert.classList.remove("leaving");
      setText(runawayAlert, key ? `蒸らし被弾 ${hits}回 → 暴走マス ${cells}個` : "");
      if (!key) return;
      alertTimers.push(setTimeout(() => runawayAlert.classList.add("leaving"), RUNAWAY_ALERT_MS));
      alertTimers.push(setTimeout(() => { runawayAlert.classList.remove("leaving"); setText(runawayAlert, ""); },
        RUNAWAY_ALERT_MS + RUNAWAY_ALERT_FADE_MS));
    }
    const actions = el("div.vtc-pull-actions");
    const rig = el("span.vtc-pull-rig", { hidden: true });
    const ctrl = el("div.vtc-pull-controls", [rig, legend, runawayAlert, gauge, life, status, countBox, actions]);
    let panel, sourceBench, buttons = [], sourceDial, sourcePlay, layer, poseTimer;
    let lastDeg = "", bestCue = 0;
    const rotatePointer = (at) => {
      const deg = (at * 180 - 90).toFixed(2);
      if (deg === lastDeg) return;
      lastDeg = deg;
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
      delete smoke.dataset.rainbow;
      smoke.style.removeProperty("--plume-strength");
    }
    let lights;
    function showHit(anchor, width, duration, paint, originY) {
      lights ??= lightLayer(ctrl.closest(".vtc"), panel);
      lights.show(anchor, width, duration, paint, originY);
    }
    function inhale({ detail }) {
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
    function exhale({ detail }) {
      clearPlume();
      const fullPlume = panel?.dataset.step === "pull";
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
        // 煙の量と寿命を変えず、虹は吐き始めから順に色を送る。
        if (detail.tone === "optimal") {
          smoke.dataset.rainbow = "";
          const colors = [[[1,.34,.51], [1,.69,.25]], [[1,.9,.42], [.3,1,.78]], [[.29,.86,1], [.7,.48,1]]];
          if (dragon) {
            // 曲線を分割すると吐き始めに戻るので、尾・胴・頭の順に色を渡す。
            for (const b of breaths) b.colors = colors[b.delay < .4 ? 0 : b.delay < .9 ? 1 : 2];
          } else {
            const plume = breaths.shift();
            breaths.unshift(...colors.map((pair, i) => ({ ...plume, vivid: true, colors: pair,
              dur: plume.dur / 3, delay: i * plume.dur / 3 })));
          }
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
    return {
      pic, ctrl, spots: { gauge: [legend, gauge] },
      leave() {
        lights?.dispose();
        clearAlertTimers();
        alertKey = "";
        advice = "";
        decoratedMeter = null;
        delete ctrl.dataset.care;
        delete ctrl.dataset.draw;
        clearPlume();
        document.removeEventListener("visibilitychange", leaveHiddenPull);
        if (sourceNeedle && sourceNeedle._onMove === rotatePointer) sourceNeedle._onMove = null;
        sourceNeedle = null;
        sourceDial = null;
        sourceThermo = null;
        justNodes = [];
        pullCountWrap = countEl = serveSource = serveLabelNode = readoutEl = drawStatusEl = leafIcon = null;
        pips = [];
        lastRunawayRaw = "";
        lastRunawayCount = 0;
        lastDeg = "";
        sourceBench?.removeAttribute("data-portrait-pull");
        sourcePlay?.removeEventListener("pull-exhale", exhale);
        sourcePlay?.removeEventListener("pull-inhale", inhale);
        sourcePlay = null;
      },
      coach(bench) {
        const lesson = sourcePlay?.dataset.lessonAdvice;
        if (lesson) return lesson;
        if (advice) return advice;
        const tip = sourceDial?.parentElement?.dataset.rainbowTip;
        return tip || bench.querySelector(".bench-hint")?.textContent || "";
      },
      thermo: () => ({ node: sourceThermo?.isConnected ? sourceThermo : (sourceThermo = panel?.querySelector(".pull .thermo") || null), mode: "live" }),
      sync(next) {
        panel = next;
        const play = sourcePlay?.isConnected && panel.contains(sourcePlay) ? sourcePlay : panel.querySelector(".pull-play");
        if (!play) return;
        const care = panel.dataset.step === "care";
        // 提供の札に切り替えた後、隠れた口元で前の吐息を描き続けない。
        if (layer && !care && panel.lastElementChild?.classList.contains("result-card")) clearPlume();
        setData(ctrl, "care", String(care));
        const dial = sourceDial?.isConnected && play.contains(sourceDial) ? sourceDial : play.querySelector(".pull-dial > svg");
        if (!dial) return;
        if (sourceDial !== dial) {
          sourcePlay?.removeEventListener("pull-exhale", exhale);
          sourcePlay?.removeEventListener("pull-inhale", inhale);
          sourceBench = play.closest(".bench");
          sourceBench.setAttribute("data-portrait-pull", "");
          sourcePlay = play;
          bestCue = 0;
          const bonus = play.dataset.rigBonus;
          rig.hidden = !bonus;
          if (bonus) rig.replaceChildren(
            el("span", { text: DB.equipById?.[cs?.equip?.rig]?.name || "台の効果" }),
            el("b", { text: `針の往復時間＋${bonus}%` }),
          );
          play.addEventListener("pull-inhale", inhale);
          play.addEventListener("pull-exhale", exhale);
          if (!care) document.addEventListener("visibilitychange", leaveHiddenPull);
          sourceDial = dial;
          sourceThermo = panel.querySelector(".pull .thermo");
          justNodes = [...dial.querySelectorAll(".pg-just")];
          pullCountWrap = play.querySelector(".pull-count");
          countEl = play.querySelector(".pull-count-num");
          pips = [...play.querySelectorAll(".pull-pip")];
          serveSource = play.querySelector('[data-test="pull-serve"]');
          serveLabelNode = serveSource?.querySelector(".btn-label") || null;
          readoutEl = panel.querySelector(".pull-read");
          drawStatusEl = play.querySelector(".pull-draw-status");
          leafIcon = play.querySelector(".leaf-icon");
          bandSignature = "";
          leafSignature = "";
          decoratedMeter = null;
          shownCount = undefined;
          lastRunawayRaw = "";
          lastRunawayCount = 0;
          if (sourceNeedle && sourceNeedle._onMove === rotatePointer) sourceNeedle._onMove = null;
          const needle = dial.querySelector(".pg-needle");
          sourceNeedle = needle;
          lastDeg = "";
          // pull.js の moveNeedle が毎フレーム _onMove を直接呼ぶ。二重に MutationObserver を張らない。
          if (needle) {
            needle._onMove = rotatePointer;
            rotatePointer(Number(needle.dataset.pos) / 100 || 0);
          }
          buttons = [...play.querySelectorAll(".pull-btns button")].map(source => {
            const timed = source.dataset.test === "pull-stop" || source.dataset.test === "pull-deep";
            const available = () => source.isConnected && !source.disabled && !source.closest("[inert]");
            const button = el("button.vtc-bench-button", { type: "button", dataset: { test: "vt-" + source.dataset.test },
              onclick: event => {
                if ((!timed || event.detail === 0) && available()) source.click();
              } });
            // 全ボタンに本編の click 入口がある。座標を読まず、指を置いた瞬間に同じ判定を呼ぶ。
            if (timed) button.addEventListener("pointerdown", event => {
              if (event.button === 0 && available()) { event.preventDefault(); source.click(); }
            });
            const kind = source.dataset.test;
            const tool = kind === "pull-stop" ? "mouthpiece" : kind === "pull-serve" ? "serve" : null;
            if (tool) button.append(el("span.vtc-pull-icon", { html: portraitTools[tool] }));
            const label = el("span"), dots = el("span.vtc-pull-pips", { "aria-hidden": "true" });
            const slots = kind === "pull-stop" ? pips.length
              : kind === "pull-serve" ? Number(source.dataset.minPulls) : 0;
            for (let i = 0; i < slots; i++) dots.append(el("i"));
            button.append(label, dots);
            return { source, sourceLabel: source.querySelector(".btn-label"), button, label, dots, kind };
          });
          actions.replaceChildren(...buttons.map(item => item.button));
        }
        const unpulled = care && pullCountWrap?.dataset.pulls === "0" && !!panel.querySelector(":scope > .result-card");
        setClass(pic, "unpulled", unpulled);
        const dialWrap = dial.parentElement;
        let justSig = "";
        for (let i = 0; i < justNodes.length; i++) {
          const { from, to } = justNodes[i].dataset;
          justSig += (i ? "," : "") + from + "," + to;
        }
        const { downEnd, keepEnd, rainbowStops, platinumStops, runawayCells, runawayDesign, cellCount } = dialWrap.dataset;
        const runawayRaw = runawayCells || "";
        if (runawayRaw !== lastRunawayRaw) {
          lastRunawayRaw = runawayRaw;
          lastRunawayCount = runawayRaw ? JSON.parse(runawayRaw).length : 0;
        }
        const hits = Number(play.dataset.runawayHits || 0);
        showRunawayAlert(hits, lastRunawayCount);
        if (runawayDesign) setData(gauge, "runawayDesign", runawayDesign);
        else if ("runawayDesign" in gauge.dataset) delete gauge.dataset.runawayDesign;
        const nextBands = `${downEnd},${keepEnd},${justSig},${rainbowStops || ""},${platinumStops || ""},${runawayRaw},${cellCount || ""}`;
        if (nextBands !== bandSignature) {
          bandSignature = nextBands;
          const bounds = justNodes.flatMap(z => [Number(z.dataset.from), Number(z.dataset.to)]);
          const edges = [Number(downEnd), Number(keepEnd)];
          bands.innerHTML = meterHtml(bounds, false, edges, {
            cellCount: Number(cellCount),
            rainbowStops: rainbowStops ? JSON.parse(rainbowStops) : [],
            platinumStops: platinumStops ? JSON.parse(platinumStops) : [],
            runawayCells: runawayRaw ? JSON.parse(runawayRaw) : [],
            runawayDesign: runawayDesign || "a",
          });
          decoratedMeter = null;
        }
        if (decoratedMeter !== bands.firstElementChild) {
          decoratedMeter = bands.firstElementChild;
          decorateMeter(decoratedMeter, dialWrap, gauge);
        }
        if (!leafIcon?.isConnected) leafIcon = play.querySelector(".leaf-icon");
        if (leafIcon) {
          let stages = "";
          for (let i = 0; i < leafIcon.children.length; i++) stages += (i ? "," : "") + leafIcon.children[i].dataset.stage;
          if (stages !== leafSignature) {
            leafSignature = stages;
            life.replaceChildren(...Array.from(leafIcon.children, node =>
              el("span.flavor-leaf", { "aria-hidden": "true", dataset: { stage: node.dataset.stage } }, [
                el("img.leaf-skin", { src: imgFileUrl("ui/making/ui_mockup_flavor_leaf.webp"), alt: "" }),
              ])));
            setAttr(life, "aria-label", leafIcon.getAttribute("aria-label") || "葉の持ち " + leafIcon.dataset.hp);
          }
        }
        let count = 0;
        for (let i = 0; i < pips.length; i++) if (pips[i].classList.contains("on")) count++;
        const completed = countEl ? (parseInt(countEl.textContent, 10) || 0) : count;
        const limit = pips.length || 5;
        const minimum = Number(serveSource?.dataset.minPulls) || (care ? 1 : 2);
        const remaining = minimum - completed;
        const serveLabel = serveLabelNode?.firstChild?.textContent || (care ? "整え終える" : "提供する");
        const tone = readoutEl?.dataset.tone || "";
        setText(countNum, `${completed} / ${limit}`);
        setText(statusWord, readoutEl?.textContent || "");
        setData(statusWord, "tone", tone);
        const ready = !care && serveSource && !serveSource.disabled && (tone === "platinum" || tone === "optimal");
        setClass(statusTarget, "ready", !!ready);
        setText(statusTarget, ready ? "提供できます" : remaining > 0 ? `あと${remaining}口で${care ? "完了" : "提供"}` : `残り ${Math.max(0, limit - completed)} 口`);
        const drawState = play.dataset.draw || "";
        if (ctrl.dataset.draw !== drawState) {
          setData(ctrl, "draw", drawState);
          ctrl.style.setProperty("--draw-duration", play.style.getPropertyValue("--draw-duration"));
        }
        if (play.dataset.lessonAdvice) advice = "";
        else if (drawStatusEl?.textContent) advice = drawStatusEl.textContent;
        else if (completed && tone === "optimal") advice = remaining > 0 ? "虹だ！　その調子だ" : `虹に届いた！「${serveLabel}」で仕上げよう`;
        else if (completed && tone === "platinum") advice = remaining > 0 ? "うまい！　いい煙だ" : "いい煙だ！　これでいこう";
        else if (completed === limit) advice = `「${serveLabel}」で完了しよう`;
        else if (tone === "attack") advice = "";
        else if (dialWrap.dataset.rainbowStops) advice = "虹の星に針が来たら「吸う」を押そう";
        else if (tone === "cool" || tone === "cold") advice = "右の赤で吸って、虹に近づけよう";
        else if (tone === "hot" || tone === "danger") advice = "左の青で吸って、虹に近づけよう";
        else advice = "";
        for (const { source, sourceLabel, button, label, dots, kind } of buttons) {
          const text = sourceLabel?.firstChild?.textContent || source.textContent;
          setText(label, kind === "pull-stop" ? "吸う" : text);
          setClass(button, "lesson-serve-cue", source.classList.contains("lesson-serve-cue"));
          // 熱管理は吸い終わった後も冷えるので、ボタンは常に今の帯に合わせる。
          if (kind === "pull-serve") {
            setClass(button, "gold-finish", !source.disabled && tone === "platinum");
            setClass(button, "rainbow-finish", !source.disabled && tone === "optimal");
          }
          setAttr(button, "aria-label", text + (dots.children.length ? " " + count + "口" : ""));
          if (shownCount !== count) {
            for (let i = 0; i < dots.children.length; i++) setClass(dots.children[i], "on", i < count);
          }
          setFlag(button, "disabled", source.disabled);
          if (source.hasAttribute("aria-pressed")) setAttr(button, "aria-pressed", source.getAttribute("aria-pressed"));
        }
        shownCount = count;
      },
    };
  },
};
