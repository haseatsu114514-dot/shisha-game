// 試作室だけの演出。入力を横取りせず、受け付け済みの一口と、取り終えた炭にだけ反応する。
import { createCraftClock } from "../../js/craft/clock.js";
import { dialLight, meterLight, coalLight } from "./lights.js";

function lightLayer(host, panel) {
  const canvas = document.createElement("canvas");
  canvas.className = "atelier-light";
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d");
  const clock = createCraftClock(panel);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const still = () => calm.matches || document.body.classList.contains("reduce-shake");
  const effects = new Set();
  let raf = 0;
  function clear() {
    cancelAnimationFrame(raf);
    raf = 0;
    effects.clear();
    canvas.remove();
  }
  window.addEventListener("resize", clear);
  function frame() {
    raf = 0;
    if (!canvas.isConnected || still()) return clear();
    if (clock.paused) return;
    const now = clock.now();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const effect of effects) {
      const age = now - effect.start;
      if (age >= effect.duration) { effects.delete(effect); continue; }
      ctx.save();
      ctx.translate(effect.x, effect.y);
      ctx.scale(effect.scale, effect.scale);
      effect.paint(ctx, age);
      ctx.restore();
    }
    if (effects.size) raf = requestAnimationFrame(frame);
    else clear();
  }
  clock.onPauseChange(paused => {
    if (!paused && effects.size && !raf) raf = requestAnimationFrame(frame);
  });
  return {
    show(anchor, width, duration, paint, originY) {
      if (!ctx || still() || clock.paused || !anchor?.isConnected) return false;
      const box = anchor.getBoundingClientRect();
      if (!box.width) return false;
      if (!canvas.isConnected) {
        host.append(canvas);
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(canvas.clientWidth * ratio);
        canvas.height = Math.round(canvas.clientHeight * ratio);
        ctx.scale(ratio, ratio);
      }
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width) { clear(); return false; }
      effects.add({ paint, duration, start: clock.now(),
        x: box.left - bounds.left + box.width / 2,
        y: box.top - bounds.top + (originY == null ? box.height / 2 : box.width * originY / width),
        scale: box.width / width });
      if (!raf) frame();
      return true;
    },
    remove() { window.removeEventListener("resize", clear); clear(); clock.dispose(); },
  };
}

// 本編の半円盤の区間は [始点, 終点)。止めた時点の目盛りを、次の一口用に変わる前に読む。
function stopMark(play) {
  const dial = play.querySelector(".pull-dial")?.dataset;
  const pos = Number(play.querySelector(".pg-needle")?.dataset.pos) / 100;
  const count = Number(dial?.cellCount);
  if (!count || !Number.isFinite(pos)) return;
  const cell = Math.min(count - 1, Math.floor(count * pos));
  if (JSON.parse(dial.runawayCells || "[]").includes(cell)) return;
  const at = (cell + .5) / count;
  const inside = ([lo, hi]) => at >= lo && at < hi;
  const rainbow = JSON.parse(dial.rainbowStops || "[]").find(inside);
  if (rainbow) return { at: (rainbow[0] + rainbow[1]) / 2, rainbow: true };
  if (JSON.parse(dial.platinumStops || "[]").some(inside)) return { at, rainbow: false };
}

function watchPull(view, panel) {
  const root = view.ctrl.closest(".vtc");
  const layer = lightLayer(root, panel);
  const events = new AbortController();
  const listen = (type, fn) => panel.addEventListener(type, fn, { capture: true, signal: events.signal });
  let deep = false;
  listen("click", event => {
    if (!event.target.closest('[data-test="pull-deep"]')) return;
    deep = true;
    queueMicrotask(() => { deep = false; });
  });
  listen("pull-inhale", ({ target }) => {
    // 深吸いは専用の位置、熱管理は冷却中。ここでは針で選んだ帯のみを光らせる。
    if (deep || panel.dataset.step !== "pull") return;
    const mark = stopMark(target);
    if (!mark) return;
    // 縦の半円盤は viewBox="-1 -2 202 114"、回転中心は (100,100)。
    layer.show(view.ctrl.querySelector(".vtc-pull-dial"), 202,
      mark.rainbow ? 940 : 700, dialLight(mark.at, mark.rainbow), 102);
  });
  listen("pull-exhale", ({ detail: { tone } }) => {
    // 吸っている途中に通過した色や、葉が傷む前の見込みでは祝わない。
    if (tone !== "optimal" && tone !== "platinum") return;
    const now = root.querySelector(".vtc-thermo:not([hidden]) .vtc-th-now:not([hidden])");
    layer.show(now, 34, 680, meterLight(tone === "optimal"));
  });
  return () => { events.abort(); layer.remove(); };
}

function watchCoals(view, panel) {
  const stove = view.ctrl.querySelector(".vtc-stove");
  const layer = lightLayer(stove, panel);
  let streak = 0;
  // 取り頃の予告と、実際に取れた時の札は別。判定順に追加される火の粉から座標を取る。
  const picks = new MutationObserver(changes => {
    for (const change of changes) for (const node of change.addedNodes) {
      if (!node.matches?.(".vtc-coal-burst")) continue;
      if (!node.matches(".excellent") || !node.querySelector("b")) { streak = 0; continue; }
      if (layer.show(node, 94, 690, coalLight(++streak))) node.classList.add("atelier-embers");
    }
  });
  picks.observe(stove, { childList: true });
  return () => { picks.disconnect(); layer.remove(); };
}

export function hits(view, { id }) {
  const { sync, leave } = view;
  const watch = id === "heat" ? watchCoals : watchPull;
  let off;
  view.sync = (panel, bench) => {
    sync(panel, bench);
    off ??= watch(view, panel);
  };
  view.leave = () => { off?.(); leave(); };
}
