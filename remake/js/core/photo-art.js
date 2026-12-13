// 写真風背景の素材一覧（第1章の試作）。画風はデバッグメニューで切り替えられる（既定は実写）。
// 実写（photo/）と、実写にアニメ調の色味を寄せた版（photo2/）の2セットを持つ。
// 「実写＋ぼかし」は実写版の絵をそのまま使い、ぼかしは CSS（body.photo-bg-blur）側で掛ける。
// 店内背景は写真風に差し替えず、常に通常の絵を使う（オーナー決定 2026-12-13）。
// 入切の状態は data.js の setPhotoArtSource が持つ（ここは絵の一覧と差し替えだけ）。

// photo/ に実在する背景（ファイル名の stem）
const PHOTO_FILES = [
  "bg_axe_lounge_night", "bg_c_station_day", "bg_c_station_night", "bg_cafe_day", "bg_cafe_night",
  "bg_choizap_day", "bg_choizap_night", "bg_eden_shop", "bg_fookah_showroom", "bg_home_day",
  "bg_home_night", "bg_kannon_day", "bg_shishark", "bg_shop", "bg_street_day", "bg_street_night",
  "bg_tonari_customer_hands", "bg_tonari_inside_day", "bg_tonari_inside_night", "bg_tonari_opening_coal",
  "peppermint",
];
// photo2/ には peppermint の版が無い（アニメ色調では未作成）。アニメ色調の時は通常の絵へ戻る。
const PHOTO2_FILES = PHOTO_FILES.filter(name => name !== "peppermint");

// 店内背景（ファイル名の stem）。写真風の差し替え対象から外し、どのモードでも通常の絵を使う。
// 手元・炭の寄りも bgUrl 経由の場面背景として使うため店内に含める。
// 素材自体は photo/・photo2/ に残し、参照だけを止める。
const SHOP_FILES = [
  "bg_shop", "bg_tonari_inside_day", "bg_tonari_inside_night", "bg_eden_shop", "peppermint",
  "bg_shishark", "bg_fookah_showroom", "bg_tonari_customer_hands", "bg_tonari_opening_coal",
  // カフェ・観音堂も店内・施設の通常背景として扱い、写真風に差し替えない（2026-12-13 r5 採用に合わせて追加）。
  "bg_cafe_day", "bg_cafe_night", "bg_kannon_day",
];

const PHOTO_BACKGROUNDS = new Set(PHOTO_FILES.filter(name => !SHOP_FILES.includes(name)).map(name => `${name}.png`));
const PHOTO2_BACKGROUNDS = new Set(PHOTO2_FILES.filter(name => !SHOP_FILES.includes(name)).map(name => `${name}.png`));

/**
 * 背景のファイル名（"bg_x_day.png"）とモード → 写真風背景の相対パス。無ければ null（現行の絵のまま）。
 * mode: "photo"／"blur" は実写（backgrounds/photo/）、"anime" は実写＋アニメ調の色味（backgrounds/photo2/）。
 * 店内背景（SHOP_FILES）はどのモードでも差し替えず、常に null を返す。
 */
export function photoBackgroundRel(name, mode) {
  if (!name || !mode || mode === "off") return null;
  const plain = String(name).replace(/_overcast(_(?:day|night))\.png$/, "$1.png");
  if (mode === "anime") return PHOTO2_BACKGROUNDS.has(plain) ? `backgrounds/photo2/${plain.replace(/\.png$/, ".webp")}` : null;
  if (mode === "photo" || mode === "blur") return PHOTO_BACKGROUNDS.has(plain) ? `backgrounds/photo/${plain.replace(/\.png$/, ".webp")}` : null;
  return null;
}

/** 写真風背景のモードを body のぼかしクラスへ反映する（main.js の起動時とデバッグメニューの変更時に呼ぶ） */
export function applyPhotoBgBlur(mode) {
  document.body.classList.toggle("photo-bg-blur", mode === "blur");
}
