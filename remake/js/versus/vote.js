// 一台勝負の投票札と最後のカットイン。確定した票を読み、決選の勝者はルーレットまで伏せる。
import { el } from "../core/util.js";
import { SE } from "../core/audio.js";
import { graphicIntro } from "../vn/intro-graphic.js";

export function voteBroadcast(rival, match) {
  const { ballots, won, runoff, playerVotes, rivalVotes } = match;
  const name = id => id === "hajime" ? "はじめ" : rival.name;
  return ({ dialog, stage, comment }) => {
    dialog.classList.add("sv-ballots");
    const slip = el("div.sv-slip");
    comment.prepend(slip);
    // 両者の絵は対戦登場時と共通。開票中に用意しておき、結果は全員のコメントのあと。
    const cuts = ["hajime", rival.id].map(id => {
      const { portrait } = graphicIntro(id, "vertical-poster");
      // カットインは短いので、表示してからのデコードを避ける。未着時も名前で対決を見せる。
      const pane = el("div", [el("b", name(id))]);
      const image = el("img", { src: portrait, alt: "" });
      image.decode().then(() => pane.replaceChildren(image)).catch(() => {});
      return pane;
    });
    return {
      present() {
        delete dialog.dataset.pick;
        slip.replaceChildren();
        SE.card();
      },
      reveal(index) {
        const { winner } = ballots[index];
        dialog.dataset.pick = !winner ? "hold" : winner === "hajime" ? "player" : "rival";
        if (winner) {
          slip.replaceChildren(el("b", name(winner)), "に", el("strong", "1"), "票");
        } else {
          slip.textContent = "見送り";
          SE.uiCursor();
        }
      },
      verdict() {
        const side = runoff ? "draw" : won ? "player" : "rival";
        // 最後の投票先と勝者が違う場合や、同票のときに片方だけ光らせない。
        dialog.dataset.pick = side;
        const headline = runoff ? "同票" : won ? "勝利" : "敗北";
        const caption = runoff ? "決選ルーレットへ" : (won ? "はじめ" : rival.name) + "の勝ち";
        const banner = el("div.sv-verdict", { dataset: { side }, role: "status" }, [
          el("div.sv-cuts", { "aria-hidden": "true" }, cuts),
          el("div.sv-call", [
            el("strong", headline),
            el("div", [el("b", String(playerVotes)), " − ", el("b", String(rivalVotes))]),
            el("span", caption),
          ]),
        ]);
        comment.hidden = true;
        stage.append(banner);
        if (!runoff && won) SE.crowd(1.25);
        else SE.whoosh();
        return { label: runoff ? "決選へ" : "講評へ", duration: 1550 };
      },
    };
  };
}
