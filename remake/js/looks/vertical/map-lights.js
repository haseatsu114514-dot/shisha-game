// 地図の明かり（#5948 指摘15）。同じ大きさの家が並ぶ街で、行ける店と街の目印の周りだけを明るく残し、離れた家並みを暗くまとめる。
// 地図の絵は描き直さず、小さな canvas を1枚重ねる（絵の昼夜・天気・章のどれとも組み合わさる）。
// 夜と雨の昼は、開いている店の前にだけ通りの灯りをともす。休みの店・まだ入れない店には灯りがつかない。
import { el } from "../../core/util.js";

const SIZE = 128; // 引き伸ばして使う。ぼけた明暗だけなので、これで足りる
// 雨の昼は絵がもともと暗いので、陰は薄くして灯りをともす
const SHADE = { day: "rgba(26, 18, 56, .36)", rain: "rgba(20, 14, 44, .26)", night: "rgba(12, 8, 30, .5)" };
const GLOW = { rain: 0.26, night: 0.36 };
const LAMP = "255, 176, 50";

// 街の目印 [x, y, 横の半径, 縦の半径]（正方形の絵に対する百分率）。絵の建物を動かしたら、ここも合わせる。
const LANDMARKS = {
  // 高架駅と電車・緑の大通りとタワー・ガラスの屋根・観覧車・ドーム・アーケードと招き猫・観音堂の境内
  station: [[23, 20, 12, 10], [36, 4, 11, 6], [70, 8, 13, 9], [87.5, 13, 9, 14], [96, 24, 8, 8], [87.5, 31, 10, 8], [90, 46, 10, 11], [4, 9, 9, 9], [49.5, 50, 20, 14], [27, 55, 12, 9]],
  home: [],
  // ガラス屋根の駅と広場・県大会ホール・2本のタワー・水族館・大きな画面のビル・銭湯
  widehanga: [[43, 35, 13, 12], [70, 29, 15, 11], [62, 13, 9, 13], [24.6, 49, 9, 8], [88.5, 37, 11, 12], [26, 31, 11, 9]],
  // 赤れんがの駅と広場・高架の電車・池のある公園・右上のビル街
  tokyo: [[45, 25, 16, 11], [33, 31, 10, 8], [90, 46, 11, 9], [70, 45, 14, 9], [68, 16, 14, 11]],
  // 屋敷・タワー・帆の形のホテル・モスク・クリークの船・飛行機・砂漠とレース場
  dubai: [[33, 24, 14, 11], [61, 15, 8, 16], [96, 15, 8, 13], [36, 35, 10, 9], [68, 34, 13, 8], [35, 56, 9, 7], [92, 50, 10, 8], [26, 86, 18, 11]],
};
const SPOT = [15, 13];

/** 明るく残す所を集める。店は開いている所を強く、休み・未開放は弱く残す。 */
export function mapLightSpots({ pins, landmarks = [] }) {
  return [
    ...landmarks.map(([x, y, rx, ry]) => ({ x, y, rx, ry, keep: 0.85, lamp: false })),
    // 看板は建物の屋根に立って上へ伸びるので、看板に隠れない店先（下）を中心にする
    ...pins.map((pin) => {
      const open = !pin.closed && !pin.locked;
      return { x: pin.x, y: pin.y + 4, rx: SPOT[0], ry: SPOT[1], keep: open ? 1 : 0.5, lamp: open };
    }),
  ];
}

export function createMapLights() {
  const canvas = el("canvas.vt-map-lights", { "aria-hidden": "true", width: SIZE, height: SIZE });
  let drawn = "";

  function pool(ctx, { x, y, rx, ry }, stops) {
    ctx.save();
    ctx.translate(x / 100 * SIZE, y / 100 * SIZE);
    ctx.scale(rx / 100 * SIZE, ry / 100 * SIZE);
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [at, color] of stops) gradient.addColorStop(at, color);
    ctx.fillStyle = gradient;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  /** 同じ店・同じ時間帯なら描き直さない。square でない絵（16:9）は目印の座標を持たないので、店の周りだけを残す。 */
  function render({ pins, region, station, square, night, rain }) {
    const sky = night ? "night" : rain ? "rain" : "day";
    const landmarks = square ? LANDMARKS[station ? "station" : region] || [] : [];
    const spots = mapLightSpots({ pins, landmarks });
    const key = JSON.stringify([spots, sky, square]);
    if (key === drawn) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawn = key;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, SIZE, SIZE);
    if (!pins.length) return;
    const shape = square ? (spot) => spot : (spot) => ({ ...spot, ry: spot.ry * 16 / 9 });
    ctx.fillStyle = SHADE[sky];
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.globalCompositeOperation = "destination-out";
    for (const spot of spots) pool(ctx, shape(spot), [[0, `rgba(0,0,0,${spot.keep})`], [0.55, `rgba(0,0,0,${spot.keep * 0.9})`], [1, "rgba(0,0,0,0)"]]);
    const glow = GLOW[sky];
    if (!glow) return;
    ctx.globalCompositeOperation = "source-over";
    for (const spot of spots) if (spot.lamp) pool(ctx, { ...shape(spot), rx: spot.rx * 0.7, ry: shape(spot).ry * 0.6 }, [[0, `rgba(${LAMP},${glow})`], [0.5, `rgba(${LAMP},${glow * 0.42})`], [1, `rgba(${LAMP},0)`]]);
  }

  return { canvas, render };
}
