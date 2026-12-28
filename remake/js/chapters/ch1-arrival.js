import { DB } from "../core/data.js";
import { play, dialogueSequence } from "../vn/engine.js";
import { maybeShuraba } from "../daily/romance.js";

/** 受付・会場到着 → 控室前の鉢合わせ → 控室。台本IDと既読の行位置は維持する。 */
export async function playTournamentArrival() {
  const id = "ch1_tournament_arrival";
  const arrival = DB.dialogues[id];
  // 旧台本の句点と現在の空白のどちらでも、控室に入る地の文の直前で区切る。
  const roomAt = arrival.lines.findIndex(line => !line.speaker && /^出場者控室に入る[ 。]/u.test(line.text ?? ""));
  if (roomAt < 0) throw new Error("Chapter 1 arrival: waiting-room entry is missing");
  await dialogueSequence(async () => {
    // 会場の画像を待つ実時間を確保し、倍速でも直前の店舗背景のまま始まるのを防ぐ。
    await play(id, { toLine: roomAt, unscaledBgWait: true });
    await maybeShuraba();
    await play(id, { fromLine: roomAt, unscaledBgWait: true });
  });
}
