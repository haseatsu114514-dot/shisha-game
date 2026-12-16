// 写真とSVGをまとめて拡大する。保存座標は常に640×1080のまま。
// 2本目の指が触れたら描きかけの点を取り消し、両方離れるまでペンに戻さない。
import { clamp } from "../core/util.js";

export function photoZoom({ wrap, photo, enabled, endGesture, onZoom }) {
  const touches = new Map();
  let scale = 1, x = 0, y = 0, panning = false, moving = false;
  const center = () => {
    const r = wrap.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  const fingers = () => {
    const [a, b = a] = touches.values();
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  };
  function apply() {
    const limitX = Math.max(0, (photo.offsetWidth * scale - wrap.clientWidth) / 2);
    const limitY = Math.max(0, (photo.offsetHeight * scale - wrap.clientHeight) / 2);
    x = clamp(x, -limitX, limitX);
    y = clamp(y, -limitY, limitY);
    photo.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    photo.dataset.zoom = String(scale);
    if (scale === 1) panning = false;
    wrap.classList.toggle("panning", panning);
    onZoom(scale, panning);
  }
  function zoom(next, from = center(), to = from) {
    const mid = center(), k = wrap.getBoundingClientRect().width / wrap.clientWidth;
    const old = scale;
    scale = clamp(next, 1, 4);
    // 指の中点直下のピクセルが、新しい中点に来るようにする。
    x = (to.x - mid.x) / k - ((from.x - mid.x) / k - x) * scale / old;
    y = (to.y - mid.y) / k - ((from.y - mid.y) / k - y) * scale / old;
    apply();
  }
  const point = e => ({ x: e.clientX, y: e.clientY });
  wrap.addEventListener("pointerdown", e => {
    if (!enabled() || e.button !== 0) return;
    touches.set(e.pointerId, point(e));
    if (touches.size === 1 && !panning) return;
    if (!moving) endGesture(true);
    moving = true;
    wrap.setPointerCapture(e.pointerId);
    e.preventDefault();
    e.stopPropagation();
  }, true);
  wrap.addEventListener("pointermove", e => {
    if (!touches.has(e.pointerId)) return;
    const from = fingers();
    touches.set(e.pointerId, point(e));
    if (!moving) return;
    const to = fingers();
    zoom(scale * to.dist / from.dist, from, to);
    e.stopPropagation();
  }, true);
  function release(e) {
    if (!touches.delete(e.pointerId)) return;
    if (moving) e.stopPropagation();
    if (!touches.size) moving = false;
  }
  wrap.addEventListener("pointerup", release, true);
  wrap.addEventListener("pointercancel", release, true);
  wrap.addEventListener("lostpointercapture", release, true);
  return {
    reset(next = 1) {
      touches.clear();
      moving = panning = false;
      scale = next; x = y = 0;
      apply();
    },
    resumeTool() { if (panning) { panning = false; apply(); } },
    step(delta) { zoom(Math.round((scale + delta) * 100) / 100); },
    togglePan() { panning = !panning; apply(); },
    apply,
  };
}
