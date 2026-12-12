// 庭は縦画面の操作板より上の領域そのもの。位置は庭の左上からの論理px、猫と小物は足元が原点。
// 背景のベンチの座面と、膝の絵の猫の中心（原画の高さの4/9）を基準にする。
export function yardLayout(width, height) {
  const mid = width / 2;
  const bench = { x: width * .25, y: height * .574 };
  const floor = { x: width * .386, y: height * .774 };
  const bed = { x: width * .756, y: height * .752 };
  const lapHeight = Math.min(height * .78, width * .94);
  const lapY = height - lapHeight * 5 / 9;
  const spots = {
    bench, floor: { x: mid, y: floor.y }, bed,
    front: { x: mid, y: height * .785 },
    lap: { x: mid, y: lapY + lapHeight * .29 },
    "slot-bench": bench, "slot-floor": floor, "slot-bed": bed,
  };
  // 飛びつきと空振りの最も長いポーズは中心から232px。左右の余白も残す。
  const leapScale = .72;
  const margin = Math.ceil(232 * leapScale) + 12;
  return { spots, lapHeight, hand: { x: width + 25, y: height * .89 },
    leap: { min: margin, max: width - margin, y: floor.y, s: leapScale } };
}

export function localPoint(node, clientX, clientY) {
  const rect = node.getBoundingClientRect();
  const scale = rect.width / node.offsetWidth || 1;
  return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale };
}
