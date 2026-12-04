// ドット絵の素材一覧（第1〜5章の背景・第1章の立ち絵）。画風はデバッグメニューで切り替えられる。
// 絵は remake/img/ に直接置く（manifest の自動生成とは別。再生成しても消えない）。
// 立ち絵は新版と同じ 896×1200 の枠・同じ人物の高さ／足元／中心で描いたので、
// 配置（h・b・ax）と拡大率は新版（portraitVariants.new・spriteScaleVariants.new）をそのまま使う。
// 身長をそろえる作業で新版の数値が変わっても、ドット絵も同じ数値に従う。
import { characterArtStem } from "./portrait-resolver.js";

// 入切の状態は data.js の setDotArtSource が持つ（ここは絵の一覧と差し替えだけ）。

// 第1章で立ち絵が出る人物（人物 id）。表情は通常だけ描いた
export const DOT_PORTRAITS = Object.freeze(Object.fromEntries([
  "hajime", "minto", "rio", "tsumugi", "naru", "sumi", "adam", "ageha", "pakki",
  "dr_charcoal", "hiyori", "sensu", "salaryman", "uezono",
].map(id => [id, Object.freeze(["normal"])])));

// 背景（時間帯の差分ごと）。章ごとに足していく
const DOT_BACKGROUNDS_CH1 = [
  "peppermint", "bg_fookah_showroom", "bg_cafe_day", "bg_cafe_night", "bg_kannon_day",
  "bg_tonari_inside_day", "bg_tonari_inside_night", "bg_choizap_day", "bg_choizap_night",
  "kemurikusa", "bg_shop", "bg_street_day", "bg_street_night", "bg_eden_shop",
  "bg_c_station_day", "bg_c_station_night", "bg_c_station_lobby", "bg_home_day", "bg_home_night", "bg_home_shisha_night",
  "bg_tournament_stage",
];
// 第2章の東京まわり。bg_axe_lane* は斧投げのミニゲームの当たり位置が絵の構図に紐づくため含めない
const DOT_BACKGROUNDS_CH2 = [
  "bg_axe_lounge_night", "bg_ch2_ageha_closed_night", "bg_ch2_venue_bench_night", "bg_kannon_night", "bg_kemurikusa_outside_night", "bg_ramen_counter_night",
  "bg_rojiura_cinema", "bg_rojiura_cinema_detective", "bg_rojiura_cinema_monster", "bg_rojiura_cinema_space", "bg_smoke_lab", "bg_smoke_lab_duel_day",
  "bg_station_walk_night", "bg_tokyo_benten_day", "bg_tokyo_benten_night", "bg_tokyo_park_day", "bg_tokyo_park_night", "bg_toosu_park_day", "bg_tournament_tokyo_day", "bg_tournament_yuzugaya_dusk",
];
// 第3章（東京駅・ホテル・各店・クラブ）
const DOT_BACKGROUNDS_CH3 = [
  "bg_ch3_hotel_night", "bg_ch3_saku_video", "bg_ch3_train_arrival", "bg_tokyo_station_day", "bg_tokyo_station_night", "bg_ageha_cafe_day",
  "bg_ageha_room_night", "bg_ageha_shop", "bg_mukai_shop", "bg_mukai_shop_day", "bg_mukai_attic", "bg_mukai_backdoor_day",
  "bg_mukai_backdoor_night", "bg_steve_shop", "bg_steve_shop_day", "bg_volk_shop", "bg_volk_shop_day", "bg_yohaku_shop",
  "bg_yohaku_shop_day", "bg_longlong_shop", "bg_ryuji_shop", "bg_hideaway", "bg_club_seam", "bg_club_seam_entrance",
  "bg_dj_red_room", "bg_fookah_tokyo",
];
// 第4章（ドバイ）
const DOT_BACKGROUNDS_CH4 = [
  "bg_dubai_airport_day", "bg_dubai_alley_cafe_night", "bg_dubai_cafe_day", "bg_dubai_cafe_salim_day",
  "bg_dubai_camel_track_morning", "bg_dubai_dunes_day", "bg_dubai_dunes_dusk", "bg_dubai_festa",
  "bg_dubai_grand_smoke_stage", "bg_dubai_inn_day", "bg_dubai_inn_night", "bg_dubai_sheikh_residence",
  "bg_dubai_souq_day", "bg_dubai_street_night", "bg_fookah_dubai", "bg_tournament_dubai_dusk",
];
// 第5章（栞の部屋・シシャーク・開店の寄り）
const DOT_BACKGROUNDS_CH5 = [
  "bg_shiori_room_day", "bg_shiori_room_night", "bg_shishark",
  "bg_shishark_preparing_night", "bg_tonari_opening_coal", "bg_tonari_customer_hands",
];
export const DOT_BACKGROUNDS = new Set([...DOT_BACKGROUNDS_CH1, ...DOT_BACKGROUNDS_CH2, ...DOT_BACKGROUNDS_CH3, ...DOT_BACKGROUNDS_CH4, ...DOT_BACKGROUNDS_CH5].map(name => `${name}.png`));

/**
 * 解決済みの立ち絵（resolvePortrait の結果）をドット絵へ差し替える。
 * ドット絵の無い人物・衣装（水着・お姉さんの姿など）は元のまま。表情はドット絵の通常絵に寄せる。
 * 新版の計測値が無い人物も元のまま（配置を新版の数値に頼るため）
 */
export function applyDotPortrait(manifest, resolved) {
  if (!resolved) return resolved;
  const faces = DOT_PORTRAITS[resolved.folder];
  if (!faces || String(resolved.face).includes("_")) return resolved;
  const metrics = manifest?.portraitVariants?.new?.[resolved.folder];
  if (!metrics) return resolved;
  const face = faces.includes(resolved.face) ? resolved.face : "normal";
  const art = characterArtStem(resolved.folder);
  return { ...resolved, face, style: "new", dot: true,
    rel: `sprites/character_variants/dot/${art}/chr_${art}_${face}.webp`,
    h: metrics.h || 0.85, b: metrics.b ?? 0.02, ax: metrics.ax ?? 0.5,
    aspect: metrics.aspect || 0.75, topOverhang: metrics.topOverhang || 0 };
}

/** 背景のファイル名（"bg_x_day.png"）→ ドット絵の相対パス。無ければ null（現行の絵のまま） */
export function dotBackgroundRel(name) {
  if (!name) return null;
  const plain = String(name).replace(/_overcast(_(?:day|night))\.png$/, "$1.png");
  return DOT_BACKGROUNDS.has(plain) ? `backgrounds/dot/${plain.replace(/\.png$/, ".webp")}` : null;
}

/**
 * 縦画面で、16:9 の背景のどこを縦に切り抜いて見せるか（横の位置 0〜100%。CSS の background-position と同じ意味。#4484・BGU15）。
 * 縦画面の上の絵は横幅の約35%しか見えない。元の16:9の絵を参考に全面で描き直したドット背景のうち、
 * 中央（50）では場所の特徴が偏る絵だけを書く。書いていない絵・ドット絵を切った時の絵は中央のまま。
 * MELTY PUFF は、左に豹柄のソファとクマ、右にプリクラが並ぶ所（立ち絵が真ん中に立っても両側が見える）。
 */
export const DOT_VERTICAL_FOCUS = Object.freeze({
  "bg_ageha_shop.png": 36,
});
/** 背景の URL（img/backgrounds/dot/…）→ 縦画面の切り抜きの横位置。決めていない絵は null（呼び出し側の既定＝中央） */
export function dotVerticalFocus(url) {
  const match = /\/backgrounds\/dot\/([^/?#]+)\.webp(?:[?#]|$)/.exec(String(url || ""));
  return match ? DOT_VERTICAL_FOCUS[`${match[1]}.png`] ?? null : null;
}
