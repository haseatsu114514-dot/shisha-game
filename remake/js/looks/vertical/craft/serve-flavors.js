// 提供した一台の紙のカード。タップすると保存用の原画と配合の一覧を開く。
import { el } from "../../../core/util.js";
import { flavorCardButton } from "../../../craft/flavor-card-share.js";

export function servingFlavors(cs) {
  const card = flavorCardButton({ mix: cs.mix, test: "vt-serve-flavors", preview: true });
  if (!card) return null;
  card.className = "vtc-serve-flavors";
  card.setAttribute("aria-haspopup", "dialog");
  card.append(el("span", "カードを開く"));
  return card;
}
