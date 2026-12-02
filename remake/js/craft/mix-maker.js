import { el } from "../core/util.js";
import { DB } from "../core/data.js";
import { MAKER_SPECS, makerOfFlavor, heatPreference, usesCraftEquipment } from "./temperature-model.js";

// 棚だけを切り替える。別メーカーの葉、持ち込みの在庫、支給枠は元の計量画面が管理する。
export function mixMakerPicker(cs, rows) {
  if (!usesCraftEquipment(cs)) return null;
  const makers = new Map();
  for (const { id } of rows) {
    const maker = makerOfFlavor(id);
    if (!makers.has(maker)) makers.set(maker, []);
    makers.get(maker).push(DB.flavorById[id]);
  }
  if (makers.size < 2) return null;
  const select = el("select", { "aria-label": "フレーバーメーカー", dataset: { test: "mix-maker" } }, [
    el("option", { value: "", text: "すべてのメーカー" }),
    ...Array.from(makers, ([id, leaves]) => {
      const { label, widthFactor } = MAKER_SPECS[id];
      const heat = leaves.map(leaf => leaf.heat_tolerance);
      const low = heatPreference(Math.min(...heat)), high = heatPreference(Math.max(...heat));
      const range = low === high ? `${low}向き` : `${low}〜${high}`;
      return el("option", { value: id, text: `${label} · ${range}${widthFactor >= 1.2 ? "・帯広め" : ""}` });
    }),
  ]);
  select.addEventListener("change", () => {
    for (const { id, row } of rows) row.hidden = !!select.value && makerOfFlavor(id) !== select.value;
  });
  return el("label.mix-maker-picker", [el("b", { text: "メーカー" }), select]);
}
