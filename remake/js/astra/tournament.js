// 第1章の大会中継。開票のたびには投票し直さず、各工程で確定した記録を読む。
import { el } from "../core/util.js";
import { arena, countUp, names, portrait, img, face, button, link, shine, showArt } from "./arena.js";

const marks = ["準備", "提供", "調整 1", "調整 2"];
const judgeNames = ["上園", "博士", "千須"];
const title = extra => el("header.ac-title", [
  img(showArt("crown.svg")), el("span", "SMOKE CROWN CUP"), extra,
]);
const token = () => img(showArt("vote-token.webp"));
const lights = () => el("div.ac-lights", { "aria-hidden": "true" }, [el("i"), el("i")]);
function ticker(score) {
  // 目盛りも数値も同じ評価点を使う。票数と混同しないように審査員の横に置く。
  const rate = Math.min(100, Math.max(0, score));
  return el("div.ac-ticks", { "aria-hidden": "true", style: { "--pct": rate + "%" } }, [el("i")]);
}
function confetti() {
  return el("div.ac-streamers", { "aria-hidden": "true" }, Array.from({ length: 22 }, (_, i) =>
    el("i", { style: { left: ((i * 41) % 101) + "%", "--drift": (i % 2 ? 1 : -1) * ((i % 5) * 2 + 6) + "cqw",
      animationDelay: (i % 8) * .14 + "s", animationDuration: (2.3 + (i % 4) * .48) + "s" } })));
}
const focusArt = id => portrait(id, { uezono: "smile", sensu: "serious" }[id]);
const role = id => el("span.ac-id", { dataset: { player: id } }, [face(id), names[id]]);
const plus = n => n ? "+" + n : "―";

// 開始前にだけ出す見本の表紙。通常プレイでは吸い出しからそのまま得票を見せる。
function invitation(stage, cs, begin) {
  stage.show("cover",
    el("div.ac-cover", [img("img/cgs/portrait/cg_ch1_tournament_battle.webp"), shine()]),
    title(el("em", "見本の一台")),
    el("div.ac-entry", [
      img(showArt("crown.svg")),
      el("h1", "審査、開幕。"),
      el("p", ["審査員は一人10点。", el("br"), "4度の投票で、今夜の一台が決まる。"]),
      el("div.ac-ticket", [face("hajime"), "はじめ", el("i", "総合 " + cs.total.toFixed(1)), el("b", cs.rank)]),
      button("見本の審査を見る", begin),
      link("自分の一台で出場する", "?mode=cup", "ac-sub"),
    ]));
}

function scoreSheet(judge, round) {
  const { id, breakdown, scores, points, remaining, spent, drawBonus } = judge;
  const total = breakdown.reduce((sum, item) => sum + item.weight, 0);
  const sheet = el("dialog.ac-detail", { "aria-label": names[id] + "の採点表" }, [
    el("header", [face(id), el("div", [el("small", round.label + "の採点表"), el("strong", names[id])]), token(), el("b", "残り" + remaining + "点")]),
    el("section", [
      el("h3", [el("span", "はじめの評価"), el("b", scores.hajime.toFixed(1))]),
      ...breakdown.map(item => el("div.ac-metric", [
        item.label, el("small", "比重 " + Math.round(item.weight / total * 100) + "％"),
        el("i", { style: { "--bar": item.score + "%" } }), el("b", String(Math.round(item.score))),
      ])),
      drawBonus && el("small", "吸い心地の相性 " + (drawBonus > 0 ? "+" : "") + drawBonus) || null,
    ]),
    el("section", [
      el("h3", "今回の配点　" + spent + "点"),
      ...Object.keys(points).sort((a, b) => scores[b] - scores[a]).map(player =>
        el("div.ac-metric", [role(player), el("small", "評価 " + scores[player].toFixed(1)), el("b", plus(points[player]))])),
    ]),
    el("p", judge.deduction),
    button("審査に戻る", () => sheet.close(), "ac-close"),
  ]);
  sheet.addEventListener("click", event => {
    if (event.target === sheet && event.clientY < sheet.getBoundingClientRect().top) sheet.close();
  });
  sheet.addEventListener("close", () => sheet.remove(), { once: true });
  document.querySelector(".ac-stage").append(sheet);
  sheet.showModal();
}

function leaderboard(round) {
  const peak = Math.max(5, round.rows[0].points);
  const list = el("section.ac-live", [
    el("header", [el("b", "暫定順位"), el("span", round.round === 1 ? "全員の初期点 1点" : "はじめ　" + round.rank + "位"), el("span", "今回　　累計")]),
  ]);
  for (const [i, row] of round.rows.entries()) {
    const prev = round.before.findIndex(item => item.id === row.id);
    const bar = el("i", { style: { "--fill": (row.points / peak) * 100 + "%", "--start": round.before[prev].points / row.points } });
    const count = el("strong", String(row.points));
    const entry = el("div.ac-standing", { dataset: { player: row.id }, style: { "--shift": (prev - i) * 100 + "%" } }, [
      el("em", String(row.rank)), role(row.id), el("span.ac-track", [bar]), el("b", { class: row.delta ? "ac-earned" : "" }, plus(row.delta)), count,
    ]);
    list.append(entry);
  }
  return list;
}

function ballot(stage, match, index, next, back) {
  const round = match.rounds[index];
  const focus = el("section.ac-focus");
  const tabs = el("nav.ac-jury", { "aria-label": "審査員の講評" });
  function choose(i) {
    const j = round.judges[i];
    stage.sound.judge(i);
    tabs.querySelectorAll("button").forEach((b, k) => b.setAttribute("aria-pressed", String(i === k)));
    const label = el("b", j.scores.hajime.toFixed(1));
    focus.replaceChildren(
      lights(), focusArt(j.id), shine(),
      el("div.ac-rating", [
        el("small", "はじめの評価"), label, ticker(j.scores.hajime),
        button(["採点表", el("span", "＋")], () => scoreSheet(j, round), "ac-open"),
      ]),
      el("div.ac-quote", { "aria-live": "polite" }, [
        el("h2", [names[j.id], el("small", j.axis + "の審査")]),
        el("p", j.line),
      ]));
    countUp(stage, label, j.scores.hajime, 0, 1);
  }
  round.judges.forEach((j, i) => tabs.append(button([
    face(j.id), el("span", [judgeNames[i], el("small", j.spent ? "あなたに " + j.points.hajime + "点" : "保留")]),
  ], () => choose(i), "ac-judge")));
  const label = ["提供の審査へ", "1回目の調整へ", "2回目の調整へ", "最後の1点へ"][index];
  stage.show("scoring",
    title(el("em", "第" + (index + 1) + "審査")),
    el("nav.ac-steps", { "aria-label": "審査の進行" }, marks.map((text, i) =>
      el("span", { "aria-current": index === i ? "step" : null, class: i < index ? "past" : "" }, text))),
    focus, tabs, leaderboard(round),
    el("footer.ac-actions", [back, button(label, next)]));
  choose([1, 0, 2, 2][index]);
  round.rows.forEach((row, i) => {
    if (row.delta > 0) {
      const count = stage.root.querySelectorAll(".ac-standing strong")[i];
      countUp(stage, count, row.points, row.points - row.delta);
      stage.after(200 + 105 * i, () => stage.sound.vote(row.delta, row.id === "hajime"));
    }
  });
}

// 千須の最後の1点も結果に保存された選手へ。順位は同点判定を含む本編のもの。
function lastPoint(stage, match, next) {
  const id = match.result.lastPoint;
  const before = match.rounds[3].rows.find(row => row.id === id);
  const after = match.result.rows.find(row => row.id === id);
  stage.show("last",
    title(el("em", "最終審査")),
    el("div.ac-last", [lights(), portrait("sensu", "serious"), shine(),
      el("div.ac-final-label", [el("small", "審査員長　千須"), el("h1", "最後の1点")]),
      el("div.ac-coin", [token()]),
      el("div.ac-recipient", [face(id), el("h2", names[id]), el("b", [String(before.points), el("span", " → "), el("strong", after.points + "点")])]),
    ]), el("footer.ac-actions", [button("結果発表へ", next)]));
  stage.sound.spotlight(2);
  stage.sound.roll(1);
  stage.after(1100, () => stage.sound.score(3));
}

function finalBoard(result, match) {
  const grid = el("div.ac-grid");
  const tabs = el("nav.ac-tabs", { "aria-label": "得点の内訳" });
  function selection(byRound) {
    tabs.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === +byRound)));
    const labels = byRound ? ["準備", "提供", "調整1", "調整2"] : judgeNames;
    const head = el("div.ac-log", [el("span", "最終順位"), ...labels.map(t => el("span", t)), el("span", "合計")]);
    grid.dataset.rounds = String(byRound);
    grid.replaceChildren(head, ...result.rows.map(row => {
      const entries = byRound ? match.rounds.map((r, i) => r.rows.find(p => p.id === row.id).delta +
        Number(i === 3 && result.lastPoint === row.id)) : ["uezono", "dr_charcoal", "sensu"].map(id => row.votes[id]);
      return el("div.ac-log", { dataset: { player: row.id } }, [
        el("div", [el("em", String(row.rank)), role(row.id)]), ...entries.map(n => el("span", String(n))), el("b", String(row.points)),
      ]);
    }));
  }
  tabs.append(button("審査員別", () => selection(false), "ac-tab"), button("工程別", () => selection(true), "ac-tab"));
  selection(false);
  return el("section.ac-record", [tabs, grid, el("small", "合計は初期点1点を含む。最後の1点は調整2に加算。")]);
}

function champion(stage, match, review, replay) {
  const result = match.result;
  const winner = result.rows[0].id;
  stage.show("champion",
    title(el("em", "結果発表")),
    el("section.ac-award", [
      lights(), el("div.ac-rays"), winner === "hajime" ? el("div.ac-thanks", [img("img/ui/conversation_cutin/hajime_grateful.webp", names[winner])]) : portrait(winner, "smile"),
      shine(), confetti(), el("div.ac-award-title", [img(showArt("champion-seal.webp")), el("h1", "優勝"), el("strong", names[winner])]),
      el("div.ac-band", [face("hajime"), "あなたの順位", el("b", result.rank + "位"), el("span", result.rows.find(r => r.id === "hajime").points + "点")]),
    ]),
    finalBoard(result, match),
    el("p.ac-reason", result.reason),
    el("footer.ac-actions", [button("再生", replay, "ac-back"), button("一台の評価を見る", review, "ac-next.ac-review")]));
  stage.sound.result(result.rank);
}

// 通しの大会は調整の前に一旦会場を離れる。録画を見返す場合は4組を同じ順に再生する。
export function presentCup(match, cs, { from = 0, sample = false, live = false } = {}) {
  const stage = arena("cup");
  const end = match.rounds.length - 1;
  return new Promise(resolve => {
    function finish() {
      if (end < 3) stage.sound.leave();
      stage.close();
      resolve();
    }
    function play(i) {
      const next = () => i < end ? play(i + 1) : end < 3 ? finish() : lastPoint(stage, match, () =>
        champion(stage, match, finish, () => { stage.sound.start(); play(0); }));
      const back = i > 0 ? button("戻る", () => play(i - 1), "ac-back") : null;
      ballot(stage, match, i, next, back);
      if (!live || i < from) {
        const action = stage.root.querySelector(".ac-next");
        if (i < 3) action.textContent = ["提供の審査へ", "1回目の調整を審査", "2回目の調整を審査"][i];
      }
    }
    const begin = () => { stage.sound.start(); play(from); };
    if (sample) invitation(stage, cs, begin);
    else begin();
  });
}
