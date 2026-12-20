// 吸い出しと熱管理は、同じ一台の葉の傷みを追う。
import { el } from "../../../core/util.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { flavorLeafStages, flavorLeafDescription } from "../../../craft/flavor-life.js";

export function renderPullLeaves(life, leaf) {
  if (!leaf) return;
  const stages = flavorLeafStages(leaf);
  if (life.children.length === stages.length && stages.every((stage, i) => life.children[i].dataset.stage === stage)) return;
  life.replaceChildren(...stages.map(stage =>
    el("span.flavor-leaf", { "aria-hidden": "true", dataset: { stage } }, [
      el("img.leaf-skin", { src: imgFileUrl("ui/making/ui_mockup_flavor_leaf.webp"), alt: "" }),
    ])));
  life.setAttribute("aria-label", flavorLeafDescription(leaf));
}
