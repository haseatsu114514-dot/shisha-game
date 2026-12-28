// 作業台の絵作り。assets/ui/making の素材を「中身の範囲（bbox）」基準で置くので、
// 素材ごとのキャンバス余白の差を気にせずレイアウトできる。煙・水・泡・熾きはコードで描く。
import { clamp, el, lerp, rand } from "../core/util.js";
import { DB } from "../core/data.js";
import { makingArtwork, makingArtUrl } from "../core/making-art.js";
import { rokuroArt, rokuroFamily, rokuroShape } from "../core/rokuro.js";
import { usesFoil } from "./holes_logic.js";
import { coalShape, coalTypes } from "./coals.js";
import { equipmentBaseArt, equipmentFinish } from "./equipment-style.js";

// 本編と試遊の結果は、帽子の煙が2本の新版立ち絵にそろえる。
export function craftResultPortrait(failed) {
  const face = failed ? "sad" : "smile";
  return el("img", { src: `img/sprites/character_variants/new/hajime/chr_hajime_${face}.webp`, alt: "はじめ" });
}

/** 素材の中身（bbox）を幅 w px で置いたときの高さ */
export function artHeight(name, w) {
  const artwork = makingArtwork(name);
  return artwork ? w * artwork.box[3] / artwork.box[2] : w;
}

/**
 * 素材の絵そのものが幅 w px になる要素を返す（高さは縦横比から決まる）。
 * opts.h: 高さを指定して縦だけ潰す（斜め俯瞰の角度をボウルの口に合わせる等）
 * opts.cropTop: 絵の上から何 px を切り落とすか（長いステムを見える分だけ使う等）
 */
export function artImg(name, w, cls = "", { h = null, cropTop = 0 } = {}) {
  const art = makingArtwork(name);
  if (!art?.url) return el(`div.art-missing${cls ? "." + cls : ""}`, { style: { width: `${w}px`, height: `${w}px` } });
  const { url, box: [x, y, width, height], size: [fullW, fullH] } = art;
  const sx = w / width;
  const sy = h ? h / height : sx;
  return el(`div.art${cls ? "." + cls : ""}`, {
    style: {
      width: `${w}px`,
      height: `${height * sy - cropTop}px`,
      backgroundImage: `url("${url}")`,
      backgroundSize: `${fullW * sx}px ${fullH * sy}px`,
      backgroundPosition: `${-x * sx}px ${-y * sy - cropTop}px`,
    },
  });
}

// フレーバーの色（煙・配合の内訳・ジャーのラベル）。カテゴリで大まかに、代表的なものは個別に
export const FLAVOR_COLORS = {
  oolong: "#bf7b35", green_tea: "#96bb4b", yuzu: "#f6d13e", yogurt: "#d1ebff",
  butter: "#f4da80", cucumber: "#72cb87", linden_tea: "#bfd66d", almond_tofu: "#ffe6dd",
  maple_syrup: "#d77c26", brown_sugar: "#925031", pancake: "#e3a654", kashmir: "#993759",
  cactus: "#4aab77", peanut_butter: "#c28751", sansho: "#81a938", lemon_cake: "#ffde57",
  mastic: "#5fb3aa", osmanthus: "#ff9223", bergamot: "#c5cf45", white_chocolate: "#f9edce",
  nightside_hibiscus_tea: "#db3154", chili_sauce: "#ec3021", hojicha: "#a56133", tiramisu: "#844931",
  matcha: "#648931",
  mint: "#7fe0c2", double_apple: "#c9463a", blueberry: "#5a6fd8", strawberry: "#ef5a7a", afsahr_strawberry: "#ef5a7a", vanilla: "#f0dca0",
  pineapple: "#f2cf4a", coconut: "#efe8da", mango: "#f5a23a", lemon: "#f4ec5a", peach: "#f7a98c", orange: "#f28a2e",
  grape: "#8a4fc0", melon: "#9fe07a", watermelon: "#f25c64", banana: "#f3dc6a", cinnamon: "#b0602c", rose: "#e67aa4",
  lychee: "#f2c6d0", nightside_earlgrey: "#8c7aa8",
  lemongrass: "#b9d36a", panrazna: "#5fa463", dulce: "#d9a066", geki_mint: "#6fd3d8", blue_haven: "#4a63c4",
  pomegranate: "#c22f4a", dubai_chocolate: "#6f4a2c", flower_mix: "#e3b3cc",
  midsummer: "#f04450", blue_guava: "#269bec", final_free: "#28bb81",
};

export const PULL_DIAL_CELLS = 31;
const PULL_TARGET_STAR = `<path class="pull-target-star"
  d="M0 -6 1.8 -2.2 5.9 -1.7 2.8 1.1 3.7 5.2 0 3.1 -3.7 5.2 -2.8 1.1 -5.9 -1.7 -1.8 -2.2Z"
  fill="#fff" stroke="#251825" stroke-opacity=".8" stroke-width="1" stroke-linejoin="round" paint-order="stroke"/>`;

/** 虹の区切り線に揃え、針を止められる目盛りの中央に白い星を1つずつ置く。 */
export function pullRainbowStars([from, to], point, cellCount, radius) {
  // 表示サイズが違うダイヤルでも、星と目盛りの幅の比を揃える。
  // 星は少しだけ大きく（2026-12-07 オーナー指示）。マスの弧幅（π×半径÷目盛り数）に対して
  // 星の幅（約11.8×scale）が収まる範囲: scale .21 でも幅は弧幅の約8割に収まる。
  const scale = radius * .21 / cellCount;
  const first = Math.round(from * cellCount);
  const end = Math.round(to * cellCount);
  return Array.from({ length: end - first }, (_, i) => {
    const at = (first + i + .5) / cellCount;
    return `<g class="pull-target-marker" transform="translate(${point(at)}) scale(${scale})">${PULL_TARGET_STAR}</g>`;
  }).join("");
}

export function pullHeatGradient(id, left, right) {
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${left}" x2="${right}">
    <stop stop-color="#256de0"/><stop offset="24%" stop-color="#69b3f2"/><stop offset="50%" stop-color="#b4a6c8"/>
    <stop offset="76%" stop-color="#ee9a58"/><stop offset="100%" stop-color="#ff4b32"/>
  </linearGradient>`;
}

export function pullRainbowGradient(id, span) {
  const [[x1, y1], [x2, y2]] = span || [["0%", "0%"], ["100%", "65%"]];
  const units = span ? "userSpaceOnUse" : "objectBoundingBox";
  return `<linearGradient id="${id}" gradientUnits="${units}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">
    <stop stop-color="#ff617b"/><stop offset="18%" stop-color="#ffad57"/><stop offset="34%" stop-color="#ffe773"/>
    <stop offset="51%" stop-color="#76e59e"/><stop offset="65%" stop-color="#57d9ea"/>
    <stop offset="80%" stop-color="#7d94ff"/><stop offset="100%" stop-color="#cc80f5"/>
  </linearGradient>`;
}

/**
 * 白金（虹に近い適温）の目盛りは、はっきりした金で塗り、明るい縁で囲む。区切り線は呼び出し側がその上に描く。
 * 前は淡いクリーム色で、青〜橙の半円に紛れて見えなかった（2026-12-12 オーナー「ゲージには虹とか金が無く見える」）。
 */
export function pullPlatinumSectors(stops, rainbow, prefix, point, sector) {
  return stops.map(([from, to, side], i) => {
    const joinsRight = rainbow?.[0] === to;
    // 虹に接する側を明るく、外側を濃い金に（虹へ向かって光が強まる）
    const [x1, y1] = point(joinsRight ? from : to), [x2, y2] = point(joinsRight ? to : from);
    const id = `${prefix}-platinum-${i}`;
    return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">
      <stop stop-color="#c98d1e"/><stop offset="45%" stop-color="#f2c04e"/><stop offset="100%" stop-color="#fff0b8"/>
    </linearGradient></defs><path class="pull-platinum-sector" data-side="${side}" fill="url(#${id})" stroke="#fff3c4" stroke-width="1.1" stroke-linejoin="round" d="${sector(from, to)}"/>`;
  }).join("");
}
const CAT_COLORS = { cooling: "#7fe0c2", sweet: "#f0c890", fruit: "#f28a6a", spice: "#c06a3a", floral: "#d98ac0" };
export const flavorColor = (id) => FLAVOR_COLORS[id] || CAT_COLORS[DB.flavorById[id]?.category] || "#c9a070";

/** mix（{id: g}）の色を重さで混ぜた代表色 */
export function mixColor(mix) {
  let r = 0, g = 0, b = 0, n = 0;
  for (const [id, grams] of Object.entries(mix || {})) {
    if (!grams) continue;
    const c = flavorColor(id).replace("#", "");
    r += parseInt(c.slice(0, 2), 16) * grams;
    g += parseInt(c.slice(2, 4), 16) * grams;
    b += parseInt(c.slice(4, 6), 16) * grams;
    n += grams;
  }
  if (!n) return "#d8d0e8";
  return `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`;
}

// ---------------------------------------------------------------- 一台（リグ）

/**
 * 作業台左の「組み上がっていく一台」。工程に応じて部品が乗り、煙が立つ。
 * update(cs) を呼ぶたびに今の状態を反映する。
 */
// ボウルの種類 → 素材。rim=口（楕円）の上端〜中心までの高さ比（素材を実測）。
// リムの位置は各基本形の口に合わせて、葉・アルミ・炭の描画で共用する。
const BOWL_ART = {
  silicone_bowl: { empty: "bowl_empty_silicone.png", packed: p => `bowl_packed_${p}.png`, standFraction: .40, rim: .175 },
  hagal_80beat: { empty: "bowl_empty_phunnel.png", packed: p => `bowl_packed_phunnel_${p}.png`, standFraction: .36, rim: .196 },
  suyaki_hagal: { empty: "bowl_empty_clay.png", packed: p => `bowl_packed_clay_${p}.png`, standFraction: .36, rim: .18 },
};

// 雲窯の回転見本の2コマ目。内縁と煙突を同じ320角のコマ内で測る。
// 内縁は中心高・横半径・縦半径、煙突は上端と裾それぞれの中心高・横半径。
const ROKURO_RIMS = { tsutsu: [67.61, 86.35, 42.02], wan: [65.29, 81.30, 39.56], hira: [75.61, 101.49, 49.39] };
const ROKURO_SPOUTS = { tsutsu: [69.30, 28.86, 99.05, 41.79], wan: [67.00, 29.22, 94.98, 42.30], hira: [77.39, 30.51, 99.92, 44.17] };
const LEAF_FILL = .98;

// ブロンドは照りと葉の折り目を別々に描いた琥珀色の粗刻み。黒は赤い葉の陰影を使う。
const LEAF_TONES = {
  red: { color: "#861f13", filter: "" },
  blond: { color: "#b36423", filter: "" },
  dark: { color: "#281d19", filter: "grayscale(.92) sepia(.14) brightness(.82) contrast(1.05)" },
};

// 銘柄の見た目だけを分類する。ナイトサイドは主人公が使える商品も黒。
function leafBlend(mix) {
  const grams = { red: 0, blond: 0, dark: 0 };
  for (const [id, weight] of Object.entries(mix || {})) {
    const flavor = DB.flavorById[id];
    if (!flavor || !(weight > 0)) continue;
    const tone = flavor.leaf === "dark" || flavor.maker === "nightside" ? "dark"
      : ["fuwari", "forcefect"].includes(flavor.maker) ? "blond" : "red";
    grams[tone] += Number(weight);
  }
  // 赤→ブロンド→黒の順に重ねる。各色がその時点の合計に占める割合だけ下の葉を覆う。
  const layers = [];
  let total = 0;
  for (const [tone, g] of Object.entries(grams)) {
    if (!g) continue;
    total += g;
    layers.push({ tone, share: g / total });
  }
  if (!total) layers.push({ tone: "red", share: 1 });
  const key = layers.map(({ tone, share }) => share === 1 ? tone : tone + share).join("-");
  return { key, layers };
}

// 同じ画枠の刻み葉を重ね、束ごとに色を替える。1g足しても元の模様は動かさない。
function leafMask(tone, share) {
  // 3オクターブのノイズの分布をロジスティック分布で近似し、面積が配合比に沿うようにする。
  const threshold = .5 + .07 * Math.log((1 - share) / share);
  // シリコンの3種の詰め方で、中央穴を除いた葉面でも各色が偏りにくい組み合わせ。
  const seed = tone === "blond" ? 31 : 36;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 128" preserveAspectRatio="none">
    <filter id="cut" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".044 .075" numOctaves="3" seed="${seed}"/>
      <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  15 0 0 0 ${.5 - 15 * threshold}"/>
    </filter><rect width="100%" height="100%" filter="url(#cut)"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

function leafTexture(file, tone) {
  return tone === "blond" ? `blond/${file.replace(".png", ".webp")}` : file;
}

function colorLeaves(surface, spec, file, texture) {
  const { layers } = spec.blend;
  const leafStyle = tone => ({
    ...texture,
    backgroundImage: `url("${makingArtUrl(leafTexture(file, tone))}")`,
    filter: LEAF_TONES[tone].filter,
  });
  if (layers.length === 1) {
    Object.assign(surface.style, leafStyle(layers[0].tone));
    return surface;
  }
  // 器の中央穴・縁の切り抜きは親に残し、配合した色だけを独立した層に描く。
  const size = spec.mouth ? "100% 100%" : "100% 45%";
  for (const { tone, share } of layers) {
    const mask = share === 1 ? "none" : leafMask(tone, share);
    surface.append(el("i", { style: {
      position: "absolute", inset: "0", ...leafStyle(tone),
      maskImage: mask, webkitMaskImage: mask, maskSize: size, webkitMaskSize: size,
    } }));
  }
  return surface;
}

function bowlArtSpec(id, blend) {
  const shape = rokuroShape(id);
  if (shape) {
    const family = rokuroFamily(id);
    const empty = rokuroArt(shape, family).cool;
    const [, top, width, height] = makingArtwork(empty).box;
    const [cy, rx, ry] = ROKURO_RIMS[shape];
    const rim = (cy - top) / height;
    const mouth = { x: .5, width: 2 * rx * LEAF_FILL / width, height: 2 * ry * LEAF_FILL / height };
    return { ...BOWL_ART.suyaki_hagal, empty, rim, mouth, blend, phunnelShape: family === "phunnel" ? shape : null };
  }
  const item = DB.equipById[id];
  const spec = BOWL_ART[equipmentBaseArt(item) || id] || BOWL_ART.silicone_bowl;
  return { ...spec, blend, finish: equipmentFinish(item) };
}

// 色替え時は赤い葉が焼き込まれた器を使わず、空の器に同じ刻み葉の透過画像を重ねる。
const separateLeaves = (spec, pack) => spec.mouth || spec.blend.key !== "red" || pack === "low" || pack === "mid";
const bowlFile = (spec, pack) => pack && !separateLeaves(spec, pack) ? spec.packed(pack) : spec.empty;

// 葉面が下がるほど突起の手前側と裾が見える。奥の縁は同じ位置に保ち、葉だけを抜く。
function phunnelMask(shape, depth) {
  const [rim, rx, ry] = ROKURO_RIMS[shape];
  const [top, neck, floor, foot] = ROKURO_SPOUTS[shape];
  const width = 2 * rx * LEAF_FILL, height = 2 * ry * LEAF_FILL;
  const surface = rim + height * depth / 100;
  const t = clamp((surface - top) / (floor - top), 0, 1);
  const radius = lerp(neck, foot, t);
  const back = top - neck * ry / rx;
  const front = lerp(top, floor, t) + radius * ry / rx;
  const center = 50 + ((back + front) / 2 - surface) * 100 / height;
  return `radial-gradient(ellipse ${radius * 100 / width}% ${(front - back) * 50 / height}% at 50% ${center}%, transparent 98%, black 102%)`;
}

// ろくろには俯瞰の葉面、限定色には基本形と同じ投影の葉だけを重ねる。
function leafFile(spec, pack, weighing = false) {
  if (!pack || !(weighing || spec.finish || separateLeaves(spec, pack))) return null;
  // ろくろのストレートは葉自体に吸い穴がある。ファンネルは器の突起に合わせて抜く。
  const suffix = !spec.mouth ? "leaves" : spec.phunnelShape ? "top" : "straight_top";
  return spec.packed(pack).replace(".png", `_${suffix}.png`);
}

function bowlLayers(spec, pack, width, cls) {
  const picture = artImg(bowlFile(spec, pack), width, cls);
  if (spec.finish) picture.style.filter = spec.finish;
  picture.style.imageRendering = "auto";
  const leaf = leafFile(spec, pack);
  if (!leaf) return [picture];
  if (!spec.mouth) {
    // 器の仕上げ（銀・藍など）で蜜まで変色しないよう、同じ画枠の葉をフィルターの外に置く。
    const { height, backgroundSize, backgroundPosition } = picture.style;
    return [picture, colorLeaves(el("i.bowl-leaves", { "aria-hidden": "true", style: {
      position: "absolute", pointerEvents: "none", left: "50%", bottom: "0", transform: "translateX(-50%)",
      width: picture.style.width, height,
    } }), spec, leaf, { backgroundSize, backgroundPosition, backgroundRepeat: "no-repeat" })];
  }
  // 葉面を詰め方ごとに沈め、器の手前の縁で隠す。内縁のわずかな歪みを残すため、口の98%を使う。
  const depth = { low: 30, mid: 17, airy: 0, normal: 4, firm: 6 }[pack];
  const center = 50 - depth;
  const mask = spec.phunnelShape ? phunnelMask(spec.phunnelShape, depth) : "";
  picture.style.position = "relative";
  picture.append(colorLeaves(el("i", { "aria-hidden": "true", style: {
    position: "absolute", borderRadius: "50%", overflow: "hidden", transform: `translate(-50%, -${center}%)`,
    clipPath: `ellipse(50% 50% at 50% ${center}%)`,
    left: `${spec.mouth.x * 100}%`, top: `${spec.rim * 100}%`,
    width: `${spec.mouth.width * 100}%`, height: `${spec.mouth.height * 100}%`,
    maskImage: mask, webkitMaskImage: mask,
    boxShadow: `inset 0 ${width * .025}px ${width * .06}px #290d0866`,
  } }), spec, leaf, { backgroundPosition: "center", backgroundSize: "100% 100%", backgroundRepeat: "no-repeat" }));
  return [picture];
}

const PACK_ART = { fluffy: "airy", normal: "normal", firm: "firm" };
const MIX_LAYERS = ["low", "mid", "normal"];

/** 今選んでいる器と詰め方だけを先読みする。 */
export function bowlArtFiles(cs, step = "pack") {
  // 計量中は配合が変わる。詰め方の選択中は決まった配合の葉だけを読む。
  const spec = bowlArtSpec(cs?.equip?.bowl, leafBlend(step === "mix" ? null : cs?.mix));
  const packs = step === "mix" ? MIX_LAYERS : Object.values(PACK_ART);
  const files = new Set([spec.empty]);
  for (const pack of packs) {
    files.add(bowlFile(spec, pack));
    const leaf = leafFile(spec, pack, step === "mix");
    if (!leaf) continue;
    for (const { tone } of spec.blend.layers) files.add(leafTexture(leaf, tone));
    if (step === "mix") files.add(leafTexture(leaf, "blond"));
  }
  return [...files];
}

/** 詰め方を確定する前に、選択中の器・葉面を大きく見比べる。配合量は変更しない。 */
export function packingBowlPreview(cs, pack, { maxHeight = 300, maxWidth = 380 } = {}) {
  const spec = bowlArtSpec(cs?.equip?.bowl, leafBlend(cs?.mix));
  const density = PACK_ART[pack] || "normal";
  const width = Math.min(maxWidth, maxHeight / artHeight(bowlFile(spec, density), 1));
  return el("div.pack-vessel-art", { dataset: { pack } }, bowlLayers(spec, density, width));
}

function mixLayer(spec, pack, width) {
  // 背の高い筒でも小さな端末の天気表示に口が重ならないよう、はかりの上に収める。
  if (spec.mouth) width = Math.min(width, width * 1.2 / artHeight(spec.empty, 1));
  return el("div.mix-vessel-art", bowlLayers(spec, pack, width));
}

/** 配合を静止画で見せるときも、装備中のハガルを使う。 */
export function mixBowlPreview(cs, grams, width = 230) {
  return mixLayer(bowlArtSpec(cs?.equip?.bowl, leafBlend(cs?.mix)), grams > 0 ? "normal" : null, width);
}

/** 底に敷き、同じ面の上に重ねる。混ぜる銘柄や追加順で場所を分けない。 */
export function showMixAmount(vessel, cs, grams, capacity, width) {
  const id = cs?.equip?.bowl || "silicone_bowl";
  const blend = leafBlend(cs?.mix);
  if (vessel.dataset.bowl !== id || vessel.dataset.leafTone !== blend.key) {
    const spec = bowlArtSpec(id, blend);
    vessel.dataset.leafTone = blend.key;
    vessel.dataset.bowl = id;
    vessel.replaceChildren(...[null, ...MIX_LAYERS].map(pack => mixLayer(spec, pack, width)));
  }
  // 1gで底に薄く敷き、半量で中段、満量で縁の近くまで届く。
  const total = capacity > 0 ? clamp(grams, 0, capacity) : 0;
  const half = capacity / 2;
  const amounts = [
    Math.min(1, total),
    clamp((total - 1) / Math.max(1, half - 1), 0, 1),
    half > 0 ? Math.max(0, total / half - 1) : 0,
  ];
  amounts.forEach((opacity, index) => {
    const layer = vessel.children[index + 1];
    if (layer.hidden !== (opacity === 0)) layer.hidden = opacity === 0;
    layer.style.opacity = String(opacity);
  });
}

// The handle extends past the bowl. Offset each assembly so its socket sits on the stem.
const ASSEMBLIES = {
  hagal_80beat: { hms: "tanukish_lid", foil: true, width: 1.54, offset: .141 },
  suyaki_hagal: { hms: "amaburst_hms", foil: true, width: 1.49, offset: .130 },
  silicone_bowl: { hms: "lotos_hagal", foil: false, width: 1.21, offset: .073 },
};
export function mountedBowlArt(cs, bowlWidth, cls = "") {
  const file = mountedBowlArtFile(cs);
  if (!file) return null;
  const spec = ASSEMBLIES[cs.equip?.bowl];
  const width = bowlWidth * spec.width;
  const art = artImg(file, width, cls);
  art.style.marginLeft = `${width * spec.offset}px`;
  return art;
}

/** 実際に装着する一式だけを、表示と先読みで共用する。 */
export function mountedBowlArtFile(cs) {
  const spec = ASSEMBLIES[cs?.equip?.bowl];
  return spec && spec.hms === cs.equip.hms && spec.foil === usesFoil(cs) ? `${spec.hms}_set.png` : null;
}

// 大会公式モデルの差し口に、選んだ器を重ねる。
const STAND_FILE = "tournament_stand.png";

export const standHeight = width => artHeight(STAND_FILE, width);
export const standArt = (width, cls) => artImg(STAND_FILE, width, cls);

/**
 * 作業台左の「組み上がっていく一台」。工程に応じて部品が乗り、煙が立つ。
 * update(cs) を呼ぶたびに今の状態を反映する。
 */
export function buildRig() {
  const root = el("div.rig");
  const smoke = el("div.rig-smoke");
  const standWidth = 135;
  const base = standArt(standWidth, "rig-base");
  const bowlBottom = standHeight(standWidth) * .975;
  const water = el("div.rig-water", [el("i"), el("i"), el("i"), el("i")]);
  const bowl = el("div.rig-bowl");
  const foil = el("div.rig-foil");
  const coals = el("div.rig-coals");
  const leaf = el("div.rig-leaf");
  Object.assign(base.style, { bottom: "0px" });
  Object.assign(water.style, { bottom: "6px", width: `${standWidth * .64}px`, height: `${standWidth * .4}px` });
  Object.assign(bowl.style, { bottom: `${bowlBottom}px` });
  root.append(smoke, water, base, bowl, foil, leaf, coals);

  let smokeTimer = 0;
  const api = {
    root,
    update(cs) {
      const id = cs.equip?.bowl;
      const blend = leafBlend(cs.mix);
      const spec = bowlArtSpec(id, blend);
      const infused = DB.equipById[cs.equip?.bowl]?.gift?.flavor;
      const hasMix = Object.values(cs.mix || {}).some(Boolean);
      const showPacked = cs.pack || (hasMix && (spec.phunnelShape || blend.layers.length > 1));
      const density = showPacked ? PACK_ART[cs.pack] || "normal" : null;
      const bw = standWidth * spec.standFraction;
      const bh = artHeight(bowlFile(spec, density), bw);
      bowl.replaceChildren(...bowlLayers(spec, density, bw, "rig-bowl-img"));
      bowl.classList.toggle("infused", !!infused);
      if (infused) bowl.style.setProperty("--infuse", flavorColor(infused));
      // 口（リム）の楕円の中心の高さ。ここにアルミ・葉・炭を合わせる
      const rimTop = bowlBottom + bh;
      const rimMid = rimTop - bh * spec.rim;
      const rimW = bw * 0.94;
      // アルミを張った一台だけ foil を重ねる。ロートスの直のせ（skipped）は葉のまま。
      const foiled = !!cs.holes && !cs.holes.skipped;
      // 詰める前の単色は楕円で簡略表示。ミックスと中央に突起のある雲窯には葉の画像を使う。
      const showLeaf = hasMix && !density && !foiled;
      Object.assign(leaf.style, { width: `${rimW * 0.76}px`, height: `${rimW * 0.19}px`, bottom: `${rimMid - rimW * 0.12}px` });
      leaf.style.setProperty("--leaf", LEAF_TONES[blend.layers[0].tone].color);
      leaf.classList.toggle("show", showLeaf);
      // アルミ: 素材の斜め俯瞰がボウルより浅いので、口の楕円に合わせて縦を潰す
      foil.replaceChildren();
      if (foiled) {
        const fw = rimW * 1.08;
        const fh = fw * 0.36;
        const img = artImg("foil_surface.png", fw, "rig-foil-img", { h: fh });
        const dots = el("div.rig-foil-dots", (cs.holes.dots || []).slice(0, 60).map(([x, y]) =>
          el("i", { style: { left: `${50 + x * 44}%`, top: `${50 + (y / 0.34) * 40}%` } })));
        Object.assign(dots.style, { width: `${fw * 0.8}px`, height: `${fh * 0.5}px` });
        foil.append(img, dots);
        Object.assign(foil.style, { bottom: `${rimMid - fh * 0.62}px`, width: `${fw}px`, height: `${fh}px` });
      }
      foil.classList.toggle("show", foiled);
      // 炭: アルミの上面に三角（4個なら菱形）に並べる。位置だけ中心へ20%寄せ、寸法は保つ
      const n = cs.place === "four" ? 4 : cs.place ? 3 : 0;
      const cw = rimW * 0.27;
      const slots = n === 4
        ? [[-0.27, 0.05], [0.27, 0.05], [0, -0.14], [0, 0.22]]
        : [[-0.24, 0.1], [0.24, 0.1], [0, -0.12]];
      const types = coalTypes(cs, n);
      coals.replaceChildren(...slots.slice(0, n).map(([dx, dy], i) => [dx, dy, types[i]]).sort((a, b) => a[1] - b[1]).map(([dx, dy, type]) => {
        const prefix = coalShape(type) === "flat" ? "coal_flat" : "coal";
        const coal = artImg(`${prefix}_${cs.heat?.just ? "just" : "red"}.png`, cw * (1 - dy * 0.4));
        return el("div.rig-coal", { style: { left: `calc(50% + ${dx * rimW * 0.8}px)`, bottom: `${-dy * rimW * 0.5 * 0.8}px` } }, [coal]);
      }));
      Object.assign(coals.style, { bottom: `${rimMid + 2}px` });
      smoke.style.bottom = `${rimMid + 10}px`;
      root.classList.toggle("lit", !!cs.place);
      this.smoke(cs.place ? (cs.pullDone ? 3 : cs.steam ? 2 : 1) : 0, mixColor(cs.mix));
    },
    smoke(level, color) {
      clearInterval(smokeTimer);
      smoke.replaceChildren();
      if (!level) return;
      smokeTimer = setInterval(() => {
        if (!root.isConnected) { clearInterval(smokeTimer); return; }
        const p = el("i", { style: { left: `${50 + rand(-6, 6)}%`, "--drift": `${rand(-40, 40)}px`, "--tint": color, animationDuration: `${rand(2.6, 4.2)}s` } });
        smoke.append(p);
        setTimeout(() => p.remove(), 4300);
      }, 700 / level);
    },
    bubble(on) { water.classList.toggle("bubbling", !!on); },
    destroy() { clearInterval(smokeTimer); },
  };
  return api;
}
