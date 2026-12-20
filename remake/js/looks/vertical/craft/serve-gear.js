// 大会の提供と家シーシャの拡大。正面と俯瞰で同じ台・炭・装備を使う。
import { el } from "../../../core/util.js";
import { coalShape, coalTypes } from "../../../craft/coals.js";
import { servedArt, servedPart } from "../../../craft/served-art.js";

export const ZOOM_LENS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6"/><path d="M10 7v6"/></svg>';

// 限定色の蓋を上から見たとき、開口部だけは元の色で重ねて炭の赤を保つ。
// detail_ の原画に対する割合。金環リッドの口は炭の配置を変えても同じ。
const coalWindow = {
  crown_lid: "polygon(31% 16%,33% 10%,53% 10%,64% 14%,69% 20%,69% 24%,67% 27%,63% 29%,57% 30.5%,51% 30%,44% 28.5%,38% 25%,34% 21%)",
  flare_amaburst: "ellipse(3.7% 1.5% at 48% 32.6%)",
};

// 上が開いているリッドは、仕上げた時の炭の形と個数も見える。
function component(type, cs) {
  const part = servedPart(type, cs.equip);
  const { filter, scale, rise } = part;
  let art = part.art;
  if (type === "hms" && part.shape === "tanukish_lid") {
    const coals = coalTypes(cs);
    const layout = coalShape(coals[0]) + coals.length;
    if (layout !== "flat3") art += "-" + layout;
  }
  const make = detail => el("img.vtc-serve-" + type, {
    src: servedArt((detail ? "detail_" : "") + art), alt: detail ? "" : part.name, draggable: "false",
    dataset: detail ? {} : { equipment: part.id },
    style: {
      filter,
      height: scale !== 1 ? `calc(var(--head-size) * ${scale})` : "",
      translate: rise ? `0 ${-100 * rise / (20 * scale) * Math.cos((detail ? 32 : 10) * Math.PI / 180)}%` : "",
    },
  });
  return { front: () => make(false), name: part.name, detail: () => make(true), shape: part.shape,
    coals: filter && coalWindow[part.art] };
}

// 俯瞰はタップしたときだけ読む。絵が揃うまでは正面の拡大を保つ。
async function loadDetail(name, bowl, hms, photo) {
  const tray = el("img.vtc-serve-tray", { src: servedArt("tray_" + name), alt: "", draggable: "false" });
  const layers = [tray, bowl.detail(), hms.detail()];
  if (hms.coals) {
    const coals = hms.detail();
    coals.style.filter = "";
    coals.style.clipPath = hms.coals;
    coals.style.maskImage = "linear-gradient(transparent 10%, black 20%)";
    layers.push(coals);
  }
  try {
    await Promise.all(layers.map(layer => layer.decode()));
  } catch {
    return;
  }
  photo.append(el("span.vtc-serve-detail", { "aria-hidden": "true" }, layers));
}

export function servingGear(name, cs) {
  const bowl = component("bowl", cs), hms = component("hms", cs);
  let detail;
  return {
    bowl, hms, label: `${bowl.name} × ${hms.name}`,
    inspect(photo) { detail ||= loadDetail(name, bowl, hms, photo); },
  };
}
