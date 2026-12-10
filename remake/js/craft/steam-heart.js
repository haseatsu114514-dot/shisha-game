// ハートの外形は目印。中央の白丸だけで雑念との接触を判定する。
export const HEART_SIZE = 27;
const GRAZE_MARGIN = 12;
export function heartHitRadius(gutsTier, focus = 1) {
  return 4 * (1 - 0.2 * gutsTier) / focus;
}
/** 波頭の空洞では被弾・グレイズ・斬撃・リフレッシュを起こさない。矩形弾は従来通り一回で判定する。 */
export function bulletBodyTouches(b, touches) {
  if (!touches(b)) return false;
  return !b.cells || b.cells.some(c => c.h > 0 && touches({ x: b.x + c.x, y: b.y + c.y, w: c.w, h: c.h }));
}

function touchesRect(b, x, y, radius) {
  const nearX = Math.max(b.x, Math.min(x, b.x + b.w));
  const nearY = Math.max(b.y, Math.min(y, b.y + b.h));
  return (x - nearX) ** 2 + (y - nearY) ** 2 < radius ** 2;
}

export function heartTouchesBullet(b, x, y, radius) {
  return b.cells ? bulletBodyTouches(b, rect => touchesRect(rect, x, y, radius)) : touchesRect(b, x, y, radius);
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
