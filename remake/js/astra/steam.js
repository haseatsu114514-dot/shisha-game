// 試遊ページ限定。雑念よけの操作・弾の座標・採点は本編の盤をそのまま使う。
import { el } from "../core/util.js";
import { setText, setData } from "../core/dom-write.js";
import { sessionAtBench } from "../craft/session.js";
import { MIND_LABELS } from "../craft/steam-mind.js";
import { dodgeView } from "../looks/vertical/craft/dodge.js";

function dial() {
  return el("div.astra-dial", { "aria-hidden": "true", html: `<svg viewBox="-160 -160 320 320" fill="none" stroke="currentColor">
    <defs>
      <!-- 白い下地が残る輪郭だけを内側へ詰め、毛先には薄い墨色の縁を残す。 -->
      <filter id="astra-hajime-edge" color-interpolation-filters="sRGB">
        <feMorphology in="SourceAlpha" operator="erode" radius="1.5" result="core"/>
        <feFlood flood-color="#191626" flood-opacity=".55" result="ink"/>
        <feComposite in="ink" in2="SourceAlpha" operator="in" result="outline"/>
        <feComposite in="SourceGraphic" in2="core" operator="in" result="portrait"/>
        <feComposite in="portrait" in2="outline" operator="over"/>
      </filter>
    </defs>
    <circle r="150" stroke-width=".7"/><circle r="142" stroke-width="5" stroke-dasharray=".85 6.12"/>
    <circle r="130" stroke-width=".55"/><circle r="115" stroke-dasharray="2 8" opacity=".5"/>
    ${Array.from({ length: 12 }, (_, i) => `<g transform="rotate(${i * 30})"><path d="M0 -157 3 -150 0 -143 -3 -150Z" fill="currentColor"/><path d="M0 -139V-124"/></g>`).join("")}
    <path d="M-150 0H150 M0 -150V150" stroke-width=".5" opacity=".5"/></svg>` });
}

// 芯と光を一枚の小さな絵にまとめ、同種の全弾で共用。弾本体の測定寸法は変えない。
function light(color, shape) {
  const image = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-28 -28 56 56">
    <radialGradient id="halo"><stop stop-color="${color}" offset=".11"/><stop stop-color="${color}" stop-opacity=".27" offset=".51"/><stop stop-color="${color}" stop-opacity="0" offset="1"/></radialGradient>
    <circle r="27" fill="url(#halo)"/><g fill="${color}" stroke="#fff6d5" stroke-width="1.8">${shape}</g>
    <circle cx="-1" cy="-1" r="3" fill="white"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(image)}")`;
}

function lights(pic, stage) {
  const [orb, spark] = ({
    local: ["#70d7ff", "#ffad66"], prefectural: ["#ff7d97", "#bdf477"],
    national: ["#8b8bff", "#ff7ac8"], world: ["#ffbd5e", "#61ebdd"], exhibition: ["#c18cff", "#b2ecff"],
  })[stage] ?? ["#be99ff", "#ffbe7e"];
  const images = {
    orb: light(orb, '<circle r="7"/>'),
    spark: light(spark, '<path d="M0-12Q2-2 12 0Q2 2 0 12Q-2 2-12 0Q-2-2 0-12Z"/>'),
    crystal: light("#b784ff", '<path d="M0-11L9 0 0 11-9 0Z"/>'),
    coal: light("#ff7966", '<circle r="10"/>'),
    smoke: light("#c2a3ff", '<circle r="13"/>'),
  };
  for (const [type, image] of Object.entries(images)) pic.style.setProperty("--astra-" + type, image);
}

// 盤と入力要素は作り直さずに配置だけを変える。本編の設定・セーブからは独立。
function padLayouts(ctrl) {
  const key = "astra.padLayout";
  const layouts = [["arc", "三角"], ["rows", "縦並び"], ["mirror", "左右反転"]];
  const buttons = layouts.map(([id, text]) => el("button", {
    type: "button", text, dataset: { layout: id },
    onclick() {
      if (ctrl.querySelector(".dodge-pad.held")) return;
      select(id);
      try { localStorage.setItem(key, id); } catch { /* 保存不可でもこの一台では使える */ }
    },
  }));
  function select(id) {
    ctrl.dataset.layout = layouts.some(([name]) => name === id) ? id : "arc";
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(button.dataset.layout === ctrl.dataset.layout));
    }
  }
  let saved;
  try { saved = localStorage.getItem(key); } catch { /* 初期配置を使う */ }
  select(new URLSearchParams(location.search).get("pad") || saved);
  ctrl.append(el("div.astra-layouts", { role: "group", "aria-label": "操作パッドの配置" }, buttons));
}

let installed = false;
export function installDodge() {
  if (installed) return;
  installed = true;
  const create = dodgeView.create;
  dodgeView.create = kit => {
    const view = create(kit);
    padLayouts(view.ctrl);
    const sky = dial();
    const mind = el("b"), hits = el("b");
    const time = el("div", [el("small", "残り時間")]);
    view.pic.append(el("div.astra-status", [
      el("div", [el("small", "心境"), mind]), time, el("div", [el("small", "被弾"), hits]),
    ]));
    let board;
    return {
      ...view,
      thermo: () => null,
      sync(panel, bench) {
        view.sync(panel, bench);
        if (!board) {
          board = view.pic.querySelector(".dodge");
          if (!board) return;
          lights(view.pic, board.dataset.stage);
          board.querySelector(".dodge-hajime-bg").before(sky);
          // 元の時計は本編が更新し続ける。leave 時の復元は dodgeView に任せる。
          time.append(board.querySelector(".dodge-timer"));
        }
        const cs = sessionAtBench(bench);
        const level = board.dataset.mental;
        setData(mind, "level", level);
        setText(mind, MIND_LABELS[level]);
        setText(hits, (cs?.steamLive?.hits ?? cs?.steam?.hits ?? 0) + " 回");
      },
      leave() {
        sky.remove();
        view.leave();
      },
    };
  };
}
