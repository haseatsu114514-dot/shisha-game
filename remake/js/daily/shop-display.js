// ショップ専用の表示変換。商品データと内部makerは書き換えない。
export const shopText = (text) => String(text || "")
  .replace(/^OP(?=\s|$)/, "ONE PAN")
  .replace(/\bA[HF]\b/g, "アルファーヘブン").replace(/アルファヘブン/g, "アルファーヘブン");
export const shopProductName = (item) => shopText(item.short_name || item.name);
// 一覧と注文内容ではメーカー名だけを略す。商品説明とお使いの案内では正式名を使う。
export const shopListName = (item) => shopProductName(item)
  .replace(/^ONE PAN(?=\s|$)/, "OP")
  .replace(/^アルファーヘブン(?=\s|$)/, "AH").replace(/^アフサール(?=\s|$)/, "AS");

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
