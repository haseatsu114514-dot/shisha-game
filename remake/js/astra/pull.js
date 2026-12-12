// 針の目盛り、葉の消耗、温度、評価は制作台と同じ一台を参照する。
// 作業台の DOM は使わず、縦の計器と時計をこの画面の寿命に閉じる。
import { clamp, rand } from "../core/util.js";
import { state } from "../core/state.js";
import { startBubbling, SE } from "../core/audio.js";
import { growthLesson, growthPerks, growthSkill, growthCritical, settleGrowthPhase, SKILL_TUNING } from "../core/growth-effects.js";
import { startNaruFinish, recordNaruFinish } from "../core/naru-finish.js";
import { gradeOf, skill } from "../craft/common.js";
import { strainBench, scoreStep } from "../craft/session.js";
import { ZONES, LESSON_ZONES, PULL_TUNING, MAX_PULLS, startTemp, careStartTemp } from "../craft/pull.js";
import { DRAW_MS, drawProgress } from "../craft/pull-draw.js";
import { PULL_DIAL_CELLS as N, pullHeatGradient, pullRainbowGradient, pullRainbowStars } from "../craft/art.js";
import { chooseRunawayCells, runawayHeat, RUNAWAY_TUNING, RUNAWAY_ALERT_MS } from "../craft/runaway-cells.js";
import { careCoolingRate, heatDelta, pullResult, pullFocusFromSteam, temperatureBands,
  isBurnt, isColdOut, isIdealTemperature, isRainbowTemperature, DANGER_TEMP, visualTemperature } from "../craft/conditions.js";
import { handlingFactor, makerMixProfile, nearRainbowSide } from "../craft/temperature-model.js";
import { applyLeafDamage, ensureFlavorLife, flavorLeafStages, leafDamageForSwap, leafDamagePerPull } from "../craft/flavor-life.js";
import { assistEffect } from "../craft/retry-assist-level.js";
import { HEAT_GRADES, replacementCoals } from "../craft/heat_logic.js";
import { coalShape } from "../craft/coals.js";
import { waterComfort } from "../craft/water.js";

const pct = value => `${(value * 100).toFixed(2)}%`;
const mid = i => (i + .5) / N;
const cell = at => clamp(Math.floor(at * N), 0, N - 1);
const contains = (i, span) => span && i >= span.start && i < span.end;
const indices = Array.from({ length: N }, (_, i) => i);
// craft/pull.js の制作台内部の調整値。交換後は補正込みで調整一回あたり +.05 まで。
const COAL_HEAT = [0, .06, .11, .216, .2835];
const COAL_COOL = [1.6, .75, .5, .35, .28];
const CARE_PULL_SCALE = .25, CARE_PULL_HEAT_LIMIT = .05;

function exchangeOptions(cs) {
  const fireKeeper = cs.mode !== "tutorial" && growthSkill(state, "K11");
  const { batch } = replacementCoals(cs.heat?.picks, 0, { fireKeeper });
  const factor = (key, sign) => batch ? batch.reduce((sum, grade) => sum + 1 + sign * HEAT_GRADES[grade][key] / 100, 0) / batch.length : 1;
  const heat = factor("hp", 1), cool = factor("hs", -1);
  return COAL_HEAT.map((rise, count) => {
    const add = heatDelta(cs, rise * heat);
    return { add, damage: leafDamageForSwap(cs, add), cooling: COAL_COOL[count] * (count ? cool : 1),
      picks: replacementCoals(cs.heat?.picks, count, { fireKeeper }).picks };
  });
}

function dialActions(cs, care, focus) {
  const tutorial = cs.mode === "tutorial";
  const snap = x => Math.round(x * N) / N;
  const zones = (tutorial ? LESSON_ZONES : ZONES).map(z => ({ ...z, from: snap(z.from), to: snap(z.to) }));
  const widen = skill.window(cs, "pull") * (tutorial ? 1.4 : 1) * focus.window;
  return indices.map(i => {
    const at = mid(i);
    const zone = zones.find(z => at >= z.from && at <= z.to);
    const strength = (zone.id === "down" ? zone.to - at : at - zone.from) / (zone.to - zone.from);
    const change = zone.id === "keep" ? (at - .5) * PULL_TUNING.keepSlope
      : zone.delta + (zone.justDelta - zone.delta) * strength + PULL_TUNING.sideBias;
    const [l, r] = zone.just, center = (l + r) / 2, width = (r - l) * widen;
    return { id: zone.id, label: zone.label, center, width, just: Math.abs(at - center) <= width / 2,
      heat: heatDelta(cs, care ? change * CARE_PULL_SCALE : change, { tasting: care }) };
  });
}

// 吸い終わりの葉の状態で届く虹を探す。隣接する異なる強さの2目盛りを
// 使える場合は優先し、白金の中で段差を越せない場合だけ虹の縁に補正する。
function rainbowStop(from, bands, future, moves, danger, care) {
  const [low, high] = future.rainbow;
  const pair = Math.round((bands.rainbow[1] - bands.rainbow[0]) / .03) >= 2;
  let best = Infinity, bestPair = Infinity, previous = Infinity, single = null, both = null;
  for (const i of indices) {
    const temp = from + moves[i].heat;
    const gap = danger.includes(i) || !isRainbowTemperature(temp, future) || isBurnt(temp)
      ? Infinity : mid(i) === .5 ? -1 : Math.abs(temp - (low + high) / 2) + (i === 0 || i === N - 1 ? 1 : 0);
    if (gap < best) { best = gap; single = { start: i, end: i + 1 }; }
    if (pair && gap + previous < bestPair && moves[i].heat !== moves[i - 1].heat) {
      bestPair = gap + previous;
      both = { start: i - 1, end: i + 1 };
    }
    previous = gap;
  }
  if (both || single || care || !(nearRainbowSide(from, bands) || isRainbowTemperature(from, bands))) return both || single;
  for (const i of indices) {
    const { heat } = moves[i], temp = clamp(from + heat, 0, 1);
    if (danger.includes(i) || (from < low ? heat <= 0 : heat >= 0) || isBurnt(temp)) continue;
    const correction = clamp(temp, low, high), gap = Math.abs(temp - correction);
    if (gap < best) { best = gap; single = { start: i, end: i + 1, correction }; }
  }
  return single;
}

function destination(i, from, move, target, bands, care) {
  const temp = clamp(from + move.heat, 0, 1);
  if (care || temp >= DANGER_TEMP) return temp;
  if (contains(i, target)) return target.correction ?? temp;
  const [low, high] = bands.rainbow;
  if (target) {
    const span = target.end - target.start;
    if (i >= target.start - span && i < target.end + span) {
      const [l, h] = bands.nearRainbow, left = i < target.start;
      const min = Math.max(left ? l : high + Math.min(.003, (h - high) / 2), move.heat >= 0 ? from : 0);
      const max = Math.min(left ? low - Math.min(.003, (low - l) / 2) : h, move.heat <= 0 ? from : 1);
      if (min <= max) return clamp(temp, min, max);
    }
  }
  if (!isRainbowTemperature(temp, bands)) return temp;
  return from < low || (from <= high && temp < (low + high) / 2)
    ? Math.max(bands.ideal[0], low - .003) : Math.min(bands.ideal[1], high + .003);
}

// 目盛りは左から右へ、温度計は下から上へ0〜1。
const point = (pos, radius) => [(180 - Math.cos(pos * Math.PI) * radius).toFixed(2),
  (181 - Math.sin(pos * Math.PI) * radius).toFixed(2)];
const sector = (a, b, inner, outer) =>
  `M${point(a, outer)}A${outer} ${outer} 0 0 1 ${point(b, outer)}L${point(b, inner)}A${inner} ${inner} 0 0 0 ${point(a, inner)}Z`;
const mark = (at, from, to) => `M${point(at, from)}L${point(at, to)}`;
const arc = radius => `M${point(0, radius)}A${radius} ${radius} 0 0 1 ${point(1, radius)}`;

function dialArt() {
  return `<svg viewBox="0 0 360 202" class="ap-dial" role="img" aria-label="左は下げ吸い、中央はキープ、右は上げ吸い">
    <defs>
      <radialGradient id="ap-night" cx=".5" cy="1" r=".98"><stop stop-color="#484460"/><stop offset=".62" stop-color="#16182a"/><stop offset="1" stop-color="#111020"/></radialGradient>
      <linearGradient id="ap-gilt"><stop stop-color="#8a6347"/><stop offset=".23" stop-color="#fff9ca"/><stop offset=".57" stop-color="#bf874a"/><stop offset=".82" stop-color="#ffe7ad"/><stop offset="1" stop-color="#865237"/></linearGradient>
      ${pullHeatGradient("ap-heat", 15, 345)}
      ${pullRainbowGradient("ap-prism")}
    </defs>
    <path fill="url(#ap-night)" stroke="url(#ap-gilt)" stroke-width="2" d="${arc(177)}v19h-354Z"/>
    <g fill="none" stroke="url(#ap-gilt)">
      <path d="${arc(173)}${arc(125)}${arc(120)}${arc(82)}${arc(79)}" opacity=".72"/>
      <path d="${Array.from({length: 2*N+1}, (_,i) => mark(i/(2*N), i%2 ? 168 : 165, 171)).join("")}"/>
      <path d="${indices.map(i => mark(mid(i), 86, 90)).join("")}" opacity=".7"/>
      <path d="${[.25,.5,.75].map(t => mark(t, 30, 74)).join("")}" opacity=".38"/>
    </g>
    <path class="ap-progress" d="${arc(99)}" stroke="var(--gold)" pathLength="1" stroke-linecap="round" stroke-width="3" stroke-dasharray="1" stroke-dashoffset="1" fill="none"/>
    <g class="ap-cells"></g>
    <path d="${indices.map(i => mark(i/N, 126, 165)).join("")}" stroke="#171629" stroke-width="1.5"/>
    <text x="180" y="137" text-anchor="middle" font-size="15" fill="#f1ddbd" stroke="#212035" stroke-width="5" paint-order="stroke">キープ</text>
    <g class="ap-hand">
      <path d="M180 7L173 121L180 181L187 121Z" stroke="#211627" fill="#ffcf77" stroke-width="1.5"/>
      <path d="M180 8L176 120L180 158Z" fill="#fff5e0"/>
      <path d="M180 53L174 63L180 73L186 63Z" fill="var(--rose)" stroke="#352330"/>
    </g>
    <g class="ap-aim"></g>
    <circle cx="180" cy="181" r="18" stroke="#2b1a1f" fill="url(#ap-gilt)"/>
    <circle cx="180" cy="181" r="13" fill="#171626"/>
    <path fill="var(--gold)" d="M180 169L183 178L191 181L183 184L180 193L177 184L169 181L177 178Z"/>
  </svg>`;
}

function dialColors(moves, target, danger) {
  const rainbow = target && [target.start / N, target.end / N];
  const at = target && (target.start + target.end) / (2*N);
  const stars = rainbow ? `<defs>${pullRainbowGradient("ap-star", [point(at, 164), point(at, 126)])}</defs>
    <path d="${sector(...rainbow, 125, 165)}" stroke="white" stroke-width="2.5" fill="url(#ap-star)"/>
    ${pullRainbowStars(rainbow, at => point(at, 145).join(" "), N, 145)}` : "";
  return indices.map(i => {
    const action = moves[i], bad = danger.includes(i);
    const fill = bad ? "#861439" : "url(#ap-heat)";
    const rim = action.platinum ? "#fff4cd" : action.good ? "#7df4c6" : "#ffffff47";
    return `<path d="${sector(i/N, (i+1)/N, 127, 163)}" fill="${fill}"/>
      <path d="${sector(i/N, (i+1)/N, 156, 163)}" fill="${bad ? "#ff8a89" : rim}"/>
      ${action.just ? `<path d="${sector(i/N, (i+1)/N, 121, 125)}" fill="#fff3d2"/>` : ""}
      ${bad ? `<text x="180" y="42" transform="rotate(${mid(i)*180-90} 180 181)" fill="#fff" text-anchor="middle" font-size="17">!</text>` : ""}`;
  }).join("") + stars;
}

// 星の帯へ届かないときは表示せず、次に必要な方向を文章で知らせる。
function rainbowMarker(target) {
  if (!target) return "";
  const at = (target.start + target.end) / (2*N);
  // 両端の「冷ます」「温める」と重ならないよう「虹」だけ少し内側に寄せる。
  const [x, y] = point(clamp(at, .06, .94), 101);
  return `<path d="M${point(at - .022, 114)}L${point(at, 125)}L${point(at + .022, 114)}Z" fill="white" stroke="#211627"/>
    <circle cx="${x}" cy="${y}" r="16" fill="url(#ap-prism)" stroke="#191523" stroke-width="2"/>
    <circle cx="${x}" cy="${y}" r="12" fill="#191523"/>
    <text x="${x}" y="${y}" dy=".35em" font-size="16" fill="#fff" text-anchor="middle">虹</text>`;
}

function temperatureWord(temp, bands) {
  if (isRainbowTemperature(temp, bands)) return "最適温";
  if (isIdealTemperature(temp, bands)) return "適温";
  if (temp >= DANGER_TEMP) return "過熱注意";
  return temp < bands.ideal[0] ? "ぬるい" : "熱い";
}

function play(cs, { root, signal, done, frame, sound, updateRank }, round) {
  const care = !!round, tutorial = cs.mode === "tutorial";
  const min = care ? 1 : 2, safe = (care ? 2 : 3) + (makerMixProfile(cs).safePullsBonus || 0);
  if (care) cs.careRound = round;
  else startNaruFinish(cs, growthLesson(state, "M-W3"));
  ensureFlavorLife(cs);
  const initial = care ? careStartTemp(cs) : startTemp(cs);
  const focus = care ? { slow: 1, window: 1 } : pullFocusFromSteam(cs);
  const harsh = visualTemperature(PULL_TUNING.harshAt, temperatureBands(cs));
  const wobble = care ? .014 * (1 - .7 * skill.clarity(cs)) * handlingFactor(cs, "wobbleRate") : 0;
  const phase = rand(0, 6.28);
  const exchanges = care ? exchangeOptions(cs) : null;
  let mode = care ? "select" : "aim", bands, future, target, moves, hazards, dialKey, lastCore;
  let core = initial, temp = core, pos = 0, direction = 1, spentHeat = 0, cooling = 0, driftTime = 0;
  let pulls = 0, justs = 0, criticals = 0, rankBonus = 0, count = care ? 1 : null;
  let period, motion, poseTime = 0, alertTime = 0, stopBubbles;

  const silence = () => { stopBubbles?.(); stopBubbles = null; };
  signal.addEventListener("abort", silence, { once: true });
  root.addEventListener("pause", silence, { signal });

  const coal = coalShape(cs.equip.charcoal) === "flat" ? "coal_flat_just" : "coal_just";
  root.innerHTML = `<div class="ap-stage">
    <div class="ap-scene">
      <div class="ap-sky"></div>
      <div class="ap-portrait">
        <img class="ap-inhale" src="previews/portrait-stage/img/craft-pull-hajime.webp" alt="はじめ">
        <img class="ap-exhale" src="previews/portrait-stage/img/craft-pull-hajime-exhale.webp" alt="">
        ${care ? '<img class="ap-work" src="previews/portrait-stage/img/craft-coal-hajime.webp" alt="はじめ">' : ""}
        <div class="ap-smoke"><i></i><i></i><i></i></div>
      </div>
      <div class="ap-life">葉の持ち<span></span></div>
      <div class="ap-track" aria-label="温度計　上ほど高温">
        <div class="ap-bands"></div>
        <b>熱</b><b>冷</b>
        <i class="ap-pointer"></i><i class="ap-preview"><span>交換後</span></i>
      </div>
      <div class="ap-alert" role="status"></div>
    </div>
    <div class="ap-face">
      ${dialArt()}
      <div class="ap-zones"><span>◀ 冷ます</span><span>温める ▶</span></div>
      <div class="ap-coals">
        <div class="ap-embers">${[1,2,3,4].map(() => `<img src="img/ui/making/${coal}.webp" alt="">`).join("")}</div>
        <strong>交換する炭の数</strong>
        <div class="ap-quantity">${[0,1,2,3,4].map(n => `<button data-count="${n}">${n}<small>個</small></button>`).join("")}</div>
      </div>
    </div>
    <div class="ap-base">
      <div class="ap-status"><span>温度</span><strong></strong><span class="ap-target"></span></div>
      <div class="ap-tip" role="status"></div>
      <div class="ap-buttons">
        <div class="ap-round"></div>
        <button class="ap-stop primary">吸う</button><button class="ap-serve secondary">${care ? "整え終える" : "提供する"}</button>
        <button class="ap-exchange primary"></button>
        <button class="ap-taste secondary">吸って確かめる</button><button class="ap-return primary">そのまま戻す</button>
      </div>
    </div>
  </div>`;
  const $ = selector => root.querySelector(`.ap-${selector}`);
  const stage = $("stage"), hand = $("hand"), pointer = $("pointer"), preview = $("preview");
  const word = $("status strong"), hint = $("tip"), callout = $("alert"), action = $("stop"), serve = $("serve");
  const select = $("quantity"), confirm = $("exchange"), progress = $("progress");
  const setText = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  const setMode = next => { mode = next; stage.dataset.mode = mode; };
  const move = () => { hand.style.transform = `rotate(${(pos * 180 - 90).toFixed(2)}deg)`; };
  const writeTemp = () => {
    pointer.style.bottom = pct(temp);
    setText(word, care && temp <= .14 ? "冷えすぎ注意" : temperatureWord(temp, bands));
    const tone = isIdealTemperature(temp, bands) ? "var(--mint)" : temp < bands.ideal[0] ? "#94d9ff" : "var(--rose)";
    if (word.style.color !== tone) word.style.color = tone;
  };

  function redraw() {
    bands = temperatureBands(cs);
    $("bands").innerHTML = ["ideal", "nearRainbow", "rainbow"].map(key => {
      const [low, high] = bands[key];
      return `<i style="bottom:${pct(low)};height:${pct(high-low)}"></i>`;
    }).join("");
    $("life span").innerHTML = flavorLeafStages(cs.leaf).map(s => `<i data-state="${s}"></i>`).join("");
    $("life").setAttribute("aria-label", `葉の持ち 残り${cs.leaf.hp}枚`);
    writeTemp();
  }

  function plan() {
    const leaf = { ...cs.leaf };
    if (pulls + 1 > safe) applyLeafDamage(leaf, leafDamagePerPull(cs));
    future = leaf.hp > 0 ? temperatureBands({ ...cs, leaf }) : null;
    period = (tutorial ? PULL_TUNING.lessonPeriod : PULL_TUNING.period) * skill.slow(cs) * focus.slow;
    moves = dialActions(cs, care, focus);
    if (care) for (const move of moves) move.heat = Math.min(move.heat, Math.max(0, CARE_PULL_HEAT_LIMIT - spentHeat));
    updateAim();
  }

  function updateAim() {
    lastCore = core;
    if (pulls >= MAX_PULLS) {
      $("aim").replaceChildren();
      if (target) {
        target = null;
        $("cells").innerHTML = dialColors(moves, null, hazards);
      }
      setText(hint, `「${serve.textContent}」で完了しよう`);
      return;
    }
    if (!future) {
      $("aim").replaceChildren();
      target = null;
      hazards ??= [];
      for (const [i, move] of moves.entries()) move.to = destination(i, core, move, null, bands, care);
      if (dialKey !== "last") $("cells").innerHTML = dialColors(moves, null, hazards);
      dialKey = "last";
      setText(hint, "次の一口で葉が尽きます");
      return;
    }
    target = rainbowStop(core, bands, future, moves, hazards || [], care);
    const span = target ? target.end - target.start : 1;
    const nearest = {};
    for (const [i, move] of moves.entries()) {
      move.to = destination(i, core, move, target, future, care);
      move.good = isIdealTemperature(move.to, future);
      const side = nearRainbowSide(move.to, future);
      move.platinum = false;
      if (!side) continue;
      if (target) {
        move.platinum = side === "low" ? i >= target.start - span && i < target.start : i >= target.end && i < target.end + span;
      } else {
        const distance = Math.abs(move.to - future.rainbow[side === "low" ? 0 : 1]);
        if (!nearest[side] || nearest[side].distance > distance) nearest[side] = { i, distance };
      }
    }
    for (const { i } of Object.values(nearest)) moves[i].platinum = true;
    if (!hazards) {
      const platinum = indices.filter(i => moves[i].platinum).map(i =>
        [i/N, (i+1)/N, moves[i].to < future.rainbow[0] ? "low" : "high"]);
      const green = platinum.map(([a,b,side]) => side === "low" ? [a-span/N, a] : [b, b+span/N]);
      hazards = chooseRunawayCells(care ? 0 : cs.steam?.hits, N, target && [target.start/N, target.end/N],
        platinum, green, core < future.center ? 1 : 0);
      if (hazards.length) {
        cs.runawayCells = hazards.slice();
        callout.textContent = `暴走マス「!」を避けよう`;
        alertTime = RUNAWAY_ALERT_MS / 1000;
      }
    }
    const key = moves.map((m,i) => (contains(i,target) ? "*" : m.platinum ? "P" : m.good ? "G" : "-") + (m.just ? "J" : "")).join("");
    if (key !== dialKey) {
      $("cells").innerHTML = dialColors(moves, target, hazards);
      $("aim").innerHTML = rainbowMarker(target);
      dialKey = key;
    }
    if (pulls >= min && isRainbowTemperature(temp, bands)) setText(hint, `虹に届いた！「${serve.textContent}」で仕上げよう`);
    else if (pulls >= min && isIdealTemperature(temp, bands)) setText(hint, `いい温度！「${serve.textContent}」で仕上げよう`);
    else if (care && spentHeat >= CARE_PULL_HEAT_LIMIT && temp < bands.center) setText(hint, "これ以上は温まりません。調整を終えよう");
    else if (pulls >= safe) setText(hint, "ここからは一口ごとに葉が傷みます");
    else if (target) setText(hint, "「虹」の星に針が来たら「吸う」を押そう");
    else setText(hint, temp < bands.center ? "右の赤で吸って、虹に近づけよう" : "左の青で吸って、虹に近づけよう");
  }

  // 本編と同じく提供できる口数で満額、試し吸い前の調整は35%。
  // 吸いすぎなどの減点は加点とは独立した pullRankLive で渡す。
  const scoreNow = () => Math.min(100, pullResult(temp, pulls, justs, bands, safe).score
    + Math.min(SKILL_TUNING.criticalCap, criticals * SKILL_TUNING.critical));
  let rankLive = null, lastRankTime = 0;
  function publishRank() {
    const score = scoreNow(), progress = pulls ? Math.min(1, pulls / min) : .35;
    rankLive = care ? { step: `care${round}`, score, progress }
      : { step: "shisha", pull: { score, temp, pulls, rankBonus }, progress };
    lastRankTime = driftTime;
    updateRank?.(rankLive);
  }

  function finish(failed) {
    if (mode === "end" || signal.aborted) return;
    setMode("end");
    silence();
    const key = care ? `care${round}` : "pull";
    const result = pullResult(temp, pulls, justs, bands, safe);
    const score = failed ? 0 : scoreNow();
    const entry = { score, grade: gradeOf(score), temp, startTemp: initial, pulls, extraPulls: Math.max(0, pulls - safe),
      justs, criticals, smokeRings: 0, coals: count, inZone: !failed && result.inZone, optimal: !failed && result.optimal,
      over: failed ? failed === "burnt" : temp > bands.ideal[1], under: failed ? failed === "cold" : temp < bands.ideal[0] };
    if (failed) {
      entry.failed = cs.failed = failed;
      if (failed === "burnt") cs.burnt = true;
      sound("bad");
    } else settleGrowthPhase(state, cs, key, entry, justs > 0);
    if (care) {
      cs.care = entry;
      cs.careHistory[round-1] = { ...entry, coalsDetail: { ...cs.careCoals } };
    } else {
      cs.pull = entry;
      cs.pullDone = true;
      if (!failed) Object.assign(entry, { rankBonus, optimalWidth: bands.optimal[1]-bands.optimal[0] });
      recordNaruFinish(cs, bands);
    }
    delete cs.pullRankLive;
    scoreStep(cs, key, entry.score);
    updateRank?.(null);
    done();
  }

  function aim() {
    setMode("aim");
    progress.setAttribute("stroke-dashoffset", 1);
    $("round").innerHTML = `吸った回数<b>${pulls} / ${MAX_PULLS}</b>`;
    $("target").textContent = pulls < min ? `あと${min - pulls}口で${care ? "完了" : "提供"}` : `残り ${MAX_PULLS-pulls} 口`;
    action.disabled = pulls >= MAX_PULLS;
    action.textContent = "吸う";
    serve.disabled = pulls < min;
    plan();
    move();
  }

  function inhale() {
    if (mode !== "aim" || action.disabled || signal.aborted) return;
    const tapped = cell(pos), danger = hazards.includes(tapped), star = contains(tapped, target);
    const landed = star ? (target.start + target.end)/(2*N) : mid(tapped);
    const selected = moves[cell(landed)];
    const timing = care || star ? landed : pos;
    pos = landed;
    move();
    poseTime = 0;
    stage.classList.remove("ap-out");
    callout.textContent = "";
    pulls++;
    if (pulls > safe || (!care && pulls > 2)) {
      cs.pullRankLive = { step: care ? `care${round}` : "pull", extra: Math.max(0, pulls - safe), pulls };
      updateRank?.(rankLive);
    }
    setMode("draw");
    action.disabled = serve.disabled = true;
    action.textContent = "吸っている…";
    hint.textContent = danger ? "暴走！　温度が乱れ、葉が傷んだ" : selected.label;
    if (danger) { applyLeafDamage(cs.leaf, RUNAWAY_TUNING.leafDamage); redraw(); }
    if (care && selected.heat > 0) spentHeat += selected.heat;
    const strength = (selected.id === "keep" ? .65 : 1) * waterComfort(cs.water).bubble;
    motion = { elapsed: 0, duration: DRAW_MS[selected.id]/1000, from: temp, strength,
      to: danger ? clamp(core + runawayHeat(landed), 0, 1) : care ? clamp(core + selected.heat, 0, 1) : selected.to,
      danger, selected, timing };
    sound(danger ? "bad" : "tap");
  }

  function endDraw() {
    silence();
    const { danger, selected, timing } = motion;
    if (selected.just && !danger) {
      justs++;
      if (growthCritical(state, timing - selected.center, selected.width, { tutorial })) criticals++;
    }
    if (pulls > safe || temp >= harsh) strainBench(cs);
    if (pulls > safe) applyLeafDamage(cs.leaf, leafDamagePerPull(cs));
    if (cs.leaf.hp <= 0) return finish("leaf");
    redraw();
    if (!care && !danger) rankBonus = Math.min(1.1, rankBonus +
      (isRainbowTemperature(temp, bands) ? .45 : nearRainbowSide(temp, bands) ? .2 : 0));
    sound(isIdealTemperature(temp, bands) ? "good" : "ok");
    const strength = isRainbowTemperature(temp, bands) ? 1 : isIdealTemperature(temp, bands) ? .84 : .52;
    stage.style.setProperty("--ap-density", strength);
    stage.classList.add("ap-out");
    poseTime = 2.4;
    publishRank();
    aim();
  }

  function choose(n) {
    count = n;
    const { add, damage } = exchanges[n];
    const to = clamp(initial + add, 0, 1);
    for (const b of select.children) b.setAttribute("aria-pressed", Number(b.dataset.count) === n);
    Array.from($("embers").children).forEach((img,i) => { img.hidden = i >= n; });
    $("round").innerHTML = `調整<b>${round} / 2</b>`;
    preview.style.bottom = pct(to);
    preview.hidden = !n;
    $("target").textContent = `予想　${temperatureWord(to, bands)}`;
    hint.textContent = isBurnt(to) ? "このままでは焦げます。炭を減らそう" : damage ? "急な温度上昇で葉が傷みます"
      : !n ? "交換しないと冷めやすくなります" : "白い印が交換後の温度。虹に近づけよう";
    confirm.textContent = n ? `炭を${n}個交換` : "交換しない";
  }

  function exchange() {
    if (mode !== "select") return;
    const { add, cooling: rate, picks } = exchanges[count];
    cooling = rand(.008, .011) * assistEffect(cs).cool * careCoolingRate(cs) * rate / (1 + (growthPerks(state)?.coal || 0) / 100);
    cs.careCoals = { count, picks, place: count ? "std" : null };
    setMode("warming");
    if (count) SE.coalPlace(); else sound("tap");
    const exchangeTime = handlingFactor(cs, "exchangeTime");
    motion = { elapsed: 0, duration: count ? 1.4 * exchangeTime : .45, exchangeTime, add, from: temp };
    hint.textContent = count ? "焼きたての炭で、熱を戻す…" : "今の炭で、温度を保つ…";
    confirm.disabled = true;
    confirm.textContent = "調整中";
    for (const button of select.children) button.disabled = true;
  }

  function afterExchange() {
    const { damage } = exchanges[count];
    if (damage) applyLeafDamage(cs.leaf, damage);
    if (cs.leaf.hp <= 0) return finish("leaf");
    setMode("decide");
    redraw();
    publishRank();
    $("target").textContent = "温度を確認";
    $("coals strong").textContent = count ? `炭を${count}個交換した` : "今の炭で続ける";
    hint.textContent = damage ? "熱で葉が傷んだ。吸いすぎに注意" : "吸って確かめる間は徐々に冷めます";
    sound(damage ? "bad" : "ok");
  }

  select.onclick = e => {
    const b = e.target.closest("button");
    if (b && mode === "select") { choose(Number(b.dataset.count)); sound("tap"); }
  };
  confirm.onclick = exchange;
  $("taste").onclick = () => { if (mode === "decide") aim(); };
  $("return").onclick = () => { if (mode === "decide") finish(); };
  serve.onclick = () => { if (mode === "aim" && !serve.disabled) finish(); };
  action.onpointerdown = e => { if (e.button === 0 && e.isPrimary) inhale(); };
  action.onclick = e => { if (e.detail === 0) inhale(); };
  document.addEventListener("keydown", e => {
    if (mode !== "aim" || root.closest("[inert]") || e.repeat || e.target.closest("button")) return;
    if (e.code === "Space") { e.preventDefault(); inhale(); }
    if (e.key === "Enter" && !serve.disabled) finish();
  }, { signal });

  redraw();
  if (care) { setMode("select"); choose(count); } else aim();

  frame(dt => {
    if (mode === "end") return;
    if (poseTime > 0 && (poseTime -= dt) <= 0) stage.classList.remove("ap-out");
    if (alertTime > 0 && (alertTime -= dt) <= 0) callout.textContent = "";
    if (mode === "aim") {
      if (!action.disabled) {
        pos = clamp(pos + direction * Math.min(2 * dt / period, .9 / N), 0, 1);
        if (!pos || pos === 1) direction *= -1;
        move();
      }
      if (!care) return;
      driftTime += dt;
      core = clamp(core - cooling * dt, 0, 1);
      temp = clamp(core + wobble * Math.sin(driftTime * 1.7 + phase), 0, 1);
      writeTemp();
      if (isColdOut(temp)) return finish("cold");
      if (isBurnt(temp)) return finish("burnt");
      if (driftTime - lastRankTime >= .25) {
        lastRankTime = driftTime;
        if (scoreNow() !== rankLive?.score) publishRank();
      }
      // 冷めて星の目盛りから虹に届かなくなる瞬間だけは、次の描き直しを待たない。
      const missed = target && !isRainbowTemperature(core + moves[Math.floor((target.start + target.end) / 2)].heat, future);
      if (missed || Math.abs(core - lastCore) >= .001) updateAim();
    } else if (mode === "draw" || mode === "warming") {
      motion.elapsed += dt;
      const p = Math.min(1, motion.elapsed / motion.duration);
      if (mode === "draw") {
        if (!stopBubbles && motion.strength > 0) stopBubbles = startBubbling({ strength: motion.strength });
        progress.setAttribute("stroke-dashoffset", 1 - p);
      }
      const k = mode === "draw" ? drawProgress(p, 1) : motion.exchangeTime > 1 ? p*p : 1 - (1-p)**2;
      core = temp = clamp(motion.from + (mode === "draw" ? motion.to-motion.from : motion.add) * k, 0, 1);
      writeTemp();
      if (isBurnt(temp)) return finish("burnt");
      if (care && isColdOut(temp)) return finish("cold");
      if (p >= 1) { if (mode === "draw") endDraw(); else afterExchange(); }
    }
  });
}

export function pull(cs, ui) { play(cs, ui, 0); }
export function care(cs, ui, round) { play(cs, ui, round); }
