// 炭焼きの見た目だけを管理。時刻・採点・温度はheat.js / heat_logic.jsを使う。
import { el } from "../core/util.js";
import { artImg, artHeight } from "./art.js";
import { coalShape } from "./coals.js";
import { timingLabel } from "./common.js";

// 生成コンロの実測bboxに対する底面の接地点。中央の空き・外縁を避ける。
const SPOTS = {
  1: [[.368, .24, "左奥"]],
  2: [[.368, .24, "左奥"], [.58, .57, "手前右"]],
  3: [[.368, .24, "奥"], [.335, .57, "手前左"], [.58, .57, "手前右"]],
  4: [[.32, .24, "左奥"], [.565, .24, "右奥"], [.32, .57, "手前左"], [.58, .57, "手前右"]],
};
export const coalSpots = count => SPOTS[count] || SPOTS[3];
export const coalSpriteFiles = type => {
  const shape = coalShape(type);
  const coal = shape === "flat" ? "coal_flat" : "coal";
  return { cold: `heat_${shape}_cold.png`, lit: `heat_${shape}_lit.png`, hot: `${coal}_glowing.png`,
    dust: `${coal}_dust.png`, ash: `${coal}_just.png`, white: `${coal}_white.png` };
};
// 寄りのコンロ（ui-stove-zoom）のコイル上。個数選びと炭焼きで共有する。
export const STOVE_ZOOM_SPOTS = {
  1: [[0.5, 0.47]],
  2: [[0.4, 0.34], [0.6, 0.62]],
  3: [[0.5, 0.32], [0.33, 0.62], [0.67, 0.62]],
  4: [[0.35, 0.33], [0.65, 0.33], [0.35, 0.63], [0.65, 0.63]],
};
const CARRIER_SPOTS = [[.52, .80], [.39, .73], [.64, .73], [.50, .64]];

// 位置と角度の抽選は取り頃の抽選より先。縦でも乱数の順序は変えない。
export function stoveLayout(count) {
  return coalSpots(count).map(([x, y, label]) => ({
    left: x + (Math.random() - .5) * .036, top: y + (Math.random() - .5) * .024,
    angle: (Math.random() - .5) * 5, label,
  }));
}

export function buildHeatView(types, { count = 3, compact = false, layout = stoveLayout(count) } = {}) {
  const width = compact ? 420 : 600, coalWidth = compact ? 68 : 86;
  const stove = el("div.stove", { style: { width: width + "px" } }, [
    artImg("heat_stove.png", width, "stove-img"),
  ]);
  const coals = layout.map(({ left, top, angle, label }, i) => {
    const files = coalSpriteFiles(types[i]);
    const visual = el("div.coal-sprite", { style: {
      width: coalWidth + "px", height: artHeight(files.lit, coalWidth) + "px",
      "--coal-angle": angle + "deg",
    } }, [
      artImg(files.cold, coalWidth, "c-cold"),
      artImg(files.lit, coalWidth, "c-red"),
      artImg(files.hot, coalWidth, "c-hot"),
      artImg(files.dust, coalWidth, "c-dust"),
      artImg(files.ash, coalWidth, "c-ash"),
      artImg(files.white, coalWidth, "c-white"),
    ]);
    const node = el("button.coal", {
      dataset: { test: "coal-" + i, position: label },
      "aria-label": label + "の炭を取り出す",
      style: { left: left * 100 + "%", top: top * 100 + "%", zIndex: String(Math.round(top * 100)) },
    }, [visual, el("i.coal-corners", { "aria-hidden": "true" })]);
    stove.append(node);
    return { node, visual, label, width: coalWidth };
  });
  const rows = coals.map((c, i) => el("li", { dataset: { test: "coal-timing-" + i } }, [
    el("b", { text: c.label }), el("span", { text: "焼成中" }),
  ]));
  const counter = el("span.heat-collected-count", { text: "0 / " + coals.length, dataset: { test: "coal-count" } });
  const collectedLabel = el("span.heat-collected-label", { text: "取った炭" });
  const stored = el("ol.coal-carrier-coals", { "aria-hidden": "true", dataset: { test: "coal-carrier-coals" } });
  const carrier = el("div.coal-carrier-view", [
    artImg("heat_carrier.png", compact ? 164 : 195, "coal-carrier-art"), stored,
  ]);
  const feedback = el("div.heat-feedback", { "aria-live": "polite", dataset: { test: "heat-feedback" } });
  const info = el("section.heat-info", { "aria-label": "上から見た炭壺", dataset: { test: "coal-carrier" } }, [
    el("div.heat-carrier-head", [el("div", [el("h2", { text: "炭壺" }), el("small", { text: "上から" })]), collectedLabel, counter]),
    carrier, feedback,
    el("ol.heat-picks", { "aria-label": "各炭の取り出し結果" }, rows),
  ]);
  // 取り出しは炭そのものをタップする。取り出すボタンは置かない（#2445 オーナー補足）。
  const stage = el("div.heat-stage", [stove]);
  const root = el("div.heat" + (compact ? ".heat-compact" : ""), { "aria-busy": "true" }, [stage, info]);
  return { root, stove, coals, info, feedback, rows, recordPick(index, timing) {
    const c = coals[index], [x, y] = CARRIER_SPOTS[stored.children.length];
    const sprite = c.visual.cloneNode(true);
    const scale = (compact ? 30 : 35) / c.width;
    sprite.style.transform = "translateX(-50%) scale(" + scale + ") rotate(var(--coal-angle, 0deg))";
    const coal = el("li.coal-stored", { style: {
      left: x * 100 + "%", top: y * 100 + "%",
      "--red": c.node.style.getPropertyValue("--red"),
      "--hot": c.node.style.getPropertyValue("--hot"),
      "--dust": c.node.style.getPropertyValue("--dust"),
      "--ash": c.node.style.getPropertyValue("--ash"),
      "--white": c.node.style.getPropertyValue("--white"),
    }, dataset: { test: "stored-coal-" + index, phase: timing.phase } }, [sprite]);
    stored.append(coal);
    counter.textContent = stored.children.length + " / " + coals.length;
    const kind = timing.critical ? "critical" : timing.rating.toLowerCase();
    const label = timingLabel(kind, timing.rating);
    rows[index].replaceChildren(el("b", { text: c.label + " " + label + "（" + timing.label + "）" }),
      el("span", { text: timing.errorText + (timing.automatic ? "・自動取り出し" : "") }));
    rows[index].dataset.rating = timing.rating;
    feedback.replaceChildren(el("b.stamp." + kind, { text: label }),
      el("span.heat-error", { text: timing.errorText + (timing.automatic ? "・自動" : "") }));
  } };
}
