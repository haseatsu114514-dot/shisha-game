// 写真と保存の座標は共通。拡大やコマの切り替えは SVG の画面変換に任せる。
import { clamp } from "../core/util.js";
import { DOODLE_LIMITS, DOODLE_PENS, DOODLE_W, strokeNode, strokePath } from "../core/purikura-doodle.js";

// 線の途中と、点を打っただけの線も消せるよう、各区間で指に一番近い点を調べる。
function touches(stroke, x, y, radius, top, bottom) {
  const { p, w, e } = stroke;
  const reach = radius + DOODLE_PENS.find(pen => pen.id === w).width / 2 + (e === "none" ? 0 : 4);
  let ax = p[0], ay = p[1];
  for (let i = 0; i < p.length; i += 2) {
    const dx = p[i] - ax, dy = p[i + 1] - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const py = ay + t * dy;
    if (py >= top && py <= bottom && (x - ax - t * dx) ** 2 + (y - py) ** 2 <= reach ** 2) return true;
    ax = p[i]; ay = p[i + 1];
  }
  return false;
}

// 文字の隙間や中抜きのスタンプも、指でつかめるようにする。
function itemAt(event, items) {
  const hit = event.target.closest?.(".pkd-item");
  if (hit) return Number(hit.dataset.index);
  for (let i = items.children.length - 1; i >= 0; i--) {
    const { left, right, top, bottom } = items.children[i].getBoundingClientRect();
    if (event.clientX >= left - 6 && event.clientX <= right + 6 &&
        event.clientY >= top - 6 && event.clientY <= bottom + 6) return i;
  }
  return -1;
}

export function bindPurikuraGestures({
  layer, live, itemsG, strokesG, getDoc, getTool, getBounds, pen,
  record, revert, select, render, drawSelection, onLimit,
}) {
  let active = null;
  function point(event, inverse) {
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
    const [top, bottom] = getBounds();
    return { x: clamp(Math.round(p.x), 0, DOODLE_W), y: clamp(Math.round(p.y), top, bottom) };
  }
  function beforeChange() {
    active.before ??= JSON.stringify(getDoc());
  }
  function erase(at, radius) {
    const { strokes } = getDoc();
    const [top, bottom] = getBounds();
    const { x, y } = active.last, dx = at.x - x, dy = at.y - y;
    // 指が速く動いても、前の位置から現在地までの途中にある線を拾う。
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / radius));
    for (let i = strokes.length - 1; i >= 0; i--) {
      for (let j = 1; j <= steps; j++) {
        if (!touches(strokes[i], x + dx * j / steps, y + dy * j / steps, radius, top, bottom)) continue;
        beforeChange();
        strokes.splice(i, 1);
        strokesG.children[i].remove();
        break;
      }
    }
    active.last = at;
  }
  function update(event, final = false) {
    const matrix = layer.getScreenCTM();
    if (!matrix) return;
    const inverse = matrix.inverse();
    const { tool, stroke, index } = active;
    if (tool === "move") {
      const at = point(event, inverse), item = getDoc().items[index];
      const [top, bottom] = getBounds();
      const x = clamp(at.x + active.dx, 0, DOODLE_W), y = clamp(at.y + active.dy, top, bottom);
      if (x === item.x && y === item.y) return;
      beforeChange();
      item.x = x; item.y = y;
      itemsG.children[index].setAttribute("transform", `translate(${x} ${y}) rotate(${item.r}) scale(${item.s})`);
      drawSelection();
      return;
    }
    const samples = event.getCoalescedEvents?.();
    const scale = Math.hypot(inverse.a, inverse.b);
    for (const sample of samples?.length ? samples : [event]) {
      const at = point(sample, inverse);
      if (tool === "erase") { erase(at, 9 * scale); continue; }
      const p = stroke.p;
      if (Math.hypot(at.x - p.at(-2), at.y - p.at(-1)) < (final ? 1 : clamp(scale, 1, 4))) continue;
      if (p.length >= active.maxPoints * 2) {
        if (active.maxPoints < DOODLE_LIMITS.points) {
          if (!active.full) onLimit();
          active.full = true;
          break;
        }
        // 長い一筆は古い点を間引いて指先までつなげる。
        stroke.p = p.filter((_, i) => i % 4 < 2);
      }
      stroke.p.push(at.x, at.y);
    }
    if (stroke && !final) {
      const path = strokePath(stroke.p);
      for (const line of live.firstChild.children) line.setAttribute("d", path);
    }
  }

  // 2本指の拡大に変わった時だけ、一筆目の点や途中の移動を残さない。
  function endGesture(cancel = false) {
    if (!active) return;
    const { id, before, stroke } = active;
    active = null;
    // 拡大中の1本目は指を離すまで保持する。ここで失うと親の拡大操作も終了してしまう。
    if (!cancel && layer.hasPointerCapture(id)) layer.releasePointerCapture(id);
    if (stroke) {
      live.replaceChildren();
      if (cancel) return;
      record();
      getDoc().strokes.push(stroke);
    } else if (!before) return;
    else if (cancel) revert(before);
    else record(before);
    render();
  }

  layer.addEventListener("pointerdown", event => {
    if (active || event.defaultPrevented || !event.isPrimary || event.button !== 0) return;
    const tool = getTool(), matrix = layer.getScreenCTM();
    if (!tool || !matrix) return;
    event.preventDefault();
    const inverse = matrix.inverse(), at = point(event, inverse);
    const id = event.pointerId;
    if (tool === "pen") {
      const { strokes } = getDoc();
      const left = DOODLE_LIMITS.totalPoints - strokes.reduce((n, s) => n + s.p.length / 2, 0);
      if (strokes.length >= DOODLE_LIMITS.strokes || left < 2) { onLimit(); return; }
      const stroke = { c: pen.c, w: pen.w, e: pen.e, p: [at.x, at.y] };
      active = { id, tool, stroke, maxPoints: Math.min(left, DOODLE_LIMITS.points) };
      live.replaceChildren(strokeNode(stroke));
    } else if (tool === "erase") {
      active = { id, tool, last: at };
      erase(at, 9 * Math.hypot(inverse.a, inverse.b));
    } else {
      const index = itemAt(event, itemsG);
      select(index);
      if (index < 0) return;
      const item = getDoc().items[index];
      active = { id, tool, index, dx: item.x - at.x, dy: item.y - at.y };
    }
    layer.setPointerCapture(id);
  });
  layer.addEventListener("pointermove", event => {
    if (event.pointerId === active?.id) update(event);
  });
  layer.addEventListener("pointerup", event => {
    if (event.pointerId !== active?.id) return;
    update(event, true);
    endGesture();
  });
  for (const type of ["pointercancel", "lostpointercapture"]) {
    layer.addEventListener(type, event => { if (event.pointerId === active?.id) endGesture(); });
  }
  return endGesture;
}
