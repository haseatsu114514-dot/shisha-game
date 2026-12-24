// 本編の成長は常にレベル制。URL・セーブ・端末設定には切り替えを持たない。
// 旧セーブを再現する検査だけが、その検査のモジュール内で旧規則に切り替える。
export const growthRules = { mode: "level", enabled: true };
export const growthEnabled = () => growthRules.enabled;
export const levelSystem = () => growthRules.mode === "level";
export const levelGrowth = () => levelSystem() && growthEnabled();
