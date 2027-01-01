// ショップ専用の表示変換。商品データと内部makerは書き換えない。
export const shopText = (text) => String(text || "")
  .replace(/^OP(?=\s|$)/, "ONE PAN")
  .replace(/\bA[HF]\b/g, "アルファーヘブン").replace(/アルファヘブン/g, "アルファーヘブン");
// 商品の説明の見出しだけ、メーカー名の付いた正式名。
export const shopProductName = (item) => shopText(item.name || item.short_name);
// 売り場の札・注文・受け取りは味の名前だけ。メーカーは箱の絵で分かる（オーナー 2026-12-27）。
export const shopListName = (item) => String(item.short_name || item.name || "");

/** 絞込済みの品をメーカー初出順にまとめ、メーカー内の既存順を保つ。 */
export function groupShopFlavors(items) {
  const groups = new Map();
  for (const item of items) {
    const key = item.maker;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return [...groups.values()].flat();
}

// 属性は4属性が正（#5331・#5048）。flavors.json の category 5値は内部データのまま残し、店と配合の棚の表示・絞り込みはここで束ねる。
// 茶葉や木の香りのように、category はスパイスでも香りはリラックスの葉は attribute で決める（AIU37）。
const CATEGORY_ATTRIBUTE = { fruit: "fruit", sweet: "sweet", cooling: "fresh", spice: "fresh", floral: "deep" };
export const flavorAttribute = (flavor) => flavor?.attribute || CATEGORY_ATTRIBUTE[flavor?.category];
