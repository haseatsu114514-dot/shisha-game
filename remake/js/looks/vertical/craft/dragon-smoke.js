// 王煙楼「龍の煙」。提供画面の左半分で、口から出た煙の先が首、角、ひげに分かれる。
// 216×264（通常の吐息の320×180以内の画素数）、毎秒12コマ。機材の拡大や次へは待たせない。
import { el, clamp } from "../../../core/util.js";
import { smokeAllowed } from "../../../core/smoke.js";

const shown = new WeakSet();
const ease = t => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
const pearl = "#fff9e9", mist = "#ddd6fa", gold = "#ffd485";

// 口元 (76,216) から、いったん右に吐いてから昇る三つの曲線。最後の接線は頭と同じ向き。
function spine(t) {
  const wave = Math.sin(t * 4), lift = 9 * ease((t - 1) / 1.4);
  const turns = [
    [76,216, 99,224, 157,229, 155 + 6*wave,187],
    [155 + 6*wave,187, 153,146, 43,174 - lift, 44 - 8*wave,115 - lift],
    [44 - 8*wave,115 - lift, 45,81 - lift, 73,78 - lift, 109 + 6*wave,71 - lift],
  ];
  const points = [];
  for (const [x0,y0,x1,y1,x2,y2,x3,y3] of turns) {
    for (let i = points.length ? 1 : 0; i <= 24; i++) {
      const u = i/24, v = 1-u;
      const bezier = (a,b,c,d) => v*v*v*a + 3*v*v*u*b + 3*v*u*u*c + u*u*u*d;
      points.push([bezier(x0,x1,x2,x3), bezier(y0,y1,y2,y3)]);
    }
  }
  return points;
}

function draw(ctx, t) {
  ctx.clearRect(0, 0, 216, 264);
  const points = spine(t);
  const tip = Math.floor(72 * ease(t / 1.05));
  // 細い吐き始めでも、煙の房の間が途切れないようにする。
  ctx.beginPath();
  for (let i = 0; i <= tip; i++) ctx.lineTo(...points[i]);
  ctx.globalAlpha = .68 * (1 - ease((t - 1.7) / .48));
  ctx.strokeStyle = pearl;
  ctx.lineWidth = 2;
  ctx.stroke();
  // 吐き終わると尾からほどける。房ごとに異なる速さで浮かせ、細い筋を残す。
  for (let i = 0; i <= tip; i++) {
    const u = i/72, drift = ease((t - 1.7 - u * .56) / .92);
    const phase = 21*u - 5*t;
    const [x,y] = points[i];
    const r = (2 + 15*u) * (.9 + .1*Math.sin(phase)) * (.5 + .5*ease((tip - i)/10 + t - 1));
    const puff = (dx,dy,radius,color,opacity) => {
      ctx.fillStyle = color;
      ctx.globalAlpha = opacity * (1 - drift);
      ctx.beginPath();
      ctx.arc(x + dx + drift*24*Math.sin(phase), y + dy - drift*42, radius, 0, 2*Math.PI);
      ctx.fill();
    };
    puff(0,0,r*1.52, mist,.11);
    puff(0,0,r, mist,.48);
    puff(r*.6*Math.cos(phase),r*.6*Math.sin(phase),r*.67, pearl,.57);
    puff(-r*.7*Math.cos(phase),-r*.7*Math.sin(phase),r*.38, gold,.42);
    puff(r*1.3*Math.sin(phase),r*1.3*Math.cos(phase),r*.35, pearl,.19);
  }

  const form = ease((t - .9)/.52), release = ease((t - 2.13)/.75);
  if (!form || release === 1) return;
  const [x,y] = points[tip];
  ctx.save();
  ctx.translate(x + release*13, y - release*20);
  ctx.rotate(-.18 + .09*Math.sin(t * 4));
  const size = form * (1 - release*.32);
  ctx.scale(size, size);
  const plume = (path, color = pearl, opacity = 1) => {
    ctx.globalAlpha = opacity * (1-release);
    ctx.fillStyle = color;
    ctx.fill(new Path2D(path));
  };
  // 後ろへなびくたてがみ。煙の筋が順に枝分かれして角とひげになる。
  const billow = Math.sin(6*t)*6 + release*18;
  plume(`M12 -9 Q-4 -29 -53 ${-40-billow} Q-48 -30 -29 -24 Q-56 -22 -76 ${-34+billow} Q-68 -16 -39 -12 Q-62 -13 -83 2 Q-57 -5 -48 2 Q-29 11 9 8Z`, mist,.74);
  plume("M10 -9 Q-23 -26 -55 -23 Q-26 -19 -18 -10 Q-42 -19 -65 -11 Q-48 -12 -27 -4 Q-12 2 10 -9", pearl,.88);
  for (const offset of [0,19]) {
    ctx.save();
    ctx.translate(offset,-8);
    ctx.scale(ease((t - 1.08 - offset*.006)/.48),1);
    plume("M6 0 Q-9 -15 -9 -37 Q-13 -35 -15 -26 Q-33 -31 -43 -50 Q-41 -32 -31 -27 Q-42 -26 -55 -36 Q-48 -23 -23 -20 Q-12 -17 -7 4Z", gold);
    plume("M2 0 Q-13 -15 -11 -31 Q-17 -14 -2 2Z");
    ctx.restore();
  }
  // 眉・鼻先・上下のあごを首の流れに連ね、口を開く。
  plume("M-20 6 Q-7 -25 16 -20 L31 -24 L28 -17 Q36 -16 40 -8 L54 -6 Q65 -13 71 -6 L67 4 Q57 8 46 4 L48 11 L42 5 Q30 2 21 6 Q4 22 -9 18 L-26 26 L-11 11Z");
  plume("M-22 5 Q0 -11 16 1 L8 8 L21 6 Q8 17 -14 17 L-31 28 L-19 11Z", mist);
  plume("M11 -11 Q29 -4 36 -10 Q28 6 11 -11 M58 -3 Q62 -8 66 -4 L62 -1Z", "#573857");
  plume("M21 -7 L31 -7 Q28 -1 21 -7Z", gold);
  const jaw = 16 + 5*Math.sin(6*t);
  plume(`M8 11 Q29 5 57 ${jaw} L60 ${jaw-4} Q68 ${jaw+7} 48 ${jaw+5} Q30 14 24 29 L27 19 Q14 24 12 36 Q8 26 8 11`, pearl,.91);
  ctx.scale(ease((t-1.08)/.58),1);
  plume(`M62 3 C101 ${-5-billow} 86 -57 55 -38 C39 -27 61 -20 63 -31 C60 -23 43 -27 56 -36 C83 -50 94 ${-7-billow} 55 2Z`, gold);
  plume(`M65 2 C43 -2 42 ${56+billow} -13 37 Q-54 22 -70 51 Q-47 26 -14 40 C46 ${62+billow} 45 3 65 5Z`, pearl,.9);
  ctx.restore();
}

export function dragonSmoke(pull) {
  if (!pull?.dragonSmoke || shown.has(pull)) return null;
  shown.add(pull);
  if (!smokeAllowed() || document.hidden || document.body.classList.contains("reduce-shake")) return null;
  const portrait = el("img", { src: "previews/portrait-stage/img/craft-pull-hajime-exhale.webp", alt: "" });
  const canvas = el("canvas", { width: 216, height: 264, dataset: { test: "pull-dragon-smoke" } });
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const layer = el("div.vtc-serve-dragon", { "aria-hidden": "true" }, [portrait, canvas]);
  portrait.addEventListener("error", () => layer.remove(), { once: true });
  let start, last = -Infinity;
  function tick(now) {
    start ??= now;
    const t = (now - start)/1000;
    if (!layer.isConnected || document.hidden || t >= 3.2) { layer.remove(); return; }
    if (now - last >= 1000/12) {
      last = now;
      portrait.style.opacity = String(1 - ease((t - 1.65)/.6));
      draw(ctx, t);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  return layer;
}
