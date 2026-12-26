// ろくろの場面を canvas に描く（見た目だけ。判定は model.mjs）。
// 土は「回転体」として描く: 高さごとの半径（輪郭）を決め、左右の縁・上の口の楕円・挽き目の線・濡れた艶を重ねる。
// 形の数値（params）は工程が変わるたびに急に変えず、毎コマ少しずつ目標へ寄せる（ease）。崩れたときは一瞬つぶれて揺れる。
import { SHAPES, OPEN, PULL, wallProgress } from './model.mjs';
import { drawPullSection } from './guide-diagram.mjs';

const TILT = 0.26; // 上から見下ろす角度（楕円の縦横比）
const lerp = (a, b, t) => a + (b - a) * t;
const reduceMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

// 絵（2026-12-02 オーナー「API使っていいからちゃんとろくろとか手とか見た目を整えて」。原画と指示文は asset_sources/ui/rokuro-scene-20261202/）。
// 最初の見本画面の表示を遅らせないよう、src の設定は prepareRenderArt まで遅延する。読み込めるまでは手描きで描く。
const ART_NAMES = ['wheel', 'clay', 'hand_side', 'hand_thumb'];
export const ART = Object.fromEntries(ART_NAMES.map(name => {
  const im = new Image();
  im.decoding = 'async';
  return [name, im];
}));
let artStarted = false;
export function prepareRenderArt(onLoad) {
  if (artStarted) return;
  artStarted = true;
  for (const name of ART_NAMES) {
    const im = ART[name];
    if (onLoad) im.addEventListener('load', onLoad, { once: true });
    im.src = new URL(`../../img/ui/rokuro/${name}.webp`, import.meta.url).href;
  }
}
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
 * ハガルの形。実物に合わせた焼き上がりの Blender モデルと同じ寸法で、差し込み口から器の肩へ続く。
 * h = 全高、stem = 肩の高さ（全高に対する割合）、Rb = 根元、Rn = 胴の細い所、Rc = 肩、Rm = 器の胴、Rt = 口の半径。
 * belly = 肩から口までのどこまで広げるか、floor = 内側の深さ。挽くほど土の塊がこの形に近づく（neck = 0〜1）。
 */
export const HAGAL = Object.freeze({
  tsutsu: Object.freeze({ h: 2, stem: 0.64, Rb: 0.64, Rn: 0.65, Rc: 0.68, Rm: 0.84, Rt: 0.86, belly: 0.33, floor: 0.34 }),
  wan: Object.freeze({ h: 2.05, stem: 0.56, Rb: 0.54, Rn: 0.49, Rc: 0.545, Rm: 0.865, Rt: 0.81, belly: 0.71, floor: 0.32 }),
  hira: Object.freeze({ h: 1.84, stem: 0.58, Rb: 0.58, Rn: 0.54, Rc: 0.58, Rm: 0.91, Rt: 0.94, belly: 0.57, floor: 0.26 }),
});
/** ファンネルの中央に残す土。焼き上がりの Blender モデルと同じ裾・天面の半径、口からの下がり。 */
export const PHUNNEL = Object.freeze({ base: 0.346, cap: 0.239, drop: 0.058 });
/** 挽き上げを終えた時の形（形の工程で、筒・椀・平へ寄せる前） */
const PULLED = Object.freeze({ h: 2.02, stem: 0.56, Rb: 0.56, Rn: 0.53, Rc: 0.55, Rm: 0.865, Rt: 0.81, belly: 0.64 });
const LUMP = Object.freeze({ neck: 0, stem: PULLED.stem, Rn: PULLED.Rn, Rc: PULLED.Rc, belly: PULLED.belly });
/** 開いた時のくぼみ。挽き始めても親指が残した深さと口径を保つ。 */
const opening = depth => ({ h: 0.92 + depth * 0.1, Rb: 0.99, Rm: 0.94, Rt: 0.62, dome: 0.35, rin: 0.1 + depth * 0.34, floor: depth * 0.82, ...LUMP });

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
      p = { h: 0.92 + k * 0.28, Rb: 1.03 - k * 0.12, Rm: 0.96 - k * 0.16, Rt: 0.3 - k * 0.05, dome: 1, rin: 0, floor: 0, ...LUMP };
      break;
    }
    case 'open':
      p = opening(s.depth);
      break;
    case 'pull': {
      // 指が上に運んだ分だけ伸ばす。金の輪を待っている間は土まで勝手に伸びない。
      const count = s.cfg?.pull.count ?? PULL.count;
      const q = wallProgress(s) / count;
      const a = opening(s.depth), e = PULLED;
      // 最初は胴の厚みを取り、細くなってきたところで高さを出す。
      p = { h: lerp(a.h, e.h, q ** 1.2), Rb: lerp(a.Rb, e.Rb, q), Rm: lerp(a.Rm, e.Rm, q), Rt: lerp(a.Rt, e.Rt, q),
        dome: a.dome * (1 - Math.min(1, q * count)), rin: lerp(a.rin, e.Rt - 0.185, q),
        floor: lerp(a.floor, 0.54, q), neck: q, stem: e.stem, Rn: e.Rn, Rc: e.Rc, belly: e.belly };
      break;
    }
    default: {
      // コテで仕上げるときに、通気穴の下に空洞が残る上げ底にする。深さは Blender の器と共通。
      const q = shapeParams(s.shape ? SHAPES[s.shape].x : s.shapeX);
      p = { ...q, dome: 0, rin: q.Rt - 0.145, neck: 1 };
    }
  }
  // 両親指の間の土を残し、挽き上げるにつれて裾を広げる。中心の一穴は半乾きで開ける。
  p.spire = s.family === 'phunnel' && s.step !== 'center'
    ? lerp(0.5 * clamp01(s.depth / (s.cfg?.open.ideal ?? OPEN.ideal)), 1, p.neck) : 0;
  // 挽き上げの接点を離した場所に、揃わなかった分だけ段が残る。次の一挽き、またはコテでならす。
  if (fx.passes !== s.pulls.length) {
    fx.passes = s.pulls.length;
    fx.ridgeAt = fx.finger ?? 0;
    fx.ridge = (1 - (s.pulls.at(-1) ?? 1)) * 0.055;
  }
  if (s.pull) fx.finger = clamp01(s.handY);
  if ((s.shapeGrab && s.holdTime > 0) || s.shape || (s.pull && fx.finger >= fx.ridgeAt)) fx.ridge = 0;
  p.ridge = fx.ridge;
  p.ridgeAt = fx.ridgeAt;
  p.finger = fx.finger ?? 0;
  p.pinch = s.pull ? Math.min(1, s.speed / 0.3) : 0;
  p.pressure = s.step === 'center' ? s.pressure : 0;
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
  const touch = 1 - Math.exp(-dt * 35);
  // 新しい挽き目が前回の位置から土の表面を滑ってこないよう、位置はすぐに合わせる。
  cur.ridgeAt = target.ridgeAt;
  if (!cur.pinch) cur.finger = target.finger;
  for (const key of Object.keys(target)) {
    const next = lerp(cur[key] ?? target[key], target[key], key === 'finger' || key === 'pinch' ? touch : k);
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

/** 土を直接なぞる入力と、手を添える絵の座標をそろえる。 */
export function pullBounds(view, p, gl) {
  const edgeY = t => {
    const y = pullWallY(p, t);
    if (!gl) return view.baseY - y * view.U;
    const { ox, oz, lift } = gl.clay(), r = radiusAt(p, y);
    return gl.project(ox, y + lift, oz + r * r / Math.max(1, gl.eye()[2])).y;
  };
  return { bottom: edgeY(0), top: edgeY(1) };
}

// 断面図を案内の下、器の左に収める。短い画面ほど器に重ならないよう少し小さくする。
export function drawWallSection(ctx, h, hand, art) {
  const size = Math.max(0.69, Math.min(0.88, (h * 0.3 - 110) / 176));
  ctx.save();
  ctx.translate(0, 110 - 126 * size);
  ctx.scale(size, size);
  drawPullSection(ctx, hand, art);
  ctx.restore();
}

/** 実際の指の高さを手と反対側のしずくで示す。輪の間が開いた時だけ、追う方向に金の光を伸ばす。 */
export function drawPullMark(ctx, finger, target) {
  const { x, y } = finger;
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  if (target && Math.abs(target.y - y) > 12) {
    const light = ctx.createLinearGradient(x, y, target.x, target.y);
    light.addColorStop(0, '#fffbec');
    light.addColorStop(1, '#ffca52');
    ctx.beginPath();
    ctx.moveTo(x - 12, y);
    ctx.quadraticCurveTo(Math.min(x, target.x) - 32, (y + target.y) / 2, target.x, target.y);
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(43,21,11,.48)'; ctx.stroke();
    ctx.lineWidth = 4; ctx.strokeStyle = light; ctx.stroke();
    ctx.fillStyle = '#ffcb61';
    ctx.beginPath(); ctx.arc(target.x, target.y, 6, 0, 2 * Math.PI); ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(x + 2, y);
  ctx.bezierCurveTo(x - 5, y - 3, x - 11, y - 10, x - 17, y - 10);
  ctx.arc(x - 17, y, 10, -Math.PI / 2, Math.PI / 2, true);
  ctx.bezierCurveTo(x - 11, y + 10, x - 5, y + 3, x + 2, y);
  ctx.closePath();
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(45,25,16,.88)'; ctx.stroke();
  ctx.fillStyle = '#fffef1'; ctx.fill();
  ctx.restore();
}

const bell = x => Math.exp(-x * x);
const smooth = x => x * x * (3 - 2 * x);

/** 壁を挟んだ所が薄くなり、押し出された土が指の少し上にたまる。口縁にはかけない。 */
export function wallShift(p, y) {
  // 芯出し。両手に押された土は、指腹の少し上へ逃げる。
  if (p.pressure) {
    const d = (y / p.h - 0.42) / 0.15;
    return p.pressure * (0.045 * bell(d - 1.35) - 0.065 * bell(d));
  }
  if (!p.pinch && !p.ridge) return 0;
  const d = (y - pullWallY(p, p.finger ?? 0)) / 0.085;
  const pinch = (p.pinch || 0) * (0.032 * bell((d - 1.35) / 1.25) - 0.042 * bell(d));
  const ridge = p.ridge ? p.ridge * bell((y - pullWallY(p, p.ridgeAt)) / 0.068) : 0;
  return (pinch + ridge) * clamp01((p.h - y) / 0.12);
}

/** 高さ y（0〜h）での外側の半径 */
export function radiusAt(p, y) {
  const h = Math.max(p.h, 1e-3), f = clamp01(y / h);
  const lin = (1 - f) * p.Rb + f * p.Rt + (p.Rm - (p.Rb + p.Rt) / 2) * Math.sin(Math.PI * f);
  const dome = p.Rb * Math.pow(Math.max(0, 1 - Math.pow(f, 2.2)), 0.55) + p.Rt * f * f * 0.3;
  const lump = lerp(lin, dome, p.dome || 0), neck = clamp01(p.neck || 0);
  if (neck <= 0.001) return lump + wallShift(p, y);
  const hs = h * clamp01(p.stem);
  let hagal;
  if (y >= hs) {
    const g = clamp01((y - hs) / Math.max(h - hs, 1e-3));
    // 筒は短い肩から口まで真っすぐ。椀は丸く膨らんで口縁で締まり、平は口まで広がる。
    const shoulder = clamp01(g / p.belly);
    const rim = clamp01((g - p.belly - 0.03) / (0.91 - p.belly));
    hagal = lerp(p.Rc, p.Rm, shoulder * (1 + shoulder * (1 - shoulder))) + (p.Rt - p.Rm) * smooth(rim);
  } else {
    // 差し込み口の端だけ軽く面を取り、太い筒のまま胴から肩へつなげる。
    const g = clamp01(y / Math.max(hs, 1e-3));
    const heel = 0.08 * (1 - clamp01(y / 0.16)) ** 2;
    const waist = lerp(p.Rb, p.Rn, smooth(clamp01((g - 0.32) / 0.38)));
    hagal = waist - heel + 0.009 * bell((g - 0.23) / 0.14) + (p.Rc - p.Rn) * clamp01((g - 0.89) / 0.11) ** 2;
  }
  return lerp(lump, hagal, neck) + wallShift(p, y);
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
  const { cx: cx0, baseY, U } = v, N = 44;
  const wob = (s.step === 'center' ? s.wobble : 0) + (fx.collapse > 0 ? Math.sin(fx.collapse * Math.PI) * 0.6 : 0);
  const dx = wob * U * 0.2 * Math.sin(s.angle);
  const lift = fx.lift ? -fx.lift * U * 0.12 : 0;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const y = p.h * i / N;
    const twist = wob * 0.16 * Math.sin(s.angle * 1 + y * 2.4);
    const rad = radiusAt(p, y);
    pts.push({ y: baseY + lift - y * U, l: cx0 + dx - (rad + twist) * U, r: cx0 + dx + (rad - twist) * U, rad });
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
    // 盤と同じ向きに流す。立体と同じく一周に3枚巻くと、回転角が0に戻る時も柄が飛ばない。
    const sc = U * 2.4 / ART.clay.naturalHeight, c = (minL + maxR) / 2, Rm = (maxR - minL) / 2 + 1;
    const scX = Rm * 2 * Math.PI / (3 * ART.clay.naturalWidth);
    const y0 = top.y - topR * TILT - 2, hh = pts[0].y + Rm * TILT + 4 - y0, cols = 36, cw = (maxR - minL + 4) / cols; // 下は底の手前の弧まで
    const shade = ctx.createLinearGradient(minL, 0, maxR, 0);
    shade.addColorStop(0, 'rgb(70,62,58)'); shade.addColorStop(0.28, 'rgb(236,226,218)'); shade.addColorStop(0.42, 'rgb(255,250,245)');
    shade.addColorStop(0.75, 'rgb(190,180,172)'); shade.addColorStop(1, 'rgb(92,82,76)');
    ctx.save();
    ctx.globalAlpha = 0.72; ctx.fillStyle = pat;
    for (let j = 0; j < cols; j++) {
      const xa = minL - 2 + j * cw, xm = xa + cw / 2, d = Math.max(-0.97, Math.min(0.97, (xm - c) / Rm)), q = Math.sqrt(1 - d * d);
      const u = Rm * (Math.asin(d) + s.angle), a = scX * q, e = xm - u * q, slope = -TILT * d / q;
      pat.setTransform(new DOMMatrix([a, slope * a, 0, sc, e, baseY + Rm * TILT * q + slope * (e - xm)]));
      ctx.fillRect(xa, y0, cw + 0.8, hh);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = shade; ctx.fillRect(minL - 2, y0, maxR - minL + 4, hh);
    ctx.restore();
  }
  // 窓は左上で動かない。肩と縁では映り込みが曲がり、上を向く所ほど明るくなる。
  const sheen = ctx.createLinearGradient(minL, 0, maxR, 0);
  sheen.addColorStop(0, '#ffdcba00'); sheen.addColorStop(0.3, '#ffdcba32'); sheen.addColorStop(0.6, '#ffdcba00');
  ctx.fillStyle = sheen;
  ctx.fillRect(minL, top.y - topR * TILT, maxR - minL, pts[0].y - top.y + (maxR - minL) * TILT + 2);
  // 土に残る指の溝。手前の弧に陰と細い光を重ね、膜の濃淡だけを土と回す。
  const gleam = ctx.createLinearGradient(minL, 0, maxR, 0);
  gleam.addColorStop(0, '#ffe4c800'); gleam.addColorStop(0.25, '#ffe4c852');
  gleam.addColorStop(0.32, '#fff1dc'); gleam.addColorStop(0.41, '#ffe4c83a');
  gleam.addColorStop(0.68, '#ffe4c800'); gleam.addColorStop(0.9, '#ffdaab61'); gleam.addColorStop(1, '#ffe4c800');
  ctx.lineCap = 'round';
  for (let i = 2; i < N; i += 3) {
    const q = pts[i], r = q.rad * U, c = (q.l + q.r) / 2;
    const slope = (pts[i - 1].rad - pts[i + 1].rad) * N / (2 * p.h);
    const lit = clamp01(0.38 + slope);
    const film = 0.68 + 0.32 * Math.sin(s.angle + i * 1.9);
    const offset = Math.sin(s.angle - i * 2.1) * 0.55;
    ctx.globalAlpha = 0.06 + 0.16 * film;
    ctx.strokeStyle = '#37150b'; ctx.lineWidth = Math.max(1, U * 0.024);
    ctx.beginPath(); ellipse(ctx, c, q.y + offset, r, r * TILT, 0.1, Math.PI - 0.1); ctx.stroke();
    ctx.globalAlpha = (0.12 + 0.52 * lit) * film;
    ctx.strokeStyle = gleam; ctx.lineWidth = U * (0.012 + 0.02 * lit);
    ctx.beginPath(); ellipse(ctx, c, q.y + offset - 2, r, r * TILT, 0.05, Math.PI - 0.05); ctx.stroke();
  }
  ctx.restore();
  // 上の面（口）
  ctx.save();
  const rim = ctx.createLinearGradient(topCx - topR, 0, topCx + topR, 0);
  rim.addColorStop(0, '#8c5638'); rim.addColorStop(0.33, '#e4af85'); rim.addColorStop(1, '#7d4a30');
  ctx.fillStyle = rim;
  ctx.beginPath(); ellipse(ctx, topCx, top.y, topR, topR * TILT); ctx.fill();
  if (p.rin > 0.02) {
    // 口縁の手前の丸み。奥は内側の壁に短い影を落とす。
    ctx.strokeStyle = '#652e18a6'; ctx.lineWidth = U * 0.045;
    ctx.beginPath(); ellipse(ctx, topCx, top.y + U * 0.024, topR, topR * TILT, 0.04, Math.PI - 0.04); ctx.stroke();
    ctx.strokeStyle = gleam; ctx.lineWidth = U * 0.025;
    ctx.beginPath(); ellipse(ctx, topCx, top.y, topR, topR * TILT, 0.05, Math.PI - 0.05); ctx.stroke();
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
    const inside = ctx.createLinearGradient(topCx, top.y - rin * TILT, topCx, top.y + rin * TILT);
    inside.addColorStop(0, '#391b12'); inside.addColorStop(0.42, '#9e5d40'); inside.addColorStop(1, '#452014');
    ctx.fillStyle = inside;
    ctx.beginPath(); ellipse(ctx, topCx, top.y + rin * TILT * 0.9, rin * 1.02, rin * TILT * 1.3, Math.PI, Math.PI * 2); ctx.fill();
    if (p.spire > 0) {
      // 手前の縁に隠れる分は、内壁と同じ楕円で切り取る。天面にはまだ穴がない。
      const r = PHUNNEL.cap * p.spire * U, base = PHUNNEL.base * p.spire * U;
      const y = top.y + Math.min(PHUNNEL.drop * U, rin * 0.1), foot = top.y + p.floor * U;
      const shadowY = y + r * TILT;
      const shadow = ctx.createRadialGradient(topCx, shadowY, r * 0.7, topCx, shadowY, base * 1.5);
      shadow.addColorStop(0, 'rgba(43,17,9,.65)'); shadow.addColorStop(1, 'rgba(43,17,9,0)');
      ctx.fillStyle = shadow;
      ctx.fillRect(topCx - rin, top.y - rin * TILT, 2 * rin, 2 * rin * TILT);
      ctx.fillStyle = clayGradient(ctx, topCx - base, topCx + base, 20);
      ctx.beginPath();
      ctx.moveTo(topCx - r, y);
      ctx.quadraticCurveTo(topCx - r, foot, topCx - base, foot);
      ctx.lineTo(topCx + base, foot);
      ctx.quadraticCurveTo(topCx + r, foot, topCx + r, y);
      ctx.fill();
      ctx.fillStyle = rim;
      ctx.beginPath(); ellipse(ctx, topCx, y, r, r * TILT); ctx.fill();
      ctx.strokeStyle = 'rgba(255,225,200,.7)'; ctx.lineWidth = U * 0.018;
      ctx.beginPath(); ellipse(ctx, topCx, y, r, r * TILT, 0.56 * Math.PI, 1.55 * Math.PI); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,225,200,.45)'; ctx.lineWidth = Math.max(1.5, U * 0.025);
    ctx.beginPath(); ellipse(ctx, topCx, top.y, topR - U * 0.02, (topR - U * 0.02) * TILT, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  }
  ctx.restore();
  return { pts, topCx, topR, top };
}

/** 接触した指のすぐ下に短い影を落とす。陰がないと、指先が濡れた壁から浮いて見える。 */
export function contactShadow(ctx, at, scale, force) {
  ctx.save();
  ctx.translate(at.x, at.y + scale * 0.045);
  ctx.scale(scale * 0.2, scale * 0.15);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shade.addColorStop(0, 'rgba(39,16,9,.62)');
  shade.addColorStop(1, 'rgba(39,16,9,0)');
  ctx.globalAlpha = force;
  ctx.fillStyle = shade;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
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
  const hw = Math.min(U * 0.97, Math.max(U * HAND_LEN, v.cx * 0.42)), hh = U * 0.5;
  if (s.step === 'center') {
    const k = s.pressure, mid = pts[Math.round(pts.length * 0.45)];
    const inset = U * (0.05 + k * 0.12);
    contactShadow(ctx, { x: mid.l + inset, y: mid.y }, U, k);
    contactShadow(ctx, { x: mid.r - inset, y: mid.y }, U, k);
    drawHand(ctx, mid.l + inset, mid.y, hw, hh, false, 0.95);
    drawHand(ctx, mid.r - inset, mid.y, hw, hh, true, 0.95);
  }
  if (s.step === 'open') {
    // 親指が沈む。右に深さの目盛り（金の線＝ここで離す）
    const tipY = clay.top.y + s.depth * U * 0.18;
    const tipX = topCx + p.spire * (PHUNNEL.cap + 0.16) * U;
    const openingR = U * Math.max(0, Math.min(p.rin, clay.top.rad - 0.04));
    ctx.save();
    // くぼみより手前の土には指を重ねない。深く押すほど指先は縁の奥に隠れる。
    if (openingR > 0) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(v.cx * 2, 0);
      ctx.lineTo(v.cx * 2, clay.top.y);
      ellipse(ctx, topCx, clay.top.y, openingR, openingR * TILT, 0, Math.PI);
      ctx.lineTo(0, clay.top.y);
      ctx.clip();
    }
    if (ready(ART.hand_thumb)) {
      const im = ART.hand_thumb, tw = U * 0.94, th = tw * im.naturalHeight / im.naturalWidth;
      // 縦に長い画面で手が宙に浮かないよう、手首から先を画面の右端まで伸ばす。
      const srcY = Math.round(im.naturalHeight * 0.205), armY = -th * (HANDS.thumb.ay - srcY / im.naturalHeight);
      ctx.translate(tipX, tipY);
      ctx.rotate(0.86);
      ctx.drawImage(im, 0, srcY, im.naturalWidth, 1, -HANDS.thumb.ax * tw, armY - v.h, tw, v.h + 0.5);
      ctx.drawImage(im, 0, srcY, im.naturalWidth, im.naturalHeight - srcY, -HANDS.thumb.ax * tw, armY, tw, th * (1 - srcY / im.naturalHeight));
    } else {
      ctx.fillStyle = '#efc9ad'; ctx.strokeStyle = 'rgba(80,44,30,.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(tipX - U * 0.11, tipY - U * 0.9, U * 0.22, U * 0.9, U * 0.11); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    if (s.tier !== 'easy') {
      // 深さの目盛り: 上が土の上面、下が盤。金の帯で離す、赤い線は底が抜ける所
      const gx = Math.max(...pts.map(q => q.r)) + U * 0.6, gy0 = clay.top.y - U * 0.1, gh = Math.min(U * 1.45, v.h * 0.755 - gy0);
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
      ctx.beginPath(); ellipse(ctx, topCx, cy, r, r * TILT, 0, Math.PI); ctx.stroke();
      ctx.restore();
      return { x: topCx - r, y: cy };
    };
    drawWallSection(ctx, v.h, s.pull ? p.finger : 0, ART);
    if (s.pull) {
      const aim = s.tier !== 'easy' ? ringAt(s.guide, '#f2c14e', 5, 14) : null;
      const q = ringAt(s.handY, 'rgba(255,255,255,.9)', 3, 0);
      drawPullMark(ctx, q, aim);
      const touch = { x: 2 * topCx - q.x - U * 0.14, y: q.y };
      contactShadow(ctx, touch, U, 1);
      drawHand(ctx, touch.x, touch.y, hw, hh, true, 0.95);
    } else if (s.tier !== 'easy') {
      const pulse = reduceMotion?.matches ? 0.5 : 0.5 + 0.5 * Math.sin(performance.now() / 220);
      ringAt(0, `rgba(242,193,78,${0.5 + pulse * 0.5})`, 4 + pulse * 3, 10 + pulse * 10);
    }
  }
  if (s.step === 'shape') {
    const q = pts[pts.length - 3];
    // 触っている間は指先を土に乗せ、離している間は少し離して薄く
    const spread = s.shapeGrab ? -U * 0.04 : U * 0.12;
    if (s.shapeGrab) {
      contactShadow(ctx, { x: q.l - spread, y: q.y }, U, 1);
      contactShadow(ctx, { x: q.r + spread, y: q.y }, U, 1);
    }
    drawHand(ctx, q.l - spread, q.y, hw, hh, false, s.shapeGrab ? 0.95 : 0.55);
    drawHand(ctx, q.r + spread, q.y, hw, hh, true, s.shapeGrab ? 0.95 : 0.55);
  }
  if (s.step === 'cut' || s.done) {
    // 糸（切った後は、糸が土の下を抜けた跡）
    const y = baseY - U * 0.03;
    ctx.save();
    ctx.setLineDash(s.done ? [6, 6] : []);
    const span = Math.min((p.Rb + 0.53) * U, v.cx * 0.52);
    ctx.beginPath(); ctx.moveTo(v.cx - span, y + 6); ctx.quadraticCurveTo(v.cx, y + (s.done ? -2 : 10), v.cx + span, y + 6);
    ctx.strokeStyle = 'rgba(40,24,14,.55)'; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = s.done ? 'rgba(255,250,240,.5)' : 'rgba(255,250,240,.95)'; ctx.lineWidth = 2; ctx.stroke();
    for (const side of [-1, 1]) { ctx.fillStyle = '#c9a26b'; ctx.beginPath(); ctx.roundRect(v.cx + side * span - 8, y - 4, 16, 22, 5); ctx.fill(); }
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
  const U = Math.min(w * 0.25, h * 0.22);
  const v = { cx: w / 2, baseY: h * 0.705, U, h };
  view.cx = v.cx; view.baseY = v.baseY; view.U = U;
  drawWheel(ctx, v, s);
  const clay = drawClay(ctx, v, s, params, fx);
  drawGuides(ctx, v, s, params, clay);
  drawParticles(ctx, fx.parts || []);
  return v;
}

