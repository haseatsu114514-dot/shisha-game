import { usesVersusBalance } from "./versus-balance.js";
// 炭焼き（master_spec 第2部 §2）
// オレンジに焼け上がった炭がフラッシュしたら、タッチして取る。
import { el, sleep, clamp, rand } from "../core/util.js";
import { craftStageEnabled } from "./stage-layout.js";
import { countdown } from "../core/ui.js";
import { SE } from "../core/audio.js";
import { stepPanel, refreshBench, setBenchRankProgress, tickerSay, reactAudience, scoreStep, waitBenchReady, explainTutorialStep } from "./session.js";
import { gradeOf, autoSkill, skill, resultCard, timingLabel } from "./common.js";
import { buildHeatView, coalSpots, stoveLayout } from "./heat_view.js";
import { HEAT_GRADES, HEAT_TUNING, heatPowerFromPicks, phaseOf, evaluateCoalTiming, formatFlashTime, formatTimingError, summarizeCoalTimings } from "./heat_logic.js";
export { HEAT_GRADES } from "./heat_logic.js";
import { coalCount, coalTypes } from "./coals.js";
import { createCraftClock } from "./clock.js";
import { impact, fxHolding, hitStop, IMPACT } from "./fx.js";
import { state } from "../core/state.js";
import { growthCritical, settleGrowthPhase, SKILL_TUNING } from "../core/growth-effects.js";
import { coalJustSeconds, spaceReadyTimes } from "./heat_logic.js";
import { renewalCraft } from "../core/craft-version.js";
import { effectVisible, effectBadge, senseBand, effectTier } from "./effect-visual.js";

export async function runHeat(cs) {
  // 旧版で混合を選んだ直後の中断データも、コンロに載せる時点で一種類にそろえる。
  const previous = cs.coalTypes;
  if (previous?.some(type => type !== previous[0])) {
    const type = previous.includes(cs.equip?.charcoal) ? cs.equip.charcoal : previous[0];
    cs.coalTypes = Array(coalCount(cs)).fill(type);
    cs.equip = { ...cs.equip, charcoal: type };
  }
  await waitBenchReady(cs, "heat");
  const panel = stepPanel("heat", "炭焼き", "取り頃の合図でフラッシュした炭をタッチして取り上げる");
  if (cs.mode === "tutorial" && !await explainTutorialStep(cs, "heat")) return;
  // 炭を一つ取るたびに、その炭の分の点がスコアへ入る（TH42）。
  const count = coalCount(cs);
  const live = { count, timings: [], score: 0 };
  cs.heatLive = live;
  const onPick = (timing, index) => {
    live.timings[index] = timing;
    const picked = live.timings.filter(Boolean);
    const points = picked.reduce((sum, item) => sum + item.score, 0);
    // 確定時と同じ丸めと会心の加点。最後の炭を取った時点で確定の工程点と一致する（#4567）。
    const criticals = picked.filter(item => item.critical).length;
    live.score = coalTimingScore(Math.round(points / picked.length), criticals) * picked.length / count;
    scoreStep(cs, `heat:${index}`, timing.score / count);
    const miss = timing.automatic || ["raw", "early", "over"].includes(timing.phase);
    setBenchRankProgress(cs, { step: "heat", score: points / picked.length, progress: picked.length / count }, { pulse: !miss, miss });
  };
  const { res, timings, picks, info, feedback } = await burnCoals(cs, panel, { count, onPick })
    .finally(() => { if (cs.heatLive === live) delete cs.heatLive; });
  settleGrowthPhase(state, cs, "heat", res, res.just > 0);
  cs.heat = res;
  scoreStep(cs, "heat", res.score, "炭焼き");
  refreshBench();
  // 判定と採点を終えた後だけ、最後の一個を持ち上げる余韻を残す。
  await sleep(renewalCraft(cs) ? 120 : 420);
  const bonuses = [
    ...(res.heatStability >= 70 ? ["HEAT STABLE"] : []),
    ...(res.aromaRetention >= 68 ? ["AROMA KEEP"] : []),
  ];
  feedback?.replaceChildren(...bonuses.map((label) => el("span.heat-bonus", { text: label })));
  info?.classList.add("heat-finished");
  // 早取りと遅取りで相殺せず、自動落下は反応時間に含めない。
  const manual = timings.filter(t => t.flashSeconds != null);
  const total = manual.reduce((sum, t) => sum + Math.abs(t.flashSeconds), 0);
  const flashNote = manual.length ? `　フラッシュとの差 平均${(total / manual.length).toFixed(2)}秒` : "";
  await resultCard(panel, {
    title: "炭焼き 結果",
    report: {
      score: res.score,
      note: `取り頃 ${res.just}/${timings.length}個${flashNote}`,
      items: timings.map((timing, i) => [
        coalSpots(count)[i][2], formatFlashTime(timing.flashSeconds), timing.label,
      ]),
    },
    advice: heatAdvice(res),
    grade: res.grade,
    summary: [
      `工程点：${res.score}点 ／ 取り頃：${res.just}/${timings.length}個`,
      ...timings.map((timing, i) => `${coalSpots(coalCount(cs))[i][2]} ${timingLabel(timing.rating.toLowerCase(), timing.rating)}：${formatTimingError(timing.errorSeconds)}（${timing.label}${timing.automatic ? "・自動" : ""}）`),
    ],
    lines: [
      picks.map((g) => HEAT_GRADES[g].label).join("・"),
      res.just === coalCount(cs) ? "全部 取り頃で取れた 火が素直だ" : res.just ? "取り頃で取れた炭がある" : "取り頃を逃した 焼け具合が読みにくい",
      timings.some(timing => timing.phase === "over" && !timing.automatic) ? "待ちすぎた炭にも火は入っているが 炭が小さくなり熱が落ちやすい 生焼けより減点は軽い" : "",
      timings.some(timing => timing.automatic) ? "自動で落ちた炭は 取り上げた炭より評価が低い" : "",
      res.early ? "黒い面が残る炭がある えぐみが出やすい" : "",
    ],
  });
}

function coalTimingScore(accuracy, criticals) {
  return Math.min(100, accuracy + (criticals ? Math.min(SKILL_TUNING.criticalCap, criticals * SKILL_TUNING.critical) : 0));
}

function heatAdvice(res) {
  const early = res.picks.some(p => ["raw", "early", "pre"].includes(p));
  const late = res.picks.some(p => ["hot", "over"].includes(p));
  if (early && late) return "早い炭と遅い炭がある フラッシュした炭から取り出そう";
  if (late) return res.over ? "取り出しが遅れた炭がある 次は炭がフラッシュしたら 待たずに取り出そう"
    : "少し遅れた炭がある 次はフラッシュしている間に取り出そう";
  return early ? "早く取り出した炭がある 次はフラッシュの合図まで待とう" : "";
}

// 1〜4個の炭を焼く本体。熱管理の交換では焼き直さず、焼いておいた炭をトングで持ってくる（#2213。K11 もそちらで効く）。
export async function burnCoals(cs, panel, { count = 3, compact = false, onPick = null } = {}) {
  const tutorial = cs.mode === "tutorial";
  const types = coalTypes(cs, count);
  const versusBalance = usesVersusBalance(cs);
  const multiplier = skill.window(cs);
  const baseWindow = multiplier / (1 + 0.45 * effectTier("sense"));
  const justSec = coalJustSeconds(multiplier, tutorial, state?.goods || [], versusBalance);
  const baseJustSec = coalJustSeconds(baseWindow, tutorial, state?.goods || [], versusBalance);
  const plainBase = coalJustSeconds(baseWindow, tutorial, [], versusBalance);
  const clarity = skill.clarity(cs);

  await waitBenchReady(cs, "heat", { count });
  const layout = stoveLayout(count);
  const view = panel.directCraft ? null : buildHeatView(types, { count, compact, layout });
  const { info, feedback } = view || {};
  if (view && effectVisible("sense")) info.prepend(senseBand(plainBase, 90, justSec - baseJustSec));
  const ready = spaceReadyTimes(layout.map(() => rand(...HEAT_TUNING.readyRange) * (tutorial ? 1.25 : 1)), HEAT_TUNING.readyGap);
  const coals = layout.map(({ label }, i) => ({
    label, node: view?.coals[i].node, colors: {}, phase: "", pikan: false,
    tj: ready[i],
    picked: null, timing: null, p: 0, nextEmber: .24 + i * .045,
  }));
  if (view) panel.append(view.root);
  const step = panel.craftStep = { id: "heat", coals, burning: false };

  const gameClock = createCraftClock(panel);
  let t0 = null;
  let raf = 0;
  let finished = false;
  let taken = 0, streak = 0;
  let done;
  const finishedP = new Promise((r) => { done = r; });

  const pick = (c, elapsedSeconds = (gameClock.now() - t0) / 1000, automatic = false) => {
    if (c.picked || finished || t0 === null || gameClock.paused) return;
    const timing = evaluateCoalTiming(elapsedSeconds, c.tj, justSec, { automatic, versusBalance });
    const g = timing.phase;
    c.p = elapsedSeconds / c.tj;
    c.picked = g;
    const index = coals.indexOf(c);
    c.timing = { ...timing, coal: index + 1, automatic, critical: growthCritical(state, timing.errorSeconds, justSec, { tutorial, automatic }) };
    if (c.timing.critical) { c.timing.rating = "会心"; c.timing.label = "会心の一服"; }
    const G = HEAT_GRADES[g];
    // 入力時刻で先に判定し、同じ素材・その時の焼け具合を炭壺へ残す。
    paint(c, c.p, justSec / c.tj);
    view?.recordPick(index, { ...c.timing, errorText: formatTimingError(timing.errorSeconds) });
    reactAudience(cs, G.kind);
    c.phase = g;
    c.pikan = false;
    // 連続数は取り出した順で数える。同じフレームに複数個取っても縦の演出と音を揃える。
    streak = g === "just" ? streak + 1 : 0;
    c.result = { phase: g,
      pickOrder: String(++taken), streak: String(streak), automatic: String(automatic),
      flashText: formatFlashTime(timing.flashSeconds),
      stamp: timingLabel(c.timing.rating.toLowerCase(), c.timing.rating),
    };
    if (c.node) {
      c.node.classList.add("picked", `g-${g}`);
      c.node.classList.remove("pikan", "soon");
      c.node.disabled = true;
      Object.assign(c.node.dataset, c.result);
    }
    if (g === "just") { SE.coalJust(streak, streak === count); tickerSay("ココタン「出たーッ！ EXCELLENT！ ばっちり焼けたーッ！」"); }
    else if (g === "pre" || g === "hot") SE.good();
    else SE.miss();
    if (g === "just" || g === "pre" || g === "hot") {
      const kind = g === "just" ? (c.timing.critical ? "big" : "perfect") : "good";
      if (view) impact(view.root, kind, { at: c.node, zoomNode: view.stove });
      else hitStop(panel, IMPACT[kind].ms, { zoom: 0 });
    }
    if (!automatic) SE.coalSnip();
    onPick?.(c.timing, index, coals.length);
    if (coals.every((x) => x.picked)) finish();
  };

  const paint = (c, progress, jw = justSec / c.tj) => {
    // 縦画面は初期の着火色にこの進行分を重ねる。オレンジの発光が広がってジャスト開始（p=1）でピークに達する。
    const put = (name, value) => {
      if (c.colors[name] === value) return;
      c.colors[name] = value;
      c.node?.style.setProperty(name, value);
    };
    const justEnd = 1 + jw;
    const after = progress - justEnd;
    put("--red", clamp((progress - .08) / .52, 0, 1).toFixed(3));
    put("--hot", clamp((progress - .60) / .40, 0, 1).toFixed(3));
    // ジャスト帯（1〜1+jw）は全面のオレンジ発光をピークに保ち、薄い灰をうっすら乗せる程度に留める。
    const dust = progress <= 1 ? 0
      : jw > 0 && progress < justEnd ? .2 * (progress - 1) / jw
      : clamp(.2 + .8 * after / .12, 0, 1);
    put("--dust", dust.toFixed(3));
    // 白い灰が全体を覆う進行はジャストを過ぎた後（hot→over）へ寄せる。
    put("--ash", clamp(after / .24, 0, 1).toFixed(3));
    put("--white", clamp((after - .24) / .24, 0, 1).toFixed(3));
  };

  const loop = (now) => {
    raf = 0;
    if (finished) return;
    const t = (gameClock.now() - t0) / 1000;
    if (gameClock.paused) {
      if (!gameClock.onPauseChange) raf = requestAnimationFrame(loop);
      return;
    }
    for (const c of coals) {
      if (c.picked) continue;
      c.p = t / c.tj;
      const jw = justSec / c.tj;
      const ph = versusBalance ? phaseOf(t, justSec, c.tj) : phaseOf(c.p, jw);
      const n = c.node;
      // 一時停止中は進まない制作の時計を使う。取り頃の合図にかぶせない。
      if (c.p >= c.nextEmber && c.p < .94) {
        SE.coalEmber(c.p);
        c.nextEmber = c.p + .30 - .14 * c.p;
      }
      // ヒットストップ中は焼け色の絵だけ止める（焼け具合と判定の時間は進む）
      if (!fxHolding(panel)) paint(c, c.p, jw);
      // 値が変わった時だけ書く（同じ値でも毎フレーム書くと、ページ全体の見た目の再計算が走って重い・CRN）
      c.phase = ph;
      if (n) {
        if (n.dataset.phase !== ph) n.dataset.phase = ph;
        // 洞察★: ジャスト直前に「察」の札を表示する
        const soon = clarity > 0 && ph === "pre" && c.p > 1 - 0.1 * clarity;
        if (n.classList.contains?.("soon") !== soon) n.classList.toggle("soon", soon);
        if (effectVisible("insight") && soon && !n.querySelector(".effect-badge")) n.append(effectBadge("insight", "察"));
      }
      // 取り出し判定と同じ phaseOf のジャスト帯でだけ合図を出す。
      if (c.pikan !== (ph === "just")) {
        c.pikan = ph === "just";
        n?.classList.toggle("pikan", c.pikan);
        if (c.pikan) SE.tick();
      }
      if (c.p > HEAT_TUNING.autoDrop) pick(c, t, true); // 放っておくと灰になって勝手に落ちる
    }
    if (!finished) raf = requestAnimationFrame(loop);
  };

  gameClock.onPauseChange?.((paused) => {
    if (!paused && !finished && !raf && t0 !== null) raf = requestAnimationFrame(loop);
  });

  const finish = () => {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    raf = 0;
    gameClock.dispose();
    done();
  };

  coals.forEach((c) => {
    c.take = () => pick(c);
    c.node?.addEventListener("pointerdown", e => { e.preventDefault(); pick(c); });
    c.node?.addEventListener("click", e => { if (e.detail === 0) pick(c); });
  });

  await countdown(craftStageEnabled() ? info : undefined);
  SE.crackle();
  t0 = gameClock.now();
  step.burning = true;
  view?.root.setAttribute("aria-busy", "false");
  if (!gameClock.onPauseChange || !gameClock.paused) raf = requestAnimationFrame(loop);

  const auto = autoSkill();
  if (auto) {
    (async () => {
      for (const c of coals) {
        // 焦がすテストは火力不足で失敗しないように、上手と同じく取り頃で拾う。下手だけ早取りか遅取り。
        const target = auto === "good" || auto === "burn" ? c.tj * (1 + (justSec / c.tj) / 2) : c.tj * (Math.random() < 0.5 ? 0.55 : 1.55);
        pick(c, target);
        await sleep(40);
      }
    })();
  }
  await finishedP;

  const picks = coals.map((c) => c.picked);
  const timings = coals.map((c) => c.timing);
  const timingSummary = summarizeCoalTimings(timings);
  const avg = (k) => picks.reduce((s, g) => s + HEAT_GRADES[g][k], 0) / picks.length;
  const criticals = timings.filter(t => t.critical).length;
  const score = coalTimingScore(timingSummary.accuracy, criticals);
  const res = {
    score, grade: gradeOf(score), picks, timings, criticals,
    timingAccuracy: timingSummary.accuracy, meanAbsoluteError: timingSummary.meanAbsoluteError,
    just: picks.filter((g) => g === "just").length,
    manualJusts: auto ? 0 : timings.filter(t => t.phase === "just" && !t.automatic).length,
    early: picks.filter((g) => g === "raw" || g === "early").length,
    over: picks.filter((g) => g === "over").length,
    heatPower: heatPowerFromPicks(picks),
    heatStability: clamp(50 + avg("hs"), 0, 100),
    startup: clamp(50 + avg("su"), 0, 100),
    burnRisk: clamp(30 + avg("br"), 0, 100),
    aromaRetention: clamp(55 + avg("ar"), 0, 100),
    flash: picks.includes("just"),
  };
  return { res, timings, picks, info, feedback };
}
