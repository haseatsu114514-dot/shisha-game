// 福引きと景品の札が共有する幅700の舞台。印刷の網点と、煙が重なる縁を色面で描く。
// 可動の光や泡は kuji-draw 側。ここは初回と画角の変更時だけ描き直す。
export function paintNight(g, h) {
  const pivot = h * .444;
  const feet = pivot + 425 * Math.min(1, h / 1170);
  const ink = "#151641", yellow = "#ffdc41", aqua = "#42dfee";
  g.save();
  const sky = g.createLinearGradient(0, 0, 0, feet);
  sky.addColorStop(0, "#23195c");
  sky.addColorStop(.41, "#4a3adb");
  sky.addColorStop(.76, "#3068ed");
  sky.addColorStop(1, "#42dfee");
  g.fillStyle = sky;
  g.fillRect(0, 0, 700, h);

  // 斜めに流れる天の川と網点。タイトルの裏は空ける。
  const strip = new Path2D("M-20 274 Q385 235 728 -117 L728 24 Q402 258 -20 284Z");
  g.fillStyle = "#7865ff50";
  g.fill(strip);
  g.fillStyle = "#9181ff80";
  g.beginPath();
  for (let row = 0; row < 19; row++) {
    const r = 4.7 - row * .24;
    for (let x = (row % 2) * 9; x < 710; x += 18) {
      const y = row * 12 - x * .18;
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, 2 * Math.PI);
    }
  }
  g.fill();

  // 受け皿の左右を囲む煙。奥から手前へ色をずらし、縁に逆光を残す。
  g.save();
  g.translate(0, feet);
  g.fillStyle = "#87edff";
  g.fill(new Path2D("M-20 -314 Q70 -343 97 -237 Q192 -250 238 -161 L472 -97 Q484 -257 602 -254 Q623 -371 718 -352 V70 H-20Z"));
  g.fillStyle = "#bffbff";
  g.fill(new Path2D("M-20 -199 Q46 -255 110 -150 Q192 -207 268 -55 H461 Q500 -191 594 -157 Q617 -258 722 -273 V95 H-20Z"));
  const vapor = new Path2D("M-20 -101 Q78 -156 132 -89 Q188 -128 264 -55 L475 -75 Q538 -139 606 -111 Q628 -183 720 -167 V145 H-20Z");
  g.fillStyle = "#ffffff";
  g.fill(vapor);
  const foreground = new Path2D("M-20 -48 Q31 -81 86 -41 Q136 -63 191 -20 Q440 11 559 -30 Q562 -68 629 -58 Q673 -122 723 -89 V" + h + " H-20Z");
  g.fillStyle = "#8871ff";
  g.fill(foreground);
  g.translate(0, 18);
  g.fillStyle = "#4336ac";
  g.fill(foreground);
  g.restore();

  // 手前の煙のうねりを、タップ案内の背後に潜らせる。
  g.save();
  g.translate(0, h);
  g.fillStyle = "#272265";
  g.fill(new Path2D("M-10 -220 C152 -364 358 -26 714 -281 V0 H-10Z"));
  g.fillStyle = ink;
  g.fill(new Path2D("M-10 -179 C160 -322 358 20 714 -221 V0 H-10Z"));
  g.fillStyle = "#29206a";
  g.fill(new Path2D("M-10 -127 Q147 -69 328 -90 Q170 -65 105 -4 L-10 6Z"));
  g.restore();

  const spark = new Path2D("M0 -1 Q.14 -.16 .86 0 Q.14 .16 0 1 Q-.14 .16 -.86 0 Q-.14 -.16 0 -1");
  for (const [x, y, r, color] of [
    [80, h * .06, 24, yellow], [108, h * .044, 10, "#fff"], [614, h * .19, 27, aqua],
    [178, h * .24, 10, "#fff"], [635, h * .1, 10, yellow], [49, pivot - 142, 29, "#fff"],
    [59, pivot - 193, 10, aqua], [660, pivot + 47, 19, yellow], [76, h - 114, 25, aqua],
    [116, h - 102, 11, "#fff"], [614, h - 188, 20, "#ff73bb"],
  ]) {
    g.save();
    g.translate(x, y);
    g.rotate(-.15);
    g.scale(r, r);
    g.fillStyle = color;
    g.fill(spark);
    g.restore();
  }
  g.restore();
}
