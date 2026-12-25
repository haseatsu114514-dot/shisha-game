// 店主とはじめの人物絵。寄り方が一枚ずつ違うので、頭の中心と高さの実測値を CSS へ渡す。
// 置く側は「頭をどこに、どの高さで」だけを決める（css/versus.css の .sv-cast）。
import { el } from "../core/util.js";
import { graphicIntro, headOf } from "../vn/intro-graphic.js";

export function castArt(id, cls = "") {
  const [x, y, height] = headOf(id);
  return el("img.sv-cast" + cls, { src: graphicIntro(id, "vertical-poster").portrait, alt: "",
    style: { "--x": x, "--y": y, "--h": height } });
}
