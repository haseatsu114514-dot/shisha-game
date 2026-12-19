// 第1章のスポット定義と「行く」の中身（訪問・施設・休む）。
// どの行動にも必ず報酬（好感度・ステ・体力・お金のどれか）が付く。
import { state, save, markMet } from "../core/state.js";
import { giveRamune, RAMUNE } from "../core/ramune.js";
import { EXP, gainExp, growthEnabled, hidaneTotal } from "../core/growth.js";
import { refreshPlaceCue } from "../core/transitions.js";
import { DB } from "../core/data.js";
import { earnStat, gainAffinity, visitAffinity, addStamina, addMoney, affinityLevel, releaseAffinity, AFFINITY_RANK_PTS, setStoryAffinityCap, ensureAffinityLevel } from "../core/stats.js";

import { play } from "../vn/engine.js";
import { playBgm } from "../core/audio.js";
import { isRainy, RAIN_SPOT_TEXTS } from "./weather.js";
import { samechanSpot, samechanVisitDialogue } from "./samechan.js";
import { cinemaSpot, visitCinema } from "./cinema.js";
import { cinemaDiscovered, cinemaIntroductionDue } from "../core/cinema-discovery.js";
import { afterStory, questionVisitDue, playQuestionVisit, finaleAtVisit, playFinale } from "./bonds.js";
import { bondAfterNext, markBondAfterRead, loadBondAfterScenes } from "../core/bond-after.js";
import { installReel } from "./reel.js";
import { gainCard, toast } from "../core/ui.js";
import { cafeIdeaDue, pickCafeIdea, ideaDialogue, markCafeIdea } from "./cafe-ideas.js";
import { syncMintoKnowledge } from "../core/story-knowledge.js";
import { meetHiyoriAtTonari, hiyoriShopEncounterDue, hiyoriAtTonari, hiyoriMintoRestSeatDue } from "./hiyori.js";
import { tsumugiAtTonari } from "./tsumugi-schedule.js";
import { trpgSpot, maybeRecruitTrpgMember } from "./trpg.js";
import { AXE_BAR } from "./axe-bar-data.js";
import { axeBarDiscovered } from "../core/axe-bar-discovery.js";
import { openingStatus, rioUnavailable } from "./spot-hours.js";
import { offerMintoCheki } from "./minto-cheki.js";

import { spotEncounterDue, quietSpotPool, recordSpotEncounter, spotFollowupDue, chapterRainScene } from "./spot-encounters.js";

export const VISIT_COST = 3000;
// 東京のシーシャ屋は地元より少し相場が高い。
// 第3章の東京（煙幕・Smoke & Glory・鉄の煙）と第5章の東京（Smoke & Glory・鉄の煙）で使う。本筋の場面は払わない。
export const TOKYO_VISIT_COST = 3500;

// キャラ別の「通うと伸びる」主要ステ（ch1の6人で5種を一通りカバー）
export const CHAR_STAT = { sumi: "technique", tsumugi: "sense", naru: "insight", adam: "guts", minto: "charm", rio: "sense" };

// 固有会話の順番。特別回（常連回・総督回など）は関係ができた頃合いに一度だけ挟む
export { VISIT_SEQ } from "../core/affinity-stages.js";
import { VISIT_SEQ, visitStorySkipped, visitStoryScene } from "../core/affinity-stages.js";
const REPEAT_POOL = {
  // d（試し吸いの言葉・SPC09）は早めに読めるよう2番目に置く
  rio: ["ch1_rio_repeat", "ch1_rio_repeat_d", "ch1_rio_repeat_b", "ch1_rio_repeat_c"],
};
// 固有会話をいくつ見たら LIME を交換済みとみなすか（交換シーンは固有会話の中にある）
// アダムは総督回を挟むので、交換の場面（ch1_adam_third）は4本目
const LIME_EXCHANGE = { naru: 2, adam: 4, minto: 1, tsumugi: 2, sumi: 1, rio: 2 };

// 背景（訪問先）
export const VISIT_BG = {
  sumi: "bg_tonari_inside", tsumugi: "bg_tonari_inside",
  naru: "kemurikusa", adam: "bg_eden_shop", minto: "peppermint", rio: "bg_fookah_showroom",
};

/**
 * マップのスポット。x/y はマップ（bg_osu_map）上の位置（%）。店舗は看板のしっぽ、施設は絵の中心が指す地点。
 * 施設絵は絵の中心を地点へ合わせる。観音堂は背景のお堂、家は右側の住宅。
 * kind: tonari（サブメニュー）/ rival（店主に会う）/ shop / spot（施設）/ rest
 * theme: 看板の色 / glyph: 顔ドット絵が無いときの一文字 / face: 看板に出す顔（面識があれば）
 * label: 看板の下の店名・施設名（店は「へ行く」を足す）
 * closedOn: day % 7 がこの値の日は定休日
 */
export const SPOTS = [
  AXE_BAR,
  { id: "tonari", kind: "tonari", label: "tonari", area: "バイト先", x: 86, y: 36, theme: "baito", glyph: "店", face: "sumi",
    desc: "バイト先。一服か、シフトに入るか。" },
  { id: "naru", kind: "rival", charId: "naru", label: "KEMURIYA", area: "商店街の外れ", x: 70, y: 24, theme: "rival", glyph: "煙", face: "naru", cost: VISIT_COST, closedOn: 3,
    desc: "甘い香りの人気店。凄腕がいるらしい。", stamina: -16 },
  { id: "adam", kind: "rival", charId: "adam", label: "EDEN", area: "下町", x: 46, y: 48, theme: "rival", glyph: "煙", face: "adam", cost: VISIT_COST, closedOn: 5,
    desc: "アニスが香る店。いつもダブルアップル。", stamina: -16 },
  { id: "minto", kind: "rival", charId: "minto", label: "PEPPERMINT", area: "繁華街", x: 32, y: 59, theme: "rival", glyph: "煙", face: "minto", cost: VISIT_COST, closedOn: 6,
    desc: "SNSで人気の、コンカフェ風の店。", stamina: -16 },
  { id: "shop", kind: "shop", label: "Dr.fookah", area: "ショップ", x: 36, y: 30, theme: "shop", glyph: "卸",
    desc: "1階で買い物。夜は2階で相談できる。" },
  { id: "cafe", kind: "spot", label: "喫茶こはく", area: "繁華街", x: 72, y: 45, theme: "cafe", glyph: "珈", cost: 800, requiresMet: "naru", stat: "sense", stamina: -4,
    first: "ch1_cafe_visit", bg: "bg_cafe",
    pool: ["cafe_herb_tea", "cafe_baked", "cafe_counter_watch", "cafe_terrace", "cafe_record", "cafe_crowd", "cafe_cold_brew", "cafe_naru_break", "cafe_master_quiz"],
    openSlots: [0], desc: "なる行きつけの喫茶。昼だけ開く。" },
  { id: "kannon", kind: "spot", label: "観音堂", area: "古町", x: 18, y: 57, theme: "park", glyph: "観", requiresMet: "adam", stat: "guts", stamina: -4,
    get boardOnly() { return growthEnabled(); }, // 盤モードでは入ってから盤か通常訪問かを選ぶ
    first: "ch1_kannon_visit", bg: "bg_kannon_day",
    pool: ["kannon_cat", "kannon_pigeons", "kannon_sweep", "kannon_incense", "kannon_steps", "kannon_banners", "kannon_adam", "kannon_oldman"],
    nightPool: ["venue_kannon_night", "venue_kannon_night_c", "venue_kannon_night_b", "venue_kannon_night_d"],
    desc: "心得の盤を開くか、境内で過ごせる。" },
  { id: "choizap", kind: "spot", label: "サクッとジム", area: "ジム", x: 20, y: 24, theme: "gym", glyph: "筋", requiresMet: "minto", stat: "charm", stamina: -8,
    first: "ch1_choizap_first", bg: "bg_choizap",
    pool: ["choizap_lesson", "choizap_scenery", "choizap_mirror", "choizap_dumbbell", "choizap_stretch", "choizap_posture", "choizap_oldman", "choizap_minto"],
    nightPool: ["venue_choizap_night", "venue_choizap_night_c", "venue_choizap_night_b", "venue_choizap_night_d"],
    desc: "昼夜使えるジム。アプリでセルフ受付。" },
  { id: "c_station", kind: "spot", label: "C.STATION", area: "大会運営", x: 54, y: 66, theme: "stadium", glyph: "C", cost: 2500, requiresMet: "naru", stat: "insight", stamina: -16,
    first: "ch1_c_station_visit", pool: ["cs_staff_greeting", "cs_customer_rumor", "cs_stage_setup", "cs_regular_chat", "cs_sensu_glimpse", "cs_kemuri_solo", "cs_uezono_taste", "cs_pakki_rehearsal", "cs_prep_line"], bg: "bg_c_station",
    desc: "大会を運営するチェーン店。噂も集まる。" },
  { id: "rest", kind: "rest", label: "家", area: "自宅", x: 89, y: 44, theme: "rest", glyph: "休", stamina: 55,
    desc: "体を休める。体力が大きく戻る。" },
];
/** 行き先の中の様子（マップ右下のプレビュー）。入ったときの背景と同じ絵を指す */
export const SPOT_PREVIEW = {
  tonari: "bg_tonari_inside", naru: "kemurikusa", adam: "bg_eden_shop", minto: "peppermint",
  shop: "bg_fookah_showroom", cafe: "bg_cafe", kannon: "bg_kannon", choizap: "bg_choizap",
  c_station: "bg_c_station", rest: "bg_home",
};
/** 第2章以降、SHISHARKを追加。保存を切り替えても古いピンを残さない。 */
/** 好感度の上がらない施設（#621・#784）。自分で選んだ1回の行動で、主な能力1つに2P。
 *  それ以外の行動は従来どおり最大2能力に各1P。 */
export const FACILITY_GROWTH_SPOTS = Object.freeze(["kannon", "choizap", "cafe", "axe_bar", "rojiura_cinema"]);
export const facilityGrowth = (spot) => FACILITY_GROWTH_SPOTS.includes(spot?.id)
  ? { budget: 1, points: 2, primary: spot.stat || null } : {};
export const allSpots = (region = null) => [...SPOTS, ...[samechanSpot(), trpgSpot(), cinemaSpot()].filter(Boolean)]
  .filter(spot => !region || (spot.region || "home") === region);
export const spotById = (id) => allSpots().find((s) => s.id === id);

/**
 * 施設の静かな回の巡回（SPV02）。束（昼・夜・雨）ごとに、読み終えた本数で次の一本を決める。
 * 来店回数の余りで選ぶと、昼と夜を交互に通う・雨の回や寄り道会話を挟む、で同じ一本に当たり続ける。
 * 本数はフラグ `_spot_turn_<施設>`（夜は `_night`、雨は `_rain` を付ける）に持つ。無い保存は先頭から読む。読み込めない台本は飛ばす。
 */
export function quietTurn(spotId, ids, bundle = "") {
  const pool = (ids || []).filter((id) => DB.dialogues[id]);
  if (!pool.length) return null;
  const key = `_spot_turn_${spotId}${bundle ? `_${bundle}` : ""}`;
  const count = Math.max(0, Math.floor(Number(state.flags[key]) || 0));
  return { id: pool[count % pool.length], key, count };
}
/** 夜の束がある施設の夜か（観音堂・サクッとジム）。夜は雨の回を出さない。 */
const nightBundle = (spot) => state.slot === 1 && !!spot.nightPool;
const quietVisit = (spot) => quietTurn(spot.id, quietSpotPool(spot, state.slot), nightBundle(spot) ? "night" : "");
const rainVisit = (spot) => isRainy() && !nightBundle(spot) ? quietTurn(spot.id, RAIN_SPOT_TEXTS[spot.id], "rain") : null;

// ---------------------------------------------------------------- 状態の読み取り

export const storyCount = (id) => state.story[id] || 0;
/** 固有会話をもう読んだか。並び順と消化数で決まるので、フラグの無い旧セーブでも同じに分かる */
export function storySeen(dialogueId) {
  for (const [charId, seq] of Object.entries(VISIT_SEQ)) {
    const at = seq.indexOf(dialogueId);
    if (at >= 0) return storyCount(charId) > at;
  }
  // 第5章の自由行動・決戦の場面は、ch5-progress.js の既読表で引く（終幕から、つむぎの場面を読んだかを見る。2026-11-24 添削 N9）
  return state.flags?._ch5?.read?.[dialogueId] === true;
}

const NIGHT_STORIES = new Set([
  "ch1_sumi_training", "ch1_sumi_secret", "ch1_sumi_closing", "ch1_sumi_final",
  "ch1_tsumugi_fifth", "ch1_tsumugi_smoke_color", "ch1_minto_phantom_smell",
]);
/** 通常段階会話は章をまたいでも既存の必要ハートで解放し、最古未読を一訪問一本だけ読む。 */
// 師匠の修業と恋人・専用ルートは、この通常列のハート判定で止めない。
const HEART_STORY_EXEMPT = new Set(["sumi"]);
const heartStoryTarget = (id, s) => !!VISIT_SEQ[id] && !HEART_STORY_EXEMPT.has(id)
  && !(s?.lovers || []).includes(id);
/** 旧公開portは保持するが、通常好感度を会話数で制限しない。 */
export function storyAffinityCap(id, s = state) { return Infinity; }
setStoryAffinityCap(storyAffinityCap);
export function storyHeartReady(charId, index, s = state) {
  if (!heartStoryTarget(charId, s)) return true;
  const need = Math.min(index, AFFINITY_RANK_PTS.length - 1);
  return (s?.affinity?.[charId] || 0) >= AFFINITY_RANK_PTS[need];
}
const storyAvailable = (id) => (!NIGHT_STORIES.has(id) || state.slot >= 1) && storyOpenByHeart(id);
function storyOpenByHeart(id) {
  for (const [charId, seq] of Object.entries(VISIT_SEQ)) {
    const at = seq.indexOf(id);
    if (at >= 0) return storyHeartReady(charId, at);
  }
  return true;
}
/** 店に通って親しくなってから、店内で正体がつながる一度だけの会話。 */
export const mintoIdentityRevealDue = () => !state.flags._minto_identity_revealed
  && storyCount("minto") >= 2 && affinityLevel("minto") >= 3;
const mintoRevealAtVisit = charId => charId === "minto" && mintoIdentityRevealDue() && !!DB.dialogues.ch1_minto_identity_reveal;
/** 夜の2階で試作品を確かめる一度きりの回（#1696）。固有会話3本目の後、新しい話が無い来店で読む。 */
const RIO_PROTOTYPE = "ch1_rio_prototype_night";
const RIO_PROTOTYPE_SEEN = `_spot_seen_${RIO_PROTOTYPE}`;
export const rioPrototypeDue = () => !state.flags[RIO_PROTOTYPE_SEEN]
  && storyCount("rio") >= 3 && !!DB.dialogues[RIO_PROTOTYPE]?.lines?.length;
/** ブルーベリーの土産話（#3081）。固有会話6本と試作回を読み終えた後、新しい話が無い来店で一度だけ読む。
 * 4本目「客の顔」（吸ってる人の顔を知らない・ブルーベリーの話）の後日談だが、♥4・♥5の段階会話（#2025）を
 * 飛ばさないよう、出すのは全て読み終えてからにする。 */
const RIO_BLUEBERRY = "ch1_rio_blueberry_report";
const RIO_BLUEBERRY_SEEN = `_spot_seen_${RIO_BLUEBERRY}`;
export const rioBlueberryDue = () => !state.flags[RIO_BLUEBERRY_SEEN]
  && storyCount("rio") >= 6 && !!state.flags[RIO_PROTOTYPE_SEEN] && !!DB.dialogues[RIO_BLUEBERRY]?.lines?.length;
/** #3081 物語系の一度きり。土産話のあと、夜の2階の来店で一本ずつ。繰り返しの小品には入れない。 */
export const RIO_STORY_EXTRAS = Object.freeze([
  "ch1_rio_lot_return",
  "ch1_rio_name_blank",
  "ch1_rio_unsigned",
  "ch1_rio_practice_note",
  "ch1_rio_strip_spill",
  "ch1_rio_tired_nose",
  "ch1_rio_recheck",
]);
export const rioStoryExtraDue = () => {
  if (storyCount("rio") < 6 || !state.flags[RIO_PROTOTYPE_SEEN] || !state.flags[RIO_BLUEBERRY_SEEN]) return null;
  return RIO_STORY_EXTRAS.find((id) => !state.flags[`_spot_seen_${id}`] && DB.dialogues[id]?.lines?.length) || null;
};
/** #3081 物語系の一度きり。締めくくりのあと、tonariの来店で一本ずつ。繰り返しの小品には入れない。 */
export const TSUMUGI_STORY_EXTRAS = Object.freeze([
  "ch1_tsumugi_one_ear",
  "ch1_tsumugi_short_tail",
  "ch1_tsumugi_window_line",
  "ch1_tsumugi_pen_down",
  "ch1_tsumugi_low_water",
  "ch1_tsumugi_steam_color", // #4568 共感覚: 湯気の色と「嘘つき」と言われた子どもの頃（本人が一度だけ話す）
]);
export const tsumugiStoryExtraDue = () => {
  if (!state.finales?.tsumugi || storyCount("tsumugi") < (VISIT_SEQ.tsumugi?.length || 0)) return null;
  return TSUMUGI_STORY_EXTRAS.find((id) => !state.flags[`_spot_seen_${id}`] && DB.dialogues[id]?.lines?.length) || null;
};
/** 煙がピンク（SPC13）。煙の色を打ち明けた固有会話（ch1_tsumugi_smoke_color）まで読んだあと、新しい話が無い来店で一度。 */
const TSUMUGI_PINK = "ch1_tsumugi_pink_smoke";
const TSUMUGI_PINK_SEEN = "_tsumugi_pink_smoke_done";
export const tsumugiPinkDue = () => !state.flags[TSUMUGI_PINK_SEEN]
  && storyCount("tsumugi") >= (VISIT_SEQ.tsumugi?.length || 0)
  && !!DB.dialogues[TSUMUGI_PINK]?.lines?.length;
/** 端の席（#3081）。固有会話を読み終え、店で正体がつながったあと、新しい話が無い来店で一度。
 * 正面の映え席と、カウンター横の席。大会の前後どちらでも、今の店の話だけにする。 */
const MINTO_SIDE_SEAT = "ch1_minto_side_seat";
const MINTO_SIDE_SEAT_SEEN = "_minto_side_seat_done";
const MINTO_QUIET_HELLO = "ch1_minto_quiet_hello";
const MINTO_QUIET_HELLO_SEEN = "_minto_quiet_hello_done";
export const mintoSideSeatDue = () => !state.flags[MINTO_SIDE_SEAT_SEEN]
  && storyCount("minto") >= VISIT_SEQ.minto.length
  && !!state.flags._minto_identity_revealed
  && !!DB.dialogues[MINTO_SIDE_SEAT]?.lines?.length;
/** 端の席の次の来店で、店の声と小さい声を一度だけ聞き分ける（#3081）。 */
export const mintoQuietHelloDue = () => !state.flags[MINTO_QUIET_HELLO_SEEN]
  && !!state.flags[MINTO_SIDE_SEAT_SEEN]
  && !!DB.dialogues[MINTO_QUIET_HELLO]?.lines?.length;
/** 蒸らしのタイマーを預ける（#3081）。固有会話のあと、正体がつながった来店で一度。
 * #3093 の端の席とは別の旗。同じ「繰り返しの前」に入るので、合流時は分岐の順で前後が決まる。 */
const MINTO_TIMER_HAND = "ch1_minto_timer_hand";
const MINTO_TIMER_HAND_SEEN = "_minto_timer_hand_done";
const MINTO_CHEKI_KEEP = "ch1_minto_cheki_keep";
const MINTO_CHEKI_KEEP_SEEN = "_minto_cheki_keep_done";
export const mintoTimerHandDue = () => !state.flags[MINTO_TIMER_HAND_SEEN]
  && storyCount("minto") >= VISIT_SEQ.minto.length
  && !!state.flags._minto_identity_revealed
  && !!DB.dialogues[MINTO_TIMER_HAND]?.lines?.length;
/** タイマーの次の来店で、上げないチェキを一度だけ（#3081）。 */
export const mintoChekiKeepDue = () => !state.flags[MINTO_CHEKI_KEEP_SEEN]
  && !!state.flags[MINTO_TIMER_HAND_SEEN]
  && !!DB.dialogues[MINTO_CHEKI_KEEP]?.lines?.length;
/** チェキの次の来店で、新作「極冷ミント」の味見を一度だけ（SPC15）。 */
const MINTO_COOL_MINT = "ch1_minto_cool_mint";
const MINTO_COOL_MINT_SEEN = "_minto_cool_mint_done";
export const mintoCoolMintDue = () => !state.flags[MINTO_COOL_MINT_SEEN]
  && !!state.flags[MINTO_CHEKI_KEEP_SEEN]
  && !!DB.dialogues[MINTO_COOL_MINT]?.lines?.length;
/** みんととの2ショットチェキ（PFC17）。2ショットは頼んで出るものではなく、来店の会話の流れで撮って、そのまま渡してくれる。
 * 2回目の固有会話の後、新しい話が無い来店で、この順に一本ずつ（写真は台本の buy_keepsake が0円で記念品へ入れる）。
 * あいだに一度は、いつもの来店（チェキを頼める回）を挟む。core/minto-cheki-data.js の MINTO_TWOSHOT_CHEKIS と同じ順。 */
export const MINTO_TWOSHOT_EVENTS = Object.freeze([
  "minto_twoshot_half_heart",
  "minto_twoshot_stiff_peace",
  "minto_twoshot_drink",
  "minto_twoshot_horns_prank",
  "minto_twoshot_side_by_side",
]);
export const mintoTwoShotDue = () => {
  if (storyCount("minto") < 2) return null;
  const at = state.flags._minto_twoshot_at;
  if (Number.isInteger(at) && (state.visits.minto || 0) < at + 1) return null;
  return MINTO_TWOSHOT_EVENTS.find((id) => !state.flags[`_spot_seen_${id}`] && DB.dialogues[id]?.lines?.length) || null;
};
/**
 * 章が明けて最初の来店で一度だけ読む後日談（#2026）。第1章で実際に通った店主だけ（regulars は
 * 章の切り替え時の記録。ch2-progress.js）。既読は台本末尾の set_flag。第2章の地元の地図だけが入口。
 * なるは修行から戻った後、ドバイへ発つ前の準備期間（第4章の flags._ch4_prep、出発前）だけ。第1章からの
 * 好敵手なので regulars は見ず、面識だけを見る。第3章の電話（ch3_naru_reconcile）の「帰ったら、約束の一台を」の続き（#2035）。
 */
export const AFTER_CHAPTER_VISITS = Object.freeze({
  adam: { chapter: 2, regulars: "_ch1_regulars", scene: "ch1_adam_after_ch1", done: "ch1_adam_after_ch1_done" },
  minto: { chapter: 2, regulars: "_ch1_regulars", scene: "ch1_minto_after_ch1", done: "ch1_minto_after_ch1_done" },
  naru: { chapter: 4, prep: "_ch4_prep", scene: "ch1_naru_after_return", done: "ch1_naru_after_return_done" },
});
export function afterChapterVisitDue(charId, s = state) {
  const entry = AFTER_CHAPTER_VISITS[charId];
  const known = entry?.regulars ? !!s.flags?.[entry.regulars]?.[charId] : !!s.met?.[charId];
  const inPrep = !entry?.prep || !!s.flags?.[entry.prep] && !s.flags[entry.prep].departed;
  return entry && (s.chapter || 1) === entry.chapter && !s.flags?.[entry.done] && known && inPrep
    && DB.dialogues[entry.scene]?.lines?.length ? entry.scene : null;
}
/**
 * その章の間だけ店で読める短い会話（第2章の凛想・VOL13）。段階会話より先に、一来店に一本ずつ・一度だけ。
 * flag は読める時期（味の不調の後など）。台本は章の準備期間に読み込む（data/dialogue/ch2_home.json）ので、未読込なら出さない。
 * 初対面の固有会話（VISIT_SEQ の1本目）を読んだ相手だけ（呼び名・面識を前提にするため）。柚ヶ谷の三人は、第2章の最初の来店の会話
 * （remake_ch2_<id>_chat。flags._ch2_talks）を読んだ相手だけ。
 * 既読は `_talk_seen_<scene>`。好感度は通い訪問と同じ+5。flag が「!」で始まる時は、その旗が立っていない時だけ読む。
 * prep は、東京・ドバイへ発つ前の地元の準備3日（chapters/departure-prep.js）だけ読む送り出しの会話（第3・4章・N3a）。
 * 出発後（その章の大会の前後とも）には出ないので、大会後の分岐は持たない。台本は準備期間に読み込む（第3章は data/dialogue/ch3_ch4_home.json、
 * #3097 PR-I で足した第4章のつむぎ・ひより・柚ヶ谷の三人は data/dialogue/ch4_prep_home.json）。
 * untilRift は、なるとの対峙（naruRiftActive）より前だけ読む会話。対峙の後、なるは店を長く休むため。
 * サメちゃんの店（SHISHARK）は来店の処理が別なので、同じ扱いの会話を daily/samechan.js の SAMECHAN_PREP_TALKS に持つ。
 * ひより（tonariに仕事帰りに寄る）も同じ理由で daily/hiyori.js の HIYORI_PREP_TALKS に持つ。
 * つむぎは tonari の客席の来店（daily/tonari.js の tonariCustomer → visitChar）、柚ヶ谷の三人は柚ヶ谷の店の来店
 * （chapters/ch2-preparation.js の visitPreparationSpot）で読む。
 */
export const CHAPTER_TALKS = Object.freeze({
  rio: Object.freeze([
    // 「……君、今日は煙の褒め方が嘘だね」（characters.json の凛想）。味の不調に誰より早く気づく
    { chapter: 2, scene: "ch2_rio_taste", flag: "_ch2_taste_distant" },
    { chapter: 2, scene: "ch2_rio_strawberry" },
    // #3097 第1弾: 柚ヶ谷の匂いを嗅ぎ当て、吸う人の顔の報告を受け取る（ルート・♥段階・大会の前後に依存しない普段の会話）
    { chapter: 2, scene: "ch2_rio_city_scent" },
    // #3097 PR-C: 朝の満員電車は柔軟剤の見本市。匂わない車両をはじめに聞く（はじめは試作を吸わない）
    { chapter: 2, scene: "ch2_rio_rush_hour" },
    // #3097 第2弾（VOL20）: 試香の日の昼は塩だけのおにぎり。はじめは「顔で答える係」（味の不調の前後どちらでも読める）
    { chapter: 2, scene: "ch2_rio_plain_lunch" },
    // #3097 第3弾: 袋のラベルの言葉を、吸う人に伝わる方で選ぶ（はじめは客の言い方で答える）
    { chapter: 2, scene: "ch2_rio_label_words" },
    { chapter: 3, scene: "ch3_prep_rio", prep: true },
    { chapter: 4, scene: "ch4_prep_rio", prep: true },
  ]),
  adam: Object.freeze([
    // DAL01: 黒板の設計図。十年後に建つダブルアップルランドを、夢として先に見せる（造る話・お金は十年後だけ）
    // DAL04: 同じ回で試作のポップコーンを食べる。答えは味の不調（_ch2_taste_distant）の前後で台本の中で分ける
    { chapter: 2, scene: "ch2_adam_dream_blueprint" },
    // #3097 第1弾: 柚ヶ谷の林檎を買いに行くため、券売機の押し方を習う（はじめは吸った感想を言わない）
    { chapter: 2, scene: "ch2_adam_ticket_machine" },
    // #3097 PR-C: 券売機の回の続き（柚ヶ谷で迷って買った七つの林檎）と、初めての客への「在庫切れ」
    { chapter: 2, scene: "ch2_adam_yuzugaya_apples" },
    { chapter: 2, scene: "ch2_adam_out_of_stock" },
    // #3097 第2弾（VOL20）: 皮が途切れた日は遠出しない決まりで、柚ヶ谷の林檎を一つだけ頼まれる
    { chapter: 2, scene: "ch2_adam_apple_errand" },
    // #3097 第3弾: 皮の長さの手帳。頼んだ日の赤と、アダムが柚ヶ谷で買った林檎の黒丸
    { chapter: 2, scene: "ch2_adam_peel_record" },
    { chapter: 3, scene: "ch3_prep_adam", prep: true },
    { chapter: 4, scene: "ch4_prep_adam", prep: true },
  ]),
  minto: Object.freeze([
    // #3097 第1弾: 通勤客向けのチェキのフレームの試し撮り。営業中の口調だけで、正体・ルート・♥段階に依存しない
    { chapter: 2, scene: "ch2_minto_commute_frame" },
    // #3097 PR-C: 客の忘れ物の定期券と、ミントの強さの札。営業中の口調だけ（年齢・正体・♥段階に触れない）
    { chapter: 2, scene: "ch2_minto_lost_pass" },
    { chapter: 2, scene: "ch2_minto_mint_scale" },
    // #3097 第2弾（VOL20）: 客のあだ名の手帳。営業中の口調だけ（年齢・正体・♥段階に触れない）
    { chapter: 2, scene: "ch2_minto_nickname_notes" },
    // #3097 第3弾: 「傘の人」が傘を忘れた日（手帳の回の続き）
    { chapter: 2, scene: "ch2_minto_umbrella_day" },
    { chapter: 3, scene: "ch3_prep_minto", prep: true },
    { chapter: 4, scene: "ch4_prep_minto", prep: true },
  ]),
  // #3097 PR-I: 窓際の席のつむぎ（tonariの客席）。同行・応援の話はしない（第4章はドバイへ必ず応援に来る・SPC17）
  tsumugi: Object.freeze([
    // #3097 第5弾: 第2章、客としてtonariへ来た日の窓際の席（木炭と食パン・電車に乗せる猫・客席から聞く炭の音）。
    // 大会・味の感想・コンテストの結果・煙の色に触れない
    { chapter: 2, scene: "ch2_tsumugi_charcoal_bread" },
    { chapter: 2, scene: "ch2_tsumugi_train_cat" },
    { chapter: 2, scene: "ch2_tsumugi_customer_seat" },
    { chapter: 2, scene: "ch2_tsumugi_window_paper" },
    { chapter: 3, scene: "ch3_prep_tsumugi", prep: true },
    { chapter: 4, scene: "ch4_prep_tsumugi", prep: true },
  ]),
  // #3097 PR-I: 柚ヶ谷の三人（第2章の通い訪問の店）
  ageha: Object.freeze([
    { chapter: 3, scene: "ch3_prep_ageha", prep: true },
    { chapter: 4, scene: "ch4_prep_ageha", prep: true },
  ]),
  kumicho: Object.freeze([
    { chapter: 3, scene: "ch3_prep_kumicho", prep: true },
    { chapter: 4, scene: "ch4_prep_kumicho", prep: true },
  ]),
  kuraudo: Object.freeze([
    // 第2章で余りチケットを受け取った人は、ライブの夜（ch3_prep_kuraudo_live）が東京への送り出しを兼ねるので出さない
    { chapter: 3, scene: "ch3_prep_kuraudo", prep: true, flag: "!_ch2_kuraudo_ticket" },
    { chapter: 4, scene: "ch4_prep_kuraudo", prep: true },
  ]),
  naru: Object.freeze([
    // #3097 PR-C: 看板の電球の付け替え。DAY3の祝いの後、DAY11の対峙より前だけ（対峙の後は店を長く休む）
    { chapter: 2, scene: "ch2_naru_sign_light", flag: "_ch2_naru_warm_done", untilRift: true },
    // #3097 第5弾: 電球の回の「それは、今度な」の続き（モンブランの組み方）。同じく祝いの後・対峙より前だけ
    { chapter: 2, scene: "ch2_naru_montblanc", flag: "_ch2_naru_warm_done", untilRift: true },
  ]),
});
/**
 * 出発前の地元の準備期間か。判定は core/chapter-clock.js の departurePrep と同じ
 * （この画面を単体で読み込むテストが多いので import しない。core/travel-budget.js と同じ扱い）。
 */
const inDeparturePrep = (s = state) => {
  const prep = s?.chapter === 3 ? s.flags?._ch3_prep : s?.chapter === 4 ? s.flags?._ch4_prep : null;
  return !!prep && !prep.departed && Number.isInteger(prep.startDay);
};
// 読める時期の旗。「!」で始まる旗は、立っていない時だけ（バイトの接客の trigger_flag と同じ書き方）
const talkFlagMet = (flags, flag) => !flag || (flag.startsWith("!") ? !flags?.[flag.slice(1)] : !!flags?.[flag]);
export function chapterTalkDue(charId, s = state) {
  if (!((s?.story?.[charId] || 0) >= 1) && !((s?.flags?._ch2_talks?.[charId] || 0) >= 1)) return null;
  return (CHAPTER_TALKS[charId] || []).find(talk => (s?.chapter || 1) === talk.chapter && s.phase === "daily"
    && (!talk.prep || inDeparturePrep(s)) && (!talk.untilRift || !naruRiftActive(s))
    && !s.flags?.[`_talk_seen_${talk.scene}`] && talkFlagMet(s.flags, talk.flag)
    && DB.dialogues[talk.scene]?.lines?.length)?.scene || null;
}
/**
 * 章が店で読ませる本編・会話（第2章の期限つき訪問など・VOL13）。章のモジュールが判定を登録し、地図の「！」に使う。
 * 訪問の中身は章の performSpot が受け持つ。登録が無ければ何も出さない。
 */
let chapterVisitDue = () => false;
export function setChapterVisitDue(fn) { chapterVisitDue = typeof fn === "function" ? fn : () => false; }

/** 第2章の地元の店で、今の来店で章内の短い会話へ進めるか。 */
export function hasChapterTwoVisitContinuation(spot) {
  if (state.chapter !== 2 || (spot.region || "home") !== "home") return false;
  const tonari = spot.kind === "tonari";
  const showroom = spot.id === "shop";
  if (!tonari && !showroom && spot.kind !== "rival") return false;
  const charId = tonari ? "tsumugi" : showroom ? "rio" : spot.charId;
  if (!chapterTalkDue(charId) || chapterVisitDue(charId) || afterChapterVisitDue(charId)
    || mintoRevealAtVisit(charId) || questionVisitDue(charId)) return false;
  if (tonari) return state.visitedDay.tonari_customer !== state.day && tsumugiAtTonari(state);
  if (showroom) return !rioUnavailable(state);
  return true;
}

/** 次に会うと新しいイベントがあるか（固有会話・途中の質問・好感度MAXの締めくくり）。 */
export function hasNewStory(charId) {
  if (chapterVisitDue(charId) || chapterTalkDue(charId)) return true;
  if (afterChapterVisitDue(charId)) return true;
  if (charId === "minto" && mintoIdentityRevealDue()) return true;
  if (questionVisitDue(charId)) return true;
  if (charId === "rio" && rioPrototypeDue()) return true;
  if (charId === "rio" && rioBlueberryDue()) return true;
  if (charId === "rio" && rioStoryExtraDue()) return true;
  if (charId === "tsumugi" && (tsumugiPinkDue() || tsumugiStoryExtraDue())) return true;
  if (charId === "minto" && (mintoSideSeatDue() || mintoQuietHelloDue() || mintoTimerHandDue() || mintoChekiKeepDue() || mintoCoolMintDue() || mintoTwoShotDue())) return true;
  const id = (VISIT_SEQ[charId] || [])[storyCount(charId)];
  if (id && !visitStorySkipped(state, charId, id)) return storyAvailable(id);
  return questionVisitDue(charId) || finaleAtVisit(charId);
}

/** 実来店と予定表示で、同じ既存repeat（訪問順・雨差分）を読む。状態は進めない。 */
function repeatVisitDialogue(charId) {
  const pool = REPEAT_POOL[charId] || [0, 1, 2, 3].map(i => `remake_repeat_${charId}_${i}`);
  if (charId === "adam" && (state.chapter || 1) >= 2) pool.push("remake_repeat_adam_4");
  const rain = `remake_repeat_${charId}_rain`;
  return isRainy() && affinityLevel(charId) >= 1 && DB.dialogues[rain]
    ? rain : pool[(state.visits[charId] || 0) % pool.length];
}

/** ひよりのsoft priority用。初対面・専用回・紹介・未取得台本・♥5後の場面（#3693）を短日常と扱わない。 */
export function shortNormalVisit(spot) {
  const valid = id => !!DB.dialogues[id]?.lines?.length;
  const bondAfterStory = id => bondAfterNext(state, id)?.kind === "story";
  if (spot?.kind === "samechan") {
    if (!state.met?.samechan || cinemaIntroductionDue(state)) return false;
    const receipt = state.flags._samechan_visit;
    const id = receipt?.stamp === `${state.chapter}:${state.day}:${state.slot}`
      ? receipt.dialogue : samechanVisitDialogue();
    return !!id?.startsWith("samechan_shop_repeat_") && valid(id) && !bondAfterStory("samechan");
  }
  if (spot?.kind === "rival") {
    const id = spot.charId;
    if (!id || !state.met?.[id] || !storyCount(id) || id === "naru" && naruRiftActive(state)
      || hasNewStory(id) || finaleAtVisit(id) || spotFollowupDue(id, state, DB.dialogues) || bondAfterStory(id)) return false;
    if (id === "naru" && storyCount(id) >= 2 && !state.flags._cafe_introduced
      && DB.dialogues.ch1_naru_cafe_intro) return false;
    return valid(repeatVisitDialogue(id));
  }
  if (spot?.id === "c_station") {
    const n = (state.spotVisits?.[spot.id] || 0) + 1;
    if (n < 2 || !state.reel?.introDone || state.flags._pakki_first_spin_pending
      || state.flags._ev_reviewer_cameo && !state.flags._ev_reviewer_payoff && DB.dialogues.ch1_reviewer_payoff
      || spotEncounterDue(spot.id, n, state, DB.dialogues, { wide: state.growth?.nodes?.includes("K19") && growthEnabled() })) return false;
    return valid((rainVisit(spot) || quietVisit(spot))?.id);
  }
  return false;
}

/** 店主の固有イベントと、初めて訪れる施設のイベントを同じ印で案内する。 */
export function hasNewEvent(spot) {
  if (isClosed(spot)) return false;
  if (spot.boardOnly) {
    if (!state.flags._kannon_growth_intro_done) return true;
    if (visitedToday(spot.id)) return false;
    const next = (state.spotVisits?.[spot.id] || 0) + 1;
    return next === 1 || !!spotEncounterDue(spot.id, next, state, DB.dialogues, { wide: state.growth?.nodes?.includes("K19") });
  }
  // 章の側の行き先（第3章の東京など）は、自分で新しい話があるかを返せる。
  if (typeof spot.hasNew === "function") return !!spot.hasNew();
  if (spot.kind === "tonari") return state.slot === 0 && state.visitedDay.tonari_baito !== state.day
    && (hasNewStory("sumi") || finaleAtVisit("sumi", 1) || bondAfterNext(state, "sumi")?.kind === "story")
    || state.visitedDay.tonari_customer !== state.day && tsumugiAtTonari(state)
      && (hasNewStory("tsumugi") || bondAfterNext(state, "tsumugi")?.kind === "story")
    || hiyoriAtTonari();
  if (spot.kind === "shop") return !rioUnavailable(state) && hasNewStory("rio");
  if (spot.charId === "samechan") {
    const scene = samechanVisitDialogue();
    return !!scene && !scene.startsWith("samechan_shop_repeat_") && !!DB.dialogues[scene]?.lines?.length;
  }
  if (spot.charId) return hasNewStory(spot.charId);
  if (!spot.first || !DB.dialogues[spot.first]) return false;
  return spot.id === "choizap" ? !state.flags._gym_member : !(state.spotVisits?.[spot.id] > 0);
}

export function isClosed(spot) {
  return isClosedBase(spot) || isEarlyClosed(spot);
}
/** 営業時間・臨時休業・定休日だけで見た閉店（早じまいを除く）。居合わせる人の抽選（daily/roamers.js）が使う。 */
export function isClosedBase(spot) {
  return !openingStatus(spot, state).ok || isTemporaryClosed(spot) || isClosedDay(spot);
}
/**
 * 定休日（day % 7 が closedOn の日）か。closedFrom（保存を受け取る関数）がある店は、それが true になってから定休日を取る
 * （ドバイの FESTA は初めて太陽に会う場面の後から。期限の夜の場面と重ねない）。
 */
export const isClosedDay = (spot, save = state) => !!spot?.extraClosedDay?.(save)
  || (spot?.closedOn !== undefined && (save?.day ?? 0) % 7 === spot.closedOn
    && (typeof spot.closedFrom !== "function" || !!spot.closedFrom(save)));
// 早じまい（2026-11-28 オーナー「ライバルは定休日とか早じまいした日に、よその店で居合わせる」）。
// 店主がよその店へ居合わせに出た夜だけ閉める。判定は daily/roamers.js が登録する（循環importを避ける）。
let earlyClosure = () => false;
export function setEarlyClosure(check) { earlyClosure = typeof check === "function" ? check : () => false; }
/** 今夜は店主が早じまいして、よその店へ出ている。 */
export const isEarlyClosed = spot => !!spot && !!earlyClosure(spot);

export function naruRiftActive(save = state) {
  const flags = save?.flags;
  return (save?.chapter || 1) >= 2 && !!(
    flags?._ch2_read_ch2_naru_confrontation
    || flags?._ch2_night_11_done
    || flags?._ch2_naru_listened
    || flags?._ch2_naru_hurt
  );
}

/**
 * 届いたLIMEで知らせた臨時休暇は、その章・その日だけ店にも反映する。なるは対峙後、行き先を告げず修行へ出るため継続して休業にする。
 * 修行から戻った後の一度だけの来店（AFTER_CHAPTER_VISITS の naru）と、再開済みの第5章では開ける。
 */
export const naruShopClosed = (s = state) => s?.chapter !== 5 && naruRiftActive(s) && !afterChapterVisitDue("naru", s);
export function isTemporaryClosed(spot) {
  return !!spot.charId && (
    state.flags[`_temporary_closed_${spot.charId}`] === `${state.chapter || 1}:${state.day}`
    || spot.charId === "naru" && naruShopClosed()
  );
}

export function visitedToday(spotId) {
  return state.visitedDay[spotId] === state.day;
}

export function isUnlocked(spot) {
  if (spot.boardOnly) {
    // 初回の本筋より先に盤の説明を始めない。導入済み・旧セーブでは火種を使い切っても入口を残す。
    if (state.chapter === 1 && state.day < 3 && !state.flags._kannon_growth_intro_done) return false;
    if (state.flags._kannon_growth_intro_done || state.flags._delivery_adam_done || state.growth?.earned > 0 || hidaneTotal() > 0) return true;
  }
  if (spot.id === "rojiura_cinema") return cinemaDiscovered(state);
  if (spot.id === "axe_bar" && !axeBarDiscovered(state)) return false;
  if (spot.id === "cafe") return !!state.flags._cafe_introduced || (state.spotVisits?.cafe || 0) > 0;
  // 旧保存でも実際に訪れた施設は保持する。面識だけの解放は引き継がない。
  return !spot.requiresMet || !!state.flags[`_spot_guide_${spot.requiresMet}`] || (state.spotVisits?.[spot.id] || 0) > 0;
}

/** マップに出す名前（店主に会う前は店名の看板だけ） */
/** 店種は詳細カードだけに添える。ピン名・ID・保存値は変えない。 */
export function spotDetailLabel(spot) {
  const category = ["tonari", "rival", "samechan"].includes(spot.kind) || spot.id === "c_station"
    ? "シーシャ屋" : spot.kind === "shop" ? "ショップ" : null;
  return category ? `${spot.label}（${category}）` : spot.label;
}

export function hasContact(id, { remember = true } = {}) {
  if (id === "uezono" || id === "sensu") return false; // 上園・千須会長とは大会などで会い、LIME は交換しない。
  if (state.contacts.includes(id)) return true;
  if (state.flags[`_lime_contact_${id}`] || storyCount(id) >= (LIME_EXCHANGE[id] || 99)) {
    if (remember) state.contacts.push(id);
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- 訪問

export const bgRef = (name) => `res://assets/backgrounds/${name}.png`;

/**
 * キャラに会う。固有会話が残っていれば次の1本（読んだ直後に途中の質問があれば続けて）。
 * 尽きたら、途中の質問の訪問 → 好感度MAXの締めくくり（一度だけ・専用ハガル）→ 通い訪問の小会話の順。
 * 初対面は♥1ちょうど。2回目以降の報酬: 固有会話・締めくくり=好感度+16／通い=好感度+8（第5章は+10／+5。core/stats.js の visitAffinity）。通常の主要能力は1P。
 */
const visitsInFlight = new WeakMap();
export async function visitChar(charId, { welcome = null, signal = null } = {}) {
  if (charId === "naru" && naruShopClosed()) return false;
  const owner = state;
  const active = visitsInFlight.get(owner) || new Set();
  if (active.has(charId) || signal?.aborted) return false;
  visitsInFlight.set(owner, active); active.add(charId);
  const affinityOptions = { firstMeeting: !!owner.flags[`_affinity_first_meeting_pending_${charId}`]
    || !owner.met[charId] && !owner.story[charId] && !owner.visits[charId] };
  try {
    const live = () => state === owner && !signal?.aborted;
    const read = async (scene, opts = {}) => {
      if (!live()) return false;
      const result = await play(scene, { growthScene: typeof scene === "string" && !scene.startsWith("venue_"), ...opts, signal });
      return live() && !!result && !result.cancelled;
    };
    if (charId === "sumi") await meetHiyoriAtTonari();
    if (!live()) return false;
    syncMintoKnowledge();
    const visit = (state.visits[charId] || 0) + 1;
    const seq = VISIT_SEQ[charId] || [];
    const idx = storyCount(charId);
    // Keep already-connected legacy saves from repeating the newly early exchange.
    // The original story-count thresholds remain a compatibility path only.
    if (["naru", "adam"].includes(charId) && hasContact(charId)) {
      state.flags[`_lime_contact_${charId}`] = true;
    }
    if (charId === "adam" && (state.chapter || 1) === 1 && !state.flags._delivery_adam_done
      && (state.flags._delivery_adam_told || state.flags._delivery_batch_started)) {
      state.flags._delivery_adam = true;
    }
    const bg = bgRef(VISIT_BG[charId] || "bg_tonari_inside");
    const followup = spotFollowupDue(charId, state, DB.dialogues);
    if (followup && !await read(followup, { bg })) return false;
    // ♥5の締めくくりの後（#3693）: 物語の場面・段階・締めくくりが無い来店で、いつもの小会話の代わりに♥5後の場面を一度ずつ。
    // 読み終えたら短い汎用（core/bond-after.js）。施設の話の続きを読んだ来店は、いつもの小会話のまま。台本を読めなければ小会話へ戻す。
    let bondAfter = !followup && !hasNewStory(charId) ? bondAfterNext(state, charId) : null;
    if (bondAfter) {
      try { await loadBondAfterScenes(DB); } catch { bondAfter = null; }
      if (!live()) return false;
      refreshPlaceCue(charId);
    }
    const afterChapter = afterChapterVisitDue(charId);
    // 正体がつながる回・途中の質問を読む来店では、章の間だけの会話は次の来店へ残す（下の分岐の順と同じ）。
    const mintoReveal = mintoRevealAtVisit(charId);
    const chapterTalk = afterChapter || mintoReveal || questionVisitDue(charId) ? null : chapterTalkDue(charId);
    // 施設で交わした話の続きは、店舗の昼夜挨拶より先に返す。章明けの再訪・章の間だけの会話・♥5後の場面は自前の来店描写があるので挨拶を挟まない。
    if (welcome && state === owner && idx > 0 && !afterChapter && !chapterTalk && bondAfter?.kind !== "story" && DB.dialogues[welcome]) {
      if (!await read(welcome, { bg })) return false;
    }
    if (afterChapter) {
      // 既読フラグは台本末尾の set_flag。中断では立たず、次の来店で読み直せる。
      if (!await read(afterChapter, DB.dialogues[afterChapter].metadata?.bg ? {} : { bg })) return false;
      gainAffinity(charId, visitAffinity("talk"), affinityOptions);
    } else if (mintoReveal) {
      // 正体がつながる日の照れた接客を最後まで見せ、通常回は次の来店へ残す。
      if (!await read("ch1_minto_identity_reveal")) return false;
      gainAffinity(charId, visitAffinity("story"), affinityOptions);
    } else if (questionVisitDue(charId)) {
      // 節目を先に読んだ旧セーブ・♥3未満で外出した場合も、次の実対面で分岐を受け取る。
      if (!await playQuestionVisit(charId, { bg, signal, deferSave: true }) || !live()) return false;
      gainAffinity(charId, visitAffinity("talk"), affinityOptions);
    } else if (chapterTalk) {
      // 章の間だけの会話（VOL13）。完読してから既読にする。中断なら次の来店で読み直せる。
      if (!await read(chapterTalk, DB.dialogues[chapterTalk].metadata?.bg ? {} : { bg })) return false;
      state.flags[`_talk_seen_${chapterTalk}`] = true;
      gainAffinity(charId, visitAffinity("talk"), affinityOptions);
    } else if (idx < seq.length && DB.dialogues[seq[idx]] && storyAvailable(seq[idx]) && !visitStorySkipped(state, charId, seq[idx])) {
      // 冒頭で読んだ講座は、段階の同じ位置で続きの会話に替える（#4878）。台本が無ければ元の段階会話。
      const swapped = visitStoryScene(state, charId, seq[idx]);
      const scene = DB.dialogues[swapped]?.lines?.length ? swapped : seq[idx];
      const opts = DB.dialogues[scene].metadata?.bg ? {} : { bg };
      // 試供品は完読で受領する。SKIPでは進行を確定せず、次回読み直せるようにする。
      if (charId === "rio" && seq[idx] === "ch1_rio_third") opts.cancelOnSkip = true;
      if (!await read(scene, opts)) return false;
      state.story[charId] = idx + 1;
      gainAffinity(charId, visitAffinity("story"), affinityOptions);
      // 初回読了と通常獲得はここで確定する。後続の質問・勧誘の中断で保証だけを失わない。
      if (idx === 0) ensureAffinityLevel(charId, 1);
      if (await afterStory(seq[idx], { bg, signal, deferSave: true }) === false || !live()) return false;
    } else if (finaleAtVisit(charId)) {
      if (!await playFinale(charId, { bg, signal, deferSave: true }) || !live()) return false;
      gainAffinity(charId, visitAffinity("story"), affinityOptions);
    } else if (charId === "rio" && rioPrototypeDue()) {
      if (!await read(RIO_PROTOTYPE, {})) return false;
      state.flags[RIO_PROTOTYPE_SEEN] = true;
      gainAffinity(charId, visitAffinity("talk"), affinityOptions);
    } else if (charId === "rio" && rioBlueberryDue()) {
      if (!await read(RIO_BLUEBERRY, {})) return false;
      state.flags[RIO_BLUEBERRY_SEEN] = true;
      gainAffinity(charId, visitAffinity("talk"), affinityOptions);
    } else if (charId === "rio" && rioStoryExtraDue()) {
      const scene = rioStoryExtraDue();
      if (!await read(scene, {})) return false;
      state.flags[`_spot_seen_${scene}`] = true;
      gainAffinity(charId, visitAffinity("talk"), affinityOptions);
    } else if (charId === "tsumugi" && tsumugiPinkDue()) {
      // 完読してから既読。中断では旗を残さず、次の来店で読み直せる。
      if (!await read(TSUMUGI_PINK, DB.dialogues[TSUMUGI_PINK].metadata?.bg ? {} : { bg })) return false;
      state.flags[TSUMUGI_PINK_SEEN] = true;
      gainAffinity(charId, visitAffinity("talk"), affinityOptions);
    } else if (charId === "tsumugi" && tsumugiStoryExtraDue()) {
      const scene = tsumugiStoryExtraDue();
      if (!await read(scene, { bg })) return false;
      state.flags[`_spot_seen_${scene}`] = true;
      gainAffinity(charId, visitAffinity("talk"), affinityOptions);
    } else if (charId === "minto" && mintoSideSeatDue()) {
      // 完読してから既読。中断では旗を残さず、次の来店で読み直せる。
      if (!await read(MINTO_SIDE_SEAT, DB.dialogues[MINTO_SIDE_SEAT].metadata?.bg ? {} : { bg })) return false;
      state.flags[MINTO_SIDE_SEAT_SEEN] = true;
      gainAffinity(charId, visitAffinity("story"), affinityOptions);
    } else if (charId === "minto" && mintoQuietHelloDue()) {
      if (!await read(MINTO_QUIET_HELLO, DB.dialogues[MINTO_QUIET_HELLO].metadata?.bg ? {} : { bg })) return false;
      state.flags[MINTO_QUIET_HELLO_SEEN] = true;
      gainAffinity(charId, visitAffinity("story"), affinityOptions);
    } else if (charId === "minto" && mintoTimerHandDue()) {
      if (!await read(MINTO_TIMER_HAND, DB.dialogues[MINTO_TIMER_HAND].metadata?.bg ? {} : { bg })) return false;
      state.flags[MINTO_TIMER_HAND_SEEN] = true;
      gainAffinity(charId, visitAffinity("story"), affinityOptions);
    } else if (charId === "minto" && mintoChekiKeepDue()) {
      if (!await read(MINTO_CHEKI_KEEP, DB.dialogues[MINTO_CHEKI_KEEP].metadata?.bg ? {} : { bg })) return false;
      state.flags[MINTO_CHEKI_KEEP_SEEN] = true;
      gainAffinity(charId, visitAffinity("story"), affinityOptions);
    } else if (charId === "minto" && mintoCoolMintDue()) {
      // 完読してから既読。中断では旗を残さず、次の来店で読み直せる。
      if (!await read(MINTO_COOL_MINT, DB.dialogues[MINTO_COOL_MINT].metadata?.bg ? {} : { bg })) return false;
      state.flags[MINTO_COOL_MINT_SEEN] = true;
      gainAffinity(charId, visitAffinity("story"), affinityOptions);
    } else if (charId === "minto" && mintoTwoShotDue()) {
      // 2ショットの回（PFC17）。完読してから既読。中断では旗を残さず、次の来店で読み直せる。
      const scene = mintoTwoShotDue();
      if (!await read(scene, DB.dialogues[scene].metadata?.bg ? {} : { bg })) return false;
      state.flags[`_spot_seen_${scene}`] = true;
      state.flags._minto_twoshot_at = visit;
      gainAffinity(charId, visitAffinity("talk"), affinityOptions);
    } else if (bondAfter) {
      if (!await read(bondAfter.scene, DB.dialogues[bondAfter.scene].metadata?.bg ? {} : { bg })) return false;
      markBondAfterRead(state, charId, bondAfter);
      gainAffinity(charId, visitAffinity("talk"), affinityOptions);
    } else {
      const rainy = isRainy();
      const id = repeatVisitDialogue(charId);
      const dlg = DB.dialogues[id];
      const opener = rainy && dlg ? DB.dialogues.remake_rain_opener?.lines || [] : [];
      if (!await read(opener.length ? { ...dlg, lines: [...opener, ...(dlg?.lines || [])] } : id, { bg })) return false;
      gainAffinity(charId, visitAffinity("talk"), affinityOptions);
    }
    if (!live()) return false;
    // 回数は紹介を出す条件だけ。実際の紹介を完読するまで喫茶店を解放しない。
    if (charId === "naru" && storyCount("naru") >= 2 && !state.flags._cafe_introduced
      && DB.dialogues.ch1_naru_cafe_intro) {
      if (!await read("ch1_naru_cafe_intro", { bg })) return false;
      state.flags._cafe_introduced = true;
    }
    // 話の初回・繰り返し・質問回でも、体力を使った訪問の基礎成長を揃える。
    state.visits[charId] = visit;
    releaseAffinity(charId);
    earnStat(CHAR_STAT[charId], 4);
    markMet(charId);
    hasContact(charId); // 交換済みの判定をこの場で記録
    await maybeRecruitTrpgMember(charId);
    if (!live()) return false;
    return true;
  } finally { active.delete(charId); }


}

const rivalDeliveryPending = (charId, s = state) => (s?.chapter || 1) === 1
  && ["minto", "adam"].includes(charId) && !s?.flags?.[`_delivery_${charId}_done`]
  && !!(s?.flags?.[`_delivery_${charId}_told`] || s?.flags?.[`_delivery_${charId}`] || s?.flags?._delivery_batch_started);

const deliveriesInFlight = new WeakSet();

/** 昼の任意訪問・帰り道の案内のどちらからも、手渡し完了時に納品済みと経験値を確定する。 */
export async function deliverToRival(spot) {
  const owner = state, charId = spot?.charId;
  if (!owner || !rivalDeliveryPending(charId, owner) || isClosed(spot) || deliveriesInFlight.has(owner)) return false;
  deliveriesInFlight.add(owner);
  try {
    const f = owner.flags;
    refreshPlaceCue(spot.id);
    f[`_delivery_${charId}`] = true;
    playBgm("bgm_rival_shop");
    if (charId === "minto") {
      // 荷物だけを渡し、客としての初回接客は自由行動に残す。
      const result = await play("remake_delivery_minto_handoff", { bg: "res://assets/backgrounds/peppermint.png" });
      if (state !== owner || !result || result.cancelled) return false;
      f.known_name_minto = true;
      f._met_minto = true;
      markMet("minto");
    } else {
      // EDENの初来店は従来どおりスミさんの指定による無料体験。
      if (!f._delivery_adam_visit_done) {
        if (!(await visitChar(charId)) || state !== owner) return false;
        f._delivery_adam_visit_done = true;
        save({ quiet: true });
      }
      const result = await play("remake_delivery_adam_ramune", { bg: bgRef(VISIT_BG.adam) });
      if (state !== owner || !result || result.cancelled) return false;
      const item = RAMUNE.sugoi_ramune;
      giveRamune(owner, item.id);
      delete f._delivery_adam_visit_done;
      gainCard({ kind: "info", icon: item.image, main: item.name, sub: "1個手に入れた" });
    }
    f[`_delivery_${charId}_done`] = true;
    gainExp(EXP.tutorial, { key: `ch1_delivery_${charId}`, tag: "配達" });
    save(); // 経験値と納品済みは同じ保存に入り、再入店やLOADで増やさない。
    return true;
  } finally {
    deliveriesInFlight.delete(owner);
  }
}

/** expense: スミさんのおつかいの来店（第1章1日目の偵察）。一服の代金は店持ちで、所持金は減らさない（#4234 オーナー決定「配達中はお金が減らない」）。 */
export async function visitRival(spot, { expense = false } = {}) {
  if (!spot || isClosed(spot)) return false;
  const owner = state;
  if (rivalDeliveryPending(spot.charId, owner)) return deliverToRival(spot);
  refreshPlaceCue(spot.id);
  playBgm("bgm_rival_shop");
  // 相席予定の昼は「一人占め」を出さない。奥の席の夜は、隣席が呼ぶ夜の挨拶を出さない
  // （閉店間際で他の客は帰ったあと。台詞正本・実遭遇の処理は維持する）。
  const welcome = spot.charId === "minto" && ((state.slot === 0 && hiyoriShopEncounterDue(spot)) || hiyoriMintoRestSeatDue(spot))
    ? null : `venue_${spot.charId}_${state.slot === 0 ? "day" : "night"}`;
  // 初来店（台本の中に記念のチェキがある）と、正体がつながった日の来店では、チェキを頼む選択を出さない。
  // 2ショットの回（その場で撮って渡してくれる）を読んだ来店でも出さない。
  const chekiBefore = spot.charId === "minto" && !expense && storyCount("minto") >= 1 && !mintoRevealAtVisit("minto");
  const twoShotBefore = state.flags._minto_twoshot_at;
  const completed = await visitChar(spot.charId, { welcome });
  // 配達やチュートリアルの面識ではなく、自主来店の会話を終えてから地図に出す。
  if (completed && state === owner) {
    if (!expense) addMoney(-(spot.cost || 0), { shishaShop: true });
    addStamina(spot.stamina || -16);
    state.flags[`_spot_guide_${spot.charId}`] = true;
    // 来店の精算のあとで、チェキを頼むか選ぶ（PFC14）
    if (chekiBefore && state.flags._minto_twoshot_at === twoShotBefore) await offerMintoCheki();
  }
  return completed;
}

/** 施設スポット。場所ごとの成長・体力変化と、時々会う街の人の小話。 */
export async function visitSpot(spot) {
  if (spot.id === "rojiura_cinema") return visitCinema();
  if (!openingStatus(spot, state).ok) return false;
  refreshPlaceCue(spot.id);
  const n = (state.spotVisits?.[spot.id] || 0) + 1;
  const owner = state;
  // 初回は場所の紹介（サクッとジム は入会まで）。再訪と夜は、静かな回を束ごとに順番に読む（quietTurn）。
  let id = spot.first, turn = null;
  const revisit = spot.id === "choizap" ? !!state.flags._gym_member : n > 1 || spot.id !== "kannon" && nightBundle(spot);
  if (revisit) turn = quietVisit(spot);
  const encounter = spotEncounterDue(spot.id, n, state, DB.dialogues, { wide: state.growth?.nodes?.includes("K19") && growthEnabled() });
  if (encounter) turn = null;
  // 雨の日（2回目以降）は雨の回を出す
  if (n > 1) turn = rainVisit(spot) || turn;
  if (turn) id = turn.id;
  else if (encounter) id = encounter;
  // お忍び客の回収: tonari で覆面レビュアーを接客していたら、2回目以降の来店で記事の噂を聞く
  if (spot.id === "c_station" && n > 1 && state.flags._ev_reviewer_cameo && !state.flags._ev_reviewer_payoff && DB.dialogues.ch1_reviewer_payoff) {
    id = "ch1_reviewer_payoff";
  }
  // 第2章の雨の日は、引いた回をその章の雨の台本に差し替えて一度だけ読む（#3097 PR-B）。夜の束の施設は昼だけ。
  // 巡回は引いた回を読んだものとして進め、経験値も引いた回の鍵で数える（差し替えた台本の ID では増やさない）。
  const rain = turn && id === turn.id && !nightBundle(spot) ? chapterRainScene(spot.id, state, DB.dialogues, isRainy()) : null;
  const result = await play(rain || id, { bg: bgRef(spot.bg), growthScene: true, ...(rain ? { growthKey: id } : {}) }); // bgUrl が昼夜差分（_day/_night）を選ぶ
  if (state !== owner || !result || result.cancelled) return false;
  // 入会を見送った時はトレーニングしていない。体力・訪問記録・行動枠・経験値を精算せず地図へ戻る。
  if (spot.id === "choizap" && !owner.flags._gym_member) return false;
  if (spot.cost) addMoney(-spot.cost, { shishaShop: spot.id === "c_station" });
  addStamina(spot.stamina || 0);
  (state.spotVisits ||= {})[spot.id] = n;
  if (id === "ch1_reviewer_payoff") state.flags._ev_reviewer_payoff = true;
  // 読んだ束だけ次へ送る。寄り道会話・記事の噂の来店では送らない。
  if (turn && id === turn.id) state.flags[turn.key] = turn.count + 1;
  recordSpotEncounter(spot.id, id, n, state);
  if (spot.id === "c_station") {
    state.flags._c_station_registered = true;
    await installReel();
  }
  // キャラとの会話があった来店には重ねない（くつろいだ静かな来店だけ）
  if (spot.id === "cafe" && !encounter) await maybeCafeIdea(spot, n);
  earnStat(spot.stat, 4);
}

/** 喫茶こはくのおまけ: くつろいでいると、たまに配合を思いつく（ライバルの話の想起／自分のひらめき） */
async function maybeCafeIdea(spot, visit) {
  const pick = pickCafeIdea(state, DB.recipes || [], { rainy: isRainy() });
  if (!pick || !cafeIdeaDue(state, visit)) return;
  const owner = state;
  await play(ideaDialogue(pick), { bg: bgRef(spot.bg), growthScene: true });
  if (state !== owner) return;
  const combo = markCafeIdea(state, pick, DB.flavors || []);
  toast(`📝 試したい配合をメモした ──「${combo}」（配合の画面でひらめきに出る）`, { kind: "good", se: "page" });
}

/** 家で休む小品（SPV03）。順番に読み、雨の日は雨の回。体調を崩した日の「残りを全部休む」は別の一本（remake_rest_day）。 */
export const REST_SCENES = Object.freeze(["remake_rest", "remake_rest_b", "remake_rest_c", "remake_rest_d", "remake_rest_e"]);
export const REST_RAIN_SCENES = Object.freeze(["remake_rest_rain"]);

/**
 * @param options.call 休む場面の代わりに読む電話（章の定義の restCall が返す { id, done }。第5章のヌールのテレビ電話・#4640）。
 *   読み終えた時だけ done(owner) で記録し、休む場面の巡回は進めない。全部休む日（fullDay）には使わない
 */
export async function restAtHome(spot, { fullDay = false, call = null } = {}) {
  const owner = state;
  // 家で休む間は、直前の店の曲（tonari・ライバル店など）を流し続けない。帰宅と同じ街の曲へ戻す。
  playBgm(state.chapter === 2 ? "bgm_yuzugaya" : state.chapter === 4 ? "bgm_dubai" : "kansetsu_shomei_to_black_coffee");
  addStamina(spot.stamina);
  delete state.flags._cold_pending;
  delete state.flags._overwork;
  state.flags._home_tonight = state.slot >= 1;
  const callId = !fullDay && call?.id ? call.id : null;
  const rainy = !fullDay && !callId && isRainy();
  const turn = fullDay || callId ? null : rainy && quietTurn("rest", REST_RAIN_SCENES, "rain") || quietTurn("rest", REST_SCENES);
  // 第2章の雨の日は、雨の回を章の台本に一度だけ差し替える（#3097 PR-B。休む回は経験値の付かない場面で、巡回はそのまま進む）
  const rain = rainy ? chapterRainScene("rest", state, DB.dialogues, true) : null;
  const result = await play(callId || (fullDay ? "remake_rest_day" : rain || turn?.id || REST_SCENES[0]));
  if (state !== owner || !result || result.cancelled) return;
  if (callId) {
    const reply = call.followUp ? await play(call.followUp) : null;
    if (state !== owner || call.followUp && (!reply || reply.cancelled)) return;
    call.done?.(owner, reply);
  }
  if (turn) owner.flags[turn.key] = turn.count + 1;
  if (owner.chapter === 2) {
    if (!owner.flags._ch2_rest_taken) {
      await play("ch2_rest_notebook");
      if (state !== owner) return;
    }
    owner.flags._ch2_rest_taken = true;
  }
}

/** 好感度の段階（♥の数） */
export const hearts = (id) => affinityLevel(id);
