// 立体の20面ダイス（TRF36）。正二十面体を Canvas 2D で描く（外部ライブラリなし）。
// 20面すべてに数字（向かい合う面の和が21）、左上からの光・面ごとの陰影・金の縁。
// 向き（姿勢）は「最後に出る面がこちらを向いた姿勢」から、ある軸まわりに θ だけ回した形で表す。θ を 0 へ寄せていけば、
// 回りながら必ず本当の出目の面で止まる（出目は呼び出し側が決めた値。ここでは何も決めない）。
const PHI = (1 + Math.sqrt(5)) / 2;
const V = [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI], [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]];
const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
const RADIUS = Math.hypot(1, PHI);

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => mul(a, 1 / Math.hypot(...a));
/** 3x3 の行列（行の配列）。 */
const mm = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
const transpose = A => [0, 1, 2].map(i => [0, 1, 2].map(j => A[j][i]));
/** 軸 a（単位ベクトル）まわりに θ 回す（ロドリゲスの式）。 */
function axisRot(a, t) {
  const [x, y, z] = a, c = Math.cos(t), s = Math.sin(t), C = 1 - c;
  return [[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]];
}
const rotX = t => axisRot([1, 0, 0], t), rotY = t => axisRot([0, 1, 0], t);

// 面ごとの重心・法線、向かい合う面、数字（向かい合う面の和が21）。
const FACES = F.map(f => {
  const c = mul(add(add(V[f[0]], V[f[1]]), V[f[2]]), 1 / 3);
  return { v: f, c, n: norm(c) };
});
{
  let k = 1;
  FACES.forEach((face, i) => {
    if (face.num) return;
    const opposite = FACES.findIndex(g => dot(g.n, face.n) < -0.99);
    face.num = k; FACES[opposite].num = 21 - k; k++;
    void i;
  });
}
// 面の上の数字の向き: 頂点 v[0] を「上」に、残りの2つは左右（面の外から見て左が bl）。
for (const face of FACES) {
  const u = norm(sub(V[face.v[0]], face.c)), w = cross(face.n, u);
  face.u = u; face.w = w;
  const [a, b] = [face.v[1], face.v[2]];
  // 正面から見た時に w は画面の左を向く（最後の姿勢の作り方）。w 側の頂点が左下。
  face.order = dot(sub(V[a], face.c), w) > 0 ? [face.v[0], a, b] : [face.v[0], b, a];
}
// 止まった時の傾きは浅く（出目の面がほぼ正面。深くすると隣の面も同じくらい正面を向き、どれが出目か迷う）。
const TILT = mm(rotX(-0.1), rotY(0.08));

/** 出目 value の面がこちらを向き、数字がまっすぐ立つ姿勢（少しだけ傾けて立体に見せる）。 */
export function restPose(value) {
  const face = FACES.find(f => f.num === value) || FACES[0];
  // R * [u w n] = [ey, -ex, ez] になる R。
  const Fm = transpose([face.u, face.w, face.n]); // 列が u, w, n
  const T = transpose([[0, 1, 0], [-1, 0, 0], [0, 0, 1]]);
  return mm(TILT, mm(T, transpose(Fm)));
}
export function randomAxis() {
  const z = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, r = Math.sqrt(1 - z * z);
  return [r * Math.cos(t), r * Math.sin(t), z];
}

// 光は正面のやや左上から（出目の面がいちばん明るい）。
const LIGHT = norm([-0.3, 0.42, 0.86]), HALF = norm(add(LIGHT, [0, 0, 1]));
const PALETTE = {
  ivory: { base: [246, 234, 206], shade: [196, 182, 140], edge: "#804712", glint: "#f8e3a2", ink: "#3a2608" },
  critical: { base: [255, 216, 112], shade: [214, 130, 30], edge: "#b24805", glint: "#ffffff", ink: "#6a2000" },
  fumble: { base: [150, 160, 182], shade: [70, 84, 110], edge: "#4a5a7a", glint: "#c9d6ee", ink: "#0e1830" },
};
// どの面も原点から等距離。透視投影時、カメラ方向への法線成分だけで裏面を除ける。
const D = 7, VISIBLE = dot(FACES[0].c, FACES[0].n) / D;
// 30 本の稜線と両側の面を最初に一度だけ引く。
const EDGES = [];
for (const [i, { v }] of FACES.entries()) {
  for (let j = 0; j < 3; j++) {
    const a = v[j], b = v[(j + 1) % 3];
    if (a < b) EDGES.push({ a, b, left: i, right: FACES.findIndex((f, k) => k !== i && f.v.includes(a) && f.v.includes(b)) });
  }
}

// 回転中は鏡面の強い照りも含めて色見本を引く。静止画ではさらに面の中に明暗を付ける。
for (const pal of Object.values(PALETTE)) {
  pal.finishes = Array.from({ length: 64 }, (_, i) => {
    const k = i / 63;
    const channels = pal.base.map((v, j) => pal.shade[j] * .42 * (1 - k) + (v * 1.08) * k);
    return "rgb(" + channels.map(v => Math.min(255, Math.round(v))).join(",") + ")";
  });
}

/** 立体のダイスを1個描く。回転中も Canvas と頂点・面の作業領域を使い回す。 */
export function createD20(canvas) {
  const ctx = canvas?.getContext?.("2d");
  if (!ctx || typeof ctx.setTransform !== "function") return null;
  let pal = PALETTE.ivory, scale = 1;
  const font = globalThis.getComputedStyle?.(canvas)?.fontFamily || "sans-serif";
  const points = V.map(() => ({ x: 0, y: 0 }));
  const depth = new Float32Array(FACES.length);
  function resize(cssSize, pixelRatio) {
    scale = Math.max(.65, Math.min(3, pixelRatio));
    const width = Math.round(cssSize * scale);
    if (canvas.width !== width || canvas.height !== width) canvas.width = canvas.height = width;
  }
  function draw(M, { fast = false } = {}) {
    const W = canvas.width, cx = W / 2, K = W * .435 / RADIUS;
    const [X, Y, Z] = M;
    for (let i = 0; i < V.length; i++) {
      const s = D * K / (D - dot(Z, V[i]));
      points[i].x = cx + dot(X, V[i]) * s;
      points[i].y = cx - dot(Y, V[i]) * s;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, W);
    ctx.lineJoin = ctx.lineCap = "round";
    for (let i = 0; i < FACES.length; i++) {
      const { n, order } = FACES[i], z = dot(Z, n);
      depth[i] = z;
      if (z <= VISIBLE) continue;
      const x = dot(X, n), y = dot(Y, n);
      const diffuse = Math.max(0, x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2]);
      const spec = Math.max(0, x * HALF[0] + y * HALF[1] + z * HALF[2]);
      const side = z < .94;
      const level = Math.min(63, Math.round(6 + 30 * diffuse + 12 * z + 16 * spec ** 16));
      const [a, b, c] = order;
      const p = points[a], q = points[b], r = points[c];
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.lineTo(r.x, r.y); ctx.closePath();
      if (fast) ctx.fillStyle = pal.finishes[level];
      else {
        const grad = ctx.createLinearGradient(p.x, p.y, (q.x + r.x) / 2, (q.y + r.y) / 2);
        grad.addColorStop(0, pal.finishes[side ? Math.min(63, level + 8) : 56]);
        grad.addColorStop(.54, pal.finishes[side ? level : 63]);
        grad.addColorStop(1, pal.finishes[side ? Math.max(0, level - 10) : 51]);
        ctx.fillStyle = grad;
      }
      ctx.fill();
    }
    // 稜線全部を1つのパスにし、暗い縁と金属の反射を各1回の stroke で描く。
    ctx.beginPath();
    for (const edge of EDGES) {
      if (depth[edge.left] <= VISIBLE && depth[edge.right] <= VISIBLE) continue;
      const a = points[edge.a], b = points[edge.b];
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    }
    ctx.strokeStyle = pal.edge; ctx.lineWidth = W * .019; ctx.stroke();
    if (fast) ctx.strokeStyle = pal.glint;
    else {
      const sheen = ctx.createLinearGradient(0, 0, W * .65, W);
      [pal.glint, "#fffefa", pal.glint, pal.edge, pal.glint, "#fffefa", pal.glint].forEach((color, n) => sheen.addColorStop(n / 6, color));
      ctx.strokeStyle = sheen;
    }
    ctx.lineWidth = W * .009; ctx.stroke();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = pal.ink;
    for (let i = 0; i < FACES.length; i++) {
      const z = depth[i];
      if (z < (fast ? .75 : .5)) continue;
      const { num, order } = FACES[i], a = points[order[0]], b = points[order[1]], c = points[order[2]];
      // 一辺100の正三角形の型を、射影した3頂点に合わせる。高さは 50√3。
      ctx.setTransform((c.x - b.x) / 100, (c.y - b.y) / 100,
        ((c.x + b.x) / 2 - a.x) / 86.603, ((c.y + b.y) / 2 - a.y) / 86.603,
        (a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3);
      const front = z > .94;
      ctx.globalAlpha = front ? 1 : Math.min(.66, (z - .5) * 1.5);
      // 正面だけに菱形の象嵌。側面の文字は小さくして出目を際立たせる。
      if (!fast && front) {
        ctx.fillStyle = pal.edge;
        ctx.beginPath();
        ctx.moveTo(0, -46); ctx.lineTo(3.3, -37); ctx.lineTo(0, -31); ctx.lineTo(-3.3, -37);
        ctx.fill(); ctx.fillStyle = pal.ink;
      }
      const size = front ? (num > 9 ? 40 : 46) : 29;
      ctx.font = `900 ${size}px ${font}`;
      const underline = num === 6 || num === 9;
      ctx.fillText(String(num), 0, underline ? 1 : 4);
      if (underline) ctx.fillRect(-8, front ? 22 : 17, 16, 2.5);
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  return {
    resize, draw,
    tone(value) { pal = PALETTE[value] || PALETTE.ivory; },
    get scale() { return scale; },
  };
}

/** 姿勢: 最後の姿勢 R に、軸 axis まわり θ の回転を（ダイスの体の中で）先に掛けたもの。θ=0 で最後の姿勢。 */
export function pose(R, axis, theta) {
  return theta ? mm(R, axisRot(axis, theta)) : R;
}
