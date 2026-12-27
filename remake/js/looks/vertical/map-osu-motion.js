// 橙須の通常の昼夜だけ、背景と天候の間に動く部分を重ねる。移動・拡大は地図の親に任せる。
import { config } from "../../core/state.js";
import { el } from "../../core/util.js";
import { paintTown } from "./osu-town.js";

const STATION = /(?:^|\/)bg_osu_map_tall_station_(day|night)\.webp$/;
const SIDE = 1254; // 原画の作画座標。2048角の背景は img のまま保持する。
let firstVisit = null; // 地図を離れても運行時刻は進む。店の選択・再入場で始発に戻さない。

export function createOsuMapMotion(image) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const reduceMotion = () => reduced.matches || !!config.reduceShake;
  let src = "", night = false, still = false, context = null, raf = 0, lastPaint = null;

  function stop() {
    src = "";
    if (!context) return;
    cancelAnimationFrame(raf);
    raf = 0;
    image.removeEventListener("load", refresh);
    document.removeEventListener("visibilitychange", refresh);
    reduced.removeEventListener("change", refresh);
    context.canvas.remove();
    context = null;
  }

  function draw(now) {
    raf = 0;
    if (document.hidden || document.documentElement.dataset.vtLoading || !image.isConnected) return;
    if (lastPaint === null || now - lastPaint >= 32) {
      lastPaint = now;
      firstVisit ??= now;
      context.clearRect(0, 0, SIDE, SIDE);
      // 動きを減らす設定では、停車中の電車と観覧車を一枚の静止画として見せる。
      paintTown(context, still ? 20 : (now - firstVisit) / 1000, night);
    }
    if (!still) raf = requestAnimationFrame(draw);
  }

  function refresh() {
    cancelAnimationFrame(raf);
    raf = 0;
    if (!context || !image.complete || !image.naturalWidth) return;
    still = reduceMotion();
    lastPaint = null;
    draw(performance.now());
  }

  function sync(url) {
    if (url !== src) {
      stop();
      src = url;
      const match = STATION.exec(url?.split(/[?#]/, 1)[0]);
      if (!match) return;
      const layer = el("canvas.vt-map-osu-motion", { width: SIDE, height: SIDE, "aria-hidden": "true" });
      context = layer.getContext("2d");
      if (!context) return;
      night = match[1] === "night";
      image.after(layer);
      image.addEventListener("load", refresh);
      document.addEventListener("visibilitychange", refresh);
      reduced.addEventListener("change", refresh);
      refresh();
    } else if (context && (still !== reduceMotion() || (!raf && (!still || lastPaint === null)))) {
      refresh();
    }
  }

  return { sync, stop, hasWheel: () => !!context };
}
