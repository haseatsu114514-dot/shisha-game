import { el } from "../core/util.js";
import { setText, setAttr, setData } from "../core/dom-write.js";
import { SE, startFaucet } from "../core/audio.js";
import { WATER, changeWater, evaluateWater, waterDrainStrength, waterDrawScale } from "../craft/water.js";

// 蛇口の先は流し台の (573,168)。ボトルを (303,215) に置き、
// 吐水口をボトル内の (270,-47)、手前の縁を y=645 に合わせる。
const waterY = q => 645 - q * (645 - 209);
const sink = '<image href="img/ui/vertical-craft/ui-sink-faucet.webp" width="1152" height="1010"/>';
const fixture = `<svg viewBox="0 0 1152 940" aria-hidden="true">
  <defs>
    <clipPath id="aw-front"><rect y="860" width="1152" height="150"/></clipPath>
    <clipPath id="aw-glass"><path d="M185 209 Q197 267 130 340 Q83 394 83 470 C83 610 73 593 21 655 Q11 720 63 755 H477 Q529 720 519 655 C467 593 457 610 457 470 Q457 394 410 340 Q343 267 355 209Z"/></clipPath>
    <linearGradient id="aw-aqua" x2="0" y2="1">
      <stop stop-color="#aaffff"/><stop offset=".14" stop-color="#38d6e7"/><stop offset="1" stop-color="#115292"/>
    </linearGradient>
  </defs>
  ${sink}
  <g transform="translate(303 215)">
    <g clip-path="url(#aw-glass)">
      <path class="aw-level" stroke="#d6fffa" stroke-width="5" fill="url(#aw-aqua)"/>
      <path class="aw-stream" stroke="#bef7ff" stroke-width="22" opacity=".6"/>
    </g>
    <g class="aw-bottle">
      <image href="img/ui/vertical-craft/ui-bottle-open.webp" width="540" height="800"/>
      <path d="M55 ${waterY(WATER.low)}h430 M55 ${waterY(WATER.high)}h430" stroke="#462c18" stroke-width="8" opacity=".6"/>
      <path d="M55 ${waterY(WATER.low)}h430 M55 ${waterY(WATER.high)}h430" stroke="#ffe19c" stroke-dasharray="16 8" stroke-width="6"/>
    </g>
    <g class="aw-tap">
      <path fill="#9aefff" d="M257 -47H283L279 33Q270 38 261 33Z"/>
      <path d="M264 -45L266 33" fill="none" stroke="#e3ffff" stroke-width="4" stroke-dasharray="24 9"/>
    </g>
    <path class="aw-spill" fill="none" stroke="#8adcfb" opacity=".85"/>
  </g>
  <g clip-path="url(#aw-front)">${sink}</g>
</svg>`;

export function water(cs, { root, frame, signal, now, done, updateRank }) {
  let q = 0, lost = 0, flow = null, held = 0, last = 0, shut, source;
  let returning = 0, priorTilt = 0, lastSecond = 0;
  const jar = el("div.aw-jar", { html: fixture });
  const glass = jar.querySelector("#aw-glass path"), bottle = jar.querySelector(".aw-bottle");
  const level = jar.querySelector(".aw-level"), stream = jar.querySelector(".aw-stream");
  const tap = jar.querySelector(".aw-tap"), spill = jar.querySelector(".aw-spill");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const marker = el("i");
  const meter = el("div.water-meter", [el("b","重い"),el("b","普通"),el("b","軽い"),marker]);
  const feel = el("b"), points = el("output"), loss = el("b");
  const report = el("div.water-report", [
    el("div",["吸い感",feel]), el("div",["こぼした量",loss]), el("div",["手際",points]),
  ]);

  function paint(t) {
    const pouring = flow === "pour", draining = flow === "drain";
    lastSecond = Math.floor(t);
    const strength = waterDrainStrength(held);
    if (draining) priorTilt = 8 + 24 * strength;
    const settle = !flow && returning > t ? ((returning - t) / .22) ** 2 : 0;
    const tilt = draining ? priorTilt : priorTilt * settle;
    const angle = tilt * Math.PI / 180;
    const rotation = `rotate(${tilt} 270 360)`;
    // こぼすときは容器と目標線だけ回す。水面は画面に水平のまま。
    setAttr(glass, "transform", rotation);
    setAttr(bottle, "transform", rotation);
    const y = 360 + (waterY(q) - 360) * Math.cos(angle);
    const wave = flow && !reduced.matches ? Math.sin(t * 18) * 13 : 0;
    setAttr(level, "d", q ? `M-300 ${y}q142.5 ${wave} 285 0t285 0t285 0t285 0V1050H-300Z` : "");
    setAttr(tap, "visibility", pouring ? "visible" : "hidden");
    if (pouring && !reduced.matches) setAttr(tap, "stroke-dashoffset", String(-Math.floor(t * 180) % 33));
    setAttr(stream, "d", pouring ? `M270 209V${y}` : "");
    const overflow = pouring && q >= 1;
    if (overflow || (draining && q > 0)) {
      const x = 270 + 98 * Math.cos(angle) + 320 * Math.sin(angle);
      const top = 360 + 98 * Math.sin(angle) - 320 * Math.cos(angle);
      setAttr(spill, "d", `M${x} ${top}q36 7 36 84V670`);
      setAttr(spill, "stroke-width", String(overflow ? 11 : 4 + tilt / 4));
    } else setAttr(spill, "d", "");

    const scale = waterDrawScale(q);
    const info = evaluateWater(q, t, lost);
    marker.style.bottom = scale.position * 100 + "%";
    setData(meter, "zone", scale.outside ? "out" : info.zone);
    setText(feel, scale.outside ? (scale.outside === "high" ? "多すぎ" : "少ない") : info.drawFeel);
    feel.classList.toggle("in-zone", !scale.outside);
    setText(loss, overflow ? "あふれ中" : Math.ceil(lost * 100 - 1e-8) + "%");
    loss.classList.toggle("spilled", lost > 0);
    setText(points, info.score + " 点");
    // はじめて量が動いてから、確定と同じ減点でランクを更新する。
    const prev = cs.waterRankPreview;
    if ((q || lost) && (info.score !== prev?.score || info.zone !== prev?.zone)) {
      cs.waterRankPreview = info;
      updateRank?.();
    }
  }
  function flowTo(t) {
    const dt = Math.max(0,t-last);
    const next = changeWater(q,flow,dt,held);
    lost += flow === "drain" ? q-next : Math.max(0,WATER.pour*dt - (1-q));
    q = next; last = t; held += dt;
    paint(t);
  }
  function stop() {
    if (!flow) return;
    flowTo(now());
    if (flow === "drain" && !reduced.matches) returning = now() + .22;
    flow = null; shut?.(); shut = null;
    paint(now());
  }
  function valve(direction, title) {
    const button = el("button.secondary",title);
    function hold(key) {
      if (flow) return;
      held = 0; returning = 0; last = now(); source = key;
      flow = direction;
      if (flow === "pour") shut = startFaucet();
      else SE.pour();
    }
    button.onpointerdown = e => {
      if (e.button !== 0) return;
      button.setPointerCapture(e.pointerId); hold(e.pointerId);
    };
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = e => {
      if (source === e.pointerId) stop();
    };
    button.onkeydown = e => { if (["Space","Enter"].includes(e.code) && !e.repeat) hold(e.code); };
    button.onkeyup = e => { if (source === e.code) stop(); };
    // 別の弁へ指を移した直後は古いボタンの blur が後から来る。
    button.onblur = () => { if (flow === direction && typeof source === "string") stop(); };
    button.oncontextmenu = e => e.preventDefault();
    return button;
  }
  root.addEventListener("pause",stop);
  window.addEventListener("blur",stop,{signal});
  signal.addEventListener("abort",stop);
  root.append(el("section.desk.aw-desk", [
    el("div.prompt", [el("h2","金の点線の間で離す"), el("span","長押しで注ぐ。こぼした量と時間で手際が決まる。")]),
    el("div.aw-scene", [jar,meter]), report,
    el("div.valves",[valve("drain","こぼす"),valve("pour","注ぐ")]),
    el("button.primary", { text:"水量を決める", onclick() {
      stop();
      cs.water = q;
      cs.waterResult = evaluateWater(q,now(),lost);
      delete cs.waterRankPreview;
      done();
    } }),
  ]));
  paint(0);
  frame((_,t) => {
    if (flow) flowTo(t);
    else if (returning || Math.floor(t) !== lastSecond) {
      paint(t);
      if (t >= returning) returning = 0;
    }
  });
}
