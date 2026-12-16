// #4884: 保存境界と一度だけの接客調整。台本は本物、VNと作業台は制御する。
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = file => fs.readFileSync(new URL(file, import.meta.url), "utf8");
const dialogues = Object.fromEntries(["ch1_main", "remake_ch1"].flatMap(file =>
  JSON.parse(read(`../../data/dialogue/${file}.json`)).dialogues.map(scene => [scene.dialogue_id, scene])));
const copy = value => JSON.parse(JSON.stringify(value));

async function harness() {
  let state = { flags: {} }, saved, stateModule;
  const calls = { care: [], scenes: [], benches: [], rewards: 0 };
  const control = { cancel: null, interrupt: false, finish: "balanced" };
  const context = vm.createContext({});
  const imports = {
    "../core/data.js": { DB: { dialogues } },
    "../core/state.js": { state, save: () => { saved = copy(state); } },
    "../core/ui.js": { layers: { screen: { querySelector: () => null } }, retire: () => {} },
    "../craft/session.js": { newSession: () => { throw Error("unexpected second brew"); }, openBench: (cs, options) => calls.benches.push({ cs, options }) },
    "../craft/steps.js": { stepMix: () => { throw Error("unexpected new mix"); } },
    "../craft/flavor-profile.js": { mixExpression: (_cs, temp) => ({ zone: temp === 0 ? "cold" : "ideal", aromaScale: temp === 0 ? 0 : 1 }) },
    "../vn/engine.js": { play: async value => {
      const scene = typeof value === "string" ? dialogues[value] : value;
      assert(scene?.lines, "scene exists");
      calls.scenes.push(scene);
      if (control.cancel === scene.dialogue_id) return { cancelled: true };
      calls.rewards += scene.lines.filter(l => l.type === "apply").length;
      return {};
    } },
    "../craft/care.js": { runCare: async (cs, options) => {
      calls.care.push({ before: copy(cs), options });
      if (control.interrupt) {
        state = { flags: {} }; stateModule.setExport("state", state);
        throw Error("interrupted");
      }
      cs.failed = control.finish === "failed" ? "burnt" : null;
      cs.care = { temp: control.finish === "dry" ? 0 : .55, score: 80, pulls: 0,
        inZone: control.finish === "balanced", under: control.finish === "cool", over: control.finish === "hot" };
      cs.careCoals = { count: 1, picks: ["just"], place: "outer" };
    } },
  };
  const module = new vm.SourceTextModule(read("../js/chapters/first-brew.js"), { context });
  await module.link(spec => {
    const exports = imports[spec]; assert(exports, spec);
    const mock = new vm.SyntheticModule(Object.keys(exports), function () {
      for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
    }, { context });
    if (spec === "../core/state.js") stateModule = mock;
    return mock;
  });
  await module.evaluate();
  return { api: module.namespace, calls, control,
    progress: () => state.flags.opening ??= {},
    reload() { state = copy(saved); stateModule.setExport("state", state); return state.flags.opening; },
  };
}
const craft = () => ({ mode: "tutorial", onboarding: true, mix: { lemon: 9, mint: 3 },
  pullDone: true, pull: { temp: .5, inZone: true }, heat: { picks: ["just", "good", "just"] }, leaf: { hp: 8 } });

{
  const h = await harness(), cs = craft();
  cs.mix = { lemon: 6, orange: 6 };
  h.api.rememberFirstBrew(h.progress(), cs);
  assert.equal(await h.api.serveFirstBrew(h.reload()), true);
  const firstLines = h.calls.scenes[0].lines.filter(line => line.speaker === "oneesan").map(line => line.text);
  assert(firstLines.some(line => line.includes("オレンジ") && line.includes("レモン")), "等量の柑橘を両方味わう");
  assert(firstLines.some(line => line.includes("ミントは、また今度")), "ミント抜きの注文への感想も残す");
  assert.equal(h.api.firstBrewResponse({ lemon: 7, orange: 5 }), "lemon");
  assert.equal(h.api.firstBrewResponse({ lemon: 5, orange: 7 }), "orange");
  assert.equal(h.api.firstBrewResponse({ lemon: 5, orange: 5, mint: 2 }), "lemon_mint");
  assert.equal(h.api.firstBrewResponse({}), "mint");
}
for (const finish of ["balanced", "cool", "hot", "dry", "failed"]) {
  const h = await harness(), cs = craft();
  h.api.rememberFirstBrew(h.progress(), cs);
  cs.heat.picks[0] = "over";
  let progress = h.reload();
  h.control.finish = finish;
  assert.equal(await h.api.serveFirstBrew(progress), true);
  assert.equal(h.calls.care.length, 1);
  assert.equal(h.calls.care[0].before.heat.picks[0], "just", "保存した同じ一台を使う");
  assert.equal(h.calls.care[0].before.serviceRecipient, "お姉さん");
  assert.deepEqual(copy(h.calls.care[0].options), { round: 1, title: "調整" });
  assert.deepEqual(copy(h.calls.benches[0].options.steps), [["care1", "調整"]]);
  assert.equal(progress.firstBrew.finish, "balanced", "最初の感想は提供時の温度のまま");
  assert.equal(progress.firstBrew.adjustment.finish, finish);
  assert.equal(progress.firstBrew.adjustment.pulls, 0);
  assert.equal(progress.firstBrew.careSession, undefined);
  assert.equal(progress.firstBrew.careResultRead, true);
  const rewards = h.calls.rewards, sceneCount = h.calls.scenes.length;
  progress = h.reload();
  assert.equal(await h.api.serveFirstBrew(progress), true);
  assert.equal(h.calls.care.length, 1);
  assert.equal(h.calls.rewards, rewards);
  assert.equal(h.calls.scenes.length, sceneCount, "完了済みの感想と調整を繰り返さない");
}
for (const cancel of ["remake_first_brew_care_intro", "remake_first_brew_care_result"]) {
  const h = await harness(); h.api.rememberFirstBrew(h.progress(), craft());
  h.control.cancel = cancel;
  assert.equal(await h.api.serveFirstBrew(h.progress()), false);
  const rewards = h.calls.rewards;
  const progress = h.reload(); h.control.cancel = null;
  assert.equal(await h.api.serveFirstBrew(progress), true);
  assert.equal(h.calls.care.length, 1, "結果会話の中断でも2回目を要求しない");
  assert.equal(h.calls.rewards, rewards, "再開で接客報酬を重複しない");
}
{
  const h = await harness(); h.api.rememberFirstBrew(h.progress(), craft());
  h.control.interrupt = true;
  assert.equal(await h.api.serveFirstBrew(h.progress()), false);
  const progress = h.reload(); h.control.interrupt = false;
  assert(progress.firstBrew.careSession);
  assert.equal(progress.firstBrew.adjustment, undefined);
  assert.equal(await h.api.serveFirstBrew(progress), true);
  assert.deepEqual(h.calls.care[0].before, h.calls.care[1].before, "中断した未完了の調整は開始状態から再開");
}
for (const kind of ["legacy", "repeat", "assisted"]) {
  const h = await harness(), cs = craft();
  delete cs.onboarding;
  h.api.rememberFirstBrew(h.progress(), cs, kind !== "assisted");
  assert.equal(h.progress().firstBrew.careSession, undefined);
  assert.equal(await h.api.serveFirstBrew(h.progress()), true);
  assert.equal(h.calls.care.length, 0);
}
const newScenes = Object.values(dialogues).filter(scene => scene.dialogue_id.startsWith("remake_first_brew_care_"));
assert.doesNotMatch(JSON.stringify(newScenes), /みんと|栞/, "名前判明前のお姉さん");
console.log("PASS: first brew care once, saved craft, outcome dialogue, cancellation/reload, legacy and repeat lesson compatibility");
