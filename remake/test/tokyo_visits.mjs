import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { newState, setState, saveToSlot, loadFromSlot, load, SAVE_KEY, SCHEMA } from "../js/core/state.js";
import { advanceToChapterThree, departChapterThree, CH3_INTRO_SCENES, completeChapterThreeScene, chapterThreeFreeTime,
  completeChapterThreeFreeTime } from "../js/chapters/ch3-progress.js";
import { proposeTokyoVisit, bookTokyoVisit, tokyoVisitDates, markTokyoVisitDate, syncTokyoVisits, characterRegion, playerRegion,
  completeTokyoVisitAction, visitContacts, dueTokyoVisit } from "../js/core/tokyo-visits.js";
import { completeChapterThreeAftermathScene, beginChapterThreeAftermath, CH3_AFTERMATH_SCENES } from "../js/chapters/ch3-aftermath-progress.js";
import { tokyoTime, TOKYO_FREE_TIMES_V3, TOKYO_EVE_WINDOW } from "../js/core/tokyo-clock.js";
import { selectChapterThreeEvening, EVENING_WINDOW } from "../js/chapters/ch3-story-wiring.js";
const definitions = JSON.parse(readFileSync(new URL("../../data/tokyo_visits.json", import.meta.url)));
const scenes = JSON.parse(readFileSync(new URL("../../data/dialogue/ch3_visits.json", import.meta.url))).dialogues;
const heroineIds = JSON.parse(readFileSync(new URL("../../data/story_routes.json", import.meta.url))).heroine_ids;
for (const [id, definition] of Object.entries(definitions.characters)) {
  assert(heroineIds.includes(id));
  assert.equal(definition.home, "home");
  // 遠距離chatは時間帯の判定なしで選ばれるため、日替わり候補にし、退勤・閉店など時刻を決める文面を置かない（#1739）。
  const chats = [definition.chat].flat();
  assert(chats.length >= 2 && chats.every(text => typeof text === "string" && text), `${id}: chat needs daily variants`);
  assert(chats.every(text => !/仕事終わ|退勤|店じまい|店、終わった/.test(text)), `${id}: chat must not fix the time of day`);
  if (definition.dateMinChapter > 3) continue;
  for (const kind of ["meetup", "date"]) {
    const scene = scenes.find(scene => scene.dialogue_id === `ch3_visit_${id}_${kind}`);
    assert(scene?.lines.length);
    assert(scene.lines.every(line => !line.type), "Unconditional date dialogue must not apply rewards or flags");
  }
}
// 東京滞在中にあげはから届く数通（#1988）。恋人でなくても連絡先があれば読める。一通ずつ短く、時刻を決めない。
{
  const story = definitions.characters.ageha.tokyoStory;
  assert(Array.isArray(story) && story.length >= 2 && story.length <= 3);
  assert.deepEqual([...new Set(story.map(entry => entry.key))].length, story.length, "keys are unique");
  for (const entry of story) {
    assert(entry.me && entry.text);
    assert(!/仕事終わ|退勤|店じまい|店、終わった/.test(entry.text), entry.key);
    assert(!/あげはの|あげは、/.test(entry.me), "the player says あげはさん before dating");
  }
  assert(story.some(entry => /練習/.test(entry.text)), "one message previews the reunion's 言う練習");
  assert(definitions.characters.ageha.summary && definitions.characters.ageha.homeSummary);
  assert.equal(definitions.characters.ageha.dateMinChapter, 4, "no Tokyo date before homecoming");
}
const memory = new Map();
globalThis.localStorage = { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, String(value)) };
function departure() {
  const value = newState();
  Object.assign(value, { chapter: 2, day: 25, /* 準備3日の後の東京DAY1が従来どおり通算29日になる */ phase: "cleared", lovers: ["tsumugi", "minto", "rio", "samechan", "hiyori"],
    contacts: ["sumi", "tsumugi", "minto", "rio", "samechan", "hiyori"], money: 23456, stamina: 45 });
  value.owned.push("home_rig_set");
  value.flags = { _ch2_cleared: true, _ch2_read_ch2_tournament_ageha_heart: true, _ch2_tournament: { stage: "complete" } };
  assert(advanceToChapterThree(value));
  value.day += 3; // 出発前の準備3日（VOL02）を過ごした出発の朝
  assert(departChapterThree(value));
  value.flags._ch3_intro.routeVersion = 2; // 場面カードの東京（作業中の旧セーブの行程）を確かめる
  return value;
}
const keptKeys = ["lovers", "contacts", "loverSince", "loveLevel", "lovePts", "affinity", "stats", "statXp", "stamina", "money", "owned", "equip", "goods", "keepsakes", "relationshipMemories", "pendingInvite", "guilt"];
const kept = value => Object.fromEntries(keptKeys.map(key => [key, structuredClone(value[key])]));
for (const id of ["tsumugi", "minto", "rio", "samechan", "hiyori"]) {
  const value = departure(), before = kept(value);
  const proposal = proposeTokyoVisit(value, definitions, id);
  assert(proposal && proposal.arrivalDay >= value.day + 2);
  assert(bookTokyoVisit(value, definitions, proposal));
  assert(!bookTokyoVisit(value, definitions, proposal), "Repeated acceptance double booked");
  const plan = value.tokyoVisits.plans[0];
  assert.equal(characterRegion(value, definitions, id), "home", "Booking teleported a guest");
  // 予約のない空き時間（#1655 で会員でなくても開く）は休んで閉じ、訪問の枠だけを検査する。
  const skipOpen = () => {
    for (let window; (window = chapterThreeFreeTime(value)) && !dueTokyoVisit(value, window);) {
      assert(completeChapterThreeFreeTime(value, window.id));
    }
  };
  for (let i = 0; i < CH3_INTRO_SCENES.length; i++) {
    skipOpen();
    const free = chapterThreeFreeTime(value);
    if (free) throw new Error("An action was not closed before the next story scene");
    assert(completeChapterThreeScene(value, CH3_INTRO_SCENES[i].id));
    for (let window; (skipOpen(), window = chapterThreeFreeTime(value));) {
      assert.equal(value.day, window.day); assert.equal(value.slot, window.slot);
      assert.equal(characterRegion(value, definitions, id), "tokyo");
      assert(dueTokyoVisit(value, window));
      const story = CH3_INTRO_SCENES[value.flags._ch3_intro.stage];
      if (story) assert(!completeChapterThreeScene(value, story.id), "Story bypassed a reserved action window");
      // Stopping a VN before it completes performs no commit. All four real save keys retain that checkpoint.
      const prior = structuredClone(value);
      setState(value);
      for (const key of [SAVE_KEY, "suien_remake_slot1", "suien_remake_slot2", "suien_remake_slot3"]) {
        assert(saveToSlot(key));
        const loaded = loadFromSlot(key);
        assert.deepEqual(loaded.tokyoVisits, prior.tokyoVisits);
        assert.deepEqual(kept(loaded), kept(prior));
        assert.equal(loaded.day, prior.day); assert.equal(loaded.slot, prior.slot);
      }
      assert.deepEqual(value.tokyoVisits, prior.tokyoVisits);
      assert(completeTokyoVisitAction(value, definitions, plan.id, window));
      assert(!completeTokyoVisitAction(value, definitions, plan.id, window), "Repeated completion consumed another action");
      assert(completeChapterThreeFreeTime(value, window.id));
      assert(!completeChapterThreeFreeTime(value, window.id));
    }
  }
  assert(plan.met && plan.dateDone);
  assert.equal(plan.status, "returned");
  assert.equal(characterRegion(value, definitions, id), "home");
  assert.equal(value.day, 42); assert.equal(value.slot, 0); assert.equal(value.phase, "tournament");
  assert.deepEqual(kept(value), before, "Travel or a free dialogue changed relationship benefits/resources");
}
console.log("PASS: five hometown lovers book, arrive, meet, date, return through real chapter progress; all save slots preserve uncommitted actions");

{
  const value = departure();
  const proposals = value.lovers.map(id => proposeTokyoVisit(value, definitions, id));
  assert(bookTokyoVisit(value, definitions, proposals[0]));
  assert(!bookTokyoVisit(value, definitions, proposals[1]), "An outdated overlapping offer was accepted");
  for (const id of value.lovers.slice(1)) {
    const proposal = proposeTokyoVisit(value, definitions, id);
    if (proposal) assert(bookTokyoVisit(value, definitions, proposal));
  }
  const plans = value.tokyoVisits.plans;
  assert(plans.length >= 3);
  for (let index = 1; index < plans.length; index++) assert(plans[index].arrivalDay >= plans[index - 1].returnDay);
  const before = kept(value);
  // A caller may skip a rendezvous. At the end of the stay, even unread/missed visits must return.
  value.day = plans.at(-1).returnDay;
  syncTokyoVisits(value);
  assert(plans.every(plan => plan.status === "returned" && !plan.met && !plan.dateDone));
  assert.deepEqual(kept(value), before);
}
{
  const value = departure();
  value.lovers = []; value.affinity.tsumugi = 999; value.flags._friend_tsumugi = true;
  assert.deepEqual(visitContacts(value, definitions), []);
  assert.equal(proposeTokyoVisit(value, definitions, "tsumugi"), null);
  assert.equal(chapterThreeFreeTime(value), null);
  value.lovers = ["ageha", "mashiro"];
  value.contacts = ["ageha", "mashiro"];
  assert.equal(proposeTokyoVisit(value, definitions, "ageha"), null, "Ageha bypassed the post-homecoming gate");
  assert.equal(proposeTokyoVisit(value, definitions, "mashiro"), null, "Tokyo resident was treated as a hometown visitor");
}
{
  const value = departure();
  const offer = proposeTokyoVisit(value, definitions, "tsumugi");
  value.pendingInvite = { sender: "sumi", day: offer.meetup.day, slot: offer.meetup.slot, event: "existing" };
  assert(!bookTokyoVisit(value, definitions, offer));
  const next = proposeTokyoVisit(value, definitions, "tsumugi");
  assert.notDeepEqual(next.meetup, offer.meetup);
  assert.equal(value.pendingInvite.event, "existing");
}
{
  const value = departure();
  assert(bookTokyoVisit(value, definitions, proposeTokyoVisit(value, definitions, "tsumugi")));
  value.flags._ch3_tournament_won = true;
  value.flags._ch3_tournament = { stage: "complete", result: { rank: 1, win: true } };
  beginChapterThreeAftermath(value);
  for (const scene of CH3_AFTERMATH_SCENES) assert(completeChapterThreeAftermathScene(value, scene.id));
  assert.equal(playerRegion(value), "home");
  assert(value.tokyoVisits.plans.every(plan => plan.status === "returned"));
}
for (const schema of [11, 13, 19]) {
  const legacy = departure(); legacy.schema = schema; delete legacy.tokyoVisits;
  const before = kept(legacy);
  memory.set(SAVE_KEY, JSON.stringify(legacy));
  const restored = load();
  assert.equal(restored.schema, SCHEMA);
  assert.deepEqual(restored.tokyoVisits, { version: 1, plans: [], offers: {}, closedSlots: [], chats: {} });
  assert.deepEqual(kept(restored), before, `schema${schema} changed existing progression`);
}
console.log("PASS: sequential visitors, stale/conflicting offers, missed arrival, friend/MAX gates, homecoming and schema11/13/19 migration");

{
  const malformed = departure();
  malformed.tokyoVisits = { version: 1, plans: [null, {}], offers: { tsumugi: "broken" }, closedSlots: [null, {}], chats: null };
  memory.set(SAVE_KEY, JSON.stringify(malformed));
  const restored = load();
  assert.deepEqual(restored.tokyoVisits.plans, []);
  assert.deepEqual(restored.tokyoVisits.offers, {});
  assert.doesNotThrow(() => proposeTokyoVisit(restored, definitions, "tsumugi"));
}
console.log("PASS: malformed travel records are discarded without changing the valid save");

// 版3（東京も日常ループ）の前夜デート（BLC02）。12日目の夜が空き時間に入ってから、散歩が必ず12日目に決まり、
// 前夜（13日目の夜）に会う約束が作れなくなっていた。滞在が前夜にかかる訪問は、散歩を前夜に置く。
{
  const routes = JSON.parse(readFileSync(new URL("../../data/story_routes.json", import.meta.url)));
  assert.equal(EVENING_WINDOW, TOKYO_EVE_WINDOW);
  const tokyo = (day, slot = 0, lovers = ["tsumugi"]) => {
    const value = departure();
    value.flags._ch3_intro.routeVersion = 3;
    value.lovers = lovers; value.contacts = ["sumi", ...lovers];
    value.day = value.flags._ch3_intro.startDay + day - 1; value.slot = slot;
    return value;
  };
  const ids = proposal => proposal && [proposal.meetup.id, proposal.date.id];
  {
    const early = tokyo(2), start = early.flags._ch3_intro.startDay;
    const eve = tokyoVisitDates(early, definitions, "tsumugi").find(option => option.date.id === TOKYO_EVE_WINDOW);
    assert.equal(eve.consultDay, start + 9);
    assert.equal(markTokyoVisitDate(early, definitions, "ageha", TOKYO_EVE_WINDOW), false);
    assert(markTokyoVisitDate(early, definitions, "tsumugi", TOKYO_EVE_WINDOW));
    assert.equal(early.tokyoVisits.plans.length, 0);
    setState(early); assert(saveToSlot(SAVE_KEY));
    const reloaded = loadFromSlot(SAVE_KEY);
    assert.deepEqual(reloaded.tokyoVisits.wish, { characterId: "tsumugi", dateId: TOKYO_EVE_WINDOW });
    reloaded.day = eve.consultDay;
    const trip = proposeTokyoVisit(reloaded, definitions, "tsumugi");
    assert.equal(trip.date.id, TOKYO_EVE_WINDOW);
    assert(bookTokyoVisit(reloaded, definitions, trip));
    assert.equal(reloaded.tokyoVisits.wish, undefined);
    assert.equal(tokyoVisitDates(tokyo(11), definitions, "tsumugi").length, 0);
  }
  assert.deepEqual(ids(proposeTokyoVisit(tokyo(10), definitions, "tsumugi")), ["d12-noon", "d13-night"], "10日目の相談は前夜の散歩になる");
  assert.deepEqual(ids(proposeTokyoVisit(tokyo(10, 1), definitions, "tsumugi")), ["d12-noon", "d13-night"]);
  assert.deepEqual(ids(proposeTokyoVisit(tokyo(9), definitions, "tsumugi")), ["d11-night", "d12-noon"], "滞在が前夜にかからない訪問は今までどおり");
  assert.deepEqual(ids(proposeTokyoVisit(tokyo(1), definitions, "tsumugi")), ["d3-night", "d4-night"]);
  assert.equal(proposeTokyoVisit(tokyo(11), definitions, "tsumugi"), null, "二日前を過ぎたら約束できない");
  // 約束 → 合流 → 前夜。前夜の相手はその恋人ひとりで、前夜デートの台本が選ばれる。
  const eve = value => tokyoTime(value, TOKYO_FREE_TIMES_V3.find(window => window.id === TOKYO_EVE_WINDOW));
  {
    const value = tokyo(10);
    const proposal = proposeTokyoVisit(value, definitions, "tsumugi");
    assert(bookTokyoVisit(value, definitions, proposal));
    value.day = proposal.meetup.day; value.slot = proposal.meetup.slot;
    assert(completeTokyoVisitAction(value, definitions, value.tokyoVisits.plans[0].id, tokyoTime(value, TOKYO_FREE_TIMES_V3.find(window => window.id === "d12-noon"))));
    value.day = proposal.date.day; value.slot = proposal.date.slot;
    assert.equal(characterRegion(value, definitions, "tsumugi"), "tokyo", "前夜も東京にいる");
    const result = selectChapterThreeEvening(routes, value, definitions, eve(value));
    assert.equal(result.kind, "date"); assert.deepEqual(result.scenes, ["tournament_date_tsumugi"]);
    // 東京に住むましろも恋人なら、同じ場所に恋人が二人いる前夜になる（スティーブに面識が無ければ予定の重なり）。
    value.lovers.push("mashiro"); value.met = { ...value.met, mashiro: true };
    assert.equal(selectChapterThreeEvening(routes, value, definitions, eve(value)).kind, "overlap");
  }
  // 東京に住む恋人（ましろ）は、訪問の約束なしで前夜を一緒に過ごせる。恋人でなければ休む。
  {
    const value = tokyo(13, 1, ["mashiro"]);
    value.met = { ...value.met, mashiro: true };
    const result = selectChapterThreeEvening(routes, value, definitions, eve(value));
    assert.equal(result.kind, "date"); assert.deepEqual(result.scenes, ["tournament_date_mashiro"]);
    assert.equal(selectChapterThreeEvening(routes, value, definitions).kind, "rest", "前夜の窓の外では選ばない");
    value.lovers = [];
    assert.equal(selectChapterThreeEvening(routes, value, definitions, eve(value)).kind, "rest", "友人のましろとは前夜デートにならない");
    value.lovers = ["mashiro"]; value.flags._story_shuraba_unresolved = true;
    assert.equal(selectChapterThreeEvening(routes, value, definitions, eve(value)).kind, "rest", "話し合いが済むまでは誘えない");
  }
}
console.log("PASS: route v3 books an eve date when the stay covers the eve; a Tokyo-resident lover shares the eve without a visit plan");
