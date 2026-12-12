// 試遊の一台勝負。店番と同じ常連3人が、それぞれ二台を吸い比べて一票ずつ入れる。
import { MOB_ART, mobUrl } from "../../previews/portrait-stage/mob-art.mjs";
import { mixExpression } from "../craft/flavor-profile.js";
import { leafKeepBonus, LEAF_MAX } from "../craft/flavor-life.js";
import { leafProperties } from "./leaf-properties.js";

function regular(kind, preference) {
  const { id, name, idle } = MOB_ART.tonari[kind][0];
  return { id, name, image: mobUrl(idle), kind, preference };
}

export const REGULARS = [
  regular("nose", "甘い香り。ベリー多めで"),
  regular("reader", "レモンとミントで爽快に"),
  regular("elder", "葉は多め。濃い味を長く"),
];

// 第1章のなる戦と同じく、ライバルは基準になる一台を固定。甘さ・清涼感・酸味は
// はじめと同じ配合・温度の計算に通す。相手は自分の得意な葉を適温の中央で提供する。
export const RIVALS = [
  { id: "naru", name: "なる", style: "バニラの甘い香り",
    mix: { vanilla: 10, blueberry: 3, lemon: 2 }, total: 86, red: 4,
    stats: { craftQuality: 83, aroma: 94, taste: 60, duration: 78 } },
  { id: "adam", name: "アダム", style: "ダブルアップルの濃い味",
    mix: { double_apple: 18 }, total: 83, red: 5,
    stats: { craftQuality: 81, aroma: 82, taste: 91, duration: 93 } },
  { id: "minto", name: "みんと", style: "ミントの清涼感",
    mix: { lemon: 5, mint: 5, blueberry: 2 }, total: 80, red: 3,
    stats: { craftQuality: 79, aroma: 80, taste: 50, duration: 66 } },
];

// 全員が工程の総合点と完成度に計50点。残り50点は常連ごとの好み。
// 講評は勝った側が最も差をつけた項目から選ぶ。
const COMMON = [
  ["total", 25, "作りが丁寧だね"],
  ["craftQuality", 25, "全体のまとまりがいい"],
];
const TASTES = {
  nose: [
    ["aroma", 25, "香りがふわっと広がるね"],
    ["sweetness", 15, "甘い香りに惹かれたよ"],
    ["berry", 10, "ベリーの香りが好き！"],
  ],
  reader: [
    ["cooling", 25, "スーッと抜けるのがいい"],
    ["sourness", 25, "酸味がキリッと爽やか"],
  ],
  elder: [
    ["taste", 20, "この濃さがたまらないね"],
    ["duration", 15, "味が長持ちするね"],
    ["leaves", 15, "まだまだ楽しめそうだ"],
  ],
};

function profile(cup, red) {
  // 見本の一台も配合データから、通常の試遊と同じ葉量補正をかけ直す。
  const { values } = mixExpression({ ...cup, leafProperties }, cup.pull?.temp);
  const grams = Object.values(cup.mix).reduce((sum, g) => sum + g, 0);
  // 0〜10の香味は好みの強さまで、ベリーは配合の半分までを評価する。
  const strength = (n, target) => 100 * Math.min(1, n / target);
  return {
    ...cup.stats, total: cup.total, leaves: 100 * red / LEAF_MAX,
    sweetness: strength(values.sweetness, 5.5), cooling: strength(values.cooling, 4),
    sourness: strength(values.sourness, 4.5), berry: strength(cup.mix.blueberry || 0, grams / 2),
  };
}

export function duelResult(cs, rivalId) {
  const opponent = RIVALS.find(rival => rival.id === rivalId);
  if (!opponent || !cs?.stats || cs.failed) return null;
  const a = profile(cs, leafKeepBonus(cs).red);
  const b = profile(opponent, opponent.red);
  const judges = REGULARS.map(guest => {
    const criteria = [...TASTES[guest.kind], ...COMMON];
    const score = cup => Math.round(criteria.reduce((sum, [key, weight]) => sum + cup[key] * weight, 0) / 100);
    const mine = score(a), rival = score(b);
    // 第1章の投票と同じく、同じ評価点ならはじめに入る。
    const winner = mine >= rival ? "hajime" : rivalId;
    const name = winner === "hajime" ? "はじめ" : opponent.name;
    const gap = ([key, weight]) => (a[key] - b[key]) * weight * Math.sign(mine - rival);
    const [reason, , phrase] = criteria.reduce((best, item) => gap(item) > gap(best) ? item : best);
    const line = mine === rival ? "同点なら挑戦者のはじめさんに！" : `${name}さん、${phrase}`;
    return { ...guest, mine, rival, winner, line, reason: mine === rival ? "tie" : reason };
  });
  const mine = judges.filter(j => j.winner === "hajime").length;
  return { judges, winner: mine >= 2 ? "hajime" : rivalId, mine, rival: judges.length - mine };
}
