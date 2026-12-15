// 庭は縦画面の操作板より上の領域そのもの。位置は庭の左上からの論理px、猫と小物は足元が原点。
// 背景のベンチの座面と、膝の絵の猫の中心（原画の高さの4/9）を基準にする。
import { BENCH_CUSHION_LIFT, PROP_SURFACE_LIFT } from "./tetsuko-art.js";

export const slotZoom = (slot, prop) => slot === "bench" ? .88 : prop === "scratcher" ? 1.07 : prop === "ball" ? 1 : .8;

export function yardLayout(width, height) {
  const mid = width / 2;
  const bench = { x: width * .25, y: height * .583 };
  // 奥のベンチ、左右の小物、手前のふれあいの順。箱の上端は座面より下、
  // 手前で広げた足と着地点は小物の影より手前に置く。
  const floor = { x: width * .255, y: height * .755 };
  const bed = { x: width * .75, y: height * .722 };
  const lapHeight = Math.min(height * .78, width * .94);
  const lapY = height - lapHeight * 5 / 9;
  const spots = {
    bench, floor: { x: mid, y: height * .808 }, bed,
    front: { x: mid, y: height * .815 },
    lap: { x: mid, y: lapY + lapHeight * .29 },
    "slot-bench": bench, "slot-floor": floor, "slot-bed": bed,
  };
  // 飛びつきと空振りの最も長いポーズは中心から232px。左右の余白も残す。
  const leapScale = .72;
  const margin = Math.ceil(232 * leapScale) + 12;
  // 伏せた絵の鼻先は中心から右に約130px。小皿を出してから猫が近づく。
  const plate = { x: mid + 130, y: spots.floor.y };
  return { spots, lapHeight, plate, hand: { x: width + 25, y: height * .89 },
    leap: { min: margin, max: width - margin, y: spots.floor.y, s: leapScale } };
}

// 同じ場所でも、しぐさと実際に残っている小物から足場を決める。
// 膝の座標は膝ごと描いた一枚絵専用。絵を外した時や、両足が座面に収まらない時は床へ。
export function catPlacement(layout, cat, props, free) {
  const slot = cat.inside && Object.keys(props).find(key => props[key] === cat.inside);
  let at = slot ? "slot-" + slot : cat.spot;
  if (at === "lap" && cat.pose !== "lap") at = "floor";
  if (at.endsWith("bench") && ["stretch", "rub", "crouch", "flop"].includes(cat.art)) at = "floor";
  if (at === "floor" && free) at = "free";
  const point = at === "free" ? free : layout.spots[at];
  const surface = at === "floor" || at === "free" ? null : slot || at;
  const support = surface ? props[surface] || "" : "";
  const seatLift = props.bench === "cushion" ? BENCH_CUSHION_LIFT * slotZoom("bench", "cushion") : 0;
  const lift = surface === "bench" ? seatLift : (PROP_SURFACE_LIFT[support] || 0) * slotZoom(surface, support);
  return { at, x: point.x, y: point.y - lift, support, seatLift };
}

export function localPoint(node, clientX, clientY) {
  const rect = node.getBoundingClientRect();
  const scale = rect.width / node.offsetWidth || 1;
  return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale };
}
