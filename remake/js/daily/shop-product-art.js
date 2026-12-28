import { el } from "../core/util.js";
import { SHOP_ART } from "./shop-art.js";
import { AF_VANILLA_ART } from "./shop-art-af-vanilla.js";
import { REMAINING_SHOP_ART } from "./shop-art-remaining.js";
import { LIMITED_FLAVOR_ART } from "./shop-art-limited.js";
import { NEW_FLAVOR_ART } from "./shop-art-new-flavors.js";
import { FLAVOR_CARTONS_3287_ART } from "./shop-art-flavor-cartons-3287.js";
import { CHARACTER_FLAVOR_ART } from "./shop-art-character-flavors.js";
import { MAKER_REORG_ART } from "./shop-art-maker-reorg.js";
import { AF_MASTER_ART } from "./shop-art-af-master.js";
import { DOBAJ_ART } from "./shop-art-dobaj.js";
import { JIBIER_ART } from "./shop-art-jibier.js";
import { NIGHTSIDE_ART } from "./shop-art-nightside.js";
import { AFSAHR_ART } from "./shop-art-afsahr.js";
import { FORCEFECT_ART } from "./shop-art-forcefect.js";
import { FUWARI_ART } from "./shop-art-fuwari.js";
import { ONEPAN_ART } from "./shop-art-onepan.js";

export const generatedFlavorArt = id => AF_MASTER_ART[id] || DOBAJ_ART[id] || JIBIER_ART[id] || NIGHTSIDE_ART[id]
  || AFSAHR_ART[id] || FORCEFECT_ART[id] || FUWARI_ART[id] || ONEPAN_ART[id]
  || MAKER_REORG_ART[id] || AF_VANILLA_ART[id] || SHOP_ART[id] || REMAINING_SHOP_ART[id] || LIMITED_FLAVOR_ART[id]
  || NEW_FLAVOR_ART[id] || CHARACTER_FLAVOR_ART[id] || FLAVOR_CARTONS_3287_ART[id];

// 商品の絵だけを切り出し、生成パッケージには余白を付ける。
export function windowArt(item, url, box, dimensions, size, kind, fallback, { unit = "px", lazy = false } = {}) {
  const [x, y, w, h] = box;
  const margin = kind === "generated" ? .88 : 1;
  const scale = Math.min(size * margin / w, size * margin / h);
  const scaled = value => `${value * scale}${unit}`;
  const root = el(`span.shop-product-art.${kind}`, { "aria-hidden": "true", dataset: { productArt: item.id } });
  const image = el("img", {
    alt: "", decoding: "async", loading: lazy ? "lazy" : null,
    style: {
      position: "absolute", maxWidth: "none", width: scaled(dimensions[0]), height: scaled(dimensions[1]),
      left: scaled(-x), top: scaled(-y),
    },
    onerror: () => root.replaceWith(fallback()),
  });
  root.append(el("span", { style: { position: "relative", display: "block", overflow: "hidden",
    width: scaled(w), height: scaled(h), flex: "none" } }, [image]));
  image.src = url;
  return root;
}

/** 店・制作・報酬欄で同じパッケージを使う。未収録や配信失敗の時は呼び出し先の表示に戻す。 */
export function flavorPackageArt(id, size = 54, options = {}) {
  const { fallback = () => el("span.shop-product-art", { "aria-hidden": "true", dataset: { productArt: id } }, [
    el("span.shop-type-mark", { style: { fontSize: "10px", letterSpacing: "0", whiteSpace: "nowrap" }, text: "フレーバー" }),
  ]), ...display } = options;
  const art = generatedFlavorArt(id);
  return art ? windowArt({ id }, art.url, art.box, art.size, size, "generated", fallback, display) : fallback();
}
