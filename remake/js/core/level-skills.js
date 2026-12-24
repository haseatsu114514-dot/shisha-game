// 盤を使わない試遊。技・効果の正本と判定は本編と共通で、習得条件だけを置き換える。
import { LESSONS, FEATURES, SQUARE_PERKS } from "./growth-board-data.js";
import { NODES, NODE_BY_ID } from "./growth-board-layout.js";

// 一周目の目安 Lv.57 まで。序盤は日常と一台作りを交互に、後半は大会向きの技を覚える。
const techniques = [
  [2, "K04"], [3, "K03"], [4, "K15"], [5, "M-S1"], [6, "K01"], [7, "K06"],
  [8, "K18"], [10, "K24"], [12, "K25"], [14, "K02"], [16, "K23"], [18, "K21"],
  [20, "K07"], [21, "K28"], [22, "K27"], [23, "K29"], [24, "K30"], [26, "K26"],
  [28, "K05"], [30, "K19"], [32, "K10"], [34, "K17"], [36, "K08"], [38, "K22"],
  [40, "K16"], [43, "K11"], [46, "K14"], [50, "K09"], [54, "K13"], [57, "K12"],
];
export const levelSkills = techniques.map(([level, id]) => ({ ...NODE_BY_ID[id], level }));

// 通常の能力も自動成長。才能・感覚・理論を順に伸ばし、同じIDを二度足さない。
// 盤の位置や隣接関係は習得に使わない。ペースは各Lvひとつ、章の早い効果から。
const basics = NODES.filter(n => n.kind === "stat" || n.kind === "gate")
  .sort((a, b) => a.ring - b.ring || (a.index ?? Infinity) - (b.index ?? Infinity))
  .map((node, i) => {
    const perk = SQUARE_PERKS[node.board].perks[node.perk] || SQUARE_PERKS[node.board].base;
    const effect = FEATURES[node.feature] || perk;
    return { id: node.id, name: effect.name, short: effect.short || effect.text, level: i + 2 };
  });
export function skillsAtLevel(level) {
  return levelSkills.filter(skill => skill.level === level);
}
export const basicAtLevel = level => basics[level - 2];

// 旧仕様の「対戦に勝つ」も交流★5に統一。師匠の技はLv、クリア報酬は従来通り。
const personal = LESSONS.filter(l => l.rival || l.need === 5);
export const personalSkill = who => personal.find(l => l.who === who);

export function syncLevelSkills(g, s, affinityLevelIn) {
  const owned = new Set(g.nodes);
  for (const item of [...levelSkills, ...basics]) {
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
