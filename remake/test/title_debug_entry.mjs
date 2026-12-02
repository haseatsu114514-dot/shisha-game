// 縦タイトルの版表示は入場を飛ばさず、本編の版表示へクリックを中継する。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../js/looks/vertical/title.js", import.meta.url), "utf8");
const nodes = new Map();
function el(selector, attributes = {}, children = []) {
  if (Array.isArray(attributes)) { children = attributes; attributes = {}; }
  const classes = new Set(selector.split(".").slice(1));
  const listeners = new Map();
  const node = {
    selector, children, listeners, ...attributes,
    classList: {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      contains: name => classes.has(name),
    },
    addEventListener: (type, handler) => listeners.set(type, handler),
    closest: name => name === ".vt-tt-ver" && classes.has("vt-tt-ver") ? node : null,
  };
  nodes.set(selector, node);
  return node;
}
let forwarded = 0;
const liveVersion = { click: () => { forwarded++; } };
const context = vm.createContext({
  el, imgFileUrl: name => name, textOf: () => "", cssUrl: () => "",
  document: { querySelector: selector => selector === "#screen > .title .title-ver" ? liveVersion : null },
  matchMedia: () => ({ matches: false }),
  setTimeout: () => 1, clearTimeout: () => {},
});
vm.runInContext(source.slice(source.indexOf("export function createTitleScene")).replace("export function", "function") +
  ";globalThis.createTitleScene=createTitleScene;", context);
const scene = context.createTitleScene({ over: { append() {}, hidden: true } });
const root = nodes.get("div.vt-tt");
const ver = nodes.get("div.vt-tt-ver");
function tapVersion() {
  const pointer = { target: ver, stopped: false, stopPropagation() { this.stopped = true; } };
  ver.listeners.get("pointerdown")(pointer);
  if (!pointer.stopped) root.listeners.get("pointerdown")(pointer);
  const click = { target: ver, stopped: false, stopPropagation() { this.stopped = true; }, preventDefault() {} };
  root.listeners.get("click")(click); // capture
  if (!click.stopped) ver.listeners.get("click")(click);
}

scene.enter();
for (let i = 0; i < 5; i++) tapVersion();
assert.equal(root.classList.contains("vt-tt-ready"), false, "版表示で入場を飛ばさない");
assert.equal(forwarded, 0, "入場中はデバッグ用クリックを数えない");
context.matchMedia = () => ({ matches: true });
scene.enter();
for (let i = 0; i < 5; i++) tapVersion();
assert.equal(forwarded, 5, "入場後のタップは本編の版表示へ1回ずつ届く");
console.log("title_debug_entry: all assertions passed");
