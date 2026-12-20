// 機材の比較とフレーバーの特徴。文章・並び・値は craft/flavor-guide.js で一度だけ決める。
import { el } from "../core/util.js";
import { shopEl } from "./shop-elements.js";

export function shopGuideEl(spec, attrs = {}, children = []) {
  if (attrs["aria-hidden"]) return null;
  if (spec === "b") return el("span.rs-inl", { ...attrs, dataset: { kind: "inl" } });
  if (spec === "summary") return shopEl("button", attrs);
  if (spec === "details.flavor-guide-more") {
    const [toggle, ...more] = attrs;
    const box = shopEl("div.flavor-guide-more", [toggle]);
    toggle.addEventListener("click", () => {
      if (toggle.nextElementSibling) box.replaceChildren(toggle);
      else box.append(...more.filter(Boolean));
    });
    return box;
  }
  if (attrs.role === "meter") {
    // 熟練度が低い時は幅を持つ目安。★3からは0を起点とする棒。
    const { style, ...readout } = attrs;
    const low = parseFloat(style["--axis-low"]), high = parseFloat(style["--axis-high"]);
    const ranged = low !== high;
    const fill = { left: ranged ? low + "%" : "", width: (ranged ? high - low : high) + "%" };
    return shopEl(spec, { ...readout, "data-range": ranged }, [el("i.rs-fill", { style: fill })]);
  }
  return shopEl(spec, attrs, children);
}
