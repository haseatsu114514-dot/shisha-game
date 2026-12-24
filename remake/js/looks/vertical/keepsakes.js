import { el } from "../../core/util.js";
import { BOND_MOUTHPIECES, ownsSkin } from "../../core/tool-skins.js";
import { renderObject } from "../../core/atelier.js";

// 贈り物の順は tool-skins。未入手分は空け、最後の一枠は所持数に使う。
export function fillCase(art, owners) {
  let count = 0;
  const gifts = Object.values(BOND_MOUTHPIECES).flat();
  const slots = el("span.atelier-slots", gifts.map(gift => {
    if (!owners.some(owner => ownsSkin(owner, gift.id))) return el("i");
    count++;
    return el("img", { src: gift.image, alt: gift.name, draggable: "false", loading: "lazy" });
  }));
  slots.append(el("b", { text: count + " / " + gifts.length }));
  art.append(slots);
}

export function giftCase(owner) {
  const photo = renderObject("mouthpieces", "交流の贈り物");
  fillCase(photo, [owner]);
  return photo;
}
