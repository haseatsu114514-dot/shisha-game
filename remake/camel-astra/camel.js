// 疾走の1周期。地面を蹴る足は後ろへ、空中の足は関節を折って前へ運ぶ。
// 胴と首は別の支点、手前と奥の脚は別の位相。布と馬具の細部は最初に焼く。
const TAU = 2 * Math.PI;
const ink = "#421f31",
  gold = "#ffd368",
  light = "#fff2b5";

function paint(width, height, draw) {
  const sheet = document.createElement("canvas");
  sheet.width = width * 2;
  sheet.height = height * 2;
  const c = sheet.getContext("2d");
  c.scale(2, 2);
  c.lineJoin = c.lineCap = "round";
  const path = (d, color, stroke, w = 1.8) => {
    const p = new Path2D(d);
    if (color) {
      c.fillStyle = color;
      c.fill(p);
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = w;
      c.stroke(p);
    }
  };
  draw(path, c);
  return sheet;
}

export function createCamel(rival) {
  const fur = rival ? "#b3623b" : "#f1a34c";
  const sun = rival ? "#ef9a52" : "#ffdc85";
  const mid = rival ? "#803f3b" : "#c26432";
  const shade = rival ? "#542b39" : "#883e30";
  const cloth = rival ? "#057585" : "#d92134";
  const edge = rival ? "#52ffe5" : "#ff6146";
  const fold = rival ? "#073956" : "#811331";
  const body = paint(184, 130, (p, c) => {
    p(
      "M53 78 C53 56 70 54 83 52 Q104 19 119 33 Q132 40 145 57 C181 61 171 101 158 108 Q153 113 146 110 Q120 119 93 110 L79 104 Q51 103 53 78Z",
      fur,
      ink,
      3,
    );
    p("M58 69 Q63 58 86 55 L93 71 Q69 63 58 69 M136 83 L145 61 L161 65 Q153 66 150 79Z", sun);
    p("M67 86 Q91 102 135 94 L153 78 L160 103 Q138 118 97 109Z", mid);
    p("M85 98 Q116 113 145 101 Q136 117 98 109Z", shade);
    p("M123 66 Q123 94 131 111 L138 110 L130 67Z", fold, ink);
    p("M144 59 L160 65 L151 94 L144 88Z", fold, ink);
    p("M61 60 Q77 56 88 42 Q111 19 126 37 L145 60 L139 90 Q103 93 71 83Z", cloth, ink, 3);
    p("M63 61 Q83 55 94 42 L83 64 L124 38 L141 57 Q119 48 86 72Z", edge);
    p("M64 63 L82 81 L90 49 L92 79 L139 65 L138 88 Q100 90 72 82Z", fold);
    p("M66 62 L73 80 Q103 88 136 87 L141 60 M70 61 L76 75 Q102 82 133 82 L137 59", null, gold, 2.3);
    for (let i = 0; i < 8; i++) {
      const x = 76 + i * 8,
        y = 82 + 7 * Math.sin(i * 0.25);
      p("M" + x + " " + y + "l-3 6 5 1Z", gold, fold, 1);
    }
    p("M83 60 L99 45 L121 45 L128 73 L103 81 L89 76Z", cloth);
    p("M86 61 L105 44 L127 62 L107 81Z", light, ink, 2);
    c.font = "italic 900 26px sans-serif";
    c.textAlign = "center";
    c.fillStyle = ink;
    c.fillText(rival ? "2" : "1", 106, 72);
    // スピーカーと通信機
    p("M92 39 L95 14 L119 14 L125 38Z", ink, ink, 2);
    p("M99 16 L118 16 L121 32 L98 31Z", "#ffeac0");
    p("M93 25 L121 26 L123 33 L94 33Z", cloth);
    p("M115 18 L127 14 L129 27 L115 24Z", "#556074", ink);
    p("M99 19 L106 19 M99 22 L106 22 M96 15 L91 2", null, ink, 2);
    p("M92 35 L124 36", null, gold, 2);
  });
  const neck = paint(120, 126, (p) => {
    p(
      "M6 68 Q24 70 37 52 C44 43 48 29 59 21 L55 9 Q64 6 67 16 Q79 10 88 18 L103 20 Q114 23 111 33 Q109 39 91 37 Q83 44 74 40 C70 52 66 75 48 90 Q31 104 6 96",
      fur,
      ink,
      3,
    );
    p("M4 87 C36 95 60 65 68 36 L89 34 L85 40 L73 39 C66 74 44 104 6 95Z", mid);
    p("M9 72 Q36 74 56 36 Q50 71 29 81Z M60 26 L60 19 Q78 10 89 21 L105 23 L109 27 Q82 19 60 26Z", sun);
    p("M47 90 Q63 69 71 39 L83 40 L73 41 Q66 78 47 90Z M58 12 L64 18 L61 20Z", shade);
    p("M88 23 Q108 20 110 28 L108 34 L91 36 L84 31Z", sun);
    p("M98 26 Q102 22 106 27 L102 28Z M97 32 Q104 33 112 30 L110 33Z M68 23 Q75 20 81 24 Q74 35 68 23", ink);
    p("M73 24 L75 24", null, "white", 1.7);
    p("M62 19 Q64 36 73 43 M68 34 L93 32 M92 20 L96 37", null, ink, 5.8);
    p("M62 19 Q64 36 73 43 M68 34 L93 32 M92 20 L96 37", null, cloth, 3.8);
    p("M65 34 L69 30 L73 34 L69 38Z M94 30 L97 32 L94 35 L91 32Z", gold, shade, 1);
    p("M9 64 Q28 86 24 99", null, fold, 7);
    p("M9 64 Q28 86 24 99", null, edge, 4);
    p("M14 75 L22 73 M18 85 L25 83 M21 94 L27 92", null, gold, 3);
    p("M63 23 Q50 18 43 37 L48 35 L36 48 L47 43 L42 53 L55 39Z", shade);
    p("M62 22 Q54 19 43 35", null, sun, 2);
  });

  function leg(c, phase, front, near, bounce, motion) {
    const a = phase * TAU;
    const x = front ? 149 : 70,
      y = (front ? 85 : 80) + bounce;
    const step = Math.sin(a);
    const bend = Math.max(0, -Math.cos(a));
    const reach = (near ? 6 : -6) - motion * step * 66;
    const lift = motion * (24 * step * step + 49 * bend);
    const footX = x + reach,
      footY = 184 - lift;
    const angle = front ? 1 : -1;
    const kneeX = x + reach * 0.46 + angle * (4 + 27 * bend * motion);
    const kneeY = y + (footY - y) * 0.54 + motion * 13 * bend;
    const ankleX = footX - 6 - motion * bend * angle * 11;
    const ankleY = footY - 12;
    const segment = (ax, ay, bx, by, w, e) => {
      const dx = bx - ax,
        dy = by - ay,
        len = Math.hypot(dx, dy) || 1;
      const u = dy / len,
        v = -dx / len;
      c.beginPath();
      c.moveTo(ax - u * w, ay - v * w);
      c.quadraticCurveTo((ax + bx) / 2 - u * e, (ay + by) / 2 - v * e, bx - u * e, by - v * e);
      c.lineTo(bx + u * e, by + v * e);
      c.lineTo(ax + u * w, ay + v * w);
      c.closePath();
      c.strokeStyle = ink;
      c.lineWidth = 3.6;
      c.stroke();
      c.fillStyle = near ? mid : shade;
      c.fill();
      if (near) {
        c.beginPath();
        c.moveTo(ax, ay);
        c.lineTo(bx, by);
        c.lineTo(ax + u * w, ay + v * w);
        c.fillStyle = fur;
        c.fill();
      }
    };
    segment(kneeX, kneeY, ankleX, ankleY, 4.8, 2.4);
    segment(ankleX, ankleY, footX, footY, 3.7, 3);
    segment(x, y, kneeX, kneeY, 12, 4.8);
    c.beginPath();
    c.ellipse(footX + 4, footY, 9, 4.2, -0.12 + motion * 0.85 * bend, 0, TAU);
    c.fillStyle = ink;
    c.fill();
    c.beginPath();
    c.arc(kneeX, kneeY, 4.6, 0, TAU);
    c.fillStyle = near ? mid : shade;
    c.fill();
    c.beginPath();
    c.arc(x, y, 12, 0, TAU);
    c.fillStyle = near ? fur : shade;
    c.fill();
    if (near) {
      c.beginPath();
      c.arc(x + 1, y, 10, -1.6, -0.18);
      c.strokeStyle = sun;
      c.lineWidth = 2;
      c.stroke();
    }
  }

  return (c, x, ground, scale, meters, speed, t, boost, voice) => {
    const phase = meters / 6.8 + (rival ? 0.3 : 0);
    const motion = Math.min(1, speed / 14);
    const bounce = 5 * Math.sin(phase * TAU * 2) * motion + Math.sin(t * 4);
    c.save();
    c.translate(x, ground);
    c.scale(scale, scale);
    c.translate(-128, -188);
    c.lineCap = c.lineJoin = "round";
    leg(c, phase + 0.14, true, false, bounce, motion);
    leg(c, phase + 0.63, false, false, bounce, motion);
    c.save();
    c.translate(0, bounce);
    c.beginPath();
    c.moveTo(58, 66);
    c.bezierCurveTo(40, 60, 34, 92 + 12 * Math.sin(phase * TAU), 7, 75 + 8 * Math.sin(phase * TAU));
    c.strokeStyle = ink;
    c.lineWidth = 6;
    c.stroke();
    c.strokeStyle = mid;
    c.lineWidth = 3;
    c.stroke();
    c.drawImage(body, 0, 0, 184, 130);
    c.translate(140, 82);
    c.rotate(0.065 * motion * Math.sin(phase * TAU + 0.9) + (boost ? 0.055 : 0) - voice * 0.09);
    c.drawImage(neck, -6, -82, 120, 126);
    c.beginPath();
    c.moveTo(63, -48);
    c.quadraticCurveTo(26, -35 + 9 * Math.sin(t * 12), -18, -50);
    c.strokeStyle = fold;
    c.lineWidth = 2;
    c.stroke();
    // 鼻革に結んだ房が、走るほど後ろへなびく。
    const flutter = Math.sin(19 * t) * 4;
    const end = 52 - motion * 22;
    c.beginPath();
    c.moveTo(63, -47);
    c.quadraticCurveTo(55, -38, end, -34 + flutter);
    c.strokeStyle = cloth;
    c.lineWidth = 2.5;
    c.stroke();
    c.beginPath();
    c.moveTo(end, -34 + flutter);
    c.lineTo(end - 11, -29 + flutter);
    c.lineTo(end - 8, -39 + flutter);
    c.closePath();
    c.fillStyle = cloth;
    c.fill();
    c.beginPath();
    c.arc(end, -34 + flutter, 2, 0, TAU);
    c.fillStyle = gold;
    c.fill();
    c.restore();
    leg(c, phase + 0.48, false, true, bounce, motion);
    leg(c, phase, true, true, bounce, motion);
    if (boost) {
      const a = t * 22,
        end = 95 - 49 * Math.cos(a);
      c.beginPath();
      c.moveTo(98, 23 + bounce);
      c.quadraticCurveTo(end, 19 + bounce - 39 * Math.sin(a), end - 24, 21 + bounce - 32 * Math.sin(a - 0.5));
      c.lineWidth = 3;
      c.strokeStyle = ink;
      c.stroke();
      c.lineWidth = 1.4;
      c.strokeStyle = light;
      c.stroke();
    }
    c.restore();
  };
}
