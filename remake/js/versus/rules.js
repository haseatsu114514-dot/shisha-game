// 水煙VS。進行とプレイ時間は本編の state と切り離す。対戦の途中経過は残さない。
import { craftRankProgress } from "../craft/rank-hud.js";
import { visitingJudge } from "./guests.js";
import { MOB_ART } from "../../previews/portrait-stage/mob-art.mjs";
import { retryAssistLevelFor } from "../craft/retry-assist-level.js";

export const FLAVORS = {
  blueberry: "ブルーベリー", lemon: "レモン", peach: "ピーチ",
  cola: "コーラ", rose: "ローズ", chocolate: "チョコレート",
  vanilla: "バニラ", white_gummy_bear: "しろくまグミ（パイナップル）", double_apple: "ダブルアップル", mint: "ミント",
};
// 小さな棚や顔札には商品名だけを出し、報酬やカードでは味も明記する。
export const shortFlavor = id => FLAVORS[id].split("（")[0];
const STARTERS = ["blueberry", "lemon", "peach", "cola", "rose", "chocolate"];
const COLORS = ["#ff9aca", "#86dcd0", "#f4c684", "#aabfff"];
const guests = MOB_ART.tonari;

// 中央のゲストは味の相性に左右されない。いつもの味を頼む人と、別の味を待つ人は固定。
function shop({ weakness, judges, chatter, ...rival }, clears) {
  const [[loyal, usual, loyalWin, loyalLose], [regular, wish, win, lose, hit]] = judges;
  return {
    ...rival, weakness,
    judges: [
      { ...loyal, preference: usual, win: loyalWin, lose: loyalLose, color: COLORS[0], comment: chatter, flavor: null, threshold: 8 },
      { ...visitingJudge(rival.id, clears), color: COLORS[1] },
      { ...regular, preference: wish, win, lose, hit, color: COLORS[2], comment: rival.hint, flavor: weakness, threshold: 4 },
    ],
  };
}

const shops = [
  {
    id: "naru", name: "なる", shop: "KEMURIYA", bg: "kemurikusa",
    weakness: "mint", reward: "vanilla",
    chatter: "なるさんの勝負？　ここ、最前列だよね？",
    hint: "甘いのは毎日吸ってる。たまには、スーッとしたい",
    judges: [
      [guests["friends-b"][0], "いつもの甘さ", "甘くないのに、また吸いたくなる。", "やっぱり、いつもの甘いのが好き。"],
      [guests["train-b"][1], "スーッとする味", "スーッとはしない。でも、うまい。", "スーッとするの、どこかにないかな。", "スーッとした。これを待ってた。"],
    ],
  },
  {
    id: "ageha", name: "あげは", shop: "MELTY PUFF", bg: "bg_ageha_shop",
    weakness: "vanilla", reward: "white_gummy_bear",
    chatter: "あげはちゃん、もう勝った顔してる！",
    hint: "フルーツにさ、アイスのせたくない？",
    judges: [
      [guests["walkers-a"][0], "いつものフルーツ", "いつもと違うのに、負けた気分。", "やっぱり、ここのフルーツが好き。"],
      [guests["talkers-b"][1], "アイスみたいな味", "アイスはないけど、これも好き！", "うーん、アイスのせてほしかったな。", "え、これもうパフェじゃん！"],
    ],
  },
  {
    id: "adam", name: "アダム", shop: "EDEN", bg: "bg_eden_shop",
    weakness: "white_gummy_bear", reward: "double_apple",
    chatter: "店長が笑ったら教えて。見逃しそうで。",
    hint: "ダブルアップルの次は、南国の果物を……",
    judges: [
      [guests.elder[1], "ダブルアップル", "ダブルアップルじゃないのに、いいわね。", "ここへ来たら、ダブルアップルでしょう。"],
      [guests.reader[0], "南国の果物", "これはこれで、新しい一ページ。", "南国の香り、まぼろしなのかな。", "パイナップルだ。ダブルアップル以外もあったんですね。"],
    ],
  },
  {
    id: "minto", name: "みんと", shop: "PEPPERMINT", bg: "peppermint",
    weakness: "double_apple", reward: "mint",
    chatter: "手、振ってくれた！　今の私だよね？",
    hint: "涼しいのもいいが、今日は濃いのが吸いたい",
    judges: [
      [guests.first[0], "いつもの涼しさ", "涼しくないのに、目が覚めた。", "やっぱり、いつもの涼しいのがいい。"],
      [guests.elder[0], "濃い味", "濃くはない。だが、腕がいい。", "もっとこう、濃いのはないのかい。", "濃いねえ。これが吸いたかった。"],
    ],
  },
];

export const rivalsForRound = clears => shops.map(row => shop(row, clears));
export const RIVALS = rivalsForRound(0);

const byId = id => RIVALS.find(rival => rival.id === id);

function owner(id, threshold, lines) {
  const rival = byId(id);
  return { id, name: rival.name, idle: id, flavor: rival.reward, preference: rival.shop,
    threshold, color: COLORS[RIVALS.indexOf(rival)], ...lines };
}

export const FINAL = {
  id: "dr_charcoal", name: "チャコール博士", shop: "SMOKE LAB", bg: "bg_smoke_lab_duel_day",
  weakness: null, reward: null, hint: "君が使ってきた道具。それ作ったの、俺だもん",
  judges: [
    owner("naru", -4, {
      hit: "バニラ、ちゃんと生きてんな", win: "甘さは控えめか。お前の勝ちだ", lose: "悪い。博士の数字に殴られた",
      draw: "どっちも、もう一口吸いたくなる", hitLoss: "甘さは好みだ。けど、博士のが一枚上だな",
      cold: "冷めたな。お前、もう一台いけるだろ", leaf: "香り、飛んだな。惜しいぞ", burnt: "焦げたな。攻めたのは分かるよ",
    }),
    owner("ageha", -1, {
      hit: "しろくまグミいた！ パインの味！", win: "いつもと違うけど、好き！", lose: "ごめん、博士のほうがズボーってした！",
      draw: "えー！ うち、両方がいい！", hitLoss: "パイン好きだけど、今日は博士！",
      cold: "ハジメっち、冷めちゃってるよー！", leaf: "あれっ、香り、どこいった？", burnt: "んー、焦げてる。次も、うちに吸わせて！",
    }),
    owner("minto", 2, {
      hit: "みんとのミント、一番前にいたよね？♡", win: "それで勝つの、ずるーい♡", lose: "はじめくん、指名し忘れてない？",
      draw: "ふたりとも指名しちゃダメ？♡", hitLoss: "ミントで釣る気だったでしょ？♡",
      cold: "冷めちゃった。みんと、待ちすぎた？", leaf: "香り、先に帰っちゃったね", burnt: "焦げちゃったね。みんとも、やるよ",
    }),
    owner("adam", 5, {
      hit: "ダブルアップルは、裏切らん", win: "……ふむ。認めよう", lose: "ダブルアップルがあれば、な",
      draw: "……一票では、足りんな", hitLoss: "ダブルアップルはいい。だが、博士に一票だ",
      cold: "冷めたか。熱は、博士の勝ちだ", leaf: "……香りは待ってくれん", burnt: "焦がした数なら、まだ俺が上だ",
    }),
  ],
};

const UPGRADES = [
  ["sense", "センスアップ！　炭焼きの判定にボーナス"],
  ["guts", "雑念に、少し当たりにくくなった"],
  ["technique", "針の動きが、少しゆっくりになった"],
  ["insight", "蒸らしの雑念が、少し減った"],
];

export const level = xp => Math.min(9, 1 + Math.floor(xp / 100));
export const levelGain = xp => UPGRADES[(level(xp) - 2) % UPGRADES.length]?.[1] ?? "";

const WIN_XP = 100, LOSS_XP = 60;

// 同じ周では各相手に一度だけ勝てる。勝利分を除けば以前の記録からも敗戦数を復元できる。
export function assistLevel(progress) {
  const lossXp = progress.xp - progress.defeated.length * WIN_XP;
  return retryAssistLevelFor(lossXp / LOSS_XP);
}

export function stats(xp) {
  const result = { sense: 20, guts: 20, technique: 20, insight: 20 };
  for (let i = 0; i < level(xp) - 1; i++) result[UPGRADES[i % UPGRADES.length][0]] += 40;
  return result;
}

// 選択時のカーソルは常に左上から。所持している葉から相性が分からないようにする。
export function nextOpponent({ defeated }, rivals = RIVALS) {
  if (defeated.includes(FINAL.id)) return null;
  return rivals.find(r => !defeated.includes(r.id)) ?? FINAL;
}

export const strength = ({ defeated }) => [66, 72, 77, 81, 89][Math.min(4, defeated.length)];

// 水煙VSは調整なし。仕上がりの点で評価し、味の好みは投票にだけ効かせる。
export const SSS_SCORE = 93;
export const VS_FLOORS = Object.freeze([0, 50, 65, 80, 87, 90, SSS_SCORE]);
// 画面に出す小数1桁でランクを決め、「93点なのにSS」にならないようにする。
export const versusGrade = score => craftRankProgress(Math.round(score * 10) / 10, VS_FLOORS).grade;

export function judge(rival, progress, { score, failed, mix }) {
  if (failed) score = 0;
  const final = rival.id === FINAL.id;
  const likes = guest => guest.flavor && mix[guest.flavor] >= 2;
  // 博士戦は店主ごとに基準をずらし、持ち込んだ味1種につき全員に1点、本人にさらに4点。
  const gap = score - strength(progress) + (final ? rival.judges.filter(likes).length : 0);
  const ballots = rival.judges.map(guest => {
    const hit = likes(guest);
    const threshold = hit ? (final ? guest.threshold - 4 : -8) : guest.threshold;
    const winner = gap >= threshold ? "hajime" : gap > threshold - 4 ? null : rival.id;
    const line = failed && rival.id === FINAL.id ? guest[failed] ?? guest.lose
      : failed && guest.visitor ? guest.lose
      : failed === "cold" ? "冷めちゃってたね。温かいうちにもう一台！"
      : failed === "leaf" ? "香りが抜けちゃってたね。もう少し早く吸いたかったな。"
      : failed === "burnt" ? "焦げちゃってたね。また来てよ。"
      : !winner ? guest.draw ?? "どっちもいいね。今日は選べないな。"
      : winner === "hajime" ? (hit ? guest.hit : guest.win)
      : hit ? guest.hitLoss ?? "この味は好き。一台としては、向こうかな。" : guest.lose;
    return { ...guest, winner, line };
  });
  // 同票なら演出側で一度だけ決選する。見送りを得票に置き換えない。
  return { score, grade: versusGrade(score), ballots,
    playerVotes: ballots.filter(v => v.winner === "hajime").length,
    rivalVotes: ballots.filter(v => v.winner === rival.id).length };
}

export function freshProgress(clears = 0) {
  return { xp: 0, defeated: [], flavors: [...STARTERS], clears, mix: {}, gramsUsed: {}, elapsedMs: 0 };
}

export function completeMatch(progress, rival, won, mix) {
  const final = rival.id === FINAL.id;
  if (progress.defeated.includes(rival.id) || (final && progress.defeated.length < 4)) return progress;
  // 負けた一台にもその人の好みが出る。途中で中断した配合や再表示は足さない。
  const gramsUsed = { ...progress.gramsUsed };
  for (const id of progress.flavors) {
    const grams = count(mix[id]);
    if (grams) gramsUsed[id] = (gramsUsed[id] ?? 0) + grams;
  }
  return {
    xp: progress.xp + (won ? WIN_XP : LOSS_XP),
    defeated: won ? [...progress.defeated, rival.id] : progress.defeated,
    flavors: won && rival.reward ? [...progress.flavors, rival.reward] : progress.flavors,
    clears: progress.clears + (won && final ? 1 : 0),
    mix: { ...mix }, gramsUsed,
    elapsedMs: progress.elapsedMs,
  };
}

export const PROGRESS_KEY = "suien_versus_v1";
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;

// 別タブとの照合では、保存を読めない端末と、記録のない新しい周回を区別する。
export function loadProgress(unavailable = freshProgress()) {
  let raw;
  try { raw = localStorage.getItem(PROGRESS_KEY); } catch { return unavailable; }
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data?.defeated)) return freshProgress();
    // 破損した記録でも、報酬の重複や博士の早期解禁を避ける。味は撃破順から復元できる。
    const defeated = [...new Set(data.defeated)].filter(byId);
    const flavors = [...STARTERS, ...defeated.map(id => byId(id).reward)];
    if (defeated.length === 4 && data.defeated.includes(FINAL.id)) defeated.push(FINAL.id);
    const mix = {};
    for (const id of flavors) {
      // あげはの旧報酬で作った記念カードも、配合量を保ったまま読み替える。
      const grams = count(data.mix?.[id] ?? (id === "white_gummy_bear" ? data.mix?.mango : undefined));
      if (grams) mix[id] = grams;
    }
    const total = Object.values(mix).reduce((sum, g) => sum + g, 0);
    // 計測開始前から続く周回は、途中からの時間をクリアタイムとして扱わない。
    const elapsedMs = Number.isSafeInteger(data.elapsedMs) && data.elapsedMs >= 0
      ? data.elapsedMs : defeated.length || data.xp ? null : 0;
    const lastMix = total === 12 ? mix : {};
    // 集計前のセーブは、残っている最後の一台から数え始める。
    const gramsUsed = {};
    for (const id of flavors) {
      const grams = count(data.gramsUsed?.[id]) || lastMix[id];
      if (grams) gramsUsed[id] = grams;
    }
    return { xp: count(data.xp), defeated, flavors, clears: count(data.clears), mix: lastMix, gramsUsed, elapsedMs };
  } catch {
    return freshProgress();
  }
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false; // 保存を拒否する端末でも、対戦側の進行はそのまま使う。
  }
}
