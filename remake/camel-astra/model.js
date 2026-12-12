// 距離は m、時間は秒。描画や音から独立し、同じ seed と入力列で再現できる。
// 外側が 1/120 秒ずつ step し、events を読んでから空にする。
export const LENGTH = 800;
export const FINAL = 200;
export const PERFECT = 0.13;
export const GOOD = 0.35;
const EPSILON = 1e-9; // 固定刻みを加算したときの判定端の丸め誤差。

// 先行、追い込み、一定のペース。描画のレーン順は最後まで変えない。
const profiles = [
  { id: "kamal", name: "カマル", start: 19.5, early: 1.2, kick: -0.21, phase: 0 },
  { id: "reef", name: "リーフ", start: 17.9, early: -1.3, kick: 0.23, phase: 2 },
  { id: "sabur", name: "サブール", start: 18.7, early: 0, kick: 0, phase: 4 },
];

export function createRace(level = 1, seed = 1) {
  // 調子の抽選で声掛けの乱数列を変えない。
  const draw = { seed: Math.imul(seed, 0x9e3779b1) };
  const rivals = profiles.map((profile, i) => ({
    ...profile,
    form: (random(draw) - 0.5) * 0.58,
    speed: 0,
    distance: 0,
    finishedAt: null,
    rank: i + 2,
    margin: null,
    duels: 0,
    losses: 0,
  }));
  return {
    level,
    seed: seed >>> 0,
    t: 0,
    distance: 0,
    rivals,
    order: ["player", ...rivals.map((r) => r.id)],
    rank: 1,
    finishedAt: null,
    speed: 0,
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
    lastDuelId: null,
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

function rivalPace(s, r) {
  const gap = s.distance - r.distance;
  const wave = Math.sin(s.t * 1.2 + r.phase) * 0.5;
  // 競り負けた相手は消耗する。最後の直線では位置に関係なく残した力で走る。
  if (r.distance >= LENGTH - FINAL) return 21.15 + s.level * 1.3 + r.kick + r.form + wave - r.losses * 0.3;
  if (s.t < 2.75) return r.start;
  if (s.duel?.id === r.id) return 19.7 + s.level * 0.85 + 0.15 * gap + r.form;
  const pace = 19.2 + s.level * 0.57 + r.early * (1 - r.distance / LENGTH) + r.form;
  return pace + wave + Math.max(-1.6, Math.min(2.6, gap * 0.54));
}

function advanceRival(s, r, dt) {
  r.speed += ((rivalPace(s, r) - r.speed) * dt) / 0.42;
  return (LENGTH - r.distance) / r.speed;
}

// 画面は自分がゴールした瞬間で止め、後続だけコピーで走り切らせる。
function finishRivals(s, dt) {
  for (const r of s.rivals) {
    if (r.finishedAt !== null) continue;
    const clock = { ...s };
    const runner = { ...r };
    let remaining;
    while ((remaining = advanceRival(clock, runner, dt)) > dt) {
      runner.distance += runner.speed * dt;
      clock.t += dt;
    }
    r.finishedAt = clock.t + remaining;
  }
}

function duel(s) {
  if (!s.duel) {
    if (s.t < s.nextDuel || s.distance >= LENGTH - 100) return;
    // 横並びならまだ競っていない相手を優先。決着まで同じ2頭を追う。
    let target = null;
    let best = Infinity;
    for (const r of s.rivals) {
      const gap = Math.abs(s.distance - r.distance);
      if (gap > 3) continue;
      const cost = gap + r.duels * 0.75 + (r.id === s.lastDuelId ? 1.5 : 0);
      if (cost < best) {
        best = cost;
        target = r;
      }
    }
    if (target) {
      target.duels++;
      s.duel = { id: target.id, start: s.t, end: s.t + 3 };
      s.events.push("duel");
    }
    return;
  }
  const r = s.rivals.find((r) => r.id === s.duel.id);
  const gap = s.distance - r.distance;
  // 寄り切った瞬間にカメラが引かないよう、差が開いても最低1.2秒は追う。
  if (s.t < s.duel.start + 1.2 || (s.t < s.duel.end && Math.abs(gap) < 5)) return;
  if (gap > 0) {
    s.duelWins++;
    r.losses++;
    s.events.push("win");
  } else {
    s.duelLosses++;
    s.events.push("lose");
  }
  s.lastDuelId = r.id;
  s.duel = null;
  s.nextDuel = s.t + 5.5;
}

// ゴール後の追い越しで順位が変わらないよう、通過した時刻を優先する。
function ahead(a, b) {
  if (a.finishedAt !== null || b.finishedAt !== null)
    return (a.finishedAt ?? Infinity) < (b.finishedAt ?? Infinity);
  return a.distance > b.distance;
}

function standings(s) {
  s.rank = 1;
  for (let i = 0; i < s.rivals.length; i++) {
    const r = s.rivals[i];
    r.rank = 1;
    if (ahead(r, s)) s.rank++;
    else r.rank++;
    for (let j = 0; j < i; j++) {
      const other = s.rivals[j];
      if (ahead(r, other)) other.rank++;
      else r.rank++;
    }
  }
  s.order[s.rank - 1] = "player";
  for (const r of s.rivals) s.order[r.rank - 1] = r.id;
}

export function step(s, dt) {
  if (s.done || !(dt > 0)) return;
  stamina(s, dt);
  const boost = s.boosting ? (s.final ? 4.9 : 3.6) : 0;
  // 残り20からは足が重くなる。使い切ると30まで回復するのを待つ。
  const fatigue = Math.max(0, 20 - s.stamina) * 0.11;
  // 競り勝った回数だけ最後の直線で伸びる。
  const target = 18 + boost + s.surge - fatigue + (s.final ? s.duelWins * 0.3 : 0);
  s.speed += ((target - s.speed) * dt) / 0.36;
  s.surge *= Math.exp(-dt / 0.72);

  const playerTime = (LENGTH - s.distance) / s.speed;
  const finished = playerTime <= dt;
  const elapsed = Math.min(dt, playerTime);
  for (const r of s.rivals) {
    const rivalTime = advanceRival(s, r, dt);
    if (r.finishedAt === null) {
      if (rivalTime <= elapsed) r.finishedAt = s.t + rivalTime;
      if (finished || r.finishedAt !== null) {
        // 各相手との着差はどちらかが先にゴールした瞬間の距離差。自分が先なら正。
        r.margin = s.distance - r.distance + Math.min(elapsed, rivalTime) * (s.speed - r.speed);
      }
    }
    r.distance += r.speed * elapsed;
  }
  s.distance += s.speed * elapsed;
  s.t += elapsed;
  if (finished) {
    s.finishedAt = s.t;
    finishRivals(s, dt);
  }
  standings(s);
  if (!s.final && s.distance >= LENGTH - FINAL) {
    s.final = true;
    s.events.push("final");
  }
  if (s.cue) {
    // ゴール直前、輪が重なる前に走り抜けてしまう合図は出さない。
    const appear = s.cue.at - s.cue.lead;
    if (s.t - elapsed < appear && s.t >= appear && LENGTH - s.distance < 26 * (s.cue.lead + PERFECT)) {
      s.cue = null;
    } else if (s.t > s.cue.at + GOOD + EPSILON) {
      judge(s, "miss");
    }
  }
  duel(s);
  if (finished) {
    s.done = true;
    s.won = s.rank === 1;
    s.margin = s.rivals.find((r) => r.rank === (s.won ? 2 : 1)).margin;
    s.held = s.boosting = false;
    s.cue = null;
    s.events.push("finish");
  }
}
