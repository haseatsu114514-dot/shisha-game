"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes, createHash } = require("node:crypto");


const key = () => randomBytes(16).toString("hex");
const origin = "https://haseatsu114514-dot.github.io";
const body = i => ({
  payload: "SUIEN-SAVE2:" + Buffer.from("progress " + i).toString("base64"),
  digest: createHash("sha256").update(String(i)).digest("hex"),
});
const create = () => ({ action: "create", card: key(), device: key(), ...body(1) });

const { fixture } = require("./fixture");

test("最新と前回、上書き前の3件を保ち、通常の更新は本文を読まない", async () => {
  const { docs, reads, call } = fixture();
  const init = create();
  const { card, device } = init;
  const { data: { id } } = await call(init);
  assert.match(id, /^[a-f0-9]{32}$/);
  reads.length = 0;
  for (let n = 2; n <= 10; n++) {
    const write = { action: "write", id, device, revision: n - 1, ...body(n), protect: n === 3 };
    assert.deepEqual(await call(write), { code: 200, data: { revision: n } });
  }
  assert.equal(reads.length, 9);
  assert.ok(reads.every(path => !path.includes("versions")));
  assert.equal([...docs.keys()].filter(path => path.includes("versions")).length, 3);
  const stored = JSON.stringify([...docs]);
  assert.ok(!stored.includes(card) && !stored.includes(device));
  const { data } = await call({ action: "read", card });
  assert.equal(data.revision, 10);
  assert.equal(data.payload, body(10).payload);
  assert.deepEqual(data.history.map(item => item.revision), [9, 2]);
});

test("競合を止める。直前の保存で応答だけを失った場合は再試行できる", async () => {
  const { call } = fixture();
  const init = create();
  const { data: { id } } = await call(init);
  const write = { action: "write", id, device: init.device, revision: 1, ...body(2), protect: false };
  const race = await Promise.all([call(write), call({ ...write, ...body(3) })]);
  assert.deepEqual(race, [{ code: 200, data: { revision: 2 } }, { code: 409, data: { error: "conflict" } }]);
  assert.deepEqual(await call(write), race[0]);
  assert.equal((await call({ ...write, device: key() })).code, 400);
  assert.equal((await call({ ...write, id: key() })).code, 400);
  assert.equal((await call({ action: "disable", id, device: init.device, revision: 1 })).code, 409);
});

test("復元後に古いカードと端末を無効化し、移行後にカードの全保存を消す", async () => {
  const { call, docs } = fixture();
  const init = create();
  const { card } = init;
  const { data: { id } } = await call(init);
  assert.equal((await call(init)).code, 409);
  const rotate = { action: "rotate", card, revision: 1, newCard: key(), device: key() };
  assert.equal((await call({ ...rotate, revision: 2 })).code, 409);
  assert.equal((await call({ ...rotate, newCard: init.device })).code, 400);
  assert.deepEqual((await call(rotate)).data, { id, revision: 1 });
  assert.equal((await call({ action: "read", card })).code, 400);
  assert.equal((await call({ action: "read", card: rotate.newCard })).data.id, id);
  const disable = { action: "disable", id, device: init.device, revision: 1 };
  assert.equal((await call(disable)).code, 400);
  assert.deepEqual((await call({ ...disable, device: rotate.device })).data, { ok: true });
  assert.ok([...docs.keys()].every(path => path.startsWith("recoveryLimits/")));
});

test("送信元、入力、容量、発行・照合の上限", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: 100 });
  const { call } = fixture();
  const init = create();
  assert.equal((await call(init, { method: "OPTIONS" })).code, 204);
  assert.equal((await call(init, { method: "GET" })).code, 405);
  assert.equal((await call(init, { site: "http://localhost:8080" })).code, 403);
  assert.equal((await call(init, { site: origin + ".example" })).code, 403);
  assert.equal((await call(init, { json: false })).code, 415);
  for (const patch of [{ action: "get" }, { secret: "extra" }, { card: init.device },
    { device: [] }, { digest: null }, { payload: "invalid" }]) {
    assert.equal((await call({ ...init, ...patch })).code, 400);
  }
  for (const size of [950001, 953000]) {
    assert.equal((await call({ ...init, payload: "A".repeat(size) })).code, 413);
  }
  for (let i = 0; i < 20; i++) assert.equal((await call(create())).code, 200);
  assert.equal((await call(create())).code, 429);
  for (let i = 0; i < 60; i++) assert.equal((await call({ action: "read", card: key() })).code, 400);
  assert.equal((await call({ action: "read", card: key() })).code, 429);
});

test("1,000人の発行、更新、復元で保存先が混ざらない（メモリ上の模擬試験）", async () => {
  const { call } = fixture();
  const ids = await Promise.all(Array.from({ length: 1000 }, async (_, i) => {
    const init = create();
    const client = { ip: "192.0." + Math.floor(i / 256) + "." + i % 256 };
    const { data: { id } } = await call(init, client);
    const update = { action: "write", id, device: init.device, revision: 1, ...body(i + 2), protect: false };
    assert.equal((await call(update, client)).data.revision, 2);
    const { data } = await call({ action: "read", card: init.card }, client);
    assert.equal(data.id, id);
    assert.equal(data.payload, update.payload);
    return id;
  }));
  assert.equal(new Set(ids).size, 1000);
});
