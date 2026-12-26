import { el } from "../core/util.js";

// 卓を終えた人だけが読める、物語の翌頁。同じ舞台でも本ごとに違う景色を残す。
export const AFTERWORDS = {
  "regular-harbor": {
    rain: "翌朝、窓の留め金に油が差してあった。もう、雨のいいところで、きい、と鳴らない。",
    home: "オルの忘れ物は、買い物のメモだった。塩、卵、茶葉。その下に、小さく「母さんに聞く」。",
    company: "橋の手すりに、親方が鳥の絵を貼った。昼までに三人が、くちばしの長さを直していった。",
    discovery: "店じまいの札を裏返すと、鉛筆で一行増えていた。「話の途中なら、もう少し」",
  },
  "ordinary-cup": {
    rain: "晴れた晩に、オルがまた来た。窓際に座り、指でこつこつ、雨の続きを降らせた。",
    home: "次の便で絵葉書が届いた。店のことを書き始めたら場所が足りなくなったらしい。宛名の下まで、びっしりだ。",
    company: "翌日から、店の黒板に鳥の目撃情報が集まった。オルが描いた一羽だけ、妙に足が長い。",
    discovery: "次にオルが戸を開けたとき、注文はもう決まっていた。「あのさ、こないだの話の続き、いいかな」",
  },
  "regular-mail": {
    morning: "朝食の皿を数え終えたローランは、もう一枚取りに戻った。自分の席を忘れていた。",
    garden: "庭師が首をかしげた。まだ植えてもいない薔薇の場所を、姫が一つ残らず言い当てたのだ。",
    name: "生けがきに小さな門ができた。姫の名を呼ぶと、向こうから弾んだ声で合言葉を聞かれる。",
    together: "ローランは窓辺で靴を脱いだ。姫がいつ起きてもいいように、隣にもう一足、爪先を庭に向けて並べた。",
  },
  "thorn-princess": {
    morning: "朝の鐘が鳴る前に、姫とロゼは毛布をかぶり直した。二度寝は、二人とも初めてだった。",
    garden: "ロゼの袖から花びらが落ちた。姫はそれを本に挟み、夢で歩いた道を余白に描いた。",
    name: "「もう一回」。姫にせがまれて、ロゼは七度もその名を呼んだ。八度目は、二人とも笑ってしまった。",
    together: "ロゼが枕元で本を読む。昨日しおりを挟んだところより、一枚だけ、頁が先へ進んでいた。",
  },
  "shark-last-order": {
    "last-order": "翌朝、港に貼り紙が出た。『本日、柑橘の仕入れはありません』。海から一枚、ひれがのぞいた。",
    "quiet-escape": "岸に着いて最初に大声を出したのはミラだった。三人が無言で差し出した手に、思いきり手を打ち返したのだ。",
    premiere: "ミラが撮った赤い灯りの写真。引き伸ばすと、海面すれすれに、最前列のお客が写っていた。",
    sequel: "監視日誌の「一匹」に二本線が引かれた。ミラが「二」と書き直す前に、沖でもう一度、水が跳ねた。",
  },
  "apple-thief": {
    "notebook-home": "翌朝、弟子は新しい帳面を開いた。最初の一行だけ、あの最後の頁から写した。",
    "one-more": "温室で幼なじみが眠っている。主人は落ちそうな林檎の下に、そっと帽子を構えた。",
    "apple-letter": "返事の封筒は、妙にふくらんでいた。便箋の折り目から、林檎の種が三つ転がり出た。",
    encore: "次の予告時刻、ベルナールは銀の盆に蓋をした。中身は焼きたての林檎パイ。今度は、盗ませてやるつもりだ。",
  },
  "moonflower-encore": {
    "promise-song": "譜面の端に、伯爵が休符を一つ書き足した。ロゼの拍手を、そこまで曲に入れたかった。",
    "name-encore": "森の奥から、一度だけ「ヴァレリオ！」と声がした。伯爵は誰もいない客席に、深々とお辞儀をした。",
    "moonflower-garden": "月光花の花びらに露が一粒ずつ乗っていた。伯爵が指揮棒を下ろすと、一斉にこぼれた。",
    together: "城の朝。階段を掃く箒が、昨夜の曲と同じところで、ほんの少し拍を外した。",
  },
  "purikura-hero": {
    "one-shot": "写真を半分ずつ持ち帰った。次に会う口実は簡単だ。ハートの続き、持ってきて。",
    "own-sparkle": "魔王の部屋の鏡に、あの一枚が貼られた。朝いちばんに同じ顔を作るのが、けっこう難しい。",
    "album-home": "プリ帳の隅に、プリズマが日付を書いた。隣の白いページにも一つ。次にみんなで会う日だ。",
    party: "列の最後にゴーレムがいた。無表情のまま、両手の指で完璧なハートを作った。",
  },
  "mist-kingdom": {
    "garden-scent": "霧の外で白い花を見つけた。みんなが一度に、ミナの話の同じところを思い出して吹き出した。",
    "until-dawn": "朝日が差した。袖に残った小さなしわを、旅のあいだ、誰も伸ばそうとはしなかった。",
    "named-blend": "新しい茶缶に「ミナ」と書いた。蓋を開けるたび、あの子が教えてくれた順に、香りがほどける。",
    together: "霧を抜けてからも、一台を囲むときには少しずつ詰めて座る。肩ひとつぶん、空けておく。",
  },
};

export function afterwordCard(session, result, presentation, background) {
  const story = AFTERWORDS[result.scenarioId]?.[result.ending];
  if (!story) return [];
  const plan = { ...result.plan };
  const fields = Object.keys(session.evaluatePlan(plan).points);
  const verdict = el("output", { "aria-live": "polite" });
  const rows = fields.map(field => {
    const score = el("b");
    const weight = session.scenario.fitWeights?.[field] ?? 1;
    const select = el("select", { onchange: () => {
      plan[field] = select.value;
      refresh();
    } }, session.scenario.options[field].map(option =>
      el("option", { value: option.id, text: option.label, selected: option.id === plan[field] })));
    return { field, select, score, weight, node: el("label", [
      el("span", { text: presentation.fields[field] }), score, select,
    ]) };
  });
  const reset = el("button", { type: "button", text: "今夜の選択に戻す", onclick: () => {
    for (const { field, select } of rows) select.value = plan[field] = result.plan[field];
    refresh();
    rows[0].select.focus({ preventScroll: true });
  } });
  function refresh() {
    const { points, fit, threshold, ending } = session.evaluatePlan(plan);
    const original = fields.every(field => plan[field] === result.plan[field]);
    for (const { field, score, weight } of rows) {
      score.textContent = (points[field] ? "◆" : "◇").repeat(weight);
      score.setAttribute("aria-label", points[field] + "点 / " + weight + "点");
      score.dataset.hit = String(points[field] > 0);
    }
    reset.disabled = original;
    const hint = original ? (fit >= threshold ? "提案が届いた" : "あと" + (threshold - fit) + "点で提案が届く")
      : ending === result.ending ? "同じ結末へ" : "別の結末へ";
    const meter = el("span.trpg-resonance", { "aria-hidden": "true" },
      Array.from({ length: threshold }, (_, i) => el("i", { dataset: { lit: String(i < fit) } })));
    verdict.replaceChildren(meter, el("span", { text: fit + "点 ／ 目標" + threshold + "点" }), el("strong", { text: hint }));
    verdict.dataset.changed = String(ending !== result.ending);
  }
  refresh();
  return [
    el("article.trpg-afterword", [
      el("header", { style: background ? { backgroundImage: "url(" + background + ")" } : {} },
        el("strong", { text: "後日談" })),
      el("p", { text: story }),
    ]),
    el("details.trpg-rehearsal", [
      el("summary", { text: "もし、選び直したら？" }),
      el("p", { text: "◆ は心に響いた選択。記録は変わりません。" }),
      ...rows.map(row => row.node), verdict, reset,
    ]),
  ];
}
