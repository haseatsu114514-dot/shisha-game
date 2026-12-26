// 様式ごとの部品の出し入れ。現行だけで遊ぶ端末には、新版のコードを読み込ませない。
// 各部品は setActive(on) を公開する。on=false では自分が足した要素・監視・クラスをすべて片付け、現行の画面へ戻す。
import { withMinigameStyles } from "../minigames/minigame-styles.js";
import { BASE_LOOK, LOOK_EVENT, currentLook, defaultLook } from "../core/look.js";

const loaders = {
  neo: () => import("./neo.js"),
  vertical: () => import("./vertical.js"),
};
const loaded = new Map();
let installed = false;
let revision = 0;

async function apply(look, options) {
  const mine = ++revision;
  document.documentElement.toggleAttribute("data-vt-pending", look === "vertical" && !loaded.has(look));
  for (const [id, mod] of loaded) if (id !== look) mod.setActive(false);
  if (!loaders[look]) return;
  if (!loaded.has(look)) {
    try {
      // 縦画面の基本CSSはモジュールと並行して取る。setActive も同じ読み込みを使う。
      const [mod] = await Promise.all([loaders[look](), look === "vertical" ? withMinigameStyles("look-vertical") : null]);
      loaded.set(look, mod);
    } catch (error) {
      if (mine === revision && look === "vertical") throw error;
      console.error(`[look] ${look} を読み込めませんでした`, error);
      return;
    }
  }
  // 読み込みを待つ間に別の様式へ切り替わっていたら、古いほうは出さない。
  if (mine === revision) return loaded.get(look).setActive(true, options);
}

/** タイトルの後に使う場面を読む（installLooks に titleFirst を渡した起動の続き）。失敗したら、呼び直すと取り直す。 */
export const loadLookScenes = async () => { await loaded.get(currentLook())?.loadScenes?.(); };

/**
 * 起動時に一度呼ぶ（core/look.js の initLook の後）。
 * titleFirst: タイトルに要る部品だけを待つ。残りは呼び出し側が loadLookScenes で読む。
 */
export function installLooks(options) {
  if (installed) return;
  installed = true;
  document.addEventListener(LOOK_EVENT, (event) => apply(event.detail.look));
  // 回帰用の画面だけは、あとで Neo へ即時に切り替える。起動ゲートで揃えておく。
  const ready = apply(currentLook(), options);
  return defaultLook() === BASE_LOOK ? Promise.all([ready, withMinigameStyles("look-neo")]) : ready;
}
