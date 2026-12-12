// シーシャくじの賞の札に載せる景品の絵。採用済みの商品絵（葉のパッケージ・機材・台）をそのまま使う。
// 絵が無い景品（小物・絵が未制作の台）は、賞の色のリボンを掛けた箱（景品の包み）にする。
import { el } from "../core/util.js";
import { DB } from "../core/data.js";
import { equipmentFinish } from "../craft/equipment-style.js";
import { equipmentArtwork, flavorPackageArt } from "./shop.js";
import { COAL_BOX_ART } from "./coal-box-art.js";

/** 原画の box の範囲だけを、size の正方形に収めて見せる */
function windowImg(url, [x, y, w, h], [fullW, fullH], size) {
  const k = Math.min(size / w, size / h);
  const frame = el("span.kj-art-img", { style: { width: `${w * k}px`, height: `${h * k}px` } });
  const image = el("img", { alt: "", decoding: "async", draggable: "false", style: {
    width: `${fullW * k}px`, height: `${fullH * k}px`, left: `${-x * k}px`, top: `${-y * k}px`,
  }, onerror: () => frame.replaceWith(giftBox()) });
  frame.append(image);
  image.src = url;
  return frame;
}

/** 景品の包み（絵の無い景品）。色は札の賞の色（CSS の --kj-main / --kj-acc）に従う */
function giftBox() {
  return el("span.kj-gift", [el("i.kj-gift-lid"), el("i.kj-gift-box"), el("i.kj-gift-bow")]);
}

/** 葉のパッケージ（絵が無ければ null）。読み込めなかったときは景品の包みに替える（ショップ用の文字の札は出さない） */
function leaf(id, size) {
  const art = flavorPackageArt(id, size);
  if (!art?.classList.contains("generated")) return null;
  art.classList.add("kj-art-leaf");
  art.style.width = art.style.height = `${size}px`;
  const holder = el("span.kj-art-pack", [art]);
  art.querySelector("img")?.addEventListener("error", () => holder.replaceChildren(giftBox()));
  return holder;
}

/** 景品の絵。size は絵を収める正方形の一辺（px） */
export function prizeArt(prize, size = 220) {
  if (prize.equipId) {
    // 炭は箱で、それ以外は店と同じ基本形・仕上げで見せる。
    const item = DB.equipById?.[prize.equipId];
    const art = COAL_BOX_ART[prize.equipId] || equipmentArtwork(item);
    if (!art) return giftBox();
    const frame = windowImg(art.url, art.box, art.size, size);
    const finish = equipmentFinish(item);
    if (finish) frame.style.filter = finish;
    return frame;
  }
  if (prize.type === "flavor" && prize.flavorId) return leaf(prize.flavorId, size) || giftBox();
  if (prize.type === "flavor" && prize.flavors?.length) {
    // 詰め合わせは、中身のパッケージを扇のように重ねる
    const each = Math.round(size * 0.62);
    const packs = prize.flavors.slice(0, 3).map((f) => leaf(f.id, each)).filter(Boolean);
    if (packs.length) return el("span.kj-art-fan", { dataset: { n: String(packs.length) } }, packs);
  }
  return giftBox();
}
