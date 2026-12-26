// A throw is an upward swipe from the board or the grip. Travel and direction
// distinguish a throw from a tap or an abandoned drag. Power never moves the aim.
export function attachAxePullInput({ root, board, handle, signal, canPull, onGesture, onRelease, onCancel }) {
  const doc = root.ownerDocument, win = doc.defaultView;
  const lifetime = new AbortController();
  const listen = (node, type, fn, capture = false) => node.addEventListener(type, fn, { signal: lifetime.signal, capture });
  let flick = null;
  const available = () => !lifetime.signal.aborted && !doc.hidden && canPull();

  function end() {
    const previous = flick;
    if (!previous) return null;
    flick = null;
    const { node, id } = previous;
    if (node?.hasPointerCapture(id)) node.releasePointerCapture(id);
    onGesture(0);
    return previous;
  }
  function cancel(reason = null) {
    if (!end()) return false;
    onCancel(reason);
    return true;
  }
  function begin(e) {
    if (e.button !== 0 || !e.isPrimary || flick || !available() || !Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return;
    e.preventDefault();
    const node = e.currentTarget, rect = root.getBoundingClientRect();
    flick = { node, id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, rise: 0, rect, windowWidth: win.innerWidth, windowHeight: win.innerHeight,
      touch: e.pointerType === "touch", sampleY: e.clientY, sampleTime: e.timeStamp, speed: 0 };
    // Window capture listeners also work if the browser no longer owns the pointer.
    try { node.setPointerCapture(e.pointerId); } catch (error) {
      if (error.name !== "NotFoundError") throw error;
    }
    if (!root.contains(doc.activeElement)) root.focus({ preventScroll: true });
    onGesture(0);
  }
  function track(e) {
    if (!flick || flick.id !== e.pointerId) return;
    if (!available() || !Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)
      || (e.type === "pointermove" && e.pointerType !== "touch" && e.buttons === 0)) {
      cancel();
      return;
    }
    flick.dx = e.clientX - flick.x;
    flick.rise = flick.y - e.clientY;
    // Measure a short stroke in playfield heights per second. Using the
    // fastest stroke lets the player pause at the top without losing power.
    const dt = e.timeStamp - flick.sampleTime;
    const dy = flick.sampleY - e.clientY;
    if (dy > 0 && Number.isFinite(dt)) {
      const speed = dy * 1000 / (Math.max(60, dt) * Math.max(1, flick.rect.height));
      flick.speed = Math.max(flick.speed, speed);
    }
    if (dt >= 100 || dy < 0) {
      flick.sampleTime = e.timeStamp;
      flick.sampleY = e.clientY;
    }
    onGesture(swipeProgress());
  }
  function swipeProgress() {
    if (!flick?.node) return 0;
    return Math.max(0, Math.min(1, flick.rise / Math.max(1, flick.rect.height * .30)));
  }
  function power() {
    if (!flick?.node) return 0;
    // A 7% pull always reaches. A quick flick can supply the last 3%.
    const distance = Math.max(0, flick.rise) / Math.max(1, flick.rect.height);
    return Math.min(1, (distance + Math.min(.03, flick.speed * .056)) / .07);
  }
  // Keep the on-screen cue and the release decision on the same thresholds.
  function rejection() {
    if (!flick?.node) return "idle";
    const minRise = Math.max(16, flick.rect.height * .04);
    if (flick.rise <= -minRise) return "down";
    if (flick.rise < minRise) return flick.rise >= minRise / 2 ? "shallow" : "tap";
    if (Math.abs(flick.dx) > flick.rise * 1.4) return "lean";
    return null;
  }
  function finish(e) {
    if (!flick || flick.id !== e.pointerId) return;
    e.preventDefault(); e.stopPropagation();
    // The viewport and stage can already have resized before the event arrives.
    const rect = root.getBoundingClientRect();
    if (flick.windowWidth !== win.innerWidth || flick.windowHeight !== win.innerHeight
      || ["left", "top", "width", "height"].some(key => rect[key] !== flick.rect[key])) { cancel(); return; }
    track(e);
    if (!flick) return;
    const reason = rejection();
    if (reason) { cancel(reason === "tap" ? null : reason); return; }
    const progress = swipeProgress();
    const stroke = { power: power(), touch: flick.touch };
    end();
    if (available()) onRelease("pointer", progress, stroke);
  }
  function interrupted(e) {
    if (flick?.id === e.pointerId) cancel();
  }
  for (const node of [board, handle]) {
    listen(node, "pointerdown", begin);
    listen(node, "lostpointercapture", interrupted);
  }
  listen(win, "pointerdown", e => { if (flick?.node && flick.id !== e.pointerId) cancel(); }, true);
  listen(win, "pointermove", track, true);
  listen(win, "pointerup", finish, true);
  listen(win, "pointercancel", interrupted, true);
  listen(handle, "click", e => { e.preventDefault(); e.stopImmediatePropagation(); }, true);
  listen(root, "keydown", e => {
    if (e.code === "Tab") { cancel(); return; }
    if (e.code === "Escape") {
      if (cancel()) { e.preventDefault(); e.stopImmediatePropagation(); }
      return;
    }
    const editing = e.target !== handle && (e.target.matches?.("input, textarea, select, button, a") || e.target.isContentEditable);
    if (e.code !== "Space" || !available() || editing) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat && !flick) flick = { id: "keyboard" };
  }, true);
  listen(root, "keyup", e => {
    if (e.code !== "Space" || flick?.id !== "keyboard") return;
    e.preventDefault(); e.stopImmediatePropagation();
    end();
    if (available()) onRelease("keyboard", 0);
  }, true);
  listen(win, "blur", () => cancel());
  listen(win, "resize", () => cancel());
  listen(doc, "visibilitychange", () => cancel());
  const dispose = () => { lifetime.abort(); cancel(); signal?.removeEventListener("abort", dispose); };
  if (signal?.aborted) dispose(); else signal?.addEventListener("abort", dispose, { once: true });

  return {
    cancel,
    get pulling() { return flick !== null; },
    get touch() { return !!flick?.touch; },
    get rejection() { return rejection(); },
    get swipeProgress() { return swipeProgress(); },
    get power() { return power(); },
    get tilt() { return flick?.rise > 0 ? Math.max(-1, Math.min(1, flick.dx / flick.rise)) : 0; },
  };
}
