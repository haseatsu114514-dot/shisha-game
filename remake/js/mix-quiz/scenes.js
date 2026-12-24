// 何をして過ごしたいかと、どんな香りが似合いそうかは別々に拾う。
// 香りの票を使うのは最後に「おまかせ」を選んだ場合だけ。
const pick = (mood, family, label) => ({ mood, family, label });

export const scenes = [
  {
    prompt: "お店に着いて、まず何する？",
    choices: [
      pick("rest", "tea", "いつものソファが空いてるか見る"),
      pick("explore", "fruit", "新しく入った缶を嗅がせてもらう"),
      pick("reset", "citrus", "とりあえず、仕事の通知を切る"),
      pick("talk", "dessert", "カウンターで店員さんに近況報告"),
    ],
  },
  {
    scene: "street", daily: true, lead: "待ち合わせまで、あと30分。",
    prompt: "この時間、どう使う？",
    choices: [
      pick("reset", "fruit", "一駅ぶん、風に当たりながら歩く"),
      pick("talk", "tea", "久しぶりの友達に電話する"),
      pick("explore", "citrus", "気になってた路地に入ってみる"),
      pick("rest", "dessert", "コンビニで小さなご褒美を買う"),
    ],
  },
  {
    scene: "hose", lead: "「お待たせしました。お味みてください」",
    prompt: "ひと口目、心の声は？",
    choices: [
      pick("explore", "tea", "この二つ、こんなに合うんだ"),
      pick("rest", "dessert", "そうそう、これが欲しかった"),
      pick("talk", "fruit", "ねえ、何味か当ててみて"),
      pick("reset", "citrus", "あー、生き返る……"),
    ],
  },
  {
    scene: "record", daily: true, lead: "夜道を歩きながらイヤホンをつけた。",
    prompt: "今、聴きたいのは？",
    choices: [
      pick("talk", "fruit", "友達が送ってくれたあの曲"),
      pick("reset", "citrus", "イントロで歩くテンポが変わる曲"),
      pick("rest", "tea", "聴き慣れたアルバムを曲順通りに"),
      pick("explore", "dessert", "一曲も知らないプレイリスト"),
    ],
  },
  {
    scene: "lounge", lead: "炭替えで「お味どうですか？」",
    prompt: "「いい感じです」の裏で…",
    choices: [
      pick("rest", "tea", "このままの味でずっと吸ってたい"),
      pick("talk", "dessert", "話に夢中で、吸うの忘れてた"),
      pick("reset", "fruit", "さっきのモヤモヤ、もう忘れてた"),
      pick("explore", "citrus", "待って、今さっきと違う味がした"),
    ],
  },
  {
    scene: "home", daily: true, lead: "明日は、久々に何もない休日。",
    prompt: "寝る前につい、何をする？",
    choices: [
      pick("explore", "fruit", "地図で行ったことのない街を眺める"),
      pick("rest", "dessert", "全部のアラームをオフにする"),
      pick("reset", "tea", "机の上だけ片づけておく"),
      pick("talk", "citrus", "誰かに「明日ひま？」と送る"),
    ],
  },
  {
    scene: "shop", lead: "そろそろお会計。",
    prompt: "帰り際の自分に近いのは？",
    choices: [
      pick("talk", "tea", "話の続きは駅まで歩きながら"),
      pick("explore", "dessert", "忘れないうちに配合をメモする"),
      pick("rest", "fruit", "あとひと口、と言ってもう三口目"),
      pick("reset", "citrus", "来た時より、足取りがちょっと軽い"),
    ],
  },
];

const moods = {
  reset: {
    title: "気持ちを切り替えたい夜",
    tag: "気分を変える",
    thought: "今日は、店に入る前と出た後で気分が変わっていてほしい日かも。ひと口目から印象のはっきりした香りを。",
    with: {
      rest: "ひと息つく前に、まず今日のあれこれを置いていきたい。ひと口目で空気を変えて、あとはソファに沈む夜。",
      talk: "今日のこと、誰かに話したら笑い話になりそう。最初のひと口から話が弾む、印象の強い一台が似合いそう。",
      explore: "いつもの帰り道から、ちょっと寄り道したい気分かも。ひと口で気分が変わる香りも、意外な組み合わせも候補に。",
    },
  },
  rest: {
    title: "いつもの席で、ほっと一息",
    tag: "ゆっくり味わう",
    thought: "今日はもう、何も決めずにいたい。吸うたびに同じ場所に戻れるような、なじみのある香りが似合いそう。",
    with: {
      reset: "頭の中はまだ忙しいけど、体はもうソファに沈んでいたい。まずは、ゆっくり味わえるやさしい香りから。",
      talk: "誰かといたいけど、ずっと話していなくてもいい夜。会話が途切れたとき、ふっと戻ってこられる香りを。",
      explore: "いつもの安心感も、少しの初めてもほしい夜。好きな味をゆっくり楽しんで、途中で別の香りに気づけたら最高かも。",
    },
  },
  talk: {
    title: "話の続きが楽しみな夜",
    tag: "誰かと楽しむ",
    thought: "「これ、何の味だと思う？」から始まる話が楽しみな夜。誰かと感想を言い合いたくなる一台を。",
    with: {
      reset: "今日は誰かと他愛ない話をして、帰る頃には別のことを考えていたいのかも。会話のきっかけになる香りを。",
      rest: "近況をぽつぽつ話して、たまに二人とも黙って煙を眺める。そんなペースで楽しめる一台が似合いそう。",
      explore: "同じ台を吸って「え、そっちの味がする？」って盛り上がりたい。人によって最初に気づく香りが違いそうな一台を。",
    },
  },
  explore: {
    title: "ひと口ごとに発見したい夜",
    tag: "少し冒険する",
    thought: "「今の、何の味だろう？」ともうひと口。知っている香りの、意外な一面に出会いたいのかも。",
    with: {
      reset: "今夜は「いつもの」で済ませるのが少し惜しい。ひと口目でおやっと思える、気分転換になる組み合わせを。",
      rest: "気になる缶をひとつ選んで、あとはいつもの席でじっくり。吸うたびに奥の香りを探したくなる一台が合いそう。",
      talk: "自分で見つけた意外な組み合わせを、誰かにも教えたい夜。思わず配合を聞きたくなるひとひねりを。",
    },
  },
};

// 同数なら、先に選んだものを優先。選ばれなかった系統は候補が足りない時だけ補う。
function rank(votes, keys) {
  const count = key => votes.filter(v => v === key).length;
  return [...new Set([...votes, ...keys])].sort((a, b) => count(b) - count(a));
}

export function readMood(answers, families) {
  const votes = answers.map(a => a.mood);
  const ranked = rank(votes, Object.keys(moods));
  const [primary, secondary] = ranked;
  const main = moods[primary];
  // 次に多い気分も2回以上出たら、その組み合わせを読む。根拠は実際の回答から2つ。
  const picks = answers.map((answer, i) => ({ ...answer, daily: scenes[i].daily }));
  const first = picks.filter(a => a.mood === primary);
  const other = picks.filter(a => a.mood === secondary);
  const mixed = other.length >= 2;
  const second = mixed ? other : first;
  // できれば店と日常の場面をひとつずつ見せる。
  const a = first.find(x => second.some(y => x.daily !== y.daily)) ?? first[0];
  const b = second.find(y => a.daily !== y.daily) ?? second.find(y => a !== y);
  const balance = votes.filter(v => v === "rest").length - votes.filter(v => v === "reset").length;
  return {
    title: main.title,
    evidence: [a.label, b.label],
    thought: mixed ? main.with[secondary] : main.thought,
    moods: ranked.slice(0, 3).map(id => ({ id, tag: moods[id].tag })),
    families: rank(answers.map(a => a.family), families),
    sweetness: balance >= 2 ? "sweet" : balance <= -2 ? "light" : "medium",
  };
}
