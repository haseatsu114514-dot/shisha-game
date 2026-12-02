import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";

const source = path => fs.readFile(new URL("../js/" + path, import.meta.url), "utf8");
const context = vm.createContext({});
const discovery = new vm.SourceTextModule(await source("core/cinema-discovery.js"), { context });
await discovery.link(() => { throw new Error("Unexpected dependency"); });
await discovery.evaluate();
const {
  CINEMA, CINEMA_FILMS, CINEMA_FILM_LIST, CINEMA_SELECT, CINEMA_LOBBY_BG,
  cinemaDiscovered, cinemaIntroductionDue, cinemaChapterOpen, cinemaLineup, cinemaFilmByScene,
  CINEMA_POSTER_PICKS, cinemaPosterUrl, cinemaFilmSeen, buildCinemaSelectDialogue,
} = discovery.namespace;
const dialogues = JSON.parse(await fs.readFile(new URL("../../data/dialogue/cinema.json", import.meta.url), "utf8"));
const DB = { dialogues: Object.fromEntries(dialogues.dialogues.map(scene => [scene.dialogue_id, scene])) };
const game = () => ({ chapter: 2, day: 4, slot: 0, phase: "daily", money: 5000, stamina: 80,
  flags: { _samechan_quiet_seat_done: true }, met: { samechan: true }, spotVisits: {}, visitedDay: {} });
const ch4Prep = () => ({ startDay: 40, days: 3 });
let state = game(), result = { cancelled: false }, ready = true, playing = false, enter = async () => {};
let seen = [], rewards = [], notices = [], backgrounds = [], completions = [];
let pickScene = "cinema_ch2_shark";
const stateModule = new vm.SyntheticModule(["state"], function () { this.setExport("state", state); }, { context });
function replace(value) { state = value; stateModule.setExport("state", value); }
const ports = {
  "../core/state.js": stateModule,
  "../core/data.js": { DB, sceneBg: () => ({ url: "cinema.webp" }), loadCinemaDialogue: async () => DB },
  "../core/ui.js": { withScenePreparation: task => task, imageReady: async () => ready, toast: text => notices.push(text) },
  "../core/stats.js": {
    addMoney: n => state.money += n, addStamina: n => state.stamina += n,
    earnStat: (...args) => rewards.push(args),
  },
  "../core/travel-budget.js": { spendableMoney: value => value.money },
  "../vn/engine.js": { isPlaying: () => playing, play: async (id, options) => {
    seen.push(id); backgrounds.push(options?.bg); await enter();
    if (result == null || result.cancelled) return result;
    if (id === CINEMA_SELECT) return { ...result, visited: [CINEMA_SELECT, pickScene] };
    return result;
  } },
  "../core/cinema-discovery.js": discovery,
};
const module = new vm.SourceTextModule(await source("daily/cinema.js"), { context });
await module.link(id => {
  const port = ports[id]; assert(port, id);
  return port instanceof vm.Module ? port : new vm.SyntheticModule(Object.keys(port), function () {
    for (const [key, value] of Object.entries(port)) this.setExport(key, value);
  }, { context });
});
await module.evaluate();
const { cinemaSpot, visitCinema, readCinemaIntroduction } = module.namespace;

assert(cinemaIntroductionDue(state));
for (const patch of [{ chapter: 1 }, { chapter: 3 }, { phase: "story" }, { met: {} }, { flags: {} }]) {
  assert(!cinemaIntroductionDue({ ...game(), ...patch }), JSON.stringify(patch));
}
assert(!cinemaIntroductionDue({ ...game(), flags: { _samechan_quiet_seat_done: true, _samechan_cinema_introduced: true } }));
assert(!cinemaDiscovered({ ...game(), story: { samechan: 999 }, spotVisits: { rojiura_cinema: 99 } }));
assert(!cinemaDiscovered({ ...game(), chapter: 1, flags: { _samechan_cinema_introduced: true } }));
assert(!cinemaDiscovered({ ...game(), chapter: 3, flags: { _samechan_cinema_introduced: true } }));
assert(cinemaChapterOpen({ chapter: 2 }));
assert(!cinemaChapterOpen({ chapter: 1 }));
assert(!cinemaChapterOpen({ chapter: 3, flags: { _ch3_prep: { startDay: 1, days: 3 } } }));
assert(cinemaChapterOpen({ chapter: 4, flags: { _ch4_prep: ch4Prep() } }));
assert(!cinemaChapterOpen({ chapter: 4, flags: { _ch4_prep: { ...ch4Prep(), departed: true } } }));
assert(!cinemaChapterOpen({ chapter: 4 }));
assert(cinemaChapterOpen({ chapter: 5 }));
assert.equal(CINEMA.region, "home");
assert.equal(cinemaLineup({ chapter: 2 }).length, 3);
assert.equal(cinemaLineup({ chapter: 4, flags: { _ch4_prep: ch4Prep() } }).length, 3);
assert.equal(cinemaLineup({ chapter: 5 }).length, 9);
assert.equal(cinemaLineup({ chapter: 1 }).length, 0);
assert.equal(cinemaLineup({ chapter: 3 }).length, 0);
for (const ch of [2, 4, 5]) {
  const films = cinemaLineup({ chapter: ch, flags: ch === 4 ? { _ch4_prep: ch4Prep() } : {} });
  const head = films.slice(0, 3);
  assert.equal(head.filter(item => item.genre === "shark").length, 1, `chapter ${ch} leads with one shark`);
  assert(head.some(item => item.chapter === ch));
}
assert.equal(CINEMA_FILM_LIST.filter(item => item.genre === "shark").length, 3);

// ポスター棚: オーナーが選んだ1枚ずつ（2026-12-02）。その回の上映作品だけを、上映順に並べる。
assert.deepEqual({ ...CINEMA_POSTER_PICKS }, {
  ch2_shark: "B", ch2_kungfu: "A", ch2_mascot: "A", ch4_shark: "C", ch4_zombie: "A", ch4_shisha: "C",
  ch5_shark: "B", ch5_monster: "A", ch5_champ: "C",
});
// 画像の実体（9枚だけ・864x1152）は browser/cinema.mjs で見る（quick の checkout に webp は無い）。
for (const [chapter, flags, count] of [[2, {}, 3], [4, { _ch4_prep: ch4Prep() }, 3], [5, {}, 9]]) {
  const visit = { chapter, flags: { ...flags, _cinema_seen_ch2_kungfu: true } };
  const pick = buildCinemaSelectDialogue(visit).lines.find(line => line.type === "choice");
  assert.equal(pick.layout, "posters");
  assert.equal(pick.choices.length, count, `chapter ${chapter} offers ${count}`);
  assert.deepEqual(pick.choices.map(c => c.poster_id), cinemaLineup(visit).map(item => item.id), "offer order kept");
  for (const c of pick.choices) {
    assert.equal(c.next, c.poster_id);
    assert.equal(c.text, CINEMA_FILMS[c.poster_id].title, "the title plate is the existing title");
    assert.equal(c.poster, `img/cinema-posters/poster_${c.poster_id}_${CINEMA_POSTER_PICKS[c.poster_id]}.webp`);
    assert.equal(c.poster, cinemaPosterUrl(c.poster_id));
    assert.equal(c.seen, c.poster_id === "ch2_kungfu", `${c.poster_id} watched badge`);
  }
}
assert.equal(cinemaFilmSeen({ flags: { _cinema_seen_ch5_champ: true } }, CINEMA_FILMS.ch5_champ), true);
assert.equal(cinemaFilmSeen({ flags: {} }, CINEMA_FILMS.ch5_champ), false);
assert.equal(cinemaPosterUrl("ch3_none"), null);
for (const item of CINEMA_FILM_LIST) {
  assert(DB.dialogues[item.scene]?.lines?.length, item.scene);
  assert.equal(item.shots.length, 3);
  const bgs = DB.dialogues[item.scene].lines.filter(line => line.type === "bg").map(line => line.bg);
  assert.deepEqual(bgs, [...item.shots], item.scene);
}

for (const value of [null, undefined, { cancelled: true }]) {
  replace(game()); result = value; const before = structuredClone(state);
  assert.equal(await readCinemaIntroduction(), false); assert.deepEqual(state, before);
}
replace(game()); result = { cancelled: false }; enter = async () => {};
const beforeIntroduction = structuredClone(state);
assert.equal(await readCinemaIntroduction(), true);
assert.deepEqual(state, beforeIntroduction, "reading alone does not commit unlock or visit");
replace(game()); enter = async () => replace(game());
assert.equal(await readCinemaIntroduction(), false, "LOAD prevents introduction commit");
replace(game()); enter = async () => { throw new Error("missing renderer"); };
await assert.rejects(readCinemaIntroduction(), /missing renderer/);
enter = async () => {}; assert.equal(await readCinemaIntroduction(), true, "exception releases guard");
replace(game()); const introSignal = { aborted: false };
enter = async () => { introSignal.aborted = true; };
assert.equal(await readCinemaIntroduction({ signal: introSignal }), false);
replace(game()); enter = async () => { assert.equal(await readCinemaIntroduction(), false); };
assert.equal(await readCinemaIntroduction(), true, "introduction is not re-entrant");
enter = async () => {};
replace({ ...game(), chapter: 1 }); assert.equal(cinemaSpot(), null);
replace({ ...game(), chapter: 3 }); assert.equal(cinemaSpot(), null);
replace({ ...game(), chapter: 4 }); assert.equal(cinemaSpot(), null);
replace({ ...game(), chapter: 4, flags: { ...game().flags, _ch4_prep: ch4Prep() } });
assert.equal(cinemaSpot().id, CINEMA.id);
replace(game()); assert.equal(cinemaSpot().id, CINEMA.id);
assert.equal(await visitCinema(), false, "direct entry remains locked");
const unlocked = () => { replace(game()); state.flags._samechan_cinema_introduced = true; return state; };
for (const patch of [{ money: 999 }, { slot: 2 }, { phase: "story" }, { chapter: 1 }, { chapter: 3 }, { visitedDay: { rojiura_cinema: 4 } }]) {
  Object.assign(unlocked(), patch);
  const before = structuredClone(state);
  assert.equal(await visitCinema(), false);
  assert.deepEqual(state, before);
}
unlocked(); Object.assign(state, { chapter: 4, flags: { ...state.flags, _ch4_prep: { ...ch4Prep(), departed: true } } });
assert.equal(await visitCinema(), false);
for (const value of [null, undefined, { cancelled: true }]) {
  unlocked(); result = value; const before = structuredClone(state);
  assert.equal(await visitCinema(), false); assert.deepEqual(state, before);
}
unlocked(); result = { cancelled: false }; ready = false;
const beforeMissing = structuredClone(state);
assert.equal(await visitCinema(), false); assert.deepEqual(state, beforeMissing); assert.equal(notices.length, 1);
ready = true;
unlocked(); enter = async () => { throw new Error("VN failure"); };
const beforeThrow = structuredClone(state);
await assert.rejects(visitCinema(), /VN failure/); assert.deepEqual(state, beforeThrow);
enter = async () => {}; // throwing must release the in-flight guard
assert.equal(await visitCinema(), true);
unlocked(); const previous = state;
enter = async () => replace(game());
assert.equal(await visitCinema(), false); assert.equal(previous.money, 5000); assert.equal(state.money, 5000);
unlocked(); enter = async () => state.day++;
assert.equal(await visitCinema(), false); assert.equal(state.money, 5000);
unlocked(); const signal = { aborted: false };
enter = async () => { signal.aborted = true; };
assert.equal(await visitCinema({ signal }), false); assert.equal(state.money, 5000);
unlocked(); enter = async () => { assert.equal(await visitCinema(), false, "re-entrant call"); };
rewards = []; seen = []; completions = []; pickScene = "cinema_ch2_shark";
assert.equal(await visitCinema(), true);
assert.equal(state.money, 4000); assert.equal(state.stamina, 72);
assert.equal(state.spotVisits.rojiura_cinema, 1);
assert.equal(state.flags._cinema_seen_ch2_shark, true);
assert.equal(state.slot, 0, "calendar owns slot advancement");
assert.deepEqual(rewards, [["insight", 4]], "candidate for existing paidAction, not direct growth");
assert.equal(seen.at(-1), CINEMA_SELECT);
assert.equal(backgrounds.at(-1), CINEMA_LOBBY_BG);
assert.equal(await visitCinema(), false, "completed action cannot be charged twice");

// 各章の3本（第5章は過去作込み）を選んで、精算を一度だけ行う。
for (const [chapter, flags, scenes] of [
  [2, {}, cinemaLineup({ chapter: 2 }).map(item => item.scene)],
  [4, { _ch4_prep: ch4Prep() }, cinemaLineup({ chapter: 4, flags: { _ch4_prep: ch4Prep() } }).map(item => item.scene)],
  [5, {}, cinemaLineup({ chapter: 5 }).map(item => item.scene)],
]) {
  for (const scene of scenes) {
    unlocked();
    state.chapter = chapter;
    Object.assign(state.flags, flags, { _samechan_cinema_introduced: true });
    pickScene = scene;
    seen = []; rewards = [];
    assert.equal(await visitCinema(), true, scene);
    assert.equal(seen.at(-1), CINEMA_SELECT);
    assert.equal(state.money, 4000);
    const film = cinemaFilmByScene[scene];
    assert.equal(state.flags[film.seenFlag], true, scene);
  }
}
// 見た作品も、次の訪問でもう一度選べる。料金と精算は訪問ごと、作品の記録は立ったまま。
unlocked(); state.flags._cinema_seen_ch2_kungfu = true; pickScene = "cinema_ch2_kungfu";
assert.equal(buildCinemaSelectDialogue(state).lines.at(-1).choices.find(c => c.next === "ch2_kungfu").seen, true);
assert.equal(await visitCinema(), true, "rewatch is allowed");
assert.equal(state.money, 4000);
assert.equal(state.flags._cinema_seen_ch2_kungfu, true);
assert.equal(Object.keys(CINEMA_FILMS).length, 9, "three shark films and six others");
console.log("[cinema] chapter gates, lineup, choice visit, funds/slots, cancel/missing/throw/LOAD/abort, re-entry, once-only settlement: PASS");
