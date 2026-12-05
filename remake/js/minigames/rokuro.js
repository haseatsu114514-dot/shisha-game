import { readRokuroResult } from "../../previews/rokuro/model.mjs";
import { portraitStyle } from "../core/portrait-style.js";

/**
 * 雲窯のろくろを iframe で開く。tiers（選べる段）・tier（はじめに選んでおく段）・cleared（クリア済みの段）は play-tiers.js の記録から。
 * 戻り値は「これにする」を押した結果（readRokuroResult で検査済み。clears にこの回クリアした段）か、やめたら null。
 */
export function runRokuro({ host, signal, muted = false, volume = 0.6, musicVolume = volume, time = "day", tiers = ["easy"], tier = "easy", cleared = [] } = {}) {
  if (!host || signal?.aborted) return Promise.resolve(null);
  const src = new URL("../../previews/rokuro/index.html", import.meta.url);
  src.search = new URLSearchParams({ embed: "1", mute: muted ? "1" : "0", vol: String(volume), bgm: String(musicVolume), time, style: portraitStyle(),
    tiers: tiers.join(","), tier, cleared: cleared.join(",") });
  return new Promise(resolve => {
    const frame = document.createElement("iframe");
    frame.className = "rokuro-frame";
    frame.dataset.test = "rokuro-frame";
    frame.title = "雲窯 東京工房のろくろ体験";
    frame.allow = "autoplay";
    frame.inert = true;
    Object.assign(frame.style, { position: "absolute", inset: "0", width: "100%", height: "100%", border: "0", zIndex: "60", background: "#211b18" });
    let accepted = null, done = false;
    function finish(result) {
      if (done) return;
      done = true;
      window.removeEventListener("message", listen);
      window.removeEventListener("pagehide", cancel);
      signal?.removeEventListener("abort", cancel);
      frame.remove();
      resolve(result);
    }
    const cancel = () => finish(null);
    function listen(event) {
      if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
      if (event.data?.type === "rokuro-result") accepted ??= readRokuroResult(event.data);
      if (event.data?.type === "rokuro-exit") finish(accepted);
    }
    window.addEventListener("message", listen);
    window.addEventListener("pagehide", cancel, { once: true });
    signal?.addEventListener("abort", cancel, { once: true });
    frame.addEventListener("error", cancel, { once: true });
    function ready() {
      frame.inert = false;
      frame.focus({ preventScroll: true });
    }
    frame.addEventListener("load", () => {
      // 入店前のフォーカスで舞台が動くと、ろくろの上端や「戻る」が画面外に出る。
      frame.closest("#stage")?.scrollTo({ left: 0, top: 0, behavior: "instant" });
      const doc = frame.contentDocument;
      if (!doc?.getElementById("board")) { ready(); return; }
      // ガイドを工房のフレーム内で動かし、その画面の向き・座標で操作を照らす。
      const tutorial = doc.createElement("script");
      tutorial.type = "module";
      tutorial.src = new URL("../../previews/rokuro/tutorial.mjs", import.meta.url).href;
      tutorial.addEventListener("load", ready, { once: true });
      tutorial.addEventListener("error", ready, { once: true });
      doc.head.append(tutorial);
    }, { once: true });
    frame.src = src.href;
    host.append(frame);
  });
}
