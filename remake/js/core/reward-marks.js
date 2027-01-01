// アワードの等級と報酬の印。形は共通の印（core/ui-icons.js）、色は css/awards.css が data-tone で付ける。
import { uiIcon } from "./ui-icons.js";
import { el } from "./util.js";

const mark = (icon, tone, attrs = { "aria-hidden": "true" }) =>
  el("i.award-mark", { ...attrs, html: uiIcon(icon), dataset: { icon, tone } });

/** 等級のカップ。label を渡すと、読み上げで等級を伝える。 */
export const tierMark = (tier, label) => mark("prize", tier, label ? { role: "img", "aria-label": label } : undefined);

/** 報酬の印。経験値の多さは色で、お金の多さは硬貨・硬貨の山・札で見分ける。 */
export function rewardMark(kind, amount = 0) {
  switch (kind) {
    case "exp": return mark("exp", amount >= 2000 ? "platinum" : amount >= 500 ? "gold" : amount >= 200 ? "blue" : "violet");
    case "money": return mark(amount >= 300000 ? "cash" : amount >= 50000 ? "coins" : "coin", "gold");
    case "kuji": return mark("ticket", "amber");
    case "purikura": return mark("sticker", "pink");
  }
}
