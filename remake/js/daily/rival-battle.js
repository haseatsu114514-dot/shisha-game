// ライバルとの1対1のシーシャバトルの本体（Issue #5239）。地図のVSの入口（daily/battle-trial.js）から呼ばれる。
// VS演出 → 実制作 → 常連3人による投票。第1章DAY7のなるへの挑戦（chapters/naru-match.js・#5938）も、ここを通る。
// - 勝つと経験値をもらい、心得の盤のライバルマスを解放する。勝った相手との再戦は次の周回から。
// - 同票は決選で決着。負けは記録も消費もなく、また挑める。
// - 第5章では「練習」「リハーサル」の言い回しを使わない。
// 日・体力・お金・素材は変えない（制作は素材を消費しない形で回す）。
import { state, save } from "../core/state.js";
import { DB, faceIconUrl, realName } from "../core/data.js";
import { clamp } from "../core/util.js";
import { gainExp } from "../core/growth.js";
import { gainBattleMastery } from "../core/flavor-mastery.js";
import { notifyMastery } from "../core/mastery-notice.js";
import { recordRivalWin } from "../core/growth-lessons.js";
import { growthLesson, precisionBonuses } from "../core/growth-effects.js";
import { castRivalBallots } from "./rival-ballot.js";
import { battleBeatenThisCycle } from "./battle-trial.js";
import { craftTest } from "../craft/test-controls.js";
import { computeShisha } from "../craft/score.js";
import { practiceScore } from "../craft/practice-score.js";
import { isRainbowTemperature, nearRainbowSide, temperatureBands } from "../craft/temperature-model.js";
import { NARU_MATCH_BASELINE, NARU_MATCH_DRAW_MARGIN } from "../chapters/naru-match.js";

// 地図の一台勝負だけの基準点。相手ごとの得意分野は常連の票にも反映される。
export const RIVAL_BATTLE_BASE = Object.freeze({
  naru: 93, adam: 92, minto: 92,
  ageha: 92, kumicho: 92, kuraudo: 92,
  ayatori: 92, steve: 92, volk: 92,
  sheikh: 92, master_hookah: 92, dr_charcoal: 91,
});
export const RIVAL_BATTLE_EXP = 50; // 勝利の経験値（#5239「そこそこ」）

// 第1章のなるは、最初に挑む相手。DAY7の強さのまま、負けた後の挑み直しでも変えない（#5938）。
const firstRival = (who, s) => who === "naru" && (s?.chapter || 1) === 1;

/** 相手の基準点。はじめのレベルに合わせて少しずつ上がる。相手を知らなければ null。 */
export function rivalBaseline(who, s = state, cs = null) {
  const base = RIVAL_BATTLE_BASE[who];
  if (!Number.isFinite(base)) return null;
  if (firstRival(who, s)) return NARU_MATCH_BASELINE.total;
  const level = s?.growth?.level || 1;
  const chapter = s?.chapter || 1;
  // 各章の標準レベルを中心に緩やかに上げる。周回でも基準点が満点近くに張り付かないようにする。
  const growth = clamp((level - chapter * 10) / 20, -2, .6);
  // 序盤は盤が育つ前でも、各工程をきれいに揃えれば好みによらず票を取りやすくする。
  const noviceAllowance = Math.max(0, 9 - level) * .5;
  // 適温内でも中心から離れると減点される葉は、同じ操作でも調整2回の点が下がる。
  // 相手にも同じ配合の難しさを反映。葉の割合とメーカー固有の帯幅だけを使い、
  // 装備・熟練の恩恵や、実際の温度・葉の傷みによる差はそのまま残す。
  const bands = cs?.mix && temperatureBands(cs);
  const difficulty = bands?.selected ? 7 * (1 - bands.expressionWeight) / bands.makerWidth : 0;
  return base + growth - noviceAllowance - difficulty;
}

/** 実制作から勝敗を決める（なる戦と同じ点の取り方: 穴・熱・仕上がり・調整2回の平均）。崩れた一台は負け。 */
export function judgeRivalBattle(cs, shisha, who, s = state) {
  const baseline = rivalBaseline(who, s, cs);
  if (baseline == null) return null;
  if (!cs || cs.failed) return { result: "lose", score: 0, baseline, failed: true };
  // 基準点と制作点を整数に丸めると、1レベル上がっただけで多くの票が一斉に動く。
  const score = practiceScore(cs, shisha?.craftQuality, 2);
  const steady = firstRival(who, s);
  const vote = castRivalBallots({ who, cs, shisha, score: steady ? Math.round(score) : score, baseline,
    margin: NARU_MATCH_DRAW_MARGIN, state: s, steady });
  return { ...vote, score, baseline, failed: false };
}

/** 相手ごとに初勝利とその章を記録する。次の周回では両方ともリセットする。 */
export function recordBattleWin(s, who) {
  if (!s || !Object.hasOwn(RIVAL_BATTLE_BASE, who) || battleBeatenThisCycle(s, who)) return false;
  recordRivalWin(s, who);
  return true;
}

// 一台勝負だけの掛け声。配合の確定時と最初の提供時に一言ずつ。次の工程を止めず、記録にも残さない。
const ASIDES = {
  naru: { mix: name => `${name}か。どう出す？`, pull: band => `おお、${band}で止めやがった！` },
  adam: { mix: name => `${name}か。香りが楽しみだ`, pull: band => `ほう、${band}で出すか！` },
  minto: { mix: name => `${name}だ！ 一口ちょうだい？`, pull: band => `えっ、もう${band}？ ずるーい！` },
  ageha: { mix: name => `${name}、うちも気になる！`, pull: band => `わあ、${band}！ 今の見たよ！` },
  kumicho: { mix: name => `${name}とは、粋だねえ`, pull: band => `お見事！ ${band}にぴたりだ` },
  kuraudo: { mix: name => `……${name}。どんな音になる？`, pull: band => `……おっ。${band}で決めたな` },
  ayatori: { mix: name => `${name}だね。書いておこう`, pull: band => `${band}だ。今の何口目？` },
  steve: { mix: name => `ヘイ、${name}で来たか！`, pull: band => `ワオ！ ${band}で決めたな！` },
  volk: { mix: name => `${name}か。何分蒸らす？`, pull: band => `……${band}か。正確だな` },
  sheikh: { mix: name => `${name}か。隣まで香るよ`, pull: band => `おお、${band}だ。私にも一口` },
  master_hookah: { mix: name => `${name}を選んだか。いいね`, pull: band => `ほう、${band}だ。腕がいいね` },
  dr_charcoal: { mix: name => `${name}か。炭はどうする？`, pull: band => `おお、${band}だ！ 炭を見せてくれ` },
};

export function rivalBattleAside(who, step, cs, s = state) {
  if (!Object.hasOwn(ASIDES, who) || !cs || cs.failed || cs.cancelled) return "";
  const voice = ASIDES[who];
  if (step === "mix") {
    const leaves = Object.entries(cs.mix || {}).filter(([, g]) => Number.isFinite(g) && g > 0);
    if (!leaves.length) return "";
    const [main] = leaves.sort((a, b) => b[1] - a[1])[0];
    const leaf = DB.flavorById[main];
    const name = (leaf?.short_name || leaf?.name)?.split(" ").pop();
    if (!name) return "";
    if (who === "adam" && leaves.length === 1 && cs.singleStyle && growthLesson(s, "M-S2")) return `${name}一つか。単体の美学だな`;
    return voice.mix(name);
  }
  if (step !== "pull" || !cs.pullDone || cs.pull?.failed || !Number.isFinite(cs.pull?.temp)) return "";
  // 習得しただけでは触れない。今回の制作で技が出たときは教えた本人が先に気付く。
  // なるの「配合の勘」は家で組む夜だけに効く。一台勝負では通常の金・虹に反応する。
  if (who === "kuraudo" && precisionBonuses(s, cs).crimson > 0) return "……見事な紅炎だ";
  if (who === "kumicho" && cs.steam?.zeroSteam) return "蒸らしなしも板についたねえ";
  if (who === "master_hookah" && cs.pull.dragonSmoke) return "おお、君の煙にも龍が出たね";
  // この後の調整で葉が傷むと帯が変わる。提供時の温度計と同じ境界で判定する。
  const bands = temperatureBands(cs);
  if (isRainbowTemperature(cs.pull.temp, bands)) return voice.pull("虹");
  if (nearRainbowSide(cs.pull.temp, bands)) return voice.pull("金");
  return "";
}

// 確定後の一言は、次の選択画面でスミさんと同じ欄に出す。対戦中の一台だけに渡す。
export function rivalBattleCoach(who, step, cs, s = state) {
  const text = rivalBattleAside(who, step, cs, s);
  if (!text) return null;
  const face = faceIconUrl(who, s, { style: "new" });
  return face ? { step: step === "mix" ? "pack" : "care", face, name: realName(who), text } : null;
}

// 勝敗のあとの短い場面。声は約束の場面（data/dialogue/ch1_bonds.json の battle_promise_*）に合わせる。
// 相手ごとの文が無い相手は、地の文だけの汎用で受ける。
const RESULT_LINES = {
  naru: {
    win: [["naru", "……やるじゃねえか。ノートの右側、今日からお前の場所だな"], ["hajime", "（なるさんに勝った。……この一台、覚えておこう）"]],
    lose: [["naru", "まだまだ。右側は空けとくから、また並べに来いよ"], ["hajime", "（次は、俺の一台が選ばれるように）"]],
    draw: [["naru", "いい勝負だな。……よし、次で決めようぜ"]],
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
    draw: [["kumicho", "こりゃあ、どっちも譲らねえや。次で決めやしょう"]],
  },
  kuraudo: {
    win: [["kuraudo", "……いい音だった。俺のより、残る一台だった"], ["hajime", "（クラウドさんに勝てた。……この曲、また聴きたいな）"]],
    lose: [["kuraudo", "……まだ、最初の音だけだ。続きは、また今度"], ["hajime", "（次は最後の音まで、香りで追いかけよう）"]],
    draw: [["kuraudo", "……互角だな。次で決めよう"]],
  },
};
// ノートの話（battle_promise_naru）をする前に、DAY7の続きで挑み直した時。
const NARU_BEFORE_NOTE = {
  win: [["naru", "……負けた。もう一口くれよ、どこで差がついた？"], ["hajime", "（なるさんに勝った。……この一台、覚えておこう）"]],
  lose: [["naru", "まだまだ。何度でも来いよ、また並べようぜ"], ["hajime", "（次は、俺の一台が選ばれるように）"]],
};
const GENERIC_LINES = {
  win: [[null, "一台勝負は、はじめの勝ちだった。"]],
  lose: [[null, "一台勝負は、相手の勝ちだった。……また挑もう。"]],
  draw: [[null, "一台勝負は、引き分けだった。"]],
};
/** 勝敗のあとの場面の行（{ speaker, text } の配列）。 */
export function rivalBattleResultLines(who, result, s = state, failed = false) {
  const rows = who === "naru" && s && !s.flags?._battle_promises?.naru && NARU_BEFORE_NOTE[result]
    || RESULT_LINES[who]?.[result] || GENERIC_LINES[result] || [];
  // あげはは初デート（lover_ageha_lv1）で「さん」を外す約束をしている（#5272）。
  // 交際中でその約束済みのときだけ、勝利後の内心も呼び捨てに揃える（#5591）。それ以外は現行どおり。
  const agehaCall = who === "ageha" && result === "win"
    && (s?.lovers || []).includes("ageha")
    && (s?.loverEventsSeen || []).includes("lover_ageha_lv1")
    ? "あげは" : "あげはさん";
  return rows.map(([speaker, text]) => {
    if (failed && speaker === "ageha" && result === "lose") {
      return { speaker, text: "うちの勝ちー。でも、ハジメっちの一台、うちの友達も楽しみにしてたよ！" };
    }
    const fixed = speaker === "hajime" ? text.replaceAll("あげはさん", agehaCall) : text;
    return speaker ? { speaker, text: fixed } : { text: fixed };
  });
}

/**
 * バトルの一連（VS演出 → 制作 → 判定 → 記録 → 結果の場面）。中断・キャンセルされたら null（記録はしない）。
 * isCurrent は呼び出し側（地図）の生存確認。bg は結果の場面の背景。
 * 本編の一戦（DAY7のなる）は、onDecided で勝敗と同じ保存に進行を残し、resultLines で結果の台詞を差し替える。
 */
export async function runRivalBattle(who, { isCurrent = null, bg = null, onDecided = null, resultLines = null } = {}) {
  const owner = state;
  if (!owner || rivalBaseline(who, owner) == null || battleBeatenThisCycle(owner, who)) return null;
  const chapter = owner.chapter, day = owner.day, slot = owner.slot;
  const current = () => state === owner && owner.chapter === chapter && owner.day === day && owner.slot === slot && (!isCurrent || isCurrent());
  const { playDuel, playDuelResult } = await import("../chapters/battle-versus.js");
  await playDuel(who, () => current());
  if (!current()) return null;
  const { runFullPractice } = await import("../craft/practice.js");
  let cs = null;
  try {
    cs = await runFullPractice({ kind: "rival_battle", orderId: `rival_${who}`,
      note: chapter >= 5 ? `${realName(who)}との一台勝負` : `${realName(who)}との一台勝負（練習試合）`,
      onStep: (step, craft) => { craft.rivalAside = rivalBattleCoach(who, step, craft, owner); },
      isCurrent: () => { if (!current()) throw new DOMException("Rival battle interrupted", "AbortError"); return true; } });
  } catch (error) {
    if (error?.name === "AbortError") return null;
    throw error;
  }
  if (!current() || !cs || cs.cancelled) return null;
  const match = judgeRivalBattle(cs, cs.failed ? null : computeShisha(cs), who, owner);
  if (!match) return null;
  // 試遊で明示的に開始した時だけ、経験値加算前の対戦をこのタブ内に残す。
  // 自動操作と中断は含めない。セーブ、通信、次回の勝敗には使わない。
  const trials = craftTest.rivalTrials;
  if (Array.isArray(trials) && !craftTest.auto) {
    trials.push({ chapter, day, who, level: owner.growth?.level || 1, result: match.result,
      failed: match.failed, runoff: !!match.runoff, health: cs.condition.health });
  }
  let earned = 0;
  if (match.result === "win" && recordBattleWin(owner, who)) {
    earned = gainExp(RIVAL_BATTLE_EXP, { key: "rival_battle", tag: "バトル勝利" });
    notifyMastery(gainBattleMastery(owner, cs.mix, DB.flavorById), cs.mix);
  }
  onDecided?.(match, cs);
  save();
  await playDuelResult(who, match, current);
  if (!current()) return null;
  // 先に #5603 のルーレットで発表し、勝者が分かる票の内訳はそのあとで見せる。
  if (match.ballots) {
    try {
      const { showRivalBallots } = await import("./rival-vote-show.js");
      if (!current() || !await showRivalBallots(who, match, { bg, isCurrent: current })) return null;
    } catch (error) {
      console.warn("常連の投票演出を省略しました", error);
    }
  }
  if (!current()) return null;
  const lines = [...(resultLines?.(match) || rivalBattleResultLines(who, match.result, owner, cs.failed))];
  if (match.counts) {
    const { hajime, rival, abstain } = match.counts;
    lines.push({ text: `はじめ ${hajime}票 ／ ${realName(who)} ${rival}票${abstain ? "　見送り " + abstain + "票" : ""}` });
    if (match.runoff) lines.push({ text: `決選ルーレットで、${match.result === "win" ? "はじめ" : realName(who)}の勝ち。` });
  }
  if (earned > 0) lines.push({ text: `経験値＋${earned}` });
  if (lines.length && current()) {
    const { play } = await import("../vn/engine.js");
    await play({ dialogue_id: `rival_battle_result_${who}`, lines, branches: {} }, { bg });
  }
  return match;
}

