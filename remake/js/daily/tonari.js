import { shareCatSouvenir } from "./tetsuko-souvenirs.js";
import { floorShiftBasePay, floorShiftPay, floorCommissionPercent } from "../core/shift-pay.js";
import { CHARM_BONUS } from "../core/stat-step-tables.js";
import { chapterFeatureEnabled } from "../core/chapter-features.js";
import { callingSalesBonus, growthFloorPerks } from "../core/growth-effects.js";
import { on } from "../core/bus.js";
import { grantAward } from "../core/awards.js";
import { readGalleryProgress } from "../core/gallery-progress.js";
import { drawNamedGuest } from "./floor-guest-draw.js";
import { staffFlavors, staffStock } from "../core/flavor-mastery.js";
// tonari（バイト先）: 客として一服／シフトに入る（昼から夜まで店番＝フロア営業→シフト後にスミさん）。
// シーシャ作りの練習は店の練習イベントで行う（#783）。chooseDrill は第1章の準備イベントで使う。
import { el } from "../core/util.js";
import { DB, bgUrl } from "../core/data.js";
import { showScreen, setBg, toast, retire } from "../core/ui.js";
import { state, timeOfDay, config } from "../core/state.js";
import { addMoney, addStamina, applyStats, step, currentCondition, affinityLevel } from "../core/stats.js";
import { SE, playBgm } from "../core/audio.js";
import { play, dialogueSequence } from "../vn/engine.js";
import { visitChar, hasNewStory } from "./spots.js";
import { DRILLS } from "../craft/session.js";
import { isRainy } from "./weather.js";
import { shiftClose } from "../core/scene-motions.js";
import { meetHiyoriAtTonari } from "./hiyori.js";
import { hiyoriAxeReady, hiyoriAxeAffordable, hiyoriAxePrereqsMet, axeThrowExposed } from "./hiyori-axe.js";
import { spotFollowupDue } from "./spot-encounters.js";
import { canStudyAttack, studyAttack } from "./attack-lesson.js";
import { readyLessons, consultLessons } from "../core/growth.js";
import { canStudyCubeCoals, studyCubeCoals } from "./coal-lesson.js";
import { tsumugiAtTonari } from "./tsumugi-schedule.js";
import { bondAfterNext, markBondAfterRead, loadBondAfterScenes } from "../core/bond-after.js";

const TONARI_BG = "res://assets/backgrounds/bg_tonari_inside.png";
/** tonari に入ったときのサブメニュー。戻るなら null */
// ch2-story-data.js の strawberryTrialReady と同じ条件。日常の共通画面へ第2章の台本データを読み込ませない。
const strawberryTrialOpen = () => state.chapter === 2 && !!state.flags._ch2_read_remake_ch2_ageha_tasting
  && !state.flags._ch2_strawberry_trial && !!DB.dialogues.ch2_strawberry_trial_intro?.lines?.length;

// バイト（2026-11-25 オーナー「最近追加した接客ゲームを本編に組み込んで　バイトに出るとあれが始まる形にする　ちなみにあれは昼から始めて2コマ使う」
// 「既存のバイトシステムは廃止」・TFL62・63）: シフトに入ると、昼から夜まで店番（フロア営業・tonari-floor-*.js）で、注文（気分に合うミックスを選ぶ）・
// 炭の調整・ケア・会計を一人で回す。入れるのは昼だけで、昼と夜の2コマを使う（calendar.js）。日当は章ごとの基本給に売上歩合と手当が付く。
// はじめての店番の前に、スミさんの前振りとチュートリアル（TFL64）。いつものシフト（抽選の接客と「今日の注文」）は無くした。
/** 店番が使う行動の枠（昼と夜）。 */
export const SHIFT_SLOTS = 2;
/** 店番の体力（昼から夜まで立つ）。 */
export const SHIFT_STAMINA = 40;
/** シフトに入れるか（昼からだけ。夜からは入れない）。 */
export const shiftOpen = (s = state) => s.slot === 0;
// 勤務札のひとことは短く（2026-12-12 オーナー「2択にしては説明が長すぎる　システム全部説明する必要もない」）:
// 何をするか（昼から夜まで・2コマ）と、その日の客の予報だけ。日当の内訳は精算で、店番の回し方はスミさんの前振りとチュートリアルで分かる。
function shiftNote(forecast = "") {
  if (state.chapter >= 5) return `${forecast || "今日の営業を引き受ける"}（昼〜夜・2コマ）`;
  if (!floorProgress().nights) return "はじめての店番（昼〜夜・2コマ）";
  return forecast ? `${forecast}（昼〜夜・2コマ）` : "昼から夜まで店番（2コマ）";
}
// シフト上がりのスミさんの話は、夜の店で読む（店番は昼から夜まで）。勤務札の「新しい話」も、夜に読めるかで見る（照会だけ。時間帯は戻す）
function sumiStoryAfterShift() {
  const slot = state.slot;
  try {
    state.slot = Math.max(slot, 1);
    return hasNewStory("sumi") || bondAfterNext(state, "sumi")?.kind === "story"
      || !!ch2ShiftTalkDue(state, DB.dialogues, { tsumugiHere: tsumugiAtTonari(state) });
  } finally { state.slot = slot; }
}
/** 開店前と同じ種でその日の予報を読む。初日と読み込みに失敗した日は予報なし。 */
async function floorForecast() {
  const owner = state;
  const { nights } = floorProgress();
  if (!nights) return "";
  try {
    const { pickNight } = await import("./tonari-floor-model.js");
    if (state !== owner) return "";
    return pickNight(nights, shiftSeed(), { rainy: isRainy(), daytime: true }).forecast;
  } catch { return ""; }
}

// シフト、練習、大会準備の行動選び。画面が交代すれば操作も一緒に破棄される。
// 縦では所有者に項目を渡し、ボタンを組み立てるのは縦のメニューだけにする。
export function actionMenu({ title, lead, choices, back, grid = false }) {
  const items = choices.filter(Boolean);
  if (globalThis.document?.documentElement?.dataset?.vtOnly === "on") {
    const owner = el("div", { dataset: { verticalActions: "sub" } });
    owner.verticalActions = { title, lead, choices: items, back };
    return owner;
  }
  return el(grid ? "div.sub-menu.drill-menu" : "div.sub-menu", [
    el("h2.sub-title", { text: title }), el("p.sub-lead", { text: lead }),
    el(grid ? "div.sub-choices.grid" : "div.sub-choices", items.map(item => {
      const sub = el("small", { text: item.sub });
      const button = el(item.done ? "button.big-choice.done" : "button.big-choice", {
        dataset: { test: item.test }, disabled: item.disabled, onclick: item.run,
      }, [el("b", { text: item.label }), sub]);
      item.setSub = text => { sub.textContent = text; };
      return button;
    })),
    back ? el("button.btn.ghost.small.sub-back", { text: back.label, dataset: { test: back.test }, onclick: back.run }) : null,
  ]);
}

function shiftBlock() {
  if (state.visitedDay.tonari_baito === state.day) return "今日のシフトはもう終わった";
  return shiftOpen() ? "" : "シフトは昼から入る。夜からは入れない";
}

/** 昼の勤務札を地図に渡し、予報は「仕事する」を選んだ時だけ読む。 */
export function tonariWorkShift() {
  const blocked = shiftBlock();
  const fresh = !blocked && sumiStoryAfterShift();
  const forecast = async () => {
    const base = floorShiftBasePay(state.chapter);
    const rate = floorCommissionPercent(growthFloorPerks(state)?.commission);
    const note = shiftNote(await floorForecast());
    return `${fresh ? "【新しい話】" : ""}${note}。基本給${base.toLocaleString("ja-JP")}円＋売上の${rate}%`;
  };
  return { slots: SHIFT_SLOTS, blocked, fresh, forecast };
}

export function tonariMenu({ talks = [], customerOnly = false } = {}) {
  return new Promise((resolve) => {
    setBg(bgUrl(TONARI_BG, timeOfDay()), { fast: true });
    playBgm("tonari");
    const tsumugiKnown = !!(state.met.tsumugi || state.flags._met_tsumugi || (state.story.tsumugi || 0) > 0);
    const tsumugiPresent = tsumugiAtTonari(state);
    const manager = state.chapter >= 5;
    const customerStory = state.visitedDay.tonari_customer !== state.day && tsumugiPresent
      && (hasNewStory("tsumugi") || bondAfterNext(state, "tsumugi")?.kind === "story");
    const shiftStory = !customerOnly && state.visitedDay.tonari_baito !== state.day && sumiStoryAfterShift();
    const pickIt = (value) => { retire(root); resolve(value); };
    // 今日もう済ませた行動は押せない札にして理由を見せる（押すとメニューが閉じて地図へ戻っていた・#3555）。
    // 体力の消費は数字で見せない（ゲージでなんとなく把握するゲーム性・MAP04）。
    const today = state.visitedDay;
    const makanaiDone = today.tonari_practice === state.day || today.tonari_strawberry === state.day;
    const DONE = {
      customer: today.tonari_customer === state.day ? "今日はもう客席で一服した" : null,
      // シフトは昼から夜まで（2コマ）。夜からは入れない（TFL62）
      baito: shiftBlock(),
      strawberry: makanaiDone ? "今日はもうまかないで練習した" : null,
    };
    const opt = (title, desc, value, test) => {
      const done = DONE[value] || null;
      return { label: title, sub: done ? `${desc} ── ${done}` : desc, test, done,
        disabled: !!done || (value === "hiyori_axe" && !hiyoriAxeAffordable()),
        run: () => { SE.select(); pickIt(value); } };
    };
    const customerTitle = state.chapter === 1 && tsumugiKnown && tsumugiPresent && !DONE.customer
      ? "つむぎのいる客席で一服" : "お客さんとして一服";
    const shiftNew = shiftStory ? "【新しい話】" : "";
    const shiftCard = !customerOnly && opt(manager ? "店長として店に立つ" : "シフトに入る（バイト）", `${shiftNew}${shiftNote()}`, "baito", "tonari-baito");
    if (shiftCard && !shiftCard.disabled) void floorForecast().then(forecast => {
      if (!forecast) return;
      shiftCard.sub = shiftNew + shiftNote(forecast);
      shiftCard.setSub?.(shiftCard.sub);
    });
    const root = showScreen("tonari", actionMenu({
      title: "tonari", lead: !customerOnly && manager ? "店長として任されたtonari。出かける時は、人手に合わせてスミさんが店に立ってくれる。今日はどうする？" : state.slot === 0 ? "昼のtonari。窓際でスミさんが道具を整えている。今日はどうする？" : "夜のtonari。客席から常連の笑い声が聞こえる。今日はどうする？",
      choices: [
        opt(customerTitle, `${customerStory ? "【新しい話】" : ""}${!tsumugiPresent ? "客席でゆっくり一服する"
          : manager ? "客席でゆっくり。つむぎが接客をしている" : tsumugiKnown ? "客席でゆっくり。常連席にはつむぎがいる" : "客席でゆっくり。常連席にはいつもの子がいる"}`, "customer", "tonari-customer"),
        // #2213 B04: 「まかないで練習」はシフト上がりのメニューへ移した（独立の行動にしない）
        // #1650: 第2章の試煙会のあと、一度だけ。試供品の苺で熱を確かめ、スミさんに吸ってもらう
        strawberryTrialOpen() ? opt("苺を試す（まかない）", "試煙会の苺で一台。熱だけ確かめる", "strawberry", "tonari-strawberry") : null,
        shiftCard,
        ...talks.map(({ id, label, hasNew, sub }) => opt(label, sub ?? `${hasNew?.(state) ? "【新しい話】" : ""}1行動。体力は使わない`, id, id)),
        // 第5章の斧投げは「ひよりと相席する」から（RMC04・daily/hiyori.js の playHiyoriChapterFiveStep）
        state.chapter !== 5 && hiyoriAxeReady() && axeThrowExposed() ? opt("ひよりと斧投げへ", hiyoriAxeAffordable()
          ? "参加3000円。3投を一緒に楽しむ"
          : "参加には3000円と体力が必要。先にLIMEの約束を済ませよう", "hiyori_axe", "tonari-hiyori-axe") : null,
      ],
      back: { label: "← マップに戻る", test: "sub-back", run: () => { SE.cancel(); pickIt(null); } },
    }));
  });
}

const customerVisits = new WeakSet();
export async function tonariCustomer({ signal = null } = {}) {
  const owner = state;
  if (customerVisits.has(owner) || signal?.aborted) return false;
  customerVisits.add(owner);
  try {
    const live = () => state === owner && !signal?.aborted;
    addStamina(-16);
    const greeting = await play(state.slot === 0 ? "venue_tonari_day" : "venue_tonari_night", { bg: TONARI_BG, signal });
    if (!live() || !greeting || greeting.cancelled) return false;
    await shareCatSouvenir("sumi", { bg: TONARI_BG, signal });
    if (!live()) return false;
    // 出発前のひよりの送り出し（#3097 PR-I）は、つむぎの新しい話を読む来店では次の対面へ残す（一来店に一本）
    await meetHiyoriAtTonari({ prepTalk: !(tsumugiAtTonari(state) && hasNewStory("tsumugi")) });
    if (!live()) return false;
    if (tsumugiAtTonari(state)) {
      if (!await visitChar("tsumugi") || !live()) return false;
      await consultLessons("tsumugi", { bg: TONARI_BG }); // 心得の盤で灯した授業があれば相談する（SBD50）
      if (!live()) return false;
    }
    return live();
  } finally { customerVisits.delete(owner); }
}

// ---------------------------------------------------------------- バイト

const CALLED_BONUS = 5000; // スミさんに急に呼ばれた日の上乗せ（店からの給料。チップではない）
const activeShifts = new WeakSet();

/** @param opts.called スミさんのLIMEで急に呼ばれたシフト（給料に上乗せ）
 *  @param opts.story 開店前に読む本編の場面（常連さんの話）。読んだらその場面IDを返す */
export async function doBaito({ called = false, story = null } = {}) {
  const owner = state;
  if (activeShifts.has(owner)) return false;
  activeShifts.add(owner);
  const controller = new AbortController();
  const off = on("hud", () => { if (state !== owner) controller.abort(); });
  const slot = owner.slot;
  let done = false;
  try {
    done = await dialogueSequence(() => baitoShift({ called, story, owner, signal: controller.signal }));
    return done;
  } finally {
    // 店番の後は夜（上がりの会話・スミさんとの話は夜の店）。途中で止まった時は、出勤前の時間帯に戻す
    if (!done && state === owner) owner.slot = slot;
    off(); controller.abort(); activeShifts.delete(owner);
  }
}

async function baitoShift({ called, story, owner, signal }) {
  const current = () => state === owner && !signal.aborted;
  const read = async (scene, opts) => {
    const result = await play(scene, { ...opts, signal });
    return current() && !result?.cancelled;
  };
  // 体力は昼の分と夜の分に分けて減る。仕上げの調子（好調・不調）は、昼の分を引いた時の体力で決め、そのシフト中は固定
  addStamina(-SHIFT_STAMINA / 2);
  const condition = currentCondition();
  const shiftKey = `${owner.chapter}:${owner.day}:${owner.slot}`;
  const callingBonus = owner.flags._minto_calling_paid === shiftKey ? 0 : callingSalesBonus(owner, condition);
  playBgm("tonari");
  state.baitoCount = (state.baitoCount || 0) + 1;
  state.lastBaitoDay = state.day;
  if (!await read("remake_baito_start", { bg: TONARI_BG })) return false;
  // はじめての店番: スミさんの前振り（老舗で混む店・大会とは別の競技）と、横についてのチュートリアル（TFL64）。
  // 店長として立つ第5章は前振りを読まない（チュートリアルは開店前の札から選べる）。
  const first = !floorProgress(owner).nights;
  const manager = owner.chapter >= 5;
  if (!manager && !await read(first ? "tonari_floor_first" : "tonari_floor_start", { bg: TONARI_BG })) return false;
  if (first && !manager && !owner.flags._tonari_floor_tutorial) {
    if (!await floorTutorial(owner, signal) || !current()) return false;
  }
  await meetHiyoriAtTonari();
  if (!current()) return false;
  // 本編の常連の話（#2213 B02）を開店前に読んだ日は、カメオを重ねない
  const storyId = story ? await story() : null;
  if (!current()) return false; // 本編の場面の途中で LOAD した時は、ここで止める
  const n = state.baitoCount;
  // 正体を伏せた客が一度だけ混ざる（後の章・大会当日で回収される伏線）
  if (!storyId && chapterFeatureEnabled(state.chapter, "baitoCameos")) {
    if (n >= 2 && !state.flags._ev_kuraudo_cameo) {
      if (!await read("ch1_kuraudo_cameo", { bg: TONARI_BG })) return false;
      state.flags._ev_kuraudo_cameo = true;
    } else if (n >= 3 && state.day >= 4 && !state.flags._ev_reviewer_cameo) {
      if (!await read("ch1_reviewer_cameo", { bg: TONARI_BG })) return false;
      state.flags._ev_reviewer_cameo = true;
    } else if (n >= 4 && state.day >= 6 && !state.flags._ev_uezono_cameo) {
      if (!await read("ch1_uezono_cameo", { bg: TONARI_BG })) return false;
      state.flags._ev_uezono_cameo = true;
    }
  }
  if (!current()) return false;
  const extra = called ? CALLED_BONUS : 0;
  let shiftAllowances;
  const getAllowances = () => {
    if (shiftAllowances) return shiftAllowances;
    const bonus = Math.round(CHARM_BONUS[step("charm") - 1] * condition.bonusRate);
    shiftAllowances = { bonus, total: bonus + extra + condition.shiftBonus + callingBonus };
    return shiftAllowances;
  };
  // 精算までに取得したスキルを手当に反映し、画面と入金で同じ手当を使う。
  const floorNight = await serveFloor(owner, signal, () => getAllowances().total);
  if (!floorNight || !current()) return false;
  owner.slot = Math.max(owner.slot, 1); // 日が暮れた。ここからの場面（上がり・スミさん・授業）は夜の店
  addStamina(-SHIFT_STAMINA / 2); // 夜の分
  await setBg(bgUrl(TONARI_BG, timeOfDay()), { fast: true });
  if (!current()) return false;
  if (callingBonus && !await read("baito_minto_calling", { bg: TONARI_BG })) return false;
  const { bonus, total: allowances } = getAllowances();
  // 売り上手（心得の盤のスキル K28。SBD157）: 歩合の率に足す（営業の精算と同じ値。盤の仕事が早いは SBD157 でシャッフルの速さへ移した）
  const commissionBonus = floorNight.commissionBonus || 0;
  const pay = floorShiftPay(owner.chapter, floorNight.sales, allowances, commissionBonus);
  await shiftClose();
  const closing = state.chapter >= 5 ? { lines: [
    { speaker: "", face: "", text: "今日の仕事を終えて、手取りを帳面に記した。" },
    { speaker: "", face: "", text: "片付けの手伝いに来たスミさんが、カウンターの内側へ回る。" },
  ] } : "remake_baito_end";
  if (!current() || !await read(closing, { bg: TONARI_BG })) return false;
  if (called && !await read("remake_sumi_call_thanks", { bg: TONARI_BG })) return false;
  addMoney(pay.total);
  const allowanceNote = pay.allowances ? `＋手当${pay.allowances.toLocaleString("ja-JP")}円` : "";
  toast(`シフトの日当 +${pay.total.toLocaleString("ja-JP")}円（基本給${pay.base.toLocaleString("ja-JP")}円＋歩合${pay.commission.toLocaleString("ja-JP")}円${allowanceNote}）`, { kind: "good" });
  if (callingBonus) owner.flags._minto_calling_paid = shiftKey; // 同じ行動枠の再開・再入力で上乗せを重ねない。
  if (callingBonus) toast(`呼び込みの手当 +${callingBonus.toLocaleString("ja-JP")}円`, { kind: "good" });
  if (bonus) toast(`指名ボーナス（魅力）+${bonus.toLocaleString("ja-JP")}円`, { kind: config.statEffectColors !== false ? "charm-bonus" : "good" });
  if (extra) toast(`急なシフトの上乗せ +${extra.toLocaleString("ja-JP")}円`, { kind: "good" });
  if (condition.shiftBonus) toast(`仕上げは好調。手当 +${condition.shiftBonus.toLocaleString("ja-JP")}円`, { kind: "good" });
  const commissionExtra = pay.commission - floorShiftPay(owner.chapter, floorNight.sales, 0).commission;
  if (commissionExtra > 0) toast(`売り上手。歩合は売上の${floorCommissionPercent(commissionBonus)}%（+${commissionExtra.toLocaleString("ja-JP")}円）`, { kind: "good" });
  if (condition.health === "red" && (bonus > 0 || callingBonus > 0)) {
    toast("疲れで仕上げが不安定。指名・呼び込みのボーナスは半額", { kind: "warn" });
  }
  // 基礎成長は訪問と同じ4。接客・片付けの両方を経験する。
  applyStats({ technique: 2, charm: 2 });
  if (!await afterShiftErrand(owner, signal) || !current()) return false;
  return await afterShift(owner, signal) && current();
}

/** 店の受け取りは実際のシフト後だけ。旧DAY4の既読記録もそのまま使う。 */
async function afterShiftErrand(owner, signal) {
  const current = () => state === owner && !signal.aborted;
  if (!current()) return false;
  if (!chapterFeatureEnabled(owner.chapter, "baitoCameos") || owner.day < 4) return true;
  const returning = !!owner.flags._ev_ageha_cameo;
  if (returning && (owner.day < 6 || owner.flags._ev_ageha_return_bag)) return true;
  const scene = returning ? "ch1_ageha_return_bag" : "ch1_ageha_encounter";
  if (!DB.dialogues[scene]) return true;
  const result = await play(scene, { signal });
  if (!current() || result?.cancelled) return false;
  owner.flags[returning ? "_ev_ageha_return_bag" : "_ev_ageha_cameo"] = true;
  await setBg(bgUrl(TONARI_BG, timeOfDay()), { fast: true });
  return current();
}

/** シフト後: スミ会話（必須）のあと、授業か練習を一つ選ぶ。 */
function afterShiftMenu(owner, signal) {
  const current = () => state === owner && !signal.aborted;
  if (!current()) return false;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      settled = true;
      signal.removeEventListener("abort", abort);
      if (value === false) root.remove();
      else retire(root);
      resolve(value);
    };
    const abort = () => finish(false);
    const opt = (label, sub, value, test) => ({ label, sub, test,
      run: () => { if (!settled && current()) { SE.select(); finish(value); } } });
    const choices = [
      canStudyAttack() ? opt("蒸らしアタックの授業を受ける", "スミさんと蒸らしアタックを練習する", "attack", "after-attack") : null,
      canStudyCubeCoals() ? opt("キューブ炭の授業を受ける", "スミさんと火の違いを確かめる", "cube_coals", "after-cube-coals") : null,
      // 心得の盤で灯した授業: スミさんに相談して話を聞く（SBD50）
      ...readyLessons("sumi").map((l) => opt(`スミさんに相談する（${l.name}）`, "授業。話を聞いて習得する", `lesson:${l.id}`, `after-lesson-${l.id}`)),
      makanaiOpen() ? opt("まかないで練習", `空いた台で一台作る。今日の葉：${staffFlavors(state).map(id => `${DB.flavorById?.[id]?.short_name || id} ${staffStock(state, id)}g`).join("、")}。私物も使える`, "makanai", "after-makanai") : null,
    ].filter(Boolean);
    if (!choices.length) { resolve("none"); return; }
    const root = actionMenu({
      title: "シフト上がり", lead: "シフト上がりにできるのは1つだけ。",
      choices: [...choices, opt("まっすぐ上がる", "今日はここまで", "none", "after-none")],
    });
    signal.addEventListener("abort", abort, { once: true });
    showScreen("tonari", root);
  });
}

// 旧セーブの苺専用記録も、同じ日のまかないとして扱う。
const makanaiOpen = () => state.visitedDay?.tonari_practice !== state.day && state.visitedDay?.tonari_strawberry !== state.day;

/** #2213 B04: まかないの練習はシフトの中で選んだ日だけ。熟練度は旧・独立コマンドと同じ runner で育つ。
 * 行動枠・行動の体力・行動の学びはシフトの分だけで、旧・独立コマンドの分を重ねない。 */
async function makanaiPractice(owner, signal) {
  const current = () => state === owner && !signal.aborted;
  if (!current()) return false;
  owner.visitedDay.tonari_practice = owner.day;
  const result = await play("remake_staff_practice", { bg: TONARI_BG, signal });
  if (!current() || result?.cancelled) return false;
  const { runFullPractice } = await import("../craft/practice.js");
  if (!current()) return false;
  // LOAD で作業台が外れたとき、操作待ちの工程が残ってもシフトの待機は解く。
  let abort;
  const interrupted = new Promise((resolve) => {
    abort = () => resolve(false);
    signal.addEventListener("abort", abort, { once: true });
  });
  let cs;
  try {
    cs = await Promise.race([interrupted, runFullPractice({ kind: "self", staffPractice: true, isCurrent: current })]);
  }
  catch (error) {
    if (!current() && error?.name === "AbortError") return false;
    throw error;
  } finally {
    signal.removeEventListener("abort", abort);
  }
  if (!current()) return false;
  if (cs?.masteryGained) toast("使ったフレーバーの熟練度が育った。持ち物で確認できる", { kind: "good" });
  return true;
}

async function afterShift(owner, signal) {
  const current = () => state === owner && !signal.aborted;
  if (!await afterShiftSumiTalk(owner, signal) || !current()) return false;
  await shareCatSouvenir("sumi", { bg: TONARI_BG, signal });
  if (!current()) return false;
  const pickAfter = await afterShiftMenu(owner, signal);
  if (!pickAfter || !current()) return false;
  let result;
  if (pickAfter === "makanai") result = await makanaiPractice(owner, signal);
  else if (pickAfter === "attack") result = await studyAttack({ signal });
  else if (pickAfter === "cube_coals") result = await studyCubeCoals({ signal });
  else if (pickAfter.startsWith("lesson:")) result = await consultLessons("sumi", { only: pickAfter.slice(7), bg: TONARI_BG, signal });
  return current() && result !== false;
}

// #3097 第1弾: 第2章のシフト上がりの会話（data/dialogue/ch2_tonari_talks.json・第2章の準備期間に読み込む）。
// 固有会話も♥5後の場面も無い日に、定型の一言の代わりに未読を先頭から一本ずつ・一度だけ（既読 _talk_seen_<ID>）。
// 報酬はいつものバイト上がりと同じ。条件は章・章内日・面識・本編の既読だけで、ルート・恋人・♥段階は見ない。
// 章内日は保存の通算日と _ch2_day1.startDay（DAY1）から数える（core/chapter-clock.js と同じ起点）。
const ch2DayOf = (s) => { const start = s?.flags?._ch2_day1?.startDay; return Number.isInteger(start) ? s.day - start + 1 : null; };
export const CH2_SHIFT_TALKS = Object.freeze([
  // 柚ヶ谷へ通い始めた後（DAY2以降）
  { id: "ch2_shift_talk_fare", when: (s) => (ch2DayOf(s) ?? 2) >= 2 },
  // DAY1の配達で三軒に入り、三人と面識がある時
  { id: "ch2_shift_talk_three_shops", when: (s) => !!(s.met?.ageha && s.met?.kumicho && s.met?.kuraudo) },
  // DAY6の「しばらく飯はうちで食ってけ」の後
  { id: "ch2_shift_talk_supper", when: (s) => !!s.flags?._ch2_read_ch2_lingering_smell },
  // #3097 PR-I: 鉄仮面さんの「炭、きれいだった」（DAY6の二人の炭替え）の続き。顔に出ない客の息を見る
  { id: "ch2_shift_talk_salaryman", when: (s) => !!s.flags?._ch2_read_ch2_coal_together },
  { id: "ch2_shift_talk_receipts", when: (s) => (ch2DayOf(s) ?? 3) >= 3 },
  { id: "ch2_shift_talk_student", when: (s) => (ch2DayOf(s) ?? 2) >= 2 },
  // つむぎが店にいる時だけ。DAY13（つむぎの色の夜）とは別の日
  { id: "ch2_shift_talk_tsumugi_board", when: (s, { tsumugiHere }) => !!s.met?.tsumugi && tsumugiHere && ch2DayOf(s) !== 13 },
  // #3097 計画 2-7（PR-D）: つむぎの普段の会話3本（灰の猫・背中の絵・洗う手）。黒板の回と同じく、つむぎが店にいる日だけ・DAY13とは別の日。
  // つむぎのいる日は限られるので、黒板の回のすぐ後に置く（いない日は飛ばして、下のスミさんの回を読む）。恋愛を進めない
  { id: "ch2_shift_talk_tsumugi_ash", when: (s, { tsumugiHere }) => !!s.met?.tsumugi && tsumugiHere && ch2DayOf(s) !== 13 },
  { id: "ch2_shift_talk_tsumugi_backs", when: (s, { tsumugiHere }) => !!s.met?.tsumugi && tsumugiHere && ch2DayOf(s) !== 13 },
  { id: "ch2_shift_talk_tsumugi_hands", when: (s, { tsumugiHere }) => !!s.met?.tsumugi && tsumugiHere && ch2DayOf(s) !== 13 },
  { id: "ch2_shift_talk_one_hose", when: (s) => (ch2DayOf(s) ?? 2) >= 2 },
  // #3097（RLS03）第2弾: 忘れ物の箱・初めての客・古いCDラジカセ・いつもの席・指の火傷。どれも柚ヶ谷へ通い始めた後
  { id: "ch2_shift_talk_lost_box", when: (s) => (ch2DayOf(s) ?? 2) >= 2 },
  { id: "ch2_shift_talk_first_timer", when: (s) => (ch2DayOf(s) ?? 2) >= 2 },
  { id: "ch2_shift_talk_cd_player", when: (s) => (ch2DayOf(s) ?? 2) >= 2 },
  { id: "ch2_shift_talk_same_seat", when: (s) => (ch2DayOf(s) ?? 2) >= 2 },
  { id: "ch2_shift_talk_burnt_finger", when: (s) => (ch2DayOf(s) ?? 2) >= 2 },
  // #3097 計画 2-8（PR-D）第3弾: 瓶の水の高さ・忘れたマウスピース・閉店前の短い一台・先に起こす炭・引っ越す常連。スミさんの手仕事と客の話
  { id: "ch2_shift_talk_water_line", when: (s) => (ch2DayOf(s) ?? 2) >= 2 },
  { id: "ch2_shift_talk_my_mouthpiece", when: (s) => (ch2DayOf(s) ?? 2) >= 2 },
  { id: "ch2_shift_talk_short_one", when: (s) => (ch2DayOf(s) ?? 2) >= 2 },
  { id: "ch2_shift_talk_early_coal", when: (s) => (ch2DayOf(s) ?? 2) >= 2 },
  { id: "ch2_shift_talk_last_visit", when: (s) => (ch2DayOf(s) ?? 2) >= 2 },
]);
/** 今日のシフト上がりに読む第2章の会話（無ければ null）。台本が読み込まれていない時は出さない。 */
export function ch2ShiftTalkDue(s, dialogues, context = {}) {
  if (s?.chapter !== 2) return null;
  return CH2_SHIFT_TALKS.find(talk => !s.flags?.[`_talk_seen_${talk.id}`] && dialogues?.[talk.id]?.lines?.length
    && talk.when(s, context))?.id || null;
}

/**
 * #1081 B05: シフト上がりのスミ会話は選択式でなく必ず流れる。
 * 固有会話（次の段階会話・節目・店側の続き）がある日はそれ、無い日は定型の一言。
 * 固有会話は visitChar 側の既読管理で進むため、旧・任意会話が二重再生されることはない。
 * #1081 B06: ひより前提を満たした後の最初のバイト上がりでは、このスミ会話の中で
 * 斧投げが露出する（露出フラグのみ。ひより前提チェーンは現状維持）。
 */
async function afterShiftSumiTalk(owner, signal) {
  const current = () => state === owner && !signal.aborted;
  if (!current()) return false;
  if (hasNewStory("sumi") || spotFollowupDue("sumi", state, DB.dialogues)) {
    if (await visitChar("sumi", { signal }) === false || !current()) return false;
  } else {
    // ♥5の締めくくりの後（#3693）: 定型の一言の代わりに、スミさんの♥5後の場面を一度ずつ。読み終えたら短い汎用（core/bond-after.js）。
    // 報酬はいつものバイト上がりと同じ（増やさない）。台本を読めなければ定型の一言へ戻す。中断したら既読にせず、次の上がりで読み直す。
    // 読み切った後の短い反復で、第2章だけのシフトの話を塞がない。
    let after = bondAfterNext(state, "sumi");
    if (after) { try { await loadBondAfterScenes(DB); } catch { after = null; } }
    if (!current()) return false;
    const ch2Talk = after?.kind === "story" ? null : ch2ShiftTalkDue(state, DB.dialogues, { tsumugiHere: tsumugiAtTonari(state) });
    if (ch2Talk) after = null;
    const result = await play(after?.scene || ch2Talk || "remake_sumi_after_shift", { bg: TONARI_BG, signal });
    if (!current() || result?.cancelled) return false;
    if (result) {
      markBondAfterRead(state, "sumi", after);
      if (ch2Talk) state.flags[`_talk_seen_${ch2Talk}`] = true;
    }
  }
  if (!axeThrowExposed() && hiyoriAxePrereqsMet()) {
    const result = await play("remake_sumi_axe_hint", { bg: TONARI_BG, signal });
    if (!current() || result?.cancelled) return false;
    owner.flags._axe_throw_unlocked = true;
  }
  return true;
}

export function chooseDrill({ title = "自主練", lead = "苦手な工程を反復しよう。能力値は増えません。", recommended = null, allowBack = false } = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const pick = value => {
      if (settled) return;
      settled = true;
      if (value === null) SE.cancel(); else SE.select();
      retire(root); resolve(value);
    };
    const root = showScreen("tonari", actionMenu({
      title, lead, grid: true,
      choices: Object.entries(DRILLS).map(([id, d]) => ({
        label: `${d.label}${id === recommended ? "（おすすめ）" : ""}`,
        sub: `${d.desc}（自己ベスト ${"★".repeat(Math.max(0, state.best[id] ?? 0)) || "なし"}）`,
        test: `drill-${id}`, run: () => pick(id),
      })),
      back: allowBack ? { label: "← 戻る", test: "drill-back", run: () => pick(null) } : null,
    }));
  });
}

// 店番の一日。店の売上は画面の中だけで、はじめの財布・能力・私物は共通の勤務処理からだけ動く。
// 店番の日の種（客の並び・営業の種類・来店の人）。同じ日なら、勤務札の予報と本番で同じ答え。
const shiftSeed = (s = state) => (s.weatherSeed || 0) ^ Math.imul(s.day + s.chapter * 31, 0x45d9f3b);
// 返り値は営業の結果（中断・LOAD は null）。画面を読み込めない時は、歩合なしで勤務だけ済ませる。
const FLOOR_RANK_ORDER = ["C", "B", "A", "S"];
/** これまでフロアを回した回数・いちばん良かった評価・店のファンの合計・売上の最高（保存は flags._tonari_floor）。 */
function floorProgress(s = state) {
  const saved = s.flags?._tonari_floor;
  return {
    nights: Number.isInteger(saved?.nights) && saved.nights > 0 ? saved.nights : 0, best: saved?.best || null,
    fans: Number.isInteger(saved?.fans) && saved.fans > 0 ? saved.fans : 0,
    top: Number.isInteger(saved?.top) && saved.top > 0 ? saved.top : 0, // 売上の最高（超えると、精算に「自己ベスト」が出る）
  };
}
const loadFloorView = () => import("./tonari-floor-view.js");
/** チュートリアル（スミさんが横について一通りやらせる・TFL64）。飛ばしても済んだことにする。中断・LOAD は false。 */
async function floorTutorial(owner, signal) {
  const current = () => state === owner && !signal.aborted;
  let view;
  try { view = await loadFloorView(); } catch { return current(); } // 読めない時は、チュートリアルなしで進める
  if (!current()) return false;
  const result = await view.runTonariFloor({ tutorial: true, chapter: owner.chapter, art: bgUrl(TONARI_BG, "day"), isCurrent: current, signal });
  if (!current() || !result) return false;
  owner.flags._tonari_floor_tutorial = true; // シフトの給料・行動消費と一緒に calendar で保存する
  return true;
}
async function serveFloor(owner, signal, getAllowances) {
  const current = () => state === owner && !signal.aborted;
  if (!current()) return null;
  const seed = shiftSeed(owner);
  const progress = floorProgress(owner);
  let view;
  try { view = await loadFloorView(); }
  catch {
    if (!current()) return null;
    toast("店番の画面を読み込めなかった。今日は歩合なしで勤務を終える", { kind: "warn" });
    return { sales: 0, fallback: true };
  }
  if (!current()) return null;
  const floorPerks = growthFloorPerks(owner);
  const visitor = drawNamedGuest(owner, seed, progress.nights, view.FLOOR_VISITORS, floorPerks?.floorRare || 0, {
    affinityLevel, seenGuests: readGalleryProgress().floorGuests, rainy: isRainy(), // 雨の営業は、なじみの顔が寄りやすい（RNY01）
  });
  // 第5章は、つむぎがスタッフとして店にいる日（出張の日は除く）。雑談の一部がつむぎの話になる（TFL69）
  const staff = owner.chapter >= 5 && tsumugiAtTonari(owner) ? "tsumugi" : null;
  let result;
  // 開店前の札から「遊び方（チュートリアル）」を選んだら、チュートリアルを開いてから、同じ一日を始め直す
  for (;;) {
    result = await view.runTonariFloor({
      seed, level: progress.nights, chapter: owner.chapter, fans: progress.fans, topSales: progress.top, getAllowances,
      visitor, staff, floorPerks, rainy: isRainy(), night: false, dusk: true, art: bgUrl(TONARI_BG, "day"), artNight: bgUrl(TONARI_BG, "night"),
      offerTutorial: true, isCurrent: current, signal,
    });
    if (!current() || !result) return null;
    if (result.again !== "tutorial") break;
    if (!await floorTutorial(owner, signal)) return null;
  }
  const best = FLOOR_RANK_ORDER.indexOf(result.rank) > FLOOR_RANK_ORDER.indexOf(progress.best) ? result.rank : progress.best;
  // アワード「手札のままで」（#4619）: シャッフル0回・来客1組以上・怒って帰った組0組で精算した。読み込み失敗の代わりの精算は数えない。
  // 「おつかれさま、店長代理」などの回数の条件は、この後の保存で core/awards.js が _tonari_floor から読む。
  if (!result.fallback && result.shuffles === 0 && result.came >= 1 && result.left === 0) grantAward("no_shuffle");
  // 進み具合と店のファンの合計は、シフトの給料・行動消費と一緒に calendar で保存する。
  owner.flags._tonari_floor = { nights: progress.nights + 1, best, fans: Math.max(0, progress.fans + result.fans),
    top: Math.max(progress.top, Number.isInteger(result.sales) ? result.sales : 0) };
  return current() ? result : null;
}

