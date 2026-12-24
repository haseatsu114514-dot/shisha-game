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

// 着色済みの器に同じ画像の炭だけを重ねる。席の照明は両方に残す。
function glowingCoals(image, clipPath) {
  image.style.filter = "";
  image.style.clipPath = clipPath;
  image.style.maskImage = "linear-gradient(transparent 10%, black 20%)";
  return image;
}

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
  if (hms.coals) layers.push(glowingCoals(hms.detail(), hms.coals));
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
// 炭の置き方は care-coals.js。リッド系は筒をかぶせたまま替える。外すとアルミの上の直炭に見える（2026-12-23 オーナー「直炭はゲーム内に入れたくない」）。
const BEDS = {
  lotos_hagal: { floor: 9.49, rim: { z: 11.14, r: 3.16 } },
  amaburst_hms: { floor: 9.49, rim: { z: 9.98, r: 3.71 } },
  tanukish_lid: { floor: 9.17, mouth: 3.96 },
};
const TILT = 32 * Math.PI / 180;
/** 20cm四方の俯瞰の絵（皿の7cm上が中心）での位置。左上からの割合%。 */
const project = (x, y, z) => [50 + 5 * x, 50 - 5 * ((z - 7) * Math.cos(TILT) + y * Math.sin(TILT))];

/** 炭替えの台の頭。ハガルと蓋を別の層で渡し、炭は呼び出し側が floor の高さへ project で置く。 */
export function swapGear(name, cs) {
  const { bowl, hms, sleeve, tray, base, open, closed } = swapArt(name, cs);
  const bed = BEDS[hms.shape] || BEDS.lotos_hagal;
  // 絵の形で抜いた面を重ね、暗い席の影と明かり（左奥の紫・炭入れの橙）を道具に当てる
  const image = (cls, art, tint = "") => {
    const src = servedArt(art), style = { maskImage: `url("${src}")`, webkitMaskImage: `url("${src}")` };
    // 炭が画像に入っているのは戻したリッドだけ。取り外した蓋や空の筒には重ねない。
    const coals = sleeve && art === closed && tint && coalWindow[hms.art];
    return el("span.vtc-care-part." + cls, [
      el("img", { src, alt: "", draggable: "false", style: tint ? { "--tint": tint } : {} }),
      coals ? glowingCoals(el("img", { src, alt: "", draggable: "false" }), coals) : null,
      el("i.shade", { style }), el("i.light", { style }),
    ]);
  };
  const { rim, mouth } = bed;
  // リッドの筒の手前の壁。斜めに切った口（heat.py の sleeve）の手前の縁から下を、炭の前へもう一度重ねる
  const lip = mouth && Array.from({ length: 17 }, (_, i) => {
    const a = Math.PI * i / 16, x = -mouth * Math.cos(a), y = -mouth * Math.sin(a);
    return project(x, y, 14.39 - .241 * x + .073 * y);
  });
  const wall = lip && el("div.vtc-care-wall", { style: { clipPath: `polygon(${[[-20, lip[0][1]], ...lip, [120, lip.at(-1)[1]], [120, 120], [-20, 120]].map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(",")})` } },
    ["clear", "solid"].map(cls => image(cls, open, hms.filter)));
  // 手前の縁より下に隠れる炭を切る。縁の楕円の下半分と、その上（炭の明かりが漏れる左右も）を残す。
  const clip = rim && Array.from({ length: 17 }, (_, i) => {
    const a = Math.PI * i / 16;
    return project(-rim.r * Math.cos(a), -rim.r * Math.sin(a), rim.z);
  });
  return {
    label: `${bowl.name} × ${hms.name}`, shape: hms.shape, sleeve,
    tray: image("vtc-care-tray", tray),
    bowl: image("vtc-care-bowl", base, bowl.filter),
    pan: image("vtc-care-body", open, hms.filter),
    cover: sleeve ? null : image("vtc-care-cover", closed, hms.filter),
    // 筒の中が見えるよう、替える間だけ手前の壁を透かす（wall）。inside は透けた奥の暗がり、over は炭を落とす口の高さ
    wall, inside: wall && el("i.vtc-care-inside"), over: lip && project(0, 0, 14.39)[1],
    // 外した蓋は受け皿へ左右を返して置く。持ち手はハガルの後ろへ隠れる
    rest: sleeve ? null : el("div.vtc-care-rest", { style: { transform: `translate(22%, 45%) scale(${-hms.scale}, ${hms.scale})` } },
      [image("vtc-care-cover", closed, hms.filter)]),
    // 器の中の熱の明かりは口の円に合わせる。はみ出すと、炭を切る線で横一直線に切れて見える。リッドは口の中の壁まで照らす。
    glow: mouth ? { left: "31%", width: "38%", top: "9%", height: "46%" } : rim ? { left: `${50 - 5 * rim.r}%`, width: `${10 * rim.r}%`, top: `${project(0, 0, rim.z)[1] - 8.5 * rim.r * Math.sin(TILT)}%`, height: `${17 * rim.r * Math.sin(TILT)}%` } : {},
    fit: `translateY(${-5 * hms.rise * Math.cos(TILT)}%) scale(${hms.scale})`,
    clip: clip ? `polygon(${[[-20, -20], [-20, clip[0][1]], ...clip, [120, clip[0][1]], [120, -20]].map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(",")})` : "",
    floor: bed.floor, project,
  };
}
