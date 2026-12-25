// 対戦前の審査員紹介。本編の「審査員データ」（judge-introduction-preview）へ渡す一戦ぶんの中身を作る。
// 載せる好みは投票の計算（rules.js の appraise）が使う値だけ。見せた好みと票がずれないようにする。
import { bgUrl } from "../core/data.js";
import { mobUrl } from "../../previews/portrait-stage/mob-art.mjs";
import { FINAL } from "./rules.js";

const WORK = {
  holes: ["穴あけ", "focus"], heat: ["炭焼き", "harsh"], quality: ["味の仕上がり", "consult"],
  steam: ["蒸らし", "clock"], pull: ["吸い出し", "leave"],
};
const SEATS = {
  loyal: { role: "常連", type: "店主びいき", icon: "consult", wish: "好みの味" },
  wish: { role: "常連", type: "今日は別の味", icon: "star", wish: "今日の気分" },
  guest: { role: "ゲスト", type: "作り手の腕を見る", icon: "focus" },
  resident: { role: "店の客", type: "作り手の腕を見る", icon: "focus" },
  owner: { role: "店主", type: "自分の店の味を待つ", icon: "star", wish: "待っている味" },
};

export function judgePanel(rival) {
  const judges = rival.judges.map(guest => {
    const { wish, ...seat } = SEATS[guest.seat];
    const owner = guest.seat === "owner";
    return [guest.id, {
      ...seat, name: guest.name, accent: guest.color, draw: guest.feel, taste: guest.taste ?? null,
      wish: wish && [wish, owner ? guest.preference + "の味" : guest.preference],
      criteria: Object.entries(guest.look ?? {}).map(([id, weight]) => [...WORK[id], weight, WORK[id][0] + "の出来"]),
      face: guest.face ?? "normal",
      image: owner || guest.visitor ? null : mobUrl(guest.idle),
    }];
  });
  return { event: rival.id === FINAL.id ? "FINAL　" + rival.shop : rival.shop, venue: new URL(bgUrl(rival.bg), document.baseURI).href,
    seats: judges.map(([id]) => id), judges: Object.fromEntries(judges) };
}
