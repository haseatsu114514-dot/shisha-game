// 夜の売り場。抽選器と受取札が同じ景色を使う。照明・星の配置は固定しゲームの乱数を消費しない。
export function paintNight(g, h) {
  const floor = .444 * h + 315 * Math.min(1, h / 1170);
  const grad = (gradient, ...colors) => {
    colors.forEach((c, i) => gradient.addColorStop(i / (colors.length - 1), c));
    return gradient;
  };
  const fade = (y, height, ...colors) => grad(g.createLinearGradient(0, y, 0, y + height), ...colors);
  function light(x, y, r, color) {
    g.fillStyle = grad(g.createRadialGradient(x, y, 0, x, y, r), color + "c9", color + "25", color + "00");
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function shape(d, color, stroke, width = 1) {
    const path = new Path2D(d);
    if (color) { g.fillStyle = color; g.fill(path); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(path); }
  }
  function dot(x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.save();
  g.fillStyle = fade(0, floor, "#08081e", "#171537", "#173356", "#117384", "#db835a");
  g.fillRect(0, 0, 700, h);
  light(356, floor - 310, 395, "#65f8ed");
  for (let i = 0; i < 185; i++) {
    const x = (i * 137.4) % 700, y = (Math.sin(i * 17) + 1) * floor * .44;
    const r = i % 8 ? 1 + (i % 4) * .36 : 3;
    if (i % 8 === 0) light(x, y, 19, "#f8b858");
    dot(x, y, r, i % 3 ? "#ffeecb90" : "#c7f6ffbb");
  }
  // 奥に並ぶ屋根と窓灯り。
  for (const side of [-1, 1]) {
    g.save();
    if (side === -1) { g.translate(700, 0); g.scale(-1, 1); }
    for (const [x, base, r] of [[114, 321, 56], [18, 292, 21], [72, 207, 64], [160, 166, 24]]) {
      g.save();
      g.translate(x, floor - base);
      const ink = base > 300 ? "#294166" : "#16152f";
      g.fillStyle = ink;
      g.fillRect(-r, 0, 2 * r, base);
      g.scale(r / 50, r / 50);
      shape("M-48 1C-82 -55 -13 -61 0 -101C13 -61 82 -55 48 1Z", ink, "#efb971", 1.4);
      shape("M0 -120V-92M-56 3H56M-55 10H55", null, "#f6ca80", 2);
      dot(0, -114, 5, "#ffdc8a");
      for (let a = -36; a <= 36; a += 18) {
        g.fillStyle = "#ffd092";
        g.fillRect(a - 3, 23, 6, 18);
        light(a, 32, 16, "#ffbb61");
      }
      g.restore();
    }
    g.restore();
  }
  // 柱・金の縁取り・吊り灯。画面が短くても灯りは表題の左右へ。
  const gilding = grad(g.createLinearGradient(-40, 0, 40, 0), "#925025", "#ffe597", "#a05b2b", "#ffffbc", "#ad5c19");
  for (const side of [-1, 1]) {
    g.save();
    if (side === -1) { g.translate(700, 0); g.scale(-1, 1); }
    const arch = `M-6 -4H355C240 29 251 72 149 71Q143 115 88 118Q84 169 12 178V${floor}H-6Z`;
    shape(arch, "#18112b", "#ab7148", 6);
    g.translate(-6, -12);
    shape(arch, "#24102b", "#ffd695", 2);
    for (const [x, y, size] of [[28, h * .127, .5], [82, h * .211, .86]]) {
      g.save();
      g.translate(x, y);
      g.scale(size, size);
      shape("M0 -550V-65", null, "#ecac52", 2);
      for (let i = 0; i < 9; i++) dot(0, -75 - i * 22, i % 2 ? 2 : 4, "#ffeac1");
      light(0, 0, 145, "#ff9624");
      shape("M0 -81L8 -60Q15 -46 33 -39L24 35Q0 55 0 87Q0 55 -24 35L-33 -39Q-13 -48 0 -81Z", gilding, "#8b4b22", 3);
      shape("M-30 -33H30L21 30H-21Z", fade(-34, 65, "#ffa039", "#fffeca", "#ffd263"));
      shape("M-34 -38H34M-27 34H27M0 -33L-13 0L0 30L13 0Z", null, "#9d481a", 4);
      light(0, 0, 62, "#ffdc73");
      shape("M0 -27Q0 0 15 0Q0 0 0 27Q0 0 -15 0Q0 0 0 -27Z", "#fff");
      dot(0, 92, 5, "#ffe097");
      g.restore();
    }
    g.restore();
  }
  // 卓上の紋と琥珀の照り返し。
  g.fillStyle = fade(floor, h - floor, "#6c362f", "#1c101e", "#0b0817", "#090917");
  g.fillRect(0, floor, 700, h - floor);
  for (const r of [400, 426, 436, 510, 513]) {
    g.beginPath();
    g.ellipse(350, floor + 58, r, .32 * r, 0, 0, Math.PI * 2);
    g.strokeStyle = "#edac6a66";
    g.lineWidth = r === 426 ? 6 : 2;
    g.stroke();
  }
  for (const x of [12, 688]) light(x, floor + 7, 160, "#ffa95f");
  for (let i = 0; i < 44; i++) {
    const x = (i * 233.4) % 700, y = floor + (h - floor) * (.54 + .45 * Math.cos(i * 5.2));
    dot(x, y, 1 + i % 4, "#fbbe6d61");
    if (i % 4 === 2) light(x, y, 18, "#f38d29");
  }
  g.restore();
}
