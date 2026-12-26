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
  K15: { short: "ジャストの中央2割で会心。工程の評価が少し上がる（各工程2回まで）" },
  "M-S1": { name: "居合い", short: "蒸らしで前方に雑念の結晶が近づくと、自動で斬り払う" },
  K02: { short: "2種類以上の葉を前回と同じ組み合わせで使うと、配合の評価が少し上がる。分量は自由" },
  K18: { name: "余熱の勘", short: "蒸らし終わりの温度が少し適温に近づく。8分を超えて増える葉の傷みも半減" },
  K24: { name: "ブレンドノート", short: "習得後、採点した一台の配合と点をレシピ帳に記録（家では配合のみ）。★3以上と混ぜると★1の味の熟練度の伸びが1.5倍" },
  K06: { name: "返し風", short: "リフレッシュ＋1回。一度に雑念を3つ消すと最後の1回も通常の範囲に" },
  K21: { name: "双煙リング", short: "吸い出しのジャストで大会の評価が少し上がる。2回連続でさらに上がる" },
  K29: { name: "アンコール", short: "フィーバーが3卓に。◎3連続で今か次のフィーバーを5秒延長（1営業1回）" },
  K13: { short: "大会の蒸らしで最初の被弾による減点を半減。リフレッシュで心も落ち着く" },
  K10: { name: "本番の心得", short: "大会で一度だけ大失敗を防ぐ" },
  K16: { name: "継ぎ火", short: "大会でジャストなどを決めると、次の工程の評価が少し上がる。2工程連続で大きく上がる" },
  K09: { name: "香りの継承", short: "熟練度の伸びが1.2倍。★5の葉の取り分を半分までほかの葉に分ける。受け取れるのは自分の取り分と同じ量まで" },
  K11: { short: "炭を交換すると冷める速さが2割下がり、交換時の葉の傷みが半分になる" },
  K12: { short: "大会の一台だけ体調を1段良く扱う" },
  K22: { short: "被弾せずに結晶を3つ斬るごとに、3秒間ほかの雑念が遅くなる" },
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
  ["heat", "火加減", 8, "%", "炭焼き・熱管理のジャスト帯が広がる"],
  ["tongue", "熟練度", 6, "%", "フレーバーの熟練度が伸びやすくなる"],
  ["stamina", "体力上限", 12, "", "体力の上限が増える"],
  ["pull", "吸い出し", 7, "%", "吸い出しのジャスト帯が広がる"],
  ["charm", "好感度の伸び", 5, "%", "交流で好感度が伸びやすくなる"],
  ["gauge", "ゲージ移動時間", 6, "%", "ゲージがゆっくり動くようになる"],
  ["sleep", "睡眠回復", 6, "%", "寝たときの体力回復量が増える"],
  ["leaf", "葉の傷み", 4.5, "%", "吸いすぎたときの葉の傷みが減る"],
  ["exp", "獲得経験値", 2.5, "%", "行動でもらう経験値が増える"],
  ["dodge", "当たり判定", 3.5, "%", "蒸らしで雑念に当たりにくくなる"],
  ["floorRare", "レア客", 1, "pt", "店番でレアな客が来る確率が上がる"],
  ["coal", "炭の持ち", 5, "%", "熱が長持ちするようになる"],
  ["breath", "消去半径", 14, "", "リフレッシュで雑念を消せる範囲が広がる"],
  ["floorMatch", "注文一致", 1.2, "pt", "店番で注文に合う一台が出る確率が上がる"],
  ["stage", "第一印象", 0.3, "点", "大会で審査員の第一印象が良くなる"],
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
  for (const { key, name, amount, unit, hint } of abilities) {
    const value = Math.round((after.values[key] - before.values[key]) * 10) / 10;
    if (!value) continue;
    const sign = key === "leaf" || key === "dodge" ? "−" : "＋";
    // 審査点と確率の増分は、1回の成長と累計の伸びを同じ尺度で見せる。
    const qualitative = unit === "点" || unit === "pt";
    const bonus = qualitative
      ? (value >= amount * 4 ? "大きく上昇" : "少し上昇")
      : `${sign}${value}${unit}`;
    stats.push({ key, name, hint, bonus, label: qualitative ? `${name}が${bonus}` : name + bonus });
  }
  const extras = after.unlocked.filter(key => !before.unlocked.includes(key)).map(key => FEATURES[key]);
  return { skills, stats, extras, reviews };
}

// 旧仕様の「対戦に勝つ」も交流★5に統一。師匠の技はLv、クリア報酬は従来通り。
// 交流の技も、普段の動作で発動する条件を通知・育成タブで共有する。
const automaticLessons = {
  "M-S2": "葉を1種類に絞ると、熟練度が高いほど配合の評価が大きく上がる。",
  "M-B2": "炭焼きでEXCELLENTを出すと、総合評価が少し上がる。キルショットとの合計には上限があり、大会では第一印象の効果が控えめになる。",
  "M-B4": "自分でジャストやEXCELLENTを決めると、総合評価が少し上がる。紅炎との合計には上限があり、大会では第一印象の効果が控えめになる。",
  "M-W5": "天気で熱が変わりにくくなる。大会で提供や調整を適温で終えるたび、総合評価が少し上がる。「グレープの王道」と同時に効くときは効果が半分。",
  "M-S4": "上げ吸いをしてもまだぬるいとき、適温の下限を超えない範囲で少しだけ温度を補う。",
  "M-B3": "店番で最初の△か×を、味の紹介で○に変える。1営業に1回、おかわりは対象外。",
  "M-W7": "前方の結晶にサメが自動で噛みつく。左右にも届き、被弾せずに3つ砕くごとに周りの雑念も消す。",
};
const personal = LESSONS.filter(l => l.rival || l.need === 5).map(lesson => {
  const text = automaticLessons[lesson.id];
  return text ? { ...lesson, short: text, text } : lesson;
});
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
