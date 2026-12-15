// 「てつこといっしょ」の遊び方（#2717）。画面には出さず、右上の「？」を開いた時だけ見せる。
// ミニゲーム共通の方針（オーナー・2026-11-06）: 文字を密集させない／操作や遊び方の確認は「？」を開いて見る（常時表示しない）／
// 基本画面は必要なUIだけ。そのため、道具の使い方・画面のしるし（ハート・吹き出し・カメラ）の意味はここにまとめる。
// 文は短く（1行に収まる長さを目安に）、UIの地の文なので「。」で終える。アイコンの名前は tetsuko-time.js の ICONS と同じ。
// top-level は DOM 非依存（表だけ）。

export const HELP_TITLE = "あそびかた";

export const HELP = Object.freeze([
  Object.freeze({ title: "手元の道具", rows: Object.freeze([
    Object.freeze({ icon: "hand", name: "なでる", text: "てつこをなでる。お気に入りの場所は日替わり。" }),
    Object.freeze({ icon: "teaser", name: "じゃらし", text: "指で動かす。飛びつかれたら、止めても引いてもいい。" }),
    Object.freeze({ icon: "brush", name: "ブラシ", text: "てつこをなぞる。ムカイさんに教わると使える。" }),
    Object.freeze({ icon: "treat", name: "おやつ", text: "1日1回、カリカリかささみを選ぶ。好みは気分次第。" }),
    Object.freeze({ icon: "dots", name: "ほか", text: "撮影やもようがえ、手帳、猫図鑑、眺めるを選べる。" }),
  ]) }),
  Object.freeze({ title: "画面のしるし", rows: Object.freeze([
    // ごきげん（その日のハート）は上がり下がりする。なかよし（肉球）は来訪をまたいで溜まり、減らない。
    Object.freeze({ icon: "heart", name: "ごきげん", text: "嫌がることを続けると減る。いっぱいで、とっておき。" }),
    Object.freeze({ icon: "paw", name: "なかよし", text: "帰る時のハートが多いほど伸びる。ハートの枠も増える。" }),
    Object.freeze({ icon: "wish", name: "吹き出し", text: "てつこが、今してほしいこと。" }),
    Object.freeze({ icon: "watch", name: "見守る", text: "何もしないでいると、隣で見守ったことになる。" }),
  ]) }),
  Object.freeze({ title: "ほかの道具", rows: Object.freeze([
    Object.freeze({ icon: "photo", name: "撮影", text: "ハート3つで撮影。黒猫は直接タップ。" }),
    Object.freeze({ icon: "save", name: "写真の保存", text: "白い丸で撮って「画像を保存」で端末へ。" }),
    Object.freeze({ icon: "decor", name: "もようがえ", text: "物を置く。置いた物は、タップでてつこを誘える。" }),
    Object.freeze({ icon: "book", name: "てつこ手帳", text: "しぐさと写真が残る。探すしぐさも選べる。" }),
    Object.freeze({ icon: "catalog", name: "猫図鑑", text: "遊びに来た猫の記録。金の星はレア猫のしるし。" }),
    Object.freeze({ icon: "tap", name: "眺める", text: "猫と景色だけを眺める。画面のどこをタップしても戻る。" }),
    Object.freeze({ icon: "back", name: "帰る", text: "いつでも日常に戻れる。買い物の精算もこの時に。" }),
  ]) }),
]);

export const HELP_NOTE = "なかよしは次の日に引き継がれる。節目で、てつこが何かを置いていく。";

const FOOD_HELP = Object.freeze([
  Object.freeze({ id: "food", icon: "treat", name: "置きごはん", text: "買っておくと、次に地元の知り合いに似た猫が来る。" }),
  Object.freeze({ id: "stock", icon: "watch", name: "買い置き", text: "何日空いても、裏口をのぞいた日に一食ずつ。" }),
]);
export const VISITOR_HELP = Object.freeze({
  open: Object.freeze({ title: "裏口の猫", rows: Object.freeze([
    ...FOOD_HELP,
    Object.freeze({ id: "friends", icon: "paw", name: "猫たち", text: "無料の小皿でも、翌日は猫が遊びに来やすい。" }),
  ]) }),
  known: Object.freeze({ title: "裏口の猫", rows: Object.freeze([
    ...FOOD_HELP,
    Object.freeze({ id: "friends", icon: "paw", name: "猫たち", text: "好きな小物や、なかよしで来やすい。タップして見よう。" }),
  ]) }),
});

/**
 * 「？」の中身を作る（DOM は呼び出し側の el で作る）。
 * @param {object} p
 * @param {Function} p.el core/util.js の el
 * @param {(name: string) => string} p.icon アイコンの SVG 文字列（tetsuko-time.js の icon）
 * @param {string} [p.mood] 今日のてつこ（画面には気分のしるしだけ出すので、文はここで読める）
 * @param {boolean|"open"} [p.visitors] 裏口の猫の案内（false: まだ／"open": 解禁後・初来客前／true: 初来客後）
 * @param {() => void} [p.onReplay] 縦画面のチュートリアルをもう一度見る
 * @param {() => void} p.onClose 閉じる
 */
export function helpCard({ el, icon, mood = "", visitors = false, onReplay, onClose }) {
  const groups = [...HELP, visitors === true ? VISITOR_HELP.known : VISITOR_HELP.open];
  return el("div.tt-help-card", [
    el("header.tt-help-head", [el("h3", { text: HELP_TITLE }), mood ? el("p.tt-help-mood", { dataset: { test: "tetsuko-help-mood" }, text: mood }) : null,
      onReplay ? el("button.btn.small.tt-help-replay", { type: "button", dataset: { test: "tetsuko-help-replay" }, onclick: onReplay }, [el("span", { "aria-hidden": "true", text: "？ " }), "ましろの説明"]) : null,
    ]),
    el("div.tt-help-groups", groups.map(group => el("section.tt-help-group", [
      el("h4", { text: group.title }),
      el("ul.tt-help-rows", group.rows.map(row => el("li.tt-help-row", { dataset: { test: `tetsuko-help-${row.id || row.icon}` } }, [
        el("span.tt-help-ico", { html: icon(row.icon) }), el("b.tt-help-name", { text: row.name }), el("span.tt-help-text", { text: row.text }),
      ]))),
    ]))),
    el("p.tt-help-note", [el("i.tt-stamp", { "aria-hidden": "true" }), HELP_NOTE]),
    el("button.btn.small.tt-help-close", { type: "button", text: "閉じる", dataset: { test: "tetsuko-panel-close" }, onclick: onClose }),
  ]);
}
