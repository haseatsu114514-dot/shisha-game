// 距離は m、時間は秒。描画や音から独立し、同じ seed と入力列で再現できる。
// 外側が 1/120 秒ずつ step し、events を読んでから空にする。
export const LENGTH = 800;
export const FINAL = LENGTH / 4;
export const PERFECT = 0.13;
export const GOOD = 0.35;
// 競り勝ちボーナス（#5470、#5558で増量）: ムチ約1.4秒分（17/秒）のスタミナが戻る。声の PERFECT（+16）より大きく、疲労圏（20未満）からでも立て直せる量。
export const DUEL_WIN_STAMINA = 24;
const EPSILON = 1e-9; // 固定刻みを加算したときの判定端の丸め誤差。

// 3秒の競り合いのどこで仕掛けるか。加速にかかる時間を考慮し、前半型ほど上げ幅を抑える。
export const DUEL_LENGTH = 3;
export const ATTACK_LENGTH = 1.5;
export const profiles = [
  { id: "kamal", name: "カマル", style: "先行勝負", start: 19.5, early: 1.2, kick: -0.21, phase: 0,
    attackAt: 0, attack: 0.65, rest: -0.91 },
  { id: "reef", name: "リーフ", style: "追い込み", start: 17.9, early: -1.3, kick: 0.23, phase: 2,
    attackAt: 1.5, attack: 1.3, rest: -1.3 },
  { id: "sabur", name: "サブール", style: "中盤勝負", start: 18.7, early: 0, kick: 0, phase: 4,
    attackAt: 0.75, attack: 0.5, rest: -0.85 },
];

// 相手の走り、砂煙、操作盤が同じ時計を参照する。仕掛けの始点の 0 は有効。
export function attackProgress(s) {
  if (!s.duel) return null;
  const rival = s.rivals.find((r) => r.id === s.duel.id);
  return attackPhase(rival, s.t - s.duel.start);
}

export function attackPhase(rival, t) {
  const elapsed = t - rival.attackAt;
  return elapsed < -EPSILON || elapsed >= ATTACK_LENGTH - EPSILON ? null : Math.max(0, elapsed / ATTACK_LENGTH);
}

export function createRace(level = 1, seed = 1, { id: cup = "practice", length = LENGTH, skill = null } = {}) {
  // 調子の抽選で声掛けの乱数列を変えない。
  const draw = { seed: Math.imul(seed, 0x9e3779b1) };
  const rivals = profiles.map((profile, i) => ({
    ...profile,
    form: (random(draw) - 0.5) * 0.58,
    speed: 0,
    stamina: 100,
    distance: 0,
    finishedAt: null,
    rank: i + 2,
    margin: null,
    duels: 0,
    losses: 0,
  }));
  return {
    level,
    length,
    finalFrom: length / 4,
    cup,
    seed: seed >>> 0,
    draw: { seed: seed >>> 0 },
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
    skill,
    skillUsed: false,
    cue: { at: 2, lead: 1.35 },
    perfect: 0,
    good: 0,
    miss: 0,
    badCalls: 0,
    presses: [],
    spam: 0,
    whips: 0,
    whipTime: 0,
    spurtWhip: 0,
    emptyWhip: 0,
    combo: 0,
    bestCombo: 0,
    splits: [],
    earlyMiss: 0,
    lastEarly: false,
    duel: null,
    lastDuelId: null,
    nextDuel: 2.75,
    counters: 0,
    duelWins: 0,
    duelLosses: 0,
    final: false,
    photo: null,
    fx: [],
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

// 瞬間回復の共通処理。実際に戻った量だけを描画側への fx として積む（上限で消えた分は見せない）。
function recover(s, amount, source) {
  const before = s.stamina;
  s.stamina = Math.min(100, s.stamina + amount);
  if (s.stamina > before) s.fx.push({ type: "recover", source, amount: s.stamina - before });
}

function judge(s, grade) {
  s[grade]++;
  s.events.push(grade);
  if (grade === "miss") {
    s.lastEarly = s.t < s.cue.at;
    if (s.lastEarly) s.earlyMiss++;
    s.combo = 0;
  } else {
    s.combo++;
    s.bestCombo = Math.max(s.bestCombo, s.combo);
    const perfect = grade === "perfect";
    // 同じ輪で二度は発動しない。ムチを離した直後や、息切れ中は対象外。
    const breakthrough = perfect && s.duel && s.held && s.boosting;
    if (breakthrough) s.events.push("breakthrough");
    const kick = (perfect ? 3.2 : 1.75) * (s.duel ? 1.35 : 1) + (breakthrough ? 1.6 : 0);
    recover(s, perfect ? 16 : 9, grade);
    s.speed += kick * 0.55;
    s.surge += kick;
  }
  // 次の合図は入力時刻によらず 120 BPM の拍に置く。終盤は間隔を詰める。
  const gap = (s.final ? 1.5 : 2.5) + (random(s.draw) < 0.5 ? 0 : 0.5);
  const at = s.cue.at + gap;
  const lead = (s.final ? 0.85 : 1.1) + random(s.draw) * 0.25;
  s.cue = { at, lead };
}

// 輪ひとつにつき判定は一度だけ。先に押し続けても次の輪には当たらない。
export function call(s) {
  if (s.done) return;
  const error = s.cue ? Math.abs(s.t - s.cue.at) : Infinity;
  if (error > GOOD + EPSILON) {
    // 本編の連打判定。1.5秒間に無駄な声が3回以上なら、3回目から数える。
    s.badCalls++;
    if (s.presses.length === 2 && s.t - s.presses.shift() <= 1.5 + EPSILON) s.spam++;
    s.presses.push(s.t);
  }
  if (!s.cue || s.t < s.cue.at - s.cue.lead) return;
  judge(s, error <= PERFECT + EPSILON ? "perfect" : error <= GOOD + EPSILON ? "good" : "miss");
}

// 仕掛けに反応して押した時だけ。押しっぱなしや連打で延長しない。
export function canCounter(s) {
  return s.stamina > 0 && !s.exhausted && s.duel?.counterUntil === undefined && attackProgress(s) !== null;
}

export function countering(s) {
  return s.held && s.t + EPSILON < (s.duel?.counterUntil ?? 0);
}

export function whip(s, held) {
  if (s.done) return;
  if (!s.held && held) {
    s.whips++;
    if (canCounter(s)) {
      s.duel.counterUntil = Math.min(s.duel.end, s.t + 1);
      s.counters++;
      s.events.push("counter");
    }
  } else if (!held && countering(s)) {
    s.duel.counterUntil = s.t;
  }
  s.held = !!held;
}

// 既存の scoreRace が読む採点用データ。合図の見逃しと無駄な声を別に数える。
export function scoreState(s) {
  return {
    cup: s.cup,
    finished: s.done,
    finishedAt: s.finishedAt,
    rank: s.rank,
    player: { stamina: s.stamina },
    stats: {
      perfect: s.perfect,
      good: s.good,
      lost: s.miss,
      miss: s.badCalls,
      spam: s.spam,
      whips: s.whips,
      whipTime: s.whipTime,
      spurtWhip: s.spurtWhip,
      emptyWhip: s.emptyWhip,
      draftTime: 0,
      duels: s.duelWins + s.duelLosses,
      duelsWon: s.duelWins,
    },
  };
}

// 検証・デモ用。人が触るのと同じ声掛けとムチだけで走る。
export function pilotInput(s, pilot) {
  if (typeof pilot === "function") {
    const action = pilot(s) || {};
    if (action.voice) call(s);
    whip(s, action.whip);
    return;
  }
  if (!pilot || pilot === "none") return;
  if (pilot === "spam") {
    if (Math.round(s.t * 120) % 12 === 0) call(s);
    whip(s, true);
    return;
  }
  if (s.cue && s.t >= s.cue.at + (pilot === "good" ? 0.2 : 0)) call(s);
  if (pilot === "cruise" || pilot === "hold") return whip(s, pilot === "hold");
  if (pilot !== "perfect" && pilot !== "good") throw new RangeError("Unknown pilot: " + pilot);
  // 競り合いでは相手の出方を見てから加速。終盤のために息を残す。
  const reserve = pilot === "good" ? 65 : 55;
  if (s.final) whip(s, s.stamina > (s.held ? 20 : 34));
  else whip(s, s.duel && s.t - s.duel.start > 0.25 && s.stamina > (s.held ? reserve : reserve + 10));
}

function activateSkill(s, id) {
  if (s.skillUsed || s.skill !== id) return;
  s.skillUsed = true;
  if (id === "breath") recover(s, 12, "skill");
  else s.surge += id === "grit" ? 3.2 : 2.4;
  s.events.push("skill");
}

function stamina(s, dt) {
  s.boosting = s.held && !s.exhausted;
  if (s.boosting) {
    if (countering(s)) return;
    s.stamina = Math.max(0, s.stamina - 17 * dt);
    if (!s.stamina) {
      s.boosting = false;
      s.exhausted = true;
      s.events.push("empty");
    }
  } else {
    // 空振りを続けるより、いったん離したほうが息は早く戻る（#5558で増量: 保持2/秒、離し5/秒）。
    s.stamina = Math.min(100, s.stamina + (s.held ? 2 : 5) * dt);
    if (s.exhausted && s.stamina >= 30) {
      s.exhausted = false;
      s.events.push("ready");
    }
  }
}

function rivalPace(s, r) {
  const gap = s.distance - r.distance;
  const wave = Math.sin(s.t * 1.2 + r.phase) * 0.5;
  // 競り合う相手だけ、得意な時間帯にペースを上げる。
  const paired = s.duel?.id === r.id;
  const counter = paired ? (attackPhase(r, s.t - s.duel.start) !== null ? r.attack : r.rest) : 0;
  // 競り負けた相手は消耗する。最後の直線では位置に関係なく残した力で走る。
  if (r.distance >= s.length - s.finalFrom)
    return 21.15 + s.level * 1.3 + r.kick + r.form + wave - r.losses * 0.3 + counter;
  if (s.t < 2.75) return r.start;
  if (paired) return 19.7 + s.level * 0.85 + 0.15 * gap + r.form + counter;
  const pace = 19.2 + s.level * 0.57 + r.early * (1 - r.distance / s.length) + r.form;
  return pace + wave + Math.max(-1.6, Math.min(2.6, gap * 0.54));
}

// 表情用の残りの息。先行型ほど早く使い、競り合いや追い上げの後はペースを落とすと戻る。
// 走りから求めた値を速度に反映すると二重に減速するため、走行・着順の計算には使わない。
function rivalStamina(s, r, dt) {
  const distance = r.distance + r.speed * dt;
  const sprint = Math.max(0, 1 - (s.length - distance) / s.finalFrom);
  const spent = (60 + r.early * 10) * (distance / s.length) + 17 * sprint + r.losses * 3;
  const cruise = 19.2 + s.level * 0.57 + r.form;
  const strain = Math.max(0, r.speed - cruise) * 5 + (s.duel?.id === r.id ? 19 : 0);
  const target = Math.max(0, 100 - spent - strain);
  r.stamina += (target - r.stamina) * Math.min(1, dt / 1.25);
}

function advanceRival(s, r, dt) {
  r.speed += ((rivalPace(s, r) - r.speed) * dt) / 0.42;
  return (s.length - r.distance) / r.speed;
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
    if (s.t < s.nextDuel || s.distance >= s.length - 100) return;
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
      s.duel = { id: target.id, start: s.t, end: s.t + DUEL_LENGTH };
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
    // 競り勝つと息が戻る（#5470）。息切れの立て直しは次の step の stamina() が ready 判定で行う。
    recover(s, DUEL_WIN_STAMINA, "duel");
    s.events.push("win");
  } else {
    s.duelLosses++;
    s.events.push("lose");
    activateSkill(s, "grit");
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
  if (s.stamina <= 20) activateSkill(s, "breath");
  const boost = s.boosting ? (s.final ? 4.9 : 3.6) : 0;
  // 残り20からは足が重くなる。使い切ると30まで回復するのを待つ。
  const fatigue = Math.max(0, 20 - s.stamina) * 0.11;
  // 競り勝った回数だけ最後の直線で伸びる。
  const target = 18 + boost + s.surge - fatigue + (s.final ? s.duelWins * 0.3 : 0);
  s.speed += ((target - s.speed) * dt) / 0.36;
  s.surge *= Math.exp(-dt / 0.72);

  const playerTime = (s.length - s.distance) / s.speed;
  const finished = playerTime <= dt;
  const elapsed = Math.min(dt, playerTime);
  if (s.boosting) {
    s.whipTime += elapsed;
    if (s.final) s.spurtWhip += elapsed;
  } else if (s.held) {
    s.emptyWhip += elapsed;
  }
  for (const r of s.rivals) {
    const rivalTime = advanceRival(s, r, dt);
    if (r.finishedAt === null) {
      rivalStamina(s, r, Math.min(elapsed, rivalTime));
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
  // 順位確定後に記録する。表示フレームが飛んでも通過時点を取りこぼさない。
  const marker = (s.splits.length + 1) * s.length / 4;
  if (finished || (marker < s.length && s.distance >= marker)) {
    s.splits.push({ marker, rank: s.rank, stamina: Math.round(s.stamina) });
  }
  // 自分が後着でも先頭の通過を再生できるよう、この刻みの中の通過時刻まで戻して記録する。
  if (!s.photo && (finished || s.rivals.some((r) => r.finishedAt !== null))) {
    const field = [...s.rivals, s];
    const t = Math.min(...field.map((r) => r.finishedAt ?? Infinity));
    s.photo = {
      t,
      lanes: field.map((r, i) => ({
        id: r.id ?? "player",
        name: r.name ?? "ハビーバ",
        index: r === s ? 0 : i + 1,
        distance: r.distance - (s.t - t) * r.speed,
        speed: r.speed,
        stamina: r.stamina,
      })),
    };
  }
  if (!s.final && s.distance >= s.length - s.finalFrom) {
    s.final = true;
    s.events.push("final");
    activateSkill(s, "wind");
  }
  if (s.cue) {
    // ゴール直前、輪が重なる前に走り抜けてしまう合図は出さない。
    const appear = s.cue.at - s.cue.lead;
    if (s.t - elapsed < appear && s.t >= appear && s.length - s.distance < 26 * (s.cue.lead + PERFECT)) {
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
