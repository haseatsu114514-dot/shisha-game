// 半円の帯と針は、本編の成功帯・虹に届く範囲・針位置を表示する。
import { el } from "../../../core/util.js";
import { DB } from "../../../core/data.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { portraitBreath } from "../../../craft/portrait-breath.js";
import { smokeAllowed, smokeLayer } from "../../../core/smoke.js";
import { setAttr, setFlag, setText } from "../../../core/dom-write.js";
import { RUNAWAY_ALERT_MS } from "../../../craft/runaway-cells.js";

import { meterHtml, meterNeedle, meterViewBox, portraitTools } from "./art.js";

const SERVE_LABEL = "提供";
// 暴走マスの知らせは、マスが決まった時に数秒（RUNAWAY_ALERT_MS）だけ出して消す（ずっとは出さない。2026-12-09 オーナー指示）。
// 説明の間はまだマスが決まっていないので出さない（「暴走マス 0個」と出ていた）
const RUNAWAY_ALERT_FADE_MS = 500;

export const pullView = {
  id: "pull", step: "pull", intro: true,
  match: panel => !!panel.querySelector(".pull, :scope > .result-card"),
  tutorial: ({ lines, extras }) => [
    ...lines.map(say => ({ target: "gauge", say })),
    ...extras.map(line => ({ target: "gauge", ...line })),
  ],
  create({ cs }) {
    const art = new URL("previews/portrait-stage/img/", document.baseURI);
    // 調整を吸わずに戻した結果では、ホースをくわえた絵ではなく、炭焼きと同じトングを持つ立ち姿（stand）にする
    const pic = el("div.vtc-pull-art", [["hold", "craft-pull-hajime"], ["rest", "craft-pull-hajime-exhale"], ["stand", "craft-coal-hajime"]].map(([pose, file]) =>
      el("img." + pose, { src: new URL(`${file}.webp`, art).href, alt: "" })));
    const smoke = el("div.vtc-pull-smoke");
    pic.append(smoke);
    const bands = el("div.vtc-pull-bands", { html: meterHtml(undefined, false) });
    const pointer = el("div.vtc-pull-pointer", { "aria-hidden": "true",
      html: `<svg viewBox="${meterViewBox}">${meterNeedle}</svg>` });
    const gauge = el("div.vtc-pull-dial", [bands, pointer]);
    const runawayAlert = el("div.vtc-runaway-alert", { role: "status", dataset: { test: "vt-pull-runaway-alert" } });
    const legend = el("div.vtc-pull-legend", [
      el("span", { text: "左ほど強く下げる" }),
      el("span", { text: "キープ" }),
      el("span", { text: "右ほど強く上げる" }),
    ]);
    const life = el("span.vtc-pull-life", { role: "img" });
    let leafSignature = "", bandSignature = "", needleObserver, sourceNeedle = null, shownCount;
    let alertKey = "", alertTimers = [];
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
    const ctrl = el("div.vtc-pull-controls", [rig, legend, runawayAlert, gauge, life, actions]);
    let panel, sourceBench, buttons = [], sourceDial, sourcePlay, layer, poseTimer;
    let lastDeg = "";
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
    function exhale({ detail }) {
      endPose();
      layer?.destroy();
      layer = null;
      pic.classList.add("exhaling");
      const { breaths } = portraitBreath(detail.temp, detail, { ...detail, x: .34, y: .62 });
      const duration = Math.max(...breaths.map(b => (b.delay || 0) + (b.dur || 0)));
      poseTimer = setTimeout(endPose, duration * 1000 + 1100);
      if (smokeAllowed() && !document.body.classList.contains("reduce-shake")) {
        layer = smokeLayer(smoke, { zIndex: 1, className: "pull-smoke", gridScale: .5 });
        layer.breathe(breaths);
      }
    }
    return {
      pic, ctrl, spots: { gauge: [legend, gauge] },
      leave() {
        endPose();
        clearAlertTimers();
        alertKey = "";
        layer?.destroy();
        layer = null;
        needleObserver?.disconnect();
        if (sourceNeedle && sourceNeedle._onMove === rotatePointer) sourceNeedle._onMove = null;
        sourceNeedle = null;
        lastDeg = "";
        sourceBench?.removeAttribute("data-portrait-pull");
        sourcePlay?.removeEventListener("pull-exhale", exhale);
        sourcePlay?.removeEventListener("pull-inhale", endPose);
      },
      coach(bench) {
        const advice = sourcePlay?.dataset.lessonAdvice;
        if (advice) return advice.replace("「提供する」", `「${SERVE_LABEL}」`);
        const tip = sourceDial?.parentElement?.dataset.rainbowTip;
        return tip || bench.querySelector(".bench-hint")?.textContent || "";
      },
      thermo: () => ({ node: panel?.querySelector(".pull .thermo"), mode: "live" }),
      sync(next) {
        panel = next;
        const play = panel.querySelector(".pull-play");
        if (!play) return;
        const unpulled = panel.dataset.step === "care" && !!panel.querySelector(":scope > .result-card")
          && play.querySelector(".pull-count")?.dataset.pulls === "0";
        if (pic.classList.contains("unpulled") !== unpulled) pic.classList.toggle("unpulled", unpulled);
        const dial = play.querySelector(".pull-dial > svg");
        if (sourceDial !== dial) {
          sourcePlay?.removeEventListener("pull-exhale", exhale);
          sourcePlay?.removeEventListener("pull-inhale", endPose);
          sourceBench = play.closest(".bench");
          sourceBench.setAttribute("data-portrait-pull", "");
          sourcePlay = play;
          const bonus = play.dataset.rigBonus;
          rig.hidden = !bonus;
          if (bonus) rig.replaceChildren(
            el("span", { text: DB.equipById[cs?.equip?.rig]?.name || "台の効果" }),
            el("b", { text: `針の往復時間＋${bonus}%` }),
          );
          play.addEventListener("pull-inhale", endPose);
          play.addEventListener("pull-exhale", exhale);
          sourceDial = dial;
          bandSignature = "";
          shownCount = undefined;
          needleObserver?.disconnect();
          if (sourceNeedle && sourceNeedle._onMove === rotatePointer) sourceNeedle._onMove = null;
          const needle = dial.querySelector(".pg-needle");
          sourceNeedle = needle;
          lastDeg = "";
          if (needle) needle._onMove = rotatePointer;
          const aim = () => { rotatePointer(Number(needle.dataset.pos) / 100 || 0); };
          needleObserver = new MutationObserver(aim);
          if (needle) needleObserver.observe(needle, { attributes: true, attributeFilter: ["data-pos"] });
          if (needle) aim();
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
            const slots = kind === "pull-stop" ? play.querySelectorAll(".pull-pip").length
              : kind === "pull-serve" ? Number(source.dataset.minPulls) : 0;
            for (let i = 0; i < slots; i++) dots.append(el("i"));
            button.append(label, dots);
            return { source, button, label, dots, kind };
          });
          actions.replaceChildren(...buttons.map(item => item.button));
        }
        const bounds = [...dial.querySelectorAll(".pg-just")].flatMap(z => [Number(z.dataset.from), Number(z.dataset.to)]);
        const { downEnd, keepEnd, rainbowStops, platinumStops, runawayCells, runawayDesign, cellCount } = dial.parentElement.dataset;
        const hits = Number(play.dataset.runawayHits || 0);
        showRunawayAlert(hits, JSON.parse(runawayCells || "[]").length);
        if (runawayDesign) gauge.dataset.runawayDesign = runawayDesign;
        else delete gauge.dataset.runawayDesign;
        const edges = [Number(downEnd), Number(keepEnd)];
        const nextBands = String([...edges, ...bounds, rainbowStops, platinumStops, runawayCells, cellCount]);
        if (nextBands !== bandSignature) {
          bandSignature = nextBands;
          bands.innerHTML = meterHtml(bounds, false, edges, {
            cellCount: Number(cellCount),
            rainbowStops: rainbowStops ? JSON.parse(rainbowStops) : [],
            platinumStops: platinumStops ? JSON.parse(platinumStops) : [],
            runawayCells: runawayCells ? JSON.parse(runawayCells) : [],
            runawayDesign: runawayDesign || "a",
          });
        }
        const leaves = play.querySelector(".leaf-icon");
        if (leaves) {
          const stages = [...leaves.children].map(n => n.dataset.stage).join(",");
          if (stages !== leafSignature) {
            leafSignature = stages;
            life.replaceChildren(...Array.from(leaves.children, node =>
              el("span.flavor-leaf", { "aria-hidden": "true", dataset: { stage: node.dataset.stage } }, [
                el("img.leaf-skin", { src: imgFileUrl("ui/making/ui_mockup_flavor_leaf.webp"), alt: "" }),
              ])));
            setAttr(life, "aria-label", leaves.getAttribute("aria-label") || "葉の持ち " + leaves.dataset.hp);
          }
        }
        const pips = [...play.querySelectorAll(".pull-pip")];
        const count = pips.filter(pip => pip.classList.contains("on")).length;
        for (const { source, button, label, dots, kind } of buttons) {
          const text = source.querySelector(".btn-label")?.firstChild?.textContent || source.textContent;
          setText(label, kind === "pull-stop" ? "吸う" : kind === "pull-serve" && panel.dataset.step === "pull" ? SERVE_LABEL : text);
          button.classList.toggle("lesson-serve-cue", source.classList.contains("lesson-serve-cue"));
          button.classList.toggle("rainbow-finish", source.classList.contains("rainbow-finish"));
          setAttr(button, "aria-label", text + (dots.children.length ? " " + count + "口" : ""));
          if (shownCount !== count) Array.from(dots.children).forEach((dot, i) => dot.classList.toggle("on", i < count));
          setFlag(button, "disabled", source.disabled);
          if (source.hasAttribute("aria-pressed")) setAttr(button, "aria-pressed", source.getAttribute("aria-pressed"));
        }
        shownCount = count;
      },
    };
  },
};
