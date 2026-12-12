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
const { createAffinityNotices } = await import("../js/looks/vertical/affinity-notice.js");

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
let bells = 0;
SE.affinity = () => bells++;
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
const [face, copy, hearts] = firstCard.children;
assert(face);
assert.equal(copy.children[0].textContent, ordinary.name);
assert.equal(hearts.children.length, 5);
assert.equal(hearts.children[2].style.get("--from"), `${ordinary.hearts.from[2]}%`);
assert.equal(hearts.children[2].style.get("--to"), "67%");
player.sync(null);
assert(host.attributes.has("data-paused"));
player.sync({ y: 400, dialogue: true });
assert(!host.attributes.has("data-paused"));
assert.equal(host.children[0], firstCard, "転換をまたいでも同じカードを保持");
firstCard.finish("vt-affinity-in");
firstCard.finish("vt-affinity-out");
assert.equal(bells, 0);
player.sync(hud);
const [rankCard] = host.children;
assert.equal(rankCard.dataset.rank, "true");
rankCard.finish("vt-affinity-in");
rankCard.finish("vt-affinity-in");
assert.equal(bells, 1, "段階通知の塗り始めに一度だけ鳴る");

const full = [100, 100, 100, 100, 100];
const capped = { ...ordinary, level: 5, hearts: { from: full, to: full } };
player.enqueue(capped);
rankCard.finish("vt-affinity-out");
player.sync(hud);
assert.equal(host.children[0].children[1].children[1].textContent, "交流を重ねた");
assert(host.children[0].children[2].children.every((heart) => heart.children.length === 0));
player.clear();
const bond = affinityNoticeModel({ id: "adam", bond: true, level: 3 }, { delta: 3 });
player.enqueue(bond);
player.sync(hud);
const [bondCard] = host.children;
assert.equal(bondCard.dataset.light, "wide");
assert.equal(bondCard.children[1].children[1].textContent, "心の距離が近づいた");
assert(bondCard.children[2].children.every((heart) => heart.style.get("--from") === "100%" && heart.children.length === 0));
player.enqueue(rank);
player.clear();
assert.equal(host.children.length, 0);
assert.equal(player.pending, false);

// 会話の味の話と好感度は同じ空き帯を使い、LOAD で両方とも破棄する。
document.documentElement = { dataset: { vt: "on" } };
const { DB } = await import("../js/core/data.js");
const { gainFlavorExperience } = await import("../js/core/flavor-mastery.js");
const { notifyMastery } = await import("../js/core/mastery-notice.js");
DB.flavorById = { lemon: { short_name: "レモン" }, ice_lemon: { family: "lemon", short_name: "アイスレモン" } };
const practice = { flavorMastery: { lemon: 5, mint: 59.875, peach: 60 } };
const notices = [];
const stop = on("vertical-mastery", notice => {
  notices.push(notice);
  player.enqueue(notice);
});
const award = (mix, total) => notifyMastery(gainFlavorExperience(practice, mix, total, DB.flavorById, { growth: false }), mix);
award({ lemon: 1, ice_lemon: 2, mint: 1, peach: 1 }, 2.5);
assert.deepEqual(notices.map(n => [n.leaf, n.level, n.delta]), [["ice_lemon", 2, 1.5], ["mint", 5, .125]]);
assert.equal(notices[0].sub, "熱の合わせ方が分かった");
close(notices[0].stars.from[1], 500 / 6);
close(notices[0].stars.to[2], 50 / 12);
assert.deepEqual(notices[1].stars.to, full);
let twinkles = 0;
SE.twinkle = () => twinkles++;
assert(player.sync(hud));
const [leafCard] = host.children;
assert.equal(leafCard.dataset.test, "vt-mastery");
assert.equal(leafCard.children[2].children.length, 5);
leafCard.finish("vt-affinity-in");
leafCard.finish("vt-affinity-in");
assert.equal(twinkles, 1);
player.enqueue(ordinary);
player.sync(hud);
assert.equal(host.children.length, 1);
leafCard.finish("vt-affinity-out");
player.sync(hud);
assert.equal(host.children[0].dataset.test, "vt-mastery");
host.children[0].finish("vt-affinity-out");
player.sync(hud);
assert.equal(host.children[0].dataset.test, "vt-affinity");
award({ vanilla: 1, rose: 1 }, 2);
award({ vanilla: 1 }, .125);
assert.equal(notices.at(-1).levelUp, false);
host.children[0].finish("vt-affinity-out");
player.sync(hud);
const [pair] = host.children;
assert.equal(pair.children.length, 2, "段上がりのない二つの味はまとめる");
assert.equal(pair.children[0].children[2].children[1].style.get("--from"), "0%");
assert.equal(pair.children[0].children[2].children[1].style.get("--to"), "18.75%");
pair.finish("vt-affinity-in");
assert.equal(twinkles, 1, "小さな加算だけなら鳴らさない");
player.enqueue(rank);
player.clear();
assert.equal(player.pending, false);
assert.equal(host.children.length, 0);
stop();

console.log("affinity notice B: batching, LIME promotion, ready/paused card, bell, capped hearts and private bond PASS");
