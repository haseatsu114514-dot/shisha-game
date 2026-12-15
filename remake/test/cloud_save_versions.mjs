import assert from "node:assert/strict";
import test from "node:test";
import { createSaveRemote } from "../js/core/cloud-save-firebase.js";

function store() {
  const docs = new Map();
  const reads = [];
  const get = async ref => {
    reads.push(ref);
    const row = docs.get(ref);
    return { exists: () => !!row, data: () => row };
  };
  const sdk = {
    doc: (_, ...parts) => parts.join("/"),
    getDocFromServer: get,
    serverTimestamp: () => "server-time",
    async runTransaction(_, body) {
      const changes = new Map();
      const result = await body({ get, set: (ref, value) => changes.set(ref, value) });
      for (const [ref, value] of changes) docs.set(ref, value);
      return result;
    },
  };
  return { docs, reads, v1: createSaveRemote(sdk, {}, false), v2: createSaveRemote(sdk, {}, true) };
}

const save = n => ({ payload: "SUIEN-SAVE2:" + btoa(String(n)), digest: n.toString(16).padStart(64, "0") });

test("upgrade copies the old save atomically, checks the revision and retains the pinned version", async () => {
  const { docs, v1, v2 } = store();
  await v1.write("alice", 0, save(1));
  const old = await v1.read("alice");
  assert.deepEqual(await v2.read("alice"), old);
  await assert.rejects(v2.write("alice", 0, save(2)), /cloud-save-conflict/);
  assert.equal(docs.size, 1);
  await v2.write("alice", 1, save(2), { protect: true });
  assert.deepEqual((await v2.read("alice", { history: true })).history, [old]);
  // 段階公開を止めた場合も、すでに移行した人の履歴は消さない。
  for (let n = 3; n <= 15; n++) await v1.write("alice", n - 1, save(n));
  assert.equal(docs.size, 4, "one head and three bodies");
  const latest = await v2.read("alice", { history: true });
  assert.equal(latest.revision, 15);
  assert.deepEqual(latest.history.map(s => s.revision), [14, 1]);
  await v2.write("alice", 15, save(1), { protect: true });
  assert.deepEqual((await v2.read("alice", { history: true })).history.map(s => s.revision), [15, 14]);
  assert.equal(await v2.read("bob"), null);
});

test("normal updates only read metadata and history is fetched on request", async () => {
  const { docs, reads, v2 } = store();
  assert.equal(await v2.write("alice", 0, save(1)), 1);
  assert.equal((await v2.read("alice")).hasHistory, false);
  reads.length = 0;
  await v2.write("alice", 1, save(2));
  assert.deepEqual(reads, ["gameSaves/alice"]);
  assert.ok(!Object.hasOwn(docs.get("gameSaves/alice"), "payload"));
  reads.length = 0;
  const current = await v2.read("alice");
  assert.equal(current.hasHistory, true);
  assert.equal(current.payload, save(2).payload);
  assert.deepEqual(current.history, []);
  assert.equal(reads.length, 2);
  reads.length = 0;
  assert.equal(await v2.revision("alice"), 2);
  assert.deepEqual(reads, ["gameSaves/alice"]);
  const history = (await v2.read("alice", { history: true })).history;
  assert.equal(history[0].payload, save(1).payload);
});

test("do not mix saves when another device reuses a body while reading", async () => {
  const { docs, v2 } = store();
  await v2.write("alice", 0, save(1));
  await v2.write("alice", 1, save(2));
  const head = docs.get("gameSaves/alice");
  docs.set("gameSaves/alice/versions/" + head.previous, { ...save(3), revision: 3 });
  await assert.rejects(v2.read("alice", { history: true }), /cloud-save-conflict/);
  docs.delete("gameSaves/alice/versions/" + head.current);
  await assert.rejects(v2.read("alice"), /cloud-save-conflict/);
});
