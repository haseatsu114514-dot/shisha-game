// マイシーシャの撮影台。縦4:5の同じ原画をプレビュー、保存、共有に使う。
import { DB } from "../../core/data.js";
import { equippedRigId, rigStageName } from "../../core/home-rig-pick.js";
import { imgFileUrl } from "../../core/img-file.js";
import { loadImage } from "../../core/share-image.js";
import { equippedHandleSkin, equippedSkin, RIG_SKINS } from "../../core/tool-skins.js";
import { rigPortrait } from "./rig-portrait.js";

export const SWATCH_COLS = 6;
export const LOCATIONS = [
  { name: "墨壁", material: "sumi", accent: "#d9d2c9" },
  { name: "生成り", material: "linen", accent: "#f8dfae", light: true },
  { name: "紺綾", material: "twill", accent: "#afcbea" },
  { name: "赤土", material: "clay", accent: "#ffd0ae" },
  { name: "白磁", material: "porcelain", accent: "#dce8f3", light: true },
  { name: "青磁", material: "celadon", accent: "#c0ebda", light: true },
  ...Object.values(RIG_SKINS).map(skin => ({ ...skin.backdrop, skin: skin.id })),
].map((scene, index) => ({ ...scene, index, image: `ui/my-shisha/${scene.material}.webp` }));

export function photoKit(owner) {
  const rig = equippedRigId(owner);
  const skin = equippedSkin(owner, "rig") ?? RIG_SKINS[rig];
  const tongs = equippedSkin(owner, "tongs");
  const mouthpiece = equippedSkin(owner, "mouthpiece");
  const gear = slot => DB.equipById[owner.equip[slot]]?.name ?? "標準";
  return {
    name: skin.name, skin: skin.id, tongs: tongs?.id ?? "silver", mouthpiece,
    parts: [
      ["本体", rigStageName(rig)], ["ホース", equippedSkin(owner, "hose")?.name ?? "標準"],
      ["ハガル", gear("bowl")], ["ハンドル", equippedHandleSkin(owner)?.name ?? "標準"],
      ["ヒーマネ", gear("hms")], ["吸い口", mouthpiece?.name ?? "標準"],
      ["炭", gear("charcoal")], ["トング", tongs?.name ?? "銀"],
    ],
  };
}

export async function photoProps(owner, kit) {
  const [portrait, tongs, logo, tip] = await Promise.all([
    rigPortrait(owner), loadImage(imgFileUrl(`tongs/table/${kit.tongs}.webp`)),
    loadImage(imgFileUrl("ui/ui_title_logo_rich.webp")).catch(() => null),
    kit.mouthpiece && loadImage(kit.mouthpiece.rest),
    document.fonts?.ready,
  ]);
  return { ...portrait, tongs, logo, tip };
}

function pool(ctx, x, y, rx, ry, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, "transparent");
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

// 明るい素材用。Canvasのfilterが使えない端末でもロゴの透過部分を保つ。
function inkLogo(logo, ink) {
  const stamp = document.createElement("canvas");
  stamp.width = 226;
  stamp.height = Math.round(stamp.width * logo.height / logo.width);
  const ctx = stamp.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(logo, 0, 0, stamp.width, stamp.height);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, stamp.width, stamp.height);
  return stamp;
}

function caption(ctx, kit, logo, { light, accent }, edge) {
  const text = (str, x, y, size, color, width) => {
    ctx.font = `700 ${size}px "Suien Gothic", sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y, width);
  };
  const ink = light ? "#2b2529" : "#fffaf8";
  ctx.save();
  const shade = light ? "#fffaf242" : "#100c1a75";
  pool(ctx, 100, 39, 364, 244, shade);
  pool(ctx, 989, 58, 375, 246, shade);
  ctx.shadowOffsetY = 1;
  ctx.shadowColor = light ? "#fffaf282" : "#0c0916ba";
  ctx.shadowBlur = 6;
  if (logo) ctx.drawImage(light ? inkLogo(logo, ink) : logo, 48, 47, 226, 226 * logo.height / logo.width);
  else text("水煙前線", 48, 101, 51, ink, 230);
  ctx.textAlign = "right";
  text("M Y   S H I S H A", 1031, 69, 25, light ? ink : accent, 290);
  text(kit.name, 1031, 132, 53, ink, 316);
  ctx.restore();
  ctx.fillStyle = accent;
  ctx.fillRect(44, edge, 992, 3);
  ctx.fillStyle = "#ffffff26";
  ctx.fillRect(601, edge + 33, 2, 181);
  kit.parts.forEach(([key, name], i) => {
    const x = i % 2 ? 645 : 44;
    const y = edge + 57 + Math.floor(i / 2) * 52;
    text(key, x, y, 27, accent, 120);
    const max = i % 2 ? 260 : 399;
    const size = name.length > 12 ? 28 : 34;
    text(name, x + 135, y, size, "#fff9f4", max);
  });
}

// 実寸の吸い口は卓上に残し、余白には正面の意匠だけを大きく写す。タップ判定も同じ円を使う。
export const TIP_WINDOW = { x: 180, y: 466, radius: 132 };

function tipWindow(ctx, tip, name, { light, accent }) {
  const { x, y, radius } = TIP_WINDOW;
  const ink = light ? "#302633" : "#fffaf5";
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(-32, -49, 0, 0, 0, radius);
  glow.addColorStop(0, "#fffaf3ed");
  glow.addColorStop(1, light ? "#ffffff6e" : accent + "70");
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = glow;
  ctx.fill();
  ctx.strokeStyle = light ? "#ffffffcc" : accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  // 卓上と同じ原画を使い、下半分の接続部を円の下へ抜く。
  ctx.shadowColor = "#17142755";
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 6;
  ctx.drawImage(tip, -76, -131, 152, 401);
  ctx.restore();
  pool(ctx, 0, 166, 219, 56, light ? "#fffaf1b0" : "#090515bb");
  ctx.font = '700 33px "Suien Gothic", sans-serif';
  ctx.textAlign = "center";
  ctx.fillStyle = ink;
  ctx.fillText(name, 0, 184, 298);
  ctx.restore();
}

export function paintPhoto(canvas, kit, { rig, pixelsPerCm, tongs, logo, tip }, theme, background, labels) {
  const ctx = canvas.getContext("2d");
  const edge = labels ? 1102 : 1350;
  const floor = edge - 164;
  const h = floor - (labels ? 81 : 108), w = h * rig.width / rig.height;
  ctx.save();
  ctx.imageSmoothingQuality = "high";
  // 位置を卓面に揃えて切り出す。装備名の有無で織り目の細かさを変えない。
  ctx.drawImage(background, 0, edge - background.height);
  ctx.fillStyle = "#100e13";
  ctx.fillRect(0, edge, 1080, 1350 - edge);
  // 右奥に伸びる薄い影と、台・ホースの下に落ちる短い接地影。
  pool(ctx, 540 + w * .24, floor - 39, w * .77, 55, "#0e091063");
  pool(ctx, 540, floor - 27, w * .56, 49, "#100b12a6");
  pool(ctx, 540, floor - 13, w * .53, 24, "#110e14b8");
  ctx.shadowColor = "#09041438";
  ctx.shadowBlur = 13;
  ctx.shadowOffsetY = 6;
  ctx.drawImage(rig, 540 - w / 2, floor - h, w, h);
  // table.py で台と同じ角度・照明で撮影した幅32cmの原画。卓への影も含む。
  ctx.shadowColor = "transparent";
  const cm = pixelsPerCm * h / rig.height;
  const tongWidth = 32 * cm, tongHeight = tongWidth * tongs.height / tongs.width;
  ctx.drawImage(tongs, 540 + 4 * cm - tongWidth / 2, floor + 4.4 * cm - tongHeight / 2, tongWidth, tongHeight);
  if (labels) {
    caption(ctx, kit, logo, theme, edge);
    if (tip) tipWindow(ctx, tip, kit.mouthpiece.name, theme);
  }
  ctx.restore();
}
