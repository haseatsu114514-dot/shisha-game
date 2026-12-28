// 第4章のドバイを、第1・2章と同じ日常ループ（daily/calendar.js の runDaily）で遊ぶ（VOL04・2026-11-02
// オーナー「3も4も14日」）。日付・昼夜・体力・睡眠・天気・LIMEの受信箱・地図・育成（上限90）・寝る前の家シーシャは
// 日常ループが持つ。ドバイDAY1〜12がこの日常、DAY13は前夜祭と前夜（ch4.js の今までの「前夜」の流れ）、DAY14が世界大会。
// ここはドバイだけの部分:
//   - 行き先: スーク・FESTA・カフェ・ランタン・路地裏のカフェ（約束の後）・龍々水煙館（王煙楼の店）・なると会う・公式練習会場・
//     クリーク沿い・Dr.fookah ドバイ店・モスク（見学時間内）・宿
//   - 龍々水煙館: 王煙楼の店がドバイに出した店。ほかの章のライバルの店と同じく、通うと好感度と段階の会話が進む（ch4-longlong.js）
//   - 必須の出会い（FESTAの太陽・スークの出会い・路地裏の約束）は、期限の夜までに寄らなければその夜に読む
//   - 再訪の会話は data/dialogue/ch4_dubai_daily.json から巡回して読む
//   - スミさんからの夜の電話（#3097 計画 4-1）: DAY7 の時差の電話を読んだ後の夜に宿で休むと、休む場面の代わりに一本ずつ読む
//   - カフェ・ランタン・路地裏のカフェは、来店のたびに現地のメニューから一台頼んで味わう（ch4-dubai-cafe.js。2026-11-02
//     オーナー「カフェで吸えたりとかにしよう」）。ドバイで一台吸う来店は現地の相場をきりよく（2026-11-02 オーナー「シーシャは6000 カフェは3000 できりよくいく」）:
//     専門店（FESTA）6,000円・カフェ（中心地・路地裏）3,000円。調べた相場（1ディルハム≒43.5円）は
//     専門のラウンジ 100〜150ディルハム、モール・中心地のカフェ 65〜75ディルハム、下町の小さなカフェ 30〜70ディルハム
//   - ラクダレース（任意・ch4-camel-race.js）: 店先でファーリスと知り合う→誘い→昼にレース場。行き先は段階で変わる
//   - 街の手触り（ch4-dubai-local.js。2026-11-02 オーナー「2以外は採用」）: 昼の屋外（スーク・クリーク沿い）は暑さで体力を多めに
//     使い、カフェ・専門店は夜がにぎわう（夜の一行。初めての夜は短い場面）。スークの後に屋台で軽く買える（体力が少し戻る）。
//     ドバイの値段には約何ディルハムかを添える
// 読了の確定は ch4-progress.js の completeChapterFourScene だけ（本筋の場面）。現在地は flags._ch2_region = "dubai"。
import { addRoamerSpots } from "../daily/roamers.js";
import { state, save, timeOfDay } from "../core/state.js";
import { portraitOnly } from "../core/portrait-mode.js";
import { DB, bgUrl, callName, displayName } from "../core/data.js";
import { layers, setBg, toast, modal, withSceneLoading } from "../core/ui.js";
import { play } from "../vn/engine.js";
import { runDaily } from "../daily/calendar.js";
import { showHud } from "../daily/hud.js";
import { addMoney, addStamina, applyStats, earnStat, gainAffinity, affinityLevel, visitAffinity } from "../core/stats.js";
import { FLOOR_VENUES, floorVenuePayText } from "../daily/floor-venues.js";
import { runVenueFloorShift } from "../daily/floor-shift.js";
import { growthFloorPerks, shishaStamina } from "../core/growth-effects.js";
import { openShop } from "../daily/shop.js";
import { canReflect, reflectAt } from "../daily/reflection.js";
import { consultLessons } from "../core/growth.js";
import { openingStatus, MOSQUE_VISITING_HOURS } from "../daily/spot-hours.js";
import { spendableMoney } from "../core/travel-budget.js";
import { readDialogues } from "../core/chapter-data.js";
import { DUBAI_DEADLINES, NARU_TALK_DEADLINES, CH4_PLACE_BG, CH4_SCENE_BG, CH4_DAILY_EVE_DAY, CH4_FREE_SCENE_IDS, chapterFourProgress, syncChapterFourDay,
  chapterFourSecondAvailable, chapterFourStoryNightDue, CH4_SUMI_CALL, chapterFourLastNightCall, skipChapterFourLastNightCall } from "./ch4-progress.js";
import { CAMEL_DAILY_SPOT_ID, camelDailySpot, camelSceneBg } from "./ch4-camel-progress.js";
import { DUBAI_CREEK_WALK, DUBAI_MAP_PLACES } from "./ch4-map-model.js";
import { overseasCompanion } from "../core/overseas-companion.js";
import { chainStageAt } from "./visit-chains.js";
import { chainVisitDue, playChainStage } from "./visit-chain-play.js";
import { visitCamelRace } from "./ch4-camel-race.js";
import { desertDailySpots, desertDailySpotById } from "./ch4-desert-progress.js";
import { CAFE_MENU, CAFE_PLACES, CAFE_TASTE_IDS, OMAKASE, OMAKASE_LINE, SMOKED_IN_SCENE, TALKS_AFTER_ORDER,
  resolveCafeOrder, tasteScene, recordCafeOrder } from "./ch4-dubai-cafe.js";
import { LONGLONG_BG, LONGLONG_CHAR, LONGLONG_IDS, LONGLONG_LOAD_IDS, nextLonglongVisit, longlongHasNew, recordLonglongVisit } from "./ch4-longlong.js";
import { finaleAtVisit, playFinale } from "../daily/bonds.js";
import { FESTA_BOND_IDS, nextDubaiBondStory, recordDubaiBondRead } from "./dubai-bonds.js";
import { NIGHT_SCENE_IDS, STALL_NONE, STALL_PLACE, STALL_SCENE_IDS, dubaiSpotAt, nightVisit, recordNightVisit, priceText,
  stallChoices, stallItem, stallLabel, stallSceneId, STALL_TALKS, STALL_TURN, CREEK_SCENES, CREEK_SPOT_IDS, CREEK_TURN, creekSpotScenes,
  HOME_DAY_CALL_IDS, homeDayCallId, recordHomeDayCall } from "./ch4-dubai-local.js";
import { chapterFourBeachCast } from "./ch4-beach.js";
import { quietTurn } from "../daily/spots.js";
import { runFullPractice } from "../craft/practice.js";
import { computeShisha } from "../craft/score.js";
import { INN_TRIAL_FLAG, INN_TRIAL_IDS, innTrialDue, innTrialResult } from "./ch4-inn-trial.js";
import { REHEARSAL_FLAG, REHEARSAL_IDS, rehearsalDue, rehearsalResult } from "./ch4-rehearsal.js";
import { COMPANION_TIME_FILE, COMPANION_TIME_IDS, companionLover, companionTimeOpen, companionTimeScene, spendCompanionTime } from "./companion-time.js";
import { chapterFourStaffNightEvent } from "./ch4-staff-work.js";
import { CH4_TOUR_BG, CH4_TOUR_FLAG, CH4_TOUR_IDS, CH4_TOUR_SCENES, chapterFourTourCompanion, chapterFourTourDue, chapterFourTourPartner,
  chapterFourTourScript } from "./ch4-tour.js";
import { bondAfterNext, markBondAfterRead, loadBondAfterScenes } from "../core/bond-after.js";

export const DUBAI = "dubai";
// #3097: 3本→5本。f〜h は第4章ボリューム第2便（2026-11-27。絵はがき・「ゆっくりどうぞ」の練習・タオルのラクダ）
const INN_REST_SCENES = ["ch4_inn_rest", "ch4_inn_rest_b", "ch4_inn_rest_c", "ch4_inn_rest_d", "ch4_inn_rest_e",
  "ch4_inn_rest_f", "ch4_inn_rest_g", "ch4_inn_rest_h", "ch4_inn_rest_i"]; // i は第4便（シャツが一時間で乾く・葉の袋の口）
// スミさんからの夜の電話（#3097 計画 4-1）。DAY7 の時差の電話（CH4_SUMI_CALL）を読んだ後、夜に宿で休むと、休む場面の代わりに
// 一本ずつ順に読む（一度きり。読み終えたら休む巡回だけに戻り、休む巡回の回数は進めない）。つむぎが同じ便で来ていれば、
// tonari のつむぎの話（_c）は飛ばす。読んだ数は再訪の会話の記録の sumi_call に置く。
export const SUMI_NIGHT_CALLS = Object.freeze(["ch4_sumi_call_b", "ch4_sumi_call_c", "ch4_sumi_call_d", "ch4_sumi_call_e"]);
const SUMI_CALL_TSUMUGI = "ch4_sumi_call_c";
const TALKS_FLAG = "_ch4_dubai_talks"; // 再訪の会話の巡回の回数（行き先ごと。スミさんの夜の電話は sumi_call）

// 必須の出会いの期限（ドバイDAY。この日の夜までに寄らなければ、その夜に読む）。路地裏は出会いの2日後から。
export { NARU_TALK_DEADLINES };

const MANDATORY_VISITS = Object.freeze({
  festa: { scene: "ch4_festa", day: DUBAI_DEADLINES.festa },
  souq: { scene: "ch4_stranger_first", day: DUBAI_DEADLINES.first },
  alley_cafe: { scene: "ch4_stranger_second", day: DUBAI_DEADLINES.second },
});

// 再訪の会話（data/dialogue/ch4_dubai_daily.json）。既存の再訪（ch4_main.json）と並べて巡回する。
// カフェの *_culture_* は現地のシーシャ文化の話（吸いながら店の人・常連から聞く。注文の後に読む）。
// 各行き先の末尾は第4章ボリューム第2便（2026-11-27）。同じ場所の前置きや感想を繰り返さず、初めて起きる出来事・関係が一歩進む回だけを足した。
const TALKS = Object.freeze({
  souq: ["ch4_dubai_souq_revisit", "ch4_souq_talk_b", "ch4_souq_talk_c", "ch4_souq_talk_d", "ch4_souq_talk_e", "ch4_souq_talk_f", "ch4_souq_talk_g",
    "ch4_souq_talk_h", "ch4_souq_talk_i", "ch4_souq_talk_j"],
  // h・i は太陽との小会話（#3097 計画 4-5。審査員だとは明かさない）
  festa: ["ch4_festa_revisit", "ch4_festa_talk_b", "ch4_festa_talk_c", "ch4_festa_talk_d", "ch4_festa_talk_e", "ch4_festa_talk_f", "ch4_festa_talk_g",
    "ch4_festa_talk_h", "ch4_festa_talk_i", "ch4_festa_talk_j"],
  center_cafe: ["ch4_dubai_cafe_revisit", "ch4_cafe_talk_b", "ch4_cafe_culture_hose", "ch4_cafe_talk_c", "ch4_cafe_culture_coffee", "ch4_cafe_talk_d", "ch4_cafe_talk_e", "ch4_cafe_talk_f",
    "ch4_cafe_talk_g", "ch4_cafe_talk_h", "ch4_cafe_talk_i"],
  alley_cafe: ["ch4_alley_cafe_quiet", "ch4_alley_culture_clay", "ch4_alley_talk_c", "ch4_alley_culture_majlis", "ch4_alley_talk_d", "ch4_alley_talk_e", "ch4_alley_talk_f",
    "ch4_alley_talk_g", "ch4_alley_talk_h"],
  // 4本目からは期限の無い追加の小会話（#3097）。3本を読んだ後は、追加の分だけを巡回する（nextTalk）
  naru: ["ch4_naru_dubai_1", "ch4_naru_dubai_2", "ch4_naru_dubai_3", "ch4_naru_dubai_4", "ch4_naru_dubai_5", "ch4_naru_dubai_6",
    "ch4_naru_dubai_7", "ch4_naru_dubai_8", "ch4_naru_dubai_9", "ch4_naru_dubai_10", // 7〜10 は #3097 計画 4-3
    "ch4_naru_dubai_11", "ch4_naru_dubai_12", "ch4_naru_dubai_13", "ch4_naru_dubai_14"],
  practice: ["ch4_practice_hall_1", "ch4_practice_hall_2", "ch4_practice_hall_3", "ch4_practice_hall_4", "ch4_practice_hall_5", "ch4_practice_hall_6",
    "ch4_practice_hall_7", "ch4_practice_hall_8"],
});
// 再訪の会話の背景。なるの2回目は練習会場、3回目はクリーク沿い、7回目は訪れた時間帯の宿のロビー。
const TALK_BG = Object.freeze({
  ch4_naru_dubai_1: CH4_PLACE_BG.inn, ch4_naru_dubai_2: CH4_PLACE_BG.venue, ch4_naru_dubai_3: "bg_dubai_street_night",
  ch4_naru_dubai_4: CH4_PLACE_BG.inn, ch4_naru_dubai_5: CH4_PLACE_BG.inn, ch4_naru_dubai_6: CH4_PLACE_BG.inn,
  get ch4_naru_dubai_7() { return timeOfDay() === "night" ? "bg_dubai_inn_night" : CH4_PLACE_BG.inn; },
  ch4_naru_dubai_8: CH4_PLACE_BG.inn, ch4_naru_dubai_9: CH4_PLACE_BG.inn, ch4_naru_dubai_10: CH4_PLACE_BG.inn,
  // 11 はスークの服屋、12〜14 は宿（13 は宿の近くのスーパーから宿の給湯器へ戻る）
  ch4_naru_dubai_11: CH4_PLACE_BG.souq, ch4_naru_dubai_12: CH4_PLACE_BG.inn, ch4_naru_dubai_13: CH4_PLACE_BG.inn, ch4_naru_dubai_14: CH4_PLACE_BG.inn,
  ch4_practice_hall_1: CH4_PLACE_BG.venue, ch4_practice_hall_2: CH4_PLACE_BG.venue,
});
export const DUBAI_DAILY_IDS = Object.freeze([
  ...["souq", "festa", "center_cafe", "alley_cafe", "naru", "practice"].flatMap(id => TALKS[id].filter(scene => /_(talk_[b-z]|dubai_\d+|hall_\d|culture_[a-z]+)$/.test(scene))),
  "ch4_creek_walk_day", "ch4_creek_walk_night", ...INN_REST_SCENES, ...SUMI_NIGHT_CALLS, ...INN_TRIAL_IDS, ...REHEARSAL_IDS, ...CAFE_TASTE_IDS, ...NIGHT_SCENE_IDS, ...STALL_SCENE_IDS,
]);

const read = id => chapterFourProgress(state).read[id] === true;
const DUBAI_SHIFT_KEY = "dubai:center_cafe_shift";
/** 第4章は初回の一台の後。第5章では大会当時の来店歴を問わず、ドバイ滞在中に働ける。 */
export const dubaiShiftUnlocked = (value = state) => value.chapter === 5
  ? value.flags?._ch2_region === DUBAI && value.flags?._ch5?.part === "free"
  : value.chapter === 4 && chapterFourProgress(value).read.ch4_dubai_cafe === true;
/** カフェ・ランタンのシフトに今入れるか（解禁済み・昼から2コマ）。 */
export const dubaiShiftOpen = (value = state) => dubaiShiftUnlocked(value) && value.slot === 0;
function dubaiShiftBlock(value) {
  if (value.visitedDay?.dubai_cafe_shift === value.day) return "今日の店番はもう終わった";
  return dubaiShiftOpen(value) ? "" : "店番は昼から入れる";
}
export function dubaiCafeWorkShift(value = state) {
  const { slots, stamina } = FLOOR_VENUES.dubai.entry;
  return { venue: "dubai", expKey: DUBAI_SHIFT_KEY, slots, stamina, blocked: dubaiShiftBlock(value) };
}
const dubaiDay = (value = state) => Math.max(1, value.day - chapterFourProgress(value).startDay + 1);
const innToolCareDue = () => dubaiDay() >= 2 && !read("ch4_inn_tool_care");
/** 日常ループの最後の朝（DAY13＝前夜祭と前夜の日）の通算日。 */
export const dubaiEveDay = (value = state) => chapterFourProgress(value).startDay + CH4_DAILY_EVE_DAY - 1;

// ---- 行き先 -----------------------------------------------------------------------------
// 来店の精算は、店主の顔が出る店でも行き先の id。龍々の締めくくりだけ spotNow で人物に切り替える。
const spot = fields => Object.freeze({ region: DUBAI, kind: "ch4_dubai", ...fields,
  visitTarget: fields.stamina < 0 || fields.walk ? Object.freeze({ key: fields.id, place: fields.id }) : null });
/** 初めて太陽に会う場面（ch4_festa）を読んだ後か。FESTA はその後から定休日を取る（第4章の記録が無い保存では休まない）。 */
function festaMet(value) {
  try { return chapterFourProgress(value).read?.ch4_festa === true; } catch { return false; }
}
export const CH4_DUBAI_SPOTS = Object.freeze([
  spot({ ...DUBAI_MAP_PLACES.souq, id: "ch4_dubai_souq", place: "souq", area: "旧市街の市場", theme: "shop", glyph: "市",
    preview: CH4_PLACE_BG.souq, stamina: -10, stat: "insight", desc: "スパイスの匂いが立つ市場。歩くたびに、違うものが目に入る。屋台で軽いものも買える。" }),
  // ドバイの店の定休日（day % 7。2026-11-28 オーナー「東京やドバイの店にも定休日を作って」）。
  // FESTA は初めて太陽に会う場面（期限の夜にもここで読む ch4_festa）の後から、龍々水煙館は王煙楼に会った後から休む。
  // カフェ・ランタン（昼のシフト）・路地裏のカフェ（約束の場面）は休まない
  spot({ ...DUBAI_MAP_PLACES.festa, id: "ch4_dubai_festa", place: "festa", area: "大会会場の出張ブース", theme: "store", glyph: "煙",
    closedOn: 3, closedFrom: festaMet,
    face: "da_silva", teacher: "da_silva", preview: CH4_PLACE_BG.festa, cost: 6000, stamina: -12, stat: "charm", desc: "手拍子と炭の匂いのする、太陽の店。一台6,000円（約140ディルハム）。夜がにぎわう。" }),
  spot({ ...DUBAI_MAP_PLACES.center_cafe, id: "ch4_dubai_cafe", place: "center_cafe", area: "街の中心", theme: "store", glyph: "茶",
    preview: CH4_PLACE_BG.center_cafe, cost: 3000, stamina: -10, stat: "sense", desc: "立派なカフェ。現地のメニューから一台頼んで、給仕と客の作法も見る。一台3,000円（約70ディルハム）。夜がにぎわう。" }),
  spot({ ...DUBAI_MAP_PLACES.alley_cafe, id: "ch4_dubai_alley", place: "alley_cafe", area: "路地の奥", theme: "store", glyph: "茶",
    preview: CH4_PLACE_BG.alley_cafe, cost: 3000, stamina: -10, stat: "technique", desc: "古い台が並ぶ小さなカフェ。現地のメニューから一台頼んで吸う。一台3,000円（約70ディルハム）。夜は常連が集まる。" }),
  // 龍々水煙館（王煙楼の店）は最初から出す。王煙楼に会うまでは店主の顔は「？」（daily/spot-people.js）。背景は仮置き。
  spot({ id: "ch4_dubai_longlong", place: "longlong", label: "龍々水煙館", area: "世界大会のあいだの店", x: 59, y: 45, theme: "rival", glyph: "龍",
    face: LONGLONG_CHAR, preview: LONGLONG_BG, cost: 6000, stamina: -12, stat: "insight",
    closedOn: 5, closedFrom: value => !!value?.met?.[LONGLONG_CHAR],
    desc: "中国の水煙の老舗が、世界大会に合わせて出した店。一台6,000円（約140ディルハム）。夜がにぎわう。" }),
  spot({ id: "ch4_dubai_naru", place: "naru", label: "なると会う", area: "宿のロビー", x: 20, y: 36, theme: "rival", glyph: "友",
    face: "naru", preview: CH4_PLACE_BG.inn, stamina: -8, stat: "guts", desc: "同じ街にいる日本の第二代表。少し話す。" }),
  spot({ ...DUBAI_MAP_PLACES.venue, id: "ch4_dubai_practice", place: "practice", label: "公式練習会場", area: "大会会場", theme: "stadium", glyph: "練",
    preview: CH4_PLACE_BG.venue, stamina: -14, stat: "technique", desc: "大会の会場で、本番と同じ台を試せる。空調と炭の減りを確かめる。" }),
  spot({ ...DUBAI_CREEK_WALK, id: "ch4_dubai_creek", walk: true, place: "creek", label: "クリーク沿い", area: "水辺の遊歩道", theme: "park", glyph: "水",
    preview: "bg_dubai_street_night", stamina: 20, desc: "水辺を歩いて、少し体を休める。" }),
  spot({ ...DUBAI_MAP_PLACES.shop, id: "ch4_dubai_shop", place: "shop", area: "街の中心", theme: "shop", glyph: "卸",
    preview: CH4_PLACE_BG.shop, noTime: true, desc: "現地の葉と、日本で出た葉がそろう（時間は使わない）。" }),
  spot({ ...DUBAI_MAP_PLACES.mosque, id: "ch4_dubai_mosque", place: "mosque", area: "見学の回廊", theme: "rest", glyph: "回",
    preview: "bg_dubai_map", noTime: true, desc: "案内人と中庭の回廊を歩く。時間は使わない。" }),
  spot({ ...DUBAI_MAP_PLACES.inn, id: "ch4_dubai_inn", place: "inn", area: "旧市街の宿", theme: "rest", glyph: "休",
    preview: CH4_PLACE_BG.inn, stamina: 55, desc: "部屋で休む。体力が大きく戻る。" }),
].map(entry => Object.freeze({ ...entry, hasNew: () => spotHasNew(entry) })));

/** FESTAで次に読む太陽の段階（初対面の ch4_festa の後・必要ハートに届いた最古の未読）。無ければ null。 */
const festaBondDue = () => read("ch4_festa") ? nextDubaiBondStory(state, "da_silva", "festa", affinityLevel("da_silva")) : null;

function spotHasNew(entry) {
  if (chainStageAt(state, entry.place)) return true; // 通いの続きの次の段（chapters/visit-chains.js。カフェ・ランタン・宿）
  // 訪問時と同じ初回条件・巡回記録を見る。一巡後は会話を続けても新着にはしない。
  if (entry.place === "festa" && festaBondDue()) return true;
  if (["souq", "festa", "center_cafe", "alley_cafe"].includes(entry.place))
    return firstScenes(entry.place).length > 0 || nextTalk(entry.place, { once: true }) !== null;
  if (entry.place === "naru") return nextTalk("naru", { once: true }) !== null;
  if (entry.place === "practice") return nextTalk("practice", { once: true }) !== null;
  if (entry.place === "longlong") return longlongHasNew(state, affinityLevel(LONGLONG_CHAR)) || finaleAtVisit(LONGLONG_CHAR)
    || bondAfterNext(state, LONGLONG_CHAR)?.kind === "story";
  if (entry.place === "inn") return innToolCareDue() || innTrialDue(state) || rehearsalDue(state)
    || companionTimeOpen(state); // 同行した恋人と過ごせる日（BLC08）
  return false;
}

/** ラクダレースの行き先（段階・日付・昼夜で中身が変わるので、地図を描くたびに作る）。 */
const camelSpot = () => camelDailySpot(state, { region: DUBAI, kind: "ch4_dubai", stamina: 0 });

/** 今の時間（昼の暑さ）に合わせた行き先（ch4-dubai-local.js）。 */
const spotNow = entry => {
  const current = dubaiSpotAt(entry, state.slot);
  const visit = MANDATORY_VISITS[current?.place];
  if (visit && !read(visit.scene)) {
    const day = dubaiDay();
    const label = day > visit.day ? "期限を過ぎた" : day === visit.day ? "今日が期限" : `DAY ${visit.day}まで`;
    return { ...current, mapObjective: { label, order: visit.day } };
  }
  if (current?.place === "inn") {
    const visitHint = innDayCallHint()?.short;
    return visitHint ? { ...current, visitHint } : current;
  }
  // 初回の一台の後に「仕事」を解禁。客の利用料と仕事の条件は別々に地図に渡す。
  if (current?.place === "center_cafe" && dubaiShiftUnlocked(state)) {
    const workShift = dubaiCafeWorkShift();
    if (portraitOnly()) return { ...current, workShift };
    // 旧舞台では入店後にシフトを選ぶため、一台分を持っていない日も入店できるようにする。
    const pay = floorVenuePayText("dubai", state.chapter, growthFloorPerks(state)?.commission);
    const shiftNote = dubaiShiftOpen(state)
      ? `昼はシフト（店番・2コマ・${pay}）にも入れる。`
      : "シフト（店番・2コマ）は昼から入れる。";
    const freeForShift = !workShift.blocked && spendableMoney(state) < (current.cost || 0);
    return { ...current, workShift, ...(freeForShift ? { cost: 0, visitTarget: null } : {}), desc: `${current.desc} ${shiftNote}` };
  }
  // 締めくくりは一台を頼む来店ではない。地図の所持金判定にも無料を伝える。
  return current?.place === "longlong" && finaleAtVisit(LONGLONG_CHAR)
    ? { ...current, cost: 0, visitTarget: { key: LONGLONG_CHAR, person: LONGLONG_CHAR }, desc: "王煙楼との締めくくり。今回は一台を頼まないので無料。" } : current;
};

/** 今の時間・物語の時点で地図に出す行き先。 */
export function chapterFourDubaiSpots() {
  const spots = CH4_DUBAI_SPOTS.filter(entry => {
    if (entry.place === "alley_cafe") return read("ch4_stranger_second") || chapterFourSecondAvailable(state);
    if (entry.place === "naru") return nextTalk("naru", { once: true }) !== null;
    if (entry.place === "mosque") return canReflect(state);
    return true;
  }).map(spotNow);
  const camel = camelSpot();
  if (camel) spots.splice(spots.findIndex(entry => entry.place === "inn"), 0, camel);
  spots.push(...desertDailySpots(state, dubaiDay())); // カフェ・オアシスとサンドボード集合場所
  return spots;
}

/** 行き先の次の会話。once は一巡したら出さない（なると会う・練習会場の初回）。 */
function nextTalk(place, { once = false, offset = 0 } = {}) {
  const pool = (TALKS[place] || []).filter(id => DB.dialogues[id]?.lines?.length);
  if (!pool.length) return null;
  const count = (state.flags[TALKS_FLAG]?.[place] || 0) + offset;
  if (once && count >= pool.length) return null;
  // なると会う: 期限のある3本（NARU_TALK_DEADLINES）を読んだ後は、追加の小会話だけを巡回する。1本目の「時差」の話へ戻らない（#3097）
  const fixed = place === "naru" ? NARU_TALK_DEADLINES.length : 0;
  if (fixed && count >= fixed && pool.length > fixed) return pool[fixed + (count - fixed) % (pool.length - fixed)];
  return pool[count % pool.length];
}
function countTalk(place) {
  const talks = state.flags[TALKS_FLAG] ||= {};
  talks[place] = (talks[place] || 0) + 1;
}

// ---- 読む -------------------------------------------------------------------------------
/** 章の側の読み方（ch4.js の readAndCommit）は HUD を章のカード用に差し替えるので、読み終えたら日常の HUD を戻す。 */
async function keepDailyHud(task) {
  const root = layers.hud.firstElementChild;
  try { return await task(); }
  finally {
    if (root && !root.isConnected) layers.hud.replaceChildren(root);
    showHud(true);
  }
}

/**
 * 本筋ではない短い会話。読み終えたら true。id の代わりに台本そのもの（前に一行足したもの）も渡せる。
 * growthScene はスポット固有の場面として初めて読み終えた時に経験値（X5s）の候補にする（vn/engine.js）。
 */
async function readPlain(id, bg, owner, { growthScene = false, brief = false } = {}) {
  const dialogue = typeof id === "string" ? DB.dialogues[id] : id;
  if (!dialogue?.lines?.length) return false;
  const url = bgUrl(bg);
  await setBg(url, { brief });
  if (state !== owner) return false;
  const result = await play(dialogue, { bg: url, ...(growthScene ? { growthScene: true } : {}) });
  return state === owner && !!result && !result.cancelled;
}

// ---- 章定義 -----------------------------------------------------------------------------
const dubaiRoamerSpots = () => state.chapter === 4 && state.flags._ch4?.part === "free" ? CH4_DUBAI_SPOTS : [];

/** @param io.readAndCommit (id) => Promise<boolean> 本筋の場面を読んで確定・保存する（ch4.js） */
export function chapterFourDubaiDefinition(io) {
  addRoamerSpots(dubaiRoamerSpots);
  return {
    get untilDay() { return dubaiEveDay(state); },
    tournamentName: "HAZE: GRAND SMOKE",
    get nightEvents() { const event = dubaiNightEvent(io); return event ? { [state.day]: event } : {}; },
    morningDeparture: async () => { syncChapterFourDay(state); save(); },
    mapOptions: () => ({
      regionId: DUBAI, eventPinLabel: "今夜の予定",
      regions: [{ id: DUBAI, label: "ドバイ", background: () => bgUrl(timeOfDay() === "night" ? CH4_PLACE_BG.mapDusk : CH4_PLACE_BG.map),
        spots: chapterFourDubaiSpots }],
      onRegionChange: () => {},
    }),
    // 夜は宿で寝る（地元の帰り道の一言・道での出会いは出さない）。宿でも寝る前の家シーシャを選べる。
    beforeHomecoming: async () => {
      state.flags._home_tonight = true;
      await setBg(bgUrl("bg_dubai_inn_night"));
      return true;
    },
    beforeInvitation: () => true,
    // 初日の街回り（4-1・SPC28）: DAY1の昼の行動を使う強制イベント。読み終えた時だけ行動を一つ使う
    slotEvent: () => tourSlotEvent(),
    wakeBackground: () => CH4_PLACE_BG.inn,
    // ドバイでは恋人の誘い・デート・節目（lover_events）を出さず、遠くの恋人からのLIMEだけ続く（IR17）。
    // 同行した恋人は一緒にいるのでLIMEを送ってこない（ch4.js の恋人の入口と同じ）。
    dateInvitations: false,
    withLovers: () => [overseasCompanion(state).companion].filter(Boolean),
    confessions: false,
    spotById: id => id === CAMEL_DAILY_SPOT_ID ? camelSpot()
      : spotNow(CH4_DUBAI_SPOTS.find(entry => entry.id === id)) || desertDailySpotById(state, dubaiDay(), id),
    performSpot: (entry, options) => performDubaiSpot(entry, io, options),
  };
}

/** ドバイの日常（DAY1〜12）を回す。前夜祭の日（DAY13）の朝か LOAD で戻る。 */
export async function runChapterFourDubai(io) {
  const owner = state;
  Object.assign(DB.dialogues, await readDialogues("ch4_dubai_daily", DUBAI_DAILY_IDS), await readDialogues("ch4_home_calls", HOME_DAY_CALL_IDS),
    await readDialogues("ch4_longlong", LONGLONG_LOAD_IDS),
    await readDialogues("taiyo_bond", FESTA_BOND_IDS), creekSpotScenes(await readDialogues("ch4_spots", CREEK_SPOT_IDS)));
  // 初日昼の街回りはこの枠を過ぎると戻れない。取得できなければ章の再試行へ。
  if (chapterFourTourDue(owner)) {
    Object.assign(DB.dialogues, await withSceneLoading(readDialogues("ch4_tour", CH4_TOUR_IDS), "街回りの会話を準備しています…"));
  }
  // LOAD・再開でも最初の地図から、ヌールの MENU の案内（♥5の締めくくり）を合わせる。
  // （daily/bonds.js の finaleDue。第5章は ch5-dubai.js の preloadNoorScenes）。読めなくても地図は開く
  if (owner.met?.noor) await import("./ch4-desert.js").then(desert => desert.loadDesertDialogues()).catch(() => {});
  if (state !== owner) return;
  state.flags._ch2_region = DUBAI;
  state.phase = "daily";
  syncChapterFourDay(state);
  save();
  await runDaily(chapterFourDubaiDefinition(io));
}

// ---- 期限の夜 ---------------------------------------------------------------------------
/** 期限を過ぎた必須の出会い（story_routes の順）。前のものを読むまで次は来ない。 */
function dueMandatory() {
  const day = dubaiDay();
  if (!read("ch4_festa")) return day >= DUBAI_DEADLINES.festa ? [{ id: "ch4_festa", pin: "ch4_dubai_festa", beat: "夜。会場の出張ブースから、手拍子が聞こえてくる──" }] : null;
  if (!read("ch4_stranger_first")) return day >= DUBAI_DEADLINES.first
    ? [...(read("ch4_dubai_souq") ? [] : [{ id: "ch4_stranger_first_forced_in" }]), { id: "ch4_stranger_first", pin: "ch4_dubai_souq", beat: "夜。香辛料の匂いがする方へ、足が向いた──" }] : null;
  if (!read("ch4_stranger_second")) return day >= DUBAI_DEADLINES.second && chapterFourSecondAvailable(state)
    ? [{ id: "ch4_stranger_second", pin: "ch4_dubai_alley", beat: "夜。約束した路地の奥の店へ──" }] : null;
  return null;
}

function dubaiNightEvent(io) {
  const staff = chapterFourStaffNightEvent();
  if (staff) return withOverdueStory({ ...staff, run: () => keepDailyHud(() => staff.run()) }, io);
  const due = dueMandatory();
  if (!due) {
    const naru = naruTalkNightEvent();
    return naru ? withOverdueStory(naru, io) : storyNightEvent(io);
  }
  const last = due[due.length - 1];
  return withOverdueStory({
    id: `dubai-night:${last.id}`, schedule: "fixed", pin: last.pin, label: ({ ch4_festa: "FESTA", ch4_stranger_first: "スーク", ch4_stranger_second: "路地裏のカフェ" })[last.id], beat: last.beat,
    done: () => !dueMandatory(),
    run: async () => {
      for (const scene of due) {
        if (read(scene.id)) continue;
        if (!await keepDailyHud(() => io.readAndCommit(scene.id))) return;
      }
    },
  }, io);
}

/**
 * 本筋の夜の取りこぼしを防ぐ（#3097・2026-11-20）。店の手伝い・期限の出会い・なるとの話の夜が続くと、本筋の夜は次の夜へ
 * 送られ、前夜（DAY13）に入ると読まれずに終わっていた（説明会・下見・買い出し・時差の電話・記者会見・色紙）。
 * 予定の日を過ぎて一度送られた本筋だけ、その夜の予定を読み終えた後に続けて読む（一夜に本筋は一本まで。順番は変えない）。
 * 本筋の場面は冒頭で場所を書いているので、つなぎの一行は足さない。その日が予定の日の本筋は、従来どおり空いた夜に読む。
 */
function withOverdueStory(event, io) {
  const owner = state;
  const due = chapterFourStoryNightDue(owner);
  if (!event || !due || due.day >= chapterFourProgress(owner).day) return event;
  const story = storyNightEvent(io);
  if (!story) return event;
  return {
    ...event, id: `${event.id}+${story.id}`,
    done: () => event.done() && story.done(),
    run: async () => {
      if (!event.done()) await event.run();
      if (state !== owner || !event.done() || story.done()) return;
      await story.run();
    },
  };
}

// なるとの会話（4-3・SPC28）: 地図の「なると会う」で読まなかった分は、この章内日の夜に読む（期限の夜）。
// 本筋の夜（説明会3・下見・買い出し・電話・記者会見・色紙の 1/3/5/7/9/11 日目）と重ならない日。地図で先に読めば、その分は来ない。
// 期限の夜に読んだ分は好感度を付けない（強制イベント）。巡回の回数は地図で読んだ時と同じく数える。
export function dueNaruTalk(value = state) {
  const count = value?.flags?.[TALKS_FLAG]?.naru || 0;
  const scene = TALKS.naru[count], deadline = NARU_TALK_DEADLINES[count];
  // 期限があるのは最初の3本だけ。4本目からの追加の小会話は、地図で会いに行った時だけ読む（#3097）
  if (!scene || deadline === undefined || chapterFourProgress(value).part !== "free") return null;
  return chapterFourProgress(value).day >= deadline ? scene : null;
}
function naruTalkNightEvent() {
  const scene = dueNaruTalk();
  if (!scene) return null;
  const owner = state;
  return {
    id: `dubai-naru:${scene}`, schedule: "fixed", pin: "ch4_dubai_naru", label: "なると話す", beat: "夜。なるから「少し話そう」とメッセージが来た──",
    done: () => dueNaruTalk(owner) !== scene,
    run: async () => {
      if (dueNaruTalk(owner) !== scene) return;
      if (!await readPlain(scene, TALK_BG[scene] || CH4_SCENE_BG[scene], owner) || state !== owner) return;
      countTalk("naru");
      save();
    },
  };
}

// 初日の街回り（4-1・SPC28）。なると、同行の恋人がいればその人とどちらと回るかを選ぶ（ch4-tour.js）。
// 選んだ相手の続きは会話エンジンの next_id で飛ぶ先（DB.dialogues）に置き、読み終えた visited で相手を知る。
function tourSlotEvent() {
  if (!chapterFourTourDue(state) || !DB.dialogues[CH4_TOUR_SCENES.open]) return null;
  const owner = state;
  return {
    run: async () => {
      if (!chapterFourTourDue(owner)) return false;
      const companion = chapterFourTourCompanion(owner);
      const { script, picks } = chapterFourTourScript(owner, DB.dialogues,
        { companionLabel: companion ? callName(companion, owner, { context: "private" }) : "" });
      Object.assign(DB.dialogues, picks);
      const url = bgUrl(CH4_TOUR_BG);
      const result = await keepDailyHud(async () => {
        await setBg(url);
        return state === owner ? play(script, { bg: url }) : null;
      });
      if (state !== owner || !result || result.cancelled) return false;
      const partner = chapterFourTourPartner(owner, result.visited || []);
      if (!partner) return false;
      owner.flags[CH4_TOUR_FLAG] = { with: partner };
      save();
      return true;
    },
  };
}

// ドバイの本筋の夜（説明会・下見・買い出し・時差の電話・記者会見。SPC27）。期限の出会いや店の手伝いが無い夜に一つ。
function storyNightEvent(io) {
  const owner = state;
  const lastCall = chapterFourLastNightCall(owner);
  // 買い出し直後のSAVEをLOADしても、電話を強制せず、選ばなかった／読了した後に別の夜会話を足さない。
  if (lastCall) return lastCall === "pending" ? {
    id: "dubai-story:last-night-call", schedule: "fixed", pin: null, label: "tonariからの電話",
    done: () => chapterFourLastNightCall(owner) !== "pending",
    run: () => offerLastNightCall(io, owner),
  } : null;
  const story = chapterFourStoryNightDue(owner);
  if (!story) return null;
  return {
    id: `dubai-story:${story.id}`, schedule: "fixed", pin: null, label: story.label, beat: story.beat,
    done: () => read(story.id),
    run: async () => {
      if (state !== owner || read(story.id) || !await keepDailyHud(() => io.readAndCommit(story.id))) return;
      if (story.id === "ch4_story_market") await offerLastNightCall(io, owner);
    },
  };
}

async function offerLastNightCall(io, owner) {
  if (state !== owner || chapterFourLastNightCall(owner) !== "pending") return;
  await setBg(bgUrl(CH4_SCENE_BG[CH4_SUMI_CALL]));
  if (state !== owner) return;
  const answer = await modal({ title: "宿の部屋",
    body: "買ってきた炭をしまうと、スマホの画面に「tonari」と出た。",
    options: [
      { label: "電話に出る", value: "answer", test: "ch4-last-night-call-answer", primary: true },
      { label: "今夜は休む", value: "rest", test: "ch4-last-night-call-rest" },
    ] });
  if (state !== owner || chapterFourLastNightCall(owner) !== "pending") return;
  if (answer === "answer") await keepDailyHud(() => io.readAndCommit(CH4_SUMI_CALL));
  else if (skipChapterFourLastNightCall(owner)) save();
}

// ---- 行き先の処理 -------------------------------------------------------------------------
const unused = { used: false, exerted: false };

async function performDubaiSpot(entry, io, { staminaGuard, holdSaveUntilActionEnds, work } = {}) {
  if (entry.region !== DUBAI) return null;
  const owner = state;
  syncChapterFourDay(state);
  if (work === true) {
    if (entry.place !== "center_cafe") return unused;
    return runDubaiCafeShift(owner, { staminaGuard, holdSaveUntilActionEnds });
  }
  if (entry.kind === "ch4_desert") {
    const { performDesertSpot } = await import("./ch4-desert.js");
    return performDesertSpot(entry, { day: chapterFourProgress(state).day, showHud });
  }
  if (entry.place === "shop") { await openShop({ branch: "dubai" }); return unused; }
  if (entry.place === "mosque") {
    const hours = openingStatus(MOSQUE_VISITING_HOURS, state);
    if (!hours.ok) { toast(hours.why || "今は見学の時間ではない"); return unused; }
    await keepDailyHud(() => reflectAt("dubai_mosque"));
    return unused;
  }
  if (entry.place === "camel") return visitCamel(owner);
  if (entry.place === "inn") { const chain = await visitInnChain(owner, staminaGuard); if (chain) return chain; }
  // 読了・LOADなどで地図の無料表示が古くなっても、通常の一台を無料にしない。
  if (entry.place === "longlong") entry = spotNow(CH4_DUBAI_SPOTS.find(spot => spot.place === "longlong"));
  // 通常入店は客として一台。地図で仕事を選べない旧舞台だけ、ここで選択を受け取る。
  if (entry.place === "center_cafe") entry = dubaiSpotAt(CH4_DUBAI_SPOTS.find(spot => spot.place === "center_cafe"), state.slot);
  if (entry.place === "center_cafe" && work === undefined && dubaiShiftUnlocked(state)) {
    const customerCost = entry.cost;
    const canPay = spendableMoney(state) >= customerCost;
    const canShift = dubaiShiftOpen(state);
    const doneToday = state.visitedDay?.dubai_cafe_shift === state.day;
    const shiftAvailable = canShift && !doneToday;
    const pick = await modal({
      title: "カフェ・ランタン",
      className: "dubai-cafe-choice",
      body: "現地のメニューから一台吸うか、店のシフト（店番）に入るか。",
      options: [
        {
          label: canPay ? `客として一台吸う（${priceText(customerCost)}）` : `客として一台吸う（${priceText(customerCost)}・お金が足りない）`,
          value: "customer",
          test: "dubai-cafe-customer",
          disabled: !canPay,
          primary: !shiftAvailable && canPay,
        },
        {
          label: doneToday
            ? "シフトに入る（店番・今日はもう終わった）"
            : canShift
              ? `シフトに入る（店番・昼から夜まで2コマ・${floorVenuePayText("dubai", state.chapter, growthFloorPerks(state)?.commission)}）`
              : "シフトに入る（店番・昼から2コマ・夜からは入れない）",
          value: "shift",
          test: "dubai-cafe-shift",
          disabled: !shiftAvailable,
          primary: shiftAvailable,
        },
        { label: "やめておく", value: null, test: "dubai-cafe-cancel" },
      ],
    });
    if (!pick || state !== owner) return unused;
    if (pick === "shift") return await runDubaiCafeShift(owner, { staminaGuard, holdSaveUntilActionEnds });
  }
  if ((entry.cost || 0) > spendableMoney(state)) { toast(`お金が足りない（${priceText(entry.cost)}）`, { se: "error" }); return unused; }
  if (entry.stamina < 0 && !(await staminaGuard(entry.stamina))) return unused;
  // 夜がにぎわう店（ch4-dubai-local.js）: 先に店の夜を読む。初めての夜は短い場面、二度目からは最初の一行だけ。
  const night = nightVisit(state, entry.place);
  if (night && !await readNight(night, entry, owner)) return unused;
  let done = false, longlong = null, innTrial = false, festaBond = null, withCompanion = false, after = null, souqChain = null;
  if (entry.place === "inn") {
    const visit = await visitInn(io, owner, staminaGuard);
    done = visit.done; innTrial = visit.trial; withCompanion = !!visit.companion;
  }
  else if (entry.place === "creek") {
    // 昼・夜それぞれの場面を順番に読む（SPV03）
    const turn = quietTurn(CREEK_TURN, CREEK_SCENES[state.slot ? "night" : "day"], state.slot ? "night" : "");
    done = await readPlain(turn?.id || (state.slot ? "ch4_creek_walk_night" : "ch4_creek_walk_day"),
      "bg_dubai_street_night", owner, { brief: turn?.count > 0 });
    if (done && turn) state.flags[turn.key] = turn.count + 1;
  }
  else if (entry.place === "longlong") {
    // ♥5の締めくくりが来ていれば、段階や小会話より先に一度だけ読む（客の一台ではないので代金は取らない）。
    if (finaleAtVisit(LONGLONG_CHAR)) {
      await setBg(bgUrl(LONGLONG_BG));
      if (state !== owner) return unused;
      done = !!(await playFinale(LONGLONG_CHAR, { bg: bgUrl(LONGLONG_BG) }));
      if (!done || state !== owner) return unused;
      addStamina(entry.stamina || 0);
      if (entry.stat) earnStat(entry.stat, 4);
      return { used: true, exerted: (entry.stamina || 0) < 0, exp: { key: LONGLONG_CHAR, person: LONGLONG_CHAR } };
    }
    // 必要ハートに届いた最古の未読の段階、無ければ小会話（ch4-longlong.js）。読み終えた時だけ記録する。
    longlong = nextLonglongVisit(state, affinityLevel(LONGLONG_CHAR));
    // 小会話の番なら、通いの続き（chapters/visit-chains.js・#4010）を先に読む。小会話の巡回は進めない。代金・好感度は小会話と同じ
    const teaChain = longlong.kind === "talk" ? await chainVisitDue("longlong") : null;
    if (state !== owner) return unused;
    if (teaChain) {
      done = await playChainStage(teaChain, id => readPlain(id, LONGLONG_BG, owner));
      if (!done || state !== owner) return unused;
      if (entry.cost) addMoney(-entry.cost, { shishaShop: true });
      addStamina(entry.stamina || 0);
      if (entry.stat) earnStat(entry.stat, 4);
      gainAffinity(LONGLONG_CHAR, visitAffinity("talk"));
      return { used: true, exerted: (entry.stamina || 0) < 0 };
    }
    // ♥5の締めくくりの後（#3693）: 小会話の代わりに♥5後の場面を一度ずつ、読み終えたら短い汎用（core/bond-after.js）。
    // 小会話の巡回は進めない。代金・好感度・能力は小会話と同じ。台本を読めなければ小会話のまま。
    after = longlong.kind === "talk" ? bondAfterNext(state, LONGLONG_CHAR) : null;
    if (after) {
      try { await loadBondAfterScenes(DB); } catch { after = null; }
      if (state !== owner) return unused;
    }
    done = await readPlain(after?.scene || longlong.id, LONGLONG_BG, owner);
  }
  else if (entry.place === "festa" && (festaBond = festaBondDue())) {
    // 太陽の段階の会話（chapters/dubai-bonds.js）。初対面の後、必要ハートに届いた最古の未読を、小会話の代わりに一本読む。
    done = await readPlain(festaBond, entry.preview, owner);
  }
  else if (entry.place === "souq" && (souqChain = await chainVisitDue("souq"))) {
    // 通いの続き（chapters/visit-chains.js・#3097）。スークの再訪の会話の代わりに読む（巡回は進めない）。代金・体力・屋台・能力はいつものスークと同じ
    if (state !== owner) return unused;
    done = await playChainStage(souqChain, id => readPlain(id, entry.preview, owner));
  }
  else done = await visitPlace(entry, io, owner);
  if (!done || state !== owner) return unused;
  if (night) recordNightVisit(state, entry.place);
  if (longlong && !after) recordLonglongVisit(state, longlong);
  markBondAfterRead(state, LONGLONG_CHAR, after);
  if (festaBond) recordDubaiBondRead(state, festaBond);
  if (entry.cost) addMoney(-entry.cost, { shishaShop: ["festa", "center_cafe", "alley_cafe", "longlong"].includes(entry.place) });
  // 同行者と過ごした回は、休んだ扱いにしない（体力は戻らない）
  addStamina(innTrial || withCompanion ? 0 : entry.stamina || 0);
  if (entry.heat) toast(entry.heat); // 昼の屋外（暑さで多めに使った・夜ほど休まらない）
  // スークの後は屋台で軽く買える（時間は使わない・体力が少し戻る）。体力を使った後に戻すので、上限で消えにくい。
  if (entry.place === STALL_PLACE && state === owner) await visitStall(owner);
  if (entry.stat && !innTrial) earnStat(entry.stat, 4);
  // 太陽: 来店ごとに通いの小会話と同じ +8（IR23）。段階の会話を読んだ来店は、ほかの店の段階と同じ +16
  if (entry.place === "festa") gainAffinity("da_silva", visitAffinity(festaBond ? "story" : "talk"));
  if (entry.place === "naru") gainAffinity("naru", 5);
  // 龍々水煙館: ほかの章のライバルの店と同じ値（段階の会話 +16・通いの小会話 +8。core/stats.js の visitAffinity）
  if (longlong) gainAffinity(LONGLONG_CHAR, visitAffinity(longlong.kind === "story" ? "story" : "talk"));
  // 心得の盤の授業（SPEC 2.6・SBD50）: 会いに行った店で、灯した授業があれば相談して話を聞く（FESTA＝太陽）。
  // 路地裏のカフェの日常の会話で話すのは店員で、シェイクの授業は大会で名を明かすまで伏せる。シェイクへの相談は第5章の屋敷（ch5-dubai.js）。
  if (entry.teacher && state === owner) await keepDailyHud(() => consultLessons(entry.teacher));
  return { used: true, exerted: innTrial || (entry.stamina || 0) < 0 };
}

/**
 * カフェ・ランタンのシフト（店番・Issue #4254）。
 * 昼から夜までの2コマ（体力40）。章別の基本給＋売上の歩合＋手当。中断・LOADで巻き戻す。
 */
async function runDubaiCafeShift(owner, { staminaGuard, holdSaveUntilActionEnds } = {}) {
  if (!dubaiShiftUnlocked(owner)) return unused;
  const blocked = dubaiShiftBlock(owner);
  if (blocked) {
    toast(blocked);
    return unused;
  }
  const shiftEntry = FLOOR_VENUES.dubai.entry;
  if (staminaGuard && !(await staminaGuard(-shiftEntry.stamina))) return unused;
  if (state !== owner) return unused;
  holdSaveUntilActionEnds?.();
  // 第5章の再訪は一人旅。第4章の同行者を当時の記録から呼び戻さない。
  const companion = owner.chapter === 4 ? overseasCompanion(owner).companion : null;
  const outcome = await runVenueFloorShift({
    venue: "dubai",
    owner,
    extraVisitorIds: companion ? [companion] : [],
  });
  if (!outcome || state !== owner) return unused;
  owner.visitedDay ||= {};
  owner.visitedDay.dubai_cafe_shift = owner.day;
  owner.flags._shift_through_night = owner.day;
  applyStats({ technique: 2, charm: 2 });
  return { used: true, exerted: true, slotsUsed: shiftEntry.slots, exp: { key: DUBAI_SHIFT_KEY, place: DUBAI_SHIFT_KEY, shiftSlots: shiftEntry.slots } };
}

/**
 * ラクダレース。会話の段階は時間を使わない。レースは完走した時だけ昼の枠を使い、ch4-camel-race.js が
 * 記録と一緒に枠を進めて保存する（日常ループには slotsUsed: 0 を返し、二重に進めない）。体力・能力は使わない。
 */
async function visitCamel(owner) {
  const result = await keepDailyHud(() => visitCamelRace({
    read: id => readPlain(id, camelSceneBg(id), owner),
    isCurrent: () => state === owner,
    beforeRace: () => showHud(false),
  }));
  return result.used && state === owner ? { used: true, exerted: false, slotsUsed: 0 } : unused;
}

/** 今夜、宿で休むと読むスミさんの夜の電話（SUMI_NIGHT_CALLS の次の一本）。昼・時差の電話の前・読み終えた後は null。 */
function sumiNightCallDue() {
  if (timeOfDay() !== "night" || !read(CH4_SUMI_CALL)) return null;
  const tsumugiHere = overseasCompanion(state)?.companion === "tsumugi";
  const calls = SUMI_NIGHT_CALLS.filter(id => DB.dialogues[id]?.lines?.length && !(tsumugiHere && id === SUMI_CALL_TSUMUGI));
  return calls[state.flags[TALKS_FLAG]?.sumi_call || 0] || null;
}

/** 今、昼に宿で休むと読む地元からの電話（ch4-dubai-local.js の HOME_DAY_CALLS）。休む場面の巡回の回数は daily/spots.js の quietTurn の鍵。 */
function homeDayCallDue(rested = innRestCount()) {
  const call = homeDayCallId(state, { daytime: timeOfDay() !== "night", rested,
    present: chapterFourBeachCast(state) || [] });
  return call && DB.dialogues[call]?.lines?.length ? call : null;
}
const INN_REST_TURN = "_spot_turn_ch4_dubai_inn"; // quietTurn("ch4_dubai_inn", …) の回数の鍵
const innRestCount = () => Number(state.flags[INN_REST_TURN]) || 0;

/** 初回の休みが済んだと仮定して相手を確認し、休みを選べる昼だけ案内する。 */
function innDayCallHint() {
  const restLocked = rehearsalDue(state) ? state.flags[REHEARSAL_FLAG]?.result
    : innToolCareDue() || (innTrialDue(state) && state.flags[INN_TRIAL_FLAG]?.result);
  if (restLocked || !homeDayCallDue(1)) return null;
  return innRestCount() > 0
    ? { short: "休むと地元から電話", full: "昼に休むと、地元から電話が来る。" }
    : { short: "一度休むと昼の電話も", full: "一度休むと、次の昼の休みに電話が来ることも。" };
}

// 通常・試作メニュー・前日リハーサルの「休む」は同じ巡回を使う。中断やLOADでは進めない。
// スミさんの夜の電話がある夜は、休む場面の代わりに電話を読む（休む巡回は進めない）。
async function readInnRest(bg, owner) {
  const call = sumiNightCallDue();
  if (call) {
    if (!await readPlain(call, bg, owner)) return false;
    countTalk("sumi_call");
    return true;
  }
  // 昼の休みは、地元からの電話がある回は休む場面の代わりに電話を読む（#3097 第2弾・ch4-dubai-local.js の HOME_DAY_CALLS）。
  const home = homeDayCallDue();
  if (home) {
    if (!await readPlain(home, bg, owner)) return false;
    recordHomeDayCall(owner, home);
    return true;
  }
  const turn = quietTurn("ch4_dubai_inn", INN_REST_SCENES);
  if (!turn || !await readPlain(turn.id, bg, owner, { brief: turn.count > 0 })) return false;
  owner.flags[turn.key] = turn.count + 1;
  return true;
}

/** 宿で休むか、持ってきた葉で一台試すかを選ぶ。最初の道具の手入れは従来どおり先に読む。 */
async function visitInn(io, owner, staminaGuard) {
  if (rehearsalDue(state)) return visitRehearsal(owner, staminaGuard);
  if (innToolCareDue())
    return { done: await keepDailyHud(() => io.readAndCommit("ch4_inn_tool_care")), trial: false };
  const pending = state.flags[INN_TRIAL_FLAG]?.result;
  // 同じ便で来た恋人と過ごす（BLC08・一日に一度・体力は戻らない）。試作の講評の途中（pending）は、先に講評を読む。
  const companion = !pending && companionTimeOpen(state) ? companionLover(state) : null;
  if (!innTrialDue(state) && !companion) return { done: await readInnRest("bg_dubai_inn_night", owner), trial: false };
  if (!pending) {
    const trialOpen = innTrialDue(state);
    const choice = await modal({ title: trialOpen ? "宿の作業台" : "宿",
      body: (trialOpen ? "持ってきた葉で一台試せる。試作は1行動。休むなら体力が戻る。"
        : "今日は、どう過ごそう。休むなら体力が戻る。") + (innDayCallHint()?.full || ""),
      options: [
        ...(companion ? [{ label: `${displayName(companion, state, { context: "private" })}と過ごす（同行）`, value: "companion", test: "ch4-inn-companion", primary: true }] : []),
        ...(trialOpen ? [{ label: "一台試作する", value: "trial", test: "ch4-inn-trial", primary: !companion }] : []),
        { label: "休む", value: "rest", test: "ch4-inn-rest" },
        { label: "戻る", value: "cancel", test: "ch4-inn-cancel" },
      ] });
    if (state !== owner || !choice || choice === "cancel") return { done: false, trial: false };
    if (choice === "rest") return { done: await readInnRest("bg_dubai_inn_night", owner), trial: false };
    if (choice === "companion") {
      // 地図や宿の選択肢を先読みの成否で消さない。必要になってから読み、失敗時も行動を使わない。
      if (!DB.dialogues[companionTimeScene(owner)]?.lines?.length) {
        try {
          const scenes = await withSceneLoading(readDialogues(COMPANION_TIME_FILE, COMPANION_TIME_IDS), "同行者の会話を準備しています…");
          if (state !== owner) return { done: false, trial: false };
          Object.assign(DB.dialogues, scenes);
        } catch {
          if (state === owner) toast("同行者の会話を読み込めませんでした。宿でもう一度お試しください。");
          return { done: false, trial: false };
        }
      }
      const bg = timeOfDay() === "night" ? "bg_dubai_inn_night" : "bg_dubai_inn_day";
      return { done: await spendCompanionTime({ read: id => readPlain(id, bg, owner) }), trial: false, companion: true };
    }
    const stamina = shishaStamina(owner, -16);
    if (!(await staminaGuard(stamina)) || state !== owner) return { done: false, trial: false };
    if (!await readPlain("ch4_inn_trial_intro", "bg_dubai_inn_night", owner)) return { done: false, trial: false };
    const cs = await runFullPractice({ kind: "ch4_inn_trial", adjustments: false, note: "宿での試作", isCurrent: () => state === owner });
    if (state !== owner || !cs || cs.cancelled || !cs.pullDone && !cs.failed) return { done: false, trial: false };
    const result = innTrialResult(cs, cs.failed ? null : computeShisha(cs).craftQuality);
    owner.flags[INN_TRIAL_FLAG] = { result, feedbackRead: false, day: dubaiDay() };
    addStamina(stamina);
    save(); // 講評中のLOADでも完成した一台を作り直させない
  }
  const result = owner.flags[INN_TRIAL_FLAG].result;
  const done = await readPlain(`ch4_inn_trial_${result}`, "bg_dubai_inn_night", owner);
  if (done) owner.flags[INN_TRIAL_FLAG].feedbackRead = true;
  return { done, trial: done };
}

/** 前日の一台は独立した一度きりの行動。完成直後に保存して講評だけ再開できるようにする。 */
async function visitRehearsal(owner, staminaGuard) {
  const bg = "bg_dubai_inn_night";
  if (!owner.flags[REHEARSAL_FLAG]?.result) {
    const choice = await modal({ title: "前日リハーサル",
      body: "本番と同じ20gで一台作る。<br>審査はゲーム内で60分、調整は3回。<br>1行動と体力を使う。葉は減らない。<br>なるの講評を聞くと経験値を獲得。" + (innDayCallHint()?.full || ""),
      options: [
        { label: "リハーサルをする", value: "rehearsal", test: "ch4-rehearsal", primary: true },
        { label: "いつもの宿", value: "rest", test: "ch4-rehearsal-rest" },
        { label: "戻る", value: "cancel", test: "ch4-rehearsal-cancel" },
      ] });
    if (state !== owner || !choice || choice === "cancel") return { done: false, trial: false };
    if (choice === "rest") return { done: await readInnRest(bg, owner), trial: false };
    const stamina = shishaStamina(owner, -16);
    if (!(await staminaGuard(stamina)) || state !== owner) return { done: false, trial: false };
    if (!await readPlain("ch4_rehearsal_intro", bg, owner)) return { done: false, trial: false };
    const cs = await runFullPractice({ kind: "rehearsal", isCurrent: () => state === owner });
    if (state !== owner || !cs || cs.cancelled || !cs.pullDone && !cs.failed) return { done: false, trial: false };
    owner.flags[REHEARSAL_FLAG] = { result: rehearsalResult(cs, computeShisha), feedbackRead: false };
    addStamina(stamina);
    save();
  }
  const progress = owner.flags[REHEARSAL_FLAG];
  const done = await readPlain(`ch4_rehearsal_${progress.result}`, bg, owner);
  if (done) progress.feedbackRead = true;
  return { done, trial: done };
}

/**
 * 行き先の場面: 初めての場面（本筋）があればそれ、無ければ再訪の会話を巡回して読む。
 * カフェでは、場面の後（吸いながらの会話は前）に現地のメニューから一台頼んで味わう。場面の中で吸う回は頼まない。
 */
async function visitPlace(entry, io, owner) {
  const cafe = CAFE_PLACES.includes(entry.place);
  const first = firstScenes(entry.place);
  if (first.length) {
    for (const id of first) if (!await keepDailyHud(() => io.readAndCommit(id)) || state !== owner) return false;
    return cafe && !first.some(id => SMOKED_IN_SCENE.includes(id)) ? orderAtCafe(entry, owner) : true;
  }
  // 再訪の会話を3本読んだ後は、通いの続き（chapters/visit-chains.js）の段を読む（巡回は進めない）
  const chain = cafe ? await chainVisitDue(entry.place) : null;
  if (state !== owner) return false;
  if (chain) return readCafeChain(entry, chain, owner);
  const talk = nextTalk(entry.place);
  if (!talk) return false;
  const orderFirst = cafe && TALKS_AFTER_ORDER.includes(talk);
  if (orderFirst && !await orderAtCafe(entry, owner)) return false;
  // 既存の再訪（ch4_main.json の自由行動の場面）は本筋の確定も通す。新しい再訪の会話は読むだけ。
  const done = CH4_FREE_SCENE_IDS.includes(talk) ? await keepDailyHud(() => io.readAndCommit(talk))
    : await readPlain(talk, TALK_BG[talk] || CH4_SCENE_BG[talk] || entry.preview, owner);
  if (!done || state !== owner) return false;
  // ドバイの自由行動は12日。近い場所を続けて歩ける小話は初読時だけ一度に二本。
  // 最初の3本の期限・既存の既読数はそのまま。後半で中断したら行動も記録も確定しない。
  const next = ["ch4_naru_dubai_4", "ch4_naru_dubai_8", "ch4_naru_dubai_10", "ch4_naru_dubai_13"].includes(talk)
    ? nextTalk("naru", { once: true, offset: 1 }) : null;
  if (next) {
    if (!await readPlain(next, TALK_BG[next] || entry.preview, owner) || state !== owner) return false;
    countTalk(entry.place);
  }
  countTalk(entry.place);
  if (cafe && !orderFirst && !SMOKED_IN_SCENE.includes(talk)) return orderAtCafe(entry, owner);
  return true;
}

/**
 * カフェで一台頼む: 現地のメニュー（おまかせも選べる）→ 味わいの場面。代金は来店の値段に入っている。
 * 読み終えた時だけ頼んだ回数を記録する（初めての一台の熟練度は台本の flavor_lesson が一度だけ付ける）。
 */
async function orderAtCafe(entry, owner) {
  const pick = await modal({ title: entry.label, className: "ch4-cafe-order",
    body: "現地のメニューから、一台頼む。",
    options: [...CAFE_MENU.map((item, index) => ({ label: item.label, value: item.id, test: `cafe-order-${item.id}`, primary: index === 0 })),
      { label: "おまかせで", value: OMAKASE, test: "cafe-order-omakase" }] });
  if (state !== owner) return false;
  const id = resolveCafeOrder(state, pick) || CAFE_MENU[0].id;
  const scene = DB.dialogues[tasteScene(state, id)];
  if (!scene?.lines?.length) return true; // 台本が無い時も来店そのものは済んでいる
  // 味わいの冒頭は自分で品を選ぶ一行。おまかせでは店員が選ぶ描写に替え、注文を重ねない。
  const lines = pick === OMAKASE ? [
    { speaker: "", face: "", text: OMAKASE_LINE[entry.place] },
    { speaker: "", face: "", text: `選ばれたのは、${CAFE_MENU.find(item => item.id === id).label}だった。` },
    ...scene.lines.slice(1),
  ] : scene.lines;
  if (!await readPlain({ ...scene, lines }, entry.preview, owner)) return false;
  recordCafeOrder(state, id);
  return true;
}

// 第5章でも、店の営業と注文した一台の味わいを共用する。大会期間の会話や進行は第4章だけ。
export { runDubaiCafeShift, orderAtCafe };

/**
 * 通いの続き（chapters/visit-chains.js）のカフェの段。吸いながら話すので、先に一台頼む（代金・体力・能力はいつもの来店と同じ）。
 * 宿の試作（ch4-inn-trial.js）の結果を、台本の条件 chain_fact inn_trial で読む（作っていなければ "none"）。
 */
async function readCafeChain(entry, due, owner) {
  if (!await orderAtCafe(entry, owner)) return false;
  const facts = { inn_trial: state.flags[INN_TRIAL_FLAG]?.result || "none" };
  return await playChainStage(due, id => readPlain(id, entry.preview, owner), { facts }) && state === owner;
}

/**
 * 通いの続きの宿の段: カフェ・ランタンで知った「ボウルだけ替える」吸い方を、持ってきた台で試す（1行動・体力10・技術）。
 * 道具の手入れ（DAY2）・前日リハーサル・試作の講評の途中はそちらが先。「いつもの宿」を選ぶと null（休む・試作などの、いつもの宿へ）。
 */
async function visitInnChain(owner, staminaGuard) {
  const trial = state.flags[INN_TRIAL_FLAG];
  if (!chainStageAt(state, "inn") || rehearsalDue(state) || innToolCareDue()
    || trial?.result && !trial.feedbackRead) return null;
  const due = await chainVisitDue("inn");
  if (!due || state !== owner) return null;
  const pick = await modal({ title: "宿",
    body: "カフェで見た、ボウルだけを替える吸い方を試せる（1行動）。<br>いつもの宿なら、休むこともできる。" + (innDayCallHint()?.full || ""),
    options: [
      { label: due.stage.label, value: "chain", test: "ch4-inn-chain", primary: true },
      { label: "いつもの宿", value: "inn", test: "ch4-inn-chain-skip" },
      { label: "戻る", value: null, test: "ch4-inn-chain-cancel" },
    ] });
  if (state !== owner || !pick) return unused;
  if (pick === "inn") return null;
  if (!(await staminaGuard(-10)) || state !== owner) return unused;
  const bg = timeOfDay() === "night" ? "bg_dubai_inn_night" : "bg_dubai_inn_day";
  if (!await playChainStage(due, id => readPlain(id, bg, owner)) || state !== owner) return unused;
  addStamina(-10);
  earnStat("technique", 4);
  return { used: true, exerted: true };
}

/** 夜の店の場面。初めての夜は全部（スポット固有の場面の経験値の候補）、二度目からは最初の一行だけ。 */
async function readNight(night, entry, owner) {
  const scene = DB.dialogues[night.id];
  if (!scene?.lines?.length) return true; // 台本が無い時も来店はできる
  return readPlain(night.first ? scene : { ...scene, lines: scene.lines.slice(0, 1) }, entry.preview, owner, { growthScene: night.first });
}

/**
 * スークの屋台: 買えるものだけ並べる（何も買わない、も選べる）。選んだ時に代金と体力を確定してから、味の場面を読む。
 * 手持ちで何も買えなければ出さない。
 */
async function visitStall(owner) {
  const choices = stallChoices(spendableMoney(state));
  if (!choices.length) return;
  const pick = await modal({ title: "スークの屋台", className: "ch4-souq-stall",
    body: "屋台の店主が「マルハバ」と手を上げた。<br>カラクチャイは甘いミルクティー、シャワルマは肉の包み、ルカイマットは蜜がけの揚げ団子。"
      + "<br>どれも体力が少し戻る（時間は使わない）。",
    options: [...choices.map(item => ({ label: stallLabel(item), value: item.id, test: `stall-${item.id}` })),
      { label: "何も買わない", value: STALL_NONE, test: `stall-${STALL_NONE}` }] });
  const item = stallItem(pick);
  if (state !== owner || !item || item.price > spendableMoney(state)) return;
  addMoney(-item.price);
  addStamina(item.stamina);
  // 品ごとに巡回する（#3097）。中断したら巡回は進めない（代金と体力は選んだ時に確定済み）
  const turn = quietTurn(STALL_TURN(item.id), STALL_TALKS[item.id]);
  if (await readPlain(turn?.id || stallSceneId(item.id), CH4_PLACE_BG.souq, owner) && turn && state === owner) state.flags[turn.key] = turn.count + 1;
}

/** 行き先で最初に読む本筋の場面（未読のものだけ、順に）。 */
function firstScenes(place) {
  if (place === "souq") return ["ch4_dubai_souq", "ch4_stranger_first"].filter(id => !read(id));
  if (place === "festa") return read("ch4_festa") ? [] : ["ch4_festa"];
  if (place === "center_cafe") return read("ch4_dubai_cafe") ? [] : ["ch4_dubai_cafe"];
  if (place === "alley_cafe") return read("ch4_stranger_second") ? [] : chapterFourSecondAvailable(state) ? ["ch4_stranger_second"] : [];
  return [];
}

