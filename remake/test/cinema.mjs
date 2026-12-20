import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";

const source = path => fs.readFile(new URL("../js/" + path, import.meta.url), "utf8");
const context = vm.createContext({});
const discovery = new vm.SourceTextModule(await source("core/cinema-discovery.js"), { context });
await discovery.link(() => { throw new Error("Unexpected dependency"); });
await discovery.evaluate();
const {
  CINEMA, CINEMA_FILMS, CINEMA_FILM_LIST, CINEMA_SELECT,
  cinemaDiscovered, cinemaIntroductionDue, cinemaChapterOpen, cinemaLineup, cinemaFilmByScene,
  cinemaPosterUrl, cinemaFilmSeen, cinemaNextScreening, buildCinemaSelectDialogue,
} = discovery.namespace;
const dialogues = JSON.parse(await fs.readFile(new URL("../../data/dialogue/cinema.json", import.meta.url), "utf8"));
const DB = { dialogues: Object.fromEntries(dialogues.dialogues.map(scene => [scene.dialogue_id, scene])) };
const game = () => ({ chapter: 2, day: 4, slot: 0, phase: "daily", money: 5000, stamina: 80,
  flags: { _samechan_quiet_seat_done: true }, met: { samechan: true }, spotVisits: {}, visitedDay: {} });
const ch4Prep = () => ({ startDay: 40, days: 3 });
let state = game(), result = { cancelled: false }, ready = true, playing = false, enter = async () => {};
let seen = [], rewards = [], notices = [], backgrounds = [], completions = [];
let pickScene = "cinema_first_screening";
let script = DB, lobbyRequests = 0;
const stateModule = new vm.SyntheticModule(["state"], function () { this.setExport("state", state); }, { context });
function replace(value) { state = value; stateModule.setExport("state", value); }
const ports = {
  "../core/state.js": stateModule,
  "../core/data.js": { DB, sceneBg: () => ({ url: "cinema.webp" }), loadCinemaDialogue: async () => script },
  "../core/ui.js": { withScenePreparation: task => task, imageReady: async () => { lobbyRequests++; return ready; }, toast: text => notices.push(text) },
  "../core/stats.js": {
    addMoney: n => state.money += n, addStamina: n => state.stamina += n,
    earnStat: (...args) => rewards.push(args),
    earnSceneCompletion: (id, owner) => { assert.equal(owner, state); completions.push(id); },
  },
  "../core/travel-budget.js": { spendableMoney: value => value.money },
  "../core/transitions.js": { refreshPlaceCue: () => {} },
  "../vn/engine.js": { isPlaying: () => playing, play: async (id, options) => {
    seen.push(id); backgrounds.push(options?.bg); await enter();
    if (result == null || result.cancelled) return result;
    if (id === CINEMA_SELECT) {
      assert(!options.growthScene, "ポスター選択と上映を二重計上しない");
      return { ...result, visited: [CINEMA_SELECT, pickScene] };
    }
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
assert.equal(CINEMA.region, "widehanga");
// 第2章は定番4本（BGU18）＋新作2本、第4章（準備期間）は新作3本、第5章は新作3本のあとに過去の9本。
assert.equal(cinemaLineup({ chapter: 2 }).length, 6);
assert.equal(cinemaLineup({ chapter: 4, flags: { _ch4_prep: ch4Prep() } }).length, 3);
assert.equal(cinemaLineup({ chapter: 5 }).length, 12);
assert.equal(cinemaLineup({ chapter: 1 }).length, 0);
assert.equal(cinemaLineup({ chapter: 3 }).length, 0);
for (const ch of [2, 4, 5]) {
  const films = cinemaLineup({ chapter: ch, flags: ch === 4 ? { _ch4_prep: ch4Prep() } : {} });
  const head = films.slice(0, 3);
  assert.equal(head.filter(item => item.genre === "shark").length, 1, `chapter ${ch} leads with one shark`);
  assert(head.some(item => item.chapter === ch));
}
assert.equal(CINEMA_FILM_LIST.filter(item => item.genre === "shark").length, 3);

// ポスター棚: 新作はオーナーが選んだ1枚ずつ（2026-12-02）、定番3本は同じ刷りの見た目で描いた1枚。その回の上映作品だけを、上映順に並べる。
assert.deepEqual(Object.fromEntries(CINEMA_FILM_LIST.map(item => [item.id, item.poster])), {
  ch2_shark: "poster_ch2_shark_B", ch2_space: "poster_ch2_space", ch2_monster: "poster_ch2_monster", ch2_detective: "poster_ch2_detective",
  ch2_kungfu: "poster_ch2_kungfu_A", ch2_mascot: "poster_ch2_mascot_A", ch4_shark: "poster_ch4_shark_C", ch4_zombie: "poster_ch4_zombie_A",
  ch4_shisha: "poster_ch4_shisha_C", ch5_shark: "poster_ch5_shark_B", ch5_monster: "poster_ch5_monster_A", ch5_champ: "poster_ch5_champ_C",
});
// 画像の実体（12枚・864x1152）は browser/cinema.mjs で見る（quick の checkout に webp は無い）。
for (const [chapter, flags, count] of [[2, {}, 6], [4, { _ch4_prep: ch4Prep() }, 3], [5, {}, 12]]) {
  const visit = { chapter, flags: { ...flags, _cinema_seen_ch2_kungfu: true } };
  const pick = buildCinemaSelectDialogue(visit).lines.find(line => line.type === "choice");
  assert.equal(pick.layout, "posters");
  assert.equal(pick.choices.length, count, `chapter ${chapter} offers ${count}`);
  assert.deepEqual(pick.choices.map(c => c.poster_id), cinemaLineup(visit).map(item => item.id), "offer order kept");
  for (const c of pick.choices) {
    assert.equal(c.next, c.poster_id);
    assert.equal(c.text, CINEMA_FILMS[c.poster_id].title, "the title plate is the existing title");
    assert.equal(c.poster, `img/cinema-posters/${CINEMA_FILMS[c.poster_id].poster}.webp`);
    assert.equal(c.poster, cinemaPosterUrl(c.poster_id));
    assert.equal(c.seen, c.poster_id === "ch2_kungfu", `${c.poster_id} watched badge`);
  }
}
assert.equal(cinemaFilmSeen({ flags: { _cinema_seen_ch5_champ: true } }, CINEMA_FILMS.ch5_champ), true);
assert.equal(cinemaFilmSeen({ flags: {} }, CINEMA_FILMS.ch5_champ), false);
assert.equal(cinemaPosterUrl("ch3_none"), null);
// 上映は紙芝居（BGU18）: どの台本も最初に screen 行があり、背景の差し替え（bg 行）は使わない。
// 1本の作品の上映は、同じ作品の場面だけを映す（場面の一覧は core/scene-art.js・dot_art.mjs が確かめる）。
const screenings = new Set();
for (const item of CINEMA_FILM_LIST) {
  for (const id of item.screenings) {
    assert(DB.dialogues[id]?.lines?.length, id);
    assert(!screenings.has(id), `${id} belongs to one film`); screenings.add(id);
    assert.equal(DB.dialogues[id].metadata.cinema_film, item.screen, id);
    assert.equal(DB.dialogues[id].lines[0].type, "screen", id);
    assert(!DB.dialogues[id].lines.some(line => line.type === "bg"), id);
  }
}
assert.deepEqual([...screenings].sort(), dialogues.dialogues.filter(d => d.metadata?.cinema_film).map(d => d.dialogue_id).sort(),
  "every screening script is reachable from the poster shelf");
// 同じ作品を選ぶたびに次の上映へ。最後まで観たら最初に戻る。最初のサメ映画は従来どおり cinema_first_screening。
assert.equal(cinemaNextScreening({ flags: {} }, CINEMA_FILMS.ch2_shark), "cinema_first_screening");
assert.equal(cinemaNextScreening({ flags: { _cinema_seen_ch2_shark: true } }, CINEMA_FILMS.ch2_shark), "cinema_first_screening");
assert.equal(cinemaNextScreening({ flags: { _cinema_count_ch2_shark: 1 } }, CINEMA_FILMS.ch2_shark), "cinema_handmade_shark");
assert.equal(cinemaNextScreening({ flags: { _cinema_count_ch2_shark: 3 } }, CINEMA_FILMS.ch2_shark), "cinema_first_screening");
assert.equal(cinemaNextScreening({ flags: { _cinema_count_ch4_zombie: 5 } }, CINEMA_FILMS.ch4_zombie), "cinema_ch4_zombie");
{
  const select = buildCinemaSelectDialogue({ chapter: 2, flags: { _cinema_count_ch2_space: 1 } });
  assert.equal(JSON.stringify(select.lines[0]), JSON.stringify({ type: "screen", scene: "off" }), "the screen stays dark while choosing");
  assert.equal(select.branches.ch2_space[0].next_id, "cinema_space_radio");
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
{
  const owner = unlocked();
  const previousRequests = lobbyRequests, previousPlays = seen.length;
  let release;
  script = new Promise(resolve => { release = resolve; });
  const opening = visitCinema();
  assert.equal(lobbyRequests, previousRequests + 1, "台本を待つ間に客席を読み始める");
  assert.equal(await visitCinema(), false, "準備中は二重に入れない");
  assert.equal(lobbyRequests, previousRequests + 1);
  assert.equal(seen.length, previousPlays, "台本が来るまで上映しない");
  unlocked(); // 通信中に別のセーブへ
  release(DB);
  assert.equal(await opening, false);
  assert.equal(seen.length, previousPlays);
  assert.equal(owner.money, 5000);
  assert.equal(state.money, 5000);
  script = DB;
}
unlocked(); result = { cancelled: false }; ready = false;
const beforeMissing = structuredClone(state);
assert.equal(await visitCinema(), false); assert.deepEqual(state, beforeMissing); assert.equal(notices.length, 1);
ready = true;
{
  unlocked(); state.flags._cinema_count_ch2_shark = 1;
  const next = DB.dialogues.cinema_handmade_shark;
  const before = structuredClone(state), plays = seen.length;
  delete DB.dialogues.cinema_handmade_shark;
  assert.equal(await visitCinema(), false);
  assert.equal(seen.length, plays, "次の上映の台本が欠けていれば、選択画面に進まない");
  assert.deepEqual(state, before);
  DB.dialogues.cinema_handmade_shark = next;
}
unlocked(); enter = async () => { throw new Error("VN failure"); };
const beforeThrow = structuredClone(state);
await assert.rejects(visitCinema(), /VN failure/); assert.deepEqual(state, beforeThrow);
enter = async () => {}; // throwing must release the in-flight guard
assert.equal(await visitCinema(), true);
completions = [];
unlocked(); const previous = state;
enter = async () => replace(game());
assert.equal(await visitCinema(), false); assert.equal(previous.money, 5000); assert.equal(state.money, 5000);
unlocked(); enter = async () => state.day++;
assert.equal(await visitCinema(), false); assert.equal(state.money, 5000);
unlocked(); const signal = { aborted: false };
enter = async () => { signal.aborted = true; };
assert.equal(await visitCinema({ signal }), false); assert.equal(state.money, 5000);
unlocked(); enter = async () => {}; pickScene = "missing-screening";
const noFilm = structuredClone(state);
assert.equal(await visitCinema(), false);
assert.deepEqual(state, noFilm, "上映に進まなければ精算しない");
assert.deepEqual(completions, [], "中断やLOADでは完読を記録しない");
unlocked(); enter = async () => { assert.equal(await visitCinema(), false, "re-entrant call"); };
rewards = []; seen = []; completions = []; pickScene = "cinema_first_screening";
assert.equal(await visitCinema(), true);
assert.equal(state.money, 4000); assert.equal(state.stamina, 72);
assert.equal(state.spotVisits.rojiura_cinema, 1);
assert.equal(state.flags._cinema_seen_ch2_shark, true);
assert.equal(state.flags._cinema_count_ch2_shark, 1, "the next shark visit plays the next screening");
assert.equal(state.slot, 0, "calendar owns slot advancement");
assert.deepEqual(rewards, [["insight", 4]], "candidate for existing paidAction, not direct growth");
assert.equal(seen.at(-1), CINEMA_SELECT);
assert.equal(backgrounds.at(-1), CINEMA.bg);
assert.equal(await visitCinema(), false, "completed action cannot be charged twice");

assert.deepEqual(completions, ["cinema_first_screening"]);

// 旧セーブは選択画面が既読。上映の巡回を復元し、未読の2本にだけ完読を付ける。
unlocked();
state.growth = { read: [CINEMA_SELECT] };
state.flags._cinema_seen_ch2_shark = true;
completions = [];
for (const scene of ["cinema_first_screening", "cinema_handmade_shark", "cinema_sound_before_shadow", "cinema_first_screening"]) {
  replace(structuredClone(state));
  state.day++;
  pickScene = scene;
  assert.equal(await visitCinema(), true);
}
assert.equal(state.flags._cinema_count_ch2_shark, 4);
assert.deepEqual(completions, ["cinema_handmade_shark", "cinema_sound_before_shadow"]);

// 各章の作品（第5章は過去作込み）を選んで、精算を一度だけ行う。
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
    seen = []; rewards = []; completions = [];
    assert.equal(await visitCinema(), true, scene);
    assert.equal(seen.at(-1), CINEMA_SELECT);
    assert.equal(state.money, 4000);
    const film = cinemaFilmByScene[scene];
    assert.equal(state.flags[film.seenFlag], true, scene);
    assert.deepEqual(completions, [scene]);
  }
}
// 見た作品も、次の訪問でもう一度選べる。料金と精算は訪問ごと、作品の記録は立ったまま。
unlocked(); state.flags._cinema_seen_ch2_kungfu = true; pickScene = "cinema_ch2_kungfu";
completions = [];
assert.equal(buildCinemaSelectDialogue(state).lines.at(-1).choices.find(c => c.next === "ch2_kungfu").seen, true);
assert.equal(await visitCinema(), true, "rewatch is allowed");
assert.equal(state.money, 4000);
assert.equal(state.flags._cinema_seen_ch2_kungfu, true);
assert.deepEqual(completions, [], "旧セーブで観た1話完結の映画は再上映で読了EXPを配らない");
assert.equal(Object.keys(CINEMA_FILMS).length, 12, "four classics and eight new films (three of them shark films)");
console.log("[cinema] chapter gates, lineup, choice visit, funds/slots, cancel/missing/throw/LOAD/abort, re-entry, once-only settlement: PASS");
