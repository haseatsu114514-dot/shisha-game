// 炭焼きの判定・性能・タイミング表示。判定と誤差を同じ取り出し時刻から求める。
// 炭は一部に火が入った状態から始め、全面がオレンジに焼け上がった取り頃に合図を出す。
// 早取り＝黒い面が残る（焼けムラ・えぐみ）で重め、
// 遅取り＝炭が小さく減り熱が落ちるだけなので軽め（現実でも焼きすぎで香りが飛ぶわけではない）。

/** 炭焼きの調整値はここに集約（数値は仮。オーナーが実プレイで調整する前提）。 */
export const HEAT_TUNING = {
  startBurn: 0.82,          // 開始時に着火画像を重ねる割合（見た目）
  windowBase: 0.5,          // 取り出し窓（ジャスト帯）の基準の広さ（秒）。能力・体調・チュートリアルで変わる
  versusWindowBase: 0.30,   // 水煙VS。補正は本編と同じ順で掛ける
  superiorTongBonus: 0.05,  // 上物トング（くじ景品）所持で窓へ加える秒。「取り頃が少し長くなる」効果
  earlyPenalty: { raw: 15, early: 45 }, // 早取りの得点（黒い面が残る＝重め）
  autoDropScore: 14,       // 自動落下は生焼けの早取りより低い
  latePenalty: { hot: 80, over: 68 },   // 遅取りの得点（炭が減る・熱が落ちるだけ＝軽め）
  readyRange: [4.2, 7.4],   // 取り頃が始まるまでの秒（炭ごとに抽選。チュートリアルは1.25倍）
  readyGap: 0.75,           // CRN09: 隣り合う炭の取り頃の開き始めを、この秒だけは離す（同時に開いて腕前で取れない、を無くす。基準の窓0.5秒＋0.25秒）
  autoDrop: 1.75,           // 取り頃の何倍の時間で、灰になって勝手に落ちるか
};

/**
 * CRN09: 炭ごとの取り頃（開き始めの秒）を、隣り合う差が gap 以上になるようにずらす。
 * 炭の並び（どれが先に焼けるか）はランダムのまま。遅い方を後ろへずらすだけで、早くはしない。
 */
export function spaceReadyTimes(times, gap) {
  const order = times.map((t, i) => [t, i]).sort((a, b) => a[0] - b[0]);
  const spaced = times.slice();
  for (let k = 1; k < order.length; k++) {
    const prev = spaced[order[k - 1][1]], i = order[k][1];
    if (spaced[i] - prev < gap) spaced[i] = prev + gap;
  }
  return spaced;
}

export const HEAT_GRADES = {
  raw: { label: "生焼け", stamp: "黒い面だらけ", kind: "bad", score: HEAT_TUNING.earlyPenalty.raw, hp: -35, hs: -20, su: -30, br: -15, ar: 0 },
  early: { label: "焼けムラ", stamp: "黒い面残り", kind: "miss", score: HEAT_TUNING.earlyPenalty.early, hp: -20, hs: -10, su: -20, br: -15, ar: 10 },
  pre: { label: "焼け上がり前", stamp: "オレンジが広がる", kind: "good", score: 78, hp: 0, hs: 12, su: -5, br: -8, ar: 14 },
  just: { label: "ジャスト", stamp: "オレンジに焼け上がる", kind: "just", score: 100, hp: 20, hs: 30, su: 15, br: 0, ar: 15 },
  hot: { label: "ひと息遅れ", stamp: "白い灰がまわる", kind: "good", score: HEAT_TUNING.latePenalty.hot, hp: 10, hs: 6, su: 4, br: 8, ar: 0 },
  over: { label: "待ちすぎ", stamp: "炭が減る", kind: "bad", score: HEAT_TUNING.latePenalty.over, hp: -10, hs: -8, su: -10, br: 4, ar: -2 },
};

/** 取り出した各炭の焼け具合から、一台分の火力を得る。焼成記録のない台は標準。 */
export function heatPowerFromPicks(picks) {
  if (!Array.isArray(picks) || !picks.length) return 50;
  return 50 + picks.reduce((sum, phase) => sum + (HEAT_GRADES[phase]?.hp ?? 0), 0) / picks.length;
}

/**
 * 熱管理の交換で、焼いておいた炭をトングで持ってくる（#2213）。焼け具合は最初の炭焼きの結果を引き継ぐ。
 * 成長スキル K11「火の番」は、持ってくる炭の焼け具合をジャストへ向けて1段よくする（オーナー判断 2026-11-04 案1）。
 * 早い側は 生焼け→焼けムラ→焼け上がり前→ジャスト、遅い側は 待ちすぎ→ひと息遅れ→ジャスト。ジャストより上には行かない。
 */
export const FIRE_KEEPER_STEP = Object.freeze({ raw: "early", early: "pre", pre: "just", just: "just", hot: "just", over: "hot" });
export function replacementCoals(batch, count, { fireKeeper = false } = {}) {
  const graded = batch?.length ? batch.map(g => fireKeeper ? FIRE_KEEPER_STEP[g] ?? g : g) : null;
  return { batch: graded, picks: graded ? Array.from({ length: count }, (_, i) => graded[i % graded.length]) : [] };
}

/** 旧goodsの正式名も保持。複数所持で重複せず、通常幅への加算は倍率計算後に1回だけ。 */
export function coalJustSeconds(windowMultiplier, tutorial = false, goods = [], versus = false) {
  const superior = goods.some(good => good?.name === "ステンレストング（上物）");
  const base = versus ? HEAT_TUNING.versusWindowBase : HEAT_TUNING.windowBase;
  return base * windowMultiplier * (tutorial ? 1.5 : 1) + (superior ? HEAT_TUNING.superiorTongBonus : 0);
}

/** 光と入力を同じ秒数で比較。終了ちょうどが比率への変換誤差でジャストに戻らないようにする。 */
export function phaseOf(elapsed, width, start = 1) {
  if (elapsed < 0.35 * start) return "raw";
  if (elapsed < 0.7 * start) return "early";
  if (elapsed < start) return "pre";
  if (elapsed < start + width) return "just";
  if (elapsed < 1.3 * start + width) return "hot";
  return "over";
}

/** 理想は既存のジャスト判定帯の中央。体調・能力・チュートリアルの幅も共通で使う。 */
export function evaluateCoalTiming(elapsedSeconds, justStartSeconds, justSeconds, { automatic = false, versusBalance = false } = {}) {
  // 本編・旧APIの合言葉は境界での浮動小数点の丸め方も従来どおり。
  const phase = automatic ? "over" : versusBalance ? phaseOf(elapsedSeconds, justSeconds, justStartSeconds)
    : phaseOf(elapsedSeconds / justStartSeconds, justSeconds / justStartSeconds);
  const idealSeconds = justStartSeconds + justSeconds / 2;
  const grade = HEAT_GRADES[phase];
  return {
    phase, elapsedSeconds, idealSeconds, errorSeconds: elapsedSeconds - idealSeconds,
    // 画面の反応時間はフラッシュ開始基準。会心・集計用の誤差は従来どおり判定帯の中央基準。
    flashSeconds: automatic ? null : elapsedSeconds - justStartSeconds,
    rating: phase === "just" ? "PERFECT" : grade.kind === "good" ? "GOOD" : "MISS",
    label: grade.label, score: automatic ? HEAT_TUNING.autoDropScore : grade.score,
  };
}

export function formatFlashTime(flashSeconds) {
  if (flashSeconds == null) return "自動";
  const seconds = Math.abs(flashSeconds).toFixed(2);
  return seconds === "0.00" ? "0.00秒" : `${seconds}秒${flashSeconds < 0 ? "前" : "後"}`;
}

export function formatTimingError(errorSeconds) {
  const seconds = Math.abs(errorSeconds).toFixed(2);
  if (seconds === "0.00") return "0.00秒（ほぼ一致）";
  return `${seconds}秒${errorSeconds < 0 ? "早い" : "遅い"}`;
}

/** 精度は従来の炭焼きスコアそのもの。表示専用の別の採点を作らない。 */
export function summarizeCoalTimings(timings) {
  return {
    accuracy: Math.round(timings.reduce((sum, timing) => sum + timing.score, 0) / timings.length),
    meanAbsoluteError: timings.reduce((sum, timing) => sum + Math.abs(timing.errorSeconds), 0) / timings.length,
  };
}
