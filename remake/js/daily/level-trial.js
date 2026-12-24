// ?trial=skills : 通常の地図・会話・育成タブで、次の一回の交流から習得を試せる状態。
import { enterEphemeralState, newState } from "../core/state.js";
import { ensureGrowth, totalExpFor, MAX_LEVEL } from "../core/growth.js";
import { addOwnRecipe, setSoulRecipe } from "../core/own-recipes.js";
import { AFFINITY_RANK_PTS } from "../core/stats.js";
import { clearScreen } from "../core/ui.js";
import { setupHooks, NIGHT_EVENTS } from "../chapters/ch1.js";
import { runDaily } from "./calendar.js";
import { openMenu } from "./menu.js";

export function openLevelTrial() {
  const s = newState();
  Object.assign(s, { phase: "daily", day: 8, slot: 0, weatherSeed: 3 });
  Object.assign(s.flags, {
    _morning_8: true, _errand_scout_done: true, _delivery_adam_done: true, _delivery_minto_done: true,
    _delivery_report_done: true, _c_station_registered: true, _ch1_day3_kannon_done: true,
    _kannon_growth_intro_done: true, _vertical_map_tutorial_done: true, _award_tutorial: 4,
    _lime_tut: 1, _lime_opened: true, _ev_first_practice: true, _ev_midcheck: true,
    _tsumugi_contest_progress: true, _ev_salaryman: true, _axe_bar_rumor_done: true,
  });
  const friends = ["naru", "adam", "minto"];
  for (const id of friends) {
    s.met[id] = true;
    s.affinity[id] = AFFINITY_RANK_PTS[5] - 1;
    s.story[id] = s.visits[id] = 3;
    s.flags[`_spot_guide_${id}`] = s.flags[`known_name_${id}`] = true;
  }
  const restore = enterEphemeralState(s);
  const g = ensureGrowth(s);
  g.firsts.people = friends;
  // &level=49 や &level=98 で次の節目の直前から試せる。通常の進行や保存には持ち込まない。
  const query = new URLSearchParams(location.search);
  const level = Number(query.get("level"));
  const book = query.get("book") === "soul";
  if (book) {
    // この試遊だけの持ち物。配合の切り替えと大会の規定量への換算をすぐ試せる。
    s.flavors = ["lemon", "mint", "double_apple"];
    s.flavorStock = { lemon: 50, mint: 50, double_apple: 50 };
    addOwnRecipe(s, { name: "夜更けの林檎", mix: { double_apple: 8, lemon: 4 } });
    const entry = addOwnRecipe(s, { name: "宵待ちレモン", mix: { lemon: 8, mint: 4 } });
    setSoulRecipe(s, entry.id);
  }
  g.level = Number.isInteger(level) && level >= 1 && level <= MAX_LEVEL ? level : 3;
  g.xp = g.settledXp = g.level === MAX_LEVEL ? totalExpFor(MAX_LEVEL) : totalExpFor(g.level + 1) - 10;
  ensureGrowth(s);
  setupHooks();
  clearScreen();
  let first = true;
  const finished = runDaily({
    nightEvents: NIGHT_EVENTS,
    mapOptions: () => ({ onShown: () => {
      if (!first) return;
      first = false;
      void openMenu({ tab: book ? "items" : "status", recipes: book });
    } }),
  }).finally(restore);
  return { finished };
}
