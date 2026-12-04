// 場面カード式の章（第3〜5章）から、第1・2章と同じ恋人の処理（daily/romance.js）を呼ぶ入口（#2024）。
// 文面・条件・既読は romance.js の loverMessages / loverMilestoneDue / playLoverMilestone と phone.js が持ち、
// ここでは持たない。デートの誘いは第1・2章の約束（calendar.js）専用なので、場面カードの章では出さない。
// 大会当日の朝の応援（gameday）も、第1・2章と同じ文面の表を使う（第3章の全国大会・IR19）。
// 恋人の絆は、ここでは足さない（LIMEの返信で phone.js が足す分と、節目の読了で解放される分だけ）。
import { state, save } from "../core/state.js";
import { prepareLoveAffinity, releaseLoveAffinity } from "../core/stats.js";
import { loverMessages, loverMilestoneDue, playLoverMilestone } from "../daily/romance.js";
import { deliverLimeMessage, openLime } from "../daily/phone.js";

/**
 * いま届く恋人LIME（私用アカウントの最初のひとこと・記念日・朝のひとこと）。
 * @param opts.senders この相手からだけ（省略時は恋人全員）
 * @param opts.exclude その場に一緒にいて、LIMEを送ってこない恋人
 * @param opts.home はじめが地元にいるか。離れた街では地元で会う前提の文面を送ってこない（#2024）。
 *   場面カードでは現在地の印が場面と合わないことがあるので、場面の側が分かる時は渡す（省略時は印から）
 */
export function pendingLoverLime({ senders = null, exclude = [], home } = {}) {
  const delivered = new Set((state.inbox || []).map(item => item.id));
  return loverMessages({ invitations: false, home }).filter(m => (!senders || senders.includes(m.sender))
    && !exclude.includes(m.sender) && !delivered.has(m.id));
}

/** 届いている恋人LIMEを既存の端末で読む。返信の絆・既読は phone.js（runItem）が付ける。 */
export async function readLoverLime({ senders = null, exclude = [], home, title = "恋人からのLIME", time = null } = {}) {
  const due = pendingLoverLime({ senders, exclude, home });
  if (!due.length) return false;
  const owner = state;
  const items = due.map(deliverLimeMessage);
  await openLime({ story: { items, title, time: time || (state.slot ? "夜" : "昼"), sequential: true } });
  if (state !== owner) return false;
  save();
  return true;
}

/**
 * 大会当日の朝の応援（第1・2章の大会の朝と同じ lover.json の gameday。恋人1人につき1通・最大3通）。
 * 届いたその場で台本順に読む。返信の絆・既読は phone.js が付けるので、読み直しても増えない。
 * @param opts.away 会場の街にいない恋人（配信で見る側の文面 gameday_away。第3章の東京・IR19）
 * @param opts.others 恋人の応援の後に同じ画面で読む、恋人以外からの応援（第3章の店の中継・#4688 案C）
 */
export async function readTournamentCheers({ away = [], time = "AM 7:40", others = [] } = {}) {
  const delivered = new Set((state.inbox || []).map(item => item.id));
  const due = [...loverMessages({ tournamentDay: true, away }).filter(m => !delivered.has(m.id)).slice(0, 3),
    ...others.filter(m => !delivered.has(m.id))];
  if (!due.length) return false;
  const owner = state;
  const items = due.map(deliverLimeMessage);
  await openLime({ story: { items, title: "大会当日", time, sequential: true } });
  if (state !== owner) return false;
  save();
  return true;
}

/**
 * 節目を読める恋人。ids=その場で会える恋人に絞る（遠くにいる恋人の節目は、会えた時まで待つ）。
 * @param opts.home はじめが地元にいるか。地元が舞台の節目は、東京・ドバイでは読まない（#2024）。省略時は現在地の印から
 */
export const loverMilestonesDue = (ids = state.lovers || [], { home } = {}) =>
  [...new Set(ids)].filter(id => (state.lovers || []).includes(id) && !!loverMilestoneDue(id, { home }));

/** カードや場所の選択肢を作る前に節目と保留中の絆を確認する。 */
export async function prepareLoverMilestones(ids) {
  const owner = state;
  if (!await prepareLoveAffinity(ids) || state !== owner) return false;
  for (const id of ids) if (!loverMilestoneDue(id)) releaseLoveAffinity(id);
  return true;
}

/** 会えた恋人の未読の節目を一つだけ読む。読了と既読は romance.js が保存する。 */
export async function readLoverMilestone(id, { signal = null, home } = {}) {
  return playLoverMilestone(id, { signal, home });
}
