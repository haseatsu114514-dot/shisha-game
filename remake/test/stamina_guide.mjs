// 案内の実装と実際の state / stats / ramune を使う。小窓の描画だけを代役にして、返事を明示する。
// 縦画面での実ボタン・日常の夜の進行は browser/stamina_guide.mjs で確認する。
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";

const storage = new Map();
globalThis.localStorage = { getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)), removeItem: key => storage.delete(key) };
const core = await import("../js/core/state.js");
const stats = await import("../js/core/stats.js");
const bus = await import("../js/core/bus.js");
const condition = await import("../js/core/condition.js");
const ramune = await import("../js/core/ramune.js");
const context = vm.createContext({ AbortController, console });
const dialogs = [], waiting = [], active = new Set(), notices = [];

function modal(options) {
  return new Promise(resolve => {
    const close = value => { active.delete(dialog); options.signal?.removeEventListener("abort", abort); resolve(value); };
    const abort = () => close(null);
    const dialog = { ...options, answer(test) {
      assert(active.has(dialog), "A dialog can be answered only once");
      const option = options.options.find(option => option.test === test);
      assert(option && !option.disabled, `An offered, usable choice is required: ${test}`);
      close(option.value);
    } };
    active.add(dialog);
    options.signal?.addEventListener("abort", abort, { once: true });
    if (waiting.length) waiting.shift()(dialog); else dialogs.push(dialog);
  });
}
const nextDialog = () => dialogs.length ? Promise.resolve(dialogs.shift()) : new Promise(resolve => waiting.push(resolve));
const modules = new Map();
const mock = (name, exports) => {
  const module = new vm.SyntheticModule(Object.keys(exports), function () {
    for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
  }, { context });
  modules.set(name, module);
  return module;
};
mock("bus.js", { on: bus.on });
mock("condition.js", { conditionForRatio: condition.conditionForRatio });
mock("ramune.js", { RAMUNE: ramune.RAMUNE, ownedRamune: ramune.ownedRamune });
const stateModule = mock("state.js", { state: core.state, save: core.save });
const offState = bus.on("state-replaced", () => stateModule.setExport("state", core.state));
mock("stats.js", { addStamina: stats.addStamina, maxStamina: stats.maxStamina, staminaRatio: stats.staminaRatio });
mock("ui.js", { modal, toast: text => notices.push(text) });
mock("util.js", { el: (selector, attrs, children) => ({ selector, attrs, children }) });
const module = new vm.SourceTextModule(await fs.readFile(new URL("../js/daily/stamina-guide.js", import.meta.url), "utf8"), { context });
await module.link(specifier => {
  const dependency = modules.get(specifier.split("/").at(-1));
  assert(dependency, `Unexpected dependency: ${specifier}`);
  return dependency;
});
await module.evaluate();
const guide = module.namespace;

function fresh({ stamina = 10, stock = {}, tutorial = false } = {}) {
  assert.equal(active.size, 0); assert.equal(dialogs.length, 0); assert.equal(waiting.length, 0);
  storage.clear(); notices.length = 0;
  const s = core.newGame();
  Object.assign(s, { phase: "daily", day: 7, slot: 0, stamina, ramuneStock: { ...stock } });
  if (tutorial) s.flags._stamina_red_tutorial_done = true;
  return s;
}
const resources = () => ({ day: core.state.day, slot: core.state.slot, money: core.state.money,
  stamina: core.state.stamina, stock: { ...core.state.ramuneStock } });
let passed = 0;
async function check(name, test) {
  await test();
  assert.equal(active.size, 0, "The flow leaves no open dialog");
  assert.equal(dialogs.length, 0, "Every displayed prompt was inspected");
  passed++;
  console.log(`[stamina-guide] PASS: ${name}`);
}

try {
  await check("red boundary, acknowledgement once, and no resource change", async () => {
    const s = fresh({ stamina: 26, stock: { sugoi_ramune: 1 } });
    assert.equal(guide.needsLowStaminaPrompt(), false);
    await guide.showLowStamina();
    assert.equal(s.flags._stamina_red_tutorial_done, undefined);
    s.stamina = 25; s.ramuneStock = {};
    const before = resources(), task = guide.showLowStamina();
    const prompt = await nextDialog();
    assert.equal(prompt.title, "体力が赤になった");
    assert.equal(s.flags._stamina_red_tutorial_done, undefined, "Rendering alone is not acknowledgement");
    prompt.answer("stamina-tutorial-ok"); await task;
    assert.equal(s.flags._stamina_red_tutorial_done, true);
    assert.deepEqual(resources(), before);
    await guide.showLowStamina();
    assert.equal(guide.needsLowStaminaPrompt(), false);
  });

  await check("decline, real save/load, then offer again only after recovery", async () => {
    const s = fresh({ stock: { sugoi_ramune: 2 } }), before = resources();
    const task = guide.showLowStamina();
    (await nextDialog()).answer("stamina-tutorial-ok");
    const offer = await nextDialog();
    assert.deepEqual(Array.from(offer.options, option => option.test), ["use-sugoi_ramune", "ramune-skip"]);
    assert.deepEqual(resources(), before, "Showing the offer cannot consume a sweet");
    offer.answer("ramune-skip"); await task;
    assert.deepEqual(resources(), before);
    assert.equal(s.flags._ramune_offer_seen, true);
    assert.equal(core.saveNow().saved, true);
    assert.notEqual(core.load(), s);
    assert.deepEqual(resources(), before);
    assert.equal(core.state.flags._stamina_red_tutorial_done, true);
    assert.equal(core.state.flags._ramune_offer_seen, true);
    await guide.showLowStamina();
    stats.addStamina(5);
    assert.equal(guide.needsLowStaminaPrompt(), false, "Recovery still within red does not repeat the offer");
    stats.addStamina(25);
    assert.equal(core.state.flags._ramune_offer_seen, undefined);
    stats.addStamina(-30);
    const again = guide.showLowStamina(), next = await nextDialog();
    assert.notEqual(next.title, "体力が赤になった", "The explanation does not repeat");
    next.answer("ramune-skip"); await again;
    assert.deepEqual(resources(), before);
  });

  for (const [id, expected] of [["sugoi_ramune", 60], ["totemo_sugoi_ramune", 100]]) {
    await check(`${id} recovers the exact amount and consumes one item`, async () => {
      const s = fresh({ tutorial: true, stock: { sugoi_ramune: 2, totemo_sugoi_ramune: 2 } }), before = resources();
      const task = guide.showLowStamina(), offer = await nextDialog();
      assert.deepEqual(Array.from(offer.options, option => option.test), ["use-sugoi_ramune", "use-totemo_sugoi_ramune", "ramune-skip"]);
      assert.deepEqual(resources(), before);
      offer.answer(`use-${id}`); await task;
      assert.deepEqual(resources(), { ...before, stamina: expected, stock: { ...before.stock, [id]: 1 } });
      assert.equal(notices.length, 1);
      await guide.showLowStamina();
      assert.equal(s.ramuneStock[id], 1, "Repeated presentation does not consume twice");
    });
  }

  await check("last item is removed and empty inventory has no offer", async () => {
    const s = fresh({ tutorial: true, stock: { sugoi_ramune: 1 } });
    const task = guide.showLowStamina();
    (await nextDialog()).answer("use-sugoi_ramune"); await task;
    assert.deepEqual(s.ramuneStock, {});
    stats.addStamina(-50);
    assert.equal(guide.needsLowStaminaPrompt(), false);
    await guide.showLowStamina();
  });

  for (const offer of [false, true]) await check(`replaced save aborts ${offer ? "offer" : "tutorial"} without changing either owner`, async () => {
    const previous = fresh({ tutorial: offer, stock: { sugoi_ramune: 1 } });
    const task = guide.showLowStamina(), dialog = await nextDialog();
    const next = core.newGame();
    next.stamina = 75; next.ramuneStock = { totemo_sugoi_ramune: 3 };
    const before = structuredClone(next);
    await task;
    assert.equal(dialog.signal.aborted, true);
    assert.deepEqual(next, before);
    assert.deepEqual(previous.ramuneStock, { sugoi_ramune: 1 });
    assert.equal(previous.flags._ramune_offer_seen, undefined);
    assert.equal(!!previous.flags._stamina_red_tutorial_done, offer);
  });

  await check("recovery while offer is open prevents consuming an unneeded item", async () => {
    const s = fresh({ tutorial: true, stock: { sugoi_ramune: 1 } });
    const task = guide.showLowStamina(), offer = await nextDialog();
    stats.addStamina(90);
    offer.answer("use-sugoi_ramune"); await task;
    assert.equal(s.stamina, 100);
    assert.deepEqual(s.ramuneStock, { sugoi_ramune: 1 });
    assert.equal(notices.length, 0);
  });
  console.log(`[stamina-guide] ${passed} cases passed`);
} finally {
  offState();
}
