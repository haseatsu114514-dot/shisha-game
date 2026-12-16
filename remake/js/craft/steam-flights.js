import { shapePosition } from "./steam-paths.js";

// 同じ拍に同じ速度・向きで飛ぶ珠を一つの層にまとめる。層は直進し、その中で個々の珠が動く。
export function groupWaveShots(shots) {
  const paths = new Map();
  for (const shot of shots) {
    if (shot.w != null) continue;
    const key = `${shot.delay || 0}/${shot.angle}/${shot.speed}`;
    let flight = paths.get(key);
    if (!flight) {
      flight = { x: 0, y: 0, vx: Math.cos(shot.angle) * shot.speed,
        vy: Math.sin(shot.angle) * shot.speed, count: 0, planned: 0 };
      paths.set(key, flight);
    }
    flight.planned++;
    shot.flight = flight;
  }
  for (const shot of shots) {
    if (shot.flight?.planned === 1) delete shot.flight;
  }
  return shots;
}

// 章別の弾は前半に加速する。平均を元の速度に合わせ、星座の芯と輪郭を予定の拍で揃える。
export function launchMotion(body, speed, distance) {
  body.speed = speed;
  body.ramp = distance / speed;
  body.gain = Math.min(.38, 285 / speed - 1);
  body.age = 0;
}

// 速度の積分を区間の両端で引く。フレームの途中で加速が終わっても進む距離は同じ。
export function flightStep(body, dt) {
  if (!body.ramp) return dt;
  const { age, ramp, gain } = body;
  body.age += dt;
  const start = Math.max(0, ramp - age), end = Math.max(0, ramp - body.age);
  body.currentSpeed = body.speed * (1 + gain - 2 * gain * end / ramp);
  return dt * (1 + gain) - gain * (start - end) * (start + end) / ramp;
}

// 上端は固定。伸長・保持・引き戻しを描画と接触判定で共有する。
export function laserLength(shot, age) {
  const { h, grow, hold, retract } = shot;
  if (age <= 0 || age >= grow + hold + retract) return 0;
  if (age < grow) return h * age / grow;
  if (age <= grow + hold) return h;
  return h * (1 - (age - grow - hold) / retract);
}

export function advanceFlight(flight, dt) {
  dt = flightStep(flight, dt);
  flight.x += flight.vx * dt;
  flight.y += flight.vy * dt;
}

// 星座・花の二拍の間だけ、スローで先発が進めなかった秒数を積む。
// 後発の星をその秒数ぶん盤外へ戻すと、発射音を遅らせずに中央で輪郭に追いつく。
export function syncBloom(wave, time, dt, speedFactor) {
  if (!wave.radius || (speedFactor === 1 && !wave.lag)) return;
  const second = wave.due + wave.shots.at(-1).delay;
  const overlap = Math.max(0, Math.min(time, second) - Math.max(time - dt, wave.due));
  wave.lag = (wave.lag || 0) + overlap * (1 - speedFactor);
  if (time < second) return;
  for (const shot of wave.shots) {
    if (!shot.delay) continue;
    shot.backstep = shot.speed * wave.lag;
    shot.y -= Math.sin(shot.angle) * shot.backstep;
  }
  wave.lag = 0;
}

// 描画、かすり、消去、被弾が参照する左上座標を一緒に更新。尾の向きも実際の変位で求める。
export function placeBullet(b, x, y, height) {
  const lastX = b.x, lastY = b.y;
  b.x = x + b.w / 2;
  b.y = y + b.h / 2;
  shapePosition(b, b.path, height);
  b.x -= b.w / 2;
  b.y -= b.h / 2;
  const dx = b.x - lastX, dy = b.y - lastY;
  const length = Math.sqrt(dx * dx + dy * dy);
  if (length > .001) {
    b.ux = dx / length;
    b.uy = dy / length;
  }
}
