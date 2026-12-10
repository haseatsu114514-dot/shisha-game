// 縦画面の投票中継。票は確定済みの差分を読むだけで、集計と保存は大会側が所有する。
import { el } from "../core/util.js";
import { bgUrl, displayName, faceIconUrl } from "../core/data.js";
import { state } from "../core/state.js";
import { SE } from "../core/audio.js";
import { TOURNAMENT_VENUE_BG } from "../core/tournament-venues.js";
import { ballotFlavorComment, ballotTemperatureComment, ballotRankComment, ballotDrawComment } from "./judge-ballot-comment.js";
import { feedbackLine, evaluationOf } from "./feedback.js";
import { regulationFor } from "./steps.js";
import { craftRankThresholds } from "./common.js";
import { craftRankProgress, CRAFT_GRADES } from "./rank-hud.js";

const ROUNDS = ["準備の審査", "提供の審査", "調整の審査", "最終審査"];

function finalGrade(craft) {
  if (!craft || craft.failed) return null;
  if (CRAFT_GRADES.includes(craft.rank)) return craft.rank;
  return Number.isFinite(craft.total) ? craftRankProgress(craft.total, craftRankThresholds(craft)).grade : null;
}

function commentFor(judge, round, craft) {
  if (round === 1 && Number.isFinite(craft?.heat?.score)) {
    return feedbackLine(judge, "heat", evaluationOf(craft.heat.score));
  }
  // 古い記録と最終審査にも、次の工程や勝敗を先取りしない一言を使う。
  return {
    samechan: "もう一口欲しくなるかのう。",
    uezono: "もう一口吸いたくなるか。そこを見たよ",
    dr_charcoal: "炭の熱の伝わり方を見ました。",
    sensu: "……吸う人に、どう届く煙か。そこを見た",
    emil: "一口目のあとに、どんな味が残るかを見た",
    da_silva: "吸った人の顔が浮かんだぞ。",
  }[judge] || "この一台に投票します";
}

export function showJudgeBallots({ host, gifts, contestants, rankBefore, rankAfter, initialScore, chapter, round, event, craft, bustOf, colorOf, budget, remainingOf, still,
  tieBreak = (a, b) => contestants.indexOf(a) - contestants.indexOf(b) }) {
  const regulation = regulationFor({ mode: "tournament" });
  const requiredFlavor = regulation?.min > 0 ? regulation.flavor : null;
  const processSeat = round % gifts.length;
  const rankSeat = round === 4 ? (processSeat + 1) % gifts.length : -1;
  const grade = round === 4 ? finalGrade(craft) : null;
  const nameOf = id => id === "hajime" ? "はじめ" : displayName(id, state);
  const dialog = el("dialog.judge-ballot", { "aria-label": "審査員の投票" });
  const scene = el("article.ballot-scene");
  const progress = el("div.ballot-progress", gifts.map(({ judge }) => {
    const face = faceIconUrl(judge);
    return el("i", { title: nameOf(judge) }, face ? [el("img", { src: face, alt: "" })] : [nameOf(judge).slice(0, 1)]);
  }));
  const header = el("header.ballot-header", [
    el("div.ballot-broadcast", [el("b.tournament-live", { text: "LIVE" }), el("span", { text: event })]),
    progress,
    el("div.ballot-round", [el("span", { text: `ROUND ${String(round).padStart(2, "0")}` }), ROUNDS[round - 1]]),
  ]);
  const hero = el("div.ballot-hero");
  const balance = el("span.ballot-balance");
  const chips = Array.from({ length: budget }, () => el("i", [el("span.ballot-token")]));
  const rack = el("div.ballot-rack", [
    el("div.ballot-rack-caption", [el("small", { text: "審査員の持ち点" }), balance]),
    el("div.ballot-chips", { "aria-hidden": "true" }, chips),
  ]);
  const totals = new Map();
  const cells = rankBefore.map(({ id, rank }) => {
    const score = initialScore(id);
    const number = el("b", { text: String(score) });
    const place = el("b", { text: String(rank) });
    const face = faceIconUrl(id);
    const received = el("span.ballot-received", { "aria-hidden": "true" });
    const cell = el("li", { dataset: { contestant: id, rank: String(rank) } }, [
      el("div.ballot-standing", [
        el("small.ballot-place", [place, "位"]),
        face ? el("img", { src: face, alt: nameOf(id) }) : el("span.sr-only", { text: nameOf(id) }),
      ]),
      received, el("strong", [number, el("em", { text: "点" })]),
    ]);
    totals.set(id, { score, number, cell, place, received });
    return cell;
  });
  const board = el("section.ballot-paper", { "aria-label": "出場者の累計得点" }, [
    el("div.ballot-score-heading", { text: "累計得点" }),
    el("ul", cells),
  ]);
  const line = el("p");
  const speakerIcon = el("span.ballot-comment-face");
  const comment = el("div.ballot-comment.pending", [speakerIcon, line]);
  const verdict = el("div.ballot-verdict", { "aria-live": "polite" }, [rack, board, comment]);
  scene.append(el("div.ballot-stage", [header, hero]), verdict);
  const step = el("button.ballot-next", { type: "button" });
  const skip = el("button.ballot-skip", { type: "button", text: "演出をスキップ" });
  const actions = el("footer.ballot-actions", [skip, step]);
  dialog.append(scene, actions);
  dialog.style.setProperty("--venue", `url("${new URL(bgUrl(TOURNAMENT_VENUE_BG[chapter]), document.baseURI).href}")`);
  host.append(dialog);

  let index = 0, phase = "", voteTimer, commentTimer, resolve;
  const done = new Promise(r => { resolve = r; });
  const observer = new MutationObserver(() => { if (!dialog.isConnected) finish(); });
  observer.observe(document.body, { subtree: true, childList: true });
  function finish() {
    if (phase === "done") return;
    phase = "done";
    observer.disconnect();
    clearTimeout(voteTimer);
    clearTimeout(commentTimer);
    if (dialog.open) dialog.close();
    dialog.remove();
    host.dataset.ceremony = "done";
    resolve();
  }
  function showComment() {
    clearTimeout(commentTimer);
    phase = "comment";
    comment.classList.remove("pending");
    const finalAction = chapter === 1 && round === 4 ? "最後の1点へ　›" : "集計を見る　›";
    step.textContent = index === gifts.length - 1 ? finalAction : "次の審査員へ　›";
  }
  function showBalance(left, before = left) {
    balance.textContent = before === left ? `${left} 点` : `${before} → ${left} 点`;
    chips.forEach((chip, i) => {
      chip.classList.toggle("available", i < left);
      chip.classList.toggle("cast", i >= left && i < before);
    });
  }
  function reorderScores() {
    const list = board.querySelector("ul");
    const entries = Array.from(list.children, cell => [cell.dataset.contestant, totals.get(cell.dataset.contestant)]);
    const oldX = new Map(entries.map(([id, { cell }]) => [id, cell.offsetLeft]));
    const order = index === gifts.length - 1 ? rankAfter : entries
      .sort(([idA, a], [idB, b]) => b.score - a.score || tieBreak(idA, idB))
      .map(([id, { score }], i) => ({ id, rank: chapter === 1 ? 1 + entries.filter(([, rival]) => rival.score > score).length : i + 1 }));
    for (const { id, rank } of order) {
      const { cell, place } = totals.get(id);
      place.textContent = String(rank);
      cell.dataset.rank = String(rank);
      list.append(cell);
    }
    if (still) return;
    for (const [id, { cell }] of entries) {
      const dx = oldX.get(id) - cell.offsetLeft;
      if (dx) cell.animate([{ transform: `translateX(${dx}px)` }, { transform: "translateX(0)" }],
        { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
  }
  function showVotes() {
    clearTimeout(voteTimer);
    phase = "vote";
    const { judge, to } = gifts[index];
    const left = remainingOf(judge);
    const spent = to.reduce((sum, gift) => sum + gift.points, 0);
    showBalance(left - spent, left);
    for (const { id, points } of to) {
      const entry = totals.get(id);
      entry.received.replaceChildren(...Array.from({ length: points }, () => el("i.ballot-token")));
      entry.score += points;
      entry.number.textContent = String(entry.score);
      entry.number.classList.add("scored");
    }
    if (spent || index === gifts.length - 1) reorderScores();
    if (!spent) balance.textContent = left ? `見送り · ${left} 点` : "投票済み · 0 点";
    step.textContent = "講評を読む　›";
    if (spent) SE.stamp?.();
    commentTimer = setTimeout(showComment, still ? 0 : 560);
  }
  function present() {
    const { judge, to } = gifts[index];
    phase = "portrait";
    dialog.style.setProperty("--ink-accent", colorOf(judge));
    dialog.dataset.judge = judge;
    const face = faceIconUrl(judge);
    speakerIcon.replaceChildren(face ? el("img", { src: face, alt: nameOf(judge) }) : nameOf(judge));
    progress.setAttribute("aria-label", `審査員 ${index + 1}人目、全${gifts.length}人`);
    progress.children[index - 1]?.removeAttribute("aria-current");
    progress.children[index].setAttribute("aria-current", "step");
    progress.children[index].classList.add("lit");
    const portrait = bustOf(judge, { cls: ".ballot-bust", closeup: true, zoom: 2.1, headTop: 0.035, name: nameOf(judge) });
    const title = el("div.ballot-title", [
      el("span.ballot-speaker-role", { text: judge === "sensu" ? "審査員長" : judge === "samechan" ? "ゲスト審査員" : "審査員" }),
      el("h1", { text: nameOf(judge) }),
    ]);
    hero.replaceChildren(portrait, title);
    showBalance(remainingOf(judge));
    for (const { number, received } of totals.values()) {
      number.classList.remove("scored");
      received.replaceChildren();
    }
    comment.classList.add("pending");
    // 工程と配合を分担し、最終回では制作ランクにも一言返す。
    const temperature = index === processSeat ? ballotTemperatureComment(judge, round, craft) : null;
    const rank = index === rankSeat ? ballotRankComment(judge, grade) : null;
    const talksAboutLeaves = gifts.length === 1 || index !== processSeat || round === 4;
    if (!to.length && judge === "sensu" && round === 1) line.textContent = "……票は、一口吸ってからだ。";
    else {
      const draw = ballotDrawComment(judge, round, craft, to);
      const phrase = temperature || rank || draw || (talksAboutLeaves && ballotFlavorComment(judge, craft?.mix, requiredFlavor)) || commentFor(judge, round, craft);
      line.textContent = phrase.match(/^[^。！？!?]+[。！？!?]?/u)?.[0] || phrase;
    }
    verdict.scrollTop = 0;
    step.textContent = "投票を見る　›";
    // 回線が遅い時にも、開票が立ち絵の読み込みを追い越さないようにする。
    const ready = portrait.querySelector("img")?.decode().catch(() => {}) || Promise.resolve();
    ready.then(() => {
      if (scene.contains(portrait) && phase === "portrait") voteTimer = setTimeout(showVotes, still ? 0 : 850);
    });
  }
  function advance() {
    if (phase === "portrait") { showVotes(); return; }
    if (phase === "vote") { showComment(); return; }
    if (++index === gifts.length) finish();
    else present();
  }
  dialog.addEventListener("click", e => e.stopPropagation());
  dialog.addEventListener("keydown", e => e.stopPropagation());
  dialog.addEventListener("pointerdown", e => e.stopPropagation());
  dialog.addEventListener("cancel", e => { e.preventDefault(); finish(); });
  skip.addEventListener("click", finish);
  step.addEventListener("click", advance);
  host.dataset.ceremony = "running";
  present();
  dialog.showModal();
  step.focus({ preventScroll: true });
  return { moved: true, closeup: true, done, skip: finish };
}
