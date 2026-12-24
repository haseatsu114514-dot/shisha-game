// 本編はレベル制。旧セーブの出発点を再現する検査だけが旧盤のルールを使う。
// URLや端末の設定から盤に戻る入口は持たない。
export const growthRules = { mode: "level" };
export const PREVIEW_KEY = "suien_growth_preview";
const trial = typeof URLSearchParams !== "undefined" && new URLSearchParams(globalThis.location?.search).get("trial") === "skills";
// 試遊は一時データと保存制限だけに使う。本編と成長規則は同じ。
export const levelTrial = () => trial;
export function growthEnabled() {
  if (levelTrial()) return true;
  try {
    return globalThis.localStorage?.getItem(PREVIEW_KEY) !== "0";
  } catch { return true; }
}
// 既に確定した報酬は、精算までに表示設定が変わっても同じ規則で渡す。
export const levelSystem = () => growthRules.mode === "level";
export const levelGrowth = () => levelSystem() && growthEnabled();
