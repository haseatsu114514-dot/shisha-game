// 水煙VS。進行とプレイ時間は本編の state と切り離す。対戦の途中経過は残さない。
import { craftRankProgress } from "../craft/rank-hud.js";
import { residentJudge, visitingJudge } from "./guests.js";
import { MOB_ART } from "../../previews/portrait-stage/mob-art.mjs";
import { RETRY_ASSIST_MAX_LEVEL, retryAssistLevelFor } from "../craft/retry-assist-level.js";
import { DRAW_LEVELS } from "../core/judge-preferences.js";

export const FLAVORS = {
  blueberry: "ブルーベリー", lemon: "レモン", peach: "ピーチ",
  cola: "コーラ", rose: "ローズ", chocolate: "チョコレート",
  vanilla: "バニラ", white_gummy_bear: "しろくまグミ（パイナップル）", double_apple: "ダブルアップル", mint: "ミント",
};
// 小さな棚や顔札には商品名だけを出し、報酬やカードでは味も明記する。
export const shortFlavor = id => FLAVORS[id].split("（")[0];
// 属性は本編の配合棚と同じ分け方（tonari-floor-data.js の family）。入口を軽くするため、使う10種だけを持つ。
export const FAMILY = {
  blueberry: "fruit", lemon: "fruit", peach: "fruit", cola: "sweet", rose: "deep", chocolate: "sweet",
  vanilla: "sweet", white_gummy_bear: "sweet", double_apple: "fresh", mint: "fresh",
};
// 属性の名前も本編と同じ（tonari-floor-data.js の WISHES）。
const FAMILY_NAMES = { fruit: "フルーティ", sweet: "スイート", fresh: "刺激系", deep: "リラックス" };
/** 相手選びの札に出す、いちばん好きな属性。taste は好きな順に書く。 */
export const favoriteTaste = ({ taste }) => {
  const [[family, like]] = Object.entries(taste);
  return FAMILY_NAMES[family] + like;
};
const STARTERS = ["blueberry", "lemon", "peach", "cola", "rose", "chocolate"];
const COLORS = ["#ff9aca", "#86dcd0", "#f4c684", "#aabfff"];
const guests = MOB_ART.tonari;

// いつもの味を頼む人と、別の味を待つ人は店ごとに固定。中央はゲスト、会話に出てくる店の客がいれば四人目に座る。
function shop({ weakness, judges, chatter, ...rival }, clears) {
  const [[loyal, loyalLines, loyalTraits], [regular, lines, traits]] = judges;
  const resident = residentJudge(rival.id);
  return {
    ...rival, weakness,
    judges: [
      { ...loyal, ...loyalLines, color: COLORS[0], comment: chatter, flavor: null, seat: "loyal", ...loyalTraits },
      { ...visitingJudge(rival.id, clears), color: COLORS[1] },
      { ...regular, ...lines, color: COLORS[2], comment: rival.hint, flavor: weakness, seat: "wish", ...traits },
      ...(resident ? [{ ...resident, color: COLORS[3] }] : []),
    ],
  };
}

// title は登場演出の二つ名。本編の登場紹介（characters.json の intro_cutin）と同じ呼び名を使う。
const shops = [
  {
    id: "naru", name: "なる", title: "お菓子系の理論派店主", shop: "KEMURIYA", bg: "kemurikusa",
    weakness: "mint", reward: "vanilla",
    chatter: "なるさんの勝負？ ここ、最前列だよね？",
    hint: "甘いのは毎日吸ってる。たまには、スーッとしたい",
    judges: [
      [guests["friends-b"][0],
        { hit: "いつもの甘さなのに、今日は君の勝ち", win: "甘くないのに、また吸いたくなる", lose: "やっぱり、なるさんのが好き" },
        { feel: "重い", taste: { sweet: "大好き", fresh: "苦手" }, look: { quality: 2 } }],
      [guests["train-b"][1],
        { hit: "スーッとした。これを待ってた", win: "スーッとはしない。でも、うまい", lose: "スーッとするの、どこかにないかな" },
        { feel: "軽い", taste: { fresh: "大好き", deep: "苦手" }, look: { steam: 2 } }],
    ],
  },
  {
    id: "ageha", name: "あげは", title: "バイブスの天才", shop: "MELTY PUFF", bg: "bg_ageha_shop",
    weakness: "vanilla", reward: "white_gummy_bear",
    chatter: "あげはちゃん、もう勝った顔してる！",
    hint: "フルーツにさ、アイスのせたくない？",
    judges: [
      [guests["walkers-a"][0],
        { hit: "フルーツで、あげはちゃんに勝っちゃった？", win: "いつもと違うのに、負けた気分", lose: "やっぱり、ここのフルーツが好き" },
        { feel: "軽い", taste: { fruit: "大好き", deep: "苦手" }, look: { quality: 2 } }],
      [guests["talkers-b"][1],
        { hit: "え、これもうパフェじゃん！", win: "アイスはないけど、これも好き！", lose: "うーん、アイスのせてほしかったな" },
        { feel: "普通", taste: { sweet: "大好き", fruit: "好き" }, look: { pull: 2 } }],
    ],
  },
  {
    id: "adam", name: "アダム", title: "ダブルアップルの伝道師", shop: "EDEN", bg: "bg_eden_shop",
    weakness: "white_gummy_bear", reward: "double_apple",
    chatter: "店長が笑ったら教えて。見逃しそうで",
    hint: "ダブルアップルの次は、南国の果物を……",
    judges: [
      [guests.elder[1],
        { win: "ダブルアップルじゃないのに、いいわね", lose: "ここへ来たら、ダブルアップルでしょう" },
        { feel: "重い", taste: { fresh: "大好き", sweet: "苦手" }, look: { heat: 2 } }],
      [guests.reader[0],
        { hit: "パイナップルだ。ダブルアップル以外もあったんですね", win: "これはこれで、新しい一ページ", lose: "南国の香り、まぼろしなのかな" },
        { feel: "軽い", taste: { fruit: "大好き", deep: "苦手" }, look: { holes: 2 } }],
    ],
  },
  {
    id: "minto", name: "みんと", title: "人気No.1キャスト", shop: "PEPPERMINT", bg: "peppermint",
    weakness: "double_apple", reward: "mint",
    chatter: "手、振ってくれた！ 今の私だよね？",
    hint: "涼しいのもいいが、今日は濃いのが吸いたい",
    judges: [
      [guests.first[0],
        { win: "涼しくないのに、目が覚めた", lose: "やっぱり、いつもの涼しいのがいい" },
        { feel: "軽い", taste: { fresh: "大好き", deep: "苦手" }, look: { pull: 2 } }],
      [guests.elder[0],
        { hit: "濃いねえ。これが吸いたかった", win: "濃くはない。だが、腕がいい", lose: "もっとこう、濃いのはないのかい" },
        { feel: "重い", taste: { fresh: "大好き", fruit: "苦手" }, look: { heat: 2 } }],
    ],
  },
];

export const rivalsForRound = clears => shops.map(row => shop(row, clears));
export const RIVALS = rivalsForRound(0);

const byId = id => RIVALS.find(rival => rival.id === id);

function owner(id, line, traits, lines) {
  const rival = byId(id);
  return { id, name: rival.name, idle: id, flavor: rival.reward, shop: rival.shop, seat: "owner",
    line, color: COLORS[RIVALS.indexOf(rival)], ...traits, ...lines };
}

export const FINAL = {
  id: "dr_charcoal", name: "チャコール博士", title: "シーシャ機材発明家", shop: "SMOKE LAB", bg: "bg_smoke_lab_duel_day",
  weakness: null, reward: null, hint: "君が使ってきた道具。それ作ったの、俺だもん",
  judges: [
    owner("naru", 96, { feel: "普通", taste: { sweet: "大好き", deep: "好き" }, look: { quality: 2 } }, {
      hit: "バニラ、ちゃんと生きてんな", win: "甘さだけじゃねえな。お前の勝ちだ", lose: "悪い。博士の数字に殴られた",
      draw: "どっちも、もう一口吸いたくなる", hitLoss: "甘さは好みだ。けど、博士のが一枚上だな",
      cold: "冷めたな。お前、もう一台いけるだろ", leaf: "香り、飛んだな。惜しいぞ", burnt: "焦げたな。攻めたのは分かるよ",
    }),
    owner("ageha", 98, { feel: "軽い", taste: { sweet: "大好き", fruit: "好き" }, look: { pull: 2 } }, {
      hit: "しろくまグミいた！ パインの味！", win: "いつもと違うけど、好き！", lose: "ごめん、博士のほうがズボーってした！",
      draw: "えー！ うち、両方がいい！", hitLoss: "パイン好きだけど、今日は博士！",
      cold: "ハジメっち、冷めちゃってるよー！", leaf: "あれっ、香り、どこいった？", burnt: "んー、焦げてる。次も、うちに吸わせて！",
    }),
    owner("minto", 99, { feel: "軽い", taste: { fresh: "大好き", sweet: "好き" }, look: { steam: 2 } }, {
      hit: "みんとのミント、一番前にいたよね？♡", win: "それで勝つの、ずるーい♡", lose: "はじめくん、指名し忘れてない？",
      draw: "ふたりとも指名しちゃダメ？♡", hitLoss: "ミントで釣る気だったでしょ？♡",
      cold: "冷めちゃった。みんと、待ちすぎた？", leaf: "香り、先に帰っちゃったね", burnt: "焦げちゃったね。みんとも、やるよ",
    }),
    owner("adam", 98, { feel: "重い", taste: { fresh: "大好き", deep: "好き" }, look: { heat: 2 } }, {
      hit: "ダブルアップルは、裏切らん", win: "……ふむ。認めよう", lose: "ダブルアップルがあれば、な",
      draw: "……一票では、足りんな", hitLoss: "ダブルアップルはいい。だが、博士に一票だ",
      cold: "冷めたか。熱は、博士の勝ちだ", leaf: "……香りは待ってくれん", burnt: "焦がした数なら、まだ俺が上だ",
    }),
  ],
};

const UPGRADES = [
  ["sense", "ジャストの幅が、少し広がった"],
  ["guts", "雑念に、少し当たりにくくなった"],
  ["technique", "針の動きが、少しゆっくりになった"],
  ["insight", "蒸らしの雑念が、少し減った"],
];

export const level = xp => Math.min(9, 1 + Math.floor(xp / 100));
export const levelGain = xp => UPGRADES[(level(xp) - 2) % UPGRADES.length]?.[1] ?? "";

const WIN_XP = 100, LOSS_XP = 60;
const STRONG_ASSIST = 4; // 本編は6敗から。短い連戦なので、早めにいちばんやさしい補助へ切り替える

// 同じ周では各相手に一度だけ勝てる。勝利分を除けば以前の記録からも敗戦数を復元できる。
export function assistLevel(progress) {
  const lossXp = progress.xp - progress.defeated.length * WIN_XP;
  const losses = lossXp / LOSS_XP;
  return losses >= STRONG_ASSIST ? RETRY_ASSIST_MAX_LEVEL : retryAssistLevelFor(losses);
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

// 票が入る点。撃破した人数で相手の腕が上がり、席ごとに厳しさが違う。
// 常連（いつもの味）はほとんど店主に入れる。残りの票を好みで取りに行く。
const LINES = [
  { resident: 68, guest: 72, wish: 76, loyal: 99 },
  { resident: 81, guest: 85, wish: 91, loyal: 99 },
  { resident: 87, guest: 91, wish: 97, loyal: 100 },
  { resident: 92, guest: 96, wish: 102, loyal: 100 },
];
// 三人の店は、常連を除く二票がどちらも要る。四人の店と勝ちやすさが離れないように下げる。
const THREE_SEATS = 3;
function lineFor(guest, { defeated }, seats) {
  if (guest.line) return guest.line;
  return LINES[Math.min(3, defeated.length)][guest.seat] - (seats === 3 && guest.seat !== "loyal" ? THREE_SEATS : 0);
}

// 蒸らしの雑念も、撃破した人数で一段ずつ激しくなる（craft/steam-patterns.js の STEAM_STAGES）。
const STEAM_STAGE = ["practice", "local", "prefectural", "national", "world"];
export const steamStage = ({ defeated }) => STEAM_STAGE[Math.min(4, defeated.length)];

// 水煙VSは調整なし。仕上がりの点で評価し、味の好みは投票にだけ効かせる。
export const SSS_SCORE = 93;
export const VS_FLOORS = Object.freeze([0, 50, 65, 80, 87, 90, SSS_SCORE]);
// 画面に出す小数1桁でランクを決め、「93点なのにSS」にならないようにする。
export const versusGrade = score => craftRankProgress(Math.round(score * 10) / 10, VS_FLOORS).grade;

const FEEL = 4, TASTE = { 大好き: 5, 好き: 3, 苦手: -5 };
const WISHED = 14; // 別の味を待つ常連は、待っていた味に強くこたえる
const TASTED = 4; // 12gのうち、これだけ入れば属性の好みに届く
export const PARTS = ["holes", "heat", "quality", "steam", "pull"];
/** 待っている葉そのもの（会話で合図している物）が入ったか。属性より少ない2gから届く。 */
const called = (guest, mix) => mix[guest.flavor] >= 2;

/** 好みの分の加減点。内訳にも同じ理由を出す。 */
export function appraise(guest, { score, parts, feel, mix, relief = 0 }) {
  const reasons = [];
  const add = (label, points) => { if (points) reasons.push({ label, points }); return points; };
  let points = 0;
  if (guest.feel && feel) {
    const gap = Math.abs(DRAW_LEVELS.indexOf(feel) - DRAW_LEVELS.indexOf(guest.feel));
    points += add("吸い感", gap === 0 ? FEEL : gap === 2 ? -FEEL : 0);
  }
  if (guest.taste) {
    const grams = {};
    for (const [id, g] of Object.entries(mix)) if (g > 0) grams[FAMILY[id]] = (grams[FAMILY[id]] ?? 0) + g;
    const met = Object.keys(guest.taste).filter(id => grams[id] >= TASTED).map(id => guest.taste[id]);
    if (called(guest, mix)) met.push("大好き");
    points += guest.seat === "wish" && met.includes("大好き") ? add("待っていた味", WISHED)
      : add("好きな味", Math.max(0, ...met.map(like => TASTE[like])));
    points += add("苦手な味", Math.min(0, ...met.map(like => TASTE[like])));
  }
  // よく見る工程は隠しステータス。審査員データには出さない。
  if (guest.look && parts) {
    // 仕上がりは操作が完璧でも85点ほどなので、ほかの工程と同じ物差しへそろえる。
    const of = id => id === "quality" ? Math.min(100, parts.quality / .85) : parts[id];
    const weights = PARTS.map(id => 1 + (guest.look[id] ?? 0));
    const mean = PARTS.reduce((sum, id) => sum + of(id), 0) / PARTS.length;
    const seen = PARTS.reduce((sum, id, i) => sum + of(id) * weights[i], 0) / weights.reduce((a, b) => a + b);
    points += seen - mean;
  }
  return { value: score + relief + points, reasons };
}

export function judge(rival, progress, craft) {
  const { failed, mix } = craft;
  const score = failed ? 0 : craft.score;
  const ballots = rival.judges.map(guest => {
    const { value, reasons } = failed ? { value: 0, reasons: [] } : appraise(guest, { ...craft, score });
    const liked = reasons.some(({ label }) => ["待っていた味", "好きな味"].includes(label));
    // 決め台詞は葉の名前にも触れるので、待っている葉がある人には、その葉が入った時だけ。
    const hit = guest.flavor ? called(guest, mix) : liked;
    const need = lineFor(guest, progress, rival.judges.length);
    const winner = value >= need ? "hajime" : value > need - 3 ? null : rival.id;
    const line = failed && rival.id === FINAL.id ? guest[failed] ?? guest.lose
      : failed && guest.visitor ? guest.lose
      : failed === "cold" ? "冷めちゃってたね。温かいうちにもう一台！"
      : failed === "leaf" ? "香りが抜けちゃってたね。もう少し早く吸いたかったな"
      : failed === "burnt" ? "焦げちゃってたね。また来てよ"
      : !winner ? guest.draw ?? "どっちもいいね。今日は選べないな"
      : winner === "hajime" ? (hit ? guest.hit : null) ?? guest.win
      : hit && guest.hitLoss ? guest.hitLoss
      : liked && !guest.visitor && !guest.hitLoss ? "この味は好き。一台としては、向こうかな" : guest.lose;
    return { ...guest, winner, line, reasons };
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
