// asset_sources/backgrounds/tonari-blender の固定カメラ。原画の幅・高さ、切り出した左端・幅。
// 高さは原画と共通。縦絵だけを cover すると、雨の窓や卓上の道具がずれてしまう。
import { el } from "../../core/util.js";
import { imgFileUrl } from "../../core/img-file.js";

const frames = {
  tonari_inside_day: [1672, 940, 476, 720],
  ageha_cafe_day: [1672, 941, 476, 720],
  ageha_cafe_day_rain: [1672, 941, 133, 722],
  ageha_shop: [1672, 941, 475, 722],
  axe_lounge_night: [1672, 941, 476, 720],
  axe_lounge_night_rain: [1672, 941, 117, 772],
  c_station_day: [1920, 1080, 546, 828],
  c_station_lobby: [1920, 1080, 546, 828],
  c_station_night: [1920, 1080, 546, 828],
  c_station_overcast_day: [1920, 1080, 546, 828],
  c_station_overcast_night: [1920, 1080, 546, 828],
  cafe_day: [756, 1344, 0, 756],
  cafe_night: [756, 1344, 0, 756],
  cafe_overcast_day: [1672, 941, 476, 720],
  ch2_ageha_closed_night: [1280, 720, 364, 552],
  ch2_ageha_entry: [1280, 720, 364, 552],
  ch2_kumicho_entry: [1280, 720, 364, 552],
  ch2_rei_entry: [1280, 720, 364, 552],
  club_seam: [1280, 720, 364, 552],
  dubai_alley_cafe_night: [1280, 720, 364, 552],
  dubai_cafe_day: [1280, 720, 364, 552],
  dubai_cafe_salim_day: [1280, 720, 364, 552],
  eden_shop: [756, 1344, 0, 756],
  fookah_dubai: [1672, 941, 476, 720],
  fookah_showroom: [756, 1344, 0, 756],
  fookah_tokyo: [1672, 941, 476, 720],
  hideaway: [1672, 941, 476, 720],
  kemurikusa: [1920, 1080, 546, 828],
  kemurikusa_special: [1920, 1080, 790, 920],
  kumogama_studio_day: [1920, 1080, 546, 828],
  kumogama_studio_day_rain: [1920, 1080, 891, 820],
  kumogama_studio_night: [1920, 1080, 546, 828],
  kumogama_studio_night_rain: [1920, 1080, 891, 820],
  longlong_shop: [1920, 1080, 546, 828],
  longlong_shop_rain: [1920, 1080, 682, 820],
  mukai_shop: [1280, 720, 364, 552],
  mukai_shop_day: [1672, 941, 475, 722],
  peppermint: [1920, 1080, 546, 828],
  ramen_counter_night: [1672, 941, 476, 720],
  ramen_counter_night_rain: [1672, 941, 171, 722],
  shop: [1920, 1080, 546, 828],
  steve_shop: [1920, 1080, 546, 828],
  steve_shop_day: [1672, 941, 476, 720],
  steve_shop_day_rain: [1672, 941, 798, 722],
  steve_shop_rain: [1920, 1080, 924, 820],
  tonari_inside_night: [1672, 940, 476, 720],
  tonari_inside_overcast_day: [1672, 940, 476, 720],
  tonari_inside_overcast_night: [1672, 940, 476, 720],
  volk_shop: [1920, 1080, 546, 828],
  volk_shop_day: [1672, 941, 476, 720],
  volk_shop_day_rain: [1672, 941, 209, 722],
  volk_shop_rain: [1920, 1080, 242, 820],
  yohaku_shop: [1280, 720, 364, 552],
  yohaku_shop_day: [1672, 941, 476, 720],
  yuzugaya_c_station: [1279, 720, 364, 551],
  yuzugaya_c_station_night: [1280, 720, 364, 552],
  yuzugaya_c_station_night_rain: [1280, 720, 468, 560],
  yuzugaya_c_station_rain: [1279, 720, 468, 559],
  yuzugaya_shop: [1280, 720, 364, 552],
  yuzugaya_shop_rain: [1280, 720, 174, 555],
  yuzugaya_trpg: [1280, 720, 364, 552],
};

// 制作時と同じ向きのカメラだけ雨・会話用にする。食事や計器の寄りでは通常の絵。
export function storeView(file, url, { rain, kemuriya, time }) {
  if (!file || !url || /\/(?:dot|photo2?)\//.test(url)) return "";
  let id = file.replace(/^bg_/, "").replace(/\.(?:png|webp)$/, "");
  if (id === "tonari_inside" || id === "tonari_inside_overcast") id += "_" + time;
  if (kemuriya && id === "kemurikusa") id += "_special";
  else if (rain && Object.hasOwn(frames, id + "_rain")) id += "_rain";
  return Object.hasOwn(frames, id) ? id : "";
}

// 元絵は読込中・失敗時の下地、縦枠外、下画面のぼかし用に保つ。
// 特にクラウドの店は試作後に右へ寄せたため、縦絵の右端から先に原画の続きが見える。
export function addStoreView(layer, id, focusX, focusY) {
  const [width, height, left, span] = frames[id];
  const src = imgFileUrl("backgrounds/vertical/" + id + ".webp");
  const svg = layer.querySelector(":scope > svg.scene-art");
  if (svg) {
    // hideaway の台・影は部屋より手前。既存の viewBox に合わせる。
    const base = svg.querySelector(":scope > image");
    if (!base) return;
    const image = base.cloneNode(false);
    image.setAttribute("href", src);
    image.setAttribute("x", base.width.baseVal.value * left / width);
    image.setAttribute("width", base.width.baseVal.value * span / width);
    image.setAttribute("preserveAspectRatio", "none");
    base.after(image);
    return;
  }
  // 小物・照明と同じ原画サイズの面。画像が無い時は透明のままにする。
  const plane = el("div.vt-detail", {
    "aria-hidden": "true", dataset: { store: id },
    style: {
      "--ratio": width / height, "--x": focusX / 100, "--y": focusY / 100,
      backgroundImage: 'url("' + src + '")', backgroundRepeat: "no-repeat",
      backgroundPosition: (width === span ? 0 : 100 * left / (width - span)) + "% 0",
      backgroundSize: (100 * span / width) + "% 100%",
    },
  });
  layer.append(plane);
}
