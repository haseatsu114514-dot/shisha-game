// 雑念弾幕の難度表。舞台ごとに、予告つきの波を重み付きで一巡させる。
// DOM・保存状態に触れない純関数だけを置く。数値の根拠は docs/spec/steam_mind_and_patterns.md。

/** 舞台の格。rank は難度表の段、pressure は心の重圧（steam-mind.js）。 */
export const STEAM_STAGES = Object.freeze({
  practice: { rank: 0, pressure: 0 },
  local: { rank: 1, pressure: .05 },
  prefectural: { rank: 2, pressure: .1 },
  national: { rank: 3, pressure: .15 },
  world: { rank: 4, pressure: .2 },
  exhibition: { rank: 5, pressure: .25 },
});
const CHAPTER_STAGES = ["local", "local", "prefectural", "national", "world", "exhibition"];

/** cs.stage を明示すれば優先する（共通の大会runnerが設定で渡す口）。未指定の大会は章で決める。 */
export function steamStageOf(cs) {
  if (Object.hasOwn(STEAM_STAGES, cs?.stage ?? "")) return cs.stage;
  const chapter = Number(cs?.chapter);
  const knownChapter = Number.isInteger(chapter) && chapter >= 1 && chapter <= 5;
  if (cs?.mode === "tournament") return knownChapter ? CHAPTER_STAGES[chapter] : "local";
  return knownChapter && ["drill", "rehearsal", "practice"].includes(cs?.mode)
    ? CHAPTER_STAGES[chapter] : "practice";
}

// 章のない練習とチュートリアルは従来の calm。第1章は速度を据え置いて波の形を増やす。
// eased は救済（retryAssist）とチュートリアル。
export const STEAM_TABLES = Object.freeze([
  { id: "calm", rank: 0, spawnEvery: .46, speedScale: 1, objects: 2, waveEvery: 2.8, waveSpeed: 205, warn: .75,
    eased: { spawnEvery: .85, speedScale: .7, objects: 1, waveEvery: 4, waveSpeed: 140, warn: .75 },
    waves: { sweep: 1 } },
  { id: "local", rank: 1, spawnEvery: .46, speedScale: 1, objects: 2, waveEvery: 2.8, waveSpeed: 205, warn: .8,
    eased: { spawnEvery: .85, speedScale: .7, objects: 1, waveEvery: 4, waveSpeed: 140, warn: .85 },
    waves: { sweep: 3, fan: 2, rain: 2 } },
  { id: "stir", rank: 2, spawnEvery: .43, speedScale: 1.06, objects: 2, waveEvery: 2.6, waveSpeed: 219, warn: .76,
    eased: { spawnEvery: .82, speedScale: .735, objects: 1, waveEvery: 3.85, waveSpeed: 148, warn: .85 },
    waves: { sweep: 2, fan: 2, rain: 2, ribbon: 4 } },
  { id: "swell", rank: 3, spawnEvery: .4, speedScale: 1.12, objects: 2, waveEvery: 2.45, waveSpeed: 232, warn: .71,
    eased: { spawnEvery: .79, speedScale: .77, objects: 1, waveEvery: 3.7, waveSpeed: 156, warn: .82 },
    waves: { sweep: 1, fan: 2, rain: 1, ribbon: 3, pincer: 4 } },
  { id: "whirl", rank: 4, spawnEvery: .37, speedScale: 1.18, objects: 3, waveEvery: 2.3, waveSpeed: 245, warn: .66,
    eased: { spawnEvery: .76, speedScale: .805, objects: 1, waveEvery: 3.55, waveSpeed: 164, warn: .82 },
    waves: { sweep: 1, fan: 1, rain: 1, ribbon: 2, pincer: 3, ring: 5 } },
  { id: "storm", rank: 5, spawnEvery: .34, speedScale: 1.25, objects: 3, waveEvery: 2.15, waveSpeed: 258, warn: .62,
    eased: { spawnEvery: .73, speedScale: .84, objects: 1, waveEvery: 3.4, waveSpeed: 172, warn: .8 },
    waves: { sweep: 1, fan: 1, rain: 1, ribbon: 2, pincer: 2, ring: 3, diagonal: 5 } },
].map(table => Object.freeze({ ...table, eased: Object.freeze(table.eased), waves: Object.freeze(table.waves) })));

/** 舞台の格からその回の表を選ぶ。緩和は表の段を変えず、同じ表の eased 値で行う。 */
export function steamTableFor(stage) {
  const rank = (Object.hasOwn(STEAM_STAGES, stage) ? STEAM_STAGES[stage] : STEAM_STAGES.practice).rank;
  return STEAM_TABLES.find(table => table.rank === rank);
}

/** 一回の蒸らしで使う値。eased のときは表の eased を重ね、波の候補は同じ表のまま。 */
export function steamPace(table, eased = false) {
  const base = eased ? table.eased : table;
  return { spawnEvery: base.spawnEvery, speedScale: base.speedScale, objects: base.objects,
    waveEvery: base.waveEvery, waveSpeed: base.waveSpeed, warn: base.warn };
}

/** 一巡するまで引いた波を除外し、次の巡でも直前の波を続けて出さない。 */
export function createWaveSequence(table, random = Math.random) {
  const entries = Object.entries(table.waves);
  let remaining = [], last;
  return () => {
    if (!remaining.length) remaining = [...entries];
    const choices = remaining.length > 1 ? remaining.filter(([kind]) => kind !== last) : remaining;
    let chosen = choices[0];
    if (choices.length > 1) {
      let roll = random() * choices.reduce((sum, [, weight]) => sum + weight, 0);
      chosen = choices.find(([, weight]) => (roll -= weight) < 0) ?? choices.at(-1);
    }
    remaining.splice(remaining.indexOf(chosen), 1);
    last = chosen[0];
    return last;
  };
}

export const SWEEP_LANES = 9, RAIN_LANES = 12;
const FAN_SPREAD = .2, RING_COUNT = 10;
const RIBBON_AMPLITUDE = 23, RIBBON_RATE = 3.2;
export const waveDriftOffset = (drift, age) => drift * Math.sin(age * RIBBON_RATE);
const between = (random, lo, hi) => lo + random() * (hi - lo);
const clampTo = (value, lo, hi) => Math.max(lo, Math.min(hi, value));

/**
 * 予告の中身を決める。弾はまだ出さない。
 * sweep の乱数の順序（左右→隙間）は導入前の横なぎと同じ。
 */
export function planWave(kind, { width, height, hx, hy, random = Math.random }) {
  const sweepGap = () => {
    const gap = Math.floor(between(random, 2, 7));
    if (height < width) return gap;
    // 縦画面では反対側の帯まで遠いので、心の近くに通り道を置く。
    const lane = Math.floor(hy * SWEEP_LANES / height);
    return clampTo(gap, Math.max(2, lane - 2), Math.min(6, lane + 2));
  };
  if (kind === "pincer") {
    const gap = sweepGap();
    const shift = random() < .5 ? -1 : 1;
    const other = clampTo(gap + shift, 2, 6) === gap ? gap - shift : clampTo(gap + shift, 2, 6);
    return { kind, side: "both", gap, otherGap: other, leftFirst: random() < .5 };
  }
  if (kind === "rain" || kind === "diagonal") {
    const diagonal = kind === "diagonal";
    const slope = diagonal ? (random() < .5 ? -.38 : .38) : 0;
    const lane = (hx - slope * (hy - height / 2)) / (width / RAIN_LANES) - .5;
    const gap = clampTo(Math.round(lane + between(random, -2, 2)), 1, RAIN_LANES - 2);
    return diagonal ? { kind, side: "vertical", gap, slope, topFirst: random() < .5 } : { kind, side: "top", gap };
  }
  if (kind === "fan") {
    const edge = Math.floor(between(random, 0, 4));
    let x = edge === 0 ? -24 : edge === 1 ? width + 24 : between(random, 20, width - 20);
    let y = edge === 2 ? -24 : edge === 3 ? height + 24 : between(random, 20, height - 20);
    // 心の目の前から撃たない。近すぎる辺なら向かいの辺へ移す。
    if (Math.hypot(hx - x, hy - y) < 200) { if (edge < 2) x = width - x; else y = height - y; }
    return { kind, side: "point", x, y, angle: Math.atan2(hy - y, hx - x) };
  }
  if (kind === "ring") {
    let x = between(random, 60, width - 60), y = between(random, 50, height - 50);
    if (Math.hypot(hx - x, hy - y) < 220) { x = width - x; y = height - y; }
    if (Math.hypot(hx - x, hy - y) < 220) { x = hx < width / 2 ? width - 70 : 70; y = hy < height / 2 ? height - 60 : 60; }
    return { kind, side: "point", x, y, turn: random() * Math.PI * 2 / RING_COUNT };
  }
  return { kind: kind === "ribbon" ? kind : "sweep", side: Math.round(between(random, 0, 1)), gap: sweepGap() };
}

const sweepLanes = (gap, left, speed, width, height) => {
  const bullets = [];
  for (let i = 0; i < SWEEP_LANES; i++) {
    if (Math.abs(i - gap) <= 1) continue; // 予告を見て移動できる広さの安全な通り道
    bullets.push({ type: i % 2 ? "word" : "orb", x: left ? -20 : width + 20, y: (i + .5) * height / SWEEP_LANES, angle: left ? 0 : Math.PI, speed });
  }
  return bullets;
};

/** 予告どおりの弾を返す。位置は弾の中心。言葉は横に長いので、縦に並ぶ雨には使わない。 */
export function waveBullets(plan, { width, height, speed }) {
  if (plan.kind === "pincer") {
    const left = sweepLanes(plan.gap, true, speed * .88, width, height);
    const right = sweepLanes(plan.otherGap, false, speed * .88, width, height);
    const [first, second] = plan.leftFirst ? [left, right] : [right, left];
    return [...first, ...second.map(b => ({ ...b, delay: .42 }))];
  }
  if (plan.kind === "ribbon") {
    return sweepLanes(plan.gap, !plan.side, speed * .83, width, height)
      .map((b, i) => ({ ...b, type: i % 2 ? "orb" : "spark", drift: i % 2 ? -RIBBON_AMPLITUDE : RIBBON_AMPLITUDE, delay: i % 2 ? .2 : 0 }))
      .sort((a, b) => a.delay - b.delay);
  }
  if (plan.kind === "rain" || plan.kind === "diagonal") {
    const bullets = [];
    const diagonal = plan.kind === "diagonal", slope = plan.slope ?? 0;
    for (let volley = 0; volley < (diagonal ? 2 : 1); volley++) {
      const fromTop = !diagonal || (volley === 0) === plan.topFirst;
      const y = fromTop ? -20 : height + 20;
      const angle = fromTop ? Math.atan2(1, slope) : Math.atan2(-1, -slope);
      for (let i = 0; i < RAIN_LANES; i++) {
        if (Math.abs(i - plan.gap) <= 1 || (volley && i % 2 === 0)) continue;
        const x = (i + .5) * width / RAIN_LANES + slope * (y - height / 2);
        if (!diagonal) bullets.push({ type: "orb", x, y, angle, speed: speed * .8 });
        else bullets.push({ type: volley ? "spark" : "orb", x, y, angle, speed: speed * .87, delay: volley * .46 });
      }
    }
    return bullets;
  }
  if (plan.kind === "fan") {
    return [-2, -1, 0, 1, 2].map(i => ({ type: i === 0 ? "word" : "orb", x: plan.x, y: plan.y, angle: plan.angle + i * FAN_SPREAD, speed: speed * (i === 0 ? .72 : .9) }));
  }
  if (plan.kind === "ring") {
    return Array.from({ length: RING_COUNT * 2 }, (_, i) => {
      const echo = i >= RING_COUNT;
      return { type: echo ? "spark" : "orb", x: plan.x, y: plan.y,
        angle: plan.turn + (i + (echo ? .5 : 0)) * Math.PI * 2 / RING_COUNT, speed: speed * (echo ? .68 : .79), delay: echo ? .46 : 0 };
    });
  }
  return sweepLanes(plan.gap, !plan.side, speed, width, height);
}
