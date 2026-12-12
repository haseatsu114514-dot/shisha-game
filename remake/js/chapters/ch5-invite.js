// 第5章のLIMEから、今日会える友人・恋人を誘う。約束を作るところまで。
// 再開、移動、代金、読了順、行動の消費は相手からの誘いと同じ日常ループに任せる。
import { state, save } from "../core/state.js";
import { DB } from "../core/data.js";
import { spendableMoney } from "../core/travel-budget.js";
import { yen } from "../core/util.js";
import { friendInvite } from "../daily/bonds.js";
import { hasContact } from "../daily/spots.js";
import { isLover, manualDateInvite } from "../daily/romance.js";
import { invitationCost, invitationTravelFare } from "../daily/invitations.js";
import { openLime, scheduledInvitation, deliverLimeMessage } from "../daily/phone.js";

const when = m => m.time_slot === "noon" ? "今日の午後" : m.after_close ? "仕事のあと" : "今夜";
const cost = m => invitationCost(m.accept_event) + invitationTravelFare(m.accept_event, state);
const place = m => m.lover ? (m.accept_event.startsWith("date_first_") ? "初デート" : "デート")
  : DB.friends.friends[m.sender].place;
const dayBusy = () => {
  if (state.pendingInvite) return "今日はもう約束がある。また今度にしよう。";
  if (state.inbox.some(i => i.day === state.day && i.msg?.type === "invitation" && i.result === "accepted" && i.completed))
    return "今日はもう会った。次の約束は明日から。";
  if (state.inbox.some(i => !i.done && i.day === state.day && i.msg?.type === "invitation"))
    return "先に、届いている誘いに返事をしよう。";
  return "";
};

function invitation(id) {
  if (state.chapter !== 5 || state.phase !== "daily" || state.slot > 1 || dayBusy()
    || state.trpg?.shifts?.some(shift => shift?.id === id && shift.chapter === 5 && shift.day === state.day && shift.busy)
    || !hasContact(id, { remember: false })
    || state.inbox.some(i => i.msg?.sender === id && (!i.read && i.result !== "expired" || i.day === state.day && i.msg.type === "invitation"))) return null;
  if (isLover(id)) return manualDateInvite(id);
  const template = friendInvite(id);
  return template && scheduledInvitation(template);
}

// 開いた瞬間の候補を保持。予約成立後に一覧から本人が消えず、返事まで読める。
export function inviteView(only = null) {
  const owner = state, day = state.day, slot = state.slot;
  const sessions = new Map();
  const ids = only || [...new Set([...state.lovers, ...Object.keys(state.finales)])];
  for (const id of ids) {
    const m = invitation(id);
    if (m && (m.time_slot === "night" || state.slot === 0)) sessions.set(id, m);
  }
  const contacts = () => [...sessions.keys()];
  const preview = id => {
    if (state.pendingInvite) return state.pendingInvite.sender === id ? "約束した" : "今日はもう約束がある";
    const m = sessions.get(id);
    return [when(m), cost(m) ? yen(cost(m)) : "無料", cost(m) > spendableMoney(state) ? "所持金不足" : ""].filter(Boolean).join("・");
  };
  const summary = id => {
    if (state.pendingInvite?.sender === id) return "約束ができた。スマホを閉じて、時間になったら会いに行こう。";
    if (state.pendingInvite) return "今日はもう約束がある。";
    const m = sessions.get(id);
    const fare = invitationTravelFare(m.accept_event, state);
    return [when(m), place(m), "1行動", cost(m) ? yen(cost(m)) : "無料",
      fare ? "往復の電車代込み" : "", cost(m) > spendableMoney(state) ? "所持金不足" : ""].filter(Boolean).join("・");
  };
  const actions = id => {
    const m = sessions.get(id);
    if (state !== owner || state.day !== day || state.slot !== slot || dayBusy() || !m || cost(m) > spendableMoney(state)) return [];
    return [{ id: "invite", label: m.lover ? "デートに誘う" : "一服に誘う" }];
  };
  const onAction = (id, action) => {
    if (action !== "invite" || !actions(id).length) return;
    const m = invitation(id);
    if (!m || m.id !== sessions.get(id).id || m.time_slot !== sessions.get(id).time_slot || cost(m) > spendableMoney(state)) return;
    const casual = ["tsumugi", "naru", "ageha", "samechan", "da_silva"].includes(id);
    const ask = m.lover ? (casual ? "二人で会える？" : "二人で会えますか？")
      : casual ? "一緒に一服しない？" : "一緒に一服しませんか？";
    const intro = `${when(m)}、${ask}`;
    const reply = m.lover ? DB.lover.inviteConfirm[id] : DB.friends.friends[id].invite.confirm;
    hasContact(id); // 連絡先が交換済みの旧セーブを約束の成立時に補完
    const item = deliverLimeMessage({ ...m, outgoing: true, messages: [{ me: true, text: intro }, { sender: id, text: reply }] });
    Object.assign(item, { read: true, done: true, result: "accepted", replyState: "replied" });
    state.limeRead.push(item.id);
    state.pendingInvite = { event: m.accept_event, sender: id, day: state.day, slot: m.time_slot === "night" ? 1 : 0,
      originId: item.originId, afterClose: !!m.after_close };
    save();
  };
  return { title: "こちらから誘う", contacts, preview, summary, actions, onAction,
    history: item => item.msg?.outgoing && item.day === state.day,
    empty: dayBusy() || "今は誘える人がいない。トークを確認したり、会える街で日を改めたりしよう。",
    guide: sessions.size ? "会うと1行動。相手を選んで、場所と費用を確認しよう。" : "" };
}

export function inviteShortcut() {
  return { id: "ch5_invite", label: "こちらから誘う", icon: "約", sub: "友達との一服・恋人とのデート",
    run: () => openLime({ contactView: inviteView() }) };
}

// 店の札からはその店の友達だけに絞る。店で普通に話す行動と、私的な約束の費用・時間を混ぜない。
export function inviteAtShop(spot) {
  const ids = {
    tonari: ["sumi", "tsumugi", "hiyori"], shop: ["rio"], ch5_tokyo_mukai: ["mashiro"],
  }[spot.id] || [spot.talkWith || spot.charId];
  const friends = ids.filter(id => id && !isLover(id) && state.finales[id]);
  if (!friends.length || !inviteView(friends).contacts().length) return null;
  return async () => {
    const contactView = inviteView(friends);
    const contacts = contactView.contacts();
    await openLime({ contactView, sender: contacts.length === 1 ? contacts[0] : null });
  };
}
