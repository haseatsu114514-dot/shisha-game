import { runTournamentEve } from "./tournament-eve.js";
import { shareCatSouvenir } from "../daily/tetsuko-souvenirs.js";
// 第3章の東京14日を、第1・2章と同じ日常ループ（daily/calendar.js の runDaily）で遊ぶ（VOL03・2026-11-02
// オーナー「3も4も14日」）。日付・昼夜・体力・睡眠・天気・LIMEの受信箱・地図・育成（上限82）・寝る前の家シーシャは
// 日常ループが持つ。ここは東京だけの部分:
//   - 本筋の場面: 昼の行動を使う場面（slotEvent）と夜の予定（nightEvents）。並びと日付は ch3-progress.js の CH3_DAILY_PLAN
//   - 恋人の東京訪問: 約束した時間帯に、合流・散歩が一つの行動として入る（core/tokyo-visits.js）
//   - 行き先: mukai（手伝い・ましろちゃんとの時間・店番・作業台・裏口のてつこ）・煙幕・Smoke & Glory・鉄の煙・公園・
//     東京の店・サクッとジム・池の弁天堂・クラブSEAM・mukaiの奥の部屋（地元との連絡は右上の LIME の一番上の行）
//   - 寄り道（任意の場面）は、その場所を訪ねた時に一つずつ読む（行動を使うので選んで読む。台本の能力報酬も効く）。
//     遠くからの電話（みんと・つむぎ・ひより）は、本筋の予定が無い夜に一つ届く
//     地元からの電話（スミさん・アダム・凛想・神崎・サメちゃん・クラウド）は、奥の部屋で休んだ時に一本ずつ届く（#3097 第2弾）
// 現在地は flags._ch2_region = "tokyo"（HUD の街の札）。台詞の正本は data/dialogue/ch3_*.json と ch3_tokyo_daily.json。
import { state, save, timeOfDay } from "../core/state.js";
import { DB, bgUrl, displayName } from "../core/data.js";
import { TOURNAMENT_VENUE_BG } from "../core/tournament-venues.js";
import { layers, setBg, toast, modal } from "../core/ui.js";
import { play } from "../vn/engine.js";
import { runDaily } from "../daily/calendar.js";
import { showHud } from "../daily/hud.js";
import { addMoney, addStamina, earnStat, gainAffinity, paidAction, earnSceneCompletion } from "../core/stats.js";
import { openShop } from "../daily/shop.js";
import { TOKYO_VISIT_COST, quietTurn } from "../daily/spots.js";
import { TOKYO_GYM_SCENES, TOKYO_GYM_IDS, TOKYO_GYM_TURN } from "./ch3-activity-progress.js";
import { spendableMoney } from "../core/travel-budget.js";
import { ROKURO_PLACE, kilnPiece, workshopOpen } from "../core/rokuro.js";
import { canReflect, reflectAt } from "../daily/reflection.js";
import { consultLessons } from "../core/growth.js";
import { readDialogues, loadStoryRoutes } from "../core/chapter-data.js";
import { chapterDay } from "../core/chapter-clock.js";
import { tokyoTime, TOKYO_FREE_TIMES_V3, timeNumber } from "../core/tokyo-clock.js";
import { dueTokyoVisit, completeTokyoVisitAction, visitContacts, syncTokyoVisits, visitingTokyo } from "../core/tokyo-visits.js";
import { CH3_DAILY_PLAN, chapterThreeScenes, chapterThreeProgress, completeChapterThreeScene } from "./ch3-progress.js";
import { OUTING_DIALOGUE_IDS, outingCounts, outingDialogueId, outingScript, outingAffinity, outingReason, chapterThreeOutingCandidates, recordChapterThreeOuting,
  hearTetsukoName, roomRestId, recordRoomRest, ROOM_REST_IDS, homeCallId, recordHomeCall, HOME_CALL_IDS } from "./ch3-outing-progress.js";
import { availableChapterThreeTrials } from "./ch3-trial-progress.js";
import { runMukaiDeliveryWork } from "./ch3-deliveries.js";
import { availableOptionalScenes, commitOptionalRead, selectChapterThreeEvening,
  eveningRecord, EVENING_WINDOW } from "./ch3-story-wiring.js";
import { loverMilestonesDue, prepareLoverMilestones, readLoverMilestone, pendingLoverLime } from "./lover-entry.js";
import { mashiroTimeOpen, spendMashiroTime } from "./mashiro-time.js";
import { petitAfterDate } from "../daily/petit-shuraba.js";
import { questionVisitDue, playQuestionVisit, finaleAtVisit, playFinale } from "../daily/bonds.js";
import { runMukaiShift, loadMukaiShift, mukaiShiftPayText, MUKAI_SHIFT_STAMINA, mukaiWorkShift, MUKAI_SEAT, takeMukaiSeat } from "./tokyo-mukai.js";
import { addRoamerSpots, addRoamerShops } from "../daily/roamers.js";
import { openTetsukoTime, settleTetsukoTime, tetsukoVisitKey, tetsukoPlayedToday } from "../minigames/tetsuko-time.js";
import { tetsukoDropIn } from "../minigames/tetsuko-model.js";
import { tetsukoBackdoorText } from "../minigames/tetsuko-shop.js";
import { chainStageAt } from "./visit-chains.js";
import { chainVisitDue, playChainStage } from "./visit-chain-play.js";
import { bondAfterNext, markBondAfterRead, loadBondAfterScenes } from "../core/bond-after.js";

export const TOKYO = "tokyo";
const BG = name => bgUrl(name, timeOfDay());
const CALL_NIGHT_FLAG = "_ch3_tokyo_call_night"; // 遠くからの電話を受けた夜（通算日）。同じ夜に二度届けない

// ---- 寄り道の置き場所 ------------------------------------------------------------------
// 任意の場面の location を、東京の地図の行き先へ。電話の場面は夜の予定として届く（行動を使わない）。
const PLACE_OF_LOCATION = Object.freeze({
  mukai: "mukai", "東京の問屋": "mukai", "ましろの部屋": "mukai",
  "煙幕": "enmaku", "鉄の煙": "volk", "Smoke & Glory": "steve",
});
const CALL_SCENES = Object.freeze(["ch3_minto_small_lies", "ch3_tsumugi_slump", "hiyori_tokyo_contact"]);
const isCall = id => CALL_SCENES.includes(id);
const optionalPlace = scene => isCall(scene.id) ? null : PLACE_OF_LOCATION[scene.location] || null;

let routes = null;
let optional = [];
/** 寄り道の候補を引き直す（地図を開くたび・訪問のたび）。 */
async function refreshOptional() {
  routes ||= await loadStoryRoutes();
  optional = availableOptionalScenes(routes, state);
  return optional;
}
const optionalAt = place => optional.filter(scene => optionalPlace(scene) === place);

// ---- 本筋の場面 -------------------------------------------------------------------------
const nextScene = (value = state) => chapterThreeScenes(value)[chapterThreeProgress(value).stage] || null;
const planOf = scene => scene ? CH3_DAILY_PLAN[scene.id] || null : null;
const tokyoDay = (value = state) => chapterDay(value);

/** 今の時間帯に読む、昼の行動を使う本筋の場面（日付を過ぎていれば遅れても読む）。 */
function dueSlotScene(value = state) {
  const scene = nextScene(value), plan = planOf(scene);
  if (!plan || plan.kind !== "slot") return null;
  const day = tokyoDay(value);
  return day > plan.day || day === plan.day && value.slot >= plan.slot ? scene : null;
}
/** 今夜読む本筋の場面（日付を過ぎていれば遅れても読む）。 */
function dueNightScene(value = state) {
  const scene = nextScene(value), plan = planOf(scene);
  return plan?.kind === "night" && tokyoDay(value) >= plan.day ? scene : null;
}

/** 大会前の東京の最後の朝（DAY14）の通算日。 */
export const tokyoTournamentDay = (value = state) => chapterThreeProgress(value).startDay + 13;

// ---- 行き先 -----------------------------------------------------------------------------
const spot = fields => Object.freeze({ region: TOKYO, kind: "ch3_tokyo", ...fields });
const visitBg = { mukai: "bg_mukai_shop", enmaku: "bg_yohaku_shop", steve: "bg_steve_shop", volk: "bg_volk_shop", park: "bg_tokyo_park" };
export const CH3_TOKYO_SPOTS = Object.freeze([
  spot({ id: "ch3_tokyo_mukai", place: "mukai", label: "mukai", area: "高架下の商店街", x: 29.6, y: 62.7, theme: "baito", glyph: "店",
    face: "mukai_master", teacher: "mashiro", preview: "bg_mukai_shop", desc: "客席で一服したり、ましろと過ごしたりできる。帰りに裏口のてつこにも会える。" }),
  // 東京のライバルの店の定休日（day % 7。2026-11-28 オーナー「東京やドバイの店にも定休日を作って」）。mukai は働いている店なので休まない
  spot({ id: "ch3_tokyo_enmaku", place: "enmaku", label: "煙幕", area: "洞吹の店", x: 45.3, y: 49.7, theme: "rival", glyph: "煙", closedOn: 3,
    face: "ayatori", teacher: "ayatori", freshnessKey: "ayatori", preview: "bg_yohaku_shop", fee: TOKYO_VISIT_COST, desc: "洞吹の店。お茶と、ノートの続き。", met: "ayatori" }),
  spot({ id: "ch3_tokyo_steve", place: "steve", label: "Smoke & Glory", area: "スティーブの店", x: 23.3, y: 36.1, theme: "rival", glyph: "煙", closedOn: 4,
    face: "steve", teacher: "steve", freshnessKey: "steve", preview: "bg_steve_shop", fee: TOKYO_VISIT_COST, desc: "タイマーの並ぶ店。", met: "steve" }),
  spot({ id: "ch3_tokyo_volk", place: "volk", label: "鉄の煙", area: "ヴォルクの店", x: 55.9, y: 40.4, theme: "rival", glyph: "煙", closedOn: 1,
    face: "volk", teacher: "volk", freshnessKey: "volk", preview: "bg_volk_shop", fee: TOKYO_VISIT_COST, desc: "熱と部屋を測る店。", met: "volk" }),
  spot({ id: "ch3_tokyo_kumogama", place: "kumogama", ...ROKURO_PLACE,
    desc: "ろくろでハガルを挽く。体験は昼の行動1回・3,000円。受け取りは翌日から。" }),
  spot({ id: "ch3_tokyo_park", walk: true, place: "park", label: "公園", area: "池のある公園", x: 69, y: 62, theme: "park", glyph: "園",
    preview: "bg_tokyo_park", stamina: 20, desc: "何も決めずに歩いて、少し体を休める。" }),
  spot({ id: "ch3_tokyo_shop", place: "shop", label: "Dr.fookah 東京店", area: "駅前の店", x: 15, y: 51, theme: "shop", glyph: "卸",
    preview: "bg_fookah_tokyo", noTime: true, desc: "東京の店。葉を買える（時間は使わない）。" }),
  spot({ id: "ch3_tokyo_gym", place: "gym", freshnessKey: "tokyo:gym", label: "サクッとジム", area: "高架下のジム", x: 34.9, y: 75.9, theme: "gym", glyph: "体",
    preview: "bg_choizap", stamina: -8, stat: "charm", gym: true, desc: "全国の店で使える会員証で、体を動かす。" }),
  // 公園の池に浮かぶお堂。id は仮置きの「路地裏の神社」の時のまま（互換）
  spot({ id: "ch3_tokyo_shrine", place: "shrine", label: "池の弁天堂", area: "公園の池", x: 91, y: 73, theme: "rest", glyph: "弁",
    preview: "bg_tokyo_benten", noTime: true, desc: "池に浮かぶ小さなお堂に手を合わせる。時間は使わない。" }),
  // 店名は入口で知る（DJS12）。店主の針間ヨルに会うまでは「地下の店」と出す（daily/map.js の charId・unknownLabel）。
  spot({ id: "ch3_tokyo_club", place: "club", label: "クラブSEAM", area: "路地の地下", x: 86, y: 50, theme: "stadium", glyph: "♪",
    charId: "yoru", unknownLabel: "地下の店", unknownDesc: "地下から低い音がする。のぞいてみる。",
    preview: "bg_club_seam_entrance", desc: "セットを選んで曲をつなぐ。" }),
  spot({ id: "ch3_tokyo_room", place: "room", label: "mukaiの奥の部屋", area: "店の奥", x: 45, y: 63, theme: "rest", glyph: "休",
    preview: "bg_mukai_shop", stamina: 55, desc: "寝泊まりしている部屋で休む。体力が大きく戻る。" }),
].map(entry => Object.freeze(Object.defineProperties({ ...entry, hasNew: () => spotHasNew(entry) }, entry.fee ? {
  // 地図の利用料（daily/spot-access.js・map.js が読む）。締めくくり（♥5）は客の一台ではなく代金がかからないので、
  // 一台分のお金が無い日は利用料なしで入れて、締めくくりだけを選べる（visitRivalShop は fee で払えるかを見る）。
  cost: { enumerable: true, get: () => rivalFinaleAt(entry.place) && spendableMoney(state) < entry.fee ? 0 : entry.fee },
} : {}))));

function spotHasNew(entry) {
  if (chainStageAt(state, entry.place)) return true; // 通いの続きの次の段（chapters/visit-chains.js）
  if (["mukai", "enmaku", "steve", "volk"].includes(entry.place) && optionalAt(entry.place).length) return true;
  if (rivalFinaleAt(entry.place)) return true; // 洞吹・スティーブ・ヴォルクの締めくくり（IR22・#2028）
  if (bondAfterStoryAt(entry.place)) return true; // ♥5後の場面（#3693）
  if (entry.place === "mukai") return mukaiBondDue() || outingsAt("mukai").some(outing => !outing.repeat);
  return outingsAt(entry.place).some(outing => !outing.repeat);
}

const outingsAt = place => chapterThreeOutingCandidates(state).filter(outing => outing.place === place && outing.id !== "tetsuko");
const mashiroMilestoneDue = () => loverMilestonesDue(["mashiro"]).length > 0;
const mukaiBondDue = () => mashiroMilestoneDue() || questionVisitDue("mashiro") || finaleAtVisit("mashiro");
/** その場所の人の♥5後の場面（物語の5本）がまだ残っているか（#3693。短い汎用は新着にしない）。 */
const bondAfterStoryAt = place => bondAfterNext(state, CH3_TOKYO_SPOTS.find(entry => entry.place === place)?.teacher)?.kind === "story";

const ROAMER_TOKYO_SPOTS = () => state.chapter === 3 ? chapterThreeTokyoSpots() : [];
const ROAMER_TOKYO_SHOPS = () => state.chapter === 3 ? CH3_TOKYO_SPOTS : [];

/** 今の時間・物語の時点で地図に出す行き先。 */
export function chapterThreeTokyoSpots() {
  const night = state.slot >= 1;
  return CH3_TOKYO_SPOTS.filter(entry => {
    if (entry.met && !state.met?.[entry.met]) return false;
    if (["enmaku", "steve", "volk"].includes(entry.place)) return !!rivalFinaleAt(entry.place) || optionalAt(entry.place).length > 0 || outingsAt(entry.place).length > 0;
    if (entry.place === "kumogama") return workshopOpen(state);
    if (entry.place === "gym") return !!state.flags._gym_member;
    if (entry.place === "shrine") return canReflect(state);
    if (entry.place === "club") return night;
    return true;
  }).map(entry => entry.place === "mukai" && outingById("mukai_help") ? { ...entry, sideVisit: tetsukoDropIn(state),
    workShift: { ...mukaiWorkShift(), expKey: MUKAI_SHIFT_EXP.key } }
    : entry.place === "kumogama" && kilnPiece(state) ? { ...entry, kind: "shop", noTime: true } : entry);
}

// ---- 読む -------------------------------------------------------------------------------
/**
 * 章の側の読み方（ch3.js の readScene: 名乗りの巻き戻し・告白の返事・作戦の選択）を使うと、HUD が章のカード用に
 * 差し替わるので、読み終えたら日常ループの HUD を戻す。
 */
async function keepDailyHud(task) {
  const root = layers.hud.firstElementChild;
  try { return await task(); }
  finally {
    if (root && !root.isConnected) layers.hud.replaceChildren(root);
    showHud(true);
  }
}

/** 読み終えたら true。中断・LOADは false（代金・体力・既読を残さない）。 */
async function readPlain(id, bg, owner, options) {
  if (bg) await setBg(BG(bg));
  if (state !== owner) return false;
  const result = await play(outingScript(owner, DB.dialogues[id], options), bg ? { bg: BG(bg) } : {});
  return state === owner && !!result && !result.cancelled;
}

// ---- 章定義 -----------------------------------------------------------------------------
/**
 * @param io.readScene (scene { id, bg }) => Promise<boolean> 章の側の読み方（ch3.js）
 * @param io.openRuleSheet () => Promise 受付の規則
 */
export function chapterThreeTokyoDefinition(io) {
  // よその店に居合わせる人（daily/roamers.js）。東京の日常ループでは、東京の店にいる
  addRoamerSpots(ROAMER_TOKYO_SPOTS);
  addRoamerShops(ROAMER_TOKYO_SHOPS); // ライバルの店は、地図に出ていない日でも定休日・早じまいを判定する
  return {
    get untilDay() { return tokyoTournamentDay(state); },
    tournamentName: "HAZE: NATIONAL TOKYO",
    get nightEvents() { const event = tokyoNightEvent(io); return event ? { [state.day]: event } : {}; },
    slotEvent: () => tokyoSlotEvent(io),
    mapOptions: () => {
      const owner = state;
      const firstFreeNight = tokyoDay() === 2 && state.slot === 1 && !state.flags._ch3_free_night_guide;
      return {
        regionId: TOKYO,
        regions: [{ id: TOKYO, label: "東京", background: () => bgUrl(`bg_tokyo_map_${timeOfDay()}`), spots: chapterThreeTokyoSpots }],
        onRegionChange: () => {},
        visitReminder: tokyoSocial?.tokyoVisitReminder(),
        notice: firstFreeNight ? "今夜は、地図から好きな行き先を選べる。" : "",
        onShown: firstFreeNight ? () => {
          if (state !== owner) return;
          state.flags._ch3_free_night_guide = true;
          save();
        } : null,
      };
    },
    // 夜は mukai の奥の部屋で寝る（地元へは帰らない）。地元の帰り道の一言・道での出会いは出さない（_home_tonight）。
    // 東京でも寝る前の家シーシャを選べる（荷物に詰めてきた台・VOL12）。
    beforeHomecoming: async () => {
      state.flags._home_tonight = true;
      await setBg(BG("bg_mukai_shop"));
      return true;
    },
    beforeInvitation: () => true,
    // 地元の恋人・知り合いとの連絡（デートの相談・訪問の約束）は、右上の LIME のトーク一覧の一番上から開く
    // （地図の「地元と連絡」は廃止。オーナー決定 2026-11-02）。
    limeShortcuts: () => [tokyoContactsShortcut()],
    // 地元の恋人のほうから「東京へ行ってもいい？」が朝の LIME で届く（返事で約束が決まる・MPI09）
    morningLime: () => tokyoSocial?.deliverTokyoVisitProposals() || 0,
    wakeBackground: () => "bg_mukai_shop",
    // 地元の恋人のデートの誘いは東京では受けられない（東京へ来る約束は右上の LIME の「地元との連絡」から）。
    dateInvitations: false,
    spotById: id => CH3_TOKYO_SPOTS.find(entry => entry.id === id) || null,
    performSpot: (entry, options) => performTokyoSpot(entry, io, options),
    // ムカイさんの LIME で呼ばれたシフト（VOL10。daily/calendar.js の約束から）
    mukaiShift: ({ called = false } = {}) => mukaiShift(state, { called }),
  };
}

// 東京の連絡（ch3-social.js）。日常ループの前に読み込む（朝の LIME の相談に使う）。
let tokyoSocial = null;

/** 右上の LIME の「地元との連絡」の行。訪問の相談・恋人からの未読があれば印を付ける。 */
function tokyoContactsShortcut() {
  const offers = Object.values(state.tokyoVisits?.offers || {}).filter(offer => !offer.held).length;
  const unread = pendingLoverLime({ senders: state.lovers || [] }).length;
  const reminder = tokyoSocial?.tokyoVisitReminder();
  const summary = state.contacts?.includes("ageha") ? "地元の恋人との相談・あげはとの雑談" : "地元の恋人との相談・連絡の記録";
  return {
    id: "tokyo_contacts", label: "地元との連絡", icon: "☎",
    sub: reminder || (offers ? "東京へ来る相談が届いている" : unread ? "恋人から新しいLIME" : summary),
    tag: reminder || offers ? "相談" : null, attention: !!reminder || offers > 0 || unread > 0,
    run: async () => {
      const social = await import("./ch3-social.js");
      await keepDailyHud(() => social.openTokyoLime({}));
    },
  };
}

/** 東京の14日を日常ループで回す。大会の朝（DAY14）か LOAD で戻る。 */
export async function runChapterThreeTokyo(io) {
  const owner = state;
  // 訪問の定義（ch3-social.js）は先頭で受け取る。並びの途中に読み込みを足しても位置がずれないように
  const [definitions] = await Promise.all([
    import("./ch3-social.js").then(social => { tokyoSocial = social; return social.loadTokyoSocial(); }),
    readDialogues("ch3_outings", OUTING_IDS).then(found => Object.assign(DB.dialogues, found)),
    readDialogues("ch3_activities", TOKYO_GYM_IDS).then(found => Object.assign(DB.dialogues, found)),
    readDialogues("ch3_tokyo_daily", TOKYO_DAILY_IDS).then(found => Object.assign(DB.dialogues, found)),
    readDialogues("ch3_home_calls", HOME_CALL_IDS).then(found => Object.assign(DB.dialogues, found)),
    ...Object.entries(RIVAL_OUTING_FILES).map(([file, ids]) => readDialogues(file, ids).then(found => Object.assign(DB.dialogues, found))),
    loadMukaiShift(),
    refreshOptional(),
    prepareLoverMilestones(["mashiro"]), // 交際済みの保存で地図のmukaiに節目の新着を出す
  ]);
  if (state !== owner) return;
  socialDefinitions = definitions;
  state.flags._ch2_region = TOKYO;
  state.phase = "daily";
  save();
  await runDaily(chapterThreeTokyoDefinition(io));
}

const OUTING_IDS = OUTING_DIALOGUE_IDS; // 通いの小会話（AFB02）も含む外出の台本
export const TOKYO_DAILY_IDS = Object.freeze([...ROOM_REST_IDS]);
// 洞吹・スティーブ・ヴォルクの♥3の友人の外出（#3097 PR-H）。LIME の誘い lime_outing_<id>_1 の accept_event で、
// daily/calendar.js の約束の処理が再生して _outing_done_<id> を立てる。大会後の寄り道（ch3-aftermath-progress.js）と同じ台本。
export const RIVAL_OUTING_FILES = Object.freeze({ ch3_rivals: ["outing_ayatori_1", "outing_steve_1"], ch3_volk: ["outing_volk_1"] });

// ---- 昼の行動を使う場面・約束 ----------------------------------------------------------
function tokyoSlotEvent(io) {
  const scene = dueSlotScene();
  if (scene) return { run: () => readStorySlot(io) };
  const visit = dueVisitNow();
  if (visit) return {
    beat: visit.plan.met ? `${visit.name}と、東京の街を歩く約束の時間だ──` : `${visit.name}を、東京駅へ迎えに行く時間だ──`,
    run: () => meetTokyoVisitor(visit),
  };
  return null;
}

/** 今の時間帯（昼／夜の行動）が恋人の東京訪問の約束か。前夜（d13-night）は夜の予定の方で扱う。 */
function dueVisitNow() {
  const day = tokyoDay();
  const base = TOKYO_FREE_TIMES_V3.find(window => window.day === day && window.slot === state.slot);
  if (!base || base.id === EVENING_WINDOW) return null;
  const window = tokyoTime(state, base);
  if (timeNumber(window) !== timeNumber(state)) return null;
  const plan = dueTokyoVisit(state, window);
  const definitions = tokyoDefinitions();
  if (!plan || !definitions) return null;
  const eligible = visitContacts(state, definitions).includes(plan.characterId)
    && (!plan.met || !state.flags._story_shuraba_unresolved);
  return eligible ? { plan, window, definitions, name: displayName(plan.characterId, state, { context: "private" }) } : null;
}
let socialDefinitions = null;
const tokyoDefinitions = () => socialDefinitions;

/**
 * 恋人の東京訪問（合流・散歩）は「その人に会う」行動。地元のデートと同じく、相手の鍵で X1・X2、場面の初完読で X5
 * （SPEC 1.3）。日常ループは本筋の場面と同じく paidAction の外で回すので、ここで包む。節目の場面は外（恋人の報酬の側）。
 */
async function meetTokyoVisitor({ plan, window, definitions }) {
  const owner = state, id = plan.characterId, kind = plan.met ? "date" : "meetup", sceneId = `ch3_visit_${id}_${kind}`;
  const { value: done } = await paidAction(async () => {
    const bg = window.slot ? "bg_tokyo_station_night" : "bg_tokyo_station_day";
    if (!await readPlain(sceneId, bg, owner)) return false;
    if (!completeTokyoVisitAction(state, definitions, plan.id, window)) return false;
    await shareCatSouvenir(id);
    if (state !== owner) return false;
    earnSceneCompletion(sceneId, owner);
    return true;
  }, { consumed: ok => ok === true, exp: personExp(id) });
  if (!done || state !== owner) return false;
  save();
  if (kind === "date") await readLoverMilestone(id);
  return state === owner;
}

/** 昼の行動を使う本筋の場面を一つ（同じ時間帯に続く場面はまとめて）。 */
async function readStorySlot(io) {
  const owner = state;
  for (let scene = dueSlotScene(), first = true; scene; scene = dueSlotScene(), first = false) {
    const plan = planOf(scene);
    // 同じ時間帯に続く場面だけをまとめる（DAY11の昼: 昨日とは違う今日 → 予想の外側）。
    if (!first && !(plan.day === tokyoDay() && plan.slot === state.slot)) break;
    if (!await readStory(io, scene) || state !== owner) return false;
    if (!completeChapterThreeScene(state, scene.id)) return false;
    save();
    if (scene.id === "ch3_mukai_arrival" || scene.id === "ch3_opening") break; // 到着日は昼と夜で一場面ずつ
  }
  return state === owner;
}

/** 本筋の一場面。受付（登録と規則）と初出勤（配達）は今の東京の行程と同じ手順。 */
async function readStory(io, scene) {
  const owner = state;
  if (scene.id === "ch3_opening") {
    return keepDailyHud(async () => {
      if (!state.flags._ch3_opening_read) {
        if (!await io.readScene(scene)) return false;
        state.flags._ch3_opening_read = true;
        save();
      }
      if (!state.flags._ch3_registration_read) {
        if (!await io.readScene({ id: "ch3_registration", bg: TOURNAMENT_VENUE_BG[3] })) return false;
        state.flags._ch3_registration_read = true;
        save();
      }
      if (!state.flags._ch3_rules_read) {
        await io.openRuleSheet();
        if (state !== owner) return false;
        state.flags._ch3_rules_read = true;
        save();
      }
      return true;
    });
  }
  if (scene.id === "ch3_mukai_intro") {
    return keepDailyHud(() => runMukaiDeliveryWork(state, { read: step => io.readScene(step), save, isCurrent: () => state === owner }));
  }
  return keepDailyHud(() => io.readScene(scene));
}

// ---- 夜の予定 ---------------------------------------------------------------------------
function tokyoNightEvent(io) {
  const scene = dueNightScene();
  if (scene) return {
    id: `tokyo-night:${scene.id}`, schedule: "fixed", pin: scene.location === "mukai" ? "ch3_tokyo_mukai" : null,
    label: scene.label, beat: scene.id === "ch3_individuality_doubt" ? "夜。全国大会の会場へ──" : `夜。${scene.location}へ──`,
    done: () => !dueNightScene(),
    run: () => readStoryNight(io),
  };
  const call = dueCall();
  if (call) return {
    id: `tokyo-call:${call.id}`, schedule: "fixed", pin: null, label: call.label, beat: "夜。奥の部屋で、スマホが震えた──",
    done: () => state.flags[CALL_NIGHT_FLAG] === state.day || !dueCall(),
    run: () => readCall(io, call),
  };
  return null;
}

async function readStoryNight(io) {
  const owner = state;
  for (let scene = dueNightScene(); scene; scene = dueNightScene()) {
    const eve = scene.id === "ch3_tournament_eve";
    // 恋人との夜を確定した後でLOADしても、選択を終えるまで日程を進めない。
    if (!eve || !state.flags._ch3_evening) {
      if (!await readStory(io, scene) || state !== owner) return;
      if (eve) {
        await settleEvening(io);
        if (state !== owner || !state.flags._ch3_evening) return;
      }
    }
    if (eve && !await keepDailyHud(runTournamentEve)) return;
    if (!completeChapterThreeScene(state, scene.id)) return;
    save();
  }
  await refreshOptional();
}

/** 前夜の過ごし方（大会前夜の場面の後）。約束のある恋人がいれば一緒に過ごし、無ければ休む。 */
async function settleEvening(io) {
  if (state.flags._ch3_evening) return;
  const owner = state, definitions = tokyoDefinitions() || await (await import("./ch3-social.js")).loadTokyoSocial();
  routes ||= await loadStoryRoutes();
  const window = tokyoTime(state, TOKYO_FREE_TIMES_V3.find(entry => entry.id === EVENING_WINDOW));
  const result = selectChapterThreeEvening(routes, state, definitions, window);
  for (const id of result.scenes) {
    // cast: 視線のカットイン（台本の motion "gaze" の短い版）に出すのは、その場にいる恋人だけ
    if (!await keepDailyHud(() => io.readScene({ id, bg: "bg_street_night", cast: result.participants })) || state !== owner) return;
  }
  // 前夜デートは訪問デートと同じ一回の散歩。訪問の記録を済ませる（ch3_visit_*_date は再生しない）。
  if (result.kind === "date") {
    for (const id of result.participants) {
      await shareCatSouvenir(id);
      if (state !== owner) return;
    }
    for (const plan of syncTokyoVisits(state).plans) {
      if (plan.met && !plan.dateDone && plan.date.id === EVENING_WINDOW && result.participants.includes(plan.characterId)) plan.dateDone = true;
    }
  }
  state.flags._ch3_evening = eveningRecord(result);
  save();
  if (result.kind === "date") for (const id of result.participants) {
    if (state !== owner) break;
    await readLoverMilestone(id);
  }
}

/** 今、奥の部屋で休むと届く地元からの電話（ch3-outing-progress.js の HOME_CALLS）。夜は本筋の場面・遠くからの電話の夜を避ける。 */
function homeCallDue() {
  const night = timeOfDay() === "night";
  const call = homeCallId(state, { night, busy: night && (!!dueNightScene() || !!dueCall()), away: id => visitingTokyo(state, id) });
  return call && DB.dialogues[call]?.lines?.length ? call : null;
}

function dueCall() {
  if (state.flags[CALL_NIGHT_FLAG] === state.day) return null;
  return optional.find(scene => isCall(scene.id)) || null;
}

async function readCall(io, call) {
  const owner = state;
  state.flags[CALL_NIGHT_FLAG] = state.day;
  if (!await keepDailyHud(() => io.readScene(call)) || state !== owner) return;
  commitOptionalRead(state, call.id);
  save();
  await refreshOptional();
}

// ---- 行き先の処理 -------------------------------------------------------------------------
const unused = { used: false, exerted: false };
// 経験値の鍵（SPEC 1.3）: 人に会う行動はその人のキャラID、シフト・ジムは旧行程と同じ行動の鍵（ch3-outings.js の
// OUTING_EXP・ch3-activities.js）。日常ループは result.exp を地図の行き先の鍵より先に使う（daily/calendar.js）。
// 寄り道の相手は場所で決まる（mukai・問屋・ましろの部屋＝ましろちゃん、煙幕＝洞吹、鉄の煙＝ヴォルク）。
const personExp = id => id ? Object.freeze({ key: id, person: id }) : null;
const MUKAI_SHIFT_EXP = Object.freeze({ key: "tokyo:mukai_help", place: "tokyo:mukai_help" });
const GYM_EXP = Object.freeze({ key: "tokyo:gym", place: "tokyo:gym" });
const OPTIONAL_HOST = Object.freeze({ mukai: "mashiro", enmaku: "ayatori", steve: "steve", volk: "volk" });
const optionalHost = scene => scene.host || OPTIONAL_HOST[optionalPlace(scene)];

async function performTokyoSpot(entry, io, { staminaGuard, holdSaveUntilActionEnds, work, confirmVisitExp } = {}) {
  if (entry.region !== TOKYO) return null;
  if (work === true && (entry.place !== "mukai" || !outingById("mukai_help"))) return unused;
  const owner = state;
  await refreshOptional();
  if (state !== owner) return unused;
  if (entry.place === "shop") { await openShop({ branch: "tokyo" }); return unused; }
  if (entry.place === "shrine") { await keepDailyHud(() => reflectAt("tokyo_shrine")); return unused; }
  if (entry.place === "kumogama") {
    const { visitWorkshop } = await import("../daily/rokuro-workshop.js");
    const used = await keepDailyHud(() => visitWorkshop({ isCurrent: () => state === owner, holdSaveUntilActionEnds }));
    return { used, exerted: false };
  }
  if (entry.place === "club") {
    // 一度でもセットを回し終えて帰ると1行動（MGX04）。お金・体力は使わない
    const club = await import("../daily/dj-club.js");
    const used = await keepDailyHud(() => club.visitDjClub({ isCurrent: () => state === owner }));
    return { used, exerted: false };
  }
  if (entry.place === "room") {
    // 地元からの電話がある回は、休む場面の代わりに電話を読む（休む場面の巡回は進めない。#3097 第2弾）
    const call = homeCallDue();
    if (!await readPlain(call || roomRestId(state), "bg_mukai_shop", owner)) return unused;
    addStamina(entry.stamina);
    if (call) recordHomeCall(state, call);
    else recordRoomRest(state);
    return { used: true, exerted: false };
  }
  if (entry.place === "park") return goOuting(outingById("park_walk"), staminaGuard, owner);
  if (entry.place === "gym") return goGym(entry, staminaGuard, owner);
  if (entry.place === "mukai") return withLesson(await visitMukai(io, owner, { staminaGuard, holdSaveUntilActionEnds, work, confirmVisitExp, key: entry.id }), entry.teacher, owner);
  return withLesson(await visitRivalShop(entry, io, staminaGuard, owner), entry.teacher, owner);
}

/**
 * 心得の盤の授業（SPEC 2.6・SBD50）: 会いに行った店で、灯した授業があればその人に相談して話を聞く。
 * 日常ループ（版3）でも旧行程と同じ相手に相談できるようにする（2026-11-02）。訪問を終えた時だけ。
 */
async function withLesson(result, who, owner) {
  if (who && result?.used && state === owner) await keepDailyHud(() => consultLessons(who));
  return result;
}

const outingById = id => chapterThreeOutingCandidates(state).find(outing => outing.id === id) || null;

/** 東京の外出（#1655 の行き先）を一つ。代金・体力・回数・好感度・能力は読み終えた時だけ。 */
export async function goOuting(outing, staminaGuard, owner) {
  if (!outing) return unused;
  if (outing.stamina < 0 && !(await staminaGuard(outing.stamina))) return unused;
  const bg = outing.bg || visitBg[outing.place] || "bg_tokyo_station";
  const gains = outingAffinity(state, outing); // 回数を数える前に（通いの1回目か2回目以降か）
  // ♥5の締めくくりの後（#3693）: 通いの小会話の代わりに、その人の♥5後の場面を一度ずつ。読み終えたら短い汎用（core/bond-after.js）。
  // 代金・体力・好感度・能力・回数はいつもの通いと同じ。台本を読めなければ小会話のまま。
  let after = outing.regular && outing.affinityWith ? bondAfterNext(state, outing.affinityWith) : null;
  if (after) {
    try { await loadBondAfterScenes(DB); } catch { after = null; }
    if (state !== owner) return unused;
  }
  const sceneId = after?.scene || outingDialogueId(state, outing);
  const outingSlot = state.slot;
  if (!await readPlain(sceneId, bg, owner)) return unused;
  markBondAfterRead(state, outing.affinityWith, after);
  addStamina(outing.stamina);
  if (outing.money) addMoney(outing.money);
  if (outing.stat) earnStat(outing.stat, 4);
  for (const [who, pts] of Object.entries(gains)) gainAffinity(who, pts);
  recordChapterThreeOuting(state, outing.id, outingSlot, sceneId);
  if (outing.money) toast(`+${outing.money.toLocaleString("ja-JP")}円`, { kind: "good" });
  // 体力を使う外出だけ、話の初完読で X5（通いの小会話も話ごとに一度。第1・2章の店の会話と同じ）
  if (outing.stamina < 0) earnSceneCompletion(sceneId, owner);
  return { used: true, exerted: outing.stamina < 0, exp: personExp(outing.affinityWith), ...(outing.roamLead ? { roamLead: outing.roamLead } : {}) };
}

async function goGym(entry, staminaGuard, owner) {
  if (!(await staminaGuard(entry.stamina))) return unused;
  // 昼・夜それぞれの小品を順番に読む（SPV03。初回は今までの一本）
  const turn = quietTurn(TOKYO_GYM_TURN, TOKYO_GYM_SCENES[state.slot ? "night" : "day"], state.slot ? "night" : "");
  const sceneId = turn?.id || (state.slot ? "ch3_choizap_night" : "ch3_choizap_day");
  if (!await readPlain(sceneId, "bg_choizap", owner)) return unused;
  if (turn) state.flags[turn.key] = turn.count + 1;
  addStamina(entry.stamina);
  earnStat(entry.stat, 4);
  earnSceneCompletion(sceneId, owner);
  return { used: true, exerted: true, exp: GYM_EXP };
}

/** 寄り道を一つ読む（行動を一つ使う）。台本の能力・好感度の報酬は日常ループの行動の中で効く。 */
async function readOptionalHere(io, scene, staminaGuard, owner, stamina = -10) {
  if (!(await staminaGuard(stamina))) return unused;
  if (!await keepDailyHud(() => io.readScene(scene)) || state !== owner) return unused;
  commitOptionalRead(state, scene.id);
  addStamina(stamina);
  earnSceneCompletion(scene.id, owner);
  await refreshOptional();
  if (scene.file === "confession" && state === owner) await prepareLoverMilestones(["mashiro"]);
  return { used: true, exerted: true, exp: personExp(optionalHost(scene)) };
}

/** 店で迎える♥5の締めくくり（daily/bonds.js の条件）。煙幕は洞吹（IR22）、Smoke & Glory はスティーブ、鉄の煙はヴォルク（#2028）。 */
const RIVAL_FINALES = Object.freeze({
  enmaku: Object.freeze({ who: "ayatori", label: "洞吹に呼ばれる" }),
  steve: Object.freeze({ who: "steve", label: "スティーブに呼ばれる" }),
  volk: Object.freeze({ who: "volk", label: "ヴォルクに呼ばれる" }),
});
const rivalFinaleAt = place => RIVAL_FINALES[place] && finaleAtVisit(RIVAL_FINALES[place].who) ? RIVAL_FINALES[place] : null;

/**
 * 煙幕・Smoke & Glory・鉄の煙: 寄り道があればそれ、無ければその店の外出（#1655）。
 * 東京のシーシャ屋の料金は TOKYO_VISIT_COST。読み終えた時だけ払う。本筋の場面（日程の枠で読む）は払わない。
 * 締めくくり（♥5）が来ていれば、その店主の「〜に呼ばれる」を先頭に出す（客の一台ではないので払わない）。
 */
async function visitRivalShop(entry, io, staminaGuard, owner) {
  const finale = rivalFinaleAt(entry.place);
  const paid = [
    ...optionalAt(entry.place).map(scene => ({ label: scene.label, value: `scene:${scene.id}` })),
    ...outingsAt(entry.place).map(outing => ({ label: `${outing.label.replace(/\s*に(顔を出す|寄る)$/, "")}：${outingReason(state, outing)}`, value: `outing:${outing.id}` })),
  ];
  if (!finale && !paid.length) { toast("今日は、話すことが思いつかない"); return unused; }
  const cost = entry.fee || 0;
  // 締めくくりは代金がかからないので、お金が足りない日もそれだけは選べる（客の一台の寄り道・外出は出さない）
  const short = cost > spendableMoney(state);
  if (short && !finale) { toast(`お金が足りない（${cost.toLocaleString("ja-JP")}円）`, { se: "error" }); return unused; }
  const choices = [...finale ? [{ label: finale.label, value: `finale:${finale.who}` }] : [], ...short ? [] : paid];
  const pick = choices.length === 1 ? choices[0].value : await modal({ title: entry.label, className: "tokyo-visit-choice",
    body: finale ? "何をしに行こう。" : `客として店に入る。どの話も${cost.toLocaleString("ja-JP")}円・1行動。`,
    options: [...choices.map((choice, index) => ({ ...choice, test: `tokyo-${entry.place}-${index}` })),
      { label: "やめておく", value: null, test: "tokyo-visit-cancel" }] });
  if (!pick || state !== owner) return unused;
  const [kind, id] = pick.split(":");
  if (kind === "finale") return readRivalFinale(id, entry.place, staminaGuard, owner);
  const result = kind === "scene" ? await readOptionalHere(io, optional.find(scene => scene.id === id), staminaGuard, owner)
    : await goOuting(outingById(id), staminaGuard, owner);
  if (result?.used && state === owner && cost) addMoney(-cost, { shishaShop: true });
  return result;
}

/** 洞吹・スティーブ・ヴォルクの締めくくり（daily/bonds.js の条件・一度だけ）。ましろちゃんの節目と同じく行動を一つ使う。 */
async function readRivalFinale(who, place, staminaGuard, owner) {
  if (!(await staminaGuard(-10))) return unused;
  const bg = BG(visitBg[place]);
  await setBg(bg);
  if (!await playFinale(who, { bg }) || state !== owner) return unused;
  addStamina(-10);
  return { used: true, exerted: true, exp: personExp(who) };
}

/**
 * 客として入った時: ましろとの場面があればそれが客席での一服を兼ねる。ほかに選ぶ物が無ければ聞かずに始める（2026-12-26 オーナー
 * 「ましろとはなすのも客席で一服すると同じでいい　特別に何しようとか無くても」）。寄り道・作業台などが重なる日だけ選ぶ。
 * てつこは地図の札のボタンから。地図で仕事を選べない旧入口だけ、店内でシフトとてつこも選ぶ。
 */
async function chooseMukai(owner, customer) {
  // 恋人のましろとは、節目が無い日も一日に一度いっしょに過ごせる（BLC03・chapters/mashiro-time.js）。
  // 締めくくりを友人として迎えた後は、♥5後の場面を「ましろと話す」で読む（#3693。5本の後は短い汎用）。
  const loverReady = await prepareLoverMilestones(["mashiro"]);
  if (state !== owner) return null;
  if (!loverReady && owner.lovers?.includes("mashiro")) toast("恋人の会話を読み込めませんでした。もう一度お試しください");
  // 同じ日に再入店できないので、恋人の時間で未読の締めくくりを隠さない。
  const loverTime = loverReady && mashiroTimeOpen(state, { milestoneDue: mashiroMilestoneDue() });
  const bond = questionVisitDue("mashiro") ? "question"
    : finaleAtVisit("mashiro") ? "finale" : bondAfterNext(state, "mashiro") ? "after" : null;
  const scenes = optionalAt("mukai");
  const outings = outingsAt("mukai").filter(outing => !customer || outing.id !== "mukai_help");
  const trials = availableChapterThreeTrials(state);
  const options = [
    ...(loverTime ? [{ label: "ましろと過ごす（恋人）", value: "bond:lover" }] : []),
    ...(bond ? [{ label: bond === "finale" ? "ましろに呼ばれる" : "ましろと話す", value: `bond:${bond}` }] : []),
    ...(customer && !loverTime && !bond ? [MUKAI_SEAT] : []),
    ...outings.map(outing => ({
      label: outing.id === "mukai_help" ? `${outing.label}（${mukaiShiftPayText(state)}）`
        : outing.id === "mukai_steve" ? `${outing.label}（会話のみ・日当${outing.money.toLocaleString("ja-JP")}円）` : outing.label,
      value: `outing:${outing.id}`,
    })),
    ...scenes.map(scene => ({ label: `店の話「${scene.label}」`, value: `scene:${scene.id}` })),
    ...trials.map(trial => ({ label: `作業台で${trial.label}（時間は進まない）`, value: `trial:${trial.id}` })),
    ...chainOptions("mukai"),
  ];
  if (customer && options.length === 1) return options[0].value;
  const choices = options.map((option, index) => ({ test: `tokyo-mukai-${index}`, ...option }));
  const cat = customer ? null : tetsukoDropIn(owner);
  if (cat) choices.splice(choices.findIndex(item => item.value === "outing:mukai_help") + 1, 0, cat);
  return modal({ title: "mukai", className: "tokyo-visit-choice", body: customer
    ? "一服も会話も各1行動。店番ゲームは地図の「仕事」から。" : "何をしよう。",
    options: [...choices, { label: "やめておく", value: null, test: "tokyo-visit-cancel" }] });
}

/** 行動を使った帰りに裏口のてつこに会える（行動は使わない・体力が少し戻る。VOL11）。 */
async function visitMukai(io, owner, { staminaGuard, holdSaveUntilActionEnds, work, confirmVisitExp, key }) {
  const pick = work === true ? "outing:mukai_help" : work === "side" ? "tetsuko" : await chooseMukai(owner, work === false);
  if (!pick || state !== owner) return unused;
  if (pick === "tetsuko") {
    if (tetsukoDropIn(owner)) await keepDailyHud(() => visitTetsuko(owner));
    if (state === owner && tetsukoPlayedToday(owner)) save();
    return unused;
  }
  const [kind, id] = pick.split(":");
  let result = unused;
  if (kind === "trial") {
    const trial = await import("./ch3-trials.js");
    await keepDailyHud(() => trial.runChapterThreeTrial(id, { isCurrent: () => state === owner }));
    return unused;
  }
  // 同じ店でも、ましろとの交流・他の店主の寄り道・常連の相談では、通った回数を別々に数える。
  const scene = kind === "scene" && optional.find(scene => scene.id === id);
  const outing = kind === "outing" && outingById(id);
  if (confirmVisitExp && pick !== "seat" && id !== "mukai_help") {
    const person = kind === "bond" ? "mashiro" : scene ? optionalHost(scene) : outing?.affinityWith;
    if (!await confirmVisitExp(person || key)) return unused;
  }
  if (pick === "seat") result = await takeMukaiSeat(owner);
  else if (kind === "bond") result = await readMashiroBond(id, staminaGuard, owner);
  else if (kind === "scene") result = await readOptionalHere(io, scene, staminaGuard, owner);
  else if (kind === "chain") result = await readChainHere("mukai", staminaGuard, owner);
  else if (id === "mukai_help") {
    if (work === false || !await staminaGuard(MUKAI_SHIFT_STAMINA)) return unused;
    if (await mukaiShift(owner, { holdSaveUntilActionEnds })) result = { used: true, exerted: true, exp: MUKAI_SHIFT_EXP, roamLead: "work" };
  } else result = await goOuting(outing, staminaGuard, owner);
  // 客として入った日は、もう裏口で遊んでいれば聞かない（第5章と同じ）
  if (result.used && state === owner && !(work === false && tetsukoPlayedToday(owner))) await offerTetsuko(owner);
  return result;
}

/** mukai のシフト（VOL09・Issue #4254）。導入は手伝いの場面（味が戻る前後で読み分け）→ フロア営業（店番）。回数は手伝いの記録に数える。 */
async function mukaiShift(owner, { called = false, holdSaveUntilActionEnds = null } = {}) {
  const help = outingById("mukai_help");
  if (!help || state !== owner) return false;
  const sceneId = outingDialogueId(state, help);
  holdSaveUntilActionEnds?.();
  const intro = () => readPlain(sceneId, "bg_mukai_shop", owner, { shift: true });
  const done = await runMukaiShift({ called, intro });
  if (!done || state !== owner) return false;
  earnSceneCompletion(sceneId, owner); // 手伝いの導入（味が戻る前・後）の初完読は X5。店番を完走した時だけ確定
  recordChapterThreeOuting(state, "mukai_help"); // 手伝いの回数（味が戻った後の回数も）
  return true;
}

/**
 * 通いの続き（chapters/visit-chains.js）: mukai で2回働いた後の、豆腐屋の常連さんの相談→常連さんの台で一台→後日の報告。
 * 行き先の選択肢の最後に、今読める段だけを出す（ほかの選択肢の並びを変えない）。
 */
const chainOptions = place => {
  const due = chainStageAt(state, place);
  return due?.stage.label ? [{ label: due.stage.label, value: `chain:${due.id}` }] : [];
};
/** 一段を読む。寄り道と同じく行動を一つ・体力10を使い、常連さんの話を聞く洞察が伸びる。読み終えた時だけ記録する。 */
async function readChainHere(place, staminaGuard, owner) {
  const due = await chainVisitDue(place);
  if (state !== owner) return unused;
  if (!due) { toast("会話を読み込めませんでした。行動は使っていません"); return unused; }
  if (!(await staminaGuard(-10))) return unused;
  if (!await playChainStage(due, id => readPlain(id, visitBg[place] || "bg_mukai_shop", owner)) || state !== owner) return unused;
  addStamina(-10);
  earnStat("insight", 4);
  earnSceneCompletion(due.stage.id, owner);
  return { used: true, exerted: true };
}

async function readMashiroBond(kind, staminaGuard, owner) {
  if (!(await staminaGuard(-10))) return unused;
  const bg = BG("bg_mukai_shop");
  await setBg(bg);
  let done = false;
  // 恋人の時間は絆も spendMashiroTime が足す（恋人には普通の好感度が入らない。core/stats.js の gainAffinity）。
  if (kind === "lover") {
    done = await spendMashiroTime({ read: scene => readPlain(scene, DB.dialogues[scene].metadata?.bg || "bg_mukai_shop", owner),
      milestoneDue: mashiroMilestoneDue, readMilestone: () => readLoverMilestone("mashiro") });
    if (done && state === owner) await petitAfterDate("mashiro"); // プチ修羅場（恋人が2人以上・一度きり。daily/petit-shuraba.js）
  }
  else if (kind === "question") done = await playQuestionVisit("mashiro", { bg });
  else if (kind === "after") {
    // ♥5後の場面（#3693）。読めなければ行動を使わずに戻る。中断したら既読にしない
    const after = bondAfterNext(state, "mashiro");
    if (!after) return unused;
    try { await loadBondAfterScenes(DB); } catch {
      toast("会話を読み込めませんでした。行動は使っていません");
      return unused;
    }
    done = state === owner && await readPlain(after.scene, "bg_mukai_shop", owner);
    if (done) markBondAfterRead(state, "mashiro", after);
  }
  else done = await playFinale("mashiro", { bg });
  if (!done || state !== owner) return unused;
  addStamina(-10);
  if (kind !== "lover") gainAffinity("mashiro", 5);
  // 友情の返事をした直後から、次の寄り道に告白が残らないようにする。
  if (kind === "question" || kind === "finale") await refreshOptional();
  return { used: true, exerted: true, exp: personExp("mashiro") };
}

/**
 * 帰りに裏口のてつこへ（行動を使わない）。会うかどうか・どう過ごすかを選べる（#2454 実装計画 §1）。
 * 「てつこといっしょ」: 来訪4回未満なら既存の段階会話を先に読み（関係進展の正本）、ふれあいの画面へ。
 * 「少し構っていく（短く）」: これまでどおり台本だけ読む（懐いた後の巡回3本もこちらで読める）。
 * どちらも同じ確定点 settleTetsukoTime を通る（回復12・来訪+1・_tetsuko_time）。同じ mukai 訪問で裏口は一度しか
 * のぞかないうえ、訪問キーで二重の確定を止める。好感度・能力・時間は動かさない。買い物分だけ支払う。
 */
async function offerTetsuko(owner) {
  if (!outingById("tetsuko")) return;
  if (tetsukoPlayedToday(state)) {
    await modal({ title: "裏口のてつこ", body: "帰りに裏口をのぞくと、てつこはベンチで休んでいる。今日はもう遊んだので、また明日にしよう。",
      options: [
        { label: "てつこといっしょ（今日はもう遊んだ）", value: null, test: "tokyo-tetsuko-done", disabled: true },
        { label: "そっとしておく", value: null, test: "tokyo-tetsuko-no", primary: true },
      ] });
    return;
  }
  const pick = await modal({ title: "裏口のてつこ", body: tetsukoBackdoorText(owner),
    options: [
      { label: "てつこといっしょ", value: "game", test: "tokyo-tetsuko-game", primary: true },
      { label: "少し構っていく（短く）", value: "care", test: "tokyo-tetsuko-yes" },
      { label: "今日はそっとしておく", value: null, test: "tokyo-tetsuko-no" },
    ] });
  if (!pick || state !== owner) return;
  await visitTetsuko(owner, pick);
}

async function visitTetsuko(owner, pick = "game") {
  const outing = outingById("tetsuko");
  if (!await hearTetsukoName(owner, id => readPlain(id, outing.bg, owner)) || state !== owner) return;
  const visitKey = tetsukoVisitKey(state);
  if (pick === "game") { await playTetsukoTime(outing, visitKey, owner); return; }
  if (!await readPlain(outingDialogueId(state, outing), outing.bg, owner)) return;
  settleTetsukoVisit(outing, { meaningful: true, visitKey });
}

/** 「てつこといっしょ」（#2454）: 段階会話（来訪4回未満だけ）→ ふれあいの画面 → 確定。 */
async function playTetsukoTime(outing, visitKey, owner) {
  const bg = outing.bg;
  const stageRead = (outingCounts(state).tetsuko || 0) < outing.stages.length;
  if (stageRead && !await readPlain(outingDialogueId(state, outing), bg, owner)) return;
  if (state !== owner) return;
  const result = await openTetsukoTime({ value: state, visitKey, bg: BG(bg), isCurrent: () => state === owner });
  if (state !== owner || result?.cancelled) return;
  // 段階会話を読み終えていれば、画面ですぐ帰っても会話の分は確定する（「少し構っていく」と同じ）。
  settleTetsukoVisit(outing, { ...result, visitKey, meaningful: stageRead || !!result?.meaningful });
}

/** 確定と回復を同じ処理の中で行う（確定しなければ何も変えない）。 */
function settleTetsukoVisit(outing, result) {
  const settled = settleTetsukoTime(state, result);
  if (settled.memoriesSaved) save();
  if (!settled.committed) return false;
  addStamina(settled.stamina);
  toast(outing.toast || "てつこに、少し元気をもらった", { kind: "good" });
  return true;
}
