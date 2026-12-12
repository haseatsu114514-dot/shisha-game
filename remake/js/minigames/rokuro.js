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
    // 本編は縦の画面に直接開く。#stage の非表示・拡縮や、入店前のスクロール位置を引き継がない。
    // iframe にもノッチの余白が伝わる端末があるため、本編では親だけで確保する。デバッグは専用の枠に置く。
    const fullscreen = host === document.body;
    Object.assign(frame.style, { inset: "0", width: "100%", height: "100%", border: "0", background: "#0c101a" }, fullscreen ? {
      position: "fixed", zIndex: "1500", boxSizing: "border-box",
      padding: "env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)",
    } : { position: "absolute", zIndex: "60" });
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
      const doc = frame.contentDocument;
      if (!doc?.getElementById("board")) { ready(); return; }
      if (fullscreen) doc.documentElement.dataset.safeFrame = "";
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
