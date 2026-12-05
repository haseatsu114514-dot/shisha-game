// コールドオープン: 第5章の前、暗い研究室で博士が世界大会の決勝の中継を機械に覚えさせる（COP01〜）。
// 映すのはモニターの中の手と煙だけ。会場の全景・顔・客・葉の中身は映さない（オーナー「全部は写しすぎず」）。
// 場面の切り替えは台詞の shot（data/dialogue/ch1_main.json の ch1_cold_open）で決める。
// 縦画面はこの要素を複製して data-shot と out だけを写すので、見た目は CSS の [data-shot] だけで組む。
import { el } from "../core/util.js";
import { layers, imageReady } from "../core/ui.js";
import { makingUrl } from "../core/data.js";
import { hooks } from "../vn/engine.js";
import { SE } from "../core/audio.js";

export const COLD_OPEN_SHOTS = new Set(["room", "play", "hand", "learn", "dragon", "reach", "stop", "pause", "rewind", "loud", "silent", "off"]);
// 歓声は中継の音。止めた所（pause）と、実況が黙った後（silent）は鳴らさない。
const SHOT_SOUND = {
  play: () => SE.crowd(3.2),
  dragon: () => SE.crowd(2.4),
  pause: () => SE.click(),
  rewind: () => SE.whoosh(),
  loud: () => SE.crowd(3.6),
};

export function mountColdOpen() {
  const smoke = makingUrl("smoke_thick.png");
  const hand = makingUrl("hajime_craft_heat.png");
  const scene = el("div.cold-open.bg-img.show", { dataset: { shot: "room", test: "cold-open" }, "aria-hidden": "true" }, [
    el("div.co-room"),
    el("div.co-monitor", [
      el("div.co-feed", [
        el("div.co-light"),
        el("div.co-hand-close", hand ? [el("img", { src: hand, alt: "", decoding: "async" })] : []),
        el("div.co-ember"),
        el("div.co-smoke-close", smoke ? [el("img", { src: smoke, alt: "", decoding: "async" }), el("img", { src: smoke, alt: "", decoding: "async" })] : []),
        el("div.co-iris"),
        el("div.co-learn"),
        el("div.co-track"),
        el("div.co-scan"),
        el("div.co-vignette"),
      ]),
      el("div.co-hud", [el("span.co-tag", "GRAND SMOKE ─ FINAL"), el("span.co-state"), el("span.co-time")]),
    ]),
  ]);
  layers.bg.append(scene);
  delete layers.bg.dataset.tone; // 開幕の絵には時間帯の色を付けない（以前の #bg の最後の絵で判定していた時と同じ）
  const ready = Promise.all([smoke, hand].filter(Boolean).map(url => imageReady(url, 15000, { keep: true })));
  const previous = hooks.onLine;
  const onLine = (id, line) => {
    previous?.(id, line);
    if (id !== "ch1_cold_open") return;
    const shot = line.shot;
    if (shot === "out") { scene.classList.add("out"); return; } // 「あの頃、tonariで。」で店の場面へ
    if (!COLD_OPEN_SHOTS.has(shot) || scene.dataset.shot === shot) return;
    scene.dataset.shot = shot;
    SHOT_SOUND[shot]?.();
  };
  hooks.onLine = onLine;
  return { ready, stop() {
    if (hooks.onLine === onLine) hooks.onLine = previous;
    scene.classList.add("out");
    setTimeout(() => scene.remove(), 900);
  } };
}
