import { tournamentRoulette } from "../chapters/tournament-standings.js";
import { showWinnerRoulette } from "./winner-roulette.js";
import { drawFeel } from "./draw-feel.js";
import { resultSaveButton } from "./result-save.js";
import { craftStageEnabled } from "./stage-layout.js";
import { improvementOf, goodPointOf } from "./advice.js";
import { actualExpressionCard } from "./flavor-guide.js";
// 大会の発表まわり: 中間発表／RESULT 10 COUNT（プチュン=1位確定・パリン=敗北）／
// 千翠の持ち点一括投入カットイン／最終順位表。master_spec 第2部 §4〜5・story ch1【転】
import { el, sleep, rand } from "../core/util.js";
import { DB, faceIconUrl, displayName, portraitInfo } from "../core/data.js";
import { layers, showScreen, flash, shake, retireScreen } from "../core/ui.js";
import { state } from "../core/state.js";
import { on } from "../core/bus.js";
import { SE, stopBgm } from "../core/audio.js";
import { autoSkill, craftRankThresholds } from "./common.js";
import { renewalCraft } from "../core/craft-version.js";
import { craftRankProgress } from "./rank-hud.js";
import { mixColor } from "./art.js";
import { SENSU_BAR } from "./score.js";
import { careRounds, lastBallot } from "./tournament-format.js";
import { castCh1Votes, isSakuraiVotes, SAKURAI, sakuraiFocusOf, ch1RoundPoints, ch1BeforeLastStandings } from "./ch1-votes.js";
import { evaluationOf, judgeComment, judgeDeductionReason } from "./feedback.js";
import { craftRecognition } from "./recognition.js";
import { givenBy, VOTE_SCALE, voteStack as stackOf, judgePanel as panelOf, judgeLegend as legendOf, countUp, JUDGE_LOOK, gaugeScale, totalGauge, gainMark } from "./tournament-graphics.js";
import { tournamentResultReason } from "./tournament-result-reason.js";
import { tournamentStylesReady, stageLights, voteCeremony, showSting, showConfetti, sparkBurst, bustOf, flyToken,
  localPoint, showMoves, showMode, resultSplash } from "./tournament-show.js";

// 採点記録や旧セーブには内訳の数値を残し、表示では末尾の加点だけを言葉にする。
function effectLabel(note) {
  return note.replace(/ \+(\d+(?:\.\d+)?)$/, (_, amount) => Number(amount) >= 2 ? "（大きく上昇）" : "（少し上昇）");
}

export const CONTESTANTS = ["naru", "adam", "minto", "hajime"];
const RIVAL_COLOR = { naru: "#f0d8a0", adam: "#c9463a", minto: "#7fe0c2" };
/** 第2章以降のライバルの台の色（名前で決めていない人は、並びの順に） */
const RIVAL_PALETTE = ["#f0a8d0", "#8fd0ff", "#f0d8a0", "#c9463a"];
const JUDGES = [
  { id: "uezono" },
  { id: "dr_charcoal", label: "チャコール博士" },
  { id: "sensu", label: "千翠" },
];

/** 第1章の結果演出。旧審査では総合点で順位も決まる。 */
export function outcomeOf(total, voteRank) {
  const rank = voteRank ?? (total >= SENSU_BAR ? 1 : total >= SENSU_BAR - 12 ? 3 : 4);
  // 新審査の特別勝利は勝利点より上の最初の整数から（#4198 C-03）。
  const premiumBar = voteRank == null ? 90 : Math.floor(SENSU_BAR) + 1;
  if (rank === 1) return { rank, kind: total >= premiumBar ? "premium" : "win" };
  if (rank === 4) return { rank, kind: total < 38 ? "disaster" : "lose" };
  return { rank, kind: "close" };
}

/** 審査員の持ち点（各10点）の最終配分。はじめは上園・博士からも点が入り上位で競り、千翠の10点は「最後の一票」として締める（#1282 逆転優勝の廃止、オーナー決定 2026-10-28） */
export function pointTable(rank) {
  if (rank === 1) return { uezono: { hajime: 4, naru: 2, adam: 2, minto: 2 }, dr_charcoal: { hajime: 3, adam: 3, naru: 3, minto: 1 }, sensu: { hajime: 10 } };
  if (rank === 3) return { uezono: { naru: 4, adam: 3, hajime: 2, minto: 1 }, dr_charcoal: { adam: 5, minto: 2, hajime: 2, naru: 1 }, sensu: { naru: 10 } };
  return { uezono: { naru: 4, adam: 3, minto: 1, hajime: 2 }, dr_charcoal: { adam: 5, minto: 3, naru: 1, hajime: 1 }, sensu: { naru: 10 } };
}
/** 中間票は、どの最終結果にも残る確定分だけ。未投入票は最終審査まで保留する。 */
export function interimPointTable(round) {
  return round === 1
    ? { uezono: { naru: 2, adam: 1, minto: 1, hajime: 1 }, dr_charcoal: {}, sensu: {} }
    : round === 2
      ? { uezono: { naru: 2, adam: 2, minto: 1, hajime: 2 }, dr_charcoal: { adam: 3, minto: 1, naru: 1, hajime: 1 }, sensu: {} }
      : { uezono: { naru: 2, adam: 2, minto: 1, hajime: 2 }, dr_charcoal: { adam: 3, minto: 1, naru: 1, hajime: 1 }, sensu: {} };
}

const totals = (table, upto = JUDGES.length, baseVotes = null) => {
  const t = Object.fromEntries(CONTESTANTS.map((c) => [c, baseVotes?.[c] || 0]));
  JUDGES.slice(0, upto).forEach((j) => { for (const [c, v] of Object.entries(table[j.id] || {})) t[c] += v; });
  return t;
};

const nameOf = (id) => (id === "hajime" ? "はじめ" : displayName(id, state));
const faceOf = (id, cls = "") => {
  const portrait = portraitInfo(id, "normal");
  const u = faceIconUrl(id) || portrait?.src;
  const fallback = el("span.face-fallback", { text: nameOf(id)[0], "aria-hidden": "true" });
  const root = el(`span.tournament-face${cls}`, [fallback]);
  if (u) {
    const img = el("img", { src: u, alt: "", decoding: "async" });
    img.addEventListener("load", () => root.classList.add("loaded"), { once: true });
    root.append(img);
    if (img.complete && img.naturalWidth) root.classList.add("loaded");
  }
  return root;
};
const ordered = (values) => CONTESTANTS.slice().sort((a, b) => values[b] - values[a]);
const rankOf = (id, values) => 1 + CONTESTANTS.filter(other => values[other] > values[id]).length;
const header = (eyebrow, title, sub, live = false) => el("header.tournament-heading", [
  el("span.tournament-eyebrow", [live ? el("i.tournament-live", { text: "LIVE" }) : null, eyebrow]),
  el("h1", { text: title }), typeof sub === "string" ? el("p", { text: sub }) : sub,
]);

/** 会話の中継の枠に出す、いまの順位（確定済みの票を読むだけ。票の無い旧試合は空）。 */
export function ch1LiveStandings(attempt) {
  const p = attempt?.rulesVersion >= 2 ? attempt.voteAttempt : null;
  if (!p?.votes || !p.voted) return [];
  const values = totals(p.votes, JUDGES.length, p.baseVotes);
  return ordered(values).map((id) => ({ id, rank: rankOf(id, values), points: values[id], me: id === "hajime", face: faceIconUrl(id) }));
}

// ---------------------------------------------------------------- 中継グラフィックの部品
const JUDGE_IDS = JUDGES.map((j) => j.id);
const judgeName = (id) => JUDGES.find((j) => j.id === id)?.label || displayName(id, state);
const voteStack = (table, id, cls, upto) => stackOf(table, id, cls, JUDGE_IDS, upto);
/**
 * 票の帯に、縦画面で帯の代わりに見せる得点のゲージを添える（横画面では大きさを持たず見えない）。
 * 縦のゲージは合計の1本で、いま入った分（gain）だけを先で光らせる（totalGauge）。
 */
const voteGauge = (table, id, cls, total, gain = 0) => {
  const stack = voteStack(table, id, cls);
  stack.append(totalGauge(total, gain));
  return stack;
};
const judgePanel = (table, held, extra = null) => panelOf(table, JUDGE_IDS, { held, name: judgeName, face: (j) => faceOf(j, ".judge-face"), extra });
const judgeLegend = () => legendOf(JUDGE_IDS);

// ---------------------------------------------------------------- 中間発表

/**
 * 暫定順位（R1〜R3の後）。確定分のみで集計する。はじめは序盤から上位で競っている。
 * @param round 1 | 2 | 3
 * @param mine  ここまでのはじめの出来（0〜100）
 */
export async function showStandings(round, mine, cs = null, attempt = null, carryP = 0) {
  const owner = state;
  // 票が入る演出の出発点（この回の票を入れる前）。この回の票がすでに確定していれば、前後は同じになる。
  const beforeTable = attempt?.rulesVersion >= 2 ? structuredClone(attempt.voteAttempt?.votes || {}) : round > 1 ? interimPointTable(round - 1) : {};
  // 審査員の投入票と、新規試合だけにある基礎票を集計する。
  if (attempt?.rulesVersion >= 2) castCh1Votes(attempt, round - 1, cs, { carryP });
  const styles = tournamentStylesReady();
  if (styles) await styles;
  if (state !== owner) return;
  const table = attempt?.rulesVersion >= 2 ? attempt.voteAttempt.votes : interimPointTable(round);
  const values = totals(table, JUDGES.length, attempt?.voteAttempt?.baseVotes);
  const valuesBefore = totals(beforeTable, JUDGES.length, attempt?.voteAttempt?.baseVotes);
  const chairVoted = givenBy(table, "sensu") > givenBy(beforeTable, "sensu");
  const feed = attempt?.rulesVersion >= 2 ? ["ここまでの工程の審査が終了", chairVoted ? `千翠審査員長も${round}回目の配点を投入` : "千翠審査員長、持ち点を温存"] : round === 1
    ? [`${displayName("uezono", state)}、なるに2点・はじめに1点投入！`, "千翠審査員長、まだ動かず"]
    : round === 2
      ? ["チャコール博士、アダムに3点投入！", "千翠審査員長、10点まるまる温存"]
      : [`${displayName("uezono", state)}・チャコール博士は、残りの配点を見極めている`, "千翠審査員長、依然10点を温存"];
  const sakurai = attempt?.voteAttempt && isSakuraiVotes(attempt.voteAttempt) ? sakuraiBoard(attempt.voteAttempt, round - 1) : null;
  const review = evaluationOf(mine);
  const recognition = craftRecognition(cs, { careRounds: Math.max(0, round - 2) });
  const next = el("button.btn.primary", { type: "button", dataset: { test: "standings-next" },
    style: { pointerEvents: "auto", marginLeft: "auto", minWidth: "96px", flexShrink: "0", alignItems: "center", justifyContent: "center" },
  }, [el("span.btn-label", { text: "次へ" })]);
  next.disabled = true;
  const board = el("div.standings.tournament-board", { dataset: { test: "standings", round }, role: "status",
    style: { "--scale": String(gaugeScale(Object.values(values), JUDGES.length)) } }, [
    el("i.ts-board-glow", { "aria-hidden": "true" }), el("b.ts-round-mark", { "aria-hidden": "true" }, [el("small", { text: "ROUND" }), String(round)]),
    header(`SMOKE CROWN CUP ／ ROUND ${round}`, "中間投票", sakurai ? sakurai.sub : attempt?.voteAttempt?.baseVotes
      ? "審査員3人が各10点を工程ごとに配分 · 全員に基礎票1点"
      : attempt?.rulesVersion >= 2 ? "審査員3人が各10点を工程ごとに配分。千翠は最後の1点を調整後に投じる。"
        : "審査員3人の持ち点（各10点）。千翠審査員長は、まだ1点も入れていない。", true),
    el("div.sd-main", [
      el("div.sd-board", [
        judgeLegend(),
        el("div.sd-rows", ordered(values).map((id, i) => el(`div.sd-row${id === "hajime" ? ".me" : ""}`, { style: { "--i": String(i) }, dataset: { id, rank: String(rankOf(id, values)) } }, [
          el("span.sd-rank.rank-medal", { text: String(rankOf(id, values)) }),
          faceOf(id, ".sd-face"),
          el("span.sd-name", { text: nameOf(id) }),
          voteGauge(table, id, "sd-bar", values[id], values[id] - valuesBefore[id]),
          el("b.sd-points", { "data-gain": gainMark(values[id] - valuesBefore[id]) }, [String(values[id]), el("small", { text: "pt" })]),
        ]))),
      ]),
      judgePanel(table, attempt?.rulesVersion >= 2 ? [] : ["sensu"], sakurai?.extra),
    ]),
    el("div.sd-status.ts-vote-late", [el("span", { text: "ここまでの制作" }), el(`b.craft-evaluation.${review.tone}`, { text: review.mark }), el("span", { text: round === 3 ? "次は2回目の調整" : round === 2 ? (careRounds(cs) === 1 ? "次は最後の調整" : "次は1回目の調整") : "準備工程の得票" })]),
    recognition?.summary ? el("p.sd-recognition.ts-vote-late", { text: recognition.summary, dataset: { test: "standings-recognition" } }) : null,
    el("div.sd-feed", [el("b.sd-feed-tag", { text: "速報" }), el("div.sd-feed-lines.ts-vote-late", (sakurai ? sakurai.feed : feed).map((t) => el("div", { text: t }))), next]),
  ]);
  const dim = el("div.fx-dim.ts-show-dim");
  stageLights(dim, { beams: 5, dust: 26 });
  layers.fx.append(dim, board);
  // 票が入る瞬間（TSH02）。板は入れた後の値で組んであり、ここで入れる前へ戻してから審査員ごとに票を飛ばす。板を押すと早送り。
  const ranked = (v) => ordered(v).map((id) => ({ id, rank: rankOf(id, v) }));
  const ceremony = voteCeremony({
    ballot: { chapter: 1, round, event: "SMOKE CROWN CUP", craft: cs },
    host: board, judges: JUDGE_IDS, contestants: CONTESTANTS, before: beforeTable, after: table,
    base: attempt?.voteAttempt?.baseVotes || {}, rankBefore: ranked(valuesBefore), rankAfter: ranked(values),
    rowOf: (id) => board.querySelector(`.sd-row[data-id="${id}"]`), pointsOf: (row) => row.querySelector(".sd-points"),
    medalOf: (row) => row.querySelector(".sd-rank"), chipOf: (judge) => board.querySelector(`.judge-chip[data-judge="${judge}"]`),
    held: attempt?.rulesVersion >= 2 ? [] : ["sensu"],
    onJudge: (judge, chip) => chip?.querySelectorAll(".ts-wait").forEach((node) => node.classList.remove("ts-wait")),
    lead: 1000,
  });
  if (ceremony.moved && !ceremony.closeup) { SE.whoosh(); showSting(layers.fx, { eyebrow: `ROUND ${round}`, title: "JUDGES' VOTE", sub: "審査員の票が入ります", ms: 720 }); }
  else if (!ceremony.moved) SE.crowd(1.6);
  const skipCeremony = (event) => {
    if (event.type === "keydown" && event.key !== "Enter" && event.key !== " ") return;
    if (ceremony.closeup || board.dataset.ceremony !== "running") return;
    if (event.type === "keydown") { event.preventDefault(); event.stopPropagation(); }
    ceremony.skip();
  };
  // click で受ける（pointerdown で早送りすると、続く mousedown の既定動作で「次へ」のフォーカスが外れる）。
  board.addEventListener("click", skipCeremony);
  window.addEventListener("keydown", skipCeremony, true);
  // 速報は読了操作を待つ。会話のAUTO/SKIPとは独立し、自動送りは開発用の自動操作だけ。
  await new Promise((resolve, reject) => {
    const previousFocus = document.activeElement;
    let settled = false, closing = false, returnFocus = false, autoTimer, exitTimer;
    const current = () => state === owner && board.isConnected && dim.isConnected;
    const finish = (cancelled) => {
      if (settled) return;
      settled = true;
      const hadFocus = document.activeElement === next;
      next.disabled = true;
      clearTimeout(entranceTimer); clearTimeout(autoTimer); clearTimeout(exitTimer);
      ceremony.skip();
      window.removeEventListener("keydown", skipCeremony, true);
      next.removeEventListener("click", advance);
      observer.disconnect(); removeState();
      window.removeEventListener("pagehide", cancel);
      const restoreFocus = state === owner && previousFocus?.isConnected
        && (hadFocus || (returnFocus && document.activeElement === document.body));
      board.remove(); dim.remove();
      if (restoreFocus) previousFocus.focus({ preventScroll: true });
      if (cancelled) reject(new DOMException("Standings interrupted", "AbortError"));
      else resolve();
    };
    const cancel = () => finish(true);
    const advance = () => {
      if (next.disabled || closing) return;
      if (!current()) { cancel(); return; }
      closing = true;
      returnFocus = document.activeElement === next;
      next.disabled = true;
      SE.select();
      board.classList.add("out"); dim.classList.remove("show");
      exitTimer = setTimeout(() => finish(!current()), 400);
    };
    const observer = new MutationObserver(() => { if (!current()) cancel(); });
    observer.observe(document.body, { childList: true, subtree: true });
    const removeState = on("hud", () => { if (state !== owner) cancel(); });
    window.addEventListener("pagehide", cancel);
    next.addEventListener("click", advance);
    let entered = () => {};
    const shown = new Promise((ready) => { entered = ready; });
    const entranceTimer = setTimeout(() => {
      if (!current()) { cancel(); return; }
      dim.classList.add("show"); board.classList.add("show");
      entered();
    }, 40);
    // 「次へ」は板が出て、票が出そろってから押せる（早送りした時はその場で）。
    Promise.all([ceremony.done, shown]).then(() => {
      if (settled) return;
      if (!current()) { cancel(); return; }
      window.removeEventListener("keydown", skipCeremony, true);
      if (ceremony.moved) {
        SE.crowd(1.6);
        const lead = board.querySelector('.sd-row[data-rank="1"]');
        if (lead) { const at = localPoint(board, lead, 0.08, 0.5); sparkBurst(board, at.x, at.y, { count: 12, spread: 70 }); }
      }
      next.disabled = false;
      next.focus({ preventScroll: true });
      if (autoSkill()) autoTimer = setTimeout(() => next.click(), 300);
    }, () => { if (!settled) cancel(); });
  });
}

/**
 * 桜井式（SKR04）の途中経過: その回だけで決まったこと・審査員ごとの見る所と入れ先・はじめの評価・次の回の見どころ。
 * @param index 0〜2（投票した回。0＝準備）
 */
function sakuraiBoard(p, index) {
  const info = SAKURAI.rounds[index], next = SAKURAI.rounds[index + 1];
  const points = ch1RoundPoints("uezono", index, p);
  const allocation = p.personalBallots ? "投入する点数は審査員次第" : p.comparisonBallot ? `本命に${points - 1}票・比較票1票`
    : points === 2 ? "1位も2位も1票" : "1位に2票・2位に1票";
  const views = p.views?.[index] || {}, picks = p.picks?.[index] || {};
  // 速報の行は凡例と同じ短い呼び名（上園・博士・千翠）にそろえる。
  const short = (id) => JUDGE_LOOK[id]?.short || judgeName(id);
  const mine = JUDGES.map(({ id }) => `${short(id)} ${Number(views[id]?.hajime ?? 0).toFixed(1)}`).join(" ／ ");
  const nextNote = index === 0 ? `次は提供の一台。${Object.entries(SAKURAI.focus).map(([id, f]) => `${short(id)}は${f.label}`).join("・")}を見る`
    : index === 1 ? `次は${careRounds(p) === 1 ? "最後" : "1回目"}の調整。温度計の攻めの帯で整え終えると、審査が伸びる`
      : p.rivalForm ? "次は2回目の調整。台の温度と攻めの帯が最後の審査に効く"
    : "次は2回目の調整。なるは崩れず、最後はみんとが攻めてくる";
  return {
    sub: `この回は${info.parts}だけで決まる · ${allocation} · 全員に基礎票1点`,
    feed: [`はじめの評価（この回）: ${mine}${p.attacks?.[index] ? "（攻めの帯で大きく上昇）" : ""}`, next ? nextNote : ""].filter(Boolean),
    extra: (judge) => {
      const pick = picks[judge];
      return [
        el("small.judge-focus", { text: `見る所：${sakuraiFocusOf(judge, index)}`, dataset: { test: "judge-focus", judge } }),
        pick ? el("small.judge-pick.ts-vote-late", { text: pick.first ? `→ ${Object.entries(pick.points).map(([id, n]) => nameOf(id) + n).join("・")}` : "今回は見送り", dataset: { test: "judge-pick", judge } }) : null,
      ].filter(Boolean);
    },
  };
}

// ---------------------------------------------------------------- RESULT 10 COUNT

/**
 * 10→0 のカウントと、順位に応じた終わり方。
 * kind: premium（残り2〜3でフライングプチュン）/ win（0でプチュン）/ close（プチュ…→パリン）/ lose（即パリン）/ disaster（ヒビ→バキン）
 * カウント中はタップ／Enterで残りのカウントを飛ばして終わり方へ進める（#4198 C-34）。
 */
/**
 * @param opts 第2〜4章から使う時の差し替え（TSH10）。contestants＝出場者の並び（左から）、event＝大会名、
 *             sub＝見出しの下の一行、nameOf＝表示名、colorOf＝ライバルの台の色、progress＝確定済みの大会記録
 */
export async function resultCountdown(cs, kind, attempt = null, opts = {}) {
  const styles = tournamentStylesReady();
  if (styles) await styles;
  // 確定した大会は現行順位に止まる。未確定・旧形式で順位表がなければ既存の10カウント。
  const reveal = tournamentRoulette(opts.progress || attempt?.voteAttempt, opts.contestants || CONTESTANTS);
  if (reveal && document.documentElement.hasAttribute("data-vt")) {
    stopBgm(0.4);
    return showWinnerRoulette(reveal, opts.event || "SMOKE CROWN CUP", opts.nameOf || nameOf);
  }
  // はじめは右端（光が最後に巡る位置）。ほかの人は渡された順のまま。
  const contestants = [...(opts.contestants || CONTESTANTS)].sort((a, b) => (a === "hajime") - (b === "hajime"));
  const nameOfId = opts.nameOf || nameOf;
  const colorOf = (id, i) => opts.colorOf?.(id) || RIVAL_COLOR[id] || RIVAL_PALETTE[i % RIVAL_PALETTE.length];
  const sub = opts.sub || (attempt?.rulesVersion >= 2 ? "最後の調整と、残る1点の行方。" : "最後の10点が、動く。");
  stopBgm(0.4);
  // 自動操作と会話の早送り（試験）では早回し。端末の「動きを減らす」でも数字は進める（間を置く演出なので省かない）。
  const fast = !!autoSkill() || showMode() === "off";
  const tick = fast ? 60 : 620;
  const num = el("div.rc-num");
  const ring = el("div.rc-ring", { "aria-hidden": "true", html: '<svg viewBox="0 0 240 240"><circle class="rc-ring-track" cx="120" cy="120" r="110"/><circle class="rc-ring-progress" cx="120" cy="120" r="110"/></svg>' });
  const cuts = el("div.rc-cuts");
  // 出場者4人を、カウントの左右に2人ずつ立たせる（TSH03）。数字が進むたびに光が1人ずつ巡る。
  const cards = contestants.map((id, i) => el(`div.rc-card${id === "hajime" ? ".me" : ""}`, { dataset: { id } }, [
    bustOf(id, { cls: ".rc-bust", face: "serious", name: nameOfId(id) }),
    el("i.rc-shisha", { style: { background: id === "hajime" ? mixColor(cs.mix) : colorOf(id, i) } }),
    el("span", { text: id === "hajime" ? "はじめ" : nameOfId(id) }),
  ]));
  const pray = el("div.rc-pray", cards);
  const screen = el("div.count-screen.ts-count.is-counting", { dataset: { test: "result-count" } }, [header(`${opts.event || "SMOKE CROWN CUP"} / FINAL JUDGING`, "結果発表", sub), cuts, el("i.rc-pulse", { "aria-hidden": "true" }), ring, num, pray, el("i.rc-heart", { "aria-hidden": "true" }), el("div.rc-crt"), el("span.rc-skip", { text: "タップで進める", "aria-hidden": "true" })]);
  stageLights(screen, { beams: 4, dust: 18, tone: "cool" });
  showScreen("count", screen);
  // タップ／Enterで残りのカウントを飛ばす（C-34）。終わり方の演出そのものは飛ばさない。
  let skipped = false;
  const skipWaiters = [];
  const doSkip = () => { if (skipped) return; skipped = true; for (const wake of skipWaiters.splice(0)) wake(); };
  const onKey = (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.stopPropagation(); doSkip(); } };
  screen.addEventListener("pointerdown", doSkip);
  window.addEventListener("keydown", onKey, true);
  const tickSleep = () => skipped ? Promise.resolve() : new Promise((resolve) => { const timer = setTimeout(resolve, tick); skipWaiters.push(() => { clearTimeout(timer); resolve(); }); });
  const endSkip = () => { window.removeEventListener("keydown", onKey, true); screen.classList.remove("is-counting"); };
  // 光の巡り: 左から1・3・2・4番目の順（はじめは右端なので、最後に照らされる）。残り1〜0は全員を照らす。
  const spotOrder = [0, 2, 1, 3];
  const mainLeaf = Object.entries(cs.mix || {}).filter(([, g]) => Number.isFinite(g) && g > 0).sort((a, b) => b[1] - a[1])[0]?.[0];
  const leafName = DB.flavorById?.[mainLeaf]?.short_name || DB.flavorById?.[mainLeaf]?.name || "葉";
  const cutWords = [
    "アルミ穴あけ", cs.heat?.flash ? "白い灰をまとった炭" : "炭の赤熱", cs.heat?.just ? "ジャスト炭" : "炭の熱", "立ちのぼる煙",
    `${leafName}の香り`, "審査員の目元", "会場のざわめき", "スミさんの背中", "tonariのカウンター",
  ];
  SE.drumroll(fast ? 0.5 : 5.5);
  let countMotion;
  num.classList.add("pop");
  for (let n = 10; n >= 0; n--) {
    num.textContent = String(n);
    ring.style.setProperty("--count", String(n / 10));
    countMotion?.cancel();
    countMotion = num.animate([
      { transform: "translate(-50%, -50%) scale(1.6)", opacity: 0.2 },
      { transform: "translate(-50%, -50%)", opacity: 1 },
    ], { duration: 450, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
    screen.dataset.count = String(n);
    cards.forEach((card, k) => card.classList.toggle("spot", n <= 1 || spotOrder[(10 - n) % 4] === k));
    SE.count();
    if (n <= 4) SE.heartbeat();
    if (n > 0 && n <= 9) {
      // 出現位置は見出し帯（上部34px〜約125px＝約17%）を避ける。12%からだと見出しに重なる（#3558 項目6）
      // 出す場所は、見出し（上部〜約20%）・出場者のカード（約31〜77%）・中央の輪を避けた2本の帯だけ（TSH09）。
      // 上の帯＝見出しの右・カードの上、下の帯＝カードの下の床。交互に使う。
      const above = n % 2 === 0;
      const c = el("div.rc-cut", { text: cutWords[(10 - n) % cutWords.length], style: above
        ? { left: `${rand(50, 72)}%`, top: `${rand(21, 23)}%`, "--r": `${rand(-4, 4)}deg` }
        : { left: `${rand(6, 70)}%`, top: `${rand(81, 85)}%`, "--r": `${rand(-6, 6)}deg` } });
      cuts.append(c);
      setTimeout(() => c.remove(), 900);
    }
    if (kind === "premium" && n === 3) { endSkip(); await puchun(screen, true); return; }
    if (n === 1 && kind === "close") {
      endSkip();
      screen.classList.add("almost");
      SE.puchun();
      await sleep(tick);
      await parin(screen, false);
      return;
    }
    await tickSleep();
    if (skipped) break;
  }
  endSkip();
  // ここへ来る premium／close は、タップで飛ばされた時だけ（自然な到達はループ内で return 済み）。
  if (kind === "premium") await puchun(screen, true);
  else if (kind === "close") { screen.classList.add("almost"); SE.puchun(); await parin(screen, false); }
  else if (kind === "win") await puchun(screen, false);
  else if (kind === "disaster") await parin(screen, true);
  else await parin(screen, false);
}

async function puchun(screen, flying) {
  screen.classList.add("puchun");
  if (flying) screen.classList.add("flying");
  SE.puchun();
  await sleep(700);
  screen.classList.add("smoke-white");
  flash("white", 500);
  await sleep(900);
}

async function parin(screen, disaster) {
  if (disaster) {
    screen.classList.add("crack");
    SE.crack();
    await sleep(500);
    SE.crack();
    shake(document.getElementById("stage"), 500);
    await sleep(350);
  }
  screen.classList.add("parin");
  SE.parin();
  flash("red", 300);
  await sleep(300);
  screen.classList.add("smoke-black");
  if (disaster) screen.append(el("div.rc-over", { text: "OVER HEAT" }));
  await sleep(1300);
}

// ---------------------------------------------------------------- 千翠カットイン（持ち点の一括投入）

export async function sensuCutin(rank, attempt = null, craft = null) {
  const styles = tournamentStylesReady();
  if (styles) await styles;
  const modern = attempt?.rulesVersion >= 2;
  const table = modern ? attempt.voteAttempt.votes : pointTable(rank);
  const base = modern ? attempt.voteAttempt.baseVotes : null;
  // 新規試合は、最後の調整の票がまだ画面に出ていない。3人の票 → 千翠の最後の1点、の順に見せる（TSH03）。
  const last = modern ? attempt.voteAttempt.finalVotes : null;
  const opening = last ? Object.fromEntries(JUDGE_IDS.map((j) => [j, Object.fromEntries(CONTESTANTS.map((id) => [id, (table[j]?.[id] || 0) - (last[j]?.[id] || 0)]))])) : null;
  const beforeTable = modern ? attempt.voteAttempt.beforeLast : table;
  const before = modern ? totals(beforeTable, JUDGES.length, base) : totals(table, 2);
  const after = totals(table, JUDGES.length, base);
  const openingTotals = opening ? totals(opening, JUDGES.length, base) : before;
  const rows = CONTESTANTS.slice().sort((a, b) => before[b] - before[a]).map((id) => el(`div.nc-row${id === "hajime" ? ".me" : ""}`, { dataset: { id } }, [
    el("span.nc-rank.rank-medal", { text: String(rankOf(id, before)) }),
    faceOf(id, ".nc-face"), el("span.nc-name", { text: nameOf(id) }),
    voteStack(beforeTable, id, "nc-bar", modern ? 3 : 2),
    el("span.nc-pt", { text: `${before[id]}` }),
  ]));
  const bars = el("div.nc-bars", rows);
  const art = portraitInfo("sensu", "serious")?.src;
  const cut = el("div.nc-cut", [
    el("span.nc-cut-art", art ? [el("img", { src: art, alt: "", decoding: "async" })] : [faceOf("sensu", ".nc-cut-face")]),
    el("div.nc-cut-text", [el("small", { text: "審査員長" }), el("b", { text: "千翠豪" }),
      el("div.nc-cut-pt", [el("strong", { text: modern ? "1" : "10" }), el("span", { text: modern ? "もう一口に、残る1点" : "持ち点10、一括投入" })])]),
  ]);
  const ov = el("div.sui-cut.ts-final", { dataset: { test: "final-vote" } }, [el("i.nc-rays", { "aria-hidden": "true" }),
    header("SMOKE CROWN CUP", modern ? "千翠の最後の1点" : "千翠の10点", "もう一口、吸いたい一台へ。", true), bars, cut]);
  stageLights(ov, { beams: 3, dust: 20 });
  layers.fx.append(ov);
  // 押すと、残りの間を詰めて先へ進む（自動で進む画面だが、待たされないように）。
  let hurry = !!autoSkill(), ceremony = null;
  const hurryUp = () => { hurry = true; ceremony?.skip(); };
  ov.addEventListener("pointerdown", hurryUp);
  const pause = (ms) => sleep(hurry ? Math.min(ms, 90) : ms);
  const ranked = (v) => CONTESTANTS.slice().sort((a, b) => v[b] - v[a]).map((id) => ({ id, rank: rankOf(id, v) }));
  const rowOf = (id) => bars.querySelector(`[data-id="${id}"]`);
  // 3人の最後の回の票（千翠の最後の1点は残す）。この画面には審査員の札が無いので、右に3人の札を出して、そこから票を飛ばす。
  const callers = el("div.nc-callers", { "aria-hidden": "true" }, JUDGE_IDS.map((judge) => el("span.judge-chip.nc-caller", { dataset: { judge }, style: { "--c": JUDGE_LOOK[judge]?.color || "#f6c95e" } }, [
    faceOf(judge, ".judge-face"), el("b", { text: JUDGE_LOOK[judge]?.short || judgeName(judge) }), el("i.judge-pips")])));
  if (opening && showMoves()) ov.append(callers);
  ceremony = opening ? voteCeremony({
    ballot: { chapter: 1, round: lastBallot(attempt?.voteAttempt ?? craft), event: "SMOKE CROWN CUP", craft },
    host: ov, judges: JUDGE_IDS, contestants: CONTESTANTS, before: opening, after: beforeTable, base: base || {},
    rankBefore: ranked(openingTotals), rankAfter: ranked(before),
    rowOf, pointsOf: (row) => row.querySelector(".nc-pt"), medalOf: (row) => row.querySelector(".nc-rank"),
    chipOf: (judge) => callers.querySelector(`[data-judge="${judge}"]`), lead: 900,
  }) : null;
  if (!ceremony?.moved) callers.remove();
  await sleep(40);
  ov.classList.add("show");
  SE.crowd(2);
  if (ceremony?.moved) {
    if (!ceremony.closeup) showSting(ov, { eyebrow: "FINAL ROUND", title: "LAST VOTE", sub: "最後の票が入ります", ms: 700 });
    await ceremony.done;
    callers.classList.add("out");
    await pause(500);
  } else await pause(1600);
  cut.classList.add("show");
  ov.classList.add("cutting");
  SE.just();
  flash("gold");
  await pause(1400);
  ov.classList.remove("cutting");
  // 千翠の色の帯だけが伸び、点数が数え上がる。票の粒は名前の札から飛ぶ。
  const from = cut.querySelector(".nc-cut-pt strong") || cut;
  for (const row of rows) {
    const id = row.dataset.id, gained = (table.sensu[id] || 0) - (modern ? beforeTable.sensu[id] || 0 : 0);
    const seg = row.querySelector('.nc-bar [data-judge="sensu"]');
    const land = () => {
      seg.style.width = `${(table.sensu[id] || 0) / VOTE_SCALE * 100}%`;
      if (table.sensu[id]) row.classList.add("hit");
      countUp(row.querySelector(".nc-pt"), before[id], after[id], hurry ? 0 : 900);
      if (gained > 0) { const at = localPoint(ov, row.querySelector(".nc-pt")); sparkBurst(ov, at.x, at.y, { count: 22, spread: 120 }); }
    };
    if (gained > 0 && showMoves() && !hurry) {
      for (let n = 0; n < Math.min(gained, 10); n++) flyToken(ov, from, seg.parentElement, { color: JUDGE_LOOK.sensu.color, delay: n * 70, ms: 620, arc: 120 });
      setTimeout(land, 560);
    } else land();
  }
  await pause(560);
  SE.fanfare();
  await pause(950);
  // 並べ替え（入れ替わりを、行が実際に動いて見せる）
  const top = new Map(rows.map((r) => [r, r.getBoundingClientRect().top]));
  // 旧試合で見せる票まで首位同票なら、決選後にもう一度「1位」が二人並ばないよう確定順位にそろえる。
  const settled = modern && tournamentRoulette(attempt.voteAttempt, CONTESTANTS)?.runoff ? attempt.voteAttempt.result.rows : null;
  const order = settled ? settled.map(row => row.id) : CONTESTANTS.slice().sort((a, b) => after[b] - after[a]);
  order.forEach((id, i) => {
    const row = bars.querySelector(`[data-id="${id}"]`);
    const place = settled ? settled[i].rank : rankOf(id, after);
    row.style.order = String(i);
    row.dataset.rank = String(place);
    row.querySelector(".nc-rank").textContent = String(place);
    row.classList.toggle("lead", place === 1);
  });
  for (const row of rows) {
    const dy = top.get(row) - row.getBoundingClientRect().top;
    if (!dy || hurry) continue;
    row.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 700, easing: "cubic-bezier(.2,.8,.2,1)" });
  }
  if (order[0] === "hajime") {
    // 千翠票の前から首位なら「確定」、追い抜いた時だけ「逆転」（#1282: 1位は票前から首位）
    ov.append(el("div.nc-stamp", { text: modern ? "集計！" : rankOf("hajime", before) === 1 ? "確定！" : "逆転！" }));
    SE.stamp();
  }
  await pause(1500);
  if (rank === 1) showConfetti(ov, { count: 120 });
  await pause(1600);
  ov.removeEventListener("pointerdown", hurryUp);
  ov.classList.add("out");
  await sleep(400);
  ov.remove();
}

// ---------------------------------------------------------------- 最終順位表

export async function resultTable(cs, rank, attempt = null) {
  const styles = tournamentStylesReady(["tournament", "craft-effects"]);
  if (styles) await styles;
  return new Promise((resolve) => {
    const table = attempt?.rulesVersion >= 2 ? attempt.voteAttempt.votes : pointTable(rank);
    const baseVotes = attempt?.voteAttempt?.baseVotes;
    const t = totals(table, JUDGES.length, baseVotes);
    const progress = attempt?.rulesVersion >= 2 ? attempt.voteAttempt : null;
    const standings = progress?.result.rows || ordered(t).map(id => ({ id, rank: rankOf(id, t), points: t[id] }));
    const reason = tournamentResultReason(standings, { rounds: progress?.picks, careCount: careRounds(cs), beforeLast: ch1BeforeLastStandings(progress, cs.total) });
    const order = standings.map(row => row.id);
    const P = cs.parts || {};
    // 最終投票で入った分。順位表のゲージの先を光らせ、点の下に「+n」と出す。
    const lastGain = id => progress?.finalVotes ? JUDGES.reduce((n, j) => n + (progress.finalVotes[j.id]?.[id] || 0), 0) : 0;
    const rows = order.map((id, i) => el(`div.rt-row${id === "hajime" ? ".me" : ""}`, { style: { "--i": String(3 - i) }, dataset: { id, rank: String(attempt?.rulesVersion >= 2 ? i + 1 : rankOf(id, t)) } }, [
      el("span.rt-rank.rank-medal", { text: `${attempt?.rulesVersion >= 2 ? i + 1 : rankOf(id, t)}位` }), faceOf(id, ".rt-face"),
      el("span.rt-name", [nameOf(id), el("small.rt-votes", { text: `上園 ${table.uezono[id] || 0} · 博士 ${table.dr_charcoal[id] || 0} · 千翠 ${table.sensu[id] || 0}${baseVotes?.[id] ? ` · 基礎 ${baseVotes[id]}` : ""}` })]),
      voteGauge(table, id, "rt-bar", t[id], lastGain(id)), el("span.rt-pt", { "data-gain": gainMark(lastGain(id)) }, [String(t[id]), el("span.rt-pt-unit", { text: " pt" })]),
    ]));
    const evaluation = (score) => {
      const review = evaluationOf(score || 0);
      return el(`b.craft-evaluation.${review.tone}`, { text: review.mark, "aria-label": review.label });
    };
    const save = resultSaveButton(cs);
    const actionsInFooter = craftStageEnabled() && !renewalCraft(cs);
    // 縦画面は作る場面と同じランクの紋章（data-grade）で見せる。
    const grade = Number.isFinite(cs.rankScore) ? cs.rank : craftRankProgress(cs.total, craftRankThresholds(cs)).grade;
    const detail = el("div.rt-detail", [el("div.rt-detail-scroll", {
      tabindex: "0", role: "region", "aria-label": "あなたの一台の評価",
    }, [
      el("h4", { text: "あなたの一台" }),
      progress?.lastPoint && progress.beforeLast ? el("small", { text: `千翠の最後の1点は、${nameOf(progress.lastPoint)}へ。` }) : null,
      Number.isFinite(cs.pull?.temp) && !cs.pull.failed ? actualExpressionCard(cs, cs.pull.temp) : null,
      ...[["水入れ", P.water], ["穴あけ", P.holes], ["炭焼き", P.heat], ["完成品", P.shisha],
        ...Array.from({ length: careRounds(cs) }, (_, i) => [`調整${i + 1}回目`, P[`care${i + 1}`]])]
        .filter(([k, v]) => !(k === "穴あけ" && cs.foilSkipped) && (k !== "水入れ" || Number.isFinite(v))).map(([k, v]) =>
        el("div.rt-part", [el("span", { text: k }), evaluation(v), el("small", { text: evaluationOf(v || 0).label })])),
      // 完成品の中身（P7）。攻めた構成（4点置き・詰め方など）の見返り（煙・味）と代償（焦げやすさ）が読めるように
      cs.waterResult?.drawFeel ? el("b.rt-shisha-draw", { text: `吸い感　${drawFeel(cs)}` }) : null,
      cs.stats && renewalCraft(cs) ? el("small.rt-shisha-stats", { dataset: { test: "result-shisha-stats" }, text: `完成品の中身：煙${cs.stats.smoke}${cs.waterResult?.drawFeel ? "" : `・吸い心地の軽さ${cs.stats.draw}`}・熱の安定${cs.stats.heatStability}・香り${cs.stats.aroma}・味の濃さ${cs.stats.taste}・持ち${cs.stats.duration}・焦げやすさ${cs.stats.burnRisk}` }) : null,
      Number.isFinite(cs.stats?.drawWeight) ? el("small.rt-shisha-weight", { dataset: { test: "result-draw-weight" }, text: `重さ　${Math.round(cs.stats.drawWeight)} / 100（${cs.stats.drawWeightLabel}）${Number.isFinite(cs.targetDrawWeight) ? `・目標 ${Math.round(cs.targetDrawWeight)}（差 ${cs.stats.weightDelta > 0 ? "+" : ""}${Math.round(cs.stats.weightDelta)}）` : ""}` }) : null,
      cs.gradeNote ? el("small.rt-grade-note", { dataset: { test: "result-grade-note" }, text: cs.gradeNote }) : null,
      el("div.rt-part.total", [el("span", { text: "総合" }), evaluation(cs.total), el("b", { text: grade, dataset: { test: "craft-final-rank", grade }, "aria-label": "制作ランク" })]),
      // 学びに当たる項目（次に変える一つ・今回よかったこと）は審査員の講評より先に置き、枠が収まらなくても最初から見える（#3554）。
      goodPointOf(cs) ? el("small.rt-good-point", { text: goodPointOf(cs), dataset: { test: "result-good-point" } }) : null,
      el("small.rt-next-tip", { text: improvementOf(cs) }),
      cs.bonusNotes?.length ? el("small", { text: `効いたもの　${cs.bonusNotes.map(effectLabel).join("・")}` }) : null,
      el("small.rt-judge-comment", { text: `上園「${judgeComment(cs)}」` }),
      el("div.rt-deductions", JUDGES.map(judge => el("small.rt-judge-deduction", { text: `${judgeName(judge.id)}：${judgeDeductionReason(cs, judge.id).text}`, dataset: { judge: judge.id } }))),
      actionsInFooter ? null : save,
    ])]);
    const btn = el("button.btn.primary", { dataset: { test: "result-next" }, onclick: () => { SE.select(); retireScreen(); resolve(); } }, [
      el("span.btn-label", { text: rank === 1 ? "表彰のあとへ" : "……結果を受け止める" }),
    ]);
    const screen = el("div.result-table", { dataset: { test: "tournament-result", rank, ...(actionsInFooter ? { craftVersion: "sakurai" } : {}) },
      style: { "--scale": String(gaugeScale(Object.values(t), JUDGES.length)) } }, [
      el("i.rt-rays", { "aria-hidden": "true" }),
      el("div.rt-hero", [
        el("span.rt-emblem", { "aria-hidden": "true", dataset: { rank } }, [el("b", { text: String(rank) }), el("small", { text: ["ST", "ND", "RD", "TH"][rank - 1] || "TH" })]),
        header("SMOKE CROWN CUP", rank === 1 ? "CHAMPION" : `${rank}位`, reason
          ? el("div.tournament-result-reason", { text: reason, dataset: { test: "tournament-result-reason" } })
          : rank === 1 ? "逢縁 はじめ · 次の舞台へ" : "この一台の記録を、次の挑戦へ。"),
      ]),
      el("div.rt-layout", [el("section.rt-ranking", actionsInFooter ? { tabindex: "0", "aria-label": "最終順位 · 審査員の持ち点" } : {}, [el("div.rt-ranking-head", [el("h2", { text: "最終順位 · 審査員の持ち点" }), judgeLegend()]), el("div.rt-rows", rows)]), detail]), actionsInFooter ? save : null, btn,
    ]);
    screen._craftSummary = Object.freeze({
      total: cs.total,
      grade,
      failed: cs.failed || null,
      rank,
      work: [
        ["水入れ", cs.waterResult?.score ?? P.water],
        ["配合", cs.stats?.mixScore ?? cs.mixInfo?.score],
        ["穴あけ", cs.holes?.skipped || cs.foilSkipped ? null : (cs.holes?.score ?? P.holes)],
        ["炭焼き", cs.heat?.score ?? P.heat],
        ["蒸らし", cs.steam?.score],
        ["吸い出し", cs.pull?.score],
        ...Array.from({ length: careRounds(cs) }, (_, i) => [`調整 ${i + 1}`, cs.careHistory?.[i]?.score ?? P[`care${i + 1}`]]),
      ],
      taste: cs.stats ? [
        ["香り", cs.stats.aroma],
        ["味の濃さ", cs.stats.taste],
        ["煙", cs.stats.smoke],
        ["持ち", cs.stats.duration],
        ["安定性", cs.stats.heatStability],
        ["焦げやすさ", cs.stats.burnRisk],
        ["完成度", cs.stats.craftQuality],
      ] : [],
      drawFeel: cs.waterResult?.drawFeel ? drawFeel(cs) : null,
    });
    stageLights(screen, { beams: rank === 1 ? 4 : 2, dust: rank === 1 ? 24 : 10, tone: rank === 1 ? "gold" : "cool" });
    showScreen("result", screen);
    // 順位表の前に、結果の大見出し（優勝は冠・光・紙吹雪。TSH03）。押すとすぐ順位表へ。
    resultSplash(rank, { event: "SMOKE CROWN CUP" }).then(() => {
      if (!screen.isConnected) return;
      screen.classList.add("ts-revealed");
      if (rank === 1) {
        // 紙吹雪は画面の枠の中だけで降らせる（下へ抜けた分でスクロールを作らない）。
        const sky = el("div.rt-confetti", { "aria-hidden": "true" });
        screen.append(sky);
        showConfetti(sky, { count: 90 });
      }
    });
    if (autoSkill()) setTimeout(() => btn.click(), 150);
  });
}


