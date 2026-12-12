// 蒸らし。発射計画・接触・技能・温度は制作の共通ルール。
// 盤面は portraitDodgeSize の座標系を入力・当たり判定・描画で共用する。
import { dial } from "./stage.js";
import { state } from "../core/state.js";
import { setText, setFlag } from "../core/dom-write.js";
import { SE } from "../core/audio.js";
import { clamp, el, pick, rand } from "../core/util.js";
import { tier01 } from "../core/stats.js";
import { craftCondition } from "../core/condition.js";
import { growthLesson, growthSkill, settleGrowthPhase, steamRecoveryBonus, LESSON_TUNING, SKILL_TUNING } from "../core/growth-effects.js";
import { scoreStep } from "../craft/session.js";
import { portraitDodgeSize } from "../craft/dodge-field.js";
import { temperatureAfterSteam, temperatureBands, steamTemperatureRange, rollSteamVariation } from "../craft/conditions.js";
import { STEAM_TUNING, REFRESH_RECHARGE_SECONDS, refreshStock, refreshEffect, steamHeartRadius } from "../craft/steam.js";
import { clockTime, steamSecondsOf, steamDodgeSeconds } from "../craft/steam-time.js";
import { steamClimate } from "../craft/steam-climate.js";
import { heartTouchesBullet, completeBulletGraze } from "../craft/steam-heart.js";
import { hasAttackTraining } from "../craft/attack-training.js";
import { slashProfile, slashAngle, slashTouchesBullet, sharkPulseTouchesBullet, SLASH_HALF_ANGLE } from "../craft/steam-slash.js";
import { createMind, mindPressure, MIND_LABELS } from "../craft/steam-mind.js";
import { STEAM_STAGES, steamStageOf, steamTableFor, steamPace, waveTiming, createWaveSequence, aimedEntry, planWave, waveBullets, crystalPair } from "../craft/steam-patterns.js";

// 通常の制作ではCSSで決まる見た目と同じ一辺。光板・光線は発射計画に実寸が入っている。
const SIZE = { orb: 16, spark: 22, crystal: 20, coal: 22, smoke: 28 };
const COLORS = [
  ["#be99ff", "#ffbe7e"], ["#70d7ff", "#ffad66"], ["#ff7d97", "#bdf477"],
  ["#8b8bff", "#ff7ac8"], ["#ffbd5e", "#61ebdd"], ["#c18cff", "#b2ecff"],
];

function waves(cs, game, focus) {
  const { W, H, heart, bullets, stage, duration } = game;
  const table = steamTableFor(stage);
  const tutorial = cs.mode === "tutorial";
  const chapter = !tutorial && table.rank > 0;
  const pace = steamPace(table, tutorial || cs.retryAssist);
  const nextKind = createWaveSequence(table);
  const side = chapter && Math.random() < .5 ? -1 : 1;
  const interval = pace.spawnEvery * (1 + .25 * tier01("insight")) * focus;
  const beat = pace.waveEvery / 8;
  const tick = beat / 4;
  const pairGap = tick * Math.max(4, Math.round(2 * interval / tick));
  let nextSpawn = chapter ? Math.ceil(.8 / beat) * beat : .8;
  let nextWave = tutorial ? 4 : chapter ? 0 : table.waveEvery;
  let plan, phrase = 0, single = 0, lastSound = -Infinity;

  function spawn({ x, y, angle, speed, type = "crystal", w = SIZE[type], h = w, hold }, born) {
    bullets.push({ x: x - w / 2, y: y - h / 2, w, h, type, born,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, until: hold ? born + hold : Infinity });
  }
  function fire(kind, accent = true) {
    if (game.time - lastSound < .12) return;
    lastSound = game.time;
    SE.steamFire(kind, accent);
  }
  return () => {
    const { time } = game;
    if (time >= nextWave && time < duration - 2) {
      const opening = !nextWave && duration >= 2 * pace.waveEvery;
      const kind = opening ? pick(["fallingStars", "passingStars"]) : nextKind();
      const lead = chapter && !opening ? side * (phrase++ % 2 ? -1 : 1) : 0;
      const hx = clamp(heart.x + lead * Math.min(W * .14, 84), 16, W - 16);
      plan = planWave(kind, { width: W, height: H, hx, hy: heart.y });
      const { warn, speed } = waveTiming(table, pace, kind);
      game.wave = { shots: waveBullets(plan, { width: W, height: H, speed }), due: nextWave + warn, index: 0, line: plan.line };
      if (plan.line === "laser") SE.steamFire("charge");
      nextWave += pace.waveEvery;
    }
    if (time >= nextSpawn && time < (chapter ? duration : duration - .8)) {
      if (bullets.length + Math.max(2, pace.objects) <= 90) {
        if (chapter && plan) {
          for (const shot of crystalPair(plan, W, H, 150 * pace.speedScale)) spawn(shot, time);
        } else {
          const at = aimedEntry(W, H, heart.x, heart.y, table.rank > 0);
          const speed = rand(140, 190) * pace.speedScale;
          if (single++ % 5 !== 4) spawn({ ...at, speed: speed * .8 }, time);
          else {
            const type = pick(["coal", "orb", "orb", "smoke"]);
            for (let i = 0; i < pace.objects; i++) {
              spawn({ ...at, type, speed, angle: at.angle + (i - (pace.objects - 1) / 2) * .24 }, time);
            }
          }
        }
        if (!game.wave) fire("shot");
      }
      nextSpawn = chapter ? nextSpawn + pairGap : time + interval * rand(.8, 1.15) * (1 - .2 * time / duration);
    }
    const wave = game.wave;
    if (!wave || time < wave.due) return;
    const start = wave.index;
    while (wave.index < wave.shots.length) {
      const shot = wave.shots[wave.index], born = wave.due + (shot.delay || 0);
      if (time < born) break;
      spawn(shot, born);
      wave.index++;
    }
    if (start !== wave.index) fire(wave.line || "volley", !start);
    if (wave.index === wave.shots.length) game.wave = null;
  };
}

function dodge(cs, size, duration) {
  const { W, H } = size;
  const stage = steamStageOf(cs);
  const stagePressure = cs.mode === "tournament" || stage === cs.stage ? STEAM_STAGES[stage].pressure : 0;
  const mind = createMind(mindPressure({ stagePressure, heatScore: cs.heat?.score, retryAssist: cs.retryAssist }));
  const heart = { x: W / 2, y: H / 2 };
  const stock = refreshStock(), effect = refreshEffect(cs);
  const focus = craftCondition(cs).focus, radius = steamHeartRadius(focus);
  const recovery = STEAM_TUNING.invulnerable + steamRecoveryBonus(state);
  const learned = hasAttackTraining(state.flags), shark = learned && growthLesson(state, "M-W7");
  const bullets = [], flashes = [];
  const record = { hits: 0, grazes: 0, bulletsCleared: 0, refreshesUsed: 0, slashesUsed: 0, wordsCut: 0, combo: 0, maxCombo: 0, afterglows: 0, sharkPulses: 0 };
  const game = { ...size, duration, stage, heart, radius, mind, record, learned, bullets, flashes,
    time: 0, stock, slashReady: 0, refreshReady: 0, lastHit: -Infinity, invulnerable: false, precise: false };
  const fire = waves(cs, game, focus);
  let calm = 0, slowUntil = 0, lastGraze = -Infinity;
  cs.dragonCalm = cs.mode !== "tutorial" && growthLesson(state, "M-S7") && growthSkill(state, "K21");

  function clear(matches) {
    let crystals = 0;
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      if (!matches(b)) continue;
      bullets.splice(i, 1);
      record.bulletsCleared++;
      if (b.type === "crystal") crystals++;
      flashes.push({ type: "clear", x: b.x + b.w / 2, y: b.y + b.h / 2, at: game.time, reach: 21 });
    }
    return crystals;
  }
  game.refresh = () => {
    if (!game.stock) return;
    game.stock--;
    record.refreshesUsed++;
    game.refreshReady = game.time + REFRESH_RECHARGE_SECONDS;
    const all = growthLesson(state, "M-B6") && !cs.festaRefreshUsed;
    if (all) cs.festaRefreshUsed = true;
    const half = !game.stock && stock > 1 && growthSkill(state, "K06");
    const full = Math.hypot(W, H);
    const reach = all ? full : Math.min(full, effect.radius) / (half ? 2 : 1);
    clear(b => Math.hypot(heart.x - clamp(heart.x, b.x, b.x + b.w), heart.y - clamp(heart.y, b.y, b.y + b.h)) <= reach);
    if (effect.mentalRecovery) mind.recoverStep(game.time);
    flashes.push({ type: "refresh", ...heart, at: game.time, reach });
    SE.whoosh();
  };
  game.slash = () => {
    if (!learned || game.time < game.slashReady) return;
    const { reach } = slashProfile(record.combo);
    const before = record.bulletsCleared;
    const angle = shark ? Math.PI / 2 : SLASH_HALF_ANGLE;
    let crystals = clear(b => slashTouchesBullet(b, heart.x, heart.y, slashAngle("u"), reach, angle));
    const tierUp = () => Math.floor((record.combo + crystals) / 3) > Math.floor(record.combo / 3);
    if (shark && tierUp()) {
      const pulse = reach * LESSON_TUNING.sharkRadius;
      crystals += clear(b => sharkPulseTouchesBullet(b, heart.x, heart.y, pulse));
      flashes.push({ type: "refresh", ...heart, at: game.time, reach: pulse });
      record.sharkPulses++;
    }
    if (growthSkill(state, "K22") && tierUp()) {
      slowUntil = game.time + SKILL_TUNING.afterglowSeconds;
      record.afterglows++;
    }
    record.combo += crystals;
    record.wordsCut += crystals;
    record.maxCombo = Math.max(record.maxCombo, record.combo);
    record.slashesUsed++;
    mind.cut(game.time, crystals);
    const after = slashProfile(record.combo);
    game.slashReady = game.time + after.recharge;
    flashes.push({ type: "slash", ...heart, at: game.time, reach, angle, tier: after.tier });
    SE.steamSlash(record.bulletsCleared > before, after.tier);
  };
  game.update = (dt, input) => {
    game.time = Math.min(duration, game.time + dt);
    const { time } = game;
    if (!game.stock && time >= game.refreshReady) game.stock = stock;
    const step = dt * (game.precise ? STEAM_TUNING.preciseSpeed : STEAM_TUNING.speed);
    const dx = input.target ? (input.target.x - heart.x) / step : input.x;
    const dy = input.target ? (input.target.y - heart.y) / step : input.y;
    const ratio = step / Math.max(1, Math.hypot(dx, dy));
    heart.x = clamp(heart.x + ratio * dx, 16, W - 16);
    heart.y = clamp(heart.y + ratio * dy, 16, H - 16);
    fire();
    let graze = 0;
    game.invulnerable = time - game.lastHit < recovery;
    // 立て直しの延長は無敵時間のみに効き、無傷の加点が止まるのは一律0.9秒。
    calm += clamp(time - game.lastHit - .9, 0, dt);
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      const step = Math.min(dt, time - b.born) * (time < slowUntil ? SKILL_TUNING.afterglowSpeed : 1);
      b.x += b.vx * step;
      b.y += b.vy * step;
      if (time >= b.until || (b.x > W + 60 && b.vx >= 0) || (b.x + b.w < -60 && b.vx <= 0)
        || (b.y > H + 60 && b.vy >= 0) || (b.y + b.h < -60 && b.vy <= 0)) {
        bullets.splice(i, 1);
        continue;
      }
      if (!game.invulnerable && heartTouchesBullet(b, heart.x, heart.y, radius)) {
        record.hits++;
        record.combo = 0;
        game.lastHit = time;
        game.invulnerable = true;
        if (!cs.dragonCalm) mind.hit(time);
        flashes.push({ type: "hit", ...heart, at: time, reach: 76 });
        SE.steamHit();
        bullets.splice(i, 1);
      } else if (completeBulletGraze(b, heart.x, heart.y, radius, game.invulnerable)) graze++;
    }
    if (!game.invulnerable && graze) {
      record.grazes += graze;
      if (time - lastGraze >= .16) {
        lastGraze = time;
        flashes.push({ type: "graze", ...heart, at: time, reach: 31 });
        SE.steamGraze();
      }
    }
    game.unhitFraction = Math.min(1, calm / duration);
  };
  return game;
}

const TAU = Math.PI * 2;
function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

// 輪郭と光を先に小さな絵に焼き、一斉射でも弾ごとのぼかしやDOM更新をしない。
function lights(stage) {
  const [orb, spark] = COLORS[STEAM_STAGES[stage].rank];
  const images = {};
  const hues = { orb, spark, crystal: "#b784ff", coal: "#ff7966", smoke: "#c2a3ff" };
  for (const [type, color] of Object.entries(hues)) {
    const cell = el("canvas", { width: 56, height: 56 });
    const c = cell.getContext("2d");
    c.translate(28, 28);
    const light = c.createRadialGradient(0, 0, 3, 0, 0, 27);
    light.addColorStop(0, color);
    light.addColorStop(.45, color + "44");
    light.addColorStop(1, color + "00");
    disc(c, 0, 0, 27, light);
    c.beginPath();
    if (type === "spark") {
      c.moveTo(0, -12);
      for (let i = 0; i < 4; i++) {
        c.quadraticCurveTo(2, -2, 12, 0);
        c.rotate(TAU / 4);
      }
    } else if (type === "crystal") {
      c.moveTo(0, -11);
      c.lineTo(9, 0);
      c.lineTo(0, 11);
      c.lineTo(-9, 0);
      c.closePath();
    } else c.arc(0, 0, SIZE[type] / 2 - 1, 0, TAU);
    c.fillStyle = color;
    c.fill();
    c.strokeStyle = "#fff6d5";
    c.lineWidth = 1.8;
    c.stroke();
    disc(c, -1, -1, 3, "#fff");
    images[type] = cell;
  }
  return images;
}

function renderer(canvas, game) {
  const { W, H, heart, flashes, bullets } = game;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const gem = lights(game.stage);
  const heartPath = new Path2D("M0 15 Q-20 1 -15 -9 Q-9 -18 0 -9 Q9 -18 15 -9 Q20 1 0 15Z");
  const stroke = (color, width, path) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    if (path) ctx.stroke(path);
    else ctx.stroke();
  };
  function arc(x, y, radius, color, width, start = 0, end = TAU) {
    ctx.beginPath();
    ctx.arc(x, y, radius, start, end);
    stroke(color, width);
  }
  function drawHeart() {
    const color = game.invulnerable ? "#f74334" : "#ff517a";
    ctx.save();
    ctx.translate(heart.x, heart.y);
    const size = 22 + (reduced ? 0 : 2 * Math.sin(game.time * 6));
    arc(0, 0, size, game.invulnerable ? "#ff948a" : "#fff4cdab", 1.6);
    if (game.precise) arc(0, 0, 29, "#8dffdf", 2);
    stroke("#140e29", 6, heartPath);
    ctx.fillStyle = color;
    ctx.fill(heartPath);
    stroke("#ffe5d7", 2.5, heartPath);
    disc(ctx, 0, 0, game.radius + 1.7, "#621731");
    disc(ctx, 0, 0, game.radius, "#fff");
    ctx.restore();
  }
  function drawPulse(p, age) {
    const reach = p.reach * (reduced ? 1 : 1 - (1 - age) ** 3);
    ctx.globalAlpha = 1 - age;
    if (p.type === "slash") {
      const a = slashAngle("u");
      arc(p.x, p.y, reach, ["#97eaff", "#cb87ff", "#ffd174"][p.tier], 10, a - p.angle, a + p.angle);
      arc(p.x, p.y, reach, "#fff", 3, a - p.angle, a + p.angle);
    } else if (p.type === "refresh") {
      disc(ctx, p.x, p.y, reach, "#89efda55");
      arc(p.x, p.y, reach, "#efffff", 3);
      arc(p.x, p.y, reach * .87, "#89efda", 1.5);
    } else if (p.type === "graze") arc(p.x, p.y, reach, "#8aefff", 3, 0, Math.PI);
    else arc(p.x, p.y, reach, p.type === "hit" ? "#ff724f" : "#fff1cf", 2.5);
    ctx.globalAlpha = 1;
  }
  return () => {
    const { time, wave } = game;
    ctx.clearRect(0, 0, W, H);
    if (wave) {
      for (let i = wave.index; i < wave.shots.length; i++) {
        const s = wave.shots[i];
        let x = clamp(s.x, 5, W - 5), y = clamp(s.y, 5, H - 5);
        if (s.type === "laser") {
          if (s.w > s.h) x = s.x < W / 2 ? 5 : W - 5;
          else y = s.y <= H / 2 ? 5 : H - 5;
        } else if (time >= wave.due || i > 1) break;
        disc(ctx, x, y, reduced ? 10 : 9 + Math.sin(time * 9) * 3, "#ff9a5577");
        disc(ctx, x, y, 4, "#fff6c9");
      }
    }
    if (!reduced) {
      // 軌跡は短い線を一本のパスに束ねて描く。
      ctx.beginPath();
      for (const b of bullets) {
        if (!gem[b.type]) continue;
        const x = b.x + b.w / 2, y = b.y + b.h / 2;
        ctx.moveTo(x, y);
        ctx.lineTo(x - b.vx * .16, y - b.vy * .16);
      }
      stroke("#ffeac166", 1.5);
    }
    for (const b of bullets) {
      if (gem[b.type]) {
        ctx.drawImage(gem[b.type], b.x + b.w / 2 - 28, b.y + b.h / 2 - 28);
      } else {
        const laser = b.type === "laser";
        ctx.fillStyle = laser ? "#ff657231" : "#cf87ff31";
        ctx.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
        ctx.fillStyle = "#fff8e2";
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = laser ? "#ff6572" : "#b074ed";
        ctx.fillRect(b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3);
        ctx.fillStyle = laser ? "#fff6eb" : "#ffddfc";
        if (b.w > b.h) ctx.fillRect(b.x + 2, b.y + b.h / 2 - 1, b.w - 4, 2);
        else ctx.fillRect(b.x + b.w / 2 - 1, b.y + 2, 2, b.h - 4);
      }
    }
    for (let i = flashes.length - 1; i >= 0; i--) {
      const p = flashes[i];
      const age = (time - p.at) / (p.type === "refresh" ? .6 : .34);
      if (age >= 1) flashes.splice(i, 1);
      else drawPulse(p, age);
    }
    drawHeart();
  };
}

function movement(game, board, pad, controls, root, signal) {
  const keys = new Set();
  const input = { x: 0, y: 0, target: null };
  const listen = (node, event, fn) => node.addEventListener(event, fn, { signal });
  let pointer = null;
  function reset() {
    pointer = input.target = null;
    keys.clear();
    input.x = input.y = 0;
    pad.firstChild.style.transform = "";
  }
  function drag(e, stick) {
    const rect = (stick ? pad : board).getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width, y = (e.clientY - rect.top) / rect.height;
    if (!stick) {
      input.target = { x: x * game.W, y: y * game.H };
      return;
    }
    const d = Math.max(.33, Math.hypot(x - .5, y - .5));
    input.x = (x - .5) / d;
    input.y = (y - .5) / d;
    pad.firstChild.style.transform = `translate(${input.x * 54}%,${input.y * 54}%)`;
  }
  for (const node of [pad, board]) {
    listen(node, "pointerdown", e => {
      if (pointer !== null || e.button !== 0) return;
      e.preventDefault();
      pointer = e.pointerId;
      node.setPointerCapture(pointer);
      drag(e, node === pad);
    });
    listen(node, "pointermove", e => { if (e.pointerId === pointer) drag(e, node === pad); });
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
      listen(node, event, e => { if (e.pointerId === pointer) reset(); });
    }
  }
  const actions = {
    refresh: game.refresh,
    slash: game.slash,
    precision: () => {
      game.precise = !game.precise;
      controls.precision.setAttribute("aria-pressed", String(game.precise));
      SE.click();
    },
  };
  for (const [key, run] of Object.entries(actions)) {
    listen(controls[key], "pointerdown", e => { if (!e.button) { e.preventDefault(); run(); } });
    listen(controls[key], "click", e => { if (e.detail === 0) run(); });
  }

  const bindings = { Shift: actions.precision, z: actions.slash, Z: actions.slash, x: actions.refresh, X: actions.refresh, " ": actions.refresh };
  function arrows() {
    const held = (a, b) => Number(keys.has(a) || keys.has(b));
    input.x = held("arrowright", "d") - held("arrowleft", "a");
    input.y = held("arrowdown", "s") - held("arrowup", "w");
  }
  listen(window, "keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || board.closest("[inert]") || document.hidden) return;
    if (Object.hasOwn(bindings, e.key)) {
      e.preventDefault();
      if (!e.repeat) bindings[e.key]();
    } else if (/^(Arrow(Up|Down|Left|Right)|[wasd])$/i.test(e.key)) {
      e.preventDefault();
      keys.add(e.key.toLowerCase());
      arrows();
    }
  });
  listen(window, "keyup", e => { if (keys.delete(e.key.toLowerCase())) arrows(); });
  listen(window, "blur", reset);
  listen(root, "pause", reset);
  listen(document, "visibilitychange", reset);
  return input;
}

const ICONS = {
  precision: '<circle cx="20" cy="20" r="12"/><circle cx="20" cy="20" r="4"/><path d="M20 1v11m0 16v11M1 20h11m16 0h11"/>',
  refresh: '<path d="M34 15A15 15 0 1 0 34 25M35 4v12H23"/><path d="m19 10 2 7 7 3-7 2-2 8-2-8-7-2 7-3Z" fill="currentColor" stroke="none"/>',
  slash: '<path d="M3 31Q12 5 37 11Q20 11 3 31Z" fill="currentColor"/><path d="m14 26 18-13 2 2-16 15M11 22l10 11M8 35l7-7"/>',
};
function control(key, label, title) {
  const icon = el("span", { html: `<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">${ICONS[key]}</svg>` });
  return el(`button.as-mind-${key}`, { title, "aria-label": title }, [icon, el("b", label)]);
}

// 蒸らし時間の設定から雑念よけまで、温度の目盛り・予測の点線は同じものを使う。
export function steamGauge(cs) {
  const band = temperatureBands(cs);
  const mark = el("i");
  const forecast = el("span.forecast");
  function position(zone, [low, high]) {
    zone.style.bottom = low * 100 + "%";
    zone.style.height = (high - low) * 100 + "%";
    return zone;
  }
  const root = el("div.as-mind-temp", { "aria-label": "温度。点線は蒸らし後の予測" }, [
    el("b", "熱"), el("div", [
      position(el("span.ideal"), band.ideal), position(el("span.near"), band.nearRainbow),
      position(el("span.rainbow"), band.rainbow), forecast, mark,
    ]), el("b", "冷"),
  ]);
  function update(seconds) {
    const expected = steamTemperatureRange(cs, seconds);
    forecast.hidden = !expected;
    if (expected) position(forecast, [expected.low, expected.high]);
    return expected;
  }
  return { root, update, mark };
}

export function steam(cs, { root, signal, done, frame, sound, updateRank }) {
  const seconds = steamSecondsOf(cs);
  const duration = steamDodgeSeconds(cs, seconds);
  const variation = cs.steamVariation ?? rollSteamVariation();
  const baseScore = hits => Math.max(0, 100 - hits * STEAM_TUNING.hitPenalty);
  function finish(game) {
    delete cs.steamLive;
    const hits = game?.record.hits ?? 0;
    const score = baseScore(hits);
    const temp = temperatureAfterSteam(cs, seconds, variation);
    cs.steam = { seconds, min: seconds / 60, temp, hits, score,
      ...(game ? { ...game.record, unhitFraction: game.unhitFraction, warmingFactor: steamClimate(cs.environment).transfer }
        : { zeroSteam: true, refreshesUsed: 0, slashesUsed: 0, wordsCut: 0, combo: 0, maxCombo: 0 }) };
    settleGrowthPhase(state, cs, "steam", cs.steam, !!game && !hits);
    scoreStep(cs, "steam", cs.steam.score);
    done();
  }
  if (!duration) return finish(null);

  const canvas = el("canvas", { "aria-label": "ドラッグで心を動かす。白い点に光が当たると被弾" });
  const field = el("div.as-mind-field", [el("div.as-mind-halo", [dial()]), el("img", {
    src: "img/ui/making/hajime_steam_wait.webp", alt: "", draggable: false,
  }), canvas]);
  const spirit = el("b"), timer = el("time", clockTime(seconds)), hits = el("b", "0 回");
  const stats = el("div.as-mind-stats", [
    el("div", [el("small", "心境"), spirit]), el("div", [el("small", "残り時間"), timer]),
    el("div", [el("small", "被弾"), hits]),
  ]);
  const progress = el("i");
  const { root: thermo, update, mark } = steamGauge(cs);
  update(seconds);
  const board = el("div.as-mind-board", [thermo, field]);
  const space = el("div.as-mind-space", [board]);
  const start = el("button.primary", "蒸らしを始める");
  const deck = el("div.as-mind-deck", [el("strong", "白い点に光が当たらないように"),
    el("span", "ドラッグで移動。囲まれたらリフレッシュ！"), start]);
  const stage = el("section.as-mind", [stats, el("div.as-mind-time", [progress]), space, deck]);
  root.append(stage);
  const { width, height } = space.getBoundingClientRect();
  const game = dodge(cs, portraitDodgeSize(width / height), duration);
  board.style.setProperty("--ratio", game.W / game.H);
  const paint = renderer(canvas, game);
  function readStatus() {
    const level = game.mind.level(game.time);
    if (level !== stage.dataset.mood) {
      stage.dataset.mood = level;
      spirit.textContent = MIND_LABELS[level];
    }
    const temp = temperatureAfterSteam(cs, seconds * game.time / duration, variation);
    mark.style.bottom = temp * 100 + "%";
    setText(timer, clockTime(Math.ceil(seconds * (1 - game.time / duration))));
    setText(hits, game.record.hits + " 回");
  }
  paint();
  readStatus();
  start.addEventListener("click", () => {
    sound("ok");
    SE.prepareSteam();
    const pad = el("div.as-mind-pad", { "aria-label": "移動スティック", role: "group" }, [el("i")]);
    const controls = {
      precision: control("precision", "精密", "精密移動を切り替える（Shift）"),
      refresh: control("refresh", "リフレッシュ", "周りの光を消す（X）"),
      slash: control("slash", "アタック", "上の光を斬る（Z）"),
    };
    controls.precision.setAttribute("aria-pressed", "false");
    const panel = el("div.as-mind-controls", [pad, controls.precision, controls.refresh, game.learned ? controls.slash : null]);
    const guide = game.learned ? "精密でゆっくり移動。アタックで上の光を斬る" : "精密でゆっくり移動。リフレッシュで光を消す";
    const hint = el("span", { role: "status", text: guide });
    deck.replaceChildren(hint, panel);
    const input = movement(game, canvas, pad, controls, root, signal);
    signal.addEventListener("abort", () => { delete cs.steamLive; }, { once: true });
    let nextRank = 0, score = 100;
    function liveRank() {
      const { hits, grazes, bulletsCleared } = game.record;
      const last = cs.steamLive;
      const hit = hits > (last?.hits ?? 0);
      if (game.time < duration && game.time < nextRank && !hit && grazes === last?.grazes && bulletsCleared === last?.bulletsCleared) return;
      // 被弾した瞬間は直前の位置から下げる。育成の確定処理は一時コピーだけに反映。
      if (hit) score = settleGrowthPhase(state, { ...cs, growthPhases: { ...cs.growthPhases } },
        "steam", { score: baseScore(hits) });
      const progress = (hit ? last?.progress : game.unhitFraction) ?? 0;
      const elapsed = (hit ? last?.elapsed : game.time / duration) ?? 0;
      cs.steamLive = { hits, grazes, bulletsCleared, progress, elapsed };
      updateRank?.({ step: "steam", score, progress });
      nextRank = game.time + .25;
    }
    liveRank();
    let nextPaint = 0, finished = false, seenHits = 0, seenClears = 0, hintUntil = 0;
    function feedback() {
      const { hits, bulletsCleared, combo } = game.record;
      if (hits !== seenHits || bulletsCleared !== seenClears) {
        hintUntil = game.time + 1;
        const bonus = combo ? "　連撃 ×" + combo : "";
        hint.textContent = hits !== seenHits ? "被弾！　今のうちに離れよう" : (bulletsCleared - seenClears) + " 個の雑念が消えた" + bonus;
        seenHits = hits;
        seenClears = bulletsCleared;
      } else if (game.time >= hintUntil) setText(hint, guide);
    }
    function charge(button, ready, label) {
      const wait = ready - game.time;
      setFlag(button, "disabled", wait > 0);
      setText(button.lastChild, wait > 0 ? (Math.ceil(wait * 10) / 10).toFixed(1) + " 秒" : label);
    }
    frame(dt => {
      if (finished || dt <= 0) return;
      game.update(Math.min(.05, dt, duration - game.time), input);
      liveRank();
      paint();
      progress.style.transform = `scaleX(${1 - game.time / duration})`;
      if (game.time >= nextPaint || game.time >= duration) {
        readStatus();
        feedback();
        charge(controls.refresh, game.stock ? 0 : game.refreshReady, game.stock > 1 ? "残り " + game.stock + " 回" : "リフレッシュ");
        charge(controls.slash, game.slashReady, game.record.combo ? "連撃 ×" + game.record.combo : "アタック");
        nextPaint = game.time + .1;
      }
      if (game.time >= duration) {
        finished = true;
        finish(game);
      }
    });
  }, { once: true, signal });
}
