// 大きな面で書いた複数の筆跡を、移動・回転できる白ふちのシール1枚にする。
import { clamp, el } from "../core/util.js";
import { svg } from "../core/transition-kit.js";
import { trapModalTab } from "../core/ui.js";
import { DOODLE_COLORS, DOODLE_LIMITS, strokePath } from "../core/purikura-doodle.js";

const WIDTH = 640, HEIGHT = 360;

function stickerPaths(paths) {
  let left = WIDTH, top = HEIGHT, right = 0, bottom = 0;
  for (const path of paths) {
    for (let i = 0; i < path.length; i += 2) {
      left = Math.min(left, path[i]); right = Math.max(right, path[i]);
      top = Math.min(top, path[i + 1]); bottom = Math.max(bottom, path[i + 1]);
    }
  }
  const scale = Math.min(1, 244 / Math.max(1, right - left), 110 / Math.max(1, bottom - top));
  const cx = (left + right) / 2, cy = (top + bottom) / 2;
  return paths.map(path => path.map((n, i) => Math.round((n - (i % 2 ? cy : cx)) * scale)));
}

export function openHandwritingPad({ root, screen, color, items, onPlace }) {
  const previous = document.activeElement;
  const paths = [];
  const budget = DOODLE_LIMITS.handPoints - items.reduce((sum, item) =>
    item.t === "hand" ? sum + item.paths.reduce((n, p) => n + p.length / 2, 0) : sum, 0);
  const area = svg("svg", { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, class: "pks-hand-area", "data-test": "pks-hand-area",
    "data-ink": color, role: "img", "aria-label": "指で文字を書くところ" });
  const ink = (DOODLE_COLORS.find(c => c.id === color) || DOODLE_COLORS[0]).hex;
  let active = null, used = 0;

  const btn = (cls, id, text, onclick) => el("button." + cls, { type: "button", text, dataset: { test: "pks-hand-" + id }, onclick });
  const status = el("p.pks-hand-status", { role: "status" });
  const undo = btn("pks-tool", "undo", "一筆戻す", () => {
    if (active || !paths.length) return;
    used -= paths.pop().length / 2;
    area.lastChild.remove();
    sync();
  });
  const cancel = btn("pks-leave", "cancel", "やめる", close);
  const place = btn("pks-done", "place", "写真に貼る", () => {
    if (active || !paths.length) return;
    const sticker = { t: "hand", c: color, paths: stickerPaths(paths) };
    close();
    onPlace(sticker);
  });
  const panel = el("div.pks-hand-dialog", { role: "dialog", "aria-modal": "true", "aria-label": "手書き文字",
    dataset: { test: "pks-hand-dialog" }, tabindex: "-1" }, [
    el("div.pks-hand-card", [el("div.pks-hand-heading", [el("strong", { text: "手書き文字" }), undo]), status, area,
      el("div.pks-hand-actions", [cancel, place])]),
  ]);
  function sync() {
    undo.disabled = place.disabled = !!active || !paths.length;
    status.textContent = !budget ? "前の手書きシールを消すと、また書けるよ" :
      (used >= budget || paths.length >= DOODLE_LIMITS.handPaths) ? "この文字はここまで。写真に貼ってね" :
        "大きく書いて、好きなところに貼ってね";
  }
  function close() {
    panel.remove();
    screen.inert = false;
    if (previous?.isConnected) previous.focus({ preventScroll: true });
  }
  function appendPoint(event) {
    const matrix = area.getScreenCTM();
    if (!matrix) return;
    const pos = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const x = Math.round(clamp(pos.x, 0, WIDTH)), y = Math.round(clamp(pos.y, 0, HEIGHT));
    let p = active.p;
    if (p.length && Math.hypot(x - p.at(-2), y - p.at(-1)) < 3) return;
    // 長く書いても線が途中で止まらないよう、この一筆だけ古い点を間引く。
    if (p.length / 2 >= Math.min(DOODLE_LIMITS.points, budget - used)) {
      if (p.length < 4) return;
      active.p = p = p.filter((_, i) => i % 4 < 2);
    }
    p.push(x, y);
    active.node.setAttribute("d", strokePath(p));
  }
  area.addEventListener("pointerdown", e => {
    if (active || e.button !== 0 || !e.isPrimary || used >= budget || paths.length >= DOODLE_LIMITS.handPaths) return;
    e.preventDefault();
    const node = svg("path", { fill: "none", stroke: ink, "stroke-width": 10, "stroke-linecap": "round", "stroke-linejoin": "round" });
    active = { id: e.pointerId, p: [], node };
    area.append(node);
    area.setPointerCapture(e.pointerId);
    appendPoint(e);
    sync();
  });
  area.addEventListener("pointermove", e => { if (active?.id === e.pointerId) appendPoint(e); });
  function finishStroke(e) {
    if (active?.id !== e.pointerId) return;
    if (e.type === "pointerup") appendPoint(e);
    if (e.type === "pointerup" && active.p.length) {
      paths.push(active.p);
      used += active.p.length / 2;
    } else active.node.remove();
    active = null;
    sync();
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) area.addEventListener(type, finishStroke);
  panel.addEventListener("keydown", e => {
    e.stopPropagation();
    if (e.key === "Escape") close();
    if (e.key === "Tab") trapModalTab(e, panel);
  });
  sync();
  root.append(panel);
  screen.inert = true;
  panel.focus({ preventScroll: true });
}
