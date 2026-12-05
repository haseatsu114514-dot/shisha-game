// Blender で焼いた横向きの待機・発進・疾走。画面上の大きさは従来のラクダの座標系で指定する。
const COLS = 4;
const ROWS = 4;
const FRAME_W = 200;
const FRAME_H = 150;
const PALETTE = { player: 1, front: 0.88, closer: 1.1, steady: 0.73 };

export function prepareBlenderCamels(image, camels) {
  if (image.naturalWidth !== 1280 || image.naturalHeight !== 960) return null;
  const canvas = () => Object.assign(document.createElement("canvas"), { width: COLS * FRAME_W, height: ROWS * FRAME_H });
  const shadow = canvas();
  const base = shadow.getContext("2d", { willReadFrequently: true });
  base.drawImage(image, 0, 0, shadow.width, shadow.height);
  const source = base.getImageData(0, 0, shadow.width, shadow.height);
  base.globalCompositeOperation = "source-in";
  base.fillStyle = "#40241b";
  base.fillRect(0, 0, shadow.width, shadow.height);

  const skins = new Map();
  for (const [index, camel] of camels.entries()) {
    const atlas = canvas();
    const ctx = atlas.getContext("2d");
    const pixels = ctx.createImageData(source.width, source.height);
    const color = Number.parseInt(camel.color.slice(1), 16);
    const channels = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
    const coat = PALETTE[camel.id];
    for (let i = 0; i < source.data.length; i += 4) {
      const opacity = source.data[i + 3];
      if (!opacity) continue;
      // 布だけ青くレンダーする。青を各頭の色に写し、布目・影・縁の糸は元の明度を使う。
      const r = source.data[i], g = source.data[i + 1], b = source.data[i + 2];
      const fabric = Math.min(1, Math.max(0, (b - r - 8) / 32));
      const shade = (r * 0.21 + g * 0.72 + b * 0.07) / 166;
      for (let c = 0; c < 3; c += 1) {
        const original = source.data[i + c] * coat;
        pixels.data[i + c] = original + (channels[c] * shade - original) * fabric;
      }
      pixels.data[i + 3] = opacity;
    }
    ctx.putImageData(pixels, 0, 0);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 12px sans-serif";
    for (let frame = 0; frame < COLS * ROWS; frame += 1) {
      const { sx, sy } = atlasCell(frame);
      const { bounce } = motionPose(frame);
      const x = sx + 85, y = sy + 53 - bounce;
      ctx.fillStyle = "#fff4de";
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = "#58402e";
      ctx.stroke();
      ctx.fillStyle = index === 0 ? "#9e252e" : "#26202b";
      ctx.fillText(index === 0 ? "★" : String(index + 1), x, y + 0.5);
    }
    skins.set(camel.id, atlas);
  }
  return { skins, shadow };
}

function atlasCell(frame) {
  return { sx: frame % COLS * FRAME_W, sy: Math.floor(frame / COLS) * FRAME_H, sw: FRAME_W, sh: FRAME_H };
}

function motionPose(frame) {
  const drive = frame >= 8 ? 1 : frame >= 4 ? 0.54 : 0;
  const phase = frame >= 8 ? (frame - 8) / 8 : frame % 4 / 4;
  return { bounce: drive * (0.06 * Math.sin(phase * Math.PI * 4) + 0.038) * FRAME_W / 4.25 };
}

export function blenderCamelPose(distance, idleSeconds, launch) {
  const cycle = distance / 4.5;
  const frame = idleSeconds !== null ? Math.max(0, Math.floor(idleSeconds * 3)) % 4
    : launch ? 4 + Math.floor(cycle * 4) % 4 : 8 + Math.floor(cycle * 8) % 8;
  const { bounce } = motionPose(frame);
  return {
    ...atlasCell(frame),
    // 鞍の後ろで騎手を支え、胴の上下に合わせる。足元は従来の地面座標を使う。
    seatX: 185, seatY: 87 - bounce * 512 / FRAME_W,
  };
}
