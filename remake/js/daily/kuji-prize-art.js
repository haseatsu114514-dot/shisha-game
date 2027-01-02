// シーシャくじの賞の札に載せる景品の絵。採用済みの商品絵（葉のパッケージ・機材・台）をそのまま使う。
// 絵が無い景品（小物・絵が未制作の台）は、賞の色のリボンを掛けた箱（景品の包み）にする。
import { el } from "../core/util.js";
import { DB } from "../core/data.js";
import { equipmentArtFilter, equipmentArtwork, flavorPackageArt } from "./shop.js";
import { shopEl, shopCrop } from "./shop-elements.js";
import { generatedFlavorArt } from "./shop-product-art.js";
import { COAL_BOX_ART } from "./coal-box-art.js";
import { TOOL_SKINS, MOUTHPIECES, BOND_MOUTHPIECE_BY_ID, HANDLE_SKINS, paletteSkinsFor } from "../core/tool-skins.js";
import { hosePreview } from "../looks/vertical/hose-preview.js";
import { tongPreview } from "../looks/vertical/craft/heat-tongs.js";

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
function giftBox(make = el) {
  return make("span.kj-gift", [make("i.kj-gift-lid"), make("i.kj-gift-box"), make("i.kj-gift-bow")]);
}

/** 葉のパッケージ（絵が無ければ null）。読み込めなかったときは景品の包みに替える（ショップ用の文字の札は出さない） */
function leaf(id, size, sheet) {
  if (sheet) {
    const data = generatedFlavorArt(id);
    if (!data) return null;
    return shopEl("span.kj-art-pack", [shopCrop("span.shop-product-art.generated.kj-art-leaf", data, size,
      { margin: .88, fallback: () => giftBox(shopEl) })]);
  }
  const art = flavorPackageArt(id, size);
  if (!art?.classList.contains("generated")) return null;
  art.classList.add("kj-art-leaf");
  art.style.width = art.style.height = `${size}px`;
  const holder = el("span.kj-art-pack", [art]);
  art.querySelector("img")?.addEventListener("error", () => holder.replaceChildren(giftBox()));
  return holder;
}

const rigForColor = id => paletteSkinsFor("rig").find(s => s.id === id);

// 台と撮影背景は限定色と所持を共有する。表示するときのカタログに合わせ、保存した箱は書き換えない。
export function skinSetDescription(prize) {
  const rig = rigForColor(prize.skinId);
  if (!rig) return prize.desc;
  const tip = MOUTHPIECES[prize.mouthpieceId];
  const props = `台・ホース・トングの外観「${rig.name}」` + (tip ? `とマウスピース「${tip.name}」` : "");
  return rig.backdrop ? props + ` 撮影背景「${rig.backdrop.name}」付き` : props;
}

// 明細・当選札とも、同じ色の道具を一つの窓に並べる。台の外観が付く色だけ左に台を置く。
function skinPrize(paint, tip, size, sheet, charTip = null) {
  const rig = paint && rigForColor(paint.id);
  const frame = sheet
    ? el("span.rs-crop.s-kj-art-img.s-kj-skin", { dataset: { kind: "crop" }, style: { aspectRatio: "1" } })
    : el("span.kj-art-img.kj-skin", { style: { width: `${size}px`, height: `${size}px` } });
  if (!sheet) frame.kujiSkinPreview = () => skinPrize(paint, tip, size, true, charTip);
  function place(node, x, y, w, h, angle = 0) {
    Object.assign(node.style, {
      position: "absolute", left: x + "%", top: y + "%", width: w + "%", height: h + "%",
      objectFit: "contain", transform: `rotate(${angle}deg)`,
    });
    frame.append(node);
  }
  const picture = skin => el("img", { src: skin.image, alt: "", decoding: "async", draggable: "false",
    onerror: () => frame.replaceWith(giftBox(sheet ? shopEl : el)) });
  if (!paint) {
    place(picture(tip), 0, 0, 100, 100, 18);
    return frame;
  }
  const preview = html => el("span", { html }).firstElementChild;
  if (paint.tool) {
    const render = paint.tool === "tongs" ? tongPreview : hosePreview;
    place(preview(render(paint)), 1, 16, 98, 68, -16);
    return frame;
  }
  if (rig) place(picture(rig), 0, 0, 40, 100);
  const left = rig ? 35 : 0;
  place(preview(hosePreview(paint)), left, 9, (tip ? 77 : 100) - left, 43, -10);
  place(preview(tongPreview(paint)), left, 57, 100 - left, 39, -13);
  if (tip) place(picture(tip), 74, 0, 24, 65, 10);
  // キャラマウスピース特典は左下に小さく添える。
  if (charTip) place(picture(charTip), 2, 52, 22, 46, -12);
  return frame;
}

/** 景品の絵。size は絵を収める正方形の一辺（px） */
export function prizeArt(prize, size = 220, sheet = false) {
  const make = sheet ? shopEl : el;
  if (prize.type === "skin" && prize.skinId) {
    const paint = TOOL_SKINS[prize.skinId];
    if (prize.rank === "A" || prize.rank === "C") {
      const tip = MOUTHPIECES[prize.mouthpieceId ?? prize.skinId];
      const charTip = BOND_MOUTHPIECE_BY_ID[prize.charBonusId || prize.characterMouthpieceBonus?.primary];
      if (tip || paint) return skinPrize(paint, tip, size, sheet, charTip);
    }
    // ラストワンのスキン札は、装備画面と同じ見せ方（マウスピース・ハンドルは絵、色はプレビュー）で出す。
    const skin = MOUTHPIECES[prize.skinId] || HANDLE_SKINS[prize.skinId];
    if (skin) {
      const frame = make("span.kj-art-img", { style: { width: `${size}px`, height: `${size}px` } });
      const image = make("img", { alt: "", decoding: "async", draggable: "false", src: skin.image,
        onerror: () => frame.replaceWith(giftBox(make)) });
      frame.append(image);
      return frame;
    }
    if (paint) {
      const holder = make("span.kj-art-img", { style: { width: `${size}px`, height: `${size}px` } });
      holder.innerHTML = paint.tool === "tongs" ? tongPreview(paint) : hosePreview(paint);
      return holder;
    }
    return giftBox(make);
  }
  if (prize.equipId || prize.coalId) {
    // 箱の炭は箱絵、小分けは炭そのものの絵で見せる。
    const item = DB.equipById?.[prize.equipId || prize.coalId];
    const art = COAL_BOX_ART[prize.equipId] || equipmentArtwork(item);
    if (!art) return giftBox(make);
    const finish = equipmentArtFilter(item);
    if (sheet) return shopCrop("span.kj-art-img", art, size, { filter: finish, fallback: () => giftBox(make) });
    const frame = windowImg(art.url, art.box, art.size, size);
    if (finish) frame.style.filter = finish;
    return frame;
  }
  if (prize.type === "flavor" && prize.flavorId) return leaf(prize.flavorId, size, sheet) || giftBox(make);
  if (prize.type === "flavor" && prize.flavors?.length) {
    // 詰め合わせは、中身のパッケージを扇のように重ねる
    const each = Math.round(size * 0.62);
    const packs = prize.flavors.slice(0, 3).map((f) => leaf(f.id, each, sheet)).filter(Boolean);
    if (packs.length) return make("span.kj-art-fan", { dataset: { n: String(packs.length) } }, packs);
  }
  return giftBox(make);
}
