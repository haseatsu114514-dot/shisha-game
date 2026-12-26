// 絆は今の周回の完走数から求める。本編の経験値・認定とは独立。
export const skills = [
  { id: "breath", name: "深呼吸", plays: 1, effect: "スタミナが20以下で12回復", call: "深呼吸！ スタミナ回復" },
  { id: "grit", name: "負けん気", plays: 3, effect: "競り負けた直後に強く加速", call: "負けん気！ 追い上げろ！" },
  { id: "wind", name: "追い風", plays: 6, effect: "ラストスパートの開始時に加速", call: "追い風！ ラストスパート！" },
];

export const medals = [
  { id: "dawn", name: "朝の一歩", goal: "ハビーバと初めて完走する", memory: "朝日を背に、ふたりで越えたゴール。", earned: (plays) => plays > 0 },
  { id: "bell", name: "鈴の音", goal: "声掛けで5コンボを決める", memory: "声をかけるたび、耳がこちらを向いた。", earned: (_, run) => Number.isInteger(run.bestCombo) && run.bestCombo >= 5 },
  { id: "shield", name: "砂の盾", goal: "1レースで応戦を2回成功させる", memory: "息を合わせて、二度も仕掛けを返した。", earned: (_, run) => Number.isInteger(run.counters) && run.counters >= 2 },
  { id: "star", name: "一番星", goal: "どのレースでも1着になる", memory: "一番にゴールした背中が、まぶしかった。", earned: (_, run) => run.rank === 1 },
  { id: "steps", name: "ふたりの足跡", goal: "ハビーバと3回完走する", memory: "走り終えると、まっすぐそばに来てくれた。", earned: (plays) => plays >= 3 },
  { id: "crown", name: "砂漠の王冠", goal: "上級大会で1着になる", memory: "ひときわ大きな歓声が、砂漠に響いた。", earned: (_, run) => run.cup === "expert" && run.rank === 1 },
];

export const bondLevel = (plays) => 1 + skills.filter((skill) => plays >= skill.plays).length;

function learned(id, plays) {
  return skills.find((skill) => skill.id === id && plays >= skill.plays)?.id ?? null;
}

// 旧データは完走数と保存されている着順で確認できる分だけ復元。
// 大会記録は周回をまたぐため、周回の初回出走時には取り込まない。
export function readBond(record) {
  const plays = Number.isSafeInteger(record?.plays) && record.plays > 0 ? record.plays : 0;
  const saved = record?.habiba;
  const owned = new Set(plays && Array.isArray(saved?.medals) ? saved.medals : []);
  if (plays && !saved) {
    const won = (best) => Number.isFinite(best?.total) && best.rank === 1;
    if (won(record.cups?.expert?.best)) owned.add("crown");
    if (won(record.best) || won(record.practiceBest) || Object.values(record.cups ?? {}).some((cup) => won(cup?.best))) owned.add("star");
  }
  return { plays, habiba: {
    skill: learned(saved?.skill, plays),
    medals: medals.filter((m) => owned.has(m.id) || m.earned(plays, {})).map((m) => m.id),
  } };
}

// リトライ中の仮記録と本編での確定に同じ規則を使う。今回覚えた技は次の出走から。
export function finishBond(record, run, count = 1) {
  const before = readBond(record);
  const plays = before.plays + count;
  const used = run.skill === undefined ? before.habiba.skill : learned(run.skill, before.plays);
  const skill = run.nextSkill === undefined ? used : learned(run.nextSkill, plays);
  const earned = medals.filter((m) => before.habiba.medals.includes(m.id) || m.earned(plays, run));
  return { plays, habiba: { skill, medals: earned.map((m) => m.id) } };
}
