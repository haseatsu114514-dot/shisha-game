// 工程で比較するものを、そのまま小さい断面図／俯瞰図にする。装飾のみ（名前・選択状態はボタン側）。
import { el } from "../core/util.js";
import { imgFileUrl } from "../core/img-file.js";
import { coalShape } from "./coals.js";
import { STOVE_ZOOM_SPOTS } from "./heat_view.js";

function mark(shapes) {
  return el("i.craft-choice-mark", { "aria-hidden": "true",
    html: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${shapes}</svg>` });
}

export function packingMark(kind, locked) {
  const layers = { fluffy: [19], normal: [18, 23], firm: [16, 20, 24] }[kind];
  const leaves = layers.map(y => `<path d="M12 ${y} q4 -3 8 0 t8 0 t8 0"/>`).join("");
  const lock = locked ? '<rect x="31" y="31" width="12" height="10" rx="2"/><path d="M34 31v-3a3 3 0 0 1 6 0v3"/>' : "";
  return mark(`<path d="M7 15l3 11q2 5 12 6v5h5v-5q8-1 11-7l3-10"/>${leaves}${lock}`);
}

/** 炭焼きの実際のコンロと同じ座標に、選ぶ種類の炭を載せる。 */
export function coalStoveMark(types) {
  const spots = STOVE_ZOOM_SPOTS[types.length];
  return el("i.craft-choice-mark.coal-stove-mark", { "aria-hidden": "true" }, [
    el("span", [
      el("img", { src: imgFileUrl("ui/vertical-craft/ui-stove-zoom.webp"), alt: "" }),
      ...types.map((type, i) => el("img", { src: imgFileUrl(`ui/making/heat_${coalShape(type)}_cold.webp`), alt: "",
        style: { left: `${spots[i][0] * 100}%`, top: `${spots[i][1] * 100}%` } })),
    ]),
  ]);
}

export function holePatternMark(rings) {
  const dots = rings.flatMap(({ r, targets }) => Array.from({ length: targets }, (_, i) => {
    const a = 2 * Math.PI * i / targets - Math.PI / 2;
    return `<circle cx="${(24+19*r*Math.cos(a)).toFixed(2)}" cy="${(24+19*r*Math.sin(a)).toFixed(2)}" r="1.25" stroke="none" fill="currentColor"/>`;
  })).join("");
  return mark(`<circle cx="24" cy="24" r="21" opacity=".65"/>${dots}`);
}
