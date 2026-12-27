// 道具のそばには今できる操作を短く添える。詳しい遊び方は右上の「？」から。
import { canAct, canPhoto, discoveryGuide, PLAY_PAW, propById, sulky } from "./tetsuko-model.js";

// 鳴き声の意味と今できる操作を一緒に伝える。しぐさを探している時は手帳と同じ手がかりを使う。
export function careHint(session, reaction) {
  if (session.ended || reaction.line) return "";
  if (reaction.wish) {
    const { kind, moment } = reaction.wish;
    if (kind === "decor") {
      const item = reaction.wish.prop ? propById(reaction.wish.prop).name : "箱と猫ベッド";
      return `「ほか」→「もようがえ」で${item}を置こう。`;
    }
    if (kind === "watch") return "そばで待ってみよう。吹き出しでも応えられるよ。";
    if (moment === "hug_toy") return discoveryGuide(session, moment).text;
    return { play: "「じゃらし」を何度か押してみよう。", pet: "頭やあごをそっとなでてみよう。",
      brush: "「ブラシ」で背中をなぞってみよう。", treat: "「おやつ」で一皿選んでみよう。" }[kind];
  }
  if (reaction.warn || reaction.drop || reaction.ignored) return "いったん手を止めて、そばで待とう。";
  if (reaction.kind === "open") {
    if (sulky(session)) return canAct(session, "treat") ? "おやつをあげるか、少し待ってみよう。" : "今は触らず、少し待ってみよう。";
    return "長押しで、今日なでてほしい場所を聞いてみよう。";
  }
  if (reaction.kind === "play" && !reaction.pounce) {
    if (session.swings < PLAY_PAW) return "左右に振るか、「じゃらし」をもう一度。";
    if (session.stage) return "もう一度押すか、指でそばまで運んで止めよう。";
  }
  if (reaction.found && canPhoto(session)) return "カメラの印を押して、今のしぐさを撮ろう。";
  const left = session.maxTurns - session.turns;
  if (reaction.joy && left > 0 && left <= 2) return `今日のふれあいは、あと${left}回。`;
  if (reaction.granted) return "おねだりが通じた！";
  return "";
}
export const HELP_TITLE = "あそびかた";

export const HELP = Object.freeze([
  Object.freeze({ title: "手元の道具", rows: Object.freeze([
    Object.freeze({ icon: "hand", name: "なでる", text: "長押しで指を止めると、好きな場所の合図。" }),
    Object.freeze({ icon: "teaser", name: "じゃらし", text: "何度か押す。指で振るなら、そばで止める。" }),
    Object.freeze({ icon: "brush", name: "ブラシ", text: "2回目の訪問から借りられる。背中をなぞる。" }),
    Object.freeze({ icon: "treat", name: "おやつ", text: "1日1回、カリカリかささみ。" }),
    Object.freeze({ icon: "dots", name: "ほか", text: "撮影や手帳などを開く。" }),
  ]) }),
  Object.freeze({ title: "画面のしるし", rows: Object.freeze([
    // ごきげん（その日のハート）は上がり下がりする。なかよし（肉球）は来訪をまたいで溜まり、減らない。
    Object.freeze({ icon: "heart", name: "ごきげん", text: "しつこくすると減る。満タンでとっておき。" }),
    Object.freeze({ icon: "paw", name: "なかよし", text: "帰る時のハートで育ち、ハートの枠も増える。" }),
    Object.freeze({ icon: "wish", name: "吹き出し", text: "タップでおねだりに応えられる。" }),
    Object.freeze({ icon: "turns", name: "残りの回数", text: "左上の「ふれあい」で確認。じゃらしは捕まえるか空振りで1回。" }),
    Object.freeze({ icon: "ticket", name: "今日の遊び", text: "左上の札に肉球を3つ集めてハイタッチ。" }),
    Object.freeze({ icon: "watch", name: "見守る", text: "手を止めて待つと、ふれあい1回になることも。" }),
  ]) }),
  Object.freeze({ title: "ほかの道具", rows: Object.freeze([
    Object.freeze({ icon: "photo", name: "撮影", text: "ハート3つで手帳のしぐさを撮影。黒猫は直接タップ。" }),
    Object.freeze({ icon: "save", name: "写真の保存", text: "帰るまでは手帳からも開いて「画像を保存」。" }),
    Object.freeze({ icon: "decor", name: "もようがえ", text: "置いた物をタップして誘う。" }),
    Object.freeze({ icon: "book", name: "てつこ手帳", text: "道具の印がついたしぐさは、今日探せる。" }),
    Object.freeze({ icon: "catalog", name: "猫図鑑", text: "来た猫を記録。金の星はレア猫。" }),
    Object.freeze({ icon: "tap", name: "眺める", text: "道具を隠して近くで眺める。タップで戻る。" }),
    Object.freeze({ icon: "back", name: "帰る", text: "いつでも帰れる。精算は帰る時。" }),
  ]) }),
]);

export const HELP_NOTE = "なかよしは次の日に引き継がれる。節目で、てつこが何かを置いていく。";

const FOOD_HELP = Object.freeze([
  Object.freeze({ id: "food", icon: "treat", name: "置きごはん", text: "買った翌日以降、次にのぞくと地元の誰かに似た猫が来る。" }),
  Object.freeze({ id: "stock", icon: "watch", name: "買い置き", text: "裏口をのぞいた日に一食ずつ。" }),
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
