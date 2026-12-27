// node --experimental-vm-modules remake/test/sandboard_naru_intro.mjs
// 初めて上級をクリアした外出中のEX。登場の読了までスタートを待ち、中断なら再開しない。
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../js/minigames/sandboard.js", import.meta.url), "utf8");
for (const abort of [false, true]) {
  const events = new EventTarget(), sent = [];
  const origin = "https://game.invalid";
  const frame = {
    dataset: {}, style: {}, addEventListener() {}, focus() {}, remove() {},
    contentWindow: { postMessage: data => sent.push(data.type) },
  };
  const context = vm.createContext({ window: events, document: { createElement: () => frame }, URL, clearTimeout });
  const game = new vm.SourceTextModule(source, {
    context, initializeImportMeta: meta => { meta.url = origin + "/js/minigames/sandboard.js"; },
  });
  const ports = {
    config: {}, silenceBgm: () => () => {}, SANDBOARD_RULES_VERSION: 1, readResult: result => result,
  };
  await game.link(spec => {
    const [, names] = [...source.matchAll(/import \{ ([^}]+) \} from "([^"]+)"/g)].find(m => m[2] === spec);
    const keys = names.split(", ");
    return new vm.SyntheticModule(keys, function () {
      for (const key of keys) this.setExport(key, ports[key] ?? (() => {}));
    }, { context });
  });
  await game.evaluate();
  const controller = new AbortController();
  let finish, calls = 0;
  const done = game.namespace.runSandboard({
    host: { append() {} }, tiers: ["hard"], signal: controller.signal,
    onResult: () => ({ rivals: ["noor", "naru"] }),
    beforeNaruRace: () => { calls++; return new Promise(resolve => { finish = resolve; }); },
  });
  const message = (type, data) => events.dispatchEvent(Object.assign(new Event("message"),
    { source: frame.contentWindow, origin, data: { type, ...data } }));
  message("sandboard-ready");
  message("sandboard-naru-start");
  assert.equal(calls, 0);
  message("sandboard-result", { run: 1, result: { rulesVersion: 1, tier: "hard", race: { who: "noor" } } });
  message("sandboard-naru-start");
  message("sandboard-naru-start");
  assert.equal(calls, 1);
  assert.equal(frame.style.visibility, "hidden");
  assert.deepEqual(sent, ["sandboard-init", "sandboard-progress"]);
  if (abort) controller.abort();
  finish(true);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(sent.includes("sandboard-naru-ready"), !abort);
  if (!abort) {
    assert.equal(frame.style.visibility, "");
    message("sandboard-exit");
  }
  assert.equal((await done).results.length, 1);
}
