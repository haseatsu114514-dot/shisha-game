import { setResourceTimeout } from "../core/module-loading.js";
import { emit } from "../core/bus.js";

// iframe は HTTP エラーでも load が来る。DJ とろくろの「戻る」はどちらも HTML では
// hidden で、app.mjs が本編からの起動を認識して初めて開く。外側の load だけで遊べると判定しない。
export function watchFrameEntry(frame, label, cancel, prepare = null) {
  let active = true;
  const canExit = () => frame.contentDocument?.querySelector("#exit:not([hidden])");
  // サンドボードと同じく応答に上限を設ける。DJ が既に遊べていて、装飾だけが遅いなら閉じない。
  const timer = setResourceTimeout(() => !prepare && canExit() ? ready() : fail(), 20000);
  function stop() {
    active = false;
    clearTimeout(timer);
    frame.removeEventListener("load", loaded);
    frame.removeEventListener("error", fail);
    document.removeEventListener("rotateguardchange", ready);
  }
  function fail() {
    if (!active) return;
    stop();
    cancel();
    emit("notice", { text: `${label}を読み込めませんでした。もう一度お試しください` });
  }
  function ready() {
    if (!active) return;
    // 回転案内中に読み込みが済んでも、親画面が縦に戻るまでは入力を受け付けない。
    if (document.documentElement.dataset.rotateGuard === "true") {
      clearTimeout(timer);
      frame.inert = true;
      document.addEventListener("rotateguardchange", ready, { once: true });
      return;
    }
    stop();
    frame.inert = false;
    frame.focus({ preventScroll: true });
  }
  function loaded() {
    if (!canExit()) return fail();
    if (prepare) prepare(frame.contentDocument, ready);
    else ready();
  }
  frame.addEventListener("error", fail, { once: true });
  frame.addEventListener("load", loaded, { once: true });
  return stop;
}
