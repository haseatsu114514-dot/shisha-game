// 実穴の座標を手元のアルミへ映す。入力・判定・ゲームの時計は穴あけ側に置く。
import { el } from "../core/util.js";
import { makingUrl } from "../core/data.js";
import { workerImage } from "./worker-scenes.js";

// 1536×1024の同じ画角で生成した、穴のないハガルと右手3枚の位置合わせ。
export const FOIL_VIEW = Object.freeze({ width: 1536, height: 1024, cx: 660, cy: 426, rx: 216, ry: 125, tipX: 824, tipY: 365 });
const HAND_FRAMES = {
  hover: { file: "hajime_craft_holes_hover.png", tip: [822, 326], lift: 30 },
  contact: { file: "hajime_craft_holes_contact.png", tip: [824, 365], lift: 0 },
  release: { file: "hajime_craft_holes_release.png", tip: [824, 335], lift: 60 },
};
const SVG_NS = "http://www.w3.org/2000/svg";

export function buildWorkerHoles(onReady) {
  const frames = Object.entries(HAND_FRAMES).map(([pose, frame]) => {
    const img = el("img.worker-punch-hand", { alt: "", hidden: true, draggable: false, dataset: { pose } });
    return { pose, ...frame, image: workerImage(img, makingUrl(frame.file), onReady) };
  });
  const dots = document.createElementNS(SVG_NS, "svg");
  dots.classList.add("worker-punch-dots");
  dots.setAttribute("viewBox", `0 0 ${FOIL_VIEW.width} ${FOIL_VIEW.height}`);
  dots.setAttribute("preserveAspectRatio", "xMidYMid meet");
  const hands = el("div.worker-punch-hands", frames.map(frame => frame.image.img));
  const root = el("div.worker-punch", { hidden: true, "aria-hidden": "true", dataset: { test: "worker-punch", pose: "hover" } }, [dots, hands]);
  let target = [0.75, -0.5], timers = [], latest = null;
  const available = () => frames.every(frame => frame.image.loaded);
  const prepare = () => Promise.all(frames.map(frame => frame.image.prepare()));
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  // 枠の大きさは覚えておき、穴を開けるたびに測り直さない（毎回測ると、その場で配置の計算をやり直させて重い・CRN）。
  // 大きさが変わった時（ResizeObserver）と、表示し直した時だけ測る。
  let size = null;
  const measure = () => { size = [root.clientWidth, root.clientHeight]; };
  const positionHand = () => {
    if (!size?.[0] || !size?.[1]) measure();
    const scale = Math.min(size[0] / FOIL_VIEW.width, size[1] / FOIL_VIEW.height);
    const x = FOIL_VIEW.cx + target[0] * FOIL_VIEW.rx - FOIL_VIEW.tipX;
    const y = FOIL_VIEW.cy + target[1] * FOIL_VIEW.ry - FOIL_VIEW.tipY;
    hands.style.transform = `translate(${x * scale}px, ${y * scale}px)`;
    // 生成絵の数pxの位置差は画像を再加工せず、表示時の位置合わせで補正。
    frames.forEach(frame => {
      const dx = FOIL_VIEW.tipX - frame.tip[0];
      const dy = FOIL_VIEW.tipY - frame.lift - frame.tip[1];
      frame.image.img.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
    });
  };
  const resize = typeof ResizeObserver === "function" ? new ResizeObserver(() => { measure(); positionHand(); }) : null;
  const pose = name => {
    root.dataset.pose = name;
    frames.forEach(frame => { frame.image.img.hidden = frame.pose !== name; });
  };
  const reset = () => {
    clearTimers();
    latest = null;
    dots.replaceChildren();
    target = [0.75, -0.5];
    pose("hover");
    if (!root.hidden) positionHand();
  };
  const later = (name, ms) => timers.push(setTimeout(() => {
    if (!root.isConnected || root.hidden) { clearTimers(); return; }
    pose(name);
  }, ms));
  const paintHoles = ({ dots: positions, sizes }) => {
    // ズレた穴や浅い穴も、大きさと座標を実際の入力どおりに映す。既存の穴は作り直さず増分だけ足す。
    const existing = dots.childElementCount;
    const start = positions.length < existing ? (dots.replaceChildren(), 0) : existing;
    for (let i = start; i < positions.length; i++) {
      const [x, y] = positions[i];
      const dot = document.createElementNS(SVG_NS, "ellipse");
      const size = sizes?.[i] || 1;
      dot.setAttribute("cx", String(FOIL_VIEW.cx + x * FOIL_VIEW.rx));
      dot.setAttribute("cy", String(FOIL_VIEW.cy + y * FOIL_VIEW.ry));
      dot.setAttribute("rx", String(5 * size));
      dot.setAttribute("ry", String(3.2 * size));
      dot.dataset.x = String(x); dot.dataset.y = String(y);
      dots.append(dot);
    }
  };
  reset();
  return { root, prepare, get available() { return available(); }, reset,
    dispose() {
      clearTimers();
      resize?.disconnect();
      latest = null;
    },
    show(visible) {
      const hidden = !visible || !available();
      if (root.hidden === hidden) return;
      root.hidden = hidden;
      if (root.hidden) { clearTimers(); resize?.disconnect(); }
      else {
        if (latest) paintHoles(latest);
        measure(); positionHand(); resize?.observe(root);
      }
    },
    punch(event) {
      if (!root.isConnected) return;
      latest = event;
      target = event.target;
      if (root.hidden) return;
      clearTimers();
      paintHoles(event);
      positionHand();
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) { pose("hover"); return; }
      pose("contact"); later("release", 90); later("hover", 180);
    },
  };
}
