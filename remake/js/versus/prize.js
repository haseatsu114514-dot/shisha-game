// 勝利直後だけの目印。セーブやフリー対戦には持ち込まない。
import { el } from "../core/util.js";
import { ONE_PAN } from "./rules.js";

// 店の報酬はカードで先に仕入れた葉と重なることがある。
export function shopReward(progress, rival) {
  const owned = progress.extraFlavors.includes(rival.reward);
  const newPan = progress.defeated.length === 1 ? ONE_PAN.filter(id => !progress.extraFlavors.includes(id)).length : 0;
  return {
    owned,
    caption: owned ? "入荷済み・次の周回も使える" : rival.name + "の得意な味（今回のみ）",
    bonus: newPan ? "ONE PANの" + newPan + "種も今回のみ解禁！" : "",
  };
}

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
