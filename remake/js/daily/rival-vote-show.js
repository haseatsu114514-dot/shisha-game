// 大会の投票中継を日常の常連席に使う。出来・投票先・勝敗は受け取るだけ。
import { bgUrl } from "../core/data.js";
import { el } from "../core/util.js";
import { showJudgeBallots } from "../craft/judge-ballot.js";
import { showMode, tournamentStylesReady } from "../craft/tournament-show.js";
import { mobUrl } from "../../previews/portrait-stage/mob-art.mjs";

export async function showRivalBallots(who, match, { bg, isCurrent, autoAdvanceMs, panel }) {
  const mode = showMode();
  if (mode === "off" || !document.documentElement.hasAttribute("data-vt") || !isCurrent()) return isCurrent();
  await tournamentStylesReady();
  if (!isCurrent()) return false;
  const { ballots } = match;
  const mapping = key => Object.fromEntries(ballots.map(vote => [vote.id, vote[key]]));
  const judges = ballots.map(vote => vote.id);
  const faces = mapping("idle");
  const portraitUrl = panel?.portrait ?? (id => mobUrl(faces[id]));
  const contestants = ["hajime", who];
  const lineup = contestants.map(id => ({ id, rank: 0 }));
  const colors = mapping("color");
  const venue = bg && bgUrl(bg);
  const host = el("div", { dataset: { test: "rival-ballot-host" } });
  document.body.append(host);
  try {
    const ceremony = showJudgeBallots({
      host, contestants, judges, rankBefore: lineup, event: "一台勝負", finalOnly: true, round: 4,
      initialScore: () => 0, remainingOf: () => 1, budget: 1, colorOf: id => colors[id], still: mode === "still",
      gifts: ballots.map(({ id, winner }) => ({ judge: id, to: winner ? [{ id: winner, points: 1 }] : [] })),
      bustOf: (id, options) => panel?.bustOf?.(id, options)
        ?? el("span.ballot-bust", [el("img", { src: portraitUrl(id), alt: "", decoding: "async" })]),
      regulars: { autoAdvanceMs, broadcast: panel?.broadcast, noun: panel?.noun, profile: panel?.profile,
        names: mapping("name"), preferences: mapping("preference"), comments: mapping("line"), portraitUrl, venue, isCurrent },
    });
    return await ceremony.done;
  } finally {
    host.remove();
  }
}
