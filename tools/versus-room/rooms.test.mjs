import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createRoomServer } from "./server.mjs";
import { nextSeries, scoreSeries, seriesWinner, startingSeries } from "../../remake/js/versus/duel-series.js";

const player = { name: "あつし", character: "ageha", shop: "adam" };
const entry = {
  mix: { cola: 12 }, feel: "重い", score: 80, failed: false,
  equipment: { bowl: "hagal_80beat", hms: "tanukish_lid" },
  steps: { water: null, pack: null, holes: 80, heat: 80, steam: 80, pull: 80 },
};
const failed = { ...entry, score: 0, failed: true, feel: null };
const auth = ({ code, token, round }) => ({ code, token, round });

async function local(t) {
  let now = 0;
  const server = createRoomServer({ clock: () => now });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port + "/api/versus/";
  async function post(action, payload, status = 200, headers = {}) {
    const response = await fetch(url + action, {
      method: "POST", headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(payload),
    });
    assert.equal(response.status, status, action);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    return response.json();
  }
  async function pair() {
    const a = await post("create", player);
    const b = await post("join", { ...player, code: a.code.toLowerCase() });
    return [auth(a), auth(b)];
  }
  return { url, post, pair, tick: n => { now += n; } };
}

test("同キャラ同名の席を区別し、両者の提供まで中身を伏せ、遅れて届いた通知を次戦に持ち越さない", async t => {
  const { post, pair, tick } = await local(t);
  const [a, b] = await pair();
  assert.match(a.code, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.notEqual(a.token, b.token);
  assert.equal((await post("join", { ...player, code: a.code }, 409)).error, "full");
  assert.equal((await post("state", { code: a.code }, 403)).error, "forbidden");
  assert.equal((await post("ready", a)).phase, "lobby");
  assert.equal((await post("ready", b)).countdownMs, 3000);
  tick(2000);
  assert.equal((await post("ready", b)).countdownMs, 1000);
  assert.equal((await post("submit", { ...a, entry }, 409)).error, "phase");
  tick(1000);
  await post("step", { ...a, step: "mix" });
  await post("step", { ...a, step: "water" });
  await post("step", { ...a, step: "bad" }, 400);
  assert.equal((await post("state", b)).players[0].step, "mix");
  await post("submit", { ...a, entry: { ...entry, score: 999 } }, 400);
  await post("submit", { ...a, entry });
  await post("submit", { ...a, entry: failed });
  const waiting = await post("state", b);
  assert.equal(waiting.side, 1);
  assert.equal(waiting.phase, "playing");
  assert.ok(waiting.players[0].submitted);
  assert.equal(waiting.entries, undefined);
  assert.equal(waiting.result, undefined);
  assert.ok(!JSON.stringify(waiting).includes(a.token));
  assert.ok(!JSON.stringify(waiting).includes("cola"));
  const [x, y] = await Promise.all([post("submit", { ...b, entry }), post("submit", { ...b, entry })]);
  const z = await post("state", a);
  assert.equal(z.side, 0);
  assert.deepEqual(x.result, z.result);
  assert.deepEqual(y.result, z.result);
  assert.deepEqual(z.entries, [entry, entry]);
  assert.equal(x.result.winner, null);
  assert.equal(x.result.votes.length, 3);
  assert.equal((await post("rematch", b)).phase, "result");
  tick(16_000);
  assert.equal((await post("rematch", a)).phase, "result");
  const next = await post("state", b);
  assert.ok(!("series" in next));
  assert.notEqual(next.shop, player.shop);
  assert.equal(next.round, 2);
  assert.equal(next.phase, "lobby");
  assert.equal(next.entries, undefined);
  assert.ok(next.players.every(p => !p.submitted && !p.ready && !p.rematch && !p.step));
  const newer = await post("submit", { ...a, entry });
  assert.equal(newer.round, 2);
  assert.equal(newer.players[0].submitted, false);
  assert.equal((await post("leave", b)).round, 2);
  await post("ready", auth(next));
  await post("ready", auth(newer));
  tick(3000);
  await post("submit", { ...auth(next), entry: failed });
  const end = await post("submit", { ...auth(newer), entry });
  assert.equal(end.result.winner, 0);
  await post("leave", auth(end));
  assert.equal((await post("state", a, 410)).error, "expired");
});

test("本数を決めるのは作成者だけ。一本勝負の応答は従来通り", async t => {
  const { post } = await local(t);
  for (const bestOf of [null, false, 0, 2, 4, "1", "3", [3]]) {
    assert.equal((await post("create", { ...player, bestOf }, 400)).error, "invalid");
  }
  const a = await post("create", { ...player, bestOf: 1 });
  const b = await post("join", { ...player, bestOf: 3, code: a.code });
  assert.ok(!("series" in a) && !("series" in b));
});

test("三本勝負は同じ席で二勝先取。引き分けと通信の再送で本数を進めない", async t => {
  const { post, tick } = await local(t);
  const host = await post("create", { ...player, bestOf: 3 });
  const guest = await post("join", { ...player, code: host.code, bestOf: 1 });
  assert.deepEqual(host.series, { wins: [0, 0], shops: [player.shop], rounds: [] });
  assert.deepEqual(guest.series, host.series);
  let a = auth(host), b = auth(guest);
  let shops = [player.shop], rounds = [];
  async function play(winner, wins, champion = null) {
    assert.equal((await post("ready", b)).phase, "lobby");
    assert.equal((await post("ready", a)).phase, "countdown");
    tick(3000);
    await post("submit", { ...b, entry: winner === 0 ? failed : entry });
    const restored = await post("state", a);
    assert.equal(restored.players[1].submitted, true);
    assert.equal(restored.result, undefined);
    assert.deepEqual(restored.series.shops, shops);
    assert.deepEqual(restored.series.rounds, rounds);
    const payload = { ...a, entry: winner === 1 ? failed : entry, series: { wins: [2, 0] } };
    const [result, retry] = await Promise.all([post("submit", payload), post("submit", payload)]);
    assert.equal(result.result.winner, winner);
    if (winner !== null) rounds.push({ winner, votes: winner ? [0, 3] : [3, 0] });
    assert.deepEqual(result.series, { wins, shops, rounds, ...(winner === null && { draw: true }) });
    assert.equal(seriesWinner(result.series), champion);
    assert.deepEqual(retry.series, result.series);
    const other = await post("state", b);
    assert.equal(other.side, 1);
    assert.deepEqual(other.series, result.series);
    assert.equal((await post("rematch", a)).phase, "result");
    const next = await post("rematch", b);
    assert.equal(next.round, a.round + 1);
    assert.equal(next.phase, "lobby");
    assert.equal(next.entries, undefined);
    assert.ok(next.players.every(p => !p.submitted && !p.ready && !p.rematch));
    if (champion !== null) {
      assert.notEqual(next.shop, shops.at(-1));
      shops = [next.shop];
      rounds = [];
    } else if (winner !== null) {
      assert.ok(!shops.includes(next.shop));
      shops = [...shops, next.shop];
    }
    assert.equal(next.shop, shops.at(-1));
    assert.deepEqual(next.series, { wins: champion === null ? wins : [0, 0], shops, rounds });
    assert.deepEqual((await post("submit", payload)).series, next.series);
    assert.deepEqual((await post("rematch", b)).series, next.series);
    a = auth(await post("state", a));
    b = auth(next);
  }
  await play(1, [0, 1]);
  await play(null, [0, 1]);
  await play(0, [1, 1]);
  await play(1, [1, 2], 1);
  await play(0, [1, 0]);
  await play(0, [2, 0], 0);
});

test("三本勝負の抽選は未使用店だけ。終了後は最初の店も再び候補になる", () => {
  const first = startingSeries("naru");
  const win = winner => ({ winner, votes: [{ side: winner }, { side: null }, { side: winner }] });
  const second = nextSeries(scoreSeries(first, win(0)), n => n - 1);
  const third = nextSeries(scoreSeries(second, win(1)), n => { assert.equal(n, 2); return 0; });
  assert.equal(new Set(third.shops).size, 3);
  assert.deepEqual(nextSeries(scoreSeries(third, { winner: null }), assert.fail), third);
  assert.deepEqual(nextSeries(scoreSeries(third, win(0)), n => { assert.equal(n, 3); return 0; }), first);
  assert.deepEqual(first, { wins: [0, 0], shops: ["naru"], rounds: [] });
  assert.deepEqual(third.rounds, [{ winner: 0, votes: [2, 0] }, { winner: 1, votes: [0, 2] }]);
  assert.deepEqual(third.wins, [1, 1]);
});

test("提供順や送信時の申告によらず、対戦開始時の席と配合で味を判定する", async t => {
  const { post, tick } = await local(t);
  const a = auth(await post("create", { ...player, character: "adam" }));
  const b = auth(await post("join", { ...player, character: "naru", code: a.code }));
  await post("ready", a);
  await post("ready", b);
  tick(3000);
  await post("submit", { ...b, entry: { ...entry, edge: 3 } }, 400);
  await post("submit", { ...b, entry, character: "adam" });
  const end = await post("submit", { ...a, entry, character: "naru" });
  assert.equal(end.result.winner, 1);
  assert.deepEqual(end.result.votes, Array(3).fill({ side: 1, reason: "味が好みに近い" }));
  assert.deepEqual(end.entries, [entry, entry]);
  assert.deepEqual((await post("state", b)).result, end.result);
});

test("回線が戻るまで開始を待つ。提供した席は離れても一台を残し、結果を期限で消す", async t => {
  const { post, pair, tick } = await local(t);
  const [a, b] = await pair();
  await post("ready", a);
  tick(16_000);
  const lobby = await post("ready", b);
  assert.equal(lobby.players[0].online, false);
  assert.equal(lobby.phase, "lobby");
  assert.equal((await post("state", a)).phase, "countdown");
  tick(3000);
  await post("submit", { ...a, entry: failed });
  tick(200_000);
  await post("state", b);
  tick(200_000);
  assert.equal((await post("submit", { ...b, entry })).result.winner, 1);
  tick(600_000);
  await post("state", b, 410);
  const [c, d] = await pair();
  tick(299_000);
  await post("state", c);
  tick(1000);
  await post("state", c, 410);
  await post("state", d, 410);
});

test("APIは部屋一覧を返さず、意図しない送信元・形式・プロフィールを拒否", async t => {
  const { post, url } = await local(t);
  assert.deepEqual(await (await fetch(url + "status")).json(), { ok: true });
  assert.equal((await fetch(url + "rooms")).status, 404);
  await post("create", player, 403, { Origin: "https://example.org" });
  await post("create", player, 415, { "Content-Type": "text/plain" });
  await post("create", { ...player, name: "x".repeat(5000) }, 413);
  for (const name of ["", "\u200b", "\u202eabc", "<b>", "あ".repeat(11)]) await post("create", { ...player, name }, 400);
  await post("create", { ...player, character: "toString" }, 400);
  await post("create", { ...player, shop: "dr_charcoal" }, 400);
  await post("create", { ...player, name: "🧋".repeat(10) });
});

test("スタンプは対戦中の相手にだけ短時間届き、連打・自由文・次戦への持ち越しを防ぐ", async t => {
  const { post, pair, tick } = await local(t);
  const [a, b] = await pair();
  const stamp = { ...a, id: "hello" };
  await post("stamp", stamp, 409);
  await post("ready", a);
  await post("ready", b);
  tick(3000);
  for (const id of ["自由文", "__proto__", ["hello"], 1]) await post("stamp", { ...a, id }, 400);
  assert.equal((await post("stamp", stamp)).stamp, undefined);
  const read = async () => (await post("state", b)).stamp;
  assert.deepEqual(await read(), { id: "hello", seq: 1 });
  tick(1200);
  assert.deepEqual(await read(), { id: "hello", seq: 1 });
  tick(1799);
  assert.equal(await read(), undefined);
  await post("stamp", stamp, 429);
  tick(1);
  await post("stamp", stamp);
  assert.equal((await read()).seq, 2);
  await post("submit", { ...a, entry });
  await post("submit", { ...b, entry: failed });
  await post("stamp", { ...b, id: "gg" });
  assert.equal((await post("state", a)).stamp.id, "gg");
  await post("rematch", a);
  await post("rematch", b);
  await post("stamp", stamp);
  assert.equal(await read(), undefined);
});

test("実クライアントで同一通知と切断中の通知を捨て、復帰後の次の一件を表示する", async t => {
  const { openRoom } = await import("../../remake/js/versus/duel-room.js");
  const { url, post, pair, tick } = await local(t);
  const [a, b] = await pair();
  await post("ready", a);
  await post("ready", b);
  tick(3000);
  const original = globalThis.fetch;
  let client;
  globalThis.window = new EventTarget();
  globalThis.document = new EventTarget();
  t.after(() => {
    client?.dispose();
    globalThis.fetch = original;
    delete globalThis.window;
    delete globalThis.document;
  });
  let offline = false, onResponse;
  globalThis.fetch = async (path, options) => {
    if (offline) throw new Error("offline");
    const response = await original(new URL(path, url), options);
    if (onResponse && path === "/api/versus/state") await onResponse();
    return response;
  };
  await post("stamp", { ...a, id: "hello" });
  client = await openRoom("state", b);
  const received = [];
  client.onStamp(id => received.push(id));
  const poll = () => client.send("state");
  await poll();
  assert.deepEqual(received, []);
  tick(3000);
  await post("stamp", { ...a, id: "smoke" });
  await poll();
  await poll();
  assert.deepEqual(received, ["smoke"]);
  tick(3000);
  await post("stamp", { ...a, id: "wait" });
  offline = true;
  await assert.rejects(poll(), /network/);
  offline = false;
  await poll();
  await poll();
  tick(3000);
  // タブを隠す前に開始した取得が、復帰後に遅れて届く。
  onResponse = async () => {
    document.hidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    await post("stamp", { ...a, id: "oops" });
    document.hidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
  };
  await poll();
  onResponse = null;
  await poll();
  await poll();
  assert.deepEqual(received, ["smoke"]);
  tick(3000);
  await post("stamp", { ...a, id: "gg" });
  await poll();
  assert.deepEqual(received, ["smoke", "gg"]);
});
