// 色の火（紅火・蒼火・翠火）の数の決まり（2026-12-11 オーナー「2も適応」SBD169）。
// 白い火種はふつうのマス（丸・六角・顔）だけ、色の火はひし形の色のマスだけに使う。
// 色の火が余って使えなくならないよう、手持ちの色の火は「まだ灯していない色のマスの数」までにする。
// 超える分のご褒美は火種で渡し、古いセーブで余っている分は火種に替える。
import { BOARD_KEYS, BOARD_PREFIX, BOARD_NODE_IDS } from "./growth-board-data.js";

/** 色のマス（ひし形・関門）のID。盤ごとに 才G1 のような形 */
export const GATE_IDS = Object.freeze(BOARD_KEYS.flatMap((b) => BOARD_NODE_IDS[b].filter((id) => new RegExp(`^${BOARD_PREFIX[b]}G\\d+$`).test(id))));

const unlitGates = (g) => GATE_IDS.filter((id) => !g?.nodes?.includes(id)).length;
const colorHeld = (g) => BOARD_KEYS.reduce((n, k) => n + Math.max(0, g?.hidane?.[k] || 0), 0);

/** 色の火をあと幾つ受け取れるか（まだ灯していない色のマスの数 − 手持ちの色の火） */
export const colorRoom = (g) => Math.max(0, unlitGates(g) - colorHeld(g));

/** 色のマスの数を超えて持っている色の火を、多い色から火種に替える。戻り値＝替えた数 */
export function foldSpareColor(g) {
  let extra = colorHeld(g) - unlitGates(g), moved = 0;
  while (extra > 0) {
    const k = BOARD_KEYS.reduce((a, b) => (g.hidane[b] || 0) > (g.hidane[a] || 0) ? b : a);
    g.hidane[k] -= 1; g.hidane.any = (g.hidane.any || 0) + 1;
    extra -= 1; moved += 1;
  }
  return moved;
}
