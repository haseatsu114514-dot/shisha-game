// アルミ穴あけ BATTLE（master_spec 第2部 §1）
// テンプレートの配置を選び、リング上を時計回りに回り続ける針が目印に重なった瞬間に押して刺す（再設計 FB §3-3）。
// タイミング判定は押した瞬間に時間窓（±55/±105/±150ms）で確定し、押している長さで穴の大きさが決まる。
// 採点はタイミング精度70%＋押し時間の中央値偏差によるサイズ安定性30%。実際の穴数・リング配置を後工程の熱へ渡す。
import { updateDrawGauge } from "./draw-gauge.js";
import { drawFeel, drawLabel, drawResistance, lightDrawLesson } from "./draw-feel.js";
import { el, sleep, clamp, rand } from "../core/util.js";
import { createCraftClock } from "./clock.js";
import { countdown } from "../core/ui.js";
import { SE } from "../core/audio.js";
import { stepPanel, refreshBench, tickerSay, reactAudience, scoreStep, setBenchRankProgress, waitBenchReady, setBenchHoleAction, benchRoot, explainTutorialStep } from "./session.js";
import { effectBadge, effectLine, effectVisible, senseBand, effectTier } from "./effect-visual.js";
import { gradeOf, autoSkill, skill, resultCard, keys, popStamp } from "./common.js";
import { craftCondition } from "../core/condition.js";
import { state as gameState } from "../core/state.js";
import { growthSkill, settleGrowthPhase, SKILL_TUNING } from "../core/growth-effects.js";
import { artImg } from "./art.js";
import { sparks, burstFlash, shockRing, fxMode } from "./fx.js";

import { RINGS, templateComplete, evaluateFoil, liveFoilProgress, usesFoil, skippedFoilResult,
  effectiveOpenings, foilHeatProfile, HOLE_SIZES, NEEDLE_LEAD, needleAngleAt, ringSchedule, judgeTiming, TIMING_WINDOWS_MS,
  JUDGE_KIND, RHYTHM, rhythmBonusForCombo, pressDepth, pressLimit } from "./holes_logic.js";
import { HOLE_TEMPLATES, DEFAULT_HOLE_TEMPLATE, LIGHT_HOLE_TEMPLATE, availableHoleTemplates, ringsForTemplate, templateCountsLabel, templateName } from "./holes_templates.js";
import { stepVent } from "./steps.js";
import { craftStageEnabled } from "./stage-layout.js";
import { holePatternMark } from "./choice-marks.js";
import { renewalCraft } from "../core/craft-version.js";
import { assistEffect } from "./retry-assist-level.js";
export { RINGS } from "./holes_logic.js";
/**
 * 穴あけの手触りの調整値（CRN・P8）。試遊ページの ?tune=holes.timeLimit:40 で差し替えて試せる。
 * timeLimit: 時間評価の秒（レッスンは lessonTimeLimit）／perfectDeg・goodDeg: EXCELLENT・GOOD の判定幅（基準角の度）。
 * perfectDeg は 2.4 → 1.8（#5050）。補正なしの時間幅は ±64ms → ±48ms（基準角 15° を 0.4 秒で動く）。GOOD の 11 は変えない
 * lessonSlow・lessonPerfect・lessonGood: レッスンで針をゆっくり・幅を広くする倍率
 */
export const HOLES_TUNING = { timeLimit: 32, lessonTimeLimit: 48, perfectDeg: 1.8, goodDeg: 11, lessonSlow: 1.3, lessonPerfect: 1.5, lessonGood: 1.3 };
// リングが埋まってから次のリング（最後なら結果）へ自動で進むまで（CRN02）。完成の演出を見せる間。
const RING_ADVANCE_MS = 600;
const DEG = Math.PI / 180;
const foilSurface = () => artImg("foil_interactive_top.png", 430, "foil-surface", { h: 430 });
const depthOf = (size) => Object.keys(HOLE_SIZES).find(depth => HOLE_SIZES[depth] === size);
const holePosition = (a, r) => ({
  left: `${50 + Math.cos(a) * r * 50}%`, top: `${50 + Math.sin(a) * r * 50}%`,
});

function previousFoil(cs, templates) {
  const foil = cs.preparation?.previous?.foil;
  let template = templates.find(t => t.id === foil?.templateId);
  if (!template || !Number.isFinite(foil.elapsed) || foil.elapsed < 0 || !Array.isArray(foil.rings)) return null;
  if (template.id === LIGHT_HOLE_TEMPLATE && foil.rings.map(ring => ring?.holes?.length).join(",") === "12,16,8") {
    template = { ...template, counts: { outer: 12, middle: 16, inner: 8 } };
  }
  const rings = ringsForTemplate(template);
  if (foil.rings.length !== rings.length || !rings.every((ring, i) => {
    const saved = foil.rings[i];
    return Number.isFinite(saved?.phase) && Array.isArray(saved.holes) && saved.holes.length === ring.targets
      && saved.holes.every((hole, k) => hole?.k === k && Number.isFinite(hole.a) && Number.isFinite(hole.d) && hole.d >= 0
        && depthOf(hole.size) && ["perfect", "good", "rough", "close"].includes(hole.kind));
  })) return null;
  return { foil, template };
}

async function chooseTemplate(panel, cs, freshPhases) {
  const lightLesson = lightDrawLesson(cs);
  const currentDraw = drawResistance({ ...cs, holes: null });
  const lighten = lightLesson && drawLabel(currentDraw) !== "軽い";
  // Saved sessions keep their captured choices and selected legacy layout.
  const available = cs.availableHoleTemplateIds || availableHoleTemplates().map(template => template.id);
  const templates = HOLE_TEMPLATES.filter(template => available.includes(template.id) || template.id === cs.holeTemplateId);
  let initial = templates.find((template) => template.id === cs.holeTemplateId)
    || templates.find((template) => template.id === DEFAULT_HOLE_TEMPLATE) || templates[0];
  const previous = lightLesson ? null : previousFoil(cs, templates.filter(template => available.includes(template.id)));
  if (lighten && autoSkill()) initial = templates.find(template => template.id === LIGHT_HOLE_TEMPLATE) || initial;
  const illustrated = craftStageEnabled() && !renewalCraft(cs);
  const redo = new Set();
  const options = templates.map(template => ({
    template, name: template.feel || template.label, label: templateName(template),
    test: `hole-template-${template.id}`, recommended: lighten && template.id === LIGHT_HOLE_TEMPLATE,
    holes: `${Object.values(template.counts).reduce((sum, n) => sum + n, 0)}穴`,
  }));
  if (previous) options.unshift({ template: previous.template, reuse: true, name: "前回の穴を使う", test: "hole-reuse" });

  // 選択・予想・開け直す穴は共通の状態。縦では横画面の箔やボタンを組み立てない。
  const choice = await new Promise(resolve => {
    let render;
    const step = panel.craftStep = {
      id: "holes", phase: "choose", options, redo,
      selected: previous && cs.preparation.reuseFoil ? options[0] : options.find(option => !option.reuse && option.template === initial),
      select(option) {
        if (step.done) return;
        step.selected = option;
        redo.clear();
        SE.good();
        draw();
      },
      toggle(key) {
        if (!step.selected.reuse || step.done) return;
        if (!redo.delete(key)) redo.add(key);
        previewDraw();
      },
      confirm() {
        if (step.disabled || step.done) return;
        step.done = true;
        resolve(step.selected);
      },
    };
    function draw() {
      const { template: selected, reuse: recalled } = step.selected;
      step.dots = ringsForTemplate(selected).flatMap((ring, i) => {
        const saved = recalled ? previous.foil.rings[i] : null;
        const phase = saved?.phase ?? freshPhases?.get(ring.id) ?? -Math.PI / 2;
        return Array.from({ length: ring.targets }, (_, k) => {
          const a = phase + k * 2 * Math.PI / ring.targets;
          const dot = { ring, a, position: holePosition(a, ring.r) };
          if (!saved) return dot;
          const hole = saved.holes[k];
          return { ...dot, key: `${i}:${k}`, depth: depthOf(hole.size), angle: hole.a,
            test: `hole-reuse-${ring.id}-${k}`, label: `${ring.label}の穴 ${k + 1}を開け直す` };
        });
      });
      previewDraw();
    }
    function previewDraw() {
      const { template: selected, reuse: recalled } = step.selected;
      step.disabled = lighten && selected.id !== LIGHT_HOLE_TEMPLATE;
      step.coach = !lightLesson ? "" : !lighten ? "今は軽い。「普通」の配置ならそのままだ"
        : step.disabled ? "今日は穴を多くして「軽くする」でいくぞ"
        : "それでいこう。外周から順に、同じ加減で開けるぞ";
      step.startLabel = recalled ? (redo.size ? "選んだ穴を開け直す" : "この配置で進む")
        : illustrated ? "穴あけを始める" : "この配置で穴あけを始める";
      // 呼び出した穴は実際の径、開け直しと新規の目印は標準の小穴で予想する。
      const holes = { outer: 0, middle: 0, ...selected.counts, total: Object.values(selected.counts).reduce((sum, n) => sum + n, 0) };
      if (recalled) {
        const sizes = { small: 0, wide: 0, large: 0, shallow: 0 };
        for (const dot of step.dots) sizes[redo.has(dot.key) ? "small" : dot.depth]++;
        holes.holeSizes = sizes;
      }
      const { warmup } = foilHeatProfile(holes);
      // 吸い感は、水と詰め方に穴を加えた完成の見込み（左上の吸い感の目盛りと同じ。穴だけで見ると目盛りと食い違った）
      step.draw = `吸い感：${drawFeel({ ...cs, holes })}`;
      step.heat = `熱：${warmup > 1.015 ? "上がりやすい" : warmup < .985 ? "上がりにくい" : "標準"}`;
      const forecast = drawResistance({ ...cs, holes });
      if (panel.directCraft) Object.assign(panel.drawGauge, { current: currentDraw, forecast });
      else updateDrawGauge(benchRoot(cs)?.querySelector(".draw-feel-gauge"), currentDraw, forecast);
      render?.();
    }
    if (!panel.directCraft) render = mountTemplate(panel, step, illustrated, lightLesson, previous);
    draw();
    if (autoSkill()) step.confirm();
  });
  SE.good();
  cs.holeTemplateId = choice.template.id;
  return { template: choice.template, recalled: choice.reuse ? previous.foil : null, redo };
}

function mountTemplate(panel, step, illustrated, lightLesson, previous) {
  const preview = el("div.foil.ht-preview", { role: "img", dataset: { test: "hole-preview" } });
  const counts = el("div.ht-counts", { dataset: { test: "hole-template-counts" } });
  const note = el("small.ht-note");
  const lesson = lightLesson ? el("p.ht-lesson-coach", { role: "status" }) : null;
  const drawStat = el("span.ht-draw"), heatStat = el("span.ht-heat");
  const stats = el("div.ht-description", { role: "status" }, [drawStat, heatStat]);
  const choices = step.options.map(option => {
    const { template, name, test, recommended, holes } = option;
    const button = option.reuse ? el("button.btn.ghost.small.hole-reuse", {
      type: "button", text: name, dataset: { test },
    }) : el("button.btn.ht-option", { "aria-label": option.label, dataset: { test, recommended: String(recommended), holes } }, [
      illustrated ? holePatternMark(ringsForTemplate(template)) : null,
      el("span.btn-label", { text: name }),
      template.feel ? el("small.ht-option-holes", { text: template.label }) : null,
    ]);
    button.addEventListener("click", () => step.select(option));
    return button;
  });
  const startLabel = el("span.btn-label");
  const start = el("button.btn.primary", { dataset: { test: "hole-start" } }, [startLabel]);
  start.addEventListener("click", step.confirm);
  const editHint = previous ? el("small.hole-reuse-hint", { text: "そのまま使うか、開け直す穴だけ選べる。" }) : null;
  const cards = previous ? [choices[0], editHint, ...choices.slice(1)] : choices;
  const help = el("details.ht-help", [
    el("summary", { text: "配置と熱の回り方" }),
    illustrated ? counts : null,
    el("p", { text: "穴が少ないほど熱がこもる。穴の数と配置で熱の回り方が変わる" }),
    illustrated ? note : null,
  ]);
  const title = el("b.ht-title", { text: illustrated ? "穴の配置" : "穴あけテンプレート" });
  panel.append(el(illustrated ? "div.holes.hole-chooser" : "div.holes", [
    el("div.hr-stage", [preview]),
    el("div.ht-side", illustrated ? [
      el("div.hole-chooser-scroll", [title, ...cards, stats, lesson, help]), start,
    ] : [title, ...cards, counts, stats, lesson, help, note, start]),
  ]));
  let previewDots;
  return () => {
    start.disabled = step.disabled;
    startLabel.textContent = step.startLabel;
    if (lesson) lesson.textContent = step.coach;
    drawStat.textContent = step.draw;
    heatStat.textContent = step.heat;
    if (previewDots === step.dots) return;
    previewDots = step.dots;
    const { template: selected, reuse: recalled } = step.selected;
    choices.forEach((button, i) => button.setAttribute("aria-pressed", String(step.options[i] === step.selected)));
    if (editHint) editHint.hidden = !recalled;
    counts.textContent = templateCountsLabel(selected);
    note.textContent = `計${Object.values(selected.counts).reduce((sum, count) => sum + count, 0)}穴。熱の広がりは配置でも変わる`;
    const plane = el("div.foil-target-plane");
    preview.replaceChildren(foilSurface(), plane);
    preview.setAttribute("role", recalled ? "group" : "img");
    preview.setAttribute("aria-label", `${templateName(selected)}：${templateCountsLabel(selected)}`);
    RINGS.forEach((ring) => plane.append(el("div.foil-ring", {
      style: { width: `${ring.r * 100}%`, height: `${ring.r * 100}%`, opacity: selected.counts[ring.id] ? "1" : ".2" },
    })));
    for (const dot of step.dots) {
      if (!recalled) {
        plane.append(el("i.foil-marker.planned", { style: dot.position, dataset: { ring: dot.ring.id } }));
        continue;
      }
      const width = 10; // 盤に対するボタンの幅（%）
      const button = el("button.foil-reuse-dot", {
        type: "button", style: { ...dot.position, width: `${width}%`, height: `${width}%` },
        "aria-pressed": "false", "aria-label": dot.label, dataset: { test: dot.test },
      }, [el(`i.foil-hole.${dot.depth}`, { style: {
        left: `${50 + (Math.cos(dot.angle) - Math.cos(dot.a)) * dot.ring.r * 5000 / width}%`,
        top: `${50 + (Math.sin(dot.angle) - Math.sin(dot.a)) * dot.ring.r * 5000 / width}%`,
      } })]);
      button.addEventListener("click", () => {
        step.toggle(dot.key);
        button.setAttribute("aria-pressed", String(step.redo.has(dot.key)));
      });
      plane.append(button);
    }
  };
}

// 毎フレーム動く部分は、値が変わった時だけ書く。同じ値でも DOM へ書くと、ページ全体の見た目の再計算が毎フレーム走って重くなる（CRN・穴あけの重さ）
const putText = (node, text) => { if (node.textContent !== text) node.textContent = text; };
const putData = (node, key, value) => { if (node.dataset[key] !== value) node.dataset[key] = value; };
const putStyle = (node, key, value) => { if (node.style[key] !== value) node.style[key] = value; };
const putProp = (node, key, value) => { if (node[key] !== value) node[key] = value; };
const putClass = (node, name, on) => { if (node.classList.contains?.(name) !== on) node.classList.toggle(name, on); };

// 横画面のテスト用。縦では盤・針・操作の札を作らない。
function mountFoil(panel, { D, rings, template, basePerfWin, renewal }) {
  const disc = el("div.foil", { style: { width: `${D}px`, height: `${D}px` }, dataset: { test: "foil" } });
  const ringEls = rings.map((rg) => el("div.foil-ring", { style: { width: `${rg.r * 100}%`, height: `${rg.r * 100}%` }, dataset: { ring: rg.id } }));
  const markers = el("div.foil-markers");
  const holesLayer = el("div.foil-holes");
  const cursor = el(`div.foil-cursor${effectVisible("technique") ? ".technique-visible" : ""}`, { dataset: { test: "hole-needle" } });
  const plane = el("div.foil-target-plane", [...ringEls, markers, holesLayer, cursor]);
  disc.append(foilSurface(), plane);
  const ringLabel = el("div.hr-ring");
  const timeFill = el("b");
  const timeBar = el("i.hr-time-bar", [timeFill]);
  const feedback = el("div.hr-feedback", { "aria-live": "polite", dataset: { test: "hole-feedback" } });
  const plan = el("div.hr-plan", { dataset: { test: "hole-plan" } });
  // 桜井版（#3815）: 押している長さを「穴を開ける」の中の目盛りでも見せる。左の小さな穴（短く）から右の大きな穴（長く）へ伸びる。
  // 針の --press をそのまま写すだけで、判定・採点は変えない。リニューアル（第1章大会の旧方式）は従来のまま。
  const pressMeter = renewal ? null : el("span.hr-press-meter", { "aria-hidden": "true", dataset: { test: "hole-press-meter" } }, [el("i.hr-press-fill")]);
  const punchLabel = el("span.btn-label", { text: "穴を開ける" });
  const punchBtn = el("button.btn.primary.hr-punch", { dataset: { test: "hole-punch" } }, [punchLabel, pressMeter]);
  const nextBtn = renewal ? null : el("button.btn.small", { text: "次のリングへ", dataset: { test: "hole-next" } });
  // 文は「穴あけを終えて結果へ」のまま。前半を分けておく（スマホの狭い列では「結果へ」だけを出す・css/craft-phone.css）
  const doneBtn = renewal ? null : el("button.btn.small.ghost", { dataset: { test: "hole-done" } }, [el("span.hole-done-lead", { text: "穴あけを終えて" }), "結果へ"]);
  const side = el("div.hr-side", [el("small.ht-current", { text: templateName(template) }), ringLabel,
      effectVisible("technique") ? effectBadge("technique", "技") : null,
      senseBand(basePerfWin, 12), effectLine("technique", "技", "技術で針がゆっくり"),
      el("div.hr-time", [el("span", { text: "TIME" }), timeBar]), feedback, plan,
      el("p.hr-depth-hint", { dataset: { test: "hole-depth-hint" }, text: "同じ長さで押し続けると、穴の大きさが揃う。" }),
      punchBtn, renewal ? null : el("div.hr-row", [nextBtn, doneBtn])]);
  panel.append(el("div.holes", [el("div.hr-stage", [disc]), side]));
  return { disc, ringEls, markers, holesLayer, cursor, plane, ringLabel, timeFill, feedback, plan, pressMeter, punchLabel, punchBtn, nextBtn, doneBtn, side };
}

export async function runHoles(cs) {
  // ロートスHMDはアルミなし。穴あけ工程を飛ばし、中立な穴あけ相当値だけ残して次の工程へ。
  if (!usesFoil(cs)) {
    await stepVent(cs);
    cs.holes = skippedFoilResult(cs.vent);
    refreshBench();
    return;
  }
  await waitBenchReady(cs, "holes");
  const tutorial = cs.mode === "tutorial";
  const owner = gameState;
  const root = benchRoot(cs);
  const isCurrent = () => gameState === owner && benchRoot(cs) === root;
  // 穴あけのお手本動画は廃止（#3815）。押し加減は「穴を開ける」の中の目盛りと「?」の説明で伝える。
  const panel = stepPanel("holes", "アルミ穴あけ", "配置図を見てテンプレートを選ぶ。開始すると、針がリング上を回り続ける", { brief: "穴の配置を選んでから、穴あけを始める", directDraw: true });
  if (tutorial && !await explainTutorialStep(cs, "holes")) return;
  // 開始直後のプレビューと本番で目印の配置がずれないよう、リングごとの開始位相はここで一度だけ決めて両方で共有する。
  const freshPhases = new Map(RINGS.map((ring) => [ring.id, rand(0, Math.PI * 2)]));
  const { template, recalled, redo } = await chooseTemplate(panel, cs, freshPhases);
  if (!isCurrent()) return;
  // リニューアル（CRN02・05・08）: リングが埋まると自動で次へ・判定は穴のそば・刺した点の閃光・結果でアルミを残す。
  // 桜井版（CRN16）: リニューアル前のとおり「次のリングへ」「穴あけを終えて結果へ」のボタン・判定は右の札・小さな火の粉だけ。
  const renewal = renewalCraft(cs);
  stepPanel("holes", "アルミ穴あけ", renewal ? "針はリング上を回り続ける。目印に重なった瞬間に押し、少し押し込んでから離す。リングが埋まると次のリングへ進む"
    : "針はリング上を回り続ける。目印に重なった瞬間に押し、少し押し込んでから離す。リングが完成したら「次のリングへ」", { directDraw: true });
  const rings = ringsForTemplate(template);
  SE.foilPunchWarm?.(); // 刺す音に重ねる既存の録音を先に読んでおく
  const slow = skill.slow(cs) * (tutorial ? HOLES_TUNING.lessonSlow : 1);
  const perfWin = HOLES_TUNING.perfectDeg * skill.window(cs, "holes") * (tutorial ? HOLES_TUNING.lessonPerfect : 1);
  const basePerfWin = perfWin / (1 + 0.45 * effectTier("sense"));
  const goodWin = HOLES_TUNING.goodDeg * craftCondition(cs).window * (tutorial ? HOLES_TUNING.lessonGood : 1) * assistEffect(cs).holesGood;
  const limit = (tutorial ? HOLES_TUNING.lessonTimeLimit : HOLES_TUNING.timeLimit + (growthSkill(gameState, "K01") ? SKILL_TUNING.holesSeconds : 0))
    * assistEffect(cs).slow;
  // 操作の詳しい説明・凡例・採点は「?」へ。基本画面には置かない（ミニゲームUI共通の方針）。
  const guide = [
    ["狙う", "針はリング上を時計回りに回り続ける。目印に重なった瞬間に押す（タイミング判定は押した瞬間に決まる）"],
    ["押し加減", "押し始めて70ms以上で標準の穴になる。同じ長さで押し続けると大きさが揃う。浅すぎると空気が通りにくい"],
    ["吸い感", "水と詰め方に穴の通りが加わる。穴が多い「軽くする」ほど軽く、少ない「重くする」ほど重くなる。大きい穴も軽くなる。穴が少ないと熱がこもる。白い点は現在、点線の輪は完成予想"],
    ["採点", "各目印の理想タイミングとの差（EXCELLENT ±55ms／GOOD ±105ms／OK ±150ms）が70点、押し時間の揃いが30点。GOOD以上を続けるほど次のリングが速くなる"],
    ...rings.map(ring => [ring.label, ring.role]),
    // スマホの右の列は狭く、能力の効果は「技」「感」の札だけを出す。中身はここで読む（css/craft-phone.css。PC は今までどおり画面に出る）
    ...(effectVisible("technique") ? [["技", "技術で針がゆっくり", "bench-guide-phone"]] : []),
    ...(effectVisible("sense") ? [["感", "センスで成功の幅が広がる", "bench-guide-phone"]] : []),
  ];
  const timeHint = "時間が過ぎても、選んだ配置を最後まで開けられる";
  if (panel.directCraft) panel.addGuideExtra?.([...guide.map(([label, text]) => ({ label, text })), timeHint]);
  else root?.querySelector(".bench-guide-tip > p")?.after(el("div.bench-guide-extra", { dataset: { test: "hole-guide" } }, [
    el("ul", guide.map(([label, text, only]) => el(only ? `li.${only}` : "li", [el("b", { text: label }), el("span", { text })]))),
    el("p", { text: timeHint }),
  ]));

  // 毎フレームは針だけを渡す。目印・判定・札は一刺しぶんをまとめて更新する。
  const step = panel.craftStep = {
    id: "holes", phase: "punch", holes: [], markers: [], feedback: {}, cursor: { hidden: false },
  };
  let pendingSync = false;
  const changed = () => {
    if (pendingSync || !step.sync) return;
    pendingSync = true;
    Promise.resolve().then(() => { pendingSync = false; step.sync?.(); });
  };
  const D = 430;
  const { disc, ringEls, markers, holesLayer, cursor, plane, ringLabel, timeFill, feedback, plan, pressMeter, punchLabel, punchBtn, nextBtn, doneBtn, side } =
    panel.directCraft ? {} : mountFoil(panel, { D, rings, template, basePerfWin, renewal });
  let firstHole = tutorial, manualJusts = 0;
  const report = (text, kind, options) => {
    if (kind) reactAudience(cs, kind);
    if (!feedback) return;
    feedback.replaceChildren();
    popStamp(feedback, text, kind, "50%", "50%", options);
  };
  // 一刺しの判定は、目が向いている穴のすぐ外側に出す（CRN05。右の札まで目を動かさない）
  const calloutAt = (text, kind, a, r, options) => {
    reactAudience(cs, kind);
    if (!plane) return;
    const [x, y] = posOf(a, Math.min(1.02, r + 0.17));
    plane.querySelectorAll?.(":scope > .stamp").forEach((old, i, all) => { if (i < all.length - 1) old.remove(); });
    // 長い文字（浅い穴…）でも盤の外へ切れないよう、横は内側へ寄せる
    const keep = (v, edge) => Math.max(edge, Math.min(100 - edge, v));
    popStamp(plane, text, kind, `${keep(50 + x * 50, text.length > 9 ? 26 : 16)}%`, `${keep(50 + y * 50, 6)}%`, options);
  };
  // 一刺しの判定の出し先（桜井版は右の札）
  const judged = (text, kind, a, r) => {
    const options = { timing: !firstHole };
    if (renewal) calloutAt(text, kind, a, r, options);
    else report(text, kind, options);
  };
  // ---- 状態
  const tally = { perfect: 0, good: 0, miss: 0, rough: 0, tooClose: 0, blank: 0, shallow: 0 };
  const actualHoles = { total: 0, holeSizes: {} };
  const sizeNames = new Map(Object.entries(HOLE_SIZES).map(([key, value]) => [value, key]));
  const planned = rings.reduce((sum, ring) => sum + ring.targets, 0);
  // 縦画面は演出用の札と別に、実際の入力判定と連続成功数を読む。
  // 残った目印から総数を逆算すると、MISS のたびに分母まで減ってしまう。
  step.planned = planned;
  if (feedback) putData(feedback, "planned", String(planned));
  const gauge = panel.drawGauge ? null : root?.querySelector(".draw-feel-gauge");
  const drawGauge = (current, forecast = null) => {
    if (panel.drawGauge) Object.assign(panel.drawGauge, { current, forecast });
    else updateDrawGauge(gauge, current, forecast);
  };
  const showDraw = () => {
    // 通り過ぎた目印はもう刺せない。空打ちは目印が残るので引かない。
    const remaining = planned - actualHoles.total - tally.miss;
    const projected = { total: effectiveOpenings(actualHoles) + remaining };
    drawGauge(drawResistance({ ...cs, holes: actualHoles }),
      remaining ? drawResistance({ ...cs, holes: projected }) : null);
  };
  showDraw();
  const countHole = (ring, { size, kind }) => {
    const key = sizeNames.get(size) || "small";
    actualHoles.holeSizes[key] = (actualHoles.holeSizes[key] || 0) + 1;
    actualHoles.total++;
    showDraw();
    if (size === HOLE_SIZES.shallow) tally.shallow++;
    else if (kind === "perfect" || kind === "good") tally[kind]++;
    else {
      ring.extra++;
      tally[kind === "close" ? "tooClose" : "rough"]++;
    }
  };
  const state = rings.map((rg, i) => {
    const saved = recalled?.rings[i];
    const holes = saved ? saved.holes.filter(({ k }) => !redo.has(`${i}:${k}`)) : [];
    const taken = Array.from({ length: rg.targets }, (_, k) => !!saved && !redo.has(`${i}:${k}`));
    const ring = {
      ...rg, holes, taken, phase: saved?.phase ?? freshPhases.get(rg.id) ?? -Math.PI / 2, extra: 0,
      aim: Math.max(0, taken.indexOf(false)), // いま狙っている目印
    };
    holes.forEach(hole => countHole(ring, hole));
    return ring;
  });
  // 確定時と同じ式と残り時間で見積もる。最後の一刺しの時点で確定の点と一致する（#4567）。
  const publishRank = (pulse = false, at = elapsed, miss = false) => {
    const timeRatio = Math.max(0, limit - (previousElapsed + at)) / limit;
    setBenchRankProgress(cs, { step: "holes", ...liveFoilProgress(state, timeRatio, press?.judge) }, { pulse, miss, preview: !!press?.judged });
  };
  let ri = Math.max(0, state.findIndex(ring => ring.taken.includes(false)));
  const gameClock = createCraftClock(panel);
  let t0 = null;
  let elapsed = 0;
  const previousElapsed = recalled
    ? recalled.elapsed * (1 - redo.size / rings.reduce((total, ring) => total + ring.targets, 0))
    : 0;
  let finished = false;
  let raf = 0;
  // 針: リング上を時計回りに等速回転する。press は押している間（針は止まらない）。
  let press = null;
  // 回転の状態。activateRing でリングごとに作り直す。entries は未解決の目印とその理想時刻（リング開始からの秒数）。
  let rot = null;
  // リズムボーナス: combo は現在のリングの連続成功、ringBonus はこのリングで獲得した分、
  // earnedBonus は次リングへ適用する累積（獲得済みはミスでも失わない）。
  let combo = 0, earnedBonus = 0, ringBonus = 0, ringBaseBonus = 0, ringsActivated = 0;
  const showPunch = (timing, depth = "") => {
    step.feedback = { timing, depth, combo: String(combo) };
    changed();
    if (!feedback) return;
    putData(feedback, "timing", timing);
    putData(feedback, "depth", depth);
    putData(feedback, "combo", String(combo));
  };
  // 判定の時間窓を広げる補正（腕前・体調・救済）。速度ボーナスでは窓を縮めない。
  const excScale = skill.window(cs, "holes") * (tutorial ? HOLES_TUNING.lessonPerfect : 1);
  const wideScale = craftCondition(cs).window * (tutorial ? HOLES_TUNING.lessonGood : 1) * assistEffect(cs).holesGood;
  const okWindowSec = TIMING_WINDOWS_MS.ok * wideScale / 1000;

  const targetAngle = (ring, k) => ring.phase + (k * 2 * Math.PI) / ring.targets;
  const clockNow = () => t0 === null ? 0 : (gameClock.now() - t0) / 1000;
  const nextAim = (ring, from) => {
    for (let i = 0; i < ring.targets; i++) { const k = (from + i) % ring.targets; if (!ring.taken[k]) return k; }
    return 0;
  };
  const needleAngle = (t) => rot
    ? needleAngleAt(rot.startAngle, t - rot.start, rot.period)
    : targetAngle(state[ri], state[ri].aim) - NEEDLE_LEAD;
  const posOf = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
  const point = (a, r) => ({ x: Math.cos(a) * r * 100, y: Math.sin(a) * r * 100 });
  const place = (node, a, r) => {
    const [x, y] = posOf(a, r);
    node.style.left = `${50 + x * 50}%`;
    node.style.top = `${50 + y * 50}%`;
  };
  const complete = () => templateComplete(state);
  const ringComplete = () => state[ri].taken.every(Boolean);
  const nextRing = () => state.findIndex((ring, i) => i > ri && ring.taken.includes(false));
  const syncAim = () => {
    const ring = state[ri];
    const entry = rot?.entries[rot.cursor];
    ring.aim = entry ? entry.k : nextAim(ring, ring.aim);
  };
  /** リング開始: 最初の未解決目印の15°手前から回り始める。前リングで獲得した速度ボーナスをここで適用する */
  const activateRing = (t) => {
    const ring = state[ri];
    const startK = Math.max(0, ring.taken.indexOf(false));
    const appliedBonus = earnedBonus;
    const period = ring.period * slow / (1 + appliedBonus);
    const sched = ringSchedule(ring, startK, period);
    rot = { start: t, period, startAngle: sched.startAngle, entries: sched.entries, cursor: 0, appliedBonus };
    combo = 0;
    showPunch("");
    ringBonus = 0;
    ringBaseBonus = earnedBonus;
    ringsActivated++;
    syncAim();
    if (appliedBonus > 0 && ringsActivated > 1) tickerSay(`SPEED UP +${Math.round(appliedBonus * 100)}%`);
  };

  let currentMarkers = [];
  let highlighted = null;
  let lastHighlight = null;
  const highlightNext = () => {
    const done = ringComplete();
    const key = `${ri}:${state[ri].aim}:${done}`;
    if (key === lastHighlight) return;
    lastHighlight = key;
    step.markers = state.flatMap((ring, i) => ring.taken.flatMap((taken, k) => taken ? [] : [{
      ...point(targetAngle(ring, k), ring.r), current: i === ri, next: i === ri && ring.aim === k,
    }]));
    if (step.cursor.hidden !== done) {
      step.cursor.hidden = done;
      step.onNeedle?.(step.cursor);
    }
    changed();
    if (!cursor) return;
    const next = done ? null : currentMarkers.find(entry => entry.k === state[ri].aim)?.node || null;
    if (next !== highlighted) {
      highlighted?.classList.remove("next");
      next?.classList.add("next");
      highlighted = next;
    }
    if (cursor.hidden !== done) cursor.hidden = done;
  };
  let lastNeedle = null;
  const drawNeedle = (t) => {
    const ring = state[ri];
    const angle = needleAngle(t);
    const resting = false;
    const held = press ? Math.max(0, t - press.start) : 0;
    const pressed = press ? clamp(held / pressLimit(slow), 0, 1).toFixed(3) : "0";
    const depth = press ? pressDepth(held, slow) : "";
    if (lastNeedle && lastNeedle.angle === angle && lastNeedle.radius === ring.r
      && lastNeedle.resting === resting && lastNeedle.pressing === !!press
      && lastNeedle.pressed === pressed && lastNeedle.depth === depth) return;
    lastNeedle = { angle, radius: ring.r, resting, pressing: !!press, pressed, depth };
    if (step.cursor.pressing && !press) changed(); // 空打ちは穴が増えないため、離した時にも判定を更新
    step.cursor = { ...point(angle, ring.r), resting, pressing: !!press, pressed: Number(pressed), depth, hidden: step.cursor.hidden };
    step.onNeedle?.(step.cursor);
    if (!cursor) return;
    place(cursor, angle, ring.r);
    putClass(cursor, "resting", resting);
    putClass(cursor, "pressing", !!press);
    if (cursor.style.getPropertyValue?.("--press") !== pressed) cursor.style.setProperty("--press", pressed);
    putData(cursor, "depth", depth);
    if (tutorial) putText(punchLabel, firstHole && depth
      ? (depth === "shallow" ? "少し押したまま" : depth === "small" ? "今、離そう" : "次は早めに離そう")
      : "穴を開ける");
    if (pressMeter) {
      if (punchBtn.style.getPropertyValue?.("--press") !== pressed) punchBtn.style.setProperty("--press", pressed);
      putData(punchBtn, "depth", depth);
    }
  };
  const drawMarkers = () => {
    lastHighlight = null;
    if (!markers) return highlightNext();
    markers.replaceChildren();
    currentMarkers = [];
    highlighted = null;
    state.forEach((ring, idx) => {
      ring.taken.forEach((tk, k) => {
        if (tk) return;
        const m = el(`i.foil-marker${idx === ri ? ".cur" : ""}`);
        place(m, targetAngle(ring, k), ring.r);
        markers.append(m);
        if (idx === ri) currentMarkers.push({ node: m, k });
      });
    });
    ringEls.forEach((e, idx) => e.classList.toggle("cur", idx === ri));
    ringLabel.textContent = `${state[ri].label}（${state[ri].taken.filter(Boolean).length}/${state[ri].targets}）`;
    highlightNext();
  };
  // 一刺しごとには目印を作り直さず、開けた目印だけを外す（毎回20個ほど作り直すと重い・CRN）
  const takeMarker = (k) => {
    lastHighlight = null;
    if (!markers) return highlightNext();
    const entry = currentMarkers.find(item => item.k === k);
    if (entry) {
      entry.node.remove?.();
      currentMarkers = currentMarkers.filter(item => item !== entry);
      if (highlighted === entry.node) highlighted = null;
    }
    putText(ringLabel, `${state[ri].label}（${state[ri].taken.filter(Boolean).length}/${state[ri].targets}）`);
    highlightNext();
  };
  const addHoleDot = (a, r, kind, depth, reference) => {
    step.holes.push({ ...point(a, r), depth, good: depth !== "shallow" && (kind === "perfect" || kind === "good") });
    changed();
    if (!holesLayer) return;
    const h = el(`i.foil-hole.${kind}.${depth}${reference ? ".reference" : ""}`);
    h.style.setProperty("--scratch-angle", `${(holesLayer.childElementCount * 137) % 180 - 90}deg`);
    place(h, a, r);
    holesLayer.append(h);
  };
  let lastHud = null;
  const hud = () => {
    const ready = complete();
    const ringDone = ringComplete(), timeUp = previousElapsed + elapsed >= limit;
    const key = `${finished}:${ready}:${ri}:${ringDone}:${timeUp}`;
    if (key === lastHud) return;
    lastHud = key;
    step.disabled = finished || ringDone;
    step.next = renewal || finished ? "" : ready ? "done" : ringDone && nextRing() >= 0 ? "next" : "";
    changed();
    if (!punchBtn) return;
    putProp(punchBtn, "disabled", step.disabled);
    if (nextBtn) putProp(nextBtn, "disabled", step.next !== "next");
    if (doneBtn) putProp(doneBtn, "disabled", step.next !== "done");
    // 初めの一行は操作の案内（新しい配置では常設しない・CSL15）。完成などの知らせは出す。
    putData(plan, "tone", ready || ringDone || timeUp ? "notice" : "hint");
    putText(plan, ready ? renewal ? "選んだ配置が完成。結果へ" : "選んだ配置が完成。結果を確認しよう"
      : ringDone ? renewal ? "リング完成。次のリングへ" : "リング完成。「次のリングへ」で残りの目印を開けよう"
      : timeUp ? "目安時間を過ぎました。穴あけは続けられます"
      : "光る目印に針が重なったら、押し込んで刺す");
  };

  const closeRing = (ring) => {
    if (ring.closed) return 0;
    ring.closed = true;
    // 未解決のまま残った目印は MISS として確定する（穴は作らない）。
    let left = 0;
    ring.taken.forEach((taken, k) => { if (!taken) { ring.taken[k] = true; tally.miss++; left++; } });
    return left;
  };
  const advanceRing = () => {
    if (finished || !ringComplete()) return;
    closeRing(state[ri]);
    const next = nextRing();
    if (next >= 0) {
      ri = next; press = null; activateRing(clockNow());
      drawMarkers(); hud(); drawNeedle(clockNow()); SE.whoosh();
    }
    else finish();
  };

  const reportRing = (ring) => {
    const full = ring.holes.length === ring.targets;
    const clean = full && ring.extra === 0
      && ring.holes.every((hole) => hole.judge === "EXCELLENT" && hole.size === HOLE_SIZES.small);
    // DONE は周の終了を示す。見送りがあれば一刺しの判定は変えず、成功音や歓声は出さない。
    report(clean ? "CLEAN" : "DONE", full ? "just" : "", { timing: false });
    if (!full) return;
    // リング全体が鳴る: 中心から大きな輪と、リングの円周に沿った火の粉（盤は止めない）
    const size = Math.round(ring.r * D * 1.05), gold = clean ? "#ffc21a" : undefined;
    if (plane && renewal) {
      shockRing(plane, { size, color: gold || "#ffd27a" });
      for (let k = 0; k < 6; k++) {
        const [rx, ry] = posOf(k * Math.PI / 3 + ring.phase, ring.r);
        sparks(plane, { x: `${50 + rx * 50}%`, y: `${50 + ry * 50}%`, color: gold, n: 3, spread: 50 });
      }
    } else if (plane) sparks(plane, { color: gold, n: 8, spread: 90 });
    SE.perfect();
    tickerSay(clean ? "パッキー「きれいに揃ったーッ！ 見てくださいこの輪！」" : "パッキー「リング完成！ 手が止まりませんね〜♪」");
  };

  // リングの全目印が解決したら完成演出を出す（穴の確定・MISS のどちらからでも呼ばれる）。
  const maybeCompleteRing = (t) => {
    const ring = state[ri];
    if (!ring.taken.every(Boolean) || ring.announced) return;
    ring.announced = true;
    reportRing(ring);
    // 完成の演出を見せてから、次のリング（最後なら結果）へ自動で進む（CRN02）。完成したリングは入力を止める。
    // 自動操作（テスト）は simulate が自分で進める。
    const at = ri;
    // 桜井版は自動で進めない。「次のリングへ」か「穴あけを終えて結果へ」を押してもらう
    if (renewal && !autoSkill()) setTimeout(() => { if (!finished && ri === at) advanceRing(); }, RING_ADVANCE_MS);
    if (complete()) {
      // Freeze at the final resolution, including the time score. Finishing and
      // the result confirmation remain explicit even after the time limit.
      elapsed = t;
      cancelAnimationFrame(raf);
      drawTime();
    }
    hud();
  };

  const markMiss = (entry, t) => {
    const ring = state[ri];
    ring.taken[entry.k] = true;
    tally.miss++;
    showDraw();
    combo = 0;
    publishRank(false, t, true);
    showPunch("MISS");
    judged("MISS", "miss", entry.angle, ring.r);
    takeMarker(entry.k);
    syncAim();
    maybeCompleteRing(t);
  };
  // 理想時刻から OK 窓を過ぎた未入力の目印を MISS にする。判定済みの押し込み中は対象にしない。
  const resolveMisses = (t) => {
    if (!rot) return;
    while (rot.cursor < rot.entries.length) {
      const entry = rot.entries[rot.cursor];
      if (t <= rot.start + entry.at + okWindowSec) break;
      rot.cursor++;
      markMiss(entry, t);
      if (finished) break;
    }
  };

  // 押した瞬間にタイミング判定と穴の位置が決まり、離した時点の押し加減で穴の大きさが決まる。
  const pressStart = (source) => {
    if (finished || t0 === null || gameClock.paused || press) return;
    const ring = state[ri];
    if (ring.closed || ring.taken.every(Boolean) || !rot) return;
    const t = clockNow();
    press = { start: t, source, judged: false };
    const entry = rot.entries[rot.cursor];
    if (entry) {
      const errMs = (t - (rot.start + entry.at)) * 1000;
      const judge = judgeTiming(errMs, excScale, wideScale);
      if (judge !== "MISS") {
        press.judged = true;
        press.k = entry.k;
        press.judge = judge;
        press.errMs = errMs;
        press.angle = entry.angle;
        rot.cursor++;
        publishRank(false, t);
        showPunch(judge);
        judged(judge, JUDGE_KIND[judge], entry.angle, ring.r);
        syncAim();
      } else {
        // 判定範囲外の空打ち。穴は作らず、コンボだけリセットする。
        tally.blank++;
        combo = 0;
        showPunch(errMs < 0 ? "EARLY" : "LATE");
        report("空打ち", "rough", { timing: false });
      }
    }
    drawNeedle(t);
  };
  const pressEnd = () => {
    if (!press) return;
    const t = clockNow(), held = t - press.start, pending = press;
    press = null;
    if (pending.judged) confirmHole(pending, held, t);
  };

  const confirmHole = (pending, held, t) => {
    const ring = state[ri], k = pending.k, a = pending.angle;
    const depth = pressDepth(held, slow);
    const size = HOLE_SIZES[depth];
    const kind = JUDGE_KIND[pending.judge];
    SE.foilPunch({ depth, kind }); // 深さと判定で音の組み方を変える（#4874・audio.js の FOIL_VOICING。録音は既存のものだけ）
    ring.taken[k] = true;
    const hole = { a, d: Math.abs(pending.errMs), size, kind, k, judge: pending.judge, errMs: pending.errMs, dur: held, depth };
    ring.holes.push(hole);
    // 前回の配置から引き継いだ穴は数えず、今回自分で刺した穴だけ。
    if (pending.source !== "auto" && pending.judge === "EXCELLENT") manualJusts++;
    countHole(ring, hole);
    const clean = depth !== "shallow" && (pending.judge === "EXCELLENT" || pending.judge === "GOOD");
    publishRank(clean, t, !clean);
    // リズム: GOOD以上かつ70ms以上押した穴が成功。3連続ごとに+4%を獲得し、コンボが切れても
    // このリングで獲得した分は累積する（FB §5-2）。速度の適用は次のリングから。
    if (clean && held >= RHYTHM.minHold) {
      combo++;
      if (combo % RHYTHM.comboStep === 0) {
        ringBonus = Math.min(RHYTHM.bonusMax - ringBaseBonus, ringBonus + RHYTHM.bonusStep);
        const totalBonus = Math.min(RHYTHM.bonusMax, ringBaseBonus + ringBonus);
        if (totalBonus > earnedBonus) {
          earnedBonus = totalBonus;
          if (nextRing() >= 0) {
            report(totalBonus >= RHYTHM.bonusMax ? `PERFECT RHYTHM / NEXT SPEED +${Math.round(totalBonus * 100)}%`
              : `${combo} COMBO / NEXT SPEED +${Math.round(totalBonus * 100)}%`, "just", { timing: false });
          }
        }
      }
    } else combo = 0;
    showPunch(pending.judge, depth);
    if (depth === "shallow") {
      judged(firstHole ? "浅い穴。次は少し長く" : "浅い穴。少し長く", "rough", a, ring.r);
    }
    firstHole = false;
    addHoleDot(a, ring.r, depth === "shallow" ? "rough" : kind, depth, ri === 0 && k === 0);
    if (depth !== "shallow" && (kind === "perfect" || kind === "good")) {
      // 針も盤も止めない（#3499）。刺した点に、小さな閃光・輪・火の粉を重ねる（CRN05）
      const [hx, hy] = posOf(a, ring.r), at = { x: `${50 + hx * 50}%`, y: `${50 + hy * 50}%` };
      if (plane && !renewal) sparks(plane, { ...at, n: 5, spread: 55 }); // 桜井版: リニューアル前の小さな火の粉だけ
      else if (plane && kind === "perfect") {
        burstFlash(plane, { ...at, size: 64, color: "#ffc94a" });
        shockRing(plane, { ...at, size: 84, color: "#ffc94a" });
      }
      if (renewal) {
        if (plane) sparks(plane, { ...at, n: kind === "perfect" ? 7 : 4, spread: kind === "perfect" ? 70 : 55 });
        if (fxMode() === "full") globalThis.navigator?.vibrate?.(kind === "perfect" ? 12 : 6);
      }
    }
    if (!panel.directCraft) setBenchHoleAction(cs, {
      dots: state.flatMap(rg => rg.holes.map(hole => posOf(hole.a, rg.r))), target: posOf(a, ring.r),
      sizes: state.flatMap(rg => rg.holes.map(hole => hole.size)),
    });
    takeMarker(k);
    maybeCompleteRing(t);
    if (!complete()) drawNeedle(t);
    hud();
  };

  let lastTimeWidth = null;
  const drawTime = () => {
    if (!timeFill) return;
    // 時間の帯は 0.5% 刻みで書く（毎フレームの細かな書き換えを減らす。見た目は変わらない）
    const width = `${Math.round(clamp(100 - ((previousElapsed + elapsed) / limit) * 100, 0, 100) * 2) / 2}%`;
    if (width === lastTimeWidth) return;
    lastTimeWidth = width;
    putStyle(timeFill, "width", width);
  };
  const loop = () => {
    raf = 0;
    if (finished || complete()) return;
    elapsed = clockNow();
    if (gameClock.paused) {
      if (!gameClock.onPauseChange) raf = requestAnimationFrame(loop);
      return;
    }
    // 押しすぎは離さなくても刺し抜ける。押しっぱなしで止まらない。
    if (press && elapsed - press.start >= pressLimit(slow)) pressEnd();
    if (complete()) return;
    // 理想時刻＋OK窓を過ぎた未入力の目印は MISS として解決する。
    resolveMisses(elapsed);
    if (complete()) return;
    // 一刺しのあとも針を止めない。描画だけ停止すると処理落ちや判定の飛びに見える。
    drawNeedle(elapsed);
    highlightNext();
    drawTime();
    hud();
    raf = requestAnimationFrame(loop);
  };
  gameClock.onPauseChange?.((paused) => {
    if (!paused && !finished && !complete() && !raf && t0 !== null) raf = requestAnimationFrame(loop);
  });

  let done;
  const finishedP = new Promise((r) => { done = r; });
  const finish = () => {
    if (finished || !complete()) return;
    finished = true;
    cleanup();
    state.forEach(closeRing);
    done();
  };
  const cleanup = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    gameClock.dispose();
    unkey();
    globalThis.window?.removeEventListener("pointerup", pointerEnd);
    globalThis.window?.removeEventListener("pointercancel", pointerEnd);
    globalThis.window?.removeEventListener("keyup", keyEnd);
  };

  // ---- 入力（押し始め／離す）
  const pointerStart = (e) => { e.preventDefault(); pressStart("pointer"); };
  const pointerEnd = () => { if (press?.source === "pointer") pressEnd(); };
  const keyStart = (e) => { if (!e?.repeat) pressStart("key"); };
  const keyEnd = (e) => {
    if ((e.key === " " || e.code === "Space") && press?.source === "key") { e.preventDefault(); pressEnd(); }
  };
  step.press = () => {
    pressStart("pointer");
    return pointerEnd;
  };
  step.advance = () => {
    if (step.next === "next") advanceRing();
    else if (step.next === "done") finish();
  };
  if (disc) for (const node of [disc, punchBtn]) {
    node.addEventListener("pointerdown", pointerStart);
    node.addEventListener("pointerup", pointerEnd);
    node.addEventListener("pointercancel", pointerEnd);
  }
  globalThis.window?.addEventListener("pointerup", pointerEnd);
  globalThis.window?.addEventListener("pointercancel", pointerEnd);
  globalThis.window?.addEventListener("keyup", keyEnd);
  nextBtn?.addEventListener("click", advanceRing);
  doneBtn?.addEventListener("click", finish);
  const unkey = keys(renewal ? { " ": keyStart, Space: keyStart } : { " ": keyStart, Space: keyStart, Enter: finish });

  drawMarkers();
  hud();
  drawNeedle(0);
  if (recalled) {
    for (const ring of state) for (const hole of ring.holes) {
      const depth = depthOf(hole.size);
      addHoleDot(hole.a, ring.r, depth === "shallow" ? "rough" : hole.kind, depth, ring === state[0] && hole.k === 0);
    }
    drawTime();
    publishRank();
  }
  if (complete()) finish();
  else {
    await countdown();
    if (!isCurrent()) { cleanup(); return; }
    t0 = gameClock.now();
    activateRing(0);
    drawMarkers();
    drawNeedle(0);
    if (!gameClock.onPauseChange || !gameClock.paused) raf = requestAnimationFrame(loop);
    const auto = autoSkill();
    if (auto) simulate(auto);
  }
  await finishedP;
  if (!isCurrent()) return;

  // ---- 目印ごとのタイミングと押す長さの揃いで採点。
  if (redo.size) for (const ring of state) ring.holes.sort((a, b) => a.k - b.k);
  const totalElapsed = previousElapsed + elapsed;
  const res = evaluate(state, tally, Math.max(0, limit - totalElapsed) / limit, goodWin);
  res.manualJusts = manualJusts;
  res.templateId = template.id;
  res.templateLabel = template.label;
  res.plannedCounts = { ...template.counts };
  if (cs.preparation) cs.preparation.foil = {
    templateId: template.id, elapsed: totalElapsed,
    rings: state.map(ring => ({ phase: ring.phase, holes: ring.holes })),
  };
  settleGrowthPhase(gameState, cs, "holes", res, res.score >= 90);
  cs.holes = res;
  drawGauge(drawResistance(cs));
  scoreStep(cs, "holes", res.score, "穴あけ");
  refreshBench();
  await sleep(renewal ? 120 : 300);
  step.disabled = true;
  step.next = "";
  changed();
  if (disc && renewal) {
    // 開けたアルミは舞台に残し、操作の札と目印だけ片付ける（CRN08。作ったものと評価を並べて見せる）。
    side.remove?.();
    markers.replaceChildren(); cursor.hidden = true;
    disc.classList.add("finished");
  } else if (disc) panel.replaceChildren(); // 桜井版: 結果を出す前に穴あけ操作を片付け、完了ボタンとの重なりを防ぐ（リニューアル前のとおり）
  const accuracy = `タイミング精度 ${Math.round(res.precision * 100)}%・大きさの揃い ${Math.round(res.sizeStab * 100)}%`;
  const shallowAdvice = "短いタップで穴が浅くなった。少し長く押してから離そう";
  const depthFirst = res.holeSizes.shallow > 0 && res.holeSizes.shallow * 2 >= res.total;
  const spacingAdvice = res.precision > 0.8 ? "目印の中心に合わせられた" : "針が目印に重なる瞬間を見て押そう";
  const lessonAdvice = depthFirst ? shallowAdvice : res.precision <= 0.8 ? spacingAdvice
    : res.holeSizes.shallow ? shallowAdvice
    : res.sizeStab < .8 ? "穴の大きさを揃えよう。毎回同じ長さで離してみて" : spacingAdvice;
  await resultCard(panel, {
    title: "穴あけ 結果",
    report: {
      score: res.score,
      note: tutorial ? lessonAdvice : depthFirst ? shallowAdvice : template.label,
      items: [
        ["タイミング精度", `${Math.round(res.precision * 100)}%`],
        ["穴径の揃い", `${Math.round(res.sizeStab * 100)}%`],
        ["吸い感", drawFeel(cs)],
      ],
    },
    button: "確認して次の工程へ",
    grade: res.grade,
    advice: tutorial ? lessonAdvice : "",
    ...(renewal ? { summary: [
      accuracy,
      tutorial ? lessonAdvice : depthFirst ? shallowAdvice : spacingAdvice,
      `吸い感　${drawFeel(cs)}`,
    ] } : {}),
    lines: [
      depthFirst ? shallowAdvice : "",
      accuracy,
      `吸い感　${drawFeel(cs)}`,
      `テンプレート：${template.label}`,
      spacingAdvice,
      `目印の達成：${res.total}/${Object.values(template.counts).reduce((sum, count) => sum + count, 0)}か所`,
      `判定：EXCELLENT ${res.judges.excellent}・GOOD ${res.judges.good}・OK ${res.judges.ok}・MISS ${res.judges.miss}`,
      `穴あけ入力：${res.total + (res.tally.blank || 0)}回 ／ 空打ち：${res.tally.blank || 0}回 ／ 浅い穴：${res.tally.shallow}回`,
      `実際に開いた穴：外周 ${res.outer}・中周 ${res.middle}${template.counts.inner ? `・内周 ${res.inner}` : ""}（計 ${res.total} 穴）`,
      "開いた穴はそのまま残り、間隔と熱の回り方に影響する",
      `穴の大きさ：浅い ${res.holeSizes.shallow}・小 ${res.holeSizes.small}・少し大きい ${res.holeSizes.wide}・大きい ${res.holeSizes.large}`,
      res.holeSizes.shallow && !depthFirst ? shallowAdvice : "",
      res.outerEven > 0.8 ? "外周がきれいに揃った。熱が全体に回りそうだ" : "",
    ],
  });

  // 自動操作（テスト）: 目印の理想時刻まで時計を進めて押し、押し加減の分だけ進めて離す
  // （上手=誤差0・整った小穴／下手=±120msずらして OK 判定・浅い穴と少し大きい穴を交互に）
  function simulate(level) {
    (async () => {
      await sleep(80);
      while (!finished) {
        const ring = state[ri];
        if (ring.taken.every(Boolean)) {
          await sleep(level === "bad" ? 30 : 400);
          if (finished) break;
          advanceRing();
          continue;
        }
        const entry = rot?.entries[rot.cursor];
        if (!entry) { await sleep(25); continue; }
        const err = level === "good" ? 0 : (entry.k % 2 ? -0.12 : 0.12);
        const want = rot.start + entry.at + err;
        t0 -= (want - clockNow()) * 1000;
        elapsed = clockNow();
        pressStart("auto");
        t0 -= (level === "good" ? 0.15 : (entry.k % 2 ? 0.05 : 0.28)) * 1000;
        elapsed = clockNow();
        pressEnd();
        await sleep(25);
      }
    })();
  }
}

export function evaluate(rings, tally, timeRatio, goodWin) {
  const result = evaluateFoil(rings, tally, timeRatio, goodWin);
  return { ...result, grade: gradeOf(result.score) };
}
