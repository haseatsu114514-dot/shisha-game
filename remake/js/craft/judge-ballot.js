import { motionOK, renderObject } from "../core/atelier.js";
import { lastBallot } from "./tournament-format.js";
// 縦画面の投票中継。票は確定済みの差分を読むだけで、集計と保存は大会側が所有する。
// 見せ方（#4695）: 文字と数字で説明せず、絵で読ませる。
// ・審査員の持ち点は、絵の右の10目盛りのゲージ。投じた分だけ目盛りが消え、光の粒が出場者のゲージへ飛ぶ。
// ・出場者は2列×2段の札（顔・得点・審査員ごとの色で伸びるゲージ）。順位は札の並びと顔の縁（金・銀・銅）、首位に冠。
// ・審査員の一言は、会話と同じ名前の行とテロップで話す。数字は札の得点だけ。
import { mixImpressionComment } from "./mix-impression.js";
import { el } from "../core/util.js";
import { bgUrl, displayName, faceIconUrl } from "../core/data.js";
import { state } from "../core/state.js";
import { SE } from "../core/audio.js";
import { TOURNAMENT_VENUE_BG } from "../core/tournament-venues.js";
import { ballotFlavorComment, ballotTemperatureComment, ballotRankComment, ballotLikingComment, ballotTastingComment } from "./judge-ballot-comment.js";
import { feedbackLead, evaluationOf } from "./feedback.js";
import { regulationFor } from "./steps.js";
import { craftRankThresholds } from "./common.js";
import { craftRankProgress, CRAFT_GRADES } from "./rank-hud.js";
import { gaugeOf, gaugeScale, gaugeSegment } from "./tournament-graphics.js";

const ROUNDS = ["準備の審査", "提供の審査", "調整の審査", "最終審査"];
/** 首位の顔に乗せる冠。 */
const CROWN = '<svg viewBox="-40 -24 80 54" aria-hidden="true" focusable="false"><path d="M-34 22L-39 -9L-21 6L-11 -20L0 2L11 -20L21 6L39 -9L34 22Z"/><rect x="-35" y="20" width="70" height="9" rx="2.5"/></svg>';

function finalGrade(craft) {
  if (!craft || craft.failed) return null;
  if (CRAFT_GRADES.includes(craft.rank)) return craft.rank;
  return Number.isFinite(craft.total) ? craftRankProgress(craft.total, craftRankThresholds(craft)).grade : null;
}

function commentFor(judge, round, craft) {
  if (round === 1 && Number.isFinite(craft?.heat?.score)) {
    return feedbackLead(judge, "heat", evaluationOf(craft.heat.score));
  }
  // 古い記録と最終審査にも、次の工程や勝敗を先取りしない一言を使う。
  return {
    samechan: "もう一口欲しくなるかのう",
    uezono: "もう一口吸いたくなるかを見たよ",
    dr_charcoal: "炭の熱の伝わり方を見ました",
    sensu: "……吸う人にどう届く煙かを見た",
    emil: "一口目のあとに どんな味が残るかを見た",
    da_silva: "吸った人の顔が浮かんだぞ",
  }[judge] || "この一台に投票します";
}

export function showJudgeBallots({ host, gifts, contestants, rankBefore, rankAfter, initialScore, chapter, round, event, craft, bustOf, colorOf, budget, remainingOf, still, finalOnly = false,
  before = {}, base = {}, judges = gifts.map(({ judge }) => judge),
  tieBreak = (a, b) => contestants.indexOf(a) - contestants.indexOf(b), regulars = null }) {
  const regulation = regulars ? null : regulationFor({ mode: "tournament" });
  const requiredFlavor = regulation?.min > 0 ? regulation.flavor : null;
  const finalRound = lastBallot(craft);
  const processSeat = round % gifts.length;
  const rankSeat = round === finalRound ? (processSeat + 1) % gifts.length : -1;
  const grade = round === finalRound ? finalGrade(craft) : null;
  const profile = regulars?.profile;
  const nameOf = id => id === "hajime" ? "はじめ" : id === profile?.id ? profile.name : displayName(id, state);
  const motion = !still;
  const noun = regulars ? regulars.noun || "常連" : "審査員";

  // ゲージの長さの基準。序盤は短く、出そろうほど伸びる（首位が最後に端まで届く）。
  const finalScore = id => initialScore(id) + gifts.reduce((sum, { to }) => sum + (to.find(gift => gift.id === id)?.points || 0), 0);
  const scale = gaugeScale(contestants.map(finalScore), judges.length, budget);

  const dialog = el("dialog.judge-ballot", { "aria-label": noun + "の投票",
    dataset: { round: String(round), ...(regulars ? { test: "rival-ballots" } : {}) } });
  dialog.style.setProperty("--scale", String(scale));
  const scene = el("article.ballot-scene");

  // ---- 上の帯: 会場会話と同じ LIVE の札と、いまの審査・審査員の並び（顔）
  const progress = el("ol.ballot-progress", gifts.map(({ judge }) => {
    const face = regulars ? regulars.portraitUrl(judge) : faceIconUrl(judge);
    return el("li", { style: { "--c": colorOf(judge) }, dataset: { judge } },
      [face ? el("img", { src: face, alt: "", decoding: "async" }) : el("b", { text: [...(regulars?.names[judge] || nameOf(judge))][0] || "" })]);
  }));
  const header = el("header.ballot-header", [
    el("div.ballot-broadcast", [
      el("b.tournament-live", { text: "LIVE" }), el("span.ballot-event", { text: event }),
      // 最終評価だけの試合（FVO）は票が一度きりなので、回の目盛りを出さない。
      el("span.ballot-round", { dataset: { round: String(round) } }, [
        finalOnly ? null : el("i.ballot-round-pips", { "aria-hidden": "true" }, ROUNDS.slice(0, finalRound).map((_, i) => el(i < round ? "b.on" : "b"))),
        regulars ? noun + "の投票" : round === finalRound ? ROUNDS.at(-1) : ROUNDS[round - 1],
        chapter === 2 && finalOnly && contestants.every(id => base[id] === 1) ? "（各台に基礎票1点）" : null,
      ].filter(Boolean)),
    ]),
  ]);

  // ---- 絵: 審査員の立ち絵・持ち点のゲージ・名前の行とテロップ
  const hero = el("div.ballot-hero");
  const tank = el("div.ballot-tank", { "aria-hidden": "true" });
  const purse = el("div.ballot-purse", [tank, el("span.ballot-hold", { text: "見送り", hidden: true })]);
  const role = el("small.ballot-role");
  const speaker = el("b");
  const nameRow = el("div.ballot-name", [role, speaker]);
  const line = el("p");
  const glass = el("div.ballot-glass", [line]);
  const comment = el("div.ballot-comment.pending", { "aria-live": "polite" }, [nameRow, glass]);
  const stage = el("div.ballot-stage", [header, hero, progress, purse, comment]);

  // ---- 出場者の札（2列×2段。並びがそのまま順位）
  const lanes = new Map();
  const items = rankBefore.map(({ id, rank }) => {
    const face = id === profile?.id ? profile.face : faceIconUrl(id);
    const gauge = gaugeOf(before, id, judges, base, colorOf);
    const score = el("b.ballot-score");
    const crown = el("i.ballot-crown", { "aria-hidden": "true", html: CROWN });
    const item = el(`li.ballot-lane${id === "hajime" ? ".me" : ""}`, { dataset: { contestant: id, rank: String(rank) } }, [
      el("span.ballot-face", [face ? el("img", { src: face, alt: nameOf(id), decoding: "async" }) : el("b", { text: [...nameOf(id)][0] || "", "aria-label": nameOf(id) }), crown]),
      regulars ? el("span.ballot-contestant-name", { text: nameOf(id) }) : null,
      score,
      gauge,
    ]);
    const lane = { id, score: initialScore(id), node: item, gauge, seg: null, number: score, crown };
    lanes.set(id, lane);
    paintScore(lane);
    return item;
  });
  const list = el("ol.ballot-lanes", items);
  const board = el("section.ballot-board", { "aria-label": regulars ? "いまの得票" : "いまの得点" }, [list]);
  scene.append(stage, board);
  const step = el("button.ballot-next", { type: "button" }, [el("span.ballot-next-label"), el("i", { "aria-hidden": "true" })]);
  const skip = el("button.ballot-skip", { type: "button", "aria-label": "演出をスキップ" }, [el("i", { "aria-hidden": "true" }), "SKIP"]);
  const actions = el("footer.ballot-actions", [skip, step]);
  dialog.append(scene, actions);
  const venue = regulars ? regulars.venue : bgUrl(TOURNAMENT_VENUE_BG[chapter]);
  if (venue) dialog.style.setProperty("--venue", `url("${new URL(venue, document.baseURI).href}")`);
  // 第1〜4章の会場は縦長の絵。高さで合わせると左右が空くので、幅いっぱいに敷く。
  if (!regulars && chapter <= 4) dialog.style.setProperty("--venue-size", "100% auto");
  host.append(dialog);
  // 一台勝負の専用演出。投票の進行と早送りはこの中継だけで管理する。
  const broadcast = regulars?.broadcast?.({ dialog, stage, comment });

  function paintScore(lane) {
    lane.number.textContent = String(lane.score);
    lane.node.setAttribute("aria-label", regulars ? `${nameOf(lane.id)} ${lane.score}票`
      : `${nameOf(lane.id)} ${lane.score}点 ${lane.node.dataset.rank}位`);
  }
  function setStep(text) { step.querySelector(".ballot-next-label").textContent = text; }

  let index = 0, phase = "", voteTimer, commentTimer, resolve;
  let ballotBox, boxTimer;
  const canShowBox = () => index === 0 && chapter === 1 && !regulars && motion && motionOK();

  function releaseBox() {
    if (!ballotBox) return;
    clearTimeout(boxTimer);
    const film = ballotBox.querySelector("video");
    if (film) {
      film.pause();
      if (!ballotBox.isConnected || film.readyState < 2) {
        film.removeAttribute("src");
        film.load();
      }
    }
    ballotBox.remove();
    ballotBox = null;
  }

  const flights = new Set();
  const done = new Promise(r => { resolve = r; });
  const observer = new MutationObserver(() => { if (!dialog.isConnected) finish(false); });
  observer.observe(document.body, { subtree: true, childList: true });
  const ownerCheck = regulars && setInterval(() => { if (!regulars.isCurrent()) finish(false); }, 120);
  function finish(completed = true) {
    if (phase === "done") return;
    phase = "done";
    releaseBox();
    observer.disconnect();
    if (ownerCheck) clearInterval(ownerCheck);
    clearTimeout(voteTimer);
    clearTimeout(commentTimer);
    for (const flight of flights) flight.cancel();
    if (dialog.open) dialog.close();
    dialog.remove();
    host.dataset.ceremony = "done";
    resolve(regulars ? completed && regulars.isCurrent() : undefined);
  }

  // ---- 持ち点のゲージ（下から積む10目盛り）
  function fillPurse(judge, left) {
    tank.style.setProperty("--c", colorOf(judge));
    tank.replaceChildren(...Array.from({ length: budget }, (_, i) => el(`i.ballot-cell${i < left ? ".available" : ""}`)));
    purse.dataset.left = String(left);
  }
  /** 上から n 目盛りを消す（光の粒が飛び立つ元の矩形を返す）。 */
  function takeFromPurse(n) {
    const available = [...tank.querySelectorAll(".available")];
    return available.slice(available.length - n).reverse().map(node => {
      const rect = node.getBoundingClientRect();
      node.classList.remove("available");
      node.classList.add("cast");
      return rect;
    });
  }

  // ---- 光の粒が飛ぶ（持ち点のゲージの目盛り → 出場者のゲージの先端）
  function flyOrb(from, to, color, delay) {
    const token = el("i.ballot-orb", { style: { "--c": color } });
    // 票を置く座標系に戻す。水煙VSでは画面幅に応じて開票画面全体が縮小・中央寄せされる。
    token.style.left = token.style.top = "0px";
    dialog.append(token);
    const origin = token.getBoundingClientRect();
    const size = origin.width || 14;
    const ratio = parseFloat(getComputedStyle(dialog).scale) || 1;
    const x0 = from.left + from.width / 2 - size / 2, y0 = from.top + from.height / 2 - size / 2;
    token.style.left = `${(x0 - origin.left) / ratio}px`;
    token.style.top = `${(y0 - origin.top) / ratio}px`;
    const dx = (to.left + to.width / 2 - from.left - from.width / 2) / ratio;
    const dy = (to.top + to.height / 2 - from.top - from.height / 2) / ratio;
    const lift = Math.min(0, dy) - (dialog.classList.contains("sv-ballots") ? 30 : 46);
    const animation = token.animate([
      { transform: "translate(0, 0) scale(.6)", opacity: 0, easing: "cubic-bezier(.25,.7,.4,1)" },
      { transform: "translate(0, 0) scale(1.2)", opacity: 1, offset: .12 },
      { transform: `translate(${dx * .45}px, ${lift}px) scale(1)`, offset: .45, easing: "cubic-bezier(.55,0,.85,.55)" },
      { transform: `translate(${dx}px, ${dy}px) scale(.55)`, opacity: 1 },
    ], { duration: 560, delay, fill: "both" });
    const landed = animation.finished.then(() => true, () => false).finally(() => { token.remove(); flights.delete(flight); });
    const flight = Object.assign(landed, { cancel() { animation.cancel(); token.remove(); } });
    flights.add(flight);
    return flight;
  }
  /** ゲージで n 点目の先端の位置（CSS の .ballot-seg と同じく、満点 --scale で端に届く）。 */
  function slotOf(lane, n) {
    const track = lane.gauge.getBoundingClientRect(), size = track.height;
    const x = track.left + track.width * Math.min(1, (n + 1) / scale);
    return { left: x - size, top: track.top, width: size, height: size };
  }
  function land(lane, color) {
    if (!lane.seg) lane.gauge.append(lane.seg = gaugeSegment(color));
    lane.seg.style.setProperty("--n", String(Number(lane.seg.style.getPropertyValue("--n")) + 1));
    lane.score += 1;
    paintScore(lane);
    if (!motion) return;
    lane.number.animate([{ transform: "scale(1.35)", color: "#fff" }, { transform: "scale(1)" }], { duration: 320, easing: "ease-out" });
    lane.node.style.setProperty("--hit-c", color);
    lane.node.classList.remove("hit");
    void lane.node.offsetWidth; // 続けて届いた時も光り直す
    lane.node.classList.add("hit");
  }
  function popPlus(lane, points, color, delay) {
    if (!motion || regulars) return; // 一票ずつの常連席では、光の粒と数字だけを出す。
    const plus = el("b.ballot-plus", { text: `+${points}`, style: { "--c": color, animationDelay: `${delay}ms` } });
    lane.node.append(plus);
    setTimeout(() => plus.remove(), delay + 1300);
  }

  function reorder() {
    if (regulars) {
      const contestants = [...lanes.values()];
      for (const lane of contestants) lane.node.dataset.rank = String(1 + contestants.filter(other => other.score > lane.score).length);
      return false; // 左右はVSの向きのまま、票の数で読む。
    }
    const entries = [...lanes.values()];
    const oldAt = new Map(entries.map(lane => { const r = lane.node.getBoundingClientRect(); return [lane.id, [r.left, r.top]]; }));
    const order = index === gifts.length - 1 ? rankAfter : [...entries]
      .sort((a, b) => b.score - a.score || tieBreak(a.id, b.id))
      .map(({ id, score }, i) => ({ id, rank: chapter === 1 ? 1 + entries.filter(rival => rival.score > score).length : i + 1 }));
    for (const { id, rank } of order) {
      const lane = lanes.get(id);
      lane.node.dataset.rank = String(rank);
      paintScore(lane);
      list.append(lane.node);
    }
    if (!motion) return false;
    let moved = false;
    for (const lane of entries) {
      const now = lane.node.getBoundingClientRect(), [x, y] = oldAt.get(lane.id);
      const dx = x - now.left, dy = y - now.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      moved = true;
      lane.node.animate([{ transform: `translate(${dx}px, ${dy}px)`, zIndex: 2 }, { transform: "none", zIndex: 2 }], { duration: 600, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
    if (moved) SE.whoosh?.();
    return moved;
  }

  /** 一言の後に押す札。票が飛んでいる間も同じ文字を薄く出し、押すと早送りになる。 */
  function nextLabel() {
    if (index < gifts.length - 1) return { text: `次の${noun}へ`, kind: "next" };
    if (broadcast) return { text: "開票結果へ", kind: "last" };
    if (regulars) return { text: "結果へ", kind: "last" };
    return { text: chapter === 1 && round === finalRound ? "最後の1点へ" : "集計へ", kind: "last" };
  }
  function showComment() {
    clearTimeout(commentTimer);
    if (phase === "done") return;
    phase = "comment";
    broadcast?.reveal(index);
    comment.classList.remove("pending");
    const { text, kind } = nextLabel();
    setStep(text);
    step.dataset.kind = kind;
    if (regulars?.autoAdvanceMs) commentTimer = setTimeout(advance, regulars.autoAdvanceMs);
  }

  async function showVotes() {
    clearTimeout(voteTimer);
    if (phase !== "portrait") return;
    phase = "vote";
    const seat = index;
    const { judge, to } = gifts[index];
    const color = colorOf(judge);
    const spent = to.reduce((sum, gift) => sum + gift.points, 0);
    const from = takeFromPurse(spent);
    if (spent && canShowBox()) {
      // 顔の表示中に設定が変わった場合も、開票時の設定を優先する。
      ballotBox ??= renderObject("vote", "", { autoplay: false });
      stage.append(ballotBox);
      const film = ballotBox.querySelector("video");
      film?.play().catch(() => film.remove());
      boxTimer = setTimeout(releaseBox, 1350);
    } else if (index === 0) {
      releaseBox();
    }
    purse.dataset.left = String(remainingOf(judge) - spent);
    purse.querySelector(".ballot-hold").hidden = spent > 0 || remainingOf(judge) === 0;
    let k = 0;
    const landings = [];
    for (const gift of to) {
      const lane = lanes.get(gift.id);
      if (!lane) continue;
      popPlus(lane, gift.points, color, motion ? k * 90 + 420 : 0);
      const first = lane.score;
      for (let n = 0; n < gift.points; n++) {
        if (!motion) { land(lane, color); continue; }
        // 同じ札に続けて届く粒は、ゲージの一つ先の目盛りへ。
        const flight = flyOrb(from[k] || from[from.length - 1] || tank.getBoundingClientRect(), slotOf(lane, first + n), color, k * 90);
        landings.push(flight.then(arrived => {
          if (!arrived || phase !== "vote") return;
          land(lane, color);
          SE.money?.();
        }));
        k += 1;
      }
    }
    if (spent) SE.stamp?.();
    await Promise.all(landings);
    if (phase !== "vote" || seat !== index) return;
    const moved = spent || index === gifts.length - 1 ? reorder() : false;
    commentTimer = setTimeout(showComment, motion ? (moved ? 520 : 260) : 0);
  }

  function present() {
    const { judge, to } = gifts[index];
    phase = "portrait";
    broadcast?.present();
    dialog.style.setProperty("--ink-accent", colorOf(judge));
    dialog.dataset.judge = judge;
    progress.setAttribute("aria-label", `${noun} ${index + 1}人目、全${gifts.length}人`);
    [...progress.children].forEach((node, i) => {
      node.classList.toggle("lit", i < index);
      if (i === index) node.setAttribute("aria-current", "step");
      else node.removeAttribute("aria-current");
    });
    const portrait = bustOf(judge, { cls: ".ballot-bust", closeup: true, zoom: 2.1, headTop: 0.035, name: nameOf(judge) });
    hero.replaceChildren(portrait);
    // 先頭の審査員の立ち絵と並行して読み込み、再生は開票まで待つ。
    if (canShowBox() && to.some(gift => gift.points > 0)) {
      ballotBox = renderObject("vote", "", { autoplay: false });
    }
    role.textContent = regulars ? regulars.preferences[judge] : judge === "sensu" ? "審査員長" : judge === "samechan" ? "ゲスト審査員" : "審査員";
    speaker.textContent = regulars ? regulars.names[judge] : nameOf(judge);
    fillPurse(judge, remainingOf(judge));
    purse.querySelector(".ballot-hold").hidden = true;
    for (const lane of lanes.values()) {
      lane.seg = null;
      lane.node.classList.remove("hit");
    }
    comment.classList.add("pending");
    // 吸い感と味の好みを先に話す。それ以外では本人の感想、ミックスの印象、工程、配合、最終回の制作ランクを分担する。
    if (regulars) line.textContent = regulars.comments[judge];
    else {
      const liking = ballotLikingComment(judge, round, craft, to, finalOnly);
      const tasting = ballotTastingComment(judge, round, craft, finalOnly);
      const impression = mixImpressionComment(judge, round, craft);
      const temperature = index === processSeat ? ballotTemperatureComment(judge, round, craft) : null;
      const rank = index === rankSeat ? ballotRankComment(judge, grade) : null;
      const talksAboutLeaves = gifts.length === 1 || index !== processSeat || round === finalRound;
      if (!to.length && judge === "sensu" && round === 1) line.textContent = "……準備だけでは 票は入れん";
      else {
        const phrase = liking || tasting || impression || temperature || rank || (talksAboutLeaves && ballotFlavorComment(judge, craft?.mix, requiredFlavor)) || commentFor(judge, round, craft);
        line.textContent = phrase;
      }
    }
    setStep(nextLabel().text);
    step.dataset.kind = "vote";
    // 通常は顔が出てから開票。水煙VSの自動進行だけは、画像が届かなくても次の票へ移る。
    const ready = portrait.querySelector("img")?.decode().catch(() => {}) || Promise.resolve();
    if (regulars?.autoAdvanceMs) voteTimer = setTimeout(showVotes, regulars.autoAdvanceMs);
    ready.then(() => {
      if (!scene.contains(portrait) || phase !== "portrait") return;
      clearTimeout(voteTimer);
      voteTimer = setTimeout(showVotes, still ? 0 : 760);
    });
  }
  function hurry() {
    // 飛んでいる途中の光の粒は、その場で着いたことにする。
    for (const flight of [...flights]) flight.cancel();
  }
  function advance() {
    clearTimeout(commentTimer);
    if (phase === "portrait") { showVotes(); return; }
    if (phase === "vote") { hurry(); settleVotes(); return; }
    if (phase === "verdict") { finish(); return; }
    if (phase !== "comment") return;
    if (++index < gifts.length) { present(); return; }
    if (!broadcast) { finish(); return; }
    phase = "verdict";
    const { label, duration } = broadcast.verdict();
    setStep(label);
    commentTimer = setTimeout(finish, duration);
  }
  /** 早送り: この審査員の票を全部入れた状態にそろえて、一言を出す。 */
  function settleVotes() {
    if (phase !== "vote") return;
    const { judge, to } = gifts[index];
    const color = colorOf(judge);
    const expected = new Map(to.map(gift => [gift.id, initialAfter(gift.id)]));
    for (const [id, total] of expected) {
      const lane = lanes.get(id);
      while (lane && lane.score < total) land(lane, color);
    }
    phase = "settled";
    const spent = to.reduce((sum, gift) => sum + gift.points, 0);
    if (spent || index === gifts.length - 1) reorder();
    showComment();
  }
  /** この審査員までの票を入れた後の得点。 */
  function initialAfter(id) {
    return initialScore(id) + gifts.slice(0, index + 1).reduce((sum, { to }) => sum + (to.find(gift => gift.id === id)?.points || 0), 0);
  }
  dialog.addEventListener("click", e => e.stopPropagation());
  dialog.addEventListener("keydown", e => e.stopPropagation());
  dialog.addEventListener("pointerdown", e => e.stopPropagation());
  dialog.addEventListener("cancel", e => { e.preventDefault(); finish(); });
  skip.addEventListener("click", () => finish());
  step.addEventListener("click", advance);
  host.dataset.ceremony = "running";
  present();
  dialog.showModal();
  step.focus({ preventScroll: true });
  return { moved: true, closeup: true, done, skip: finish };
}
