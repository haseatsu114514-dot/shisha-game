// Dr.fookah の売り場と景品明細。縦は使う部品を最初からシートの形で作る。
// 元の画面を測って並び方を決めたり、裏のボタンへ操作を送り直したりしない。
import { el } from "../core/util.js";
import { portraitOnly } from "../core/portrait-mode.js";
import { modal } from "../core/ui.js";

const rows = new Set([
  "shop-head", "shop-money", "shop-floors", "shop-filters", "shop-quantity", "shop-row",
  "flavor-axis", "flavor-guide-tags", "equipment-guide-rows",
  "shop-stock", "shop-tabs", "shop-product", "shop-summary",
  "kuji-banner-head", "kuji-box", "kuji-count", "kuji-hero", "kuji-pass", "kuji-pickup-art",
  "kuji-prize", "kuji-top-prize", "kj-art-fan",
]);
const inline = new Set([
  "kuji-catalog-name", "equipment-family", "shop-unit", "shop-detail-category", "kj-nowrap", "kuji-lineup-art", "kuji-catalog-contents",
  "kuji-prize-left", "kuji-prize-names", "kuji-prize-rank",
  "kuji-catalog-kind", "kuji-catalog-left", "kuji-catalog-owned", "kuji-catalog-price",
]);

// 横では元の要素を返す。縦の名前・data-test はこれまでと同じ。
export function shopEl(spec, attrs = {}, children = []) {
  if (!portraitOnly()) return el(spec, attrs, children);
  if (Array.isArray(attrs) || attrs instanceof Node || typeof attrs === "string") {
    children = attrs;
    attrs = {};
  }
  const [tag, ...classes] = spec.split(".");
  const [name] = classes;
  const { dataset = {}, onclick, ...props } = attrs;
  if (dataset.test) props["data-test"] = "sheet-" + dataset.test;
  const row = rows.has(name) ? "row" : "col";
  const make = (element, kind, extra = "", more = {}, content = children) => el(element, {
    ...props, ...more, class: ["rs-" + kind, extra, ...classes.map(c => "s-" + c)].filter(Boolean).join(" "),
    dataset: { kind, ...(dataset.tab ? { tab: dataset.tab } : {}), ...(dataset.category ? { category: dataset.category } : {}) },
  }, content);
  if (tag === "button") return make("button", "btn", "rs-" + row, {
    type: "button", onclick: event => { event.stopPropagation(); onclick?.(event); },
  });
  if (tag === "img") return make("img", "img", "", { alt: "", decoding: "async", draggable: "false" });
  if (tag === "br" || tag === "wbr") return make(tag, tag);
  if (/^h[1-6]$/.test(tag)) return make("div", "h", "rs-" + tag);
  if (attrs.role === "meter") return make("span", "meter", "", {}, children);
  if (name === "kuji-gauge-fill") return el("i.rs-fill", props);
  if (inline.has(name) && tag !== "div") return make("span", "inl");
  return make("div", "blk", "rs-" + row);
}

// 絵の切り抜きは原画の座標から決める。CSS の長さの丸め（1/64px）と
// 1280 幅の舞台を縮めた時の縦横比を保ち、小さい絵の縁がずれないようにする。
export function shopCrop(spec, { url, box: [x, y, w, h], size: [iw, ih] }, frameSize, { margin = 1, filter, fallback, lazy = false } = {}) {
  const logo = Array.isArray(frameSize);
  const [width, height] = logo ? frameSize : [frameSize, frameSize];
  const scale = Math.min(width * margin / w, height * margin / h);
  const px = n => Math.trunc(n * 64) / 64;
  const fw = px(w * scale), fh = px(h * scale);
  const pct = (n, length, original) => {
    const offset = px(logo ? n / original * length : n * scale);
    return Math.round(offset / length * 10000) / 100 + "%";
  };
  const zoom = Math.min(document.body.clientWidth / 1280, innerHeight / 720);
  const round = value => Math.round(value * zoom * 100) / 100;
  const frame = el("span", {
    class: ["rs-crop", ...spec.split(".").slice(1).map(c => "s-" + c)].join(" "),
    dataset: { kind: "crop" },
    style: { aspectRatio: round(fw) + " / " + round(fh), "--crop-ar": Math.round(fw / fh * 1000) / 1000 },
  });
  frame.append(el("img", {
    alt: "", draggable: "false", decoding: "async", loading: lazy ? "lazy" : null,
    style: { filter: filter || "", left: pct(-x, fw, w), top: pct(-y, fh, h), width: pct(iw, fw, w), height: pct(ih, fh, h) },
    onerror: fallback ? () => frame.replaceWith(fallback()) : null, src: new URL(url, document.baseURI).href,
  }));
  return frame;
}

export function shopDialog({ body, ...options }) {
  return modal({ className: "shop-dialog", ...options, body, verticalSheet: { tree: body } });
}
