// 本編の作業台は全章共通。比較プレビューと第1章の審査方式は既存の設定を読む。
export const GAME_CRAFT_VERSION = "sakurai";
export const CRAFT_VERSIONS = Object.freeze([
  { id: "renewal", label: "リニューアル" },
  { id: "sakurai", label: "桜井版" },
]);
/** 第1章大会の既存設定の既定値。#3795 の統一で大会の方式を変えない。 */
export const PLAYER_DEFAULT_CRAFT_VERSION = "renewal";

const known = (value) => CRAFT_VERSIONS.some((version) => version.id === value);

export const normalizeCraftVersion = (value) => known(value) ? value : PLAYER_DEFAULT_CRAFT_VERSION;

/** URL の ?craft=renewal|sakurai は設定より優先する（確かめる時に使う。保存はしない）。 */
export function craftVersionFrom(config, search = typeof location !== "undefined" ? location.search : "") {
  let fromUrl = null;
  try { fromUrl = new URLSearchParams(search || "").get("craft"); } catch { /* 読めないURLは設定に従う */ }
  return known(fromUrl) ? fromUrl : normalizeCraftVersion(config?.craftVersion);
}

/** 版のない部品は従来のリニューアル扱い。本編の旧SAVEは openBench で全章を桜井版に揃える。 */
export const renewalCraft = (cs) => cs?.craftVersion !== "sakurai";
