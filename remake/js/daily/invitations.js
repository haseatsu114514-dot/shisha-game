import { CITY_TRAIN_FARE } from "../core/travel-budget.js";

// LIMEで示した参加費を、約束の場面を読み終えてから支払う。
export const STORE_INVITE_COST = 3000;
const STORE_EVENTS = new Set(["interaction_naru_night_01", "interaction_minto_noon_01", "outing_ageha_1", "outing_tsumugi_1"]);
export function shishaInvitation(event) {
  // 初デートは既存のLv1の場面だけ。通常のシーシャ店デートの代金は掛けない。
  if (/^date_first_/.test(event)) return false;
  return STORE_EVENTS.has(event) || event === "__hiyori_shop__" || /^date_/.test(event)
    || /^friend_/.test(event) && !["friend_sumi", "friend_rio"].includes(event);
}
export function invitationCost(event) {
  if (event === "ch1_minto_fifth") return 800;
  return shishaInvitation(event) ? STORE_INVITE_COST : 0;
}
/** 柚ヶ谷の映画と一服の約束。橙須から出る時は帰りの切符代も確保する。 */
export const invitationTravelFare = (event, value) =>
  (event === "outing_samechan_1" || /^friend_(kumicho|kuraudo|ageha)$/.test(event))
    && (value?.flags?._ch2_region || "home") === "home" ? CITY_TRAIN_FARE * 2 : 0;
export const invitationGrowth = (event) => event === "__sumi_baito__" || event === "__mukai_baito__" ? { points: 1 } : { budget: 1, points: 2 };
export const invitationSlots = (event) => event === "__sumi_baito__" ? 2 : 1;

// 店内の試飲だけは当日の夜にも向かえる。昼限定の外出・定休日の私的な約束は延長しない。
export const storeInvitationSpot = (message) => message?.accept_event === "interaction_minto_noon_01"
  && !message.private_schedule && !message.after_close && !message.temporary_closed ? "minto" : null;

/** 同じ試飲台本の時間描写だけを実際の来店時刻に合わせる。DBの正本は変更しない。 */
export function storeInvitationDialogue(dialogue, slot) {
  if (!dialogue || slot !== 1) return dialogue;
  return { ...dialogue, lines: (dialogue.lines || []).map(line => line.text?.startsWith("昼下がりのPEPPERMINT")
    ? { ...line, text: line.text.replace("昼下がりのPEPPERMINT", "夜のPEPPERMINT") } : line) };
}

/**
 * 通常の訪問先と誘いの会場が同じ場合だけ、移動前のLIME思い出し対象にする。
 * private_schedule/after_close は普段の店訪問とは別の約束なので除く。
 * 新規イベントでは本文から場所を推測せず reminder_spot を明示する。
 */
export function visitReminderSpot(message) {
  if (!message || message.type !== "invitation" || message.private_schedule || message.after_close) return null;
  if (message.accept_event === "__sumi_baito__" || message.accept_event === "hiyori_tonari_return") return "tonari";
  if (message.accept_event === "__hiyori_shop__" || message.accept_event === "__mukai_baito__") return message.visit_spot || null;
  return storeInvitationSpot(message) || message.reminder_spot || null;
}

/** 本文や話者から推測せず、既存の店/リマインダー指定で会場を決める。 */
export function invitationVisitSpot(invite, source) {
  if (invite.event === "outing_samechan_1") return "rojiura_cinema";
  if (invite.event === "__hiyori_shop__" || invite.event === "__mukai_baito__") return invite.visitSpot || null;
  if (invite.event === "__sumi_baito__" || invite.event === "hiyori_tonari_return") return "tonari";
  return visitReminderSpot(source || { type: "invitation", accept_event: invite.event });
}

export const immediateInvitation = (invite, save) => !!invite && !invite.afterClose
  && (invite.day ?? save.day) === save.day && invite.slot === save.slot;

// 明示した再案内の本文を使う。本文が無ければ従来どおり、指定のある台本だけ書き出しを差し替える。
export function invitationReminderMessages(message, fallback) {
  const { messages = [], reminder_messages, reminder_replaces_opening } = message;
  if (reminder_messages?.length) return reminder_messages;
  const opening = message.reminder_text || fallback;
  return opening ? [opening, ...messages.slice(reminder_replaces_opening ? 1 : 0)] : messages;
}

// 再案内へ戻した予約（旧セーブ救済を含む）と、実際に送った返信の履歴は隠さない。
export const missedInvitationNote = item => item.msg?.type === "invitation"
  && item.result === "expired" && !item.needsResend && !item.log?.some((entry) => entry.me) ? "返信するタイミングを逃した" : null;

