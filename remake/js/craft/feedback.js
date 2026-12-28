// 工程の成績を、記号と見守る人物の短い一言で伝える。
import { state } from "../core/state.js";
import { DB } from "../core/data.js";
import { careRounds, tournamentFormat } from "./tournament-format.js";
import { recordedTemperatureStates } from "./temperature-records.js";
import { tastingAt } from "./tasting.js";
import { likingRemarks } from "./judge-liking.js";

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
    holes: ["いいぞ 空気の通り道が揃ってる", "穴は開いたな 間隔を揃えるともっといい", "少し偏ったな 次に作る時は 目印と間隔をよく見よう"],
    heat: ["いい火だ\n全面がきれいに熾きてる", "悪くねえ\nフラッシュの合図を もう一度見とけ", "取り出す時機を確かめよう\n炭がフラッシュするのが目印だ"],
    steam: ["落ち着いて待てたな その調子だ", "少し揺れたが 踏ん張ったな", "気が散ったな 息を整えていこう"],
    pull: ["いい頃合いだ これなら出せる", "よし 次も熱を見ながら整えてみろ", "熱が合わなかったな 焦らず一口ずつだ"],
    care: ["最後まで守ったな いい仕事だ", "立て直せたな 次も熱を見ていこう", "次は熱の流れを一つずつ確かめよう"],
    default: ["いい手つきだ その調子でいこう", "悪くねえ 落ち着いて続けろ", "焦らなくていい 一つずつ確かめよう"],
  },
  dr_charcoal: {
    holes: ["穴の間隔が均一です いい状態ですね", "通り道はできています 次は間隔も揃えましょう", "偏りが見えますね 次に作る時は 目印と間隔を確かめましょう"],
    heat: ["全面が均一に熾きています\nいい状態です", "火は入っています\n取り出す時機も確かめましょう", "取り出す時機に偏りがありますね\n黒い面が残っていないか確かめましょう"],
    care: ["最後まで温度が安定していますね", "立て直せています 次は変化を早めに見ましょう", "熱の振れが大きいですね 一手ずつ確かめましょう"],
    default: ["いい状態です 丁寧な手順ですね", "形になっています もう少し整えてみましょう", "一度手順を確かめましょう まだ調整できます"],
  },
  samechan: {
    heat: ["火が落ち着いたのう\n客はもう最初の一口を待っておるぞ", "慌てず 火が落ち着いてから頼むぞ", "席の方まで焦げが来ぬよう 火を見ておくのじゃ"],
    pull: ["一口目から香りがすっと抜けるのう もう一口くれぬか", "香りは届いたぞ 次に吸う頃も残っているかのう", "熱が先に来ると客はホースを置いてしまうぞ 急がずいくのじゃ"],
    care: ["置いたホースに また手が伸びる いい煙じゃのう", "少し待ってから 香りが戻るかもう一口じゃ", "吸い終わりに重さが残るのう 次は軽く抜けるところを見たいぞ"],
    default: ["もう一口 吸いたくなる煙じゃ", "次に手を伸ばしたくなるか 見ておるぞ", "慌てんでよい まだ一口目はこれからじゃ"],
  },
  uezono: {
    steam: ["お 落ち着いてるねえ！ 続きも楽しみだ", "踏ん張ったねえ そのままいこう", "ちょっと力が入ってるねえ 肩の力を抜こうか"],
    pull: ["シーシャはおいしいねえ！ いい温度だ", "いいねえ 次は温度をもっと揃えたいね", "少し熱が合わなかったねえ 次は一口ずついこう"],
    default: ["お いいねえ！ 続きが楽しみだ", "いいねえ そのまま丁寧にいこう", "一つずつ整えていこうか まだこれからだよ"],
  },
  emil: {
    steam: ["待つところまで 手順が通っている", "熱は入っている 次の一口も見よう", "急いで触れたな 葉の時間を確かめたい"],
    pull: ["最初の煙と 奥の味がつながった", "煙は出た 次は続く味を見せてくれ", "熱が合っていない もう一口ずつ確かめよう"],
    default: ["手に理由がある 続けてくれ", "形は見えた 最後まで確かめよう", "まだ直せる 一つずつ見よう"],
  },
  sensu: {
    default: ["……手元が落ち着いている そのまま続けなさい", "形にはなっている 最後まで見よう", "……急ぐな まず一つずつ整えなさい"],
  },
  // 第4章のゲスト審査員。FESTAで話した時と同じ、くだけた短い口調。
  da_silva: {
    holes: ["いいな 通り道 揃ってる 煙が気持ちよく抜けるぞ", "穴は開いた 間隔 揃えば もっと軽くなる", "通り道が偏ってる 吸う人が引っかかるぞ"],
    heat: ["炭が全面で笑ってる\nいい火だ", "火は入った\n取り出す瞬間 もう一回見とけ", "火の入りがまだらだ\n炭の顔を見てやれ"],
    care: ["最後まで楽しく吸える熱だ いいフェスタだった", "途中で戻したな 客は見てるぞ ちゃんと", "熱が暴れてる 客の顔を見る前に 台を見ろ"],
    default: ["いいね 手が迷ってない", "悪くない もう一段 楽しくできる", "固くなってるぞ 息 吐いとけ"],
  },
};

export function feedbackLine(id, step, evaluation) {
  if (id === "hajime") return innerVoiceLine(step, ["excellent", "good_result", "retry"][evaluation.index]);
  return commentOf(id, step, evaluation).replace("\n", " ");
}

/** 投票の画面は一文だけ話す。2文ある講評は、改行の前の一文を出す。 */
export const feedbackLead = (id, step, evaluation) => commentOf(id, step, evaluation).split("\n")[0];

function commentOf(id, step, evaluation) {
  const voice = COMMENTS[id] || COMMENTS.sumi;
  return (voice[step] || voice.default)[evaluation.index];
}

/** 第1章結果表の上園。完成品の品質点を、温度の成否に読み替えない。 */
export function judgeComment(cs) {
  const temperatures = recordedTemperatureStates(cs);
  if (temperatures.every(value => value === true)) {
    if (careRounds(cs) === 1) return "最初の一口から最後まで いい温度だったねえ";
    return `提供も${careRounds(cs)}回の調整も いい温度だったねえ`;
  }
  if (temperatures.includes(false) && temperatures.at(-1) === true && tastingAt(cs, temperatures.length)?.heat === "ideal") {
    return "熱を立て直して 最後はいい頃合いだったねえ";
  }
  if (temperatures.some(value => value === false)) return "温度が合わなかったところがあるねえ 次は一口ずついこう";
  return feedbackLine("uezono", "default", evaluationOf(cs?.parts?.shisha || 0));
}

// どの一口を話すか。採点はどの審査員も同じで、違うのは感想だけ。上園と太陽は提供、博士は最初の調整のあと、ほかは最後の一口。
const TALK_ROUND = { uezono: 1, da_silva: 1, dr_charcoal: 2 };
const talkRound = (cs, judge) => TALK_ROUND[judge] ?? 1 + careRounds(cs);

// 試喫した時点での感想と、結果表で振り返る一言。勝敗・得票や、記録のない操作の原因は断定しない。
// 出来の感想と好みは別。ここでは軽い・重い、濃い・薄いを良し悪しに読み替えない。
export function judgeTastingNote(cs, judge, round = talkRound(cs, judge)) {
  if (!cs?.tastingVersion || round !== talkRound(cs, judge)) return null;
  const cup = tastingAt(cs, round);
  if (!cup) return null;
  const note = (item, ballot, text) => ({ item, ballot, text });
  const finalCare = `care${careRounds(cs)}`;
  const weak = key => evaluationOf(cup[key]).kind === "bad";
  const hot = cup.heat === "hot", cool = cup.heat === "cool";
  switch (judge) {
    case "uezono":
      if (hot) return note("aroma", "一口目 香りより熱が先に来たねえ", "香り：熱に隠れたのが惜しいねえ");
      if (cool) return note("aroma", "少しぬるくて まだ香りが開かないねえ", "香り：一口目にもう少し熱が欲しいねえ");
      if (weak("aroma")) return note("aroma", "鼻に抜ける香りをもう少し楽しみたいねえ", "香り：主役の葉をもう少し立てようか");
      if (weak("taste")) return note("taste", "香りはいいねえ 味の輪郭があと一歩かな", "味：葉の持ち味をもう少し出したいねえ");
      return note(null, "一口目から香りも味もくっきりだねえ", "香味：何を味わってほしいか伝わったよ");
    case "dr_charcoal":
      if (hot) return note("care1", "調整後の一口 喉に熱が残りますね", "調整1：熱を少し逃がしましょう");
      if (cool) return note("care1", "調整後の熱がまだ足りませんね", "調整1：熱の戻りを待ちましょう");
      if (cup.recovered) return note(null, "一度の調整で 適温に戻せましたね", "熱の回復：一度目の調整が効きましたね");
      if (weak("heatStability")) return note("heatStability", "適温を保てるよう 熱の揺れを抑えましょう", "熱の安定：炭の熱を均等にしましょう");
      return note(null, "調整を挟んでも 熱が安定していますね", "熱の安定：落ち着いた火加減でしたね");
    case "sensu":
      if (hot) return note(finalCare, "……この熱では 客は途中で手を止める", `調整${careRounds(cs)}：喉に残る熱を抑えなさい`);
      if (cool) return note(finalCare, "……最後の一口まで 熱を届かせなさい", `調整${careRounds(cs)}：もう少し温かさを保ちなさい`);
      if (weak("draw")) return note("draw", "……客が力まずに吸い続けられるか考えなさい", "吸い心地：煙の通りを整えなさい");
      if (cup.faded || weak("duration")) return note("duration", "……最初の狙いを 最後の一口まで通しなさい", "持ち：席で過ごす時間も考えなさい");
      return note(null, "……最後まで 自然にホースに手が伸びた", "吸い心地：客のペースで楽しめる一台だ");
    case "samechan":
      if (hot) return note(finalCare, "吐いたあと 喉に熱が残るのう", "余韻：最後の熱を少し引いてほしいぞ");
      if (cool) return note(finalCare, "冷めると余韻まで寂しくなるのう", "余韻：最後も温かいと嬉しいのう");
      if (cup.faded || weak("aroma")) return note("aroma", "ホースを置く頃にも香ってほしいのう", "香り：吸い終わりにも残しておくれ");
      if (weak("duration")) return note("duration", "もう少し余韻に浸っていたいのう", "余韻：席でゆっくり楽しみたいのじゃ");
      return note(null, "ホースを置いたあとも ふわっと香るのう", "余韻：もう一口ほしくなるのじゃ");
    case "emil": {
      const time = tournamentFormat(cs)?.minutes;
      if (hot) return note(finalCare, "熱が強くて 奥の香りを追いにくいな", `調整${careRounds(cs)}：葉の香りを熱で隠さないでくれ`);
      if (cool) return note(finalCare, "熱が足りず 葉の香りが遠いな", `調整${careRounds(cs)}：香りが開くまで熱を戻そう`);
      if (cup.faded || weak("aroma")) return note("aroma", "最後の一口にも 葉の香りを残してくれ", "香り：最後の調整で葉をいたわろう");
      if (weak("duration")) return note("duration", "もう少し長く この香りと付き合いたい", "持ち：次の一口まで味をつなげよう");
      return note(null, time ? `${time}分経っても 葉の香りが生きている` : "二度整えても 葉の香りが生きている", "持ち：終わりまで葉の個性がよく出た");
    }
    case "da_silva":
      if (hot) return note("heatStability", "一口目 熱が前に出すぎたぞ！", "火：最初の熱 少し抑えようぜ");
      if (cool) return note("heatStability", "一口目 もうちょっと熱ほしいな", "火：煙が温まるまで待とうぜ");
      if (weak("smoke")) return note("smoke", "一口目 もっと客を驚かせたいな！", "煙：最初のひと吸いが勝負だぞ");
      if (weak("heatStability")) return note("heatStability", "この一口 火が落ち着けばもっといいぞ！", "火：炭の熱 そろえてみようぜ");
      return note(null, "おっ 一口目から客の顔が上がる煙だ！", "煙：最初のひと吸いで心つかんだぞ");
    default: return null;
  }
}

// 試喫の記録がない台。いちばん点を落とした工程を、本人の声で一つだけ話す。COMMENTS・WATCHと大会台詞の口調を使い、未記録の失敗原因は断定しない。
export const JUDGE_DEDUCTION_LINES = {
  samechan: {
    holes: "穴：力を入れずに吸える通り道が欲しいのう",
    heat: "炭：香りより先に熱が来ぬようにな",
    shisha: "完成品：一口目に届く香りを確かめるのじゃ",
    care1: "調整1：間を置いても香りが残るとよいのう",
    care2: "調整2：吸い終わりは軽く抜けてほしいぞ",
    clear: "吸い心地：もう一口ほしくなる煙じゃのう",
  },
  uezono: {
    holes: "穴：次は間隔を揃えてみようか",
    heat: "炭：取り出す頃合いを見てみようか",
    shisha: "完成品：配合と仕上がりを見直そうか",
    care1: "調整1：炭の交換を見直したいねえ",
    care2: "調整2：後半の熱も確かめたいねえ",
    clear: "味：言うことなし おいしいねえ",
  },
  dr_charcoal: {
    holes: "穴：目印と間隔を確かめましょう",
    heat: "炭：全面の熾き具合を確かめましょう",
    shisha: "完成品：配合と熱のつながりを見ましょう",
    care1: "調整1：交換する炭の数を見直しましょう",
    care2: "調整2：葉の残りと熱を確かめましょう",
    clear: "火：熱の扱いに減点はありません",
  },
  sensu: {
    holes: "穴：急がず 間隔を揃えなさい",
    heat: "炭：取り出す時機を見直しなさい",
    shisha: "完成品：配合の狙いを最後まで通しなさい",
    care1: "調整1：一手ずつ熱を確かめなさい",
    care2: "調整2：最後まで葉と熱を見なさい",
    clear: "煙：減点なし そのまま進みなさい",
  },
  emil: {
    holes: "穴：通り道の間隔を確かめたい",
    heat: "炭：取り出す瞬間をもう一度見よう",
    shisha: "完成品：配合から続く味を見せてくれ",
    care1: "調整1：炭を換えた後の変化を見よう",
    care2: "調整2：葉の残りと熱を最後まで見よう",
    clear: "味：最初から奥まで 減点はない",
  },
  da_silva: {
    holes: "穴：目印を見て 間隔を揃えようぜ",
    heat: "炭：フラッシュの合図を見とけ",
    shisha: "完成品：配合と仕上がり もう一段だ",
    care1: "調整1：炭の交換 焦らず見直そうぜ",
    care2: "調整2：後半の葉と熱も見てやれ",
    clear: "火：減点なし 最高のフェスタだ",
  },
};

const NEUTRAL_ITEMS = [
  ["holes", "穴あけに減点 目印と間隔を確かめよう"],
  ["heat", "炭焼きに減点 取り出す頃合いを確かめよう"],
  ["shisha", "完成品に減点 配合と仕上がりを見直そう"],
  ["care1", "調整1に減点 炭の交換と熱の変化を見よう"],
  ["care2", "調整2に減点 後半の葉と熱の変化を見よう"],
  ["care3", "調整3に減点 最後まで葉と熱の変化を見よう"],
];
const deductionItems = count => NEUTRAL_ITEMS.slice(0, 3 + count);
const NO_RECORD = "工程の記録がなく 減点項目は確認できない";

/**
 * 結果表で審査員ごとに出す一つ（表示専用。採点・票・保存は変えない）。
 * 適温で終えた一口なら、味と吸い感のうち本人の好みに合わなかった所。無ければ、その人が話す一口の感想。
 * 試喫の記録が無い古い台と、審査員を指定しない時（未知の審査員を含む）は、いちばん点を落とした工程を挙げる。
 */
export function judgeDeductionReason(cs, judgeId) {
  const note = judgeTastingNote(cs, judgeId);
  if (note) {
    const missed = tastingAt(cs, 1 + careRounds(cs))?.heat === "ideal" ? likingRemarks(judgeId, cs).bad[0] : null;
    const text = missed && DB.broadcast?.judgeBallot?.[judgeId]?.[missed];
    return text ? { item: missed === "tasteBad" ? "taste" : "draw", text: `${missed === "tasteBad" ? "味" : "吸い感"}：${text}` }
      : { item: note.item, text: note.text };
  }
  const reason = weakestStep(cs), lines = JUDGE_DEDUCTION_LINES[judgeId];
  if (!lines || reason.text === NO_RECORD) return reason;
  return { item: reason.item, text: reason.item === "care3" ? lines.care2.replace("調整2", "調整3") : lines[reason.item ?? "clear"] };
}

// いちばん点を落とした工程。同点は穴・炭・完成品・調整（実施順）の順。
function weakestStep(cs) {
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
  return { item: null, text: recorded ? "記録のある工程は減点なし 丁寧に仕上げたね" : NO_RECORD };
}

// 判定前の「見ている」間に出す一言。地の文の説明ではなく、本人が話す体で短く。
const WATCH = {
  sumi: { vent: "迷ったら蓋の通気は開けとけ 閉じると熱がこもる", default: "手元を見ているぞ 落ち着いていけ" },
  dr_charcoal: {
    setup: "水の加減 見ていきますね", pack: "詰め方を見ていきます", holes: "穴の配置を見ていきましょう",
    vent: "蓋の通気で熱の逃げ方が変わります",
    heat: "炭の熾き具合を見ていきます", place: "炭の置き方を見てみましょう", care: "ここからの熱の管理を見ていきます",
    default: "ここからの手順を見ていきますね",
  },
  samechan: { mix: "一口目にどんな香りが立つかのう", steam: "……", pull: "まず一口目の香りを確かめるぞ", default: "わしは審査席から見ておるぞ" },
  uezono: { steam: "さて 蒸らしだねえ 楽しみだ", pull: "どんな味になるか見てみよう", default: "ここからだねえ 楽しみにしてるよ" },
  emil: { mix: "……配分を見ている", steam: "……葉の時間を見ている", pull: "……味の変化を見ている", default: "……ここからを見ている" },
  sensu: { care: "……ここからの手際を見ていよう", default: "……ここからを見ていよう" },
  da_silva: { holes: "さて 通り道の作り方だ", vent: "蓋を閉じれば熱が残るぞ", heat: "炭 見せてもらうぞ", default: "審査席から見てるぞ" },
};

export function watchLine(id, step) {
  const voice = WATCH[id] || WATCH.sumi;
  return voice[step] || voice.default;
}

const LIVE = {
  sumi: {
    holes: ["その間隔だ いい手つきだな", "少し手が詰まったか 落ち着いて続けろ"],
    heat: ["白っぽい灰が全体にまわってるな", "取り出した炭の焼け具合を確かめよう"],
    steam: ["……", "……"],
    pull: ["煙が落ち着いてきたな", "口に来る熱を もう一度確かめてみろ"],
    care: ["煙が揃ってきたな", "熱が揺れてるな 落ち着いて見よう"],
    default: ["いい手つきだ 続けてみろ", "焦らなくていい 丁寧にいこう"],
  },
  dr_charcoal: {
    holes: ["空気の通り道が揃ってきましたね", "穴の間隔に少し偏りが見えますね"],
    heat: ["全面に熱が入ってきていますね", "炭の中と表面では 温まり方が違いますね"],
    care: ["温度が落ち着いてきましたね", "熱の流れが変わりましたね"],
    default: ["手順が落ち着いていますね", "少し手が急いでいるようですね"],
  },
  samechan: {
    steam: ["……", "……"],
    pull: ["香りがすっと来たのう", "次の一口で香りがどう変わるかのう"],
    default: ["うむ 手元を見ておるぞ", "慌てぬでよい 一口目は待っておるぞ"],
  },
  uezono: {
    steam: ["……", "……"],
    pull: ["いい煙が上がってきたねえ！", "熱の入り方が変わってきたねえ"],
    default: ["お いい手つきだねえ", "ちょっと力が入っているねえ"],
  },
  emil: {
    steam: ["……葉を待っている", "……熱の動きを見ている"],
    pull: ["奥の味まで届いてきた", "熱の変化を確かめよう"],
    default: ["理由のある手つきだ", "急がず 台を見よう"],
  },
  sensu: {
    default: ["……手元は落ち着いているな", "……急ぐ必要はない"],
  },
  da_silva: {
    holes: ["おっ 揃ってきた", "急ぐな まだ間に合う"],
    heat: ["いい赤だ", "炭の色 もう一回見ろ"],
    default: ["いいぞ その調子", "肩の力 抜いとけ"],
  },
};

// 操作の説明を口にするのはチュートリアルのスミさんだけ。
const TUTORIAL_GUIDES = {
  holes: "配置を選んで 光る目印で押せ 選んだ配置を開け終えたら仕上げだ",
  heat: "炭がフラッシュしたらタッチしろ 3つとも取り出したら完了だ",
  steam: "……", // SF17・25: 蒸らし中は表情と心拍で示し、操作・呼吸を説明しない。
  pull: "針を止めて吸い方を決めろ 2回以上吸え 温度計は緑で合格 虹が理想だ",
  care: "焼き足す炭の数を決めて熱を整えろ 戻す前に確かめたければ一口だ",
};
const TUTORIAL_LIVE = {
  holes: ["その調子だ 目印と重なる瞬間を狙え", "次の目印を見よう 焦らずタイミングを合わせろ"],
  heat: ["その赤だ 残りの炭も全面の色を見て押せ", "取り出した炭と まだ焼いている炭の色を見比べろ"],
  steam: ["……", "……"],
  pull: ["味が整ったら キープの中央で温度を保てるぞ", "まだ合わせられる キープ左で微減 右で微増だ"],
};
export const tutorialGuide = step => TUTORIAL_GUIDES[step] || "";

export function commentaryLine(id, step, positive, { tutorial = false } = {}) {
  if (id === "hajime") return innerVoiceLine(step, positive ? "good" : "bad");
  if (tutorial && id === "sumi" && TUTORIAL_LIVE[step]) return TUTORIAL_LIVE[step][positive ? 0 : 1];
  const voice = LIVE[id] || LIVE.sumi;
  return (voice[step] || voice.default)[positive ? 0 : 1];
}
