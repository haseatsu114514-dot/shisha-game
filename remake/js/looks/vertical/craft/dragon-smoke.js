// 王煙楼「龍の煙」。吸い出しと同じ煙の房を、ひと息の流れに沿ってふくらませる。
import { el, clamp } from "../../../core/util.js";
import { createSmokeField, GRID_W, GRID_H, smokeAllowed, smokeTint, workerBreath } from "../../../core/smoke.js";

const shown = new WeakSet();
const ease = t => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };

// 通常の吐息と同じ320×180のうち、左側を216:264の枠に切り出す。丸い房の縦横比を保つ。
const W = GRID_W / 2, H = GRID_H / 2, width = Math.round(216 * H / 264);
const xOf = x => x * H / (264 * W);
const warm = [smokeTint("#ffce85", .3)];

function dragonBreath() {
  const field = createSmokeField();
  // 口元から右下へ。吐き終わりの弱い息は手前で渦になって消える。
  field.breath({ ...workerBreath("good", { x: xOf(76), y: 216 / 264 })[0],
    angle: .07, speed: .4, drag: 1.9, buoy: .06, spread: .13, size: .017, swell: .115,
    rate: 26, flat: true, jitter: .3, dur: 1.5, life: 1.3, turb: .02, soft: true, lean: true });

  // 制御点は [横, 縦, 房の半径]。先端が通った後の煙は、浮力と気流に任せる。
  function stream(delay, dur, a, b, c, d, options) {
    field.breath({
      delay, dur, flat: true, even: true, lean: true, soft: true,
      rate: 25, width: 0, jitter: .2, spread: .25, speed: .013, angle: -.65,
      life: 1.72, hold: .6, swell: .14, buoy: .025, drag: 1.15, turb: .014,
      ...options,
      move(breath, u) {
        const v = 1 - u;
        const at = i => a[i] * v**3 + 3 * b[i] * u * v*v + 3 * c[i] * u*u * v + d[i] * u**3;
        breath.x = xOf(at(0));
        breath.y = at(1) / 264;
        breath.size = at(2) / 264;
      },
    });
  }

  // 吐息が折り返して、胴から首にかけて太くなる。外側の薄い煙は気流に乗って先に散る。
  const body = { life: 2.9, turb: .031, speed: .015, jitter: .35, swell: .14, alpha: .88 };
  stream(0, .35, [74,216,3], [109,225,6], [162,224,8], [156,189,8], { ...body, rate: 60, swell: .08, jitter: .25 });
  stream(.33, .46, [156,189,8], [146,144,10], [49,166,11], [45,119,11], { ...body, rate: 48, swell: .085 });
  stream(.77, .36, [45,119,12], [41,89,14], [63,79,15], [102,82,12], body);
  stream(.38, .68, [155,184,6], [118,151,11], [21,152,14], [52,95,6],
    { rate: 17, life: 2, alpha: .39, turb: .063, angle: -2.6, speed: .05 });
  stream(.26, .52, [136,214,3], [159,205,5], [173,162,5], [78,154,2],
    { rate: 28, life: 2.2, alpha: .46, speed: .036, turb: .058 });

  // 首の上から煙が分かれ、うしろへたなびくたてがみと二又の角になる。
  const mane = { angle: -2.6, speed: .026, turb: .035, alpha: .68, rate: 22 };
  stream(.94, .44, [77,87,10], [52,63,9], [41,95,5], [14,77,1], mane);
  stream(1.04, .42, [99,80,10], [79,51,8], [50,83,6], [33,52,1], mane);
  stream(1.12, .42, [95,88,10], [90,110,7], [62,93,5], [52,122,1], mane);
  const horn = { colors: warm, angle: -1.9, turb: .011, rate: 32, life: 1.95 };
  stream(1.07, .52, [98,76,6], [90,36,4], [54,62,4], [37,25,1], horn);
  stream(1.24, .29, [80,52,4], [71,46,3], [61,40,2], [62,25,1], horn);
  stream(1.18, .45, [109,68,5], [111,37,4], [85,45,3], [84,13,1], horn);
  stream(1.36, .24, [101,44,3], [104,35,3], [111,30,2], [110,21,1], horn);

  // 眉と頬の間、あごの上下に空気を残して横顔を作る。
  stream(1.06, .39, [96,81,12], [106,44,10], [125,75,6], [146,52,2]);
  stream(1.13, .35, [100,85,12], [115,90,7], [126,84,5], [145,72,5]);
  stream(1.31, .23, [134,60,3], [140,63,4], [140,71,5], [146,74,5]);
  stream(1.38, .32, [140,74,6], [154,81,7], [169,58,11], [174,75,4]);
  stream(1.13, .5, [96,92,10], [121,93,7], [153,108,5], [166,88,2], { buoy: .012 });
  stream(1.27, .38, [119,94,6], [129,109,5], [108,114,4], [111,130,1], mane);

  // 鼻先から細い二筋が逆向きに巻き、ひげになる。
  const wisp = { rate: 48, turb: .015, speed: .008, alpha: .88, swell: .08, life: 1.35 };
  stream(1.55, .5, [164,73,3], [190,48,3], [151,18,2], [137,38,2], wisp);
  stream(2.02, .2, [139,36,2], [132,45,2], [147,50,2], [151,42,1], wisp);
  stream(1.56, .72, [172,73,4], [147,85,3], [176,145,3], [96,133,1], wisp);
  return field;
}

export function dragonSmoke(pull) {
  if (!pull?.dragonSmoke || shown.has(pull)) return null;
  shown.add(pull);
  if (!smokeAllowed() || document.hidden || document.body.classList.contains("reduce-shake")) return null;
  const portrait = el("img", { src: "previews/portrait-stage/img/craft-pull-hajime-exhale.webp", alt: "" });
  const canvas = el("canvas", { width, height: H, dataset: { test: "pull-dragon-smoke" } });
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const layer = el("div.vtc-serve-dragon", { "aria-hidden": "true" }, [portrait, canvas]);
  portrait.addEventListener("error", () => layer.remove(), { once: true });
  const field = dragonBreath(), image = ctx.createImageData(W, H), pixels = new Uint32Array(image.data.buffer);
  let start, step = 0, frame = -1;
  function tick(now) {
    start ??= now;
    const t = (now - start) / 1000;
    if (!layer.isConnected || document.hidden || t >= 3.8) { layer.remove(); return; }
    // 吸い出しと同じ毎秒60回の計算と12コマの描画。描画の間も少しずつ気流を進める。
    const nextStep = Math.floor(t * 60), nextFrame = Math.floor(t * 12);
    while (step < nextStep) { field.step(); step++; }
    if (frame !== nextFrame) {
      frame = nextFrame;
      field.paint(pixels, W, H);
      ctx.putImageData(image, 0, 0);
      portrait.style.opacity = String(1 - ease((t - 1.7) / .65));
      canvas.style.opacity = String(1 - ease((t - 2.65) / 1.15));
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  return layer;
}
