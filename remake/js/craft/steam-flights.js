// 同じ拍に同じ速度・向きで飛ぶ珠を一つの層にまとめる。描画と接触判定は同じ平行移動を使う。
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

export function advanceFlight(flight, dt) {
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
    if (shot.delay) shot.y -= Math.sin(shot.angle) * shot.speed * wave.lag;
  }
  wave.lag = 0;
}
