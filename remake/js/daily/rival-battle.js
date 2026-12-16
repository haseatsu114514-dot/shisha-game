// ライバルとの1対1のシーシャバトルの本体（Issue #5239）。地図のVSの入口（daily/battle-trial.js）から呼ばれる。
// 形は第1章DAY7のなる戦（chapters/naru-match.js）と同じ: VS演出 → 実制作 → 自分の点と相手の基準点を比べる。
// 勝敗の扱いはオーナー決定（#5239）:
// - 勝つと経験値をそこそこもらい、state.flags._battle_wins に記録する（心得の盤のライバルマスの解放）。
//   あわせて、その章ではその相手に再挑戦できない（_battle_chapter_wins。第5章だけは消費せず何度でも挑める）。
// - 負け・引分は記録も消費もなし。軽いノリで、また挑める。
// - 第5章では「練習」「リハーサル」の言い回しを使わない。
// 日・体力・お金・素材は変えない（なる戦と同じく、制作は素材を消費しない形で回す）。
import { state, save } from "../core/state.js";
import { DB, realName } from "../core/data.js";
import { el } from "../core/util.js";
import { modal } from "../core/ui.js";
import { gainExp } from "../core/growth.js";
import { computeShisha } from "../craft/score.js";
import { buildFlavorCardData, flavorCardGameDay, formatFlavorRowLabel, formatFlavorCardGrams, renderFlavorCard } from "../craft/flavor-card.js";
import { chapterDay } from "../core/chapter-clock.js";
import { NARU_MATCH_BASELINE, NARU_MATCH_DRAW_MARGIN } from "../chapters/naru-match.js";
import { battleBeatenThisChapter } from "./battle-trial.js";

// 相手の基準点（レベル5の頃の目安）。なるは本編の一台勝負の基準点そのまま。
// 後の章の相手ほど強く置く。レベルが上がると相手も少しずつ強くなる（#5239「はじめのレベルに合わせて強く・勝率五分五分が目安」）。
export const RIVAL_BATTLE_BASE = Object.freeze({
  naru: NARU_MATCH_BASELINE.total, adam: 75, minto: 72,
  ageha: 74, kumicho: 77, kuraudo: 75,
  ayatori: 79, steve: 78, volk: 81,
  da_silva: 82, sheikh: 83, master_hookah: 85, dr_charcoal: 87,
});
const LEVEL_ANCHOR = 5; // このレベルの頃に基準点どおり
const LEVEL_STEP = 1.2; // 1レベルごとの相手の伸び
const BASE_MIN = 60, BASE_MAX = 93;
export const RIVAL_BATTLE_EXP = 40; // 設計 #5345: 章倍率後は40/50/60/70/80。章内初勝利だけ

// 相手の看板の一台。配合は判定画面にも保存にも載せない。
export const RIVAL_MIX_NAMES = Object.freeze({
  naru: "焼き菓子バニラミックス", adam: "ダブルアップル単", minto: "みんとのおかわりミント♡",
  ageha: "トロピカルバイブス", kumicho: "ドラゴンの盃", kuraudo: "CASSIS MEMORIAL",
  ayatori: "真の男になれるミックス", steve: "低温マウンテンミスト", volk: "精度のブラストミント",
  da_silva: "フェスタ・パッション", sheikh: "至上のグレープ単", master_hookah: "龍のライチ",
  dr_charcoal: "最適解コーラ",
});
const RIVAL_SHOP_NAMES = Object.freeze({
  naru: "KEMURIYA", adam: "EDEN", minto: "PEPPERMINT", ageha: "MELTY PUFF",
  kumicho: "侠煙堂", kuraudo: "貴方ノ為ノ此ノ煙。", ayatori: "煙幕", steve: "Smoke & Glory", volk: "鉄の煙",
  da_silva: "FESTA", sheikh: "ドバイ", master_hookah: "龍龍水煙館", dr_charcoal: "SMOKE LAB",
});

const avg = (...values) => { const f = values.filter(Number.isFinite); return f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0; };

/** 相手の基準点。はじめのレベルに合わせて少しずつ上がる。相手を知らなければ null。 */
export function rivalBaseline(who, s = state) {
  const base = RIVAL_BATTLE_BASE[who];
  if (!Number.isFinite(base)) return null;
  const level = s?.growth?.level || 1;
  return Math.round(Math.min(BASE_MAX, Math.max(BASE_MIN, base + (level - LEVEL_ANCHOR) * LEVEL_STEP)));
}

/** 実制作から勝敗を決める（なる戦と同じ点の取り方: 穴・熱・仕上がり・調整2回の平均）。崩れた一台は負け。 */
export function judgeRivalBattle(cs, shisha, who, s = state) {
  const baseline = rivalBaseline(who, s);
  if (baseline == null) return null;
  if (!cs || cs.failed) return { result: "lose", score: 0, baseline, failed: true };
  const score = Math.round(avg(cs.holes?.score, cs.heat?.score, shisha?.craftQuality, cs.careHistory?.[0]?.score, cs.careHistory?.[1]?.score));
  const diff = score - baseline;
  const result = diff >= NARU_MATCH_DRAW_MARGIN ? "win" : diff <= -NARU_MATCH_DRAW_MARGIN ? "lose" : "draw";
  return { result, score, baseline, failed: false };
}

/** 勝利の記録。盤の解放（_battle_wins）と、その章の枠（_battle_chapter_wins）。どちらも周回でリセットされる個人フラグ。 */
export function recordBattleWin(s, who) {
  if (!s || !Object.hasOwn(RIVAL_BATTLE_BASE, who)) return false;
  s.flags ||= {};
  (s.flags._battle_wins ||= {})[who] = true;
  (s.flags._battle_chapter_wins ||= {})[who] = s.chapter || 1;
  return true;
}

/** 第5章も再戦は自由だが、同じ相手からの経験値は章内の初勝利だけ。 */
export function battleWinExpDue(s, who) {
  return !!s && Object.hasOwn(RIVAL_BATTLE_BASE, who) && s.flags?._battle_chapter_wins?.[who] !== (s.chapter || 1);
}

/** 盤の解放と経験値を同じタイミングで確定。第5章の再戦では加算しない。 */
export function awardBattleWin(who) {
  if (!battleWinExpDue(state, who)) return 0;
  recordBattleWin(state, who);
  return gainExp(RIVAL_BATTLE_EXP, { key: "rival_battle", tag: "バトル勝利" });
}

/** ライバル戦だけの判定画面。左は実際に作った一台、右は相手の看板名札。 */
export async function showRivalJudgement(who, cs, match) {
  const data = buildFlavorCardData({ mix: cs?.mix, flavors: DB.flavorById,
    dayText: flavorCardGameDay(state.day || 1, chapterDay(state)) });
  const mine = [el("h4", { text: "はじめのミックス" })];
  if (data.rows.length) {
    // 縦のシートは canvas を写さない。紙のカードを画像にし、小さな画面でも配合を読めるよう下に添える。
    const canvas = document.createElement("canvas");
    renderFlavorCard(canvas, data);
    mine.push(el("img.rb-flavor-card", { src: canvas.toDataURL("image/png"), alt: "はじめのフレーバーカード" }));
    for (const row of data.rows) mine.push(el("small", { text: `${formatFlavorRowLabel(row)} ${formatFlavorCardGrams(row.grams)}` }));
  } else {
    mine.push(el("p", { text: "一台が崩れた" }));
  }
  const board = el("div.rb-judge", { dataset: { test: "rival-judge" } }, [
    el("section.rb-judge-self", mine),
    el("section.rb-judge-rival", [el("h4", { text: realName(who) }),
      el("strong.rb-mix-name", { text: RIVAL_MIX_NAMES[who] }), el("small", { text: RIVAL_SHOP_NAMES[who] })]),
    el("p.rb-judge-score", { text: `判定　${match.score} 対 ${match.baseline}` }),
  ]);
  await modal({ title: "一台勝負の判定", body: board, className: "rival-judge-modal",
    options: [{ label: "結果を見る", value: true, primary: true, test: "rival-judge-next" }] });
}

// 勝敗のあとの短い場面。声は約束の場面（data/dialogue/ch1_bonds.json の battle_promise_*）に合わせる。
// 相手ごとの文が無い相手は、地の文だけの汎用で受ける。
const RESULT_LINES = {
  naru: {
    win: [["naru", "……やるじゃねえか。ノートの右側、今日からお前の場所だな"], ["hajime", "（なるさんに勝った。……この一台、覚えておこう）"]],
    lose: [["naru", "まだまだ。右側は空けとくから、また並べに来いよ"], ["hajime", "（次は、俺の一台が選ばれるように）"]],
    draw: [["naru", "甲乙つけがてえな。……よし、次で決めようぜ"]],
  },
  adam: {
    win: [["adam", "参ったな。……常連の顔が、目に浮かぶ一台だった"], ["hajime", "（アダムさんに勝てた。でも、気を抜くな）"]],
    lose: [["adam", "悪くない。だが『いつもの』には、まだ届いておらん"], ["hajime", "（また来ます。今度は選ばれる一台を）"]],
    draw: [["adam", "ふむ。客も迷うだろうな。……次で決めよう"]],
  },
  minto: {
    win: [["minto", "えーっ、はじめくんの勝ち？ ……悔しいけど、おかわりしたいやつだった♡"], ["hajime", "（みんとに勝った。……指名料は、なしでいいよ）"]],
    lose: [["minto", "みんとの勝ちっ。……でも、はじめくんの、途中の香り好きだったよ？"], ["hajime", "（次は最後まで、おかわりされる一台を）"]],
    draw: [["minto", "どっちもおかわり、だって。これって引き分け？ もう一回しよ？"]],
  },
  ageha: {
    win: [["ageha", "うそ、ハジメっちの勝ち？ ……うち、ちょっと悔しいかも"], ["hajime", "（あげはさんに勝てた。……答え合わせ、合格かな）"]],
    lose: [["ageha", "うちの勝ちー。でもハジメっちの、友達が『もう一口』って言ってたよ？"], ["hajime", "（また作ってこよう。今度は俺のが選ばれるように）"]],
    draw: [["ageha", "えー、決まんないじゃん。次、もう一台ずつね？"]],
  },
  kumicho: {
    win: [["kumicho", "やるじゃねえか、あんちゃん。客の肩の力が、すっと抜けてたよ"], ["hajime", "（神崎さんに勝てた。……稽古の成果かな）"]],
    lose: [["kumicho", "惜しいねえ。でも、悪い煙じゃなかったよ。また稽古といきやしょう"], ["hajime", "（次は、もっとくつろげる一台を）"]],
    draw: [["kumicho", "こりゃあ、甲乙つけられねえや。次で決めやしょう"]],
  },
  kuraudo: {
    win: [["kuraudo", "……いい音だった。俺のより、残る一台だった"], ["hajime", "（クラウドさんに勝てた。……この曲、また聴きたいな）"]],
    lose: [["kuraudo", "……まだ、最初の音だけだ。続きは、また今度"], ["hajime", "（次は最後の音まで、香りで追いかけよう）"]],
    draw: [["kuraudo", "……甲乙、つけがたい。次で決めよう"]],
  },
  ayatori: { win: [["ayatori", "噂より、腕のほうが先に広まっちゃったね"]], lose: [["ayatori", "『真の男』は、まだ先みたいだね"]], draw: [["ayatori", "どっちの噂を流そうか。もう一台、決めに行こう"]] },
  steve: { win: [["steve", "ノー、ノー……参った。レモンの立ち上がり、俺より早かった"]], lose: [["steve", "悪くない。でも二口目で、差が出たな"]], draw: [["steve", "タイマーは同じだ。次は二口目を比べよう"]] },
  volk: { win: [["volk", "……条件は同じだった。つまり、腕の差だ。認めよう"]], lose: [["volk", "室温は味方しなかった、とは言わない。今日は俺の精度が上だった"]], draw: [["volk", "数字は同じだ。条件を変えず、もう一度測ろう"]] },
  da_silva: { win: [["da_silva", "負けたのに楽しいとはな！ いいフェスタだ！"]], lose: [["da_silva", "まだまだ！ フェスタはこれからだぜ"]], draw: [["da_silva", "同点か！ いいぞ、もっと盛り上げようぜ！"]] },
  sheikh: { win: [["sheikh", "……ほう。受け止めきれなかったか。いや、見事だ"]], lose: [["sheikh", "急ぐ煙ではなかった。だが、私の煙はもっと遠くまで届く"]], draw: [["sheikh", "君の全力が届いた。もう一度、並べてみよう"]] },
  master_hookah: { win: [["master_hookah", "ふむ。客の肩が、君の煙で落ちたな"]], lose: [["master_hookah", "悪くはない。だが呼吸の半拍、遅れたな"]], draw: [["master_hookah", "客はどちらでも休めると言う。次を見よう"]] },
  dr_charcoal: { win: [["dr_charcoal", "……データに無い負け方だ。いや、あるな。『美味い』というやつだ"]], lose: [["dr_charcoal", "ほらね、数字は裏切らない"], ["dr_charcoal", "……その計測器？ それ作ったの、俺だもん"]], draw: [["dr_charcoal", "同値か。条件を揃えて、もう一度計測しよう"]] },
};
const GENERIC_LINES = {
  win: [[null, "一台勝負は、はじめの勝ちだった。"]],
  lose: [[null, "一台勝負は、相手の勝ちだった。……また挑もう。"]],
  draw: [[null, "甲乙つけがたい一台勝負だった。"]],
};
/** 勝敗のあとの場面の行（{ speaker, text } の配列）。 */
export function rivalBattleResultLines(who, result) {
  const rows = RESULT_LINES[who]?.[result] || GENERIC_LINES[result] || [];
  return rows.map(([speaker, text]) => (speaker ? { speaker, text } : { text }));
}

/**
 * バトルの一連（VS演出 → 制作 → 判定 → 記録 → 結果の場面）。中断・キャンセルされたら null（記録はしない）。
 * isCurrent は呼び出し側の進行確認。bg は結果の場面の背景。
 */
export async function runRivalBattle(who, { isCurrent = null, bg = null } = {}) {
  const owner = state;
  if (!owner || rivalBaseline(who, owner) == null || battleBeatenThisChapter(owner, who)) return null;
  const chapter = owner.chapter, day = owner.day, slot = owner.slot;
  const current = () => state === owner && owner.chapter === chapter && owner.day === day && owner.slot === slot && (!isCurrent || isCurrent());
  if (who === "dr_charcoal" && !owner.flags?._battle_promises?.dr_charcoal) {
    const { play } = await import("../vn/engine.js");
    const scene = DB.dialogues.battle_promise_dr_charcoal;
    if (!scene || !current()) return null;
    const reply = await play(scene, { bg });
    if (!current() || !reply || reply.cancelled) return null;
    (owner.flags._battle_promises ||= {}).dr_charcoal = true;
    save();
  }
  const { playDuel } = await import("../chapters/battle-versus.js");
  await playDuel(who, current);
  if (!current()) return null;
  const { runFullPractice } = await import("../craft/practice.js");
  if (!current()) return null;
  let cs = null;
  try {
    cs = await runFullPractice({ kind: "rival_battle", orderId: `rival_${who}`,
      note: chapter >= 5 ? `${realName(who)}との一台勝負` : `${realName(who)}との一台勝負（練習試合）`,
      isCurrent: current });
  } catch (error) {
    if (error.name === "AbortError") return null;
    throw error;
  }
  if (!current() || !cs || cs.cancelled) return null;
  const match = judgeRivalBattle(cs, cs.failed ? null : computeShisha(cs), who, owner);
  if (!match) return null;
  await showRivalJudgement(who, cs, match);
  if (!current()) return null;
  if (match.result === "win") awardBattleWin(who);
  save();
  const lines = rivalBattleResultLines(who, match.result);
  if (lines.length && current()) {
    const { play } = await import("../vn/engine.js");
    if (current()) await play({ dialogue_id: `rival_battle_result_${who}`, lines, branches: {} }, { bg });
  }
  return match;
}
