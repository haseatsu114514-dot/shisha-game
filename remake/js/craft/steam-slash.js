// #356: オーナーの追加指定で、移動入力にかかわらず上側の前方へ固定。
import { el } from "../core/util.js";

export const SLASH_REACH = 80;
export const SLASH_HALF_ANGLE = Math.PI * 2 / 9;
export const SLASH_RECHARGE_SECONDS = 1.8;
const SLASH_PROFILES = Object.freeze([
  Object.freeze({ tier: 0, reach: SLASH_REACH, recharge: SLASH_RECHARGE_SECONDS, next: 3 }),
  Object.freeze({ tier: 1, reach: 90, recharge: 1.5, next: 6 }),
  Object.freeze({ tier: 2, reach: 100, recharge: 1.2, next: null }),
]);
// #356: オーナー承認済み案A。被弾までに続けて斬った結晶のコンボを数える。
export function slashProfile(wordsCut = 0) {
  return wordsCut >= 6 ? SLASH_PROFILES[2] : wordsCut >= 3 ? SLASH_PROFILES[1] : SLASH_PROFILES[0];
}
const ANGLES = { u: -Math.PI / 2, r: 0, d: Math.PI / 2, l: Math.PI };

export const slashAngle = direction => ANGLES[direction];
// 描画する刃と、切断面の向きを求める軌道は同じ曲線を使う。
const SLASH_CURVE = [
  [[32, -26], [48, -60], [87, -55], [97, -12]],
  [[97, -12], [102, 21], [86, 45], [64, 53]],
];
const SLASH_PATH = SLASH_CURVE.map(([p0, p1, p2, p3], i) => `${i ? "" : `M${p0.join(" ")}`}C${p1.join(" ")} ${p2.join(" ")} ${p3.join(" ")}`).join("");

const SLASH_SAMPLES = [];
for (const points of SLASH_CURVE) for (let i = 0; i <= 24; i++) {
  const t = i / 24, u = 1 - t, u2 = u * u, t2 = t * t, u3 = u2 * u, t3 = t2 * t;
  SLASH_SAMPLES.push({
    px: u3 * points[0][0] + 3 * u2 * t * points[1][0] + 3 * u * t2 * points[2][0] + t3 * points[3][0],
    py: u3 * points[0][1] + 3 * u2 * t * points[1][1] + 3 * u * t2 * points[2][1] + t3 * points[3][1],
    dx: 3 * u2 * (points[1][0] - points[0][0]) + 6 * u * t * (points[2][0] - points[1][0]) + 3 * t2 * (points[3][0] - points[2][0]),
    dy: 3 * u2 * (points[1][1] - points[0][1]) + 6 * u * t * (points[2][1] - points[1][1]) + 3 * t2 * (points[3][1] - points[2][1]),
  });
}

function pointInSector(x, y, dx, dy, edge, reachEps) {
  const distance = Math.hypot(x, y);
  return distance <= reachEps && x * dx + y * dy >= distance * edge - 1e-7;
}

function rayHitsRect(vx, vy, left, right, top, bottom) {
  let near = 0, far = 1;
  if (Math.abs(vx) < 1e-7) {
    if (left > 0 || right < 0) return false;
  } else {
    const t0 = left / vx, t1 = right / vx;
    near = Math.max(near, t0 < t1 ? t0 : t1);
    far = Math.min(far, t0 > t1 ? t0 : t1);
  }
  if (Math.abs(vy) < 1e-7) {
    if (top > 0 || bottom < 0) return false;
  } else {
    const t0 = top / vy, t1 = bottom / vy;
    near = Math.max(near, t0 < t1 ? t0 : t1);
    far = Math.min(far, t0 > t1 ? t0 : t1);
  }
  return near <= far;
}

// 扇形と弾の実寸矩形の交差。端が刃に触れた弾も切れる。
export function slashTouchesBullet(b, hx, hy, angle, reach = SLASH_REACH, halfAngle = SLASH_HALF_ANGLE) {
  const left = b.x - hx, right = left + b.w, top = b.y - hy, bottom = top + b.h;
  const reachEps = reach + 1e-7;
  if (right < -reachEps || left > reachEps || bottom < -reachEps || top > reachEps) return false;
  if (left <= 0 && right >= 0 && top <= 0 && bottom >= 0) return true;
  const cx = left > 0 ? left : right < 0 ? right : 0;
  const cy = top > 0 ? top : bottom < 0 ? bottom : 0;
  if (cx * cx + cy * cy > reachEps * reachEps) return false;
  const dx = Math.cos(angle), dy = Math.sin(angle), edge = Math.cos(halfAngle);
  if (pointInSector(left, top, dx, dy, edge, reachEps)
    || pointInSector(right, top, dx, dy, edge, reachEps)
    || pointInSector(left, bottom, dx, dy, edge, reachEps)
    || pointInSector(right, bottom, dx, dy, edge, reachEps)) return true;
  // 両端の半径と矩形の交差（slab法）。
  const a0 = angle - halfAngle, a1 = angle + halfAngle;
  if (rayHitsRect(Math.cos(a0) * reach, Math.sin(a0) * reach, left, right, top, bottom)
    || rayHitsRect(Math.cos(a1) * reach, Math.sin(a1) * reach, left, right, top, bottom)) return true;
  // 円弧が矩形の辺を横切る場合。角も半径も入らない細長い弾を拾う。
  const reachSq = reach * reach;
  if (Math.abs(left) <= reach) {
    const y = Math.sqrt(Math.max(0, reachSq - left * left));
    if ((y >= top && y <= bottom && pointInSector(left, y, dx, dy, edge, reachEps))
      || (-y >= top && -y <= bottom && pointInSector(left, -y, dx, dy, edge, reachEps))) return true;
  }
  if (Math.abs(right) <= reach) {
    const y = Math.sqrt(Math.max(0, reachSq - right * right));
    if ((y >= top && y <= bottom && pointInSector(right, y, dx, dy, edge, reachEps))
      || (-y >= top && -y <= bottom && pointInSector(right, -y, dx, dy, edge, reachEps))) return true;
  }
  if (Math.abs(top) <= reach) {
    const x = Math.sqrt(Math.max(0, reachSq - top * top));
    if ((x >= left && x <= right && pointInSector(x, top, dx, dy, edge, reachEps))
      || (-x >= left && -x <= right && pointInSector(-x, top, dx, dy, edge, reachEps))) return true;
  }
  if (Math.abs(bottom) <= reach) {
    const x = Math.sqrt(Math.max(0, reachSq - bottom * bottom));
    if ((x >= left && x <= right && pointInSector(x, bottom, dx, dy, edge, reachEps))
      || (-x >= left && -x <= right && pointInSector(-x, bottom, dx, dy, edge, reachEps))) return true;
  }
  return false;
}

export const SLASH_ART = '<svg viewBox="0 0 152 152" aria-hidden="true"><circle cx="76" cy="76" r="61" fill="#201927" fill-opacity=".5" stroke="#b6a5cf" stroke-width="2"/><path d="M35 101Q76 20 123 64Q83 39 35 101Z" fill="#edc3f1"/><path d="M35 101Q76 20 123 64" fill="none" stroke="#b9edff" stroke-width="3"/><g transform="translate(0 -10)"><path d="m56 102 44-48 8-3-2 9-44 48Z" fill="#f2f2fa" stroke="#a2b9d0" stroke-width="1.5"/><path d="m49 94 21 19m-14-7-10 11m-3-2 6 6" fill="none" stroke="#d6bc8c" stroke-width="5" stroke-linecap="round"/></g></svg>';
let fxId = 0;
export function buildSlashFx(x, y, angle, reach = SLASH_REACH, hit = false, tier = 0) {
  const id = `steam-slash-${++fxId}`;
  const blade = `${SLASH_PATH}C76 30 74 4 66 -11C59 -25 43 -31 32 -26Z`;
  return el("div.dodge-slash-fx", { "aria-hidden": "true", dataset: { test: "dodge-slash-fx", hit: String(hit), tier: String(tier) },
    style: { left: `${x}px`, top: `${y}px`, "--angle": `${angle}rad`, width: `${reach * 2}px`, height: `${reach * 2}px` },
    // 白い刃先は切断面と同じ曲線を走る。影と残光も同じ絵に収め、発光用のぼかしを重ねない。
    html: `<svg viewBox="-100 -100 200 200">
      <defs>
        <linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="47" y1="25" x2="97" y2="-12">
          <stop stop-color="var(--slash-shadow)" stop-opacity=".38"/>
          <stop offset=".46" stop-color="var(--slash-shadow)"/>
          <stop offset=".78" stop-color="var(--slash-color)"/>
          <stop offset="1" stop-color="#fffef6"/>
        </linearGradient>
      </defs>
      <path class="slash-shock" d="M58 -67A89 89 0 0 1 58 67M70 -70A99 99 0 0 1 98 -13M87 46Q78 62 54 76"/>
      <g class="slash-trail">
        <path d="M18 -12Q59 -91 86 -12Q97 38 44 57Q83 24 60 -9Q44 -34 18 -12Z" fill="url(#${id})"/>
        <path d="M10 -34Q57 -82 91 -33M22 -42Q39 -68 72 -60M84 29Q71 58 32 65" fill="none" stroke="var(--slash-color)" stroke-width="2"/>
        <path d="M24 -21Q47 -42 62 -6Q43 -30 24 -21ZM48 43Q64 31 63 14Q70 31 48 43Z" fill="var(--slash-color)"/>
      </g>
      <g class="slash-blade">
        <path d="${blade}" fill="url(#${id})" stroke="var(--slash-shadow)" stroke-linejoin="round" stroke-width="2"/>
        <path d="M32 -26C48 -60 87 -55 97 -12C83 -44 55 -46 32 -26ZM97 -12Q99 34 64 53Q95 24 97 -12Z" fill="var(--slash-color)"/>
        <path d="M43 -31C73 -48 91 -26 89 -5C82 -26 64 -35 43 -31ZM80 30Q90 5 84 -12Q97 6 80 30Z" fill="#fffef6"/>
        <path class="slash-edge" d="${SLASH_PATH}" fill="none" stroke="#fffef6" stroke-width="3.5" stroke-linecap="round" pathLength="100"/>
      </g>
      <g class="slash-sparks" fill="var(--slash-color)">
        <path d="M40 -44l-6 -18 12 12ZM76 -51l6 -19 -1 21ZM95 -31l17 -18 -11 24ZM103 4l26 4 -27 2ZM99 22l15 8 -18 -3ZM84 46l16 22 -22 -17ZM42 56l-15 17 10 -20Z"/>
        <path d="M68 -47l-2 -10 6 9ZM105 -13l12 -6 -9 11ZM97 36l10 3 -9 3ZM62 48l3 13 11 3 -11 2 -3 14 -2 -14 -11 -2 11 -3Z" fill="#fffef6"/>
      </g>
    </svg>` });
}

/** 刃の近い位置の接線で結晶を二分する。結晶自体の回転はローカル座標へ戻す。 */
export function wordCutGeometry(b, hx, hy, angle, reach = SLASH_REACH, rotation = 0) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const c = Math.cos(angle), s = Math.sin(angle), scale = reach / 100;
  let nearest = Infinity, tx = c, ty = s;
  for (let i = 0; i < SLASH_SAMPLES.length; i++) {
    const sample = SLASH_SAMPLES[i];
    const x = hx + (sample.px * c - sample.py * s) * scale;
    const y = hy + (sample.px * s + sample.py * c) * scale;
    const distX = x - cx, distY = y - cy;
    const distance = distX * distX + distY * distY;
    if (distance < nearest) {
      nearest = distance;
      tx = sample.dx * c - sample.dy * s;
      ty = sample.dx * s + sample.dy * c;
    }
  }
  const length = Math.hypot(tx, ty), wx = -ty / length, wy = tx / length;
  const cr = Math.cos(rotation), sr = Math.sin(rotation);
  const normal = { x: wx * cr + wy * sr, y: -wx * sr + wy * cr };
  const corners = [[0, 0], [b.w, 0], [b.w, b.h], [0, b.h]];
  const side = ([x, y]) => (x - b.w / 2) * normal.x + (y - b.h / 2) * normal.y;
  const halves = [1, -1].map(sign => {
    const polygon = [];
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i], next = corners[(i + 1) % corners.length], va = side(a) * sign, vn = side(next) * sign;
      if (va >= 0) polygon.push(a);
      if ((va >= 0) !== (vn >= 0)) {
        const t = va / (va - vn);
        polygon.push([a[0] + (next[0] - a[0]) * t, a[1] + (next[1] - a[1]) * t]);
      }
    }
    return polygon;
  });
  return { normal, halves };
}

// 結晶の形と回転を保ち、切断面に垂直な方向へ判定のない破片を離す。
export function buildCrystalCutFx(b, hx, hy, angle, reach = SLASH_REACH, reusable = null) {
  const node = reusable || el("div.dodge-crystal-cut", { "aria-hidden": "true" }, [
    el("span.dodge-cut-half.upper", { html: b.node.innerHTML }), el("span.dodge-cut-half.lower", { html: b.node.innerHTML }),
  ]);
  return updateCrystalCutFx(node, b, hx, hy, angle, reach);
}

// 切断する結晶ごとに形だけ書き換え、二つの破片は使い回す。
function updateCrystalCutFx(node, b, hx, hy, angle, reach = SLASH_REACH) {
  const rawTransform = b.node.style.transform || "";
  const rotated = rawTransform !== "" && rawTransform !== "none"
    && (rawTransform.includes("rotate") || rawTransform.includes("matrix") || rawTransform.includes("skew") || rawTransform.includes("scale"));
  const matrix = rotated ? new DOMMatrix(rawTransform) : null;
  const ma = matrix ? matrix.a : 1, mb = matrix ? matrix.b : 0, mc = matrix ? matrix.c : 0, md = matrix ? matrix.d : 1;
  const cut = wordCutGeometry(b, hx, hy, angle, reach, matrix ? Math.atan2(mb, ma) : 0);
  const polygon = points => `polygon(${points.map(([x, y]) => `${(x * 100 / b.w).toFixed(3)}% ${(y * 100 / b.h).toFixed(3)}%`).join(",")})`;
  Object.assign(node.style, {
    left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px`,
    transform: `matrix(${ma},${mb},${mc},${md},0,0)`, transformOrigin: b.node.style.transformOrigin || "center",
  });
  node.style.setProperty("--cut-gradient-angle", `${Math.atan2(cut.normal.x, -cut.normal.y)}rad`);
  cut.halves.forEach((points, i) => {
    const sign = i ? -1 : 1;
    const half = node.children[i];
    half.style.clipPath = polygon(points);
    half.style.setProperty("--cut-x", `${cut.normal.x * sign * 20}px`);
    half.style.setProperty("--cut-y", `${cut.normal.y * sign * 20}px`);
    half.style.setProperty("--cut-still-x", `${cut.normal.x * sign * 2}px`);
    half.style.setProperty("--cut-still-y", `${cut.normal.y * sign * 2}px`);
    half.style.setProperty("--cut-turn", `${sign * 9}deg`);
  });
  return node;
}

/** 大きな噛みつきは周囲の矩形と円の交差。見た目と同じ半径を使う。 */
export function sharkPulseTouchesBullet(b, x, y, radius) {
  const nx = x < b.x ? b.x : x > b.x + b.w ? b.x + b.w : x;
  const ny = y < b.y ? b.y : y > b.y + b.h ? b.y + b.h : y;
  const dx = nx - x, dy = ny - y;
  return dx * dx + dy * dy <= radius * radius;
}

export function buildSharkFx(x, y, angle, reach, pulse = false, hit = false) {
  const id = `steam-bite-${++fxId}`;
  const jaw = "M-12 -80Q57 -96 85 -48Q95 -32 97 -4L78 -17 69 -1 60 -20 49 -5 40 -27 27 -13 18 -37 5 -25Z";
  return el("div.dodge-slash-fx.shark-bite", { "aria-hidden": "true", dataset: { test: "shark-bite", pulse: String(pulse), hit: String(hit) },
    style: { left: `${x}px`, top: `${y}px`, "--angle": `${angle}rad`, width: `${reach * 2}px`, height: `${reach * 2}px` },
    html: `<svg viewBox="-100 -100 200 200">
      <defs><linearGradient id="${id}" x2=".7" y2="1">
        <stop stop-color="var(--slash-shadow)" stop-opacity=".15"/>
        <stop offset=".57" stop-color="var(--slash-color)"/>
        <stop offset=".85" stop-color="#edfaff"/>
        <stop offset="1" stop-color="#fff"/>
      </linearGradient></defs>
      ${pulse ? '<circle class="slash-shock" r="98"/><circle class="slash-shock shark-echo" r="87"/>' : ""}
      <g class="shark-jaw upper"><path d="${jaw}" fill="url(#${id})" stroke="#dfffff" stroke-width="2"/></g>
      <g class="shark-jaw lower"><path d="${jaw}" transform="scale(1 -1)" fill="url(#${id})" stroke="#dfffff" stroke-width="2"/></g>
      <path class="slash-sparks" d="M74 -9L92 0L74 9L82 0ZM100 -16l10 -7 -6 12ZM101 15l11 7 -5 -11Z" fill="#eaffff"/>
    </svg>` });
}
