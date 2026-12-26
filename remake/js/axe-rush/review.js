import { BLADE, KILLS } from "../minigames/axe-model.js";
import { killPlaces, zoneLabel } from "../minigames/axe-presentation.js";
import { drawReviewBoard } from "./board.js";
import { icon } from "./ui.js";

export function reviewTiles(shots) {
  const cells = shots.map((shot, index) => {
    const color = shot.called ? "blue" : shot.score === 6 ? "red" : "";
    return `<button data-action="review" data-index="${index}" aria-label="${index + 1}投目、${shot.score}点の着弾を見る">
      <i class="${color}">${shot.score}</i></button>`;
  });
  const halves = shots.length === 10;
  const rows = halves ? `<span>前半</span>${cells.slice(0, 5).join("")}<span>後半</span>${cells.slice(5).join("")}` : cells.join("");
  return `<div class="review-label">${icon("target")} 点数をタップして着弾を見る</div>
    <div class="slots review-tiles${halves ? " halves" : ""}">${rows}</div>`;
}

function describe(shot) {
  if (shot.dropReason === "short") return ["的の手前で落下", "もう少し長く上へスワイプしよう"];
  if (!shot.stuck) return ["板の外に落下", "もう少し内側を狙おう"];
  if (shot.outcome === "killshot-miss") {
    const target = KILLS.find(k => k.id === shot.called);
    const dx = target.x - shot.landing.x, dy = target.y - shot.landing.y;
    // Measure from the nearest part of the vertical blade, not just its centre.
    const side = Math.abs(dx) < target.outer / 2 ? "" : dx < 0 ? "左" : "右";
    const height = Math.abs(dy) < BLADE.halfLength + target.outer / 2 ? "" : dy < 0 ? "上" : "下";
    return [`宣言した${killPlaces[shot.called]}の青を外した`, `刃の位置から${side}${height}へ狙いをずらそう`];
  }
  if (shot.outcome === "killshot") return [zoneLabel(shot), shot.score === 8 ? "青の中心に刃が触れて最高得点！" : "青の中心に刃が触れると8点"];
  if (shot.closedAdjust) return ["閉じた円に命中", shot.score ? "開いている部分だけが得点になる" : "上級では閉じた円に触れると0点"];
  return [zoneLabel(shot), shot.score ? "刃が触れた一番高い点が入る" : "一番外の黒線より内側を狙おう"];
}

function draw(canvas, session, index) {
  const c = canvas.getContext("2d"), shot = session.shots[index];
  c.setTransform(2, 0, 0, 2, 390, 390);
  drawReviewBoard(c, session, index);
  const { x, y } = shot.stuck ? shot.landing : shot.aim;
  c.translate(x, y);
  c.beginPath();
  if (shot.stuck) {
    c.moveTo(0, -BLADE.halfLength);
    c.lineTo(0, BLADE.halfLength);
    for (const d of [-1, 1]) {
      c.moveTo(d * .145, -.045);
      c.lineTo(d * .09, 0);
      c.lineTo(d * .145, .045);
    }
  } else {
    c.arc(0, 0, .12, 0, 2 * Math.PI);
    c.setLineDash([.05, .045]);
  }
  c.lineWidth = .073;
  c.strokeStyle = "#241018";
  c.stroke();
  c.lineWidth = .036;
  c.strokeStyle = "#ffe427";
  c.stroke();
  c.setLineDash([]);
}

export function openReview(modal, sheet, session, index) {
  // Restore the scorecard in place, without repeating the record update or victory cue.
  const previous = [...modal.children], title = modal.getAttribute("aria-label");
  const scroll = modal.querySelector(".body").scrollTop;
  const opener = modal.querySelectorAll('[data-action="review"]')[index];
  sheet("着弾の振り返り", `<div class="shot-review">
    <div class="group"><button aria-label="前の投球">${icon("arrow")}前</button>
    <strong aria-live="polite"></strong><button aria-label="次の投球">次${icon("arrow")}</button></div>
    <canvas width="780" height="780" aria-hidden="true"></canvas>
    <div class="review-label"></div><div class="review-note" aria-live="polite"></div>
    </div>`, '<button class="playbtn primary" data-action="back">結果に戻る</button>', false);
  const panel = modal.querySelector(".shot-review");
  function show(step) {
    const { shots } = session;
    index = (index + step + shots.length) % shots.length;
    const shot = shots[index], [label, tip] = describe(shot);
    panel.querySelector("strong").textContent = `${index + 1} / ${shots.length} 投`;
    draw(panel.querySelector("canvas"), session, index);
    panel.querySelector(".review-label").textContent = shot.stuck ? "金の線が刃の位置" : "点線は狙った位置";
    panel.querySelector(".review-note").innerHTML = `<b>${shot.score}点</b>${label}<p>${tip}</p>`;
  }
  const [prev, next] = panel.querySelectorAll("button");
  prev.onclick = () => show(-1);
  next.onclick = () => show(1);
  show(0);
  return () => {
    modal.replaceChildren(...previous);
    modal.setAttribute("aria-label", title);
    modal.querySelector(".body").scrollTop = scroll;
    opener.focus({ preventScroll: true });
  };
}
