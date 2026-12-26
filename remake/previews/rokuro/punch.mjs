// 半乾きのハガルを真上から見る。口の外周、内周、平らな底と、抜き型の寸法は
// asset_sources/rokuro-blender/render_finish.py と同じ単位。四隅の穴は (±offset, ±offset)。
const FORMS = {
  tsutsu: { outer: 0.86, inner: 0.715, floor: 0.615, hole: 0.101, offset: 0.246 },
  wan:    { outer: 0.81, inner: 0.665, floor: 0.565, hole: 0.099, offset: 0.235 },
  hira:   { outer: 0.94, inner: 0.795, floor: 0.695, hole: 0.111, offset: 0.306 },
};
// ファンネルは、中央の山の天面だけを一回り大きな抜き型で抜く。
const PHUNNEL = { foot: 0.346, top: 0.239, hole: 0.150 };
const SIZE = 768, MID = SIZE / 2, RADIUS = 352;
const LIFT_MS = 420, FINISH_MS = 750;
const SITES = [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]];
const TAU = Math.PI * 2;
const clamp = x => Math.min(1, Math.max(0, x));
function smooth(a, b, n) {
  const t = clamp((n - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function disk(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
}

// 内壁と縁では光の当たる側が逆になる。半径ごとに明るさ・傾き・挽き目を計算し、
// 土と素地の粒を一枚に描いておく。指で抜く間は穴と抜き型だけを重ねて描き直す。
function* dryBowl(form, scale, chimney) {
  const inner = form.inner * scale, floor = form.floor * scale;
  const base = document.createElement('canvas');
  base.width = base.height = SIZE;
  const ctx = base.getContext('2d');
  const image = ctx.createImageData(SIZE, SIZE);
  let seed = 178;
  const radial = Array.from({ length: (RADIUS + 1) * 4 }, (_, i) => {
    const d = i / 4;
    const wall = smooth(floor - 25, floor + 20, d);
    const rim = smooth(inner - 7, inner + 12, d);
    const edge = smooth(RADIUS - 21, RADIUS, d);
    const rings = 4 * Math.sin(d / 5 + Math.sin(d / 13)) + 2 * Math.sin(d * 0.73) + 2 * Math.cos(d * 1.6);
    // 立ち上がりは口縁と同じ向きに照らし、裾まで緩やかに陰を落とす。
    const top = chimney ? 1 - smooth(chimney.top * scale - 16, chimney.top * scale + 6, d) : 0;
    const side = chimney ? 1 - top - smooth(chimney.top * scale + 6, chimney.foot * scale, d) : 0;
    return {
      value: 173 - 24 * wall + 18 * smooth(floor, inner, d) + 50 * rim - 87 * edge + rings + 36 * top - 30 * side,
      slope: -24 * Math.min(1, d / floor) - 37 * wall + 75 * rim + 47 * edge + 86 * side,
    };
  });
  const maxR2 = (RADIUS + 0.5) * (RADIUS + 0.5);
  for (let y = -MID; y < MID; ++y) {
    // 糸切り後の持ち上げ中に少しずつ計算し、通気穴に切り替える瞬間の負荷を抑える。
    if (y !== -MID && y % 64 === 0) yield;
    const y2 = y * y;
    for (let x = -MID; x < MID; ++x) {
      const d2 = x * x + y2;
      if (d2 > maxR2) continue;
      const d = Math.sqrt(d2);
      // 一画素ごとに砂の細かな明暗と挽き目のずれを出す。
      seed = Math.imul(seed, 1664525) + 1013904223 | 0;
      const r = d + (x * y * 0.000018 + x * 0.002 + (seed & 127) / 256) * (1 - smooth(inner, RADIUS, d));
      const { value, slope } = radial[Math.floor(r * 4)];
      const light = -(0.64 * x + 0.77 * y) / (1 + d);
      const noise = (seed >> 24) * 0.09 + ((seed >> 12 & 255) - 128) * 0.06;
      const t = value + slope * light + noise;
      const i = 4 * ((MID + y) * SIZE + MID + x);
      image.data[i] = t;
      image.data[i + 1] = t * 0.76 - 22;
      image.data[i + 2] = t * 0.60 - 26;
      image.data[i + 3] = 255 * clamp(RADIUS + 0.5 - r);
    }
  }
  ctx.putImageData(image, 0, 0);
  yield;
  // 白い砂と鉄分。光に向いた側の小さなくぼみにも陰をつける。
  const grain = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  for (let i = 0; i < 1350; i++) {
    const a = grain() * TAU, r = (RADIUS - 3) * Math.sqrt(grain());
    const x = MID + r * Math.cos(a), y = MID + r * Math.sin(a);
    const size = 0.6 + grain() ** 4 * 1.7;
    disk(ctx, x, y + 0.7, size, '#fff0b933');
    disk(ctx, x, y, size, i % 3 === 0 ? '#ffdbaf55' : '#3c170d44');
  }
  return base;
}

function guide(ctx, r) {
  // 抜き型でつけた浅い印。明るい切れ目のある輪は、これから抜く所だけ。
  disk(ctx, 0, 0, r, '#5c281844');
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#652d1880';
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ffedb7';
  for (let side = 0; side < 4; side++) {
    const start = (side + 0.05) * TAU / 4;
    ctx.beginPath();
    ctx.arc(0, 0, r, start, start + 0.90 * TAU / 4);
    ctx.stroke();
  }
  disk(ctx, 0, 1, 8, '#591d14aa');
  disk(ctx, 0, 0, 5.5, '#ffedb7');
}

function punched(ctx, r, t, base, x, y) {
  // 断面の奥を暗く、光の当たる右下だけ赤土を残す。
  disk(ctx, 1, 2, r + 4, '#fbc19799');
  disk(ctx, 0, 0, r + 3, '#5b281c');
  const inside = ctx.createRadialGradient(-r * 0.18, -r * 0.23, r * 0.5, 0, 0, r);
  inside.addColorStop(0, '#150f0f');
  inside.addColorStop(0.65, '#331813');
  inside.addColorStop(1, '#87412a');
  disk(ctx, 0, 0, r, inside);
  if (t >= 1) return;

  // 筒をひねって、芯の土を持ち上げる。
  const lift = smooth(0.17, 1, t);
  ctx.globalAlpha = 1 - smooth(0.56, 1, t);
  disk(ctx, r * 1.33 * lift, -r * 0.94 * lift, r, '#2d0f0855');
  ctx.translate(r * lift, -r * 1.65 * lift);
  ctx.rotate(lift * 0.6);
  const metal = ctx.createLinearGradient(-r, -r, r, r);
  ['#565a62', '#fffde4', '#957957', '#f3edde', '#555559'].forEach((c, i) => metal.addColorStop(i / 4, c));
  disk(ctx, 0, r * 0.35 * lift, r, '#63321e');
  disk(ctx, 0, 0, r + 2, metal);
  disk(ctx, 0, 0, r - 6, '#723821');
  ctx.beginPath();
  ctx.arc(0, 2, r - 8, 0, TAU);
  ctx.clip();
  ctx.drawImage(base, -x, -y);
}

export function createPunch(canvas, { onPunch, onDone, onMiss }) {
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let base, holes, radius, count, frame, active, preparation;
  function draw(now) {
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.drawImage(base, 0, 0);
    let elapsed = Infinity;
    for (const { x, y, at } of holes) {
      ctx.save();
      ctx.translate(x, y);
      if (at === null) guide(ctx, radius);
      else {
        elapsed = Math.min(elapsed, now - at);
        punched(ctx, radius, reduced.matches ? 1 : clamp((now - at) / LIFT_MS), base, x, y);
      }
      ctx.restore();
    }
    if (count === holes.length && elapsed >= FINISH_MS) {
      stop();
      onDone();
    } else if (count === holes.length || (!reduced.matches && elapsed < LIFT_MS)) {
      frame = requestAnimationFrame(draw);
    }
  }
  function punch(site) {
    if (site.at !== null) return;
    site.at = performance.now();
    cancelAnimationFrame(frame);
    onPunch(++count);
    if (active) draw(site.at);
  }
  canvas.addEventListener('pointerdown', event => {
    if (!active || event.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * SIZE / rect.width;
    const y = (event.clientY - rect.top) * SIZE / rect.height;
    // 小さい画面でも直径44pxは押せる。既に開いた穴の連打は隣の穴に移さない。
    const distance = site => Math.hypot(site.x - x, site.y - y);
    const nearest = holes.reduce((a, b) => distance(a) < distance(b) ? a : b);
    const hit = distance(nearest) <= Math.max(radius * 1.6, 22 * SIZE / rect.width);
    if (hit && nearest.at === null) punch(nearest);
    else if (count < holes.length) onMiss?.(hit);
  });
  function punchNext() {
    if (!active) return;
    const next = holes.find(site => site.at === null);
    if (next) punch(next);
  }
  canvas.addEventListener('keydown', event => {
    if (!active || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    if (!event.repeat) punchNext();
  });
  // 支援機能から座標のないクリックを受けた場合も、次の一穴を抜く。
  canvas.addEventListener('click', event => {
    if (event.detail === 0) punchNext();
  });

  function stop() {
    cancelAnimationFrame(frame);
    active = false;
    base = null;
    preparation = null;
  }
  function prepare(shape, family = 'straight') {
    if (!preparation || preparation.shape !== shape || preparation.family !== family) {
      const form = FORMS[shape];
      preparation = { shape, family, job: dryBowl(form, RADIUS / form.outer, family === 'phunnel' ? PHUNNEL : null) };
    }
    if (!preparation.bowl) preparation.bowl = preparation.job.next().value;
    return preparation.bowl;
  }
  function start(shape, family = 'straight') {
    // 持ち上げ演出を短くした場合など、間に合わなかった分だけここで描き切る。
    let bowl;
    do { bowl = prepare(shape, family); } while (!bowl);
    stop();
    const form = FORMS[shape];
    const chimney = family === 'phunnel' ? PHUNNEL : null;
    const scale = RADIUS / form.outer;
    base = bowl;
    radius = scale * (chimney?.hole ?? form.hole);
    const sites = chimney ? [[0, 0]] : SITES;
    holes = sites.map(([x, y]) => ({ x: MID + x * scale * form.offset, y: MID + y * scale * form.offset, at: null }));
    active = true;
    count = 0;
    draw(performance.now());
  }
  return { prepare, start, stop, next: punchNext };
}
