// 一人称の吐息。近くの煙は大きく流れ、窓の手前で速度を落としながら左右にほどける。
// 濃淡のある房を一度だけ作る。大きなうねりと細い筋を重ねて縁を崩す。
function wisp() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const image = ctx.createImageData(size, size);
  const noise = new Float32Array(size * size);
  for (let step = 32; step >= 2; step /= 2) {
    const n = size / step + 1;
    const grid = Float32Array.from({ length: n * n }, () => Math.random() - .5);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const k = Math.floor(y / step) * n + Math.floor(x / step);
      const u = x % step / step, v = y % step / step;
      const a = grid[k] * (1 - u) + grid[k + 1] * u;
      const b = grid[k + n] * (1 - u) + grid[k + n + 1] * u;
      noise[y * size + x] += ((1 - v) * a + v * b) * Math.sqrt(step / 16);
    }
  }
  for (let i = 0; i < noise.length; i++) {
    const x = (i % size) / (size / 2) - 1, y = Math.floor(i / size) / (size / 2) - 1;
    const r = Math.hypot(x, y);
    if (r >= 1) continue;
    const turn = 2.8 * r, c = Math.cos(turn), s = Math.sin(turn);
    const col = Math.floor((1 + x * c - y * s) * size / 2);
    const row = Math.floor((1 + x * s + y * c) * size / 2);
    const density = (1 - r) * (1 + noise[row * size + col] * 2.8);
    const light = 1 - .115 * Math.min(1, density);
    image.data[4 * i] = 229 * light;
    image.data[4 * i + 1] = 237 * light;
    image.data[4 * i + 2] = 255 * light;
    image.data[4 * i + 3] = 255 * density;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function forwardBreath(view) {
  const canvas = document.createElement("canvas");
  canvas.className = "vth-breath";
  const ctx = canvas.getContext("2d");
  if (!ctx || !view.clientWidth || !view.clientHeight) return;
  const width = canvas.width = 360;
  const height = canvas.height = Math.round(width * view.clientHeight / view.clientWidth);
  const textures = [wisp(), wisp(), wisp()];
  const puffs = Array.from({ length: 60 }, (_, i) => ({
    born: .38 + i * .03, life: 2.65 + Math.random() * 1.13,
    angle: Math.random() * Math.PI * 2, spin: Math.random() * 2 - 1,
    speed: 2.2 + Math.random() * 1.15, size: .67 + Math.random() * .52,
    side: Math.random() - .5, texture: textures[i % textures.length],
  }));
  view.append(canvas);
  let raf, last = null, time = 0;
  function pause() {
    cancelAnimationFrame(raf);
    last = null;
  }
  function destroy() {
    pause();
    canvas.remove();
  }
  function tick(now) {
    if (!canvas.isConnected) return;
    if (last != null && now - last < 1000 / 30 - 1) { raf = requestAnimationFrame(tick); return; }
    if (last != null) time += (now - last) / 1000;
    last = now;
    ctx.clearRect(0, 0, width, height);
    let done = true;
    for (const p of puffs) {
      const age = time - p.born;
      if (age >= p.life) continue;
      done = false;
      if (age < 0) break;
      // 口元は画面下中央。奥行き z で投影し、奥の房ほどゆっくり漂わせる。
      const z = 1 + p.speed * age, far = 1 - 1 / z;
      const turn = p.born * 5 + age * 2.3;
      const x = .5 + far * (-.185 + .055 * Math.sin(turn) + p.side * (.19 + age * .17));
      const y = .217 + .67 / z - .018 * age ** 2 + far * .048 * Math.cos(turn);
      const r = width * p.size * (.31 / z + (.08 + .11 * age) * far);
      ctx.save();
      ctx.translate(x * width, y * height);
      ctx.rotate(p.angle + p.spin * age);
      ctx.globalAlpha = (.29 + .32 / z) * (1 - age / p.life) ** 1.7;
      ctx.drawImage(p.texture, -r, -r, 2 * r, 2 * r);
      ctx.restore();
    }
    if (done) destroy();
    else raf = requestAnimationFrame(tick);
  }
  function resume() {
    if (canvas.isConnected) raf = requestAnimationFrame(tick);
  }
  resume();
  return { pause, resume, destroy };
}
