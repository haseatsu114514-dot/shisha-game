// 比較用。capture.cjs が読み込ませる。ゲームの素材・保存データには書き込まない。
import { motionOK } from "/remake/js/core/atelier.js";
import data from "./measurements.json" with { type: "json" };

const css = document.createElement("link");
css.rel = "stylesheet";
css.href = new URL("room.css", import.meta.url);
document.head.append(css);

const W = 720, H = 940;
const asset = file => new URL(file, import.meta.url).href;
const span = (parent, name) => {
  const node = document.createElement("span");
  node.className = name;
  parent.append(node);
  return node;
};
function place(node, x, y, w, h, pw = W, ph = H) {
  Object.assign(node.style, {
    left: (x - w / 2) * 100 / pw + "%", top: (y - h / 2) * 100 / ph + "%",
    width: w * 100 / pw + "%", height: h * 100 / ph + "%",
  });
}

// 1 始まり、lanterns.py の左から順。白い石と見切れには発光を足さない。
// 最大の強さ、にじみの色、反射面の番号。夜の窓は右手前の笠に同期させる。
const opal = {
  1: [.17, "255 163 90"], 4: [.16, "172 233 190"],
  5: [.22, "255 146 56"], 7: [.13, "199 204 255", 0],
  9: [.15, "250 213 96"], 10: [.24, "255 151 47", 1], 11: [.20, "255 189 98", 2],
};
const levels = { day: .77, night: 1, overcast_day: .91, overcast_night: .87 };
const groups = [[5, 7, 9], [1, 2, 3, 4, 6], [8, 10, 11, 12, 13, 14]];

function addBulb(bank, n, view) {
  const [x, y, w, h, luma] = data[view].shades[n - 1];
  const [power, tint, spill] = opal[n];
  const lamp = span(bank, "lamp lamp-opal");
  lamp.dataset.shade = n;
  // opal.blend の正投影幅 4.6。芯が色ガラスの内側に収まるようにする。
  const width = w * .79 * 4.6, height = h * .82 * 4.6;
  place(lamp, x, y, width, height);
  const now = (document.timeline.currentTime ?? 0) / 1000;
  const period = 4.8 + Math.floor(x % 13) * .13;
  const gain = levels[view] * Math.min(1, (255 - luma) / 115);
  lamp.style.setProperty("--power", power * gain);
  lamp.style.setProperty("--tint", tint);
  lamp.style.setProperty("--period", period + "s");
  lamp.style.setProperty("--phase", -((now + n * 2.17) % period) + "s");
  const image = new Image();
  image.alt = "";
  image.onload = () => { lamp.dataset.loaded = "yes"; };
  image.onerror = () => lamp.remove();
  image.src = "/remake/img/atelier/lamps/opal.webp";
  lamp.append(image);
  const patch = data[view].patches[spill];
  if (!patch) return;
  const [px, py, rx, ry, light] = patch;
  if (spill === 2 && light > 100) return;
  const bounce = span(lamp, spill === 2 ? "glass-reflection" : "plaster-reflection");
  place(bounce, px - x + width / 2, py - y + height / 2, rx * 2, ry * 2, width, height);
}

function lights(plane, view) {
  span(plane, "room-tone");
  groups.forEach((shades, i) => {
    const dark = span(plane, "unlit");
    const bank = span(plane, "lit");
    for (const node of [dark, bank]) node.style.setProperty("--delay", 250 + 470 * i + "ms");
    for (const n of shades) {
      const [x, y, w, h] = data[view].shades[n - 1];
      // 原画自体に入っている光を消す。金具と鎖は覆わない。
      place(span(dark, "shade-cover"), x, y, w + 3, h + 3);
      if (opal[n]) addBulb(bank, n, view);
    }
  });
}

// setBg と play の間に映る幕下の店を先に消灯する。点灯は会話の一行目で開始。
let entrance = "";
export function prepare([line, key] = []) {
  entrance = line === 0 && cuts.has(key) ? (key === "lights" ? "tonari-closed" : key) : "";
}

export function placeRoom(layer, file, time) {
  const view = (file.includes("_overcast") ? "overcast_" : "") + time;
  layer.dataset.tonari = view;
  if (entrance) layer.dataset.cut = entrance;
  const opening = layer.classList.contains("study-opening");
  const base = opening ? null : span(layer, "study-backdrop");
  if (base) {
    base.style.backgroundImage = layer.style.backgroundImage;
    layer.style.backgroundImage = "none";
  }
  const plane = span(layer, "vt-detail study-plane");
  plane.style.setProperty("--ratio", W / H);
  plane.style.setProperty("--x", .5);
  plane.style.setProperty("--y", .4);
  // 下部のぼかしは常に横の原画。旧版は本編の background-image をそのまま表示。
  const mode = document.documentElement.dataset.study;
  if (mode === "original") return;
  const art = new Image();
  art.className = "study-art";
  art.alt = "";
  art.onload = () => {
    if (base) base.style.backgroundImage = 'url("' + art.src + '")';
    layer.dataset.ready = "yes";
  };
  art.onerror = () => { layer.dataset.ready = "no"; };
  art.src = asset(view === "day" ? "../render/tonari-day.webp" : "../shops/tonari_inside_" + view + "/portrait.webp");
  if (opening) plane.append(art);
  if (mode === "lit") lights(plane, view);
}

export function opening(host) {
  const layer = span(host, "atelier-shot study-opening");
  placeRoom(layer, "", "day");
}

export function rainOnGlass(layer, rain) {
  // 既存の雨粒を縦原画の窓の内側へ。左の植木、右の窓枠と吊り金具を避ける。
  const panes = [[1, 196, 23, 184], [112, 240, 14, 44], [603, 254, 36, 111],
    [640, 279, 41, 86], [697, 252, 23, 112]];
  rain.querySelectorAll(".window").forEach((node, i) => {
    if (i >= panes.length) return node.remove();
    const [x, y, w, h] = panes[i];
    place(node, x + w / 2, y + h / 2, w, h);
  });
  layer.querySelector(".study-plane").append(rain);
}

const cuts = new Set(["light", "lights", "tonari-dusk", "tonari-closed"]);
export function focusLamp(actors, key) {
  const layer = actors.parentElement.querySelector(".vt-bg [data-tonari]");
  if (!layer) return false;
  const cut = cuts.has(key) ? key : "";
  if (cut) entrance = "";
  if (layer.dataset.cut !== cut) {
    layer.dataset.cut = cut;
    layer.querySelector(".atelier-haze")?.remove();
    if (cut === "light" && motionOK()) {
      const haze = new Image();
      haze.className = "atelier-haze";
      haze.alt = "";
      haze.src = "/remake/img/atelier/light.webp";
      layer.append(haze);
    }
  }
  return !!cut;
}
