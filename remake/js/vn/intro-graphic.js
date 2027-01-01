import { characterArtStem } from "../core/portrait-resolver.js";
// 登場カットインのグラフィック絵柄（2026-10-31 オーナー試作）。
// 目を髪で隠した平面ポスター調の人物絵と、それに合わせて描き直した背景。
// 設定「登場カットインの絵柄」で旧（立ち絵）へいつでも戻せる。素材と指示文: asset_sources/character-intros/graphic-20261031/
// 絵の差し替え: python3 tools/intro_graphic_import.py <id> <原画.png> [--background]（手順は同フォルダの README）
const ROOT = "img/ui/character_intros/graphic/";
// 初登場と水煙VSの開幕で共用。カードや大会入場は従来の構図を保つ。
export const DOCTOR_INTRO = `${ROOT}dr_kemuri-silver.webp`;
// 登場ポスターと対戦の両方で同じ人物の紋を使う。席順や章には依存しない。
const CRESTS = new Set([
  "hajime", "naru", "adam", "minto", "sumi", "ageha", "kumicho", "kuraudo", "ayatori", "steve", "volk",
  "master_hookah", "sheikh", "shisha_9000", "da_silva", "emil", "noor", "dr_charcoal", "mukai_master",
  "hiyori", "maki", "mashiro", "meguru", "oneesan", "pakki", "rio", "sai", "salaryman", "samechan",
  "sensu", "tsumugi", "uezono", "yoru",
]);
export function characterCrest(id) {
  return CRESTS.has(id) ? `img/ui/character_intros/crests/${id}.svg` : null;
}

const PORTRAITS = new Set([
  "adam", "ageha", "dr_kemuri", "hajime", "hiyori", "kumicho", "saku", "maezono", "maki", "mashiro", "minto", "sui",
  "naru", "oneesan", "pakki", "rei", "rio", "sai", "samechan", "salaryman", "shisha_9000", "steve", "sumi", "tsumugi", "volk", "yoru",
  "master_hookah", "sheikh", "da_silva", "emil", "mukai_master", "noor", "meguru",
]);
// 背景も新しい絵柄に合わせて描き直した（2026-10-31 全24人）。無い人物は旧背景を使う
const BACKGROUNDS = new Set([...PORTRAITS]);
// 正方形の原画を左半分に置く。原画の上端を画面の上端にそろえ、上に隙間を作らない
export const GRAPHIC_FRAME = { width: 720, left: -88, top: 0 };

// 人物ごとの置き方。原画ごとに寄り・引きが違うので、頭の大きさがそろうよう tools/intro_graphic_frames.py が計算する。
// 測った頭の位置は asset_sources/character-intros/graphic-20261031/heads.json。fade=下を薄くする%、right=これより右を薄く消す%。
// FRAMES:BEGIN tools/intro_graphic_frames.py が heads.json から書き出す（手で直さない）
const FRAME_OVERRIDES = {
  adam: {width: 808, left: -110, top: 4, right: 92.9, vertical: {width: 70.31, left: -15.86, top: 1.49}},
  ageha: {width: 691, left: -94, top: -11, fade: 14, vertical: {width: 60.14, left: -11.98, top: 0.17}},
  da_silva: {width: 900, left: -185, top: -5, right: 91.6, vertical: {width: 86.08, left: -23.79, top: -0.66}},
  dr_kemuri: {width: 785, left: -100, top: -105, fade: 14, right: 94.3, vertical: {width: 58.0, left: -9.5, top: 0.2}},
  emil: {width: 1024, left: -170, top: 11, right: 79.1, vertical: {width: 98.66, left: -32.24, top: -0.57}},
  hajime: {width: 716, left: -135, top: -36, fade: 14, vertical: {width: 62.0, left: -11.32, top: 0.4}},
  hiyori: {width: 686, left: 0, top: -6, fade: 14, right: 93.3, vertical: {width: 58.05, left: -6.58, top: 1.1}},
  kumicho: {width: 708, left: -86, top: 0, fade: 14, vertical: {width: 61.63, left: -11.31, top: 1.61}},
  maezono: {width: 765, left: -102, top: -10, right: 97.1, vertical: {width: 66.56, left: -12.74, top: 0.24}},
  maki: {width: 940, left: -217, top: -7, right: 91.1, vertical: {width: 81.84, left: -22.7, top: 0.52}},
  mashiro: {width: 831, left: -135, top: 0, right: 93.2, vertical: {width: 72.35, left: -15.54, top: 1.46}},
  master_hookah: {width: 856, left: -154, top: -30, right: 92.8, vertical: {width: 74.51, left: -17.24, top: -1.49}},
  meguru: {width: 751, left: -85, top: -19, right: 96.6, vertical: {width: 65.34, left: -11.26, top: -0.23}},
  minto: {width: 697, left: -91, top: -17, fade: 14, vertical: {width: 55.59, left: -7.43, top: 1.32}},
  mukai_master: {width: 1024, left: -200, top: -108, right: 82.0, vertical: {width: 78.35, left: -21.44, top: -8.28}},
  naru: {width: 831, left: -109, top: 0, right: 90.1, vertical: {width: 88.0, left: -22.61, top: -0.0}},
  noor: {width: 688, left: -48, top: -5, fade: 14, vertical: {width: 62.5, left: -10.77, top: 0.56}},
  oneesan: {width: 843, left: -127, top: 4, right: 91.0, vertical: {width: 73.41, left: -14.91, top: 1.44}},
  rei: {width: 1220, left: -310, top: 2, right: 77.9, vertical: {width: 106.21, left: -35.68, top: 0.08}},
  rio: {width: 808, left: -136, top: -4, right: 96.1, vertical: {width: 70.31, left: -15.65, top: 0.8}},
  sai: {width: 819, left: -142, top: 4, right: 95.4, vertical: {width: 71.31, left: -16.16, top: 1.47}},
  saku: {width: 687, left: -105, top: -7, fade: 14, vertical: {width: 56.09, left: -10.96, top: 1.86}},
  salaryman: {width: 790, left: -100, top: -2, right: 93.7, vertical: {width: 68.76, left: -12.53, top: 0.97}},
  samechan: {width: 765, left: -126, top: -51, fade: 14, vertical: {width: 64.28, left: -13.64, top: 0.41}},
  sheikh: {width: 1738, left: -547, top: -191, right: 68.3, vertical: {width: 124.77, left: -42.4, top: -13.66}},
  shisha_9000: {width: 711, left: -120, top: -31, fade: 14, vertical: {width: 61.94, left: -15.64, top: 0.48}},
  steve: {width: 989, left: -273, top: -13, right: 92.3, vertical: {width: 86.07, left: -27.57, top: -0.01}},
  sui: {width: 836, left: -137, top: 0, right: 92.9, vertical: {width: 72.77, left: -15.75, top: 1.31}},
  sumi: {width: 808, left: -111, top: -16, right: 92.9, vertical: {width: 80.0, left: -19.56, top: -0.5}},
  tsumugi: {width: 691, left: -86, top: 0, fade: 14, vertical: {width: 53.2, left: -7.52, top: 2.41}},
  volk: {width: 937, left: -286, top: 0, right: 98.8, vertical: {width: 81.57, left: -27.18, top: 1.08}},
  yoru: {width: 799, left: -148, top: 3, right: 98.7, vertical: {width: 69.53, left: -16.76, top: 0.12}},
};
// FRAMES:END

// 一対一の顔合わせと水煙VSで、顔の大きさをそろえる実測値。原画の幅を100とした [頭の中心X, 中心Y, 頭頂〜顎の高さ]。
// 帽子・髪飾り・ひげと、ふくらんだ髪は高さに含めない。縦長のみんとも Y は幅基準で測る。
// 登場ポスター側の「手・衣装まで入れる」ための倍率や下端の補正はここには掛けない。
const HEADS = {
  hajime: [56, 26, 42], naru: [47, 19, 30], adam: [49, 20.8, 30.5], minto: [51.5, 31.5, 41.5],
  ageha: [52, 26.8, 35.5], kumicho: [51, 23, 39], kuraudo: [52, 14.5, 23],
  ayatori: [50, 24.5, 35], steve: [54, 17.5, 24], volk: [56.5, 17.8, 26.5],
  master_hookah: [50, 23.8, 30.5], sheikh: [49, 22.8, 22.5], shisha_9000: [54, 26, 41.5],
};
export const headOf = id => HEADS[id] || [50, 25, 40];

/** 頭の大きさをそろえた配置があるか（テスト用） */
export const hasScaledFrame = (id) => Object.hasOwn(FRAME_OVERRIDES, characterArtStem(id));

/** 新しい絵柄で出す素材。旧絵柄の設定か、素材の無い人物は null */
export function graphicIntro(id, style, debut = false) {
  id = characterArtStem(id); // Graphic frames and filenames are indexed by the art, not the save ID.
  if (style === "classic" || !PORTRAITS.has(id)) return null;
  // 縦用のみんとは髪先を補った絵。同じ URL を会話中に先読みしてからカットインで使う。
  const portrait = style === "vertical-poster" && id === "minto" ? "minto-vertical" : id;
  return {
    portrait: debut && id === "dr_kemuri" ? DOCTOR_INTRO : `${ROOT}${portrait}.webp`,
    background: BACKGROUNDS.has(id) ? `${ROOT}bg_${id}.webp` : null,
    frame: { ...GRAPHIC_FRAME, ...FRAME_OVERRIDES[id] },
  };
}

