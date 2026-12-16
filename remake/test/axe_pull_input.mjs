import test from "node:test";
import assert from "node:assert/strict";
import { attachAxePullInput } from "../js/minigames/axe-pull-input.js";

class Node extends EventTarget {
  captures = new Set();
  listeners = [];

  addEventListener(type, fn, options) {
    this.listeners.push({ type, options });
    super.addEventListener(type, fn, options);
  }

  getBoundingClientRect() { return { top: 0, left: 0, width: 390, height: 390 }; }
  setPointerCapture(id) { this.captures.add(id); }
  hasPointerCapture(id) { return this.captures.has(id); }
  releasePointerCapture(id) {
    this.captures.delete(id);
    fire(this, "lostpointercapture", { pointerId: id });
  }
  focus() { this.ownerDocument.activeElement = this; }
  contains(node) { return this === node; }
}

function fire(node, type, props) {
  const event = new Event(type, { cancelable: true });
  for (const [key, value] of Object.entries(props)) Object.defineProperty(event, key, { value });
  node.dispatchEvent(event);
  return event;
}

function setup({ aborted = false } = {}) {
  const win = Object.assign(new Node(), { innerWidth: 390, innerHeight: 390 });
  const doc = Object.assign(new EventTarget(), { defaultView: win, hidden: false });
  const [root, board, handle] = Array.from({ length: 3 }, () => Object.assign(new Node(), { ownerDocument: doc }));
  const controller = new AbortController();
  if (aborted) controller.abort();
  const releases = [], gesture = [], cancels = [];
  let canPull = true;
  const input = attachAxePullInput({
    root, board, handle, signal: controller.signal, canPull: () => canPull,
    onGesture: progress => gesture.push(progress),
    onRelease: (...shot) => releases.push(shot),
    onCancel: reason => cancels.push(reason ?? null),
  });
  const pointer = (type, { x = 195, y = 300, timeStamp = 0, id = 1, buttons = 1, node = handle } = {}) => {
    const props = { pointerId: id, isPrimary: id === 1, button: 0, buttons, pointerType: "mouse", clientX: x, clientY: y, timeStamp };
    fire(win, type, props);
    if (type === "pointerdown") fire(node, type, props);
  };
  const key = (type, code, { repeat = false, target = root } = {}) => fire(root, type, { code, repeat, target });
  return { win, doc, root, board, handle, controller, releases, gesture, cancels, input, pointer, key,
    allow: value => { canPull = value; } };
}

test("valid upward swipes throw once through board and grip at any speed or delay", () => {
  for (const duration of [15, 250, 6000]) {
    for (const origin of ["board", "handle"]) {
      const s = setup();
      s.pointer("pointerdown", { node: s[origin] });
      s.pointer("pointermove", { y: 210, timeStamp: duration });
      assert(s.gesture.at(-1) > 0, "the grip follows the swipe");
      s.pointer("pointerup", { y: 210, timeStamp: duration + 3000 });
      s.pointer("pointerup", { y: 210, timeStamp: duration + 3010 });
      assert(fire(s.handle, "click", {}).defaultPrevented);
      assert.equal(s.releases.length, 1);
      assert.equal(s.releases[0][0], "pointer");
      assert.equal(s.input.pulling, false);
      assert.equal(s.gesture.at(-1), 0);
      assert.equal(s[origin].captures.size, 0);
      s.controller.abort();
    }
  }
});

test("rejected swipes restore the grip and leave the next swipe available", () => {
  for (const [end, reason] of [
    [{}, null], [{ y: 292 }, "shallow"], [{ y: 350 }, "down"], [{ x: 280, y: 270 }, "lean"],
  ]) {
    const s = setup();
    s.pointer("pointerdown");
    s.pointer("pointermove", { y: 190 });
    s.pointer("pointerup", end);
    assert.deepEqual(s.releases, []);
    assert.deepEqual(s.cancels, [reason]);
    assert.equal(s.input.pulling, false);
    assert.equal(s.gesture.at(-1), 0);
    s.pointer("pointerdown");
    s.pointer("pointerup", { y: 210 });
    assert.equal(s.releases.length, 1);
    s.controller.abort();
  }
});

test("capture listeners clear an interrupted or abandoned swipe before the next throw", () => {
  const interruptions = [
    ["pointercancel", s => s.pointer("pointercancel")],
    ["lost capture", s => fire(s.handle, "lostpointercapture", { pointerId: 1 })],
    ["released mouse", s => s.pointer("pointermove", { y: 230, buttons: 0 })],
    ["second pointer", s => s.pointer("pointerdown", { id: 2 })],
    ["blur", s => fire(s.win, "blur", {})],
    ["resize", s => fire(s.win, "resize", {})],
    ["hidden page", s => { s.doc.hidden = true; fire(s.doc, "visibilitychange", {}); }],
    ["disabled throw", s => s.allow(false)],
    ["abort", s => s.controller.abort()],
  ];
  for (const [reason, interrupt] of interruptions) {
    const s = setup();
    for (const type of ["pointerup", "pointercancel"])
      assert(s.win.listeners.find(listener => listener.type === type)?.options.capture);
    s.pointer("pointerdown");
    s.pointer("pointermove", { y: 210 });
    s.pointer("pointerup", { id: 2, y: 210 });
    assert.equal(s.input.pulling, true, reason);
    interrupt(s);
    s.pointer("pointerup", { y: 210 });
    assert.equal(s.releases.length, 0, reason);
    assert.equal(s.cancels.length, 1, reason);
    assert.equal(s.input.pulling, false, reason);
    assert.equal(s.gesture.at(-1), 0, reason);
    s.controller.abort();
  }
});

test("Space throws once on release, even without a hold", () => {
  const s = setup();
  assert(s.key("keydown", "Space").defaultPrevented);
  s.key("keydown", "Space", { repeat: true });
  assert(s.key("keyup", "Space").defaultPrevented);
  s.key("keyup", "Space");
  assert.equal(s.releases.length, 1);
  assert.equal(s.releases[0][0], "keyboard");
  assert.equal(s.input.pulling, false);
  for (const code of ["Escape", "Tab"]) {
    s.key("keydown", "Space");
    assert.equal(s.key("keydown", code).defaultPrevented, code === "Escape");
    s.key("keyup", "Space");
    assert.equal(s.releases.length, 1);
    assert.equal(s.input.pulling, false);
  }
  s.allow(false);
  assert(!s.key("keydown", "Space").defaultPrevented);
  assert(!s.key("keyup", "Space").defaultPrevented);
  s.controller.abort();
});

test("a pointerup after a synchronous resize cancels before the resize event", () => {
  for (const change of ["viewport", "stage"]) {
    const s = setup();
    s.pointer("pointerdown");
    s.pointer("pointermove", { y: 210 });
    if (change === "viewport") s.win.innerWidth = 410;
    else s.root.getBoundingClientRect = () => ({ top: 0, left: 0, width: 390, height: 420 });
    s.pointer("pointerup", { y: 210 });
    assert.equal(s.releases.length, 0, change);
    assert.equal(s.input.pulling, false, change);
    assert.equal(s.gesture.at(-1), 0, change);
    s.controller.abort();
  }
});

test("a pre-aborted adapter is inert", () => {
  const s = setup({ aborted: true });
  s.pointer("pointerdown");
  s.pointer("pointerup", { y: 200 });
  assert(!s.key("keydown", "Space").defaultPrevented);
  assert.deepEqual(s.gesture, []);
  assert.deepEqual(s.releases, []);
});
