// 奥の並走車。カマル、リーフ、サブールの順。車体と夕陽の反射は初回だけ描き込む。
const crews = [
  { x: 318, width: 93, roof: "#fff6cb", paint: "#96c5b0", shade: "#416563", stripe: "#127164" },
  { x: 66, width: 86, roof: "#dae3de", paint: "#5983a4", shade: "#333957", stripe: "#97dbf0" },
  { x: 192, width: 90, roof: "#ffdfab", paint: "#e19c60", shade: "#944e43", stripe: "#763661" },
];
const ink = "#35222e";
const glow = "#fff1ad";

function paintCar(team, i) {
  // 車幅224、タイヤの接地は y=90。右の余白にはヘッドライトの光芒を置く。
  const canvas = document.createElement("canvas");
  canvas.width = 250;
  canvas.height = 94;
  const c = canvas.getContext("2d");
  c.translate(4, 1);
  c.lineJoin = c.lineCap = "round";
  function path(d, fill, stroke, width = 1.8) {
    const shape = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(shape);
    }
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke(shape);
    }
  }
  function disk(x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }

  c.fillStyle = "#341621ad";
  c.beginPath();
  c.ellipse(105, 88, 103, 4, 0, 0, 2 * Math.PI);
  c.fill();

  // ルーフラック付きの角形、傾斜の強いクーペ、ツートンのショートボディ。
  const body = [
    "M3 63L5 38L11 13Q12 9 25 9H124L160 36L212 41L220 49L221 69L203 76H16L3 72Z",
    "M3 61L7 39L41 15Q59 10 111 12Q133 14 165 38Q206 39 220 50L221 71L203 74H10Z",
    "M4 65L6 34L27 5H130L154 36L213 40L220 46V72L199 77H12Z",
  ][i];
  const enamel = c.createLinearGradient(0, 8, 0, 76);
  [team.roof, team.paint, team.shade, team.roof, team.paint, team.shade].forEach((color, n) =>
    enamel.addColorStop([0, 0.36, 0.43, 0.5, 0.71, 1][n], color),
  );
  path(body, enamel, ink, 3);
  if (!i) {
    path("M28 9V4H112V9M49 4V8M90 4V9", null, ink, 4);
    path("M29 2H112", null, glow);
  }
  const cabin = [
    "M10 39L18 14H121L153 39Z",
    "M18 39L45 19Q75 14 111 17Q127 18 156 39Z",
    "M13 39L30 10H126L149 39Z",
  ][i];
  const glass = c.createLinearGradient(0, 12, 0, 39);
  glass.addColorStop(0, "#281e36");
  glass.addColorStop(0.6, "#763f4c");
  glass.addColorStop(1, "#ffb05d");
  path(cabin, glass, ink, 3);
  path("M54 15L49 39M100 15V39", null, ink, 5);
  path("M28 36L49 22L46 31ZM70 36L91 21L85 32Z", "#ffbd8059");
  if (i === 2) path("M28 6H127L135 16L126 12H24Z", "#693445");
  if (i !== 1) {
    // 後席の窓を開けて無線機を掲げる。
    path("M59 39L65 26L77 29L80 36L90 31L92 39Z", i ? "#f4bc7d" : "#e1ddc6", ink);
    disk(72, 25, 6, "#cf784e");
    path("M63 33Q63 15 78 20L81 24L71 23L69 35", i ? "#552847" : "#e85034", ink);
    path("M87 35L91 21", null, ink, 3);
    disk(90, 28, 3, "#ffdf70");
  }
  path("M109 39L113 27L124 28L128 36L138 32L141 39Z", i === 2 ? "#6b354c" : "#ffe0af", ink);
  disk(121, 25, 6, "#cb644c");
  path("M108 36Q111 13 124 19L129 24L118 22L115 35Z", [glow, "#30203c", "#de4122"][i], ink);
  path("M140 38L137 31M147 39L143 33H152", null, ink, 4);
  path("M6 45L77 53L102 59H159L145 64H92L61 54L5 51Z", team.stripe);
  path("M40 47L89 53L102 56H141M151 37L212 41", null, glow);
  path("M99 41V67M153 41V57M61 46H70M108 46H118", null, "#422030b5");
  path("M2 64L220 62L222 70L198 77H19L2 72Z", "#49313e", ink);
  path("M3 65H203M68 71H151", null, "#c28c78", 2.5);

  for (const hub of [47, 177]) {
    disk(hub, 69, 21, ink);
    disk(hub, 72, 18, "#231828");
    disk(hub, 72, 12, "#614950");
    disk(hub, 72, 10, "#e0b897");
    disk(hub, 72, 7, "#604555");
    disk(hub, 72, 3, "#e1a571");
  }
  path("M5 42L14 44L11 58H4Z", "#e53223", ink);
  path("M6 46H11M207 46L219 47L218 53H211Z", glow, "#ffae49", 2);
  const flare = c.createRadialGradient(218, 49, 2, 218, 49, 20);
  flare.addColorStop(0, "#fff4a6f5");
  flare.addColorStop(1, "#ff902500");
  c.fillStyle = flare;
  c.fillRect(198, 29, 40, 40);
  path("M202 49L219 47L242 49L219 51Z", "#fff4c9");
  return canvas;
}

export function createConvoy() {
  const cars = crews.map(paintCar);
  return function draw(ctx, s, roadY, reduced) {
    // 追う相手との差を圧縮。各車の移動幅を±16（全体の移動を除く）に収めて車間を保つ。
    const sway = reduced ? 0 : Math.sin(s.t * 0.52) * 6;
    for (let i = 0; i < cars.length; i++) {
      const team = crews[i];
      const gap = s.rivals[i].distance - s.distance;
      const follow = 12 * Math.tanh(gap * 0.22);
      const drift = reduced ? 0 : 4 * Math.sin(s.t * (1.12 + i * 0.12) + 2 * i);
      const x = team.x + sway + follow + drift;
      const car = cars[i];
      const scale = team.width / 224;
      ctx.drawImage(car, x - 116 * scale, roadY - 91 * scale, car.width * scale, car.height * scale);
    }
  };
}
