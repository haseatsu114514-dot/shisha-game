// 稜線とS字、岩の密度は本編の4コースを利用。各段で同じ位置に新しい台と加速ラインを置く。
import {
  buildCourse as baseCourse, generateCourse as randomCourse, pickCourse as pick,
  practiceCourse as practice,
} from "../../js/minigames/desert-ride-model.js";

// 流れ [始点, 横位置, 長さ]、稲妻 [始点, 横位置, 個数]。角度は正が下り。
const routes = {
  ridge: {
    slopes: [10, 24, 14, 28, 18],
    ramps: [387, 1364, 1720, 1892],
    flows: [[232, -.08, 50], [828, -.31, 32], [1796, -.16, 48]],
    bolts: [[218, -.08, 3], [510, .12, 3], [833, -.31, 2], [1270, -.4, 3], [1664, .31, 2], [1796, -.16, 3]],
  },
  "left-bowl": {
    slopes: [12, 27, 16, 23, 14],
    ramps: [1736, 1892],
    flows: [[323, .01, 55], [691, -.67, 45], [1814, .32, 42]],
    bolts: [[220, -.1, 3], [331, .01, 3], [696, -.67, 2], [1176, -.3, 3], [1566, -.1, 3], [1816, .32, 2]],
  },
  "right-crest": {
    slopes: [14, 23, 11, 25, 28],
    ramps: [1496, 1892],
    flows: [[233, .16, 60], [470, .22, 48], [1244, .03, 54]],
    bolts: [[227, .16, 3], [476, .22, 2], [714, -.25, 3], [960, -.4, 3], [1244, .03, 3], [1594, .25, 2]],
  },
  switchback: {
    slopes: [11, 26, 15, 28, 20],
    ramps: [238, 708, 1240, 1488, 1872],
    flows: [[178, 0, 40], [1390, -.65, 52], [1708, -.6, 56]],
    bolts: [[178, 0, 3], [338, -.66, 2], [558, .23, 3], [884, .38, 3], [1396, -.65, 2], [1714, -.6, 3]],
  },
};

const training = { slopes: [10, 15, 10, 10, 22], bolts: [[1295, 0, 1]], ramps: [], flows: [] };

function decorate(course, route = routes[course.id]) {
  if (!route || (!course.practice && course.length !== 2000)) return { ...course, bolts: [] };
  const { ramps, slopes } = route;
  // 台の手前は踏み切り、先は着地に使う。元の3連続台とその間隔は崩さない。
  const features = course.features.filter(f => f.kind !== "rock" || ramps.every(z => f.z < z - 36 || f.z > z + 64));
  for (const z of ramps) features.push({ kind: "bump", x: 0, w: 1, z });
  const flows = [...course.flows];
  for (const [z, x, length] of route.flows) flows.push({ kind: "flow", z, x, half: .18, length });
  const bolts = [];
  for (const [z, x, n] of route.bolts) {
    for (let i = 0; i < n; i++) bolts.push({ kind: "bolt", x, z: z + i * 19, half: .19 });
  }
  const byDistance = (a, b) => a.z - b.z;
  return { ...course, features: features.sort(byDistance), flows: flows.sort(byDistance), bolts, slopes };
}

export const buildCourse = options => decorate(baseCourse(options));
export const pickCourse = (seed, tier) => decorate(pick(seed, tier));
export const generateCourse = (seed, options) => decorate(randomCourse(seed, options));
export const practiceCourse = () => decorate(practice(), training);

// 各区間の大半は一定勾配。境界の前後だけ滑らかにつなぎ、遠景の跳ねと急な速度変化を防ぐ。
export function gradeAt(course, z) {
  const a = course.slopes;
  if (!a) return 10;
  const part = Math.max(0, Math.min(5, z * 5 / course.length));
  const i = Math.round(part);
  if (i === 0) return a[0];
  if (i === 5) return a[4];
  const u = Math.max(0, Math.min(1, .5 + (part - i) * 4));
  return a[i - 1] + (a[i] - a[i - 1]) * u * u * (3 - 2 * u);
}
