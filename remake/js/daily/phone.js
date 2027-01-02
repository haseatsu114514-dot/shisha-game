import { storyThreadStatus } from "./story-contact.js";
import { spendableMoney } from "../core/travel-budget.js";
// LIME（スマホ）。朝に届くメッセージ・返信の選択肢・誘い。
// ルール: 同じ相手からは1日1話題まで（小分けの連投はOK）／連絡先を交換した相手だけ（master_spec #7/#26）
// 朝に何通・誰から届くかの配分は lime-pacing.js（基本2通・仲の深さで間隔・長く連絡のない人から。LM08〜）
// 朝は通知だけ出して受信箱に積み、プレイヤーが好きなときにアプリを開いて読む（オーナー指定）。
// 物語の節目（大会の朝・優勝の夜）では、章が指定した連絡を必ず読ませる。
// 見た目は旧版の LIME（ノッチ付きの端末・緑のヘッダー・白と黄緑の吹き出し・明るい返信欄）を踏襲する。
import { el, sleep, fitOneLine, yen } from "../core/util.js";
import { wrapPhrases } from "../core/phrase-wrap.js";
import { DB, displayName, limeAccountName, faceIconUrl } from "../core/data.js";
import { customLimeIconUrl } from "./lime-icons.js";
import { layers, toast } from "../core/ui.js";
import { state } from "../core/state.js";
import { addressHajime } from "../core/story-context.js";
import { TOURNAMENT_DAY } from "../core/rules.js";
import { chapterDay } from "../core/chapter-clock.js";
import { cinemaDiscovered } from "../core/cinema-discovery.js";
import { chapterFeatureEnabled } from "../core/chapter-features.js";
import { gainAffinity, affinityLevel, AFFINITY_RANK_PTS, bond, prepareLoveAffinity } from "../core/stats.js";
import { gainExp, growthEnabled } from "../core/growth.js";
import { SE } from "../core/audio.js";
import { hooks } from "../vn/engine.js";
import { formatHtml } from "../vn/text.js";
import { hasContact, spotById, isClosed } from "./spots.js";
import { loverMessages, isLover, dateSchedule } from "./romance.js";
import { bondInvites, friendMessages } from "./bonds.js";
import { syncMintoKnowledge } from "../core/story-knowledge.js";
import { hiyoriEventStatus } from "../core/hiyori-route.js";
import { priorRelationLime } from "../core/lover-strain.js";
import { casualMessages } from "./casual-lime.js";
import { LIME_PACING, isWorkInvite, storyPaceClass, pacingHistory, overdue, urgency, dayCap, bondInvitation } from "./lime-pacing.js";

import { invitationCost, invitationTravelFare, invitationSlots, storeInvitationSpot, visitReminderSpot, missedInvitationNote, invitationReminderMessages } from "./invitations.js";
// #2090: 第2章の対峙（決裂・休業）以降か。spots.js の naruRiftActive と同じ条件（試験の依存を増やさないため写し）
const naruRiftActive = (save) => (save?.chapter || 1) >= 2 && !!(save?.flags?._ch2_read_ch2_naru_confrontation
  || save?.flags?._ch2_night_11_done || save?.flags?._ch2_naru_listened || save?.flags?._ch2_naru_hurt);

// IR16: 恋人のデートは地元の店で会う約束。はじめが東京・ドバイにいる間は乗れない。
// romance.js の awayFromHome と同じ条件（試験の依存を増やさないため写し）
const awayFromHome = (save) => ["tokyo", "dubai"].includes(save?.flags?._ch2_region);
// 物語のLIMEの region（#2024）: home＝地元（柚ヶ谷を含む）／away＝東京かドバイ／tokyo／dubai。
// 章内日が同じでも、出発前に地元で過ごす3日と、東京・ドバイの日を分ける。
const regionMatches = (save, region) => region === "home" ? !awayFromHome(save)
  : region === "away" ? awayFromHome(save) : save?.flags?._ch2_region === region;

// C03: 初回受信から返信を待つ目安。再案内の日付では数え直さない。
const LIME_REPLY_NUDGE_DAYS = 3;

// 目上の相手への返信は敬語（旧版 F6）。友達口調は同世代の相手だけ
const POLITE = new Set(["sumi", "sensu", "uezono"]);
const originId = (item) => item.originId || item.msg?.origin_id || item.id;
const importantInvite = (m) => m.type === "invitation" && !!m.important;
// #5607: 受信済みでも、王煙楼がこれから送る返事には現行の文面を使う。過去の吹き出しは残す。
function invitationDeclineResponse(item, source) {
  const id = originId(item);
  if (id !== "lime_wang_tonari_visit") return item.msg.decline_response;
  return (source || DB.lime.find((m) => m.id === id))?.decline_response ?? item.msg.decline_response;
}
const needsResend = (id) => (state.inbox || []).some((item) => originId(item) === id && item.needsResend);
// 以前「今日は断る」と返した初回の私服の誘いも、第5章の地元で、名乗りを聞くまで再案内する。
const mintoNameInvite = id => state.chapter === 5 && id === "lime_minto_first_holiday"
  && !state.flags._minto_name_known && !state.finales?.minto && !isLover("minto");
const canRetry = (item) => item.result === "expired"
  || ["conflict_declined", "declined"].includes(item.result) && (mintoNameInvite(originId(item))
    ? state.day - item.day >= 2 : item.needsResend && item.day < state.day);

/** 営業中の私的な約束や、固定イベントとの重複を避ける。時刻を持たない誘いは従来どおり */
function invitationAvailable(m, { fixedNight = () => false } = {}) {
  // 東京・ドバイにいる間に届いた一服の約束は、別の街へ移動してからは受けられない。
  if (m.friend && m.type === "invitation" && m.region && !regionMatches(state, m.region === "widehanga" ? "home" : m.region)) return false;
  const store = storeInvitationSpot(m);
  if (m.accept_event === "__hiyori_shop__" && (!spotById(m.visit_spot) || isClosed(spotById(m.visit_spot))
    || state.flags._hiyori_encounter_day === `${state.chapter}:${state.day}`)) return false;
  if (store && isClosed(spotById(store))) return false;
  if (m.closed_on != null && state.day % 7 !== m.closed_on) return false;
  if (m.exclude_closed_on != null && state.day % 7 === m.exclude_closed_on) return false;
  if (m.time_slot === "night" && fixedNight(state.day)) return false;
  // 誘い（恋人のデート・外出・交友のお誘い）は地元で会う約束。東京・ドバイにいる間は乗れず、帰ってから届く
  // （IR16・#2024）。東京にいる間のムカイさんのシフトの誘いだけは、その街の仕事の連絡なので届く。雑談・噂は止めない
  // その街で会う約束の誘い（LIME の region がその街。東京のライバルの♥3の外出・#3097 PR-H）も、その街にいる間は届く
  if (m.type === "invitation" && awayFromHome(state)
    && !(m.accept_event === "__mukai_baito__" && state.flags?._ch2_region === "tokyo")
    && !(m.region && m.region === state.flags?._ch2_region)) return false;
  return true;
}

// 東京の日常ループ（版3）で、本筋の場面が昼の行動を使う日（core/tokyo-clock.js の TOKYO_FREE_TIMES_V3 に昼の空きが無い日。
// 試験の依存を増やさないため写し）。東京で会う約束の昼の誘いは、この日には届かない。
const TOKYO_STORY_NOONS = new Set([1, 2, 3, 4, 8, 11, 13]);
/** 東京の今日の昼が、本筋の場面にも恋人の東京訪問の約束にも使われていない空き時間か（読むだけ）。 */
function tokyoNoonOpen() {
  if (state.chapter !== 3 || state.flags?._ch3_intro?.routeVersion !== 3) return false;
  const day = chapterDay(state), id = `d${day}-noon`;
  if (day > 13 || TOKYO_STORY_NOONS.has(day)) return false;
  return !(state.tokyoVisits?.plans || []).some((plan) => plan.status !== "returned"
    && [plan.meetup, plan.date].some((time) => time?.id === id && time.day === state.day && time.slot === 0));
}

/** 私的な待ち合わせを配信時に確定。定休日を待つ物語は臨時休暇、仕事後が重なる大事な物語も臨時休暇にする。 */
export function scheduledInvitation(m, opts = {}) {
  const holidayOnly = m.private_schedule === "holiday_or_temporary";
  if (!holidayOnly && m.private_schedule !== "holiday_or_after_close") return m;
  const day = opts.day ?? state.day;
  const schedule = holidayOnly
    ? { time_slot: "noon", ...(day % 7 === m.closed_on ? { closed_on: m.closed_on } : { temporary_closed: true }) }
    : dateSchedule(m.sender, { ...opts, allowTemporaryClosure: importantInvite(m) });
  if (!schedule) return null;
  const daytime = schedule.time_slot === "noon";
  const context = schedule.temporary_closed ? "今日は臨時のお休みだから 午後"
    : daytime ? "今日はお店がお休みだから 午後" : "今日 仕事を終えたあと";
  const when = daytime ? "午後" : "仕事のあと"; // 返事のボタン「{privateWhen} 会おう（行動を1回使う）」が1行に収まる長さ
  const render = (value) => String(value).replaceAll("{privateContext}", context).replaceAll("{privateWhen}", when);
  // DBの雛形を変更せず、その日の受信トークへ解決済みの時刻を保存する。
  const resolved = { ...m, ...schedule, after_close: !!schedule.after_close };
  if (schedule.closed_on == null) delete resolved.closed_on;
  // 台本に臨時休業用の書き出しがあれば、挨拶・誘いを足すのではなく元の書き出しを差し替える。
  const opening = schedule.temporary_closed && m.temporary_opening_text;
  const renderLine = (line, override) => {
    if (typeof line === "string") return render(override || line);
    return typeof line?.text === "string" ? { ...line, text: render(override || line.text) } : { ...line };
  };
  resolved.messages = (m.messages || []).map((line, index) => renderLine(line, index === 0 && opening));
  if (m.reminder_messages?.length) resolved.reminder_messages = m.reminder_messages.map((line) => renderLine(line));
  if (schedule.temporary_closed && !opening && !JSON.stringify(m.messages).includes("{privateContext}")) {
    const preface = DB.limeTemplates.temporary_closure_preface;
    const text = preface[m.sender] || preface.fallback;
    resolved.messages.unshift({ sender: m.sender, text });
    // 再案内では初回の本文を使わなくても、当日の臨時休業は伝える。
    resolved.reminder_messages?.unshift({ sender: m.sender, text });
  }
  if (m.reminder_text) resolved.reminder_text = render(m.reminder_text);
  if (m.accept_text) resolved.accept_text = render(m.accept_text);
  return resolved;
}

/** 期限切れは既読とは別。未読のままでも、重要な誘いの再案内を止めない */
const replySlot = (m) => m.time_slot === "night" ? 1 : storeInvitationSpot(m) ? Math.min(1, state.slot) : 0;

const bookedInvitation = (invite) => [...(state.inbox || [])].reverse().find((item) => item.result === "accepted"
  && (invite.originId ? originId(item) === invite.originId : item.msg?.accept_event === invite.event && item.msg?.sender === invite.sender));
// 受けた直後の操作案内は、約束が済んだ後のトークでは履歴として読める形にする。
const INVITE_NOTE = {
  TONARI_SHIFT: "このあと tonari のシフトに入る",
  AFTER_CLOSE: "夜の行動を予約 仕事を選ばなくても 閉店後に自動で向かう",
  DEPART_ON_CLOSE: "トーク一覧に戻ってスマホを閉じると 自動で出発",
};
const pastInviteNote = new Map([
  [INVITE_NOTE.TONARI_SHIFT, "tonari のシフトを引き受けた"],
  [INVITE_NOTE.AFTER_CLOSE, "閉店後に会う約束をした"],
  [INVITE_NOTE.DEPART_ON_CLOSE, "このあと向かうことにした"],
]);
function historyNote(item, note) {
  const past = pastInviteNote.get(note);
  if (!past || state.pendingInvite && bookedInvitation(state.pendingInvite) === item) return note;
  return past;
}
const invitationSource = (invite, item) => DB.lime.find((m) => m.id === (invite.originId || (item && originId(item))))
  || item?.msg || DB.lime.find((m) => m.accept_event === invite.event && m.sender === invite.sender);

/** 会えなかった予約は、既読や返信報酬を戻さず、次の誘いを受け取れる履歴へ変える。 */
export function rescheduleInvitation(invite, note) {
  let item = bookedInvitation(invite);
  const source = invitationSource(invite, item);
  if (!item) {
    const id = invite.originId || source?.id || `_rescheduled_${invite.event}_d${invite.day ?? state.day}`;
    item = { id, originId: id, day: invite.day ?? state.day,
      msg: source || { id, sender: invite.sender, type: "invitation", accept_event: invite.event,
        time_slot: invite.slot ? "night" : "noon", messages: ["会う約束をしていた"] },
      read: true, done: true, log: [] };
    (state.inbox ||= []).push(stampAccount(item));
  }
  item.done = true;
  item.result = "expired";
  item.replyState = "expired";
  item.needsResend = true;
  // いったん受けた約束を体調や遠出で改めたときは、未返信として扱わない。
  if (item.msg?.lover && /^date_/.test(invite.event)) item.strain = true;
  (item.log ||= []).push({ note });
  delete state.flags[`_invited_${originId(item)}`];
  if (state.pendingInvite === invite) state.pendingInvite = null;
  return item;
}

/** 承諾と面会の完了は別に記録する。旧来の accepted 履歴もそのまま残す。 */
export function completeInvitation(invite) {
  const item = bookedInvitation(invite);
  if (item) { item.completed = true; delete item.needsResend; }
}

function completedStoryInvitation(item, source) {
  if (item.completed || source.exclude_flag && state.flags[source.exclude_flag]) return true;
  const event = source.accept_event;
  if (event === `outing_${source.sender}_1`) return !!state.flags[`_outing_done_${source.sender}`];
  if (event === "ch1_minto_fifth") return !!state.flags._minto_fifth_done;
  if (event === "ch1_minto_private_1") return !!state.flags._minto_private_done;
  if (event === "ch1_adam_outing_dagurikura") return !!state.flags._adam_arcade_done;
  if (event === "ch1_minto_bond_finale") return !!state.finales?.minto;
  return false;
}

// 所持金不足で予約だけ消えた旧セーブを救済する。完了済みの物語は再案内しない。
function repairLostStoryInvitations() {
  const checked = new Set();
  for (const item of [...(state.inbox || [])].reverse()) {
    const id = originId(item);
    if (checked.has(id)) continue;
    checked.add(id);
    const source = DB.lime.find((m) => m.id === id);
    if (item.result !== "accepted" || !source || !importantInvite(source) || completedStoryInvitation(item, source)) continue;
    const invite = { originId: id, event: source.accept_event, sender: source.sender, day: item.day };
    const pending = state.pendingInvite;
    if (pending && (pending.originId ? pending.originId === id
      : pending.event === invite.event && pending.sender === invite.sender)) continue;
    rescheduleInvitation(invite, "約束を果たせなかったため また都合の合う日に会うことにした");
  }
}

export function expireInvitations(opts = {}) {
  // #2090: 対峙のあとは、受付済み・未返信のなるの誘いも約束ごと流れる（休業中の店で一服は再生しない）
  if (state.chapter !== 5 && naruRiftActive(state)) {
    if (state.pendingInvite?.sender === "naru") state.pendingInvite = null;
    for (const item of state.inbox || []) {
      if (item.done || item.msg?.sender !== "naru" || item.msg?.type !== "invitation") continue;
      item.done = true;
      item.result = "expired";
      item.replyState = "expired";
    }
  }
  const pending = state.pendingInvite;
  if (pending) {
    const booked = bookedInvitation(pending);
    const source = invitationSource(pending, booked);
    const dueDay = pending.day ?? booked?.day ?? state.day;
    const schedule = pending.temporaryClosed ? { time_slot: "noon", temporary_closed: true }
      : /^date_/.test(pending.event) ? dateSchedule(pending.sender, { ...opts, day: dueDay })
      : source ? scheduledInvitation(source, { ...opts, day: dueDay }) : source;
    // 夜の行動枠で受け付けた仕事後の約束は、閉店イベントが済むまでslot2で待つ。
    const waitingForClose = pending.afterClose && pending.queuedAfterClose && dueDay === state.day && state.slot >= 2;
    const storeVisit = storeInvitationSpot(schedule);
    if (storeVisit && dueDay === state.day && state.slot === 1 && pending.slot === 0) pending.slot = 1;
    const past = dueDay < state.day || dueDay === state.day && pending.slot < state.slot && !waitingForClose;
    const conflict = dueDay === state.day && !waitingForClose && (pending.slot === 1 && !storeVisit && opts.fixedNight?.(dueDay) || schedule === null
      || schedule && (!invitationAvailable(schedule, opts) || pending.slot !== replySlot(schedule))
      // 約束した恋人のデートの日に東京・ドバイへ出ていたら、地元のデートはできない（IR16）
      || /^date_/.test(pending.event) && awayFromHome(state));
    if (past || conflict) {
      rescheduleInvitation(pending, conflict
        ? "仕事や別の予定と重なったため 約束を別の日に改めることにした"
        : "約束の時間を過ぎてしまった また都合の合う日に会うことにした");
    } else if (schedule?.after_close) pending.afterClose = true;
  }
  repairLostStoryInvitations();
  for (const item of state.inbox || []) {
    // 旧版が昼の終了時に失効させた未返信の店LIMEも、当日・営業時間内だけ救済する。
    if (item.result === "expired" && !item.needsResend && item.day === state.day
      && storeInvitationSpot(item.msg) && state.slot < 2 && invitationAvailable(item.msg, opts)
      && !state.flags[`_invited_${originId(item)}`]) {
      item.done = false;
      delete item.result;
      item.replyState = "waiting";
    }
    if (item.done || item.msg?.type !== "invitation" || inviteState(item, opts) !== "expired") continue;
    item.done = true;
    item.result = "expired";
    item.replyState = "expired";
    const source = DB.lime.find((m) => m.id === originId(item)) || item.msg;
    (item.log ||= []).push({ note: importantInvite(source)
      ? "返事をしそびれた…… また都合の合う日に誘ってくれるそうだ"
      : "返事をしそびれた……" });
  }
}

function eligible(m, { tournamentDay = false } = {}) {
  if (state.limeRead.includes(m.id) && !importantInvite(m) && !needsResend(m.id)) return false;
  const mintoReturn = mintoNameInvite(m.id);
  if (mintoReturn && state.pendingInvite?.event === m.accept_event) return false;
  if (m.chapter && m.chapter !== state.chapter && !mintoReturn) return false;
  if (m.region && !regionMatches(state, m.region)) return false; // 届く街（出発前の地元の日と、遠征先の日を分ける）
  if (m.sender === "ageha" && state.chapter === 1) return false; // 第1章では連絡先を知らない
  if (m.sender === "naru" && state.chapter !== 5 && naruRiftActive(state)) return false; // #2090 第5章は店を再開
  const cond = m.trigger_condition;
  // 大会当日の応援は、本文がある相手のうち連絡先を交換した人から。trigger_flag は応援を言える関係になった印（ひより等）
  if (cond === "tournament_day") return tournamentDay && hasContact(m.sender) && (!m.trigger_flag || !!state.flags[m.trigger_flag]);
  if (tournamentDay) return false;
  // hasContact は旧セーブの連絡先も補完するため、配信期間・受信間隔の対象外なら先に除く。
  if (m.trigger_end_day != null) {
    const day = m.chapter ? chapterDay(state) : state.day;
    if (day < m.trigger_day || day > m.trigger_end_day) return false;
  }
  if (m.min_sender_gap_days && (state.inbox || []).some(item => item.msg?.sender === m.sender
    && item.chapter === state.chapter && state.day - item.day < m.min_sender_gap_days)) return false;
  if (!hasContact(m.sender)) return false;
  if (m.type === "invitation" && state.flags[`_invited_${m.id}`] && !mintoReturn) return false;
  if (m.exclude_flag && state.flags[m.exclude_flag]) return false;
  // ヒロインの恋愛／友情で稿を分ける（LIME増量。ヌールの友情着地でも交換する）
  if (m.route === "friend" || m.route === "romance") {
    const friend = !!state.flags[`_friend_${m.sender}`] || state.finales?.[m.sender]?.route === "friend";
    if (m.route === "friend" && (!friend || isLover(m.sender))) return false;
    if (m.route === "romance" && friend) return false;
  }
  // みんとの最初の私的な買い出しは、♥3到達だけで正体判明より先行させない。
  if (m.id === "lime_outing_minto_1" && !state.flags._minto_identity_revealed) return false;
  // サメちゃんの♥3の外出（#2025）は、本人から路地裏シネマを紹介された後にだけ届く。
  // 路地裏シネマは柚ヶ谷（地元側）の映画館。東京・ドバイにいる間は誘わない（region は章と組で使う決まりなので、ここで分ける）
  if (m.id === "lime_outing_samechan_1" && (!cinemaDiscovered(state) || awayFromHome(state))) return false;
  // 凛想の♥3の外出（#2025）は問屋街の豆屋。はじめが地元にいる第1・2章だけ届く。
  if (m.id === "lime_outing_rio_1" && !chapterFeatureEnabled(state.chapter || 1, "rioHomeOuting")) return false;
  // ひよりの♥3の外出（#2025）は第1章の昼だけ。tonariでの再会（スミさんのLIME）の後に届き、夜や締めくくりの前提は増やさない。
  if (m.id === "lime_outing_hiyori_1" && !(chapterFeatureEnabled(state.chapter, "hiyoriHomeOuting") && state.flags._hiyori_tonari_return_done)) return false;
  // 神崎・クラウドの♥3の外出（#3097）は、場面が前提にする話（神崎の銭湯の紹介・クラウドの最初の「同士」）を読んだ後、
  // ♥5の締めくくり（呼び方が「兄弟」に変わる・「同士」を「友達」と言い直す）の前にだけ届く。章は LIME の chapter: 2 で絞る。
  if (m.id === "lime_outing_kumicho_1" && !(state.flags._kumicho_sento_introduced && !state.finales?.kumicho)) return false;
  if (m.id === "lime_outing_kuraudo_1" && !(state.flags._ch2_read_ch2_kuraudo_second && !state.finales?.kuraudo)) return false;
  // 洞吹・スティーブ・ヴォルクの♥3の外出（#3097 PR-H）は、この周回で LIME を交換した後（交換の場面の既読。持ち越さない印）、
  // ♥5の締めくくりの前に、東京の昼の空き時間にだけ届く（章と街は LIME の chapter: 3・region: "tokyo"）。日を改めて
  // 届け直さない（important を付けない）ので、東京の14日の空き時間を誘いで塞がない。届かなかった分は大会後の寄り道で読む
  // （ch3-aftermath-progress.js）。受けた約束が体調や予定の重なりで流れた時だけ、次の空きに届け直す（rescheduleInvitation）。
  if (/^lime_outing_(ayatori|steve|volk)_1$/.test(m.id)
    && !(state.flags[`_ch3_read_ch3_${m.sender}_lime`] && !state.finales?.[m.sender] && tokyoNoonOpen())) return false;
  // 洞吹がドバイへ応援に来た保存（SPC22。core/overseas-companion.js の guests）では、東京の煙幕から配信を見る前提の第4章のLIMEは届かない。
  const guests = state.flags?._overseas_companion?.guests;
  if (m.overseas_guest != null && !!(Array.isArray(guests) && guests.includes(m.sender)) !== m.overseas_guest) return false;
  if (m.overseas_guest && state.limeRead.includes(m.id.replace(/_guest$/, ""))) return false;
  if (/^lime_ch4_ayatori_/.test(m.id) && Array.isArray(guests) && guests.includes("ayatori")) return false;
  // スミさんの「ひよりが寄るってよ」（tonariでの再会）。第5章も、東京・ドバイにいる間は届かず、地元へ戻ってから（RMC06）
  if (cond === "hiyori_tonari") return hiyoriEventStatus("tonari_return") === "ready" && !awayFromHome(state);
  if (cond === "story_count") return (state.story[m.sender] || 0) >= (m.trigger_value || 1);
  if (cond === "lime_exchanged") {
    if (m.trigger_end_day != null) return true;
    const day = m.chapter ? chapterDay(state) : state.day;
    return needsResend(m.id) || m.trigger_day <= day && day - m.trigger_day <= 1;
  }
  // スミさんの♥で開く一言（灰・炭・タオルなど）は、店で顔を合わせている前提の話題。東京・ドバイにいる間は届かず、帰ってから届く（LM10）
  if (cond === "affinity_level" && m.sender === "sumi" && m.type === "chat" && awayFromHome(state)) return false;
  if (cond === "affinity_level") return affinityLevel(m.sender) >= (m.trigger_value || 3) && !state.flags[`_invited_${m.id}`];
  if (cond === "flag") return !!state.flags[m.trigger_flag];
  // 章の開始後に届く噂（rumor_kumicho_cigarman など）。章は上で一致を確認済みなので、章内の日数が trigger_day に達したら届く
  if (/^ch\d+_started$/.test(cond || "")) return state.chapter >= Number(cond.slice(2, -8)) && chapterDay(state) >= (m.trigger_day || 1);
  return false;
}

/**
 * 今朝届くメッセージ（1人1話題・基本2通・大事な連絡が重なった朝だけ3通）。
 * 候補を集めてから、朝の塩梅の決まり（lime-pacing.js・LM08〜）で選ぶ:
 * 必ず届く連絡 → 会った後の続き → 日付に結びついた連絡 → ふだんの雑談（間隔に対して長く連絡のない人から）。
 * @param opts.tournamentDay 大会当日の朝か / opts.fixedNight (day) => 夜の固定イベントがあるか
 */
export function morningMessages(opts = {}) {
  syncMintoKnowledge();
  expireInvitations(opts);
  // 最初のLIME（つむぎ・DAY2の夜）より前の朝は何も届かない。スミさんの♥1の一言（「この前の一台」）が初日に繰り上がらないように
  if (!opts.tournamentDay && firstLimeWaiting() && state.day < FIRST_LIME_FALLBACK_DAY) return [];
  const inbox = state.inbox || [];
  const delivered = new Set(inbox.map((i) => i.id));
  // 未読が残っている相手からは重ねて届かない（読むまで溜まっていく一方にしない）
  // 今いっしょにいる人（opts.exclude・第4章のドバイの同行者）からは、恋人のLIMEも物語のLIMEも届かない（#2024）
  // 修羅場が未解決のあいだは、恋人の誰からも届かない（恋人のLIMEは romance.js が止め、物語・お出かけの誘い・雑談はここで止める。
  // 2026-11-11 オーナー「やってしまった感を出せるように」）。一人ずつの話し直しが済めば、元どおり届く
  // 復縁より前の交際の未読だけでは止めない（#5271）。新しいやり取りは復縁後の分から届く
  const blocked = new Set([...(opts.tournamentDay ? [] : inbox.filter((i) => !i.read && !canRetry(i) && !priorRelationLime(i)).map((i) => i.msg.sender)),
    ...(opts.exclude || []), ...(state.flags?._story_shuraba_unresolved ? state.lovers || [] : [])]);
  const cands = [];
  const add = (m, cls, extra = null) => cands.push({ m, cls, ...extra });
  // 交友の締めくくりを私的な約束で受け取る誘い（みんと）。休日の午後か仕事後に決め、断っても日を改めて届く
  for (const template of bondInvites(opts)) {
    if (blocked.has(template.sender) || delivered.has(template.id)) continue;
    const m = scheduledInvitation(template, opts);
    if (m && invitationAvailable(m, opts)) add(m, "must");
  }
  // スミさんのバイト誘い（旧版 N13）。他の相手の誘いと並べ、返事で予定を選べる
  const sumiStory = DB.lime.some((m) => m.sender === "sumi" && m.priority > 0 && eligible(m, opts)
    && invitationAvailable(m, opts));
  const sumi = sumiStory ? null : sumiBaitoInvite(opts);
  if (sumi && !blocked.has("sumi") && !delivered.has(sumi.id)) add(sumi, "work");
  // 東京にいる間の、ムカイさんのシフトの誘い（VOL10）。スミさんの誘いと同じ仕事の連絡。
  const mukai = mukaiBaitoInvite(opts);
  if (mukai && !blocked.has("mukai_master") && !delivered.has(mukai.id)) add(mukai, "work");
  // 物語のLIME。大事な外出の誘いは、通常の雑談より先に届ける。
  const messages = [...DB.lime].sort((a, b) => (Number(importantInvite(b)) + (b.priority || 0)) - (Number(importantInvite(a)) + (a.priority || 0)));
  // 大会の朝は3通までなので、応援は仲の深い相手から届く（同じ深さなら台本順）。
  if (opts.tournamentDay) messages.sort((a, b) => affinityLevel(b.sender) - affinityLevel(a.sender));
  for (const template of messages) {
    if (blocked.has(template.sender) || !eligible(template, opts)) continue;
    const m = scheduledInvitation(template, opts);
    if (!m || !invitationAvailable(m, opts)) continue;
    const previous = inbox.filter((i) => originId(i) === m.id);
    if (previous.length && ((!importantInvite(m) && !needsResend(m.id)) || previous.some((i) => !canRetry(i)))) continue;
    const again = previous.length > 0;
    const id = again ? `${m.id}_retry_c${state.chapter}_d${state.day}` : m.id;
    if (delivered.has(id)) continue;
    // 大会の朝の応援と、日を改めて届く大事な誘いは必ず届く
    add(again ? { ...m, id, origin_id: m.id, important: importantInvite(m) || needsResend(m.id),
      messages: invitationReminderMessages(m, "この前のお誘い また都合が合えば") } : m,
    opts.tournamentDay || again ? "must" : storyPaceClass(m), { expiring: m.trigger_condition === "lime_exchanged" });
  }
  // 物語の約束がある朝はデートを出さず、記念日も約束を伴わない文面にする。
  // 交際前から残った♥3の外出と、栞の仕事用の来店案内はデートのない朝に回す。
  // 未読・同行中・大事な話題がある相手を先に外す。選んだ後に外すと、ほかの人の順番まで止まる。
  const meet = m => m?.type === "invitation" && !isWorkInvite(m);
  const canWait = m => isLover(m.sender) && !m.priority && !m.origin_id
    && (/^outing_/.test(m.accept_event) || m.id === "lime_minto_day4");
  const occupied = cands.some(c => meet(c.m) && !canWait(c.m))
    || inbox.some(i => i.day === state.day && meet(i.msg));
  const exclude = [...blocked, ...cands.filter(c => c.m.priority > 0).map(c => c.m.sender)];
  const lovers = loverMessages({ ...opts, exclude, carryMorning: true, invitations: !occupied && opts.invitations !== false });
  const eligibleLovers = lovers.filter(m => !delivered.has(m.id) && invitationAvailable(m, opts));
  if (eligibleLovers.some(meet)) {
    for (let i = cands.length - 1; i >= 0; i--) if (meet(cands[i].m)) cands.splice(i, 1);
  }
  cands.unshift(...eligibleLovers.map(m => ({ m, cls: m.id.startsWith("_lover_morning_") ? "ambient" : "must" })));
  // ひよりの再会後のたまの誘い。人と会うほかの誘いとは重ねない（exclusive）
  const hiyori = hiyoriInvite(opts);
  if (hiyori && !blocked.has("hiyori") && !delivered.has(hiyori.id) && invitationAvailable(hiyori, opts)) add(hiyori, "ambient", { exclusive: true });
  // 友人になった相手から、たまのLIME（雑談かシーシャのお誘い・HF09）。届かない朝だけ、♥3〜4の知り合いの読むだけの雑談（LM05）。
  // あわせて朝に1通まで（group）。お誘いは、人と会うほかの誘いが今朝届く日・返事待ちの日には重ねず、同じ相手の雑談にする（exclusive）。
  // スミさんの急なバイトの誘いは仕事の連絡なので、重なってもよい（オーナー指定。どちらを受けるかはプレイヤーが選ぶ）
  for (const template of friendMessages(opts)) {
    if (blocked.has(template.sender) || delivered.has(template.id)) continue;
    const m = scheduledInvitation(template, opts); // お誘いは休日の午後か仕事後。合わない日は同じ相手の雑談へ
    if (m && invitationAvailable(m, opts)) add(m, "ambient", { group: "friend", exclusive: m.type === "invitation" });
  }
  for (const m of casualMessages(opts)) {
    if (!blocked.has(m.sender) && !delivered.has(m.id)) add(m, "ambient", { group: "friend", after: "friend" });
  }
  return paceMorning(cands, blocked, inbox);
}

/**
 * 朝の塩梅（lime-pacing.js の決まり）で候補から今朝の分を選ぶ。同じ相手からは1朝1話題。
 * 同じ度合いの候補は、集めた順（恋人 → 物語 → ひより → 友人 → 知り合い）を保つ。
 */
function paceMorning(cands, blocked, inbox) {
  const { softCap, hardCap, backlog, quietDays } = LIME_PACING;
  const history = pacingHistory(inbox);
  const out = [];
  const taken = new Set(blocked);
  const groups = new Set();
  let optional = 0; // 必ず届く連絡のほかに、今朝選んだ通数
  const counted = () => out.filter((m) => !isWorkInvite(m)).length;
  const take = (c) => { out.push(c.m); taken.add(c.m.sender); if (c.group) groups.add(c.group); if (c.cls !== "must" && c.cls !== "work") optional++; };
  // 必ず届く連絡と仕事の連絡
  for (const c of cands) if ((c.cls === "must" || c.cls === "work") && out.length < hardCap && !taken.has(c.m.sender)) take(c);
  // 残りは、待っている度合いの大きい順に、今朝の通数の枠まで
  const meetInvite = (m) => m?.type === "invitation" && !isWorkInvite(m);
  const needsReply = (m) => !isWorkInvite(m) && (m.type === "invitation" || !!m.replies?.length);
  const openInvite = !!state.pendingInvite || inbox.some((i) => !i.done && meetInvite(i.msg));
  const rest = cands.filter((c) => c.cls !== "must" && c.cls !== "work").map((c, order) => {
    const wait = c.cls === "ambient" ? overdue(c.m.sender, history) : 0;
    // 初めての挨拶・一服の誘いは、長く待った雑談と同じ優先度。未読や予定の制限は変えない。
    const firstOrInvite = c.m.friend && (c.m.friendIntro || c.m.type === "invitation");
    return { ...c, order, wait, score: firstOrInvite ? urgency("ambient", Infinity) : urgency(c.cls, wait) };
  }).sort((a, b) => b.score - a.score || a.order - b.order);
  // ふだんの雑談だけに掛かる決まり（間隔・未読のたまり・人と会う誘いの重なり・返事の要る雑談の重なり）
  const ambientOk = (c, ignoreGap) => history.unread < backlog && (c.wait >= 1 || ignoreGap)
    && !(c.exclusive && (openInvite || out.some(meetInvite))) && !(c.m.replies?.length && out.some(needsReply));
  const tryTake = (c, ignoreGap = false) => {
    // 朝は softCap 通まで。連日の受信を避けるため、任意の連絡の枠は前日までの受信と連絡の種類で決める。
    // 章の◯日目の連絡だけは、その日を逃すと届かないので、枠が空いていれば届く
    if (counted() >= softCap || out.length >= hardCap || taken.has(c.m.sender)) return false;
    if (!c.expiring && optional >= dayCap(history, c.cls)) return false;
    if (c.cls === "ambient") {
      if (!ambientOk(c, ignoreGap) || c.group && groups.has(c.group)) return false;
      // 知り合いの雑談は、友人のLIMEが届けられる朝には出さない（友人が先・LM05）
      if (c.after && rest.some((other) => other.group === c.group && !other.after && !taken.has(other.m.sender) && ambientOk(other, ignoreGap))) return false;
    }
    take(c);
    return true;
  };
  for (const c of rest) tryTake(c);
  // 静かな朝が続いたら、間隔を待たずに1通（送る話題がある限り、何も届かない朝を続けない）
  if (!counted() && state.day - history.lastAny >= quietDays) rest.some((c) => c.cls === "ambient" && tryTake(c, true));
  return out;
}

// 再会後のたまの誘い。受信した日を保存するため、読了・辞退・ロードで連投しない。
function hiyoriInvite({ tournamentDay = false, fixedNight = () => false } = {}) {
  if (tournamentDay || fixedNight(state.day) || !chapterFeatureEnabled(state.chapter, "hiyoriDaily") || !hasContact("hiyori")
    || !state.flags._hiyori_tonari_return_done || (state.lovers || []).includes("hiyori")) return null;
  const recent = (state.inbox || []).filter(i => i.msg?.accept_event === "__hiyori_shop__" && i.chapter === state.chapter);
  if (recent.some(i => state.day - i.day < 3) || (state.seed + state.day) % 4 !== 0) return null;
  const open = ["naru", "adam", "minto"].map(spotById).filter(s => s && state.met[s.charId] && !isClosed(s));
  if (!open.length) return null;
  const spot = open[Math.floor(state.day / 4) % open.length];
  const template = DB.limeTemplates.hiyori_shop;
  return { ...template, id: `_hiyori_shop_c${state.chapter}_d${state.day}`, visit_spot: spot.id,
    messages: template.messages.map(text => text.replace("{shop}", spot.label)),
    decline_response: { ...template.decline_response } };
}

/**
 * ムカイさんのシフトの誘い（VOL10・2026-11-02 オーナー「ムカイさんからバイトの誘いもあるようにしたい」）。
 * 東京にいる間だけ（第3章の東京の日常・第5章の東京）。LIMEを交換していて、最後のシフトから3日あいた日に、
 * 一日おきに届く。乗るとそのまま昼の mukai のシフトへ（行動1回・日当に上乗せ）。大会の日・夜の予定がある日は来ない。
 */
function mukaiBaitoInvite({ tournamentDay = false, fixedNight = null } = {}) {
  if (tournamentDay || state.flags?._ch2_region !== "tokyo" || !hasContact("mukai_master")) return null;
  if (!(state.chapter === 5 || state.chapter === 3 && state.flags?._ch3_intro?.routeVersion === 3)) return null;
  const id = `_mukai_baito_inv_d${state.day}`;
  if (state.limeRead.includes(id) || fixedNight?.(state.day)) return null;
  if (state.day - (state.flags._mukai_shift_day || 0) < 3 || (state.day + (state.weatherSeed || 0)) % 2) return null;
  const { reasons, ...template } = DB.limeTemplates.mukai_baito || {};
  if (!template.accept_event) return null;
  return { ...template, id, visit_spot: state.chapter === 5 ? "ch5_tokyo_mukai" : "ch3_tokyo_mukai",
    messages: template.messages.map(text => text === "{reason}" ? reasons[state.day % reasons.length] : text),
    accept_reply: { ...template.accept_reply },
    decline_response: { ...template.decline_response } };
}

/**
 * スミさんからの「急で悪い、昼のシフト入れるか？」。序盤の固定2回（DAY3/8）＋4日以上バイトに出ていない朝。
 * 乗るとそのまま昼から夜までの店番へ（行動2回・給料に上乗せ。TFL62）。各章の大会当日は来ない
 */
function sumiBaitoInvite({ tournamentDay = false, fixedNight = null } = {}) {
  if (tournamentDay || !chapterFeatureEnabled(state.chapter, "hiyoriDaily") || (chapterFeatureEnabled(state.chapter, "sumiStoryShifts") && state.day >= TOURNAMENT_DAY)) return null;
  const id = `_sumi_baito_inv_d${state.day}`;
  if (state.limeRead.includes(id)) return null;
  const fixed = chapterFeatureEnabled(state.chapter, "sumiStoryShifts") && (state.day === 3 || state.day === 8);
  const slacking = state.day >= 5 && state.day - (state.lastBaitoDay || 0) >= 4;
  if (!fixed && !slacking) return null;
  // 急な誘いは、前の依頼から3日以上の間隔を取る。物語の固定の誘いは日付どおりに届ける。
  if (!fixed && (state.inbox || []).some(item => item.msg?.accept_event === "__sumi_baito__"
    && state.day - item.day > 0 && state.day - item.day < 3)) return null;
  // #2088: 夜のtonariに外せない予定がある日は「シフトには入れない」と断るので、サボり気味の催促は出さない（翌日以降に再送）。
  // DAY3・DAY8 の固定の誘いは台本の一部なので残す
  if (!fixed && fixedNight?.(state.day)) return null;
  // 毎回同じ理由にならないよう日付で選ぶ（固定のDAY3とDAY8は別の理由になる）
  const { reasons, repeat_messages: repeatMessages, ...template } = DB.limeTemplates.sumi_baito;
  // 以前にも同じ誘いが届いているなら、前回と同じ文面の再送に見えないよう言い回しを変える
  const resent = repeatMessages && (state.inbox || []).some(i => i.msg?.accept_event === "__sumi_baito__" && i.msg?.id !== id);
  return { ...template, id,
    messages: (resent ? repeatMessages : template.messages).map(text => text === "{reason}" ? reasons[state.day % reasons.length] : text),
    accept_reply: { ...template.accept_reply },
    decline_response: { ...template.decline_response } };
}

// ---------------------------------------------------------------- アカウント（トークの単位）
// みんとと初来店で交換するのは店の『お仕事用』のLIME（表示名は characters.json の lime_name・営業姿の顔）。
// 恋人になった夜に私用のLIMEを渡され、以後は本名の「栞」・私服の顔のアカウントから届く。どちらから届いたかは
// 受信した時点で決め（item.account）、それまでのトークはお仕事用に残す（HF10・HF11）。ほかの相手はアカウント＝ID
const PRIVATE_ACCOUNTS = { minto: { account: "minto_private", face: "oneesan" } };
const accountOwner = (account) => Object.keys(PRIVATE_ACCOUNTS).find((id) => PRIVATE_ACCOUNTS[id].account === account) || account;
/** 相手が今送ってくるアカウント */
const accountFor = (sender) => (PRIVATE_ACCOUNTS[sender] && isLover(sender) ? PRIVATE_ACCOUNTS[sender].account : sender);
/** 受信箱の1件が属するトーク（記録の無い旧セーブの項目は送り主のまま） */
const accountOf = (item) => item.account || item.msg.sender;
/** 受信箱に積む前に、送ってきたアカウントを記録する */
function stampAccount(item) {
  const account = accountFor(item.msg?.sender);
  if (account !== item.msg?.sender) item.account = account;
  return item;
}

/** 本文・履歴・一覧で同じ種別と台帳を使う。壊れた素材参照も代替表示で読める。 */
function messageContent(line) {
  if (typeof line === "string") return { kind: "text", text: line };
  if (!line || typeof line !== "object") return null;
  const kind = ["stamp", "image"].find((key) => key in line);
  if (kind) {
    const asset = DB.manifest?.limeMedia?.[line[kind]];
    return { kind, asset: asset?.kind === kind ? asset : null,
      fallback: kind === "stamp" ? "［スタンプを表示できません］" : "［画像を表示できません］" };
  }
  return typeof line.text === "string" ? { kind: "text", text: line.text } : null;
}
async function drawMessage(ui, line, mine = false, sender = null, animate = true) {
  const content = messageContent(line);
  if (!content) return;
  if (content.kind === "text") return ui.bubble(content.text, mine, sender, animate);
  return ui.media(mine ? { ...content, asset: null } : content, sender, animate);
}
const mediaLines = (item) => [...(item.msg?.messages || []), ...(item.log || [])]
  .filter((line) => ["stamp", "image"].includes(messageContent(line)?.kind));

/** 返事を確定する時点で、受信後に増えた履歴も含めて素材の間隔を判定する。 */
function replyMedia(item, line) {
  if (!line || !Object.hasOwn(line, "stamp") || Object.hasOwn(line, "image") || Object.hasOwn(line, "text")) return null;
  const asset = messageContent(line)?.asset;
  const sender = item.msg?.sender;
  if (!asset || asset.owner !== sender || line.sender && line.sender !== sender
    || !chapterFeatureEnabled(state.chapter, "lineMedia")
    || line.media_chapters && !line.media_chapters.includes(state.chapter)
    || asset.allowed_accounts && !asset.allowed_accounts.includes(accountOf(item))
    || mediaLines(item).length) return null;
  const history = (state.inbox || []).filter((old) => old !== item && accountOwner(accountOf(old)) === sender);
  if (history.some((old) => originId(old) === originId(item) && mediaLines(old).length)
    || history.some((old) => mediaLines(old).length && (!Number.isFinite(old.day)
      || !Number.isFinite(item.day) || Math.abs(item.day - old.day) < 3))) return null;
  // 同じ相手の隣の話題に素材がある場合は、日数にかかわらず連投を避ける。
  const siblings = (state.inbox || []).filter((old) => accountOwner(accountOf(old)) === sender);
  const position = siblings.indexOf(item);
  if (position >= 0 && [siblings[position - 1], siblings[position + 1]].some((old) => old && mediaLines(old).length)) return null;
  return { sender, stamp: line.stamp, ...(line.media_chapters ? { media_chapters: [...line.media_chapters] } : {}) };
}

/** 章の側から1件届ける（第3章の東京の恋人からの訪問の相談など）。受信の整形は朝のLIMEと同じ。 */
export function deliverLimeMessage(m) {
  const item = receiveItem(m);
  state.inbox.push(item);
  return item;
}

// ---------------------------------------------------------------- 最初のLIME（#4823）
// 第1章の最初の一通は、DAY2の最初の自由行動から戻った夜の地図で、つむぎから届く（DAY1の取材で交換した相手）。
// 地図の上の初回案内（limeCoach）がそのまま開かせる。DAY2の夜に地図へ戻らなかった時（休養・通しの店番など）は、
// DAY3以降の朝にほかの連絡より先に届く。本文は data/lime_messages.json の trigger_condition: "first_lime"（朝の配信では選ばない）
const FIRST_LIME_ID = "lime_tsumugi_first";
const FIRST_LIME_FALLBACK_DAY = 3;
const firstLime = () => DB.lime.find((m) => m.id === FIRST_LIME_ID);
/** まだ一通も届いていない第1章か。既に交際中のつむぎから初対面の挨拶を届け直さない。 */
const firstLimeWaiting = () => state.chapter === 1
  && !state.flags._first_lime_sent && !(state.inbox || []).length && !isLover("tsumugi") && !!firstLime();

/** 最初のLIMEを届ける。戻り値=届いた件数（0か1） */
export function deliverFirstLime() {
  const m = firstLime();
  if (!firstLimeWaiting() || !hasContact(m.sender)) return 0;
  state.flags._first_lime_sent = true;
  deliverLimeMessage(m);
  return 1;
}

/**
 * 返事（replies[].action）を選んだ後に一度だけ呼ぶ処理。章の側が名前で登録する。
 * 戻り値の文字列は、返事の後にトークの中へ小さく出す（「約束した：…」など）。
 */
const LIME_REPLY_ACTIONS = new Map();
export const registerLimeReplyAction = (name, run, followup = null) => LIME_REPLY_ACTIONS.set(name, { run, followup });

/** 受信時だけ素材を選別し、DBや過去の受信箱を変更しない。dayは章をまたぐ通算日。 */
function receiveItem(m) {
  const item = stampAccount({ id: m.id, originId: m.origin_id || m.id, day: state.day, chapter: state.chapter,
    msg: { ...m }, read: false, done: false,
    replyState: m.type === "invitation" || m.replies?.length ? "waiting" : "none", log: [] });
  const history = (state.inbox || []).filter((old) => accountOwner(accountOf(old)) === m.sender);
  const previousMedia = history.filter((old) => mediaLines(old).length);
  const repeated = (state.inbox || []).some((old) => originId(old) === originId(item));
  const blocked = repeated || !!mediaLines(history.at(-1) || {}).length
    || previousMedia.some((old) => !Number.isFinite(old.day) || state.day - old.day < 3);
  let count = 0;
  // 届いた時の呼び方を保存する。読み返す時には現在の関係で書き換えない。
  const freeze = (value, sender = m.sender) => {
    const line = addressHajime(value, sender, state, DB.characters);
    return hooks.interpolate ? hooks.interpolate(line) : line;
  };
  item.msg.messages = (m.messages || []).flatMap((line) => {
    const content = messageContent(line);
    if (content && content.kind !== "text") {
      const asset = content.asset;
      if (blocked || count >= 1 || !asset || asset.owner !== m.sender || line.sender && line.sender !== m.sender
        || !chapterFeatureEnabled(state.chapter, "lineMedia")
        || line.media_chapters && !line.media_chapters.includes(state.chapter)
        || asset.allowed_accounts && !asset.allowed_accounts.includes(accountOf(item))) return [];
      count++;
      return [{ ...line, ...(line.media_chapters ? { media_chapters: [...line.media_chapters] } : {}) }];
    }
    return [typeof line === "string" ? freeze(line)
      : typeof line?.text === "string" ? { ...line, text: freeze(line.text, line.sender) } : { ...line }];
  });
  return item;
}

/** LIME の表示名。本人が付けたアカウント名（lime_name）があればそれ（名乗る前は「？？？」のまま）、私用は本名。ほかは私的な場面の呼び名 */
const limeName = (account) => {
  if (account === "???") return "？？？";
  const id = accountOwner(account);
  const c = DB.characters?.[id];
  if (account !== id) return c?.private_name || displayName(id, state);
  return limeAccountName(id, state);
};

function limeFace(account) {
  const id = account && accountOwner(account);
  const known = id && id !== "???" && (state.met[id] || id === "sumi");
  // お仕事用は営業姿、私用は私服の顔（名前 limeName と揃える）
  const url = known ? faceIconUrl(account !== id ? PRIVATE_ACCOUNTS[id].face : id) : null;
  // 仕事用・私用で別のアイコンを使い、面識のないアカウントは頭文字を出す。
  const custom = known ? customLimeIconUrl(account) : null;
  return { known, url, custom };
}

/** 顔ドット絵のアイコン。名乗る前の相手・絵の無い相手は頭文字の丸にする（正体を明かさない） */
function avatar(account, small = false) {
  const cls = `lime-face${small ? ".sm" : ""}`;
  const { known, url, custom } = limeFace(account);
  if (custom) {
    // el() の on〜 は addEventListener で付くので、onerror = null では外れない。
    // 専用アイコンが読めなければ顔の絵へ一度だけ替え、それも読めなければ頭文字の丸にする（読み直しを繰り返さない）。
    return el(`img.${cls}.custom`, { src: custom, alt: "", onerror: (e) => {
      const node = e.currentTarget;
      if (url && node.classList.contains("custom")) { node.classList.remove("custom"); node.src = url; }
      else node.replaceWith(el(`span.${cls}.blank`, { text: [...limeName(account)][0] || "？" }));
    } });
  }
  if (url) return el(`img.${cls}`, { src: url, alt: "" });
  const name = known ? limeName(account) : "？";
  return el(`span.${cls}.blank`, { text: [...name][0] || "？" });
}

const text = (raw) => formatHtml(hooks.interpolate ? hooks.interpolate(String(raw)) : String(raw), { phraseWrap: true });

// ================================================================ 受信箱（オーナー指定: 朝は通知だけ・読みたい時に開く）
// 朝に届いたメッセージは state.inbox に積むだけ。HUD の LIME アイコンに未読件数を出し、
// プレイヤーが好きなときにアプリを開いて、トーク一覧から読みたい相手を選ぶ。
// 誘いは「当日・その時間帯のうち」なら返事ができる（昼の誘い＝昼の行動の前まで／夜の誘い＝夜の行動の前まで）。

/** 未読があるか（HUD の赤丸） */
export const unreadCount = () => (state.inbox || []).filter((i) => !i.read).length;
export const hasUnread = () => unreadCount() > 0;

/** 返事を溜めた重要連絡だけ、元の連絡ごとに一度促す。期限や既読は変更しない。 */
function nudgeWaitingContacts(opts) {
  if (state.phase !== "daily" || opts.tournamentDay) return;
  const histories = new Map();
  for (const item of state.inbox || []) {
    const id = originId(item);
    if (!histories.has(id)) histories.set(id, []);
    histories.get(id).push(item);
  }
  const due = [];
  for (const [id, history] of histories) {
    if (state.flags[`_lime_reply_nudged_${id}`]) continue;
    const latest = history.at(-1);
    const m = latest.msg;
    const source = DB.lime.find((candidate) => candidate.id === id) || m;
    if (!(m.important || source.important) || latest.done || latest.result
      || source.chapter && source.chapter !== state.chapter && !mintoNameInvite(id)
      || history.some((item) => completedStoryInvitation(item, source))) continue;
    // 失効した履歴しかない時や、今日は返事できない誘いでは急かさない。
    if (m.type === "invitation" && inviteState(latest, opts) !== "open") continue;
    if (latest.read && !m.replies?.length && m.type !== "invitation") continue;
    let waitingSince = null;
    for (const item of history) {
      // 明示返信・自動辞退・予約後の失効は、返信を待った期間に含めない。
      if (item.replyState === "replied" || ["accepted", "declined", "conflict_declined"].includes(item.result)
        || item.log?.some((entry) => entry.me)) waitingSince = null;
      else if (waitingSince == null && Number.isFinite(item.day)) waitingSince = item.day;
    }
    if (waitingSince != null && state.day - waitingSince >= LIME_REPLY_NUDGE_DAYS) due.push(id);
  }
  if (!due.length) return;
  for (const id of due) state.flags[`_lime_reply_nudged_${id}`] = true;
  // 複数の誘いも一つの通知にまとめる。返信・承諾・移動はプレイヤーに任せる。
  toast("大事なLIMEが届いている そろそろ確認して返事しよう", { ms: 5000 });
}

/** 今朝のメッセージを受信箱に積む。戻り値=届いた件数 */
export function deliverMorning(opts = {}) {
  // DAY2の夜に届けられなかった最初のLIMEは、DAY3以降の朝の連絡より先に
  const first = !opts.tournamentDay && state.day >= FIRST_LIME_FALLBACK_DAY ? deliverFirstLime() : 0;
  const msgs = morningMessages(opts);
  // {daysLeft} などは届いた日の値で固定する（数日後に読んでも「あと◯日」がずれない）
  for (const m of msgs) {
    if (m.temporary_closed) state.flags[`_temporary_closed_${m.sender}`] = `${state.chapter || 1}:${state.day}`;
    state.inbox.push(receiveItem(m));
  }
  nudgeWaitingContacts(opts);
  return first + msgs.length;
}

let queuedNotices = [];
let noticeObserver = null;
let noticeTimer = null;
const activeNotices = new Map();

const hasActivePushNotice = () => activeNotices.size > 0;

function clearVisibleNotices() {
  for (const [card, pending] of activeNotices) {
    // 地図を離れた時点で表示を中断した未読だけ、戻った後のキューに残す。
    if (pending.items.some(item => !item.read && state.inbox.includes(item))) {
      const queued = queuedNotices.find(n => n.owner === pending.owner && n.chapter === pending.chapter
        && n.day === pending.day && n.sender === pending.sender);
      if (queued) {
        for (const item of pending.items) if (!queued.items.includes(item)) queued.items.push(item);
      } else queuedNotices.unshift(pending);
    }
    card.remove?.();
    activeNotices.delete(card);
  }
}

function mapNoticeReady() {
  if (typeof document === "undefined" || !document.body) return true;
  const { body } = document;
  if (body.dataset?.screen !== "map") return false;
  if (body.classList?.contains("vn-open") || body.classList?.contains("in-vn")) return false;
  if (layers.modal?.classList?.contains("show") || layers.fx?.querySelector?.(".day-card")) return false;
  return Boolean(document.querySelector?.("#screen .map:not(.done):not([data-revealing='true'])"));
}

function disconnectNoticeObserver() {
  noticeObserver?.disconnect();
  noticeObserver = null;
  if (noticeTimer != null) {
    clearTimeout(noticeTimer);
    noticeTimer = null;
  }
}

function flushOrClearNotice() {
  queuedNotices = queuedNotices.filter(n => n.owner === state && n.chapter === state.chapter && n.day === state.day);
  if (!mapNoticeReady()) {
    clearVisibleNotices();
  } else if (!hasActivePushNotice()) {
    while (queuedNotices.length) {
      const pending = queuedNotices.shift();
      const count = pending.items.filter(item => !item.read && state.inbox.includes(item)).length;
      if (count) {
        renderNotice(count, pending);
        break;
      }
    }
  }
  if (!queuedNotices.length && !hasActivePushNotice()) disconnectNoticeObserver();
}

function syncNoticeObserver() {
  if (typeof document === "undefined" || !document.body) return;
  if (!queuedNotices.length && !hasActivePushNotice()) {
    disconnectNoticeObserver();
    return;
  }
  if (!noticeObserver && typeof MutationObserver === "function") {
    noticeObserver = new MutationObserver(() => flushOrClearNotice());
    noticeObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ["class", "data-screen"],
    });
    for (const target of [layers.modal, layers.fx]) {
      if (target && typeof target.nodeType === "number") {
        noticeObserver.observe(target, { childList: true, attributes: true, attributeFilter: ["class"] });
      }
    }
    const screen = document.querySelector?.("#screen");
    if (screen && typeof screen.nodeType === "number") {
      noticeObserver.observe(screen, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "data-revealing"],
      });
    }
  }
  if (noticeTimer == null && typeof setTimeout === "function") {
    noticeTimer = setTimeout(() => {
      noticeTimer = null;
      flushOrClearNotice();
    }, 0);
  }
}

function renderNotice(count, pending) {
  const { sender, onOpen = null } = pending;
  const owner = state;
  const title = `${limeName(sender)}から`;
  const text = count > 1 ? `メッセージが${count}件届いています` : "メッセージが届いています";
  let opened = false;
  const card = el(onOpen ? "button.lime-push" : "div.lime-push", onOpen ? {
    type: "button", dataset: { test: "lime-notice" },
    "aria-label": `${title}${text}。トークを開く`,
    onclick: () => {
      if (opened || state !== owner || !activeNotices.has(card)) return;
      opened = true;
      activeNotices.delete(card);
      card.remove();
      syncNoticeObserver();
      onOpen(sender);
    },
  } : {}, [
    el("div.lp-icon", { "aria-hidden": "true" }, [avatar(sender), el("span.lp-app", { text: "LIME" })]),
    el("div.lp-body", [
      el("div.lp-top", [el("b.lp-sender", { text: title }), el("small.lp-meta", { text: "いま" })]),
      el("div.lp-text", { text }),
    ]),
  ]);
  activeNotices.set(card, pending);
  layers.toasts.append(card);
  SE.phoneReceive();
  syncNoticeObserver();
  requestAnimationFrame(() => card.classList.add("show"));
  setTimeout(() => {
    card.classList.remove("show");
    setTimeout(() => {
      activeNotices.delete(card);
      card.remove();
      syncNoticeObserver();
    }, 500);
  }, 3200);
}

/** 朝の通知（スマホのプッシュ通知風）。マップ画面でのみ表示し、会話や他画面ではマップへ戻るまで待機する */
export function pushNotice(count, { onOpen = null } = {}) {
  if (!count) return;
  // 同じアカウントから続いた分だけ件数をまとめる。
  for (const item of state.inbox.slice(-count).reverse()) {
    if (item.read) continue;
    const sender = accountOf(item);
    let pending = queuedNotices.find(n => n.owner === state && n.day === state.day && n.chapter === state.chapter && n.sender === sender);
    if (!pending) {
      pending = { owner: state, day: state.day, chapter: state.chapter, sender, items: [], onOpen };
      queuedNotices.push(pending);
    }
    if (!pending.items.includes(item)) pending.items.push(item);
  }
  flushOrClearNotice();
  syncNoticeObserver();
}

/**
 * 誘いに今から返事できるか。open=乗れる / expired=時間切れ / busy=別の約束がある
 * （店への誘いは当日の営業時間内なら夜も可。昼限定の外出は昼まで）
 */
function inviteState(item, opts = {}) {
  const m = item.msg;
  const slot = replySlot(m);
  if (!invitationAvailable(m, opts) || state.phase !== "daily" || item.day !== state.day || state.slot > slot) return "expired";
  if (state.pendingInvite) return "busy";
  return "open";
}

/** 通常の店訪問と場所が一致する、有効で返事待ちの誘いのみ対象。 */
export function venueInviteNeedingReply(spotId, opts = {}) {
  if (!spotId) return null;
  return (state.inbox || []).find((item) =>
    item?.msg?.type === "invitation" &&
    visitReminderSpot(item.msg) === spotId &&
    !item.done &&
    !item.result &&
    (!item.read || !item.replyState || item.replyState === "waiting") &&
    inviteState(item, opts) === "open"
  ) || null;
}

/**
 * マップで通常行動を確定する直前に知らせるべき招待。
 * 1. 今向かう場所と会場が一致する招待
 * 2. 別の行動を使うと当日の返信期限が切れる招待
 * 営業後の待ち合わせや外出は「普通に店へ行く」と同一視しない。
 */
export function actionInviteNeedingReply(spotId, opts = {}, ignoredIds = []) {
  const waiting = (state.inbox || []).filter((item) =>
    item?.msg?.type === "invitation" &&
    !item.done && !item.result &&
    (!item.read || !item.replyState || item.replyState === "waiting") &&
    !ignoredIds.includes(item.id) &&
    inviteState(item, opts) === "open"
  );
  const matching = waiting.find((item) => visitReminderSpot(item.msg) === spotId);
  if (matching) return { item: matching, kind: "venue" };
  // 買い物や占いへの入場は時間を使わない。凛想との会話や終日休養は確定時に判定する。
  if (opts.spendsAction === false) return null;
  // みんとの店頭試飲のような「昼・夜どちらでも返信可」は夜が最後の機会。
  const expiring = waiting.find((item) =>
    state.slot + (opts.slotsUsed ?? 1) > (storeInvitationSpot(item.msg) ? 1 : replySlot(item.msg))
  );
  return expiring ? { item: expiring, kind: "deadline" } : null;
}

/**
 * C04: 約束の場面（強制イベント）を始める前に、まだ読んでいない誘いのトークがあれば、その相手を返す。
 * プレイヤーが本文を読まないまま面会の台本が始まる流れを防ぐための導線用。
 * 返事・承諾は変えず（自動で承諾・返信したことにしない）、ロード時の予約復元・旧セーブにも効く。
 * @returns {string|null} 先に開かせるトークのアカウント（送り主）。読む必要がなければ null。
 */
export function invitationReadBeforeMeeting(invite) {
  if (!invite) return null;
  const item = (state.inbox || []).find((i) => i.id === invite.originId || originId(i) === invite.originId);
  if (!item || item.read) return null;
  return accountOf(item) || invite.sender || null;
}

const plain = (raw) => String(hooks.interpolate ? hooks.interpolate(String(raw)) : raw).replace(/\[\/?[a-z]+[^\]]*\]/gi, "").replace(/<[^>]+>/g, "");
function dayLabel(item) {
  const otherChapter = item.chapter != null && item.chapter !== state.chapter;
  if (!otherChapter && item.day === state.day) return "今日";
  if (!otherChapter && item.day === state.day - 1) return "昨日";
  // 出発後も、地元にいた日と現地のDAY1からの日付を区別する。
  const prep = state.flags?.[`_ch${item.chapter}_prep`];
  if (item.day >= prep?.startDay && item.day < prep.startDay + prep.days) {
    return `${otherChapter ? `第${item.chapter}章 ` : ""}出発前${item.day - prep.startDay + 1}日目`;
  }
  // 通算日で保存された履歴は、章をまたいだ後も当時の開始日から数える。
  const start = item.chapter === 2 ? state.flags?._ch2_day1?.startDay
    : item.chapter === 3 ? state.flags?._ch3_intro?.startDay : null;
  const day = start && item.day >= start
    ? chapterDay({ chapter: item.chapter, day: item.day, flags: state.flags }) : item.day;
  return otherChapter ? `第${item.chapter}章 DAY ${day}` : `DAY ${day}`;
}
// 昼が物語で埋まった日に届いた誘いは、地図を開いた時点で返信できない。
function invitationExpiryText(item) {
  const note = missedInvitationNote(item);
  if (!note || item.chapter !== 2 || item.msg.time_slot !== "noon") return note;
  const day = item.day - state.flags?._ch2_day1?.startDay + 1;
  if (day === 8 && state.flags._ch2_read_ch2_naru_lunch) return "この昼はKEMURIYAでの食事と重なり 返信できなかった";
  if (day === 6 && state.flags._ch2_read_ch2_ent_clinic) return "この昼は耳鼻科と重なり 返信できなかった";
  return note;
}
const isPastDay = (item) => {
  if (!item) return false;
  if (item.chapter != null && state.chapter != null && item.chapter !== state.chapter) return item.chapter < state.chapter;
  return Number.isFinite(item.day) && Number.isFinite(state.day) && item.day < state.day;
};
// 個別の進行管理（返信アクションによる独自期限・日程相談）を持たない通常チャットの前日以前未返信を締切る
const hasDailyReply = (m) => m?.type !== "invitation" && !!m?.replies?.length && !m.replies.some(r => r?.action);
const isMissedReply = (item) => hasDailyReply(item?.msg) && isPastDay(item);
const MISSED_REPLY_NOTE = "返しそびれた";
const needsMissedReplyFallback = (item) => !(item.log || []).length && item.replyState === "expired" && isMissedReply(item);
const clockNow = () => (state.phase === "tournament" ? "大会の朝" : state.slot >= 1 ? "夜" : "昼");
const replyAffinity = new WeakMap();
export const limeReplyAffinity = (node) => replyAffinity.get(node);

// 縦のシート用の顔は画像の候補と、読めなかった時の頭文字だけを渡す。
function faceInfo(account) {
  const { known, url, custom } = limeFace(account);
  return { url, custom, initial: known ? [...limeName(account)][0] || "？" : "？" };
}

/** 一覧・トーク・返信の操作。縦専用時は空の .phone-overlay を入口にし、表示に必要な行を直接渡す（#5702）。 */
function phoneShell({ time, title, signal }) {
  const owner = state;
  const overlay = el("div.phone-overlay");
  const sheet = portraitOnly() ? { time, title, rows: [], replies: [], revision: 0 } : null;
  let header, chat, actions;
  if (sheet) overlay.limeSheet = sheet;
  else {
    header = el("div.lime-header");
    chat = el("div.lime-chat");
    actions = el("div.lime-actions");
    overlay.append(el("div.phone", [
      el("div.phone-notch"),
      el("div.phone-status", [el("span", { text: time }), el("span", { text: title }), el("span.phone-batt", { text: "●●●▱" })]),
      header, chat, actions,
    ]));
  }
  layers.modal.replaceChildren(overlay);
  layers.modal.classList.add("show");
  requestAnimationFrame(() => overlay.classList.add("show"));

  // gen: 画面（一覧⇄トーク）を切り替えるたびに進める。古い画面の続き（吹き出し）が新しい画面に混ざらないように
  const ui = { header, chat, actions, open: true, gen: 0, lastSide: null, cancel: null };
  ui.live = (g) => ui.open && ui.gen === g && state === owner && !signal?.aborted;
  // 同じ組み立て中の変更はまとめて通知する。縦の外枠は data-step を見て次のコマで同期する。
  let queued = false;
  const changed = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (ui.open && overlay.isConnected) overlay.dataset.step = String(++sheet.revision);
    });
  };
  const append = row => { sheet.rows.push(row); changed(); };
  const remove = row => {
    const at = sheet.rows.indexOf(row);
    if (at >= 0) { sheet.rows.splice(at, 1); changed(); }
  };

  // 一覧と相手の切替。物語の未読数と連絡先一覧からの戻り先も共通で決める。
  ui.page = ({ listTitle, sender, left, back, contact }) => {
    if (sheet) {
      sheet.header = { listTitle, left, back, contact, ...(listTitle == null ? { face: faceInfo(sender), name: limeName(sender) } : {}) };
      sheet.rows = [];
      sheet.replies = [];
      sheet.hint = null;
      changed();
      return;
    }
    chat.replaceChildren();
    actions.replaceChildren();
    if (listTitle != null) {
      chat.classList.add("list");
      header.replaceChildren(el("span.lime-logo", { text: "LIME" }), el("span.lime-title", { text: listTitle }));
    } else {
      chat.classList.remove("list");
      const name = el("span.lime-name", { text: limeName(sender) });
      if (back) header.replaceChildren(
        el(contact ? "button.lime-back.lime-contact-back" : "button.lime-back", {
          text: "‹", ariaLabel: "トーク一覧へ戻る", dataset: { test: "lime-back" }, onclick: back,
        }), avatar(sender), name);
      else header.replaceChildren(
        el("span.lime-logo", { text: "LIME" }), el("div.lime-peer", [avatar(sender), name]),
        el("span.lime-unread", { text: left ? `未読 ${left}` : "" }));
    }
  };
  ui.contact = ({ account, shortcut, unread, name, preview, day, tag, xp, test, run }) => {
    if (sheet) {
      append({ type: "contact", face: shortcut ? null : faceInfo(account), shortcut: !!shortcut, dot: unread || shortcut?.attention,
        unread, name, preview, day, tag, xp, test, run });
      return;
    }
    const face = shortcut ? el("span.lime-shortcut-icon", { text: shortcut.icon || "☎", "aria-hidden": "true" }) : avatar(account);
    chat.append(el(`button.lime-chat-row${shortcut ? ".lime-shortcut" : unread ? ".unread" : ""}`, { dataset: { test }, onclick: run }, [
      el("div.lcr-face", [face, unread || shortcut?.attention ? el("i.lcr-dot") : null]),
      el("div.lcr-main", [el("div.lcr-name", { text: name }), el("div.lcr-preview", { text: preview })]),
      day || shortcut ? el("div.lcr-side", [
        day ? el("small", { text: day }) : null,
        tag ? el("span.lcr-tag", { text: tag, ...(xp ? {
          title: "日常の雑談では好感度の代わりに経験値が入る 獲得量には章の倍率が掛かる", dataset: { test: "lime-chat-exp" },
        } : {}) }) : null,
      ]) : null,
    ]));
  };
  ui.tip = (value, test) => {
    if (sheet) append({ type: test ? "tip" : "empty", text: value, test });
    else chat.append(el(test ? "p.lime-tip" : "p.lime-empty", { text: value, ...(test ? { dataset: { test } } : {}) }));
  };
  ui.setReplies = (replies, hint = null) => {
    if (sheet) {
      sheet.replies = replies;
      sheet.hint = hint;
      changed();
      return;
    }
    const buttons = replies.map(r => {
      const dataset = { test: r.test };
      if (r.options) return el("select.lime-reply", { "aria-label": r.label, dataset,
        onchange: event => r.run(event.target.value) }, [
        el("option", { text: r.label, value: "", disabled: true, selected: true }),
        ...r.options.map(option => el("option", { text: option.label, value: option.id })),
      ]);
      return el(`button.lime-reply${r.ghost ? ".ghost" : ""}${r.disabled ? ".disabled" : ""}${r.wrap ? ".multiline" : ""}`, {
        text: r.label, disabled: r.disabled || null, dataset, onclick: r.run,
      });
    });
    actions.replaceChildren(...[hint ? el("div.lime-hint", { text: hint }) : null, ...buttons].filter(Boolean));
    return buttons;
  };
  // 履歴の一括描画中はスクロールを保留し、最後に1回だけ実行する。縦のスクロールはシートで行う。
  let scrollHold = 0;
  let scrollPending = false;
  ui.scroll = () => {
    if (scrollHold) { scrollPending = true; return; }
    if (!sheet) chat.scrollTop = chat.scrollHeight;
  };
  ui.withDeferredScroll = (draw) => {
    scrollHold++;
    try { return draw(); }
    finally {
      scrollHold--;
      if (!scrollHold && scrollPending) {
        scrollPending = false;
        ui.scroll();
      }
    }
  };
  /** 吹き出し。animate=false は履歴（既読）をまとめて描くとき */
  ui.bubble = async (raw, mine = false, sender = null, animate = true, reward = null) => {
    const g = ui.gen;
    if (!ui.live(g)) return;
    const side = mine ? "me" : "peer";
    const withFace = !mine && ui.lastSide !== "peer";
    const face = sheet && withFace ? faceInfo(sender) : null;
    const icon = () => mine ? null : withFace ? avatar(sender, true) : el("span.lime-face.sm.gap");
    if (!mine && animate) {
      // 相手が打っている気配（…）を一瞬見せてから吹き出しにする
      const typing = sheet ? { type: "typing", face }
        : el("div.lime-row.peer.typing", [icon(), el("div.lime-bubble", [el("i"), el("i"), el("i")])]);
      if (sheet) append(typing);
      else chat.append(typing);
      ui.scroll();
      await sleep(300);
      if (sheet) remove(typing);
      else typing.remove();
      if (!ui.live(g)) return;
    }
    if (sheet) append({ type: "bubble", html: text(raw), face, side, animate });
    else {
      const b = el("div.lime-bubble");
      b.innerHTML = text(raw);
      chat.append(el(`div.lime-row.${side}${animate ? "" : ".past"}`, [icon(), b]));
    }
    if (reward) {
      const marker = sheet ? { type: "affinity", remove: () => remove(marker) } : el("div.lime-affinity-reply", { hidden: true });
      const { url } = limeFace(sender);
      replyAffinity.set(marker, {
        ...reward, name: limeName(sender), face: url, live: () => ui.live(g) && (sheet ? overlay.isConnected : marker.isConnected),
      });
      if (sheet) append(marker);
      else chat.append(marker);
    }
    ui.lastSide = side;
    ui.scroll();
    if (animate) { (mine ? SE.phoneSend : SE.phoneReceive)(); await sleep(mine ? 260 : 380); }
  };
  /** 素材は先に枠を置く。履歴は読込を待たず、初読だけ最大3秒待つ。 */
  ui.media = async (content, sender, animate) => {
    const g = ui.gen;
    const session = state;
    const live = () => ui.live(g) && state === session && (sheet ? overlay.isConnected : row.isConnected);
    const withFace = ui.lastSide !== "peer";
    const box = sheet ? null : el(`div.lime-media.lime-${content.kind}`);
    const row = sheet ? { type: "media", face: withFace ? faceInfo(sender) : null, content, animate }
      : el(`div.lime-row.peer${animate ? "" : ".past"}`, [withFace ? avatar(sender, true) : el("span.lime-face.sm.gap"), box]);
    if (sheet) append(row);
    else chat.append(row);
    ui.lastSide = "peer";
    if (animate) SE.phoneReceive();
    const asset = content.asset;
    const fallback = () => {
      if (sheet) {
        const at = sheet.rows.indexOf(row);
        if (at >= 0) { sheet.rows[at] = { ...row, image: null }; changed(); }
      } else {
        box.classList.add("lime-media-fallback");
        box.replaceChildren(el("span", { text: content.fallback }));
      }
    };
    if (!asset) { fallback(); ui.scroll(); return; }
    // 縦でも読み込みを待った画像そのものを出す。
    const image = el("img", sheet ? { alt: "", draggable: "false", decoding: "async" } : { alt: asset.alt, width: asset.width, height: asset.height });
    if (sheet) row.image = image;
    else {
      box.style.aspectRatio = `${asset.width} / ${asset.height}`;
      box.append(image);
    }
    // 本文の終端は、添付の高さを確保してから合わせる。
    ui.scroll();
    // 縦画面ではスタンプが最大で画面幅の約7割になる。通信量を抑える設定では標準画像を使う。
    const density = sheet && !globalThis.navigator?.connection?.saveData ? globalThis.devicePixelRatio : 1;
    const large = density > 2 ? asset.src3x : density > 1 ? asset.src2x : null;
    await new Promise((resolve) => {
      let settled = false;
      let retryTimer;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        clearTimeout(retryTimer);
        image.onload = image.onerror = null;
        if (live() && !ok) fallback();
        resolve();
      };
      const timer = setTimeout(() => finish(false), 3000);
      image.onload = () => finish(true);
      const standard = () => {
        clearTimeout(retryTimer);
        image.onerror = () => finish(false);
        image.src = asset.src;
      };
      if (large) {
        // 元の3秒の制限内で標準画像の読み込み時間を残す。
        retryTimer = setTimeout(standard, 1500);
        image.onerror = standard;
        image.src = large;
      } else standard();
      if (!animate) resolve(); // 履歴同士の読込待機を積まない
    });
  };
  ui.note = (t, cls = "") => {
    if (sheet) append({ type: "note", text: t, day: cls === ".day" });
    else chat.append(el(`div.lime-note${cls}`, { text: t }));
    ui.lastSide = null;
    ui.scroll();
  };
  /** 返信の選択肢。戻る・閉じるで抜けたら null */
  ui.choose = (options, hint = null) => new Promise((resolve) => {
    ui.cancel = () => resolve(null);
    const cancel = ui.cancel;
    const buttons = ui.setReplies(options.map((o, i) => ({
      label: o.label || o.text, disabled: o.disabled, wrap: o.wrap, test: `reply-${i}`,
      run: () => {
        if (ui.cancel !== cancel) return;
        SE.select(); ui.setReplies([]); ui.cancel = null; resolve(o);
      },
    })), hint);
    if (sheet) return;
    // 通常返信は1行（GUI22）。最小の字でも入らない幅（狭いスマホ・書体の差）では、切らずに2行にする。
    buttons.forEach((b, i) => {
      if (options[i].wrap) return;
      fitOneLine(b, 14);
      if (b.scrollWidth > b.clientWidth + 1) b.classList.add("multiline");
    });
    // 返信欄と吹き出しの折り直しを先に済ませ、縮んだ表示範囲で末尾を表示する。
    const scrollReplyEnd = () => {
      wrapPhrases(actions);
      wrapPhrases(chat);
      ui.scroll();
    };
    scrollReplyEnd();
    if (document.fonts?.status === "loading") {
      const gen = ui.gen, bottom = chat.scrollTop;
      // 書体の到着で返信が折り返され、本文の表示範囲が縮む。履歴を上に読んでいる人の位置は保つ。
      document.fonts.ready.then(() => {
        if (ui.live(gen) && actions.contains(buttons[0]) && chat.scrollTop >= bottom - 1) scrollReplyEnd();
      });
    }
  });
  ui.close = async () => {
    ui.open = false;
    ui.cancel?.();
    overlay.classList.remove("show");
    await sleep(300);
    // LIMEからの誘いは閉じる間に次の行動へ進む。新しい注文画面などは消さない。
    if (overlay.parentNode === layers.modal) {
      layers.modal.classList.remove("show");
      overlay.remove();
    }
  };
  return ui;
}

const MAX_HEART_CHAT_EXP = 5;
const isMaxHeartChat = m => m.type === "chat" && (m.casual || m.friend) && !m.lover && !isLover(m.sender)
  && growthEnabled() && affinityLevel(m.sender) === AFFINITY_RANK_PTS.length - 1;

function maxHeartChatRewardDue(item, replied) {
  const origin = originId(item);
  return item.id === origin && !state.inbox.some(other => other !== item && originId(other) === origin
    && (replied ? other.replyState === "replied" : other.read));
}

function pendingMaxHeartChat(item) {
  const m = item.msg;
  if (item.done || !isMaxHeartChat(m)) return false;
  if (!m.replies?.length) return !item.read && m.sender !== "sumi" && maxHeartChatRewardDue(item, false);
  return !isMissedReply(item) && m.replies.some(r => !r.action && (r.affinity ?? 1) > 0) && maxHeartChatRewardDue(item, true);
}

/** 好感度がすでにMAXなら、日常の雑談の好感度を少量のEXPに置き換える。 */
function settleMaxAffinityChat(item, replied = false) {
  const m = item.msg;
  if (!isMaxHeartChat(m)) return false;
  // 既読・返信済みの同じ話題があっても、再案内や再表示ではEXPを入れない。
  if (maxHeartChatRewardDue(item, replied)) {
    gainExp(MAX_HEART_CHAT_EXP, { key: "lime_chat", silent: true });
  }
  return true;
}

/** 読み終えたときの報酬（返信の無い連絡で好感度が少し上がる） */
function readReward(item) {
  const m = item.msg;
  if (m.type !== "rumor" && m.type !== "invitation" && !(m.replies && m.replies.length) && m.sender !== "???" && m.sender !== "sumi") {
    if (settleMaxAffinityChat(item)) return;
    const lover = isLover(m.sender);
    // 返事を読むだけにした報告は、指定された好感度に返信と同じ倍率を掛ける。
    if (!lover && Number.isFinite(m.read_affinity)) {
      gainAffinity(m.sender, m.read_affinity, { source: "lime", remote: true });
      return;
    }
    // 恋人の読むだけの連絡（朝のひとこと）は、私的なやりとりとして絆に積もる（LM01: 返事1点ぶん）
    bond.private = lover;
    try {
      gainAffinity(m.sender, lover ? 3 : 2, { source: "lime", remote: true });
    } finally {
      bond.private = false;
    }
  }
}

/** 事前案内と自動辞退で、同じ返事待ちの誘いを対象にする。 */
const conflictingInvites = (acceptedItem, opts = {}) => (state.inbox || []).filter((other) =>
  other !== acceptedItem && !other.done && other.msg?.type === "invitation" && inviteState(other, opts) !== "expired");

/** 一方の約束を承諾したら、その日に競合する誘いには先の約束を理由に返事を残す */
function declineConflictingInvites(acceptedItem, opts = {}) {
  for (const other of conflictingInvites(acceptedItem, opts)) {
    const m = other.msg;
    const source = DB.lime.find((message) => message.id === originId(other)) || m;
    const text = POLITE.has(m.sender) ? "すみません 先に別の約束があって……" : "ごめん 先に別の約束をしてしまった";
    other.done = true;
    other.result = "conflict_declined";
    other.replyState = "replied";
    other.needsResend = importantInvite(source);
    // 相手の文面をまだ読んでいなければ未読のまま。返信と理由は後からトークで確認できる。
    (other.log ||= []).push({ me: true, text });
    const response = invitationDeclineResponse(other, source);
    if (response?.text) other.log.push({ me: false, text: response.text });
    other.log.push({ note: other.needsResend
      ? "先にした約束と重なったため 今回は断った また都合の合う日に誘ってくれるそうだ"
      : "先にした約束と重なったため 今回は断った" });
    if (!other.needsResend) state.flags[`_invited_${originId(other)}`] = true;
  }
}

/**
 * 1件ぶんのやりとり（未読なら吹き出しを流す→返信・誘いの返事）。
 * 返信を選ぶ前に戻る/閉じるで抜けたら、次に開いたときに選択から再開
 */
async function runItem(item, ui, accepted, { forced = false, onRead = null, instant = false, tutorial = false } = {}) {
  const session = state;
  const m = item.msg;
  const g = ui.gen;
  const alive = () => ui.live(g) && state === session;
  const from = accountOf(item);
  if (!item.read) {
    for (const msg of m.messages || []) {
      // { me: true, text } は、はじめが先に送っていた一通（LIMEの誤爆・daily/petit-shuraba.js）。自分の吹き出しで出す
      // instant（開いた時点で既に届いていた過去分）は、打ち込み演出を挟まず履歴と同じ出方で一括表示する
      await drawMessage(ui, msg, msg?.me === true, from, !instant);
      if (!alive()) break;
    }
    if (!alive()) return; // 読み終える前に戻ったら、既読・報酬を付けない
    if (m.id === "lime_naru_day5") ui.note(NARU_PHOTO_NOTE);
    if (m.id?.startsWith("_lover_morning_") && !m.replies?.length) ui.note("朝のひとことは読むだけ 返信の操作は不要");
    if (!item.read && !(m.replies?.length) && m.type !== "invitation" && m.type !== "rumor" && isLover(m.sender)) {
      await prepareLoveAffinity([m.sender]);
      if (!alive()) return;
    }
    if (!item.read) {
      item.read = true;
      if (!state.limeRead.includes(m.id)) state.limeRead.push(m.id);
      syncMintoKnowledge();
      readReward(item);
      if (item.replyState === "waiting") onRead?.();
    }
  }
  if (!alive()) return;
  if (item.done) {
    const missed = invitationExpiryText(item);
    if (missed) { ui.note(missed); return; }
    if (needsMissedReplyFallback(item)) { ui.note(MISSED_REPLY_NOTE); return; }
    for (const entry of item.log || []) {
      if (entry.note) ui.note(historyNote(item, entry.note));
      else await drawMessage(ui, entry, entry.me, from, false);
    }
    return;
  }

  if (m.type === "invitation" && m.accept_event) {
    const st = forced ? "open" : inviteState(item, ui.inviteOptions);
    if (st === "expired") {
      item.done = true;
      item.result = "expired";
      item.replyState = "expired";
      const note = invitationExpiryText(item);
      item.log.push({ note });
      ui.note(note);
      return;
    }
    const polite = POLITE.has(m.sender);
    const fare = invitationTravelFare(m.accept_event, state);
    const cost = invitationCost(m.accept_event) + fare;
    const slots = invitationSlots(m.accept_event);
    const affordable = spendableMoney(state) >= cost;
    const go = m.accept_text || (polite ? "行きます！" : "行く！");
    const no = st === "busy"
      ? polite ? "すみません 先に別の約束があって……" : "ごめん 先に別の約束をしてしまった"
      : polite ? "すみません 今日は難しいです……" : "ごめん 今日は難しい";
    const hintKey = m.accept_event === "__mukai_baito__" ? "_hint_mukai_baito" : m.hint ? "_hint_sumi_baito" : "_hint_invite";
    const first = !state.flags[hintKey];
    const night = replySlot(m) === 1;
    const deadline = storeInvitationSpot(m) ? "夜の行動の前まで（店の営業日だけ）" : night ? "夜の行動の前まで" : "昼の行動の前まで";
    const conflicts = !forced && st === "open" ? conflictingInvites(item, ui.inviteOptions).length : 0;
    // 絆の深い相手（恋人・締めくくりを読んだ相手）からの誘いは、乗った時に入る経験が多い（LM11）
    const bondNote = bondInvitation(m.accept_event, m.sender) ? "絆の深い相手からの誘いは 入る経験が多い" : "";
    const date = m.lover && /^date_/.test(m.accept_event);
    const anniversary = date && originId(item).startsWith("_lover_anniv_");
    const firstHint = m.accept_event === "__sumi_baito__" && !forced && m.hint
      ? `${m.hint} 返事は今日の${deadline}` : m.hint;
    const hint = !forced && date ? `返事は今日の${deadline} ${anniversary ? "今日は記念日 都合が悪ければ別の日にしよう" : "断り続けるとすれ違いに 「別の日にしよう」なら安心"}`
      : st === "busy" ? null : first ? firstHint || `誘いに乗ると行動を${slots}回使う 返事は今日の${deadline}` : `${bondNote}返事は今日の${deadline}`;
    const returnFare = m.accept_event === "__sumi_baito__" && st === "open" ? state.money - spendableMoney(state) : 0;
    const travelNote = returnFare > 0 ? `受けると電車でtonariへ（帰りの切符代${yen(returnFare)}） ` : "";
    const pick = await ui.choose(
      [
        st === "busy"
          ? { label: "（今日はもう別の約束がある）", disabled: true }
          : { label: `${go}（行動${slots}回${cost ? `・${yen(cost)}${fare ? (cost > fare ? "（往復運賃込み）" : "（往復の電車代）") : "必要"}${affordable ? "" : "・所持金不足"}` : date || /^friend_/.test(m.accept_event) ? "・無料" : ""}）`, text: go, go: true, disabled: !affordable, wrap: !!cost },
        { text: no, go: false },
        ...(!forced ? [{ text: "あとで返事する（トーク一覧へ）", later: true }] : []),
        ...(date && !forced ? [{ text: "別の日にしよう", postpone: true }] : []),
      ],
      conflicts ? `${travelNote}${hint} 承諾すると ほかの誘い${conflicts}件は自動で断る` : travelNote ? travelNote + hint : hint,
    );
    if (!pick || !alive() || state !== session || item.done) return; // 返事をせずに抜けた（期限内ならまた返事できる）
    if (pick.later) { item.replyState = "waiting"; return "deferred"; }
    // 送信演出中に戻る・別トーク・SAVE/LOADしても、返信と予約を一度だけ確定する。
    // 承諾は面会完了ではない。移動・行動消費は従来どおりLIMEを閉じた後。
    if (pick.go && !forced && inviteState(item, ui.inviteOptions) !== "open") return;
    state.flags[hintKey] = true;
    item.log.push({ me: true, text: pick.text });
    const responseMedia = pick.go ? replyMedia(item, m.accept_reply) : null;
    if (responseMedia) item.log.push({ me: false, ...responseMedia });
    state.flags[`_invited_${originId(item)}`] = true;
    item.done = true;
    item.replyState = "replied";
    if (pick.go) {
      item.result = "accepted";
      const inv = { event: m.accept_event, sender: m.sender, slot: night ? 1 : 0,
        day: state.day, originId: originId(item), afterClose: !!m.after_close, temporaryClosed: !!m.temporary_closed };
      if (!forced) inv.awaitingLimeClose = true;
      if (m.visit_spot) inv.visitSpot = m.visit_spot;
      accepted.push(inv);
      if (!forced) {
        state.pendingInvite = inv;
        declineConflictingInvites(item, ui.inviteOptions);
      }
      const t = m.accept_event === "__sumi_baito__" ? INVITE_NOTE.TONARI_SHIFT
        : m.accept_event === "__mukai_baito__" ? "このあと mukai で店番ゲームを始める"
        : m.temporary_closed ? "臨時休暇の午後に会う約束ができた"
        : m.after_close ? INVITE_NOTE.AFTER_CLOSE
        : m.closed_on != null ? "定休日の午後に会う約束ができた"
        : night ? "今夜の約束ができた" : forced ? "このあと向かうことにした" : INVITE_NOTE.DEPART_ON_CLOSE;
      item.log.push({ note: t });
      await ui.bubble(pick.text, true);
      if (alive() && responseMedia) await drawMessage(ui, responseMedia, false, from);
      if (alive() && state === session) ui.note(t);
    } else if (pick.postpone) {
      // 予定は作らず、履歴の日付から再提案する。明示した延期は辞退・期限切れに数えない。
      item.result = "postponed";
      item.strain = true;
      const response = DB.lover?.postponeLines?.[m.sender] || "うん また誘うね";
      const note = "最短で2日後から 予定が合う日にまた誘ってくれる";
      item.log.push({ me: false, text: response }, { note });
      await ui.bubble(pick.text, true);
      if (alive() && state === session) await ui.bubble(response, false, from);
      if (alive() && state === session) ui.note(note);
    } else {
      item.result = "declined";
      if (m.retry_on_decline) {
        item.needsResend = true;
        delete state.flags[`_invited_${originId(item)}`];
      }
      const response = invitationDeclineResponse(item);
      if (response) item.log.push({ me: false, text: response.text });
      await ui.bubble(pick.text, true);
      if (alive() && state === session && response) await ui.bubble(response.text, false, from);
    }
    return;
  }
  if (m.replies && m.replies.length) {
    const expireMissedReply = () => {
      item.done = true;
      item.replyState = "expired";
      item.log ||= [];
      if (!item.log.some((entry) => entry.note === MISSED_REPLY_NOTE)) item.log.push({ note: MISSED_REPLY_NOTE });
      ui.note(MISSED_REPLY_NOTE);
    };
    if (!forced && isMissedReply(item)) {
      expireMissedReply();
      return;
    }
    // 一覧を閉じたり、先に誘いを読んだりしても、初めて雑談に返せる時まで案内を残す。
    if (tutorial && !forced && !state.flags._lime_opened && m.type === "chat" && hasDailyReply(m)) {
      ui.tip("雑談の返事は 届いた日のうちに", "lime-tutorial-thread");
      state.flags._lime_opened = true;
    }
    const hint = m.id === "lime_ageha_ch2_badday"
      ? "雑談なので予約は入りません 会うなら柚ヶ谷のMELTY PUFFへ"
      : m.id === "lime_samechan_opening"
      ? "雑談なので予約は入りません 会うなら地元のSHISHARKへ" : null;
    const r = await ui.choose(m.replies, hint);
    if (!r || !alive() || state !== session || item.done) return;
    const action = LIME_REPLY_ACTIONS.get(r.action);
    let detail = null;
    if (action?.followup) {
      detail = await ui.choose(action.followup.options, action.followup.hint);
      if (!detail || !alive() || state !== session || item.done) return;
    }
    // 雑談は選んだ返事に応じて1〜2点。0点・約束などの返事・恋人の絆は従来どおり。
    const points = Number.isFinite(r.affinity) ? Math.max(0, Math.min(2, r.affinity)) : 1;
    if (points > 0 && isLover(m.sender)) {
      await prepareLoveAffinity([m.sender]);
      if (!alive() || item.done) return;
    }
    if (!forced && isMissedReply(item)) {
      expireMissedReply();
      return;
    }
    // 返信は演出を待つ前に一度だけ確定。戻る/再入室では確定済みの履歴を表示する。
    item.done = true;
    item.replyState = "replied";
    item.log.push({ me: true, text: r.text });
    // 返事で決まること（約束など）は、返事を確定した時に一度だけ。
    const actionNote = action?.run(item, r, detail) || null;
    if (actionNote) item.log.push({ note: actionNote });
    const responseMedia = replyMedia(item, r.response_media);
    if (responseMedia) item.log.push({ me: false, ...responseMedia });
    if (r.response) item.log.push({ me: false, text: r.response });
    let reward = null;
    if (!(points > 0 && !r.action && settleMaxAffinityChat(item, true))) {
      const vertical = document.documentElement?.dataset.vt === "on";
      bond.private = isLover(m.sender); // 恋人とのやりとりは絆として積もる
      try {
        gainAffinity(m.sender, points * (isLover(m.sender) ? 3 : 1), {
          source: "lime",
          // 確定した返信だけに添える。履歴には保存せず、再表示では通知しない。
          onGain: (_delta, gain) => {
            if (vertical && gain) reward = gain;
            else ui.note(bond.private ? "♡ 心の距離が近づいた" : "♡ 仲が少し深まった");
          },
        });
      } finally {
        bond.private = false;
      }
    }
    // 以降は表示のみ。古い画面/セーブの待機処理を新しい画面へ持ち越さない。
    await ui.bubble(r.text, true, from, true, reward);
    if (!alive() || state !== session) return;
    if (responseMedia) await drawMessage(ui, responseMedia, false, from);
    if (!alive() || state !== session) return;
    if (r.response) await ui.bubble(r.response, false, from);
    if (actionNote && alive() && state === session) ui.note(actionNote);
    return;
  }
  item.done = true;
  item.replyState = m.replies?.length ? "replied" : "none";
}

const NARU_PHOTO_NOTE = "このトークに添付写真はありません 確認操作は不要です";

/** 既読ぶんを履歴として一気に描く（日付の区切りつき） */
function drawHistory(items, ui) {
  // 同期的に描き切るため途中経過は描画されない。スクロールは最後の1回だけにまとめる。
  const draw = () => {
    let lastItem = null;
    for (const it of items) {
      if (!lastItem || it.day !== lastItem.day || it.chapter !== lastItem.chapter) { ui.note(dayLabel(it), ".day"); lastItem = it; }
      if (!it.read) continue;
      for (const msg of it.msg.messages || []) drawMessage(ui, msg, msg?.me === true, accountOf(it), false);
      if (it.msg.id === "lime_naru_day5") ui.note(NARU_PHOTO_NOTE);
      if (!it.done) continue;
      const missed = invitationExpiryText(it);
      if (missed) { ui.note(missed); continue; }
      if (needsMissedReplyFallback(it)) { ui.note(MISSED_REPLY_NOTE); continue; }
      for (const l of it.log || []) {
        if (l.note) ui.note(historyNote(it, l.note));
        else drawMessage(ui, l, l.me, accountOf(it), false);
      }
    }
  };
  if (typeof ui.withDeferredScroll === "function") ui.withDeferredScroll(draw);
  else draw();
}

/**
 * LIME アプリを開く（トーク一覧 → 相手を選んで読む）。閉じるまで待つ。
 * 戻り値: この間に乗った誘い [{event, sender, slot}]（state.pendingInvite にも入る）
 * @param opts.tutorial 地図から初めて雑談に返せる時に返信期限を案内する
 * @param opts.sender   最初に開くトーク（アカウント。みんとの私用は "minto_private"）
 * @param shortcuts 章が足す入口の行（トーク一覧の一番上）。[{ id, label, sub?, tag?, attention?, icon?, run }]。
 *   押すとスマホを閉じてから run() を呼ぶ（例: 第3章の東京の「地元との連絡」）。
 * @param contactView 章の連絡先一覧。訪問の履歴と章の操作だけを表示し、受信箱の未読・招待には触れない。
 * @param story 物語の節目。今回届けた受信箱の項目だけを、その場面の時刻と見出しで読む。
 *   sequential を指定すると、受信した順に1件ずつ表示し、最後のトークからスマホを閉じる。
 *   signal で章の終了時にスマホを閉じる。
 */
export async function openLime({ tutorial = false, sender = null, fixedNight = () => false, beforeClose = null,
  shortcuts = [], contactView = null, story = null } = {}) {
  const signal = story?.signal ?? contactView?.signal;
  if (!contactView && !story) {
    // HUD・案内の穴・プッシュ通知のどこから開いても、地図の上の初回案内を片付ける。
    layers.fx.querySelectorAll(".lime-coach").forEach((coach) => coach.remove());
    coachView = null;
    state.flags._lime_tut = 1;
    expireInvitations({ fixedNight });
  }
  const owner = state;
  const accepted = [];
  const inbox = () => story?.items ?? state.inbox;
  const thread = account => inbox().filter(item => accountOf(item) === account);
  // 開いた時点で既に届いていた分は「過去分」: トークを開いたら、リアルタイム受信のように
  // 時差で1件ずつ流さず、開いた瞬間にまとめて出す（オーナー指摘 2026-12-13）。
  // 開いた後に届く分と、場面の中で届く物語分（story）は従来どおり1件ずつ流す。
  const backlog = story ? null : new Set(inbox());
  const title = story?.title ?? (story?.sequential && state.phase === "tournament" ? "大会当日" : `DAY ${chapterDay(state)}`);
  const ui = phoneShell({ time: story?.time ?? clockNow(), title, signal });
  ui.inviteOptions = { fixedNight };
  let resolveClose;
  const closed = new Promise((r) => { resolveClose = r; });
  let chosenShortcut = null;

  let guide = contactView?.guide;
  const active = () => ui.open && state === owner && !signal?.aborted;

  const showInboxRows = () => {
    const senders = [];
    for (const it of [...inbox()].reverse()) if (!senders.includes(accountOf(it))) senders.push(accountOf(it));
    for (const shortcut of shortcuts) ui.contact({
      shortcut, name: shortcut.label, preview: shortcut.sub || "", tag: shortcut.tag, test: `lime-shortcut-${shortcut.id}`,
      run: () => { SE.click(); chosenShortcut = shortcut; resolveClose(); },
    });
    if (state.chapter === 3 && state.day === state.flags?._ch3_intro?.startDay + 1
      && state.flags._lime_contact_mashiro && state.flags._lime_contact_mukai_master) {
      ui.tip("ましろとムカイさんは友だちに追加済み トークは連絡が届くと表示されます", "lime-mukai-friends");
    }
    if (!senders.length) {
      // トークが0件でも交換済みの人数は出す（#5878）。数え方は交換演出（motions/lime.js の earlierFriends）と同じ:
      // 連絡先＋交換フラグの重複なし、私用のみんとは別アカウントで1人分。
      const friends = new Set(state.contacts || []);
      for (const [flag, on] of Object.entries(state.flags || {})) {
        const m = on && /^_lime_contact_(.+)$/.exec(flag);
        if (m) friends.add(m[1]);
      }
      const count = friends.size + (state.flags?._lime_exchange_shown_minto_private ? 1 : 0);
      if (count) {
        ui.tip(`友だち${count}人｜まだトークはありません`, "lime-empty-friends");
        ui.tip("友だちはMENU → 人間関係で確認できます", "lime-empty-guide");
      } else ui.tip("まだトークはない");
    }
    if (senders.some(sender => thread(sender).some(pendingMaxHeartChat))) {
      ui.tip("♥5・経験値の雑談は 読むか返信すると好感度の代わりに経験値が入ります 返信を選べる時は好感度が上がる返事が対象です", "lime-exp-guide");
    }
    for (const sender of senders) {
      const items = thread(sender);
      const last = items.at(-1);
      const unread = items.some((i) => !i.read);
      const openInv = items.some((i) => i.msg.type === "invitation" && !i.done && inviteState(i, ui.inviteOptions) !== "expired");
      const xpChat = items.some(pendingMaxHeartChat);
      const lastContent = [...(last.msg.messages || []), ...(last.read ? last.log || [] : [])]
        .map(messageContent).filter(Boolean).at(-1);
      // 吹き出しのない通話履歴も、トークを開いた時と同じ記録を見せる。
      const note = !lastContent && last.read && last.log?.at(-1)?.note;
      const preview = lastContent?.kind === "text" ? plain(lastContent.text)
        : lastContent?.asset?.preview || lastContent?.fallback || (note ? historyNote(last, note) : "");
      ui.contact({
        account: sender, unread, name: limeName(sender), preview, day: dayLabel(last), xp: !openInv && xpChat,
        tag: openInv ? "誘い" : xpChat ? "♥5・経験値" : last.msg.type === "chat" ? "雑談" : null,
        test: `lime-chat-${sender === "???" ? "unknown" : sender}`, run: () => { SE.click(); showThread(sender); },
      });
    }
  };

  const showList = () => {
    if (!active()) return;
    ui.gen++;
    ui.cancel?.();
    ui.cancel = null;
    ui.lastSide = null;
    ui.page({ listTitle: contactView?.title ?? "トーク" });
    if (contactView) {
      if (guide) {
        ui.tip(guide, "lime-contact-guide");
        guide = "";
      }
      const contacts = contactView.contacts();
      for (const id of contacts) {
        const account = accountFor(id);
        ui.contact({ account, name: limeName(account), preview: contactView.preview?.(id) ?? contactView.summary(id),
          test: `lime-contact-${id}`, run: () => showThread(id) });
      }
      if (!contacts.length) ui.tip(contactView.empty);
    } else showInboxRows();
    ui.setReplies([{ label: "スマホを閉じる", ghost: true, test: "phone-close",
      run: () => { if (!contactView) SE.cancel(); resolveClose(); } }]);
  };

  const showThread = async (id, index = null) => {
    if (!active() || (contactView && !contactView.contacts().includes(id))) return;
    const item = index === null ? null : story.items[index];
    const sender = item ? accountOf(item) : contactView ? accountFor(id) : id;
    ui.gen++;
    const g = ui.gen;
    ui.lastSide = null;
    ui.page({ sender, contact: !!contactView, left: item ? story.items.length - index - 1 : 0,
      back: item ? null : () => { if (!contactView) SE.cancel(); showList(); } });
    const items = item ? [item] : thread(sender);
    const backButton = { label: "‹ トーク一覧へ", ghost: true, test: "phone-next",
      run: () => { if (!contactView) SE.click(); showList(); } };
    if (contactView) {
      drawHistory(items.filter(contactView.history || (item => item.msg?.tokyoVisit)), ui);
      ui.note(contactView.summary(id));
      const selectAction = actionId => {
        if (!active() || !contactView.contacts().includes(id)) return;
        contactView.onAction(id, actionId);
        showThread(id);
      };
      const controls = contactView.actions(id).map(action => ({
        test: `lime-travel-${action.id}`, label: action.label, options: action.options,
        run: action.options ? selectAction : () => selectAction(action.id),
      }));
      ui.setReplies([...controls, backButton]);
      return;
    }
    const status = !item && storyThreadStatus(sender, state);
    if (status) ui.tip(status, "lime-story-contact");
    // 既読ぶんは履歴としてすぐ出す。未読も、開いた時点で届いていた過去分は一括表示し、
    // 開いた後に届いた分だけを順に流す（返事待ちの操作はどちらも従来どおり）
    const history = items.filter(it => it.read);
    if (!item) drawHistory(history, ui);
    // 物語の履歴より前の未読を後から開いたとき、新しい返事と区別する。
    const lastRead = items.indexOf(history.at(-1));
    let previous = history.at(-1);
    for (const [i, it] of items.entries()) {
      if (!ui.live(g)) return;
      if (it.read && it.done) continue;
      if (!item && !it.read) {
        if (!previous || it.day !== previous.day || it.chapter !== previous.chapter) {
          ui.note(i < lastRead ? `${dayLabel(it)}（過去の未読）` : dayLabel(it), ".day");
        }
        previous = it;
      }
      const result = await runItem(it, ui, accepted, { tutorial, forced: !!story, onRead: story?.onRead, instant: !!backlog?.has(it) });
      if (active() && it.done) story?.onRead?.();
      if (result === "deferred" && ui.live(g)) { showList(); return; }
    }
    if (!ui.live(g)) return;
    const label = story && items.at(-1)?.msg.close_label;
    if (item || label) {
      const next = item && story.items[index + 1];
      ui.setReplies([{
        label: label || (next ? "次のトーク ▶" : "スマホを閉じる"), ghost: true, wrap: !!label, test: "phone-next",
        run: () => {
          if (!active() || !ui.live(g)) return;
          SE.click();
          if (next) showThread(null, index + 1);
          else resolveClose();
        },
      }]);
      ui.scroll();
    } else ui.setReplies([backButton]);
  };

  signal?.addEventListener("abort", resolveClose, { once: true });
  if (signal?.aborted) resolveClose();
  else if (story?.sequential && story.items.length) void sleep(420).then(() => showThread(null, 0));
  else if (sender && (contactView ? contactView.contacts().includes(sender) : thread(sender).length)) showThread(sender);
  else showList();
  await closed;
  signal?.removeEventListener("abort", resolveClose);
  // 準備が失敗した場合もスマホの操作ロックを残さない。
  try {
    if (!contactView && state === owner) {
      if (!story && state.pendingInvite) delete state.pendingInvite.awaitingLimeClose;
      await beforeClose?.();
    }
  } finally { await ui.close(); }
  // 入口の行を選んだ: スマホを閉じてから、その画面へ。
  if (chosenShortcut && state === owner) await chosenShortcut.run();
  return accepted;
}

// ================================================================ 初回チュートリアル

/**
 * はじめて LIME が届いたとき、マップの上でアイコンを照らして開かせる（オーナー指定）。
 * 照らしたアイコンか案内を押すと onOpen（＝ふつうに LIME を開く処理）へ。
 */
// 縦だけの時の初回案内（#5702）。横の案内（.lime-coach）を作らず、縦の外枠がこの中身から描く
let coachView = null;
// core/portrait-mode.js の portraitOnly と同じ判定（このファイルの import を増やすと、読み込みを差し替える node の検査が全部止まるため）
const portraitOnly = () => typeof document !== "undefined" && document.documentElement?.dataset?.vtOnly === "on";
const COACH_TITLE = "LIMEにメッセージが届いた！";
const COACH_LINES = ["この案内かLIMEボタンをタップして 街の人から届いたトークを読もう"];

/** 縦だけの時の初回案内（出ていなければ null）。{ title, lines, open } */
export const limeCoachView = () => coachView?.owner === state ? coachView : null;

export function limeCoach(onOpen) {
  if (state.flags._lime_tut || !hasUnread()) return false;
  if (portraitOnly()) {
    state.flags._lime_tut = 1;
    const view = coachView = { owner: state, title: COACH_TITLE, lines: COACH_LINES, open: () => {
      if (coachView !== view || state !== view.owner) return;
      coachView = null;
      SE.select(); onOpen();
    } };
    SE.phoneReceive();
    return true;
  }
  const icon = document.querySelector(".hud-lime");
  const stage = document.getElementById("stage");
  if (!icon || !stage) return false;
  state.flags._lime_tut = 1;
  const k = stage.getBoundingClientRect().width / stage.offsetWidth || 1;
  const sr = stage.getBoundingClientRect();
  const ir = icon.getBoundingClientRect();
  const x = (ir.left - sr.left) / k;
  const y = (ir.top - sr.top) / k;
  const w = ir.width / k;
  const h = ir.height / k;
  const owner = state;
  let opened = false;
  const open = () => {
    if (opened || state !== owner || !coach.isConnected) return;
    opened = true;
    SE.select(); coach.remove(); onOpen();
  };
  const coach = el("div.lime-coach", [
    el("button.lc-hole", {
      type: "button", "aria-label": "LIMEを開く",
      style: { left: `${x - 8}px`, top: `${y - 8}px`, width: `${w + 16}px`, height: `${h + 16}px` },
      dataset: { test: "coach-lime" },
      onclick: open,
    }),
    el("button.lc-bubble", { type: "button", "aria-label": "案内からLIMEを開く", dataset: { test: "coach-lime-bubble" },
      onclick: open, style: { right: `${Math.max(16, stage.offsetWidth - x - w - 4)}px`, top: `${y + h + 22}px` } }, [
      el("b", { text: COACH_TITLE }),
      ...COACH_LINES.map((text) => el("span", { text })),
    ]),
  ]);
  layers.fx.append(coach);
  SE.phoneReceive();
  return true;
}
