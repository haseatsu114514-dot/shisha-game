// 歩行は立ち絵の原寸で組み、足裏を (240, 340) に揃える。タイトルと庭で同じ歩幅・同じ顔を使う。
export const PORTRAIT_WIDTH = 358;
const TAU = Math.PI * 2;
const ink = "#301a14", ginger = "#f8ac68", stripe = "#c17141", cream = "#fce8db";
const shade = "#ceb7b0";

function fur(ctx, x, y, radius) {
  const gradient = ctx.createRadialGradient(x, y, radius * .35, x, y, radius);
  gradient.addColorStop(0, "#ffb979");
  gradient.addColorStop(.74, ginger);
  gradient.addColorStop(1, "#ce7745");
  return gradient;
}

// 後ろ足、同じ側の前足、反対側の後ろ足、前足の順。
// 接地中は体が進んだ分だけ足を後ろへ送る。踏み出す時だけ足首を曲げ、肉球を浮かす。
function pawStep(phase, stride) {
  const t = phase - Math.floor(phase), stance = .61;
  if (t < stance) return { dx: stride * (stance / 2 - t), lift: 0, curl: 0 };
  const u = (t - stance) / (1 - stance);
  return {
    // 踏み切りと接地で足先の速度が途切れないよう、遊脚中も胴の進みを引く。
    dx: stride * (stance / 2 - t + u * u * (3 - 2 * u)),
    lift: 29 * Math.sin(Math.PI * u) ** 1.4,
    curl: Math.sin(u * TAU) * .24,
  };
}

export function gait(distance, progress) {
  const rounds = Math.max(1, Math.round(distance / 164));
  const phase = progress * rounds + .18;
  const feet = [0, .23, .5, .73].map(delay => pawStep(phase - delay, distance / rounds));
  return { feet, phase };
}

// 構えている間と着地で腰を落とす間は、足の位置を変えない。
export function hopAt(t) {
  const flight = Math.max(0, Math.min(1, (t - .22) / .58));
  const dip = t < .22 ? Math.sin(Math.PI * t / .22)
    : t > .8 ? Math.sin(Math.PI * (1 - t) / .2) : 0;
  return { flight, dip };
}

function paint(ctx, d, fill, line = 0) {
  const path = new Path2D(d);
  if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
  if (line) { ctx.lineWidth = line; ctx.strokeStyle = ink; ctx.stroke(path); }
  return path;
}

function tail(ctx, sway, spring) {
  ctx.save();
  ctx.translate(120, 185);
  ctx.rotate(sway + spring * .16);
  const shape = paint(ctx, "M22 -11 C-24 -11 -48 -34 -44 -80 Q-38 -119 -66 -123 C-113 -130 -101 -46 -84 -17 Q-60 32 10 35Z", fur(ctx, -65, -100, 129), 5.6);
  ctx.clip(shape);
  paint(ctx, "M-85 -120 Q-98 -14 10 22 L7 44 -117 18 -117 -123Z", "#d98956");
  paint(ctx, "M-104 -84 Q-72 -102 -38 -71 L-37 -43 Q-62 -70 -106 -54Z M-95 -23 Q-74 -46 -37 -36 L-27 -13 Q-54 -19 -80 7Z M-56 24 Q-31 -8 -15 -12 L9 -7 Q-19 12 -21 40Z", stripe);
  paint(ctx, "M-110 -96 Q-82 -114 -70 -97 L-70 -102 -61 -95 Q-53 -93 -40 -81 L-24 -141 -112 -142Z", cream);
  ctx.restore();
}

// ひざ・かかと・足先を分ける。奥の足は腹の影の中を通り、手前の足より少し上で接地する。
function leg(ctx, step, rear, far, bob) {
  const { x, y } = step;
  const cuff = x - (rear ? 10 : 4), ankle = y - 26;
  const bend = rear ? 165 + step.dx * .52 : 289 + step.dx * .54;
  const joint = (rear ? 251 : 243) + bob - step.lift * .5;
  const extension = Math.max(0, step.dx * .53);
  const thigh = rear
    ? `M99 ${182 + bob} Q90 ${221 + bob} ${bend - 53} ${joint} Q${cuff - 31} ${joint + 27} ${cuff - 17} ${ankle}`
    : `M254 ${193 + bob} C${bend - 47} ${joint - 9 + extension * .33} ${cuff - 28 - extension * .31} ${ankle - 25} ${cuff - 18} ${ankle}`;
  const shin = rear
    ? `C${cuff + 20} ${ankle - 28} ${bend + 75} ${joint + 5} 195 ${201 + bob}`
    : `C${cuff + 20} ${ankle - 33} ${bend + 42} ${joint - 12 - extension * .32} 326 ${205 + bob - extension * .48}`;
  const outline = `${thigh} Q${x - 20} ${y - 6} ${x} ${y - 6} L${cuff + 18} ${ankle} ${shin}`;
  ctx.save();
  const cap = rear ? ` Q148 ${140 + bob} 99 ${182 + bob}Z` : ` Q296 ${163 + bob - extension * .35} 254 ${193 + bob}Z`;
  const shape = paint(ctx, outline + cap, far ? "#c48157" : fur(ctx, rear ? 160 : 283, 165, 124));
  paint(ctx, outline, null, 3.4);
  ctx.clip(shape);
  // 縞は胴寄りに、白い靴下は足首寄りに置く。
  ctx.save();
  ctx.translate(rear ? 156 : 292, 221 + bob);
  ctx.rotate(-Math.atan2(cuff - (rear ? 156 : 292), ankle - 205 - bob) * .8);
  paint(ctx, "M-107 -35 Q-39 16 39 -14 L31 -9 Q70 -13 103 -24 L106 -10 Q30 23 6 6 L10 10 Q-38 12 -107 -16Z M-99 1 Q-34 45 37 20 Q11 39 -19 33 L-11 36 Q-68 39 -99 20Z", far ? "#985533" : stripe);
  ctx.restore();
  ctx.translate(cuff, ankle);
  ctx.rotate(Math.atan2((rear ? 156 : 292) - cuff, ankle - 205 - bob) * .55);
  paint(ctx, "M-160 -15 Q-61 -28 -22 -43 L-29 -36 -9 -46 -16 -38 Q7 -42 16 -48 L10 -41 Q64 -47 150 -94 L148 50 -161 50Z", far ? shade : cream);
  paint(ctx, "M-125 -92 Q-43 -84 -17 -62 L-23 -63 Q-19 -23 4 17 L-128 62Z", "#62353b30");
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  const foot = cuff - x;
  ctx.translate(foot, -26);
  ctx.rotate(step.curl);
  ctx.translate(-foot, 26);
  paint(ctx, `M${foot - 17} -26 C${foot - 15} -7 -17 0 -9 0 L13 0 C36 0 25 -25 ${foot + 18} -26`, far ? shade : cream, 3);
  paint(ctx, `M${foot - 15} -23 Q-9 -2 17 -3 Q-17 5 ${foot - 15} -23`, "#80443536");
  paint(ctx, "M6 -1 Q1 -4 3 -11 M16 -1 Q11 -5 13 -10", null, 1.6);
  ctx.restore();
}

function coat(ctx, bob) {
  ctx.save();
  ctx.translate(0, bob);
  const shape = paint(ctx, "M101 211 C80 138 135 105 189 121 Q237 130 268 118 Q310 97 354 113 C388 147 379 195 358 221 Q329 260 249 262 L254 267 Q209 267 177 253 Q109 257 102 211Z", fur(ctx, 236, 125, 177), 3.5);
  ctx.clip(shape);
  paint(ctx, "M88 176 C165 77 204 168 283 131 Q331 108 351 155 L396 72 100 63Z", "#ffdf9840");
  paint(ctx, "M120 110 Q142 131 107 184 Q152 164 150 106Z M186 107 Q144 128 154 177 L157 170 Q160 189 179 201 Q161 143 206 109Z M230 109 Q171 152 220 195 L216 186 231 196 Q197 144 254 111Z M273 103 Q211 171 274 196 Q241 148 297 105Z", stripe);
  paint(ctx, "M82 209 Q103 224 141 225 Q186 253 234 233 Q294 206 296 132 L370 113 408 260 109 296Z", "#e5995d");
  paint(ctx, "M139 268 Q231 253 261 215 L256 225 Q306 179 313 148 L317 153 322 116 L381 120 394 290 110 286Z", cream);
  paint(ctx, "M191 258 Q276 264 326 228 L320 237 368 205 345 265 221 288Z", "#dfc6bf");
  paint(ctx, "M280 122 Q287 174 313 183 L308 176 Q341 203 369 170 L378 109Z", shade);
  paint(ctx, "M314 183 Q343 198 363 183 L359 191 375 179 Q369 199 343 203 L348 199 336 202 339 198Z", "#d6bdb3");
  paint(ctx, "M315 178 L323 192 324 186 Q343 202 367 184 Q358 191 356 199 Q353 196 353 194 L339 200 342 196 Q322 200 315 178", "#fff0da");
  ctx.restore();
}

// 立ち絵の頭とひげを首の線で切り分け、目・耳・縞をそのまま使う。
function head(ctx, portrait, bob, tilt, turn) {
  ctx.save();
  ctx.translate(344 - turn * 48, 106 + bob - turn * 15);
  ctx.rotate(.18 + tilt - .3 * turn);
  ctx.scale(-1, 1);
  ctx.translate(-474, -869);
  ctx.clip(new Path2D("M360 785 H575 V933 H523 Q503 950 471 938 Q431 934 408 915 H360Z"));
  ctx.drawImage(portrait, 360, 785, 215, 166, 360, 785, 215, 166);
  ctx.restore();
}

// 跳ぶ時も同じ体のまま、踏み切った後ろ足を伸ばして前足から着く。
function jumpFeet(flight) {
  const reach = Math.sin(Math.PI * flight);
  // 後ろ足で蹴ってから腹の下に引き寄せ、前足は着地に向けて伸ばす。
  const push = Math.sin(TAU * flight);
  const paw = (dx, lift, curl) => ({ dx, lift, curl });
  return [
    paw(-32 * reach - 35 * push, 50 * reach - 19 * push, .42 * reach),
    paw(69 * reach - 16 * push, 54 * reach + 22 * push, .36 * push),
    paw(12 - 12 * reach - 24 * push, 42 * reach - 17 * push, .32 * reach),
    paw(12 + 37 * reach - 18 * push, 43 * reach + 17 * push, .23 * push),
  ];
}

export function walkCanvas(el) {
  return el("canvas.tt-walk", { width: 480, height: 368, hidden: true, "aria-hidden": "true" });
}

export function drawWalk(canvas, portrait, distance, progress, jump = null) {
  if (!portrait.naturalWidth) return false;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  const spring = jump ? Math.sin(Math.PI * jump.flight) : 0;
  const { feet, phase } = jump ? { feet: jumpFeet(jump.flight), phase: 0 } : gait(distance, progress);
  const beat = Math.sin(phase * TAU);
  feet.forEach((step, i) => {
    step.x = (i % 2 ? 314 : 142) + (i > 1 ? 16 : 0) + step.dx;
    step.y = 338 - (i > 1 ? 9 : 0) - step.lift;
  });
  const bob = jump ? 22 * jump.dip : 3 * Math.cos(phase * TAU * 2);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.lineCap = ctx.lineJoin = "round";
  if (!jump) {
    // 体の下の影とは別に、地面を踏んでいる足元を締める。
    feet.forEach(({ x, y, lift }) => {
      ctx.save();
      ctx.translate(x, y + lift);
      ctx.scale(1, .22);
      const contact = ctx.createRadialGradient(0, 0, 0, 0, 0, 40);
      contact.addColorStop(0, "#2e140e99");
      contact.addColorStop(1, "#2e140e00");
      ctx.globalAlpha = Math.max(0, 1 - lift / 20);
      ctx.fillStyle = contact;
      ctx.fillRect(-40, -40, 80, 80);
      ctx.restore();
    });
  }
  // 先に胸が上がり、頂点を越えると着地先に向かって頭が下がる。
  ctx.save();
  const pitch = jump ? -.16 * Math.sin(TAU * jump.flight) : .024 * beat;
  ctx.translate(240, 190);
  ctx.rotate(pitch);
  ctx.translate(-240, -190);
  // 歩くときは肩と腰が交互に上下しても足裏を地面に残す。
  if (!jump) for (const step of feet) {
    step.x += (step.y - 190) * pitch;
    step.y -= (step.x - 240) * pitch;
  }
  tail(ctx, .08 * beat - pitch, spring);
  leg(ctx, feet[2], true, true, bob);
  leg(ctx, feet[3], false, true, bob);
  coat(ctx, bob);
  leg(ctx, feet[0], true, false, bob);
  leg(ctx, feet[1], false, false, bob);
  // 立ち上がりと腰を下ろす直前は、顔を座り絵の中心へ寄せる。
  const turn = Math.max(0, 1 - Math.min(progress, 1 - progress) * 5);
  head(ctx, portrait, bob * .7 + 7 * spring, .018 * beat - pitch * .55 + .15 * spring, turn * turn);
  ctx.restore();
  if (canvas.hidden) canvas.hidden = false;
  return true;
}
