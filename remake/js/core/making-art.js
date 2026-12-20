import { DB, makingUrl } from "./data.js";
import { imgFileUrl } from "./img-file.js";
import { ROKURO_FAMILIES, SHAPE_IDS, rokuroArt, rokuroKey } from "./rokuro.js";

// 工房の回転見本の2コマ目と14コマ目だけを、320角のまま上下に並べて配信する。
// build_rokuro_stills.mjs で無劣化抽出。俯角29.1°でミントの素焼きと同じ。
// 焼き上がりの回転・拡大は従来どおり工房で全24コマを読む。
const TILE = 320;
const WIDTH = { tsutsu: 212, wan: 216, hira: 244 };
const frames = new Map();
for (const shape of SHAPE_IDS) {
  for (const family of ROKURO_FAMILIES) {
    const { cool, hot } = rokuroArt(shape, family);
    const path = `ui/rokuro/still/blender-hagal-${rokuroKey(shape, family)}.webp`;
    frames.set(cool, { path, width: WIDTH[shape], row: 0 });
    frames.set(hot, { path, width: WIDTH[shape], row: 1 });
  }
}

/** 表示と先読みは常に同じ画像を使う。 */
export function makingArtUrl(file) {
  // 琥珀色の刻み葉は透過レイヤーだけを配信用のWebPで持つ。
  if (file?.startsWith("blond/")) return imgFileUrl(`ui/making/${file}`);
  const frame = frames.get(file);
  return frame ? imgFileUrl(frame.path) : makingUrl(file);
}

/** box は描画する窓の左上と幅・高さ。size は元画像全体の幅・高さ。 */
export function makingArtwork(file) {
  const frame = frames.get(file);
  if (frame) {
    const { width, row } = frame;
    return {
      url: imgFileUrl(frame.path), size: [TILE, 2 * TILE],
      box: [(TILE - width) / 2, row * TILE + 12, width, TILE - 24],
    };
  }
  const bounds = DB.manifest?.makingBox?.[file];
  if (!bounds) return null;
  const [left, top, right, bottom, aspect] = bounds;
  return { url: makingUrl(file), box: [left * aspect, top, (right - left) * aspect, bottom - top], size: [aspect, 1] };
}

/** 温度計は正方形の枠に藍と朱の同じ向きを重ねる。 */
export function glazeImage(file) {
  const { path, row } = frames.get(file);
  return {
    src: imgFileUrl(path),
    style: { position: "absolute", maxWidth: "none", width: "100%", height: "200%", left: "0%", top: `${-100 * row}%` },
  };
}
