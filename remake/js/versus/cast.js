// 店主とはじめの人物絵。寄り方が一枚ずつ違うので、頭の中心と高さの実測値を CSS へ渡す。
// 置く側は「頭をどこに、どの高さで」だけを決める（css/versus.css の .sv-cast）。
import { el } from "../core/util.js";
import { graphicIntro, headOf } from "../vn/intro-graphic.js";
import { selectionPortrait } from "./guests.js";

// 名乗りの描き文字。画像が届くまでは名前を文字で表示する。
export function castName(id, label) {
  const name = el("span.sv-name", label);
  const lettering = el("img", {
    alt: label, onload: () => name.replaceChildren(lettering),
    src: `img/ui/versus/names/${id}.svg`,
  });
  return name;
}

// はじめは対戦用に表情を指定した時だけ立ち絵を使う。取得できなければ従来の紹介絵。
export function castArt(id, cls = "", face) {
  const image = el("img.sv-cast" + cls, { alt: "" });
  function poster() {
    delete image.dataset.boss;
    const [x, y, height] = id === "dr_charcoal" ? [47, 30, 59] : headOf(id);
    image.style.setProperty("--x", x);
    image.style.setProperty("--y", y);
    image.style.setProperty("--h", height);
    image.src = graphicIntro(id, "vertical-poster").portrait;
  }
  if (id === "hajime" && !face) poster();
  else {
    image.dataset.boss = id;
    image.addEventListener("error", poster, { once: true });
    image.src = selectionPortrait(id, face);
  }
  return image;
}

// 左右で同じ人物を選んでも向き合う。試合中は結果まで席順と向きを保つ。
export function fighterArt(id, seat, face) {
  const portrait = castArt(id, ".vd-fighter", face);
  if ((id === "hajime") === (seat === 1)) portrait.classList.add("vd-mirror");
  return portrait;
}
