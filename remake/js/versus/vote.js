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
    // 票を開くまで行き先は伏せ、開いた分だけ顔札に左右の印を残す。
    const seats = stage.querySelectorAll(".ballot-progress li");
    const count = el("b");
    stage.querySelector(".ballot-event").replaceChildren(count, " / " + ballots.length);
    let current = 0;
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
        count.textContent = String(++current);
        delete dialog.dataset.pick;
        slip.replaceChildren();
        SE.card();
      },
      reveal(index) {
        const { winner, name: voter } = ballots[index];
        dialog.dataset.pick = !winner ? "hold" : winner === "hajime" ? "player" : "rival";
        seats[index].dataset.pick = dialog.dataset.pick;
        seats[index].setAttribute("aria-label", voter + "、" + (winner ? name(winner) + "に1票" : "見送り"));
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
        const held = ballots.filter(vote => !vote.winner).length;
        const tally = (id, votes) => el("div", { role: "img", "aria-label": name(id) + " " + votes + "票" }, [
          el("b", String(votes)), el("span", name(id)),
        ]);
        const banner = el("div.sv-verdict", { dataset: { side }, role: "status" }, [
          el("div.sv-cuts", { "aria-hidden": "true" }, cuts),
          el("div.sv-call", [
            el("strong", headline),
            el("div.sv-vote-total", [
              tally("hajime", playerVotes), el("i", { "aria-hidden": "true" }), tally(rival.id, rivalVotes),
              held > 0 && el("small.sv-vote-hold", "見送り " + held + "票"),
            ]),
          ]),
        ]);
        // 途中経過はここでしまい、顔と同じ左右に最終票だけを出す。下の操作札は動かさない。
        dialog.querySelector(".ballot-board").hidden = true;
        stage.replaceChildren(banner);
        if (!runoff && won) SE.crowd(1.25);
        else SE.whoosh();
        return { label: runoff ? "決選ルーレットへ" : "講評へ", duration: 1550 };
      },
    };
  };
}
