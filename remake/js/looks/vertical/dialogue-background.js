// 会話の背景の切り抜き方。会話（talk.js）と場面をつなぐ覆い（cover.js）で同じ物を使う。
// 覆いはタイトルと一緒に先に読むので、会話一式を引き込まないようここに分けてある（#6012）。
import { activeDialogueBackdrop, activeDialogueId, isActiveDialogueLine } from "../../vn/engine.js";

const TOURNAMENT_STAGE_OPENERS = new Set([
  "ch1_tournament_match",
  "ch1_tournament_served",
  "tournament_craft_1_serve",
  "ch1_tournament_r3_end",
  "remake_round4_end",
  "ch2_tournament_entrance",
]);

export function dialogueBackgroundOptions() {
  const dialogueId = activeDialogueId();
  // 会場へ入った所（第2章）と、蒸らし・提供・二回の調整の直後は、場面を開く行で立ち絵を外し、舞台の四台を見せる。
  const wideTournamentStage = TOURNAMENT_STAGE_OPENERS.has(dialogueId) && isActiveDialogueLine(0);
  // スタンプカードをもらう帰り際には、カウンターに空の器が残る。
  const finishedMeal = dialogueId === "lover_hiyori_lv2" && (isActiveDialogueLine(13) || isActiveDialogueLine(14));
  return { dialogueId, wideTournamentStage, finishedMeal, ...activeDialogueBackdrop() };
}
