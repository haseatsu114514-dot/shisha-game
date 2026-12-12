// 心、雑念、時計と操作部品は本編と同じ要素を使う。回転・小窓・終了時は元の位置へ戻す。
import { el } from "../../../core/util.js";
import { setPortraitDodgeRatio } from "../../../craft/dodge-field.js";
import { portraitTools } from "./art.js";

/**
 * 盤を置く枠（.vtc-dodge-arena）の縦横比。本編が盤の寸法を決める時（工程の部品を出す前）に読むので、その時の作る場面は前の工程の形か、
 * まだ出ていない。雑念よけの形の作る場面を見えないまま外枠（作る場面は外枠いっぱい）に置いて、同じ CSS で枠を測る。縦の外枠が無い時は 1（正方形）。
 */
function arenaRatio() {
  const host = document.querySelector(".vt-shell");
  if (!host) return 1;
  const arena = el("div.vtc-dodge-arena");
  const probe = el("div.vtc", { "aria-hidden": "true", dataset: { step: "dodge" }, style: { visibility: "hidden", pointerEvents: "none" } },
    [el("div.vtc-pic", [arena])]);
  host.append(probe);
  const { width, height } = arena.getBoundingClientRect();
  probe.remove();
  return width > 0 && height > 0 ? width / height : 1;
}
setPortraitDodgeRatio(arenaRatio);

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
    let resize, source, board, sourceBench;
    const restores = [], icons = [];
    function move(node, parent) {
      const anchor = document.createComment("portrait");
      node.replaceWith(anchor);
      parent.append(node);
      restores.push(() => anchor.replaceWith(node));
    }
    return { pic, ctrl, spots,
      coach: () => "ハートを動かして、雑念をよけよう",
      thermo: () => ({ node: source?.querySelector(".thermo"), mode: "live", showRange: true, note: "蒸らし後" }),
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
        sourceBench = panel.closest(".bench");
        sourceBench?.setAttribute("data-portrait-dodge", "");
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
        // 盤は縦横同じ倍率で枠に収め、真ん中に置く（引き伸ばさない。本編が枠の形に合わせた寸法で盤を作るので、余りはほぼ出ない）
        const fit = () => {
          const width = parseFloat(board.style.width), height = parseFloat(board.style.height);
          if (!pic.clientWidth || !pic.clientHeight || !width || !height) return;
          const scale = Math.min(pic.clientWidth / width, pic.clientHeight / height);
          const x = (pic.clientWidth - width * scale) / 2, y = (pic.clientHeight - height * scale) / 2;
          board.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${scale.toFixed(5)})`;
        };
        fit();
        resize = new ResizeObserver(fit);
        resize.observe(pic);
      },
      leave() {
        resize?.disconnect();
        sourceBench?.removeAttribute("data-portrait-dodge");
        board?.style.removeProperty("transform");
        icons.forEach(n => n.remove());
        restores.reverse().forEach(fn => fn());
      },
    };
  },
};
