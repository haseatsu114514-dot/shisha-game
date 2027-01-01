// キャラ解放時の挨拶文言（#6480）。対象はガチャ解放の8人だけ（初期選手は不要）。
// 文案はここへIDごとに埋めるだけでよい。
// 空のあいだはガチャ画面が「（挨拶準備中）」を表示し、進行は止まらない。
export const GACHA_GREETINGS = Object.freeze({
  kuraudo: { text: "" },
  rio: { text: "" },
  samechan: { text: "" },
  hiyori: { text: "" },
  mashiro: { text: "" },
  kumicho: { text: "" },
  ayatori: { text: "" },
  dr_charcoal: { text: "" },
});

export const greetingText = id =>
  GACHA_GREETINGS[id]?.text?.trim() || "（挨拶準備中）";
