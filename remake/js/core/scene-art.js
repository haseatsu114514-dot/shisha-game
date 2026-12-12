// 店内と台を同じ1280×720の座標で合成する。配置はWorkの採用済みアートに合わせた値。
import { DB, img } from "./data.js";
import { state } from "./state.js";
import { on } from "./bus.js";
import { TOURNAMENT_VENUE_BG } from "./tournament-venues.js";
import { imgFileUrl } from "./img-file.js";
import { pickHomeRigId } from "./home-rig-pick.js";
import { rokuroShape } from "./rokuro.js";
import { equipmentBaseArt, equipmentFinish } from "../craft/equipment-style.js";

// Blenderの透過PNG原寸と不透明部分の外接矩形。背景・ショップ・くじで同じ絵を使う。
function standArt(file, width, crop) {
  return { file, ratio: crop[2] / crop[3], crop, size: [width, 1120] };
}
export const TOURNAMENT_STAND = standArt("shisha_home_pro.png", 408, [26, 22, 357, 1066]);
export const TABLETOP_STAND = standArt("shisha_home_tabletop.png", 710, [52, 33, 606, 1025]);
const tournamentRigs = positions => positions.map(([x, y, h]) => ({
  ...TOURNAMENT_STAND, x, y, h,
}));

// x/yは接地点、hは台本体の高さ。特注台とその限定色は同じシルエットでローテーブルに置く。
const customStand = owned => ({
  owned, ...standArt(`shisha_home_${owned}.png`, 457, [18, 24, 421, 1059]), x: 700, y: 524, h: 175,
});
const HOME_SCENE_PROPS = [
  { owned: "home_rig_set", ...TABLETOP_STAND, x: 563, y: 552, h: 126 },
  { owned: "home_rig_pro", ...TOURNAMENT_STAND, x: 914, y: 563, h: 236 },
  { owned: "stand_walnut", ...standArt("shisha_home_stand_walnut.png", 442, [27, 23, 388, 1061]), x: 1000, y: 563, h: 197 },
  { owned: "stand_stainless", ...standArt("shisha_home_stand_stainless.png", 421, [26, 22, 369, 1058]), x: 1000, y: 563, h: 215 },
  customStand("stand_custom"),
  customStand("stand_custom_melty"),
  customStand("stand_custom_tosu"),
  customStand("stand_custom_engraved"),
];
/** 自宅・撮影小道具で共通の台の絵（assets/ui/scene_props 内）。 */
export function homeRigFile(id) {
  return HOME_SCENE_PROPS.find(prop => prop.owned === id)?.file || null;
}

const isHome = (url) => /^bg_home(?:_(?:overcast_)?(?:day|night))?\.png$/.test(sceneFile(url));

// 寝る前の一服（daily/home-shisha.js・2026-12-03 オーナー「家シーシャパートの見た目が簡易的すぎる」）の卓:
// 窓辺のローテーブルの寄りの絵（台は描いていない。原画は asset_sources/home-shisha-night-20261203/）。
// その夜に使う台（家シーシャと同じ選び方・home-rig-pick.js）を、天板の真ん中（ランプとノートの間）へ置く。
// 縦画面で見えるのは横の 415〜865・縦の 0〜540（会話の帯の上）なので、台の底を帯の上に、頭を窓の中に収めた。
// h は台本体の高さ。卓上台がいちばん小さく、床置きの台は実物の比で高い（特注台をもとにしたくじの台は特注台と同じ）。
export const HOME_SHISHA_BG = "bg_home_shisha_night.png";
const HOME_SHISHA_TABLE = { x: 640, y: 502 };
const HOME_SHISHA_HEIGHT = { home_rig_set: 212, home_rig_pro: 378, stand_walnut: 344, stand_stainless: 360, stand_custom: 330 };
const isHomeShisha = (url) => sceneFile(url) === HOME_SHISHA_BG;
const isHomeScene = (url) => isHome(url) || isHomeShisha(url);
const servingUrl = name => imgFileUrl(`ui/served/${name}.webp`);
function mountedPart(slot, fallback) {
  const item = DB.equipById?.[state?.equip?.[slot]];
  // 色違いは店や制作と同じ仕上げ。雲窯の器は一つずつ釉薬まで描かれている。
  if (item?.type !== slot) return { slot, id: fallback, image: servingUrl(fallback) };
  const pottery = slot === "bowl" && rokuroShape(item.id);
  return { slot, id: item.id, image: servingUrl(pottery ? item.id : equipmentBaseArt(item)),
    finish: pottery ? "" : equipmentFinish(item) };
}

function homeShishaProps(available) {
  const id = pickHomeRigId(state?.owned || []);
  const prop = HOME_SCENE_PROPS.find((p) => p.owned === id);
  if (!prop || !available.has(prop.file)) return [];
  const h = HOME_SHISHA_HEIGHT[id] || HOME_SHISHA_HEIGHT[DB.equipById?.[id]?.base] || HOME_SHISHA_HEIGHT.stand_custom;
  // 窓辺での一服にはボウルとホースをつないだ状態の同じ台を使う。
  // ホースが左右非対称なので、横の余白を残し、台の軸を天板の中心に置く。
  const stem = { home_rig_set: "tabletop", home_rig_pro: "pro" }[id] || id;
  const width = stem === "tabletop" ? 862 : 632;
  // Blenderの正射影を再現。受け皿から7cm上を中心に、20cm角の器とヒーマネを重ねる。
  // asset_sources/blender-rigs/render.py の皿の高さ(cm)と、ホース手前までの画像の下端(px)。
  const [tray, bottom] = { tabletop: [30, 954], pro: [52, 966], stand_walnut: [53, 967], stand_stainless: [56, 968] }[stem] || [51, 966];
  const px = 1000 / (tray + 18.7);
  const target = (tray + 12.7) / 2 - 1.55;
  const size = 20 * px;
  const top = 500 - (tray + 7 - target) * Math.cos(Math.PI / 18) * px - size / 2;
  // 背の高いリッドも切れないよう、部品の上端から台の接地点までを見せる。
  const height = bottom - top;
  return [{ owned: id, ...HOME_SHISHA_TABLE, h, image: servingUrl(`served_${stem}`), held: servingUrl(`held_${stem}`),
    size: [width, 1000], crop: [0, top, width, height], ratio: width / height,
    head: [(width - size) / 2, top, size, size],
    parts: [mountedPart("bowl", "silicone_bowl"), mountedPart("hms", "lotos_hagal")] }];
}

// C.STATION の店内（bg_c_station_day / bg_c_station_night）には台を重ねない（#3818）。
// オーナー「ソファの上とか変なとこにシーシャの画像合成されてて違和感　これはなくしたい　基本的にシーシャの絵はマップ内に書き込んであるの以外入れない」。
// 下の一覧（ほかの店・大会会場）の重ねをやめるかどうかはオーナー判断待ちなので、今は変えない。
export const SCENE_PROPS = {
  // 隠れ家（#3282 B6）: 台を描いていない絵なので、中央の卓・中の卓・右の卓の天板へ重ねる。
  // x は台の中心、y は台の底（卓の天板の中ほど）、h は高さ。奥の卓ほど小さく、手前の卓ほど大きい。
  "bg_hideaway.png": [
    { file: "shisha_hideaway.png", x: 805, y: 398, h: 140, ratio: 708 / 1120 },
    { file: "shisha_hideaway.png", x: 925, y: 492, h: 152, ratio: 708 / 1120 },
    { file: "shisha_hideaway.png", x: 1165, y: 520, h: 172, ratio: 708 / 1120 },
  ],
  // 大会会場（#3282 B10・2026-11-13 に描き直した絵）: 4つの作業台の天板（y≈347）の中央へ重ねる。台の中心は x=274・509・765・1003。
  [`${TOURNAMENT_VENUE_BG[1]}.png`]: tournamentRigs([274, 509, 765, 1003].map(x => [x, 347, 124])),
  // 採用された各会場の天板に接地させ、奥の卓は遠近に合わせて小さくする（#3620）。
  [`${TOURNAMENT_VENUE_BG[2]}.png`]: tournamentRigs([[366, 357, 116], [556, 357, 116], [754, 358, 116], [949, 358, 116]]),
  [`${TOURNAMENT_VENUE_BG[3]}.png`]: tournamentRigs([[468, 391, 108], [691, 385, 91], [859, 381, 80], [995, 380, 71]]),
  [`${TOURNAMENT_VENUE_BG[4]}.png`]: tournamentRigs([[294, 383, 101], [484, 388, 111], [699, 397, 123], [958, 405, 136]]),
  [`${TOURNAMENT_VENUE_BG[5]}.png`]: tournamentRigs([[490, 381, 116], [793, 381, 116]]),
  "bg_fookah_showroom.png": [
    { file: "shisha_fookah.png", x: 300, y: 462, h: 230, ratio: 522 / 768 },
    { file: "shisha_fookah.png", x: 955, y: 468, h: 230, ratio: 522 / 768 },
  ],
  "bg_shop.png": [
    { file: "shisha_eden.png", x: 620, y: 348, h: 155, ratio: 522 / 768 },
    { file: "shisha_kemurikusa.png", x: 390, y: 378, h: 190, ratio: 454 / 768 },
    { file: "shisha_tonari.png", x: 180, y: 406, h: 220, ratio: 469 / 768 },
  ],
  // tonari とKEMURIYAの台は店内背景に描き込み済み（#3810）。
  "peppermint.png": [
    { file: "shisha_peppermint.png", x: 900, y: 471, h: 180, ratio: 512 / 768 },
    { file: "shisha_peppermint.png", x: 950, y: 623, h: 260, ratio: 512 / 768 },
  ],
};

const sceneFile = (url) => String(url || "").split(/[?#]/)[0].split("/").pop().replace(/\.webp$/, ".png");

// 路地裏シネマ（#4484・BGU13・BGU16・BGU18）: ドット絵の客席は、座席から正面のスクリーンを見る一人称の絵で、スクリーンを切り抜いて（何も映していない）ある。
// 上映は紙芝居: 台本の { type: "screen", scene: "<場面ID>" } の行で、その場面の絵（img/cinema/screens/<場面ID>.webp・横長のドット絵）を
// スクリーンへ映し、次の screen 行まで映したままにする。"off" で何も映さない（上映前・明かりが戻った後）。
// screen 行の無い会話（地図の予告・ほかの場面で映画館を背景に使う時）は、作品の代表の場面をゆっくり切り替えて流す。
// 作品は背景の名前で決まる（bg_rojiura_cinema＝サメ、_space＝宇宙、_monster＝怪獣、_detective＝探偵）。客席の絵は4つとも同じ。
// 従来の描き込み絵（ドット絵を切った時）は映画を描き込んだ一枚絵なので重ねない。
export const CINEMA_SCREEN = Object.freeze({ x: 412, y: 112, width: 456, height: 234 }); // 1280×720 の座標（客席の絵のスクリーンの内側。座席からの一人称の客席・2026-12-02）
/** 作品ごとの紙芝居の場面（台本の screen 行で使う ID）。先頭の3つは、screen 行の無い時に流す代表の場面。 */
export const CINEMA_FILMS = Object.freeze({
  shark: Object.freeze(["shark_boat", "shark_fly", "shark_lighthouse", "shark_watch", "shark_small", "shark_shadow"]),
  space: Object.freeze(["space_land", "space_radio", "space_takeoff", "space_explore", "space_storm"]),
  monster: Object.freeze(["monster_appear", "monster_tower", "monster_sea", "monster_bird", "monster_footprints", "monster_paperboat", "monster_lastprint"]),
  detective: Object.freeze(["det_shadow", "det_interrogation", "det_hat", "det_key", "det_door", "det_cat", "det_cat_desk"]),
  // 章ごとの新作（#4595・2026-12-02）。原画と依頼文は asset_sources/cinema-bgrade-films-20261202/
  kungfu: Object.freeze(["kungfu_alley", "kungfu_burst", "kungfu_lid"]),
  mascot: Object.freeze(["mascot_threat", "mascot_slip", "mascot_milk"]),
  sandshark: Object.freeze(["sandshark_dune", "sandshark_camel", "sandshark_cart"]),
  zombie: Object.freeze(["zombie_kick", "zombie_coins", "zombie_bow"]),
  hose: Object.freeze(["hose_pull", "hose_wrestle", "hose_receipt"]),
  onsen: Object.freeze(["onsen_fin", "onsen_soak", "onsen_cucumber"]),
  catfish: Object.freeze(["catfish_rise", "catfish_window", "catfish_bow"]),
  champ: Object.freeze(["champ_ring", "champ_clash", "champ_water"]),
});
export const CINEMA_SCENES = Object.freeze(Object.values(CINEMA_FILMS).flat());
const CINEMA_AUTO = 3; // screen 行の無い時に流す場面の数（各作品の先頭から）
const CINEMA_SCENE_SECONDS = 7; // 1場面を映す長さ
const CINEMA_FADE_SECONDS = 0.8; // 次の場面へ移る重なり
export function cinemaFilm(url) {
  if (!/\/backgrounds\/dot\//.test(String(url || ""))) return null;
  const match = /^bg_rojiura_cinema(?:_([a-z]+))?\.png$/.exec(sceneFile(url));
  if (!match) return null;
  const film = match[1] || "shark";
  return CINEMA_FILMS[film] ? film : null;
}
export const cinemaSceneUrl = (scene) => imgFileUrl(`cinema/screens/${scene}.webp`);
const cinemaScenes = (film) => CINEMA_FILMS[film].slice(0, CINEMA_AUTO).map(cinemaSceneUrl);

// 紙芝居の今の場面。null＝作品の代表の場面を流す、"off"＝何も映さない、場面ID＝その場面を映したまま
let screenScene = null;
/**
 * 台本の screen 行から呼ぶ（vn/engine.js）。今出ている映画館の背景（重ねた SVG）を、その場で映し替える。
 * 知らない場面ID は無視する（何も映さないより、今の場面を残す）。会話の始まりと終わりで null に戻す。
 */
export function setCinemaScreen(scene = null, { redraw = true } = {}) {
  const next = scene === "off" || scene === null || CINEMA_SCENES.includes(scene) ? scene : screenScene;
  if (next === screenScene) return;
  screenScene = next;
  // 会話の終わりは、次に映画館を描く時のために戻すだけ（今の画面の暗転中に絵を切り替えない）
  if (!redraw || !globalThis.document?.querySelectorAll) return;
  for (const group of document.querySelectorAll("svg.scene-art > g.cinema-screen")) {
    const svg = group.ownerSVGElement;
    const film = group.dataset.film;
    group.remove();
    appendCinemaScreen(svg, film);
  }
}

/**
 * スクリーンに映画の場面を重ねる。代表の場面は SVG のアニメーションで切り替える（縦画面が写す複製でも同じに動く）。
 * 紙芝居の場面（screenScene）は1枚を映したまま。動きを減らす設定では切り替え・明滅をしない。
 */
function appendCinemaScreen(svg, film) {
  const ns = svg.namespaceURI;
  const { x, y, width, height } = CINEMA_SCREEN;
  const make = (tag, attrs) => {
    const node = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    return node;
  };
  const still = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
  const fixed = screenScene && screenScene !== "off" ? screenScene : null;
  const group = make("g", { class: "cinema-screen", "data-film": film, "data-scene": screenScene || "auto" });
  svg.append(group);
  if (screenScene === "off") return; // 何も映さない（客席の絵の暗いスクリーンのまま）
  const scenes = fixed ? [cinemaSceneUrl(fixed)] : cinemaScenes(film);
  const total = scenes.length * CINEMA_SCENE_SECONDS;
  scenes.forEach((src, index) => {
    if (still && index > 0) return;
    const frame = make("image", { href: src, x, y, width, height, preserveAspectRatio: "xMidYMid slice" });
    // 1場面目はいつも下に敷いておき、2場面目以降をその上へ順にフェードで重ねる。最後の場面が消えると1場面目に戻る
    if (!still && index > 0) {
      const t = (s) => (s / total).toFixed(4);
      const start = index * CINEMA_SCENE_SECONDS;
      const last = index === scenes.length - 1;
      const times = last
        ? [0, t(start - CINEMA_FADE_SECONDS), t(start), t(total - CINEMA_FADE_SECONDS), 1]
        : [0, t(start - CINEMA_FADE_SECONDS), t(start), t(start + CINEMA_SCENE_SECONDS), t(start + CINEMA_SCENE_SECONDS + 0.01), 1];
      const values = last ? [0, 0, 1, 1, 0] : [0, 0, 1, 1, 0, 0];
      frame.setAttribute("opacity", "0");
      frame.append(make("animate", { attributeName: "opacity", dur: `${total}s`, repeatCount: "indefinite", keyTimes: times.join(";"), values: values.join(";") }));
    }
    // 紙芝居の1枚は、映り始めに少しだけ明るさが追いつく（映写機の光が乗る感じ）
    if (fixed && !still) frame.append(make("animate", { attributeName: "opacity", from: 0, to: 1, dur: "0.35s", fill: "freeze" }));
    group.append(frame);
  });
  // 映写機の光のゆらぎ（ごく薄い明滅）と、スクリーンの縁が少し暗い映り方
  const defs = make("defs", {});
  const edge = make("radialGradient", { id: "cinema-screen-edge", cx: "50%", cy: "50%", r: "72%" });
  edge.append(make("stop", { offset: "60%", "stop-color": "#000", "stop-opacity": 0 }), make("stop", { offset: "100%", "stop-color": "#000", "stop-opacity": 0.32 }));
  defs.append(edge);
  group.prepend(defs);
  group.append(make("rect", { x, y, width, height, fill: "url(#cinema-screen-edge)" }));
  if (!still) {
    const flicker = make("rect", { x, y, width, height, fill: "#fff8e8", opacity: 0 });
    flicker.append(make("animate", { attributeName: "opacity", dur: "1.3s", repeatCount: "indefinite", values: "0;0.045;0.01;0.03;0;0.02;0" }));
    group.append(flicker);
  }
}
// homeRigs:false は制作画面用。作業中は大会用の台だけを見せ、所持品の台を背景に置かない（#873）。
// 自室に置くのは、いちばん後に手に入れた1台だけ（全台横断。オーナー指示 2026-11-18）。
// state.owned の並びが入手順なので、最後尾に近い所持品ほど新しい。絵が目録に無い台は数えない。
function homeProps(available) {
  const owned = state?.owned || [];
  let best = null;
  for (const p of HOME_SCENE_PROPS) {
    if (!owned.includes(p.owned) || !available.has(p.file)) continue;
    if (!best || owned.lastIndexOf(p.owned) > owned.lastIndexOf(best.owned)) best = p;
  }
  return best ? [best] : [];
}
function propsFor(url, { homeRigs = true } = {}) {
  const available = new Set(DB.manifest.sceneProps || []);
  if (isHome(url)) return homeRigs ? homeProps(available) : [];
  if (isHomeShisha(url)) return homeRigs ? homeShishaProps(available) : [];
  return (SCENE_PROPS[sceneFile(url)] || []).filter((p) => available.has(p.file));
}
const propUrl = p => p.image || img(`ui/scene_props/${p.file}`);
const homeRigKey = props => props.flatMap(p => [p.owned, ...(p.parts || []).map(part => part.id)]).join(",");
export function sceneArtUrls(url, options) {
  if (!url) return [];
  const film = cinemaFilm(url);
  const images = propsFor(url, options).flatMap(p => p.parts
    ? [propUrl(p), p.held, ...p.parts.map(propUrl)] : [propUrl(p)]);
  return [...new Set([url, ...images, ...(film ? cinemaScenes(film) : [])])];
}

/** 背景と台を一枚としてcoverする。横長のマッププレビューも同じ切り取りになる。 */
export function renderSceneArt(host, url, { homeRigs = true } = {}) {
  host.querySelector(":scope > .scene-art")?.remove();
  delete host.dataset.sceneBg;
  delete host.dataset.homeScene;
  delete host.dataset.homeRigs;
  const props = propsFor(url, { homeRigs });
  // 制作画面の家背景は所持品が変わっても台を足さないので、再描画の対象にしない。
  if (isHomeScene(url) && homeRigs) {
    host.dataset.homeScene = url;
    host.dataset.homeRigs = homeRigKey(props);
  }
  host.style.backgroundImage = url ? `url("${url}")` : "none";
  // 絵の名前はいつも data-scene-bg にも書く。時間帯の色（css/look-neo.css）はこの名前で判定する。
  // inline の style を :has() で見ると、ページ内のどの style の書き換えでもページ全体の見た目を計算し直すことになり、
  // 針や炭が動くたびに毎フレーム重くなる（CRN・穴あけの重さ）。
  if (url) host.dataset.sceneBg = sceneFile(url);
  const film = cinemaFilm(url);
  if (!props.length && !film) return;
  const file = sceneFile(url);
  host.dataset.sceneBg = file;
  host.style.backgroundImage = "none";
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.classList.add("scene-art");
  svg.setAttribute("viewBox", "0 0 1280 720");
  svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
  svg.setAttribute("aria-hidden", "true");
  const picture = (src, x, y, width, height) => {
    const node = document.createElementNS(ns, "image");
    for (const [k, v] of Object.entries({ href: src, x, y, width, height })) node.setAttribute(k, String(v));
    svg.append(node);
    return node;
  };
  picture(url, 0, 0, 1280, 720);
  if (film) appendCinemaScreen(svg, film);
  // 自室の所持品の影は、平らな楕円だと「貼った」感じが強いので、中心が濃く縁へ消える放射グラデにする（#3418）
  if (props.some((p) => p.owned)) {
    const defs = document.createElementNS(ns, "defs");
    const grad = document.createElementNS(ns, "radialGradient");
    grad.setAttribute("id", "home-prop-shadow");
    for (const [offset, opacity] of [["0%", "0.34"], ["62%", "0.20"], ["100%", "0"]]) {
      const stop = document.createElementNS(ns, "stop");
      stop.setAttribute("offset", offset);
      stop.setAttribute("stop-color", "#1a0f08");
      stop.setAttribute("stop-opacity", opacity);
      grad.append(stop);
    }
    defs.append(grad);
    svg.append(defs);
  }
  for (const p of props) {
    const width = p.h * p.ratio;
    const shadow = document.createElementNS(ns, "ellipse");
    for (const [k, v] of Object.entries(p.owned
      ? { cx: p.x, cy: p.y + 1, rx: width * 0.46, ry: p.h * 0.032, fill: "url(#home-prop-shadow)" }
      : { cx: p.x, cy: p.y - 2, rx: width * 0.29, ry: p.h * 0.012, fill: "rgba(0,0,0,0.24)" })) shadow.setAttribute(k, String(v));
    svg.append(shadow);
    let node;
    if (p.crop) {
      node = document.createElementNS(ns, "svg");
      for (const [k, v] of Object.entries({ x: p.x - width / 2, y: p.y - p.h, width, height: p.h, viewBox: p.crop.join(" ") })) node.setAttribute(k, String(v));
      const art = picture(propUrl(p), 0, 0, ...p.size);
      node.append(art);
      if (p.held) art.dataset.held = p.held;
      for (const part of p.parts || []) {
        const layer = picture(part.image, ...p.head);
        layer.dataset.slot = part.slot;
        layer.dataset.equipment = part.id;
        if (part.finish) layer.style.filter = part.finish;
        node.append(layer);
      }
      if (p.owned) {
        node.dataset.homeRig = p.owned;
        // 自室の床置き台は右壁のそば。縦でも台が見える範囲を写す。
        if (isHome(url) && p.x > 850) svg.dataset.focusX = "80";
      }
      svg.append(node);
    } else node = picture(propUrl(p), p.x - width / 2, p.y - p.h, width, p.h);
    node.classList.add("scene-prop");
    if (/_night\.png$/.test(file)) node.style.filter = "brightness(0.74)";
    // 自室の所持品は、部屋の暖かい光に合わせて色を寄せる（無補正だと合成感が強い・#3418）
    if (p.owned && /^bg_home/.test(file)) {
      node.style.filter = file === HOME_SHISHA_BG || (p.owned === "stand_walnut" && /_night\.png$/.test(file)) ? "brightness(0.9) sepia(0.22) saturate(1.05)"
        : /_night\.png$/.test(file) ? "brightness(0.74) sepia(0.18)" : "sepia(0.25) saturate(0.95) brightness(1.02)";
    }
  }
  host.prepend(svg);
}

// LOAD/NEW GAMEはhud、卓上台の受取はnotice、くじは支払いのhudを発行する。
// 同期処理中の所持品更新が終わってから、接続中の家背景だけを再評価する。
// stateや所持品のスナップショットを保持せず、別セーブへ表示を持ち越さない。
let refreshQueued = false;
function refreshHomeArt() {
  if (!globalThis.document?.querySelectorAll) return;
  if (refreshQueued) return;
  refreshQueued = true;
  queueMicrotask(() => {
    refreshQueued = false;
    document.querySelectorAll("[data-home-scene]").forEach((host) => {
      const url = host.dataset.homeScene;
      const rigs = homeRigKey(propsFor(url));
      if (rigs !== host.dataset.homeRigs) renderSceneArt(host, url);
    });
  });
}
on("hud", refreshHomeArt);
on("notice", refreshHomeArt);

