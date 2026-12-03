import { addActivityTutorial } from "../../js/core/activity-tutorial.js";
import { el } from "../../js/core/util.js";

const board = document.getElementById("board");
const start = document.getElementById("start");
const intro = document.getElementById("intro");
const howto = document.getElementById("howto");
const tutorial = addActivityTutorial(board, {
  id: "rokuro", speaker: "meguru", name: "瀬戸メグル", face: document.getElementById("face").src, auto: false,
  holdOnRotate: parent.document.documentElement.dataset.look === "vertical",
  steps: [
    { target: "#lamps", text: "光ってる札が、今の工程。土が器になるまで、この順で手を入れていこう" },
    { target: ".pedal-track", text: "左でろくろを回すよ。上ほど速い。白い針を金の帯の中に入れて" },
    { target: "#pad", text: "まずは芯出し。右のパッドが「押す」「離す」って言うから、それに合わせて" },
    { target: '#lamps [data-step="open"]', text: "穴あけはパッドを押して、金の線で離す。底は残してね" },
    { target: '#lamps [data-step="pull"]', text: "挽き上げは、金の輪を指で下から上へ。指をつけたまま、三回ね" },
    { target: '#lamps [data-step="shape"]', text: "形は、押したまま左右に動かして選ぶ。離すと決まるよ" },
    { target: '#lamps [data-step="cut"]', text: "最後は左のペダルを下げて、ろくろを止める。右をタップして糸を引こう" },
  ],
});

function explain({ once = false, begin = null } = {}) {
  const atIntro = board.dataset.phase === "intro";
  const done = () => {
    if (atIntro) {
      intro.hidden = false;
      board.dataset.phase = "intro";
    }
    howto.style.removeProperty("visibility");
    if (begin) begin();
    else replay.focus({ preventScroll: true });
  };
  if (!tutorial.open({ once, onClose: done, finishLabel: begin ? "やってみる" : "遊び方に戻る" })) return false;
  if (atIntro) {
    intro.hidden = true;
    board.dataset.phase = "play";
  }
  // 遊び方の札が開いている間は、ろくろの元の進行も止まる。
  howto.style.visibility = "hidden";
  return true;
}

start.addEventListener("click", (event) => {
  if (explain({ once: true, begin: () => start.click() })) event.stopImmediatePropagation();
}, { capture: true });

const replay = el("button.gold.big", {
  type: "button", text: "メグルの案内", dataset: { test: "rokuro-tutorial-replay" },
  style: { marginTop: "16px" }, onclick: () => explain(),
});
function toggleReplay() { replay.hidden = !portrait.matches; }
const portrait = matchMedia("(orientation: portrait)");
toggleReplay();
portrait.addEventListener("change", toggleReplay);
howto.append(replay);

addEventListener("pagehide", () => {
  portrait.removeEventListener("change", toggleReplay);
  tutorial.destroy();
}, { once: true });
