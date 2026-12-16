// 一台勝負の戦績。周回内の通算と最後の一台だけを残す。判定中の一時データや画像は保存しない。
import { LESSONS } from "../core/growth-board-data.js";
import { growthEnabled, MAX_LEVEL, totalExpFor } from "../core/growth.js";
import { BATTLE_ROSTER } from "../core/battle-roster.js";
import { battleBeatenThisChapter } from "./battle-trial.js";

export function rivalRecord(s, who) {
  const entry = s?.flags?._battle_records?.[who];
  // 初版の勝利フラグしかない保存にも対応。
  const wins = entry?.wins ?? (s?.flags?._battle_wins?.[who] ? 1 : 0);
  const losses = entry?.losses || 0;
  return { wins, losses, last: entry?.last, played: wins + losses > 0 };
}

export function rivalReward(s, who) {
  const first = !rivalRecord(s, who).wins;
  const growth = growthEnabled();
  const capped = (s.growth?.xp || 0) >= totalExpFor(MAX_LEVEL);
  const lesson = first && growth && LESSONS.find(node => node.rival && node.who === who);
  return {
    first, lesson: lesson?.name || "",
    base: growth && !capped ? (s.chapter >= 5 && !first ? 10 : 50) : 0,
  };
}

export function recordRivalResult(s, who, match, mix) {
  if (!s || !BATTLE_ROSTER.includes(who) || !["win", "lose"].includes(match?.result)
    || battleBeatenThisChapter(s, who)) return null;
  const before = rivalRecord(s, who);
  const won = match.result === "win";
  const flags = s.flags ||= {};
  if (won) {
    (flags._battle_wins ||= {})[who] = true;
    if (s.chapter < 5) (flags._battle_chapter_wins ||= {})[who] = s.chapter;
  }
  const last = {
    chapter: s.chapter, day: s.day, mine: match.mine, rival: match.rival, failed: match.failed,
    mix: Object.fromEntries(Object.entries(mix || {}).filter(([, grams]) => grams > 0)),
  };
  (flags._battle_records ||= {})[who] = {
    wins: before.wins + Number(won), losses: before.losses + Number(!won), last,
  };
  return before;
}
