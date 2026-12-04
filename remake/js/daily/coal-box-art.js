// 炭の箱（ショップの商品絵・COAL05）。原画と生成の記録は asset_sources/coal-boxes-coal05/sources.json。
// box は 512×512 の配信画像の中で絵がある範囲 [x, y, 幅, 高さ]（shop.js の windowArt が切り出す）。
// 炭は1箱ずつ買う消耗品なので、店・炭選びでは箱の絵を出す（炭そのものの絵は SHOP_EQUIPMENT_ART に残し、ミニゲームのカードなどで使う）。
const art = (id, box) => ({ url: new URL(`../../img/shop/coal-boxes/${id}.webp`, import.meta.url).href, size: [512, 512], box });
export const COAL_BOX_ART = Object.freeze({
  flat_charcoal: art("flat_charcoal", [82, 141, 348, 280]),
  cube_charcoal: art("cube_charcoal", [118, 91, 273, 337]),
  dense_flat_charcoal: art("dense_flat_charcoal", [89, 106, 333, 302]),
  dense_cube_charcoal: art("dense_cube_charcoal", [126, 96, 256, 321]),
});
