// 庭は縦画面の操作板より上の領域そのもの。位置は庭の左上からの論理px、猫と小物は足元が原点。
// 背景のベンチの座面と、膝の絵の猫の中心（原画の高さの4/9）を基準にする。
// 床と寝床の中心を272px離し、左右を合わせて最大528pxの小物を同時に置けるようにする。
export const slotZoom = (slot, prop) => slot === "bench" ? .88 : prop === "scratcher" ? 1.07 : prop === "ball" ? 1 : .8;

export function yardLayout(width, height) {
  const mid = width / 2;
  const bench = { x: width * .25, y: height * .583 };
  const floor = { x: width * .325, y: height * .743 };
  const bed = { x: width * .75, y: height * .722 };
  const lapHeight = Math.min(height * .78, width * .94);
  const lapY = height - lapHeight * 5 / 9;
  const spots = {
    bench, floor: { x: mid, y: height * .778 }, bed,
    front: { x: mid, y: height * .785 },
    lap: { x: mid, y: lapY + lapHeight * .29 },
    "slot-bench": bench, "slot-floor": floor, "slot-bed": bed,
  };
  // 飛びつきと空振りの最も長いポーズは中心から232px。左右の余白も残す。
  const leapScale = .72;
  const margin = Math.ceil(232 * leapScale) + 12;
  return { spots, lapHeight, hand: { x: width + 25, y: height * .89 },
    leap: { min: margin, max: width - margin, y: spots.floor.y, s: leapScale } };
}

export function localPoint(node, clientX, clientY) {
  const rect = node.getBoundingClientRect();
  const scale = rect.width / node.offsetWidth || 1;
  return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale };
}
