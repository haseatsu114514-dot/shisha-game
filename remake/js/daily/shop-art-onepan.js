// 銀の箱の透過余白を除いた範囲。棚・配合・クリアカードで共用する。
const art = id => ({ url: new URL(`../../img/shop/onepan/${id}.svg`, import.meta.url).href,
  size: [512, 512], box: [128, 53, 256, 406] });

export const ONEPAN_ART = {
  oolong: art("oolong"),
  osmanthus: art("osmanthus"),
  yuzu: art("yuzu"),
  hojicha: art("hojicha"),
  matcha: art("matcha"),
  midsummer: art("midsummer"),
  blue_guava: art("blue_guava"),
  final_free: art("final_free"),
};
