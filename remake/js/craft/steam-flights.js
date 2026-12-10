// 同じ拍に同じ速度・向きで飛ぶ珠を一つの層にまとめる。描画と接触判定は同じ平行移動を使う。
export function groupWaveShots(shots) {
  const paths = new Map();
  for (const shot of shots) {
    if (shot.w != null) continue;
    const key = [shot.delay || 0, shot.angle, shot.speed].join("/");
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

export function advanceFlight(flight, dt) {
  flight.x += flight.vx * dt;
  flight.y += flight.vy * dt;
}
