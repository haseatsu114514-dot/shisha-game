// 次に開く地図の絵を、開く前に決める（#6012）。縦の地図は1枚約1MBで、昼夜・天気・街で替わる。開いてから取ると、
// 絵が届くまで暗い背景に看板だけが並ぶので、タイトルや前の場面を見ている間に読めるようにする。
// 進行・天気の抽選には触れない（渡した保存を読むだけ）。
import { bgUrl } from "../core/data.js";
import { imgFileUrl } from "../core/img-file.js";
import { needNow, warmInBackground } from "../core/loading-prefetch.js";
import { portraitOnly } from "../core/portrait-mode.js";
import { state } from "../core/state.js";
import { imageReady } from "../core/ui.js";
import { loadVnFonts } from "../core/vn-fonts.js";
import { osuStationMapFile, tallMapUrl } from "./map-art.js";
import { weatherFor } from "./weather.js";

// 街ごとの 16:9 の地図。縦では正方形の絵に替える。街の名前は flags._ch2_region
const REGION_MAPS = {
  widehanga: (time) => `../assets/backgrounds/bg_widehanga_map_${time}.webp`,
  tokyo: (time) => bgUrl(`bg_tokyo_map_${time}`),
  dubai: (time) => bgUrl(time === "night" ? "bg_dubai_map_dusk" : "bg_dubai_map"),
};

/** その保存の、その日・その時間帯に縦の地図が使う絵（地図の絵と、外枠のぼかしの絵）。縦画面でない時や、街が分からない時は空。 */
export function mapArtFor(save, { day = save?.day, slot = save?.slot, region = save?.flags?._ch2_region || "home" } = {}) {
  if (!save || !portraitOnly()) return [];
  const time = slot >= 1 ? "night" : "day";
  if (region !== "home") {
    const wide = REGION_MAPS[region]?.(time);
    return wide ? [tallMapUrl(wide), wide] : [];
  }
  const file = osuStationMapFile(bgUrl(`bg_osu_map_${time}`), time, weatherFor(save, day));
  return file ? [imgFileUrl(file)] : [];
}

/** 今の保存でこのあと開く地図の絵を、手の空いた時に読む。別の保存に替わったらやめる。 */
export function warmMapArt() {
  const owner = state;
  return warmInBackground(mapArtFor(owner).map(url => () => imageReady(url, null)), { isCurrent: () => state === owner });
}

/** すぐ次に開く地図の字と絵を読み始める（セーブからの再開で、ロード画面を見ている間）。届くまで、ほかの先読みと曲は始めない。 */
export function loadMapArt() {
  needNow(loadVnFonts());
  const [art] = mapArtFor(state); // 外枠のぼかしの絵は、地図が開いてから
  if (art) void imageReady(art, null, { now: true });
}
