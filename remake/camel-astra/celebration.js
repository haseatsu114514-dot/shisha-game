// 勝利カットに重ねる金細工。王冠・月桂樹・後光をまとめて1枚に焼いておく。
export function laurels(c) {
  const glow = c.createRadialGradient(0, 0, 30, 0, 0, 195);
  glow.addColorStop(0, "#fff8b5");
  glow.addColorStop(0.57, "#ffda72a6");
  glow.addColorStop(1, "#ffb32f00");
  c.fillStyle = glow;
  c.fillRect(-195, -195, 390, 390);
  c.save();
  c.fillStyle = "#fffbc453";
  const ray = new Path2D("M0 0L-6 -162L9 -162Z");
  for (let i = 0; i < 36; i++) {
    c.rotate(Math.PI / 18);
    c.fill(ray);
  }
  c.restore();
  c.lineJoin = "round";
  const metal = c.createLinearGradient(0, -198, 0, -137);
  ["#fffce1", "#ffd960", "#ff961e", "#fff78d", "#e67619"].forEach((v, i) => metal.addColorStop(i / 4, v));
  function gold(path) {
    c.strokeStyle = "#7c262e";
    c.lineWidth = 5;
    c.stroke(path);
    c.fillStyle = metal;
    c.fill(path);
    c.strokeStyle = "#fff7aa";
    c.lineWidth = 1.5;
    c.stroke(path);
  }
  gold(new Path2D("M-34 -142L-45 -183L-19 -166L0 -196L19 -166L45 -183L34 -142Z"));
  gold(new Path2D("M-36 -150Q0 -156 36 -150V-138Q0 -144 -36 -138Z"));
  for (const x of [-45, 0, 45]) {
    const tip = new Path2D();
    tip.arc(x, x ? -183 : -196, x ? 4 : 6, 0, 2 * Math.PI);
    gold(tip);
  }
  const leaf = new Path2D("M0 1Q-11 -12 0 -28Q10 -15 0 1Z");
  const fold = new Path2D("M0 0Q10 -15 0 -28Z");
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.beginPath();
    c.arc(0, 0, 165, -1.29, 1.5);
    c.strokeStyle = "#fff7b2c9";
    c.lineWidth = 1.5;
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 170, -0.08, 1.5);
    c.strokeStyle = "#8d3630";
    c.lineWidth = 5;
    c.stroke();
    c.strokeStyle = "#ffd355";
    c.lineWidth = 3;
    c.stroke();
    c.rotate(1.5);
    for (let i = 0; i < 14; i++) {
      for (const tilt of [0.66, -0.66]) {
        c.save();
        c.translate(170, 0);
        c.rotate(tilt);
        c.strokeStyle = "#882b27";
        c.lineWidth = 3;
        c.stroke(leaf);
        c.fillStyle = "#fff899";
        c.fill(leaf);
        c.fillStyle = "#f6a228";
        c.fill(fold);
        c.restore();
      }
      c.rotate(-0.12);
    }
    c.restore();
  }
  gold(new Path2D("M-21 170L-8 163L0 148L8 163L21 170L8 177L0 192L-8 177Z"));
  c.fillStyle = "#cf1538";
  c.fill(new Path2D("M0 -179L8 -167L0 -155L-8 -167Z M0 159L7 170L0 181L-7 170Z"));
  c.fillStyle = "#ffb184";
  c.fill(new Path2D("M0 -176L0 -168L-6 -167Z M0 162L0 169L-5 170Z"));
}

const paper = ["#ffda45", "#fffbd6", "#f33347", "#ff9225", "#49f7da"];

// 紙吹雪と金のきらめき。リプレイの経過秒だけで決め、中央の走る姿の後ろでは薄くする。
export function confetti(c, age) {
  for (let i = 0; i < 76; i++) {
    const x = (i * 241) % 390 - 195 + 16 * Math.sin(i + age * 5);
    const y = (i * 277 + age * (105 + (i % 7) * 24)) % 660 - 414;
    c.save();
    c.globalAlpha = Math.min(1, 0.12 + ((x * x + y * y) / 21000) ** 3, (246 - y) / 44);
    c.translate(x, y);
    c.rotate(i + age * 6);
    c.fillStyle = paper[i % paper.length];
    c.fillRect(-4, -2, i % 3 ? 7 : 11, 4 * Math.sin(i + age * 9));
    c.restore();
  }
  c.fillStyle = "#fffde4";
  for (const [x, y] of [[-45, -183], [0, -196], [45, -183], [162, 57], [0, 170], [-162, 57]]) {
    const r = 3 + 14 * Math.max(0, Math.cos(age * 9 + x * 0.03 + y * 0.04)) ** 4;
    c.beginPath();
    c.moveTo(x, y - r);
    for (const side of [1, -1]) {
      c.quadraticCurveTo(x, y, x + r * side, y);
      c.quadraticCurveTo(x, y, x, y + r * side);
    }
    c.fill();
  }
}
