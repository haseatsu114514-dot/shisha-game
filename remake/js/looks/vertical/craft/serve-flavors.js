// 提供した一台の紙のカード。小さな画面でも名前と量が読めるよう、手元には量の多い順に3行だけ出す。
import { el } from "../../../core/util.js";
import { DB } from "../../../core/data.js";
import { storeLogo } from "../../../core/store-logos.js";
import { buildFlavorCardData, FLAVOR_CARD_HEADER, formatFlavorCardGrams, formatFlavorRowLabel } from "../../../craft/flavor-card.js";
import { flavorCardButton } from "../../../craft/flavor-card-share.js";

export function servingFlavors(cs) {
  // 白紙の味カードを選んだ場合は、見た目だけでなく読み上げや拡大表示からも配合を伏せる。
  if (cs.blindService) return null;
  const card = flavorCardButton({ mix: cs.mix, test: "vt-serve-flavors" });
  if (!card) return null;
  const { rows } = buildFlavorCardData({ mix: cs.mix, flavors: DB.flavorById });
  const shown = rows.slice(0, 3);
  const more = rows.length - shown.length;
  card.className = "vtc-serve-flavors";
  card.setAttribute("aria-haspopup", "dialog");
  card.replaceChildren(
    el("span.vtc-serve-flavors-head", [
      el("b", FLAVOR_CARD_HEADER),
      el("span", more ? `ほか${more}種も見る` : "カードを開く"),
    ]),
    el("span.vtc-serve-flavors-list", shown.map(row =>
      el("span", [el("span", formatFlavorRowLabel(row)), el("b", formatFlavorCardGrams(row.grams))]))),
    storeLogo("tonari", { width: 48, height: 44 }),
  );
  return card;
}
