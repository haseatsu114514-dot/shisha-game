// 背景原画の座標で置く、透過の前景。元の絵には描き込まず、場面の間だけ読み込む。
import { renderObject } from "../../core/atelier.js";
import { el } from "../../core/util.js";
import { imgFileUrl } from "../../core/img-file.js";
import { addShopLights, hasShopLights } from "./shop-lights.js";
import { shopDetail, shopLayout } from "./shop-details.js";

const src = name => imgFileUrl("atelier/" + name + ".webp");
const home = [760, 664, 460, 220];

export function backgroundDetail(file, url, scene, state) {
  const { dialogueId, finishedMeal } = scene;
  if (!url || /\/(?:dot|photo2?)\//.test(url)) return "";
  switch (file) {
    // 曇天の原画には同じ3点がすでに描かれている。
    case "bg_home_day.png": return "home-day";
    case "bg_home_night.png": return "home-night";
    case "bg_club_seam.png": return "disco";
    case "bg_station_walk_night.png": return "passing-car";
    case "bg_ramen_counter_night.png": return finishedMeal ? "noodles-empty" : "noodles";
    case "bg_volk_shop.png":
    case "bg_volk_shop_day.png": {
      const time = file === "bg_volk_shop.png" ? "night" : "day";
      if (dialogueId === "ch3_volk_bond_finale") return "cloth-" + time;
      return "dials-" + time + (dialogueId === "ch3_outing_volk_visit_b" ? "-rain" : "");
    }
    default: return shopDetail(file, scene, state) || (hasShopLights(file) ? "lights" : "");
  }
}

// 所持品の台を合成する自室はSVGの切り抜きに従う。台とその影は手前に保つ。
function behindHomeRig(svg, key) {
  const image = document.createElementNS(svg.namespaceURI, "image");
  image.classList.add("vt-home-table");
  image.setAttribute("href", src(key));
  ["x", "y", "width", "height"].forEach((k, i) => image.setAttribute(k, home[i] * 1280 / 1920));
  svg.querySelector("image").after(image);
}

// tonari は元の横絵の上に縦の店内画を読み込む。光もこの絵の中で拡大・縮小する。
export function tonariRoom(id) {
  const room = renderObject(id);
  addBackgroundDetail(room, "lights", 50, 34, "tonari");
  return room;
}

export function addBackgroundDetail(layer, key, focusX, focusY, file) {
  const svg = layer.querySelector("svg.scene-art");
  if (svg && key.startsWith("home-")) return behindHomeRig(svg, key);
  const shop = shopLayout[file];
  const [w, h] = shop?.size || (key === "disco" ? [1280, 720] : key.startsWith("noodles") ? [1672, 941] : [1920, 1080]);
  const plane = el("div.vt-detail", {
    "aria-hidden": "true", dataset: { detail: key },
    style: { "--ratio": w / h, "--x": focusX / 100, "--y": focusY / 100 },
  });
  const percent = (offset, size) => (offset / size * 100) + "%";
  const place = (tag, [x, y, width, height], kind) => {
    const box = el(tag, {
      class: kind,
      style: { left: percent(x, w), top: percent(y, h), width: percent(width, w), height: percent(height, h) },
    });
    plane.append(box);
    return box;
  };
  const piece = (name, rect, kind = "") => {
    const box = place("span", rect, kind);
    box.append(el("img", {
      alt: "", src: src(name), draggable: "false",
      onload: () => { box.dataset.loaded = "yes"; }, onerror: () => box.remove(),
    }));
    return box;
  };
  if (key.startsWith("home-")) piece(key, home);
  else if (key === "passing-car") {
    // 横断歩道から奥・手前のシャッターへ。街灯、看板、間の柱は照らさない。
    place("i", [1003, 515, 201, 56], "headlight road");
    place("i", [777, 410, 71, 193], "headlight far-shutter");
    place("i", [580, 389, 134, 273], "headlight near-shutter");
  } else if (key === "disco") piece(key, [576, 68, 128, 160], "mirrorball");
  else if (key.startsWith("cloth-")) piece(key, [528, 52, 912, 536]);
  else if (key.startsWith("dials-")) {
    const rain = key.endsWith("-rain");
    piece(key.replace(/-rain$/, ""), [552, 64, 864, 332], "gauges");
    piece("pointer", [990, 103, 96, 96], rain ? "needle jump" : "needle");
  } else if (key.startsWith("noodles")) {
    const hot = key === "noodles";
    piece(hot ? "noodles-side" : "noodles-side-empty", [835, 560, 306, 204], hot ? "hot-bowl second-bowl" : "");
    piece(key, [543, 540, 288, 192], hot ? "hot-bowl" : "");
  } else if (shop?.rect && key !== "lights") {
    const rect = focusX > 75 && shop.windowRect ? shop.windowRect : shop.rect;
    const item = piece("shops/" + key, rect, shop.kind);
    if (key.startsWith("enmaku-")) {
      // 昼夕、水やり前後とも同じ画像の一番上の葉だけを別に揺らす。
      item.classList.add("window-plant");
      const leaf = item.firstElementChild.cloneNode(false);
      leaf.classList.add("top-leaf");
      item.append(leaf);
    }
    if (key === "shark-night") piece("shops/shark-paper", [976, 478, 64, 136], "notice");
  }
  if (key !== "mukai-outage") addShopLights(file, piece, key);
  layer.append(plane);
}
