// 銀の箱の透過余白を除いた範囲。棚・配合・クリアカードで共用する。
const art = id => ({ url: new URL(`../../img/shop/onepan/${id}.svg`, import.meta.url).href,
  size: [512, 512], box: [105, 51, 304, 406] });

export const ONEPAN_ART = {
  midsummer: art("midsummer"),
  blue_guava: art("blue_guava"),
  final_free: art("final_free"),
  chili_sauce: art("chili_sauce"),
};
