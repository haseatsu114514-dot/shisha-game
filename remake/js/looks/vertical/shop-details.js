// 縦画面で見える店の小物。サイズと位置は切り抜き前の原画の px。
// 雨の日はカメラが窓を向く。棚の左端が見えない時だけ窓側の置き場所を使う。
import { kilnPiece, rokuroKey } from "../../core/rokuro.js";

const large = [1920, 1080], wide = [1672, 941], small = [1280, 720], portrait = [756, 1344];
const studio = { size: large, rect: [710, 169, 128, 96], windowRect: [1077, 169, 128, 96], kind: "shelf" };
const cafe = { size: portrait, rect: [140, 620, 104, 76] };
const sign = { size: wide, rect: [680, 48, 480, 320] };
export const shopLayout = {
  tonari: { size: [630, 1120] },
  "tonari-mosaic": { size: [1672, 940] },
  "bg_station_walk_night.png": { size: wide },
  "bg_mukai_shop.png": { size: small },
  "bg_mukai_shop_day.png": { size: wide },
  "bg_ch2_rei_entry.png": { size: small },
  "bg_ch2_kumicho_entry.png": { size: small },
  "bg_yuzugaya_trpg.png": { size: small },
  "bg_fookah_showroom.png": { size: portrait },
  "bg_fookah_tokyo.png": { size: wide },
  "bg_fookah_dubai.png": { size: wide },
  "bg_ageha_cafe_day.png": { size: wide },
  "bg_axe_lounge_night.png": { size: wide },
  "bg_dubai_souq_day.png": { size: small },
  "bg_dubai_street_night.png": { size: small },
  "bg_steve_shop.png": { size: large },
  "bg_steve_shop_day.png": { size: wide },
  "bg_hideaway.png": { size: wide },
  "bg_longlong_shop.png": { size: large },
  "bg_dubai_alley_cafe_night.png": { size: small },
  "peppermint.png": { size: large, rect: [700, 421, 116, 116] },
  "kemurikusa.png": { size: large, rect: [1336, 520, 72, 48] },
  "bg_ch2_ageha_entry.png": { size: small, rect: [481, 250, 70, 91] },
  "bg_ageha_shop.png": { size: wide, rect: [1019, 293, 100, 130] },
  "bg_eden_shop.png": { size: portrait, rect: [328, 318, 342, 152] },
  "bg_cafe_day.png": cafe,
  "bg_cafe_night.png": cafe,
  "bg_shishark.png": sign,
  "bg_shishark_preparing_night.png": sign,
  "bg_yohaku_shop.png": { size: small, rect: [604, 228, 112, 128] },
  "bg_yohaku_shop_day.png": { size: wide, rect: [788, 303, 147, 168] },
  "bg_kumogama_studio_day.png": studio,
  "bg_kumogama_studio_night.png": {
    ...studio, rect: [710, 165, 128, 96], windowRect: [1077, 165, 128, 96], kind: "shelf dusk",
  },
};

// 箱の縦横は挽いた形、下げ札の釉薬見本は窯入れ・乾燥・焼き上がりに合わせる。
function parcel(state, fresh) {
  const item = fresh || kilnPiece(state);
  if (!item || !rokuroKey(item.shape, item.family)) return "";
  const clay = fresh ? "wet" : state.day < item.readyDay ? "dry" : "ready";
  return `parcel-${item.shape}-${clay}`;
}

export function shopDetail(file, { dialogueId: id, line, prop }, state) {
  switch (file) {
    case "bg_mukai_shop.png":
    case "bg_mukai_shop_day.png": {
      if (id !== "ch3_mukai_breaker") return "lights";
      // 昼に読む場合は chapterThreeWorkDialogue が先頭に回想の一行を挿入する。
      const at = line - (state.slot === 0 ? 1 : 0);
      if (at >= 2 && at < 19) return "mukai-outage";
      return at >= 29 ? "mukai-dim" : "lights";
    }
    case "bg_yuzugaya_trpg.png": return id === "trpg_night_lamp" ? "table-night" : "lights";
    case "peppermint.png": return "flowers";
    case "kemurikusa.png": return id === "ch1_naru_first" && line >= 18 ? "cookies" : "";
    case "bg_ageha_shop.png":
    case "bg_ch2_ageha_entry.png": return id === "ch1_ageha_gummy_share" && line >= 0 && line < 20 ? "gummies" : "";
    case "bg_eden_shop.png": return "eden";
    case "bg_cafe_day.png": return "sugar-day";
    case "bg_cafe_night.png": return "sugar-night";
    case "bg_shishark.png": return "shark";
    case "bg_shishark_preparing_night.png": return "shark-night";
    case "bg_kumogama_studio_day.png":
    case "bg_kumogama_studio_night.png": return parcel(state, id === "ch3_kumogama_firing" ? prop : null);
    case "bg_yohaku_shop.png":
    case "bg_yohaku_shop_day.png": {
      const watering = id === "ch3_outing_enmaku_visit_f";
      if (watering && line === 9) return ""; // 流しへ運んでいる
      const time = file === "bg_yohaku_shop.png" ? "dusk" : "day";
      return "enmaku-" + time + (watering && line >= 10 ? "-wet" : "");
    }
    default: return "";
  }
}
