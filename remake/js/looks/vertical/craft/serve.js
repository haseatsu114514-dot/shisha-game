// 吸い出しに入ったところで、この一台に必要な三枚だけ先に読み込む。
import { el } from "../../../core/util.js";
import { DB } from "../../../core/data.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { coalShape, coalTypes } from "../../../craft/coals.js";
import { equipmentBaseArt, equipmentFinish } from "../../../craft/equipment-style.js";
import { servedMixWords } from "../../../craft/served-eval.js";
import { servingFlavors } from "./serve-flavors.js";
import { rigModelName } from "./rig-model.js";

// render.py の受け皿の高さ（cm）。特注とその色違いはすべて同じ。
const trayHeight = { pro: 52, tabletop: 30, stand_stainless: 56, stand_walnut: 53, c_station: 60 };

const servedArt = key => imgFileUrl(`ui/served/${key}.webp`);

// 金属をフィルターで着色すると反射と炭の灯りまで変わるので、ヒーマネは銘ごとに描く。
// 上が開いているリッドは、仕上げた時の炭の形と個数も見える。
function component(type, cs) {
  const basic = type === "bowl" ? "silicone_bowl" : "lotos_hagal";
  const chosen = DB.equipById[cs.equip?.[type]];
  const part = chosen?.type === type ? chosen : DB.equipById[basic];
  const gift = type === "bowl" && part.id.startsWith("suyaki_") && part.id !== "suyaki_hagal";
  let art = gift ? "suyaki_hagal" : part.id;
  if (type === "hms" && equipmentBaseArt(part) === "tanukish_lid") {
    const coals = coalTypes(cs);
    const layout = coalShape(coals[0]) + coals.length;
    if (layout !== "flat3") art += "-" + layout;
  }
  // bowls.py の口径と高さに合わせ、80beatのヒーマネと炭は一緒に縮める。
  // 20cm四方の画像の中心（皿から7cm）と接地面（9.145cm）のずれも補正する。
  const slim = type === "hms" && cs.equip?.bowl === "hagal_80beat";
  const scale = slim ? .84 : 1;
  const rise = slim ? 1.3 + (9.145 - 7) * (1 - scale) : 0;
  const make = detail => el("img.vtc-serve-" + type, {
    src: servedArt((detail ? "detail_" : "") + art), alt: detail ? "" : part.name, draggable: "false",
    dataset: detail ? {} : { equipment: part.id },
    style: {
      filter: gift ? equipmentFinish(part) || "" : "",
      height: slim ? `calc(var(--head-size) * ${scale})` : "",
      translate: slim ? `0 ${-100 * rise / (20 * scale) * Math.cos((detail ? 32 : 10) * Math.PI / 180)}%` : "",
    },
  });
  return { front: make(false), detail: () => make(true), shape: equipmentBaseArt(part) };
}

// 俯瞰はタップしたときだけ読む。3枚が揃うまでは正面の拡大を保つ。
async function loadDetail(name, bowl, hms, photo) {
  const tray = el("img.vtc-serve-tray", { src: servedArt("tray_" + name), alt: "", draggable: "false" });
  const layers = [tray, bowl.detail(), hms.detail()];
  try {
    await Promise.all(layers.map(layer => layer.decode()));
  } catch {
    return;
  }
  photo.append(el("span.vtc-serve-detail", { "aria-hidden": "true" }, layers));
}

export function prepareServing(cs) {
  if (!cs || cs.mode === "drill") return null;
  const name = rigModelName(cs) || "c_station";
  const bowl = component("bowl", cs);
  const hms = component("hms", cs);
  const body = el("img.vtc-serve-body", {
    src: servedArt("served_" + name), alt: "完成したシーシャ台", draggable: "false",
  });
  // 受け皿から7cm上を中心にした一辺20cmの部品。水平から10度の俯瞰の正射影に合わせる。
  const tray = trayHeight[name] || 51;
  const height = tray + 18.7, target = (tray + 12.7) / 2 - 1.55;
  const aspect = Math.max(42 / height, .632);
  const center = .5 - (tray + 7 - target) * Math.cos(Math.PI / 18) / height;
  const model = el("span.vtc-serve-model", { style: {
    "--aspect": aspect, "--head-center": center * 100 + "%", "--head-size": 2000 / height + "%",
    "--zoom": height / 23,
  } }, [body, bowl.front, hms.front]);
  const photo = el("span.vtc-serve-photo", [model]);
  const gear = `${bowl.front.alt} × ${hms.front.alt}`;
  const details = el("span.vtc-serve-equipment", gear);
  const lens = el("span.vtc-serve-lens", { "aria-hidden": "true",
    html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6"/><path d="M10 7v6"/></svg>',
  });
  let detail;
  const inspect = el("button.vtc-serve-inspect", {
    type: "button", "aria-label": `機材を拡大　${gear}`, "aria-pressed": "false",
    dataset: { test: "vt-serve-gear", rig: name, hms: hms.shape },
    onclick() {
      const on = inspect.getAttribute("aria-pressed") === "true";
      if (!on) detail ||= loadDetail(name, bowl, hms, photo);
      inspect.setAttribute("aria-pressed", String(!on));
      inspect.setAttribute("aria-label", on ? `機材を拡大　${gear}` : "台の全体を見る");
    },
  }, [photo, details, lens]);

  // 通信エラー時に部品が浮かないよう完成済みの代替絵を一枚だけ使う。
  const fallback = () => {
    body.src = imgFileUrl("ui/scene_props/shisha_c_station.webp");
    model.replaceChildren(body);
    inspect.disabled = true;
    inspect.removeAttribute("aria-pressed");
    inspect.setAttribute("aria-label", gear);
    lens.remove();
  };
  for (const image of [body, bowl.front, hms.front]) image.addEventListener("error", fallback, { once: true });
  return inspect;
}

// 金の縁取りと光は画面側で動かす。台の上から煙を出さない。
const arch = `<svg viewBox="0 0 300 450" fill="none" stroke="currentColor" aria-hidden="true">
  <path d="M8 450V154a142 142 0 0 1 284 0v296M15 450V154a135 135 0 0 1 270 0v296" stroke-width=".9"/>
  <path d="M23 450V154a127 127 0 0 1 254 0v296" stroke-dasharray="1 6" stroke-width="2.8"/>
  <path d="M8 139l6 15-6 15-6-15zM292 139l6 15-6 15-6-15z" fill="currentColor"/>
</svg>`;

export function servingScene(cs, image, serving) {
  const blend = cs.blindService ? "" : servedMixWords(cs);
  const glints = [[18, 25], [79, 17], [25, 65], [68, 44], [87, 75], [34, 8], [12, 50], [73, 86]];
  return el("section.vtc-serve", { dataset: { test: "vt-craft-serve" } }, [
    el("div.vtc-serve-title", [
      el("small", { text: serving ? "SHISHA SERVED" : "SHISHA COMPLETE", "aria-hidden": "true" }),
      el("strong", serving ? "シーシャ提供" : "シーシャ完成"),
    ]),
    el("div.vtc-serve-stage", [
      el("div.vtc-serve-arch", { html: arch }),
      el("i.vtc-serve-plinth"),
      image,
      ...glints.map(([x, y], i) => el("i.vtc-serve-star", {
        style: { left: x + "%", top: y + "%", "--lag": (i * 137) + "ms", "--size": (i % 3 + 1) },
      })),
    ]),
    (serving && servingFlavors(cs)) || (blend && el("b.vtc-serve-blend", blend)),
  ]);
}
