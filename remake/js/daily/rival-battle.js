// 地図の一台勝負。章・日・行動枠は進めず、結果を確定してから開票する。
import { state, save } from "../core/state.js";
import { realName } from "../core/data.js";
import { gainExp } from "../core/growth.js";
import { computeShisha } from "../craft/score.js";
import { battleBeatenThisChapter, battleIntroduced } from "./battle-trial.js";
import { tasteDistant } from "./taste-distant.js";
import { rivalPlan, judgeRivalBattle } from "./rival-judging.js";
import { rivalIntroLines, rivalBattleResultLines } from "./rival-lines.js";
import { recordRivalResult, rivalReward, rivalRecord } from "./rival-record.js";

export async function runRivalBattle(who, { isCurrent = null, bg = null } = {}) {
  const owner = state;
  if (!owner || !battleIntroduced(owner) || tasteDistant(owner) || battleBeatenThisChapter(owner, who)) return null;
  const plan = rivalPlan(who, owner);
  if (!plan) return null;
  const { chapter, day, slot } = owner;
  const current = () => state === owner && owner.chapter === chapter && owner.day === day && owner.slot === slot && (!isCurrent || isCurrent());
  const [{ playDuel }, { play }, { runFullPractice }, { showRivalResult }] = await Promise.all([
    import("../chapters/battle-versus.js"), import("../vn/engine.js"),
    import("../craft/practice.js"), import("./rival-screen.js"),
  ]);
  if (!current()) return null;
  const scene = async (id, lines) => {
    const result = await play({ dialogue_id: id + "_" + who, lines, branches: {} }, { bg });
    return current() && !result?.cancelled;
  };
  // 地元・柚ヶ谷では来店時に、ほかの相手とは最初の申込を確定した時に約束する。
  if (!owner.flags._battle_promises?.[who]) {
    const lines = rivalIntroLines(who, owner);
    if (!lines.length || !await scene("rival_battle_invite", lines)) return null;
    (owner.flags._battle_promises ||= {})[who] = true;
    save();
  }
  const name = who === "dr_charcoal" ? "博士の記録" : realName(who);
  await playDuel(who, current, { rematch: rivalRecord(owner, who).played });
  if (!current()) return null;
  let cs;
  try {
    cs = await runFullPractice({
      kind: "rival_battle", orderId: "rival_" + who, isCurrent: current,
      note: name + "との一台勝負", rival: { who, plan, bg },
    });
  } catch (error) {
    if (error?.name === "AbortError") return null;
    throw error;
  }
  if (!current() || !cs || cs.cancelled) return null;
  const match = judgeRivalBattle(cs, cs.failed ? null : computeShisha(cs), who, owner, plan);
  const reward = rivalReward(owner, who);
  const before = recordRivalResult(owner, who, match, cs.mix);
  if (!before) return null;
  const won = match.result === "win";
  const earned = won ? gainExp(reward.base, { key: "rival_battle", tag: "一台勝負" }) : 0;
  save();
  if (!current()) return match;
  await showRivalResult(owner, who, cs, match, { earned, lesson: won && reward.lesson }, current);
  if (current()) {
    const lines = rivalBattleResultLines(who, match.result, owner, {
      failed: match.failed, repeat: won ? before.wins > 0 : before.losses > 0,
    });
    await scene("rival_battle_result", lines);
  }
  return match;
}
