// 本編と試遊の点灯演出。保存済みのマスにだけ、描画のたびに経過時間から煙を復元する。
import { startBubbling } from "../core/audio.js";
import { HUB } from "../core/growth-board-layout.js";
import { reducedMotion, calmFx } from "../daily/growth-fx.js";

// 盤の輪で煙が一周しないよう、灯った線だけをたどって紋からの最短経路を選ぶ。
function smokeRoute(roads, target) {
  const paths = roads.querySelectorAll("path.lit[data-from][data-to]");
  const routes = new Map([[HUB, []]]);
  for (const [id, route] of routes) {
    if (id === target) return route;
    for (const path of paths) {
      const { from, to } = path.dataset;
      if (id !== from && id !== to) continue;
      const next = id === from ? to : from;
      if (!routes.has(next)) routes.set(next, [...route, { path, reverse: id === to }]);
    }
  }
  return [];
}

// 道の曲がりと倍率は盤が描いたまま使う。光の芯の後ろに薄い煙を引く。
function smoke(layer, { path, reverse }, delay, duration) {
  const mist = document.createElementNS(path.namespaceURI, "g");
  mist.setAttribute("class", "eb-plume");
  mist.style.offsetPath = `path("${path.getAttribute("d")}")`;
  mist.style.animationDelay = `${delay}ms`;
  mist.style.animationDuration = `${duration}ms`;
  if (reverse) mist.style.animationDirection = "reverse";
  const tail = reverse ? 1 : -1;
  mist.innerHTML = `<ellipse cx="${tail * 19}" rx="24" ry="12" fill="var(--tint)" opacity=".75"/>
    <ellipse cx="${tail * 10}" rx="18" ry="7" fill="var(--light)"/>
    <circle r="6" fill="white"/>`;
  layer.append(mist);
}

// 試遊ページは本編の音を起動しないので、試遊のチャイムと同じ出力で短い泡を鳴らす。
function previewBubbles(ctx) {
  [185, 130, 165].forEach((freq, i) => {
    const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + i * .078;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * .42, t + .085);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(.09, t + .009);
    gain.gain.exponentialRampToValueAtTime(.0001, t + .09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + .1);
  });
}

export function createEmberIgnition(root) {
  let fresh = [], started = 0, stopWater = null, waterTimer, endTimer;
  function silence() {
    clearTimeout(waterTimer);
    stopWater?.({ tail: false });
    stopWater = null;
  }
  function clear() {
    silence();
    clearTimeout(endTimer);
    if (!fresh.length) return;
    fresh = [];
    root.querySelectorAll(".eb-mist, .eb-puff").forEach((el) => el.remove());
    root.querySelectorAll(".node.fresh").forEach((node) => node.classList.remove("fresh"));
    root.querySelector(".hub")?.classList.remove("eb-draw");
  }
  function start(ids, previewAudio) {
    clear();
    if (!ids.length) return;
    fresh = ids;
    started = performance.now();
    endTimer = setTimeout(clear, 1500);
    if (previewAudio === undefined) {
      stopWater = startBubbling({ gain: .65 });
      waterTimer = setTimeout(silence, 260);
    } else if (previewAudio) previewBubbles(previewAudio);
  }
  function render() {
    if (!fresh.length) return;
    const age = performance.now() - started;
    const roads = root.querySelector(".roads"), hub = root.querySelector(".hub");
    const animate = !reducedMotion() && !calmFx();
    for (const id of fresh) {
      const node = root.querySelector(`.node[data-id="${id}"][data-status="unlocked"]`);
      if (!node) continue;
      const route = animate ? smokeRoute(roads, id) : [];
      const flight = Math.min(510, 160 + 55 * route.length);
      const arrival = 90 + flight - age;
      if (route.length) {
        hub.classList.add("eb-draw");
        hub.style.setProperty("--draw-delay", `${-age}ms`);
      }
      if (route.length && arrival > 0) {
        // 線はマスの背面、煙だけはマスと重なっても見えるよう前面に重ねる。
        const layer = document.createElementNS(roads.namespaceURI, "svg");
        layer.setAttribute("class", "eb-mist");
        layer.setAttribute("viewBox", "0 0 100 100");
        layer.setAttribute("aria-hidden", "true");
        hub.after(layer);
        const step = flight / route.length;
        route.forEach((edge, i) => smoke(layer, edge, 90 + step * i - age, step));
      }
      node.classList.add("fresh");
      node.style.setProperty("--arrival", `${arrival}ms`);
      if (animate) {
        const puff = document.createElement("i");
        puff.className = "eb-puff";
        puff.setAttribute("aria-hidden", "true");
        node.append(puff);
      }
    }
  }
  return { start, render, clear };
}
