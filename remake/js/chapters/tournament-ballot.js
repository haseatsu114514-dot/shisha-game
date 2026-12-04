// 持ち点のうち1票は比較票。本命以外の3台を、審査員と回で順に重点試喫する。
// 通常の2番手と僅差なら、その回に注目した台にも票を入れる。
export const COMPARISON_MARGIN = 12;

export const STANDARD_SPEND = Object.freeze([2, 3, 2, 3]);
// 準備・提供・一度目の調整・最終。審査員が票を厚く入れたい工程は共通しない。
const JUDGE_PACE = {
  uezono: [[2, 4, 2, 2], [1, 5, 2, 2]],
  samechan: [[1, 3, 2, 4], [1, 2, 3, 4]],
  dr_charcoal: [[3, 2, 3, 2], [4, 2, 2, 2]],
  sensu: [[0, 3, 2, 5], [0, 2, 4, 4]],
  emil: [[1, 2, 4, 3], [2, 2, 4, 2]],
  da_silva: [[3, 4, 1, 2], [2, 4, 2, 2]],
};

export function judgeSpendPlan(progress, judge) {
  if (!progress?.personalBallots) return STANDARD_SPEND;
  // 保存済みの当日の卓の調子を使い、再挑戦で間合いを変え、再開時には同じ配点を再現する。
  const form = Object.values(progress.rivalForm || {});
  const pace = JUDGE_PACE[judge];
  const seat = Object.keys(JUDGE_PACE).indexOf(judge);
  return form[seat % form.length] > 0 ? pace[1] : pace[0];
}

export function roundPick(first, second, amount) {
  if (!amount) return { first: null, second: null, points: {} };
  if (amount === 1) return { first, second: null, points: { [first]: 1 } };
  return { first, second, points: { [first]: amount - 1, [second]: 1 } };
}

export function tournamentBallot(contestants, judgeIndex, round, scoreOf, tie, comparisonBallot, rivalForm) {
  const sorted = [...contestants].sort((a, b) => scoreOf(b) - scoreOf(a) || tie(a, b));
  const [first, second] = sorted;
  if (!comparisonBallot) return [first, second];
  const others = contestants.filter(id => id !== first);
  // その日のライバルの出来に合わせ、比較を始める卓順も挑戦ごとに変える。
  if (rivalForm) others.sort((a, b) => (rivalForm[b] ?? 0) - (rivalForm[a] ?? 0));
  const focus = others[(round + judgeIndex) % others.length];
  if (scoreOf(focus) + COMPARISON_MARGIN >= scoreOf(second)) {
    return [first, focus];
  }
  return [first, second];
}

// 3人のライバルに、普段どおりの1通りと好不調の担当が異なる6通り。
// セーブごとに開始位置と巡る向きを変え、好調な選手が続きにくい順に回す。同じ大会の連続した挑戦で同じ組を引かない。
const FORMS = [[0, 0, 0], [8, 0, -8], [-8, 8, 0], [0, -8, 8], [8, -8, 0], [0, 8, -8], [-8, 0, 8]];
export function drawRivalForm(rivals, weatherSeed, chapter, attempt) {
  const seed = Math.imul(weatherSeed >>> 0, 0x9e3779b1 ^ (chapter << 8)) >>> 0;
  const cycle = Math.floor((attempt - 1) / FORMS.length);
  const cycleSeed = (seed ^ Math.imul(cycle, 0x85ebca6b)) >>> 0;
  const stride = (cycleSeed >>> 31) === 0 ? 1 : FORMS.length - 1;
  // 一巡後は開始位置を2つ進める。前の周がどちら向きでも境目の二試合が重ならない。
  const start = seed % FORMS.length + 2 * cycle;
  const form = FORMS[(start + ((attempt - 1) % FORMS.length) * stride) % FORMS.length];
  return Object.fromEntries(rivals.map((id, i) => [id, form[i]]));
}

// その工程で元々ついた3人分の評価を、調子を考慮した順に配分する。
// 総評価を保ち、大差のある得意工程はそのまま。はじめの出来は別に審査する。
export function rivalScores(scores, form, share = 1) {
  if (!form) return scores; // 途中保存は旧来の評価で完走。
  const ids = Object.keys(scores);
  const values = Object.values(scores).sort((a, b) => b - a);
  const priority = id => scores[id] + (form[id] ?? 0);
  ids.sort((a, b) => priority(b) - priority(a) || scores[b] - scores[a]);
  const result = { ...scores };
  ids.forEach((id, i) => { result[id] = scores[id] + (values[i] - scores[id]) * share; });
  return result;
}
