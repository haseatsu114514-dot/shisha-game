// 直進した場合の中心座標から毎回求める。前フレームの曲がりを積み重ねないので、
// 発射の時差・スロー・端末の更新間隔にかかわらず、同じ場所で同じ形を結ぶ。
const PI = Math.PI;
const fraction = t => Math.max(0, Math.min(1, t));

// 盤の中ほどから端までに回る角度。左右で逆転し、花芯は輪郭に逆らって回る。
// 翼や砂時計など向きに意味のあるものは、縦の軸を保ったまま開閉する。
const TURNS = {
  sugar: 1.55, turbine: -2.6,
  pinwheel: 2.2, shell: -2.1, snowflake: 1.8, sunburst: -2.1,
  crescent: -1.6, ring: 2, lotus: -1.9,
};

export function bloomPath(plan, sign, x, y, inner) {
  const turn = TURNS[plan.kind];
  const rx = plan.radiusX ?? plan.radius;
  return { sign, dir: plan.side === "bottom" ? -1 : 1,
    cx: plan.openingX + sign * (plan.halfGap + 16 + rx),
    rx, ry: plan.radius, x, y, turn: turn && turn * (inner ? -.82 : 1),
    wings: plan.kind === "ribbon" || plan.kind === "mint" || plan.kind === "butterfly" || plan.kind === "swallow" || plan.kind === "sprout" };
}

// 各層の中心が縁を通る時を ±1、中央で揃う時を 0 とする。大きさを変えるのは
// 図案だけ。個々の弾の寸法も、通路に最も近づける位置も変えない。
function bloom(b, path, distance, height) {
  const { sign, cx, rx, ry, x, y, turn, wings } = path;
  const u = Math.max(-1, Math.min(1, distance * 2 / height));
  const open = Math.cos(u * PI / 2);
  const spread = .67 + .33 * open;
  if (turn) {
    const angle = turn * u, c = Math.cos(angle), s = Math.sin(angle);
    // 貝の尾のように対角へ張り出す点も、回転中は元の楕円の幅に収める。
    b.x = cx + sign * rx * spread * Math.max(-1, Math.min(1, x * c - y * s));
    b.y += path.dir * ry * (spread * (x * s + y * c) - y);
  } else {
    // 翼は一度たたんでから大きく広げ、ほかの図案は縦長の煙から丸くふくらむ。
    const fold = wings ? .78 + .22 * Math.cos(u * PI * 2) : 1;
    b.x = cx + sign * rx * (spread * fold * x + (1 - spread) * Math.sin(u * PI));
    b.y += path.dir * ry * (wings ? .20 * Math.sin(u * PI * 2) * x : open * (1 - spread) * (y + .75 * x));
  }
}

// b の入出力は中心座標。軌道を持たない弾とレーザーは従来の移動を使う。
export function shapePosition(b, path, height) {
  if (path.rx) {
    bloom(b, path, path.dir * (b.y - height / 2) - path.y * path.ry, height);
    return;
  }
  const t = fraction(b.y / height);
  if (path.fan) {
    // 扇は左右の縁へ広がってから巻き戻す。発射点が盤外の時も中央の隙間を保つ。
    const distance = b.y - path.top;
    const spread = Math.abs(b.x - path.axis);
    const arc = Math.min(1, distance / (height * .55));
    const reach = path.span * (.42 + .58 * path.ray);
    const bend = Math.sin(PI * t * path.fan + path.phase);
    // 到達点で折れずに弧を描くよう、直進距離を滑らかに頭打ちにする。
    const limit = reach * (1 + .23 * bend);
    const radius = spread / Math.sqrt(Math.sqrt(1 + (spread / limit) ** 4));
    b.x = path.axis + path.sign * Math.max(Math.min(spread, 48), radius + 16 * arc * bend);
  } else if (path.gate) {
    // 両端は固定に近く、内側ほど大きく動く。先端が中央に達した拍で門が一番狭くなる。
    b.x += path.sign * path.gate * Math.sin(PI * t) * Math.cos(PI * t) ** 2;
  } else if (path.slope) {
    // 斜め列の横からの入口を予告位置に保ったまま、途中で一度速度を緩める。
    const pulse = 29 * Math.sin(2 * PI * t);
    b.x += path.slope * pulse;
    b.y += pulse;
  } else if (path.rain) {
    b.x += path.rain * Math.sin(2 * PI * t);
  } else if (path.curtain != null) {
    const swell = Math.sin(PI * t);
    b.x += path.sign * path.curtain * swell;
    b.y += 27 * swell * Math.sin(path.phase + 2 * PI * t);
  } else if (path.star) {
    b.x += path.sign * path.star * Math.sin(2 * PI * t);
  }
}
