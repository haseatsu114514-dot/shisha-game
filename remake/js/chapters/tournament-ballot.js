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

// ---------------------------------------------------------------- 接戦の配り方（VBD04）
// 2026-12-12 オーナー「割と投票が勝つ時は圧勝しちゃうのが気になる　接戦を演出したい」。
// 新しく始めた試合（progress.closeRace）は、票を2つ持つ。
// - 審査の票（progress.judged）: 今までどおり、各審査員が本命と2番手（比較票）に入れる。順位はこの票で決まる（勝率・調整は変わらない）。
// - 見せる票（progress.votes）: 持ち点の板・投票の演出・順位の計算に使う票。審査の票の今の順位を保ったまま、隣の順位との差を詰めて配る。
//   審査の票で大差でも、見せる票の差は小さい（差 0〜7 → 1点、8〜15 → 2点、16以上 → 3点）。
//   各審査員の持ち点（1回ごとの点と合計10点）は審査の票と同じで、点はなるべくその審査員が高く見た台へ入れる。
// 最後の回は、見せる票の順位を審査の票の最終順位と必ず同じにする（同点も作らない）。

/** 審査の票での差から、見せる票の隣の順位との差。 */
export const closeRaceGap = diff => diff <= 0 ? 0 : Math.min(3, 1 + Math.floor(diff / 8));
/** 最終評価だけの試合（FVO）。4・3・2・1 点の差は小さいので、差 1〜2 → 1点、3〜4 → 2点、5以上 → 3点にする。 */
export const finalOnlyGap = diff => diff <= 0 ? 0 : Math.min(3, Math.ceil(diff / 2));

/**
 * 見せる票の一回分を配る。
 * order: 審査の票での今の順位（id の配列。同点は各章の同点の決め方で並べた順）
 * judged: 審査の票の今の合計（基礎票を含む） / shown: 見せる票の今の合計（基礎票を含む・この回の前）
 * plan: [{ judge, amount, prefer: [その審査員がこの回に高く見た順の id] }]
 * fixed: この回に別に入る点（第1章の千須の最後の1点）。shown には含めず、並びの計算には含める
 * gapOf: 審査の票の差から見せる差を決める関数（既定は closeRaceGap）
 * capTop: 首位が2位から求める差より離れないようにする（最終評価だけの試合。途中の票の試合は今までどおり）
 * 返り値: { judge: { first, second, points } }。配れない時（最後の回で順位を合わせきれない時）は null
 */
export function closeRaceRound({ order, judged, shown, plan, final = false, fixed = {}, gapOf = closeRaceGap, capTop = false }) {
  const total = plan.reduce((n, row) => n + row.amount, 0);
  const now = id => (shown[id] || 0) + (fixed[id] || 0);
  const gaps = order.slice(0, -1).map((id, i) => {
    const gap = gapOf(judged[id] - judged[order[i + 1]]);
    return final ? Math.max(1, gap) : gap;
  });
  // 下の順位から、上が必要な差だけ上回るように最低限を積む。
  const lowest = gapsOf => {
    const v = {};
    for (let i = order.length - 1; i >= 0; i--) {
      const id = order[i];
      v[id] = i === order.length - 1 ? now(id) : Math.max(now(id), v[order[i + 1]] + gapsOf[i]);
    }
    return v;
  };
  let want = gaps, v = lowest(want);
  const need = v => order.reduce((n, id) => n + v[id] - now(id), 0);
  if (need(v) > total) { want = gaps.map(g => Math.min(g, 1)); v = lowest(want); }
  if (need(v) > total) {
    if (final) return null;
    // 途中の回は並びを合わせきれなくてもよい。差が開きすぎないよう、下の台から順に配る。
    v = Object.fromEntries(order.map(id => [id, now(id)]));
  }
  // 残りの点は、差を保ったまま並び全体を押し上げる（下の台ほど先に）。上の台との差を必要より縮めない所にだけ入れる。
  let left = total - need(v);
  const ideal = (() => {
    const offsets = {}; let off = 0;
    for (let i = order.length - 1; i >= 0; i--) { offsets[order[i]] = off; if (i > 0) off += want[i - 1]; }
    const sum = order.reduce((n, id) => n + now(id), 0) + total;
    const base = (sum - order.reduce((n, id) => n + offsets[id], 0)) / order.length;
    return Object.fromEntries(order.map(id => [id, base + offsets[id]]));
  })();
  // 最終評価だけの試合（capTop）では、首位は2位との差が求める差（最後の回は1点以上）を超えない時だけ入れる。
  const topRoom = () => order.length < 2 || v[order[0]] + 1 - v[order[1]] <= Math.max(want[0], final ? 1 : 0);
  const pickWith = (gapOf, top) => {
    let pick = null, best = -Infinity;
    order.forEach((id, i) => {
      if (i === 0 && !top) return;
      // 上の台との差が必要な差より小さくならない時だけ入れられる。
      if (i > 0 && v[order[i - 1]] - (v[id] + 1) < gapOf(i - 1)) return;
      const lack = ideal[id] - v[id];
      if (lack > best + 1e-9) { pick = id; best = lack; }
    });
    return pick;
  };
  while (left > 0) {
    // 求める差を保てる台が無い時は、並び（最後の回は同点なし）だけを保って下の台へ入れ、首位だけが離れすぎないようにする。
    const pick = capTop ? pickWith(i => want[i], topRoom()) ?? pickWith(i => Math.min(want[i], final ? 1 : 0), false) ?? order[0]
      : pickWith(i => want[i], true) ?? order[0];
    v[pick]++;
    left--;
  }
  // 台ごとに入れる点を、審査員の持ち点へ割り振る。各審査員は自分が高く見た台から入れる。
  const remain = Object.fromEntries(order.map(id => [id, v[id] - now(id)]));
  const result = Object.fromEntries(plan.map(row => [row.judge, {}]));
  const quota = Object.fromEntries(plan.map(row => [row.judge, row.amount]));
  for (let more = true; more;) {
    more = false;
    for (const row of plan) {
      if (!quota[row.judge]) continue;
      const id = row.prefer.find(c => remain[c] > 0) ?? order.find(c => remain[c] > 0);
      if (!id) continue;
      result[row.judge][id] = (result[row.judge][id] || 0) + 1;
      remain[id]--; quota[row.judge]--; more = true;
    }
  }
  return Object.fromEntries(plan.map(row => {
    const points = result[row.judge];
    const ranked = Object.keys(points).sort((a, b) => points[b] - points[a] || row.prefer.indexOf(a) - row.prefer.indexOf(b));
    return [row.judge, { first: ranked[0] ?? null, second: ranked[1] ?? null, points }];
  }));
}

/** 審査員ごとの票の表から、台ごとの合計（基礎票を含む）。 */
export function voteTotals(votes, judges, contestants, base = {}) {
  return Object.fromEntries(contestants.map(id => [id,
    (base[id] || 0) + judges.reduce((n, judge) => n + (votes?.[judge]?.[id] || 0), 0)]));
}

/**
 * 接戦の試合の一回分（VBD04）。picks（今までどおりの本命と2番手の票）を審査の票に足し、見せる票の配り方を返す。
 * 接戦でない試合（それ以前に始めた試合）は picks をそのまま返す。
 * rank: 審査の票の表を受けて、その章の順位どおりの id の配列を返す（同点の決め方も各章のまま）。
 */
export function closeRaceVotes(p, { judges, contestants, picks, prefer, amounts, final = false, rank, fixed = {} }) {
  if (!p?.closeRace) return picks;
  p.judged ||= Object.fromEntries(judges.map(judge => [judge, { ...p.votes[judge] }]));
  for (const judge of judges) {
    for (const [id, n] of Object.entries(picks[judge].points)) p.judged[judge][id] += n;
  }
  const judgedTotals = voteTotals(p.judged, judges, contestants, p.baseVotes);
  for (const [id, n] of Object.entries(fixed)) judgedTotals[id] += n;
  const shown = closeRaceRound({
    order: rank(p.judged), judged: judgedTotals, final, fixed, gapOf: p.finalOnly ? finalOnlyGap : closeRaceGap, capTop: !!p.finalOnly,
    shown: voteTotals(p.votes, judges, contestants, p.baseVotes),
    plan: judges.map(judge => ({ judge, amount: amounts[judge], prefer: prefer[judge] })),
  });
  if (shown) return shown;
  // 最後の回で並びを合わせきれない時（各章の通しの検査・極端な出来の揺れでも起きない）は、見せる票を審査の票へそろえる。
  // 各審査員の差し引きはこの回の持ち点と同じで、順位は必ず審査の票どおりになる（入れ直しで減る台が出ることがある）。
  return Object.fromEntries(judges.map(judge => {
    const points = {};
    for (const id of contestants) {
      const n = p.judged[judge][id] - p.votes[judge][id];
      if (n) points[id] = n;
    }
    const ranked = Object.keys(points).filter(id => points[id] > 0).sort((a, b) => points[b] - points[a]);
    return [judge, { first: ranked[0] ?? null, second: ranked[1] ?? null, points }];
  }));
}

// ---------------------------------------------------------------- 最終評価だけで決める（FVO）
// 2026-12-12 オーナー「中間で点数を入れるのはやめます。もう最終評価で決定にします。
// 中間でやったとしてもそこから挽回できる要素があまりないから」。
// 新しく始めた試合（progress.finalOnly）は、途中の回に票を入れない。最後に各審査員が4台を最終評価の順に並べ、
// 持ち点10点を上から 4・3・2・1 で配る（審査の票）。見せる票は接戦の配り方（VBD04）で同じ順位に配る。
export const FINAL_ONLY_POINTS = Object.freeze([4, 3, 2, 1]);

/** 審査員が上から並べた順（order）へ、持ち点 amount を 4・3・2・1 で配る。10点に満たない時は下の台から減らす。 */
export function finalOnlyPick(order, amount = 10) {
  const points = FINAL_ONLY_POINTS.slice(0, order.length);
  let over = points.reduce((sum, n) => sum + n, 0) - amount;
  for (let i = points.length - 1; i >= 0 && over > 0; i--) {
    const cut = Math.min(points[i], over);
    points[i] -= cut; over -= cut;
  }
  const picked = {};
  order.forEach((id, i) => { if (points[i] > 0) picked[id] = points[i]; });
  return { first: order[0] ?? null, second: points[1] > 0 ? order[1] ?? null : null, points: picked };
}

/** 最終評価だけの試合の途中の回。票は入れず、工程が進んだことだけを残す（保存の境界と再開の位置は今までどおり）。 */
export function passFinalOnlyRound(p, round, rounds) {
  if (!p?.finalOnly || round >= rounds - 1) return false;
  if ("lastVotes" in p) p.lastVotes = null; // 第2・3章の「この回の票」。第4章は持たない。
  // 途中の回は票なし（null）として残す。JSON保存の前後で同じ形にする。
  (p.roundVotes ||= [])[round] = null;
  p.voted++;
  return true;
}
