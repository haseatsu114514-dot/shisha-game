import { imgFileUrl } from "../core/img-file.js";

// 対戦用の顔を描いた常連だけ。席順や店が変わっても抽選済みの本人を表示する。
const portraits = new Set([
  "tonari-friends-b-1", "tonari-train-b-2", "tonari-train-a-1", "tonari-walkers-a-1",
  "tonari-talkers-b-2", "tonari-friends-a-1", "tonari-elder-2", "tonari-reader-1",
  "tonari-friends-a-2", "tonari-first-1", "tonari-elder-1", "tonari-students-b-1",
  "mukai-coffee_lover-2", "tonari-worker-1", "tonari-nose-1", "tonari-train-b-1",
  "mukai-office-3", "tonari-friends-b-2", "mukai-critic-3", "tonari-walkers-a-2",
  "mukai-night_pair-a-3", "tonari-talkers-b-1", "mukai-after_work-a-3", "tonari-students-b-2",
  "tonari-reader-2", "mukai-night_pair-b-3", "mukai-critic-1", "mukai-critic-2",
  "tonari-worker-2", "tonari-nose-2", "tonari-talkers-a-2", "mukai-remote-2",
  "mukai-coffee_lover-3", "tonari-walkers-b-2", "mukai-new_tokyo-1", "mukai-after_work-b-3",
  "mukai-office-4", "tonari-train-a-2", "tonari-first-2", "mukai-night_pair-b-1",
]);

const face = id => imgFileUrl(`ui/versus/regulars/${id}.webp`);

// 飛び入りや未登録の客は元の絵を使う。ストーリーと共用の審査員データは変更しない。
export function withDuelPortraits(rival) {
  if (!rival) return rival; // ランダム会場の抽選前
  const judges = rival.judges.map(guest => portraits.has(guest.id)
    ? { ...guest, portrait: face(guest.id) } : guest);
  return { ...rival, judges };
}
