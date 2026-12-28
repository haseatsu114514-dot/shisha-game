// 第5章の自由行動を、第1・2章と同じ日常ループ（daily/calendar.js の runDaily）で遊ぶ（#2033）。
// 日付・昼夜・体力・睡眠・天気・LIMEの受信箱・地図・育成（能力の上限は100）は日常ループが持つ。
// ここでは第5章の行き先と、tonari の3場面・閉店後の試作（と、その後の実制作の練習）・EDEN・博士への連絡だけを差し込む。
// 地域は地元・橙須と隣町・柚ヶ谷（駅で行き来。夜は地元へ帰る。第2章と同じ電車の仕組み）と東京（Dr.fookah の配送便。
// 昼に出て夜に着く。ムカイさんの屋根裏に好きなだけ泊まれる。chapters/ch5-tokyo.js）とドバイ（シェイクの手紙に同封の
// 往復の切符で飛行機。シェイクの屋敷の客間に泊まれる。chapters/ch5-dubai.js）。交通の決まりは chapters/ch5-travel.js。
// 勝負の日は博士と決めるまで未定。決めると翌日が勝負の日になり、その朝でループが終わる。
// 決めないままなら博士の期限（章内日90日目・#5525）が untilDay になり、その朝に強制の勝負へ進む。
// 恋人とは第1・2章と同じく、LIMEの誘い→デート（絆が深まる）→節目（lover_events）の順に進む（帰郷後なので開ける・IR16・IR17）。
// デートは地元の店なので、東京・ドバイにいる間は誘いが届かない（daily/romance.js の hometownDateOpen）。
// 出張シーシャの依頼（DLV）: 数日おきにスミさんのLIMEで届き、引き受けると地元の地図に「出張シーシャ」が出る（chapters/ch5-catering.js）。
// 各地の店めぐり帳（MGR）: 帳面の店で来店を終えると判子が押され、地域・全部がそろうとくじ券。LIMEの「店めぐり帳」で見る（chapters/ch5-shop-stamps.js）。
import { addRoamerSpots } from "../daily/roamers.js";
import { state, save, timeOfDay } from "../core/state.js";
import { chapterDaysLeft } from "../core/chapter-clock.js";
import { bgUrl, displayName, sceneBg } from "../core/data.js";
import { enterScene, modal, toast } from "../core/ui.js";
import { playBgm, requestedBgm } from "../core/audio.js";
import { shishaStamina } from "../core/growth-effects.js";
import { addStamina } from "../core/stats.js";
import { rescheduleInvitation } from "../daily/phone.js";
import { CH2_CITY_NAME, HOME_CITY_NAME } from "../core/city-locations.js";
import { runDaily, prepareHiyoriRoute } from "../daily/calendar.js";
import { updateHud } from "../daily/hud.js";
import { allSpots } from "../daily/spots.js";
import { openShop } from "../daily/shop.js";
import { canReflect } from "../daily/reflection.js";
import { setHiyoriChapterFiveShops } from "../daily/hiyori.js";
import { trpgSpot } from "../daily/trpg.js";
import { MAP } from "./ch2-city-data.js";
import { CITY_SHOP } from "./ch2-outings.js";
import { returnCityHome, travelToLocalInvitation } from "./ch2-commute.js";
import { cityRegularSpots, visitCityRegular } from "./ch2-preparation.js";
import { TOKYO, TOKYO_SPOTS, TO_TOKYO_SPOT, performTokyoSpot, inTokyo, tokyoNight, tokyoWakeBackground, chapterFiveMukaiShift,
  chapterFiveTokyoPin, tokyoSpotsNow, preloadTokyoScenes, tokyoBreakfast } from "./ch5-tokyo.js";
import { DUBAI, DUBAI_SPOTS, TO_DUBAI_SPOT, performDubaiSpot, inDubai, dubaiNight, dubaiWakeBackground, chapterFiveDubaiPin,
  chapterFiveDubaiLeisureSpots, chapterFiveDubaiLeisureById, preloadNoorScenes, dubaiMapSpot, chapterFiveDubaiRoamerSpots } from "./ch5-dubai.js";
import { chapterFiveShops, chapterFiveCityShops, chapterFiveShopById, chapterFiveShopHasNew, performChapterFiveShop, chapterFiveShowroom,
  chapterFiveTonariTalks, performChapterFiveTonariTalk } from "./ch5-shops.js";
import { cateringDesk, CATERING_DESK_ID, chapterFiveCateringSpot, performCateringSpot, deliverCateringMorning, settleCateringWork, cateringBusyContacts, finishCateringSeason } from "./ch5-catering.js";
import { introduceCateringBusiness } from "./ch5-catering-origin.js";
import { CATERING_FLAG, CATERING_SPOT_ID, isTsumugiCateringAway } from "./ch5-catering-model.js";
import { noteShopStamp, shopStampsShortcut } from "./ch5-shop-stamps.js";
import { chainStageAt } from "./visit-chains.js";
import { inviteShortcut, inviteAtShop } from "./ch5-invite.js";
import { noorRestCall } from "./ch5-noor-calls.js";
import {
  chapterFiveProgress, chapterFiveFreeRemaining, chapterFiveRead, chapterFiveTimeoutPending,
  chapterFivePreparation, chapterFivePrepPending, recordChapterFivePrepTrial, recordChapterFivePrepAdjustment,
  canAffordChapterFivePrepTrial, CH5_PREP_TRIAL_STAMINA_NOTE,
  chapterFivePrepScene, CH5_PREP_TRIALS, chapterFiveCallOpen, CH5_CALL_OPEN_NOTE,
  chapterFiveDeadlineDay, chapterFiveDeadlineDue, recordChapterFiveScheduleDecision, CH5_SCENE_BGM, CH5_DEFAULT_BGM,
} from "./ch5-progress.js";
import { SUMI_TRIAL_FLAG, SUMI_TRIAL_INTRO, SUMI_TRIAL_STAMINA, sumiTrialOffered, sumiTrialFeedbackPending,
  sumiTrialResult, recordSumiTrial, finishSumiTrialFeedback, declineSumiTrialTonight, sumiTrialScene } from "./ch5-sumi-trial.js";

// tonari の場面の時間帯（台本コメント: ましろの訪問は昼・初めての客は夕方・閉店後の練習は夜・つむぎの接客は夕方・つむぎの一台は昼）。
// 昼と夜の2枠なので、夕方の場面はどちらでも読める。
const TONARI_SLOTS = Object.freeze({
  ch5_free_mashiro_visit: [0],
  ch5_doctor_backlash: [1],         // 博士が叩かれる夜（#6376・夜だけ）
  ch5_free_first_visitor: [0, 1],
  ch5_free_tonari_practice: [1],
  ch5_tsumugi_serving: [0, 1],      // 夕方の接客（昼と夜のどちらでも）
  ch5_tsumugi_makes_for_hajime: [0], // 休みの日に客として行く（昼だけ）
  ch5_tsumugi_busy_night: [1],      // 満席の夜（夜だけ）
  ch5_tsumugi_little_notes: [0],    // 開店前（昼だけ）
  ch5_tsumugi_counsel: [1],         // 夜のカウンター（夜だけ）
  ch5_tsumugi_menu_board: [1],      // 閉店後に始まる（夜だけ）
});
const PRACTICE = "ch5_free_tonari_practice";
const MASHIRO_VISIT = "ch5_free_mashiro_visit";

/** 博士に連絡する（勝負の日を決める）。家の電話から。自由行動の間はいつでも出す（chapterFiveCallOpen）。 */
export const CH5_CALL_SPOT = Object.freeze({
  id: "ch5_call", kind: "ch5_call", label: "博士に連絡する", area: "自宅の電話", x: 74, y: 66,
  theme: "rest", glyph: "☎", preview: "bg_home", mapObjective: { label: "本編のつづき", order: 0 },
  desc: "勝負の日を決める。決めたら、その日の残りは準備にあてて、翌日が勝負になる。",
});

/**
 * 博士の研究所（#5525）。柚ヶ谷のはずれ。第5章の自由行動の間だけ地図に出す。
 * 解放は第5章（場所は第2章の街マップ上）。挑戦は自由行動の初日からいつでもできる（chapterFiveCallOpen）。
 * 章の最後の勝負の場所なので、縦の地図ではほかの店と違う見せ方をする（mapFinale。紋章の看板・沈む街・期限の札）。
 * desc は出す時に残り日数つきで組み立てる（doctorLabPin）。
 */
export const CH5_LAB_SPOT = Object.freeze({
  id: "ch5_lab", kind: "ch5_lab", label: "博士の研究所", area: "柚ヶ谷のはずれ", x: 12, y: 88,
  theme: "shop", destinationType: "lab", glyph: "研", preview: "bg_doctor_lab", mapObjective: { label: "本編のつづき", order: 0 },
  desc: "SHISHA-9000を調整する研究所。",
});

/**
 * 挑戦はいつでもできるが、地図の案内（本編のつづき・開いた時の最初のカーソル）を博士へ向けるのは、準備（閉店後の練習と試作）を
 * 終えてから。それまでは、今読める店の場面が先に選ばれる。
 */
const readyForDoctor = () => chapterFivePreparation(state)?.adjusted != null;

/** 地図に出す研究所。博士の期限（章内日90日目）までの残り日数を明示する（#5525）。まだ行ったことが無い間は、柚ヶ谷の地図の最初に選ぶ。 */
function doctorLabPin() {
  const left = chapterDaysLeft(state), open = "挑戦はいつでもできる。";
  return { ...CH5_LAB_SPOT, ...(readyForDoctor() || !chapterFiveRead(state, "ch5_lab_intro") ? {} : { mapObjective: null }),
    mapFinale: { label: "最後の勝負", rival: "SHISHA-9000", left }, mapSummary: open,
    desc: left === null ? open : `${open}\n期限の90日目まであと${left}日。` };
}

// 第1章の店そのものは地図に出さない行き先。第1・2章の物語の続きが流れるため。
//   naru（KEMURIYA）・c_station: 第5章の通いの小会話だけで出す（chapters/ch5-shops.js。#2033 F）
//   minto（PEPPERMINT）/ shishark（SHISHARK）: ヒロインの店も同じく通いの小会話で出す（恋人でも友人でも自然な会話）
//   trpg_bar: 柚ヶ谷の店（隣町の地域で出す）
const HIDDEN_SPOTS = Object.freeze(["naru", "minto", "shishark", "c_station", "trpg_bar"]);

/** 第5章の地元の地図に出す店（第1章の店のうち出すものと、通い店）。 */
const homeMapShops = () => [...allSpots("home").filter(spot => !HIDDEN_SPOTS.includes(spot.id)), ...chapterFiveShops()];

/**
 * 第5章の地元の行き先（東京の配送便は昼だけ）。
 * 出張シーシャは、引き受けた依頼がある日だけ（昼の会・夜の会で押せる時間帯が決まっている）。
 */
export function chapterFiveHomeSpots({ tonariDue = false } = {}) {
  // 指定の時間帯に読める章の会話だけ、既存の「！」で案内する。普通のtonariの新着表示はそのまま。
  const tonariNew = tonariDue || chapterFiveTonariTalks().some(talk => talk.hasNew?.(state) || chainStageAt(state, talk.id));
  const showroom = chapterFiveShowroom(state);
  const local = homeMapShops().map(spot => {
    if (spot.id === "tonari") return { ...withChainNotice(spot, tonariNew), shopAction: cateringDesk(),
      ...(tonariDue ? { visitTarget: null } : {}) };
    const pin = withChainNotice(spot, spot.kind === "shop" && showroom && chainStageAt(state, showroom.id));
    // EDEN の本編の一回は一台を頼まず、行動だけを使う。
    return spot.id === "adam" && state.flags._ch5?.read && edenStoryDue() ? { ...pin, cost: 0, stamina: 0, visitTarget: null } : pin;
  });
  const call = chapterFiveCallOpen(state) && (readyForDoctor() ? CH5_CALL_SPOT : { ...CH5_CALL_SPOT, mapObjective: null });
  return [...local, call, chapterFiveTokyoPin(),
    chapterFiveCateringSpot()].filter(Boolean);
}

const withChainNotice = (spot, also = false) => also || chapterFiveShopHasNew(spot) || chainStageAt(state, spot.id) ? { ...spot, hasNew: () => true } : spot;

/** 次に tonari で読む場面（並びの順・時間帯が合うときだけ）。無ければ null＝いつもの tonari。 */
export function dueTonariScene(value = state) {
  const [next] = chapterFiveFreeRemaining(value).filter(scene => scene.location === "tonari");
  if (isTsumugiCateringAway(value)) return null; // 出張中のつむぎをtonariの場面へ呼び戻さない
  return next && (TONARI_SLOTS[next.id] || [0, 1]).includes(value.slot) ? next : null;
}

/**
 * 日常ループの章定義。
 * @param io.readAndCommit (id) => Promise<boolean> 読了して進行を確定・保存する（ch5.js）
 * @param io.readScene (id) => Promise<boolean> 読むだけ（試作の場面。確定は呼び出し側）
 */
export function chapterFiveDailyDefinition(io) {
  addRoamerSpots(chapterFiveDubaiRoamerSpots);
  return {
    get untilDay() {
      const match = state?.flags?._ch5?.matchDay;
      // 日を決めるまでは博士の期限（章内日90日目）の朝でループが終わり、強制の勝負へ進む（#5525）。
      return Number.isInteger(match) ? match : (chapterFiveDeadlineDay(state) ?? Infinity);
    },
    nightEvents: {},
    tonariTalks: ({ customerOnly } = {}) => [!customerOnly && cateringDesk(), ...chapterFiveTonariTalks()].filter(Boolean),
    performTonariTalk: async (id, opts) => {
      if (id !== CATERING_DESK_ID) return performChapterFiveTonariTalk(id, opts);
      await cateringDesk()?.run();
      return { used: false, exerted: false };
    },
    limeMapKey: () => state.flags[CATERING_FLAG]?.offer,
    // 出張シーシャの依頼（スミさんのLIME）と、期限の過ぎた依頼の片付け
    morningLime: () => deliverCateringMorning(),
    morningDeparture: tokyoBreakfast,
    // 店めぐり帳: 行き先の行動を終えたら判子（帳面の店だけ）。帳面は右上の LIME の一番上の行から開く
    afterSpot: spot => { noteShopStamp(spot); settleCateringWork({ throughDay: state.day, throughSlot: state.slot }); },
    withLovers: () => cateringBusyContacts(), // 朝の配信除外だけ。同行者や恋愛状態は変更しない
    limeShortcuts: () => [shopStampsShortcut(), inviteShortcut()],
    tournamentName: "博士との勝負",
    undatedNote: "博士への挑戦は、いつでもできる。急がなくていい。",
    // 夜の帰り道の告白は、恋愛ルートに入った相手全員（第5章で迎えた締めくくりも。RMC01・romance.js の romanceRouteOpen）。
    // 第3・4章の出発前と東京・ドバイで持ち越した告白も、帰郷後の地元の夜に届く
    // （IR33・#2024。東京・ドバイへ出ている夜は romance.js の confessionHeld が持ち越す）。恋人の誘いとデートも開いている（IR16）。
    // ヌールの告白は夜の帰り道ではなく、ドバイの砂丘の夕日（2026-11-07 オーナー決定）。
    mapOptions: () => {
      settleCateringWork(); // 約束の行動で枠が進んだ場合も、次の地図の前に精算
      return ({
      regionId: currentRegion(), inviteAtShop,
      regions: [
        { id: "home", label: `地元・${HOME_CITY_NAME}`, background: () => bgUrl(`bg_osu_map_${timeOfDay()}`), spots: () => chapterFiveHomeSpots({ tonariDue: !!dueTonariScene() }) },
        { id: "widehanga", label: `隣町・${CH2_CITY_NAME}`, background: () => MAP[timeOfDay()], spots: chapterFiveCitySpots },
        { id: TOKYO, label: "東京", background: () => bgUrl(`bg_tokyo_map_${timeOfDay()}`), spots: chapterFiveTokyoSpots },
        // ドバイの地図は第4章と同じ（昼は真昼、夜は夕景）。
        { id: DUBAI, label: "ドバイ", background: () => bgUrl(timeOfDay() === "night" ? "bg_dubai_map_dusk" : "bg_dubai_map"), spots: chapterFiveDubaiSpots },
      ],
      onRegionChange: id => { state.flags._ch2_region = id; save(); },
      onShown: () => {
        if (callNoteFor !== state) return;
        callNoteFor = null;
        toast(CH5_CALL_OPEN_NOTE, { ms: 4200 });
      },
    }); },
    // 夜は地元へ帰ってから（柚ヶ谷にいれば帰りの電車。第2章と同じ）。東京にいれば屋根裏で寝る。
    beforeHomecoming: () => {
      settleCateringWork({ throughDay: state.day, throughSlot: 1 }); // 休養で昼夜を飛ばしても精算
      return inTokyo() ? tokyoNight() : inDubai() ? dubaiNight() : returnCityHome();
    },
    // 東京・ドバイにいる間は恋人のデートの約束が成り立たない（daily/phone.js が予定を改める）。仕事の約束などで
    // 東京にいる時も、地元へ瞬間移動させない（false はループを止めるので返さない）。
    beforeInvitation: destination => inTokyo() || inDubai() || travelToLocalInvitation(destination),
    // 東京の屋根裏でも寝る前の家シーシャを選べる（台を持って行く・VOL12。FIN10 の「出さない」を更新）。
    wakeBackground: () => {
      // 期限の朝は宿から地図に出ず、東京を通って店へ戻る。帰郷の確定は当日の保存から再開する場合と共通。
      if ((inTokyo() || inDubai()) && chapterFiveDeadlineDue(state)) return "bg_tokyo_station";
      return inTokyo() ? tokyoWakeBackground() : inDubai() ? dubaiWakeBackground() : null;
    },
    spotById: id => [CH5_CALL_SPOT, CH5_CITY_SHOP, TO_TOKYO_SPOT, ...TOKYO_SPOTS, TO_DUBAI_SPOT, ...DUBAI_SPOTS, ...cityRegularSpots()].find(spot => spot.id === id) || chapterFiveShopById(id)
      || chapterFiveDubaiLeisureById(id) || (id === CATERING_SPOT_ID ? chapterFiveCateringSpot() : null)
      || (id === CH5_LAB_SPOT.id ? CH5_LAB_SPOT : null),
    performSpot: (spot, options) => performChapterFiveSpot(spot, io, options),
    // ムカイさんの LIME で呼ばれたシフト（VOL10）
    mukaiShift: ({ called = false } = {}) => chapterFiveMukaiShift(state, { called }),
    // 恋人のヌール（ドバイに住む）からのテレビ電話。地元の家で休むと、休む場面の代わりに届く（#4640・chapters/ch5-noor-calls.js）
    restCall: () => noorRestCall(state, { night: state.slot >= 1 }),
  };
}

let callNoteFor = null; // 自由行動の最初の地図で一度だけ、挑む場所を知らせる相手（始めたばかりの進行）

/** 第5章の自由行動を日常ループで回す。勝負の日の朝（または LOAD）で戻る。 */
export async function runChapterFiveDaily(io) {
  settleCateringWork(); // 翌朝・LOADでも前の予約を失効させない
  // 現在地は第2章と同じ flags._ch2_region。第5章は地元から始める（第2章の保存の柚ヶ谷を持ち込まない）。
  if (!state.flags._ch5_region_started) {
    state.flags._ch2_region = "home";
    state.flags._ch5_region_started = true;
    save();
    callNoteFor = state;
  }
  // 東京にいる保存の再開・LOAD: 最初の地図から、スティーブ・ヴォルクの締めくくりの「!」と MENU の案内を出せるよう台詞を先に読む。
  // ヌールに会っていれば（地元でもドバイでも）、MENU の締めくくり・告白の案内のためにカフェ・オアシスの台詞も先に読む
  const owner = state;
  await Promise.all([preloadTokyoScenes(), preloadNoorScenes(), owner.met?.hiyori && prepareHiyoriRoute(owner)]);
  if (state !== owner) return;
  // 帰郷後の新事業は最初の依頼より先に相談する。旧海外セーブは帰国後のtonariで補完。
  if (!await introduceCateringBusiness() || state !== owner) return;
  // 再会より前のひよりは、仕事帰りに地元の地図の店へ寄る（RMC06・daily/hiyori.js の hiyoriShopLocation）
  setHiyoriChapterFiveShops(homeMapShops);
  await runDaily(chapterFiveDailyDefinition(io));
}

const currentRegion = () => ["widehanga", TOKYO, DUBAI].includes(state.flags._ch2_region) ? state.flags._ch2_region : "home";

/**
 * 東京の行き先（スティーブ・ヴォルクの店は会ったことがあれば。帰りの配送便は昼だけ）。ドバイ便も東京から出る。
 * サクッとジム は会員の時だけ、クラブSEAM は夜だけ（第3章の東京と同じ）。クラブは店主に会う前も「地下の店」として出す（unknownLabel）。
 */
export const chapterFiveTokyoSpots = () => [
  ...tokyoSpotsNow().filter(spot => (!spot.charId || spot.unknownLabel || state.met?.[spot.charId])
    && (!spot.gym || !!state.flags._gym_member) && (!spot.night || state.slot >= 1) && reflectable(spot)),
  chapterFiveDubaiPin(),
];
/** ドバイの行き先。 */
// シェイクの屋敷・中庭の太陽は、新しい段階の会話か締めくくりがある時に「！」（chapters/ch5-dubai.js の dubaiBondHasNew）。
export const chapterFiveDubaiSpots = () => [...DUBAI_SPOTS.filter(reflectable).map(dubaiMapSpot),
  ...chapterFiveDubaiLeisureSpots()];
// ドバイにラクダレース（第4章で走っていなければ店先から）・カフェ・オアシス（締めくくりまで）・「ヌールと砂丘へ」（誘われていれば）も出す
// （chapters/ch5-dubai.js の chapterFiveDubaiLeisureSpots）。
// 池の弁天堂・モスクへの寄り道は第3・4章と同じ条件で表示する。
const reflectable = spot => !spot.reflect || canReflect(state);

/** 柚ヶ谷の支店（第2章の「県大会向け」の説明は使わない）。 */
const CH5_CITY_SHOP = Object.freeze({ ...CITY_SHOP, desc: "隣町の支店。仕入れはここでも。" });

/** 第5章の柚ヶ谷の行き先。紹介済みのボドゲカフェ・路地裏シネマもここに出す。博士の研究所は自由行動の間だけ（#5525）。 */
export function chapterFiveCitySpots() {
  const spots = [...cityRegularSpots(), ...chapterFiveCityShops(), CH5_CITY_SHOP, trpgSpot(), ...allSpots("widehanga")].filter(Boolean).map(spot => withChainNotice(spot));
  if (chapterFiveCallOpen(state)) spots.push(doctorLabPin());
  return spots;
}

/** 今日のデート・一服の約束。無ければ null。 */
const todaysDate = () => {
  const invite = state.pendingInvite;
  return invite && /^(date|friend)_/.test(invite.event) && (invite.day ?? state.day) === state.day ? invite : null;
};

const travelGoal = spot => spot.id === TO_DUBAI_SPOT.id ? "ドバイ" : spot.id === TO_TOKYO_SPOT.id ? "東京" : "地元";
// 東京・ドバイとの往復で、今日の一服やデートを別の日に改めるか、発つ前に確かめる。
async function confirmTravelWithDate(spot, invite) {
  if (!invite) return true;
  const name = displayName(invite.sender, state, { context: "private" });
  const city = travelGoal(spot);
  const go = await modal({ title: "今日の約束", body: `今日は${name}と会う約束がある。<br>${city}へ行くなら、約束は別の日に改めることになる。`,
    options: [
      { label: "やめておく", value: false, test: "ch5-date-stay", primary: true },
      { label: `約束を改めて、${city}へ`, value: true, test: "ch5-date-leave" },
    ] });
  return go && state.pendingInvite === invite;
}

async function performChapterFiveSpot(spot, io, options = {}) {
  if ([TO_TOKYO_SPOT.id, TO_DUBAI_SPOT.id, "ch5_dubai_home", "ch5_tokyo_home"].includes(spot.id)) {
    const invite = todaysDate(), owner = state;
    if (!await confirmTravelWithDate(spot, invite) || state !== owner) return { used: false, exerted: false };
    const dubai = spot.id === TO_DUBAI_SPOT.id || spot.id === "ch5_dubai_home";
    const result = await (dubai ? performDubaiSpot : performTokyoSpot)(spot, options);
    if (result?.used && invite && state === owner && state.pendingInvite === invite) {
      rescheduleInvitation(invite, `${travelGoal(spot)}へ移動することになり、約束を別の日に改めることにした`);
    }
    return result;
  }
  const catering = await performCateringSpot(spot, options);
  if (catering) return catering;
  const tokyo = await performTokyoSpot(spot, options);
  if (tokyo) return tokyo;
  const dubai = await performDubaiSpot(spot, options);
  if (dubai) return dubai;
  const regular = await performChapterFiveShop(spot, options);
  if (regular) return regular;
  if (spot.id === CH5_LAB_SPOT.id) return performDoctorLab(io);
  if (spot.region === "widehanga") {
    if (spot.id === CH5_CITY_SHOP.id) {
      await openShop({ branch: "widehanga" }); // 時間は使わない
      return { used: false, exerted: false };
    }
    const visited = await visitCityRegular(spot, options);
    if (visited) return visited;
  }
  if (spot.id === "tonari") {
    // 海外・隣町から戻った旧セーブも、既存の接客/練習より先に一度だけ相談する。
    const owner = state;
    if (!await introduceCateringBusiness() || state !== owner) return { used: false, exerted: false };
    if (options.work) return null; // 途中の試作や来店の場面は次の通常入店に残す。
    // 閉店後の試作が途中なら、まずその続き（LOAD 後など）。
    if (chapterFivePrepPending(state)) {
      await runPrep(io);
      // 試作だけを続ける訪問は行動枠を使わない。
      return { used: false, exerted: false };
    }
    // 試作の会話を終えた夜は、閉店後の作業台で本物の一台を作れる（任意・一度だけ。#2020 F）。断れば、いつもの tonari へ。
    const trial = await offerSumiTrial(io, options);
    if (trial) return trial;
    const scene = dueTonariScene();
    if (!scene) return null; // いつもの客席と会話へ
    if (!await io.readAndCommit(scene.id)) return { used: false, exerted: false };
    if (scene.id === PRACTICE) await runPrep(io);
    // 恋人のましろは、この訪問の後に未読の節目を一つだけ読む（#2024 A2。末尾の続きは ch5.js の readScene が足す）。
    if (scene.id === MASHIRO_VISIT && !state.flags._story_shuraba_unresolved && (state.lovers || []).includes("mashiro")) await io.readLoverMilestone?.("mashiro");
    return { used: true, exerted: false };
  }
  if (spot.id === "adam" && edenStoryDue()) {
    return { used: await io.readAndCommit("ch5_free_eden_adam"), exerted: false };
  }
  if (spot.kind === "shop") {
    // 夜は2階のショールームで凛想と話せる（通いの小会話・BLC08。締めくくり前の人だけ第1・2章の続きを読む・RMC02）。
    // 1階の買い物は時間を使わない。階の選択を飛ばす指定は direct（errand は買い出し対象のフレーバーID専用）。
    const showroom = chapterFiveShowroom(state);
    if (showroom) {
      const floor = await modal({ title: "Dr.fookah", body: "どちらへ行こう。", options: [
        { label: "1F 買い物", value: "shop", test: "ch5-fookah-shop", primary: true },
        { label: "2F ショールーム（凛想さん）", value: "showroom", test: "ch5-fookah-showroom" },
        { label: "やめておく", value: null, test: "ch5-fookah-cancel" }] });
      if (!floor) return { used: false, exerted: false };
      if (floor === "showroom") {
        if (options.confirmVisitExp && !await options.confirmVisitExp(showroom.talkWith)) return { used: false, exerted: false };
        return await performChapterFiveShop(showroom, options) || { used: false, exerted: false };
      }
    }
    await openShop({ direct: true });
    return { used: false, exerted: false };
  }
  // 古い画面の残りなどから押されても、期限の後は連絡しない（地図にも出していない）
  if (spot.id === CH5_CALL_SPOT.id) return chapterFiveCallOpen(state) ? contactDoctor(io) : { used: false, exerted: false };
  return null;
}

const edenStoryDue = () => chapterFiveFreeRemaining(state).some(scene => scene.id === "ch5_free_eden_adam");

/** 予約時も期限当日も、残る仕事を引き継ぎ、今夜の約束を改める。予約した日は残りの行動枠を準備に使う。 */
export function finishDoctorScheduling() {
  finishCateringSeason();
  const invite = todaysDate();
  if (invite) {
    rescheduleInvitation(invite, "博士との勝負の準備にあてるため、約束を別の日に改めることにした");
    toast(`${displayName(invite.sender, state, { context: "private" })}との今夜の約束は、別の日に改めることにした`);
    save();
  }
  return { used: true, exerted: false, slotsUsed: Math.max(1, 2 - state.slot) };
}

/**
 * 博士の研究所（#5525）。初回は研究所の紹介（ch5_lab_intro）。そのまま研究所の中で、最後の勝負を申し込める。
 * 挑めば電話で決めるときと同じく、勝負は翌日。その日の残りは準備にあてる。
 */
async function performDoctorLab(io) {
  try { return await visitDoctorLab(io); }
  finally { if (requestedBgm() === CH5_SCENE_BGM.ch5_lab_intro) playBgm(CH5_DEFAULT_BGM); } // 出たら、いつもの曲へ戻す
}

async function visitDoctorLab(io) {
  const unused = { used: false, exerted: false };
  const owner = state;
  if (!chapterFiveCallOpen(state)) return unused;
  // 89日目の夜の初訪問でもその場で挑める。紹介だけ読んで戻るときは初回の1枠だけ使う。
  const firstVisit = !chapterFiveRead(state, "ch5_lab_intro");
  if (firstVisit) {
    if (!await io.readAndCommit("ch5_lab_intro")) return unused;
  } else {
    playBgm(CH5_SCENE_BGM.ch5_lab_intro);
    const { url, tint } = sceneBg(CH5_LAB_SPOT.preview, timeOfDay());
    await enterScene(url, { tint });
  }
  const { finaleCard } = await import("../looks/vertical/duel-card.js");
  if (state !== owner) return unused;
  const visit = { used: firstVisit, exerted: false };
  const choice = await modal({ ...finaleCard(chapterDaysLeft(state)), options: [
    { label: "明日、挑む", value: "go", test: "ch5-lab-challenge", primary: true },
    { label: "戻る", value: null, test: "ch5-lab-wait" },
  ] });
  if (state !== owner) return unused;
  if (choice !== "go") return visit;
  if (!await readBeforeChallenge(io)) return unused; // 電話と同じく、勝負の前の場面が未読なら先に読む
  if (!recordChapterFiveScheduleDecision(state, "decide")) return unused;
  save();
  if (!await io.readAndCommit("ch5_lab_challenge")) return unused;
  if (chapterFiveProgress(state).part === "scheduled") return finishDoctorScheduling();
  return { used: true, exerted: false };
}

/** 日程を決める前に必ず読む場面のうち、未読だけを順に読む。博士が叩かれる夜（#6376）→「記録に残らない一日」（Q12）。 */
async function readBeforeChallenge(io) {
  for (const id of ["ch5_doctor_backlash", "ch5_unrecorded_day"])
    if (!chapterFiveRead(state, id) && !await io.readAndCommit(id)) return false;
  return true;
}

/** 電話で日程を決める。先送りなら ch5_timeout を続けて読み、自由行動に戻る。 */
async function contactDoctor(io) {
  if (!await readBeforeChallenge(io)) return { used: false, exerted: false };
  if (!await io.readAndCommit("ch5_schedule_contact")) return { used: false, exerted: false };
  const progress = chapterFiveProgress(state);
  if (progress.part === "scheduled") return finishDoctorScheduling();
  if (chapterFiveTimeoutPending(state)) await io.readAndCommit("ch5_timeout");
  return { used: true, exerted: false };
}

/**
 * 閉店後の作業台（#2020 F）: 試作の会話（#1666）を終えた夜に、任意で一度だけダブルアップルを提供まで作り、
 * スミさんに吸ってもらう。調整は本番に残す（第4章の宿の試作と同じ1行動・体力16。葉は店のものを使い、減らない）。
 * 失敗しても講評を読んで終わり、進行は止めない。作り終えたら講評の前に保存し、講評だけ中断した保存は
 * 次の tonari で講評から読む（作り直させない）。null＝出さない／今夜はいつもの tonari。
 */
async function offerSumiTrial(io, options = {}) {
  const owner = state;
  const unused = { used: false, exerted: false };
  let crafted = false;
  if (!sumiTrialFeedbackPending(state)) {
    if (!sumiTrialOffered(state)) return null;
    const choice = await modal({
      title: "閉店後の作業台",
      body: "ダブルアップル12グラムで、提供まで一台作れる（1行動）。<br>できた一台は、スミさんが吸って返してくれる。",
      options: [
        { label: "一台作る", value: "craft", test: "ch5-sumi-trial", primary: true },
        { label: "いつものtonariへ", value: "usual", test: "ch5-sumi-trial-usual" },
        { label: "戻る", value: "cancel", test: "ch5-sumi-trial-cancel" },
      ],
    });
    if (state !== owner || !choice || choice === "cancel") return unused;
    if (choice === "usual") { declineSumiTrialTonight(state); return null; }
    const staminaGuard = options.staminaGuard || (async () => true);
    const stamina = shishaStamina(owner, -SUMI_TRIAL_STAMINA);
    if (!(await staminaGuard(stamina)) || state !== owner) return unused;
    if (!await io.readScene(SUMI_TRIAL_INTRO) || state !== owner) return unused;
    const { runFullPractice } = await import("../craft/practice.js");
    if (state !== owner) return unused;
    const cs = await runFullPractice({ kind: "ch5_sumi_trial", adjustments: false, note: "閉店後の一台（スミさんが吸う）",
      isCurrent: () => state === owner });
    if (state !== owner || !cs || cs.cancelled || !cs.pullDone && !cs.failed) return unused;
    if (!recordSumiTrial(owner, sumiTrialResult(cs))) return unused;
    addStamina(stamina);
    save(); // 講評中の LOAD でも、作り終えた一台を作り直させない
    crafted = true;
  }
  if (!await io.readScene(sumiTrialScene(owner.flags[SUMI_TRIAL_FLAG].result)) || state !== owner) return unused;
  finishSumiTrialFeedback(owner);
  save();
  return { used: true, exerted: crafted };
}

/** 閉店後の試作（#1666）: 何を試す → スミさんが吸って返す → 直すか、このまま覚えるか。 */
async function runPrep(io) {
  const owner = state;
  if (!chapterFivePreparation(owner)) {
    if (!canAffordChapterFivePrepTrial(owner)) {
      toast(CH5_PREP_TRIAL_STAMINA_NOTE);
      return;
    }
    const trialId = await modal({
      title: "閉店後の試作", body: "ダブルアップル12グラム。今夜は、何を試す？<br>できた一台は、スミさんが吸って返してくれる。",
      options: CH5_PREP_TRIALS.map(trial => ({ label: trial.label, value: trial.id, test: `ch5-prep-${trial.id}` })),
    });
    if (state !== owner || !trialId || !await io.readScene(chapterFivePrepScene("trial", trialId)) || state !== owner) return;
    if (!recordChapterFivePrepTrial(owner, trialId)) return;
    save();
    updateHud();
  }
  const prep = chapterFivePreparation(owner);
  if (!prep || prep.adjusted !== null) return;
  const trial = CH5_PREP_TRIALS.find(entry => entry.id === prep.trial);
  const adjusted = await modal({
    title: "もう一台か、このままか", body: `試したこと: ${trial.label}<br>スミさんの返答: ${trial.point}`,
    options: [
      { label: trial.adjust, value: "adjust", test: "ch5-prep-adjust", primary: true },
      { label: "このまま、手に覚えさせる", value: "keep", test: "ch5-prep-keep" },
    ],
  });
  if (!adjusted || state !== owner) return;
  const sceneId = adjusted === "adjust" ? chapterFivePrepScene("adjust", trial.id) : chapterFivePrepScene("keep");
  if (!await io.readScene(sceneId) || state !== owner) return;
  if (!recordChapterFivePrepAdjustment(owner, adjusted === "adjust")) return;
  save();
}
