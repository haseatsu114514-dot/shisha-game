// 第2・3章の資源スナップショット。保存・工程の進行判断は章側に残す。
// JSONによるコピーと、復元時の全キー代入は既存の保存契約を維持する。
const copy = value => JSON.parse(JSON.stringify(value));

export function tournamentResources(value) {
  return copy({ flavorStock: value.flavorStock, stamina: value.stamina,
    equip: value.equip, stats: value.stats });
}

export function restoreTournamentResources(value, snapshot) {
  // recipes: 前の版のスナップショットに残るレシピの記録。今は使わない（core/recipe-book.js）
  for (const [key, data] of Object.entries(copy(snapshot))) if (key !== "recipes") value[key] = data;
}

/** 未確定工程の消費だけ戻す。復元が完了するまで保存したrollbackを残す。 */
export function recoverTournamentResources(value, progress) {
  if (progress.rollback) {
    restoreTournamentResources(value, progress.rollback);
    progress.rollback = null;
  }
  return progress;
}
