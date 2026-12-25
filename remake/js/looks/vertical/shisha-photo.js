// マイシーシャの撮影台。縦4:5の同じ原画をプレビュー、保存、共有に使う。
import { DB } from "../../core/data.js";
import { equippedRigId, rigStageName } from "../../core/home-rig-pick.js";
import { imgFileUrl } from "../../core/img-file.js";
import { toolImage, toolTint } from "./tool-art.js";
import { imageToDataUrl, loadImage } from "../../core/share-image.js";
import { equippedHandleSkin, equippedSkin, RIG_SKINS } from "../../core/tool-skins.js";
import { cardStyle, drawCard } from "./shisha-card.js";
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
  const hose = equippedSkin(owner, "hose");
  const tongs = equippedSkin(owner, "tongs");
  const mouthpiece = equippedSkin(owner, "mouthpiece");
  const tint = toolTint(tongs);
  const tongModel = tongs && !tint ? tongs.id : "silver";
  const sampleName = mouthpiece?.name ?? tongs?.name ?? "銀";
  const gear = slot => DB.equipById[owner.equip[slot]]?.name ?? "標準";
  return {
    name: skin.name, skin: skin.id, tongs: tongs?.id ?? "silver", tongModel, tint, mouthpiece,
    design: cardStyle(skin, hose, tongs, mouthpiece),
    sampleName, sampleUrl: mouthpiece?.rest ?? imgFileUrl(`tongs/${tongModel}.webp`),
    parts: [
      ["本体", rigStageName(rig)], ["ホース", hose?.name ?? "標準"],
      ["ハガル", gear("bowl")], ["ハンドル", equippedHandleSkin(owner)?.name ?? "標準"],
      ["ヒーマネ", gear("hms")], ["吸い口", mouthpiece?.name ?? "標準"],
      ["炭", gear("charcoal")], ["トング", tongs?.name ?? "銀"],
    ],
  };
}

// 写真のSVG内では外部画像を読めないため、標準のトングを埋め込んでから着色する。
async function tongImage(src, tint) {
  const image = await loadImage(src);
  if (!tint) return image;
  const svg = toolImage(imageToDataUrl(image), image.width, image.height, tint, true);
  return loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
}

export async function photoProps(owner, kit) {
  const [portrait, tongs, logo, sample] = await Promise.all([
    rigPortrait(owner), tongImage(imgFileUrl(`tongs/table/${kit.tongModel}.webp`), kit.tint),
    loadImage(imgFileUrl("ui/ui_title_logo_rich.webp")).catch(() => null),
    tongImage(kit.sampleUrl, !kit.mouthpiece && kit.tint),
    document.fonts?.ready,
  ]);
  return { ...portrait, tongs, logo, sample };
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

function equipmentList(ctx, kit, { accent }, edge) {
  const text = (str, x, y, size, color, width) => {
    ctx.font = `700 ${size}px "Suien Gothic", sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y, width);
  };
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

export function paintPhoto(canvas, kit, images, theme, background, labels, design = kit.design) {
  const { rig, pixelsPerCm, tongs } = images;
  const ctx = canvas.getContext("2d");
  const list = labels && design.list;
  const edge = list ? 1102 : 1350;
  const floor = edge - 164;
  const h = floor - (list ? 81 : 108), w = h * rig.width / rig.height;
  ctx.save();
  ctx.imageSmoothingQuality = "high";
  // 位置を卓面に揃えて切り出す。装備名の有無で織り目の細かさを変えない。
  ctx.drawImage(background, 0, edge - background.height);
  ctx.fillStyle = "#100e13";
  ctx.fillRect(0, edge, 1080, 1350 - edge);
  ctx.save();
  if (labels) ctx.translate(116, -6);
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
  ctx.restore();
  if (labels) drawCard(ctx, images, kit, theme, design);
  if (list) equipmentList(ctx, kit, theme, edge);
  ctx.restore();
}
