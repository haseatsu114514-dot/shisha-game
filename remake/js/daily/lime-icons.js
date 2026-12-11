// LIME のカスタムアイコン（オーナー採用済みの設定アイコン）。
// 顔ドット絵より優先し、仕事用・私用は別のアカウントとして扱う。
// 読込に失敗した場合は呼び出し側が顔アイコン／頭文字へ段階的に戻す。
// 素材: asset_sources/lime-icons-1081-i01（PR #1175 の候補から採用: アダム=B案／みんと=B案／つむぎ=A案）
//       asset_sources/lime-icons-picker-20261030（Issue #1768 の選別で決定した15人分。1人1枚）
//       asset_sources/picker-refill-20261030（ヴォルク。補充分から採用、256pxに縮小）
//       asset_sources/lime-icons-20261111（Issue #3420、2026-11-12 オーナー採用の6人）
//       asset_sources/lime-icons-20261211（なる・あげは・みんと・ひよりの比較候補）
//       asset_sources/lime-icons-20261211/contacts（そのほかの連絡先とみんとの私用）
import { img } from "../core/data.js";

const CUSTOM_LIME_ICONS = {
  noor: "noor-sandboard.png",
  ayatori: "ayatori-selfie.png",
  steve: "steve-a.png",
  master_hookah: "master-hookah-seal.png",
  da_silva: "da_silva-a.png",
  mukai_master: "mukai_master-b.png",

  adam: "adam-double-apple.png",
  minto: "minto-selfie.png",
  minto_private: "minto-private-lime.png",
  tsumugi: "tsumugi-a.png",
  ageha: "ageha-purikura.png",
  dr_charcoal: "charcoal-tournament.png",
  hiyori: "hiyori-profile.png",
  kumicho: "kanzaki-sakazuki.png",
  mashiro: "mashiro-b.png",
  naru: "naru-baking.png",
  pakki: "pakki-a.png",
  kuraudo: "kuraudo-guitar.png",
  rio: "rio-a.png",
  samechan: "samechan-koro.png",
  sumi: "sumi-b.png",
  volk: "volk-winter.png",
};

/** 採用済みカスタムアイコンの URL。未採用の相手は null */
export function customLimeIconUrl(id) {
  const file = CUSTOM_LIME_ICONS[id];
  return file ? img(`ui/lime/${file}`) : null;
}
