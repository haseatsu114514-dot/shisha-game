/**
 * 稲妻の折れ線。両端は動かさず、あいだを半分に割るたびに中点を線の左右へ振る（割るほど振れ幅を半分に）。
 * 大きな曲がりと細かいギザギザが両方出て、本物の稲妻らしくなる。disp＝最初の振れ幅、minLen＝これより短くなったら割らない
 */
export function bolt(x1, y1, x2, y2, disp = 60, minLen = 12) {
  const out = [[x1, y1]];
  const split = (ax, ay, bx, by, d) => {
    const len = Math.hypot(bx - ax, by - ay);
    if (len < minLen) { out.push([bx, by]); return; }
    const off = (Math.random() * 2 - 1) * d, mx = (ax + bx) / 2 - ((by - ay) / len) * off, my = (ay + by) / 2 + ((bx - ax) / len) * off;
    split(ax, ay, mx, my, d / 2); split(mx, my, bx, by, d / 2);
  };
  split(x1, y1, x2, y2, disp);
  return out;
}
