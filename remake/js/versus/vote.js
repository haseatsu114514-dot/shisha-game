// 一台勝負の投票札と最後のカットイン。確定した票を読み、決選の勝者はルーレットまで伏せる。
import { el } from "../core/util.js";
import { SE } from "../core/audio.js";
import { castArt } from "./cast.js";
import { expressionArt } from "./duel-portraits.js";

// 勝利の表情はフリー対戦と共通。立ち絵が届かない場合は従来の紹介絵に戻す。
export function victoryPortrait(fallback) {
  const image = expressionArt("hajime", "excited", ".sv-cheer");
  if (!image) return fallback;
  image.addEventListener("error", () => image.replaceWith(fallback), { once: true });
  return image;
}

// 完全勝利の紙吹雪。毎回同じ散り方にして、文字と顔へ重なりすぎない位置・遅れだけを変える。
const CONFETTI = Array.from({ length: 22 }, (_, i) => ({
  "--x": (i * 37 + 5) % 100 + "%", "--late": (i * 29) % 23 / 20 + "s", "--spin": (i % 2 ? 1 : -1) * (300 + i * 67 % 240) + "deg",
  "--drift": (i * 53) % 17 - 8 + "cqw", "--paper": ["#ffdf5f", "#ff7fb6", "#ffffff", "#9fe9de"][i % 4],
}));

// 四文字の判が落ちる時刻（css/versus-ballots.css の sv-perfect-stamp と同じ）に合わせ、最後の一打で客席が沸く。
const STAMP = { first: 620, every: 170 };
function celebrate(banner) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { SE.fanfare(); SE.crowd(2.2); return; }
  const at = (ms, play) => setTimeout(() => { if (banner.isConnected) play(); }, ms);
  SE.whoosh();
  for (let i = 0; i < 4; i++) at(STAMP.first + STAMP.every * i, () => SE.stamp());
  at(STAMP.first + STAMP.every * 3 + 120, () => { SE.fanfare(); SE.crowd(2.2); });
}

export function voteBroadcast(rival, match) {
  const { ballots, won, runoff, perfect, playerVotes, rivalVotes } = match;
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
      // カットインは短いので、表示してからのデコードを避ける。未着時も名前で対決を見せる。
      const pane = el("div", [el("b", name(id))]);
      const poster = castArt(id);
      const portrait = id === "hajime" && won && !runoff ? victoryPortrait(poster) : poster;
      // 立ち絵が読めないと castArt が同じ img の src を紹介絵へ差し替える。最初の decode だけでは
      // 差し替え後の読み込みを拾えないので、load のたびに URL ごと一度だけデコードし直す。
      // 完了時点で URL が変わっていたり、元のダイアログが表示中でなければ差し込まない（離脱・再戦後の混入防止）。
      const decoded = new Set();
      const place = image => {
        const url = image.currentSrc || image.src;
        if (!url || decoded.has(url)) return;
        decoded.add(url);
        image.decode().then(() => {
          if ((image.currentSrc || image.src) !== url || !image.naturalWidth || !dialog.isConnected) return;
          pane.replaceChildren(image);
        }).catch(() => { if (image !== poster) place(poster); }); // 勝利の表情が読めない時は従来の紹介絵
      };
      portrait.addEventListener("load", () => place(portrait));
      place(portrait);
      return pane;
    });
    return {
      present() {
        dialog.dataset.seat = ballots[current].code ? "regular" : "named";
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
        const headline = runoff ? "同票" : perfect ? "完全勝利" : won ? "勝利" : "敗北";
        const held = ballots.filter(vote => !vote.winner).length;
        const tally = (id, votes) => el("div", { role: "img", "aria-label": name(id) + " " + votes + "票" }, [
          el("b", String(votes)), el("span", name(id)),
        ]);
        const banner = el("div.sv-verdict", { dataset: { side, ...(perfect && { perfect: "" }) }, role: "status" }, [
          el("div.sv-cuts", { "aria-hidden": "true" }, cuts),
          perfect && el("div.sv-confetti", { "aria-hidden": "true" }, CONFETTI.map(style => el("i", { style }))),
          el("div.sv-call", [
            perfect ? el("strong", { role: "img", "aria-label": headline }, [...headline].map((char, i) => el("b", { style: { "--i": i } }, char)))
              : el("strong", headline),
            el("div.sv-vote-total", [
              tally("hajime", playerVotes), el("i", { "aria-hidden": "true" }), tally(rival.id, rivalVotes),
              held > 0 && el("small.sv-vote-hold", "見送り " + held + "票"),
            ]),
          ]),
        ]);
        // 途中経過はここでしまい、顔と同じ左右に最終票だけを出す。下の操作札は動かさない。
        dialog.querySelector(".ballot-board").hidden = true;
        stage.replaceChildren(banner);
        if (perfect) celebrate(banner);
        else if (!runoff && won) SE.crowd(1.25);
        else SE.whoosh();
        return { label: runoff ? "決選ルーレットへ" : "講評へ", duration: perfect ? 3400 : 1550 };
      },
    };
  };
}
