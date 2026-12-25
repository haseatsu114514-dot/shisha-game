import { workerBreath, ringBreath, smokeTint } from "../core/smoke.js";

// 吸い出しで吐く煙を、温度から連続して決める（VPL93・VPL94・VPL95）。本編 workerBreath の「適温」の吐き方を元に、項目ごとに温度で動かす。
// 煙の「量」と「濃さ・白さ」を分けて決める:
//   量……温度そのもので増える（熱いほど葉から多く出る）。低い＝少し、最適温＝たっぷり、高すぎ＝爆煙
//   濃さ・白さ……最適温に近いほど白く濃い。外れるとどちらへも薄くなる（低い＝薄くて少ない／高すぎ＝薄くて大きすぎる）
// 熱に強い葉（ミントなど）の配合は帯が上にずれ、最適温が高いぶん、白く濃いまま量も多くなる（VPL95）
const SMOKE_GRAY = [0.74, 0.72, 0.7];
const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
function smokeByTemp(t, b, { x, y, color, danger }) {
  const [lo, hi] = b.zone, mid = (b.best[0] + b.best[1]) / 2, base = workerBreath("good", { x, y })[0];
  // 帯の位置で決まる量の倍率（基準の配合＝1.04。ミント多め≒1.25。スイカ・ストロベリー多めでも 0.9 まで）
  const heat = lerp(0.9, 1.3, (mid - 0.47) / 0.2);
  if (t < lo) { // 低い: 薄くて少ない。帯の下端へ近づくほど増える
    const k = (t - 0.12) / (lo - 0.12);
    return { quality: "thin", nice: 0, heat, breaths: [{ ...base, colors: [smokeTint(color, 0.3)], rate: lerp(6, 12, k), size: lerp(0.022, 0.03, k), dur: lerp(0.65, 1.05, k), life: lerp(1.3, 1.9, k),
      alpha: lerp(0.42, 0.6, k), hold: lerp(0.26, 0.36, k), speed: lerp(0.24, 0.36, k), spread: lerp(0.32, 0.42, k) }] };
  }
  if (t <= hi) { // 帯の中: 最適温に近いほど白く濃く、量も増える。帯の上の方ほど量は多め
    const q = 1 - Math.abs(t - mid) / Math.max(mid - lo, hi - mid), up = (t - lo) / (hi - lo);
    const best = t >= b.best[0] && t <= b.best[1], more = heat * lerp(0.88, 1.15, up);
    return { quality: best ? "best" : "good", nice: q, heat, breaths: [{ ...base, colors: [smokeTint(color, lerp(0.28, 0.07, q))], rate: lerp(12, 27, q) * more, size: lerp(0.03, 0.05, q) * Math.sqrt(more),
      dur: lerp(1.1, 1.95, q), life: lerp(2, 3.4, q), alpha: lerp(0.6, 1, q), hold: lerp(0.36, 0.54, q), speed: lerp(0.38, 0.46, q), turb: lerp(0.1, 0.05, q), spread: lerp(0.42, 0.34, q) }] };
  }
  // 高すぎ: 量は爆煙だが、薄くて大きすぎる（濃さは5段で塗るので、0.64〜0.8 で最適温の 1 より2段ほど薄い）。荒れてちぎれて横に散り、白さも抜けて早く崩れる（いい煙ではない）。熱いほどむせた短い煙も混ざる
  const h = (t - hi) / (danger - hi), pale = smokeTint(color, 0.2).map((v, i) => lerp(v, SMOKE_GRAY[i], 0.15 + 0.3 * h));
  const plume = { ...base, colors: [pale], rate: lerp(26, 64, h) * heat, size: lerp(0.055, 0.115, h), dur: lerp(1.7, 2.4, h), life: lerp(2.3, 1.8, h), alpha: lerp(0.8, 0.64, h), hold: lerp(0.34, 0.24, h),
    speed: lerp(0.6, 0.86, h), spread: lerp(0.55, 0.85, h), turb: lerp(0.12, 0.2, h), drag: lerp(1.5, 1.8, h), sway: 0, flat: true, lean: true };
  const breaths = [plume];
  if (h > 0.35) breaths.push({ ...plume, dur: 0.22, rate: 30, size: 0.03, life: 0.9, speed: 0.7, spread: 1.2, delay: 0.15 }, { ...plume, dur: 0.22, rate: 30, size: 0.03, life: 0.9, speed: 0.58, spread: 1.2, angle: plume.angle - 0.25, delay: 0.65 });
  return { quality: "harsh", nice: 0, heat, breaths };
}
// 煙の輪（本編 craft/fx.js の RING と同じ: 口元から右へ吹いた縦長の輪）
const SMOKE_RING = { radius: .03, size: .012, squash: [.55, 1], grow: .03, drift: .085, rise: .05, life: 1.7 };

export function portraitBreath(temp, bands, { x, y, color, last, danger, fullPlume = false, leafWear = 0, rings = 0, critical = false }) {
  const { quality, nice, heat, breaths: raw } = smokeByTemp(temp, bands, { x, y, color, danger });
  // 本編のはじめは横向き（煙は顔の前へ出る）。縦の絵は正面向きなので、口元から少し右下へ吐き、顔の外へ出てから昇らせる（目元にかけない）。
  // 横への広がりは、いい煙ほど細くまとめ、熱すぎる煙は荒れたまま散らす
  const strength = fullPlume && (quality === "best" || quality === "good") ? Math.max(0, (nice - .25) / .75) : 0;
  const breaths = raw.map((s) => {
    const stream = { ...s, angle: s.angle + .34, buoy: s.buoy * .35, speed: s.speed * 1.3, spread: quality === "harsh" ? s.spread : Math.min(s.spread, .34) };
    if (leafWear > 0) {
      stream.rate *= lerp(1, .65, leafWear);
      stream.size *= lerp(1, .82, leafWear);
      stream.alpha *= lerp(1, .6, leafWear);
    }
    if (!strength) return stream;
    // 口元を出たあとで、白い房を大きく右へ広げる。
    // 房の丸を減らし（lean）、放出数と寿命も抑え、320×180・毎秒12枚の既存の描画枠を維持する。
    return { ...stream, lean: strength > .35,
      angle: stream.angle + .13 * strength,
      rate: Math.min(32, stream.rate * lerp(1, 1.00, strength)),
      size: stream.size * lerp(1, 1.66, strength),
      hold: lerp(stream.hold, 0.56, strength),
      life: lerp(stream.life, Math.min(stream.life, 2.92), strength),
      swell: lerp(s.swell, .8, strength),
      alpha: Math.min(1, stream.alpha + 0.13 * strength),
      speed: stream.speed * lerp(1, 1.39, strength),
      drag: lerp(s.drag, 1.28, strength),
      spread: lerp(stream.spread, 0.49, strength),
    };
  });
  // 吸い出しのジャスト。口元を出た白い輪を、少し遅れて金の輪が追いかける。
  if (fullPlume && rings) {
    const ring = { ...SMOKE_RING, x: x + .07, y: y - .025, drift: .28, rise: .09, grow: .046 };
    const gold = [smokeTint("#ffb335", .7)];
    breaths.push(...ringBreath({ ...ring, radius: .07, size: .018, delay: .06, colors: critical ? gold : [smokeTint(color, .08)] }));
    if (rings === 2) breaths.push(...ringBreath({ ...ring, radius: .055, size: .015, delay: .43, colors: critical ? [smokeTint(color, .08)] : gold }));
  } else if (last && quality === "best") breaths.push(...ringBreath({ ...SMOKE_RING, x: x + .035, y: y - .012, colors: [smokeTint(color, .08)], delay: 1.9 }));
  return { quality, nice, heat, strength, breaths };
}

// 王煙楼「龍の煙」。口元からの一筋をたどって煙の房を置き、角・髭の先まで同じ風でほどく。
// 縦画面の通常の煙と同じ320×180。曲線の座標は左上からの升目、太さは房の半径。
export function dragonBreath(color) {
  const pearl = [smokeTint(color, .08)], warm = [smokeTint("#ffcf89", .32)];
  const strand = (delay, dur, from, to, [x0, y0, x1, y1, x2, y2, x3, y3], options) => ({
    delay, dur, colors: pearl, rate: 40, flat: true, lean: true, soft: true, even: true, jitter: .2,
    width: 0, speed: .012, angle: -.7, buoy: .019, turb: .015, swell: .13, hold: .58, life: 1.88,
    ...options,
    move(b, t) {
      const a = 1 - t;
      b.x = (a ** 3 * x0 + 3 * a * a * t * x1 + 3 * a * t * t * x2 + t ** 3 * x3) / 320;
      b.y = (a ** 3 * y0 + 3 * a * a * t * y1 + 3 * a * t * t * y2 + t ** 3 * y3) / 180;
      b.size = lerp(from, to, t) / 180;
    },
  });
  const body = { spine: true, rate: 48, life: 2.7, turb: .032, jitter: .32, alpha: .9 };
  const mane = { angle: -2.6, speed: .026, turb: .032, alpha: .68, rate: 24 };
  const horn = { colors: warm, angle: -1.9, turb: .011, rate: 32 };
  const wisp = { rate: 48, speed: .008, swell: .08, life: 1.5 };
  return [
    // 口元から右へ吐き、胸元で折り返す。外側の薄い房は先に散る。
    { ...workerBreath("good", { x: .5, y: .35, colors: pearl })[0], delay: 0, dur: 1.38, life: 1.25,
      speed: .37, angle: .11, sway: 0, buoy: .04, spread: .12, size: .018, swell: .12,
      turb: .025, rate: 23, lean: true, soft: true },
    strand(0, .36, 2, 6, [160,63, 178,68, 220,65, 220,91], { ...body, rate: 60 }),
    strand(.34, .39, 6, 9, [220,91, 220,133, 154,80, 137,116], body),
    strand(.71, .38, 9, 10, [137,116, 115,163, 48,149, 51,99], body),
    strand(.25, .65, 4, 2, [213,75, 244,122, 150,100, 129,132],
      { rate: 25, life: 2.2, alpha: .42, turb: .06, angle: 1.4, speed: .034 }),
    strand(.78, .42, 6, 1, [133,128, 87,184, 24,133, 55,83], mane),
    // 左肩から立ち上がり、たてがみと二又の角に分かれる。
    strand(1.06, .24, 10, 9, [51,99, 51,74, 54,61, 76,62], body),
    strand(1.18, .3, 7, 1, [63,69, 41,55, 43,78, 24,56], mane),
    strand(1.22, .32, 7, 1, [70,63, 56,43, 44,62, 35,43], mane),
    strand(1.25, .34, 7, 1, [71,66, 69,82, 46,73, 44,94], mane),
    strand(1.23, .41, 4, 1, [73,57, 67,35, 46,48, 36,25], horn),
    strand(1.37, .24, 3, 1, [61,42, 55,38, 50,35, 51,25], horn),
    strand(1.27, .4, 4, 1, [80,55, 82,34, 65,41, 64,17], horn),
    strand(1.43, .23, 2, 1, [75,37, 75,30, 84,30, 81,23], horn),
    // 眉と頬、上下のあごの間は細い隙間を残し、鼻先からひげを巻く。
    strand(1.22, .33, 8, 1, [73,61, 80,37, 92,56, 103,42]),
    strand(1.28, .29, 8, 3, [75,66, 84,71, 96,62, 102,56]),
    strand(1.43, .17, 2, 4, [95,49, 100,51, 97,54, 102,57]),
    strand(1.49, .27, 4, 3, [101,57, 108,61, 117,45, 121,56]),
    strand(1.27, .46, 7, 1, [72,71, 88,71, 109,85, 116,64], { buoy: .012 }),
    strand(1.4, .36, 4, 1, [88,71, 97,82, 80,84, 82,97], mane),
    strand(1.63, .47, 2, 1, [116,55, 130,35, 102,17, 99,34], wisp),
    strand(2.08, .16, 1.5, 1, [99,33, 98,41, 110,41, 109,34], wisp),
    strand(1.65, .66, 2.5, 1, [120,56, 103,66, 131,103, 87,98], wisp),
  ];
}
