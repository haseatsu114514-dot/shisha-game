// 座標はマス単位。広さが変わっても同じマスを見続ける。
export function camera(map, selection, { onChange = () => {}, canInteract = () => true } = {}) {
  let x = 0,
    y = 0,
    scale = 1,
    fit = false,
    limits;
  let step, space, minScale;
  const clamp = (v, min, max) => (min < max ? Math.max(min, Math.min(max, v)) : (min + max) / 2);
  const pointers = new Map();
  let previous,
    dragged = false;

  function measure(nodes) {
    const xs = nodes.map((n) => n.gx),
      ys = nodes.map((n) => n.gy);
    limits = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
    resize();
  }
  function resize() {
    if (!limits) return;
    const w = map.clientWidth,
      h = map.clientHeight;
    if (!w || !h) return;
    step = Math.min(112, Math.max(60, Math.min(w / 5.9, h / 5.85 + 5)));
    space = { w, h };
    map.style.setProperty("--cell", step + "px");
    minScale = Math.min(w / (limits.right - limits.left + 1.74), h / (limits.bottom - limits.top + 1.74)) / step;
    minScale = Math.min(0.92, minScale);
    if (fit) overview(true);
    else focus(selection(), true);
  }
  function draw(smooth) {
    if (!space || !limits) return;
    const unit = step * scale;
    const { w, h } = space;
    const px = w / (2 * unit) - 0.82,
      py = h / (2 * unit) - 0.83;
    x = clamp(x, limits.left + px, limits.right - px);
    y = clamp(y, limits.top + py, limits.bottom - py);
    map.classList.toggle("smooth", !!smooth);
    map.style.setProperty("--camera", `translate(${w / 2 - x * unit}px,${h / 2 - y * unit}px) scale(${scale})`);
    map.classList.toggle("mini", unit < 53);
    map.classList.toggle("overview", fit);
    onChange({ fit, mini: unit < 53, canShrink: scale > minScale, canGrow: scale < 1.85 });
  }
  function focus(n, center = false) {
    if (!n || !space || !limits) return;
    if (fit) {
      scale = 1;
      fit = false;
      center = true;
    }
    const dx = Math.max(0, space.w / (step * scale * 2) - 0.82);
    const dy = Math.max(0, space.h / (step * scale * 2) - 0.85);
    if (center || Math.abs(n.gx - x) > dx) x = n.gx;
    if (center || Math.abs(n.gy - y) > dy) y = n.gy;
    draw(true);
  }
  function overview(on = !fit) {
    if (!space || !limits) return;
    fit = on;
    scale = on ? minScale : 1;
    if (!fit) {
      focus(selection(), true);
      return;
    }
    x = (limits.left + limits.right) / 2;
    y = (limits.top + limits.bottom) / 2;
    draw(true);
  }
  function zoom(factor, pos, before = pos) {
    if (!space || !limits) return;
    const orig = scale;
    scale = clamp(scale * factor, minScale, 1.85);
    if (scale === minScale) {
      if (!fit) overview(true);
      return;
    }
    fit = false;
    if (pos) {
      x += (before.x / orig - pos.x / scale) / step;
      y += (before.y / orig - pos.y / scale) / step;
      draw(false);
    } else focus(selection(), true);
  }
  function local(e) {
    const r = map.getBoundingClientRect();
    return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 };
  }
  function gesture() {
    const [a, b] = pointers.values();
    if (!b) return a;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  }
  map.addEventListener("pointerdown", (e) => {
    if (map.hasAttribute("data-practice") || !canInteract(e)) return;
    if (e.button !== 0 || pointers.size >= 2) return;
    dragged = pointers.size > 0;
    pointers.set(e.pointerId, local(e));
    previous = gesture();
    // タップの対象を保ちつつ、外に動いた指もしばらく追う。
    try { e.target.setPointerCapture(e.pointerId); } catch { /* すでに指が離れた */ }
  });
  map.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, local(e));
    const pos = gesture();
    if (!dragged && Math.hypot(pos.x - previous.x, pos.y - previous.y) < 6) return;
    dragged = true;
    zoom(previous.distance ? pos.distance / previous.distance : 1, pos, previous);
    previous = pos;
  });
  function release(e) {
    pointers.delete(e.pointerId);
    previous = gesture();
  }
  map.addEventListener("pointerup", release);
  map.addEventListener("pointercancel", release);
  map.addEventListener(
    "click",
    (e) => {
      if (!map.hasAttribute("data-practice") && dragged && e.detail) e.stopPropagation();
    },
    true
  );
  map.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || map.hasAttribute("data-practice") || !canInteract(e)) return;
      e.preventDefault();
      zoom(Math.exp(-e.deltaY * 0.0015), local(e));
    },
    { passive: false }
  );
  new ResizeObserver(resize).observe(map);
  function savePosition() {
    const position = { x, y, scale, fit };
    return () => {
      if (position.fit || position.scale <= minScale) return overview(true);
      ({ x, y, scale, fit } = position);
      draw(true);
    };
  }
  function reset() {
    pointers.clear(); previous = null; dragged = false; limits = space = undefined; fit = false; scale = 1;
  }
  return { measure, focus, zoom, overview, savePosition, reset, get fit() { return fit; } };
}
