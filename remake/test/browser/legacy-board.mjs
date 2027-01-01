// 旧セーブを作った当時の盤の操作検査。旧仕様専用のケースだけ明示的に切り替える。
// 本編の起動・URL・保存データにはスイッチを持たせない。
import { sourceStageSuite } from "./support.mjs";
export async function useLegacyBoard(page) {
  await page.evaluate(async () => { (await import("./js/core/growth-mode.js")).growthRules.mode = "board"; });
}
export function legacyBoardSuite(name, register, options) {
  return sourceStageSuite(name, run => register((label, body, context) => run(label, async page => {
    await useLegacyBoard(page);
    await body(page);
  }, context)), options);
}
