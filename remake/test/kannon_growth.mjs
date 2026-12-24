// 観音堂の導入完読・LOAD・取消の境界。保存と盤の規則は実物、UIのみ差し替える。
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const root = new URL("../js/", import.meta.url), storage = new Map(), modules = new Map();
let core, growth, sceneHook = null, modalHook = null, importHook = null, cardHook = null, choice = true,
  scenes = [], backgrounds = [], menus = [], opened = [], cards = [];
const context = vm.createContext({ console, Math, Map, Set, JSON, Date,
  localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,String(v)), removeItem: k => storage.delete(k) },
});
const mocks = {
  "core/stats.js": { affinityLevel: () => 0, affinityLevelIn: () => 0, AFFINITY_RANK_PTS: [0, 9, 20, 33, 48, 66], maxStamina: () => 100, setExpHooks() {}, recordActionExp() {} },
  "core/data.js": { DB: { recipes: [] }, sceneBg: (ref, time) => ({ url: `${ref}_${time}`, tint: null }) },
  "core/ui.js": {
    modal: async ({ options }) => { menus.push(Array.from(options, option => option.test)); modalHook?.(); return choice; },
    setBg: async url => { backgrounds.push(url); },
    dropRetired() {},
    gainCard: card => { cards.push(card); cardHook?.(); },
  },
  "vn/engine.js": { play: async id => {
    scenes.push(id);
    return sceneHook ? sceneHook(id) : { id, visited: [id] };
  } },
  "daily/growth-board-screen.js": { openBoard: async ({ place, onExit }) => { opened.push(place); onExit?.(); return []; } },
};
async function load(url) {
  if (modules.has(url.href)) return modules.get(url.href);
  const mock = mocks[url.href.slice(root.href.length)];
  const mod = mock ? new vm.SyntheticModule(Object.keys(mock), function () {
    for (const [key,value] of Object.entries(mock)) this.setExport(key,value);
  }, { context }) : new vm.SourceTextModule(fs.readFileSync(url,"utf8"), {
    context, identifier: url.href, importModuleDynamically: async (specifier, parent) => {
      await importHook?.(specifier);
      const child = await load(new URL(specifier,parent.identifier));
      if (child.status === "linked") await child.evaluate();
      return child;
    },
  });
  modules.set(url.href,mod); await mod.link((s) => load(new URL(s,url))); return mod;
}
async function ns(path) { const m = await load(new URL(path,root)); await m.evaluate(); return m.namespace; }
core = await ns("core/state.js"); growth = await ns("core/growth.js");
assert.equal((await ns("core/carry.js")).flagVerdict("_kannon_growth_intro_done"), "carry");
assert.equal((await ns("core/carry.js")).flagVerdict("_ch1_day3_kannon_done"), "reset");
const plain = value => JSON.parse(JSON.stringify(value));
function setup() {
  const s = core.newGame(); Object.assign(s,{ phase:"daily", day:3, slot:0, stamina:80 });
  growth.setGrowthPreview(true); growth.ensureGrowth().hidane.any = 2;
  choice=true; scenes=[]; backgrounds=[]; menus=[]; opened=[]; cards=[]; sceneHook=null; modalHook=null; importHook=null; cardHook=null;
  return s;
}
const resources = s => plain({ day:s.day, slot:s.slot, stamina:s.stamina, stats:s.stats, reel:s.reel, growth:s.growth });
const { growthRules } = await ns("core/growth-mode.js");
{
  const player = setup();
  const before = resources(player);
  assert.equal(await growth.reflectAtSpot("kannon", { direct: true, onExit: () => { player.flags._ch1_day3_kannon_done = true; } }), true);
  assert.deepEqual(scenes, ["kannon_growth_intro"]);
  assert.equal(cards.length, 1);
  assert.match(cards[0].main, /レベルアップ/);
  assert.match(cards[0].sub, /交流★5/);
  assert.deepEqual(resources(player), before);
  core.load();
  assert.equal(core.state.flags._ch1_day3_kannon_done, true);
  assert.equal(core.state.flags._kannon_growth_intro_done, true);
  choice = "courtyard";
  assert.equal(await growth.reflectAtSpot("kannon", { courtyard: { why: "" } }), "courtyard");
  choice = false;
  assert.equal(await growth.reflectAtSpot("kannon", { courtyard: { why: "今日は訪問済み" } }), false);
  assert.deepEqual(menus, [["kannon-visit", "kannon-back"], ["kannon-back"]]);
  assert.equal(await growth.reflectAtSpot("kannon"), true);
  assert.deepEqual(scenes, ["kannon_growth_intro", "reflect_kannon"]);
  assert.equal(await growth.openGrowthBoard(), null);
  assert.deepEqual(opened, []);
  assert.equal(cards.length, 1);
}
for (const mode of ["cancel", "load"]) {
  const player = setup();
  core.save();
  sceneHook = id => {
    if (mode === "load") core.load();
    return { id, visited: [id], cancelled: mode === "cancel" };
  };
  assert.equal(await growth.reflectAtSpot("kannon", { direct: true, onExit: () => assert.fail(mode) }), false);
  assert.equal(player.flags._kannon_growth_intro_done, undefined);
  assert.deepEqual(cards, []);
}
console.log("[kannon level] PASS: DAY3 intro and saved completion, courtyard, prayer, cancellation and LOAD without a board");
// 移行前の保存で使われる盤の互換性も引き続き検証する。
growthRules.mode = "board";
let s = setup(), before = resources(s);
assert.equal(await growth.reflectAtSpot("kannon"),true);
assert.deepEqual(scenes,["kannon_growth_intro"]);
assert.deepEqual(backgrounds,["bg_kannon_day"]);
assert.deepEqual(menus,[["kannon-reflect","kannon-back"]]);
assert.deepEqual(opened,["kannon"]);
assert.equal(s.flags._kannon_growth_intro_done,true);
assert.deepEqual(resources(s),before,"導入だけでは時間・体力・経験値・火種・旧能力・スロットを変えない");
core.load(); scenes=[]; opened=[]; backgrounds=[];
core.state.slot=1; core.state.growth.hidane.any=0;
await growth.reflectAtSpot("kannon");
assert.deepEqual(opened,["kannon"],"火種がなくても盤を開ける");
assert.deepEqual(backgrounds,["bg_kannon_night"]);
assert.deepEqual(scenes,[],"保存後の再訪は導入を繰り返さない");
s=setup();
assert.equal(await growth.reflectAtSpot("kannon", { direct: true, onExit: () => { s.flags._ch1_day3_kannon_done=true; } }),true);
assert.equal(s.flags._ch1_day3_kannon_done,true);
assert.deepEqual(scenes,["kannon_growth_intro"]); assert.deepEqual(opened,["kannon"]); assert.deepEqual(menus,[]);
for (const result of [undefined, { id:"kannon_growth_intro",visited:[],cancelled:true }, { id:"other",visited:["other"] }]) {
  s=setup(); sceneHook=() => result;
  await growth.reflectAtSpot("kannon");
  assert.equal(s.flags._kannon_growth_intro_done,undefined);
  assert.deepEqual(opened,[],"欠落・中断・別台本の結果では盤へ進まない");
}
for (const where of ["modal","intro"]) {
  s=setup(); core.save();
  if (where === "modal") modalHook=() => core.load();
  else sceneHook=id => { core.load(); return { id,visited:[id] }; };
  await growth.reflectAtSpot("kannon");
  assert.notEqual(core.state,s);
  assert.equal(core.state.flags._kannon_growth_intro_done,undefined);
  assert.deepEqual(opened,[],"LOAD後の古い継続処理は盤を開かない");
}
s=setup(); choice="courtyard";
assert.equal(await growth.reflectAtSpot("kannon", { courtyard: { why: "" } }), "courtyard");
assert.deepEqual(menus, [["kannon-reflect", "kannon-visit", "kannon-back"]]);
assert.deepEqual([scenes, opened], [[], []], "通常訪問を選ぶと盤は開かない");
s=setup(); choice=false;
assert.equal(await growth.reflectAtSpot("kannon", { courtyard: { why: "今日は訪問済み" } }), false);
assert.deepEqual(menus, [["kannon-reflect", "kannon-back"]]);
s=setup();
await growth.openGrowthBoard();
s.flags._kannon_growth_intro_done=true;
await growth.openGrowthBoard();
assert.deepEqual(opened, [null, null], "導入の前後とも、内省の場所がなければ閲覧のみ");
s=setup(); choice=false;
assert.equal(await growth.reflectAtSpot("kannon"),false);
assert.deepEqual(scenes,[]); assert.deepEqual(opened,[]);
assert.equal(s.flags._kannon_growth_intro_done,undefined);
s=setup(); growth.setGrowthPreview(false);
assert.equal(await growth.reflectAtSpot("kannon"),false);
assert.deepEqual(scenes,[]); assert.deepEqual(opened,[]);
console.log("[kannon growth] PASS: DAY3 direct and manual board-only, day/night backgrounds, first completion, reload, zero fire, no resource/reel changes, missing/cancelled scene, owner changes at modal/intro, back and flag off");

// 人のマスは灯したその場で身につく（SBD163）。相談の会話は出さず、時間・体力・火種も動かさない。
for (const [who, id] of [["sumi","M-S1"],["hiyori","M-B4"]]) {
  s=setup(); s.growth.nodes=[id]; if (who === "hiyori") { s.cycle=2; s.affinity.hiyori=66; }
  const before=resources(s);
  growth.ensureGrowth();
  assert.deepEqual(plain(s.growth.learned), [id], "灯してあれば習得済み");
  assert.deepEqual(plain(await growth.consultLessons(who)), [], "相談の会話はもう出ない");
  assert.deepEqual(scenes, []); assert.deepEqual(cards, []);
  assert.deepEqual({day:s.day,slot:s.slot,stamina:s.stamina},{day:before.day,slot:before.slot,stamina:before.stamina});
  assert.deepEqual(plain(s.growth.hidane),before.growth.hidane);
}
console.log("[lessons] PASS: a lit person square is learned at once; no consult scene, no time/stamina/fire change");
