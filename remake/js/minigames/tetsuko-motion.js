// 庭の座標は肉球の接地点。移動中も猫のボタンごと動かし、見えている所でなでられるようにする。
import { poseCenter } from "./tetsuko-portrait.js";

const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => x * x * (3 - 2 * x);

export function catTravel(cat, body, redraw) {
  const shadow = cat.querySelector(".tt-cat-shadow");
  let frame = 0, art = null, boxed = false;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    art = null;
    boxed = false;
    delete cat.dataset.walk;
    cat.style.removeProperty("transform");
    body.style.removeProperty("transform");
    body.style.removeProperty("translate");
    for (const key of ["translate", "opacity", "scale"]) shadow.style.removeProperty(key);
  }

  // 割り込みでは移動先から出直さず、今見えている足元から向きを変える。
  function foot() {
    const box = cat.getBoundingClientRect(), yard = cat.parentElement;
    const area = yard.getBoundingClientRect(), k = area.width / yard.offsetWidth;
    return { x: (box.left + box.width / 2 - area.left) / k, y: (box.bottom - area.top) / k,
      s: box.width / (cat.offsetWidth * k), box: cat.dataset.walk ? boxed : cat.dataset.inside === "box" };
  }

  function go(from, to, { jump, rise = 36, ms } = {}) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const distance = Math.hypot(dx, dy);
    if (!jump && distance < 3) return;
    const width = cat.parentElement.clientWidth;
    const dir = (Math.abs(dx) < 2 ? cat.dataset.flip === "true" : dx < 0) ? -1 : 1;
    const short = distance < 38;
    const steps = short ? 1 : Math.max(2, Math.round(distance / 54));
    const duration = ms ?? (jump ? Math.min(780, 455 + distance * .65) : Math.min(1250, steps * 172));
    // 上りも下りも、高い方の面から rise だけ上がる放物線。短い踏み切りと着地の間を取る。
    // 箱ではふちを越えてから飛ぶ。出入りの間は箱を動かさず、体だけを上下させる。
    const out = from.box ? 78 : 0, into = to.box ? 78 : 0;
    const arc = (Math.sqrt(rise) + Math.sqrt(rise + Math.abs(dy + out - into))) ** 2;
    const start = performance.now();
    cat.dataset.walk = dir > 0 ? "right" : "left";
    function tick(now) {
      const t = clamp((now - start) / duration);
      if (!cat.isConnected) { stop(); return; }
      if (t >= 1) { stop(); redraw(); return; }
      const flight = clamp((t - .17) / .65);
      const progress = jump ? flight : short ? ease(t) : t * .55 + ease(t) * .45;
      const inBox = !!((out && t <= .17) || (into && t >= .82));
      const rim = out + (into - out) * flight;
      const lift = jump && !inBox ? arc * flight * (1 - flight) + rim : 0;
      const y = from.y + dy * progress - lift;
      const stride = progress * steps;
      const pose = inBox ? null : jump ? (flight > 0 && flight < 1 ? "leap" : "crouch")
        : short ? null : Math.floor(stride) % 2 ? "walk_b" : "walk_a";
      const scale = from.s + (to.s - from.s) * ease(progress);
      const x = poseCenter(from.x + dx * progress, width, pose, scale);
      cat.style.transform = `translate(-50%, -100%) translate(${x - to.x}px, ${y - to.y}px) scale(${scale})`;
      // 踏み切りと着地で首を沈める。歩行中は足を浮かせず、踏み替えに合わせて背中を上下。
      const compression = jump ? .045 * (Math.sin(Math.PI * clamp(t / .17)) + Math.sin(Math.PI * clamp((t - .82) / .18)))
        : (short ? .065 : .026) * Math.sin(Math.PI * stride) ** 2;
      const tilt = jump ? -dir * 8 * Math.sin(Math.PI * flight * 2) : 0;
      body.style.transform = `rotate(${tilt}deg) scale(${1 + compression * .45}, ${1 - compression})`;
      if (out || into) {
        const reach = inBox ? (t <= .17 ? ease(t / .17) : ease((1 - t) / .18)) : 0;
        body.style.translate = `0 ${-rim * reach / scale}px`;
      }
      if (jump) {
        const fade = clamp(lift / 60);
        shadow.style.translate = `0 ${lift / scale}px`;
        shadow.style.scale = String(1 - fade * .42);
        shadow.style.opacity = String(1 - fade * .95);
      }
      if (art !== pose || boxed !== inBox) { art = pose; boxed = inBox; redraw(); }
      frame = requestAnimationFrame(tick);
    }
    tick(start);
  }
  return { foot, go, stop, get art() { return art; }, get boxed() { return boxed; } };
}
