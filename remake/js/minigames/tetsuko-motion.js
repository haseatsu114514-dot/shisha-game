// 庭の座標は肉球の接地点。移動中も猫のボタンごと動かし、見えている所でなでられるようにする。
import { PORTRAIT_WIDTH, drawWalk, hopAt } from "./tetsuko-walk.js";
import { poseCenter } from "./tetsuko-portrait.js";

const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => x * x * (3 - 2 * x);

export function catTravel(cat, body, redraw) {
  const shadow = cat.querySelector(".tt-cat-shadow");
  const walk = cat.querySelector(".tt-walk"), face = cat.querySelector('.tt-cat-img[data-face="normal"]');
  const head = body.querySelector(".tt-cat-head"), tail = body.querySelector(".tt-cat-tail");
  const replies = [];
  let frame = 0, boxed = false;

  // 座り絵の首と尾だけで返事をする。両端の値は、その時点の待機モーションに任せる。
  function settle() {
    for (const motion of replies) motion.cancel();
    replies.length = 0;
  }
  function gesture(part, duration, ...poses) {
    const frames = poses.map(([offset, angle, y = 0]) => ({
      offset, "--tt-move": `rotate(${angle}deg) translateY(${y}px)`, easing: "ease-in-out",
    }));
    replies.push(part.animate([{ easing: "ease-out" }, ...frames, {}], { duration }));
  }
  function respond({ kind, zone, fx, face, sweet, art, drop, warn, ignored }) {
    settle();
    if (art || cat.dataset.walk || cat.dataset.scene === "lap" || !head?.animate ||
        !head.parentElement.classList.contains("tt-parts") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (fx === "tail") {
      // じろりと振り向き、しっぽで床を打つ。
      gesture(head, 740, [.18, -8], [.59, -7]);
      gesture(tail, 670, [.28, 11], [.48, -15], [.72, 3]);
    } else if (!drop && !warn && !ignored && (kind === "pet" || (kind === "brush" && face === "smile"))) {
      // あごなら首を伸ばし、頭なら手に頬を預ける。背中は遅れて尾が動く。
      if (zone === "chin") {
        const lift = face === "smile" ? -5 : 0;
        gesture(head, 1060, [.31, -8, lift], [.62, -7, lift]);
      } else if (zone === "head") gesture(head, 1080, [.23, 4, 5], [.54, -7, -2], [.74, -6]);
      else gesture(head, 1150, [.42, 6, 6], [.68, 4, 4]);
      if (zone === "back" || kind === "brush" || sweet)
        gesture(tail, 1480, [.15, -2], [.58, 12], [.86, -5]);
    }
  }

  function stop() {
    settle();
    cancelAnimationFrame(frame);
    frame = 0;
    boxed = false;
    walk.hidden = true;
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
    const span = distance * PORTRAIT_WIDTH / (cat.offsetWidth * (from.s + to.s) / 2);
    // 庭では一歩二歩で届く近場だけを歩く。小物までの距離や段差は一跳びで越える。
    jump = jump || (!short && (span > 156 || Math.abs(dx) < Math.abs(dy)));
    const duration = ms ?? (jump ? Math.min(790, 490 + distance * .62) : short ? 172 : 305 + span * 2.1);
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
      const hop = jump ? hopAt(t) : null;
      const { flight = 0, dip = 0 } = hop || {};
      const progress = jump ? flight : short ? ease(t) : t * .55 + ease(t) * .45;
      const inBox = !!((out && flight === 0) || (into && flight === 1));
      const rim = out + (into - out) * flight;
      const lift = jump && !inBox ? arc * flight * (1 - flight) + rim : 0;
      const y = from.y + dy * progress - lift;
      const moving = !inBox && (jump || !short);
      if (moving) drawWalk(walk, face, span, progress, hop);
      else walk.hidden = true;
      const scale = from.s + (to.s - from.s) * ease(progress);
      const x = poseCenter(from.x + dx * progress, width, moving ? "walk" : null, scale);
      cat.style.transform = `translate(-50%, -100%) translate(${x - to.x}px, ${y - to.y}px) scale(${scale})`;
      // ごく近い時は体だけを傾ける。四足の動きは接地中の足も含めて描画側で扱う。
      const compression = inBox ? .045 * dip : !jump && short ? .065 * Math.sin(Math.PI * progress) ** 2 : 0;
      body.style.transform = `scale(${1 + compression * .45}, ${1 - compression})`;
      if (out || into) {
        const reach = inBox ? (flight === 0 ? ease(t / .22) : ease((1 - t) / .2)) : 0;
        body.style.translate = `0 ${-rim * reach / scale}px`;
      }
      if (jump) {
        const fade = clamp(lift / 60);
        shadow.style.translate = `0 ${lift / scale}px`;
        shadow.style.scale = String(1 - fade * .42);
        shadow.style.opacity = String(1 - fade * .95);
      }
      if (boxed !== inBox) { boxed = inBox; redraw(); }
      frame = requestAnimationFrame(tick);
    }
    tick(start);
  }
  return { foot, go, stop, respond, get boxed() { return boxed; } };
}
