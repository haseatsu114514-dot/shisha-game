// 優勝後の二日間。大会前と同じ地図・営業時間・通いの小会話を使い、本筋の配達や試作は開かない。
import { state, timeOfDay } from "../core/state.js";
import { DB, bgUrl } from "../core/data.js";
import { readDialogues } from "../core/chapter-data.js";
import { toast, refreshWeather } from "../core/ui.js";
import { addMoney, addStamina, paidAction } from "../core/stats.js";
import { chooseSpot } from "../daily/map.js";
import { spotAvailability } from "../daily/spot-access.js";
import { bgRef, facilityGrowth } from "../daily/spots.js";
import { CH3_TOKYO_SPOTS, goOuting } from "./ch3-tokyo-daily.js";
import { OUTING_DIALOGUE_IDS, TOKYO_OUTINGS, chapterThreeOutingCandidates, outingCounts } from "./ch3-outing-progress.js";
import { tokyoBreakOpen } from "./ch3-aftermath-progress.js";

const places = ["enmaku", "steve", "volk", "park", "room"];

export async function visitAfterVictory() {
  const owner = state;
  const current = () => state === owner && tokyoBreakOpen(owner);
  const outings = owner.flags._ch3_intro ? chapterThreeOutingCandidates(owner) : TOKYO_OUTINGS.filter(o => o.repeat);
  const spots = CH3_TOKYO_SPOTS.filter(s => places.includes(s.place) && (!s.met || owner.met[s.met]))
    .map(s => ({ ...s, cost: s.fee || 0, hasNew: () => outings.some(o => o.place === s.place && o.affinityWith && !outingCounts(owner)[o.id]) }));
  refreshWeather();
  const choice = await chooseSpot({
    regionId: "tokyo", allowBattle: true, notice: "帰る前に、どこに寄ろう。",
    regions: [{ id: "tokyo", label: "東京", background: () => bgUrl(`bg_tokyo_map_${timeOfDay()}`), spots: () => spots }],
  });
  if (!current()) return false;
  if (choice?.battle) {
    const { runRivalBattle } = await import("../daily/rival-battle.js");
    if (current()) await runRivalBattle(choice.battle, { isCurrent: current, bg: bgRef(choice.background) });
    return false; // 練習試合は大会前と同じく、行動もお金も使わない。
  }
  const spot = spots.find(s => s.id === String(choice).split(":")[0]);
  if (!spot || !spotAvailability(spot).ok) return false;
  if (spot.place === "room") {
    addStamina(spot.stamina);
    return true;
  }
  if (spot.fee && state.stamina <= 0) { toast("体力が残っていない。少し休もう。"); return false; }
  // 来店は好感度が進む外出だけ。行動を使わない寄り道の台本には入店料を取らない。
  const outing = outings.find(o => o.place === spot.place && o.id !== "enmaku_notes")
    || TOKYO_OUTINGS.find(o => o.place === spot.place && o.regular);
  if (!outing) return false;
  if (!OUTING_DIALOGUE_IDS.every(id => DB.dialogues[id])) {
    const scripts = await readDialogues("ch3_outings", OUTING_DIALOGUE_IDS);
    if (!current()) return false;
    Object.assign(DB.dialogues, scripts);
  }
  const { value } = await paidAction(() => goOuting(outing, () => state.stamina > 0, owner), {
    ...facilityGrowth(spot), consumed: result => result.used && spot.walk,
    exp: result => result.exp || { key: spot.id, place: spot.id },
  });
  if (!value.used || !current()) return false;
  if (spot.fee) addMoney(-spot.fee, { shishaShop: true });
  state.visitedDay[spot.id] = state.day;
  return true;
}
