// 子鹿と金の飾り枠の黒箱。味ごとに絵の背景とリボンの色を変える。
const art = id => ({ url: new URL(`../../img/shop/jibier/${id}.webp`, import.meta.url).href,
  size: [512, 512], box: [104, 51, 306, 408] });

export const JIBIER_ART = {
  yogurt: art("yogurt"),
  almond_tofu: art("almond_tofu"),
  maple_syrup: art("maple_syrup"),
  lemon_cake: art("lemon_cake"),
  mastic: art("mastic"),
  osmanthus: art("osmanthus"),
  bergamot: art("bergamot"),
  white_chocolate: art("white_chocolate"),
  tiramisu: art("tiramisu"),
};
