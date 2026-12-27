// 開票、ストーリーの講評、対戦結果に共通の金文字。四文字の判は投票札だけ一文字ずつ落とす。
import { el } from "../core/util.js";

export function victoryMark(label) {
  const grand = label !== "勝利";
  const sparks = Array.from({ length: grand ? 9 : 5 }, (_, i) =>
    el("i", { style: { "--angle": (i - (grand ? 4 : 2)) * (grand ? 18 : 34) + "deg" } }));
  return el("span.sv-gilt", { class: grand && "is-grand", role: "img", "aria-label": label }, [
    el("i.sv-wreath", { "aria-hidden": "true" }),
    ...[...label].map((char, i) => el("b", { dataset: { char }, style: { "--i": i }, text: char })),
    el("i.sv-glint", { "aria-hidden": "true" }, sparks),
  ]);
}
