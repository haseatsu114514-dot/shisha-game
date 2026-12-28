// 盤の外へ移したスミさんの技。旧IDは保存の移行専用で、別人のマスには使わない。
export const SUMI_TRAINING = [
  { oldId: "M-W1", chapter: 1, scene: "ch1_sumi_cube_coals", name: "キューブ炭", text: "キューブ炭を選べる",
    unlocks: ["_coal_cube_learned"] },
  { oldId: "M-W2", chapter: 2, scene: "lesson_sumi_four", name: "炭の四つ置き", text: "炭の四つ置きと「外周24穴」を選べる",
    requiresCube: true, unlocks: ["_coal_four_unlocked", "_hole_outer24_unlocked"] },
  { oldId: "M-W6", chapter: 2, scene: "lesson_sumi_cardamom", name: "カルダモンの一つまみ", text: "スパイス風味の葉 全体の2割以内で配合に加点 Dr.fookahで買える",
    unlocks: ["_sumi_cardamom_learned"] },
];

export const BOARD_VERSION = 17;

// 地図の一台勝負と、心得の盤のライバルマスで同じ戦績を見る。
// 古い保存で勝った章だけが残っていても、勝利と解放は次の周回まで有効。
export function hasRivalWin(s, who) {
  if (!who) return false;
  if (s?.flags?._battle_wins?.[who] === true) return true;
  const wonIn = s?.flags?._battle_chapter_wins?.[who];
  return Number.isInteger(wonIn) && wonIn >= 1 && wonIn <= 5;
}

/** 初勝利とその章を残す。地図の一台勝負と、DAY7のなるへの勝利で同じ記録を使う。 */
export function recordRivalWin(s, who, chapter = s.chapter || 1) {
  s.flags ||= {};
  (s.flags._battle_wins ||= {})[who] = true;
  (s.flags._battle_chapter_wins ||= {})[who] = chapter;
}

// セーブ読込、旧周回パッケージ、盤の初期化で同じ処理を通す。v16の通常マスは位置も支払いも変えない。
export function migratePersonLessons(s) {
  const g = s.growth;
  if (!g || typeof g !== "object" || Array.isArray(g) || !s.flags) return;
  const has = id => (Array.isArray(g.nodes) && g.nodes.includes(id)) || (Array.isArray(g.learned) && g.learned.includes(id));
  if (!(g.boardVersion >= BOARD_VERSION)) {
    // 点灯一覧の欠けた旧セーブでも習得記録のある人物は残す。所持だけの場合は新たに灯さない。
    if (Array.isArray(g.learned)) {
      if (!Array.isArray(g.nodes)) g.nodes = [];
      for (const id of g.learned) {
        if (typeof id === "string" && /^M-(B[1-6]|S[1-7]|W[1-9])$/.test(id) && !g.nodes.includes(id)) g.nodes.push(id);
      }
    }
    if (has("M-W4")) g.legacyZeroSteam = true;
    if (has("M-S5")) g.legacyPizzaNight = true;
    if (g.boardVersion === 16) g.boardVersion = BOARD_VERSION;
  }
  if (has("M-W9") && Array.isArray(s.owned) && !s.owned.includes("dr_kemuri_proto_hmd")) s.owned.push("dr_kemuri_proto_hmd");
  for (const { oldId, unlocks } of SUMI_TRAINING) {
    if (!has(oldId) && !unlocks.some(key => s.flags[key] === true)) continue;
    for (const key of unlocks) s.flags[key] = true;
    if (!has(oldId)) continue;
    // 無料だった時期のマスや旧フラグだけの保存には返金しない。累計の受取額も増やさない。
    const pay = g.paid?.[oldId];
    if (pay) {
      if (!g.hidane || typeof g.hidane !== "object") g.hidane = {};
      for (const kind of ["any", "body", "sense", "wisdom"]) {
        if (Number.isSafeInteger(pay[kind]) && pay[kind] > 0) {
          const held = Number.isSafeInteger(g.hidane[kind]) ? Math.max(0, g.hidane[kind]) : 0;
          g.hidane[kind] = held + pay[kind];
        }
      }
      delete g.paid[oldId];
    }
    for (const list of [g, g.chapterStart]) if (Array.isArray(list?.nodes)) list.nodes = list.nodes.filter(id => id !== oldId);
    if (Array.isArray(g.learned)) g.learned = g.learned.filter(id => id !== oldId);
  }
}
