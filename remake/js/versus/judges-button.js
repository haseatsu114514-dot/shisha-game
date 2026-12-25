import { el } from "../core/util.js";

/** 審査員データを開くボタン。対戦相手を選ぶ画面と、機材を選ぶ画面で同じものを使う。 */
export const judgesButton = onclick => el("button.sv-judges-open", {
  type: "button", "aria-haspopup": "dialog", "aria-label": "審査員データを見る", onclick,
}, [el("span", "審査員"), el("b", "データ")]);
