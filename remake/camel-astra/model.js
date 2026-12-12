// 距離は m、時間は秒。描画や音から独立し、同じ seed と入力列で再現できる。
// 外側が 1/120 秒ずつ step し、events を読んでから空にする。
export const LENGTH = 800;
export const FINAL = 200;
export const PERFECT = 0.13;
export const GOOD = 0.35;
const EPSILON = 1e-9; // 固定刻みを加算したときの判定端の丸め誤差。

export function createRace(level = 1, seed = 1) {
  return {
    level,
    seed: seed >>> 0,
    t: 0,
    distance: 0,
    rivalDistance: 0,
    speed: 0,
    rivalSpeed: 0,
    stamina: 100,
    held: false,
    boosting: false,
    exhausted: false,
    surge: 0,
    cue: { at: 2, lead: 1.35 },
    perfect: 0,
    good: 0,
    miss: 0,
    combo: 0,
    bestCombo: 0,
    duel: null,
    nextDuel: 2.75,
    duelWins: 0,
    duelLosses: 0,
    final: false,
    done: false,
    won: false,
    margin: null,
    events: [],
  };
}

function random(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}

function judge(s, grade) {
  s[grade]++;
  s.events.push(grade);
  if (grade === "miss") {
    s.combo = 0;
  } else {
    s.combo++;
    s.bestCombo = Math.max(s.bestCombo, s.combo);
    const perfect = grade === "perfect";
    const kick = (perfect ? 3.2 : 1.75) * (s.duel ? 1.35 : 1);
    s.stamina = Math.min(100, s.stamina + (perfect ? 9 : 5));
    s.speed += kick * 0.55;
    s.surge += kick;
  }
  // 次の合図は入力時刻によらず 120 BPM の拍に置く。終盤は間隔を詰める。
  const gap = (s.final ? 1.5 : 2.5) + (random(s) < 0.5 ? 0 : 0.5);
  const at = s.cue.at + gap;
  const lead = (s.final ? 0.85 : 1.1) + random(s) * 0.25;
  s.cue = { at, lead };
}

// 輪ひとつにつき判定は一度だけ。先に押し続けても次の輪には当たらない。
export function call(s) {
  if (s.done || !s.cue || s.t < s.cue.at - s.cue.lead) return;
  const error = Math.abs(s.t - s.cue.at);
  judge(s, error <= PERFECT + EPSILON ? "perfect" : error <= GOOD + EPSILON ? "good" : "miss");
}

export function whip(s, held) {
  if (!s.done) s.held = !!held;
}

function stamina(s, dt) {
  s.boosting = s.held && !s.exhausted;
  if (s.boosting) {
    s.stamina = Math.max(0, s.stamina - 17 * dt);
    if (!s.stamina) {
      s.boosting = false;
      s.exhausted = true;
      s.events.push("empty");
    }
  } else {
    s.stamina = Math.min(100, s.stamina + 3 * dt);
    if (s.exhausted && s.stamina >= 30) {
      s.exhausted = false;
      s.events.push("ready");
    }
  }
}

function rivalPace(s) {
  // カマルは並走中に粘る。競り負けるたびに消耗し、最後の直線で足が鈍る。
  const gap = s.distance - s.rivalDistance;
  const wave = Math.sin(s.t * 1.2) * 0.5;
  if (s.final) return 21.8 + s.level * 1.3 + wave - s.duelWins * 0.55;
  if (s.t < 2.75) return 18.8;
  if (s.duel) return 19.7 + s.level * 0.85 + 0.15 * gap;
  return 19.2 + s.level * 0.57 + wave + Math.max(-1.6, Math.min(2.6, gap * 0.54));
}

function duel(s) {
  const gap = s.distance - s.rivalDistance;
  if (!s.duel) {
    if (s.t >= s.nextDuel && Math.abs(gap) <= 3 && s.distance < LENGTH - 100) {
      s.duel = { start: s.t, end: s.t + 3 };
      s.events.push("duel");
    }
  } else if (s.t >= s.duel.end || Math.abs(gap) >= 5) {
    if (gap > 0) {
      s.duelWins++;
      s.events.push("win");
    } else {
      s.duelLosses++;
      s.events.push("lose");
    }
    s.duel = null;
    s.nextDuel = s.t + 5.5;
  }
}

export function step(s, dt) {
  if (s.done || !(dt > 0)) return;
  stamina(s, dt);
  const boost = s.boosting ? (s.final ? 4.9 : 3.6) : 0;
  // 残り20からは足が重くなる。使い切ると30まで回復するのを待つ。
  const fatigue = Math.max(0, 20 - s.stamina) * 0.11;
  const target = 18 + boost + s.surge - fatigue;
  s.speed += ((target - s.speed) * dt) / 0.36;
  s.rivalSpeed += ((rivalPace(s) - s.rivalSpeed) * dt) / 0.42;
  s.surge *= Math.exp(-dt / 0.72);

  // 先着した瞬間の距離差を記録。先に抜けたカマルもゴール後は走り続ける。
  const playerTime = (LENGTH - s.distance) / s.speed;
  const finished = playerTime <= dt;
  const rivalTime = (LENGTH - s.rivalDistance) / s.rivalSpeed;
  const first = Math.min(playerTime, rivalTime);
  if (s.margin === null && first <= dt) {
    s.margin = s.distance - s.rivalDistance + first * (s.speed - s.rivalSpeed);
  }
  dt = Math.min(dt, playerTime);
  s.distance += s.speed * dt;
  s.rivalDistance += s.rivalSpeed * dt;
  s.t += dt;
  if (!s.final && s.distance >= LENGTH - FINAL) {
    s.final = true;
    s.events.push("final");
  }
  if (s.cue) {
    // ゴール直前、輪が重なる前に走り抜けてしまう合図は出さない。
    const appear = s.cue.at - s.cue.lead;
    if (s.t - dt < appear && s.t >= appear && LENGTH - s.distance < 26 * (s.cue.lead + PERFECT)) {
      s.cue = null;
    } else if (s.t > s.cue.at + GOOD + EPSILON) {
      judge(s, "miss");
    }
  }
  duel(s);
  if (finished) {
    s.done = true;
    s.won = s.margin > 0;
    s.held = s.boosting = false;
    s.cue = null;
    s.events.push("finish");
  }
}
