// 東京の既存章カードから呼ぶ、遠距離LIME・旅程・行動枠のアダプタ。
// 恋人の訪問相談に加え、連絡先のあるあげは（恋人でなくても）と東京滞在中に数通やり取りできる（#1988）。
// 恋人LIME（朝のひとこと・記念日など）は lover-entry.js 経由で第1・2章と同じ処理を使う（#2024）。
import { DB, displayName } from "../core/data.js";
import { state, save } from "../core/state.js";
import { gainAffinity } from "../core/stats.js";
import { visitContacts, tokyoVisitState, playerRegion, characterRegion, syncTokyoVisits,
  proposeTokyoVisit, bookTokyoVisit, tokyoVisitDates, markTokyoVisitDate } from "../core/tokyo-visits.js";
import { openLime, deliverLimeMessage, registerLimeReplyAction } from "../daily/phone.js";
import { TOKYO_EVE_WINDOW, tokyoFreeTimes, tokyoTime } from "../core/tokyo-clock.js";
import { readDialogues } from "../core/chapter-data.js";
import { pendingLoverLime, readLoverLime } from "./lover-entry.js";
import { chapterThreeStoryContacts } from "./ch3-story-lime.js";

let definitions = null;
export async function loadTokyoSocial() {
  if (definitions) return definitions;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch("../data/tokyo_visits.json", { cache: "no-cache", signal: controller.signal });
    if (!response.ok) throw new Error(`tokyo_visits: HTTP ${response.status}`);
    const data = await response.json();
    if (data.version !== 1 || !Number.isInteger(data.leadDays) || data.leadDays < 1
      || !Number.isInteger(data.stayDays) || data.stayDays < 2 || !data.characters) throw new Error("東京訪問の定義が不正です");
    const ids = Object.entries(data.characters).filter(([, character]) => character.dateMinChapter === 3)
      .flatMap(([id]) => [`ch3_visit_${id}_meetup`, `ch3_visit_${id}_date`]);
    const dialogues = await readDialogues("ch3_visits", ids);
    for (const id of ids) DB.dialogues[id] = dialogues[id];
    definitions = data;
    return definitions;
  } finally { clearTimeout(timer); }
}

// chat は日替わりの候補列（時間帯を名指さない文面）。旧定義の文字列もそのまま受ける。
const dailyLine = text => Array.isArray(text) ? text[state.day % text.length] : text;

function logMessage(id, key, mine, peer) {
  const messageId = `_tokyo_${id}_${key}`;
  if (state.inbox.some(item => item.id === messageId)) return;
  const log = [...(mine ? [{ me: true, text: mine }] : []), { me: false, text: peer }];
  state.inbox.push({ id: messageId, day: state.day, account: id === "minto" ? "minto_private" : id,
    read: true, done: true, log, msg: { id: messageId, sender: id, type: "chat", lover: (state.lovers || []).includes(id), tokyoVisit: true, messages: [] } });
  if (!state.limeRead.includes(messageId)) state.limeRead.push(messageId);
}

export function syncTokyoSocial() {
  const visits = syncTokyoVisits(state);
  if (!definitions) return;
  for (const plan of visits.plans) {
    const character = definitions.characters[plan.characterId];
    if (!character || !visitContacts(state, definitions).includes(plan.characterId)) continue;
    if (["arrived", "staying"].includes(plan.status)) logMessage(plan.characterId, `${plan.id}_arrived`, null, character.arrived);
    if (plan.status === "returned") logMessage(plan.characterId, `${plan.id}_returned`, null,
      plan.returnReason === "player_home" ? character.homeChat : character.returned);
  }
}

/** あげはの連絡先と、本筋で実際に連絡した相手も、恋人の一覧の後に並べる。 */
export function tokyoLimeContacts(value, definitions) {
  const lovers = visitContacts(value, definitions);
  const extra = ["ageha"].filter(id => definitions.characters[id] && !lovers.includes(id)
    && value.chapter === 3 && (value.contacts || []).includes(id));
  return [...new Set([...lovers, ...extra, ...chapterThreeStoryContacts(value)])];
}

/** 訪問の定義に無い東京在住の恋人（ましろ）。連絡先を交換していれば、恋人LIMEを読むためだけに一覧の最後へ並べる（#2024）。 */
export function residentLoverContacts(value, definitions) {
  return (value.lovers || []).filter(id => !definitions.characters[id]
    && ((value.contacts || []).includes(id) || !!value.flags?.[`_lime_contact_${id}`]));
}

/** 東京滞在中に順に届く、その人からの数通（tokyo_visits.json の tokyoStory）。既読は inbox の記録だけで判定する。 */
export function pendingTokyoStory(value, id, character) {
  if (playerRegion(value) !== "tokyo") return null;
  const logged = key => (value.inbox || []).some(item => item.id === `_tokyo_${id}_${key}`);
  return (character?.tokyoStory || []).find(entry => !logged(`story_${entry.key}`)) || null;
}

const dayLabel = day => `DAY ${day - state.flags._ch3_intro.startDay + 1}`;
const timeLabel = time => `${dayLabel(time.day)} ${time.slot ? "夜" : "昼"}`;
const latestPlan = id => [...tokyoVisitState(state).plans].reverse().find(plan => plan.characterId === id);
const wishDateLabel = date => date.id === TOKYO_EVE_WINDOW ? `大会前夜（${timeLabel(date)}）` : timeLabel(date);

function markedVisit(id) {
  const wish = state.tokyoVisits?.wish;
  if (!wish || wish.characterId !== id || !definitions || playerRegion(state) !== "tokyo" || !state.flags?._ch3_intro) return null;
  const window = tokyoFreeTimes(state).find(entry => entry.id === wish.dateId);
  if (!window) return null;
  const available = tokyoVisitDates(state, definitions, id).find(entry => entry.date.id === wish.dateId);
  return { date: tokyoTime(state, window), consultDay: available?.consultDay };
}

export function tokyoVisitReminder() {
  const id = state.tokyoVisits?.wish?.characterId;
  const mark = id && markedVisit(id);
  return mark?.consultDay === state.day
    ? `${displayName(id, state, { context: "private" })}と${wishDateLabel(mark.date)}に会うなら、今日LIMEの「地元との連絡」へ。`
    : "";
}

const tripLabel = trip => `${timeLabel(trip.meetup)}に東京駅で合流、${timeLabel(trip.date)}に散歩。${dayLabel(trip.returnDay)}に帰郷。`;

// ---- 恋人のほうから届く「東京へ行ってもいい？」（MPI09・オーナー「連絡はあっちからくるように」） ----------
// 東京にいる間、地元の恋人から訪問の相談が LIME で届き、返事で約束が決まる。こちらから誘う画面（地元との連絡）も残す。
const PROPOSAL_FROM_DAY = 3;   // 東京DAY3の朝から
const PROPOSAL_GAP_DAYS = 3;   // 前の相談・訪問の帰郷から3日あける（いっぺんに何人も来ない）
const PROPOSAL_FLAG = "_ch3_tokyo_proposal_day";
const proposalId = (id, proposal) => `tokyo-proposal:${id}:${proposal.arrivalDay}`;

/** 朝に1件まで、地元の恋人から訪問の相談を届ける。戻り値=届いた件数（朝の通知に足す）。 */
export function deliverTokyoVisitProposals() {
  if (!definitions || state.chapter !== 3 || playerRegion(state) !== "tokyo" || !state.flags._ch3_intro) return 0;
  const tokyoDay = state.day - state.flags._ch3_intro.startDay + 1;
  if (tokyoDay < PROPOSAL_FROM_DAY) return 0;
  const visits = syncTokyoVisits(state);
  if (visits.plans.some(plan => plan.status !== "returned")) return 0;
  const lastReturn = Math.max(-Infinity, ...visits.plans.map(plan => plan.returnDay));
  const lastProposal = Number.isFinite(state.flags[PROPOSAL_FLAG]) ? state.flags[PROPOSAL_FLAG] : -Infinity;
  if (state.day - Math.max(lastReturn, lastProposal) < PROPOSAL_GAP_DAYS) return 0;
  const waiting = id => (state.inbox || []).some(item => item.msg?.tokyoProposal && item.msg.sender === id && !item.done);
  const candidates = visitContacts(state, definitions).filter(id => !visits.offers[id] && !waiting(id));
  if (!candidates.length) return 0;
  const id = candidates[state.day % candidates.length];
  const proposal = proposeTokyoVisit(state, definitions, id);
  if (!proposal) return 0;
  visits.offers[id] = proposal;
  state.flags[PROPOSAL_FLAG] = state.day;
  const character = definitions.characters[id];
  deliverLimeMessage({ id: proposalId(id, proposal), sender: id, type: "chat", lover: true, tokyoVisit: true, tokyoProposal: true,
    messages: [{ text: character.offer }, { text: `（${tripLabel(proposal)}）` }],
    replies: [
      { text: "その日に会おう", action: "tokyo_visit_book", affinity: 1 },
      { text: "今回はやめておく", action: "tokyo_visit_decline", affinity: 0 },
    ] });
  return 1;
}

registerLimeReplyAction("tokyo_visit_book", item => {
  const id = item.msg.sender, proposal = tokyoVisitState(state).offers[id];
  if (definitions && proposal && bookTokyoVisit(state, definitions, proposal)) return `約束した：${tripLabel(proposal)}`;
  // 返事が遅れて相談の日程が組めなくなっていたら、今から組める日で約束する（無ければ見送り）。
  const fresh = definitions && proposeTokyoVisit(state, definitions, id);
  if (fresh && bookTokyoVisit(state, definitions, fresh)) {
    delete tokyoVisitState(state).offers[id];
    return `日程を組み直して約束した：${tripLabel(fresh)}`;
  }
  delete tokyoVisitState(state).offers[id];
  return "予定が合わず、今回は会えなかった。また相談しよう。";
});
registerLimeReplyAction("tokyo_visit_decline", item => {
  // 断っても関係は変わらない。少しあけてから、また相談が届く。
  delete tokyoVisitState(state).offers[item.msg.sender];
  return "今回は見送った。また都合が合えば相談しよう。";
});

export async function openTokyoLime({ signal = null } = {}) {
  const owner = state;
  await loadTokyoSocial();
  if (state !== owner || signal?.aborted) return;
  syncTokyoSocial();
  // 恋人からの新しいLIMEは、そのトークの「新しいLIMEを読む」で一覧を閉じ、既存の端末で読んでから一覧へ戻る（#2024）。
  const closer = new AbortController();
  const forward = () => closer.abort();
  signal?.addEventListener("abort", forward, { once: true });
  let loverRead = null;
  const contacts = () => [...tokyoLimeContacts(state, definitions), ...residentLoverContacts(state, definitions)];
  const notes = {};
  let choosingDate = null;
  const contactSummary = id => {
    if (notes[id]) return notes[id];
    const character = definitions.characters[id];
    if (!character) return chapterThreeStoryContacts(state).includes(id)
      ? "東京で交わした連絡の記録。" : "同じ東京にいる恋人。";
    if (!(state.lovers || []).includes(id)) return playerRegion(state) === "home" ? character.homeSummary || "地元へ戻った。" : character.summary || "地元からの連絡。";
    const offer = state.tokyoVisits.offers[id];
    if (offer) return `${offer.held ? "保留中の訪問" : "訪問の相談"}：${tripLabel(offer)}`;
    const plan = latestPlan(id);
    if (plan && plan.status !== "returned") return `${plan.met ? "合流済み。" : plan.status === "arrived" ? "東京駅に到着。" : "予約済み。"}${tripLabel(plan)}${plan.dateDone ? " 散歩を終えた。" : ""}`;
    if (playerRegion(state) === "home") return "地元へ戻った。次に会える日を、また相談しよう。";
    return `${plan ? "訪問を終えて帰郷済み。" : "地元からの連絡。"}離れていても、二人の関係は続いている。`;
  };
  const summary = id => {
    const mark = markedVisit(id);
    if (!mark) return contactSummary(id);
    const when = mark.consultDay === undefined ? "今の予定では相談できない。"
      : mark.consultDay === state.day ? "今日、日程を相談できる。" : `${dayLabel(mark.consultDay)}にLIMEで相談しよう。`;
    return `${contactSummary(id)}　会いたい日：${wishDateLabel(mark.date)}。${when}`;
  };
  const actions = id => {
    const dates = tokyoVisitDates(state, definitions, id);
    const mark = markedVisit(id);
    if (choosingDate === id) return [
      { id: "dates", label: "会いたい日を選ぶ", options: dates.map(({ date, consultDay }) => ({
        id: `mark-${date.id}`, label: `${wishDateLabel(date)} ／ ${dayLabel(consultDay)}に相談`,
      })) },
      { id: "dates-back", label: "戻る" },
    ];
    const planner = [];
    if (dates.length) planner.push({ id: "wish", label: mark ? "会いたい日を変更" : "会いたい日から選ぶ" });
    if (mark) planner.push({ id: "unmark", label: "日付の印を外す" });
    const offer = state.tokyoVisits.offers[id];
    const wishDue = mark?.consultDay === state.day;
    const consult = { id: "offer", label: wishDue ? "印を付けた日程で相談する" : offer?.held ? "保留中の訪問を相談" : "デートに誘う" };
    if (offer && !offer.held) return [
      ...(wishDue && offer.date.id !== mark.date.id ? [consult] : []),
      { id: "book", label: "この日程で約束する" },
      { id: "hold", label: "今は保留する" }, ...planner,
    ];
    // 現在地の印（flags._ch2_region）は帰郷の後も東京のまま、日常ループの無い旧版の東京では地元のままなので、
    // 地元にいるかは playerRegion で渡す（離れている間は地元前提の文面を送ってこない・#2024）
    const lover = pendingLoverLime({ senders: [id], home: playerRegion(state) === "home" }).length ? [{ id: "lover", label: "新しいLIMEを読む" }] : [];
    if (!definitions.characters[id]) return lover;
    const options = [...lover, { id: "chat", label: "話しかける" }];
    const plan = latestPlan(id);
    if (playerRegion(state) === "tokyo" && (!plan || plan.status === "returned")
      && state.chapter >= definitions.characters[id].dateMinChapter) options.push(consult);
    return [...options, ...planner];
  };
  const guide = playerRegion(state) === "tokyo" && !state.flags._ch3_lime_contact_guide
    ? "届いた話はトークで読める。地元の恋人と会う相談は☎「地元との連絡」から。雑談は1人1日1回、時間は使わない。" : "";
  if (guide) state.flags._ch3_lime_contact_guide = true;
  save();
  const onAction = (id, action) => {
    if (action === "lover") {
      loverRead = id;
      closer.abort();
      return;
    }
    if (!definitions.characters[id]) return;
    syncTokyoSocial();
    delete notes[id];
    const character = definitions.characters[id];
    choosingDate = action === "wish" ? id : null;
    if (action.startsWith("mark-")) markTokyoVisitDate(state, definitions, id, action.slice(5));
    if (action === "unmark" && state.tokyoVisits.wish?.characterId === id) delete state.tokyoVisits.wish;
    if (action === "chat") {
      const key = `${state.chapter}:${state.day}`;
      if (state.tokyoVisits.chats[id] !== key) {
        const story = pendingTokyoStory(state, id, character);
        if (story) {
          // 東京滞在中の数通（#1988）。一通ずつ一度だけで、雑談のLIMEと同じく少し仲良くなる。
          logMessage(id, `story_${story.key}`, story.me, story.text);
          gainAffinity(id, 1, { source: "lime" });
        } else {
          const local = characterRegion(state, definitions, id) === playerRegion(state);
          logMessage(id, `chat_${key}`, "今、少し話せる？", playerRegion(state) === "home" ? character.homeChat : local ? character.localChat : dailyLine(character.chat));
        }
        state.tokyoVisits.chats[id] = key;
      } else notes[id] = "今日のやり取りはトークに残っている。また落ち着いた時に話そう。";
    }
    if (action === "offer") {
      const proposal = proposeTokyoVisit(state, definitions, id);
      if (proposal) {
        state.tokyoVisits.offers[id] = proposal;
        logMessage(id, `offer_${proposal.arrivalDay}`, "東京で会える日を相談したい。", character.offer);
      } else notes[id] = "今の予定では、移動・合流・散歩の時間を確保できない。また都合の合う時に相談しよう。";
    }
    if (action === "book") {
      const proposal = state.tokyoVisits.offers[id];
      if (bookTokyoVisit(state, definitions, proposal)) logMessage(id, `book_${proposal.arrivalDay}`, "その日程で会おう。", tripLabel(proposal));
      else {
        delete state.tokyoVisits.offers[id];
        notes[id] = "予定が変わったため、もう一度空いている日を相談しよう。関係は変わらない。";
      }
    }
    if (action === "hold") {
      // 取り消しても次回の相談を失効させず、旧pendingInviteや好感度を触らない。
      state.tokyoVisits.offers[id].held = true;
      notes[id] = "訪問は保留にした。次に都合が合う時、ここからまた相談できる。";
    }
    save();
  };
  try {
    await openLime({ contactView: {
      contacts, summary, actions, onAction, signal: closer.signal, title: "地元との連絡", guide,
      empty: "連絡先を交換した恋人や地元の友人がいると、ここから連絡できます。",
    } });
  } finally { signal?.removeEventListener("abort", forward); }
  if (!loverRead || state !== owner || signal?.aborted) return;
  await readLoverLime({ senders: [loverRead], home: playerRegion(state) === "home" });
  if (state === owner && !signal?.aborted) await openTokyoLime({ signal });
}

