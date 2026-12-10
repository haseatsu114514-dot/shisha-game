// Read the painted center in board coordinates, even when a volley moves or rotates as one layer.
export function installSteamGeometry() {
  const painted = new WeakMap();
  window.steamTideCells = (canvas, rect) => {
    const now = performance.now(), cached = painted.get(canvas);
    if (cached?.now === now) return cached.cells;
    const {width, height} = canvas;
    const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
    const cells = [], dx = rect.w / width, dy = rect.h / height;
    for (let x = 0; x < width; x++) {
      let top = 0, bottom = height - 1;
      while (top <= bottom && data[(top*width+x)*4+3] < 128) top++;
      if (top > bottom) continue;
      while (data[(bottom*width+x)*4+3] < 128) bottom--;
      cells.push({ x: x*dx, y: top*dy, w: dx, h: (bottom-top+1)*dy });
    }
    painted.set(canvas, {now, cells});
    return cells;
  };
  window.steamBulletRect = node => {
    const w = parseFloat(node.style.width) || node.offsetWidth;
    const h = parseFloat(node.style.height) || node.offsetHeight;
    let transform = new DOMMatrix(node.style.transform);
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
