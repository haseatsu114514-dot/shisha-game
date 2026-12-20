// Orthographic projection shared by both times of day. Units are 1/8 metre.
const n = (v) => Math.round(v * 100) / 100;
const rgb = (v) => [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16));
const hex = (v) =>
  '#' +
  v
    .map((a) =>
      Math.max(0, Math.min(255, Math.round(a)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const solid = (v) => /^#[0-9a-f]{6}$/i.test(v);
const shade = (v, t) => (solid(v) ? hex(rgb(v).map((a) => a * t)) : v);

function drawing(night, seed = 73) {
  const stack = [],
    defs = [],
    cache = new Map();
  const raw = (s) => stack.push(s);
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function local(f, s) {
    const prev = seed;
    seed = s >>> 0;
    f();
    seed = prev;
  }
  const col = (a, b) => {
    const v = night ? b : a;
    return solid(v) ? 'rgb(' + rgb(v) + ')' : v;
  };
  function color(v) {
    if (!night || !solid(v)) return v;
    if (cache.has(v)) return cache.get(v);
    const [r, g, b] = rgb(v);
    const c = hex([6 + r * 0.2, 10 + g * 0.29, 24 + b * 0.46]);
    cache.set(v, c);
    return c;
  }
  const ink = col('#27364c', '#0d1328');
  const pt = (x, y, z = 0) => [n(800 + x + 0.36 * y), n(800 - 0.18 * x + 0.56 * y - z)];
  const points = (arr) => arr.map((p) => pt(...p)).join(' ');
  function style(fill, stroke, sw, opacity = 1) {
    return (
      ' fill="' +
      color(fill) +
      '"' +
      (sw && stroke && stroke !== 'none' ? ' stroke="' + color(stroke) + '" stroke-width="' + sw + '"' : '') +
      (opacity < 1 ? ' opacity="' + n(opacity) + '"' : '')
    );
  }
  function poly(arr, fill, stroke = ink, sw = 0.8, opacity = 1) {
    raw('<polygon points="' + points(arr) + '"' + style(fill, stroke, sw, opacity) + '/>');
  }
  function line(arr, stroke = ink, sw = 1, opacity = 1) {
    raw('<polyline points="' + points(arr) + '"' + style('none', stroke, sw, opacity) + '/>');
  }
  function front(x, y, z, w, h, ...paint) {
    poly(
      [
        [x, y, z],
        [x + w, y, z],
        [x + w, y, z + h],
        [x, y, z + h],
      ],
      ...paint,
    );
  }
  function side(x, y, z, d, h, ...paint) {
    poly(
      [
        [x, y, z],
        [x, y + d, z],
        [x, y + d, z + h],
        [x, y, z + h],
      ],
      ...paint,
    );
  }
  function flat(x, y, z, w, d, ...paint) {
    poly(
      [
        [x, y, z],
        [x + w, y, z],
        [x + w, y + d, z],
        [x, y + d, z],
      ],
      ...paint,
    );
  }
  function box(x, y, z, w, d, h, facade, roof = null, left = null, stroke = ink, sw = 0.85) {
    side(x, y, z, d, h, left || shade(facade, 0.7), stroke, sw);
    front(x, y + d, z, w, h, facade, stroke, sw);
    flat(x, y, z + h, w, d, roof || shade(facade, 1.15), stroke, sw);
  }
  function oval(x, y, z, rx, ry, fill, stroke = 'none', sw = 0.6, opacity = 1) {
    const [cx, cy] = pt(x, y, z);
    raw(
      '<ellipse cx="' +
        cx +
        '" cy="' +
        cy +
        '" rx="' +
        n(rx) +
        '" ry="' +
        n(ry) +
        '"' +
        style(fill, stroke, sw, opacity) +
        '/>',
    );
  }
  const dot = (x, y, z, r, ...paint) => oval(x, y, z, r, r, ...paint);
  function gradient(key, tag, attrs, stops) {
    if (!cache.has(key)) {
      const id = 'g' + defs.length;
      defs.push('<' + tag + ' id="' + id + '" ' + attrs + '>' + stops + '</' + tag + '>');
      cache.set(key, 'url(#' + id + ')');
    }
    return cache.get(key);
  }
  function grad(a, b, horizontal = false) {
    return gradient(
      [a, b, horizontal].join(),
      'linearGradient',
      horizontal ? '' : 'x2="0%" y2="100%"',
      '<stop stop-color="' + color(a) + '"/><stop offset="1" stop-color="' + color(b) + '"/>',
    );
  }
  function glow(x, y, z, r, c, alpha = 0.4) {
    const g = gradient(
      'light' + c,
      'radialGradient',
      '',
      '<stop stop-color="' +
        c +
        '"/><stop offset=".32" stop-color="' +
        c +
        '" stop-opacity=".47"/><stop offset="1" stop-color="' +
        c +
        '" stop-opacity="0"/>',
    );
    dot(x, y, z, r, g, 'none', 0, alpha);
  }
  function label(x, y, z, text, size, fill) {
    const [a, b] = pt(x, y, z);
    raw(
      '<text transform="matrix(1 -.18 0 1 ' +
        a +
        ' ' +
        b +
        ')" font-family="Noto Sans CJK JP" font-weight="bold" text-anchor="middle" font-size="' +
        size +
        '" fill="' +
        color(fill) +
        '">' +
        text +
        '</text>',
    );
  }
  function svg() {
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1600" width="3200" height="3200" stroke-linejoin="round" stroke-linecap="round"><defs>' +
      defs.join('') +
      '</defs>' +
      stack.join('') +
      '</svg>'
    );
  }
  return {
    night,
    svg,
    ink,
    pt,
    raw,
    rand,
    local,
    box,
    front,
    side,
    flat,
    poly,
    line,
    grad,
    glow,
    oval,
    dot,
    col,
    label,
    shade,
  };
}
module.exports = { drawing };
