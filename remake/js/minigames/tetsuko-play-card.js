// その日、てつこと楽しめる遊びを三つ。順番は自由で、記録は訪問中だけ。
import { canAct, dislikes } from "./tetsuko-model.js";

const GAMES = {
  pet: { icon: "hand", name: "なでなで", tip: "頭やあご、背中をなでよう。", action: "pet" },
  brush: { icon: "brush", name: "毛並みのお手入れ", tip: "ブラシを背中にひと通し。", action: "brush" },
  play: { icon: "teaser", name: "ねこパンチ", tip: "じゃらしを振って、前足を誘おう。", action: "play" },
  treat: { icon: "treat", name: "おやつの時間", tip: "おやつをひと皿、選んであげよう。", action: "treat" },
  watch: { icon: "watch", name: "のんびりひと休み", tip: "そばで見守る（ふれあい1回）。", action: "watch" },
  decor: { icon: "decor", name: "小物で遊ぼう", tip: "小物を置いて、庭でタップしよう。", action: "decor" },
};
export function gamesForToday(session) {
  const order = {
    sleepy: ["watch", "brush", "pet", "treat"],
    grumpy: ["treat", "play", "watch"],
    playful: ["play", "pet", "treat", "watch"],
    clingy: ["pet", "brush", "treat", "play", "watch"],
    calm: ["pet", "play", "brush", "treat", "watch"],
  }[session.mood];
  // 初対面は道具を迷わず試せるようにする。慣れたら三つ目を日替わりにする。
  const choices = order.filter(id => canAct(session, id) && !dislikes(session, id));
  // おやつをあげた日の旧セーブなど、三つそろわない時は初回から使える箱で遊べる。
  if (choices.length < 3) choices.push("decor");
  const extra = session.stage ? session.day % Math.max(1, choices.length - 2) : 0;
  return [choices[0], choices[1], choices[2 + extra]].map(id => GAMES[id]);
}

export function playCard({ session, el, icon, open, close, choose }) {
  const games = gamesForToday(session);
  const marks = new Set();
  const stamp = () => el("i.tt-paw", { "aria-hidden": "true" });
  const tokens = games.map(game => el("span.tt-ticket-token", { html: icon(game.icon), "aria-hidden": "true" }));
  const ticket = el("button.tt-ticket", { type: "button", onclick: open, "aria-haspopup": "dialog",
    dataset: { test: "tetsuko-ticket" } }, [el("b.tt-ticket-label", "今日の遊び"), ...tokens, el("i.tt-ticket-arrow", { "aria-hidden": "true" })]);
  function update() {
    ticket.dataset.count = String(marks.size);
    if (marks.size === games.length) {
      ticket.replaceChildren(el("span.tt-ticket-token", [stamp()]), el("b", "ハイタッチ"), el("i.tt-ticket-arrow", { "aria-hidden": "true" }));
    }
    const title = marks.size === games.length ? "てつことハイタッチ！" : "今日の遊び　" + games.filter(g => !marks.has(g)).map(g => g.name).join("、");
    ticket.setAttribute("aria-label", title + "　肉球 " + marks.size + " / 3");
    ticket.title = title;
  }
  update();
  return {
    ticket,
    get ready() { return marks.size === games.length; },
    mark(reaction) {
      if (reaction.warn || reaction.ignored || reaction.drop) return false;
      const kind = reaction.invited ? "decor" : reaction.kind === "catch" ? "play" : reaction.kind;
      if (reaction.kind === "play" && reaction.pose !== "paw") return false;
      const game = games.find(g => g.action === kind);
      if (!game || marks.has(game)) return false;
      marks.add(game);
      tokens[games.indexOf(game)].replaceChildren(stamp());
      update();
      return true;
    },
    page() {
      const requested = games.find(game => game.action === session.wish?.kind && !marks.has(game));
      return el("section.tt-card-sheet", [
        el("h3", { text: "今日の遊び" }),
        el("p", { text: requested ? `「${requested.name}」をおねだり中！` : "好きな順に、てつことひと遊び。" }),
        ...games.map(game => {
          const done = marks.has(game);
          return el("button.tt-game-line", { type: "button", disabled: done, onclick: () => choose(game),
            dataset: { test: "tetsuko-task-" + game.action, asked: String(game === requested) } }, [
            el("i", { html: icon(game.icon) }),
            el("span", [el("b", game.name), el("small", done ? "いっしょに遊んだ！" : game.tip)]),
            done ? stamp() : el("i.tt-ticket-arrow", { "aria-hidden": "true" }),
          ]);
        }),
        el("p.tt-card-prize", [stamp(), el("b", "3つ集めて、てつことハイタッチ！")]),
        el("button.tt-card-back", { type: "button", text: "もどる", onclick: close, dataset: { test: "tetsuko-task-close" } }),
      ]);
    },
  };
}
