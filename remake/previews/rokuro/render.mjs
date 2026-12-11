// ろくろの場面を canvas に描く（見た目だけ。判定は model.mjs）。
// 土は「回転体」として描く: 高さごとの半径（輪郭）を決め、左右の縁・上の口の楕円・挽き目の線・濡れた艶を重ねる。
// 形の数値（params）は工程が変わるたびに急に変えず、毎コマ少しずつ目標へ寄せる（ease）。崩れたときは一瞬つぶれて揺れる。
import { SHAPES, OPEN, PULL, wallProgress } from './model.mjs';
import { drawPullSection } from './guide-diagram.mjs';

const TILT = 0.26; // 上から見下ろす角度（楕円の縦横比）
const lerp = (a, b, t) => a + (b - a) * t;

// 絵（2026-12-02 オーナー「API使っていいからちゃんとろくろとか手とか見た目を整えて」。原画と指示文は asset_sources/ui/rokuro-scene-20261202/）。
// 読み込めるまでは、下の手描き（図形）で描く。
export const ART = Object.fromEntries(['wheel', 'clay', 'hand_side', 'hand_thumb'].map(name => {
  const im = new Image();
  im.decoding = 'async';
  im.src = new URL(`../../img/ui/rokuro/${name}.webp`, import.meta.url).href;
  return [name, im];
}));
const ready = im => im.complete && im.naturalWidth > 0;
/** wheel.webp の盤の上面の楕円（絵の幅・高さに対する割合）。この楕円を canvas の盤（半径 R・縦は R×TILT）に合わせて描く */
const WHEEL = { cx: 0.489, cy: 0.483, rx: 0.36, ry: 0.173 };
/** 手の絵の、指先が当たる所（絵の幅・高さに対する割合。build.py が出す） */
const HANDS = { side: { ax: 0.998, ay: 0.311 }, thumb: { ax: 0.565, ay: 0.998 } };
/** 横から添える手の長さ（U 単位）。どの工程でも同じ人の手なので、大きさを変えない */
const HAND_LEN = 0.7;
const patterns = new WeakMap();
function clayPattern(ctx) {
  if (!ready(ART.clay)) return null;
  if (!patterns.has(ctx)) patterns.set(ctx, ctx.createPattern(ART.clay, 'repeat'));
  return patterns.get(ctx);
}
const clamp01 = v => Math.min(1, Math.max(0, v));

/**
 * ハガルの形（2026-12-03 オーナー「見た目が器を作ってるのにハガルになるの違和感」）。上に器、下に細い脚（くびれて、盤の上で少し広がる）。
 * h = 全体の高さ、stem = 脚の高さ（h に対する割合）、Rb = 脚の裾、Rn = くびれ、Rc = 器の底（脚とつながる所）、Rm = 器の胴、Rt = 器の口。
 * 筒・椀・平は器の形の違い（結果の札の絵 bowl_empty_rokuro_* に合わせた）。挽き上げで、土の塊からこの形へ少しずつ寄せる（neck = 0〜1）
 */
export const HAGAL = Object.freeze({
  tsutsu: Object.freeze({ h: 2.05, stem: 0.42, Rb: 0.5, Rn: 0.3, Rc: 0.56, Rm: 0.68, Rt: 0.64 }),
  wan: Object.freeze({ h: 1.85, stem: 0.42, Rb: 0.52, Rn: 0.3, Rc: 0.52, Rm: 0.9, Rt: 0.86 }),
  hira: Object.freeze({ h: 1.6, stem: 0.5, Rb: 0.54, Rn: 0.31, Rc: 0.58, Rm: 1.04, Rt: 1.14 }),
});
/** 挽き上げを終えた時の形（形の工程で、筒・椀・平へ寄せる前） */
const PULLED = Object.freeze({ h: 1.95, stem: 0.42, Rb: 0.52, Rn: 0.31, Rc: 0.56, Rm: 0.74, Rt: 0.72 });
/** 器の底（内側）の高さ: 脚の上に、底の厚みを残す */
const cupFloorY = q => q.h * q.stem + 0.12;

/** 形の工程の位置 x（-1〜1）から、筒・椀・平のあいだを補う */
function shapeParams(x) {
  const anchors = [
    [SHAPES.tsutsu.x, HAGAL.tsutsu],
    [SHAPES.wan.x, HAGAL.wan],
    [SHAPES.hira.x, HAGAL.hira],
  ];
  if (x <= anchors[0][0]) return { ...anchors[0][1] };
  if (x >= anchors[2][0]) return { ...anchors[2][1] };
  const i = x < anchors[1][0] ? 0 : 1, [x0, a] = anchors[i], [x1, b] = anchors[i + 1], t = (x - x0) / (x1 - x0);
  return Object.fromEntries(Object.keys(a).map(k => [k, lerp(a[k], b[k], t)]));
}

/** いまの状態から、土の形の目標値 */
export function targetParams(s, fx = {}) {
  let p;
  switch (s.step) {
    case 'center': {
      const k = s.pressure;
      p = { h: 0.92 + k * 0.28, Rb: 1.08 - k * 0.12, Rm: 1.0 - k * 0.16, Rt: 0.3 - k * 0.05, dome: 1, rin: 0, floor: 0, ...LUMP };
      break;
    }
    case 'open':
      p = { h: 1.0, Rb: 1.04, Rm: 0.98, Rt: 0.62, dome: 0.35, rin: 0.1 + s.depth * 0.34, floor: s.depth * 0.82, ...LUMP };
      break;
    case 'pull': {
      // 段ごとの回数に合わせて、挽くたびに背が伸び、下がくびれて脚になる
      const count = s.cfg?.pull.count ?? PULL.count;
      const q = wallProgress(s) / count, e = PULLED;
      const h = lerp(1.0, e.h, q), Rt = lerp(0.6, e.Rt, q);
      p = { h, Rb: lerp(1.0, e.Rb, q), Rm: lerp(0.96, e.Rm, q), Rt, dome: lerp(0.3, 0, Math.min(1, q * count)), rin: Rt - lerp(0.36, 0.14, q),
        floor: h - lerp(1 - 0.82 * 0.82, cupFloorY(e), q), neck: q, stem: e.stem, Rn: e.Rn, Rc: e.Rc };
      break;
    }
    default: {
      const q = shapeParams(s.shapeX);
      p = { ...q, dome: 0, rin: q.Rt - 0.13, floor: q.h - cupFloorY(q), neck: 1 };
    }
  }
  if (fx.collapse > 0) { // 崩れた: 一瞬つぶれて横へ広がる
    const c = Math.sin(Math.min(1, fx.collapse) * Math.PI);
    p.h *= 1 - c * 0.4;
    p.Rb *= 1 + c * 0.25;
    p.Rm *= 1 + c * 0.3;
  }
  return p;
}

export function easeParams(cur, target, dt) {
  if (!cur) return { ...target };
  const k = 1 - Math.exp(-dt * 9);
  for (const key of Object.keys(target)) {
    const next = lerp(cur[key] ?? target[key], target[key], k);
    cur[key] = Math.abs(next - target[key]) < 0.0005 ? target[key] : next;
  }
  return cur;
}

/** 挽き上げの手と輪が動く高さ。器の内側の底から、口の縁の少し手前まで。 */
export function pullWallY(p, t) {
  const h = Math.max(0.2, p.h);
  const floor = Math.max(0.12, Math.min(h - 0.05, h - (p.floor || 0)));
  return lerp(floor, h, 0.06 + 0.86 * clamp01(t));
}

/** 土の塊のあいだ（芯出し・くぼみ）は脚が無い。挽き上げで寄せるハガルの脚の値を先に入れておく（工程が変わっても値が飛ばないように） */
const LUMP = Object.freeze({ neck: 0, stem: PULLED.stem, Rn: PULLED.Rn, Rc: PULLED.Rc });

/** 高さ y（0〜h）での外側の半径 */
export function radiusAt(p, y) {
  const h = Math.max(p.h, 1e-3), f = clamp01(y / h);
  const lin = (1 - f) * p.Rb + f * p.Rt + (p.Rm - (p.Rb + p.Rt) / 2) * Math.sin(Math.PI * f);
  const dome = p.Rb * Math.pow(Math.max(0, 1 - Math.pow(f, 2.2)), 0.55) + p.Rt * f * f * 0.3;
  const lump = lerp(lin, dome, p.dome || 0), neck = clamp01(p.neck || 0);
  if (neck <= 0.001) return lump;
  // ハガル: 上の器（底 Rc → 胴 Rm → 口 Rt）と、下の脚（裾 Rb → くびれ Rn → 器の底 Rc）
  const hs = h * clamp01(p.stem ?? 0.42);
  let hagal;
  if (y >= hs) {
    const g = clamp01((y - hs) / Math.max(h - hs, 1e-3));
    hagal = (1 - g) * p.Rc + g * p.Rt + (p.Rm - (p.Rc + p.Rt) / 2) * Math.sin(Math.PI * g) + (p.Rm - p.Rc) * 0.35 * Math.sin(Math.PI * Math.min(1, g * 2)) * (1 - g);
  } else {
    const g = clamp01(y / Math.max(hs, 1e-3)), waist = 0.5;
    hagal = g < waist ? p.Rn + (p.Rb - p.Rn) * Math.pow(1 - g / waist, 1.8) : p.Rn + (p.Rc - p.Rn) * Math.pow((g - waist) / (1 - waist), 1.7);
  }
  return lerp(lump, hagal, neck);
}

function ellipse(ctx, x, y, rx, ry, start = 0, end = Math.PI * 2, ccw = false) {
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, start, end, ccw);
}

function drawWheel(ctx, v, s) {
  const { cx, baseY, U } = v, R = U * 2.05;
  if (ready(ART.wheel)) {
    const im = ART.wheel, iw = im.naturalWidth, ih = im.naturalHeight, kx = R / (WHEEL.rx * iw), ky = R * TILT / (WHEEL.ry * ih);
    ctx.drawImage(im, cx - WHEEL.cx * iw * kx, baseY - WHEEL.cy * ih * ky, iw * kx, ih * ky);
    // 回っているのが分かる目印（盤の縁の刻みと、盤に残った泥水の筋）
    ctx.save();
    ctx.strokeStyle = 'rgba(60,40,30,.42)'; ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = s.angle + i * Math.PI / 4, c = Math.cos(a), sn = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(cx + c * R * 0.86, baseY + sn * R * 0.86 * TILT);
      ctx.lineTo(cx + c * R * 0.97, baseY + sn * R * 0.97 * TILT);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(150,86,56,.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ellipse(ctx, cx, baseY, U * 1.3, U * 1.3 * TILT, s.angle % (Math.PI * 2), s.angle % (Math.PI * 2) + 1.4); ctx.stroke();
    ctx.restore();
    return;
  }
  // 受け皿（水受け）
  ctx.save();
  ctx.fillStyle = '#2b2622';
  ctx.beginPath(); ellipse(ctx, cx, baseY + U * 0.28, R * 1.32, R * 1.32 * TILT + U * 0.08); ctx.fill();
  const pan = ctx.createLinearGradient(0, baseY - U * 0.1, 0, baseY + U * 0.6);
  pan.addColorStop(0, '#5d5853'); pan.addColorStop(1, '#2a2724');
  ctx.fillStyle = pan;
  ctx.beginPath(); ellipse(ctx, cx, baseY + U * 0.2, R * 1.26, R * 1.26 * TILT); ctx.fill();
  ctx.fillStyle = '#3b2f28';
  ctx.beginPath(); ellipse(ctx, cx, baseY + U * 0.2, R * 1.14, R * 1.14 * TILT); ctx.fill();
  // 回転盤（側面と上面）
  ctx.fillStyle = '#6f6a66';
  ctx.beginPath(); ellipse(ctx, cx, baseY + U * 0.12, R, R * TILT); ctx.fill();
  const top = ctx.createRadialGradient(cx - R * 0.3, baseY - R * TILT * 0.4, R * 0.1, cx, baseY, R);
  top.addColorStop(0, '#b9b2aa'); top.addColorStop(0.7, '#8d8680'); top.addColorStop(1, '#6a645f');
  ctx.fillStyle = top;
  ctx.beginPath(); ellipse(ctx, cx, baseY, R, R * TILT); ctx.fill();
  // 回転の目印（同心円の筋と、回る刻み）
  ctx.strokeStyle = 'rgba(60,52,46,.35)'; ctx.lineWidth = 1.5;
  for (const k of [0.45, 0.7, 0.9]) { ctx.beginPath(); ellipse(ctx, cx, baseY, R * k, R * k * TILT); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(40,30,24,.5)'; ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const a = s.angle + i * Math.PI / 3, c = Math.cos(a), sn = Math.sin(a);
    ctx.beginPath();
    ctx.moveTo(cx + c * R * 0.92, baseY + sn * R * 0.92 * TILT);
    ctx.lineTo(cx + c * R * 0.99, baseY + sn * R * 0.99 * TILT);
    ctx.stroke();
  }
  // 盤に残った泥水（どべ）
  ctx.fillStyle = 'rgba(120,72,48,.35)';
  ctx.beginPath(); ellipse(ctx, cx, baseY, U * 1.25, U * 1.25 * TILT); ctx.fill();
  ctx.restore();
}

function clayGradient(ctx, x0, x1, dark = 0) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, `rgb(${92 - dark},${52 - dark},${36 - dark})`);
  g.addColorStop(0.28, `rgb(${178 - dark},${112 - dark},${78 - dark})`);
  g.addColorStop(0.42, `rgb(${196 - dark},${130 - dark},${94 - dark})`);
  g.addColorStop(0.75, `rgb(${140 - dark},${82 - dark},${56 - dark})`);
  g.addColorStop(1, `rgb(${70 - dark},${38 - dark},${26 - dark})`);
  return g;
}

function drawClay(ctx, v, s, p, fx) {
  const { cx: cx0, baseY, U } = v, N = 28;
  const wob = (s.step === 'center' ? s.wobble : 0) + (fx.collapse > 0 ? Math.sin(fx.collapse * Math.PI) * 0.6 : 0);
  const dx = wob * U * 0.2 * Math.sin(s.angle);
  const lift = fx.lift ? -fx.lift * U * 0.12 : 0;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const y = p.h * i / N;
    const twist = wob * 0.16 * Math.sin(s.angle * 1 + y * 2.4);
    pts.push({ y: baseY + lift - y * U, l: cx0 + dx - (radiusAt(p, y) + twist) * U, r: cx0 + dx + (radiusAt(p, y) - twist) * U, rad: radiusAt(p, y) });
  }
  const top = pts[N], topCx = (top.l + top.r) / 2, topR = (top.r - top.l) / 2;
  ctx.save();
  // 影
  ctx.fillStyle = 'rgba(20,12,8,.35)';
  ctx.beginPath(); ellipse(ctx, cx0 + dx + U * 0.08, baseY + U * 0.05, p.Rb * U * 1.08, p.Rb * U * TILT * 1.1); ctx.fill();
  // 胴（左の縁→上の口の奥側→右の縁→底の手前側）
  ctx.beginPath();
  ctx.moveTo(pts[0].l, pts[0].y);
  for (const q of pts) ctx.lineTo(q.l, q.y);
  ellipse(ctx, topCx, top.y, topR, topR * TILT, Math.PI, Math.PI * 2);
  for (let i = N; i >= 0; i--) ctx.lineTo(pts[i].r, pts[i].y);
  ellipse(ctx, (pts[0].l + pts[0].r) / 2, pts[0].y, (pts[0].r - pts[0].l) / 2, (pts[0].r - pts[0].l) / 2 * TILT, 0, Math.PI);
  ctx.closePath();
  const minL = Math.min(...pts.map(q => q.l)), maxR = Math.max(...pts.map(q => q.r));
  ctx.fillStyle = clayGradient(ctx, minL, maxR);
  ctx.fill();
  ctx.clip();
  const pat = clayPattern(ctx);
  if (pat) {
    // 土の肌を筒に巻いて貼る: 縦の短冊ごとに、横は筒の丸みで縮め（端ほど詰まる）、縦は手前に弧を描くようにずらす。
    // 平らに貼ると、まっすぐな横縞（木目）に見えるため。回転に合わせて横へ流す
    const sc = U * 2.4 / ART.clay.naturalHeight, c = (minL + maxR) / 2, Rm = (maxR - minL) / 2 + 1;
    const y0 = top.y - topR * TILT - 2, hh = pts[0].y + Rm * TILT + 4 - y0, cols = 36, cw = (maxR - minL + 4) / cols; // 下は底の手前の弧まで
    const shade = ctx.createLinearGradient(minL, 0, maxR, 0);
    shade.addColorStop(0, 'rgb(70,62,58)'); shade.addColorStop(0.28, 'rgb(236,226,218)'); shade.addColorStop(0.42, 'rgb(255,250,245)');
    shade.addColorStop(0.75, 'rgb(190,180,172)'); shade.addColorStop(1, 'rgb(92,82,76)');
    ctx.save();
    ctx.globalAlpha = 0.72; ctx.fillStyle = pat;
    for (let j = 0; j < cols; j++) {
      const xa = minL - 2 + j * cw, xm = xa + cw / 2, d = Math.max(-0.97, Math.min(0.97, (xm - c) / Rm)), q = Math.sqrt(1 - d * d);
      const u = Rm * (Math.asin(d) - s.angle * 0.9), a = sc * q, e = xm - u * q, slope = -TILT * d / q;
      pat.setTransform(new DOMMatrix([a, slope * a, 0, sc, e, baseY + Rm * TILT * q + slope * (e - xm)]));
      ctx.fillRect(xa, y0, cw + 0.8, hh);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = shade; ctx.fillRect(minL - 2, y0, maxR - minL + 4, hh);
    ctx.restore();
  }
  // 挽き目（回る筋）。手前半分の弧と、回転で横へ流れる艶
  ctx.lineWidth = Math.max(1, U * 0.018);
  for (let i = 2; i < N; i += 2) {
    const q = pts[i], r = (q.r - q.l) / 2, c = (q.l + q.r) / 2;
    ctx.strokeStyle = `rgba(70,38,24,${0.12 + 0.1 * Math.sin(i * 1.7)})`;
    ctx.beginPath(); ellipse(ctx, c, q.y, r, r * TILT, 0.1, Math.PI - 0.1); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,235,215,.16)';
  for (let k = 0; k < 5; k++) {
    const a = s.angle * 1.0 + k * 1.26, sx = Math.sin(a);
    if (Math.cos(a) < 0) continue; // 手前側だけ
    for (let i = 3; i < N - 1; i += 5) {
      const q = pts[i], r = (q.r - q.l) / 2, c = (q.l + q.r) / 2;
      ctx.beginPath(); ellipse(ctx, c + sx * r * 0.9, q.y + Math.cos(a) * r * TILT * 0.9, U * 0.05, U * 0.012); ctx.fill();
    }
  }
  // 濡れた艶（縦の光）
  const sheen = ctx.createLinearGradient(minL, 0, maxR, 0);
  sheen.addColorStop(0.18, 'rgba(255,240,225,0)'); sheen.addColorStop(0.3, 'rgba(255,240,225,.22)'); sheen.addColorStop(0.4, 'rgba(255,240,225,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(minL, top.y - topR * TILT, maxR - minL, pts[0].y - top.y + topR * TILT + (maxR - minL) / 2 * TILT + 2);
  ctx.restore();
  // 上の面（口）
  ctx.save();
  const rim = ctx.createLinearGradient(topCx - topR, 0, topCx + topR, 0);
  rim.addColorStop(0, '#8c5638'); rim.addColorStop(0.4, '#d29a72'); rim.addColorStop(1, '#7d4a30');
  ctx.fillStyle = rim;
  ctx.beginPath(); ellipse(ctx, topCx, top.y, topR, topR * TILT); ctx.fill();
  if (p.rin > 0.02) {
    const rin = Math.min(p.rin, top.rad - 0.04) * U;
    const hole = ctx.createRadialGradient(topCx, top.y + rin * TILT * 0.3, rin * 0.1, topCx, top.y, rin);
    const deep = clamp01(p.floor / 1.6);
    hole.addColorStop(0, `rgb(${Math.round(lerp(120, 48, deep))},${Math.round(lerp(70, 26, deep))},${Math.round(lerp(48, 16, deep))})`);
    hole.addColorStop(1, '#5a3220');
    ctx.fillStyle = hole;
    ctx.beginPath(); ellipse(ctx, topCx, top.y, rin, rin * TILT); ctx.fill();
    // 内側の奥の壁（明るい弧）
    ctx.save();
    ctx.beginPath(); ellipse(ctx, topCx, top.y, rin, rin * TILT); ctx.clip();
    ctx.fillStyle = 'rgba(214,150,110,.55)';
    ctx.beginPath(); ellipse(ctx, topCx, top.y + rin * TILT * 0.9, rin * 1.02, rin * TILT * 1.3, Math.PI, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,225,200,.45)'; ctx.lineWidth = Math.max(1.5, U * 0.025);
    ctx.beginPath(); ellipse(ctx, topCx, top.y, topR - U * 0.02, (topR - U * 0.02) * TILT, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  }
  ctx.restore();
  return { pts, topCx, topR, top };
}

/** 土に添える手。(x, y) が指先の当たる所、w が手の長さ、h が手の高さ。flip で右手（左右反転） */
export function drawHand(ctx, x, y, w, h, flip, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(flip ? -1 : 1, 1);
  if (ready(ART.hand_side)) {
    const im = ART.hand_side, sw = w * 1.75, sh = sw * im.naturalHeight / im.naturalWidth;
    ctx.drawImage(im, -HANDS.side.ax * sw, -HANDS.side.ay * sh, sw, sh);
    ctx.restore();
    return;
  }
  ctx.lineCap = 'round';
  const skin = '#efc6a6', shade = '#c99476', edge = 'rgba(90,50,34,.6)', t = h * 0.19;
  const finger = (x0, y0, x1, y1, width) => {
    ctx.strokeStyle = edge; ctx.lineWidth = width + 3;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = skin; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  };
  // 手のひら
  const palm = ctx.createLinearGradient(-w, 0, -w * 0.35, 0);
  palm.addColorStop(0, shade); palm.addColorStop(1, skin);
  ctx.fillStyle = palm; ctx.strokeStyle = edge; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-w, -h * 0.48, w * 0.62, h * 0.96, h * 0.3); ctx.fill(); ctx.stroke();
  // 指（上から人差し指・中指・薬指・小指）。土の丸みに沿って少し曲げる
  for (let i = 0; i < 4; i++) {
    const fy = -h * 0.3 + i * h * 0.2, reach = w * (0.02 - Math.abs(i - 1.3) * 0.06);
    finger(-w * 0.5, fy, reach, fy + (i - 1.5) * h * 0.03, t * (i === 3 ? 0.82 : 1));
  }
  // 親指（上に添える）
  finger(-w * 0.62, -h * 0.42, -w * 0.2, -h * 0.58, t * 1.05);
  // 指先の泥
  ctx.fillStyle = 'rgba(150,90,60,.55)';
  for (let i = 0; i < 4; i++) {
    const fy = -h * 0.3 + i * h * 0.2, reach = w * (0.02 - Math.abs(i - 1.3) * 0.06);
    ctx.beginPath(); ctx.arc(reach - t * 0.1, fy + (i - 1.5) * h * 0.03, t * 0.42, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawGuides(ctx, v, s, p, clay) {
  const { U, baseY } = v, { pts, topCx } = clay;
  const H = pts[0].y - pts[pts.length - 1].y;
  if (s.step === 'center') {
    const k = s.pressure, mid = pts[Math.round(pts.length * 0.45)];
    const inset = U * (0.05 + k * 0.12), hw = U * HAND_LEN, hh = U * 0.5;
    drawHand(ctx, mid.l + inset, mid.y, hw, hh, false, 0.95);
    drawHand(ctx, mid.r - inset, mid.y, hw, hh, true, 0.95);
  }
  if (s.step === 'open') {
    // 親指が沈む。右に深さの目盛り（金の線＝ここで離す）
    const tipY = clay.top.y + s.depth * U * 0.42;
    ctx.save();
    if (ready(ART.hand_thumb)) {
      const im = ART.hand_thumb, tw = U * 0.78, th = tw * im.naturalHeight / im.naturalWidth;
      ctx.drawImage(im, topCx - HANDS.thumb.ax * tw, tipY - HANDS.thumb.ay * th, tw, th);
    } else {
      ctx.fillStyle = '#efc9ad'; ctx.strokeStyle = 'rgba(80,44,30,.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(topCx - U * 0.11, tipY - U * 0.9, U * 0.22, U * 0.9, U * 0.11); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    if (s.tier !== 'easy') {
      // 深さの目盛り: 上が土の上面、下が盤。金の帯で離す、赤い線は底が抜ける所
      const gx = Math.max(...pts.map(q => q.r)) + U * 0.6, gy0 = clay.top.y - U * 0.1, gh = U * 1.45;
      ctx.save();
      ctx.fillStyle = 'rgba(12,8,6,.62)'; ctx.beginPath(); ctx.roundRect(gx - 20, gy0 - 12, 40, gh + 24, 20); ctx.fill();
      const open = s.cfg?.open ?? OPEN, [a, b] = open.target;
      ctx.fillStyle = 'rgba(242,193,78,.35)'; ctx.fillRect(gx - 17, gy0 + gh * a, 34, gh * (b - a));
      ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.strokeRect(gx - 17, gy0 + gh * a, 34, gh * (b - a));
      ctx.fillStyle = '#e0573a'; ctx.fillRect(gx - 17, gy0 + gh * open.pierce - 2, 34, 5);
      ctx.fillStyle = '#d8a07a'; ctx.beginPath(); ctx.roundRect(gx - 8, gy0, 16, Math.max(2, gh * s.depth), 8); ctx.fill();
      const my = gy0 + gh * s.depth;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(gx - 26, my); ctx.lineTo(gx - 42, my - 11); ctx.lineTo(gx - 42, my + 11); ctx.fill();
      ctx.restore();
    }
  }
  if (s.step === 'pull') {
    // 金の輪（目標）と白い輪（指）。挽く前は、金の輪が下で脈打つ
    const ringAt = (f, color, width, glow) => {
      const y = pullWallY(p, f), r = (radiusAt(p, y) + 0.08) * U, cy = pts[0].y - y * U;
      ctx.save();
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.shadowColor = color; ctx.shadowBlur = glow;
      ctx.beginPath(); ellipse(ctx, topCx, cy, r, r * TILT); ctx.stroke();
      ctx.restore();
      return { x: topCx + r, y: cy };
    };
    if (s.pull) {
      if (s.tier !== 'easy') ringAt(s.guide, '#f2c14e', 5, 14);
      const q = ringAt(s.handY, 'rgba(255,255,255,.9)', 3, 0);
      drawHand(ctx, q.x - U * 0.08, q.y, U * HAND_LEN, U * 0.5, true, 0.95);
    } else if (s.tier !== 'easy') {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 220);
      ringAt(0, `rgba(242,193,78,${0.5 + pulse * 0.5})`, 4 + pulse * 3, 10 + pulse * 10);
    }
    drawPullSection(ctx, s.pull ? clamp01(s.handY) : 0, ART);
  }
  if (s.step === 'shape') {
    const q = pts[pts.length - 3];
    // 触っている間は指先を土に乗せ、離している間は少し離して薄く
    const spread = s.shapeGrab ? -U * 0.04 : U * 0.12;
    drawHand(ctx, q.l - spread, q.y, U * HAND_LEN, U * 0.5, false, s.shapeGrab ? 0.95 : 0.55);
    drawHand(ctx, q.r + spread, q.y, U * HAND_LEN, U * 0.5, true, s.shapeGrab ? 0.95 : 0.55);
  }
  if (s.step === 'cut' || s.done) {
    // 糸（切った後は、糸が土の下を抜けた跡）
    const y = baseY - U * 0.03;
    ctx.save();
    ctx.strokeStyle = s.done ? 'rgba(255,250,240,.5)' : 'rgba(255,250,240,.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash(s.done ? [6, 6] : []);
    const w = Math.max(...pts.map(q => q.r)) - Math.min(...pts.map(q => q.l));
    ctx.beginPath(); ctx.moveTo(v.cx - w * 0.85, y + 6); ctx.quadraticCurveTo(v.cx, y + (s.done ? -2 : 10), v.cx + w * 0.85, y + 6); ctx.stroke();
    for (const side of [-1, 1]) { ctx.fillStyle = '#c9a26b'; ctx.beginPath(); ctx.roundRect(v.cx + side * w * 0.85 - 8, y - 4, 16, 22, 5); ctx.fill(); }
    ctx.restore();
  }
  return H;
}

function drawParticles(ctx, parts) {
  ctx.save();
  for (const d of parts) {
    ctx.globalAlpha = clamp01(d.life / d.max);
    ctx.fillStyle = d.color;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** 跳ねる泥水（ろくろが速く、手が触れているとき）。fx.parts に足し、動かす */
export function spawnSlip(fx, v, s, p, dt, reduced) {
  const parts = fx.parts;
  if (reduced) { parts.length = 0; return; }
  const touching = (s.step === 'center' && s.pressure > 0.2) || (s.step === 'open' && s.wasPress) || (s.step === 'pull' && s.pull) || (s.step === 'shape' && s.shapeGrab);
  fx.slipAcc = (fx.slipAcc || 0) + (touching ? s.speed * 40 * dt : 0);
  while (fx.slipAcc >= 1) {
    fx.slipAcc -= 1;
    if (parts.length >= 80) continue;
    const side = Math.random() < 0.5 ? -1 : 1, y = v.baseY - Math.random() * p.h * v.U * 0.8;
    parts.push({ x: v.cx + side * p.Rm * v.U, y, vx: side * (60 + Math.random() * 160) * s.speed, vy: -40 - Math.random() * 80, r: 1.5 + Math.random() * 2.5, life: 0.6, max: 0.6, color: Math.random() < 0.5 ? '#8a5a3f' : '#a87458' });
  }
  for (const d of parts) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 420 * dt; d.life -= dt; }
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
}

/** 1コマ描く。view = { ctx, w, h }。fx = { collapse 0〜1, lift 0〜1, parts } */
export function draw(view, s, params, fx) {
  const { ctx, w, h } = view;
  ctx.clearRect(0, 0, w, h);
  const U = Math.min(w * 0.17, h * 0.2);
  const v = { cx: w / 2, baseY: h * 0.8, U };
  view.cx = v.cx; view.baseY = v.baseY; view.U = U;
  drawWheel(ctx, v, s);
  const clay = drawClay(ctx, v, s, params, fx);
  drawGuides(ctx, v, s, params, clay);
  drawParticles(ctx, fx.parts || []);
  return v;
}

