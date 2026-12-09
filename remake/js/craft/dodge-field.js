// 縦画面の雑念よけの盤の寸法（craft/steam.js の runSteamDodge が使う）。
// 面積は 570×570 のまま、盤を置く枠の縦横比（幅÷高さ）に形を合わせる。縦横で違う倍率に引き伸ばすと、
// 背景のはじめ・心・雑念の字が横に伸びて見えた（2026-12-09 オーナー指摘。上下のバーが出るスマホのブラウザで枠が横長になる）。
// 枠の比は縦の画面（looks/vertical/craft/dodge.js）が setPortraitDodgeRatio で渡す。極端な比は範囲に収め、余りは縦の画面が余白にする。
// 読み込み順に左右されないよう、ほかのモジュールを読まない小さなモジュールに分けている。
export const PORTRAIT_DODGE_AREA = 570 * 570;
export const PORTRAIT_DODGE_RATIO = Object.freeze({ min: 0.8, max: 1.6 });

let readRatio = () => 1;
export function setPortraitDodgeRatio(read) { readRatio = typeof read === "function" ? read : () => 1; }

/** 縦の盤の寸法 { W, H }（px）。ratio を省くと、縦の画面が渡した枠の比を読む。 */
export function portraitDodgeSize(ratio = readRatio()) {
  const { min, max } = PORTRAIT_DODGE_RATIO;
  const r = Math.min(max, Math.max(min, Number.isFinite(ratio) && ratio > 0 ? ratio : 1));
  const side = Math.sqrt(PORTRAIT_DODGE_AREA);
  return { W: Math.round(side * Math.sqrt(r)), H: Math.round(side / Math.sqrt(r)) };
}
