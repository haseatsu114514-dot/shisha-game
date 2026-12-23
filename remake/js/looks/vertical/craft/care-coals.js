// 調整の炭の置き方と絵。フラットは薄い面を下に立てて壁に沿わせ、キューブは平らに置く。浅いHMDではキューブ3個が肩を寄せて収まる。
// 炭は実寸（2.5cm角・フラットは厚み1.5cm）で、置く向きのまま1個ずつ描いてある。位置（cm）は描いた時と同じ値
// （asset_sources/craft-tools-20261222/coals.py。壺の中は、落として止まった姿）。
import { el } from "../../../core/util.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { careCoalLimit, isDeepLid } from "../../../craft/coal-capacity.js";
import { coalCount, coalShape, coalTypes } from "../../../craft/coals.js";

/** 1個の絵が写す幅と高さ（cm）。 */
export const COAL_CELL = 4.6;
const HEIGHT = 2.5;
const TILT = 32 * Math.PI / 180;
// 台: 器の中心からの [右, 奥]。
const BED = {
  "cube-snug3": [[-1.44, .39], [.98, 1.13], [.51, -1.66]],
  "cube-ring3": [[2.01, 1.21], [-2.06, 1.14], [.04, -2.35]],
  "cube-ring4": [[1.9, 1.43], [-1.43, 1.9], [-1.9, -1.43], [1.43, -1.9]],
  "flat-ring3": [[1.83, .85], [-1.65, 1.16], [-.18, -2.01]],
  "flat-ring4": [[1.74, 1.13], [-1.13, 1.74], [-1.74, -1.13], [1.13, -1.74]],
};
// 炭壺: 灰の面の中心からの [右, 奥, 上]。
const POT = {
  "cube3-pot": [[1.92, -.47, 1.31], [-.97, 2, 1.52], [-.94, -1.77, 1.32]],
  "cube4-pot": [[1.93, -.13, 1.32], [-.3, 2.03, 1.76], [-2.14, -.22, 1.63], [.32, -2.06, 1.37]],
  "flat4-pot": [[2.04, -1.14, .83], [-.13, 1.92, 1.28], [-2.45, .5, 1.41], [-.52, -2.53, 1.37]],
};
// 炭壺の絵（14.2cm×760/1376・水平から32度）での、灰の面の高さと絵の中心の高さ（cm）。
// 炭は台と同じ縮尺だと壺いっぱいに見えるので、壺の中だけ小さく置く（2026-12-23 オーナー「炭がデカすぎに見える」「上と比べなくていい」）。
const POT_VIEW = { width: 14.2, height: 14.2 * 760 / 1376, floor: 2.1, aim: 3.18, coal: .7 };

const bedName = (cs, count) => coalShape(coalTypes(cs, 1)[0]) === "flat" ? `flat-ring${count}`
  : count > 3 ? "cube-ring4" : isDeepLid(cs) ? "cube-ring3" : "cube-snug3";
const potName = cs => `${coalShape(coalTypes(cs, 1)[0])}${careCoalLimit(cs)}-pot`;
const atlas = name => imgFileUrl(`ui/vertical-craft/care-coals-${name}.webp`);
// 手前にあるものと、上に乗っているものほど前へ重ねる。
const layer = (y, z) => Math.round(50 + 10 * (z * Math.sin(TILT) - y * Math.cos(TILT)));

/** 台に count 個載せた時の炭。floor は炭を置く面の高さ、project は台の絵での割合（serve-gear.js）。 */
export function bedCoals(cs, count, { floor, project }) {
  const name = bedName(cs, count), all = BED[name];
  return all.map(([x, y], i) => {
    const [left, top] = project(x, y, floor + HEIGHT / 2);
    return { name, i, of: all.length, x: left, y: top, width: 5 * COAL_CELL, z: layer(y, 0) };
  });
}

/** 炭壺に用意した焼きたての炭。 */
export function potCoals(cs) {
  const name = potName(cs), all = POT[name], { width, height, floor, aim, coal } = POT_VIEW;
  return all.map(([x, y, z], i) => ({ name, i, of: all.length, x: 50 + 100 * coal * x / width,
    y: 50 - 100 * ((floor + coal * z - aim) * Math.cos(TILT) + coal * y * Math.sin(TILT)) / height,
    width: 100 * coal * COAL_CELL / width, z: layer(y, z) }));
}

/** 炭の絵。look は new（灰をまとった焼きたて）・hot（息を吹いたように赤い）・old（燃え尽き）。向きは wear で合わせる。 */
export const coalArt = look => el("i.vtc-care-art", { dataset: { look } });
export function wear(node, { name, i, of }) {
  const image = `url("${atlas(name)}")`;
  for (const art of node.querySelectorAll(".vtc-care-art")) {
    if (art.style.backgroundImage !== image) art.style.backgroundImage = image;
    art.style.setProperty("--of", of);
    art.style.setProperty("--i", i);
  }
}

/** 調整の画面で使う炭の絵（先読み用）。 */
export const careCoalFiles = cs => [...new Set([bedName(cs, Math.max(coalCount(cs), cs.careCoals?.count || 0)), bedName(cs, careCoalLimit(cs)), potName(cs)])].map(atlas);
