// 審査員の好みの分。吸い感が好みどおりなら4点、味は入れた割合で好き度を平均して−4〜＋4点。
// 出来（tasting.js）は誰が見ても同じ点なので、審査員ごとに評価が分かれるのはここだけ。
// 同じ腕前で葉だけを替えた時の出来の差（第1〜3章で1〜3点、熱に強いミントを使う第4章で4〜6点）に埋もれない大きさにする。
import { DRAW_LEVELS, JUDGE_TASTING } from "../core/judge-preferences.js";
import { drawFeel } from "./draw-feel.js";
import { tasteShares } from "./leaf-tastes.js";

const DRAW_MATCH = 4;
const LIKING = { 大好き: 4, 好き: 2, 苦手: -4 };
const NOTICED = 1; // 味の分がこれより小さい時は、審査員も話題にしない。

// 相手の一台も、はじめと同じ好みで見る。葉は本人の持ち味（data/characters.json の得意なフレーバー）。課題の葉は全員同じなので数えない。
// 吸い感は、挑戦ごとに三人の誰もが首位に立てるように決めてある（test/tournament_rival_form.mjs）。
const RIVAL_CUPS = {
  naru: { draw: "普通", mix: { vanilla: 1 } },
  adam: { draw: "重い", mix: { double_apple: 1 } },
  minto: { draw: "普通", mix: { cool_mint: 1 } },
  ageha: { draw: "軽い", mix: { mango: 1 } },
  kumicho: { draw: "軽い", mix: { dragonfruit: 1 } },
  kuraudo: { draw: "普通", mix: { cassis: 1 } },
  ayatori: { draw: "軽い", mix: { frozen_citrus: 1, absal_earlgrey: 1 } },
  steve: { draw: "軽い", mix: { mountain_mist: 1 } },
  volk: { draw: "重い", mix: { nightside_blast_mint: 1 } },
  master_hookah: { draw: "普通", mix: { bombshell: 1 } },
  sheikh: { draw: "普通", mix: { grape: 1 } },
};

const feltDraw = craft => craft && !craft.failed && craft.waterResult?.drawFeel ? drawFeel(craft) : null;

/**
 * その審査員が一台をどれだけ好むか。draw＝吸い感の分、taste＝味の分。craft ははじめの一台。
 * 古い保存ではじめの記録が無い項目は、相手の分も数えない（片方だけ好みで得をしない）。
 */
export function judgeLiking(judge, craft, contestant = "hajime") {
  const likes = JUDGE_TASTING[judge], felt = feltDraw(craft), mix = craft?.failed ? null : craft?.mix;
  const cup = contestant === "hajime" ? { draw: felt, mix } : RIVAL_CUPS[contestant];
  if (!likes || !cup) return { draw: 0, taste: 0 };
  const shares = likes.taste && mix ? tasteShares(cup.mix) : {};
  return {
    draw: felt && cup.draw === likes.draw ? DRAW_MATCH : 0,
    taste: Object.entries(shares).reduce((sum, [taste, share]) => sum + share * (LIKING[likes.taste[taste]] ?? 0), 0),
  };
}

/** 評価に足す点。 */
export function likingPoints(judge, craft, contestant) {
  const { draw, taste } = judgeLiking(judge, craft, contestant);
  return draw + taste;
}

/** 好みで話すこと（remake/data/broadcast.json の judgeBallot の項目名）。評価が大きく動いた順。 */
export function likingRemarks(judge, craft) {
  const { draw, taste } = judgeLiking(judge, craft), felt = feltDraw(craft), wanted = JUDGE_TASTING[judge]?.draw;
  const good = [["tasteGood", taste], ["drawMatch", draw]].filter(([, points]) => points >= NOTICED)
    .sort((a, b) => b[1] - a[1]).map(([key]) => key);
  const bad = taste <= -NOTICED ? ["tasteBad"] : [];
  if (wanted && felt && felt !== wanted) bad.push(DRAW_LEVELS.indexOf(felt) < DRAW_LEVELS.indexOf(wanted) ? "drawLight" : "drawHeavy");
  return { good, bad };
}
