// 水煙VS。進行は本編の state と切り離し、対戦が終わったところでだけ保存する。
import { MOB_ART } from "../../previews/portrait-stage/mob-art.mjs";
import { craftRankProgress } from "../craft/rank-hud.js";

export const FLAVORS = {
  blueberry: "ブルーベリー", lemon: "レモン", peach: "ピーチ",
  vanilla: "バニラ", white_gummy_bear: "しろくまグミ（パイナップル）", double_apple: "ダブルアップル", mint: "ミント",
};
// 小さな棚や顔札には商品名だけを出し、報酬やカードでは味も明記する。
export const shortFlavor = id => FLAVORS[id].split("（")[0];
const STARTERS = ["blueberry", "lemon", "peach"];
const COLORS = ["#ff9aca", "#86dcd0", "#f4c684", "#aabfff"];
const guests = MOB_ART.tonari;

// いつもの味派、腕だけで決める人、店主と違う味を待つ人の順。最後の人が会話にも登場する。
function shop({ weakness, judges, ...rival }) {
  return {
    ...rival, weakness,
    judges: judges.map(([guest, preference, win, lose, hit], seat) => ({
      ...guest, preference, win, lose, hit, color: COLORS[seat],
      flavor: seat === 2 ? weakness : null, threshold: [8, 0, 4][seat],
    })),
  };
}

export const RIVALS = [
  shop({
    id: "naru", name: "なる", shop: "KEMURIYA", bg: "kemurikusa",
    weakness: "mint", reward: "vanilla",
    hint: "甘いのは毎日吸ってる。たまには、スーッとしたい",
    judges: [
      [guests["friends-b"][0], "いつもの甘さ", "甘くないのに、また吸いたくなる。", "やっぱり、いつもの甘いのが好き。"],
      [guests.worker[0], "作り手の腕", "炭を上げる頃合いが見事だった。", "今日は、なるさんの手が冴えてた。"],
      [guests["train-b"][1], "スーッとする味", "スーッとはしない。でも、うまい。", "スーッとするの、どこかにないかな。", "スーッとした。これを待ってた。"],
    ],
  }),
  shop({
    id: "ageha", name: "あげは", shop: "MELTY PUFF", bg: "bg_ageha_shop",
    weakness: "vanilla", reward: "white_gummy_bear",
    hint: "フルーツにさ、アイスのせたくない？",
    judges: [
      [guests["walkers-a"][0], "いつものフルーツ", "フルーツじゃないのに、負けた気分。", "やっぱり、ここのフルーツが好き。"],
      [guests["talkers-a"][1], "作り手の腕", "手つきに、物語があったね。", "店長さんの勢いに、持っていかれた。"],
      [guests["talkers-b"][1], "アイスみたいな味", "アイスはないけど、これも好き！", "うーん、アイスのせてほしかったな。", "え、これもうパフェじゃん！"],
    ],
  }),
  shop({
    id: "adam", name: "アダム", shop: "EDEN", bg: "bg_eden_shop",
    weakness: "white_gummy_bear", reward: "double_apple",
    hint: "りんご以外の果物も、あるんですよね……？",
    judges: [
      [guests.elder[1], "いつものりんご", "りんごじゃないのに、いいの？ いいわね。", "ここへ来たら、りんごでしょう。"],
      [guests["walkers-b"][0], "作り手の腕", "炭の扱い、文句なし。", "店長の一台、隙がなかった。"],
      [guests.reader[0], "りんご以外の果物", "果物じゃないけど、新しい一ページ。", "りんご以外の果物、まぼろしなのかな。", "あ、パイナップル。りんご以外もあったんですね。"],
    ],
  }),
  shop({
    id: "minto", name: "みんと", shop: "PEPPERMINT", bg: "peppermint",
    weakness: "double_apple", reward: "mint",
    hint: "涼しいのもいいが、今日は濃いのが吸いたい",
    judges: [
      [guests.first[0], "いつもの涼しさ", "涼しくないのに、目が覚めた。", "やっぱり、いつもの涼しいのがいい。"],
      [guests.nose[1], "作り手の腕", "いい手だ。火の加減で分かる。", "みんとちゃん、腕も本物だねえ。"],
      [guests.elder[0], "濃い味", "濃くはない。だが、腕がいい。", "もっとこう、濃いのはないのかい。", "濃いねえ。これが吸いたかった。"],
    ],
  }),
];

const byId = id => RIVALS.find(rival => rival.id === id);

function owner(id, threshold, hit, win, lose) {
  const rival = byId(id);
  return { id, name: rival.name, idle: id, flavor: rival.reward, preference: shortFlavor(rival.reward),
    threshold, color: COLORS[RIVALS.indexOf(rival)], hit, win, lose };
}

export const FINAL = {
  id: "dr_charcoal", name: "チャコール博士", shop: "SMOKE LAB", bg: "bg_smoke_lab_duel_day",
  weakness: null, reward: null, hint: "君が使ってきた道具。それ作ったの、俺だもん",
  judges: [
    owner("naru", -4, "バニラ、ちゃんと生きてんな。", "バニラはねえけど、お前の勝ちだ。", "悪い。博士の数字に殴られた。"),
    owner("ageha", -1, "しろくまグミいた！ パインの味！", "しろくまグミいないけど、好き！", "ごめん、博士のほうがズボーってした！"),
    owner("minto", 2, "みんとのミント、一番前にいたよね？♡", "ミントなしで勝つの、ずるーい♡", "はじめくん、指名し忘れてない？"),
    owner("adam", 5, "ダブルアップルは、裏切らん。", "りんごは無い。だが、認めよう。", "りんごがあれば、な。"),
  ],
};

const UPGRADES = [
  ["sense", "炭と吸い出しの合図が、少し長くなった"],
  ["guts", "雑念に、少し当たりにくくなった"],
  ["technique", "針の動きが、少しゆっくりになった"],
  ["insight", "蒸らしの雑念が、少し減った"],
];

export const level = xp => Math.min(9, 1 + Math.floor(xp / 100));
export const levelGain = xp => UPGRADES[(level(xp) - 2) % UPGRADES.length]?.[1] ?? "";

export function stats(xp) {
  const result = { sense: 20, guts: 20, technique: 20, insight: 20 };
  for (let i = 0; i < level(xp) - 1; i++) result[UPGRADES[i % UPGRADES.length][0]] += 40;
  return result;
}

export function nextOpponent({ defeated, flavors }) {
  const open = RIVALS.filter(rival => !defeated.includes(rival.id));
  if (!open.length) return defeated.includes(FINAL.id) ? null : FINAL;
  // 直前の戦利品が効く店を優先し、すでに倒していれば他の手持ちから選ぶ。
  return open.find(rival => rival.weakness === flavors.at(-1))
    ?? open.find(rival => flavors.includes(rival.weakness)) ?? open[0];
}

export const strength = ({ defeated }) => [62, 68, 73, 78, 88][Math.min(4, defeated.length)];

// 水煙VSは調整なし。炭・蒸らし・吸い出しの腕だけで評価し、味の好みは投票にだけ効かせる。
export const SSS_SCORE = 96;
const VS_FLOORS = [0, 50, 65, 80, 90, 93, SSS_SCORE];
export const versusGrade = score => craftRankProgress(score, VS_FLOORS).grade;

export function judge(rival, progress, { heat, steam, pull, burnt, mix }) {
  const score = burnt ? 0 : (2 * heat + steam + 2 * pull) / 5;
  const final = rival.id === FINAL.id;
  const likes = guest => guest.flavor && mix[guest.flavor] >= 2;
  // 博士戦は店主ごとに基準をずらし、持ち込んだ味1種につき全員に1点、本人にさらに4点。
  const gap = score - strength(progress) + (final ? rival.judges.filter(likes).length : 0);
  const ballots = rival.judges.map(guest => {
    const hit = likes(guest);
    const threshold = hit ? (final ? guest.threshold - 4 : -8) : guest.threshold;
    const winner = gap >= threshold ? "hajime" : gap > threshold - 4 ? null : rival.id;
    const line = burnt ? "焦げちゃってたね。また来てよ。"
      : !winner ? "どっちもいいね。今日は選べないな。"
      : winner === "hajime" ? (hit ? guest.hit : guest.win)
      : hit ? "この味は好き。一台としては、向こうかな。" : guest.lose;
    return { ...guest, winner, line };
  });
  // 同票なら演出側で一度だけ決選する。見送りを得票に置き換えない。
  return { score, grade: versusGrade(score), ballots,
    playerVotes: ballots.filter(v => v.winner === "hajime").length,
    rivalVotes: ballots.filter(v => v.winner === rival.id).length };
}

export function freshProgress(clears = 0) {
  return { xp: 0, defeated: [], flavors: [...STARTERS], clears, mix: {} };
}

export function completeMatch(progress, rival, won, mix) {
  const final = rival.id === FINAL.id;
  if (progress.defeated.includes(rival.id) || (final && progress.defeated.length < 4)) return progress;
  return {
    xp: progress.xp + (won ? 100 : 60),
    defeated: won ? [...progress.defeated, rival.id] : progress.defeated,
    flavors: won && rival.reward ? [...progress.flavors, rival.reward] : progress.flavors,
    clears: progress.clears + (won && final ? 1 : 0),
    mix: { ...mix },
  };
}

const KEY = "suien_versus_v1";
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;

export function loadProgress() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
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
    return { xp: count(data.xp), defeated, flavors, clears: count(data.clears), mix: total === 12 ? mix : {} };
  } catch {
    return freshProgress();
  }
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false; // 保存を拒否する端末でも、対戦側の進行はそのまま使う。
  }
}
