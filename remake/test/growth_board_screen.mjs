import "./legacy-board.mjs";
// Render the real board screen with a small DOM host: selection must not rebuild the board.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

class Element {
  constructor(tag = "div") {
    this.tagName = tag; this.children = []; this.dataset = {}; this.attrs = {}; this.listeners = {};
    this.className = ""; this.style = { setProperty(k, v) { this[k] = v; } };
    this.scrollLeft = this.scrollTop = 0; this.clientWidth = 760; this.clientHeight = 488;
    this.classList = {
      contains: c => this.className.split(/\s+/).includes(c),
      add: (...cs) => { this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean), ...cs])].join(" "); },
      remove: (...cs) => { this.className = this.className.split(/\s+/).filter(c => !cs.includes(c)).join(" "); },
      toggle: (c, force) => { const yes = force ?? !this.classList.contains(c); this.classList[yes ? "add" : "remove"](c); return yes; },
    };
  }
  append(...nodes) { for (const node of nodes) { node.parent = this; this.children.push(node); } }
  prepend(...nodes) { for (const node of nodes.reverse()) { node.parent = this; this.children.unshift(node); } }
  replaceChildren(...nodes) { for (const n of this.children) n.parent = null; this.children = []; this.append(...nodes); }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === "class") this.className = String(v); }
  addEventListener(k, fn) { this.listeners[k] = fn; }
  removeEventListener() {}
  get isConnected() { return !!this.parent || this.host; }
  getBoundingClientRect() { return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight }; }
  querySelectorAll(selector) {
    const matches = n => selector.startsWith("[data-test=") ? n.dataset.test === selector.match(/"([^"]+)"/)[1]
      : selector.startsWith(".") ? selector.slice(1).split(".").every(c => n.classList.contains(c))
      : n.tagName === selector;
    const found = []; const walk = n => { for (const c of n.children) { if (matches(c)) found.push(c); walk(c); } };
    walk(this); return found;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  focus() { document.activeElement = this; }
  click() { this.listeners.click?.({}); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(n => n !== this); this.parent = null; }
}
globalThis.Node = Element;
globalThis.document = { createElement: tag => new Element(tag), createElementNS: (_, tag) => new Element(tag),
  createTextNode: text => Object.assign(new Element("#text"), { textContent: text }), addEventListener() {}, removeEventListener() {}, querySelector() { return null; } };
globalThis.window = {};
const storage = new Map();
globalThis.localStorage = { setItem: (k, v) => storage.set(k, String(v)), getItem: k => storage.get(k) ?? null, removeItem: k => storage.delete(k) };
const core = await import("../js/core/state.js");
const growth = await import("../js/core/growth.js");
const board = await import("../js/core/growth-board.js");
const util = await import("../js/core/util.js");
const s = core.newGame(); Object.assign(s, { phase: "daily", chapter: 1, day: 3, slot: 1 });
const g = growth.ensureGrowth(); g.seenRing = 1; g.hidane.any = 30;
const fx = new Element(); fx.host = true;
const sounds = [], releases = [];
let routeLookups = 0;
let musicStarts = 0, ownerChanged = () => {}, stateModule, saves = 0;
const resolver = await import("../js/core/portrait-resolver.js");
let direct = false;
const modules = {
  "./growth-board-session.js": await import("../js/daily/growth-board-session.js"),
  "../core/img-file.js": await import("../js/core/img-file.js"),
  "../core/portrait-resolver.js": resolver,
  "../core/portrait-mode.js": { portraitOnly: () => direct },
  "../core/util.js": { ...util, sleep: async () => {} },
  "../core/ui.js": { layers: { fx }, modal: async () => null, gainCard() {} },
  "../core/audio.js": { SE: { boardLight: () => sounds.push("light"), boardCommit: () => sounds.push("commit") },
    createGrowthBoardAudio: () => { musicStarts++; return restore => releases.push(restore); } },
  "../core/bus.js": { emit() {}, on: (_event, fn) => { ownerChanged = fn; return () => {}; } },
  "../core/state.js": { state: s, save() { saves++; } },
  "../core/growth-respec.js": { canRespec: () => false, prepareRespec: () => null, commitRespec: () => false },
  "../core/growth-mode.js": { growthEnabled: () => true, levelSystem: () => false },
  "./growth-board-tutorial.js": { grantStarterHidane() {}, tutorialPending: () => false, startBoardTutorial() {},
    STARTER_HIDANE: 6, STARTER_FLAG: "_board_starter_given", TUTORIAL_FLAG: "_tutorial" },
  "../core/growth-effects.js": { LESSON_TUNING: {} },
  // 絵つきの見方（SBD116）は別画面。この検査では開かない
  "./growth-board-help.js": { openBoardHelp: async () => {} },
  // 演出の部品（SBD104）は飾りだけ。この検査では動きを減らす設定と同じ扱いにして、規則と表示だけを見る
  "./growth-fx.js": { reducedMotion: () => true, igniteAt() {}, runAlongPath() {}, flyHidane: async () => {}, bump() {}, commitCutIn: async () => {},
    emberField: () => new Element(), HIDANE_COLOR: { any: "#fff1d0", body: "#ef8a5e", sense: "#58a6ff", wisdom: "#7bd36d" },
    // 手応えの強化（SBD132）の部品も飾りだけ
    FX: {}, flashAt() {}, ringPulse() {}, popGain() {}, popOn() {}, popIn() {}, kick() {}, edgeFlash() {}, commitBanner: async () => {} },
  "../core/data.js": { displayName: id => id, faceIconUrl: () => null, portraitInfo: () => null, faceFrame: () => null },
  "../core/portrait-style.js": { portraitStyle: () => "classic" },
  "../core/stats.js": { affinityLevel: () => 0 }, "../core/growth.js": growth, "../core/growth-board.js": { ...board, pathTo: (...args) => { routeLookups++; return board.pathTo(...args); } },
};
const context = vm.createContext({ document, Node: Element, console, setTimeout, requestAnimationFrame: fn => fn(),
  Image: class { set src(_) { queueMicrotask(() => this.onerror()); } } });
const source = readFileSync(new URL("../js/daily/growth-board-screen.js", import.meta.url), "utf8");
const screen = new vm.SourceTextModule(source, { context });
await screen.link(async name => {
  assert(modules[name], `Unexpected import ${name}`);
  const exports = modules[name];
  const mod = new vm.SyntheticModule(Object.keys(exports), function () { for (const [k, v] of Object.entries(exports)) this.setExport(k, v); }, { context });
  if (name === "../core/state.js") stateModule = mod;
  return mod;
});
await screen.evaluate();
const done = screen.namespace.openBoard({ place: "kannon" });
assert.equal(screen.namespace.openBoard(), done, "Repeated open shares one board and music session");
assert.equal(musicStarts, 1);
await new Promise(r => setImmediate(r));
let root = fx.children[0];
const nodes = root.querySelector(".gb-nodes"), svg = root.querySelector(".gb-svg");
const button = id => root.querySelector(`[data-test="board-node-${id}"]`);
const originalNodes = [...nodes.children], originalPaths = [...svg.children];
const wallet = root.querySelector('[data-test="board-wallet"]');
for (const n of originalNodes) n.click();
assert(nodes.children.length === originalNodes.length && originalNodes.every((n, i) => nodes.children[i] === n), "Inspecting every node preserves the node DOM");
assert(svg.children.length === originalPaths.length && originalPaths.every((n, i) => svg.children[i] === n), "Inspecting every node preserves the SVG DOM");
assert.equal(root.querySelector('[data-test="board-wallet"]'), wallet, "Selection does not replace wallet/tabs/header");
assert.equal(nodes.querySelectorAll(".selected").length, 1);
assert.equal(document.activeElement, originalNodes.at(-1));
assert.equal(svg.querySelectorAll("filter").length, 0, "No full-board SVG noise/blur filters");
assert.equal(svg.querySelectorAll("feTurbulence").length, 0);

const available = nodes.children.find(n => n.dataset.status === "available");
assert(available, "Fixture has an affordable node");
const id = available.dataset.test.replace("board-node-", "");
const savesBeforeLight = saves;
available.click(); root.querySelector('[data-test="board-light"]').click();
assert.deepEqual(sounds, ["light"], "Inspecting nodes is silent; only accepted placement uses its cue");
// 灯すとその場で確定して保存する（2026-12-11 オーナー「仮置きと決定はなくす」SBD168）。やめる・取り消す・決定は無い
assert.equal(button(id).dataset.status, "unlocked", "Lighting confirms the node at once");
assert(g.nodes.includes(id), "Lighting commits through the real board rules at once");
assert.equal(saves, savesBeforeLight + 1, "Lighting saves at once");
assert.equal(button(id).querySelector(".gb-node-state").textContent, "✓");
assert(button(id).classList.contains("lit-now"), "Auto-selection must not erase the light animation");
assert.equal(svg.querySelectorAll(".gb-path.pending").length, 0, "No provisional paths outside respec");
assert.equal(root.dataset.lit, "1", "The first-time guide can see that a node was lit");
button(id).click();
assert.equal(root.querySelector('[data-test="board-undo"]'), null, "No undo outside respec");
assert.equal(root.querySelector('[data-test="board-reset"]'), null, "No cancel-all outside respec");
const footerClose = root.querySelector('[data-test="board-decide"]');
assert.equal(footerClose.textContent, "閉じる", "Outside respec the footer button only closes");
footerClose.click();
assert.deepEqual(Array.from(await done, n => n.id), [id], "Closing returns the nodes lit during this visit");
assert.equal(root.parent, null, "Closed board is detached");
const committedDone = screen.namespace.openBoard();
root = fx.children[0];
assert.equal(button(id).dataset.status, "unlocked");
assert.equal(button(id).querySelector(".gb-node-state").textContent, "✓");
fx.children[0].querySelector('[data-test="board-close"]').click();
await committedDone;
assert.deepEqual(sounds, ["light", "commit"], "Closing after lighting plays the closing cue once; reopening does not replay it");
assert.deepEqual(releases, [true, true], "Closing after lighting and an ordinary close both restore music once");
// Replacing the save closes the old board without restoring its previous scene's music.
const interrupted = screen.namespace.openBoard({ place: "kannon" });
stateModule.setExport("state", { ...s }); ownerChanged(); await interrupted;
assert.deepEqual(releases, [true, true, false]);
stateModule.setExport("state", s);
console.log(`PASS board screen: ${originalNodes.length} selections preserve DOM; light saves at once, no undo/decide, check badge; no full-board filters`);

// #3119: the detail uses the same payment, chapter and cap rules as paymentFor (white for plain nodes, colors for gates: SBD169).
// 目標システムは 2026-12-13 の改修で廃止。道は「灯す」で1マスずつ進める
const openScenario = async () => {
  const done = screen.namespace.openBoard({ place: "kannon" });
  await new Promise(r => setImmediate(r));
  root = fx.children[0];
  return { done };
};
const closeScenario = async done => {
  root.querySelector('[data-test="board-reset"]')?.click();
  root.querySelector('[data-test="board-close"]').click();
  await done;
};
const stateLine = () => root.querySelector(".gb-p-state").textContent;
const whiteFire = () => Number(root.querySelector('[data-test="board-wallet"]').querySelector(".k-any").querySelector("b").textContent);
const lightSelected = () => root.querySelector('[data-test="board-light"]').click();

Object.assign(g, { nodes: [], paid: {}, hidane: { any: 0, body: 2, sense: 0, wisdom: 0 }, earned: 2, target: null, ringsOpen: 1 });
s.chapter = 1;
let scenario = (await openScenario()).done;
button("B3").click();
assert.equal(button("B3").dataset.status, "short", "Colored fire never pays a plain node");
assert.match(stateLine(), /火種があと1つ要る。色の火は色のマスだけに使う/);
assert.doesNotMatch(stateLine(), /あと-/);
await closeScenario(scenario);

// 道を1マスずつ灯して色のマスまで進む。色の火が無いと色のマスで止まる
Object.assign(g, { nodes: [], paid: {}, hidane: { any: 20, body: 0, sense: 0, wisdom: 0 }, earned: 20, target: null });
s.chapter = 2;
scenario = (await openScenario()).done;
for (const id of ["B3", "B6", "B9"]) { button(id).click(); lightSelected(); }
assert.deepEqual(g.nodes, ["B3", "B6", "B9"], "「灯す」 lights one square at a time along the path");
assert.equal(whiteFire(), 17);
button("BG1").click();
assert.match(stateLine(), /色の火（紅火・蒼火・翠火）が要る/, "The gate stops without colored fire");
await closeScenario(scenario);

s.chapter = 1; g.ringsOpen = 1;
scenario = (await openScenario()).done;
// 盤は章で閉じない（SBD159）: 第1章でも「結界の先」にはならず、足りないのは色の火だけ
button("BG1").click();
assert.match(stateLine(), /色の火（紅火・蒼火・翠火）が要る/);
assert.equal(root.querySelector('[data-test="board-wall"]'), null, "結界の錠は描かない");
await closeScenario(scenario);

// ライバルのマスは1対1の勝利で開く（2026-12-13 の改修）。好感度は見ない
Object.assign(g, { nodes: [], paid: {}, hidane: { any: 20, body: 0, sense: 2, wisdom: 0 }, earned: 20, target: null });
s.chapter = 2; s.met.adam = true; s.affinity.adam = 0; delete s.flags._battle_wins;
scenario = (await openScenario()).done;
root.querySelector('[data-test="board-tab-sense"]').click();
button("M-S2").click();
assert.match(stateLine(), /adamと1対1のバトルで勝つ/); // この検査の displayName は id のまま返す
await closeScenario(scenario);
s.flags._battle_wins = { adam: true };
scenario = (await openScenario()).done;
root.querySelector('[data-test="board-tab-sense"]').click();
button("M-S2").click();
assert.doesNotMatch(stateLine(), /バトルで勝つ/, "After the win the battle lock is gone");
await closeScenario(scenario);
delete s.flags._battle_wins;

// 上限に届いた後は、色のマスも火種で灯せる
Object.assign(g, { nodes: ["B3", "B6", "B9"], paid: { B3: { any: 1 }, B6: { any: 1 }, B9: { any: 1 } },
  hidane: { any: 17, body: 0, sense: 0, wisdom: 0 }, earned: growth.BOARD_TOTAL, target: null });
scenario = (await openScenario()).done;
button("BG1").click();
assert.match(root.querySelector(".gb-p-sub").textContent, /上限に届いた後は、火種でも灯せる/);
assert.equal(root.querySelector('[data-test="board-light"]').textContent, "灯す（火種1）");
lightSelected();
button("K07").click(); lightSelected();
assert.equal(button("K07").dataset.status, "unlocked", "The capped white fire crosses the gate");
assert.equal(g.paid.BG1?.any, 1, "Capped: the gate was paid with white fire");
await closeScenario(scenario);

// 上限に届いた後も、色の火はふつうのマスには使えない
Object.assign(g, { nodes: [], paid: {}, hidane: { any: 0, body: 0, sense: 3, wisdom: 0 }, earned: growth.BOARD_TOTAL, target: null });
scenario = (await openScenario()).done;
button("B3").click();
assert.equal(button("B3").dataset.status, "short", "Capped: colored fire still never pays a plain node");
assert.match(stateLine(), /色の火は色のマスだけに使う/);
await closeScenario(scenario);

// 色の火は、まだ灯していない色のマスの数（12）まで。古いセーブで超えていた分は、開いた時に火種に替わる（core/growth-color.js）
Object.assign(g, { nodes: [], paid: {}, hidane: { any: 0, body: 0, sense: 13, wisdom: 0 }, earned: growth.BOARD_TOTAL, target: null });
scenario = (await openScenario()).done;
assert.equal(whiteFire(), 1, "The colored fire beyond the 12 unlit gates becomes white");
assert.equal(g.hidane.sense, 12);
button("B3").click();
assert.equal(button("B3").dataset.status, "available");
assert.match(stateLine(), /火種1で払う/, "Plain nodes are paid with white fire");
await closeScenario(scenario);
console.log("PASS board payment display: no negative shortage, gate stop reason, one-by-one lighting, chapter/rival locks, capped gate, spare color folds to white");

// 経路: 選ぶだけでは計算しない（盤の DOM を保つ）。遠いマスの案内は右のパネルの文章で出す（2026-12-13 の改修で目標表示を廃止）
Object.assign(g, { nodes: [], paid: {}, hidane: { any: 100, body: 10, sense: 10, wisdom: 10 }, earned: 130, target: null, ringsOpen: 5, seenRing: 5 });
s.chapter = 5;
const lookupsBefore = routeLookups;
scenario = await openScenario();
assert.equal(button("K03").dataset.status, "far");
button("K03").click();
for (let i = 0; i < 10; i++) button("K03").click();
assert.equal(routeLookups, lookupsBefore, "Selection alone does not compute routes (the board DOM is preserved)");
assert.match(stateLine(), /まだ道がつながっていない/, "A far square is explained in words, not with a target line");
await closeScenario(scenario);
console.log("PASS board route: no route computation on selection; far squares explained in the panel");

// #1801 U2: 同じ効き目（蒸らしのメンタル回復。craft/steam.js の refreshEffect は OR で判定）を持っている時は、
// まだ灯していない方の右のパネルに「重ねても増えない」と出す。数字・火種は変えない。
const overlapText = () => root.querySelector('[data-test="board-overlap"]')?.textContent ?? null;
const mentalId = board.NODES.find(n => n.feature === "mental").id;
const sideText = () => root.querySelector('[data-test="board-preview"]').children.map(n => n.textContent || "").join("|");
const openSense = () => root.querySelector('[data-test="board-tab-sense"]').click();
await new Promise(r => setImmediate(r)); // 前の盤が閉じ終わるのを待つ
Object.assign(g, { nodes: [], paid: {}, hidane: { any: 30, body: 0, sense: 0, wisdom: 0 }, earned: 30, target: null, ringsOpen: 5, seenRing: 5 });
s.chapter = 5;
scenario = (await openScenario()).done;
button("K13").click();
assert.equal(overlapText(), null, "Nothing owned yet: no overlap note on K13");
assert.match(sideText(), /火種6/, "K13 keeps its fire cost (7→6 in v16, SBD157)");
openSense(); button(mentalId).click();
assert.equal(overlapText(), null, "Nothing owned yet: no overlap note on the ✦ square");
await closeScenario(scenario);

g.nodes = [mentalId];
scenario = (await openScenario()).done;
button("K13").click();
assert.equal(overlapText(), "同じ効果の✦「弾消しで回復」を習得済み。重ねても増えない");
assert.match(sideText(), /火種6/, "The note does not change K13's cost (7→6 in v16, SBD157)");
openSense(); button(mentalId).click();
assert.equal(overlapText(), null, "The owned side itself has no note");
await closeScenario(scenario);

g.nodes = ["K13"];
scenario = (await openScenario()).done;
button("K13").click();
assert.equal(overlapText(), null, "The owned skill itself has no note");
openSense(); button(mentalId).click();
assert.equal(overlapText(), "大会の蒸らしでは、習得済みの「声援」と同じ効果。重ねても増えない",
  "K13 only covers tournaments, so the ✦ square overlaps there only");
await closeScenario(scenario);
g.nodes = [];
// 組み直しの下書きで灯した同じ効果も「習得済み」と知らせる。灯した後の自分自身・関係の無いマスには出さない
assert.equal(board.overlapNote(board.NODE_BY_ID.K13, { nodes: [] }, new Set([mentalId])), "同じ効果の✦「弾消しで回復」を習得済み。重ねても増えない");
assert.equal(board.overlapNote(board.NODE_BY_ID[mentalId], { nodes: [] }, new Set(["K13"])), "大会の蒸らしでは、習得済みの「声援」と同じ効果。重ねても増えない");
assert.equal(board.overlapNote(board.NODE_BY_ID.K13, { nodes: ["K13", mentalId] }, new Set(["K13", mentalId])), null);
assert.equal(board.overlapNote(board.NODE_BY_ID.K12, { nodes: [mentalId] }, new Set([mentalId])), null);
console.log("PASS board overlap note: K13 and ✦mental (same OR condition) say 「重ねても増えない」 before lighting; owned/respec-draft wording; no cost change");

// The board's eye coordinates come from the same per-style face measurements as the face icons (manifest faceFrames, 2026-11-06).
// The lesson cards and the right panel follow the VN portrait setting; people without new artwork keep the classic art and coordinates.
const data = await import("../js/core/data.js");
data.useManifest(JSON.parse(readFileSync(new URL("../data/manifest.json", import.meta.url))));
data.DB.characters = Object.fromEntries(JSON.parse(readFileSync(new URL("../../data/characters.json", import.meta.url))).map(c => [c.id, c]));
const panelStart = source.indexOf("  function panelPortrait(");
const panelEnd = source.indexOf("  /** スキルの見せ方", panelStart);
assert(panelStart > 0 && panelEnd > panelStart);
const constants = [source.match(/const BOARD_FACES = new Set\(\[[\s\S]*?\]\);/)[0], source.match(/const BOARD_FACE_PER_UNIT = [^;]+;/)[0],
  source.match(/function portraitEyes\([\s\S]*?\n\}/)[0], source.match(/function boardFaceUrl\([\s\S]*?\n\}/)[0],
  source.match(/const PANEL_FACE_W = [^;]+;/)[0], source.match(/const PANEL_FACE = \{[\s\S]*?\n\};/)[0]].join("\n");
const panelGrowth = { known: false }, cropCalls = [], panelRoot = new Element();
const panelContext = vm.createContext({ characterArtStem: resolver.characterArtStem, characterPortraitStyle: resolver.characterPortraitStyle, el: util.el, g: panelGrowth, root: panelRoot, ART_DIR: "img/ui/growth_board/",
  lessonKnown: () => panelGrowth.known, faceFrame: data.faceFrame, portraitStyle: () => core.config.portraitStyle,
  portraitInfo: (...args) => { const p = data.portraitInfo(...args); cropCalls.push({ args, p }); return p; },
});
vm.runInContext(`${constants}\n${source.slice(panelStart, panelEnd)}\nthis.panelPortrait = panelPortrait; this.boardFaceUrl = boardFaceUrl; this.teachers = [...BOARD_FACES]; this.perUnit = BOARD_FACE_PER_UNIT;`, panelContext);
const frames = data.DB.manifest.faceFrames;
for (const who of panelContext.teachers) {
  assert(frames.classic[who]?.eye && frames.classic[who].unit, `${who}: classic face measurement exists`);
  if (data.DB.manifest.portraitVariants.new[who]) assert(frames.new?.[who]?.eye && frames.new[who].unit, `${who}: new artwork is measured too`);
}
const previousStyle = core.config.portraitStyle;
for (const preference of ["classic", "new"]) {
  core.config.portraitStyle = preference;
  assert.equal(data.portraitInfo("tsumugi", "normal").style, preference);
  for (const [node, known] of [[{ kind: "lesson", id: "M-S3", who: "tsumugi" }, false],
    [{ kind: "lesson", id: "M-S3", who: "tsumugi" }, true], [{ kind: "skill", id: "K01" }, true]]) {
    panelGrowth.known = known;
    const image = panelContext.panelPortrait(node, "open"), { args, p } = cropCalls.at(-1);
    assert.equal(args[2], node.kind === "skill" ? preference : undefined, `${node.kind}/${known}: the board follows the VN setting`);
    const who = node.kind === "skill" ? "hajime" : node.who;
    const expectedStyle = who === "hajime" ? "classic" : preference;
    assert.equal(p.style, expectedStyle);
    assert.match(image.attrs.src, expectedStyle === "new" ? /sprites\/character_variants\/new\// : /sprites\/characters\//);
    const frame = frames[expectedStyle][who];
    const [ex, ey] = frame.eye, k = 82 / (frame.unit * panelContext.perUnit);
    assert.equal(image.style.width, `${Math.round(896 * k)}px`);
    assert.equal(image.style.marginLeft, `${Math.round(-ex * k)}px`);
    assert.equal(image.style.top, `${Math.round(64 - ey * k)}px`);
    assert.equal(core.config.portraitStyle, preference, "Showing the board must not change the saved VN setting");
  }
  assert.equal(panelContext.boardFaceUrl("tsumugi"), preference === "new" ? "img/ui/growth_board/faces/new/tsumugi.webp" : "img/ui/growth_board/faces/tsumugi.webp");
  assert.equal(panelContext.boardFaceUrl("hajime"), "img/ui/growth_board/faces/hajime.webp");
}
// つむぎ・りおは旧デザインを消し、旧版の置き場にも同じ絵を置いている（2026-12-22）。新旧で絵が違うみんとで確かめる。
assert.notDeepEqual(frames.new.minto.eye, frames.classic.minto.eye, "new artwork uses its own coordinates");
core.config.portraitStyle = "new";
assert.equal(data.portraitInfo("rio", "normal").style, "new", "Rio has new artwork");
assert.equal(panelContext.boardFaceUrl("rio"), "img/ui/growth_board/faces/new/rio.webp", "new artwork: new card face");
panelGrowth.known = true;
const rioPanel = panelContext.panelPortrait({ kind: "lesson", id: "M-S6", who: "rio" }, "open");
assert.equal(rioPanel.attrs.src, "img/sprites/character_variants/new/rio/chr_rio_smile.webp");
assert.equal(rioPanel.style.top, `${Math.round(64 - frames.new.rio.eye[1] * 82 / (frames.new.rio.unit * panelContext.perUnit))}px`);
assert.equal(panelContext.boardFaceUrl("pakki"), null, "people without a card face use the face icon");
core.config.portraitStyle = previousStyle;
console.log("PASS board portraits: lesson cards and the panel use the selected style's art + that style's measured eye coordinates (classic for people without new art)");

// 縦専用の盤は画面に追加しない部品も含め、横の SVG・ボタンなどを一つも組まない。
direct = true;
document.createElement = document.createElementNS = () => assert.fail("Unexpected source board element");
Object.assign(g, { nodes: [], paid: {}, hidane: { any: 3, body: 0, sense: 0, wisdom: 0 }, earned: 3 });
const portraitDone = screen.namespace.openBoard({ place: "kannon" });
const control = screen.namespace.boardControl();
assert.equal(fx.children.length, 0);
assert.equal(control.statusOf("B1"), "available");
control.tap("B1");
assert.equal(control.peek().selected, "B1");
const saved = saves;
control.light("B1");
assert.equal(saves, saved + 1);
assert.equal(control.statusOf("B1"), "unlocked");
control.setBoard("sense");
assert.equal(control.peek().board, "sense");
await control.close();
assert.deepEqual(Array.from(await portraitDone, n => n.id), ["B1"]);
assert.equal(screen.namespace.boardControl(), null);
console.log("PASS portrait board: selection, saving, switching and closing without source DOM");
