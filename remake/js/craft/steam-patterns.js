// 雑念弾幕の難度表。舞台ごとに、予告つきの波を決まった難度配分で一巡させる。
// DOM・保存状態に触れない純関数だけを置く。数値の根拠は docs/spec/steam_mind_and_patterns.md。

import { bloomPath } from "./steam-paths.js";
import { planConstellation, constellationShots } from "./steam-constellations.js";
import { isLineWave, planLineWave, lineWaveShots } from "./steam-lines.js";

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

// 章のない練習とチュートリアルは従来の calm。各章では狙い撃ちの頻度を抑え、規則のある波を主役にする。
// eased は救済（retryAssist）とチュートリアル。
export const STEAM_TABLES = Object.freeze([
  { id: "calm", rank: 0, spawnEvery: .46, speedScale: 1, objects: 2, waveEvery: 2.8, waveSpeed: 205, warn: .75,
    eased: { spawnEvery: .85, speedScale: .7, objects: 1, waveEvery: 4, waveSpeed: 140, warn: .75 },
    waves: { sweep: 1 } },
  { id: "local", rank: 1, spawnEvery: .56, speedScale: .83, objects: 1, waveEvery: 2.90, waveSpeed: 198, warn: 1.05,
    eased: { spawnEvery: 1.4, speedScale: .60, objects: 1, waveEvery: 4, waveSpeed: 140, warn: 1.2 },
    waves: { drop: 1, fan: 1, splitGate: 1, twinRanks: 2, rain: 2, sprout: 2, gateBeam: 2, twinBeam: 2, pinwheel: 3, staircase: 3 } },
  { id: "stir", rank: 2, spawnEvery: .53, speedScale: .89, objects: 1, waveEvery: 2.76, waveSpeed: 211, warn: 1,
    eased: { spawnEvery: 1.35, speedScale: .64, objects: 1, waveEvery: 3.85, waveSpeed: 148, warn: 1.15 },
    waves: { lantern: 1, fountain: 1, risingPosts: 1, stairCurtain: 2, beads: 2, kite: 2, stairBeam: 2, relayBeam: 2, swallow: 3, brickwork: 3 } },
  { id: "swell", rank: 3, spawnEvery: .50, speedScale: .96, objects: 2, waveEvery: 2.64, waveSpeed: 225, warn: .95,
    eased: { spawnEvery: 1.3, speedScale: .68, objects: 1, waveEvery: 3.7, waveSpeed: 156, warn: 1.1 },
    waves: { shell: 1, crown: 1, arrowRanks: 1, chevron: 2, comet: 2, arrowhead: 2, harpBeam: 2, combBeam: 2, pincer: 3, countersteps: 3 } },
  { id: "whirl", rank: 4, spawnEvery: .47, speedScale: 1.02, objects: 2, waveEvery: 2.55, waveSpeed: 238, warn: .90,
    eased: { spawnEvery: 1.25, speedScale: .72, objects: 1, waveEvery: 3.55, waveSpeed: 164, warn: 1.05 },
    waves: { snowflake: 1, ring: 1, splitBeam: 1, ramparts: 2, cascade: 2, vine: 2, mirrorBeam: 2, battens: 2, sunburst: 3, twoGates: 3 } },
  { id: "storm", rank: 5, spawnEvery: .44, speedScale: 1.08, objects: 2, waveEvery: 2.50, waveSpeed: 252, warn: .85,
    eased: { spawnEvery: 1.2, speedScale: .76, objects: 1, waveEvery: 3.4, waveSpeed: 172, warn: 1 },
    waves: { crescent: 1, lotus: 1, irisBeam: 1, diagonal: 2, hourglass: 2, butterfly: 2, diamondRanks: 2, portcullis: 2, crossRanks: 3, latticeBeam: 3 } },
].map(table => Object.freeze({ ...table, eased: Object.freeze(table.eased), waves: Object.freeze(table.waves) })));

/** 舞台の格からその回の表を選ぶ。緩和は表の段を変えず、同じ表の eased 値で行う。 */
export function steamTableFor(stage) {
  const rank = (Object.hasOwn(STEAM_STAGES, stage) ? STEAM_STAGES[stage] : STEAM_STAGES.practice).rank;
  return STEAM_TABLES.find(table => table.rank === rank);
}

/** 一回の蒸らしで使う値。eased のときは表の eased を重ね、波の候補は同じ表のまま。 */
export function steamPace(table, eased = false, roomMatch = false) {
  // 合言葉対戦は常に local。対戦APIの版を変えるまでは従来の出現間隔・速度を保つ。
  if (roomMatch && !eased) {
    return { spawnEvery: .60, speedScale: .80, objects: 1, waveEvery: 3.1, waveSpeed: 190, warn: 1.05 };
  }
  const base = eased ? table.eased : table;
  return { spawnEvery: base.spawnEvery, speedScale: base.speedScale, objects: base.objects,
    waveEvery: base.waveEvery, waveSpeed: base.waveSpeed, warn: base.warn };
}

// 10枠中、導入3・標準5・難所2。短い蒸らしでも同じ枠数なら同じ難度を通る。
const WAVE_LEVELS = [1, 2, 2, 3, 1, 2, 3, 2, 1, 2];

export function waveTiming(table, pace, kind) {
  const level = table.rank ? table.waves[kind] : undefined;
  return { warn: pace.warn + (level === 1 ? .12 : 0), speed: pace.waveSpeed * (level === 1 ? .94 : level === 3 ? 1.04 : 1) };
}

export function createWaveSequence(table, random = Math.random) {
  const kinds = Object.keys(table.waves);
  if (kinds.length === 1) return () => kinds[0];
  let remaining = [], last;
  return () => {
    if (!remaining.length) remaining = [...kinds];
    const level = WAVE_LEVELS[kinds.length - remaining.length];
    const sameLevel = remaining.filter(kind => table.waves[kind] === level);
    const otherShape = last ? sameLevel.filter(kind => isLineWave(kind) !== isLineWave(last)) : [];
    const choices = otherShape.length ? otherShape : sameLevel;
    const kind = choices.length === 1 ? choices[0] : choices[Math.floor(random() * choices.length)];
    remaining.splice(remaining.indexOf(kind), 1);
    last = kind;
    return kind;
  };
}

export const SWEEP_LANES = 9, RAIN_LANES = 12;
const TAU = 2 * Math.PI;
const between = (random, lo, hi) => lo + random() * (hi - lo);
const clampTo = (value, lo, hi) => Math.max(lo, Math.min(hi, value));

// 角度は進行方向、delay は同じ予告から何秒遅れて発射するか。
// 左右の房を同じ時刻・同じ高さから落とす。章のない練習の横なぎは独立。
const GARLANDS = {
  twinRanks: 2, stairCurtain: 2, pincer: 2, ramparts: 3, crossRanks: 4,
};
const RAIN_WAVES = {
  rain: { rows: 2 }, beads: { rows: 3 }, chevron: { rows: 2 }, cascade: { rows: 3 }, diagonal: { rows: 2 },
};
const POINT_WAVES = {
  fan:      { spokes: 12, rows: 2 },
  fountain: { spokes: 12, rows: 3 },
  crown:    { spokes: 18, rows: 2 },
};
const BLOOMS = {
  ring:  { outer: 14, inner: 10 },
  lotus: { outer: 28, inner: 6 },
};

const PRACTICE_EDGES = ["left", "right", "top", "bottom"];
/** 章のある回の補助弾も上から。心が上の縁に近いときは発射点を遠ざける。 */
export function aimedEntry(width, height, hx, hy, chapterWave, random = Math.random) {
  const side = chapterWave ? "top" : PRACTICE_EDGES[Math.floor(random() * PRACTICE_EDGES.length)];
  const horizontal = side === "left" || side === "right";
  const x = horizontal ? (side === "left" ? -24 : width + 24)
    : chapterWave ? clampTo(hx + between(random, -96, 96), 20, width - 20) : between(random, 20, width - 20);
  const y = horizontal ? between(random, 20, height - 20)
    : chapterWave ? Math.min(-24, hy - 200) : side === "top" ? -24 : height + 24;
  return { x, y, angle: Math.atan2(hy - y, hx - x) };
}

export function planWave(kind, { width, height, hx, hy, random = Math.random, gapScale = 1 }) {
  if (kind === "fallingStars" || kind === "passingStars") {
    return { kind, opening: true, side: "top",
      openingX: width / 2, halfGap: width * .25 };
  }
  const stars = planConstellation(kind, width, hx, random, gapScale);
  if (stars) return stars;
  const line = planLineWave(kind, width, hx, random);
  if (line) return line;
  if (Object.hasOwn(BLOOMS, kind)) {
    // 輪と花は左右揃って上から落ちる。二つの模様の間に一本の道を通す。
    const radius = Math.min(width * .14, height * .18);
    const halfGap = kind === "ring" ? 52 : 44;
    const margin = 2 * radius + halfGap + 28;
    const openingX = clampTo(hx + between(random, -65, 65), margin, width - margin);
    return { kind, side: "top", openingX, halfGap, radius };
  }
  if (Object.hasOwn(POINT_WAVES, kind)) {
    // 心が上端にいても左右が欠けにくい位置から真下へ扇を開く。
    const margin = Math.min(212, width * .41);
    const x = clampTo(hx + between(random, -42, 42), margin, width - margin);
    return { kind, side: "point", x, y: Math.min(-20, hy - 200), angle: Math.PI / 2 };
  }
  if (Object.hasOwn(GARLANDS, kind)) {
    const margin = Math.min(225, width * .36);
    const openingX = clampTo(hx + between(random, -32, 32), margin, width - margin);
    return { kind, side: "top", openingX, halfGap: kind === "twinRanks" ? 70 : kind === "crossRanks" ? 48 : 60 };
  }
  if (Object.hasOwn(RAIN_WAVES, kind)) {
    const slope = kind === "diagonal" ? (random() < .5 ? -.30 : .30) : 0;
    const lane = (hx - slope * (hy - height / 2)) / (width / RAIN_LANES) - .5;
    const gap = clampTo(Math.round(lane + between(random, -1.5, 1.5)), 2, RAIN_LANES - 3);
    return { kind, side: "top", gap, slope };
  }
  const side = Math.round(random());
  let gap = Math.floor(between(random, 2, 7));
  const lane = Math.floor(hy * SWEEP_LANES / height);
  if (height >= width) gap = clampTo(gap, Math.max(2, lane - 2), Math.min(6, lane + 2));
  return { kind, side, gap };
}

function practiceSweep(plan, width, height, speed) {
  const bullets = [], left = plan.side === 0;
  for (let lane = 0; lane < SWEEP_LANES; lane++) {
    if (Math.abs(lane - plan.gap) < 2) continue;
    bullets.push({ type: lane % 2 ? "crystal" : "orb", x: left ? -20 : width + 20,
      y: (lane + .5) * height / SWEEP_LANES, angle: left ? 0 : Math.PI, speed });
  }
  return bullets;
}

// 一対の曲線を同じ間隔でサンプリング。左右を反転しても同じ列は一枚の層で動く。
function garland(plan, width, speed) {
  const { kind, openingX, halfGap } = plan, shots = [];
  const span = Math.min(openingX, width - openingX) - halfGap - 30;
  const n = Math.min(kind === "crossRanks" ? 7 : 10, Math.floor(span / 21) + 1);
  for (let row = 0; row < GARLANDS[kind]; row++) {
    const odd = row % 2;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      let delay = row * .32, depth;
      switch (kind) {
        case "twinRanks": depth = 32 * (1 + Math.cos(Math.PI * t)); break;
        case "stairCurtain":
          delay = row * .48 + .16 * Math.floor(i / 2);
          depth = 4 * (i % 2);
          break;
        case "pincer":
          delay = row * .48;
          depth = 24 * (1 + (odd ? 1 : -1) * Math.sin(Math.PI * t));
          break;
        case "ramparts": depth = 38 * Math.abs(Math.cos(TAU * t)); break;
        case "crossRanks": depth = 32 + 30 * Math.cos(TAU * t + row * Math.PI / 2); break;
      }
      for (const sign of [-1, 1]) {
        shots.push({ type: odd ? "spark" : "orb", x: openingX + sign * (halfGap + 16 + span * t),
          path: { sign, curtain: 38 * (1 - t) ** 2, phase: t * TAU + row * Math.PI },
          y: -20 - depth, angle: Math.PI / 2, speed: speed * .88, delay });
      }
    }
  }
  return shots;
}

function rainCurtain(plan, width, height, speed) {
  const { kind, gap, slope } = plan, bullets = [];
  for (let row = 0; row < RAIN_WAVES[kind].rows; row++) {
    for (let lane = 0; lane <= RAIN_LANES - 1; lane += .5) {
      if (Math.abs(lane - gap) < 2) continue;
      const bank = Math.abs(lane - gap) - 2;
      let delay = row * .32, depth = 0;
      // 雨は二重の弧、すだれは編み目、山形は先頭と後端を反転して菱形に。
      if (kind === "rain") depth = 30 * (1 - Math.cos(bank * Math.PI / 4));
      if (kind === "beads") depth = 22 * ((2 * lane + row) % 2);
      if (kind === "chevron") {
        delay = row * .64;
        depth = 7 * (row ? 8 - bank : bank);
      }
      if (kind === "cascade") depth = 32 * (1 - Math.cos(lane * Math.PI / 3 + row * TAU / 8));
      if (kind === "diagonal") {
        delay = row * .48;
        depth = 10 * Math.abs(lane - 5.5);
      }
      const y = -20 - depth;
      bullets.push({ type: row % 2 ? "spark" : "orb", x: (lane + .5) * width / RAIN_LANES + slope * (y - height / 2),
        path: { rain: kind === "diagonal" ? 0 : 30, slope },
        y, angle: Math.atan2(1, slope), speed: speed * .83, delay });
    }
  }
  return bullets;
}

function pointBloom(plan, width, speed) {
  const { kind, x, y, angle } = plan, { spokes, rows } = POINT_WAVES[kind];
  const bullets = [];
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < spokes; i++) {
      const ray = i - (spokes - 1) / 2;
      // 内側の二筋は必ず中心から .28rad 以上離す。扇は閉じ、噴水は開き、王冠の山谷は交替。
      const index = Math.abs(ray) - .5;
      const t = index / (spokes / 2 - 1);
      let spread = .28 + t * .58, scale = .86;
      if (kind === "fan") spread += .06 * (1 - t) + (row ? 0 : .12);
      if (kind === "fountain") {
        spread += row * (.04 + t * .06);
        scale = .76 + row * .09;
      }
      if (kind === "crown") {
        spread += row * .06;
        scale = .86 + .11 * Math.cos(3 * Math.PI * t + row * Math.PI);
      }
      bullets.push({ type: row % 2 ? "spark" : "orb", x, y, angle: angle + Math.sign(ray) * spread,
        path: { fan: kind === "fan" ? 1.5 : kind === "fountain" ? 2 : 2.5,
          sign: -Math.sign(ray), axis: x, top: y, ray: t, span: Math.min(x, width - x) - 12, phase: row * .85 },
        speed: speed * scale, delay: row * .32 });
    }
  }
  return bullets;
}

function flowerRanks(plan, height, speed) {
  const { kind, radius, openingX, halfGap } = plan;
  const angle = Math.PI / 2;
  const centerY = -radius - 18;
  const delay = (height / 2 + radius + 18) / speed * (1 / .82 - 1 / .96);
  const bullets = [];
  for (const sign of [-1, 1]) {
    const centerX = openingX + sign * (halfGap + radius + 16);
    for (const [layer, count] of Object.entries(BLOOMS[kind])) {
      const inner = layer === "inner";
      for (let i = 0; i < count; i++) {
        const phase = i * TAU / count;
        // 輪は波打つ縁、蓮は七弁と六つの花芯。後発の内輪が盤の中央で外輪と重なる。
        const theta = phase + (inner ? Math.PI / count : 0);
        const r = kind === "lotus"
          ? radius * (inner ? .34 : .79 + .21 * Math.cos(7 * theta))
          : radius * (inner ? .51 : .92 + .08 * Math.cos(7 * theta));
        bullets.push({ type: inner ? "spark" : "orb", x: centerX + sign * r * Math.cos(theta),
          path: bloomPath(plan, sign, r * Math.cos(theta) / radius, r * Math.sin(theta) / radius, inner),
          y: centerY + r * Math.sin(theta), angle, speed: speed * (inner ? .96 : .82), delay: inner ? delay : 0 });
      }
    }
  }
  return bullets.sort((a, b) => a.delay - b.delay);
}

/** 拍の合間に模様の両岸をなぞる結晶。主模様が決めた切れ目・傾き・発射元を使う。 */
export function crystalPair(plan, width, height, speed) {
  return [-1, 1].map(sign => {
    if (plan.side === "point") {
      return { x: plan.x, y: plan.y, angle: plan.angle + sign * .68, speed };
    }
    const up = plan.side === "bottom";
    const slope = plan.slope || 0, y = up ? height + 20 : -20;
    const opening = plan.openingX ?? (plan.gap + .5) * width / RAIN_LANES;
    const clearance = plan.halfGap != null ? plan.halfGap + 18 : 2 * width / RAIN_LANES;
    const x = opening + sign * clearance + slope * (y - height / 2);
    return { x, y, angle: up ? Math.atan2(-1, -slope) : Math.atan2(1, slope), speed };
  });
}

/** 予告も発射も同じ弾列を使う。時間差のある波は必ず発射順に返す。 */
export function waveBullets(plan, { width, height, speed }) {
  if (plan.opening) {
    // 盤面の外側を三つの星が時間差で通る。主模様が始まる前に中央で動き出せる。
    const shots = [];
    for (let i = 0; i < 3; i++) for (const sign of [-1, 1]) {
      const offset = plan.kind === "passingStars" ? .43 - i * .06 : i === 1 ? .31 : .40;
      shots.push({ type: i === 1 ? "orb" : "spark", x: width * (.5 + sign * offset),
        path: { sign, star: plan.kind === "passingStars" ? 25 : i === 1 ? -23 : 38 },
        y: -18, angle: Math.PI / 2, speed, delay: i * .16 });
    }
    return shots;
  }
  if (plan.constellation) return constellationShots(plan, width, height, speed);
  if (plan.line) return lineWaveShots(plan, width, height, speed);
  if (plan.side === "point") return pointBloom(plan, width, speed);
  if (Object.hasOwn(BLOOMS, plan.kind)) return flowerRanks(plan, height, speed);
  if (plan.kind === "sweep") return practiceSweep(plan, width, height, speed);
  const shots = Object.hasOwn(RAIN_WAVES, plan.kind) ? rainCurtain(plan, width, height, speed)
    : garland(plan, width, speed);
  return shots.sort((a, b) => (a.delay ?? 0) - (b.delay ?? 0));
}
