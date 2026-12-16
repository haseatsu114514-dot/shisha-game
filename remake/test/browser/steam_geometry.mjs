// Read the painted center in board coordinates, even when a volley moves as one layer.
export function installSteamGeometry() {
  window.steamBulletRect = node => {
    const w = parseFloat(node.style.width) || node.offsetWidth;
    const h = parseFloat(node.style.height) || node.offsetHeight;
    let transform = new DOMMatrix(node.style.transform);
    // Clip a full-height laser at both edges as it enters and leaves the board.
    if (node.classList.contains('laser')) {
      const y = Math.max(0, transform.f);
      const bottom = Math.min(parseFloat(node.closest('.dodge').style.height), transform.f + h);
      return { x: transform.e, y, w, h: Math.max(0, bottom - y) };
    }
    if (node.parentElement.matches('.dodge-formation')) {
      transform = new DOMMatrix(node.parentElement.style.transform).multiply(transform);
    }
    const center = transform.transformPoint({ x: w / 2, y: h / 2 });
    return { x: center.x - w / 2, y: center.y - h / 2, w, h };
  };
  // Walk into an actual projectile to exercise damage even when the current pattern leaves the heart a safe lane.
  const tracked = new WeakMap();
  window.steamInterceptPoint = () => {
    const box = document.querySelector('.dodge');
    const heart = new DOMMatrix(box.querySelector('.dodge-heart').style.transform);
    const width = parseFloat(box.style.width), height = parseFloat(box.style.height), now = performance.now();
    let nearest = Infinity, target;
    for (const node of box.querySelectorAll('.dodge-object')) {
      const b = window.steamBulletRect(node);
      let x = b.x + b.w / 2, y = b.y + b.h / 2;
      const prev = tracked.get(node);
      tracked.set(node, {x, y, now});
      if (prev && now > prev.now && now - prev.now < 200) {
        x += (x-prev.x) * 180 / (now-prev.now);
        y += (y-prev.y) * 180 / (now-prev.now);
      }
      if (x < 16 || x > width - 16 || y < 16 || y > height - 16) continue;
      const distance = Math.hypot(x - heart.e - 14, y - heart.f - 14);
      if (distance < nearest) { nearest = distance; target = { x, y }; }
    }
    return target;
  };
}
