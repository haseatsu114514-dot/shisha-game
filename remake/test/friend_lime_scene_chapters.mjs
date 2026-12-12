// #2022: 第3〜5章（場面カード式）でも、友人になった相手のたまのLIME（雑談のみ）が届く。
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.document ||= { addEventListener() {}, querySelector() { return null; }, createElement() { return { style: {}, classList: { add() {} } }; } };
globalThis.window ||= globalThis;
const storage = new Map();
globalThis.localStorage ||= { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) };
const core = await import("../js/core/state.js");
const { DB } = await import("../js/core/data.js");
const bonds = await import("../js/daily/bonds.js");

DB.friends = JSON.parse(fs.readFileSync(new URL("../data/friends.json", import.meta.url), "utf8"));
DB.casualLime = JSON.parse(fs.readFileSync(new URL("../data/casual_lime.json", import.meta.url), "utf8"));
const casual = await import("../js/daily/casual-lime.js");
const entry = await import("../js/chapters/friend-entry.js");
const s = core.newGame();
Object.assign(s, { chapter: 3, phase: "chapter3", day: 40 });
s.finales = { naru: { route: "friend", day: 30 } };
s.contacts = [...(s.contacts || []), "naru"];
s.flags._lime_contact_naru = true;

assert.deepEqual(bonds.friendMessages(), [], "日常の朝の端末（第1・2章）用の呼び出しでは第3章に出さない");
const due = bonds.friendMessages({ sceneChapter: true });
assert.ok(due.length >= 1, "第3章の場面カードから友人LIMEが届く");
assert.ok(due.every(m => m.type === "chat" && m.friend), "場面カードではお誘いを出さない");
assert.equal(due[0].sender, "naru");
assert.deepEqual(bonds.friendMessages({ sceneChapter: true, tournamentDay: true }), []);

// 届いた直後は間隔（globalGapDays）を空ける。
s.inbox = [{ id: due[0].id, originId: due[0].id, day: s.day, read: true, msg: due[0] }];
assert.deepEqual(bonds.friendMessages({ sceneChapter: true }), []);
s.day += 5;
assert.ok(bonds.friendMessages({ sceneChapter: true }).length >= 1);

for (const chapter of [4, 5]) { s.chapter = chapter; assert.ok(bonds.friendMessages({ sceneChapter: true }).length >= 1, `第${chapter}章`); }
// #2033: 第5章の自由行動は日常ループ（runDaily）。店を再開したなるからも雑談・一服が届く。
{
  const savedPhase = s.phase, savedInbox = s.inbox;
  s.chapter = 5; s.phase = "daily"; s.flags._ch2_night_11_done = true;
  s.inbox = [{ id: "_friend_chat_naru_d35", day: s.day - 10, read: true, msg: { sender: "naru", type: "chat", friend: true } }];
  const daily = bonds.friendMessages();
  assert.deepEqual(daily.map(m => m.type), ["invitation", "chat"]);
  assert.equal(daily[0].accept_text, "行くよ");
  assert.equal(daily[1].replies[0].text, "行ってみるよ");
  s.flags._ch2_region = "tokyo";
  assert.deepEqual(bonds.friendMessages().map(m => m.type), ["chat"], "滞在先にいない友人とは雑談だけ");
  delete s.flags._ch2_region;
  delete s.flags._ch2_night_11_done;
  s.phase = savedPhase; s.inbox = savedInbox;
}
{
  const value = core.newGame();
  Object.assign(value, { chapter: 5, phase: "daily", day: 50, contacts: ["sumi"],
    finales: { sumi: { route: "friend", day: 30 } } });
  const topics = DB.friends.friends.sumi.chats;
  assert.equal(topics.length, 6);
  for (let i = 0; i <= topics.length; i++) {
    const candidates = bonds.friendMessages();
    assert.deepEqual(candidates.map(m => m.type), i === 0 ? ["chat"] : ["invitation", "chat"]);
    const message = candidates.find(m => m.type === "chat");
    assert.deepEqual(message.messages, topics[i % topics.length].m);
    value.inbox.push({ id: message.id, day: value.day, read: true, msg: message });
    value.day += 5;
  }
  core.setState(s);
}
s.chapter = 2; s.phase = "chapter2";
assert.deepEqual(bonds.friendMessages({ sceneChapter: true }), [], "第1・2章は従来の朝の端末だけ");

// #2035: 入口・章の型・旧セーブのfallbackと、日常の朝に先約がない時だけ誘う条件。
for (const chapter of [1, 2, 3, 4, 5, 6, "1", "3", undefined, null, 0, false, NaN]) {
  for (const sceneChapter of [false, true]) for (const phase of ["daily", "chapter3"])
    for (const tournamentDay of [false, true]) for (const pending of [false, true]) {
      Object.assign(s, { chapter, phase, day: 50, pendingInvite: pending ? { event: "other" } : null,
        inbox: [{ id: "_friend_chat_naru_d30", day: 30, read: true,
          msg: { sender: "naru", type: "chat", friend: true } }] });
      const before = JSON.stringify(s);
      const open = !tournamentDay && (sceneChapter ? [3, 4, 5].includes(chapter)
        : phase === "daily" && [1, 2, 5].includes(chapter || 1));
      const expected = !open ? [] : !sceneChapter && !pending ? ["invitation", "chat"] : ["chat"];
      assert.deepEqual(bonds.friendMessages({ sceneChapter, tournamentDay }).map(m => m.type), expected,
        `chapter=${String(chapter)}, scene=${sceneChapter}, phase=${phase}, tournament=${tournamentDay}, pending=${pending}`);
      assert.equal(JSON.stringify(s), before, "候補の照会で保存状態を変えない");
    }
}

// 締めくくりの贈り物に触れるのは所持時だけ。こちらから誘う時も、会える街と読了済みの回数は同じ。
{
  const places = {
    home: ["sumi", "naru", "adam", "tsumugi", "minto", "rio", "hiyori", "samechan"],
    widehanga: ["kumicho", "kuraudo", "ageha"],
    tokyo: ["mashiro", "ayatori", "steve", "volk"],
    dubai: ["da_silva"],
  };
  const setup = (ids) => {
    const value = core.newGame();
    Object.assign(value, { chapter: 5, phase: "daily", day: 72, contacts: ids,
      finales: Object.fromEntries(ids.map(id => [id, { day: 70, route: "friend" }])) });
    for (const id of ids) value.owned.push(bonds.BOND_FINALES[id].gift);
    return value;
  };
  const record = (value, msg) => value.inbox.push({ id: msg.id, day: value.day, read: true, done: true, msg });
  for (const [region, ids] of Object.entries(places)) for (const id of ids) {
    const value = setup([id]);
    const data = DB.friends.friends[id];
    assert.equal(bonds.friendHangoutRegion(id), region);
    assert.equal(data.hangouts.length, 4);
    assert.ok(data.invite.confirm && data.place && data.bg, id);
    assert.deepEqual(bonds.friendMessages(), [], "締めくくりの直後には出さない");
    value.day++;
    const [intro] = bonds.friendMessages();
    assert.ok(intro.friendIntro && !intro.replies, id);
    assert.deepEqual(intro.messages, [data.greeting]);
    record(value, intro);
    value.day += 3;
    assert.deepEqual(bonds.friendMessages(), []);
    value.day++;
    for (const here of Object.keys(places)) {
      value.flags._ch2_region = here;
      const reachable = here === region || [here, region].every(place => ["home", "widehanga"].includes(place));
      const [m] = bonds.friendMessages();
      assert.equal(m.type, reachable ? "invitation" : "chat", id + " in " + here);
      assert.equal(bonds.friendHangoutAvailable(id), reachable);
      assert.deepEqual(bonds.friendInvite(id), reachable ? m : null);
    }
    value.flags._ch2_region = region;
    const invite = bonds.friendInvite(id);
    assert.equal(invite.accept_event, "friend_" + id);
    record(value, invite);
    Object.assign(value.inbox.at(-1), { result: "expired", read: false });
    value.day += 4;
    assert.equal(bonds.friendMessages()[0]?.type, "chat", "誘いの期限切れが未読のまま残っても再開する");
    assert.deepEqual(bonds.friendInvite(id).messages, invite.messages, "期限切れの一服は未読のまま");
    if (id === "steve") {
      Object.assign(value.inbox.at(-1), { result: "accepted", read: true, completed: true });
      value.friendHangouts[id] = 1;
      assert.deepEqual(bonds.friendMessages()[0].messages, [data.hangouts[0].followup]);
    }
    value.contacts = [];
    assert.equal(bonds.friendInvite(id), null);
  }
  for (const id of ["sheikh", "master_hookah", "noor"]) {
    setup([id]);
    assert.equal(bonds.friendInvite(id), null, id);
  }

  // 旧保存で第5章に初めて締めくくり、当時の恋愛選択肢に答えた二人。長く経っていても最初の雑談だけで友情を確認する。
  for (const id of ["tsumugi", "minto"]) {
    const value = setup([id]);
    value.day = 90;
    value.finales[id] = { day: 70, chapter: 5, route: "romance" };
    value.romanceChoices["bond_q2_" + id] = { char: id, day: 70, value: 1 };
    value.owned = [];
    const before = JSON.stringify(value);
    const [first] = bonds.friendMessages();
    assert.equal(JSON.stringify(value), before, "以前の回答・締めくくりを上書きしない");
    assert.ok(first.friendNote && !first.replies);
    assert.match(first.messages[0], /友達/);
    assert.match(first.messages[0], id === "tsumugi" ? /絵がない日/ : /素で話せる/);
    value.finales[id].chapter = 2;
    assert.deepEqual(bonds.friendMessages(), [], "告白を持ち越した人には出ない");
    value.finales[id].chapter = 5;
    value.lovers = [id];
    assert.deepEqual(bonds.friendMessages(), [], "恋人には出ない");
    value.lovers = [];
    value.flags["_friend_" + id] = true;
    assert.deepEqual(bonds.friendMessages()[0].messages, DB.friends.friends[id].chats[0].m, "友達のままと伝えた人は通常どおり");
    delete value.flags["_friend_" + id];
    record(value, first);
    value.day += 4;
    const [invite, next] = bonds.friendMessages();
    assert.equal(invite.type, "invitation");
    assert.deepEqual(next.messages, DB.friends.friends[id].chats[0].m, "次回以降は通常の雑談");
  }

  // 卓・ライブ・FESTAは実際に一緒に参加した時だけ触れる。別の相手の卓や未使用のチケットでは出ない。
  for (const id of ["adam", "kuraudo", "da_silva"]) {
    const value = setup([id]);
    value.flags._ch2_region = bonds.friendHangoutRegion(id);
    value.trpg = { cleared: { game: { participants: ["hajime", "sumi"] } } };
    value.flags._ch2_kuraudo_ticket = true;
    const data = DB.friends.friends[id];
    assert.deepEqual(bonds.friendInvite(id).messages, data.invite.messages);
    value.trpg.cleared.game.participants.push("adam");
    value.flags._talk_seen_ch3_prep_kuraudo_live = true;
    value.flags._ch4 = { read: { ch4_festa: true } };
    assert.deepEqual(bonds.friendInvite(id).messages, data.hangouts[0].memory.invite);
  }
  // 未読の一服を優先。直前に断った人は、先に他の人の番にする。
  const ids = ["sumi", "naru", "adam"];
  const value = setup(ids);
  value.friendHangouts.sumi = 4;
  value.day = 75;
  record(value, bonds.friendInvite("naru"));
  value.day = 80;
  for (const id of ids) record(value, { id: "_friend_chat_" + id, sender: id, type: "chat" });
  value.day = 94;
  assert.deepEqual(bonds.friendMessages().filter(m => m.type === "invitation").map(m => m.sender), ["adam", "sumi", "naru"]);
  core.setState(s);
}

// LM07: 友人のLIMEが無い時は、♥3以上で締めくくり前の知り合いの雑談が第3〜5章でも届く（読むだけ・一度ずつ・離れた場所からの文面が続く）
{
  const t = core.newGame();
  Object.assign(t, { chapter: 3, phase: "chapter3", day: 40, contacts: ["adam", "kumicho", "mashiro"], met: { adam: true, kumicho: true, mashiro: true }, flags: {}, levels: {} });
  t.affinity = { adam: 40, kumicho: 40, mashiro: 40 }; // ♥3以上
  assert.deepEqual(casual.casualMessages(), [], "朝の端末用の呼び出しでは第3章に出さない");
  const first = entry.pendingFriendLime({ exclude: ["mashiro"] });
  assert.equal(first.length, 1, "友人が居なくても知り合いの雑談が1通届く");
  assert.ok(first[0].casual && first[0].type === "chat" && !first[0].replies?.length, "読むだけ");
  assert.equal(entry.pendingFriendLime({ exclude: ["adam", "kumicho"] }).length, 0, "同行者・会えている相手は送ってこない");
  t.inbox.push({ id: first[0].id, day: t.day, msg: first[0], read: false, done: false });
  assert(!entry.pendingFriendLime().some(message => message.id === first[0].id), "配信済みの未読は再配信しない");
  t.inbox.pop();
  const sender = first[0].sender;
  const seen = [];
  for (let i = 0; i < 6; i++) {
    const [m] = entry.pendingFriendLime({ exclude: ["mashiro"] }); // ましろの近況（第4章）は下の #2025 で見る
    if (!m || m.sender !== sender) { t.day += 7; if (!m) continue; }
    const mm = m || {};
    seen.push(mm.id);
    t.inbox.push({ id: mm.id, originId: mm.id, day: t.day, chapter: t.chapter, read: true, done: true, msg: mm, log: [] });
    t.limeRead.push(mm.id);
    t.day += 7;
    t.chapter = 3 + (i % 3);
  }
  assert.equal(new Set(seen).size, seen.length, "同じ雑談は二度届かない");
  const ofAdam = seen.filter(id => id.startsWith("_casual_adam_"));
  assert.ok(ofAdam.length >= 3, `第1・2章の分(2)を使い切ったあと、離れた場所からの雑談(later)が続く: ${seen}`);
}

// #2025: 第3〜4章のヒロインの近況（読むだけ）。ひより・サメちゃんは第3・4章、
// 東京で一緒に働くましろは第4章だけ。凛想は LM07 の later で既に届く。恋人には届かない。
{
  const people = DB.casualLime.people;
  for (const id of ["hiyori", "samechan", "mashiro", "rio"]) {
    assert.equal(people[id].chats.length + people[id].later.length, 6, `${id}: 雑談は合計6本`);
  }
  assert.deepEqual(people.mashiro.chapters, [4], "ましろは東京で会えている第3章には送ってこない");
  const ids = ["hiyori", "samechan", "mashiro"];
  const make = chapter => {
    const u = core.newGame();
    Object.assign(u, { chapter, phase: `chapter${chapter}`, day: 60, contacts: [...ids], flags: {}, levels: {},
      met: Object.fromEntries(ids.map(id => [id, true])) });
    u.affinity = Object.fromEntries(ids.map(id => [id, 40]));
    return u;
  };
  const drain = () => {
    const got = [];
    for (let i = 0; i < 20; i++) {
      const [m] = casual.casualMessages({ sceneChapter: true });
      if (m) {
        assert.ok(m.casual && m.type === "chat" && !m.replies?.length, `${m.id}: 読むだけ`);
        got.push(m);
        core.state.inbox.push({ id: m.id, originId: m.id, day: core.state.day, chapter: core.state.chapter, read: true, done: true, msg: m, log: [] });
        core.state.limeRead.push(m.id);
      }
      core.state.day += 7;
    }
    return got;
  };
  make(3);
  const ch3 = drain();
  assert.deepEqual([...new Set(ch3.map(m => m.sender))].sort(), ["hiyori", "samechan"], `第3章: ${ch3.map(m => m.id)}`);
  assert.equal(ch3.length, 12, "ひより・サメちゃんの近況が各6本ずつ一度だけ");
  make(4);
  const ch4 = drain();
  assert.deepEqual([...new Set(ch4.map(m => m.sender))].sort(), ids.slice().sort(), `第4章: ${ch4.map(m => m.id)}`);
  for (const id of ids) assert.equal(ch4.filter(m => m.sender === id).length, 6);
  const lover = make(4);
  lover.lovers = ["hiyori"];
  assert.ok(!drain().some(m => m.sender === "hiyori"), "恋人には恋人のLIMEが届くので近況の雑談は来ない");
}

// 本番の朝の抽選を通す。以前から友人が8人いる第5章でも、断った相手だけが何度も誘わない。
{
  const data = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
  DB.lime = [];
  DB.limeTemplates = data("../../data/lime_messages.json").templates;
  DB.lover = data("../data/lover.json");
  DB.manifest = { limeMedia: data("../data/lime_media.json") };
  for (const c of data("../../data/characters.json")) DB.characters[c.id] = c;
  const phone = await import("../js/daily/phone.js");
  const ids = ["sumi", "adam", "tsumugi", "minto", "rio", "kumicho", "kuraudo", "ageha"];
  const value = core.newGame();
  Object.assign(value, { chapter: 5, phase: "daily", contacts: ids });
  Object.assign(value.flags, { _ch2_region: "home", _minto_identity_revealed: true, _ch5: { startDay: 66, stage: 2, part: "free" } });
  for (const id of ids) {
    value.met[id] = true;
    value.affinity[id] = 80;
    value.owned.push(bonds.BOND_FINALES[id].gift);
    value.finales[id] = { route: "friend", chapter: 2, day: 25 };
    value.inbox.push({ id: "previous_" + id, day: 60, read: true, done: true, msg: { sender: id, type: "chat" } });
  }
  const delivered = [], invited = [];
  for (let day = 70; day < 100; day++) {
    Object.assign(value, { day, slot: 0, lastBaitoDay: day });
    const before = value.inbox.length;
    phone.deliverMorning({ fixedNight: () => false });
    for (const item of value.inbox.slice(before)) {
      Object.assign(item, { read: true, done: true, replyState: "replied" });
      value.limeRead.push(item.id);
      if (!item.msg.friend) continue;
      if (delivered.length) assert.ok(day - delivered.at(-1) >= 2);
      delivered.push(day);
      if (item.msg.type === "invitation") {
        item.result = "declined";
        if (invited.length) assert.ok(day - invited.at(-1).day >= 6);
        invited.push({ day, id: item.msg.sender });
      }
    }
  }
  assert.ok(invited.length >= 4 && invited.length <= 5, JSON.stringify(invited));
  assert.equal(new Set(invited.map(m => m.id)).size, invited.length);
  core.setState(s);
}

const src = file => fs.readFileSync(new URL(`../js/chapters/${file}`, import.meta.url), "utf8");
for (const file of ["ch3.js", "ch4.js"]) assert.match(src(file), /readFriendLime/, `${file} に入口が無い`);
// 第5章は日常ループの朝の端末から届く（場面カードの入口は無い）。
assert.match(src("ch5-daily.js"), /runDaily\(/, "ch5-daily.js が日常ループに乗っていない");
console.log("friend_lime_scene_chapters: ok");

