// 店ごとに木部・張り地・金物を替える。寸法はメートル。
export function furniture(scene, shop) {
  const { box, cylinder, quad, shadow } = scene;
  const mint = shop === "peppermint", kilim = shop === "kemuriya";
  const frame = mint ? "#8eab9f" : "#71351f";
  const fabric = mint ? "#bad0bf" : kilim ? "#bb492e" : "#777146";
  const seam = mint ? "#d2deca" : kilim ? "#efaf58" : "#938558";
  const top = mint ? "#f5dcc4" : kilim ? "#c57438" : "#ac5a2e";
  const metal = mint ? "#d79453" : "#513427";

  function sofa(x, z, width, wall) {
    // u は壁に平行、v は通路側が正。クッションや織柄も同じ座標で置く。
    const side = wall === "left" ? 1 : wall === "right" ? -1 : 0;
    const point = (u, y, v) => side ? [x + v * side, y, z + u * side] : [x + u, y, z - v];
    const pad = (u, y, v, w, h, d, color) =>
      box(...point(u, y, v), side ? d : w, h, side ? w : d, color);
    const length = width + .35;
    shadow(x, z, side ? 1.35 : length, side ? length : 1.35);
    pad(0, .22, 0, width, .18, .82, frame);
    pad(0, .56, -.36, width, .61, .12, frame);
    for (const sign of [-1, 1]) {
      const end = sign * (width / 2 - .055);
      for (const v of [-.34, .34]) pad(end, .065, v, .07, .13, .07, metal);
      pad(end, .46, 0, .11, .34, .84, frame);
      pad(end, .635, 0, .11, .025, .84, mint ? seam : top);
    }
    const count = Math.max(1, Math.round(width / .78));
    const w = (width - .22) / count;
    for (let i = 0; i < count; ++i) {
      const u = (i - (count - 1) / 2) * w;
      pad(u, .39, .06, w - .01, .16, .71, fabric);
      pad(u, .445, .417, w - .01, .009, .005, seam);
      pad(u, .68, -.23, w - .01, .46, .19, fabric);
      if (kilim) {
        for (const [r, v, color] of [[.19, -.13, seam], [.16, -.128, "#813529"],
          [.105, -.126, "#d77b37"], [.055, -.124, "#653634"]]) {
          const p = (dx, dy) => point(u + dx, .69 + dy, v);
          quad(p(-r, 0), p(0, r), p(r, 0), p(0, -r), color);
        }
        for (const sign of [-1, 1]) pad(u + sign * w * .38, .69, -.13, .025, .43, .012, seam);
      } else {
        for (const dx of [-.22, .22]) pad(u + dx * w, .72, -.132, .022, .022, .01, frame);
      }
    }
    if (kilim) return;
    // 斜めに立てかけたクッションの縫い目と中央のボタン。
    for (const sign of width < 1.35 ? [-1] : [-1, 1]) {
      const u = sign * (width / 2 - .36);
      const color = mint ? "#f4ad9f" : sign < 0 ? "#d37e4e" : "#efb282";
      const corner = (i, r, v) => {
        const a = i % 4 < 2 ? -r : r, b = (i + 1) % 4 < 2 ? -r : r;
        return point(u + a + b * sign * .16, .635 + b - a * sign * .16, v - b * .4);
      };
      const back = i => corner(i, .133, -.085), edge = i => corner(i, .171, .015), knot = i => corner(i, .014, .077);
      for (let i = 0; i < 4; ++i) {
        quad(edge(i), edge(i + 1), knot(i + 1), knot(i), color);
        quad(edge(i + 1), edge(i), back(i), back(i + 1), color);
      }
      quad(knot(0), knot(1), knot(2), knot(3), seam);
      quad(back(3), back(2), back(1), back(0), color);
    }
  }

  function stool(x, z) {
    shadow(x, z, .72, .72);
    if (mint) {
      cylinder(x, .025, z, .18, .13, .05, metal);
      cylinder(x, .325, z, .042, .029, .55, metal);
      box(x, .239, z, .32, .016, .016, metal);
      box(x, .239, z, .016, .016, .32, metal);
    } else {
      for (const dx of [-.12, .12]) for (const dz of [-.12, .12]) {
        box(x + dx, .3, z + dz, .035, .6, .035, metal);
      }
    }
    if (kilim) {
      box(x, .615, z, .38, .03, .38, metal);
      box(x, .675, z, .38, .09, .38, top);
      box(x + .175, .895, z, .03, .35, .38, metal);
      box(x + .15, .92, z, .04, .28, .34, top);
      box(x - .12, .24, z, .035, .03, .25, metal);
      return;
    }
    const seat = mint ? "#ed9985" : fabric;
    cylinder(x, .615, z, .18, .2, .04, mint ? metal : frame);
    cylinder(x, .66, z, .2, .2, .05, seat);
    cylinder(x, .702, z, .2, .17, .034, seat);
    const ring = (i, y, r) => [x + Math.cos(i * Math.PI / 8) * r, y, z + Math.sin(i * Math.PI / 8) * r];
    for (let i = 0; i < 16; ++i) {
      quad(ring(i, .235, .168), ring(i + 1, .235, .168),
        ring(i + 1, .255, .153), ring(i, .255, .153), mint ? metal : "#a97841");
    }
  }

  function plant(x, z, height, y = 0) {
    const pot = mint ? "#e7bd90" : "#aa5836";
    const r = .12 * height;
    shadow(x, z, 4 * r, 4 * r, y + (y ? .002 : .008));
    const section = (at, a, b, h, color) => cylinder(x, y + at * height, z, r * a, r * b, h * height, color, 10);
    section(.125, .72, 1, .25, pot);
    section(.25, 1.08, 1.08, .04, pot);
    section(.265, .97, .97, .012, "#543226");
    section(.57, .11, .044, .61, "#585929");
    for (let i = 0; i < 15; ++i) {
      const a = i * 2.4, h = i / 14;
      const p = (d, v, s) => [x + (d * Math.cos(a) - s * Math.sin(a)) * height,
        y + (.31 + h * .55 + v) * height, z + (d * Math.sin(a) + s * Math.cos(a)) * height];
      const root = p(0, 0, 0), tip = p(.29 - .17 * h, .16 * h - .02, 0), ridge = p(.14 - .08 * h, .12, 0);
      quad(root, p(.12 - .05 * h, .06, -.065), tip, ridge, i % 2 ? "#537043" : "#3c5535");
      quad(root, ridge, tip, p(.12 - .05 * h, .07, .065), i % 2 ? "#869949" : "#698448");
    }
  }

  function table(x, z, width, depth) {
    shadow(x, z, width + .45, depth + .45);
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      const leg = mint || kilim ? .037 : .073;
      box(x + dx * (width / 2 - .08), .205, z + dz * (depth / 2 - .08), leg, .41, leg, mint ? metal : frame);
    }
    box(x, .41, z, width - .035, .04, depth - .035, mint ? metal : frame);
    box(x, .455, z, width, .05, depth, top);
    const cx = x - width * .22, cz = z + depth * .22;
    plant(x - width * .22 + (width >= depth ? .19 : 0), cz - (depth > width ? .19 : 0), .21, .48);
    shadow(cx, cz, .21, .21, .482, .4);
    cylinder(cx, .53, cz, .049, .05, .1, "#ffa74a", 10);
    cylinder(cx, .578, cz, .044, .044, .008, "#ffe99e", 10);
    cylinder(cx, .601, cz, .016, .001, .042, "#ffface", 8);
  }

  return { sofa, table, stool, plant };
}
