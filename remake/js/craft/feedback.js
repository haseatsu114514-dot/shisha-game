// 工程の成績を、記号と見守る人物の短い一言で伝える。
import { state } from "../core/state.js";
import { DB } from "../core/data.js";
import { careRounds, tournamentFormat } from "./tournament-format.js";
import { recordedTemperatureStates } from "./temperature-records.js";
import { tastingAt, tastingFocus } from "./tasting.js";

/** 自主練の内心も、他の台詞と同じ正本JSONから読む。 */
export function innerVoiceLine(step, kind) {
  return (DB.dialogues[`craft_inner_${step}_${kind}`] || DB.dialogues[`craft_inner_default_${kind}`])?.lines[0]?.text || "";
}

export function evaluationOf(score) {
  return score >= 90 ? { mark: "◎", tone: "bright", index: 0, kind: "just", label: "とても良い" }
    : score >= 65 ? { mark: "○", tone: "warm", index: 1, kind: "good", label: "良い" }
      : { mark: "△", tone: "quiet", index: 2, kind: "bad", label: "次は整えよう" };
}

const COMMENTS = {
  sumi: {
    holes: ["いいぞ。空気の通り道が揃ってる", "穴は開いたな。間隔を揃えるともっといい", "少し偏ったな。次に作る時は、目印と間隔をよく見よう"],
    heat: ["いい火だ。全面がきれいに熾きてる", "悪くねえ。フラッシュの合図を、もう一度見とけ", "取り出す時機を確かめよう。炭がフラッシュするのが目印だ"],
    steam: ["落ち着いて待てたな。その調子だ", "少し揺れたが、踏ん張ったな", "気が散ったな。息を整えていこう"],
    pull: ["いい頃合いだ。これなら出せる", "よし。次も熱を見ながら整えてみろ", "熱が合わなかったな。焦らず一口ずつだ"],
    care: ["最後まで守ったな。いい仕事だ", "立て直せたな。次も熱を見ていこう", "次は熱の流れを一つずつ確かめよう"],
    default: ["いい手つきだ。その調子でいこう", "悪くねえ。落ち着いて続けろ", "焦らなくていい。一つずつ確かめよう"],
  },
  dr_charcoal: {
    holes: ["穴の間隔が均一です。いい状態ですね", "通り道はできています。次は間隔も揃えましょう", "偏りが見えますね。次に作る時は、目印と間隔を確かめましょう"],
    heat: ["全面が均一に熾きています。いい状態です", "火は入っています。取り出す時機も確かめましょう", "取り出す時機に偏りがありますね。黒い面が残っていないか確かめましょう"],
    care: ["最後まで温度が安定していますね", "立て直せています。次は変化を早めに見ましょう", "熱の振れが大きいですね。一手ずつ確かめましょう"],
    default: ["いい状態です。丁寧な手順ですね", "形になっています。もう少し整えてみましょう", "一度手順を確かめましょう。まだ調整できます"],
  },
  samechan: {
    heat: ["火が落ち着いたのう。客はもう最初の一口を待っておるぞ", "慌てず、火が落ち着いてから頼むぞ", "席の方まで焦げが来ぬよう、火を見ておくのじゃ"],
    pull: ["一口目から香りがすっと抜けるのう。もう一口くれぬか", "香りは届いたぞ。次に吸う頃も残っているかのう", "熱が先に来ると客はホースを置いてしまうぞ。急がずいくのじゃ"],
    care: ["置いたホースに、また手が伸びる。いい煙じゃのう", "少し待ってから、香りが戻るかもう一口じゃ", "吸い終わりに重さが残るのう。次は軽く抜けるところを見たいぞ"],
    default: ["もう一口、吸いたくなる煙じゃ", "次に手を伸ばしたくなるか、見ておるぞ", "慌てんでよい。まだ一口目はこれからじゃ"],
  },
  uezono: {
    steam: ["お、落ち着いてるねえ！ 続きも楽しみだ", "踏ん張ったねえ。そのままいこう", "ちょっと力が入ってるねえ。肩の力を抜こうか"],
    pull: ["シーシャはおいしいねえ！ いい温度だ", "いいねえ。次は温度をもっと揃えたいね", "少し熱が合わなかったねえ。次は一口ずついこう"],
    default: ["お、いいねえ！ 続きが楽しみだ", "いいねえ。そのまま丁寧にいこう", "一つずつ整えていこうか。まだこれからだよ"],
  },
  emil: {
    steam: ["待つところまで、手順が通っている", "熱は入っている。次の一口も見よう", "急いで触れたな。葉の時間を確かめたい"],
    pull: ["最初の煙と、奥の味がつながった", "煙は出た。次は続く味を見せてくれ", "熱が合っていない。もう一口ずつ確かめよう"],
    default: ["手に理由がある。続けてくれ", "形は見えた。最後まで確かめよう", "まだ直せる。一つずつ見よう"],
  },
  sensu: {
    default: ["……手元が落ち着いている。そのまま続けなさい", "形にはなっている。最後まで見よう", "……急ぐな。まず一つずつ整えなさい"],
  },
  // 第4章のゲスト審査員。FESTAで話した時と同じ、くだけた短い口調。
  da_silva: {
    holes: ["いいな、通り道、揃ってる。煙が気持ちよく抜けるぞ", "穴は開いた。間隔、揃えば、もっと軽くなる", "通り道が偏ってる。吸う人が引っかかるぞ"],
    heat: ["炭が全面で笑ってる。いい火だ", "火は入った。取り出す瞬間、もう一回見とけ", "火の入りがまだらだ。炭の顔を見てやれ"],
    care: ["最後まで楽しく吸える熱だ。いいフェスタだった", "途中で戻したな。客は見てるぞ、ちゃんと", "熱が暴れてる。客の顔を見る前に、台を見ろ"],
    default: ["いいね、手が迷ってない", "悪くない。もう一段、楽しくできる", "固くなってるぞ。息、吐いとけ"],
  },
};

export function feedbackLine(id, step, evaluation) {
  if (id === "hajime") return innerVoiceLine(step, ["excellent", "good_result", "retry"][evaluation.index]);
  const voice = COMMENTS[id] || COMMENTS.sumi;
  return (voice[step] || voice.default)[evaluation.index];
}

/** 第1章結果表の上園。完成品の品質点を、温度の成否に読み替えない。 */
export function judgeComment(cs) {
  const temperatures = recordedTemperatureStates(cs);
  if (temperatures.every(value => value === true)) {
    const care = careRounds(cs) === 1 ? "その後の調整" : `${careRounds(cs)}回の調整`;
    return `提供も${care}も、いい温度だったねえ`;
  }
  if (temperatures.includes(false) && temperatures.at(-1) === true && tastingAt(cs, temperatures.length)?.heat === "ideal") {
    return "熱を立て直して、最後はいい頃合いだったねえ";
  }
  if (temperatures.some(value => value === false)) return "温度が合わなかったところがあるねえ。次は一口ずついこう";
  return feedbackLine("uezono", "default", evaluationOf(cs?.parts?.shisha || 0));
}

// 試喫した時点での感想と、結果表で振り返る一言。勝敗・得票や、記録のない操作の原因は断定しない。
// 技術の評価と吸い感の好みは別。ここでは軽い・重い、濃い・薄いを良し悪しに読み替えない。
export function judgeTastingNote(cs, judge, round = tastingFocus(cs, judge)) {
  if (!cs?.tastingVersion || !round || round !== tastingFocus(cs, judge)) return null;
  const cup = tastingAt(cs, round);
  if (!cup) return null;
  const note = (item, ballot, text) => ({ item, ballot, text });
  const finalCare = `care${careRounds(cs)}`;
  const weak = key => evaluationOf(cup[key]).kind === "bad";
  const hot = cup.heat === "hot", cool = cup.heat === "cool";
  switch (judge) {
    case "uezono":
      if (hot) return note("aroma", "一口目、香りより熱が先に来たねえ", "香り：熱に隠れたのが惜しいねえ");
      if (cool) return note("aroma", "少しぬるくて、まだ香りが開かないねえ", "香り：一口目にもう少し熱が欲しいねえ");
      if (weak("aroma")) return note("aroma", "鼻に抜ける香りをもう少し楽しみたいねえ", "香り：主役の葉をもう少し立てようか");
      if (weak("taste")) return note("taste", "香りはいいねえ、味の輪郭があと一歩かな", "味：葉の持ち味をもう少し出したいねえ");
      return note(null, "一口目から香りも味もくっきりだねえ", "香味：何を味わってほしいか伝わったよ");
    case "dr_charcoal":
      if (hot) return note("care1", "調整後の一口、喉に熱が残りますね", "調整1：熱を少し逃がしましょう");
      if (cool) return note("care1", "調整後の熱がまだ足りませんね", "調整1：熱の戻りを待ちましょう");
      if (cup.recovered) return note(null, "一度の調整で、適温に戻せましたね", "熱の回復：一度目の調整が効きましたね");
      if (weak("heatStability")) return note("heatStability", "適温を保てるよう、熱の揺れを抑えましょう", "熱の安定：炭の熱を均等にしましょう");
      return note(null, "調整を挟んでも、熱が安定していますね", "熱の安定：落ち着いた火加減でしたね");
    case "sensu":
      if (hot) return note(finalCare, "……この熱では、客は途中で手を止める", `調整${careRounds(cs)}：喉に残る熱を抑えなさい`);
      if (cool) return note(finalCare, "……最後の一口まで、熱を届かせなさい", `調整${careRounds(cs)}：もう少し温かさを保ちなさい`);
      if (weak("draw")) return note("draw", "……客が力まずに吸い続けられるか考えなさい", "吸い心地：煙の通りを整えなさい");
      if (cup.faded || weak("duration")) return note("duration", "……最初の狙いを、最後の一口まで通しなさい", "持ち：席で過ごす時間も考えなさい");
      return note(null, "……最後まで、自然にホースに手が伸びた", "吸い心地：客のペースで楽しめる一台だ");
    case "samechan":
      if (hot) return note(finalCare, "吐いたあと、喉に熱が残るのう", "余韻：最後の熱を少し引いてほしいぞ");
      if (cool) return note(finalCare, "冷めると余韻まで寂しくなるのう", "余韻：最後も温かいと嬉しいのう");
      if (cup.faded || weak("aroma")) return note("aroma", "ホースを置く頃にも香ってほしいのう", "香り：吸い終わりにも残しておくれ");
      if (weak("duration")) return note("duration", "もう少し余韻に浸っていたいのう", "余韻：席でゆっくり楽しみたいのじゃ");
      return note(null, "ホースを置いたあとも、ふわっと香るのう", "余韻：もう一口ほしくなるのじゃ");
    case "emil": {
      const time = tournamentFormat(cs)?.minutes;
      if (hot) return note(finalCare, "熱が強くて、奥の香りを追いにくいな", `調整${careRounds(cs)}：葉の香りを熱で隠さないでくれ`);
      if (cool) return note(finalCare, "熱が足りず、葉の香りが遠いな", `調整${careRounds(cs)}：香りが開くまで熱を戻そう`);
      if (cup.faded || weak("aroma")) return note("aroma", "最後の一口にも、葉の香りを残してくれ", "香り：最後の調整で葉をいたわろう");
      if (weak("duration")) return note("duration", "もう少し長く、この香りと付き合いたい", "持ち：次の一口まで味をつなげよう");
      return note(null, time ? `${time}分経っても、葉の香りが生きている` : "二度整えても、葉の香りが生きている", "持ち：終わりまで葉の個性がよく出た");
    }
    case "da_silva":
      if (hot) return note("heatStability", "一口目、熱が前に出すぎたぞ！", "火：最初の熱、少し抑えようぜ");
      if (cool) return note("heatStability", "一口目、もうちょっと熱ほしいな", "火：煙が温まるまで待とうぜ");
      if (weak("smoke")) return note("smoke", "一口目、もっと客を驚かせたいな！", "煙：最初のひと吸いが勝負だぞ");
      if (weak("heatStability")) return note("heatStability", "この一口、火が落ち着けばもっといいぞ！", "火：炭の熱、そろえてみようぜ");
      return note(null, "おっ、一口目から客の顔が上がる煙だ！", "煙：最初のひと吸いで心つかんだぞ");
    default: return null;
  }
}

// 試喫の記録がない台。COMMENTS・WATCHと大会台詞の口調を使い、未記録の失敗原因は断定しない。
// 工程（穴・炭・調整）の一言と、完成品の中身（香り・味の濃さ・持ち・熱の安定・焦げやすさ・煙・吸い心地）の一言。
// 完成品の中身は、その審査員の見る所の2つだけを持つ。チャコール博士は味そのものを評さない（character_profiles）。
export const JUDGE_DEDUCTION_LINES = {
  samechan: {
    holes: "穴：力を入れずに吸える通り道が欲しいのう",
    heat: "炭：香りより先に熱が来ぬようにな",
    shisha: "完成品：一口目で何の香りが届くか、確かめるのじゃ",
    care1: "調整1：ホースを置く間にも香りが残るとよいのう",
    care2: "調整2：吸い終わりは軽く抜けてほしいぞ",
    aroma: "香り：一口目の輪郭をもう少し出せそうじゃ",
    draw: "吸い心地：もう少し軽く吸えると長居できるのう",
    clear: "吸い心地：ホースを置いても、もう一口ほしくなるのう",
  },
  uezono: {
    holes: "穴：次は間隔を揃えてみようか",
    heat: "炭：取り出す頃合いを見てみようか",
    shisha: "完成品：配合と仕上がりを見直そうか",
    care1: "調整1：炭の交換を見直したいねえ",
    care2: "調整2：後半の熱も確かめたいねえ",
    aroma: "香り：もう一段、立ってほしいねえ",
    taste: "味の濃さ：もう少し厚みがほしいねえ",
    clear: "味：言うことなし、おいしいねえ",
  },
  dr_charcoal: {
    holes: "穴：目印と間隔を確かめましょう",
    heat: "炭：全面の熾き具合を確かめましょう",
    shisha: "完成品：配合と熱のつながりを見ましょう",
    care1: "調整1：交換する炭の数を見直しましょう",
    care2: "調整2：葉の残りと熱を確かめましょう",
    heatStability: "熱の安定：揺れをもう一段抑えましょう",
    safety: "焦げやすさ：熱の当たり方を見直しましょう",
    clear: "火：熱の扱いに減点はありません",
  },
  sensu: {
    holes: "穴：急がず、間隔を揃えなさい",
    heat: "炭：取り出す時機を見直しなさい",
    shisha: "完成品：配合の狙いを最後まで通しなさい",
    care1: "調整1：一手ずつ熱を確かめなさい",
    care2: "調整2：最後まで葉と熱を見なさい",
    smoke: "煙：もっと煙に語らせなさい",
    draw: "吸い心地：引っかかりを取りなさい",
    clear: "煙：減点なし、そのまま進みなさい",
  },
  emil: {
    holes: "穴：通り道の間隔を確かめたい",
    heat: "炭：取り出す瞬間をもう一度見よう",
    shisha: "完成品：配合から続く味を見せてくれ",
    care1: "調整1：炭を換えた後の変化を見よう",
    care2: "調整2：葉の残りと熱を最後まで見よう",
    aroma: "香り：奥の味までつなげてくれ",
    duration: "持ち：続く味をもっと見せてくれ",
    clear: "味：最初から奥まで、減点はない",
  },
  da_silva: {
    holes: "穴：目印を見て、間隔を揃えようぜ",
    heat: "炭：フラッシュの合図を見とけ",
    shisha: "完成品：配合と仕上がり、もう一段だ",
    care1: "調整1：炭の交換、焦らず見直そうぜ",
    care2: "調整2：後半の葉と熱も見てやれ",
    heatStability: "熱の安定：最後まで楽しく吸わせろ",
    safety: "焦げやすさ：熱が暴れてる、台を見ろ",
    clear: "火：減点なし、最高のフェスタだ",
  },
};

/**
 * 審査員の見る所（結果の一言の表示専用。採点・票は変えない）。
 * steps: 工程の重み。上園・博士・千翠は第1章の審査の重み（ch1-votes.js の CH1_WEIGHTS）、
 *   エミル・太陽は第4章の重み（ch4-tournament-state.js の CH4_JUDGE_WEIGHTS から最終総合の分を除く）。
 * cup: 完成品の中身のうち、その審査員が見る2つ。上園・博士・千翠は桜井式の提供の回（SAKURAI.serve）から
 *   提供の一口を除いたもの。エミルは続く味（香り・持ち）、太陽は第4章で博士に代わって火（熱の安定・焦げにくさ）。
 * 完成品の重みは2つの中身へ半分ずつ分ける。safety は 100−焦げやすさ。
 */
export const JUDGE_VIEWS = Object.freeze({
  samechan: Object.freeze({ axis: "香りと吸い心地", steps: Object.freeze({ holes: 10, heat: 10, shisha: 25, care1: 20, care2: 30 }), cup: Object.freeze(["aroma", "draw"]) }),
  uezono: Object.freeze({ axis: "味", steps: Object.freeze({ holes: 15, heat: 15, shisha: 30, care1: 20, care2: 20 }), cup: Object.freeze(["aroma", "taste"]) }),
  dr_charcoal: Object.freeze({ axis: "火", steps: Object.freeze({ holes: 20, heat: 30, shisha: 10, care1: 20, care2: 20 }), cup: Object.freeze(["heatStability", "safety"]) }),
  sensu: Object.freeze({ axis: "煙", steps: Object.freeze({ holes: 20, heat: 20, shisha: 20, care1: 20, care2: 20 }), cup: Object.freeze(["smoke", "draw"]) }),
  emil: Object.freeze({ axis: "続く味", steps: Object.freeze({ holes: 15, heat: 15, shisha: 15, care1: 15, care2: 25 }), cup: Object.freeze(["aroma", "duration"]) }),
  da_silva: Object.freeze({ axis: "火", steps: Object.freeze({ holes: 15, heat: 25, shisha: 15, care1: 15, care2: 15 }), cup: Object.freeze(["heatStability", "safety"]) }),
});

const NEUTRAL_ITEMS = [
  ["holes", "穴あけに減点、目印と間隔を確かめよう"],
  ["heat", "炭焼きに減点、取り出す頃合いを確かめよう"],
  ["shisha", "完成品に減点、配合と仕上がりを見直そう"],
  ["care1", "調整1に減点、炭の交換と熱の変化を見よう"],
  ["care2", "調整2に減点、後半の葉と熱の変化を見よう"],
  ["care3", "調整3に減点、最後まで葉と熱の変化を見よう"],
];
const deductionItems = count => NEUTRAL_ITEMS.slice(0, 3 + count);
const NO_RECORD = "工程の記録がなく、減点項目は確認できない";

/** 完成品の中身（0〜100、高いほど良い）。焦げやすさは焦げにくさへ読み替える。 */
function cupFacet(stats, key) {
  if (key === "safety") return Number.isFinite(stats?.burnRisk) ? 100 - stats.burnRisk : NaN;
  return stats?.[key];
}

/**
 * 審査員ごとの見る所で、いちばん点を落とした所を一つ挙げる（表示専用。採点・票・保存は変えない）。
 * 工程は（100−点）×その審査員の重み、完成品は見る所の2つの中身ごとに（100−値）×完成品の重みの半分で比べる。
 * 同じ大きさなら穴・炭・完成品の中身（見る所の順）・調整（実施順）の順。完成品の中身の記録が無い古い台は完成品の点で比べる。
 * 審査員を指定しない時（未知の審査員を含む）は、今までどおり採点の重みで全員共通の一つを挙げる。
 */
export function judgeDeductionReason(cs, judgeId) {
  const tasting = judgeTastingNote(cs, judgeId);
  if (tasting) return { item: tasting.item, text: tasting.text };
  const view = JUDGE_VIEWS[judgeId];
  return view ? judgeViewReason(cs, judgeId, view) : neutralDeductionReason(cs);
}

function judgeViewReason(cs, judgeId, view) {
  const skipped = cs?.foilSkipped || cs?.holes?.skipped;
  const lines = JUDGE_DEDUCTION_LINES[judgeId];
  const facets = view.cup.map(key => [key, cupFacet(cs?.stats, key)]);
  const cupRecorded = facets.every(([, value]) => Number.isFinite(value));
  const candidates = [];
  // 1回だけの時は前後半をまとめ、3回の時は第4章と同じく後半の枠を2回に分ける。
  const count = careRounds(cs);
  const weights = { ...view.steps };
  if (count === 1) weights.care1 += weights.care2;
  if (count === 3) weights.care2 = weights.care3 = view.steps.care2 / 2;
  for (const [item] of deductionItems(count)) {
    const weight = weights[item];
    if (item === "holes" && skipped) continue;
    if (item === "shisha" && cupRecorded) {
      for (const [key, value] of facets) candidates.push([key, Math.max(0, 100 - value) * weight / facets.length]);
      continue;
    }
    const score = cs?.parts?.[item];
    if (Number.isFinite(score)) candidates.push([item, Math.max(0, 100 - score) * weight]);
  }
  if (!candidates.length) return { item: null, text: NO_RECORD };
  let worst = null, maxLoss = 0;
  for (const [item, loss] of candidates) if (loss > maxLoss) { maxLoss = loss; worst = item; }
  return worst ? { item: worst, text: worst === "care3" ? lines.care2.replace("調整2", "調整3") : lines[worst] } : { item: null, text: lines.clear };
}

// 審査員を指定しない時の一つ。同点は穴・炭・完成品・調整（実施順）の順。
function neutralDeductionReason(cs) {
  const skipped = cs?.foilSkipped || cs?.holes?.skipped;
  const count = careRounds(cs);
  let worst = null, maxLoss = 0, recorded = 0;
  for (const [item, text] of deductionItems(count)) {
    if (item === "holes" && skipped) continue;
    const score = cs?.parts?.[item];
    if (!Number.isFinite(score)) continue;
    recorded++;
    // 共通の助言は調整2回分の重みを分配。穴あけ省略の第1章大会だけ完成品を倍にする。
    const weight = item.startsWith("care") ? 2 / count
      : skipped && (cs.chapter ?? state?.chapter) === 1 && cs.mode === "tournament" && item === "shisha" ? 2 : 1;
    const loss = Math.max(0, 100 - score) * weight;
    if (loss > maxLoss) { maxLoss = loss; worst = { item, text }; }
  }
  if (worst) return worst;
  return { item: null, text: recorded ? "記録のある工程は減点なし、丁寧に仕上げたね" : NO_RECORD };
}

// 判定前の「見ている」間に出す一言。地の文の説明ではなく、本人が話す体で短く。
const WATCH = {
  sumi: { vent: "迷ったら蓋の通気は開けとけ。閉じると熱がこもる", default: "手元を見ているぞ。落ち着いていけ" },
  dr_charcoal: {
    setup: "水の加減、見ていきますね", pack: "詰め方を見ていきます", holes: "穴の配置を見ていきましょう",
    vent: "蓋の通気で熱の逃げ方が変わります",
    heat: "炭の熾き具合を見ていきます", place: "炭の置き方を見てみましょう", care: "ここからの熱の管理を見ていきます",
    default: "ここからの手順を見ていきますね",
  },
  samechan: { mix: "一口目にどんな香りが立つかのう", steam: "……", pull: "まず一口目の香りを確かめるぞ", default: "わしは審査席から見ておるぞ" },
  uezono: { steam: "さて、蒸らしだねえ。楽しみだ", pull: "どんな味になるか見てみよう", default: "ここからだねえ、楽しみにしてるよ" },
  emil: { mix: "……配分を見ている", steam: "……葉の時間を見ている", pull: "……味の変化を見ている", default: "……ここからを見ている" },
  sensu: { care: "……ここからの手際を見ていよう", default: "……ここからを見ていよう" },
  da_silva: { holes: "さて、通り道の作り方だ", vent: "蓋を閉じれば熱が残るぞ", heat: "炭、見せてもらうぞ", default: "審査席から見てるぞ" },
};

export function watchLine(id, step) {
  const voice = WATCH[id] || WATCH.sumi;
  return voice[step] || voice.default;
}

const LIVE = {
  sumi: {
    holes: ["その間隔だ。いい手つきだな", "少し手が詰まったか。落ち着いて続けろ"],
    heat: ["白っぽい灰が全体にまわってるな", "取り出した炭の焼け具合を確かめよう"],
    steam: ["……", "……"],
    pull: ["煙が落ち着いてきたな", "口に来る熱を、もう一度確かめてみろ"],
    care: ["煙が揃ってきたな", "熱が揺れてるな。落ち着いて見よう"],
    default: ["いい手つきだ。続けてみろ", "焦らなくていい。丁寧にいこう"],
  },
  dr_charcoal: {
    holes: ["空気の通り道が揃ってきましたね", "穴の間隔に少し偏りが見えますね"],
    heat: ["全面に熱が入ってきていますね", "炭の中と表面では、温まり方が違いますね"],
    care: ["温度が落ち着いてきましたね", "熱の流れが変わりましたね"],
    default: ["手順が落ち着いていますね", "少し手が急いでいるようですね"],
  },
  samechan: {
    steam: ["……", "……"],
    pull: ["香りがすっと来たのう", "次の一口で香りがどう変わるかのう"],
    default: ["うむ、手元を見ておるぞ", "慌てぬでよい。一口目は待っておるぞ"],
  },
  uezono: {
    steam: ["……", "……"],
    pull: ["いい煙が上がってきたねえ！", "熱の入り方が変わってきたねえ"],
    default: ["お、いい手つきだねえ", "ちょっと力が入っているねえ"],
  },
  emil: {
    steam: ["……葉を待っている", "……熱の動きを見ている"],
    pull: ["奥の味まで届いてきた", "熱の変化を確かめよう"],
    default: ["理由のある手つきだ", "急がず、台を見よう"],
  },
  sensu: {
    default: ["……手元は落ち着いているな", "……急ぐ必要はない"],
  },
  da_silva: {
    holes: ["おっ、揃ってきた", "急ぐな、まだ間に合う"],
    heat: ["いい赤だ", "炭の色、もう一回見ろ"],
    default: ["いいぞ、その調子", "肩の力、抜いとけ"],
  },
};

// 操作の説明を口にするのはチュートリアルのスミさんだけ。
const TUTORIAL_GUIDES = {
  holes: "配置を選んで、光る目印で押せ。選んだ配置を開け終えたら仕上げだ",
  heat: "炭がフラッシュしたらタッチしろ。3つとも取り出したら完了だ",
  steam: "……", // SF17・25: 蒸らし中は表情と心拍で示し、操作・呼吸を説明しない。
  pull: "針を止めて吸い方を決めろ。2回以上吸え。温度計は緑で合格、虹が理想だ",
  care: "焼き足す炭の数を決めて熱を整えろ。戻す前に確かめたければ一口だ",
};
const TUTORIAL_LIVE = {
  holes: ["その調子だ。目印と重なる瞬間を狙え", "次の目印を見よう。焦らずタイミングを合わせろ"],
  heat: ["その赤だ。残りの炭も全面の色を見て押せ", "取り出した炭と、まだ焼いている炭の色を見比べろ"],
  steam: ["……", "……"],
  pull: ["味が整ったら、キープの中央で温度を保てるぞ", "まだ合わせられる。キープ左で微減、右で微増だ"],
};
export const tutorialGuide = step => TUTORIAL_GUIDES[step] || "";

export function commentaryLine(id, step, positive, { tutorial = false } = {}) {
  if (id === "hajime") return innerVoiceLine(step, positive ? "good" : "bad");
  if (tutorial && id === "sumi" && TUTORIAL_LIVE[step]) return TUTORIAL_LIVE[step][positive ? 0 : 1];
  const voice = LIVE[id] || LIVE.sumi;
  return (voice[step] || voice.default)[positive ? 0 : 1];
}
