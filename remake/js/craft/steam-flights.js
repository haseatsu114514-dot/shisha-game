// 同じ拍に同じ軌道を飛ぶ珠は、一枚の層として動かす。個々の切断・接触判定にも同じ変換を使う。
import { waveDriftOffset } from "./steam-patterns.js";

export function groupWaveShots(shots) {
  const paths = new Map();
  for (const shot of shots) {
    if (shot.type === "laser" || shot.type === "tide") continue;
    const { x = 0, y = 0, turn = 0 } = shot.orbit || {};
    const key = [shot.delay || 0, shot.angle, shot.speed, shot.drift || 0, x, y, turn].join("/");
    let flight = paths.get(key);
    if (!flight) {
      const cos = Math.cos(shot.angle), sin = Math.sin(shot.angle);
      flight = { originX: x, originY: y, vx: cos * shot.speed, vy: sin * shot.speed,
        acrossX: -sin, acrossY: cos, drift: shot.drift || 0, turn, count: 0, planned: 0 };
      paths.set(key, flight);
    }
    flight.planned++;
    shot.flight = flight;
  }
  for (const shot of shots) {
    if (shot.flight?.planned === 1 && !shot.flight.turn) delete shot.flight;
  }
  return shots;
}

export function advanceFlight(flight, dt) {
  flight.age += dt;
  const across = flight.drift ? waveDriftOffset(flight.drift, flight.age) : 0;
  flight.x = flight.originX + flight.vx * flight.age + flight.acrossX * across;
  flight.y = flight.originY + flight.vy * flight.age + flight.acrossY * across;
  flight.angle = flight.turn * flight.age;
  flight.cos = flight.turn ? Math.cos(flight.angle) : 1;
  flight.sin = flight.turn ? Math.sin(flight.angle) : 0;
}
