// 「吸う」の見た目だけを差し替える。縦画面の部品が本編の針・虹・暴走マス・
// 葉・吐煙・操作を同期する。調整の炭交換と、結果だけの場面は変更しない。
import { clamp, el } from "../core/util.js";
import { setData, setText } from "../core/dom-write.js";
import { PULL_DIAL_CELLS, pullRainbowGradient } from "../craft/art.js";
import { pullView } from "../looks/vertical/craft/pull.js";

// looks/vertical/craft/art.js の meterHtml と中心 (100,100)、半径 60〜92 を共有。
const box = "-1 -2 202 114";
const xy = (at, r) => [(100 - r * Math.cos(Math.PI * at)).toFixed(2), (100 - r * Math.sin(Math.PI * at)).toFixed(2)];
const arc = r => `M${xy(0, r)}A${r} ${r} 0 0 1 ${xy(1, r)}`;
const ticks = (n, start, end) => Array.from({ length: n + 1 }, (_, i) =>
  `M${xy(i/n, start)}L${xy(i/n, end)}`).join("");

function dialArt() {
  return `<svg viewBox="${box}" class="ap-face" aria-hidden="true">
    <defs>
      <radialGradient id="ap-night" cx=".5" cy="1" r=".98"><stop stop-color="#484460"/><stop offset=".62" stop-color="#16182a"/><stop offset="1" stop-color="#111020"/></radialGradient>
      <linearGradient id="ap-gilt"><stop stop-color="#8a6347"/><stop offset=".23" stop-color="#fff9ca"/><stop offset=".57" stop-color="#bf874a"/><stop offset=".82" stop-color="#ffe7ad"/><stop offset="1" stop-color="#865237"/></linearGradient>
      ${pullRainbowGradient("ap-prism")}
    </defs>
    <path fill="url(#ap-night)" stroke="url(#ap-gilt)" d="${arc(99)}v11h-198Z"/>
    <g fill="none" stroke="url(#ap-gilt)" stroke-width=".5">
      <path d="${[97, 60, 57, 43, 41].map(arc).join("")}" opacity=".8"/>
      <path d="${ticks(PULL_DIAL_CELLS,92,96)}${ticks(PULL_DIAL_CELLS*2,94,96)}"/>
      <path d="${ticks(PULL_DIAL_CELLS,45,47)}" opacity=".7"/>
      <path d="${ticks(4,16,38)}" opacity=".35"/>
    </g>
    <path class="ap-just" fill="none" stroke-width="2" stroke="#fff3cf"/>
    <path class="ap-draw" fill="none" stroke-width="1.5" stroke-linecap="round" stroke="#ffd18a" pathLength="1" d="${arc(51)}"/>
    <text x="100" y="78" text-anchor="middle" font-size="8.4" fill="#f1ddbd" stroke="#212035" stroke-width="2" paint-order="stroke">キープ</text>
  </svg>`;
}

const hand = `<svg viewBox="${box}">
  <path d="M100 3L96 66L100 100L104 66Z" stroke="#211627" fill="#ffcf77" stroke-width=".8"/>
  <path d="M100 5L98 67L100 86Z" fill="#fff5e0"/>
  <path d="M100 38L96.5 44L100 50L103.5 44Z" fill="#ff846e" stroke="#352330" stroke-width=".6"/>
</svg>`;
const glass = `<svg viewBox="${box}" class="ap-glass" aria-hidden="true">
  <circle cx="100" cy="100" r="10.5" stroke="#2b1a1f" fill="url(#ap-gilt)"/>
  <circle cx="100" cy="100" r="7.4" fill="#171626"/>
  <path fill="#ffce84" d="M100 93L102 98L106 100L102 102L100 107L98 102L94 100L98 98Z"/>
  <g class="ap-aim"></g>
</svg>`;

// 本編が目盛りを差し替えた時だけ、虹の中心に印を追加。位置や幅の再判定は行わない。
function decorateMeter(meter, dial, gauge) {
  meter.setAttribute("viewBox", box);
  const just = Array.from(dial.querySelectorAll(".pg-just"), node => {
    const { from, to } = node.dataset;
    return `M${xy(from,58.5)}A58.5 58.5 0 0 1 ${xy(to,58.5)}`;
  });
  gauge.querySelector(".ap-just").setAttribute("d", just.join(""));
  const aim = gauge.querySelector(".ap-aim");
  const [stop] = JSON.parse(dial.dataset.rainbowStops || "[]");
  if (!stop) { aim.replaceChildren(); return; }
  const at = (stop[0] + stop[1]) / 2;
  // 細い一マスでも全色が見えるよう、外周から内周へ虹を渡す。
  const gradient = meter.querySelector("#vtc-pull-rainbow");
  const [x1, y1] = xy(at,92), [x2, y2] = xy(at,60);
  for (const [name, value] of Object.entries({ x1, y1, x2, y2 })) gradient?.setAttribute(name, value);
  const [x, y] = xy(clamp(at, .075, .925), 49);
  aim.innerHTML = `<path d="M${xy(at - .025, 55)}L${xy(at, 61)}L${xy(at + .025, 55)}Z" fill="white" stroke="#211627" stroke-width=".6"/>
    <circle cx="${x}" cy="${y}" r="9.5" fill="url(#ap-prism)" stroke="#191523"/>
    <circle cx="${x}" cy="${y}" r="7.2" fill="#191523"/>
    <text x="${x}" y="${y}" dy=".35em" font-size="9" fill="#fff" text-anchor="middle">虹</text>`;
}

function dressPull(view) {
  const { ctrl, pic } = view;
  const gauge = ctrl.querySelector(".vtc-pull-dial");
  const bands = gauge.querySelector(".vtc-pull-bands");
  const label = el("strong"), target = el("span.ap-target");
  const number = el("b");
  const info = el("div.ap-status", [el("span", "温度"), label, target]);
  const count = el("div.ap-count", ["吸った回数", number]);
  let scene, live, meter, advice;
  function prepare(play, panel) {
    scene = ctrl.closest(".vtc");
    scene.classList.add("ap-active");
    gauge.insertAdjacentHTML("afterbegin", dialArt());
    gauge.insertAdjacentHTML("beforeend", glass);
    gauge.querySelector(".vtc-pull-pointer").innerHTML = hand;
    const legend = ctrl.querySelector(".vtc-pull-legend");
    legend.firstElementChild.textContent = "◀ 冷ます";
    legend.lastElementChild.textContent = "温める ▶";
    ctrl.append(info, count);
    pic.prepend(el("div.ap-sky", { "aria-hidden": "true" }));
    const source = play.querySelector('[data-test="pull-serve"]');
    live = {
      play, dial: play.querySelector(".pull-dial"), draw: play.querySelector(".pull-draw-status"),
      state: panel.querySelector(".pull-read"), count: play.querySelector(".pull-count-num"),
      limit: play.querySelectorAll(".pull-pip").length,
      minimum: Number(source.dataset.minPulls), serve: source.querySelector(".btn-label").textContent,
      care: panel.dataset.step === "care",
    };
    setData(ctrl, "care", live.care);
  }

  return {
    ...view,
    sync(panel, bench) {
      view.sync(panel, bench);
      if (!live) {
        const play = panel.querySelector(".pull-play");
        if (!play || panel.querySelector(":scope > .result-card")) return;
        prepare(play, panel);
      }
      if (meter !== bands.firstElementChild) {
        meter = bands.firstElementChild;
        decorateMeter(meter, live.dial, gauge);
      }
      const { state, count, limit, minimum, care, serve, play, draw, dial } = live;
      const completed = parseInt(count.textContent, 10) || 0;
      const remaining = minimum - completed;
      const tone = state.dataset.tone;
      setText(number, `${completed} / ${limit}`);
      setText(label, state.textContent);
      setData(label, "tone", tone);
      setText(target, remaining > 0 ? `あと${remaining}口で${care ? "完了" : "提供"}` : `残り ${limit - completed} 口`);
      if (ctrl.dataset.draw !== (play.dataset.draw || "")) {
        setData(ctrl, "draw", play.dataset.draw || "");
        ctrl.style.setProperty("--draw-duration", play.style.getPropertyValue("--draw-duration"));
      }
      if (play.dataset.lessonAdvice) advice = "";
      else if (draw.textContent) advice = draw.textContent;
      else if (completed === limit) advice = `「${serve}」で完了しよう`;
      else if (remaining <= 0 && tone === "optimal") advice = `虹に届いた！「${serve}」で仕上げよう`;
      else if (dial.dataset.rainbowStops) advice = "虹の星に針が来たら「吸う」を押そう";
      else if (tone === "cool" || tone === "cold") advice = "右の赤で吸って、虹に近づけよう";
      else if (tone === "hot" || tone === "danger") advice = "左の青で吸って、虹に近づけよう";
      else advice = "";
    },
    coach: bench => advice || view.coach(bench),
    leave() {
      scene?.classList.remove("ap-active");
      view.leave();
    },
  };
}

let installed = false;
export function installPull() {
  if (installed) return;
  installed = true;
  const create = pullView.create;
  pullView.create = kit => dressPull(create(kit));
}
