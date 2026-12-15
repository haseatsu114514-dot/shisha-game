// 確定済みの最終票を開ける。最後の席の今回分は、ルーレットの後の順位表だけで公開する。
import { el } from "../core/util.js";
import { faceIconUrl } from "../core/data.js";
import { showScreen } from "../core/ui.js";
import { tournamentStandings } from "../chapters/tournament-standings.js";
import { contestScale, contestStack, judgeLegend, judgePanel } from "./tournament-graphics.js";
import { contestCeremony, holdOrTap, showMode, tournamentStylesReady, votesBeforeRound } from "./tournament-show.js";
import { showVoteRoulette } from "./vote-roulette.js";

function avatar(id, cls = "") {
  const src = faceIconUrl(id);
  return el(`span.ch2-contest-avatar${cls}`, src ? [el("img", { src, alt: "" })] : []);
}

export async function revealTournamentVotes({ chapter, event, contestants, judges, votes, before, last, base = {},
  rows, craft, finalOnly = false,
  nameOf, isCurrent }) {
  const styles = tournamentStylesReady();
  if (styles) await styles;
  if (!isCurrent()) return false;
  const opening = before || votesBeforeRound(votes, last, judges, contestants);
  let host;
  try {
    if (opening && showMode() !== "off") {
      const sealedJudge = judges.at(-1);
      const partial = { ...votes, [sealedJudge]: opening[sealedJudge] };
      const tie = (a, b) => contestants.indexOf(a) - contestants.indexOf(b);
      // 開票中の同点は同順位。出来栄えによる決着もルーレットまで伏せる。
      const provisional = tournamentStandings({ votes: partial, baseVotes: base }, contestants, judges, tie);
      for (const row of provisional) {
        row.rank = provisional.findIndex(other => other.points === row.points) + 1;
      }
      const entries = provisional.map(({ id, points, rank }) => el(`li.ch2-contest-rival${id === "hajime" ? ".me" : ""}`,
        { dataset: { contestant: id, rank: String(rank) } }, [
          el("b.rank-medal", { text: String(rank) }), avatar(id), el("span", { text: nameOf(id) }),
          contestStack(partial, id, judges, base || {}), el("strong", [String(points), el("small", { text: "pt" })]),
        ]));
      host = el("section.ch2-contest", { tabindex: "-1", dataset: { test: "sealed-ballot", sealedJudge } }, [
        el("header.ch2-contest-header", [el("h1", { text: "最終審査" }), el("p", { text: event })]),
        el("p.ch2-contest-description", { text: `${nameOf(sealedJudge)}の票は、結果発表で公開します。` }),
        el("section.ch2-contest-board", { style: contestScale(provisional, judges) }, [
          judgeLegend(judges, nameOf), el("ol.ch2-contest-ranking", entries),
        ]),
        judgePanel(partial, judges.slice(0, -1), { name: nameOf, face: id => avatar(id, ".judge-face"), cls: ".ch2-contest-judges" }),
      ]);
      showScreen("tournament-ballot", host);
      const ceremony = contestCeremony({
        root: host, judges, contestants, votes: partial, before: opening, base: base || {}, rows: provisional, tie,
        ballot: { chapter, round: 4, event, craft, finalOnly, sealedJudge },
        sting: { eyebrow: event, title: "FINAL VOTE", sub: "最終審査の開票" },
      });
      if (ceremony.moved) await ceremony.done;
      else {
        host.focus({ preventScroll: true });
        await holdOrTap(host, 1700);
      }
      if (!host.isConnected || !isCurrent()) return false;
    }
    const winners = rows.filter(row => row.rank === 1).map(row => row.id);
    return await showVoteRoulette({ contestants, winners, names: Object.fromEntries(contestants.map(id => [id, nameOf(id)])),
      title: event, isCurrent: () => (!host || host.isConnected) && isCurrent() });
  } finally {
    host?.remove();
  }
}
