import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

// The scenes a full session adds between the old ones: two questions after the first roll, a twist after the guess.
function interviewDone(s) {
  if (s.snapshot().phase !== "interview") return;
  for (const topic of s.scenario.interview.topics.slice(0, s.scenario.interview.picks || 2)) s.ask(topic.id);
  s.endInterview();
}
function twistDone(s) {
  if (s.snapshot().phase !== "twist") return;
  for (const field of s.flow.twist) s.plan(field, s.scenario.options[field][0].id);
  s.beginCheck("twist"); s.settleCheck();
}


const json = async path => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
const module = async path => import(new URL(path, import.meta.url).href);
const rules = await module("../js/trpg/campaign.js");
const { scheduleChapterTwoTrpgNight } = await module("../js/chapters/ch2-progress.js");
const { CH2_NIGHTS } = await module("../js/chapters/ch2-story-data.js");
const { TrpgSession, trpgExperience } = await module("../js/trpg/session.js");
const catalog = await json("../../data/trpg_catalog.json");
const club = await json("../../data/dialogue/trpg_club.json");
const ordinary = await json("../../data/dialogue/trpg_ordinary.json");
const shark = await json("../../data/dialogue/trpg_shark.json");
const regulars = [await json("../../data/dialogue/trpg_regular_harbor.json"),
  await json("../../data/dialogue/trpg_regular_mail.json")];
function state() {
  return { chapter: 2, phase: "daily", day: 3, slot: 1, money: 3000, lovers: [], affinity: {}, met: {}, flags: {},
    trpg: { ...rules.emptyTrpgProgress(), shifts: [] } };
}
function friends(s, ids = catalog.participants.map(p => p.id)) {
  rules.foundTrpgClub(s, catalog);
  for (const id of ids) { s.met[id] = true; s.flags[`_trpg_topic_${id}`] = true; s.affinity[id] = 66; rules.joinTrpgClub(s, catalog, id); }
  return s;
}
function own(s, id) { rules.syncTrpgStock(s, catalog); assert(rules.buyTrpgBook(s, catalog, id)); return s; }
function finish(scenario, options = {}, secondClue = null) {
  const session = new TrpgSession(scenario, { seed: 2, ...options });
  session.start(); session.beginCheck("listen"); session.settleCheck(); interviewDone(session);
  for (const [i, spot] of scenario.spots.slice(0, 3).entries()) {
    if (i === 1 && secondClue) secondClue(session);
    else session.inspect(spot.id);
  }
  session.interpret(scenario.hypotheses[0].id); twistDone(session);
  for (const phase of ["prepare", "serve"]) {
    for (const field of session.flow[phase]) session.plan(field, scenario.options[field][0].id);
    session.beginCheck(phase); session.settleCheck();
  }
  return session.result();
}

test("zero-member tables with Sai and his regulars finish and save both stories", () => {
  const s = state();
  assert(rules.foundTrpgClub(s, catalog));
  assert.deepEqual(s.trpg.club.members, {});
  assert(rules.syncTrpgStock(s, catalog));
  for (const story of regulars) {
    assert(rules.buyTrpgBook(s, catalog, story.id));
    const cast = rules.castTrpgTable(s, catalog, story);
    assert(cast.ok, cast.reason);
    assert.deepEqual(new Set(cast.participants), new Set(["sai", "hajime", "regulara", "regularb"]));
    const table = rules.materializeTrpgCast(story, cast.assignments);
    const ticket = { ...cast, chapter: s.chapter, day: s.day, slot: s.slot };
    const result = finish(table);
    assert(rules.completeTrpgTable(s, catalog, story, ticket, result));
    assert.equal(s.trpg.cleared[story.id].gm, story.cast.find(c => c.part === "GM").id);
    s.slot = 1; s.day++;
  }
  assert.deepEqual(s.trpg.club.members, {});
});

test("the shelf has one story per member, two generic books and Sai's finale", () => {
  assert.equal(catalog.scenarios.length, 9);
  const members = catalog.scenarios.filter(b => b.member);
  assert.deepEqual(members.map(b => b.member).sort(), catalog.participants.map(p => p.id).sort());
  assert.deepEqual(catalog.scenarios.filter(b => !b.stockRequires.length && !b.finale).map(b => b.id), regulars.map(s => s.id));
  const finale = catalog.scenarios.filter(b => b.finale);
  assert.equal(finale.length, 1);
  assert.deepEqual(finale[0].clearRequires.slice().sort(), members.map(b => b.id).sort());
});

test("a finished table of the replaced leaf-mail book still counts for the finale (TSG38)", () => {
  const finale = catalog.scenarios.find(b => b.finale);
  assert(finale.clearRequires.includes("thorn-princess") && !finale.clearRequires.includes("leaf-mail"));
  assert(catalog.retiredScenarios.includes("leaf-mail"));
  const s = friends(state());
  for (const id of finale.clearRequires.filter(id => id !== "thorn-princess")) s.trpg.cleared[id] = { ending: "memory" };
  assert.equal(rules.trpgBookProgress(s, finale).ok, false);
  s.trpg.cleared["leaf-mail"] = { ending: "lamp" };
  assert(rules.trpgBookProgress(s, finale).ok);
  // 引退した本の記録も部の点に数える
  assert(rules.clubRecord(s, catalog).points >= rules.bookPoints(s.trpg.cleared["leaf-mail"]) * finale.clearRequires.length);
});

test("Sai's finale waits for all six members' stories, including on older saves", async () => {
  const book = catalog.scenarios.find(b => b.finale);
  const story = await json("../../data/" + book.file);
  const s = friends(state());
  rules.syncTrpgStock(s, catalog);
  assert(!s.trpg.stock.includes(book.id));
  for (const id of book.clearRequires.slice(0, -1)) s.trpg.cleared[id] = { ending: "memory" };
  rules.syncTrpgStock(s, catalog);
  assert(!rules.buyTrpgBook(s, catalog, book.id));
  // This title used to be a Hiyori book: owning the old edition must not bypass the finale.
  s.trpg.stock.push(book.id); s.trpg.owned.push(book.id);
  assert(!rules.castTrpgTable(s, catalog, story).ok);
  const before = structuredClone(s.trpg);
  s.trpg.cleared[book.clearRequires.at(-1)] = { ending: "memory" };
  const cast = rules.castTrpgTable(s, catalog, story);
  assert(cast.ok, cast.reason); assert.equal(cast.gm, "sai");
  const table = rules.materializeTrpgCast(story, cast.assignments);
  assert.equal(finish(table).scenarioId, story.id);
  assert.deepEqual(s.trpg.owned, before.owned);
});

test("a member's own book needs that member; only companion seats use Sai's regulars", async () => {
  for (const book of catalog.scenarios.filter(b => b.member)) {
    const story = await json("../../data/" + book.file);
    const s = own(friends(state(), [book.member]), book.id);
    const cast = rules.castTrpgTable(s, catalog, story);
    assert(cast.ok, book.id + ": " + cast.reason);
    assert(cast.participants.includes(book.member));
    assert(cast.participants.some(id => catalog.regulars.includes(id)), book.id);
    assert(!cast.participants.some(id => ["sumi", "salaryman", "naru"].includes(id)));
    assert.equal(finish(rules.materializeTrpgCast(story, cast.assignments)).scenarioId, story.id);
    s.trpg.shifts = [{ id: book.member, chapter: s.chapter, day: s.day, slot: s.slot, busy: true }];
    assert(!rules.castTrpgTable(s, catalog, story).ok, book.id + " never replaces its required member");
  }
});

test("retired books keep saved records but cannot start a table; Salaryman cannot enter a forged guest list", async () => {
  const s = friends(state());
  s.trpg.stock.push("shark-island"); s.trpg.owned.push("shark-island");
  s.trpg.cleared["shark-island"] = { ending: "old-ending", stars: 3 };
  const record = structuredClone(s.trpg.cleared);
  const points = rules.clubRecord(s, catalog).points;
  assert.equal(points, 6, "the retired book's earned club progress is kept");
  assert(!rules.castTrpgTable(s, catalog, { id: "shark-island" }).ok);
  rules.syncTrpgStock(s, catalog);
  assert.deepEqual(s.trpg.cleared, record);
  assert.equal(rules.clubRecord(s, catalog).points, points);
  assert(s.trpg.owned.includes("shark-island"));
  const forged = structuredClone(regulars[0]);
  forged.zeroMemberCast.push("salaryman");
  const assignments = Object.fromEntries(forged.campaign.seats.map(seat => [seat.actor, seat.candidates[0]]));
  assignments.regulara = "salaryman";
  assert.throws(() => rules.materializeTrpgCast(forged, assignments), /Excluded TRPG participant/);
});

test("each candidate needs their own club talk, regardless of affinity", () => {
  for (const person of catalog.participants) {
    const s = state(); rules.foundTrpgClub(s, catalog);
    s.met[person.id] = true; s.affinity[person.id] = 0;
    assert.equal(rules.recruitmentStatus(s, person, catalog).reason, "会って部活の話を聞こう");
    assert(!rules.joinTrpgClub(s, catalog, person.id));
    s.flags[`_trpg_topic_${person.id}`] = true;
    assert(rules.recruitmentStatus(s, person, catalog).ok);
    assert(rules.joinTrpgClub(s, catalog, person.id));
  }
  const kuraudo = state(); rules.foundTrpgClub(kuraudo, catalog);
  kuraudo.met.kuraudo = true; kuraudo.flags._kuraudo_trpg_introduced = true;
  assert(rules.joinTrpgClub(kuraudo, catalog, "kuraudo"), "クラウドの既存TRPG会話を数える");
});

test("chapter two club meets after ordinary shifts; DAY8 compatibility override preserves existing saves", () => {
  const s = own(friends(state()), shark.id); s.day = 22;
  const before = structuredClone(s), originalCatalog = structuredClone(catalog);
  assert(rules.castTrpgTable(s, catalog, shark).ok, "Members can arrive after ordinary shifts");
  assert(scheduleChapterTwoTrpgNight(s, 15));
  assert.deepEqual(s.trpg.shifts, [{ id: "samechan", chapter: 2, day: 22, slot: 1, busy: false }]);
  const cast = rules.castTrpgTable(s, catalog, shark);
  assert(cast.ok); assert.equal(cast.gm, "samechan");
  assert(!CH2_NIGHTS.some(night => night.day === 8), "The exception must not compete with a mandatory story night");
  const once = structuredClone(s);
  assert(!scheduleChapterTwoTrpgNight(s, 15)); assert.deepEqual(s, once);
  for (const [key, value] of Object.entries(before)) {
    if (key !== "trpg") assert.deepEqual(s[key], value, key);
  }
  assert.deepEqual({ ...s.trpg, shifts: [] }, before.trpg);
  for (let localDay = 2; localDay <= 13; localDay++) {
    s.day = 15 + localDay - 1;
    const ready = rules.castTrpgTable(s, catalog, shark, { nightBusy: CH2_NIGHTS.some(night => night.day === localDay) });
    assert.equal(ready.ok, !CH2_NIGHTS.some(night => night.day === localDay), `Unexpected story-night availability on DAY${localDay}`);
  }
  assert.deepEqual(catalog, originalCatalog, "Weekly schedules must stay unchanged");
});

test("the DAY8 exception preserves explicit appointments and does not admit unknown or unrecruited people", () => {
  const s = own(friends(state()), shark.id); s.day = 22;
  s.trpg.shifts = [{ id: "samechan", chapter: 2, day: 22, slot: 1, busy: true, reason: "既存の予定" }];
  const before = structuredClone(s);
  assert(!scheduleChapterTwoTrpgNight(s, 15)); assert.deepEqual(s, before);
  assert(!rules.castTrpgTable(s, catalog, shark).ok);
  s.trpg.shifts = []; assert(scheduleChapterTwoTrpgNight(s, 15));
  s.pendingInvite = { sender: "samechan", day: 22, slot: 1 };
  assert(!rules.castTrpgTable(s, catalog, shark).ok);
  s.pendingInvite = null;
  assert(!rules.castTrpgTable(s, catalog, shark, { nightBusy: true }).ok);
  s.slot = 0; assert(!rules.castTrpgTable(s, catalog, shark).ok); s.slot = 1;
  delete s.trpg.club.members.samechan; assert(!rules.castTrpgTable(s, catalog, shark).ok);
  s.trpg.club.members.samechan = { chapter: 2, day: 15 };
  delete s.met.samechan; assert(!rules.castTrpgTable(s, catalog, shark).ok);
  for (const changes of [{ chapter: 1 }, { day: 23 }]) {
    const other = { ...structuredClone(before), ...changes, trpg: { ...structuredClone(before.trpg), shifts: [] } };
    const untouched = structuredClone(other);
    assert(!scheduleChapterTwoTrpgNight(other, 15)); assert.deepEqual(other, untouched);
  }
  const oldSave = friends(state()); oldSave.day = 22; delete oldSave.trpg.shifts;
  assert(scheduleChapterTwoTrpgNight(oldSave, 15)); assert.equal(oldSave.trpg.shifts.length, 1);
});

test("chapter one cannot stock, buy or call a table", () => {
  const s = friends(state()); s.chapter = 1;
  const before = structuredClone(s);
  assert(!rules.syncTrpgStock(s, catalog));
  assert(!rules.buyTrpgBook(s, catalog, ordinary.id));
  assert(!rules.castTrpgTable(s, catalog, ordinary).ok);
  assert.deepEqual(s, before);
});
test("hearing the club topic permits low-affinity recruitment without automatic membership", () => {
  const s = state(); s.met.hiyori = true; s.affinity.hiyori = 66;
  assert(!rules.joinTrpgClub(s, catalog, "hiyori"));
  assert(rules.foundTrpgClub(s, catalog)); assert(!rules.foundTrpgClub(s, catalog));
  assert(!rules.recruitmentStatus(s, catalog.participants[0], catalog).ok);
  s.affinity.hiyori = 0; s.flags._trpg_topic_hiyori = true;
  assert(rules.recruitmentStatus(s, catalog.participants[0], catalog).ok);
  assert(!rules.participantStatus(s, catalog.participants[0]).ok);
  assert(rules.syncTrpgStock(s, catalog)); assert.deepEqual(s.trpg.stock, ["regular-harbor", "regular-mail"]);
  assert(rules.joinTrpgClub(s, catalog, "hiyori")); assert(!rules.joinTrpgClub(s, catalog, "hiyori"));
  // A book is stocked once its GM has joined: each GM brings their own shelf of stories.
  const stockedBy = members => catalog.scenarios.filter(b => !b.finale && b.stockRequires.every(id => members.includes(id))).map(b => b.id);
  assert(rules.syncTrpgStock(s, catalog)); assert.deepEqual(s.trpg.stock, stockedBy(["hiyori"]));
  assert(s.trpg.stock.includes(ordinary.id)); assert(!s.trpg.stock.includes(shark.id));
  s.met.samechan = true; s.flags._trpg_topic_samechan = true; s.affinity.samechan = 0;
  assert(!rules.syncTrpgStock(s, catalog));
  assert(rules.joinTrpgClub(s, catalog, "samechan")); assert(rules.syncTrpgStock(s, catalog));
  assert.deepEqual(s.trpg.stock, [...stockedBy(["hiyori"]), ...stockedBy(["samechan"]).filter(id => !stockedBy(["hiyori"]).includes(id))]);
  assert(s.trpg.stock.includes(shark.id));
});
test("known MAX friends or lovers may join; work does not prevent face-to-face recruitment", () => {
  const s = state(); rules.foundTrpgClub(s, catalog);
  s.met.hiyori = true; s.affinity.hiyori = 65;
  assert(!rules.joinTrpgClub(s, catalog, "hiyori"));
  s.lovers = ["hiyori"]; s.loveLevel = { hiyori: 1 };
  assert(!rules.joinTrpgClub(s, catalog, "hiyori"));
  s.flags._trpg_topic_hiyori = true; assert(rules.joinTrpgClub(s, catalog, "hiyori"));
  s.met.adam = true; s.flags._trpg_topic_adam = true; s.affinity.adam = 0; // His shop closes before the club meets.
  assert(rules.joinTrpgClub(s, catalog, "adam"));
  assert(rules.participantStatus(s, catalog.participants.find(p => p.id === "adam")).ok);
  const before = structuredClone(s);
  for (const id of ["sumi", "naru", "unknown"]) assert(!rules.joinTrpgClub(s, catalog, id));
  const uninterested = structuredClone(catalog); uninterested.participants[2].interested = false;
  s.met.tsumugi = true; s.affinity.tsumugi = 66;
  assert(!rules.joinTrpgClub(s, uninterested, "tsumugi"));
  assert.deepEqual(s.trpg, before.trpg);
  assert.equal(s.money, before.money); assert.equal(s.slot, before.slot);
});
test("buy once, charge once, preserve the clock, and keep purchased books when shifts change", () => {
  const s = friends(state()); rules.syncTrpgStock(s, catalog);
  const clock = [s.day, s.slot];
  assert(rules.buyTrpgBook(s, catalog, shark.id));
  assert.equal(s.money, 2200); assert(!rules.buyTrpgBook(s, catalog, shark.id));
  s.day = 4; rules.syncTrpgStock(s, catalog);
  assert(s.trpg.owned.includes(shark.id)); assert.equal(s.slot, clock[1]);
  const poor = friends(state()); poor.money = 499; rules.syncTrpgStock(poor, catalog);
  assert(!rules.buyTrpgBook(poor, catalog, ordinary.id)); assert.equal(poor.money, 499);
});
test("ordinary work ends before the night table; explicit plans and appointments still block", () => {
  const s = friends(state()); s.day = 4;
  const sharkPerson = catalog.participants.find(p => p.id === "samechan");
  assert(rules.participantStatus(s, sharkPerson).ok);
  s.slot = 0; assert(!rules.participantStatus(s, sharkPerson).ok);
  s.flags._temporary_closed_samechan = "2:4";
  assert(rules.participantStatus(s, sharkPerson).ok); s.slot = 1;
  s.trpg.shifts = [{ id: "samechan", chapter: 2, day: 4, slot: 1, busy: true }];
  assert(!rules.participantStatus(s, sharkPerson).ok);
  s.day = 3; assert(rules.participantStatus(s, sharkPerson).ok);
  s.pendingInvite = { sender: "samechan", day: 3, slot: 1 };
  assert(!rules.participantStatus(s, sharkPerson).ok);
});
test("noon, story nights, pending appointments and non-daily phases cannot start a table", () => {
  const s = own(friends(state()), ordinary.id);
  s.slot = 0; assert(!rules.castTrpgTable(s, catalog, ordinary).ok);
  s.slot = 1; assert(!rules.castTrpgTable(s, catalog, ordinary, { nightBusy: true }).ok);
  s.pendingInvite = { sender: "tsumugi", day: 3, slot: 1, afterClose: true };
  assert(!rules.castTrpgTable(s, catalog, ordinary).ok);
  s.pendingInvite.day = 4; assert(rules.castTrpgTable(s, catalog, ordinary).ok);
  s.phase = "tournament"; assert(!rules.castTrpgTable(s, catalog, ordinary).ok);
});
test("クラウド and Ageha join from their own chapter-two shop visits and never take an unwritten seat", async () => {
  for (const id of ["kuraudo", "ageha"]) {
    const s = state(); rules.foundTrpgClub(s, catalog);
    const person = catalog.participants.find(p => p.id === id);
    assert(person?.interested, id + " is a club candidate");
    assert(!rules.recruitmentStatus(s, person, catalog).ok, "Not before meeting");
    s.met[id] = true; s.affinity[id] = 0;
    assert(!rules.joinTrpgClub(s, catalog, id), "Not before club talk");
    s.flags[`_trpg_topic_${id}`] = true;
    assert(rules.joinTrpgClub(s, catalog, id));
    assert.equal(club.branches["invite_" + id][0].speaker, "hajime");
    assert(club.branches["invite_" + id][0].text.endsWith("どうですか？"), "Hajime speaks politely to " + id);
  }
  // Members wait for a scenario that wrote their voice: the existing books keep their authored seats.
  const s = own(friends(state()), ordinary.id);
  const cast = rules.castTrpgTable(s, catalog, ordinary);
  assert(cast.ok); assert(!cast.participants.includes("kuraudo")); assert(!cast.participants.includes("ageha"));
  // A book written in their voices seats them: クラウド as GM, Ageha as a player, and every line keeps a present speaker.
  const encore = await json("../../data/dialogue/trpg_moonflower_encore.json");
  const night = own(friends(state()), encore.id);
  const seated = rules.castTrpgTable(night, catalog, encore);
  assert(seated.ok); assert.equal(seated.gm, "kuraudo"); assert(seated.participants.includes("ageha"));
  const table = rules.materializeTrpgCast(encore, seated.assignments);
  assert(table.dialogues.flatMap(b => b.lines).every(l => seated.participants.includes(l.speaker)));
  // Without クラウド in the club, his books are never stocked.
  const noRei = state(); friends(noRei, catalog.participants.map(p => p.id).filter(id => id !== "kuraudo")); rules.syncTrpgStock(noRei, catalog);
  assert(!noRei.trpg.stock.includes(encore.id));
  // The neighbouring town's shop visit offers the same face-to-face recruitment as the home town.
  const source = await readFile(new URL("../js/chapters/ch2-preparation.js", import.meta.url), "utf8");
  assert.match(source, /await maybeRecruitTrpgMember\(id\);\n  return \{ used: true, exerted: true \};/);
});

test("Sumi/Naru/Salaryman never join; Sai’s regulars fill unrecruited seats", () => {
  const s = own(friends(state(), ["hiyori", "sumi", "naru", "salaryman"]), ordinary.id);
  const result = rules.castTrpgTable(s, catalog, ordinary);
  assert.deepEqual(result.participants, ["hiyori", "hajime", "regulara", "regularb"]);
  assert(!rules.participantStatus(s, { id: "salaryman" }).ok);
  assert(!rules.participantStatus(s, { id: "sumi" }).ok);
});
test("a required shark GM cannot be replaced, while Adam fills Hiyori's optional seat with authored lines", () => {
  const s = own(friends(state()), shark.id);
  s.day = 4; s.trpg.shifts.push({ id: "samechan", chapter: 2, day: 4, slot: 1, busy: true });
  assert(!rules.castTrpgTable(s, catalog, shark).ok);
  s.day = 5; s.trpg.shifts.push({ id: "hiyori", chapter: 2, day: 5, slot: 1, busy: true });
  const cast = rules.castTrpgTable(s, catalog, shark);
  assert.deepEqual(cast.participants, ["samechan", "hajime", "adam", "tsumugi"]);
  const table = rules.materializeTrpgCast(shark, cast.assignments);
  assert.equal(table.checks.prepare.helper, "adam"); assert(table.consult.adam);
  const lines = table.dialogues.flatMap(b => b.lines).filter(l => l.speaker === "adam");
  assert(lines.length > 10); assert(lines.some(l => l.text.includes("舞台装置")));
  assert(!table.dialogues.flatMap(b => b.lines).some(l => ["hiyori", "naru", "sumi"].includes(l.speaker)));
});
test("all eligible small/full tables remain finishable, without absent helpers or lines", () => {
  for (const scenario of [ordinary, shark]) for (let day = 1; day <= 7; day++) for (const count of [1, 2, 4]) {
    const ids = [scenario.cast[0].id, "tsumugi", "hiyori", "adam"].slice(0, count);
    const s = own(friends(state(), ids), scenario.id); s.day = day;
    const cast = rules.castTrpgTable(s, catalog, scenario);
    if (!cast.ok) continue;
    const table = rules.materializeTrpgCast(scenario, cast.assignments);
    assert(table.cast.length >= 2);
    assert(table.dialogues.flatMap(b => b.lines).every(l => cast.participants.includes(l.speaker)));
    // Every authored PC keeps its sheet; an empty seat's approaches are voiced by the GM and never credited to an absent player.
    assert.deepEqual(Object.keys(table.sheets).sort(), scenario.cast.filter(c => c.sheet).map(c => c.id).sort());
    for (const check of Object.values(table.checks)) for (const approach of check.approaches) {
      assert(cast.participants.includes(approach.actor), approach.id);
      assert(table.sheets[approach.sheet], approach.id);
      assert.equal(approach.npc, approach.actor === cast.gm && approach.sheet !== cast.gm);
    }
    assert(scenario.endings[finish(table).ending]);
  }
});
test("reading an ending records its cast and advances exactly one action; cancelled/stale results are inert", () => {
  const s = own(friends(state()), ordinary.id);
  const cast = rules.castTrpgTable(s, catalog, ordinary), ticket = { ...cast, chapter: 2, day: 3, slot: 1 };
  const result = finish(rules.materializeTrpgCast(ordinary, cast.assignments));
  assert.equal(result.pc?.name, ordinary.builder.archetypes[0].name, "an untouched table plays the default character");
  const before = structuredClone(s);
  assert(!rules.completeTrpgTable(s, catalog, ordinary, ticket, { cancelled: true })); assert.deepEqual(s, before);
  assert(!rules.completeTrpgTable(s, catalog, ordinary, { ...ticket, day: 2 }, result)); assert.deepEqual(s, before);
  assert(rules.completeTrpgTable(s, catalog, ordinary, ticket, result));
  assert.equal(s.slot, 2); assert.deepEqual(s.trpg.cleared[ordinary.id].participants, cast.participants);
  assert.deepEqual(s.trpg.cleared[ordinary.id].pc, result.pc, "the memory keeps the character the player built");
  assert(!rules.completeTrpgTable(s, catalog, ordinary, ticket, result)); assert.equal(s.slot, 2);
  // TMX14 (owner 2026-11-11): a finished book can be played again on a later night.
  s.day = 5; s.slot = 1; assert(rules.castTrpgTable(s, catalog, ordinary).ok);
});

test("replaying a finished book uses the night, keeps the better memory and counts the endings seen (TMX14)", () => {
  const s = own(friends(state()), ordinary.id);
  const night = () => { const cast = rules.castTrpgTable(s, catalog, ordinary); return { cast, ticket: { ...cast, chapter: s.chapter, day: s.day, slot: s.slot } }; };
  const result = finish(rules.materializeTrpgCast(ordinary, night().cast.assignments));
  let { ticket } = night();
  assert(rules.completeTrpgTable(s, catalog, ordinary, ticket, { ...result, rating: { stars: 2 }, heat: { value: 3, night: "和やかな夜" } }));
  assert.equal(s.trpg.cleared[ordinary.id].plays, 1);
  assert.deepEqual(s.trpg.cleared[ordinary.id].endingsSeen, [result.ending]);
  const other = Object.keys(ordinary.endings).find(id => id !== result.ending);
  // A worse play on the next night still spends the night and adds the ending, but the 2-star memory stays.
  s.day = 4; s.slot = 1; ({ ticket } = night());
  assert(rules.completeTrpgTable(s, catalog, ordinary, ticket, { ...result, ending: other, rating: { stars: 1 }, heat: { value: 8, night: "大盛況の夜" } }));
  assert.equal(s.slot, 2);
  assert.equal(s.trpg.cleared[ordinary.id].stars, 2); assert.equal(s.trpg.cleared[ordinary.id].ending, result.ending);
  assert.equal(s.trpg.cleared[ordinary.id].plays, 2);
  assert.deepEqual(new Set(s.trpg.cleared[ordinary.id].endingsSeen), new Set([result.ending, other]));
  // A better play replaces the memory (same stars, livelier table).
  s.day = 5; s.slot = 1; ({ ticket } = night());
  assert(rules.completeTrpgTable(s, catalog, ordinary, ticket, { ...result, ending: other, rating: { stars: 2 }, heat: { value: 6, night: "沸いた夜" } }));
  assert.equal(s.trpg.cleared[ordinary.id].ending, other); assert.equal(s.trpg.cleared[ordinary.id].heat, 6);
  assert.equal(s.trpg.cleared[ordinary.id].day, 5); assert.equal(s.trpg.cleared[ordinary.id].plays, 3);
});

test("the same party can reach every campaign end: even bad clears the book, each tier keeps its first play", () => {
  assert.deepEqual(rules.firstTrpgEndingPlays({ plays: 3, firstEndingPlays: { true: 4, normal: "2", bad: 1, unknown: 1 } }), { bad: 1 });
  const s = own(friends(state()), ordinary.id);
  const cast = rules.castTrpgTable(s, catalog, ordinary);
  const table = rules.materializeTrpgCast(ordinary, cast.assignments);
  const finale = catalog.scenarios.find(book => book.finale);
  for (const id of finale.clearRequires.filter(id => id !== ordinary.id)) s.trpg.cleared[id] = { ending: "old" };
  assert.equal(rules.trpgBookProgress(s, finale).ok, false);
  for (const [profileId, seed, stars, tier, first] of [
    ["company", 1, 0, "bad", 1], ["company", 5, 1, "normal", 2], ["quiet", 1, 2, "normal", 2],
    ["quiet", 5, 3, "true", 4], ["company", 1, 0, "bad", 1],
  ]) {
    const ticket = { ...cast, chapter: s.chapter, day: s.day, slot: s.slot };
    assert(rules.tablePlayableTonight(s, catalog, [ordinary]));
    assert.deepEqual(rules.castTrpgTable(s, catalog, ordinary).assignments, ticket.assignments);
    const result = finish(table, { seed, profileId });
    assert.equal(result.rating.stars, stars);
    const outcome = rules.trpgCampaignEnding(ordinary, result);
    assert.equal(outcome.tier, tier);
    assert.equal(outcome.line, tier === "normal" ? ordinary.endings[result.ending].line : ordinary.campaign.aftermath[tier]);
    assert(rules.completeTrpgTable(s, catalog, ordinary, ticket, result, { outcome }));
    assert.equal(s.trpg.cleared[ordinary.id].firstEndingPlays[tier], first);
    assert.equal(s.slot, 2);
    assert(rules.trpgBookProgress(s, finale).ok);
    assert(!rules.completeTrpgTable(s, catalog, ordinary, ticket, result, { outcome }));
    s.day++; s.slot = 1;
  }
  const memory = s.trpg.cleared[ordinary.id];
  assert.equal(memory.stars, 3);
  assert.deepEqual(memory.firstEndingPlays, { bad: 1, normal: 2, true: 4 });
  assert.equal(memory.plays, 5);
  assert.equal(memory.records, undefined);
  s.trpg.shifts = [{ id: cast.gm, chapter: s.chapter, day: s.day, slot: s.slot, busy: true }];
  assert(!rules.tablePlayableTonight(s, catalog, [ordinary]), "a cleared book still requires its GM");
});

test("the club's rank is counted from the shelf: finished books, endings seen and stars; it grows the player's character (TRF13)", () => {
  const s = own(friends(state()), ordinary.id);
  assert.deepEqual(rules.clubRecord(s, catalog), { points: 0, experience: { points: 0, bonus: 0, need: 1 }, rank: 1, ranks: rules.CLUB_RANKS.length, name: rules.CLUB_RANKS[0].name, growth: 0, floor: 0,
    next: { rank: 2, name: rules.CLUB_RANKS[1].name, at: rules.CLUB_RANKS[1].at, need: rules.CLUB_RANKS[1].at, growth: 1 } });
  assert.equal(rules.bookPoints(null), 0); assert.equal(rules.bookPoints({}), 0, "a record without an ending is no record");
  assert.equal(rules.bookPoints({ ending: "rain" }), 3, "an old record without stars: finished +2, one ending +1");
  assert.equal(rules.bookPoints({ ending: "rain", stars: 3, endingsSeen: ["rain", "home", "company", "discovery"] }), 9);
  assert.equal(rules.bookPoints({ ending: "rain", stars: 9, endingsSeen: ["rain", "rain", "a", "b", "c", "d", "e"] }), 9, "stars and endings are capped; a repeated ending counts once");
  // One table: finished +2, the ending +1, two stars +2.
  const night = () => { const cast = rules.castTrpgTable(s, catalog, ordinary); return { ...cast, chapter: s.chapter, day: s.day, slot: s.slot }; };
  const result = finish(rules.materializeTrpgCast(ordinary, night().assignments));
  const before = rules.clubRecord(s, catalog);
  assert(rules.completeTrpgTable(s, catalog, ordinary, night(), { ...result, rating: { stars: 2 }, heat: { value: 3, night: "和やかな夜" } }));
  const after = rules.clubRecord(s, catalog);
  assert.deepEqual(after.experience, { points: 1, bonus: 1, need: 2 });
  assert.equal(after.points, 5); assert.equal(after.rank, 1); assert.equal(after.next.need, rules.CLUB_RANKS[1].at - 5);
  assert.deepEqual(rules.clubGain(before, after), { gained: 5, points: 5, rank: 1, name: after.name, growth: 0, rankUp: false, growthUp: 0, next: after.next });
  // The same ending again adds nothing; a new ending adds one and reaches rank 2, which grows the player's character.
  s.day = 4; s.slot = 1;
  assert(rules.completeTrpgTable(s, catalog, ordinary, night(), { ...result, rating: { stars: 1 }, heat: { value: 2, night: "静かな夜" } }));
  assert.equal(rules.clubRecord(s, catalog).points, 5, "replaying into the same ending earns no rank points");
  assert.deepEqual(rules.clubRecord(s, catalog).experience, { points: 2, bonus: 1, need: 1 });
  s.day = 5; s.slot = 1;
  const other = Object.keys(ordinary.endings).find(id => id !== result.ending), mid = rules.clubRecord(s, catalog);
  assert(rules.completeTrpgTable(s, catalog, ordinary, night(), { ...result, ending: other, rating: { stars: 1 }, heat: { value: 2, night: "静かな夜" } }));
  const grown = rules.clubRecord(s, catalog), gain = rules.clubGain(mid, grown);
  assert.deepEqual(grown.experience, { points: 3, bonus: 2, need: 3 });
  assert.equal(grown.points, 6); assert.equal(grown.rank, 2); assert.equal(grown.growth, 1); assert.equal(grown.floor, rules.CLUB_RANKS[1].at);
  assert.equal(gain.gained, 1); assert.equal(gain.rankUp, true); assert.equal(gain.growthUp, 1);
  // Ranks only rise with the points, growth never passes two, and books outside the catalog are not counted.
  for (let i = 1; i < rules.CLUB_RANKS.length; i++) {
    assert(rules.CLUB_RANKS[i].at > rules.CLUB_RANKS[i - 1].at); assert(rules.CLUB_RANKS[i].growth >= rules.CLUB_RANKS[i - 1].growth);
    assert(rules.CLUB_RANKS[i].growth <= 2);
  }
  const full = state();
  for (const book of catalog.scenarios) full.trpg.cleared[book.id] = { ending: "x", stars: 3, endingsSeen: ["a", "b", "c", "d"] };
  full.trpg.cleared["not-a-book"] = { ending: "x", stars: 3 };
  const top = rules.clubRecord(full, catalog);
  assert.equal(top.experience.points, catalog.scenarios.length, "one play per legacy ending without a counter");
  assert.equal(top.points, catalog.scenarios.length * 9); assert.equal(top.rank, rules.CLUB_RANKS.length); assert.equal(top.next, null); assert.equal(top.growth, 2);
  assert.equal(rules.clubRecord({}, catalog).rank, 1, "a save without TRPG progress is rank one");
  // The save gains no field: the rank is read from the records that were already there.
  assert.deepEqual(Object.keys(s.trpg).sort(), Object.keys(own(friends(state()), ordinary.id).trpg).sort());
});

test("shared TRPG experience changes every player's checks and search without changing stats or dice", () => {
  assert.deepEqual([0, 1, 2, 3, 5, 6, 9, 10, 30, -1, "3", null].map(n => trpgExperience(n).bonus), [0, 1, 1, 2, 2, 3, 3, 4, 4, 0, 0, 0]);
  assert.equal(trpgExperience(10).need, 0);
  for (const approach of ordinary.checks.listen.approaches) {
    const run = experience => {
      const session = new TrpgSession(ordinary, { seed: 5, experience });
      session.start();
      const check = session.beginCheck("listen", { approach: approach.id });
      session.settleCheck(); interviewDone(session);
      for (const spot of ordinary.spots.slice(0, 3)) session.inspect(spot.id);
      return { check, search: session.search(), sheets: session.sheets };
    };
    const first = run(0), veteran = run(10);
    assert.deepEqual(veteran.sheets, first.sheets);
    for (const kind of ["check", "search"]) {
      assert.deepEqual(veteran[kind].dice, first[kind].dice);
      assert.equal(veteran[kind].bonus, first[kind].bonus + 4);
      assert.equal(veteran[kind].total, first[kind].total + 4);
    }
  }
});

test("a bookmark remembers the growth it was started with (TRF13)", () => {
  const s = own(friends(state()), ordinary.id), cast = rules.castTrpgTable(s, catalog, ordinary);
  const ticket = { ...cast, chapter: s.chapter, day: s.day, slot: s.slot, seed: 7 };
  assert(rules.keepTrpgBookmark(s, ordinary, { ...ticket, growth: 1, experience: 3 }, { actions: [["start"]], pc: null, phase: "listen", title: "" }));
  assert.equal(s.trpg.bookmark.growth, 1);
  assert.equal(s.trpg.bookmark.experience, 3);
  for (const warmStart of [0, 1, 2, 3]) {
    assert(rules.keepTrpgBookmark(s, ordinary, { ...ticket, warmStart }, { actions: [["start"]], pc: null, phase: "listen", title: "" }));
    assert.equal(s.trpg.bookmark.warmStart, warmStart);
  }
  assert(rules.keepTrpgBookmark(s, ordinary, ticket, { actions: [["start"]], pc: null, phase: "listen", title: "" }));
  assert.equal("experience" in s.trpg.bookmark, false);
  assert.equal("growth" in s.trpg.bookmark, false, "no growth, no field: older bookmarks keep their shape");
});

test("a bookmark continues only the same story with tonight's same seats, and finishing clears it (TMX13)", () => {
  const s = own(friends(state()), ordinary.id);
  const cast = rules.castTrpgTable(s, catalog, ordinary), ticket = { ...cast, chapter: 2, day: 3, slot: 1, seed: 77 };
  assert(!rules.keepTrpgBookmark(s, ordinary, ticket, { actions: [] }), "nothing pressed, nothing kept");
  assert(rules.keepTrpgBookmark(s, ordinary, ticket, { actions: [["start"]], pc: null, phase: "listen", title: "話を聞く" }));
  assert.equal(s.slot, 1, "a bookmark spends nothing");
  assert.equal(rules.trpgBookmarkFor(s, ordinary, cast.assignments).ok, true);
  assert.equal(rules.trpgBookmarkFor(s, shark, cast.assignments).mark, null, "another book starts from its cover");
  const other = Object.fromEntries(Object.entries(cast.assignments).map(([seat, id]) => [seat, seat === "hajime" ? id : null]));
  assert.equal(rules.trpgBookmarkFor(s, ordinary, other).ok, false, "different seats start again");
  assert.equal(rules.trpgBookmarkFor(s, { ...ordinary, version: "older" }, cast.assignments).mark, null, "an edited story starts again");
  const result = finish(rules.materializeTrpgCast(ordinary, cast.assignments));
  assert(rules.completeTrpgTable(s, catalog, ordinary, ticket, result));
  assert.equal(s.trpg.bookmark, undefined, "a finished table removes its bookmark");
});

test("replaying the recorded presses on the same seed lands on the same scene, dice included (TMX13)", () => {
  const table = rules.materializeTrpgCast(ordinary, rules.castTrpgTable(own(friends(state()), ordinary.id), catalog, ordinary).assignments);
  const played = new TrpgSession(table, { seed: 31 }), log = [];
  const press = (key, ...args) => { played[key](...args); log.push([key, ...JSON.parse(JSON.stringify(args))]); };
  press("start"); press("beginCheck", "listen", { support: false, approach: null }); press("reroll", 0); press("settleCheck");
  for (const topic of table.interview.topics.slice(0, 2)) press("ask", topic.id);
  press("endInterview");
  for (const spot of table.spots.slice(0, 2)) press("inspect", spot.id);
  press("consult", Object.keys(table.consult)[0]);
  const again = new TrpgSession(table, { seed: 31 });
  for (const [key, ...args] of log) again[key](...args);
  assert.deepEqual(again.snapshot(), played.snapshot());
});
test("the second distinct clue pins one optional interlude to the bookmark, without rerolling the story", () => {
  const resume = actions => {
    const session = new TrpgSession(ordinary, { seed: 31 });
    session.restore(JSON.parse(JSON.stringify(actions)));
    return session;
  };
  const [a, b, c] = ordinary.spots.map(spot => spot.id);
  const start = [["start"], ["beginCheck", "listen"], ["settleCheck"], ["ask", ordinary.interview.topics[0].id],
    ["endInterview"], ["inspect", a]];
  const session = resume(start);
  assert.equal(session.interludeFor(a), null);
  const story = session.interludeFor(b);
  assert.throws(() => session.inspect(a, story.id));
  const old = resume([...start, ["inspect", b]]);
  assert.equal(old.snapshot().interlude, undefined);
  const mark = [...start, ["inspect", b, story.id]];
  session.inspect(b, story.id);
  assert.deepEqual(resume(mark).snapshot(), session.snapshot());
  assert.equal(session.interludeFor(c), null);
  const before = session.snapshot();
  assert.throws(() => session.respond("missing"));
  assert.equal(session.respond(story.options[1].id), story.options[1].dialogue);
  assert.throws(() => session.respond(story.options[0].id));
  assert.equal(session.snapshot().heat, before.heat + 1);
  assert.deepEqual(session.snapshot().clues, before.clues);
  assert.equal(session.snapshot().pressure, before.pressure);
  const answered = resume([...mark, ["respond", story.options[1].id]]);
  assert.deepEqual(answered.snapshot(), session.snapshot());
  assert.equal(answered.die(), old.die());
  const skipped = resume(mark);
  skipped.inspect(c); skipped.interpret(ordinary.hypotheses[0].id);
  assert.throws(() => skipped.respond(story.options[0].id));
});

test("replays discover both interludes and all four choices even when the best night stays the same", async () => {
  const { trpgReplayScenes } = await module("../js/trpg/play-record.js");
  const s = own(friends(state()), ordinary.id);
  const stories = [];
  for (let night = 0; night < 4; night++) {
    const cast = rules.castTrpgTable(s, catalog, ordinary);
    const table = rules.materializeTrpgCast(ordinary, cast.assignments);
    const ticket = { ...cast, chapter: s.chapter, day: s.day, slot: s.slot };
    const history = s.trpg.cleared[ordinary.id]?.interludes;
    let story, choice;
    const result = finish(table, {}, session => {
      story = session.interludeFor(table.spots[1].id, history);
      stories.push(story.id);
      session.inspect(table.spots[1].id, story.id);
      choice = story.options[Math.floor(night / 2)];
      session.respond(choice.id);
    });
    let replay;
    assert(rules.completeTrpgTable(s, catalog, ordinary, ticket, { ...result, rating: { stars: night ? 1 : 3 } },
      { recordTable: table, onReplayOffer: build => { replay = build(); } }));
    const scene = trpgReplayScenes(replay).scenes.find(scene => scene.title === "幕間・" + story.title);
    assert(scene.choices.includes("選択：" + choice.label));
    assert(!scene.choices.includes("選択：" + story.options.find(o => o !== choice).label));
    const reply = table.dialogues.find(block => block.dialogue_id === choice.dialogue).lines.at(-1);
    assert(scene.choices.at(-1).endsWith(reply.text));
    assert.equal(s.trpg.cleared[ordinary.id].stars, 3);
    s.slot = 1; s.day++;
  }
  assert.notEqual(stories[0], stories[1]);
  assert.deepEqual(stories.slice(0, 2), stories.slice(2));
  assert.deepEqual(s.trpg.cleared[ordinary.id].interludes.map(story => story.choices.length), [2, 2]);
});

test("alternate dialogue, small-table intro and cast have canonical actors and fit the line limits", () => {
  for (const scenario of [ordinary, shark]) for (const block of scenario.dialogues) for (const line of block.lines) {
    for (const text of [line.text, line.smallTableText, ...Object.values(line.variants || {}).map(v => v.text)].filter(Boolean)) {
      assert(!text.includes("\n")); assert([...text].reduce((n, c) => n + (c.codePointAt(0) <= 255 ? .5 : 1), 0) <= 48, text);
    }
    assert(!["sumi", "naru"].includes(line.speaker));
  }
});

test("club copy fits dialogue limits and the catalog explicitly marks interest", () => {
  const lines = [...club.lines, ...club.branches.invite, ...club.branches.founded,
    ...club.branches.proposal_time, ...club.branches.proposal_people].map(l => l.text);
  // 二つの断り文句を、サイがどちらも手伝う返事へ言い換える。
  for (const choice of ["proposal_time", "proposal_people"]) {
    assert(club.branches[choice][0].speaker === "hajime", choice + "で断ろうとする");
    assert(club.branches[choice][1].speaker === "sai" && club.branches[choice][1].text.includes("手伝ってくださる"), choice + "で手伝う返事に変わる");
  }
  assert(club.branches.founded.some(l => l.speaker === "sai" && l.text.includes("部長")), "気づけば部長");
  assert(club.branches.founded.some(l => l.text.includes("部員集め")), "人集めまで任される");
  assert(club.branches.invite[0].text.includes("部長"));
  // 年上のひより・アダムには、はじめは敬語で誘う（#1738）。
  for (const id of ["hiyori", "adam"]) {
    const invite = club.branches["invite_" + id];
    assert(invite?.[0]?.speaker === "hajime" && invite[0].text.includes("部長") && invite[0].text.endsWith("どうですか？"), id + "には敬語で誘う");
    lines.push(invite[0].text);
  }
  for (const p of catalog.participants) {
    assert.equal(typeof p.interested, "boolean"); assert(!("maxAffinity" in p));
    assert.equal(club.branches["topic_" + p.id]?.[0]?.speaker, p.id);
    if (p.interested) { assert(club.branches[p.id].length >= 2); assert(club.branches[p.id].every(l => l.speaker === p.id)); lines.push(...club.branches[p.id].map(l => l.text)); }
    assert(!["sumi", "naru"].includes(p.id));
  }
  const exchange = club.branches.exchange_tsumugi;
  assert(exchange.some(l => l.speaker === "tsumugi" && l.text.includes("はじめさんがいるなら")));
  assert(exchange.some(l => l.speaker === "hajime" && l.text.includes("気を遣って")));
  assert(exchange.every(l => ["tsumugi", "hajime"].includes(l.speaker)));
  lines.push(...exchange.map(l => l.text));
  for (const text of lines) {
    assert(!text.includes("\n")); assert([...text].reduce((n, c) => n + (c.codePointAt(0) <= 255 ? .5 : 1), 0) <= 48, text);
  }
});

// 試遊は本編から起動する（TRF21）: 始め方ごとの状態は、本編と同じ決まり（入荷・所持・招集・勧誘）でそのまま遊べる。
test("the trial presets are ordinary game states: books in stock, tables that can be cast, people who can be invited (TRF21)", async () => {
  const { TRPG_TRIAL_PRESETS, trpgTrialState } = await module("../js/trpg/trial-state.js");
  assert.deepEqual(TRPG_TRIAL_PRESETS.map(p => p.id), ["ready", "fresh", "finale", "noon"]);
  for (const preset of TRPG_TRIAL_PRESETS) { assert(preset.label && preset.note); assert(Object.isFrozen(TRPG_TRIAL_PRESETS)); }
  const fresh = () => ({ chapter: 1, phase: "title", day: 1, slot: 0, money: 0, lovers: [], affinity: {}, met: {}, flags: {},
    trpg: { ...rules.emptyTrpgProgress(), shifts: [] } });
  const interested = catalog.participants.filter(p => p.interested === true).map(p => p.id).sort();
  const books = id => catalog.scenarios.find(b => b.id === id);
  const stories = [ordinary, shark, ...regulars];

  // 夜・部員がそろっている: 部員の本は買ってあり、すぐ卓を囲める。最後の一冊はまだ。
  const ready = trpgTrialState(fresh(), catalog, "ready");
  assert.equal(ready.chapter, Math.max(2, catalog.unlockChapter)); assert.equal(ready.phase, "daily"); assert.equal(ready.slot, 1);
  assert.deepEqual(Object.keys(ready.trpg.club.members).sort(), interested);
  assert.deepEqual(ready.trpg.owned, ready.trpg.stock);
  const finale = catalog.scenarios.find(b => b.finale);
  assert.deepEqual(ready.trpg.stock.slice().sort(), catalog.scenarios.filter(b => b !== finale).map(b => b.id).sort());
  assert.equal(rules.tableStatus(ready, catalog).reason, "今夜の卓を囲もう");
  for (const story of stories) assert(rules.castTrpgTable(ready, catalog, story).ok, story.id);
  assert.equal(rules.clubRecord(ready, catalog).rank, 1, "a new club: nothing cleared yet");

  // 夜・部を作ったばかり: 部員なし。店の常連と遊ぶ本だけがあり、知り合いは誘える。
  const founded = trpgTrialState(fresh(), catalog, "fresh");
  assert.deepEqual(founded.trpg.club.members, {});
  assert.deepEqual(founded.trpg.stock.slice().sort(), catalog.scenarios.filter(b => !b.stockRequires.length && !b.clearRequires).map(b => b.id).sort());
  assert(founded.trpg.stock.length > 0);
  for (const story of regulars) assert(rules.castTrpgTable(founded, catalog, story).ok, story.id);
  assert(!rules.castTrpgTable(founded, catalog, ordinary).ok, "a member's book waits for that member");
  for (const id of interested) assert(rules.recruitmentStatus(founded, catalog.participants.find(p => p.id === id), catalog).ok, id);

  // 夜・部員の物語を遊び終えた: 最後の一冊が入荷して、買ってある。部の実績も付く。
  const last = trpgTrialState(fresh(), catalog, "finale");
  assert.deepEqual(Object.keys(last.trpg.cleared).sort(), finale.clearRequires.slice().sort());
  assert(rules.trpgBookProgress(last, finale).ok); assert(last.trpg.owned.includes(finale.id));
  assert(rules.clubRecord(last, catalog).rank >= 3, "six finished books raise the club");

  // 昼・本選び: 卓は夜。本は入荷しているだけで、買える。
  const noon = trpgTrialState(fresh(), catalog, "noon");
  assert.equal(noon.slot, 0); assert.deepEqual(noon.trpg.owned, []); assert(noon.trpg.stock.length > 0);
  assert.equal(rules.tableStatus(noon, catalog).ok, false);
  const cheapest = noon.trpg.stock.map(books).sort((a, b) => a.price - b.price)[0];
  assert(rules.buyTrpgBook(noon, catalog, cheapest.id)); assert.equal(noon.money, 5000 - cheapest.price);
  // 知らない始め方は「そろっている夜」。
  assert.deepEqual(trpgTrialState(fresh(), catalog, "unknown").trpg.owned, ready.trpg.owned);
});

test("table status guides player when companions and books are not yet ready (#1045 B03)", () => {
  const s = state();
  rules.foundTrpgClub(s, catalog);
  // Initial state: club founded, but no recruited members and no owned books
  const initial = rules.tableStatus(s, catalog);
  assert(initial.ok);
  assert.equal(initial.reason, "今は招集できる仲間／遊べる本がない。知り合いとの交流を深めよう");

  // Having a companion ready
  s.met.hiyori = true; s.flags._trpg_topic_hiyori = true; s.affinity.hiyori = 0;
  rules.joinTrpgClub(s, catalog, "hiyori");
  const withMember = rules.tableStatus(s, catalog);
  assert(withMember.ok);
  rules.syncTrpgStock(s, catalog);
  const afterStock = rules.tableStatus(s, catalog);
  assert.equal(afterStock.reason, s.trpg.stock.length ? "今夜の卓を囲もう" : "今は遊べる本がない。部員が増えると入荷する");

  // Or having an owned playable book without members
  const bookOnly = state();
  rules.foundTrpgClub(bookOnly, catalog);
  bookOnly.trpg.owned = [ordinary.id];
  const withBook = rules.tableStatus(bookOnly, catalog);
  assert(withBook.ok);
  assert.equal(withBook.reason, "今夜来られる部員がいない。知り合いとの交流を深めよう");
});

test("the shelf records only opted-in completed routes once and never replaces old entries", async () => {
  const { TRPG_RECORDS_PER_STORY, appendTrpgPlayRecord, saveTrpgReplay, savedTrpgRecords, trpgReplayScenes } = await module("../js/trpg/play-record.js");
  const s = own(friends(state()), ordinary.id);
  let archiveWrites = 0;
  const write = () => { archiveWrites++; return true; };
  const play = (name, seed, keep = true) => {
    const cast = rules.castTrpgTable(s, catalog, ordinary);
    assert(cast.ok);
    const ticket = { ...cast, chapter: s.chapter, day: s.day, slot: s.slot };
    const table = rules.materializeTrpgCast(ordinary, cast.assignments);
    const result = finish(table, { pc: { name }, companions: { adam: "nico" }, seed });
    let pending, offers = 0;
    const previous = s.trpg.cleared[ordinary.id]?.records;
    const options = { recordTable: table, onReplayOffer: build => { pending = build; offers++; } };
    assert(rules.completeTrpgTable(s, catalog, ordinary, ticket, result, options));
    assert(!rules.completeTrpgTable(s, catalog, ordinary, ticket, result, options), "a second completion adds no record");
    assert.equal(offers, 1);
    assert.equal(s.slot, 2, "the night is spent before the replay decision");
    assert.equal(s.trpg.bookmark, undefined);
    assert.equal(s.trpg.cleared[ordinary.id].records, previous, "there is no automatic replay save");
    if (keep) {
      const offered = pending();
      const saved = saveTrpgReplay(s, ordinary.id, offered, write);
      if (saved === "saved") assert.equal(saveTrpgReplay(s, ordinary.id, offered, write), "stale");
      else assert.equal(saved, "full");
    } else if (keep === null) {
      assert.equal(saveTrpgReplay(s, ordinary.id, pending(), () => false), "failed");
      assert.equal(s.trpg.cleared[ordinary.id].records, previous, "write errors restore existing replays only");
    }
    s.slot = 1;
    s.day++;
    return result;
  };
  const first = play("アオ", 2);
  const firstRecord = s.trpg.cleared[ordinary.id].records[0];
  assert.equal(firstRecord.ending, ordinary.endings[first.ending].title);
  assert.equal(firstRecord.endingLine, ordinary.endings[first.ending].line);
  assert.match(firstRecord.choices.join(" "), /手書きのメニュー/);
  assert.match(firstRecord.rolls[0], new RegExp(String(first.checks[0].dice[0]) + " ＋ " + first.checks[0].dice[1]));
  const ordered = trpgReplayScenes(firstRecord);
  assert.equal(ordered.grouped, false);
  assert.deepEqual(ordered.scenes[0], { title: "聞き込み", choices: [], rolls: [firstRecord.rolls[0]] });
  assert.deepEqual(ordered.scenes.flatMap(scene => scene.rolls || []), firstRecord.rolls);
  assert.deepEqual(ordered.scenes.flatMap(scene => scene.choices || []), firstRecord.choices);
  assert.deepEqual(ordered.scenes.at(-1), { title: "結末・後日談", ending: true });
  const grouped = trpgReplayScenes({ ...firstRecord, stages: undefined });
  assert.equal(grouped.grouped, true);
  assert.deepEqual(grouped.scenes.map(scene => scene.title), ["選んだこと", "判定結果", "結末・後日談"]);
  assert.deepEqual(trpgReplayScenes({ ...firstRecord, stages: [["invalid", 0, 5, 99]] }), grouped);
  const companionLines = ["aside", "after"].map(part => ordinary.dialogues.find(block =>
    block.dialogue_id === "trpg_ordinary_" + part + "_adam_adam_nico").lines[0].text);
  assert.deepEqual([firstRecord.lines[0][1], firstRecord.lines.at(-1)[1]], companionLines);
  assert(firstRecord.lines.some(([speaker]) => speaker === "旅人オル · GMPC hiyori"));
  assert(firstRecord.lines.some(([speaker]) => speaker === "hiyori · GM／場面"));
  assert(firstRecord.lines.every(([, line]) => !/\{pc[:}]/.test(line)), "the snapshot resolves names in the saved script");

  play("ミドリ", 5, false);
  assert.deepEqual(s.trpg.cleared[ordinary.id].records, [firstRecord], "a skipped second play does not replace the saved first");
  assert.equal(archiveWrites, 1);
  const third = play("アカ", 7);
  const memory = s.trpg.cleared[ordinary.id];
  assert.deepEqual(memory.records.map(({ play, day }) => [play, day]), [[1, 3], [3, 5]]);
  assert.equal(memory.records[1].ending, ordinary.endings[third.ending].title);
  assert.equal(memory.records[0], firstRecord, "replay leaves the earlier snapshot intact");
  const beforeLimit = structuredClone(memory.records);
  play("イエロー", 8, null);
  assert.deepEqual(s.trpg.cleared[ordinary.id].records, beforeLimit);
  for (let i = memory.records.length; i <= TRPG_RECORDS_PER_STORY; i++) play("アオ", i + 12);
  const full = s.trpg.cleared[ordinary.id];
  assert.equal(full.records.length, TRPG_RECORDS_PER_STORY);
  assert.equal(full.plays, TRPG_RECORDS_PER_STORY + 3);
  assert.equal(archiveWrites, TRPG_RECORDS_PER_STORY);
  assert.deepEqual(full.records.slice(0, 2), beforeLimit);

  const bounded = { earlier: { records: Array.from({ length: 17 }, (_, index) => (
    { ...firstRecord, play: index + 1, lines: [["hajime", "あ".repeat(11_000)]] }
  )) } };
  assert.equal(appendTrpgPlayRecord(bounded, ordinary.id, firstRecord), undefined, "aggregate cap refuses without evicting");
  assert.equal(appendTrpgPlayRecord({}, ordinary.id, { ...firstRecord, lines: [["hajime", "あ".repeat(13_000)]] }), undefined);
  assert.deepEqual(savedTrpgRecords({ records: [null, { ...firstRecord, rolls: "bad" }, firstRecord] }), [firstRecord]);
});
