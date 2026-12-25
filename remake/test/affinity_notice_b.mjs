// 案Bで追加した通知データと、縦のカードの待機・合算・表示寿命を検証する。
import assert from "node:assert/strict";

globalThis.document = { addEventListener() {} };
globalThis.window = {};
const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
};

const { newGame } = await import("../js/core/state.js");
const { gainAffinity } = await import("../js/core/stats.js");
const { on } = await import("../js/core/bus.js");
const { affinityNoticeModel } = await import("../js/core/ui.js");
const { SE } = await import("../js/core/audio.js");
const { createAffinityNotices, playAffinityCard } = await import("../js/looks/vertical/affinity-notice.js");

const timers = new Map();
const nativeTimers = { setTimeout, clearTimeout };
globalThis.setTimeout = (run, ms) => {
  const id = Symbol();
  timers.set(id, { run, ms });
  return id;
};
globalThis.clearTimeout = (id) => timers.delete(id);
const tick = () => {
  assert.deepEqual([...timers.values()].map(({ ms }) => ms), [0]);
  const job = timers.values().next().value;
  timers.clear();
  job.run();
};
const events = [];
const off = on("affinity-gain", (payload, view) => events.push({ payload, view }));
const close = (left, right) => assert(Math.abs(left - right) < 1e-8, `${left} != ${right}`);
let ordinary, rank;
try {
  const s = newGame();
  Object.assign(s.affinity, { adam: 22, naru: 8 });
  Object.assign(s.met, { adam: true, naru: true });
  const dialogue = new AbortController();
  gainAffinity("adam", 2, { dialogueEnd: dialogue.signal });
  assert.equal(s.affinity.adam, 23);
  assert.equal(timers.size, 0, "会話の途中では通知を予約しない");
  dialogue.abort();
  const [scheduled] = timers.keys();
  await Promise.resolve(); // await play() の直後に加わる訪問分
  gainAffinity("naru", 2);
  gainAffinity("adam", 2);
  assert(timers.has(scheduled), "追加の報酬で表示を先送りしない");
  assert.equal(events.length, 0);
  tick();
  assert.deepEqual(events.map(({ payload, view }) => [payload.id, view.bell]), [["adam", false], ["naru", true]]);
  const [first, second] = events.splice(0);
  assert.deepEqual(first.payload, { id: "adam", level: 2, levelUp: false, prevPts: 22, pts: 25 });
  close(first.view.delta, 3.4);
  close(first.view.to, 25.4);
  ordinary = affinityNoticeModel(first.payload, first.view);
  rank = affinityNoticeModel(second.payload, second.view);
  close(ordinary.hearts.from[2], (22 - 20) / 13 * 100);
  close(ordinary.hearts.to[2], (25.4 - 20) / 13 * 100);
  assert.equal(rank.hearts.to[0], 100);

  const reply = [];
  s.affinity.naru = 8;
  s.affinityCarry.naru = 0;
  const opts = { source: "lime", onGain: (delta, gain) => reply.push({ delta, ...gain }) };
  assert.equal(gainAffinity("naru", 1, opts), 0);
  close(reply[0].delta, 0.6375);
  assert.equal(reply[0].promote, null);
  assert.equal(gainAffinity("naru", 1, opts), 1);
  assert.equal(timers.size, 0, "表示されていない返信を合算に流さない");
  reply[1].promote();
  tick();
  assert.equal(events.length, 1);
  assert.equal(events[0].payload.levelUp, true);
  assert.equal(events[0].view.bell, false, "LIME の段階通知は無音");
  events.length = 0;

  gainAffinity("adam", 2);
  const interrupted = new AbortController();
  gainAffinity("adam", 2, { dialogueEnd: interrupted.signal });
  newGame();
  interrupted.abort();
  reply[1].promote();
  tick();
  assert.equal(events.length, 0, "ロード前の合算・返信は新しいセーブに出ない");
} finally {
  off();
  Object.assign(globalThis, nativeTimers);
}

class Element {
  children = [];
  dataset = {};
  attributes = new Map();
  listeners = new Map();
  style = new Map();
  classList = { add() {}, toggle() {} };
  textContent = "";
  isConnected = true;
  constructor() {
    this.style.getPropertyValue = this.style.get.bind(this.style);
    this.style.setProperty = this.style.set.bind(this.style);
  }
  setAttribute(key, value) { this.attributes.set(key, value); }
  toggleAttribute(key, on) { if (on) this.setAttribute(key, ""); else this.attributes.delete(key); }
  addEventListener(event, callback) { this.listeners.set(event, callback); }
  append(node) { this.children.push(node); if (node instanceof Element) node.parent = this; }
  remove() {
    this.isConnected = false;
    this.parent.children = this.parent.children.filter((child) => child !== this);
  }
  finish(animationName) { this.listeners.get("animationend")({ target: this, animationName }); }
}

globalThis.Node = Element;
document.createElement = () => new Element();
document.createTextNode = (text) => text;
const bells = [];
SE.affinity = () => bells.push("single");
SE.affinityUp = () => bells.push("rank");
const host = new Element();
const player = createAffinityNotices(host, () => {});
const hud = { y: 50, dialogue: false };
player.enqueue(ordinary);
player.enqueue(rank);
const next = { ...ordinary, hearts: { from: ordinary.hearts.to, to: [100, 100, 67, 0, 0] } };
player.enqueue(next);
assert.equal(player.sync(null), false);
assert.equal(host.children.length, 0, "覆いが開くまでアニメーションを作らない");
assert(player.sync(hud));
const [firstCard] = host.children;
const readBand = card => {
  const [icon, copy, meter] = card.children[0].children;
  return { face: icon.children[0], title: copy.children[0].textContent, name: copy.children[1].textContent,
    label: meter.children[0].textContent, hearts: meter.children[1] };
};
const { face, name, title, hearts } = readBand(firstCard);
assert(face);
assert.equal(name, ordinary.name);
assert.equal(title, "AFFINITY UP!!");
assert.equal(hearts.children.length, 5);
assert.equal(hearts.children[2].style.get("--from"), `${ordinary.hearts.from[2]}%`);
assert.equal(hearts.children[2].style.get("--to"), "67%");
player.sync(null);
assert(host.attributes.has("data-paused"));
player.sync({ y: 400, dialogue: true });
assert(!host.attributes.has("data-paused"));
assert.equal(host.children[0], firstCard, "転換をまたいでも同じカードを保持");
firstCard.finish("vt-ink-enter");
firstCard.finish("vt-ink-end");
assert.deepEqual(bells, []);
player.sync(hud);
const [rankCard] = host.children;
assert.equal(rankCard.dataset.rank, "true");
assert.equal(readBand(rankCard).label, "好感度 ♥1");
const [one, two] = readBand(rankCard).hearts.children;
assert.equal(one.style.get("--fill-delay"), "0ms");
assert.equal(two.style.get("--fill-delay"), one.style.get("--fill-time"), "1つ目を満たしてから2つ目を塗る");
rankCard.finish("vt-ink-enter");
rankCard.finish("vt-ink-enter");
assert.deepEqual(bells, ["rank"], "段階通知の塗り始めに一度だけ鳴る");

const full = [100, 100, 100, 100, 100];
const capped = { ...ordinary, level: 5, hearts: { from: full, to: full } };
player.enqueue(capped);
rankCard.finish("vt-ink-end");
player.sync(hud);
assert.equal(readBand(host.children[0]).label, "交流を重ねた");
assert(readBand(host.children[0]).hearts.children.every((heart) => heart.children.length === 0));
player.clear();
const bond = affinityNoticeModel({ id: "adam", bond: true, level: 3 }, { delta: 3 });
player.enqueue(bond);
player.sync(hud);
const [bondCard] = host.children;
assert.equal(bondCard.dataset.light, "wide");
assert.equal(readBand(bondCard).label, "心の距離が近づいた");
assert(readBand(bondCard).hearts.children.every((heart) => heart.style.get("--from") === "100%" && heart.children.length === 0));
player.enqueue(rank);
player.clear();
assert.equal(host.children.length, 0);
assert.equal(player.pending, false);

const max = { ...rank, level: 5, hearts: { from: [100, 100, 100, 100, 65], to: full } };
globalThis.matchMedia = () => ({ matches: true });
const maxCard = playAffinityCard(host, max);
assert.equal(readBand(maxCard).title, "AFFINITY MAX!!");
assert.equal(maxCard.dataset.skill, "M-W3");
assert.equal(readBand(maxCard).label, "配合の勘を習得");
assert.equal(maxCard.attributes.get("aria-label"), `${max.name} 配合の勘を習得 好感度 ♥5`);
assert.deepEqual(bells, ["rank", "rank"], "動きを減らしても段階の音が鳴る");
maxCard.finish("vt-ink-end");
const sumi = affinityNoticeModel({ id: "sumi", level: 5, levelUp: true, prevPts: 65, pts: 66 });
const sumiCard = playAffinityCard(host, sumi);
assert.equal(readBand(sumiCard).title, "AFFINITY MAX!!");
assert.equal(sumiCard.dataset.skill, undefined);
assert.equal(readBand(sumiCard).label, "好感度 ♥5");
sumiCard.finish("vt-ink-end");
const smallCard = playAffinityCard(host, { ...ordinary, bell: true });
smallCard.finish("vt-ink-end");
assert.deepEqual(bells, ["rank", "rank", "single"]);
const replyCard = playAffinityCard(host, ordinary, { compact: true });
assert.equal(replyCard.dataset.test, "vt-lime-affinity");
assert.equal(replyCard.children[2].children.length, 5);
replyCard.finish("vt-affinity-out");
assert.deepEqual(bells, ["rank", "rank", "single"]);
assert.equal(host.children.length, 0);

console.log("affinity notice B: batching, LIME promotion, ready/paused card, bell, capped hearts and private bond PASS");
