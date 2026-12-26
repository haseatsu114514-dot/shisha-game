// 店主とはじめの人物絵。寄り方が一枚ずつ違うので、頭の中心と高さの実測値を CSS へ渡す。
// 置く側は「頭をどこに、どの高さで」だけを決める（css/versus.css の .sv-cast）。
import { el } from "../core/util.js";
import { graphicIntro, headOf } from "../vn/intro-graphic.js";

export function castArt(id, cls = "") {
  // 博士は眼鏡まで大きく描かれた胸像。登場時は実測した頭の位置で名乗りと目元をそろえる。
  const entrance = [".sv-boss", ".sv-eyes-art", ".vd-fighter"].includes(cls);
  const [x, y, height] = entrance && id === "dr_charcoal" ? [47, 30, 59] : headOf(id);
  return el("img.sv-cast" + cls, { src: graphicIntro(id, "vertical-poster").portrait, alt: "",
    style: { "--x": x, "--y": y, "--h": height } });
}

// 左右で同じ人物を選んでも向き合う。試合中は結果まで席順と向きを保つ。
export function fighterArt(id, seat) {
  const portrait = castArt(id, ".vd-fighter");
  if ((id === "hajime") === (seat === 1)) portrait.classList.add("vd-mirror");
  return portrait;
}
