import { addActivityTutorial } from "../../js/core/activity-tutorial.js";
import { el } from "../../js/core/util.js";

const board = document.getElementById("board");
const start = document.getElementById("start");
const intro = document.getElementById("intro");
const howto = document.getElementById("howto");
// 中級・上級はペダルを自分で踏む。初級はペダルを出さず自動で回すので、ペダルの段を照らさない。
const PEDAL_STEP = { target: ".pedal-track", text: "まず左の金の帯をタップ。指を離しても回るよ" };
const PEDAL_STEPS = [
  { target: "#lamps", text: "金色が今の工程だよ" },
  PEDAL_STEP,
  { target: "#pad", text: "このボタンで土を動かすよ。上の合図で押す、離す" },
  { target: '#lamps [data-step="open"]', text: "くぼみは長押し。金の帯で離してね" },
  { target: '#lamps [data-step="pull"]', text: "金の輪と一緒に上へ。指を離して、全部で三回ね" },
  { target: '#lamps [data-step="shape"]', text: "左右になぞって、好きな形で離そう" },
  { target: '#lamps [data-step="cut"]', text: "ペダルを下げて、糸を手前へ。下になぞるんだ" },
  { target: "#cue", text: "ここを見て。僕がタイミングを教えるよ" },
];
const EASY_STEPS = [
  PEDAL_STEPS[0],
  { target: ["#pad", "#easy-shapes"], text: "操作はここだよ。回転は僕に任せて" },
  { target: "#cue", text: "芯出しは、ぶれが止まるまで長押し" },
  { target: '#lamps [data-step="open"]', text: "くぼみも長押し。「離す」で指を上げてね" },
  { target: '#lamps [data-step="pull"]', text: "ボタンを上になぞって、指を離す。二回ね" },
  { target: '#lamps [data-step="shape"]', text: "好きな形をタップしよう" },
  { target: '#lamps [data-step="cut"]', text: "糸は手前へ。下になぞるか、タップで切れるよ" },
  PEDAL_STEPS[7],
];
const meguru = {
  speaker: "meguru", name: "瀬戸メグル", face: document.getElementById("face").src, auto: false,
  holdOnRotate: parent.document.documentElement.dataset.look === "vertical",
};
// 旧版の既読には段の区別がない。初級では引き継ぎ、手動の初回だけ中級・上級で共通に記録する。
const easy = addActivityTutorial(board, { ...meguru, id: "rokuro", steps: EASY_STEPS });
const manualSteps = [];
const manual = addActivityTutorial(board, { ...meguru, id: "rokuro_pedal", steps: manualSteps });

function explain({ once = false, begin = null } = {}) {
  const atIntro = board.dataset.phase === "intro";
  const tutorial = board.dataset.tier === "easy" ? easy : manual;
  if (tutorial === manual) {
    // 初級の後は新しい操作だけ。初見で手動を選ぶ時と手びきからの再読は全工程を見せる。
    const pages = once && easy.seen ? [PEDAL_STEP] : PEDAL_STEPS;
    manualSteps.splice(0, manualSteps.length, ...pages);
  }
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
  onclick: () => explain(),
});
function toggleReplay() { replay.hidden = !portrait.matches; }
const portrait = matchMedia("(orientation: portrait)");
toggleReplay();
portrait.addEventListener("change", toggleReplay);
howto.append(replay);

addEventListener("pagehide", () => {
  portrait.removeEventListener("change", toggleReplay);
  easy.destroy();
  manual.destroy();
}, { once: true });
