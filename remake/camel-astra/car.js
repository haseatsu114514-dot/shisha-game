// 車体は横から見た一枚の原画。車輪の中心を固定し、ホイールだけ走行距離で回す。
const hubs = [418, 1687];
const width = 1984,
  height = 793;
export function createCar(assets) {
  const suv = new Image();
  suv.src = assets("suv.webp");
  // 普段は無線機を下げてレースを見守る。発走前の一枚絵から後席の窓だけを取る。
  const watching = new Image();
  watching.src = assets("hajime.webp");
  const windowFrame = new Path2D("M496 125Q501 119 514 119H846Q856 119 856 132V342H456Z");
  return (c, x, y, w, distance, boost, calling) => {
    const phase = distance * 1.7;
    const scale = w / width;
    c.save();
    c.translate(x - w / 2, y - height * scale);
    c.scale(scale, scale);
    c.fillStyle = "#311726ba";
    c.beginPath();
    c.ellipse(935, 774, 978, 44, 0, 0, 2 * Math.PI);
    c.fill();
    if (suv.naturalWidth) {
      // サスペンションの沈み込みをタイヤ半径より十分小さく抑える。
      c.translate(0, 5 * Math.sin(phase) + 2 * Math.sin(phase * 2.3));
      c.drawImage(suv, 0, 0, width, height);
      if (!calling && watching.naturalWidth) {
        c.save();
        c.clip(windowFrame);
        c.drawImage(watching, 128, 37, 520, 280, 450, 115, 414, 230);
        c.restore();
      }
      for (const hub of hubs) {
        c.save();
        c.translate(hub, 656);
        c.beginPath();
        c.arc(0, 0, 115, 0, 2 * Math.PI);
        c.clip();
        c.rotate(distance / 0.46);
        c.drawImage(suv, -hub, -656, width, height);
        c.restore();
      }
    }
    if (distance > 0) {
      c.save();
      c.globalAlpha *= Math.min(1, distance * 0.4);
      for (let i = 0; i < 23; i++) {
        const t = (distance * 0.22 + i * 0.618) % 1;
        const lift = (boost ? 346 : 215) * (0.48 + ((i * 7) % 13) * 0.06);
        c.fillStyle = i % 3 ? "#ffbe7c47" : "#ffdda4a1";
        c.beginPath();
        c.ellipse(
          304 - 980 * t,
          789 - lift * t * (2.5 - 1.7 * t),
          12 + (i % 3) * 67 * t,
          6 + (i % 3) * 28 * t,
          0.23,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
      c.restore();
    }
    // 無線機のアンテナから光を送る。顔や運転席には重ねない。
    if (calling || boost) {
      c.lineWidth = 16;
      c.strokeStyle = calling ? "#a4f8ec" : "#ffbd96";
      for (let radius = 40 + ((distance * 32) % 56); radius < 218; radius += 56) {
        c.beginPath();
        c.arc(755, 226, radius, -1.38, -0.39);
        c.stroke();
      }
    }
    c.restore();
  };
}
