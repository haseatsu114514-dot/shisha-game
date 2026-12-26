// 立体のろくろ（gl.mjs）の上に、2D の canvas で重ねる物: 自分の手と道具・案内（金の輪・深さの目盛り）・切り糸・泥水と水の滴。
// 位置は gl.mjs の project（世界の点 → 板の上の位置）で決めるので、カメラが寄っても、土がぶれても、手は土の縁に付いたまま動く。
//
// 手と道具の絵（2026-12-03 オーナー「リアルで本格的にろくろをやってるような体験」。続けて「腕がなんかリアルすぎる」で、ゲームの絵柄（アニメ調の塗り）に描き直した。
// 原画と指示文は asset_sources/ui/rokuro-pov-20261203/）は、
// 座った自分の目から見た手。どの絵も前腕が絵の下の辺から入るので、前腕が画面の外の肩へ向くように回して置き、前腕の輪郭と影を画面の外まで描き継ぐ。
//   芯出し: 左の手で横を支え、右の手を上から添える／くぼみ: 両手の親指を真ん中に沈める
//   挽き上げ: 左の指と右の第二関節で同じ側の壁を挟む。指の位置は断面図にも示す
//   形: 右手の木のコテを外の壁に当てる／糸切り: 両手で切り糸の持ち手を持ち、土の下を手前へ引き抜く
//   くぼみと挽き上げの始めに、海綿（スポンジ）を絞って水を足す（土の艶が戻る）
import { MAX_RPM, OPEN, PULL, wallProgress } from './model.mjs';
import { ART, PHUNNEL, contactShadow, drawHand, drawPullMark, drawWallSection, pullWallY, radiusAt } from './render.mjs';

const clamp01 = v => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ready = im => im && im.complete && im.naturalWidth > 0;

/**
 * 手と道具の絵（build.py が出す）。ax, ay = 当たる所、bx = 前腕の下の辺の真ん中（絵の幅・高さに対する割合）。
 * wrist = 幅480pxの原画で手首の一番細い所の幅。projection = 向きや奥行きによる見かけの比率。
 * half, shade = 下端の前腕の半幅と影の境界（絵の幅に対する割合）
 * 手首は約54mmを想定。焼成前は1単位を約45mmとし、先に手首を合わせてから道具ごとの握りを置く。
 */
const WRIST = 54 / 45;
const SPRITES = {
  cup: { skin: '#f0b798', shadow: '#d59a79', half: .373, shade: .563, ax: 0.996, ay: 0.163, bx: 0.373, ratio: 2.329, wrist: 190, projection: 0.89 },
  thumb: { skin: '#f1b99c', shadow: '#d4977b', half: .338, shade: .27, ax: 0.996, ay: 0.059, bx: 0.338, ratio: 1.962, wrist: 173, projection: 0.79 },
  outside: { skin: '#efb595', shadow: '#d1987d', half: .42, shade: .852, ax: 0.002, ay: 0.259, bx: 0.578, ratio: 2.248, wrist: 212, projection: 0.89 },
  rib: { skin: '#efb795', shadow: '#d29779', half: .369, shade: .855, ax: 0.021, ay: 0.239, bx: 0.631, ratio: 2.104, wrist: 201, projection: 0.89 },
  wire: { skin: '#f2bb9e', shadow: '#d89b7e', half: .27, shade: .48, ax: 0.998, ay: 0.115, bx: 0.270, ratio: 1.608, wrist: 130, projection: 0.81 },
  sponge: { skin: '#f2b392', shadow: '#d9997a', half: .312, shade: .855, ax: 0.206, ay: 0.464, bx: 0.688, ratio: 1.600, wrist: 164, projection: 0.84 },
};
const POV_NAMES = Object.keys(SPRITES);
export const POV_ART = Object.fromEntries(POV_NAMES.map(name => {
  const im = new Image();
  im.decoding = 'async';
  return [name, im];
}));
let povArtStarted = false;
export function preparePovArt(onLoad) {
  if (povArtStarted) return;
  povArtStarted = true;
  for (const name of POV_NAMES) {
    const im = POV_ART[name];
    if (onLoad) im.addEventListener('load', onLoad, { once: true });
    im.src = new URL(`../../img/ui/rokuro/pov_${name}.webp`, import.meta.url).href;
  }
}

/** 土の肌の様子: 挽き目の深さ（芯出しはなめらか、挽くほど筋が立ち、形のコテでならす）と濡れ具合（水を足すと艶が増し、乾くと落ちる） */
export function surface(s, fx, dt) {
  fx.wet = fx.wet ?? 0.85;
  fx.wet = Math.max(0.5, fx.wet - dt * 0.025);
  let ringAmp = 0;
  if (s.step === 'center') ringAmp = 0.08 * s.pressure;
  else if (s.step === 'open') ringAmp = 0.04;
  else if (s.step === 'pull') ringAmp = 0.06 + 0.1 * clamp01(wallProgress(s) / (s.cfg?.pull.count ?? PULL.count));
  else if (s.step === 'shape' || s.step === 'cut' || s.done) {
    // コテが当たったまま土が回ると、挽き目がならされる。
    fx.ribbed = clamp01((fx.ribbed || 0) + (s.shapeGrab ? s.speed * dt * MAX_RPM / 60 : 0));
    ringAmp = lerp(0.16, 0.05, fx.ribbed);
  }
  // 一周あたりの指の移動量。手が速いほど挽き目が立ち、回転が速いほど寝る。
  if (s.pull && fx.prevHand != null && dt > 0) {
    const turns = dt * Math.max(0.05, s.speed) * MAX_RPM / 60;
    fx.rise = lerp(fx.rise, clamp01((s.handY - fx.prevHand) / turns), 1 - Math.exp(-dt * 12));
  } else if (!s.pull || fx.prevHand == null) fx.rise = 0;
  fx.prevHand = s.pull ? s.handY : null;
  return { ringAmp, wet: fx.wet, rise: fx.rise };
}

/** 高さ y（世界）での、土の左右の縁（画面）。カメラから見た接点（少し手前）を使う */
function edges(gl, p, y, extra = 0) {
  const c = gl.clay(), r = Math.max(0.01, radiusAt(p, y)) + extra, ez = Math.max(1, gl.eye()[2]);
  const k = Math.sqrt(Math.max(0, 1 - (r / ez) ** 2)), z = r * r / ez;
  const l = gl.project(c.ox - r * k, y + c.lift, c.oz + z), R = gl.project(c.ox + r * k, y + c.lift, c.oz + z);
  return { l, r: R, y: (l.y + R.y) / 2, scale: (l.scale + R.scale) / 2 };
}

/** 土の向こう側は隠す。手前の弧だけで指と金の輪の高低が分かる。 */
function ring(ctx, gl, y, r, style, width, glow = 0) {
  const c = gl.clay();
  ctx.save();
  ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineCap = 'round';
  if (!gl.software && glow > 0) { ctx.shadowColor = style; ctx.shadowBlur = glow; }
  ctx.beginPath();
  const n = 36, tangent = Math.asin(Math.min(1, r / Math.max(1, gl.eye()[2])));
  let left;
  for (let i = 0; i <= n; i++) {
    const t = lerp(tangent, Math.PI - tangent, i / n), q = gl.project(c.ox + r * Math.cos(t), y + c.lift, c.oz + r * Math.sin(t));
    if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y);
    if (i === n) left = q;
  }
  ctx.stroke();
  ctx.restore();
  return left;
}

/**
 * 手（道具）の絵を1枚置く。at = 当たる所（画面）、shoulder = 前腕を向ける先（画面の外の肩）、size = 絵の幅（px）。
 * mirror で左右反転（左手の絵を右手に）。前腕は、絵の輪郭と影をつないで肘の方へ少し太くする
 */
function place(ctx, name, at, shoulder, size, { mirror = false, alpha = 1, night = false, rotation } = {}) {
  const sp = SPRITES[name], im = POV_ART[name];
  if (!ready(im) || alpha <= 0.01) return false;
  const sw = size, sh = sw * sp.ratio;
  const vx = (sp.bx - sp.ax) * sw * (mirror ? -1 : 1), vy = (1 - sp.ay) * sh;
  const rot = rotation ?? Math.atan2(shoulder.y - at.y, shoulder.x - at.x) - Math.atan2(vy, vx);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(at.x, at.y);
  ctx.rotate(rot);
  if (mirror) ctx.scale(-1, 1);
  ctx.translate(-sp.ax * sw, -sp.ay * sh);
  ctx.scale(sw, sw);
  const l = sp.bx - sp.half + 0.005, r = sp.bx + sp.half - 0.005;
  const y = sp.ratio - 0.012;
  ctx.lineWidth = 0.009;
  ctx.strokeStyle = night ? '#4c2d1b' : '#60361f';
  ctx.fillStyle = night ? '#c1987f' : sp.skin;
  ctx.beginPath();
  ctx.moveTo(l, y); ctx.bezierCurveTo(l - 0.13, y + 0.7, l - 0.1, y + 1.6, l - 0.1, y + 3);
  ctx.lineTo(r + 0.12, y + 3); ctx.bezierCurveTo(r + 0.12, y + 1.6, r + 0.16, y + 0.7, r, y);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = night ? '#ac7f67' : sp.shadow;
  ctx.beginPath();
  ctx.moveTo(sp.shade, y); ctx.bezierCurveTo(sp.shade + 0.1, y + 0.7, sp.shade + 0.06, y + 1.6, sp.shade, y + 3);
  ctx.lineTo(r + 0.114, y + 3); ctx.bezierCurveTo(r + 0.114, y + 1.6, r + 0.154, y + 0.7, r - 0.006, y);
  ctx.fill();
  if (night) ctx.filter = 'brightness(0.82) saturate(0.92)';
  ctx.drawImage(im, 0, 0, 1, sp.ratio);
  ctx.restore();
  return true;
}

function drawParticles(ctx, parts) {
  ctx.save();
  for (const d of parts) {
    ctx.globalAlpha = clamp01(d.life / d.max) * (d.alpha ?? 1);
    ctx.fillStyle = d.color;
    ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * (d.stretch || 1), 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** 糸（切り糸）: a → b の線。下に濃い縁を付けて、明るい盤の上でも見えるように */
function thread(ctx, pts, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [color, width] of [['rgba(40,24,14,.62)', 4.4], ['rgba(250,244,230,.97)', 2.4]]) {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath();
    pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y));
    ctx.stroke();
  }
  ctx.restore();
}

/** 1コマ重ねる。view = { ctx, w, h } */
export function drawOverlay(view, s, p, fx, gl, { dt = 0.016, reduced = false, night = false } = {}) {
  const { ctx, w, h } = view;
  if (!gl.flat) ctx.clearRect(0, 0, w, h);
  const c = gl.clay(), H = Math.max(0.2, p.h), top = edges(gl, p, H), scale = gl.project(c.ox, H * 0.5 + c.lift, c.oz).scale;
  const L = { x: w * 0.05, y: h * 1.18 }, R = { x: w * 0.95, y: h * 1.18 }; // 左右の肩（画面の外）
  const size = name => {
    const { wrist, projection } = SPRITES[name];
    return scale * WRIST * projection * 480 / wrist;
  };
  const hand = (name, at, shoulder, o = {}) => {
    if (ready(POV_ART[name])) place(ctx, name, at, shoulder, size(name), { night, ...o });
    else if (name !== 'sponge') drawHand(ctx, at.x, at.y, scale * 1.12, scale * 0.84, shoulder === R, o.alpha);
  };
  // 右の外手と同じ側の内壁を左の指で支える。手首は器の左上、指先だけは口縁の奥へ入る。
  function support(y, hold) {
    if (!ready(POV_ART.thumb)) return;
    const inner = Math.max(0.02, Math.min(p.rin, radiusAt(p, H) - 0.06));
    // 低いところを挽くときほど深く入れ、奥の指が過度に下がらないところで止める。
    const target = hold ? Math.min(0.49, H - y) : s.step === 'shape' ? 0.21 : -0.06;
    // 指が器に入る時と抜ける時の手首だけをなめらかに。挽く高さは入力に合わせる。
    fx.dip = reduced ? target : lerp(fx.dip ?? target, target, 1 - Math.exp(-32 * dt));
    const tip = gl.project(c.ox + Math.max(0, inner - 0.06), H + c.lift - fx.dip, c.oz);
    ctx.save();
    // 人差し指だけを手前の内縁まで見せる。折った残りの指は奥の縁と胴の裏へ隠す。
    const outer = Math.max(inner, radiusAt(p, H));
    const gap = Math.max(-inner, inner - 0.38); // 指一本の幅だけ口の中を見せる
    const front = Math.acos(gap / inner), back = Math.acos(gap / outer);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w, top.y);
    for (let j = 0; j <= 16; ++j) {
      const a = front * j / 16;
      const q = gl.project(c.ox + inner * Math.cos(a), H + c.lift, c.oz + inner * Math.sin(a));
      ctx.lineTo(q.x, q.y);
    }
    for (let j = 0; j <= 16; ++j) {
      const a = lerp(back, Math.PI, j / 16);
      const q = gl.project(c.ox + outer * Math.cos(a), H + c.lift + 0.025, c.oz - outer * Math.sin(a));
      ctx.lineTo(q.x, q.y);
    }
    for (let j = 1; j <= 10; j++) {
      const q = edges(gl, p, H * (1 - j / 20)).l;
      ctx.lineTo(q.x, q.y);
    }
    ctx.lineTo(0, h); ctx.closePath(); ctx.clip();
    if (p.spire > 0) {
      // 中央の突起を残す型では、指はその奥から支える。
      const r = PHUNNEL.cap * p.spire;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w, h);
      for (let i = 0; i <= 12; i++) {
        const t = i * Math.PI / 12;
        const q = gl.project(c.ox + r * Math.cos(t), H + c.lift - PHUNNEL.drop, c.oz - r * Math.sin(t));
        ctx.lineTo(q.x, q.y);
      }
      ctx.lineTo(0, h); ctx.closePath(); ctx.clip();
    }
    if (hold) contactShadow(ctx, tip, scale, visibleHand);
    const rotation = 1.35 + 0.04 * p.spire + 0.08 * fx.dip + Math.max(0, fx.dip - 0.3) * 0.42;
    place(ctx, 'thumb', tip, L, size('thumb'), { rotation, night, alpha: visibleHand });
    ctx.restore();
  }
  const contacts = [];
  const pressing = s.wasPress && !s.needRelease;

  // 工程が変わった: くぼみと挽き上げの始めに水を足す。糸を引いた時から数える
  if (fx.lastStep !== s.step) {
    fx.sponge = null;
    if (s.step === 'open' || s.step === 'pull') { fx.sponge = 0; fx.wet = 1; }
    fx.toolAlpha = reduced || s.step === 'shape' || s.step === 'pull' ? 1 : 0.25;
    fx.lastStep = s.step;
  }
  if (pressing || s.done || reduced) fx.sponge = null;
  if (fx.sponge != null) fx.sponge += dt;
  const sponging = ready(POV_ART.sponge) && fx.sponge != null && fx.sponge < 1.8;
  // 海綿を置いてから両手を出す。すぐ押し始めても右腕を二重に描かない。
  fx.toolAlpha = sponging ? 0 : lerp(fx.toolAlpha, 1, 1 - Math.exp(-dt * 24));
  const visibleHand = fx.toolAlpha;
  if (s.done) fx.cutT = (fx.cutT ?? 0) + dt; else fx.cutT = null;

  if (sponging) {
    // 海綿を土の上で絞る（少し沈んで、戻る）
    const t = fx.sponge, dip = Math.sin(Math.min(1, t / 0.9) * Math.PI) * 0.12;
    const at = gl.project(c.ox + 0.1, H + 0.55 - dip + c.lift, c.oz + 0.15);
    at.y = Math.min(top.y - scale * 0.15, Math.max(at.y, scale * 2.1));
    const alpha = Math.min(1, t / 0.16, (1.8 - t) / 0.23);
    at.x += (1 - alpha) * scale * 0.62;
    hand('sponge', at, R, { alpha });
    fx.dropAcc = (fx.dropAcc || 0) + (t > 0.3 && t < 1.4 ? dt * 16 : 0);
    const parts = fx.parts || (fx.parts = []);
    while (fx.dropAcc >= 1) {
      fx.dropAcc -= 1;
      parts.push({ x: at.x + (Math.random() - 0.5) * scale * 0.18, y: at.y, vx: (Math.random() - 0.5) * 12, vy: 40 + Math.random() * 60, r: 1.4 + Math.random() * 1.6, stretch: 2.2, life: 0.9, max: 0.9, color: 'rgba(214,232,255,.85)', alpha: 0.9, floor: top.y });
    }
  }
  if (s.step === 'center' && !s.done) {
    // 土の横と上を支える。押すほど深く包み、指が土にかかる
    const k = s.pressure;
    const side = edges(gl, p, H * 0.4).l;
    const cap = edges(gl, p, H * (0.78 - 0.06 * k)).r;
    const lt = { x: side.x + scale * (0.52 + k * 0.23), y: side.y + scale * 0.32 };
    const rt = { x: cap.x - scale * (0.52 + k * 0.24), y: cap.y + scale * 0.38 };
    contactShadow(ctx, lt, scale, k);
    contactShadow(ctx, rt, scale, k);
    hand('cup', lt, L, { rotation: 0.38 });
    hand('cup', rt, R, { mirror: true, rotation: -0.43 });
    if (k > 0.2) contacts.push(lt, rt);
  } else if (s.step === 'open' && !s.done) {
    // ファンネルは親指を少し開いて中央をつぶさず、その周りを沈める。
    const offset = 0.025 + 0.1 * s.depth + p.spire * PHUNNEL.cap;
    const y = H + 0.18 - s.depth * 0.16 + (pressing ? 0 : 0.1);
    const lt = gl.project(c.ox - offset, y + c.lift, c.oz - 0.04), rt = gl.project(c.ox + offset, y + c.lift, c.oz - 0.04);
    if (pressing) {
      contactShadow(ctx, lt, scale, visibleHand);
      contactShadow(ctx, rt, scale, visibleHand);
    }
    hand('cup', lt, L, { rotation: -0.22, alpha: visibleHand });
    hand('cup', rt, R, { mirror: true, rotation: 0.22, alpha: visibleHand });
    if (pressing) contacts.push(lt, rt);
    if (s.tier !== 'easy') {
      // 深さの目盛り（土の右）: 金の帯で離す、赤い線は底が抜ける所
      const gx = w - 30, gy0 = top.y - scale * 0.05, gh = Math.min(h * 0.755 - gy0, scale * 1.5);
      ctx.save();
      ctx.fillStyle = 'rgba(12,8,6,.62)'; ctx.beginPath(); ctx.roundRect(gx - 20, gy0 - 12, 40, gh + 24, 20); ctx.fill();
      const open = s.cfg?.open ?? OPEN, [a, b] = open.target;
      ctx.fillStyle = 'rgba(242,193,78,.35)'; ctx.fillRect(gx - 17, gy0 + gh * a, 34, gh * (b - a));
      ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.strokeRect(gx - 17, gy0 + gh * a, 34, gh * (b - a));
      ctx.fillStyle = '#e0573a'; ctx.fillRect(gx - 17, gy0 + gh * open.pierce - 2, 34, 5);
      ctx.fillStyle = '#d8a07a'; ctx.beginPath(); ctx.roundRect(gx - 8, gy0, 16, Math.max(2, gh * s.depth), 8); ctx.fill();
      const my = gy0 + gh * s.depth;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(gx - 26, my); ctx.lineTo(gx - 42, my - 11); ctx.lineTo(gx - 42, my + 11); ctx.closePath();
      ctx.strokeStyle = '#583421'; ctx.lineWidth = 2; ctx.stroke(); ctx.fill();
      ctx.restore();
    }
  } else if (s.step === 'pull' && !s.done) {
    // 内側から支えられる、器の底から口の縁の手前までを挽く
    const fy = s.pull ? clamp01(s.handY) : 0;
    // 採点と白い輪は入力値を使い、絵の手だけ次の回の開始位置へなめらかに戻す
    fx.handY = reduced ? fy : s.pull ? p.finger : lerp(fx.handY ?? fy, fy, 1 - Math.exp(-dt * 10));
    const y = pullWallY(p, fx.handY);
    const out = edges(gl, p, y, s.pull ? -0.14 : 0.015).r;
    support(y, s.pull);
    drawWallSection(ctx, h, fx.handY, ART);
    // 輪は土と手の間。右端を手が覆っても左端のしずくで高さが読める。
    if (s.pull) {
      let aim;
      if (s.tier !== 'easy') {
        const gy = pullWallY(p, s.guide);
        aim = ring(ctx, gl, gy, radiusAt(p, gy) + 0.07, '#f2c14e', 5, 14);
      }
      const hy = pullWallY(p, fy);
      const mark = ring(ctx, gl, hy, radiusAt(p, hy) + 0.05, 'rgba(255,255,255,.85)', 2.5);
      drawPullMark(ctx, mark, aim);
      contactShadow(ctx, out, scale, visibleHand);
      contacts.push(out);
    } else if (s.tier !== 'easy') {
      const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(performance.now() / 220);
      const start = pullWallY(p, 0);
      ring(ctx, gl, start, radiusAt(p, start) + 0.07, `rgba(242,193,78,${0.5 + pulse * 0.5})`, 4 + pulse * 3, 10 + pulse * 10);
    }
    // 第二関節を当てたまま、親指を左手側に寝かせて、上がるにつれて手首を起こす。
    hand('outside', out, R, { rotation: -0.24 + 0.14 * fx.handY, alpha: visibleHand });
  } else if (s.step === 'shape' && !s.done) {
    // 右手のコテを外の壁に当てる（触っていない間は少し離す）
    // 口より少し下、器が最も膨らむ高さにコテを当てる。
    const stem = p.stem * clamp01(p.neck || 0), y = H * (stem + (1 - stem) * p.belly);
    const q = edges(gl, p, y, -0.045).r, off = s.shapeGrab ? 0 : scale * 0.16;
    support(y, s.shapeGrab);
    if (s.shapeGrab) contactShadow(ctx, q, scale, visibleHand);
    hand('rib', { x: q.x + off, y: q.y }, R, { rotation: 0.02, alpha: visibleHand });
    if (s.shapeGrab) contacts.push(q);
  }
  if ((s.step === 'cut' || s.done) && !sponging) {
    // 糸切り: 両手で持ち手を持ち、糸は土の向こう側を回る。引くと、土の下をくぐって手前へ抜ける
    const drag = clamp01(fx.wirePull ?? 0);
    // ドラッグで最後まで引けばその位置から離れ、タップなら同じ動きを最初から再生。
    const t = s.done ? lerp(drag, 1, clamp01(fx.cutT / 0.45)) : drag;
    const away = s.done ? clamp01((fx.cutT - 0.5) / 0.7) : 0;
    // 脚を抜ける位置で両端と切り口が揃う。手前の空中で糸がV字に折れないようにする。
    const rb = Math.max(0.3, radiusAt(p, 0)), pass = clamp01(t / 0.8);
    const hz = c.oz + rb * lerp(0.42, 1, pass) + 0.1 + Math.max(0, t - 0.8) * 2.5 + away * 0.6;
    const hy = 0.04 - away * 0.25;
    // 持ち手の先が左のペダルに隠れない範囲で、差し込み口より少し広く構える。
    const center = gl.project(c.ox, hy, hz);
    const span = Math.min((rb + 0.39 - t * 0.08) * center.scale, w * (0.22 - t * 0.022));
    const lh = { x: center.x - span, y: center.y }, rh = { x: center.x + span, y: center.y };
    // 糸が手前へ抜けるにつれて、底に隠れる弦が短くなり、最後は一直線に張る。
    const z = rb * pass * pass;
    const alpha = (1 - away) * visibleHand;
    if (z < rb) {
      const x = (rb + 0.06) * Math.sqrt(1 - (z / rb) ** 2); // 横からは差し込み口の面取りも糸を隠す
      thread(ctx, [lh, gl.project(c.ox - x, 0, c.oz + z)], alpha);
      thread(ctx, [rh, gl.project(c.ox + x, 0, c.oz + z)], alpha);
    } else {
      thread(ctx, [lh, rh], alpha);
    }
    hand('wire', lh, L, { rotation: -0.33, alpha });
    hand('wire', rh, R, { rotation: 0.33, mirror: true, alpha });
  }

  // 跳ねる泥水（ろくろが速く、手が触れている所から）と、海綿から落ちる水
  const parts = fx.parts || (fx.parts = []);
  if (reduced) parts.length = 0;
  else {
    fx.slipAcc = (fx.slipAcc || 0) + (contacts.length ? s.speed * 30 * dt : 0);
    while (fx.slipAcc >= 1) {
      fx.slipAcc -= 1;
      if (parts.length >= 90) continue;
      const at = contacts[Math.floor(Math.random() * contacts.length)], side = at.x < w / 2 ? -1 : 1;
      parts.push({ x: at.x, y: at.y, vx: side * (40 + Math.random() * 140) * s.speed, vy: -30 - Math.random() * 70, r: 1.2 + Math.random() * 2.2, life: 0.55, max: 0.55, color: Math.random() < 0.5 ? '#6f432d' : '#8f5c42', alpha: 0.85 });
    }
    for (const d of parts) {
      d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 420 * dt; d.life -= dt;
      if (d.floor != null && d.y >= d.floor) d.life = 0; // 水の滴は土の上で消える
    }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
  }
  drawParticles(ctx, parts);
}
