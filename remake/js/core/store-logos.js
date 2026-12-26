// 採用済みの店ロゴ。元PNGの採用部分だけを表示し、文字・配色・透明度を保持する。
import { el } from "./util.js";
import { CH2_SENTO_NAME } from "./city-locations.js";

const BASE_LOGOS = {
  tonari: { name: "tonari", file: "tonari", ext: "webp", sheet: [2172, 724], frame: [812, 15, 551, 684] },
  // 改名時の正本（brand/logos/kemuriya-logo.png）から、採用看板を1枚の配信用WebPにしたもの。
  naru: { name: "KEMURIYA", file: "kemuriya", ext: "webp", sheet: [1485, 499], frame: [0, 0, 1485, 499] },
  adam: { name: "EDEN", file: "eden", ext: "webp", sheet: [1960, 802], frame: [36, 53, 605, 719] },
  minto: { name: "PEPPERMINT", file: "peppermint", ext: "webp", sheet: [2172, 724], frame: [772, 242, 640, 231] },
  shop: { name: "Dr.fookah", file: "dr-fookah", ext: "webp", sheet: [2048, 768], frame: [1337, 281, 662, 260] },
  c_station: { name: "C.STATION", file: "c-station", ext: "webp", sheet: [2048, 768], frame: [1533, 157, 481, 440] },
  // 正本（brand/logos/sakutto-gym-logo.png）から、旧名案が残る候補シートを介さずに表示する。
  choizap: { name: "サクッとジム", file: "sakutto-gym", ext: "webp", sheet: [1520, 266], frame: [0, 0, 1520, 266] },
  ch2_ageha: { name: "MELTY PUFF", file: "melty-puff", ext: "webp", sheet: [640, 427], frame: [0, 0, 640, 427] },
  ch2_kumicho: { name: "侠煙堂", file: "kanzaki", ext: "webp", sheet: [489, 432], frame: [0, 0, 489, 432] },
  ch2_rei: { name: "貴方ノ為ノ此ノ煙。", file: "zero", ext: "webp", sheet: [768, 512], frame: [0, 0, 768, 512] },
};

export const STORE_LOGOS = Object.freeze({ ...BASE_LOGOS,
  ch2_shop: { ...BASE_LOGOS.shop, name: "Dr.fookah 柚ヶ谷店" },
  ch2_c_station: { ...BASE_LOGOS.c_station, name: "C.STATION 柚ヶ谷店" },
  ch2_aquarium: { name: "都市型水族館", file: "ch2-aquarium", ext: "webp", sheet: [640, 316], frame: [0, 0, 640, 316] },
  ch2_sento: { name: CH2_SENTO_NAME, file: "ch2-sento-noren", ext: "webp", sheet: [512, 376], frame: [0, 0, 512, 376] },
  axe_bar: { name: "斧投げBar", file: "axe-bar-map-enamel", ext: "webp", sheet: [469, 512], frame: [0, 0, 469, 512] },
  rojiura_cinema: { name: "路地裏シネマ", file: "rojiura-cinema", ext: "webp", sheet: [512, 390], frame: [0, 0, 512, 390] },
  kumogama: { name: "雲窯 東京工房", file: "kumogama", ext: "webp", sheet: [512, 429], frame: [0, 0, 512, 429] },
  dubai_camel_race: { name: "ラクダレース場", file: "dubai-camel-race", ext: "webp", sheet: [512, 461], frame: [0, 0, 512, 461] },
  trpg_bar: { name: "ボドゲカフェ", file: "trpg-bar", ext: "webp", sheet: [555, 432], frame: [0, 0, 555, 432] },
  ch4_festa: { name: "FESTA", file: "ch4-festa", ext: "webp", sheet: [768, 512], frame: [0, 0, 768, 512], pinFrame: [103, 61, 566, 390] },
  ch4_dubai_longlong: { name: "龍々水煙館", file: "ch4-longlong", ext: "webp", sheet: [554, 423], frame: [0, 0, 554, 423] },
  // 2026-11-07 オーナー採用（SLG01〜SLG03: 1-B、2-C、3-A）。外形に合わせた表示窓で小さな地図ピンにも収める。
  shishark: { name: "SHISHARK", file: "shishark", ext: "webp", sheet: [768, 512], frame: [60, 9, 648, 497] },
  ch4_dubai_cafe: {
    name: "カフェ・ランタン", file: "ch4-dubai-center-cafe", ext: "webp", sheet: [768, 512], frame: [157, 22, 452, 468],
    pinArt: { name: "カフェ・ランタン", file: "ch4-dubai-center-cafe-map", ext: "webp", sheet: [512, 271] },
  },
  ch4_dubai_alley: { name: "路地裏のカフェ", file: "ch4-dubai-alley-cafe", ext: "webp", sheet: [768, 512], frame: [78, 17, 595, 482] },
  ch4_dubai_oasis: { name: "カフェ・オアシス", file: "ch4-dubai-cafe-oasis", ext: "webp", sheet: [640, 417], frame: [0, 0, 640, 417] },
  // 第3章・東京（#2034）。キーは ch3-map-model.js の地点 id に ch3_ を付けたもの。
  ch3_enmaku: { name: "煙幕", file: "ch3-enmaku", ext: "webp", sheet: [640, 326], frame: [0, 0, 640, 326] },
  ch3_steve: { name: "Smoke & Glory", file: "ch3-smoke-and-glory", ext: "webp", sheet: [768, 512], frame: [0, 0, 768, 512], pinFrame: [1, 32, 766, 447] },
  ch3_volk: {
    name: "Железный Дым（鉄の煙）", pinName: "鉄の煙", backdrop: "light",
    file: "ch3-iron-smoke", ext: "webp", sheet: [640, 266], frame: [0, 0, 640, 266],
  },
  ch3_mukai: {
    name: "mukai", file: "ch3-mukai", ext: "webp", sheet: [640, 358], frame: [0, 0, 640, 358],
    pinArt: { name: "mukai", file: "mukai-sister-map", ext: "webp", sheet: [551, 684] },
  },
  // 博士の研究所＝SMOKE LAB（第5章の最後の勝負の場所）。9000の登場演出と同じ紋章を、暗い看板に光らせる。
  ch5_lab: {
    name: "SMOKE LAB", file: "doctor-lab", ext: "svg", sheet: [640, 480], frame: [0, 0, 640, 480], backdrop: "dark",
    pinArt: { name: "SMOKE LAB", file: "doctor-lab-map", ext: "svg", sheet: [540, 340] },
  },
  ch3_club: { name: "SEAM", file: "ch3-seam", ext: "webp", sheet: [768, 512], frame: [20, 191, 728, 130], backdrop: "dark" }, // クラブSEAM（DJS15・#2199）。横長の文字ロゴなので外枠を文字の周りに詰める。白い文字なので暗い札に載せる
});

// 日常の地図で章ごとに id を分けた行き先（第3章・第5章の東京、第4章のドバイ）を、同じ店の採用ロゴへつなぐ。
// 章が変わっても店の表示を揃える。
const LOGO_ALIASES = Object.freeze({
  ch3_tokyo_mukai: "ch3_mukai", ch3_tokyo_enmaku: "ch3_enmaku", ch3_tokyo_steve: "ch3_steve",
  ch3_tokyo_volk: "ch3_volk", ch3_tokyo_club: "ch3_club", ch3_tokyo_shop: "shop",
  ch5_tokyo_mukai: "ch3_mukai", ch5_tokyo_steve: "ch3_steve", ch5_tokyo_volk: "ch3_volk", ch5_tokyo_saku: "ch3_enmaku", ch5_tokyo_shop: "shop",
  ch5_tokyo_club: "ch3_club", // 第5章の東京の夜のクラブSEAM（第3章と同じ店）
  ch3_tokyo_gym: "choizap", ch5_tokyo_gym: "choizap",
  ch3_tokyo_kumogama: "kumogama", ch5_tokyo_kumogama: "kumogama",
  ch4_dubai_festa: "ch4_festa", ch4_dubai_shop: "shop",
  ch5_dubai_shop: "shop", // 第5章のドバイの Dr.fookah ドバイ店（SLG04）
  // カフェ・ランタン・路地裏のカフェ（SLG02・SLG03）: 第4章の旧「自由行動」カードと第5章の再訪も同じ絵
  ch4_center_cafe: "ch4_dubai_cafe", ch5_dubai_cafe: "ch4_dubai_cafe",
  ch4_alley_cafe: "ch4_dubai_alley", ch5_dubai_alley: "ch4_dubai_alley",
  ch4_dubai_tour_desk: "ch4_dubai_oasis", ch5_dubai_noor_desk: "ch4_dubai_oasis",
});
const logoKey = (id) => Object.hasOwn(LOGO_ALIASES, id) ? LOGO_ALIASES[id] : id;

export const hasStoreLogo = (id) => Object.hasOwn(STORE_LOGOS, logoKey(id));
const logoImageUrl = ({ file, ext = "png" }) => new URL(`../../../assets/ui/store_logos/${file}.${ext}`, import.meta.url).href;
export const storeLogoUrl = (id) => hasStoreLogo(id)
  ? logoImageUrl(STORE_LOGOS[logoKey(id)]) : null;
// 縦の地図の看板は画面で最大 78×66px。元の絵（1枚 30〜400KB）の代わりに、看板に出る所だけを切り出して縮めた絵を使う（#6012）。
// 絵は remake/tools/build_map_signs.py が作る。元の絵や frame を変えたら作り直す。置く寸法は、切り出す前の絵の frame で決める。
const mapSignArt = (logo) => logo.pinArt
  || { name: logo.pinName || logo.name, file: `map/${logo.file}`, ext: "webp", sheet: (logo.pinFrame || logo.frame).slice(2) };
/** 縦の地図の看板に使う絵（看板専用の絵があればそちら）。 */
export const storeLogoPinUrl = (id) => hasStoreLogo(id) ? logoImageUrl(mapSignArt(STORE_LOGOS[logoKey(id)])) : null;
export const allStoreLogoUrls = () => Object.values(STORE_LOGOS).flatMap(logo =>
  logo.pinArt ? [logoImageUrl(logo), logoImageUrl(logo.pinArt)] : [logoImageUrl(logo)]);

/** 店舗ごとに異なる縦横比を保ち、指定された枠へ収める。縦地図の小さな看板では、透明な外周を詰めた範囲を使う。 */
export function storeLogo(id, { width = 104, height = 60, mapPin = false } = {}) {
  if (!hasStoreLogo(id)) return null;
  const logo = STORE_LOGOS[logoKey(id)];
  const art = mapPin ? mapSignArt(logo) : logo;
  const [x, y, w, h] = mapPin ? [0, 0, ...art.sheet] : logo.frame;
  const scale = Math.min(width / w, height / h);
  const selector = logo.backdrop ? `span.store-logo.on-${logo.backdrop}` : "span.store-logo";
  const node = el(selector, {
    role: "img", "aria-label": `${art.name}のロゴ`, dataset: { storeLogo: id },
    style: { width: `${w * scale}px`, height: `${h * scale}px` },
  });
  // 縦の地図では、画面を拡縮しても最初の看板をそのまま使う。
  if (mapPin) node.fitMapLogo = (boxWidth, boxHeight) => {
    width = boxWidth;
    height = boxHeight;
    const fit = Math.min(width / w, height / h);
    const missing = node.classList.contains("missing");
    node.style.width = `${missing ? width : w * fit}px`;
    node.style.height = `${missing ? height : h * fit}px`;
  };
  const img = el("img", {
    src: logoImageUrl(art), alt: "", decoding: "async", draggable: false,
    style: { width: `${art.sheet[0] / w * 100}%`, height: `${art.sheet[1] / h * 100}%`, left: `${-x / w * 100}%`, top: `${-y / h * 100}%` },
    onerror: () => {
      // 店名は画像の切り抜き比率ではなく、呼び出し元が用意した枠へ収める。
      node.style.width = `${width}px`; node.style.height = `${height}px`;
      node.classList.add("missing"); node.replaceChildren(el("span", { text: art.name }));
    },
  });
  node.append(img);
  return node;
}
