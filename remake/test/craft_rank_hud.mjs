import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { test } from "node:test";

const source = await readFile(new URL("../js/craft/rank-hud.js", import.meta.url), "utf8");
const utilSource = await readFile(new URL("../js/core/util.js", import.meta.url), "utf8");

async function harness({ reduced = false, hidden = false } = {}) {
  class Node extends EventTarget {
    constructor(tag = "span", text = "") {
      super(); this.tagName = tag.toUpperCase(); this.children = []; this.parentNode = null;
      this.dataset = {}; this.attributes = new Map(); this.style = { setProperty(key, value) { this[key] = value; }, getPropertyValue(key) { return this[key] ?? ""; }, removeProperty(key) { delete this[key]; } };
      this.className = ""; this.hidden = false; this._text = text; this.textWrites = 0;
      this.classList = { add: (...names) => { this.className = [...new Set([...this.className.split(" ").filter(Boolean), ...names])].join(" "); },
        contains: name => this.className.split(" ").includes(name) };
    }
    set textContent(value) { this.textWrites++; this.replaceChildren(); this._text = String(value); }
    get textContent() { return this._text + this.children.map(child => child.textContent).join(""); }
    get isConnected() { return this === document.body || !!this.parentNode?.isConnected; }
    get firstChild() { return this.children[0] ?? null; }
    get firstElementChild() { return this.children.find(node => node.tagName !== "#TEXT") ?? null; }
    get lastElementChild() { return [...this.children].reverse().find(node => node.tagName !== "#TEXT") ?? null; }
    get nextSibling() { return this.parentNode?.children[this.parentNode.children.indexOf(this) + 1] ?? null; }
    setAttribute(key, value) { this.attributes.set(key, String(value)); if (key === "hidden") this.hidden = true; }
    getAttribute(key) { return this.attributes.get(key) ?? null; }
    removeAttribute(key) { this.attributes.delete(key); if (key === "hidden") this.hidden = false; }
    append(...nodes) { nodes.forEach(node => { node.remove(); node.parentNode = this; this.children.push(node); }); }
    prepend(node) { this.insertBefore(node, this.firstChild); }
    insertBefore(node, next) { node.remove(); node.parentNode = this; const index = this.children.indexOf(next); this.children.splice(index < 0 ? this.children.length : index, 0, node); }
    remove() { if (this.parentNode) { this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1); this.parentNode = null; } }
    replaceWith(node) { const parent = this.parentNode, next = this.nextSibling; this.remove(); if (parent) parent.insertBefore(node, next); }
    replaceChildren(...nodes) { this.children.forEach(node => { node.parentNode = null; }); this.children = []; this._text = ""; this.append(...nodes); }
    querySelector(selector) { const matches = node => selector[0] === "." ? node.classList.contains(selector.slice(1)) : node.tagName.toLowerCase() === selector; for (const child of this.children) { if (matches(child)) return child; const found = child.querySelector(selector); if (found) return found; } return null; }
  }
  const document = { baseURI: "https://game.example/remake/", hidden, createElement: tag => new Node(tag), createTextNode: text => new Node("#text", text) };
  document.body = new Node("body");
  let timerId = 0;
  const timers = new Map();
  const context = vm.createContext({ document, Node, URL, matchMedia: () => ({ matches: reduced }),
    setTimeout: callback => { timers.set(++timerId, callback); return timerId; }, clearTimeout: id => timers.delete(id) });
  const util = new vm.SourceTextModule(utilSource, { context }); await util.link(() => { throw new Error("Unexpected util dependency"); }); await util.evaluate();
  const module = new vm.SourceTextModule(source, { context });
  await module.link(spec => { assert.equal(spec, "../core/util.js"); return util; }); await module.evaluate();
  const top = document.createElement("div"); top.classList.add("bench-top"); document.body.append(top);
  const mode = util.namespace.el("span.bench-mode", { text: "SMOKE CROWN CUP" });
  const phases = util.namespace.el("nav.bench-progress"), button = util.namespace.el("button", { text: "外観を選ぶ" });
  top.append(mode, phases, button);
  return { api: module.namespace, document, top, mode, phases, button, timers };
}

test("unmeasured rank has no invented grade or progress", async () => {
  const h = await harness(), rank = h.api.buildCraftRank();
  assert.equal(rank.root.dataset.grade, "unavailable");
  assert.equal(rank.root.querySelector(".craft-rank-grade").textContent, "—");
  assert.equal(rank.root.querySelector(".craft-rank-meter").hidden, true);
  assert.match(rank.root.querySelector(".craft-rank-status").textContent, /未計測/);
  rank.update({ label: "SSS", progress: .8 });
  assert.equal(rank.root.querySelector("small"), null);
  assert.equal(rank.root.querySelector(".craft-rank-meter").hidden, true);
});

test("all seven grades and unchanged caller snapshots are supported", async () => {
  const h = await harness(), rank = h.api.buildCraftRank();
  for (const grade of h.api.CRAFT_GRADES) {
    const snapshot = Object.freeze({ grade, label: grade === "A" ? "Aromatic" : "" });
    rank.update(snapshot);
    assert.equal(rank.root.dataset.grade, grade);
    assert.equal(rank.root.querySelector(".craft-rank-grade").textContent, grade);
    if (grade === "A") assert.equal(rank.root.querySelector("small").textContent, "romatic");
    assert.equal(snapshot.grade, grade);
  }
});

test("invalid grades and progress fail without partially changing the view", async () => {
  const h = await harness(), rank = h.api.buildCraftRank({ grade: "B" });
  for (const snapshot of [{ grade: "WINNER" }, { grade: "A", progress: NaN }, { grade: "A", progress: 1.1 }, { grade: "A", progress: -.1 }]) {
    assert.throws(() => rank.update(snapshot), /rank/i); assert.equal(rank.root.dataset.grade, "B");
  }
});

test("progress is optional, accepts zero, and does not replay motion or speech", async () => {
  const h = await harness(), rank = h.api.mountCraftRank(h.top, { grade: "B", progress: 0 });
  const meter = rank.root.querySelector(".craft-rank-meter"), status = rank.root.querySelector(".craft-rank-status");
  assert.equal(meter.hidden, false); assert.equal(meter.getAttribute("aria-valuenow"), "0");
  const writes = status.textWrites;
  rank.update({ grade: "B", progress: .5 });
  assert.equal(meter.getAttribute("aria-valuenow"), "50"); assert.equal(status.textWrites, writes);
  assert.equal(rank.root.dataset.change, undefined); assert.equal(h.timers.size, 0);
  rank.update({ grade: "B" }); assert.equal(meter.hidden, true); assert.equal(meter.getAttribute("aria-valuenow"), null);
});

test("large gains extend the meter animation and a loss retracts it", async () => {
  const h = await harness(), rank = h.api.buildCraftRank({ grade: "B", progress: .2 });
  const meter = rank.root.querySelector(".craft-rank-meter");
  rank.update({ grade: "B", progress: .21 });
  const small = parseFloat(meter.style["--rank-move-time"]);
  rank.update({ grade: "B", progress: .6 });
  const large = parseFloat(meter.style["--rank-move-time"]);
  assert(large > small);
  rank.update({ grade: "B", progress: .55 });
  assert.equal(meter.getAttribute("aria-valuenow"), "55");
  assert(parseFloat(meter.style["--rank-move-time"]) < large);
});

test("a step gauge fills its own band, marks the rank boundaries and shows misses (#4567)", async () => {
  const h = await harness(), rank = h.api.buildCraftRank();
  const meter = rank.root.querySelector(".craft-rank-meter");
  const width = () => parseFloat(meter.firstElementChild.style.width);
  rank.update({ grade: "D", progress: .5, trackAcrossGrades: true, stepFill: .3, marks: { next: .4, floor: null } });
  assert.equal(width(), 30, "the step fill replaces the whole-run position");
  assert.equal(meter.dataset.marks, "next");
  assert.equal(meter.style["--rank-next"], "40%");
  assert.match(meter.getAttribute("aria-valuetext"), /この工程 30%、ランク D、次はC/);
  rank.update({ grade: "C", progress: .1, trackAcrossGrades: true, stepFill: .45, marks: { next: null, floor: .4 } }, { pulse: true });
  assert.equal(meter.dataset.marks, "floor", "the passed boundary becomes the floor of the new rank");
  assert.equal(meter.style["--rank-next"], undefined);
  assert.equal(meter.dataset.gain, "1");
  rank.update({ grade: "C", progress: .09, trackAcrossGrades: true, stepFill: .44, marks: { floor: .4 } });
  assert.equal(meter.dataset.loss, undefined, "a small drift without a miss does not flash");
  rank.update({ grade: "C", progress: .08, trackAcrossGrades: true, stepFill: .43, marks: { floor: .4 } }, { miss: true });
  assert.equal(meter.dataset.loss, "1", "a miss that lowers the gauge flashes");
  rank.update({ grade: "D", progress: .9, trackAcrossGrades: true, stepFill: .3, marks: { next: .4 } });
  assert.equal(meter.dataset.loss, "2", "a large drop flashes even without a miss flag");
  // 次の工程へ: 縮む動きも赤い光も出さずに空から。
  rank.update({ grade: "D", progress: .9, trackAcrossGrades: true, stepFill: 0, reset: true, marks: {} });
  assert.equal(width(), 0);
  assert.equal(meter.style["--rank-move-time"], "0ms");
  assert.equal(meter.dataset.loss, "2");
  // 工程の始めにミスが続くと、帯の左端を割った分が赤い借りとして伸びる。
  rank.update({ grade: "D", progress: .8, trackAcrossGrades: true, stepFill: 0, debt: .12, marks: {} }, { miss: true });
  assert.equal(meter.style["--rank-debt"], "12%");
  assert.equal(meter.dataset.loss, "3");
  assert.match(meter.getAttribute("aria-valuetext"), /マイナス12%/);
  rank.update({ grade: "D", progress: .85, trackAcrossGrades: true, stepFill: .05, debt: 0, marks: {} });
  assert.equal(meter.style["--rank-debt"], undefined);
  assert.throws(() => rank.update({ grade: "D", progress: .5, stepFill: 1.2 }), { name: "RangeError" });
});

test("misses damage the rank badge even when the gauge still rises, and gauge moves pick a spring or a drop (CRN23・CRN24)", async () => {
  const h = await harness(), rank = h.api.buildCraftRank();
  const meter = rank.root.querySelector(".craft-rank-meter");
  const gauge = (stepFill, extra = {}) => ({ grade: "C", progress: .5, trackAcrossGrades: true, stepFill, marks: {}, ...extra });
  rank.update(gauge(.1));
  rank.update(gauge(.4), { pulse: true });
  assert.match(meter.style["--rank-move-ease"], /cubic-bezier\(\.3, 1\.55/, "a large gain overshoots a little");
  assert.equal(meter.dataset.hit, undefined, "a clean gain does not hurt the badge");
  rank.update(gauge(.41));
  assert.equal(meter.style["--rank-move-ease"], undefined, "small drifts keep the smooth default");
  // 生の炭のように、ミスでも差し引きでは伸びる時がある。札はダメージを受けるが、ゲージの赤い光は出さない。
  rank.update(gauge(.45), { miss: true });
  assert.equal(meter.dataset.hit, "1");
  assert.equal(meter.dataset.loss, undefined);
  rank.update(gauge(.3), { miss: true });
  assert.equal(meter.dataset.hit, "2");
  assert.equal(meter.dataset.loss, "1");
  assert.equal(meter.style["--rank-move-time"], "120ms", "a miss drops the gauge at once");
  assert.match(meter.style["--rank-move-ease"], /cubic-bezier\(\.6, 0/);
  // 大きな減りはミスの印が無くてもダメージ。手際の秒のような小さな減りでは出さない。
  rank.update(gauge(.29));
  assert.equal(meter.dataset.hit, "2");
  rank.update(gauge(.2));
  assert.equal(meter.dataset.hit, "3");
  // 次の工程へ移る時と、工程の帯が無い表示では出さない。
  rank.update(gauge(0, { reset: true }), { miss: true });
  assert.equal(meter.dataset.hit, "3");
  assert.equal(meter.style["--rank-move-ease"], undefined);
  rank.update({ grade: "C", progress: .2, trackAcrossGrades: true }, { miss: true });
  assert.equal(meter.dataset.hit, "3");
});

test("one draw updates the width continuously and signals its net change only once", async () => {
  const h = await harness(), rank = h.api.buildCraftRank();
  const meter = rank.root.querySelector(".craft-rank-meter");
  const gauge = stepFill => ({ grade: "B", progress: .5, step: "pull", stepFill });
  rank.update(gauge(.8));
  for (const amount of [.7, .5, .3]) {
    rank.update(gauge(amount), { drawing: true });
    assert.equal(parseFloat(meter.firstElementChild.style.width), amount * 100);
    assert.equal(meter.dataset.hit, undefined);
    assert.equal(meter.dataset.loss, undefined);
    assert.equal(meter.dataset.drawDelta, undefined);
  }
  rank.update(gauge(.3));
  assert.equal(meter.dataset.loss, "1");
  assert.equal(meter.dataset.hit, "1");
  assert.equal(meter.dataset.drawDelta, "-50");
  rank.update(gauge(.7), { drawing: true });
  assert.equal(meter.dataset.drawDelta, undefined);
  rank.update(gauge(.7), { pulse: true });
  assert.equal(meter.dataset.drawDelta, "40");
  assert.equal(meter.dataset.gain, "1");
  rank.update({ ...gauge(0), step: "care1", reset: true });
  assert.equal(meter.dataset.step, "care1");
  assert.equal(meter.dataset.drawDelta, undefined);
  assert.equal(meter.dataset.hit, "1");
});

test("portrait pull shares grade, gauge changes and hits without creating the source meter", async () => {
  const h = await harness();
  const rank = h.api.mountCraftRank(h.top, null, { direct: true });
  const step = stepFill => ({ grade: "C", progress: .1, step: "pull", stepFill });
  rank.update(step(.2));
  rank.update(step(.4), { drawing: true });
  rank.update(step(.5), { pulse: true });
  assert.equal(rank.state.title, "制作ランク C");
  assert.equal(rank.state.fill, .5);
  assert.equal(rank.state.drawDelta, 30);
  assert.equal(rank.state.gain, 1);
  rank.update(step(.4), { miss: true });
  assert.equal(rank.state.hit, 1);
  assert.equal(rank.state.loss, 1);
  assert.equal(h.top.querySelector(".craft-rank"), null);
  assert.equal(h.top.querySelector(".craft-rank-meter"), null);
  rank.dispose();
  assert.equal(rank.update(step(.3)), false);
});

test("portrait dodge forwards rank gains without animating the source meter", async () => {
  const h = await harness(), rank = h.api.buildCraftRank();
  const bench = { dataset: { portraitDodge: "" } };
  rank.root.closest = selector => selector === ".bench" ? bench : null;
  const meter = rank.root.querySelector(".craft-rank-meter");
  let pulses = 0;
  meter.animate = meter.firstElementChild.animate = () => { pulses++; };
  rank.update({ grade: "C", progress: .1 });
  rank.update({ grade: "C", progress: .3 }, { pulse: true });
  assert.equal(meter.dataset.gain, "1");
  assert.equal(pulses, 0);
  delete bench.dataset.portraitDodge;
  rank.update({ grade: "C", progress: .5 }, { pulse: true });
  assert.equal(meter.dataset.gain, "2");
  assert.equal(pulses, 2);
});

test("mirrored meters copy the gauge easing and follow the source's damage counters", async () => {
  const h = await harness(), rank = h.api.buildCraftRank();
  const source = rank.root.querySelector(".craft-rank-meter");
  const copy = h.api.buildCraftRank().root.querySelector(".craft-rank-meter");
  const gauge = stepFill => ({ grade: "B", progress: .5, step: "steam", trackAcrossGrades: true, stepFill, marks: {} });
  rank.update(gauge(.2));
  h.api.mirrorCraftRankMeter(copy, source);
  assert.equal(copy.dataset.step, "steam");
  rank.update(gauge(.6), { pulse: true });
  h.api.mirrorCraftRankMeter(copy, source);
  assert.equal(copy.firstElementChild.style.width, "60%");
  assert.equal(copy.style["--rank-move-ease"], source.style["--rank-move-ease"]);
  rank.update(gauge(.61));
  h.api.mirrorCraftRankMeter(copy, source);
  assert.equal(copy.style["--rank-move-ease"], undefined, "the copy drops the spring with the source");
  rank.update(gauge(.4), { miss: true });
  assert.doesNotThrow(() => h.api.mirrorCraftRankMeter(copy, source), "damage replays without animation support");
  assert.equal(copy.firstElementChild.style.width, "40%");
});

test("ascending and descending ranks replace a single short effect", async () => {
  const h = await harness(), rank = h.api.mountCraftRank(h.top, { grade: "C" });
  rank.update({ grade: "SSS" }); assert.equal(rank.root.dataset.change, "up"); assert.equal(h.timers.size, 1);
  rank.update({ grade: "A" }); assert.equal(rank.root.dataset.change, "down"); assert.equal(h.timers.size, 1);
  const finish = [...h.timers.values()][0]; finish(); assert.equal(rank.root.dataset.change, undefined);
});

test("the production gauge decreases when a hit crosses a grade boundary", async () => {
  const h = await harness();
  const rank = h.api.mountCraftRank(h.top, { grade: "B", progress: .03, trackAcrossGrades: true });
  const meter = rank.root.querySelector(".craft-rank-meter");
  const before = parseFloat(meter.firstElementChild.style.width);
  rank.update({ grade: "C", progress: .91, trackAcrossGrades: true }, { animate: false });
  assert.equal(rank.root.dataset.grade, "C");
  assert(parseFloat(meter.firstElementChild.style.width) < before);
  assert.equal(rank.root.dataset.change, undefined);
});

for (const options of [{ reduced: true }, { hidden: true }]) test(`motion is skipped for ${JSON.stringify(options)}`, async () => {
  const h = await harness(options), rank = h.api.mountCraftRank(h.top, { grade: "D" }); rank.update({ grade: "S" });
  assert.equal(rank.root.dataset.change, undefined); assert.equal(h.timers.size, 0);
  assert.match(rank.root.querySelector(".craft-rank-status").textContent, / S/);
});

test("labels are plain text, not HTML or outgoing resource requests", async () => {
  const h = await harness(), rank = h.api.buildCraftRank({ grade: "A", label: '<img src="https://other.example/tracker">' });
  assert.equal(rank.root.querySelector("img"), null);
  assert.match(rank.root.querySelector("small").textContent, /<img/);
  for (const url of ["https://other.example/a.webp", "data:image/png;base64,AA", "javascript:alert(1)"]) {
    assert.throws(() => rank.update({ grade: "A", artwork: { wide: url } }), /same origin/);
  }
});

test("silent updates still expose the current rank to assistive technology", async () => {
  const h = await harness(), rank = h.api.buildCraftRank();
  rank.update({ grade: "A", label: "Aromatic" }, { announce: false });
  assert.match(rank.root.getAttribute("aria-label"), /A.*Aromatic/);
  assert.equal(rank.root.querySelector(".craft-rank-status").textContent, "");
});

test("artwork load failure retains real text, stale loads cannot replace a newer rank", async () => {
  const h = await harness(), rank = h.api.buildCraftRank({ grade: "A", artwork: { wide: "img/a.webp" } });
  const host = rank.root.querySelector(".craft-rank-wide"), oldImage = host.querySelector("img");
  oldImage.dispatchEvent(new Event("error")); assert.equal(host.dataset.artReady, undefined);
  rank.update({ grade: "SSS", artwork: { wide: "img/sss.webp" } });
  oldImage.naturalWidth = 100; oldImage.dispatchEvent(new Event("load")); assert.equal(host.dataset.artReady, undefined);
  const image = host.querySelector("img"); image.naturalWidth = 200; image.dispatchEvent(new Event("load")); assert.equal(host.dataset.artReady, "true");
  image.dispatchEvent(new Event("error")); assert.equal(host.dataset.artReady, undefined);
});

test("mount replaces only the mode slot, refuses duplicates, and dispose restores it", async () => {
  const h = await harness(), rank = h.api.mountCraftRank(h.top, { grade: "D" });
  assert.equal(h.top.firstChild, rank.root); assert.equal(h.top.children[1], h.phases); assert.equal(h.top.children[2], h.button);
  assert.throws(() => h.api.mountCraftRank(h.top), /already mounted/);
  rank.update({ grade: "A" }); rank.dispose(); rank.dispose();
  assert.equal(h.top.firstChild, h.mode); assert.equal(h.top.children[1], h.phases); assert.equal(h.top.lastElementChild, h.button);
  assert.equal(h.timers.size, 0); assert.equal(rank.update({ grade: "SSS" }), false);
});

test("a detached view stays quiet and can be disposed without returning old markup", async () => {
  const h = await harness(), rank = h.api.mountCraftRank(h.top, { grade: "D" });
  h.top.remove(); rank.update({ grade: "S" }); assert.equal(h.timers.size, 0);
  rank.dispose(); assert.equal(rank.root.parentNode, null);
});

test("injected grade floors cover every boundary and clamp both ends", async () => {
  const { api } = await harness();
  const floors = Object.freeze([-10, 10, 30, 50, 70, 90, 110]);
  const expect = (score, grade, progress) => {
    const result = api.craftRankProgress(score, floors);
    assert.equal(result.grade, grade); assert.equal(result.progress, progress);
  };
  api.CRAFT_GRADES.forEach((grade, index) => {
    expect(floors[index], grade, index === 6 ? 1 : 0);
    expect(floors[index] + 10, grade, index === 6 ? 1 : .5);
    if (index < 6) {
      const result = api.craftRankProgress(floors[index + 1] - .001, floors);
      assert.equal(result.grade, grade); assert(result.progress > .999 && result.progress < 1);
    }
  });
  expect(-1e6, "D", 0); expect(1e6, "SSS", 1);
  const extreme = api.craftRankProgress(0, [-1e308, 1e308, 1.1e308, 1.2e308, 1.3e308, 1.4e308, 1.5e308]);
  assert.equal(extreme.grade, "D"); assert.equal(extreme.progress, .5);
});

test("progress rejects nonfinite scores and missing, sparse or unordered floors", async () => {
  const { api } = await harness(), floors = [0, 10, 20, 30, 40, 50, 60];
  for (const score of [undefined, null, "20", NaN, Infinity, -Infinity]) {
    assert.throws(() => api.craftRankProgress(score, floors), /score/);
  }
  for (const input of [undefined, null, {}, [], floors.slice(1), [...floors, 70],
    [0, 10, 10, 30, 40, 50, 60], [0, 20, 10, 30, 40, 50, 60],
    [0, 10, NaN, 30, 40, 50, 60], [0, 10, Infinity, 30, 40, 50, 60],
    [0, 10, "20", 30, 40, 50, 60], new Array(7)]) {
    assert.throws(() => api.craftRankProgress(20, input), /thresholds/);
  }
});

test("first measurement enters once and same-grade progress preserves the letter", async () => {
  const h = await harness(), rank = h.api.mountCraftRank(h.top);
  rank.update({ grade: "S", progress: .6 });
  assert.equal(rank.root.dataset.change, "enter");
  assert.equal(rank.root.dataset.emphasis, "s");
  const letter = rank.root.querySelector(".craft-rank-grade");
  const status = rank.root.querySelector(".craft-rank-status"), writes = status.textWrites;
  const meter = rank.root.querySelector(".craft-rank-meter");
  assert.equal(meter.firstElementChild.style.width, "60%");
  assert.equal(meter.getAttribute("aria-valuenow"), "60");
  assert.equal(meter.getAttribute("aria-valuetext"), "ランク内 60%、次はSS");
  rank.update({ grade: "S", progress: .8 });
  assert.equal(rank.root.querySelector(".craft-rank-grade"), letter);
  assert.equal(status.textWrites, writes); assert.equal(h.timers.size, 1);
  rank.update(null); assert.equal(rank.root.dataset.change, undefined);
  rank.update({ grade: "D" }, { animate: false }); assert.equal(rank.root.dataset.change, undefined);
});

test("emphasis tiers and maximum meter are independent of optional artwork", async () => {
  const h = await harness(), rank = h.api.buildCraftRank();
  for (const grade of h.api.CRAFT_GRADES) {
    rank.update({ grade, progress: .25, artwork: { compact: "img/rank.webp" } });
    assert.equal(rank.root.dataset.emphasis, grade.startsWith("S") ? grade.toLowerCase() : "base");
    assert.equal(rank.root.dataset.maxed, String(grade === "SSS"));
  }
  const meter = rank.root.querySelector(".craft-rank-meter");
  assert.equal(meter.getAttribute("aria-valuenow"), "100");
  assert.equal(meter.getAttribute("aria-valuetext"), "最高ランク");
  assert.equal(meter.firstElementChild.style.width, "100%");
  rank.update({ grade: "SSS" }); assert.equal(meter.hidden, false);
  rank.update(null); assert.equal(meter.hidden, true); assert.equal(meter.getAttribute("aria-valuetext"), null);
});

test("reduced motion also skips first measurement", async () => {
  const h = await harness({ reduced: true }), rank = h.api.mountCraftRank(h.top);
  rank.update({ grade: "S", progress: .6 });
  assert.equal(rank.root.dataset.change, undefined); assert.equal(h.timers.size, 0);
  assert.equal(rank.root.querySelector(".craft-rank-meter").getAttribute("aria-valuenow"), "60");
});

test("sibling mount preserves the mode title, note and identity through disposal", async () => {
  const h = await harness();
  const title = h.document.createTextNode("SMOKE CROWN CUP");
  h.mode.replaceChildren(title);
  const note = h.document.createElement("small"); note.textContent = "今回のみイージー";
  h.mode.append(note);
  const rank = h.api.mountCraftRank(h.top, { grade: "S" }, { preserveMode: true });
  assert.equal(h.top.firstChild, h.mode);
  assert.equal(h.mode.firstChild, title);
  assert.equal(h.mode.querySelector("small"), note);
  assert.equal(h.top.children[1], rank.root);
  assert.equal(h.top.children[2], h.phases);
  assert.equal(h.top.lastElementChild, h.button);
  assert.throws(() => h.api.mountCraftRank(h.top, null, { preserveMode: true }), /already mounted/);
  rank.dispose(); rank.dispose();
  assert.equal(h.top.firstChild, h.mode);
  assert.equal(h.top.children[1], h.phases);
  assert.equal(h.mode.querySelector("small"), note);
  assert.equal(h.timers.size, 0);
});
