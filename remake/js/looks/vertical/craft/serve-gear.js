// 大会の提供と家シーシャの拡大。正面と俯瞰で同じ台・炭・装備を使う。
import { el } from "../../../core/util.js";
import { rigProjection, servedArt, servedLayout, servedPart, swapArt } from "../../../craft/served-art.js";

export const ZOOM_LENS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6"/><path d="M10 7v6"/></svg>';

// 限定色の蓋を上から見たとき、開口部だけは元の色で重ねて炭の赤を保つ。
// detail_ の原画に対する割合。金環リッドの口は炭の配置を変えても同じ。
const coalWindow = {
  crown_lid: "polygon(31% 16%,33% 10%,53% 10%,64% 14%,69% 20%,69% 24%,67% 27%,63% 29%,57% 30.5%,51% 30%,44% 28.5%,38% 25%,34% 21%)",
  flare_amaburst: "ellipse(3.7% 1.5% at 48% 32.6%)",
};

function component(type, cs) {
  const part = servedPart(type, cs.equip);
  const { filter, scale, rise } = part;
  const art = type === "hms" ? servedLayout(part, cs) : part.art;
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

// 正面の一台。提供時と、優勝した一台を振り返る時で部品の位置・大きさを揃える。
export function servingModel(name, equipment) {
  const bowl = equipment.bowl.front(), hms = equipment.hms.front();
  const body = el("img.vtc-serve-body", {
    src: servedArt("served_" + name), alt: "完成したシーシャ台", draggable: "false",
  });
  const { height, width, center, size } = rigProjection(name);
  const model = el("span.vtc-serve-model", { style: {
    "--aspect": width / 1000, "--head-center": center / 10 + "%", "--head-size": size / 10 + "%",
    "--zoom": height / 23,
  } }, [body, bowl, hms]);
  return { model, body, bowl, hms };
}

// 調整の炭替え。蓋を外した器の、炭を置く所。単位cmは asset_sources/blender-rigs/heat.py の charcoal() と同じ。
// リッド系は筒ごと外すので、炭はハガルに張ったアルミの上に見える（rim なし）。
const BEDS = {
  lotos_hagal: { floor: 9.49, radius: 1.75, depth: 2.28, rim: { z: 11.14, r: 3.16 } },
  amaburst_hms: { floor: 9.49, radius: 1.61, depth: 1.82, rim: { z: 9.98, r: 3.71 } },
  tanukish_lid: { floor: 9.17, radius: 2.05, depth: 1.88 },
};
const TILT = 32 * Math.PI / 180;
/** 20cm四方の俯瞰の絵（皿の7cm上が中心）での位置。左上からの割合%。 */
const project = (x, y, z) => [50 + 5 * x, 50 - 5 * ((z - 7) * Math.cos(TILT) + y * Math.sin(TILT))];

/** 炭替えの台の頭。ハガルと蓋を別の層で渡し、炭は呼び出し側が spots に置く。 */
export function swapGear(name, cs) {
  const { bowl, hms, sleeve, tray, base, open, closed } = swapArt(name, cs);
  const bed = BEDS[hms.shape] || BEDS.lotos_hagal;
  // 絵の形で抜いた面を重ね、暗い席の影と明かり（左奥の紫・炭入れの橙）を道具に当てる
  const image = (cls, art, tint = "") => {
    const src = servedArt(art), style = { maskImage: `url("${src}")`, webkitMaskImage: `url("${src}")` };
    return el("span.vtc-care-part." + cls, [
      el("img", { src, alt: "", draggable: "false", style: tint ? { "--tint": tint } : {} }), el("i.shade", { style }), el("i.light", { style }),
    ]);
  };
  const { rim } = bed;
  // 手前の縁より下に隠れる炭を切る。縁の楕円の下半分と、その上全部を残す。
  const clip = rim && Array.from({ length: 17 }, (_, i) => {
    const a = Math.PI * i / 16;
    return project(-rim.r * Math.cos(a), -rim.r * Math.sin(a), rim.z);
  });
  return {
    label: `${bowl.name} × ${hms.name}`, shape: hms.shape, sleeve,
    tray: image("vtc-care-tray", tray),
    bowl: image("vtc-care-bowl", base, bowl.filter),
    pan: sleeve ? null : image("vtc-care-body", open, hms.filter),
    // リッドは空の筒を下ろし、置いた後に炭の入った絵へ替える（内側の壁が炭を隠すため）。
    cover: (sleeve ? [open, closed] : [closed]).map(art => image("vtc-care-cover", art, hms.filter)),
    // 外した蓋は受け皿へ左右を返して置く。持ち手はハガルの後ろへ隠れる。リッドの筒は背が高く、温度計に重なるので置かない
    rest: sleeve ? null : el("div.vtc-care-rest", { style: { transform: `translate(22%, 45%) scale(${-hms.scale}, ${hms.scale})` } },
      [image("vtc-care-cover", closed, hms.filter)]),
    fit: `translateY(${-5 * hms.rise * Math.cos(TILT)}%) scale(${hms.scale})`,
    clip: clip ? `polygon(${[[clip[0][0], -20], ...clip, [clip.at(-1)[0], -20]].map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(",")})` : "",
    /** count 個置きの位置と、炭の絵の幅（%）。絵の中の炭は幅の82%。 */
    spots(count) {
      const size = Math.min(bed.radius * 1.14, count === 4 ? 2.14 : 2.36);
      return Array.from({ length: count }, (_, i) => {
        const a = 2 * Math.PI * i / count + .27;
        const [x, y] = project(bed.radius * Math.cos(a), bed.radius * Math.sin(a), bed.floor + bed.depth / 2);
        return { x, y, width: 8.4 * size };
      });
    },
  };
}
