// 水煙VS。進行とプレイ時間は本編の state と切り離す。対戦の途中経過は残さない。
import { craftRankProgress } from "../craft/rank-hud.js";
import { visitorOf } from "./guests.js";
import { MOB_ART } from "../../previews/portrait-stage/mob-art.mjs";
import { RETRY_ASSIST_MAX_LEVEL, retryAssistLevelFor } from "../craft/retry-assist-level.js";
import { DRAW_LEVELS } from "../core/judge-preferences.js";
import { GENRES } from "../core/flavor-genres.js";

export const FLAVORS = {
  blueberry: "ブルーベリー", lemon: "レモン", peach: "ピーチ",
  cola: "コーラ", rose: "ローズ", chocolate: "チョコレート",
  vanilla: "バニラ", white_gummy_bear: "しろくまグミ（パイナップル）", double_apple: "ダブルアップル", mint: "ミント",
};
// 小さな棚や顔札には商品名だけを出し、報酬やカードでは味も明記する。
export const shortFlavor = id => FLAVORS[id].split("（")[0];
// 葉の味（core/flavor-genres.js の四つ）。配合の棚に出る印と同じで、印が二つの葉は半分ずつに数える。
export const LEAF_TASTES = {
  blueberry: ["fruit"], lemon: ["fruit", "fresh"], peach: ["fruit"], cola: ["sweet"], rose: ["deep"], chocolate: ["sweet"],
  vanilla: ["sweet"], white_gummy_bear: ["sweet", "fruit"], double_apple: ["fresh", "fruit"], mint: ["fresh"],
};
const STARTERS = ["blueberry", "lemon", "peach", "cola", "rose", "chocolate"];
const COLORS = ["#ff9aca", "#86dcd0", "#f4c684", "#aabfff"];
const guests = MOB_ART.tonari;

// 四店の審査員は三人とも、その店の常連（2026-12-25 オーナー）。名前のない客なので「常連A・B・C」と呼び、その人らしいひとこと（alias）を添える。
// 店主の味方はいない。三人とも同じ点で票が入り、違うのは吸い感（feel）と味（taste）の好みだけ。taste に無い味は「ふつう」。
// どの店も、同じ味が好きな二人（A・C）と、別の味が大好きな一人（B）。その味は店ごとに違い、前の店で勝った配合は次の店では通らない。
// 二人に合わせれば勝てて、三人とも合わせられれば完全勝利。審査員データを見て、葉を選び直してもらう。
// visitor はその回に店へ来ている本編の人物。会話に出るだけで、審査はしない。
function shop({ judges, ...rival }, clears) {
  return {
    ...rival, who: rival.shop + "の店主", visitor: visitorOf(rival.id, clears),
    judges: judges.map(({ person, ...guest }, i) => {
      const code = "常連" + "ABC"[i];
      return { ...person, ...guest, code, name: `${code}（${guest.alias}）`, color: COLORS[i] };
    }),
  };
}

// title は登場演出の二つ名。本編の登場紹介（characters.json の intro_cutin）と同じ呼び名を使う。
const shops = [
  {
    id: "naru", name: "なる", title: "お菓子系の理論派店主", shop: "KEMURIYA", bg: "kemurikusa", reward: "vanilla",
    judges: [
      { person: guests["friends-b"][0], alias: "最前列", preference: "甘い味", comment: "最前列で、甘いのを待ってるね！",
        feel: "重い", taste: { sweet: "大好き", deep: "苦手" },
        hit: "甘くておいしい！ 最前列にいてよかった", win: "好みとは違うのに、また吸いたくなる", lose: "なるさんの甘さのほうが、好みだったな",
        spoiled: "落ち着きすぎて、最前列で寝るところだった" },
      { person: guests["train-b"][1], alias: "甘党休業中", preference: "スーッとする味", comment: "甘いのは毎日吸ってる。たまには、スーッとしたい",
        feel: "普通", taste: { fresh: "大好き" },
        hit: "スーッとした。これを待ってた", win: "思ってたのと違う。でも、うまい", lose: "スーッとするの、どこかにないかな" },
      { person: guests["train-a"][0], alias: "グラム警察", preference: "正確な甘さ", comment: "甘さは、グラムどおりが一番です。果物は、果汁のぶん重さが狂います",
        feel: "重い", taste: { sweet: "大好き", fresh: "好き", fruit: "苦手" },
        hit: "甘さが、グラムどおり出ています。異常なし", win: "この仕上がり、見逃せません。もう一口", lose: "仕上がりは、なるさんが正確でした",
        spoiled: "果汁のぶん、重さが合いません。……調べ直しです" },
    ],
  },
  {
    id: "ageha", name: "あげは", title: "バイブスの天才", shop: "MELTY PUFF", bg: "bg_ageha_shop", reward: "white_gummy_bear",
    judges: [
      { person: guests["walkers-a"][0], alias: "フルーツ隊長", preference: "フルーツの味", comment: "フルーツ、待ってるぞ！ 隊長として！",
        feel: "軽い", taste: { fruit: "大好き", fresh: "苦手" },
        hit: "フルーツだ！ この一台に、敬礼！", win: "隊の規則にはない味だ。でも、うまい！", lose: "フルーツは、あげはちゃんのが好みだな",
        spoiled: "スースーする！ 隊長、寒いのは苦手なんだ……" },
      { person: guests["talkers-b"][1], alias: "アイス待ち", preference: "アイスっぽい味", comment: "フルーツにさ、アイスのせたくない？",
        feel: "普通", taste: { sweet: "大好き", fresh: "好き" },
        hit: "え、これもうパフェじゃん！", win: "アイスはないけど、これも好き！", lose: "うーん、アイスのせてほしかったな" },
      { person: guests["friends-a"][0], alias: "充電2%", preference: "映えるフルーツ", comment: "映えるフルーツで、お願い！ まったりすると、スマホも私も寝ちゃう！",
        feel: "軽い", taste: { fruit: "好き", deep: "苦手" },
        hit: "フルーツ、映える！ 充電、3%に増えた気がする！", win: "煙、画面からはみ出した！ 最高！", lose: "あげはちゃんの煙のほうが、でっかく撮れた！",
        spoiled: "まったりしすぎて、スマホが先に寝ちゃった！" },
    ],
  },
  {
    id: "adam", name: "アダム", title: "ダブルアップルの伝道師", shop: "EDEN", bg: "bg_eden_shop", reward: "double_apple",
    judges: [
      { person: guests.elder[1], alias: "質問係", preference: "落ち着く香り", comment: "質問です。心が落ち着く一台、ありますか？",
        feel: "重い", taste: { deep: "大好き", sweet: "苦手" },
        hit: "質問です。これ、おかわりできますか？", win: "質問がなくなりました。おいしいです", lose: "落ち着くのは、総督のほうでした",
        spoiled: "質問です。……これは、デザートですか？" },
      { person: guests.reader[0], alias: "心は南国", preference: "南国の果物", comment: "ダブルアップルの次は、南国の果物を……",
        feel: "普通", taste: { fruit: "大好き", sweet: "好き" },
        hit: "果物だ。ダブルアップル以外も、あったんですね", win: "これはこれで、新しい一ページ", lose: "南国の香り、まぼろしなのかな" },
      { person: guests["friends-a"][1], alias: "炭しか見ない", preference: "炭がはかどる味", comment: "落ち着く味だと、炭をじっと見られる。果物は、つい焼きたくなる",
        feel: "重い", taste: { deep: "大好き", fresh: "好き", fruit: "苦手" },
        hit: "落ち着く味だ。炭が、よく見える", win: "いい炭だった。……味？ うまいよ", lose: "炭は、総督のほうが落ち着いてた",
        spoiled: "果物の香りで、もう焼くことしか考えられなかった" },
    ],
  },
  {
    id: "minto", name: "みんと", title: "人気No.1キャスト", shop: "PEPPERMINT", bg: "peppermint", reward: "mint",
    judges: [
      { person: guests.first[0], alias: "目が合った", preference: "さっぱりした果物", comment: "さっぱりした果物がいいな。あ、今、目が合った",
        feel: "軽い", taste: { fresh: "大好き", fruit: "好き" },
        hit: "さっぱりしてて、好き！ ……今、目が合った？", win: "さっぱりじゃないのに、目が離せない", lose: "さっぱりなら、みんとちゃんのが好みかな" },
      { person: guests.elder[0], alias: "帽子が迷子", preference: "落ち着く味", comment: "帽子を探して、くたびれてね。落ち着くのが吸いたい",
        feel: "普通", taste: { deep: "大好き" },
        hit: "落ち着くねえ。帽子は、明日探そう", win: "落ち着きはしない。だが、腕がいい", lose: "もっとこう、落ち着くのはないのかい" },
      { person: guests["students-b"][0], alias: "延長四回目", preference: "口直しの味", comment: "四回目の延長です。甘いものを頼みすぎたので、スーッとしたいです",
        feel: "軽い", taste: { fresh: "大好き", sweet: "苦手" },
        hit: "スーッとしました。五回目も、いけそうです", win: "待ったぶんだけ、おいしい。延長して正解でした", lose: "スーッとするのは、みんとちゃんのが好みでした",
        spoiled: "甘いのは、さっきの延長で食べ過ぎました。……ごめんなさい" },
    ],
  },
];

export const rivalsForRound = clears => shops.map(row => shop(row, clears));
export const RIVALS = rivalsForRound(0);

const byId = id => RIVALS.find(rival => rival.id === id);

// 店主の hit・hitLoss は自分の味（flavor）の名前を言うので、その葉が入った一台にだけ使う。
function owner(id, line, traits, lines) {
  const rival = byId(id);
  return { id, name: rival.name, who: rival.who, idle: id, flavor: rival.reward, preference: rival.shop,
    line, color: COLORS[RIVALS.indexOf(rival)], ...traits, ...lines };
}

export const FINAL = {
  id: "dr_charcoal", name: "チャコール博士", title: "シーシャ機材発明家", who: "シーシャ機材の発明家", shop: "SMOKE LAB", bg: "bg_smoke_lab_duel_day",
  reward: null, hint: "君が使ってきた道具。それ作ったの、俺だもん",
  judges: [
    owner("naru", 96, { feel: "普通", taste: { sweet: "大好き" } }, {
      hit: "バニラ、ちゃんと生きてんな", win: "バニラなしで、これかよ。お前の勝ちだ", lose: "悪い。博士の数字に殴られた",
      draw: "どっちも、もう一口吸いたくなる", hitLoss: "甘さは好みだ。けど、博士のが一枚上だな",
      cold: "冷めたな。お前、もう一台いけるだろ", leaf: "香り、飛んだな。惜しいぞ", burnt: "焦げたな。攻めたのは分かるよ",
    }),
    owner("ageha", 97, { feel: "軽い", taste: { fruit: "大好き", sweet: "好き", deep: "苦手" } }, {
      hit: "しろくまグミいた！ パインの味！", win: "いつもと違うけど、好き！", lose: "ごめん、博士のほうがズボーってした！",
      draw: "えー！ うち、両方がいい！", hitLoss: "パイン好きだけど、今日は博士！",
      spoiled: "まったりしすぎ！ うち、寝ちゃうとこだった！",
      cold: "ハジメっち、冷めちゃってるよー！", leaf: "あれっ、香り、どこいった？", burnt: "んー、焦げてる。次も、うちに吸わせて！",
    }),
    owner("minto", 98, { feel: "軽い", taste: { fresh: "大好き", deep: "苦手" } }, {
      hit: "みんとのミント、一番前にいたよね？♡", win: "それで勝つの、ずるーい♡", lose: "はじめくん、指名し忘れてない？",
      draw: "ふたりとも指名しちゃダメ？♡", hitLoss: "ミントで釣る気だったでしょ？♡",
      spoiled: "落ち着いちゃダメ♡ みんとに、ドキドキして？",
      cold: "冷めちゃった。みんと、待ちすぎた？", leaf: "香り、先に帰っちゃったね", burnt: "焦げちゃったね。みんとも、やるよ",
    }),
    owner("adam", 97, { feel: "重い", taste: { fresh: "大好き", fruit: "好き" } }, {
      hit: "ダブルアップルは、裏切らん", win: "……ふむ。認めよう", lose: "ダブルアップルがあれば、な",
      draw: "……一票では、足りんな", hitLoss: "ダブルアップルはいい。だが、博士に一票だ",
      cold: "冷めたか。熱は、博士の勝ちだ", leaf: "……香りは待ってくれん", burnt: "焦がした数なら、まだ俺が上だ",
    }),
  ],
};

const UPGRADES = [
  ["sense", "センスアップ！ 炭焼きの判定にボーナス"],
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

// 票が入る点。撃破した人数で相手の腕が上がり、そのぶん高くなる。同じ店の三人は同じ点。
const LINES = [72, 85, 90, 94];
const lineFor = (guest, { defeated }) => guest.line ?? LINES[Math.min(3, defeated.length)];

// 蒸らしの雑念も、撃破した人数で一段ずつ激しくなる（craft/steam-patterns.js の STEAM_STAGES）。
const STEAM_STAGE = ["practice", "local", "prefectural", "national", "world"];
export const steamStage = ({ defeated }) => STEAM_STAGE[Math.min(4, defeated.length)];

// 水煙VSは調整なし。仕上がりの点で評価し、味の好みは投票にだけ効かせる。
export const SSS_SCORE = 93;
export const VS_FLOORS = Object.freeze([0, 50, 65, 80, 87, 90, SSS_SCORE]);
// 画面に出す小数1桁でランクを決め、「93点なのにSS」にならないようにする。
export const versusGrade = score => craftRankProgress(Math.round(score * 10) / 10, VS_FLOORS).grade;

// 審査員が見るのは三つだけ: 上手にできたか（出来の点）・吸い感・味（2026-12-25 オーナー）。どれも審査員データか作業中の画面に出ている。
// 味は、入れた割合で好き度を平均する。大好きな味が半分か、好きな味だけなら満点で、そこから離れるほど引く。
// 味を外した一台は、よほど上手でないと票が動かない。逆に味さえ合えば勝てるわけでもなく、最後は出来と吸い感で決まる。
const LIKING = { 大好き: 2, 好き: 1, ふつう: 0, 苦手: -2 };
const FEEL = [5, 0, -5]; // 好みと同じ・ひとつ違い・正反対
const TASTE = { best: 5, worst: -20, slope: 25, even: .7 }; // 平均が even で差し引きゼロ
export const likingOf = (guest, taste) => guest.taste[taste] ?? "ふつう";

/** 一台に占める四つの味の割合。 */
function tasteShare(mix) {
  const share = Object.fromEntries(Object.keys(GENRES).map(taste => [taste, 0]));
  const total = Object.values(mix).reduce((sum, grams) => sum + grams, 0);
  for (const [id, grams] of Object.entries(mix)) {
    for (const taste of LEAF_TASTES[id]) share[taste] += grams / LEAF_TASTES[id].length / total;
  }
  return share;
}

/** 一人の採点。味の割合も返し、票のひとことを同じ中身から選ぶ。 */
function appraise(guest, { score, feel, mix, relief = 0 }) {
  const share = tasteShare(mix);
  const liked = Object.keys(share).reduce((sum, taste) => sum + share[taste] * LIKING[likingOf(guest, taste)], 0);
  return {
    share, work: score + relief,
    feel: FEEL[Math.abs(DRAW_LEVELS.indexOf(feel) - DRAW_LEVELS.indexOf(guest.feel))],
    taste: Math.max(TASTE.worst, Math.min(TASTE.best, TASTE.slope * (liked - TASTE.even))),
  };
}

// 店の三人がどこでも使うひとこと。隣どうしで同じことを言わないよう、常連A・B・Cで変える。
const SHARED = {
  draw: ["どっちもいいな。今日は選べない", "うーん、これは決められない", "いい勝負だった。一票は、しまっておくよ"],
  hitLoss: ["好きな味だった。でも、一票はあっちに", "待ってた味だ。でも、今日は向こうかな", "味は好み。でも、仕上がりは向こうだった"],
  cold: ["冷めちゃってたね。温かいうちにもう一台！", "うーん、ぬるい。熱いのを待ってたのに", "温度が落ちてた。もう少し早ければ"],
  leaf: ["香りが抜けちゃってたね。もう少し早く吸いたかったな", "香り、どこかへ行っちゃったみたい", "葉が先に疲れてた。出すのが遅かったね"],
  burnt: ["焦げちゃってたね。また来てよ", "うーん、にがい。焦げる前に呼んで", "これは焦げてる。熱の入れすぎだね"],
};

export function judge(rival, progress, craft) {
  const { failed, mix } = craft;
  const score = failed ? 0 : craft.score;
  const ballots = rival.judges.map((guest, i) => {
    const say = mood => guest[mood] ?? SHARED[mood][i];
    if (failed) return { ...guest, winner: rival.id, line: say(failed), marks: [] };
    const need = lineFor(guest, progress);
    const { work, feel, taste, share } = appraise(guest, { ...craft, score });
    const value = work + feel + taste;
    const winner = value >= need ? "hajime" : value > need - 3 ? null : rival.id;
    // ひとことは、いちばん好きな味がはっきり出ていれば hit、苦手な味で票を落としたら spoiled。
    const tastes = level => Object.keys(guest.taste).filter(id => guest.taste[id] === level);
    const [favorite] = [...tastes("大好き"), ...tastes("好き")];
    const pleased = guest.flavor ? mix[guest.flavor] >= 2 : taste >= 0 && share[favorite] >= 1 / 3;
    const spoiled = taste < 0 && tastes("苦手").some(id => share[id] >= 1 / 6);
    const mood = !winner ? "draw" : winner === "hajime" ? (pleased ? "hit" : "win")
      : spoiled ? "spoiled" : pleased ? "hitLoss" : "lose";
    // 内訳には三つとも出す。出来は、好みが合っても届かない点なら×。
    const mark = (points, good, bad) => points >= good ? "◎" : points <= bad ? "×" : "△";
    const marks = [["出来", mark(work, need, need - FEEL[0] - TASTE.best)], ["吸い感", mark(feel, FEEL[0], FEEL[2])], ["味", mark(taste, 0, -8)]];
    return { ...guest, winner, line: say(mood), marks };
  });
  // 同票なら演出側で一度だけ決選する。見送りを得票に置き換えない。
  const votesFor = id => ballots.filter(vote => vote.winner === id).length;
  const playerVotes = votesFor("hajime");
  return { score, grade: versusGrade(score), ballots, playerVotes, rivalVotes: votesFor(rival.id),
    perfect: playerVotes === ballots.length }; // 全員の票を取った「完全勝利」。見送りがいれば、ふつうの勝利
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
