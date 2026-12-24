// 試遊のレベル表。固有技の判定と効果は本編を使い、普段の能力はレベルだけで決める。
import { MAX_LEVEL } from "./rules.js";
import { LESSONS, SKILLS, FEATURES } from "./growth-board-data.js";

// スキルのレベルだけを指定し、それ以外はステータスを伸ばす。スキルは一周目の目安 Lv.57 まで。
const techniques = [
  [3, "K04"], [5, "K15"], [7, "M-S1"], [9, "K24"], [10, "K03"], [12, "K01"],
  [14, "K06"], [16, "K18"], [18, "K25"], [20, "K02"], [21, "K23"], [23, "K21"],
  [25, "K07"], [27, "K28"], [29, "K27"], [30, "K29"], [32, "K30"], [34, "K26"],
  [36, "K05"], [38, "K19"], [40, "K10"], [41, "K17"], [43, "K08"], [45, "K22"],
  [47, "K16"], [49, "K11"], [50, "K14"], [52, "K09"], [54, "K13"], [57, "K12"],
];
const skillById = new Map([...SKILLS, ...LESSONS].map(item => [item.id, item]));
const levelSkills = techniques.map(([level, id]) => ({ ...skillById.get(id), level }));

// スキルを覚えないレベルは、順番に2項目ずつ。全17項目が1回伸びてから次の周に入る。
// 1回あたりの補正。軽減は正の量で渡し、ゲーム側で差し引く。ptは確率への加算。
const abilities = [
  ["heat", "火加減", 8, "%", "炭焼き・熱管理のジャスト帯が広がる"],
  ["tongue", "熟練度", 6, "%", "フレーバーの熟練度が伸びやすくなる"],
  ["stamina", "体力上限", 12, "", "体力の上限が増える"],
  ["pull", "吸い出し", 7, "%", "吸い出しのジャスト帯が広がる"],
  ["charm", "好感度", 8, "%", "交流で好感度が伸びやすくなる"],
  ["gauge", "ゲージ時間", 6, "%", "ゲージがゆっくり動くようになる"],
  ["sleep", "睡眠回復", 9, "%", "寝たときの体力回復量が増える"],
  ["leaf", "葉の傷み", 4.5, "%", "吸いすぎたときの葉の傷みが減る"],
  ["exp", "獲得経験値", 2.5, "%", "行動でもらう経験値が増える"],
  ["dodge", "当たり判定", 5, "%", "蒸らしで雑念に当たりにくくなる"],
  ["floorRare", "レア客", 0.6, "pt", "店番でレアな客が来る確率が上がる"],
  ["coal", "炭の持ち", 5, "%", "熱が長持ちするようになる"],
  ["breath", "消去半径", 22, "", "リフレッシュで雑念を消せる範囲が広がる"],
  ["floorMatch", "注文一致", 1.2, "pt", "店番で注文に合う一台が出る確率が上がる"],
  ["stage", "第一印象", 0.3, "点", "大会で審査員の第一印象が良くなる"],
  ["luck", "スロット経験値", 8, "%", "スロットが揃ったときの経験値が増える"],
  ["floorTop", "トップ替え", 1.2, "pt", "店番でトップ替えを頼まれる確率が上がる"],
].map(([key, name, amount, unit, hint]) => ({ key, name, amount, unit, hint }));

// 以前の能力に付いていた機能も、その効果が一定回数伸びると自動で使える。
const features = [
  ["omen", "heat", 2], ["pairing", "gauge", 2], ["steamRecovery", "dodge", 2],
  ["golden", "tongue", 3], ["insurance", "heat", 5], ["mental", "dodge", 5],
];
const skillLevels = new Set(levelSkills.map(s => s.level));
function buildLevels() {
  const levels = [];
  const ranks = Object.fromEntries(abilities.map(({ key }) => [key, 0]));
  let next = 0;
  for (let level = 1; level <= MAX_LEVEL; level++) {
    if (level > 1 && !skillLevels.has(level)) {
      for (let i = 0; i < 2; i++) ranks[abilities[next++ % abilities.length].key]++;
    }
    const values = {};
    for (const { key, amount } of abilities) values[key] = Math.round(ranks[key] * amount * 10) / 10;
    const unlocked = features.filter(([, key, need]) => ranks[key] >= need).map(([feature]) => feature);
    levels[level] = { values: Object.freeze(values), unlocked };
  }
  return levels;
}

let levels;
function at(level) {
  levels ??= buildLevels();
  return levels[Math.min(MAX_LEVEL, level)] || levels[1];
}
export const levelPerks = level => at(level).values;
export const levelFeature = (level, key) => at(level).unlocked.includes(key);

// 現在値、次の伸び、飛び級の通知はすべて同じ表の差分。Lv.1の補正はゼロ。
export function levelRewards(from, to) {
  const skills = levelSkills.filter(item => item.level > from && item.level <= to);
  const before = at(from), after = at(to);
  const stats = [];
  for (const { key, name, unit, hint } of abilities) {
    const value = Math.round((after.values[key] - before.values[key]) * 10) / 10;
    if (!value) continue;
    const sign = key === "leaf" || key === "dodge" ? "−" : "＋";
    stats.push({ key, name, hint, bonus: `${sign}${value}${unit}` });
  }
  const extras = after.unlocked.filter(key => !before.unlocked.includes(key)).map(key => FEATURES[key]);
  return { skills, stats, extras };
}

// 旧仕様の「対戦に勝つ」も交流★5に統一。師匠の技はLv、クリア報酬は従来通り。
const personal = LESSONS.filter(l => l.rival || l.need === 5);
export const personalSkill = who => personal.find(l => l.who === who);

export function syncLevelSkills(g, s, affinityLevelIn) {
  const owned = new Set(g.nodes);
  for (const item of levelSkills) {
    if (item.level <= g.level) owned.add(item.id);
  }
  for (const lesson of personal) {
    if (affinityLevelIn(s, lesson.who) >= 5) owned.add(lesson.id);
  }
  if (s.flags?._ch5_cleared || s.cycle > 1 || g.cleared.includes(5)) {
    for (const lesson of LESSONS) if (lesson.clearReward) owned.add(lesson.id);
  }
  g.nodes = [...owned];
}
