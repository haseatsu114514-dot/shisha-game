// 車幅500、接地面y=220。車体と車輪は初回だけ描き、路面からの突き上げを車体だけに伝える。
const axles = [106, 396];
const ink = "#211932";
const gold = "#ffbe45";
const white = "#fff9da";
const red = "#e42c21";

function sprite(width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  g.lineJoin = g.lineCap = "round";
  paint(g, (d, fill, stroke, line = 2) => {
    const p = new Path2D(d);
    if (fill) {
      g.fillStyle = fill;
      g.fill(p);
    }
    if (stroke) {
      g.lineWidth = line;
      g.strokeStyle = stroke;
      g.stroke(p);
    }
  });
  return canvas;
}

function passengers(path) {
  // 運転席のハリール。グトラ、日に焼けた頬、白髭、ハンドルにかけた腕。
  path("M325 69L310 94", null, ink, 7);
  path("M261 96L264 60L276 45L289 51L282 73L293 96", "#c37e49", ink);
  path("M266 48L288 46L292 58L296 63L292 65L290 73L276 72Z", "#c97941", ink);
  path("M276 60L284 65L293 65L290 75L280 75L274 67Z", "#91817c");
  path("M282 66L289 65M284 73L288 73", null, white);
  path("M281 55L292 56M286 58H288", null, ink, 3);
  path("M248 95L258 56Q256 36 279 38Q291 38 293 50L272 53L275 72L262 95", "#ffe6bb", ink);
  path("M253 84L266 52M258 47L274 49L290 44M267 40L283 51M262 60L271 66M257 73L269 79", null, "#cf4433", 4);
  path("M260 89Q275 68 285 80L303 85L315 78L321 86L311 94L271 96", white, ink);
  path("M312 81L316 74L325 75L327 80L321 86Z", "#dd915c", ink);
  // 後席のはじめ。黒いキャップとパーカーを、反対側の窓から差す夕陽で縁取る。
  path("M112 80L117 41H218L217 79L189 88Z", "#ffa551");
  path("M115 58L217 47L215 54L197 56L216 56L215 65L112 70Z", "#ffdb7a");
  path("M131 98L135 80L153 72L156 63L171 72L169 79L183 96Z", "#f39758", ink);
  path("M149 46L179 47L180 58L184 63L180 65L178 75L172 77L154 68Z", "#ffbf7a", ink);
  path("M177 51L180 59L182 63L178 64L175 73L169 72L169 57", "#ffdfa0");
  path("M169 56L178 58M175 60V62M174 68H178", null, ink);
  path("M144 75L137 62L132 65L136 50L173 46L181 54L173 52L172 56L166 51L161 65L155 59L156 70L149 68Z", "#11101d");
  path("M134 55Q134 32 155 33Q174 31 180 46L196 53L166 50Z", "#1a1722", ink, 3);
  path("M137 51Q144 33 164 36Q155 38 153 48Z", "#474552");
  path("M171 37Q179 41 180 45L196 52M133 53Q138 33 151 33", null, "#ffd784", 3);
  path("M163 45Q168 43 165 38", null, "#bda995");
  path("M129 98L132 87Q123 63 147 71L166 83L173 79L184 97Z", "#1d1827", ink);
  path("M131 84L129 78Q132 63 152 74L165 84M168 85L170 94", null, "#ffbd65", 3);
  path("M133 76L146 74L158 83L143 82Z", "#4b4758");
  path("M208 82L216 50", null, ink, 4);
  path("M195 90L197 69L219 72L213 98Z", "#f02f1c", ink, 3);
  path("M201 75L213 77", null, white, 3);
  path("M181 94L192 89L198 80L206 85L203 94L196 96L182 105Z", "#ffb56b", ink, 3);
  path("M140 81Q151 74 164 91L173 97L189 88L195 99L173 113L149 108L137 99Z", "#201c29", ink, 3);
  path("M138 85Q148 77 164 94L174 99L189 90", null, "#ffcd80", 3);
  path("M142 94L158 89L152 96L172 105L162 106Z", "#504858");
}

function body(g, path) {
  // ルーフラック、補助灯と夕陽の照り返し。
  path("M47 21L38 10H251L265 20M67 11V19M202 10V19", null, ink, 7);
  path("M39 8H249", null, gold, 2);
  path("M251 19L258 6H280L284 19Z", "#403548", ink, 3);
  path("M277 8V16", null, white, 6);
  path(
    "M4 155L8 87L22 30Q25 22 43 20Q188 14 275 19Q294 19 307 31L370 85L464 94Q485 95 486 108L489 142L496 148L491 174L465 185L45 186L5 173Z",
    "#f4e3cd",
    ink,
    5,
  );
  path("M7 122L16 79L28 28Q47 18 280 21L302 30L367 87L469 97L481 105L367 96L286 36L33 36L20 97Z", white);
  path("M14 85L23 31Q22 20 71 20L277 18Q294 20 309 33L369 85L471 95", null, "#ffe896", 4);
  path("M13 91L30 33Q41 26 277 27Q293 27 304 39L359 90L361 98H13Z", ink, ink);
  const glass = g.createLinearGradient(0, 32, 0, 96);
  glass.addColorStop(0, "#1c2033");
  glass.addColorStop(0.6, "#155068");
  glass.addColorStop(1, "#ec945d");
  path("M21 91L35 37L102 35L93 91ZM110 91L117 34H226L223 91ZM243 91L245 34H276Q289 35 299 44L346 91Z", glass);
  path("M30 88L67 36L90 36L46 89ZM53 88L91 39L87 53L60 88ZM298 45L342 89L309 83Z", "#68b6be66");
  path("M12 102H351L409 110H8Z", white);
  path("M6 117L299 131L473 116L481 178L21 177L5 166Z", "#dab1a2");
  path("M21 164L469 151L478 181H43Z", "#997b84");
  // 後ろから前へ細くなるレースカラー。
  path("M7 104L105 114L219 153L378 141L344 162L164 167L15 128Z", red);
  path("M7 115L113 124L196 157L345 152L317 165L149 163L9 136Z", "#b41032");
  path("M31 101L113 109L219 145L353 129L345 139L215 150L109 115Z", gold);
  path("M142 112L153 112L217 132L330 123L321 129L216 139Z", red);
  path("M16 126L175 164H328L320 169L137 171Z", gold);
  path("M104 98L98 114M233 98L229 161L232 173M353 99L353 124M96 30L91 89", null, "#453242", 1.5);
  path("M125 108H147M247 108H269", null, ink, 6);
  path("M125 106H145M247 106H267", null, white);
  path("M120 172L349 171L341 188L145 189L135 194L115 190Z", ink);
  path("M150 179H334L328 185H155Z", "#ad8d84");
  path("M5 94L25 96L21 135L4 134Z", "#a41427", ink);
  path("M9 99H23L21 109H8ZM8 121H20V127H7Z", "#ff5633");
  path("M7 114H20", null, "#ffe39f", 5);
  path("M4 145H59L49 183L25 182L5 171ZM443 148L495 140L497 166L466 183L444 182Z", "#4e4558", ink, 4);
  path("M5 146H52M455 147L493 142", null, "#ffcf94", 4);
  path("M4 162L50 166L39 182L6 171ZM447 166L495 157L495 170L465 184H437Z", ink);
  for (const x of axles) {
    g.save();
    g.translate(x, 173);
    path("M-61 14L-55 -29Q-48 -51 -26 -55H25Q47 -51 55 -29L62 13Z", "#43344c", ink, 4);
    path("M-52 14L-49 -24Q-39 -51 0 -50Q40 -51 49 -24L54 15Z", "#181127");
    path("M-57 -26Q-51 -49 -27 -56H23Q43 -54 54 -36", null, "#ffda93", 3);
    path("M27 -53Q48 -51 55 -27L61 3", null, "#957982", 4);
    g.restore();
  }
  path("M442 106H486L487 130L462 133Z", "#65546b", ink);
  path("M450 110H486L487 124L464 126Z", "#ffffdc", gold, 3);
  path("M466 153L485 150", null, gold, 4);
  path("M345 96L329 81L317 83L318 68L345 66L349 76L343 85L354 96Z", ink, ink);
  path("M318 71L342 68L345 74L318 78Z", white);
  path("M320 79L344 76", null, gold, 3);
  const halo = g.createRadialGradient(485, 116, 4, 485, 116, 45);
  halo.addColorStop(0, "#fff89cdb");
  halo.addColorStop(1, "#ffb93400");
  g.fillStyle = halo;
  g.fillRect(440, 71, 90, 90);
  path("M459 117L483 113L488 99L491 113L539 116L490 118L488 126L486 118Z", white);
  passengers(path);
}

function wheel(g, path) {
  g.translate(48, 48);
  for (const [radius, color] of [
    [46, "#161429"],
    [41, "#332c3d"],
    [33, ink],
    [29, "#eed6ae"],
    [26, "#453449"],
    [22, "#211828"],
  ]) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(0, 0, radius, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 24; i++) {
    g.rotate(Math.PI / 12);
    path("M-5 -42L-3 -47L4 -47L2 -41Z", ink);
    if (i % 4) continue;
    path("M-4 -6L-6 -26L6 -26L4 -6Z", "#91808a");
    path("M-3 -9L-5 -25L2 -25L1 -11Z", white);
  }
  path("M-4 -8H4L9 0L4 8H-4L-9 0Z", "#35293f", "#edbb80", 3);
}

function trail(g, path) {
  const dust = g.createLinearGradient(0, 0, 210, 0);
  dust.addColorStop(0, "rgba(254,159,73,0)");
  dust.addColorStop(0.55, "#ffb45683");
  dust.addColorStop(1, "#ffda80");
  path("M0 0Q54 4 72 40Q117 35 134 61L170 74L148 58L214 97L0 97Z", dust);
  path("M0 11L93 56L83 37L192 95H0ZM125 36L154 57L138 51ZM96 24L104 24L112 32Z", dust);
  path("M0 77L155 91L138 84L213 96L0 94Z", dust);
}

export function createCar() {
  const shell = sprite(550, 200, body);
  const tire = sprite(96, 96, wheel);
  const dust = sprite(214, 97, trail);
  return function drawCar(ctx, x, y, width, distance, boost, calling) {
    const phase = distance * 1.7;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(width / 500, width / 500);
    ctx.translate(-250, -220);
    ctx.fillStyle = "#35133299";
    ctx.beginPath();
    ctx.ellipse(222, 216, 251, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(250, 173 + 2 * Math.sin(phase) + Math.sin(phase * 2.3));
    ctx.rotate(0.006 * Math.sin(phase * 0.7) - (boost ? 0.01 : 0));
    ctx.drawImage(shell, -250, -173);
    if (calling || boost) {
      const light = calling ? "#51ffdf" : "#ff4325";
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(-34, -123, 7, 0, 2 * Math.PI);
      ctx.fill();
      ctx.strokeStyle = light;
      ctx.lineWidth = 4;
      const offset = (distance * 9) % 17;
      for (let radius = 12 + offset; radius < 62; radius += 17) {
        ctx.beginPath();
        ctx.arc(-34, -123, radius, -1.55, -0.3);
        ctx.stroke();
      }
    }
    ctx.restore();
    for (const hub of axles) {
      ctx.save();
      ctx.translate(hub, 173);
      ctx.rotate(distance / 0.46);
      ctx.drawImage(tire, -48, -48);
      ctx.restore();
    }
    if (distance > 0) {
      const plume = 69 + (boost ? 30 : 0) + 7 * Math.sin(phase);
      ctx.globalAlpha *= Math.min(1, distance * 0.3);
      ctx.drawImage(dust, -148, 222 - plume, 248, plume);
      ctx.drawImage(dust, 250, 222 - plume * 0.34, 133, plume * 0.34);
      // 後輪が跳ね上げた砂。距離を基準にするので一時停止中は動かない。
      ctx.fillStyle = "#ffe797c0";
      for (let i = 0; i < 12; i++) {
        const t = (distance * 0.19 + i * 0.618) % 1;
        const lift = plume * (0.44 + ((i * 7) % 13) * 0.06);
        ctx.fillRect(85 - 264 * t, 218 - lift * t * (3.2 - 2.4 * t), 8 - 6 * t, 2 + (i % 3));
      }
    }
    ctx.restore();
  };
}
