import { careRounds } from "../craft/tournament-format.js";
// 世界大会の途中順位（#2031）。第2・3章の「いま、動いた持ち点。」と同じ部品で、投票が動いた工程の後に一度だけ見せる。
// 保存には触れない（票と順位は ch4-tournament-state.js が確定済み）。
import { faceIconUrl, portraitInfo } from "../core/data.js";
import { el } from "../core/util.js";
import { state } from "../core/state.js";
import { modal } from "../core/ui.js";
import { contestStack, contestScale, judgePanel, judgeLegend } from "../craft/tournament-graphics.js";
import { tournamentResultReason } from "../craft/tournament-result-reason.js";
import { contestCeremony, tournamentStylesReady } from "../craft/tournament-show.js";
import { CH4_CONTESTANTS, chapterFourJudges, chapterFourStandings } from "./ch4-tournament-state.js";

// 開会の場面で紹介した大会名簿。店での面識・旧セーブの既読状態と切り離す。
const NAME = Object.freeze({
  hajime: "はじめ", naru: "なる", master_hookah: "王 煙楼", sheikh: "シェイク",
  sensu: "千翠", da_silva: "ダ・シルヴァ太陽", emil: "エミル", dr_charcoal: "チャコール博士",
});
export const chapterFourNameOf = id => NAME[id] || "？？？";
const NOTES = [
  "全台の提供が終わりました。まずは準備工程の得票です。",
  "提供を終えた一台。次は客席での調整。",
  "一度目の調整を終え、同じ一台をもう一度確かめる。",
];

function avatar(id) {
  const who = id;
  const src = faceIconUrl(who) || portraitInfo(who, "normal")?.src;
  return src ? el("span.ch2-contest-avatar", [el("img", { src, alt: "" })])
    : el("span.ch2-contest-avatar", { "aria-hidden": "true", text: chapterFourNameOf(id).slice(0, 2) });
}

// 審査員の札にも顔を出す（第2・3章の板と同じ。縦画面では名前の代わりに顔と持ち点の目盛りで見せる）。
const judgeFace = id => { const face = avatar(id); face.classList.add("judge-face"); return face; };

export function chapterFourStandingsView(p, { rows = chapterFourStandings(p), notes = null, test = "ch4-standings", final = false } = {}) {
  const judges = chapterFourJudges(p);
  const lead = notes || [NOTES[Math.max(0, Math.min(NOTES.length - 1, p.voted - 1))]];
  const reason = final && p.result && !p.result.failure ? tournamentResultReason(rows, { rounds: p.roundVotes, quality: p.quality, careCount: careRounds(p.craft) }) : null;
  return el("div.ch4-standings", { dataset: { test } }, [
    reason ? el("div.tournament-result-reason", { text: reason, dataset: { test: "tournament-result-reason" } }) : null,
    ...lead.map(text => el("p.ch2-contest-note", { text })),
    p.baseVotes ? el("p.ch2-contest-note", { text: "全出場者に基礎票1点" }) : null,
    el("section.ch2-contest-board", { style: contestScale(rows, judges) }, [judgeLegend(judges, chapterFourNameOf), el("ol.ch2-contest-ranking", rows.map(row =>
      el(`li.ch2-contest-rival${row.id === "hajime" ? ".me" : ""}`, { dataset: { contestant: row.id, rank: String(row.rank) } }, [
        el("b.rank-medal", { text: String(row.rank) }), avatar(row.id), el("span", { text: chapterFourNameOf(row.id) }),
        contestStack(p.votes, row.id, judges, p.baseVotes || {}),
        el("strong", [String(row.points), el("small", { text: "pt" })]),
      ])))]),
    judgePanel(p.votes, judges, { name: chapterFourNameOf, face: judgeFace, cls: ".ch2-contest-judges", craft: final ? p.craft : null }),
  ]);
}

/** 持ち点の板を載せるモーダルの面（夜紫の板。css/tournament-show.css）。 */
export const CH4_CONTEST_MODAL = "ts-contest-modal";

/**
 * 持ち点の板に、票が入る進行を付ける（TSH05）。板がモーダルに出てから呼ぶ。before＝入れる前の票（無ければ何もしない）。
 * 進行の間はモーダルのボタンを押せなくし、板を押すと早送りする。
 */
export function playChapterFourVotes(view, p, { before, rows = chapterFourStandings(p), votes = p.votes, final = false, late = [] } = {}) {
  if (!before) return { moved: false, done: Promise.resolve() };
  return contestCeremony({
    ballot: { chapter: 4, round: final ? 4 : p.voted, event: "HAZE: GRAND SMOKE", craft: p.craft, finalOnly: !!p.finalOnly },
    root: view, judges: chapterFourJudges(p), contestants: CH4_CONTESTANTS, votes, before, base: p.baseVotes || {}, rows, quality: p.quality || {},
    buttons: [...(view.closest(".modal-box")?.querySelectorAll(".modal-actions button") || [])],
    late: [...late, view.querySelector(".tournament-result-reason")],
    sting: { eyebrow: "HAZE: GRAND SMOKE", title: final ? "FINAL VOTE" : "JUDGES' VOTE", sub: final && !p.finalOnly ? "最後の票が入ります" : "審査員の票が入ります" },
  });
}

/** 投票が動いた直後の途中順位。OK で制作へ戻る。before＝この回の票を入れる前の票（票が入る進行の出発点）。 */
export async function showChapterFourStandings(p, { before = null } = {}) {
  const owner = state;
  const styles = tournamentStylesReady();
  if (styles) await styles;
  if (state !== owner) return;
  const view = chapterFourStandingsView(p);
  const closed = modal({ title: "いま、動いた持ち点。", body: view, className: CH4_CONTEST_MODAL,
    options: [{ label: p.voted === 1 ? "提供の評価へ" : "続きを作る", value: true, primary: true, test: "ch4-standings-continue" }] });
  playChapterFourVotes(view, p, { before });
  await closed;
}
