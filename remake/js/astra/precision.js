// アルミとコンロを縦の作業面で直接操作する。判定は本編の角度・押し時間・焼成時刻で行う。
import { el, clamp, rand } from "../core/util.js";
import { state } from "../core/state.js";
import { makingUrl } from "../core/data.js";
import { SE } from "../core/audio.js";
import { craftCondition } from "../core/condition.js";
import { growthSkill, growthCritical, settleGrowthPhase, SKILL_TUNING } from "../core/growth-effects.js";
import { skill, gradeOf } from "../craft/common.js";
import { scoreStep } from "../craft/session.js";
import { assistEffect } from "../craft/retry-assist-level.js";
import { drawFeel } from "../craft/draw-feel.js";
import { HOLES_TUNING, evaluate } from "../craft/holes.js";
import { usesFoil, skippedFoilResult, foilHeatProfile, HOLE_SIZES, PRESS, needleHalfArc,
  needleOffset, referenceDegrees, circularAngleDistance, pressLimit, pressDepth } from "../craft/holes_logic.js";
import { availableHoleTemplates, DEFAULT_HOLE_TEMPLATE, HOLE_TEMPLATES, ringsForTemplate } from "../craft/holes_templates.js";
import { coalTypes } from "../craft/coals.js";
import { coalSpriteFiles, coalSpots, STOVE_ZOOM_SPOTS } from "../craft/heat_view.js";
import { FOIL_VIEW } from "../craft/worker-holes.js";
import { WORKER_SCENES, workerSceneUrl } from "../craft/worker-scenes.js";
import { HEAT_GRADES, HEAT_TUNING, coalJustSeconds, spaceReadyTimes, phaseOf,
  evaluateCoalTiming, summarizeCoalTimings, heatPowerFromPicks } from "../craft/heat_logic.js";

const TAU = Math.PI * 2;
const picture = file => el("img", { src: makingUrl(file), alt: "", draggable: false });
const instruction = (title, hint) => el("div.az-instruction", [el("b", title), el("span", hint)]);
const position = (a, r) => ({ left: (50 + 50 * r * Math.cos(a)) + "%", top: (50 + 50 * r * Math.sin(a)) + "%" });
const markAngle = (ring, k) => ring.phase + TAU * k / ring.targets;
const totalHoles = template => Object.values(template.counts).reduce((n, value) => n + value, 0);

// 本編の手元の絵と真上の拡大図を同じ角度で動かす。上は楕円に投影し、針先と実際の穴を合わせる。
function foilBench(disc) {
  const { cx, cy, rx, ry, tipX, tipY, width, height } = FOIL_VIEW;
  const marks = el("div.az-pinholes");
  const hand = el("div.az-hand", [picture("hajime_craft_holes_hover.png"), picture("hajime_craft_holes_contact.png")]);
  const illustration = el("div.az-hands", [picture(WORKER_SCENES.holes.file), marks, hand]);
  const view = el("div.az-bench", [el("div.az-cutaway", [illustration]), disc]);
  const project = (angle, radius) => [
    100 * (cx + Math.cos(angle) * radius * rx) / width,
    100 * (cy + Math.sin(angle) * radius * ry) / height,
  ];
  function move(angle, radius, down) {
    const [x, y] = project(angle, radius);
    hand.style.transform = `translate(${x - 100 * tipX / width}%,${y - 100 * tipY / height}%)`;
    if (hand.classList.contains("az-contact") !== down) hand.classList.toggle("az-contact", down);
  }
  function pierce(angle, radius, size) {
    const [x, y] = project(angle, radius);
    marks.append(el("i", { style: { left: x + "%", top: y + "%", width: Math.max(.35, size * .72) + "%" } }));
    move(angle, radius, false);
  }
  move(-.5, .75, false);
  return { view, move, pierce };
}

function selectVent(cs, { root, done, sound }) {
  const lid = el("div.az-lid", [picture("lotos_hagal_set.png")]);
  const options = ["open", "closed"].map((value, i) => el("button.secondary.az-option", {
    onclick: () => { sound("tap"); choose(value); },
  }, [i ? "通気を閉じる" : "通気を開ける", el("small", i ? "熱をこもらせる" : "熱を逃がす")]));
  function choose(value) {
    cs.vent = value;
    options.forEach((node, i) => node.setAttribute("aria-pressed", String((value === "closed") === !!i)));
    lid.dataset.vent = value;
  }
  choose(cs.vent || "open");
  root.append(el("div.az-stage", [
    instruction("蓋の通気を決める", "ロートスはアルミを使わず、直接のせる。"),
    lid, el("div.az-options", options),
    el("button.primary", { text: "この通気で進む", onclick: () => {
      cs.holes = skippedFoilResult(cs.vent);
      done();
    } }),
  ]));
}

export function holes(cs, ui) {
  if (!usesFoil(cs)) return selectVent(cs, ui);
  const options = cs.availableHoleTemplateIds?.length
    ? HOLE_TEMPLATES.filter(t => cs.availableHoleTemplateIds.includes(t.id) || cs.holeTemplateId === t.id)
    : availableHoleTemplates(state.flags);
  const disc = el("div.az-disc", [picture("foil_interactive_top.png")]);
  const bench = foilBench(disc);
  const forecast = el("div.az-forecast");
  const choices = options.map(t => el("button.secondary.az-option", {
    onclick: () => { ui.sound("tap"); select(t); },
  }, [t.feel, el("small", totalHoles(t) + " 穴")]));
  const start = el("button.primary", { text: "穴あけを始める" });
  const stage = el("div.az-stage.az-foil", [
    bench.view, el("div.az-guide", "穴が少ないほど吸い感が重く、熱がこもる。"),
    forecast, el("div.az-options", choices), start,
  ]);
  ui.root.append(stage);

  // プレビューと操作中の目印は同じ要素。刺すごとに一つずつ穴へ変える。
  const phases = new Map();
  let rings;
  function select(template) {
    cs.holeTemplateId = template.id;
    choices.forEach((button, i) => button.setAttribute("aria-pressed", String(template === options[i])));
    rings = ringsForTemplate(template).map(ring => {
      if (!phases.has(ring.id)) phases.set(ring.id, rand(0, TAU));
      return { ...ring, phase: phases.get(ring.id), holes: [], taken: Array(ring.targets).fill(false) };
    });
    disc.replaceChildren(disc.firstChild);
    for (const ring of rings) {
      const track = el("div.az-ring", { style: { width: ring.r * 100 + "%" } });
      ring.dots = ring.taken.map((_, k) => el("i.az-dot", { style: position(markAngle(ring, k), ring.r) }));
      disc.append(track, ...ring.dots);
    }
    const holes = { outer: 0, middle: 0, ...template.counts, total: totalHoles(template) };
    const { warmup } = foilHeatProfile(holes);
    forecast.replaceChildren(el("span", ["吸い感　", el("b", drawFeel({ ...cs, holes }))]),
      el("span", ["熱　", el("b", warmup > 1.015 ? "上がりやすい" : warmup < .985 ? "上がりにくい" : "標準")]));
  }
  select(options.find(t => t.id === (cs.holeTemplateId || DEFAULT_HOLE_TEMPLATE)) || options[0]);
  start.addEventListener("click", () => {
    ui.sound("ok");
    punch(cs, ui, stage, disc, bench, rings, options.find(t => t.id === cs.holeTemplateId));
  }, { once: true });
}

function punch(cs, ui, stage, disc, bench, rings, template) {
  const { frame, done, now, signal } = ui;
  SE.foilPunchWarm();
  const tuning = HOLES_TUNING, lesson = cs.mode === "tutorial";
  const slow = skill.slow(cs) * (lesson ? tuning.lessonSlow : 1);
  const perfect = tuning.perfectDeg * skill.window(cs, "holes") * (lesson ? tuning.lessonPerfect : 1);
  const good = tuning.goodDeg * craftCondition(cs).window * (lesson ? tuning.lessonGood : 1) * assistEffect(cs).holesGood;
  const limit = (lesson ? tuning.lessonTimeLimit : tuning.timeLimit + (growthSkill(state, "K01") ? SKILL_TUNING.holesSeconds : 0)) * assistEffect(cs).slow;
  const tally = { perfect: 0, good: 0, miss: 0, rough: 0, tooClose: 0, blank: 0, shallow: 0 };
  const count = el("b"), points = el("b", "―"), timer = el("small");
  const legend = el("div.az-ledger", [count, timer, el("span", ["精度　", points, " 点"])]);
  const cursor = el("i.az-needle");
  const marker = el("i.az-bead"), depthBar = el("i"), standard = el("span.az-target");
  const scan = el("div.az-scan", [standard, marker]);
  const depth = el("div.az-depth", { style: {
    "--from": PRESS.shallow / pressLimit(slow) * 100 + "%",
    "--to": PRESS.small / PRESS.large * 100 + "%",
  } }, [depthBar]);
  const note = el("div.az-feedback", { role: "status", text: "最初の穴に位置と大きさを揃えよう" });
  const guide = el("div.az-guide", "金の枠で押して、緑の帯で離す");
  const button = el("button.primary.az-press", "穴を開ける");
  stage.classList.add("az-playing");
  stage.replaceChildren(bench.view, legend, note, scan, guide, depth, button);
  disc.append(cursor);
  button.focus({ preventScroll: true });

  let ri = 0, ring = rings[ri], hold = null, advance = 0;
  const start = now();
  let sweepStart = start, reference = 0;
  const offsetAt = t => needleOffset(t - sweepStart, needleHalfArc(ring.targets), slow).offset;
  const aim = () => {
    const k = ring.holes.length;
    const dot = ring.dots[k];
    const angle = markAngle(ring, k) + reference * needleHalfArc(ring.targets);
    Object.assign(dot.style, position(angle, ring.r));
    dot.classList.add("az-next");
    count.textContent = ring.label + "　" + ring.holes.length + " / " + ring.targets;
  };
  aim();
  function release(t) {
    const { offset, at } = hold;
    hold = null;
    const k = ring.holes.length, arc = needleHalfArc(ring.targets);
    const a = markAngle(ring, k) + offset;
    const d = referenceDegrees(offset, arc);
    const sizeKey = pressDepth(t - at, slow), size = HOLE_SIZES[sizeKey];
    const close = ring.holes.some(hole => referenceDegrees(circularAngleDistance(hole.a, a), arc) < good * .8);
    const kind = d <= perfect ? "perfect" : d <= good ? "good" : close ? "close" : "rough";
    tally[sizeKey === "shallow" ? "shallow" : kind === "close" ? "tooClose" : kind]++;
    ring.taken[k] = true;
    ring.holes.push({ a, k, d, size, kind });
    bench.pierce(a, ring.r, size);
    const dot = ring.dots[k];
    dot.className = "az-dot az-pierced";
    Object.assign(dot.style, position(a, ring.r));
    dot.style.setProperty("--size", Math.max(.5, size));
    // 穴ごとの記録は本編の目印基準。操作中の枠と一言は採点と同じく最初の穴に合わせる。
    const error = referenceDegrees(offset - reference * arc, arc);
    const goodHit = sizeKey !== "shallow" && error <= good;
    SE.foilPunch({ depth: sizeKey, kind });
    depth.style.setProperty("--last", 100 * clamp((t - at) / pressLimit(slow), 0, 1) + "%");
    const diameter = { small: "小", wide: "やや大", large: "大" }[sizeKey];
    const text = error <= perfect ? "EXCELLENT" : error <= good ? "GOOD" : "ずれた";
    note.textContent = sizeKey === "shallow" ? "浅い穴　もう少し長く押そう" : text + "　・　" + diameter;
    note.dataset.hit = String(goodHit);
    if (ri === 0 && !k) {
      // 最初の穴のずれ（向きを含む）を各周の縮尺で再現する。
      reference = offset / arc;
      standard.style.left = (50 + reference * 50) + "%";
      depth.dataset.reference = sizeKey === "shallow" ? "small" : sizeKey;
      if (sizeKey === "large") guide.textContent = "金の枠で押して、最後まで押し込む";
    }
    const result = evaluate(rings, tally, Math.max(0, 1 - (t - start) / limit), good);
    points.textContent = result.score;
    ui.updateRank?.({ step: "holes", score: result.score, progress: result.completion });
    sweepStart = t;
    if (ring.holes.length < ring.targets) { aim(); return; }
    count.textContent = ring.label + "　完成";
    SE.perfect();
    cursor.hidden = marker.hidden = true;
    button.disabled = true;
    advance = t + .6;
    if (ri === rings.length - 1) {
      cs.holes = { ...result, templateId: template.id, templateLabel: template.label, plannedCounts: { ...template.counts } };
      settleGrowthPhase(state, cs, "holes", cs.holes, result.score >= 90);
      scoreStep(cs, "holes", cs.holes.score);
    }
  }
  function press(source) {
    if (hold || advance || signal.aborted || ui.root.inert) return;
    const at = now();
    hold = { source, at, offset: offsetAt(at) };
  }
  for (const node of [disc, button]) {
    node.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      e.preventDefault();
      node.setPointerCapture(e.pointerId);
      press(e.pointerId);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      node.addEventListener(type, e => { if (hold?.source === e.pointerId) release(now()); });
    }
  }
  button.addEventListener("keydown", e => {
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    if (!e.repeat) press(e.key);
  });
  window.addEventListener("keyup", e => { if (hold?.source === e.key) release(now()); }, { signal });
  ui.root.addEventListener("pause", () => { hold = null; });
  frame(() => {
    const t = now();
    if (hold && t - hold.at >= pressLimit(slow)) release(t);
    if (advance) {
      if (t < advance) return;
      if (++ri === rings.length) { done(); return; }
      ring = rings[ri];
      cursor.hidden = marker.hidden = button.disabled = false;
      button.focus({ preventScroll: true });
      advance = 0;
      sweepStart = t;
      aim();
    }
    const seconds = Math.ceil(limit - (t - start));
    const label = seconds > 0 ? "目安　" + seconds + "秒" : "延長中";
    if (timer.textContent !== label) timer.textContent = label;
    const offset = hold ? hold.offset : offsetAt(t);
    const angle = markAngle(ring, ring.holes.length) + offset;
    bench.move(angle, ring.r, !!hold);
    cursor.style.transform = "rotate(" + angle + "rad) translateX(" + ring.r * 50 + "%)";
    marker.style.transform = "translateX(" + offset / needleHalfArc(ring.targets) * 50 + "%)";
    depthBar.style.transform = "scaleX(" + (hold ? (t - hold.at) / pressLimit(slow) : 0) + ")";
  });
}

// 本編と同じ六段階の焼け色。重ねる画像の不透明度だけを変化させる。
const burnStages = [
  ["lit", .08, .36], ["hot", .44, .22], ["dust", .72, .16], ["ash", .83, .17], ["white", 1.12, .34],
];
function stoveCoal(type, index, [x, y], label) {
  const files = coalSpriteFiles(type);
  const layers = burnStages.map(([stage]) => picture(files[stage]));
  const sprite = el("div.az-cinder", [picture(files.cold), ...layers]);
  // 同じ炭を寄りのコンロと、親指の届く固定位置の両方から取れる。
  const name = `${index + 1}番　${label}の炭を取り出す`;
  const button = el("button.az-coal", {
    "aria-label": name,
    style: { left: x * 100 + "%", top: y * 100 + "%" },
    disabled: true,
  }, [sprite, el("i", String(index + 1))]);
  const mini = picture(files.cold);
  const status = el("span", "待機");
  const meter = el("i");
  const row = el("button.secondary.az-key", { "aria-label": name },
    [mini, el("b", String(index + 1)), status, el("span.az-bar", [meter])]);
  let lastStage = -1;
  function paint(progress) {
    let visible = -1;
    burnStages.forEach(([, start, width], i) => {
      const opacity = String(Math.round(clamp((progress - start) / width, 0, 1) * 30) / 30);
      if (layers[i].style.opacity !== opacity) layers[i].style.opacity = opacity;
      if (progress >= start + width / 2) visible = i;
    });
    if (visible !== lastStage) {
      lastStage = visible;
      mini.src = visible < 0 ? makingUrl(files.cold) : layers[visible].src;
    }
  }
  paint(0);
  return { button, sprite, paint, row, status, meter, index };
}

function heatResult(timings) {
  const picks = timings.map(t => t.phase);
  const { summary, criticals, score } = heatScore(timings);
  const stat = (key, base = 50) => clamp(base + picks.reduce((sum, g) => sum + HEAT_GRADES[g][key], 0) / picks.length, 0, 100);
  return {
    score, grade: gradeOf(score), picks, timings, criticals,
    timingAccuracy: summary.accuracy, meanAbsoluteError: summary.meanAbsoluteError,
    just: picks.filter(g => g === "just").length,
    early: picks.filter(g => g === "raw" || g === "early").length,
    over: picks.filter(g => g === "over").length,
    heatPower: heatPowerFromPicks(picks), heatStability: stat("hs"), startup: stat("su"),
    burnRisk: stat("br", 30), aromaRetention: stat("ar", 55), flash: picks.includes("just"),
  };
}

function heatScore(timings) {
  const summary = summarizeCoalTimings(timings);
  const criticals = timings.filter(t => t.critical).length;
  const score = Math.min(100, summary.accuracy +
    Math.min(SKILL_TUNING.criticalCap, criticals * SKILL_TUNING.critical));
  return { score, summary, criticals };
}

export function heat(cs, { root, sound, frame, now, done, signal, updateRank }) {
  const types = coalTypes(cs);
  const tutorial = cs.mode === "tutorial";
  const justSeconds = coalJustSeconds(skill.window(cs), tutorial, state.goods || []);
  const clarity = skill.clarity(cs);
  const ready = spaceReadyTimes(types.map(() => rand(...HEAT_TUNING.readyRange) * (tutorial ? 1.25 : 1)), HEAT_TUNING.readyGap);
  const labels = coalSpots(types.length).map(spot => spot[2]);
  const coals = STOVE_ZOOM_SPOTS[types.length].map((spot, i) => stoveCoal(types[i], i, spot, labels[i]));
  const stove = el("div.az-stove", [
    el("img", { src: "img/ui/vertical-craft/ui-stove-zoom.webp", alt: "" }), ...coals.map(c => c.button),
    el("div.az-sparks", { "aria-hidden": "true" }, Array.from({ length: 12 }, (_, i) =>
      el("i", { style: { left: 27 + (i * 17) % 46 + "%", top: 28 + (i * 7) % 31 + "%", animationDelay: i * -.23 + "s" } }))),
  ]);
  const tray = el("div.az-carrier", [picture("heat_carrier.png")]);
  const count = el("span", "0 / " + coals.length);
  const hero = el("div.az-tender", [
    el("img", { src: workerSceneUrl(WORKER_SCENES.heat), alt: "炭を見守るはじめ" }),
    el("div.az-vessel", [tray, el("div", ["炭壺　", count])]),
  ]);
  const keys = el("div.az-keys", coals.map(c => c.row));
  const start = el("button.primary", "炭を焼き始める");
  const action = el("div.az-heat-action", [start]);
  const note = el("div.az-feedback", { role: "status", text: "金の輪が出たら、炭か同じ番号をタップ。" });
  const stage = el("div.az-stage.az-heat", [
    hero, stove, note, action,
  ]);
  root.append(stage);
  let begin, finish, collected = 0;
  const live = { count: coals.length, timings: [], score: 0 };
  signal.addEventListener("abort", () => { if (cs.heatLive === live) delete cs.heatLive; }, { once: true });

  function pick(coal, t, automatic = false) {
    if (coal.timing || begin == null || root.inert || signal.aborted) return;
    const { index, button, status, row, sprite } = coal;
    const timing = evaluateCoalTiming(t, ready[index], justSeconds, { automatic });
    const critical = growthCritical(state, timing.errorSeconds, justSeconds, { tutorial, automatic });
    coal.timing = { ...timing, coal: index + 1, automatic, critical };
    if (critical) Object.assign(coal.timing, { rating: "会心", label: "会心の一服" });
    live.timings[index] = coal.timing;
    const picked = live.timings.filter(Boolean);
    live.score = heatScore(picked).score * picked.length / live.count;
    scoreStep(cs, "heat:" + index, timing.score / coals.length);
    updateRank?.();
    const just = timing.phase === "just";
    SE.coalSnip();
    if (just) SE.just();
    else sound(timing.rating === "GOOD" ? "good" : "bad");
    coal.paint(t / ready[index]);
    button.disabled = row.disabled = true;
    button.dataset.phase = "taken";
    row.dataset.phase = just ? "just" : "taken";
    const delta = timing.errorSeconds;
    status.textContent = automatic ? "自動" : critical ? "会心" : just ? "成功" : delta < 0 ? "早め" : "遅め";
    note.textContent = automatic ? "取り遅れ　・　自動回収" : coal.timing.label + "　" + (delta < 0 ? "−" : "＋") + Math.abs(delta).toFixed(2) + " 秒";
    note.dataset.hit = String(timing.rating !== "MISS");
    const [left, top] = [[51, 74], [36, 66], [62, 65], [48, 57]][collected++];
    count.textContent = collected + " / " + coals.length;
    Object.assign(sprite.style, { left: left + "%", top: top + "%" });
    tray.append(sprite);
    if (collected === coals.length) {
      delete cs.heatLive;
      cs.heat = heatResult(coals.map(c => c.timing));
      settleGrowthPhase(state, cs, "heat", cs.heat, cs.heat.just > 0);
      scoreStep(cs, "heat", cs.heat.score);
      finish = now() + .75;
    }
  }
  for (const c of coals) for (const node of [c.button, c.row]) {
    node.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      e.preventDefault();
      pick(c, now() - begin);
    });
    node.addEventListener("click", e => { if (!e.detail) pick(c, now() - begin); });
  }
  start.addEventListener("click", () => {
    sound("ok");
    action.replaceChildren(keys);
    cs.heatLive = live;
    SE.crackle();
    stage.classList.add("az-burning");
    begin = now();
    for (const c of coals) c.button.disabled = false;
    coals[0].button.focus({ preventScroll: true });
    window.addEventListener("keydown", e => {
      if (e.repeat || root.inert || e.ctrlKey || e.metaKey || e.altKey) return;
      const coal = coals[Number(e.key) - 1];
      if (coal) pick(coal, now() - begin);
    }, { signal });
    frame(() => {
      const t = now() - begin;
      if (finish) {
        if (now() >= finish) done();
        return;
      }
      for (const coal of coals) {
        if (coal.timing) continue;
        const target = ready[coal.index];
        const p = t / target;
        if (p > HEAT_TUNING.autoDrop) { pick(coal, t, true); continue; }
        coal.paint(p);
        const phase = phaseOf(p, justSeconds / target);
        const cue = phase === "pre" && p > 1 - .1 * clarity ? "soon" : phase;
        if (coal.button.dataset.phase !== cue) {
          coal.button.dataset.phase = coal.row.dataset.phase = cue;
          coal.status.textContent = { raw: "着火", early: "赤熱", pre: "灰", soon: "間近", just: "今！", hot: "遅め", over: "遅め" }[cue];
          if (cue === "just") {
            SE.tick();
            note.textContent = (coal.index + 1) + " 番　取り頃！";
            note.dataset.hit = "true";
          } else if (cue === "hot") {
            note.textContent = (coal.index + 1) + " 番　取り遅れに注意";
            note.dataset.hit = "false";
          }
        }
        coal.meter.style.transform = "scaleX(" + Math.min(p, 1) + ")";
      }
    });
  }, { once: true });
}
