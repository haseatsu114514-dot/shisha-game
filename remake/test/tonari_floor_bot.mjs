// フロア営業を最後まで回す検査用の操作役。pace＝一つの操作にかかる刻み（2＝手際がよい、16＝ほぼ放置）。
// pick＝注文に出す一台: "best"（並んでいる中でいちばん合うもの。◎も○も無ければ、シャッフルしてから）/ "first"（いちばん上をそのまま）/ "off"（いちばん合わないもの）/ "greedy"（◎が出るまでシャッフルし続ける）。
// tend＝頼まれる前に炭を整えに行くか。頼みには正しい手で応え、会計はすぐ受ける。フィーバーは溜まって卓が2つ以上くつろいでいれば使う。
import {
  createFloorNight, floorTick, floorAct, floorTap, floorResult, floorUrgency, floorFeverReady, floorHand, floorShuffleLeft, floorShuffleTime, floorWaitLeft,
} from "../js/daily/tonari-floor-model.js";
import { CALLS } from "../js/daily/tonari-floor-data.js";

const ORDER = ["best", "good", "fair", "none"];
/** 並んでいるミックスから、その注文にいちばん合う一台（worst＝いちばん合わない一台）。本編の人物の注文も同じ物差し（気分）で見る。 */
export function bestMix(s, order, { worst = false } = {}) {
  const hand = floorHand(s, order).sort((a, b) => (ORDER.indexOf(a.rating) - ORDER.indexOf(b.rating)) * (worst ? -1 : 1));
  return hand[0];
}

export function floorBotAction(s, { pick = "best", fever = true, tend = true } = {}) {
  const kinds = s.tables.map((table) => [table, floorTap(s, table.id)]);
  const by = (kind) => kinds.filter(([, k]) => k === kind)
    .sort((a, b) => floorUrgency(s, b[0].id) - floorUrgency(s, a[0].id)).map(([table]) => table);
  const enjoying = s.tables.filter((table) => table.phase === "enjoy").length;
  if (fever && floorFeverReady(s) && !s.feverLeft && enjoying >= 2) return { type: "fever" };
  // 入れ替えの最中は、ミックスを出せない（その間に、ほかの用件へ回る）
  const [order] = floorShuffleLeft(s) ? [] : by("order");
  if (order) {
    const wish = s.guests[order.guestId].order;
    if (pick === "first") return s.hand.length ? { type: "order", tableId: order.id, mix: s.hand[0] } : { type: "shuffle" };
    const choice = bestMix(s, wish, { worst: pick === "off" });
    // 枠を使い切っていたら、リロードして引き直す（#5373）
    if (!choice) return { type: "shuffle" };
    // 合う一台が無ければ入れ替える。客がもう待てない時は、あるもので出す
    if (pick === "best" && choice.rating === "none" && floorWaitLeft(s, order.id) > floorShuffleTime + 4) return { type: "shuffle" };
    // 欲張り: ◎が出るまで、客の待ち時間を見ずに入れ替え続ける
    if (pick === "greedy" && choice.rating !== "best") return { type: "shuffle" };
    return { type: "order", tableId: order.id, mix: choice.id };
  }
  const [care] = by("care");
  if (care) return { type: "care", tableId: care.id, verb: CALLS[care.call.type].verb };
  const [bill] = by("bill");
  if (bill) return { type: "bill", tableId: bill.id };
  const [due] = tend ? by("tend") : [];
  if (due) return { type: "tend", tableId: due.id };
  return null;
}

export function playFloorBot({ pace = 3, pick = "best", fever = true, tend = true, ...night } = {}) {
  let s = createFloorNight(night);
  let cool = 0;
  while (!s.done) {
    if (cool <= 0) {
      const action = floorBotAction(s, { pick, fever, tend });
      const next = action ? floorAct(s, action) : s;
      if (next !== s) { s = next; cool = action.type === "shuffle" ? 1 : pace; }
    }
    if (s.done) break;
    s = floorTick(s);
    cool -= 1;
  }
  return { state: s, result: floorResult(s) };
}
