// マイシーシャの撮影台。縦4:5の同じ原画をプレビュー、保存、共有に使う。
import { DB } from "../../core/data.js";
import { equippedRigId, rigStageName } from "../../core/home-rig-pick.js";
import { imgFileUrl } from "../../core/img-file.js";
import { loadImage } from "../../core/share-image.js";
import { equippedHandleSkin, equippedSkin, RIG_SKINS } from "../../core/tool-skins.js";
import { rigPortrait } from "./rig-portrait.js";

export const LOCATIONS = [
  { name: "晴れ舞台", image: "ui/awards/showcase-bg.webp", glow: "#ffc882", tint: "#2c173d", blur: 0 },
  { name: "tonari", image: "backgrounds/bg_tonari_inside_night.webp", glow: "#ffb366", tint: "#381a1e", blur: 10 },
  { name: "夕凪", image: "backgrounds/bg_dubai_beach_dusk.webp", glow: "#ffdba2", tint: "#402544", blur: 4 },
  { name: "ネオン", image: "backgrounds/bg_club_seam.webp", glow: "#c1baff", tint: "#382260", blur: 3 },
  { name: "水の都", image: "backgrounds/bg_dubai_festa.webp", glow: "#ffe28d", tint: "#164453", blur: 4 },
  { name: "紅葉橋", image: "backgrounds/bg_tokyo_benten_day.webp", glow: "#ffbe69", tint: "#6a2b1a", blur: 4 },
  ...Object.values(RIG_SKINS).map(skin => ({ ...skin.backdrop, skin: skin.id })),
];

export function photoKit(owner) {
  const rig = equippedRigId(owner);
  const skin = equippedSkin(owner, "rig") ?? RIG_SKINS[rig];
  const tongs = equippedSkin(owner, "tongs");
  const gear = slot => DB.equipById[owner.equip[slot]]?.name ?? "標準";
  return {
    name: skin.name, skin: skin.id, tongs: tongs?.id ?? "silver",
    parts: [
      ["本体", rigStageName(rig)], ["ホース", equippedSkin(owner, "hose")?.name ?? "標準"],
      ["ハガル", gear("bowl")], ["ハンドル", equippedHandleSkin(owner)?.name ?? "標準"],
      ["ヒーマネ", gear("hms")], ["吸い口", equippedSkin(owner, "mouthpiece")?.name ?? "標準"],
      ["炭", gear("charcoal")], ["トング", tongs?.name ?? "銀"],
    ],
  };
}

export async function photoProps(owner, kit) {
  const [portrait, tongs, desk, logo] = await Promise.all([
    rigPortrait(owner), loadImage(imgFileUrl(`tongs/${kit.tongs}.webp`)),
    loadImage(imgFileUrl("ui/home-lab/desk.webp")),
    loadImage(imgFileUrl("ui/ui_title_logo_rich.webp")).catch(() => null),
    document.fonts?.ready,
  ]);
  return { ...portrait, tongs, desk, logo };
}

function gradient(ctx, top, bottom, ...colors) {
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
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

// 専用背景はガラスの卓に景色が映り込む。画像の境界を少し避けて隣の絵がにじまないようにする。
function glassStage(ctx, theme, image, floor, edge) {
  const horizon = floor - 136;
  const half = image.width / 2;
  const x = (theme.tile % 2) * half + 4, y = Math.floor(theme.tile / 2) * half + 4;
  const height = Math.max(horizon, 930);
  const top = (horizon - height) * 0.4;
  ctx.save();
  ctx.filter = "blur(2px)";
  ctx.drawImage(image, x, y, half - 8, half - 8, -6, top - 6, 1092, height + 12);
  ctx.restore();
  ctx.fillStyle = gradient(ctx, 0, horizon, "#0b0619bb", theme.tint + "25", theme.tint + "14", theme.tint + "55");
  ctx.fillRect(0, 0, 1080, horizon);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizon, 1080, edge - horizon);
  ctx.clip();
  ctx.translate(0, horizon);
  ctx.scale(1, -0.73);
  ctx.filter = "blur(12px)";
  ctx.drawImage(image, x, y, half - 8, half - 8, -6, top - horizon - 6, 1092, height + 12);
  ctx.restore();
  ctx.fillStyle = gradient(ctx, horizon, edge, theme.tint + "87", "#0c081bcc", "#0b0617ed");
  ctx.fillRect(0, horizon, 1080, edge - horizon);
  ctx.fillStyle = theme.glow + "98";
  ctx.fillRect(0, horizon, 1080, 2);
  pool(ctx, 540, floor, 550, 159, theme.glow + "78");
}

// 景色を奥にぼかす。卓面の奥行きに合わせてトングの角度・接地影も縮める。
function stage(ctx, theme, background, desk, floor, edge) {
  if (theme.skin) return glassStage(ctx, theme, background, floor, edge);
  const horizon = floor - 185;
  const k = Math.max(1080 / background.width, horizon / background.height);
  const w = background.width * k, h = background.height * k;
  ctx.save();
  ctx.filter = theme.blur ? `blur(${theme.blur}px)` : "none";
  ctx.drawImage(background, (1080 - w) / 2, theme.blur ? (horizon - h) / 2 : 0, w, h);
  ctx.restore();
  ctx.fillStyle = gradient(ctx, 0, horizon, "#0b051497", theme.tint + "41", theme.tint + "88");
  ctx.fillRect(0, 0, 1080, horizon);
  pool(ctx, 540, horizon * 0.48, 465, horizon * 0.71, theme.glow + "48");
  ctx.drawImage(desk, 0, 0, desk.width, desk.height * 0.54, 0, horizon, 1080, edge - horizon);
  ctx.fillStyle = gradient(ctx, horizon, edge, "#0c0713c9", theme.tint + "a8", "#11091bdf");
  ctx.fillRect(0, horizon, 1080, edge - horizon);
  pool(ctx, 540, floor + 5, 560, 170, theme.glow + "69");
  // 舞台中央は金縁の楕円台。
  if (!theme.blur) {
    ctx.beginPath();
    ctx.ellipse(540, floor - 73, 481, 108, 0, 0, 2 * Math.PI);
    ctx.fillStyle = gradient(ctx, horizon, floor + 95, "#271633", "#6c3b4a", "#241329");
    ctx.shadowBlur = 22;
    ctx.shadowColor = "#10091d";
    ctx.shadowOffsetY = 18;
    ctx.fill();
    ctx.shadowOffsetY = 0;
    ctx.shadowColor = theme.glow;
    ctx.lineWidth = 4;
    ctx.strokeStyle = theme.glow;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}

function caption(ctx, kit, logo, accent, edge) {
  const text = (str, x, y, size, color, width) => {
    ctx.font = `700 ${size}px "Suien Gothic", sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y, width);
  };
  if (logo) ctx.drawImage(logo, 48, 47, 226, 226 * logo.height / logo.width);
  else text("水煙前線", 48, 101, 51, "#fffaf1", 230);
  ctx.textAlign = "right";
  text("M Y   S H I S H A", 1031, 69, 25, accent, 290);
  text(kit.name, 1031, 132, 53, "#fffafa", 316);
  ctx.textAlign = "left";
  ctx.fillStyle = "#180f20";
  ctx.fillRect(0, edge, 1080, 1350 - edge);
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

export function paintPhoto(canvas, kit, { rig, pixelsPerCm, tongs, desk, logo }, theme, background, labels) {
  const ctx = canvas.getContext("2d");
  const edge = labels ? 1102 : 1350;
  const floor = edge - 192;
  const h = floor - (labels ? 53 : 80), w = h * rig.width / rig.height;
  ctx.save();
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = theme.tint;
  ctx.fillRect(0, 0, 1080, 1350);
  stage(ctx, theme, background, desk, floor, edge);
  pool(ctx, 540, floor - 30, w * 0.6, 74, "#0d0515e3");
  pool(ctx, 540, floor - 12, w * 0.52, 32, "#140817c0");
  ctx.shadowColor = "#0904148f";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 9;
  ctx.drawImage(rig, 540 - w / 2, floor - h, w, h);
  ctx.save();
  // tong-designs/render.py の撮影幅（余白込み）。銀も全長約24cm、紅玉は革ひも込み。
  const frameCm = kit.tongs === "ruby" ? 29 : 25.9;
  const tongWidth = frameCm * pixelsPerCm * h / rig.height;
  const tongHeight = tongWidth * tongs.height / tongs.width * 0.6; // 卓上の奥行き方向を短縮
  ctx.translate(540, floor + 108);
  ctx.rotate(-0.078);
  ctx.shadowColor = "#090411d9";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 4;
  ctx.drawImage(tongs, -tongWidth / 2, -tongHeight / 2, tongWidth, tongHeight);
  ctx.restore();
  ctx.shadowColor = "transparent";
  if (labels) caption(ctx, kit, logo, theme.glow, edge);
  ctx.restore();
}
