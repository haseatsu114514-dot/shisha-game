// ハートの外形は目印。中央の白丸だけで雑念との接触を判定する。
export const HEART_SIZE = 20;
const GRAZE_MARGIN = 12;
export function heartHitRadius(gutsTier, focus = 1) {
  return 4 * (1 - 0.2 * gutsTier) / focus;
}
export function heartTouchesBullet(b, x, y, radius) {
  const nearX = Math.max(b.x, Math.min(x, b.x + b.w));
  const nearY = Math.max(b.y, Math.min(y, b.y + b.h));
  return (x - nearX) ** 2 + (y - nearY) ** 2 < radius ** 2;
}

/** 一発につき一度。接近した瞬間でなく、無傷でかすり範囲を抜けた時に確定する。 */
export function completeBulletGraze(b, x, y, hitRadius, invulnerable) {
  if (b.grazed) return false;
  if (invulnerable || heartTouchesBullet(b, x, y, hitRadius)) {
    b.nearHeart = false;
    return false;
  }
  if (heartTouchesBullet(b, x, y, hitRadius + GRAZE_MARGIN)) {
    b.nearHeart = true;
    return false;
  }
  if (!b.nearHeart) return false;
  b.grazed = true;
  b.nearHeart = false;
  return true;
}
