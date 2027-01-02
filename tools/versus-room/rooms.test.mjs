import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { ROOM_RULES, ROOM_BUILD } from "../../remake/js/versus/room-version.js";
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
      body: JSON.stringify({ rules: ROOM_RULES, build: "dev", ...payload }),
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

test("作成・参加の応答だけが失われたら同じ操作で元の席へ戻れる", async t => {
  const { post, tick } = await local(t);
  const create = { ...player, bestOf: 3, attempt: "a".repeat(48) };
  const a = await post("create", create);
  assert.deepEqual(auth(await post("create", create)), auth(a));
  await post("create", { ...create, bestOf: 1 }, 400);
  const join = { ...player, code: a.code, attempt: "b".repeat(48) };
  await post("join", { ...join, attempt: "short" }, 400);
  const b = await post("join", join);
  tick(16_000);
  await post("join", { ...join, attempt: create.attempt }, 409);
  await post("join", { ...join, name: "別名" }, 409);
  await post("join", { ...player, code: a.code }, 409);
  const resumed = await post("join", join);
  assert.deepEqual(auth(resumed), auth(b));
  assert.ok(resumed.players[1].online);
  const host = await post("state", auth(a));
  // 通常通信後に遅着した作成要求は、席を再取得せず新しい部屋も作らない。
  await post("create", create, 409);
  assert.ok(!JSON.stringify([host, resumed]).includes(join.attempt));
  assert.ok(!JSON.stringify([host, resumed]).includes(create.attempt));
  assert.ok(!JSON.stringify(host).includes(b.token));
  await post("ready", auth(a));
  assert.equal((await post("ready", auth(b))).phase, "countdown");
  await post("join", join, 409);
  await post("leave", auth(a));
  await post("join", join, 410);
  const expired = await post("create", create);
  await post("join", { ...join, code: expired.code });
  tick(300_000);
  await post("join", { ...join, code: expired.code }, 410);
});

test("合言葉が重なっても元の二席を守り、退室後の同名の部屋には前の鍵で戻れない", async t => {
  const { post } = await local(t);
  const request = { ...player, code: "puff23", attempt: "a".repeat(48) };
  await post("create", { ...request, code: "PUFF01" }, 400);
  const a = await post("create", request);
  assert.equal(a.code, "PUFF23");
  assert.deepEqual(auth(await post("create", { ...request, code: a.code })), auth(a));
  await post("create", { ...request, code: "PUFF24" }, 400);
  await post("create", { ...request, code: undefined }, 400);
  const other = { ...player, code: a.code };
  assert.deepEqual(await post("create", other, 409), { error: "taken" });
  const b = await post("join", other);
  assert.equal((await post("state", auth(b))).side, 1);
  await post("leave", auth(a));
  const next = await post("create", other);
  assert.equal(next.code, a.code);
  await post("state", auth(a), 403);
  await post("leave", auth(b), 403);
  assert.equal((await post("state", auth(next))).side, 0);
});

test("実クライアントは混雑と連続した応答消失をまたいで、同じ席だけに再試行する", async t => {
  const { url, tick } = await local(t);
  const { openRoom } = await import("../../remake/js/versus/duel-room.js");
  const original = globalThis.fetch;
  globalThis.window = new EventTarget();
  globalThis.document = new EventTarget();
  let now = 0;
  t.mock.method(Date, "now", () => now);
  t.after(() => {
    globalThis.fetch = original;
    delete globalThis.window;
    delete globalThis.document;
  });
  for (const failure of ["busy", "network"]) {
    let first, calls = 0;
    globalThis.fetch = async (path, options) => {
      calls++;
      if (calls === 2 && failure === "busy") return Response.json({ error: "busy" }, { status: 429 });
      const response = await original(new URL(path, url), options);
      if (calls > 2) return response;
      assert.equal(response.status, 200);
      first ??= await response.json();
      throw new TypeError("connection reset");
    };
    await assert.rejects(openRoom("create", player), /network/);
    tick(240_000); now += 240_000;
    await assert.rejects(openRoom("create", player), new RegExp(failure));
    const wait = failure === "busy" ? 1000 : 90_000;
    tick(wait); now += wait;
    const client = await openRoom("create", player);
    client.dispose();
    assert.deepEqual(auth(client.state), auth(first), failure);
  }
});

test("作成・参加の未着応答は再読込後も同じ席へ戻り、成功後は再試行情報を消す", async t => {
  const { url } = await local(t);
  const original = globalThis.fetch;
  const storage = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
  } });
  globalThis.window = new EventTarget();
  globalThis.document = new EventTarget();
  t.after(() => {
    globalThis.fetch = original;
    delete globalThis.window;
    delete globalThis.document;
    if (previous) Object.defineProperty(globalThis, "sessionStorage", previous);
    else delete globalThis.sessionStorage;
  });
  // ページを作り直すごとにモジュール内の変数を捨て、このタブの保存内容だけ引き継ぐ。
  let page = 0;
  const reload = () => import(`../../remake/js/versus/duel-room.js?reload=${++page}`);
  let code;
  for (const action of ["create", "join"]) {
    storage.clear();
    const body = action === "create" ? { ...player, seat: "brass", bestOf: 3 }
      : { name: player.name, character: player.character, code };
    let first;
    globalThis.fetch = async (path, options) => {
      const reply = await original(new URL(path, url), options);
      if (first) return reply;
      first = await reply.json();
      assert.equal(reply.status, 200);
      // エラーの通知より先に再読み込みされても、選択を復元できる。
      assert.deepEqual((await reload()).pendingSelection(), body);
      throw new TypeError("connection reset");
    };
    await assert.rejects((await reload()).openRoom(action, body), /network/);
    const pendingKey = "suien_versus_open_v2";
    const pending = storage.get(pendingKey);
    assert.equal(JSON.parse(pending).build, ROOM_BUILD);
    storage.set(pendingKey, JSON.stringify({ ...JSON.parse(pending), build: "beef123" }));
    assert.equal((await reload()).pendingSelection(), null);
    storage.set(pendingKey, pending);
    const client = await reload();
    assert.deepEqual(client.pendingSelection(), body);
    assert.equal(client.pendingSelection(first.code === "ABCDEF" ? "BCDEFG" : "ABCDEF"), null);
    const room = await client.openRoom(action, body);
    room.dispose();
    assert.deepEqual(auth(room.state), auth(first));
    code = first.code;
    const next = await reload();
    assert.equal(next.pendingSelection(), null);
    assert.deepEqual(next.savedRoom(), { code, token: first.token });
    const key = "suien_versus_room_v2";
    const saved = JSON.parse(storage.get(key));
    assert.equal(saved.build, ROOM_BUILD);
    storage.set(key, JSON.stringify({ ...saved, build: "beef123" }));
    assert.equal((await reload()).savedRoom(), null);
  }
});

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
  await post("step", { ...a, step: "pull", grade: "SSS" });
  await post("submit", { ...a, entry: { ...entry, score: 999 } }, 400);
  await post("submit", { ...a, entry });
  await post("submit", { ...a, entry: failed });
  await post("step", { ...a, step: "pull", grade: "S" });
  const waiting = await post("state", b);
  assert.equal(waiting.side, 1);
  assert.equal(waiting.phase, "playing");
  assert.ok(waiting.players[0].submitted);
  assert.equal(waiting.players[0].grade, undefined);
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
  await post("step", { ...a, step: "pull", grade: "A" });
  const newer = await post("submit", { ...a, entry });
  assert.equal(newer.round, 2);
  assert.equal(newer.players[0].submitted, false);
  assert.equal((await post("leave", b)).round, 2);
  await post("ready", auth(next));
  await post("ready", auth(newer));
  tick(3000);
  assert.equal((await post("state", auth(next))).players[0].grade, undefined);
  await post("submit", { ...auth(next), entry: failed });
  const end = await post("submit", { ...auth(newer), entry });
  assert.equal(end.result.winner, 0);
  await post("leave", auth(end));
  assert.equal((await post("state", a, 410)).error, "expired");
});

test("暫定ランクは工程を巻き戻さず、離席や再入室をまたいで表示しない", async t => {
  const { post, pair, tick } = await local(t);
  const [a, b] = await pair();
  await post("ready", a);
  await post("ready", b);
  tick(3000);
  await post("step", { ...a, step: "mix" });
  const progress = async () => (await post("state", b)).players[0];
  assert.equal((await progress()).grade, undefined);
  for (const grade of ["D", "C", "B", "A", "S", "SS", "SSS", "B"]) {
    await post("step", { ...a, step: "heat", grade, score: 80, mix: entry.mix });
    const other = await progress();
    assert.equal(other.grade, grade);
    assert.ok(!("score" in other || "mix" in other));
  }
  for (const grade of ["SSSS", "", "free", ["A"], null, 80]) {
    await post("step", { ...a, step: "steam", grade }, 400);
  }
  await post("step", { ...a, step: "holes", grade: "D" });
  assert.equal((await progress()).step, "heat");
  assert.equal((await progress()).grade, "B");
  tick(15_000);
  assert.equal((await progress()).grade, undefined);
  await post("state", a);
  assert.equal((await progress()).grade, undefined);
  await post("step", { ...a, step: "heat", grade: "A" });
  assert.equal((await progress()).grade, "A");
  await post("state", { code: a.code, token: a.token, resume: true });
  assert.equal((await progress()).grade, undefined);
  await post("step", { ...a, step: "heat", grade: "B" });
  await post("step", { ...a, step: "timer" });
  assert.equal((await progress()).grade, undefined);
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
    await post("stamp", { ...a, id: "hello" });
    assert.deepEqual((await post("state", b)).stamp, { id: "hello", seq: 1, count: 1 });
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
    assert.equal(next.stamp, undefined);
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

test("二人のどちらかが持つ店だけを選べる。替えたら準備をやり直し、使い終えた店へは戻れない", async t => {
  const { post, tick } = await local(t);
  const create = { ...player, shop: "naru", bench: "123", stages: ["rio"], bestOf: 3, code: "PUFF23", attempt: "a".repeat(48) };
  for (const bench of [undefined, "121", "923", "1234", ["123"]]) await post("create", { ...create, bench }, 400);
  await post("create", { ...create, stages: ["naru"] }, 400);
  const host = await post("create", create);
  assert.deepEqual([host.bench, host.stages], ["123", ["rio"]]);
  const join = { ...player, code: host.code };
  // 更新前のゲームは登録の三人を見せるので、違う顔ぶれのまま対戦を始めない。
  assert.deepEqual(await post("join", join, 409), { error: "version" });
  const guest = await post("join", { ...join, stages: ["samechan"] });
  assert.deepEqual(guest.stages, ["rio", "samechan"]);
  let a = auth(host), b = auth(guest);
  const ready = async (seat, shop) => (await post("ready", { ...seat, shop })).players.map(p => p.ready);
  for (const shop of ["hiyori", "toString", undefined]) await post("stage", { ...b, shop }, 400);
  assert.equal((await post("stage", { ...b, shop: "samechan" })).shop, "samechan");
  // 店を替えた後でも、応答だけを失った作成者は元の席に戻れる。
  assert.deepEqual(auth(await post("create", create)), a);
  assert.deepEqual(await ready(b, "samechan"), [false, true]);
  const swapped = await post("stage", { ...a, shop: "rio" });
  assert.deepEqual(swapped.series.shops, ["rio"]);
  assert.ok(swapped.players.every(p => !p.ready));
  // 入れ違いに届いた、前の店への「準備完了」では始めない。
  assert.deepEqual(await ready(b, "samechan"), [false, false]);
  await ready(b, "rio");
  await ready(a, "rio");
  await post("stage", { ...a, shop: "samechan" }, 409);
  tick(3000);
  await post("submit", { ...a, entry });
  await post("submit", { ...b, entry: failed });
  await post("stage", { ...a, shop: "samechan" }, 409);
  await post("rematch", a);
  const next = await post("rematch", b);
  b = auth(next);
  assert.equal(next.phase, "lobby");
  await post("stage", { ...b, shop: "rio" }, 400);
  assert.deepEqual((await post("stage", { ...b, shop: "samechan" })).series, { wins: [1, 0], shops: ["rio", "samechan"], rounds: [{ winner: 0, votes: [3, 0] }] });
  // 更新前のゲームが作った部屋には、登録の三人のまま入る。
  const old = await post("create", player);
  const visitor = await post("join", { ...player, code: old.code, stages: ["rio"] });
  assert.ok(!("bench" in visitor) && !("stages" in visitor));
  await post("stage", { ...auth(visitor), shop: "naru" }, 409);
});

test("提供順や送信時の申告によらず、対戦開始時の席と配合で味を判定する", async t => {
  const { post, tick } = await local(t);
  async function play(cup) {
    const a = auth(await post("create", { ...player, character: "adam" }));
    const b = auth(await post("join", { ...player, character: "naru", code: a.code }));
    await post("ready", a);
    await post("ready", b);
    tick(3000);
    await post("submit", { ...b, entry: { ...cup, edge: 3 } }, 400);
    await post("submit", { ...b, entry: cup, character: "adam" });
    const end = await post("submit", { ...a, entry: cup, character: "naru" });
    assert.deepEqual(end.entries, [cup, cup]);
    assert.deepEqual((await post("state", b)).result, end.result);
    return end;
  }
  // チョコ単品は甘味だけなので、なるの得意とアダムの苦手で差がつく。
  const end = await play({ ...entry, mix: { chocolate: 12 } });
  assert.equal(end.result.winner, 1);
  assert.deepEqual(end.result.votes, Array(3).fill({ side: 1, reason: "味が好みに近い" }));
  // コーラは甘味と刺激が半分ずつ。得意・苦手の補正がどちらにも付かない。
  const draw = await play(entry);
  assert.equal(draw.result.winner, null);
  assert.deepEqual(draw.result.votes.map(v => v.side), [null, null, null]);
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

test("異なる配信版では入室・再試行・復帰・提出・退室できず、元の両席は同じ版で続けられる", async t => {
  const { post, tick } = await local(t);
  for (const build of [undefined, "", "invalid", 1234567]) {
    assert.deepEqual(await post("create", { ...player, build }, 409), { error: "version" });
  }
  const create = { ...player, build: "abc1234", attempt: "a".repeat(48) };
  const a = await post("create", create);
  const join = { ...create, code: a.code, attempt: "b".repeat(48) };
  const wrong = async (action, data) =>
    assert.deepEqual(await post(action, { ...data, build: "bac1234" }, 409), { error: "version" });
  await wrong("create", create);
  await wrong("join", join);
  const b = await post("join", join);
  assert.equal(b.build, create.build);
  await wrong("join", join);
  for (const action of ["state", "ready", "stage", "stamp", "step", "rematch", "leave"]) await wrong(action, auth(a));
  const send = (action, seat, extra) => post(action, { ...auth(seat), build: create.build, ...extra });
  assert.equal((await send("state", a)).players[0].ready, false);
  await send("ready", a); await send("ready", b); tick(3001);
  await wrong("submit", { ...auth(a), entry: failed });
  assert.equal((await send("state", b)).players[0].submitted, false);
  await send("submit", a, { entry });
  assert.equal((await send("submit", b, { entry: failed })).result.winner, 0);
});

test("APIは部屋一覧を返さず、意図しない送信元・形式・プロフィールを拒否", async t => {
  const { post, url } = await local(t);
  assert.deepEqual(await (await fetch(url + "status")).json(), { ok: true, rules: ROOM_RULES, bench: true });
  assert.deepEqual(await post("create", { ...player, rules: "old" }, 409), { error: "version" });
  assert.deepEqual(await post("create", { ...player, rules: undefined }, 409), { error: "version" });
  assert.equal((await fetch(url + "rooms")).status, 404);
  await post("create", player, 403, { Origin: "https://example.org" });
  await post("create", player, 415, { "Content-Type": "text/plain" });
  await post("create", { ...player, name: "x".repeat(5000) }, 413);
  for (const name of ["", "\u200b", "\u202eabc", "<b>", "あ".repeat(11)]) await post("create", { ...player, name }, 400);
  await post("create", { ...player, character: "toString" }, 400);
  await post("create", { ...player, shop: "dark_mecha" }, 400);
  assert.equal((await post("create", { ...player, shop: "dr_charcoal" })).shop, "dr_charcoal");
  await post("create", { ...player, name: "🧋".repeat(10) });
});

test("スタンプは定型6種だけ。相手には最新の一件を届け、次戦には持ち越さない", async t => {
  const { post, pair, tick } = await local(t);
  const [a, b] = await pair();
  const stamp = { ...a, id: "hello" };
  await post("stamp", stamp, 409);
  await post("ready", a);
  await post("ready", b);
  tick(3000);
  for (const id of ["自由文", "__proto__", ["hello"], 1, "smoke", "wait"]) await post("stamp", { ...a, id }, 400);
  const first = await post("stamp", { ...stamp, count: 90, seq: 100, at: 0 });
  assert.equal(first.stamp, undefined);
  assert.equal(first.sentStamp.count, 1);
  const read = async () => (await post("state", b)).stamp;
  assert.deepEqual(await read(), { id: "hello", seq: 1, count: 1 });
  tick(2000);
  assert.equal((await post("stamp", stamp)).sentStamp.count, 2);
  tick(2001);
  assert.equal((await post("stamp", stamp)).sentStamp.count, 1);
  for (const id of ["wow", "ready", "oops", "come"]) {
    assert.equal((await post("stamp", { ...a, id })).sentStamp.count, 1);
  }
  tick(4999);
  assert.deepEqual(await read(), { id: "come", seq: 7, count: 1 });
  tick(1);
  assert.equal(await read(), undefined);
  await post("submit", { ...a, entry });
  await post("submit", { ...b, entry: failed });
  await post("stamp", { ...b, id: "gg" });
  assert.deepEqual((await post("state", a)).stamp, { id: "gg", seq: 1, count: 1 });
  await post("rematch", a);
  await post("stamp", stamp, 409);
  await post("rematch", b);
  const stale = await post("stamp", stamp);
  assert.equal(stale.sentStamp, undefined);
  assert.equal(stale.stamp, undefined);
  assert.equal(await read(), undefined);
});

test("連打を1件にまとめる。表示は99まで、送信上限は席ごとに1秒10回", async t => {
  const { post, pair, tick } = await local(t);
  const [a, b] = await pair();
  await post("ready", a);
  await post("ready", b);
  tick(3000);
  const tap = { ...a, id: "come" };
  for (let i = 1; i <= 10; i++) assert.equal((await post("stamp", tap)).sentStamp.count, i);
  tick(999);
  assert.equal((await post("stamp", { ...a, id: "wow" }, 429)).error, "rate");
  const other = await post("stamp", { ...b, id: "wow" });
  assert.equal(other.sentStamp.count, 1);
  assert.deepEqual(other.stamp, { id: "come", seq: 10, count: 10 });
  tick(1);
  assert.equal((await post("stamp", tap)).sentStamp.count, 11);
  for (let i = 12; i <= 100; i++) {
    tick(100);
    await post("stamp", tap);
  }
  assert.deepEqual((await post("state", b)).stamp, { id: "come", seq: 100, count: 99 });
});

test("再戦の成立直後に前の画面から退室でき、次戦で準備済みの席は閉じない", async t => {
  const { openRoom } = await import("../../remake/js/versus/duel-room.js");
  const { url, post, pair, tick } = await local(t);
  const original = globalThis.fetch;
  globalThis.window = new EventTarget();
  globalThis.document = new EventTarget();
  t.after(() => {
    globalThis.fetch = original;
    delete globalThis.window;
    delete globalThis.document;
  });
  for (const legacy of [false, true]) {
    for (const ready of [false, true]) {
      const [a, b] = await pair();
      await post("ready", a);
      await post("ready", b);
      tick(3000);
      await post("submit", { ...a, entry });
      await post("submit", { ...b, entry });
      const leaves = [];
      globalThis.fetch = async (path, options) => {
        if (path === "/api/versus/leave") {
          const data = JSON.parse(options.body);
          leaves.push(data.round);
          // 既存の対戦APIは再戦直後の目印を読まず、古い番号には現在の状態を返す。
          if (legacy) delete data.afterRematch;
          options = { ...options, body: JSON.stringify(data) };
        }
        const response = await original(new URL(path, url), options);
        if (path === "/api/versus/rematch") {
          // 1Pへの応答がまだ届かないうちに2Pが承諾する。
          const next = await post("rematch", b);
          assert.equal(next.round, 2);
          if (ready) await post("ready", { ...a, round: next.round });
        }
        return response;
      };
      const room = await openRoom("state", a);
      try {
        await room.send("rematch");
        assert.equal(room.state.round, 1);
        await room.close();
      } finally { room.dispose(); }
      assert.deepEqual(leaves, legacy && !ready ? [1, 2] : [1]);
      if (ready) {
        assert.equal((await post("state", b)).players[0].ready, true);
      } else {
        await post("state", b, 410);
        assert.equal((await post("create", { ...player, code: a.code })).code, a.code);
      }
    }
  }
});

test("合言葉対戦は1パート先で待ち、相手の到達・提供・退室で待機が終わる", { timeout: 5000 }, async t => {
  const { openRoom } = await import("../../remake/js/versus/duel-room.js");
  const { url, post, pair, tick } = await local(t);
  const original = globalThis.fetch;
  globalThis.window = new EventTarget();
  globalThis.document = new EventTarget();
  const clients = [];
  t.after(() => {
    for (const client of clients) client.dispose();
    delete globalThis.window;
    delete globalThis.document;
  });
  let offline = false;
  t.mock.method(globalThis, "fetch", (path, options) => {
    if (offline && path.startsWith("/")) throw new Error("offline");
    return original(new URL(path, url), options);
  });
  async function start() {
    const [a, b] = await pair();
    await post("ready", a);
    await post("ready", b);
    tick(3000);
    const room = await openRoom("state", a);
    clients.push(room);
    return { room, b };
  }
  const { room, b } = await start();
  for (const part of ["water", "mix", "pack", "holes", "heat", "timer", "steam"]) {
    // 相手はまだ一つ前。待つ側が終えた工程は描画を挟まなくても相手に届く。
    let released = false, waiting = false;
    const gate = room.waitForOpponent(part, () => { waiting = true; }).then(() => { released = true; });
    await room.send("state");
    assert.equal((await post("state", b)).players[0].step, part);
    assert.ok(waiting && !released, part);
    await post("step", { ...b, step: part });
    if (part === "mix") {
      offline = true;
      await assert.rejects(room.send("state"), /network/);
      assert.equal(released, false);
      offline = false;
    }
    await room.send("state");
    await gate;
    await room.waitForOpponent(part, () => assert.fail("同じ工程なら次へ進める"));
  }
  const submitted = await start();
  const last = submitted.room.waitForOpponent("water", () => {});
  await post("submit", { ...submitted.b, entry });
  await submitted.room.send("state");
  await last;

  const ended = await start();
  const pending = ended.room.waitForOpponent("water", () => {});
  await post("leave", ended.b);
  await assert.rejects(ended.room.send("state"), /expired/);
  await pending;
  assert.equal(ended.room.ended.reason, "expired");

  const leaving = await start();
  const stopped = leaving.room.waitForOpponent("water", () => {});
  leaving.room.requestLeave();
  await stopped;
  assert.equal(leaving.room.ended.reason, "left");
  await leaving.room.close();
  await post("state", leaving.b, 410);
});

test("実クライアントは連打数を一度だけ表示し、ミュート・切断中の回数を含めず、非表示中は復帰時に受け取る", async t => {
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
  const listen = (id, count) => received.push([id, count]);
  client.onStamp(listen);
  const poll = () => client.send("state");
  await poll();
  assert.deepEqual(received, []);
  assert.deepEqual(await client.stamp("come"), { seq: 1, count: 1 });
  assert.deepEqual(await client.stamp("come"), { seq: 2, count: 2 });
  assert.deepEqual((await post("state", a)).stamp, { id: "come", seq: 2, count: 2 });
  const tap = id => post("stamp", { ...a, id });
  await tap("hello");
  await poll();
  await tap("hello");
  await tap("hello");
  await poll();
  await poll();
  assert.deepEqual(received, [["hello", 1], ["hello", 3]]);
  client.onStamp(null);
  await tap("wow");
  await tap("wow");
  await poll();
  await tap("wow"); // ミュート解除直前、まだ受け取っていない分も既読にする。
  client.onStamp(listen);
  await poll();
  assert.equal(received.length, 2);
  await tap("wow");
  await poll();
  assert.deepEqual(received, [["hello", 1], ["hello", 3], ["wow", 1]]);
  tick(3000);
  await tap("ready");
  await tap("ready");
  offline = true;
  await assert.rejects(poll(), /network/);
  offline = false;
  await poll();
  await poll();
  await tap("ready");
  await poll();
  assert.deepEqual(received.at(-1), ["ready", 1]);
  tick(3000);
  // 非表示中に送られたスタンプは既読にせず、表示に戻った取得で最新1件を受け取る。
  onResponse = async () => {
    document.hidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    await tap("oops");
    await tap("oops");
    document.hidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
  };
  await poll();
  onResponse = null;
  await poll();
  await poll();
  assert.equal(received.length, 5);
  await tap("oops");
  await poll();
  tick(3000);
  await tap("gg");
  await poll();
  assert.deepEqual(received.slice(3), [["ready", 1], ["oops", 2], ["oops", 3], ["gg", 1]]);
  // 背景タブで取得しても既読にせず、表示に戻った直後の取得で受け取る。
  document.hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  await tap("wow");
  await poll();
  assert.equal(received.length, 7);
  document.hidden = false;
  document.dispatchEvent(new Event("visibilitychange"));
  await poll();
  await poll();
  assert.deepEqual(received.at(-1), ["wow", 1]);
  assert.equal(received.length, 8);

  const other = async () => (await post("state", a)).players[1];
  client.step("holes", "D");
  client.step("holes", "C");
  client.step("holes", "B");
  await poll();
  assert.equal((await other()).grade, "D");
  window.dispatchEvent(new Event("online"));
  await poll();
  assert.equal((await other()).grade, "B");
  offline = true;
  client.step("heat", "A");
  await assert.rejects(poll(), /network/);
  offline = false;
  window.dispatchEvent(new Event("online"));
  await poll();
  assert.equal((await other()).step, "heat");
  assert.equal((await other()).grade, "A");
});

test("別々のリクエストで同時に作成・提供・再戦しても同じ席と一本分の勝敗を保つ", async t => {
  const { DatabaseSync } = await import("node:sqlite");
  const { existsSync, readFileSync } = await import("node:fs");
  const { execFileSync } = await import("node:child_process");
  const { actStored } = await import("./room-store.mjs");
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  // quick CI の sparse checkout では SQL が未展開なので、同じコミットから読む。
  const migration = new URL("./0000_rooms.sql", import.meta.url);
  sql.exec(existsSync(migration) ? readFileSync(migration, "utf8")
    : execFileSync("git", ["show", "HEAD:tools/versus-room/0000_rooms.sql"], { encoding: "utf8" }));
  // 問い合わせごとの await で読み取りと書き込みを交差させ、競合した操作を再実行する。
  const db = {
    prepare(query) {
      const statement = sql.prepare(query);
      return {
        bind(...params) {
          return {
            async first() { return statement.get(...params) ?? null; },
            async run() { return { meta: statement.run(...params) }; },
          };
        },
      };
    },
  };
  let now = 10_000;
  const call = (action, data) => actStored(db, action, { build: "123abcd", ...data }, now);
  // まだ誰も取得していない合言葉を別々の人が同時に指定しても、作成できるのは一人。
  const custom = { ...player, code: "PUFF23" };
  const rivals = ["c", "d"].map(id => ({ ...custom, attempt: id.repeat(48) }));
  const claims = await Promise.allSettled(rivals.map(data => call("create", data)));
  const winners = claims.filter(r => r.status === "fulfilled");
  assert.equal(winners.length, 1);
  const owner = winners[0].value;
  assert.equal(owner.build, "123abcd");
  for (const [action, body] of [["create", rivals[claims.indexOf(winners[0])]], ["join", { ...player, code: owner.code }],
    ["state", auth(owner)], ["ready", auth(owner)], ["submit", { ...auth(owner), entry }], ["leave", auth(owner)]]) {
    await assert.rejects(call(action, { ...body, build: "abcdef0" }), { status: 409, message: "version" });
  }
  const conflict = claims.find(r => r.status === "rejected").reason;
  assert.equal(conflict.status, 409);
  assert.equal(conflict.message, "taken");
  assert.deepEqual(auth(await call("create", rivals[claims.indexOf(winners[0])])), auth(owner));
  await assert.rejects(call("create", custom), { status: 409, message: "taken" });
  assert.equal((await call("state", auth(owner))).players[1], null);
  await call("leave", auth(owner));
  const request = { ...player, shop: "hiyori", seat: "bun", bench: "405", stages: ["hiyori"], bestOf: 3, attempt: "a".repeat(48) };
  const [a, retry] = await Promise.all([call("create", request), call("create", request)]);
  assert.deepEqual(auth(a), auth(retry));
  const b = await call("join", { ...player, code: a.code, stages: ["rio"], attempt: "b".repeat(48) });
  assert.deepEqual([b.shop, b.seat, b.bench, b.stages], ["hiyori", "bun", "405", ["rio", "hiyori"]]);
  const both = action => Promise.all([a, b].map(seat => call(action, auth(seat))));
  await both("ready");
  now += 3_001;
  await Promise.all([call("submit", { ...auth(a), entry }), call("submit", { ...auth(b), entry: failed })]);
  const [left, right] = await both("state");
  assert.deepEqual(left.result, right.result);
  assert.match(left.receipt, /^[a-f0-9]{32}$/);
  assert.equal(left.receipt, right.receipt);
  assert.equal((await call("submit", { ...auth(a), entry })).receipt, left.receipt);
  assert.deepEqual(left.series.wins, [1, 0]);
  await both("rematch");
  const next = await call("state", auth(a));
  assert.equal(next.round, 2);
  assert.equal(next.phase, "lobby");
  assert.equal(next.receipt, undefined);
  assert.deepEqual(next.series.wins, [1, 0]);
  now += 300_000;
  await assert.rejects(call("state", auth(next)), { status: 410 });
  assert.equal(sql.prepare("SELECT count(*) AS n FROM vs_rooms").get().n, 0);
});
