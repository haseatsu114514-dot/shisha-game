// 心、雑念、時計と操作部品は本編と同じ要素を使う。回転・小窓・終了時は元の位置へ戻す。
import { el } from "../../../core/util.js";
import { portraitTools } from "./art.js";

const GUIDE_SPOTS = [["白丸", "core"], ["リフレッシュ", "refresh"], ["精密", "precision"], ["スティック", "pad"], ["ハート", "core"]];

export const dodgeView = {
  id: "dodge", step: "steam",
  match: panel => !!panel.querySelector(":scope > .steam"),
  tutorial: ({ lines, extras }) => [
    ...lines.map(say => ({ say, target: GUIDE_SPOTS.find(([word]) => say.includes(word))?.[1] ?? "field" })),
    ...extras.map(line => ({ target: "controls", ...line })),
  ],
  create() {
    const outcome = el("strong.vtc-dodge-outcome", { hidden: true });
    const pic = el("div.vtc-dodge-arena", [outcome]);
    const ctrl = el("div.vtc-dodge-input");
    const spots = { field: pic, controls: ctrl };
    let resize, source, board;
    const restores = [], icons = [];
    function move(node, parent) {
      const anchor = document.createComment("portrait");
      node.replaceWith(anchor);
      parent.append(node);
      restores.push(() => anchor.replaceWith(node));
    }
    return { pic, ctrl, spots,
      // 蒸らしの練習中（開始ボタンが出ている間）は、移動の説明もスミさんの吹き出しで言う（#4803。以前は左上の説明パネルだった）
      coach: () => board?.querySelector(".steam-warmup")
        ? "ハートはドラッグかスティックで動かせる。練習は採点なし、慣れたら始めよう"
        : "ハートを動かして、雑念をよけよう",
      thermo: () => null,
      sync(panel) {
        const report = panel.querySelector(":scope > .result-card:not(.done) .rc-report");
        const text = report?.dataset.status || "";
        if (outcome.textContent !== text) {
          outcome.textContent = text;
          outcome.hidden = !text;
          outcome.dataset.calm = String(report?.dataset.score === "100");
        }
        const steam = panel.querySelector(":scope > .steam");
        if (!steam || source === steam) return;
        source = steam;
        board = steam.querySelector(".dodge");
        const clock = steam.querySelector(".dodge-timer");
        const controls = steam.querySelector(".dodge-controls");
        move(board, pic);
        move(clock, board);
        move(controls, ctrl);
        spots.core = board.querySelector(".dodge-core");
        spots.pad = controls.querySelector(".dodge-pad");
        spots.precision = controls.querySelector(".dodge-precision");
        spots.refresh = controls.querySelector(".dodge-refresh");
        const arrows = el("i.vtc-dodge-arrows", { "aria-hidden": "true" },
          ["▲","▶","▼","◀"].map(mark => el("i", { text: mark })));
        spots.pad.append(arrows);
        icons.push(arrows);
        const progress = el("i.vtc-dodge-time", { "aria-hidden": "true" }, [el("i")]);
        board.append(progress);
        icons.push(progress);
        for (const [selector, tool] of [[".dodge-precision","slow"], [".dodge-refresh","bomb"], [".dodge-slash","attack"]]) {
          const icon = el("span.vtc-dodge-icon", { html: portraitTools[tool], "aria-hidden": "true" });
          const button = controls.querySelector(selector);
          // 元のテーマの長方形ボタン装飾は、元の作業台に戻す時に復元する。
          const skin = ["btn", "primary"].filter(name => button.classList.contains(name));
          button.classList.remove(...skin);
          restores.push(() => button.classList.add(...skin));
          button.prepend(icon);
          for (const badge of button.querySelectorAll(".action-recharge,.slash-count")) move(badge, icon);
          icons.push(icon);
        }
        const fit = () => {
          if (pic.clientWidth && pic.clientHeight) board.style.transform = 'scale(' +
            pic.clientWidth / parseFloat(board.style.width) + ',' + pic.clientHeight / parseFloat(board.style.height) + ')';
        };
        fit();
        resize = new ResizeObserver(fit);
        resize.observe(pic);
      },
      leave() {
        resize?.disconnect();
        board?.style.removeProperty("transform");
        icons.forEach(n => n.remove());
        restores.reverse().forEach(fn => fn());
      },
    };
  },
};
