// 作業台の絵作り。assets/ui/making の素材を「中身の範囲（bbox）」基準で置くので、
// 素材ごとのキャンバス余白の差を気にせずレイアウトできる。煙・水・泡・熾きはコードで描く。
import { el, rand } from "../core/util.js";
import { DB, makingUrl } from "../core/data.js";

/** 素材の中身（bbox）を幅 w px で置いたときの高さ */
export function artHeight(name, w) {
  const box = DB.manifest.makingBox?.[name];
  if (!box) return w;
  const [l, t, r, b, aspect] = box;
  return ((w / (r - l)) / aspect) * (b - t);
}

/**
 * 素材の絵そのものが幅 w px になる要素を返す（高さは縦横比から決まる）。
 * opts.h: 高さを指定して縦だけ潰す（斜め俯瞰の角度をボウルの口に合わせる等）
 * opts.cropTop: 絵の上から何 px を切り落とすか（長いステムを見える分だけ使う等）
 */
export function artImg(name, w, cls = "", { h = null, cropTop = 0 } = {}) {
  const url = makingUrl(name);
  const box = DB.manifest.makingBox?.[name];
  if (!url || !box) return el(`div.art-missing${cls ? "." + cls : ""}`, { style: { width: `${w}px`, height: `${w}px` } });
  const [l, t, r, b, aspect] = box;
  const fullW = w / (r - l);
  const natH = (fullW / aspect) * (b - t);
  const sy = h ? h / natH : 1;
  const fullH = (fullW / aspect) * sy;
  return el(`div.art${cls ? "." + cls : ""}`, {
    style: {
      width: `${w}px`,
      height: `${(h || natH) - cropTop}px`,
      backgroundImage: `url("${url}")`,
      backgroundSize: `${fullW}px ${fullH}px`,
      backgroundPosition: `${-l * fullW}px ${-t * fullH - cropTop}px`,
    },
  });
}

// フレーバーの色（煙・ボウルの層・ジャーのラベル）。カテゴリで大まかに、代表的なものは個別に
export const FLAVOR_COLORS = {
  mint: "#7fe0c2", double_apple: "#c9463a", blueberry: "#5a6fd8", strawberry: "#ef5a7a", vanilla: "#f0dca0",
  pineapple: "#f2cf4a", coconut: "#efe8da", mango: "#f5a23a", lemon: "#f4ec5a", peach: "#f7a98c", orange: "#f28a2e",
  grape: "#8a4fc0", melon: "#9fe07a", watermelon: "#f25c64", banana: "#f3dc6a", cinnamon: "#b0602c", rose: "#e67aa4",
  lychee: "#f2c6d0", nightside_earlgrey: "#8c7aa8",
};

export const PULL_DIAL_CELLS = 31;
export const CARE_PULL_DIAL_CELLS = 19;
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

/** 白金は虹との境目にだけ淡い色を添える。区切り線は呼び出し側がその上に描く。 */
export function pullPlatinumSectors(stops, rainbow, prefix, point, sector) {
  return stops.map(([from, to, side], i) => {
    const joinsLeft = rainbow?.[1] === from, joinsRight = rainbow?.[0] === to;
    const edge = joinsLeft ? "#e6c5df" : joinsRight ? "#f0c6b9" : "#bca27b";
    const [x1, y1] = point(joinsRight ? to : from), [x2, y2] = point(joinsRight ? from : to);
    const id = `${prefix}-platinum-${i}`;
    return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">
      <stop stop-color="${edge}" stop-opacity="${joinsLeft || joinsRight ? 1 : .65}"/>
      ${joinsLeft || joinsRight ? '<stop offset="12%" stop-color="#f2dcb2"/>' : ""}
      <stop offset="37%" stop-color="#fff3d9"/><stop offset="68%" stop-color="#e4ca96"/>
      <stop offset="100%" stop-color="#bca27b" stop-opacity=".62"/>
    </linearGradient></defs><path class="pull-platinum-sector" data-side="${side}" fill="url(#${id})" d="${sector(from, to)}"/>`;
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
// 素焼きは「詰めた」差分が無いので、空の器に葉の色の楕円を重ねる
// 2026-11-11（#3327）: 素焼き・80beat を脚のある絵に差し替え、贈り物の専用ハガルを足した。
// どれもひより（中身の幅 812px を w 150）と同じ大きさ・角度で描いてあるので、w は中身の幅の比、rim は口の楕円のいちばん幅の広い行
const goblet = (file, contentW, rim) => ({ empty: file, packed: null, w: Math.round(150 * contentW / 812), rim,
  packRim: { fluffy: rim, normal: rim + .01, firm: rim + .02 } });
const BOWL_ART = {
  rokuro_tsutsu: goblet("bowl_empty_rokuro_tsutsu.png", 582, .17),
  rokuro_wan: goblet("bowl_empty_rokuro_wan.png", 822, .216),
  rokuro_hira: goblet("bowl_empty_rokuro_hira.png", 822, .206),
  silicone_bowl: { empty: "bowl_empty_silicone.png", packed: (p) => `bowl_packed_${p}.png`, w: 116, rim: 0.12 },
  hagal_80beat: { empty: "bowl_empty_phunnel.png", packed: (p) => `bowl_packed_phunnel_${p}.png`, w: 137, rim: 0.16 },
  suyaki_hagal: goblet("bowl_empty_clay.png", 773, .21),
  suyaki_hiyori: { empty: "bowl_empty_hiyori.png", packed: null, w: 150, rim: 0.20,
    packRim: { fluffy: .20, normal: .21, firm: .22 } },
};
// 贈り物の専用ハガル（suyaki_<贈り主> → bowl_empty_<贈り主>.png）。[中身の幅, rim]
// Keys below are inventory/art suffixes; actors are recorded separately in equipment.gift.from.
const BOND_HAGALS = {
  sumi: [784, .23], naru: [799, .23], adam: [820, .19], rio: [813, .21], tsumugi: [801, .26], minto: [775, .23],
  samechan: [795, .21], ageha: [816, .22], mashiro: [817, .20], kumicho: [884, .20], rei: [769, .22], saku: [813, .20],
  noor: [815, .21], steve: [805, .20], volk: [812, .20], master_hookah: [818, .21], da_silva: [816, .22], sheikh: [820, .21],
};
for (const [who, [contentW, rim]] of Object.entries(BOND_HAGALS)) BOWL_ART[`suyaki_${who}`] = goblet(`bowl_empty_${who}.png`, contentW, rim);
const PACK_ART = { fluffy: "airy", normal: "normal", firm: "firm" };

/** 今選んでいる器と詰め方だけを先読みする。 */
export function bowlArtFiles(cs) {
  const spec = BOWL_ART[cs?.equip?.bowl] || BOWL_ART[DB.equipById[cs?.equip?.bowl]?.art] || BOWL_ART.silicone_bowl;
  return [spec.empty, ...Object.values(PACK_ART).map(pack => spec.packed ? spec.packed(pack) : "bowl_packed_" + pack + ".png")];
}

/** 詰め方を確定する前に、選択中の器・葉面を大きく見比べる。配合量は変更しない。 */
export function packingBowlPreview(cs, pack) {
  const spec = BOWL_ART[cs.equip.bowl] || BOWL_ART[DB.equipById[cs.equip.bowl]?.art] || BOWL_ART.silicone_bowl;
  const variant = PACK_ART[pack] || "normal";
  const name = spec.packed ? spec.packed(variant) : spec.empty;
  const width = Math.min(380, 300 / artHeight(name, 1));
  const root = el("div.pack-vessel-art", { dataset: { pack } }, [artImg(name, width)]);
  if (!spec.packed) {
    const density = { fluffy: [.85, .29, .32], normal: [.87, .27, .33], firm: [.87, .24, .345] }[pack];
    const leafHeight = width * density[1];
    root.append(el("i.mix-clay-leaves", { style: {
      backgroundImage: `url("${makingUrl(`bowl_packed_${variant}.png`)}")`,
      backgroundSize: "220% auto", backgroundPosition: `center ${-width * .22}px`,
      left: "50%", transform: "translateX(-50%)", width: `${width * density[0]}px`, height: `${leafHeight}px`,
      bottom: `${artHeight(name, width) * (1 - (spec.packRim?.[pack] ?? density[2])) - leafHeight / 2}px`,
    } }));
  }
  return root;
}

/** 配合画面も、実際に選んだハガルと既存の湿った葉の素材を使う。 */
export function mixBowlPreview(cs, grams, width = 230) {
  const spec = BOWL_ART[cs.equip.bowl] || BOWL_ART[DB.equipById[cs.equip.bowl]?.art] || BOWL_ART.silicone_bowl;
  const name = grams > 0 && spec.packed ? spec.packed("normal") : spec.empty;
  const root = el("div.mix-vessel-art", [artImg(name, width)]);
  if (grams > 0 && !spec.packed) {
    const leafHeight = width * .2;
    root.append(el("i.mix-clay-leaves", { style: {
      backgroundImage: `url("${makingUrl("bowl_packed_normal.png")}")`,
      left: "50%", transform: "translateX(-50%)", width: `${width * .85}px`, height: `${leafHeight}px`,
      bottom: `${artHeight(name, width) * (1 - spec.rim) - leafHeight / 2}px`,
    } }));
  }
  return root;
}

// 一台の寸法（px・リグの箱の下端から）。ガラス台 → ステム（首に差し込む）→ トレイ → ボウル → アルミ → 炭
const RIG = { baseW: 190, stemW: 25, stemShow: 112, stemInside: 30, trayW: 150 };

/**
 * 作業台左の「組み上がっていく一台」。工程に応じて部品が乗り、煙が立つ。
 * update(cs) を呼ぶたびに今の状態を反映する。
 */
export function buildRig() {
  const coalName = (charcoal, st) => (charcoal === "cube_charcoal" ? `coal_${st}.png` : `coal_flat_${st}.png`);
  // 贈られた専用ハガルはその人の器の絵で描き（無ければ equipment.json の art＝素焼き）、染み付いた香りの色をうっすら縁に乗せる
  const bowlSpec = (id) => BOWL_ART[id] || BOWL_ART[DB.equipById[id]?.art] || BOWL_ART.silicone_bowl;
  const root = el("div.rig");
  const smoke = el("div.rig-smoke");
  const baseH = artHeight("hookah_base.png", RIG.baseW);
  const base = artImg("hookah_base.png", RIG.baseW, "rig-base");
  const water = el("div.rig-water", [el("i"), el("i"), el("i"), el("i")]);
  // ステムは長いので、首から上に見える分＋差し込み分だけを下から使う（上端はボウルの下に隠れる）
  const stemNat = artHeight("hookah_stem.png", RIG.stemW);
  const stemH = RIG.stemInside + RIG.stemShow + 12;
  const stem = artImg("hookah_stem.png", RIG.stemW, "rig-stem", { cropTop: Math.max(0, stemNat - stemH) });
  const stemBottom = baseH - RIG.stemInside;
  const bowlBottom = baseH + RIG.stemShow;
  const trayH = artHeight("hookah_tray.png", RIG.trayW);
  const tray = artImg("hookah_tray.png", RIG.trayW, "rig-tray");
  const bowl = el("div.rig-bowl");
  const foil = el("div.rig-foil");
  const coals = el("div.rig-coals");
  const leaf = el("div.rig-leaf");
  Object.assign(base.style, { bottom: "0px" });
  Object.assign(water.style, { bottom: `${baseH * 0.06}px`, width: `${RIG.baseW * 0.62}px`, height: `${baseH * 0.34}px` });
  Object.assign(stem.style, { bottom: `${stemBottom}px` });
  Object.assign(tray.style, { bottom: `${bowlBottom - trayH * 0.55}px` });
  Object.assign(bowl.style, { bottom: `${bowlBottom}px` });
  root.append(smoke, stem, water, base, tray, bowl, foil, leaf, coals);

  let smokeTimer = 0;
  const api = {
    root,
    update(cs) {
      const spec = bowlSpec(cs.equip?.bowl);
      const infused = DB.equipById[cs.equip?.bowl]?.gift?.flavor;
      const packed = !!cs.pack;
      const name = packed && spec.packed ? spec.packed(PACK_ART[cs.pack] || "normal") : spec.empty;
      const bw = spec.w;
      const bh = artHeight(name, bw);
      bowl.replaceChildren(artImg(name, bw, "rig-bowl-img"));
      bowl.classList.toggle("infused", !!infused);
      if (infused) bowl.style.setProperty("--infuse", flavorColor(infused));
      // 口（リム）の楕円の中心の高さ。ここにアルミ・葉・炭を合わせる
      const rimTop = bowlBottom + bh;
      const rimMid = rimTop - bh * spec.rim;
      const rimW = bw * 0.94;
      const hasMix = Object.values(cs.mix || {}).some(Boolean);
      // アルミを張った一台だけ foil を重ねる。ロートスの直のせ（skipped）は葉のまま。
      const foiled = !!cs.holes && !cs.holes.skipped;
      // 葉: 詰めた差分が無い器（素焼き）と、配合したが詰める前の状態は色の楕円で見せる
      const showLeaf = hasMix && (!packed || !spec.packed) && !foiled;
      Object.assign(leaf.style, { width: `${rimW * 0.76}px`, height: `${rimW * 0.19}px`, bottom: `${rimMid - rimW * 0.12}px`, "--leaf": mixColor(cs.mix) });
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
      coals.replaceChildren(...slots.slice(0, n).sort((a, b) => a[1] - b[1]).map(([dx, dy]) => {
        const coal = artImg(coalName(cs.equip?.charcoal, cs.heat?.just ? "just" : "red"), cw * (1 - dy * 0.4));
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
