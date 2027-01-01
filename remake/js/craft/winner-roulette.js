// ココタンが勝者を発表する演出だけ。得票・順位・乱数の種・試合の進行には触れない。
import { el } from "../core/util.js";
import { faceIconUrl } from "../core/data.js";
import { imgFileUrl } from "../core/img-file.js";
import { SE } from "../core/audio.js";
import { showScreen } from "../core/ui.js";
import { showMode, showConfetti, crestSvg } from "./tournament-show.js";

const INKS = ["#8026b4", "#136690", "#ad3658", "#226447"];
// ルーレット専用の絵は出場者IDで引く。ココタンは従来の顔のまま。
const PIXEL_FACES = new Set([
  "hajime", "naru", "adam", "minto", "ageha", "kumicho", "kuraudo",
  "ayatori", "steve", "volk", "sheikh", "master_hookah", "dr_charcoal",
]);

function face(id, name, fallback = faceIconUrl(id)) {
  const pixel = PIXEL_FACES.has(id);
  const src = pixel ? imgFileUrl(`ui/winner-roulette/${id}.png`) : fallback;
  const icon = el("span.rf-face", [el("b", { text: Array.from(name)[0] })]);
  if (src) icon.append(el(pixel ? "img.rf-pixel" : "img", { src, alt: "", draggable: "false",
    onerror: e => {
      const image = e.currentTarget;
      if (fallback && image.classList.contains("rf-pixel")) {
        image.classList.remove("rf-pixel");
        image.src = fallback;
      } else image.hidden = true;
    } }));
  return icon;
}

/** 名前を1行に並べる字の大きさのもと（全角で何字分か）。「あげは / 神崎竜二 / †黒羅雨℃† / はじめ」も帯の中に収める。 */
const ems = text => [...text].reduce((n, c) => n + (c.codePointAt(0) > 0xff ? 1 : .62), 0);

/** 固定針は12時。全員に同じ数のマスを配り、各顔だけ円盤と逆に回して常に正立させる。 */
export async function showWinnerRoulette({ finalists, winner, runoff, duel, profile }, eventName, nameOf) {
  const mode = showMode(), moving = mode !== "still" && mode !== "off" && typeof Element.prototype.animate === "function";
  const count = finalists.length, slots = count === 2 ? 8 : count * 3, step = 360 / slots;
  const stop = finalists.indexOf(winner);
  const travel = (Math.round((34 + stop) / slots) * slots - stop) * step;
  const sectors = [], faces = [];
  const playerFace = id => face(id, nameOf(id), id === profile?.id ? profile.face : undefined);
  const cells = Array.from({ length: slots }, (_, i) => {
    const k = i % count, id = finalists[k];
    sectors.push(INKS[k] + " " + i * step + "deg " + ((i + 1) * step - 1) + "deg", "#0d061a 0 " + (i + 1) * step + "deg");
    const icon = playerFace(id);
    faces.push(icon);
    return el("div.rf-seat", { dataset: { id }, style: { "--a": i * step + "deg" } }, [el("div.rf-socket", [icon])]);
  });
  const disc = el("div.rf-disc", { style: { background: "conic-gradient(from " + (-step / 2 + .5) + "deg," + sectors.join(",") + ")" } }, cells);
  const hub = el("div.rf-hub", [face("pakki", "ココタン"), el("i.rf-button")]);
  const names = finalists.map(id => nameOf(id)).join(" / ");
  const banner = el("div.rf-banner", { role: "status" }, [
    el("span", { text: duel ? "一台勝負" : runoff ? "決選進出" : "審査員の投票結果" }),
    el("strong", { text: names, style: { "--ems": ems(names).toFixed(2) } }),
  ]);
  const skip = el("button.rf-skip", { type: "button", text: "発表へ  ›" });
  const screen = el("div.count-screen.ts-count.is-counting.rf", {
    dataset: { test: "result-count", reveal: "ready", kind: duel ? "duel" : runoff ? "runoff" : "tournament", slots, players: count },
  }, [
    el("header.rf-head", [el("small", { text: eventName }), el("h1", { text: runoff ? "決選ルーレット" : duel ? "勝者発表" : "優勝発表" })]),
    el("div.rf-rim", { "aria-hidden": "true" }, [disc, hub, el("i.rf-pointer")]),
    banner, skip,
  ]);
  showScreen("count", screen);

  let skipped = false, wake, stopRoll;
  const animations = [];
  const advance = () => { skipped = true; wake?.(); };
  const onKey = e => {
    if (!active() || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault(); e.stopPropagation();
    if (!e.repeat) advance();
  };
  const wait = ms => new Promise(resolve => {
    if (skipped || mode === "off") return resolve();
    const timer = setTimeout(resolve, ms);
    wake = () => { clearTimeout(timer); resolve(); };
  });
  const active = () => screen.isConnected && !screen.classList.contains("done");
  screen.addEventListener("click", advance);
  window.addEventListener("keydown", onKey, true);
  try {
    if (moving) {
      await wait(510);
      if (!active()) return;
      screen.dataset.reveal = "press";
      if (!skipped) SE.stamp();
      await wait(160);
      if (!active()) return;
      screen.dataset.reveal = "spin";
      if (!skipped) {
        stopRoll = SE.drumroll(3.5);
        for (const node of [disc, ...faces]) {
          const angle = node === disc ? travel : -travel;
          animations.push(node.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(" + angle + "deg)" }],
            { duration: 3500, easing: "cubic-bezier(.25,.36,.74,1)", fill: "forwards" }));
        }
      }
      await wait(3500);
      if (!active()) return;
    }
    // スキップ・動きを減らす・通常再生で同じ1マスに止め、名前が出るまで顔は隠さない。
    stopRoll?.(); stopRoll = null;
    disc.style.transform = "rotate(" + travel + "deg)";
    for (const node of faces) node.style.transform = "rotate(" + (-travel) + "deg)";
    for (const animation of animations) animation.cancel();
    cells[stop].classList.add("rf-hit");
    screen.dataset.reveal = "lock";
    if (moving && !skipped) { SE.stamp(); await wait(900); }
    if (!active()) return;
    screen.dataset.reveal = "winner";
    screen.dataset.winner = winner;
    hub.replaceChildren(playerFace(winner), crestSvg({ laurel: false }));
    banner.replaceChildren(el("span", { text: duel ? "勝者" : "優勝" }), el("strong", { text: nameOf(winner) }));
    skip.hidden = true;
    if (mode !== "off") {
      showConfetti(screen, { count: 72, ms: 1800 });
      SE.fanfare();
      SE.crowd(1.4);
    }
    // 一度の操作で発表まで。続けてタップすれば次の開票へ。
    skipped = false;
    await wait(1900);
  } finally {
    stopRoll?.();
    for (const animation of animations) animation.cancel();
    screen.removeEventListener("click", advance);
    window.removeEventListener("keydown", onKey, true);
    screen.classList.remove("is-counting");
    if (duel) screen.remove();
  }
}
