// 対戦前の審査員紹介。本編の「審査員データ」（judge-introduction-preview）へ渡す一戦ぶんの中身を作る。
// 載せるのは吸い感と属性の好みだけ。投票の計算（rules.js の appraise）と同じ値で、見せた好みと票がずれないようにする。
// よく見る工程（look）は隠しステータスなので渡さない。
import { bgUrl } from "../core/data.js";
import { mobUrl } from "../../previews/portrait-stage/mob-art.mjs";
import { FINAL } from "./rules.js";

const ROLES = { loyal: "常連", wish: "常連", guest: "ゲスト", resident: "店の客", owner: "店主" };

export function judgePanel(rival) {
  const judges = rival.judges.map(guest => [guest.id, {
    name: guest.name, role: ROLES[guest.seat], accent: guest.color, draw: guest.feel, taste: guest.taste,
    face: guest.face ?? "normal",
    image: guest.seat === "owner" || guest.visitor ? null : mobUrl(guest.idle),
  }]);
  return { event: rival.id === FINAL.id ? "FINAL　" + rival.shop : rival.shop, venue: new URL(bgUrl(rival.bg), document.baseURI).href,
    seats: judges.map(([id]) => id), judges: Object.fromEntries(judges) };
}
