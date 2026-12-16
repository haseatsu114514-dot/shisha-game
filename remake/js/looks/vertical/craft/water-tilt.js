// 水量の判定は本編に任せ、傾けても瓶の中の水が増減して見えないようにする。
// Blender の回転体を高さ方向に薄い円盤に分け、各断面の水没部分を足す。
// 静止状態は従来の水位をそのまま使う。傾けている間だけ体積から水面を引き直す。
export function bottleLiquid({ half, rim, base, top, visibleBase, pivot: [, cy] }) {
  const slices = [];
  for (let i = 1; i < half.length; i++) {
    const [r0, y0] = half[i - 1], [r1, y1] = half[i];
    const n = Math.ceil((y1 - y0) / 10);
    const height = (y1 - y0) / n;
    for (let j = 0; j < n; j++) {
      const r = r0 + (r1 - r0) * (j + .5) / n;
      slices.push({ y: y0 + (j + .5) * height - cy, r, height, volume: Math.PI * r * r * height });
    }
  }
  const clamp = value => Math.max(0, Math.min(1, value));
  const rad = Math.PI / 180;
  // 判定線は変えず、満水の手前で首の細い部分まで達する。
  const upright = q => visibleBase - (visibleBase - top) * q - (top - rim) * clamp((q - .88) / .12) ** 2;
  function volume(degrees, level) {
    const sin = Math.sin(degrees * rad), cos = Math.cos(degrees * rad);
    let sum = 0;
    for (const disk of slices) {
      if (degrees === 0) {
        sum += disk.volume * clamp(.5 + (disk.y + cy - level) / disk.height);
      } else {
        const d = (level - cy - cos * disk.y) / (sin * disk.r);
        if (d <= -1) sum += disk.volume;
        else if (d < 1) sum += disk.volume * (Math.acos(d) - d * Math.sqrt(1 - d * d)) / Math.PI;
      }
    }
    return sum;
  }
  const lip = a => cy + (rim - cy) * Math.cos(a * rad) + half[0][0] * Math.sin(a * rad);
  function find(lo, hi, above) {
    for (let i = 0; i < 13; i++) {
      const mid = (lo + hi) / 2;
      if (above(mid)) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }
  return {
    upright,
    pose(q, progress) {
      const y = upright(q);
      if (progress <= 0) return { angle: 0, surface: y };
      const amount = volume(0, y);
      // 口を通る水平面の下に残る体積が、今の水量に一致する角度まで傾ける。
      const contact = find(0, 160, a => volume(a, lip(a)) > amount);
      const angle = progress * contact;
      const surface = progress === 1 ? lip(angle) : find(rim - 200, base + 200, h => volume(angle, h) > amount);
      return { angle, surface };
    },
  };
}

// 流れの先端と、指を離したあとの末端を同じ重力で落とす。
// 瓶が元に戻る間、空中に残った水まで口金を追いかけない。
export function spillStream(outerWall) {
  let jet;
  const fall = t => t * (340 + 6400 * t);
  return function draw(dt, outlet, strength, floor, overflowing = false) {
    if (outlet) {
      const [x, y] = outlet;
      const width = 7 + 11 * strength;
      if (!jet || jet.tail > 0) jet = { head: 0, tail: 0 };
      Object.assign(jet, { x, y, width, overflowing });
    }
    if (!jet) return null;
    jet.head += dt;
    if (!outlet) jet.tail += dt;
    const { x, y, width } = jet;
    const last = Math.min(floor - y, fall(jet.head)), first = fall(jet.tail);
    if (last <= first) { jet = null; return null; }
    let left = "", right = "", edge = 0;
    for (let i = 0; i <= 10; i++) {
      const dy = first + (last - first) * i / 10;
      // 立ったままあふれた水は胴の外側を伝い、張り出した所から下に落ちる。
      if (jet.overflowing) edge = Math.max(edge, outerWall(y + dy) - x);
      const offset = Math.max(edge, (19 + width) * (1 - Math.exp(-dy / 85)));
      const r = width * .5 / Math.pow(1 + dy / 50, .22);
      left += (i ? "L" : "M") + (offset - r).toFixed(1) + " " + dy.toFixed(1);
      right = "L" + (offset + r).toFixed(1) + " " + dy.toFixed(1) + right;
    }
    return { transform: 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')', path: left + right + 'Z' };
  };
}
