// 手帳の紙面。横の CSS の計算結果を読み取らず、縦で並べる方向を項目ごとに決める。
// 名札や材料の文は一列、日付・予定・能力の項目などは横に並べる。
import { el } from "../../core/util.js";

const ROWS = new Set([
  "dm-sum", "dm-appointment", "dm-gear-line", "dm-heading", "dm-grid", "dm-level-line", "dm-hidane-line",
  "dm-stat-line", "dm-person-status", "dm-card-head", "dm-chip", "dm-chips", "dm-system", "dm-equip-pair",
  "dm-equip-catalog", "dm-equip-type", "dm-flavor", "dm-own-actions", "gift-note", "ramune-item", "equipment-guide-rows",
]);
const INLINE = new Set([
  "dm-cover", "dm-vitals", "dm-limit", "dm-days-left", "dm-time", "dm-compare-arrow", "dm-current",
  "dm-model-end", "equipment-set-name", "dm-recipe-ratio", "recipe-kind-tag",
]);
const part = (tag, kind, classes, attrs, children) =>
  el(tag, { ...attrs, class: classes, dataset: { ...attrs.dataset, kind } }, children);

export function menuPart(spec, attrs = {}, children = []) {
  if (Array.isArray(attrs)) { children = attrs; attrs = {}; }
  const [tag, ...names] = spec.split(".");
  const first = names[0];
  const cls = names.map(name => ` s-${name}`).join("");
  const { dataset = {}, ...rest } = attrs;
  const props = { ...rest, dataset: { ...dataset, ...(dataset.test ? { test: `sheet-${dataset.test}` } : {}) } };
  const button = tag === "button" || tag === "summary";
  // 手帳の横並びの中では、文字だけの項目もそれぞれ一つの欄になる。
  if (button || ROWS.has(first) || first === "dm-equip-family" || first === "dm-next" || first === "ramune-details") {
    for (const child of children) {
      if (child?.className === "rs-inl") {
        child.className = "rs-blk rs-col";
        child.dataset.kind = "blk";
      }
    }
  }
  if (button) {
    const col = first === "dm-help" || names.includes("dm-equip-slot") && !names.includes("dm-equip-coal") || !first;
    return part("button", "btn", `rs-btn rs-${col ? "col" : "row"}${cls}`, { type: "button", ...props }, children);
  }
  if (tag === "img") return part("img", "img", "rs-img" + cls, { draggable: "false", decoding: "async", ...props });
  if (tag === "h3" || tag === "h4") return part("div", "h", `rs-h rs-${tag}${cls}`, props, children);
  if (first === "dm-energy") {
    const width = `${Math.round(Math.max(0, Math.min(1, attrs["aria-valuenow"] / (attrs["aria-valuemax"] || 100))) * 1000) / 10}%`;
    return part("span", "meter", "rs-meter" + cls, props, [el("i.rs-fill", { style: { width } })]);
  }
  if (first === "today" || first === "settled") return el("i.rs-fill.s-" + first, props);
  if (first === "dm-gauge") {
    children.forEach((bar, i) => { bar.dataset.fill = `fill-${i}`; });
    return part("span", "gauge", "rs-gauge" + cls, props, children);
  }
  if (attrs["aria-hidden"] === "true") return null;
  const inline = INLINE.has(first) || !first && ["b", "small", "span"].includes(tag);
  const row = ROWS.has(first);
  return inline ? part("span", "inl", "rs-inl" + cls, props, children)
    : part("div", "blk", `rs-blk rs-${row ? "row" : "col"}${cls}`, props, children);
}

export function menuPips(n, total, label, { heart = false, bond = false } = {}) {
  const cls = heart ? "s-heart-row" + (bond ? " s-bond" : "") : "s-dm-pips";
  return part("span", "pips", "rs-pips " + cls, { role: "img", "aria-label": label },
    Array.from({ length: total }, (_, i) => el(`i.rs-pip${i < n ? ".on" : ""}${heart ? ".heart" : ""}`, { dataset: { pip: `pip-${i}` } })));
}
