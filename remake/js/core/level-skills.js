// レベル表。固有技の判定と効果は本編を使い、普段の能力はレベルだけで決める。
import { MAX_LEVEL } from "./rules.js";
import { LESSONS, SKILLS, FEATURES } from "./growth-board-data.js";

// Lv.50で25技。以降は10レベルごと、最後は上限のLv.99。その他のレベルでは能力を伸ばす。
const techniques = [
  [3, "K04"], [5, "K15"], [7, "M-S1"], [9, "K24"], [10, "K02"], [12, "K03"],
  [14, "K25"], [16, "K27"], [18, "K06"], [20, "K21"], [21, "K05"], [23, "K18"],
  [25, "K07"], [27, "K28"], [29, "K01"], [30, "K14"], [32, "K23"], [34, "K29"],
  [36, "K19"], [38, "K13"], [40, "K10"], [42, "K26"], [44, "K17"], [47, "K30"],
  [50, "K16"], [60, "K09"], [70, "K11"], [80, "K12"], [90, "K22"], [MAX_LEVEL, "K08"],
];
const skillById = new Map([...SKILLS, ...LESSONS].map(item => [item.id, item]));
// 終盤は習得したその場で何が変わるかまで示す。K08の会心強化はLv.99から。
const rewards = {
  K10: { name: "本番の心得", short: "大会で一度だけ大失敗を防ぐ" },
  K16: { short: "大会で会心・ジャストを出すと次の工程に＋2点" },
  K09: { short: "フレーバーの熟練度の伸びがさらに1.2倍" },
  K11: { short: "熱管理で交換する炭の焼け具合が1段上がる" },
  K12: { short: "大会の一台だけ体調を1段良く扱う" },
  K22: { short: "雑念を3つ続けて消すと、3秒間ほかの雑念が遅くなる" },
  K08: { name: "無我の境地", short: "会心の範囲が2倍。吸いすぎ・熱すぎの疲れも25%軽減" },
};
const levelSkills = techniques.map(([level, id]) => ({ ...skillById.get(id), ...rewards[id], level }));
export const REVIEW_EXP = 100;
export const skillIdAt = level => levelSkills.find(skill => skill.level === level)?.id;
// 旧保存の先取り分は当時の効果で表示。Lv.99に届くまでは疲労軽減だけが有効。
export const knownLevelSkills = g => levelSkills
  .filter(skill => skill.level <= g.level || g.nodes?.includes(skill.id))
  .map(skill => skill.id === "K08" && g.level < MAX_LEVEL ? { ...skill, ...skillById.get("K08") } : skill);
export const migratedSkills = ids => [...new Set(ids.filter(id => skillById.has(id)))];
export const levelSkillCount = levelSkills.length;
export const nextLevelSkill = level => levelSkills.find(skill => skill.level > level);

// スキルを覚えないレベルは、順番に2項目ずつ。全17項目が1回伸びてから次の周に入る。
// 1回あたりの補正。軽減は正の量で渡し、ゲーム側で差し引く。ptは確率への加算。
const abilities = [
  ["heat", "火加減", 6, "%", "炭焼き・熱管理のジャスト帯が広がる"],
  ["tongue", "熟練度", 6, "%", "フレーバーの熟練度が伸びやすくなる"],
  ["stamina", "体力上限", 12, "", "体力の上限が増える"],
  ["pull", "吸い出し", 7, "%", "吸い出しのジャスト帯が広がる"],
  ["charm", "好感度", 5, "%", "交流で好感度が伸びやすくなる"],
  ["gauge", "ゲージ時間", 4, "%", "ゲージがゆっくり動くようになる"],
  ["sleep", "睡眠回復", 6, "%", "寝たときの体力回復量が増える"],
  ["leaf", "葉の傷み", 4.5, "%", "吸いすぎたときの葉の傷みが減る"],
  ["exp", "獲得経験値", 2.5, "%", "行動でもらう経験値が増える"],
  ["dodge", "当たり判定", 3.5, "%", "蒸らしで雑念に当たりにくくなる"],
  ["floorRare", "レア客", 1, "pt", "店番でレアな客が来る確率が上がる"],
  ["coal", "炭の持ち", 5, "%", "熱が長持ちするようになる"],
  ["breath", "消去半径", 14, "", "リフレッシュで雑念を消せる範囲が広がる"],
  ["floorMatch", "注文一致", 1.2, "pt", "店番で注文に合う一台が出る確率が上がる"],
  ["stage", "第一印象", 0.2, "点", "大会で審査員の第一印象が良くなる"],
  ["luck", "スロット経験値", 6, "%", "スロットが揃ったときの経験値が増える"],
  ["floorTop", "トップ替え", 1.2, "pt", "店番でトップ替えを頼まれる確率が上がる"],
].map(([key, name, amount, unit, hint]) => ({ key, name, amount, unit, hint }));

// 以前の能力に付いていた機能も、その効果が一定回数伸びると自動で使える。
const features = [
  ["omen", "heat", 2], ["pairing", "gauge", 2], ["steamRecovery", "dodge", 2],
  ["golden", "tongue", 3], ["mental", "dodge", 5],
];
const skillLevels = new Set(levelSkills.map(s => s.level));
function buildLevels() {
  const levels = [];
  const ranks = Object.fromEntries(abilities.map(({ key }) => [key, 0]));
  // 最後の一巡では経験値の補正を先に、上限でも効く火加減と吸い出しを最後に渡す。
  const order = abilities.map(a => a.key);
  const last = ["exp", "luck", ...order.filter(key => !["exp", "luck", "heat", "pull"].includes(key)), "heat", "pull"];
  const lastStart = 2 * (MAX_LEVEL - 1 - skillLevels.size) - order.length;
  let next = 0;
  for (let level = 1; level <= MAX_LEVEL; level++) {
    if (level > 1 && !skillLevels.has(level)) {
      for (let i = 0; i < 2; i++) {
        const key = next < lastStart ? order[next % order.length] : last[next - lastStart];
        ranks[key]++;
        next++;
      }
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
export function levelRewards(from, to, g) {
  const reached = levelSkills.filter(item => item.level > from && item.level <= to);
  const reviews = reached.filter(item => item.level < MAX_LEVEL && g?.legacySkills?.includes(item.id));
  const skills = reached.filter(item => !reviews.includes(item));
  const before = at(from), after = at(to);
  const stats = [];
  for (const { key, name, unit, hint } of abilities) {
    const value = Math.round((after.values[key] - before.values[key]) * 10) / 10;
    if (!value) continue;
    const sign = key === "leaf" || key === "dodge" ? "−" : "＋";
    stats.push({ key, name, hint, bonus: `${sign}${value}${unit}` });
  }
  const extras = after.unlocked.filter(key => !before.unlocked.includes(key)).map(key => FEATURES[key]);
  return { skills, stats, extras, reviews };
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
