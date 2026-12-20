import { state } from "../core/state.js";
import { DB, sceneBg, loadCinemaDialogue } from "../core/data.js";
import { imageReady, toast, withScenePreparation } from "../core/ui.js";
import { refreshPlaceCue } from "../core/transitions.js";
import { addMoney, addStamina, earnStat, earnSceneCompletion } from "../core/stats.js";
import { spendableMoney } from "../core/travel-budget.js";
import { play, isPlaying } from "../vn/engine.js";
import {
  CINEMA, CINEMA_INTRO, CINEMA_SELECT,
  cinemaDiscovered, cinemaIntroductionDue, cinemaChapterOpen,
  cinemaLineup, cinemaFilmByScene, cinemaFilmSeen, cinemaNextScreening, cinemaScreeningCount, buildCinemaSelectDialogue,
} from "../core/cinema-discovery.js";

const active = new WeakSet();
const introductions = new WeakSet();
const stamp = game => `${game.chapter}:${game.day}:${game.slot}`;
export const cinemaSpot = () => cinemaChapterOpen(state) ? CINEMA : null;

/** 紹介の前に、来店の記録を書き始めてもよいか確かめる。 */
export async function prepareCinemaIntroduction(signal) {
  const owner = state, before = stamp(owner);
  const loaded = await withScenePreparation(loadCinemaDialogue().then(() => true, () => false));
  if (state !== owner || stamp(state) !== before || signal?.aborted || isPlaying()) return false;
  if (loaded && DB.dialogues[CINEMA_INTRO]?.lines?.length) return true;
  toast("映画館の話を読み込めませんでした。もう一度お試しください。");
  return false;
}

/** 読了結果だけを返す。解放flag・料金・行動の確定は自主訪問callerに一緒に任せる。 */
export async function readCinemaIntroduction({ signal = null } = {}) {
  if (!cinemaIntroductionDue(state) || signal?.aborted || isPlaying() || introductions.has(state)) return false;
  const owner = state;
  if (!await prepareCinemaIntroduction(signal) || state !== owner || !cinemaIntroductionDue(state)
    || signal?.aborted || isPlaying() || introductions.has(state)) return false;
  const before = stamp(owner);
  introductions.add(owner);
  try {
    const result = await play(CINEMA_INTRO, { signal });
    return state === owner && stamp(state) === before && !signal?.aborted
      && !!result && !result.cancelled && cinemaIntroductionDue(state);
  } finally { introductions.delete(owner); }
}

/** calendarのpaidAction内で呼ぶ。正常読了後だけ精算し、枠と保存はcalendarに返す。 */
export async function visitCinema({ signal = null } = {}) {
  if (!cinemaDiscovered(state) || !cinemaChapterOpen(state) || state.phase !== "daily" || ![0, 1].includes(state.slot)
    || isPlaying() || signal?.aborted || active.has(state)) return false;
  const owner = state, visitStamp = stamp(owner);
  const current = () => state === owner && stamp(state) === visitStamp
    && state.phase === "daily" && !signal?.aborted;
  if (state.flags._cinema_visit === visitStamp || state.visitedDay.rojiura_cinema === state.day
    || spendableMoney(state) < CINEMA.cost) return false;
  // 選ぶ間に必要なのは客席だけ。作品の絵は選択後、台本の screen 行で読む。
  const lobby = sceneBg(CINEMA.bg, "day").url;
  if (!lobby) return false;
  active.add(owner);
  try {
    const ready = await withScenePreparation(Promise.all([
      loadCinemaDialogue(), imageReady(lobby, 4000),
    ]).then(([, imageLoaded]) => imageLoaded, () => false));
    if (!current() || isPlaying() || !cinemaDiscovered(state) || state.flags._cinema_visit === visitStamp
      || state.visitedDay.rojiura_cinema === state.day || spendableMoney(state) < CINEMA.cost) return false;
    const lineup = cinemaLineup(state);
    if (!ready || !lineup.length || lineup.some(item => !DB.dialogues[cinemaNextScreening(state, item)]?.lines?.length)) {
      toast("上映を始められませんでした。街へ戻ります");
      return false;
    }
    DB.dialogues[CINEMA_SELECT] = buildCinemaSelectDialogue(state);
    refreshPlaceCue("rojiura_cinema");
    const result = await play(CINEMA_SELECT, { bg: CINEMA.bg, signal });
    if (!current() || !result || result.cancelled || !cinemaDiscovered(state)
      || spendableMoney(state) < CINEMA.cost) return false;
    const screening = result.visited?.find(id => cinemaFilmByScene[id]);
    const film = cinemaFilmByScene[screening];
    if (!lineup.includes(film) || screening !== cinemaNextScreening(state, film)) return false;
    const watched = cinemaScreeningCount(state, film);
    // 旧セーブで鑑賞済みの印しかない作品は、最初の上映を既読として扱う。
    const unread = watched === 0 ? !cinemaFilmSeen(state, film) : watched < film.screenings.length;
    const count = state.spotVisits?.rojiura_cinema || 0;
    addMoney(-CINEMA.cost);
    addStamina(CINEMA.stamina);
    (state.spotVisits ||= {}).rojiura_cinema = count + 1;
    state.flags._cinema_visit = visitStamp;
    state.flags[film.seenFlag] = true;
    state.flags[film.countFlag] = watched + 1;
    // ポスター選択の共通台本には付けず、観た上映ごとに完読を記録。旧セーブの再上映も除く。
    if (unread) earnSceneCompletion(screening, owner);
    earnStat(CINEMA.stat, 4);
    return true;
  } finally { active.delete(owner); }
}
