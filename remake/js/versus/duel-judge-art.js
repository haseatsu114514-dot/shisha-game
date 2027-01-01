import { judgePortrait } from "./guests.js";

// 常連はストーリーと同じ影絵を対戦用の札に使い、狭い審査員表でもあだ名を折り返す。
// 飛び入りの専用シルエットと店主の顔はそのままにする。
export function withDuelPortraits(rival) {
  if (!rival) return rival; // ランダム会場の抽選前
  const judges = rival.judges.map(guest => guest.code && !guest.portrait
    ? { ...guest, portrait: judgePortrait(guest) } : guest);
  return { ...rival, judges };
}
