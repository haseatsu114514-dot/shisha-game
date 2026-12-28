// 内省（SPEC 第2版 2.8）: 参拝の場所で静かに振り返ると、学んだことが火になる。
// 時間を使わない（行動の回数も体力も減らない）。大会前夜に火種が残っていれば、強制の場面で盤を開く。
import { state, save, timeOfDay } from "../core/state.js";
import { play } from "../vn/engine.js";
import { growthEnabled, growthView, openGrowthBoard } from "../core/growth.js";
import { levelGrowth } from "../core/growth-mode.js";
import { hasUsableHidane } from "../core/growth-board.js";
import { starterPending } from "./growth-board-tutorial.js";
import { openingStatus, MOSQUE_VISITING_HOURS } from "./spot-hours.js";

/** 場所ごとの場面と背景。新設の弁天堂・モスクの背景は画像が届くまで近い背景で代える */
export const REFLECT_PLACES = {
  kannon: { scene: "reflect_kannon", bg: "bg_kannon", label: "観音堂" },
  // 東京は公園の池に浮かぶ弁天堂（IR26・SBD98）。昼夜で bg_tokyo_benten_{day,night} に切り替わる。id の tokyo_shrine は仮置きの「路地裏の神社」の時のまま（互換）
  tokyo_shrine: { scene: "reflect_tokyo_shrine", bg: "bg_tokyo_benten", label: "池の弁天堂" },
  dubai_mosque: { scene: "reflect_dubai_mosque", bg: "res://assets/backgrounds/bg_dubai_map_dusk.png", label: "見学できるモスク", ...MOSQUE_VISITING_HOURS },
  dubai_waterside: { scene: "reflect_dubai_waterside", bg: "res://assets/backgrounds/bg_dubai_map_dusk.png", label: "モスクの見える水辺" },
  inn_window: { scene: "reflect_inn_window", bg: "res://assets/backgrounds/bg_ch3_hotel_night.png", label: "宿の窓辺" },
};

/** 参拝や見学はいつでも選べる。開場時間は場所ごとに確かめる。 */
export const canReflect = (s = state) => !!s && growthEnabled() && (levelGrowth() || hasUsableHidane(growthView(s), s));
export const canReflectAt = (place, s = state) => canReflect(s) || (place === "kannon" && !!s && growthEnabled() && starterPending(s));

/** DAY3はスミの案内、地図からは境内の小話。章末に立ち寄った時は参拝だけ。 */
export async function visitKannondo({ direct = false, onExit = null, courtyard = null } = {}) {
  const owner = state;
  if (!owner || !growthEnabled()) return false;
  const automatic = levelGrowth();
  if (automatic && !direct && !courtyard) {
    await reflectAt("kannon");
    return state === owner;
  }
  const { chapter, day, slot, phase } = owner;
  const current = () => state === owner && growthEnabled()
    && owner.chapter === chapter && owner.day === day && owner.slot === slot && owner.phase === phase;
  const { bg, label } = REFLECT_PLACES.kannon;
  // 初回の強制移動は、導入会話の背景切り替えに任せて二度切り替えない。
  if (!direct || owner.flags._kannon_growth_intro_done) {
    const { sceneBg } = await import("../core/data.js");
    const { setBg, dropRetired } = await import("../core/ui.js");
    if (!current()) return false;
    const { url, tint } = sceneBg(bg, timeOfDay());
    await setBg(url, { tint, fast: true });
    if (!current()) return false;
    dropRetired();
  }
  if (!direct) {
    const { modal } = await import("../core/ui.js");
    if (!current()) return false;
    const intro = automatic ? "境内の小話は一日一回。" : "火種で心得の盤のマスを灯せる。";
    const go = await modal({ title: label, className: "kannondo-dialog", body: `${intro} 時間も体力も使わない。${courtyard?.why ? `<br>${courtyard.why}。` : ""}`, options: [
      ...(automatic ? [] : [{ label: "盤を開く", value: true, primary: true, test: "kannon-reflect" }]),
      ...(courtyard && !courtyard.why ? [{ label: "境内の小話を読む", value: "courtyard", test: "kannon-visit" }] : []),
      { label: "戻る", value: false, test: "kannon-back" },
    ] });
    if (!go || !current()) return false;
    if (go === "courtyard") return go;
  }
  const first = !owner.flags._kannon_growth_intro_done;
  if (first) {
    const id = "kannon_growth_intro";
    const result = await play(id, { bg });
    if (!current() || result?.cancelled || result?.id !== id || !result.visited?.includes(id)) return false;
    owner.flags._kannon_growth_intro_done = true;
    if (!automatic) save();
  }
  if (automatic) {
    onExit?.();
    save();
    if (first) {
      const { gainCard } = await import("../core/ui.js");
      if (!current()) return false;
      gainCard({ kind: "info", badge: "技", top: "育成", main: "レベルアップで能力や技を習得",
        sub: "ライバルの技は交流★5で習得。次に覚える技はメニューの「育成」で確認できる。" });
    }
    return true;
  }
  const lit = await openGrowthBoard({ place: "kannon", onExit: onExit && (() => { if (current()) onExit(); }) });
  if (!current() || lit === null) return false;
  save();
  return true;
}

/**
 * 大会前夜の内省の導入。地元の観音堂へは帰宅（または前夜の早寝）のあとに出かけ直すので、その流れに合わせる（#2775）。
 * 宿の窓辺や遠征先は従来の導入のまま。
 */
function eveOpening(place) {
  if (place !== "kannon") return "reflect_eve";
  return state.flags._eve_slept === state.day ? "reflect_eve_slept" : "reflect_eve_home";
}

/** 内省の場面 → 盤（灯せる）。戻り値=灯したマス（やめたら空） */
export async function reflectAt(place, { eve = false } = {}) {
  const spot = REFLECT_PLACES[place];
  if (!spot || !canReflectAt(place) || !openingStatus(spot, state).ok) return [];
  const owner = state;
  if (eve) await play(eveOpening(place), { bg: spot.bg });
  if (state !== owner) return [];
  await play(spot.scene, { bg: spot.bg });
  if (levelGrowth() || state !== owner || !canReflectAt(place) || !openingStatus(spot, state).ok) return [];
  const lit = await openGrowthBoard({ place }) || [];
  if (state === owner) save();
  return lit;
}

/**
 * 大会前夜の内省（寝る前）。火種が残っていれば一度だけ強制で開く。
 * 地元は観音堂、遠征先は宿の窓辺（2.8）。
 */
export async function eveReflection(place) {
  if (levelGrowth() || !canReflect()) return false;
  const key = `_eve_reflect_${state.chapter}`;
  if (state.flags[key]) return false;
  state.flags[key] = true;
  await reflectAt(place, { eve: true });
  return true;
}
