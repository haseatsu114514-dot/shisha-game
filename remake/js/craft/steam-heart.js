// ハートの外形は目印。中央の白丸だけで雑念との接触を判定する。
export const HEART_SIZE = 27;
const GRAZE_MARGIN = 12;
export function heartHitRadius(gutsTier, focus = 1) {
  return 4 * (1 - 0.2 * gutsTier) / focus;
}
export function heartTouchesBullet(b, x, y, radius) {
  const bx = b.x, by = b.y;
  const nearX = x < bx ? bx : x > bx + b.w ? bx + b.w : x;
  const nearY = y < by ? by : y > by + b.h ? by + b.h : y;
  const dx = x - nearX, dy = y - nearY;
  return dx * dx + dy * dy < radius * radius;
}

/** 一発につき一度。接近した瞬間でなく、無傷でかすり範囲を抜けた時に確定する。 */
export function completeBulletGraze(b, x, y, hitRadius, invulnerable) {
  if (b.grazed) return false;
  if (invulnerable) {
    b.nearHeart = false;
    return false;
  }
  const bx = b.x, by = b.y;
  const nearX = x < bx ? bx : x > bx + b.w ? bx + b.w : x;
  const nearY = y < by ? by : y > by + b.h ? by + b.h : y;
  const dx = x - nearX, dy = y - nearY;
  const distSq = dx * dx + dy * dy;
  if (distSq < hitRadius * hitRadius) {
    b.nearHeart = false;
    return false;
  }
  const grazeRadius = hitRadius + GRAZE_MARGIN;
  if (distSq < grazeRadius * grazeRadius) {
    b.nearHeart = true;
    return false;
  }
  if (!b.nearHeart) return false;
  b.grazed = true;
  b.nearHeart = false;
  return true;
}
