// 選択画面に並べる審査員。文言は rules.js / guests.js の既存データ（preference / comment / hint）のみを使う。
import { judgePortrait } from "./guests.js";
import { FINAL } from "./rules.js";

/** 選択画面で使う審査員表示データ。味の内部ID（flavor）は出さない。 */
export function judgeEntries(rival) {
  const final = rival?.id === FINAL.id;
  return (rival?.judges || []).map(guest => ({
    id: guest.id,
    name: guest.name,
    role: final ? "店主" : guest.seat === "resident" ? "店の客" : guest.visitor ? "ゲスト" : "常連",
    visitor: !!guest.visitor,
    final,
    preference: guest.preference || "",
    comment: guest.comment || "",
    color: guest.color || "#f4c684",
    portrait: final ? `img/ui/face_icons/new/face_${guest.id}.webp` : judgePortrait(guest),
    silhouette: !final && !guest.visitor,
  }));
}

/** 最初に表示する審査員席。通常戦はヒント（別の味を待つ常連）を優先し、即座に判断材料を見せる。 */
export function defaultJudgeSeat(rival) {
  const judges = rival?.judges || [];
  const hinted = judges.findIndex(guest => guest.comment && guest.comment === rival.hint);
  return hinted >= 0 ? hinted : 0;
}
