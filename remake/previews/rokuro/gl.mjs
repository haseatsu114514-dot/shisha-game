// ろくろの盤・受け皿・土を WebGL で立体として描く（見た目だけ。判定は model.mjs）。
// 2026-12-03 オーナー「リアルで本格的にろくろをやってるような体験ができるようなUIや見た目に仕上げたい」。
// - 土は回転体: 形の数値（render.mjs の targetParams）から外側の壁・口の縁・内側の壁・底の断面を作り、ぐるりと回して網にする
// - 光は左上の窓から。濡れた土の艶（光は止まったまま、土の模様と挽き目だけが回る）、挽き目の凹凸、内側の暗さ、盤に落ちる影
// - 芯が出ていない土は、でこぼこのまま軸の周りを振れて回る。芯が出るほど、なめらかで真っすぐになる
// - カメラは座った自分の目の高さから。工程ごとに寄ったり見下ろしたりする
// 手・道具・案内（金の輪など）は pov.mjs が 2D の canvas に重ねる。WebGL が使えないときは createGL が null を返し、
// app.mjs は render.mjs の 2D の描き方に戻る。
import { PHUNNEL, WHEEL_RADIUS, frameForRim, pullWallY, radiusAt, wallShift, wheelZoom } from './render.mjs';

const VS = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aAux;
uniform mat4 uVP;
varying vec3 vPos; varying vec3 vNor; varying vec3 vAux;
void main(){ vPos = aPos; vNor = aNor; vAux = aAux; gl_Position = uVP * vec4(aPos, 1.0); }`;

// aAux: x = 土の回る向きの位置（0〜1）、y = 断面の上の位置、z = 種類（0 土の外・1 土の内と底・2 盤の上・3 盤の横・4 受け皿）
const FS = `
precision highp float;
varying vec3 vPos; varying vec3 vNor; varying vec3 vAux;
uniform vec3 uEye; uniform float uAngle; uniform float uRingAmp; uniform float uRingFreq; uniform float uWet;
uniform float uTop; uniform float uFloor; uniform float uRb; uniform vec2 uShadow; uniform float uShadowR;
uniform sampler2D uTex; uniform float uHasTex; uniform float uNight; uniform float uRough; uniform sampler2D uNoise;
uniform sampler2D uClayMaterial; uniform float uHasClayMaterial;
uniform vec4 uStroke; // 挽き上げの高さ、圧、一周で指が上がる距離、芯出しの圧
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
// 模様の元（なめらかな乱れ。r・g・b は別々の模様）。先に作った絵を引くだけにして軽くする。絵は上下左右につながる
vec4 nz(vec2 p){ return texture2D(uNoise, p); }
void main(){
  vec3 n = normalize(vNor), v = normalize(uEye - vPos);
  if (dot(n, v) < 0.0) n = -n;
  float kind = vAux.z, y = vPos.y;
  vec3 albedo; float wet = 0.0, ao = 1.0, gloss = 1.0;
  if (kind < 1.5) {
    // 土: u = 回る向きの位置（土と一緒に回る。0〜1 で一周）、Y = 断面の上の位置。挽き目は高さに沿った細かい凹凸で、少しだけ螺旋にゆらぐ
    float u = vAux.x - uAngle / 6.2831853, Y = vAux.y, th = u * 6.2831853;
    vec3 up = vec3(0.0, 1.0, 0.0) - n * n.y;
    up = length(up) > 1e-3 ? normalize(up) : vec3(0.0);
    if (uRingAmp > 0.001) {
      float ph = Y * uRingFreq * 6.2831853 + 0.5 * sin(th + Y * 3.0) + 2.2 * nz(vec2(u, Y * 0.45)).r;
      float amp = uRingAmp * (0.6 + 0.8 * nz(vec2(u * 2.0, Y * 0.9) + 0.37).g);
      n = normalize(n - up * sin(ph) * amp);
    }
    // 芯が出ていない土の、ざらついたでこぼこ（芯が出るほど消える）。回っているので、横に流れた筋に見える
    if (uRough > 0.001) {
      vec3 side = cross(up, n);
      vec2 q = vec2(u, Y * 2.4);
      float b0 = nz(q).b, bu = nz(q + vec2(0.0, 0.014)).b, bs = nz(q + vec2(0.014, 0.0)).b;
      n = normalize(n + (up * (bu - b0) * 1.6 + side * (bs - b0) * 0.5) * uRough * 9.0);
    }
    float tex = uHasTex > 0.5 ? dot(texture2D(uTex, vec2(u * 3.0, Y * 0.55)).rgb, vec3(0.3333)) : 0.45;
    vec4 earth = nz(vec2(u * 3.0, Y * 0.8) + 0.61);
    float mott = earth.b;
    float slip = nz(vec2(u * 2.0, Y * 0.5) + 0.23).r;
    if (uHasClayMaterial > 0.5) {
      // Blender で焼いた回転体用の肌。R=色むら、G=どべの膜、B=挽き目の高さ。
      vec2 uv = vec2(u, Y * 0.60);
      vec3 material = texture2D(uClayMaterial, uv).rgb;
      float above = texture2D(uClayMaterial, uv + vec2(0.0, 1.0 / 256.0)).b;
      float around = texture2D(uClayMaterial, uv + vec2(1.0 / 256.0, 0.0)).b;
      float relief = 0.20 + 2.15 * uRingAmp;
      n = normalize(n - up * (above - material.b) * relief - cross(up, n) * (around - material.b) * 0.4);
      mott = mix(mott, material.r, 0.75);
      slip = mix(slip, material.g, 0.7);
    }
    // 角度と高さで土に固定した細かい砂粒。どべの厚い所では粒が埋もれる。
    float grain = (earth.a - 0.5) * (0.7 - 0.55 * slip);
    n = normalize(n + up * grain * 0.18);
    albedo = lin(vec3(0.5, 0.31, 0.22)) * (0.82 + 0.9 * (tex - 0.45) + 0.45 * (mott - 0.5) + grain * 0.42);
    // 泥水（どべ）の膜: 艶がまだらに強い所
    wet = uWet * (0.55 + 0.78 * slip + 0.35 * grain);
    albedo *= mix(1.0, 0.86, smoothstep(0.45, 0.8, slip) * uWet);
    if (uStroke.w > 0.0) {
      float contact = uStroke.w * (1.0 - smoothstep(0.02, 0.19, abs(Y / uTop - 0.42)));
      wet += 0.45 * contact;
      albedo *= 1.0 - 0.18 * contact;
    }
    // 指を通った直後の濡れた一筋。土の右端から手前へ回る間、指を上げた分だけ低い所を通る。
    if (uStroke.y > 0.0 && kind < 0.5) {
      float turn = fract(vAux.x - 0.018);
      float edge = Y - uStroke.x + turn * uStroke.z;
      float fresh = uStroke.y * (1.0 - smoothstep(0.0, 0.085, abs(edge))) * (1.0 - turn)
        * smoothstep(uFloor - 0.01, uFloor + 0.08, Y) * smoothstep(0.0, 0.025, uTop - Y);
      wet += 0.65 * fresh;
      albedo *= 1.0 + (0.38 + 0.35 * slip) * fresh;
      n = normalize(n - up * edge * 5.6 * fresh);
    }
    if (kind > 0.5) {
      float d = clamp((uTop - y) / max(uTop - uFloor, 0.05), 0.0, 1.0);
      ao = mix(0.95, 0.22, pow(d, 0.8));
      wet *= 1.2;
    } else {
      ao = mix(0.5, 1.0, smoothstep(0.0, 0.22, y));
    }
  } else if (kind < 2.5) {
    // 盤（アルミの鋳物。土と一緒に回る）: 細い旋盤の筋と、回って伸びた泥水の跡。土の根元は泥水が溜まり、影になる
    float r = length(vPos.xz), a = atan(vPos.z, vPos.x) - uAngle;
    vec2 m = vec2(cos(a), sin(a)) * r;
    albedo = lin(vec3(0.44, 0.44, 0.43)) * (0.92 + 0.05 * sin(r * 110.0) + 0.12 * (nz(m * 0.35).g - 0.5));
    float smear = smoothstep(0.45, 0.74, nz(vec2(a / 6.2831853, r * 1.8) + 0.5).r);
    float streak = nz(vec2(a / 6.2831853, r * 5.0)).g;
    float collar = exp(-max(r - uRb, 0.0) * 3.2);
    float slip = clamp(smear * (0.25 + 0.68 * streak) + collar * 0.95, 0.0, 1.0);
    albedo = mix(albedo, lin(vec3(0.42, 0.27, 0.2)), slip);
    wet = 0.35 + 0.55 * slip;
    gloss = 0.8;
    float sh = 1.0 - smoothstep(uShadowR * 0.55, uShadowR * 1.3, length(vPos.xz - uShadow));
    ao = (1.0 - 0.5 * sh) * (1.0 - 0.45 * exp(-max(r - uRb, 0.0) * 10.0)) * mix(1.0, 0.75, smoothstep(0.9, 1.0, r / ${WHEEL_RADIUS}));
  } else if (kind < 3.5) {
    albedo = lin(vec3(0.3, 0.3, 0.29));
    wet = 0.25; gloss = 0.6;
    ao = 0.7;
  } else {
    // 受け皿（樹脂。動かない）: 飛んだ泥水の跡
    vec2 m = vPos.xz;
    albedo = lin(vec3(0.16, 0.16, 0.17));
    float sp = (smoothstep(0.6, 0.78, nz(m * 0.33 + 0.4).r) + 0.5 * smoothstep(0.7, 0.9, nz(m * 0.9).g)) * (1.0 - smoothstep(2.8, 2.92, length(m) * 2.05 / ${WHEEL_RADIUS}));
    albedo = mix(albedo, lin(vec3(0.42, 0.27, 0.2)), clamp(sp, 0.0, 1.0) * 0.85);
    wet = 0.25 + 0.35 * clamp(sp, 0.0, 1.0); gloss = 0.7;
    ao = mix(0.55, 1.0, smoothstep(-0.42, -0.05, y));
  }
  // 光: 左上の窓（暖かい）と、右からの弱い返し（冷たい）。夜は窓の光を弱め、手元の灯りの色に寄せる
  vec3 L1 = normalize(vec3(-0.55, 0.92, 0.5)), L2 = normalize(vec3(0.95, 0.3, 0.05));
  vec3 C1 = mix(vec3(1.0, 0.89, 0.76) * 1.9, vec3(1.0, 0.78, 0.55) * 1.6, uNight);
  vec3 C2 = mix(vec3(0.45, 0.52, 0.7) * 0.55, vec3(0.3, 0.35, 0.55) * 0.4, uNight);
  float d1 = max(dot(n, L1), 0.0), d2 = max(dot(n, L2), 0.0);
  vec3 amb = mix(vec3(0.05, 0.04, 0.035), vec3(0.24, 0.2, 0.17), n.y * 0.5 + 0.5) * mix(1.0, 0.7, uNight);
  vec3 col = albedo * (C1 * d1 + C2 * d2 + amb) * ao;
  vec3 h1 = normalize(L1 + v), h2 = normalize(L2 + v);
  float spec = pow(max(dot(n, h1), 0.0), mix(14.0, 160.0, clamp(wet, 0.0, 1.0)) * gloss) * wet * 1.5
    + pow(max(dot(n, h1), 0.0), 8.0) * wet * 0.12
    + pow(max(dot(n, h2), 0.0), 50.0) * wet * 0.35;
  col += C1 * spec * 0.55 * mix(1.0, ao, 0.6);
  float F = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 reflection = reflect(-v, n);
  vec3 env = mix(vec3(0.06, 0.05, 0.04), vec3(0.55, 0.46, 0.36), clamp(reflection.y * 0.5 + 0.5, 0.0, 1.0));
  col += env * F * wet * 0.7 * ao;
  if (kind < 1.5) {
    // 面積のある窓が濡れた土に縦長に映り込み、表面の挽き目に沿って反射が途切れる。
    float window = (1.0 - smoothstep(0.06, 0.25, abs(reflection.x + 0.5))) * smoothstep(0.17, 0.38, reflection.y)
      * (1.0 - smoothstep(0.78, 0.99, reflection.y)) * smoothstep(0.12, 0.38, reflection.z);
    float rim = smoothstep(0.4, 0.95, dot(n, normalize(vec3(0.7, 0.65, -0.4))));
    col += C1 * wet * ao * (window * mix(0.17, 0.08, uNight) + rim * F * 0.18);
  }
  gl_FragColor = vec4(pow(aces(col), vec3(1.0 / 2.2)), 1.0);
}`;

// ── 行列 ──
function perspective(halfHeight, aspect, near, far) {
  const f = 1 / halfHeight, nf = 1 / (near - far);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
}
function lookAt(e, t) {
  let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2];
  let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
  let xx = zz, xy = 0, xz = -zx; // up = (0,1,0) × z
  l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
    -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1];
}
function mul(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}

/**
 * 工程ごとのカメラ（座った自分の目）。dist = 土からの距離、elev = 見下ろす角度（度）、ty = 見る高さ、fov = 縦の画角（度）。
 * 芯出しは土の全体、くぼみは上から覗き込み、挽き上げ・形は壁の高さ、糸切りは低く根元を見る。切った後は上から器の内側を見せる。
 * 縦画面で土を大きく見せる（2026-12-03 オーナー「もっと見せていい」RKR18）ので、盤の端は画面から少し切れてよい
 */
export const CAMERA = Object.freeze({
  intro: { dist: 9.2, elev: 30, ty: 0.5, fov: 36 },
  center: { dist: 9.45, elev: 35, ty: 0.55, fov: 36 },
  open: { dist: 9.35, elev: 51, ty: 0.69, fov: 36 },
  pull: { dist: 9.5, elev: 32, ty: 1.33, fov: 36 },
  shape: { dist: 9.65, elev: 33, ty: 1.66, fov: 36 },
  cut: { dist: 9.7, elev: 24, ty: 0.71, fov: 36 },
  done: { dist: 8.85, elev: 60, ty: 1.05, fov: 36 },
});

// 土の網の大きさ（断面の行 × 周りの列）。行の数は穴の有る無しで変えない（無いときは内側の行を上の真ん中に畳む）
const OUT_N = 46, RIM_N = 10, IN_N = 26, FLOOR_N = 6, ROWS = OUT_N + RIM_N + IN_N + FLOOR_N, SEG = 64;
const STRIDE = SEG + 1;
const hasOpening = p => p.rin > 0.02;
const circle = Array.from({ length: STRIDE }, (_, j) => {
  const t = j / SEG * Math.PI * 2;
  return { c: Math.cos(t), s: Math.sin(t),
    c2: Math.cos(2 * t), s2: Math.sin(2 * t),
    c3: Math.cos(3 * t), s3: Math.sin(3 * t),
    c5: Math.cos(5 * t), s5: Math.sin(5 * t) };
});

/** 断面（外の壁 → 口の縁 → 内の壁 → 底の真ん中）。r = 半径、y = 高さ、kind 0 外 / 1 内 */
export function profile(p) {
  const rows = [], h = Math.max(0.2, p.h);
  for (let i = 0; i < OUT_N; i++) {
    const y = h * (1 - Math.pow(1 - i / (OUT_N - 1), 1.6)); // 上ほど細かく（芯出しの山の頂や口の近く）
    rows.push({ r: Math.max(0.005, radiusAt(p, y)), y, kind: 0 });
  }
  const rTop = rows[OUT_N - 1].r, hole = hasOpening(p);
  const rin = hole ? Math.max(0.02, Math.min(p.rin, rTop - 0.06)) : 0;
  // 成形が進むほど口縁の上を平らにならし、角だけ丸く残す。
  const lip = Math.max(0.005, (rTop - rin) / 2), c = (rTop + rin) / 2;
  const finish = p.neck || 0, bump = hole ? Math.min(lip, 0.07) * (1 - 0.32 * finish) : 0;
  for (let i = 1; i <= RIM_N; i++) {
    const a = Math.PI * i / RIM_N;
    rows.push({ r: Math.max(0, c + lip * Math.cos(a)), y: h + bump * Math.sin(a) ** (1 - 0.45 * finish), kind: hole && i > RIM_N / 2 ? 1 : 0 });
  }
  const yF = hole ? Math.max(0.12, Math.min(h - 0.05, h - (p.floor || 0))) : h, T = Math.max(0.07, rTop - rin);
  // ファンネルだけ内壁のうち3行を底に回す。網の行数や外側の形は変えない。
  const spire = hole && p.spire > 0, innerRows = IN_N - (spire ? 3 : 0);
  let riF = 0;
  for (let i = 1; i <= innerRows; i++) {
    if (!hole) { rows.push({ r: 0, y: h, kind: 1 }); continue; }
    const t = 1 - i / innerRows, y = yF + (h - yF) * t; // t: 上 1 → 底 0
    const outer = radiusAt(p, y), push = wallShift(p, y);
    // 口より奥が広くなって指やコテが届かなくならないようにする。挟んだ時だけ内側からも逆向きに押す。
    let ri = Math.min(rin - 0.04 * (1 - t), outer - push - T * (1 + 0.35 * (1 - t))) - 0.4 * push;
    if (p.dome > 0) ri = lerp(ri, Math.min(ri, rin * (0.62 + 0.38 * Math.sqrt(t))), Math.min(1, p.dome / 0.35));
    ri = Math.max(0.03, Math.min(ri, outer - 0.05));
    const corner = 1 - Math.pow(1 - Math.min(1, t * 6), 2); // 底の角を丸める
    riF = ri;
    rows.push({ r: ri * (0.75 + 0.25 * corner), y, kind: 1 });
  }
  if (spire) {
    // Blender の断面に沿って中央を残す。開き始めは内壁を突き抜けない幅・高さに抑え、天面は閉じておく。
    const size = Math.min(p.spire, riF * 0.75 / 0.4);
    const top = h - Math.min(PHUNNEL.drop, (h - yF) * 0.25);
    // 挽き始めは角を立てず、丸い山から口と一緒に肩を締めていく。
    const round = Math.min(1 + 3 * (1 - p.spire), (top - yF) / 0.17);
    const add = (radius, y) => rows.push({ r: size * radius, y, kind: 1 });
    add(0.392, yF);
    add(PHUNNEL.base, yF + 0.007 * round);
    add(0.309, yF + 0.032 * round);
    add(0.284, yF + 0.076 * round);
    add(0.254, top - 0.041 * round);
    add(PHUNNEL.cap, top - 0.01 * round);
    add(0.225, top);
    add(0.14, top);
    add(0, top);
    return rows;
  }
  for (let i = 1; i <= FLOOR_N; i++) {
    if (!hole) { rows.push({ r: 0, y: h, kind: 1 }); continue; }
    rows.push({ r: riF * 0.75 * (1 - i / FLOOR_N), y: yF, kind: 1 });
  }
  return rows;
}

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader');
  return sh;
}

/** 回転体の網（静かな物: 盤・受け皿）。rows = [{r, y, kind}] */
function lathe(rows, seg) {
  const verts = [], idx = [];
  for (let i = 0; i < rows.length; i++) {
    const a = rows[Math.max(0, i - 1)], b = rows[Math.min(rows.length - 1, i + 1)];
    let nr = b.y - a.y, ny = -(b.r - a.r);
    const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
    for (let j = 0; j <= seg; j++) {
      const t = j / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      verts.push(rows[i].r * c, rows[i].y, rows[i].r * s, nr * c, ny, nr * s, j / seg, rows[i].y, rows[i].kind);
    }
  }
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * (seg + 1) + j, b = a + seg + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return { verts: new Float32Array(verts), idx: new Uint16Array(idx) };
}

/** 盤（上の面・横）と受け皿 */
function wheelRows() {
  // 横（下から上）→ 縁 → 上の面（外から真ん中へ）。法線が外・上を向く順
  const R = WHEEL_RADIUS, rows = [{ r: R + 0.03, y: -0.2, kind: 3 }, { r: R + 0.03, y: -0.06, kind: 3 }, { r: R + 0.02, y: -0.02, kind: 2 }];
  for (let i = 14; i >= 0; i--) rows.push({ r: R * i / 14, y: 0, kind: 2 });
  return rows;
}
function panRows() {
  // 受け皿: 外の側（下から）→ 縁 → 内の立ち上がり → 底（盤の下）。法線が外・上・内を向く順
  return [
    { r: 2.98, y: -1.4, kind: 4 }, { r: 2.98, y: -0.3, kind: 4 }, { r: 2.96, y: -0.02, kind: 4 }, { r: 2.9, y: 0.03, kind: 4 },
    { r: 2.83, y: 0.02, kind: 4 }, { r: 2.78, y: -0.06, kind: 4 }, { r: 2.72, y: -0.25, kind: 4 }, { r: 2.62, y: -0.38, kind: 4 },
    { r: 2.4, y: -0.42, kind: 4 }, { r: 2.1, y: -0.42, kind: 4 },
  ].map(row => ({ ...row, r: row.r * WHEEL_RADIUS / 2.05 }));
}

const lerp = (a, b, t) => a + (b - a) * t;

/** 模様の元（上下左右につながる、なめらかな乱れ）。r・g・b に別々の模様。毎回同じ模様になるよう乱数の種を決める */
export function noiseData(size = 256) {
  let seed = 0x5eed1234;
  const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const area = size * size;
  const data = new Uint8Array(area * 4);
  const out = new Float32Array(area);
  // 各オクターブの横方向テーブルは3チャンネル共通。行ごとに再計算しない。
  const octaves = Array.from({ length: 4 }, (_, o) => {
    const cells = 4 << o;
    const i0 = new Uint16Array(size), i1 = new Uint16Array(size), s = new Float32Array(size);
    for (let x = 0; x < size; x++) {
      const f = x / size * cells, i = Math.floor(f), t = f - i;
      i0[x] = i % cells;
      i1[x] = (i + 1) % cells;
      s[x] = t * t * (3 - 2 * t);
    }
    return { cells, i0, i1, s, amp: 0.5 / (1 << o) };
  });
  const total = octaves.reduce((sum, oct) => sum + oct.amp, 0);
  for (let ch = 0; ch < 3; ch++) {
    out.fill(0);
    for (const { cells, i0, i1, s, amp } of octaves) {
      const grid = new Float32Array(cells * cells);
      for (let i = 0; i < grid.length; i++) grid[i] = rand();
      for (let y = 0; y < size; y++) {
        const y0 = i0[y] * cells, y1 = i1[y] * cells, sy = s[y], row = y * size;
        for (let x = 0; x < size; x++) {
          const x0 = i0[x], x1 = i1[x], sx = s[x];
          const a0 = lerp(grid[y0 + x0], grid[y0 + x1], sx);
          const a1 = lerp(grid[y1 + x0], grid[y1 + x1], sx);
          out[row + x] += amp * lerp(a0, a1, sy);
        }
      }
    }
    for (let i = 0; i < area; i++) data[i * 4 + ch] = Math.round(out[i] / total * 255);
  }
  // 未使用だった A を砂粒に使う。光が動いても粒の位置は変わらない。
  for (let i = 0; i < area; i++) data[i * 4 + 3] = Math.round(rand() * 255);
  return data;
}

const rendererOf = gl => {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
};
const isSoftware = renderer => /swiftshader|llvmpipe|software|softpipe/i.test(renderer);
let softwareProbe = null;
/** GPU の無い描き方（ソフトウェア）か。本番の canvas とは別の 1x1 使い捨て canvas で一度だけ確かめる */
function probeSoftware() {
  if (softwareProbe !== null) return softwareProbe;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const gl = c.getContext('webgl', { antialias: false, depth: false, stencil: false, alpha: false });
    if (!gl) return (softwareProbe = false);
    const software = isSoftware(rendererOf(gl));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return (softwareProbe = software);
  } catch { return (softwareProbe = false); }
}

/**
 * WebGL の描き手を作る。使えなければ null。texture = 土の肌の絵、full = GPU が無くても画素を減らさない（試験の撮影用）。
 * onMaterialReady = 波打つ土の反射を描き直せるよう、Blender の肌が読めた時の通知。
 * 戻り値: { render(view, s, params, fx, dt) / project(x, y, z) → {x, y, scale} / quality（画素の細かさの倍率。重い端末で下げる）/ dispose() }
 */
export function createGL(canvas, { texture, full = false, onMaterialReady } = {}) {
  let gl = null;
  // GPU の無い描き方では、縁を滑らかにする処理（重い）を使わない
  const antialias = full || !probeSoftware();
  try { gl = canvas.getContext('webgl', { antialias, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false }); } catch { gl = null; }
  if (!gl) return null;
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link');
  } catch (e) {
    console.warn('rokuro: WebGL の準備に失敗。2D で描く', e);
    return null;
  }
  const loc = name => gl.getUniformLocation(prog, name);
  const U = Object.fromEntries(['uVP', 'uEye', 'uAngle', 'uRingAmp', 'uRingFreq', 'uWet', 'uStroke', 'uTop', 'uFloor', 'uRb', 'uShadow', 'uShadowR', 'uTex', 'uHasTex', 'uNight', 'uRough', 'uNoise', 'uClayMaterial', 'uHasClayMaterial']
    .map(n => [n, loc(n)]));
  const A = { pos: gl.getAttribLocation(prog, 'aPos'), nor: gl.getAttribLocation(prog, 'aNor'), aux: gl.getAttribLocation(prog, 'aAux') };

  const mesh = data => {
    const vb = gl.createBuffer(), ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data.verts, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.idx, gl.STATIC_DRAW);
    return { vb, ib, count: data.idx.length };
  };
  const wheel = mesh(lathe(wheelRows(), SEG)), pan = mesh(lathe(panRows(), SEG));
  // 土の形や傾きが動いた時だけ、同じ配列の中身を更新する
  const clayVerts = new Float32Array(ROWS * STRIDE * 9);
  const closedVerts = clayVerts.subarray(0, (OUT_N + RIM_N) * STRIDE * 9);
  const points = new Float32Array(ROWS * STRIDE * 3);
  const clayIdx = (() => {
    const idx = new Uint16Array((ROWS - 1) * SEG * 6);
    let k = 0;
    for (let i = 0; i < ROWS - 1; i++) for (let j = 0; j < SEG; j++) {
      const a = i * (SEG + 1) + j, b = a + SEG + 1;
      idx[k++] = a; idx[k++] = b; idx[k++] = a + 1; idx[k++] = a + 1; idx[k++] = b; idx[k++] = b + 1;
    }
    return idx;
  })();
  const clay = { vb: gl.createBuffer(), ib: gl.createBuffer() };
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, clay.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, clayIdx, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, clay.vb); gl.bufferData(gl.ARRAY_BUFFER, clayVerts.byteLength, gl.DYNAMIC_DRAW);

  // 模様の元（最高周波数は32セルなので 128×128 + LINEAR 補間で十分に滑らか。生成・転送負荷を 1/4 に抑える）
  const NOISE_SIZE = 128;
  const noise = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, noise);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, NOISE_SIZE, NOISE_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseData(NOISE_SIZE));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  // GPU の無い描き方（ソフトウェア）では、画素を減らして軽くする
  const software = isSoftware(rendererOf(gl));
  const pendingTextures = new AbortController();
  // 土の肌・Blender の焼き込みは、読み込めない間も手続きの模様で描ける。
  function loadTexture(image, { data = false, onReady } = {}) {
    const tex = gl.createTexture();
    const result = { tex, ready: false };
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
    const upload = () => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (data) gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      if (data) gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
      const pow2 = (image.naturalWidth & (image.naturalWidth - 1)) === 0 && (image.naturalHeight & (image.naturalHeight - 1)) === 0;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, pow2 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, pow2 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, pow2 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (pow2) gl.generateMipmap(gl.TEXTURE_2D);
      result.ready = true;
      onReady?.();
    };
    if (image?.complete && image.naturalWidth) upload();
    else image?.addEventListener('load', upload, { once: true, signal: pendingTextures.signal });
    return result;
  }
  const baseTexture = loadTexture(texture);
  const clayMaterial = new Image();
  clayMaterial.decoding = 'async';
  const bakedTexture = loadTexture(clayMaterial, { data: true, onReady: onMaterialReady });
  clayMaterial.src = new URL('../../img/ui/rokuro/clay-material.webp', import.meta.url).href;

  const cam = { ...CAMERA.intro };
  let vp = null, eye = [0, 0, 0], W = 1, H = 1, focal = 1;
  const vpBuf = new Float32Array(16);
  const state = { ox: 0, oz: 0, lift: 0 };
  let lastClay = null;

  function sameShape(a, b) {
    for (const key in a) if (a[key] !== b[key]) return false;
    return true;
  }

  /** 土の網を作る（芯のぶれ・でこぼこ・崩れの傾き・持ち上げを含む） */
  function buildClay(p, s, fx, rowCount) {
    const wob = (s.step === 'center' && !s.done ? s.wobble : 0) + (fx.collapse > 0 ? Math.sin(Math.min(1, fx.collapse) * Math.PI) * 0.5 : 0);
    const lean = fx.collapse > 0 ? Math.sin(Math.min(1, fx.collapse) * Math.PI) * 0.35 : 0;
    const lift = (fx.lift || 0) * 0.12;
    const angle = wob > 0 ? s.angle : 0;
    if (lastClay && lastClay.wob === wob && lastClay.lean === lean && lastClay.lift === lift &&
      lastClay.angle === angle && sameShape(p, lastClay.shape)) return false;
    lastClay = { wob, lean, lift, angle, shape: { ...p } };
    const rows = profile(p);
    const ox = wob * 0.17 * Math.cos(angle), oz = wob * 0.17 * Math.sin(angle);
    state.ox = ox; state.oz = oz; state.lift = lift;
    const h = Math.max(0.2, p.h), P = points;
    const symmetric = wob <= 0.001 && lean === 0;
    for (let i = 0; i < rowCount; i++) {
      const row = rows[i], f = row.y / h;
      const dx = ox * Math.min(1, f + 0.3) + lean * f * f, dz = oz * Math.min(1, f + 0.3);
      const y = row.y + lift, uneven = wob > 0.001 && row.kind === 0;
      const a2 = 1.1 + row.y * 1.7 - 2 * angle, a3 = -0.7 + row.y * 3.1 - 3 * angle, a5 = row.y * 5.3 - 5 * angle;
      const c2 = Math.cos(a2) * 0.6, s2 = Math.sin(a2) * 0.6;
      const c3 = Math.cos(a3) * 0.4, s3 = Math.sin(a3) * 0.4;
      const c5 = Math.cos(a5) * 0.25, s5 = Math.sin(a5) * 0.25;
      for (let j = 0; j <= SEG; j++) {
        const turn = circle[j];
        let r = row.r;
        if (uneven) {
          // sin(t + a) のうち、円周の位置 t による値は表を使う
          const lump = turn.s2 * c2 + turn.c2 * s2 + turn.s3 * c3 + turn.c3 * s3 + turn.s5 * c5 + turn.c5 * s5;
          r *= 1 + wob * 0.085 * lump;
        }
        const k = (i * STRIDE + j) * 3;
        P[k] = r * turn.c + dx;
        P[k + 1] = y;
        P[k + 2] = r * turn.s + dz;
      }
    }
    // 法線: ぶれ・傾きが無い時は回転体の解析法線を使い、外積・平方根を省く。
    for (let i = 0; i < rowCount; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(rowCount - 1, i + 1);
      const a = rows[i0], b = rows[i1];
      const upper = i1 * STRIDE, lower = i0 * STRIDE, current = i * STRIDE;
      let pr = b.y - a.y, py = -(b.r - a.r);
      const pl = Math.hypot(pr, py) || 1; pr /= pl; py /= pl;
      const rowY = rows[i].y, rowKind = rows[i].kind;
      if (symmetric) {
        for (let j = 0; j <= SEG; j++) {
          const turn = circle[j], k = (current + j) * 9, q = (current + j) * 3;
          clayVerts[k] = P[q]; clayVerts[k + 1] = P[q + 1]; clayVerts[k + 2] = P[q + 2];
          clayVerts[k + 3] = pr * turn.c; clayVerts[k + 4] = py; clayVerts[k + 5] = pr * turn.s;
          clayVerts[k + 6] = j / SEG;
          clayVerts[k + 7] = rowY;
          clayVerts[k + 8] = rowKind;
        }
        continue;
      }
      for (let j = 0; j <= SEG; j++) {
        const jm = j === 0 ? SEG - 1 : j - 1, jp = j === SEG ? 1 : j + 1;
        const hi = (upper + j) * 3, lo = (lower + j) * 3;
        const next = (current + jp) * 3, prev = (current + jm) * 3;
        const ax = P[hi] - P[lo], ay = P[hi + 1] - P[lo + 1], az = P[hi + 2] - P[lo + 2];
        const bx = P[next] - P[prev], bz = P[next + 2] - P[prev + 2];
        let nx = ay * bz, ny = az * bx - ax * bz, nz = -ay * bx;
        const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
        if (l < 1e-6) { nx = pr * circle[j].c; ny = py; nz = pr * circle[j].s; } else { nx /= l; ny /= l; nz /= l; }
        const k = (current + j) * 9, q = (current + j) * 3;
        clayVerts[k] = P[q]; clayVerts[k + 1] = P[q + 1]; clayVerts[k + 2] = P[q + 2];
        clayVerts[k + 3] = nx; clayVerts[k + 4] = ny; clayVerts[k + 5] = nz;
        clayVerts[k + 6] = j / SEG; // 一周の境目で 1 を残し、シェーダー側で回転角を引く
        clayVerts[k + 7] = rowY;
        clayVerts[k + 8] = rowKind;
      }
    }
    return true;
  }

  function bind(m) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
    gl.enableVertexAttribArray(A.pos); gl.vertexAttribPointer(A.pos, 3, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(A.nor); gl.vertexAttribPointer(A.nor, 3, gl.FLOAT, false, 36, 12);
    gl.enableVertexAttribArray(A.aux); gl.vertexAttribPointer(A.aux, 3, gl.FLOAT, false, 36, 24);
  }

  function camFor(s, phase) {
    if (phase === 'intro') return CAMERA.intro;
    if (s.done) return CAMERA.done;
    return CAMERA[s.step] || CAMERA.center;
  }

  const api = {
    cam,
    software,
    /** 画素の細かさの倍率（1 = 標準）。描くのが遅い端末では、app.mjs が下げる */
    quality: 1,
    /** 使い終わった GPU の資源をすぐ返す（本編の iframe を閉じた時・2D の描き方に切り替えた時） */
    dispose() {
      pendingTextures.abort();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.width = canvas.height = 1;
    },
    /** GPU の都合で描けなくなった（context lost） */
    lost: () => gl.isContextLost(),
    /** 世界の点 → 板の上の位置（CSS px）。scale = その点での 1 単位の長さ（px） */
    project(x, y, z) {
      if (!vp) return { x: 0, y: 0, scale: 1, w: 1 };
      const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13], cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      return { x: (cx / cw * 0.5 + 0.5) * W, y: (1 - (cy / cw * 0.5 + 0.5)) * H, scale: focal / cw, w: cw };
    },
    eye: () => eye,
    clay: () => state,
    /** 1コマ描く。view = { w, h, pr }（CSS px と画素の比）。dt で カメラを寄せる */
    render(view, s, p, fx, { dt = 0.016, phase = 'play', night = false, ringAmp = 0, wet = 0.8, rise = 0, snap = false } = {}) {
      W = view.w; H = view.h;
      const want = camFor(s, phase), k = snap ? 1 : 1 - Math.exp(-dt * (s.done ? 3.6 : 2.2)); // 切った後は結果の札が出る前に覗き込む
      cam.dist = lerp(cam.dist, want.dist, k);
      cam.elev = lerp(cam.elev, want.elev, k);
      // 形の目印を出す前に、手首の上に余白を作る。
      const margin = Math.min(0.68, Math.max(0, 1.14 - H / W) * 1.85);
      const targetY = lerp(want.ty, CAMERA.shape.ty + margin, frameForRim(s, p));
      cam.ty = lerp(cam.ty, targetY, k);
      cam.fov = lerp(cam.fov, want.fov, k);
      const el = cam.elev * Math.PI / 180;
      eye = [0, cam.ty + Math.sin(el) * cam.dist, Math.cos(el) * cam.dist];
      // 縦長でも画面幅を基準に両手と道具が入るようにする。
      const halfHeight = Math.tan(cam.fov * Math.PI / 360) * Math.max(0.91, H / (W * 1.07)) / wheelZoom(W, H, s, fx, k);
      focal = H / (2 * halfHeight);
      vp = mul(perspective(halfHeight, W / H, 0.5, 40), lookAt(eye, [0, cam.ty, 0]));
      vpBuf.set(vp);
      // 画素の細かさ: GPU は 1.5 倍まで。GPU の無い描き方は粗くする。描くのが遅い端末では quality で下げる（full は試験の撮影用に細かいまま）
      const pr = full ? Math.min(view.pr || 1, 2) : Math.min(view.pr || 1, software ? 0.55 : 1.5) * api.quality;
      if (canvas.width !== Math.round(W * pr) || canvas.height !== Math.round(H * pr)) {
        canvas.width = Math.round(W * pr); canvas.height = Math.round(H * pr);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      // 盤・受け皿・土は外壁から縁を通って内壁まで表向きに張ってある。
      gl.enable(gl.CULL_FACE);
      gl.useProgram(prog);
      // くぼみを作る前は内壁と底が一点に畳まれる。外壁と縁だけ計算・転送する。
      const rowCount = hasOpening(p) ? ROWS : OUT_N + RIM_N;
      const clayChanged = buildClay(p, s, fx, rowCount);
      const h = Math.max(0.2, p.h), L = [-0.55, 0.92, 0.5];
      gl.uniformMatrix4fv(U.uVP, false, vpBuf);
      gl.uniform3fv(U.uEye, eye);
      gl.uniform1f(U.uAngle, s.angle);
      gl.uniform1f(U.uRingAmp, ringAmp);
      gl.uniform1f(U.uRingFreq, 6.5);
      gl.uniform1f(U.uWet, wet);
      gl.uniform4f(U.uStroke, pullWallY(p, p.finger ?? 0), p.pinch ?? 0, rise * (pullWallY(p, 1) - pullWallY(p, 0)), p.pressure ?? 0);
      gl.uniform1f(U.uTop, h + state.lift);
      gl.uniform1f(U.uFloor, Math.max(0.12, h - (p.floor || 0)) + state.lift);
      gl.uniform1f(U.uRb, Math.max(0.3, p.Rb));
      gl.uniform2f(U.uShadow, state.ox - L[0] / L[1] * h * 0.35, state.oz - L[2] / L[1] * h * 0.35);
      gl.uniform1f(U.uShadowR, Math.max(0.4, (p.Rb + p.Rm) / 2));
      gl.uniform1f(U.uNight, night ? 1 : 0);
      gl.uniform1f(U.uRough, s.step === 'center' && !s.done ? Math.min(1, s.wobble) * 0.6 : 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, baseTexture.tex);
      gl.uniform1i(U.uTex, 0); gl.uniform1f(U.uHasTex, baseTexture.ready ? 1 : 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, noise);
      gl.uniform1i(U.uNoise, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, bakedTexture.tex);
      gl.uniform1i(U.uClayMaterial, 2); gl.uniform1f(U.uHasClayMaterial, bakedTexture.ready ? 1 : 0);
      // 手前の土から描き、隠れる盤と受け皿の色計算を深度テストで省く
      bind(clay);
      if (clayChanged) gl.bufferSubData(gl.ARRAY_BUFFER, 0, rowCount === ROWS ? clayVerts : closedVerts);
      gl.drawElements(gl.TRIANGLES, (rowCount - 1) * SEG * 6, gl.UNSIGNED_SHORT, 0);
      bind(wheel); gl.drawElements(gl.TRIANGLES, wheel.count, gl.UNSIGNED_SHORT, 0);
      bind(pan); gl.drawElements(gl.TRIANGLES, pan.count, gl.UNSIGNED_SHORT, 0);
    },
  };
  return api;
}
