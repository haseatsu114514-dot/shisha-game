// 勝利直後だけの目印。セーブやフリー対戦には持ち込まない。
import { el } from "../core/util.js";

let newFlavor;
export function markNewFlavor(id) {
  newFlavor = id;
}

export function glintNewFlavor(id, tile) {
  if (id !== newFlavor) return;
  newFlavor = null;
  if (document.body.classList.contains("reduce-shake") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const glint = el("span.sv-new-glint", { "aria-hidden": "true" });
  glint.addEventListener("animationend", event => {
    if (event.animationName === "sv-new-glint") glint.remove();
  });
  tile.append(glint);
}
