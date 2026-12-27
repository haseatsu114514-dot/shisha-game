// コールドオープン: 第5章の前、暗い部屋で博士がある大会の録画を一人で見ている（COP01〜。どの大会かは台詞で言わない。決勝とも四人対戦とも言わない。機械に覚えさせる目的はこの場面ではまだ見せない＝2026-12-06 オーナー指定）。
// 見せ方: 引きのスチル（博士の後ろ姿とモニター）→ スチルは拡大せず、次の行でモニターの録画へ切る（リードしている一人にスポット。#5005）→ カットが替わる（トング → 止まった所で巻き戻し → もう一度トング → 吸い出しの横顔 → 後ろ姿と爆煙）。
// 博士は審査員として会場にいたので、見ているのは生中継ではなく録画。一時停止・巻き戻しは録画の操作。
// 映すのは手・口元・後ろ姿と煙だけ。目元・会場の全景・客・葉の中身は映さない（オーナー「全部は写しすぎず」）。
// 場面の切り替えは台詞の shot（data/dialogue/ch1_main.json の ch1_cold_open）で決める。
// 縦画面はこの要素を複製して data-shot と out だけを写すので、見た目は CSS の [data-shot] だけで組む。
// 引きは共通。縦の録画3枚だけ img/ui/making/portrait/ を使い、元の横長の録画は残す。
import { el } from "../core/util.js";
import { layers, imageReady } from "../core/ui.js";
import { makingUrl } from "../core/data.js";
import { imgFileUrl } from "../core/img-file.js";
import { hooks } from "../vn/engine.js";
import { SE } from "../core/audio.js";
import { lineFree } from "../core/loading-prefetch.js";

export const COLD_OPEN_ART = {
  still: "cold_open_still.png",  // 引き: 博士の後ろ姿とモニター
  tongs: "cold_open_tongs.png",  // 録画のカット1: トングを持つ手
  face: "cold_open_face.png",    // 録画のカット2: 吸い出しの横顔（映像のアップ）
  back: "cold_open_back.png",    // 録画のカット3: 後ろ姿と爆煙
};
export const COLD_OPEN_SHOTS = new Set(["room", "zoom", "play", "hand", "learn", "cheer", "reach", "stop", "pause", "rewind", "replay", "face", "loud", "plume", "silent", "off"]);
// 歓声は録画の音。止めた所（pause）と、実況が黙った後（silent）は鳴らさない。
const SHOT_SOUND = {
  play: () => SE.crowd(3.2),
  cheer: () => SE.crowd(2.4),
  pause: () => SE.click(),
  rewind: () => SE.whoosh(),
  replay: () => SE.click(),
  loud: () => SE.crowd(3.6),
  plume: () => SE.crowd(1.6),
};

export function mountColdOpen() {
  const portrait = document.documentElement.dataset.vt === "on";
  const art = Object.fromEntries(Object.entries(COLD_OPEN_ART).map(([key, name]) => [
    key, portrait && key !== "still" ? imgFileUrl(`ui/making/portrait/cold_open_${key}.webp`) : makingUrl(name),
  ]));
  const hand = art.tongs && art.face ? null : makingUrl("hajime_craft_heat.png");
  // 最初の行で見えるのは引きの絵だけ。録画のカットは、最初の行に要る物（引きの絵と書体）が届いてから読む（#6012）。
  // 縦画面の複製には frame.js の mirrorBackground が、後から入った src を写す。
  const later = [];
  const img = src => el("img", { src, alt: "", decoding: "async" });
  const lateImg = src => {
    const node = el("img", { alt: "", decoding: "async" });
    later.push(() => { node.src = src; return imageReady(src, 15000, { keep: true, now: true }); });
    return node;
  };
  const cut = key => el(`div.co-cut.co-cut-${key}`, art[key] ? [lateImg(art[key])] : []);
  const scene = el("div.cold-open.bg-img.show", {
    dataset: { shot: "room", test: "cold-open", art: Object.keys(art).filter(key => art[key]).join(" ") },
    "aria-hidden": "true",
  }, [
    el("div.co-room"),
    el("div.co-still", art.still ? [img(art.still)] : []),
    el("div.co-monitor", [
      el("div.co-feed", [
        el("div.co-light"),
        // 絵が無い間の代わり（作業台の手の絵）。トングのカットがあれば CSS で隠す
        el("div.co-hand-close", hand ? [lateImg(hand)] : []),
        el("div.co-ember"),
        cut("tongs"), cut("face"), cut("back"),
        el("div.co-learn"),
        el("div.co-track"),
        el("div.co-scan"),
        el("div.co-vignette"),
      ]),
      el("div.co-hud", [el("span.co-tag", "GRAND SMOKE ─ MATCH"), el("span.co-state"), el("span.co-time")]),
    ]),
  ]);
  layers.bg.append(scene);
  delete layers.bg.dataset.tone; // 開幕の絵には時間帯の色を付けない（以前の #bg の最後の絵で判定していた時と同じ）
  const first = imageReady(art.still, 15000, { keep: true, now: true });
  const ready = first.then(() => lineFree()).then(() => Promise.all(later.map(load => load())));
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
